import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

export async function findGitRoot(start) {
  let directory = path.resolve(start);
  for (;;) {
    const marker = await fs.stat(path.join(directory, ".git")).catch(() => undefined);
    if (marker) return directory;
    const parent = path.dirname(directory);
    if (parent === directory) return undefined;
    directory = parent;
  }
}

// Git is a source like the AL files: what changed against another state, and
// how often a file changes. Only read: nothing is written to the repository,
// nothing is kept, and no name of a person is asked for.

/** Runs git and gives what it prints. */
function run(root, args, { binary = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn("git", ["-C", root, "-c", "core.quotepath=off", ...args], { stdio: ["ignore", "pipe", "pipe"] });
    const out = [];
    const errors = [];
    child.stdout.on("data", (chunk) => out.push(chunk));
    child.stderr.on("data", (chunk) => errors.push(chunk));
    child.on("error", (error) => reject(new Error(error.code === "ENOENT" ? "Git is not installed, or not on the PATH: comparing with another state needs it. Install Git, or leave --against and sources.git out" : error.message)));
    child.on("close", (code) => {
      if (code) reject(new Error(Buffer.concat(errors).toString("utf8").trim() || `git ${args[0]} failed`));
      else resolve(binary ? Buffer.concat(out) : Buffer.concat(out).toString("utf8"));
    });
  });
}

/**
 * What differs between the working copy and another state, below one folder.
 * @param ref a branch, a tag, or a commit
 * @returns { root, ref, commit, files: Map(absolute path => { status: "new" | "changed" | "removed", ranges: [[first line, last line]] }) }
 */
export async function gitChanges(folder, ref) {
  const root = await findGitRoot(folder);
  if (!root) throw new Error(`${folder} is in no Git repository, so there is nothing to compare with. Run git init and commit, or leave --against and sources.git.against out`);
  let commit;
  try {
    commit = (await run(root, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`])).trim();
  } catch {
    throw new Error(`Git has no branch, tag, or commit "${ref}" to compare with; git fetch may bring it`);
  }
  const below = path.relative(root, path.resolve(folder)).replaceAll("\\", "/") || ".";
  const files = new Map();
  const at = (name) => path.join(root, name);
  const STATUS = { A: "new", D: "removed" };
  for (const line of (await run(root, ["diff", "--name-status", "--no-renames", commit, "--", below])).split("\n")) {
    const [status, name] = line.split("\t");
    if (name) files.set(at(name), { status: STATUS[status] ?? "changed", ranges: [] });
  }
  for (const name of (await run(root, ["ls-files", "--others", "--exclude-standard", "--", below])).split("\n")) {
    if (name) files.set(at(name), { status: "new", ranges: [] });
  }
  // The lines of today that a change touches: `@@ -a,b +c,d @@` of a diff without context.
  let current;
  for (const line of (await run(root, ["diff", "-U0", "--no-renames", commit, "--", below])).split("\n")) {
    if (line.startsWith("+++ ")) current = line.startsWith("+++ b/") ? files.get(at(line.slice(6))) : undefined;
    const hunk = current && /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/u.exec(line);
    if (hunk) {
      const [first, count] = [Number(hunk[1]), hunk[2] === undefined ? 1 : Number(hunk[2])];
      // Lines that went away leave no line of today: the place they were at counts.
      current.ranges.push(count ? [first, first + count - 1] : [first, first + 1]);
    }
  }
  return { root, ref, commit, files };
}

/**
 * The states of a repository a comparison can name: its branches and tags, the last changed first.
 * @returns { repository: true, current, refs: [{ name, kind: "branch" | "remote" | "tag" }] }, or { repository: false, reason }
 */
export async function gitRefs(folder, { most = 60 } = {}) {
  const root = await findGitRoot(folder);
  if (!root) return { repository: false, reason: "This project is in no Git repository, so there is nothing to compare with." };
  try {
    const current = (await run(root, ["rev-parse", "--abbrev-ref", "HEAD"]).catch(() => "")).trim();
    const KINDS = { "refs/heads/": "branch", "refs/remotes/": "remote", "refs/tags/": "tag" };
    const refs = [];
    for (const line of (await run(root, ["for-each-ref", "--sort=-committerdate", `--count=${most}`, "--format=%(refname)", "refs/heads", "refs/remotes", "refs/tags"])).split("\n")) {
      const prefix = Object.keys(KINDS).find((start) => line.startsWith(start));
      // origin/HEAD only points at another branch.
      if (prefix && !line.endsWith("/HEAD")) refs.push({ name: line.slice(prefix.length), kind: KINDS[prefix] });
    }
    return { repository: true, current: current === "HEAD" ? "" : current, refs };
  } catch (error) {
    return { repository: false, reason: error.message };
  }
}

/**
 * The commit a folder stands on: what an exported file says it was read from.
 * @returns { commit, short, branch ("" on a detached head), changed: files below the folder that differ from the commit },
 *   or nothing where there is no repository, no commit yet, or no Git
 */
export async function gitHead(folder) {
  const root = await findGitRoot(folder);
  if (!root) return undefined;
  try {
    const commit = (await run(root, ["rev-parse", "--verify", "--quiet", "HEAD^{commit}"])).trim();
    if (!commit) return undefined;
    const branch = (await run(root, ["rev-parse", "--abbrev-ref", "HEAD"]).catch(() => "")).trim();
    const changed = (await run(root, ["status", "--porcelain", "--", path.resolve(folder)]).catch(() => "")).split("\n").filter(Boolean).length;
    return { commit, short: commit.slice(0, 8), branch: branch === "HEAD" ? "" : branch, changed };
  } catch {
    return undefined;
  }
}

/** Says whether Git knows a state, with the message of gitChanges() when it does not. */
export async function verifyRef(folder, ref) {
  const root = await findGitRoot(folder);
  if (!root) throw new Error(`${folder} is in no Git repository, so there is nothing to compare with`);
  try {
    return (await run(root, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`])).trim();
  } catch (error) {
    throw new Error(/not installed/u.test(error.message) ? error.message : `Git has no branch, tag, or commit "${ref}" to compare with; git fetch may bring it`);
  }
}

const KEPT = /\.(al|json|code-workspace)$/iu;

/** Writes the files of a tar archive that the analysis reads below `target`. */
async function unpack(archive, target) {
  let long;
  for (let offset = 0; offset + 512 <= archive.length;) {
    const header = archive.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) break;
    const text = (from, length) => header.subarray(from, from + length).toString("utf8").replace(/\0.*$/su, "");
    const size = parseInt(text(124, 12).trim() || "0", 8);
    const type = String.fromCharCode(header[156] || 48);
    const body = archive.subarray(offset + 512, offset + 512 + size);
    offset += 512 + Math.ceil(size / 512) * 512;
    if (type === "x") {
      // A long path comes before its file, as "length path=value".
      long = /(?:^|\n)\d+ path=([^\n]*)\n/u.exec(body.toString("utf8"))?.[1];
      continue;
    }
    const name = long ?? [text(345, 155), text(0, 100)].filter(Boolean).join("/");
    long = undefined;
    if (type !== "0" || !KEPT.test(name) || name.split("/").includes("..")) continue;
    const file = path.join(target, name);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, body);
  }
}

/**
 * Writes the project as it was at another state into a folder of its own: the files of today
 * that did not change are copied, and the ones that changed or went away are read from Git.
 * So a sparse checkout stays as sparse as it is, only the changed files are asked of the
 * repository, and the repository is not touched. Symbol packages (.alpackages) are linked.
 * @param files what gitChanges() found: Map(absolute path => { status })
 */
export async function earlierTree(root, commit, below, target, files) {
  const made = new Set();
  const into = async (file) => {
    const to = path.join(target, path.relative(root, file));
    if (!made.has(path.dirname(to))) {
      await fs.mkdir(path.dirname(to), { recursive: true });
      made.add(path.dirname(to));
    }
    return to;
  };
  async function visit(directory) {
    for (const entry of await fs.readdir(directory, { withFileTypes: true }).catch(() => [])) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === ".alpackages") await fs.symlink(file, await into(file), "junction").catch(() => {});
        else if (entry.name !== ".git" && entry.name !== "node_modules") await visit(file);
      } else if (entry.isFile() && KEPT.test(entry.name) && !files.has(file)) {
        await fs.copyFile(file, await into(file));
      }
    }
  }
  await visit(path.join(root, below));
  const earlier = [...files].filter(([file, { status }]) => status !== "new" && KEPT.test(file)).map(([file]) => path.relative(root, file).replaceAll("\\", "/"));
  for (let at = 0; at < earlier.length; at += 200) {
    await unpack(await run(root, ["archive", "--format=tar", commit, "--", ...earlier.slice(at, at + 200)], { binary: true }), target);
  }
}

/**
 * How often each file below a folder changed in the last commits: the hot spots.
 * Only the names of files are asked for, no author and no message.
 * @returns Map(absolute path => commits)
 */
export async function changeCounts(folder, { commits = 1000 } = {}) {
  const root = await findGitRoot(folder);
  const counts = new Map();
  if (!root) return counts;
  const below = path.relative(root, path.resolve(folder)).replaceAll("\\", "/") || ".";
  const log = await run(root, ["log", "-n", String(commits), "--no-merges", "--format=", "--name-only", "--", below]).catch(() => "");
  for (const name of log.split("\n")) if (name) counts.set(path.join(root, name), (counts.get(path.join(root, name)) ?? 0) + 1);
  return counts;
}
