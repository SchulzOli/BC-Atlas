import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Workspace } from "../src/app/workspace.js";
import "../src/app/ui/scene.js";
import "../src/app/ui/panels.js";

// Git is a source: the working copy against a branch, a tag, or a commit.
// What is new, changed, removed, and affected shows on the map, in the list,
// and on Start; the check reports only what is new. Nothing is stored, and no
// name of a person is read.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "src", "cli.js");
const S = globalThis.BCA_SCENE;
const P = globalThis.BCA_PANELS;
const git = (cwd, ...args) => execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8" });

/** A copy of an example as a repository with one commit, and the branch `feature` checked out. */
function repositoryOf(example) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-git-"));
  cpSync(path.join(root, "examples", example), directory, { recursive: true });
  // The schema is a path of this repository: the copy stands alone.
  const config = path.join(directory, ".bca.json");
  if (existsSync(config)) writeFileSync(config, readFileSync(config, "utf8").replace(/^\s*"\$schema".*\n/mu, ""));
  git(directory, "init", "-q", "-b", "main");
  git(directory, "add", "-A");
  git(directory, "commit", "-q", "-m", "base");
  git(directory, "checkout", "-q", "-b", "feature");
  return directory;
}
const edit = (file, change) => writeFileSync(file, change(readFileSync(file, "utf8")));

test("a change of a page shows the user guides it affects, on the map, in the list, and on Start", async () => {
  const directory = repositoryOf("purchasing-app");
  try {
    // The setup page changes (committed on the branch), a codeunit is new (not committed), a page is gone.
    edit(path.join(directory, "src", "PurchaseRequestPages.al"), (text) => text.replace('page 50212 "Purchase Request Setup"', 'page 50212 "Purchase Request Setup" // the highest amount'));
    git(directory, "commit", "-q", "-am", "setup");
    writeFileSync(path.join(directory, "src", "New.al"), 'codeunit 50190 "Request Archive"\n{\n    procedure Archive()\n    begin\n    end;\n}\n');
    edit(path.join(directory, "src", "PurchaseRequestPages.al"), (text) => text.slice(0, text.indexOf('page 50213 "Request Approval Entries"')));
    const tmp = new Set(readdirSync(os.tmpdir()));

    const atlas = await new Workspace(directory, { against: "main" }, { live: false }).atlas();
    const change = Object.fromEntries(atlas.nodes.filter((node) => node.change).map((node) => [node.label, node.change]));
    assert.equal(atlas.nodes.find((node) => node.type === "table" && node.label === "Purchase Request Setup").change, undefined, "the table of the same name is as it was");
    assert.equal(atlas.nodes.find((node) => node.type === "page" && node.label === "Purchase Request Setup").change, "changed");
    assert.equal(atlas.nodes.find((node) => node.label === "Purchase Requests").change, undefined, "the other page of the file has no changed line");
    assert.equal(change["Request Archive"], "new");
    assert.equal(change["Request Approval Entries"], "removed");
    assert.equal(change["Set the highest amount that can be approved"], "affected", "the guide that shows the page");
    assert.deepEqual(atlas.changes.guides, ["Set the highest amount that can be approved"]);
    assert.equal(atlas.changes.against, "main");
    assert.deepEqual(atlas.changes.counts, Object.fromEntries(["new", "changed", "removed", "affected"].map((key) => [key, atlas.nodes.filter((node) => node.change === key).length])));
    assert.ok(atlas.statuses.some(({ id }) => id === "changes"));
    assert.deepEqual(readdirSync(os.tmpdir()).filter((name) => !tmp.has(name) && name.startsWith("bca-against-")), [], "the earlier state is not kept");
    assert.equal(git(directory, "status", "--short").includes(".bca"), false, "nothing is written into the repository");

    // The map: the status colors by the change, and what is gone is there only with it.
    const found = S.index(atlas);
    const shown = (state) => S.scene(atlas, found, { ...S.DEFAULTS, level: "objects", ...state });
    const labels = (view) => view.entries.map(({ node }) => node.label);
    const gone = (view) => view.entries.filter(({ node }) => node.removed).map(({ node }) => node.label);
    assert.deepEqual(gone(shown({})), []);
    const changes = shown({ status: "changes" });
    assert.deepEqual(gone(changes), ["Request Approval Entries"]);
    assert.deepEqual(Object.fromEntries(changes.classes.map(({ key, count }) => [key, count])).removed, 1);
    assert.deepEqual(labels(shown({ state: "new" })), ["Request Archive"]);
    assert.ok(labels(shown({ state: "affected", viewpoint: "process" })).includes("Set the highest amount that can be approved"));
    // The list has the change as its status column.
    const listed = { ...S.DEFAULTS, level: "objects", status: "changes", form: "list" };
    const rows = S.table(found, changes, S.shown(changes, listed, atlas)).groups.flatMap((group) => group.rows);
    assert.equal(rows.find(({ cells }) => cells.name === "Request Archive").cells.status, "new");
    assert.equal(rows.find(({ cells }) => cells.name === "Request Approval Entries" && cells.status === "removed").cells.kind, "page");

    // Start: the tile comes after the state, and every number leads to its nodes.
    const tiles = S.dashboard(atlas, found);
    assert.equal(tiles[1].tile, "changes");
    for (const entry of tiles[1].classes.filter(({ count }) => count)) {
      assert.equal(shown(entry.go).entries.filter(({ node }) => node.change === entry.id).length, entry.count, entry.id);
    }
    assert.deepEqual(tiles[1].guides.map(({ title }) => title), atlas.changes.guides);
    const start = P.start({ atlas, tiles });
    assert.match(start, /The working copy against <b>main<\/b>/u);
    assert.match(start, /1 user guide to look at again/u);
    // The exported file takes the comparison along.
    const file = path.join(directory, "atlas.html");
    const exported = spawnSync(process.execPath, [cli, "export", directory, "--against", "main", "-o", file], { encoding: "utf8" });
    assert.equal(exported.status, 0, exported.stderr);
    assert.ok(readFileSync(file, "utf8").length > 1000);

    // bca view says it as text.
    const view = spawnSync(process.execPath, [cli, "view", directory, "--against", "main", "--level", "objects", "--status", "changes"], { encoding: "utf8" });
    assert.equal(view.status, 0, view.stderr);
    assert.match(view.stdout, /codeunit Request Archive \(50190; new/u);
    assert.match(view.stdout, /page Request Approval Entries \(50213; removed/u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("bca check --against reports only the findings the working copy adds", () => {
  const directory = repositoryOf("multi-app");
  try {
    const all = spawnSync(process.execPath, [cli, "check", directory], { encoding: "utf8" });
    assert.match(all.stdout, /Result: PASSED - 0 error\(s\), 1 warning\(s\)/u);
    const same = spawnSync(process.execPath, [cli, "check", directory, "--against", "main", "--fail-on", "info"], { encoding: "utf8" });
    assert.equal(same.status, 0, same.stdout + same.stderr);
    assert.match(same.stdout, /0 error\(s\), 0 warning\(s\), 0 info/u);
    assert.match(same.stderr, /Compared with main \([0-9a-f]{8}\): \d+ finding\(s\) that were there before are left out/u);

    writeFileSync(path.join(directory, "sales", "New.al"), 'namespace Contoso.Sales.Quotes;\n\ncodeunit 50190 "CON Archive"\n{\n    procedure Archive()\n    begin\n    end;\n}\n');
    const added = spawnSync(process.execPath, [cli, "check", directory, "--against", "main", "--fail-on", "info"], { encoding: "utf8" });
    assert.equal(added.status, 1, "a new finding fails");
    assert.match(added.stdout, /CON Archive/u);
    assert.doesNotMatch(added.stdout, /CON Item Sync/u, "what was there before is left out");

    // The same from .bca.json: sources.git.against.
    writeFileSync(path.join(directory, ".bca.json"), '{\n  "sources": { "git": { "against": "main" } }\n}\n');
    const configured = spawnSync(process.execPath, [cli, "check", directory, "--fail-on", "never"], { encoding: "utf8" });
    assert.match(configured.stderr, /Compared with main/u);
    assert.doesNotMatch(configured.stdout, /CON Item Sync/u);

    const unknown = spawnSync(process.execPath, [cli, "check", directory, "--against", "nowhere"], { encoding: "utf8" });
    assert.equal(unknown.status, 1);
    assert.match(unknown.stderr, /Git has no branch, tag, or commit "nowhere" to compare with/u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("with Git as a source every object says how often it changes, and no name of a person is read", async () => {
  const directory = repositoryOf("multi-app");
  try {
    for (const round of [1, 2]) {
      edit(path.join(directory, "core", "Items.al"), (text) => `${text}// ${round}\n`);
      git(directory, "commit", "-q", "-am", `round ${round}`);
    }
    assert.equal((await new Workspace(directory, {}, { live: false }).atlas()).nodes.some((node) => node.commits), false, "not asked for: not read");
    writeFileSync(path.join(directory, ".bca.json"), '{\n  "sources": { "git": {} }\n}\n');
    const atlas = await new Workspace(directory, {}, { live: false }).atlas();
    const commits = (label) => atlas.nodes.find((node) => node.label === label).commits;
    assert.equal(commits("CON Item"), 3);
    assert.equal(commits("CON Quote Mgt."), 1);
    assert.equal(atlas.changes, undefined, "no state to compare with");
    assert.ok(S.SIZES.includes("commits"));
    // What git is asked: names of files and lines, never who or why.
    const source = readFileSync(path.join(root, "src", "git.js"), "utf8");
    assert.doesNotMatch(source, /%a[neNE]|%c[neNE]|--author|shortlog|blame/u);
    assert.match(source, /"--format="/u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
