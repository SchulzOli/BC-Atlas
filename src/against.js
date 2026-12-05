// The project as it was at another Git state, to compare with: `--against main`.
// The earlier state is put into a temporary folder (the files of today, and
// from Git the ones that changed) and the folder removed when the reading is done. Nothing is stored, and the repository is not touched.

import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { earlierTree, gitChanges } from "./git.js";

/**
 * Reads the earlier state of a project.
 * @param input what the command was given: a folder or a file of the project
 * @param projectRoot the root of the project as it is read today
 * @param against a branch, a tag, or a commit
 * @param read (input, projectRoot) => what to take from the earlier state; both are paths in the temporary folder.
 *   It is not called when the project was not there at that state.
 * @returns { against, commit, files: Map(absolute path => { status, ranges }), base: what `read` returned, or undefined }
 */
export async function earlier(input, projectRoot, against, read) {
  const state = await gitChanges(projectRoot, against);
  const below = path.relative(state.root, projectRoot).replaceAll("\\", "/") || ".";
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), "bca-against-"));
  try {
    await earlierTree(state.root, state.commit, below, folder, state.files);
    const root = path.join(folder, below);
    const there = await fs.stat(root).then((stat) => stat.isDirectory(), () => false);
    const was = path.join(folder, path.relative(state.root, path.resolve(input)));
    const base = there ? await read(await fs.stat(was).then(() => was, () => root), root) : undefined;
    return { against, commit: state.commit, files: state.files, base };
  } finally {
    await fs.rm(folder, { recursive: true, force: true });
  }
}

/** What makes a finding the same one in two states of the source: its rule, where it is, and what it says without its numbers. */
export const findingKey = (finding) => [finding.rule, finding.object ?? finding.file ?? "", String(finding.message).replace(/\d+/gu, "#")].join("\n");
