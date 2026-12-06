import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { noUiTests } from "../src/commands/docs.js";
import { unreadNotice } from "../src/commands/view.js";
import { noProject } from "../src/project.js";
import { renderView } from "../src/app/view.js";
import { Workspace } from "../src/app/workspace.js";
import "../src/app/ui/scene.js";
import "../src/app/ui/panels.js";

// Every empty or broken state has one message that says what is the matter
// and what to do next: no project, parse errors, no UI tests, no Git, and too
// many nodes. A large project never draws more nodes than map.maxNodes.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "src", "cli.js");
const S = globalThis.BCA_SCENE;
const P = globalThis.BCA_PANELS;
const bca = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });

/** A copy of an example outside of any repository, to change. */
function copyOf(example, config) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-states-"));
  cpSync(path.join(root, "examples", example), directory, { recursive: true });
  if (config) writeFileSync(path.join(directory, ".bca.json"), `${JSON.stringify(config, null, 2)}\n`);
  return directory;
}

test("too many nodes: above map.maxNodes a group stands for its nodes, and the map says how to see them", async () => {
  const shown = async (maxNodes, state = {}) => {
    const directory = copyOf("multi-app", { map: { maxNodes } });
    try {
      const atlas = await new Workspace(directory, {}, { live: false }).atlas();
      assert.equal(atlas.map.maxNodes, maxNodes);
      return { atlas, scene: S.scene(atlas, S.index(atlas), { ...S.DEFAULTS, level: "objects", ...state }, undefined, { max: true }) };
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  };
  const kinds = (scene) => [...new Set(scene.entries.map(({ node }) => node.kind))];
  // Enough room: the objects themselves.
  const all = await shown(100);
  assert.equal(all.scene.most, undefined);
  const objects = all.scene.entries.length;
  assert.ok(objects > 6);
  // Less room than objects: each namespace stands for its objects.
  const modules = await shown(6);
  assert.deepEqual(modules.scene.most, { nodes: objects, max: 6, by: "modules" });
  assert.deepEqual(kinds(modules.scene), ["module"]);
  assert.match(modules.scene.summary, new RegExp(`^${objects} nodes are more than the map draws \\(map\\.maxNodes: 6\\), so each namespace stands for its objects\\. Open a namespace, or set a filter, to see single objects\\.`, "u"));
  // Less room than namespaces: each app. One app with three namespaces of two codeunits each.
  const single = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-states-"));
  try {
    writeFileSync(path.join(single, "app.json"), JSON.stringify({ id: "11111111-2222-3333-4444-555555555555", name: "One App", publisher: "Contoso", version: "1.0.0.0", idRanges: [{ from: 50000, to: 50099 }], runtime: "14.0" }));
    writeFileSync(path.join(single, ".bca.json"), JSON.stringify({ map: { maxNodes: 2 } }));
    ["A", "B", "C"].forEach((name, at) => writeFileSync(path.join(single, `${name}.al`), `namespace Contoso.${name};\n\ncodeunit ${50000 + at * 2} "${name} One"\n{\n    procedure Run()\n    var\n        Other: Codeunit "${name} Two";\n    begin\n        Other.Run();\n    end;\n}\n\ncodeunit ${50001 + at * 2} "${name} Two"\n{\n    procedure Run()\n    begin\n    end;\n}\n`));
    const atlas = await new Workspace(single, {}, { live: false }).atlas();
    const apps = S.scene(atlas, S.index(atlas), { ...S.DEFAULTS, level: "objects" }, undefined, { max: true });
    assert.deepEqual(apps.most, { nodes: 6, max: 2, by: "apps" });
    assert.deepEqual(kinds(apps), ["app"]);
    assert.match(apps.summary, /^6 nodes are more than the map draws \(map\.maxNodes: 2\), so each app stands for its objects\. Open an app, or set a filter, to see single objects\./u);
  } finally {
    rmSync(single, { recursive: true, force: true });
  }
  // No group can stand for them: the most connected stay.
  const few = await shown(2);
  assert.equal(few.scene.entries.length, 2);
  assert.match(few.scene.summary, new RegExp(`^The 2 most connected of ${objects} nodes \\(map\\.maxNodes\\)\\. Set a filter or a focus to see the others\\.`, "u"));
  // On every level, in every viewpoint, by every status: never more than map.maxNodes.
  for (const max of [6, 2]) {
    const { atlas } = await shown(max);
    const found = S.index(atlas);
    for (const level of atlas.levels.filter(({ id }) => id !== "procedures")) {
      for (const viewpoint of atlas.viewpoints) {
        for (const status of ["", ...atlas.statuses.map(({ id }) => id)]) {
          for (const form of ["2d", "list"]) {
            const scene = S.scene(atlas, found, { ...S.DEFAULTS, level: level.id, viewpoint: viewpoint.id, status, form }, undefined, { max: true });
            // The landscape has areas of its own for many objects; everything else keeps to the number.
            if (!scene.flow) assert.ok(scene.entries.length <= max, `${level.id} ${viewpoint.id} ${status}: ${scene.entries.length} > ${max}`);
          }
        }
      }
    }
  }
  // A picture keeps to it; a list as text or CSV has every object.
  const directory = copyOf("multi-app", { map: { maxNodes: 6 } });
  try {
    const workspace = new Workspace(directory, {}, { live: false });
    assert.match((await renderView(workspace, { level: "objects", format: "svg" })).content, /Contoso\.Core\.Items/u);
    assert.equal((await renderView(workspace, { level: "objects", format: "svg" })).scene.most.by, "modules");
    assert.equal((await renderView(workspace, { level: "objects", format: "csv" })).scene.most, undefined);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
  assert.equal(S.MAX_NODES, 2000, "what the map draws when .bca.json names no number");
});

test("no project: the message names the folder to give", () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-states-"));
  try {
    writeFileSync(path.join(directory, "readme.txt"), "nothing of AL\n");
    for (const command of [["view"], ["check"], ["docs", "--list"], ["export", "-o", path.join(directory, "atlas.html")]]) {
      const result = bca(command[0], directory, ...command.slice(1));
      assert.equal(result.status, 1, command[0]);
      assert.equal(result.stderr.trim().split("\n")[0], `bca: ${noProject(directory)}`, command[0]);
    }
    assert.match(noProject(directory), /^No AL objects in .*: BC Atlas reads the \.al files of an AL app\. Name the folder with app\.json \(bca view <folder>\), or open it in VS Code$/u);
    // A folder with objects that the filters leave none of: the message names the filters.
    const filtered = bca("check", path.join(root, "examples", "warehouse-app"), "--include", "nothing/**");
    assert.equal(filtered.status, 1);
    assert.match(filtered.stderr, /^bca: No AL object of .* is left by the filters \(--include, or sources\.al in \.bca\.json\)\. Leave a filter out, or widen it/u);
    const missing = bca("view", path.join(directory, "nowhere"));
    assert.match(missing.stderr, /^bca: path not found: /u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("parse errors: the check names the file, and the view says it shows what could be read", async () => {
  const directory = copyOf("warehouse-app");
  try {
    writeFileSync(path.join(directory, "Broken.al"), 'codeunit 50999 "Broken"\n{\n    procedure X(\n    begin\n  if then\n');
    const check = bca("check", directory);
    assert.equal(check.status, 1);
    assert.match(check.stdout, /ERROR {2}parse-error +The file has a syntax error, so BC Atlas read only a part of it\. Fix the syntax in the AL editor \(the AL compiler names the line\) and run again \(Broken\.al\)/u);
    const view = bca("view", directory, "--level", "apps");
    assert.equal(view.status, 0, "what could be read is shown");
    assert.equal(view.stderr.trim(), unreadNotice(["Broken.al"]));
    assert.match(unreadNotice(["Broken.al"]), /^1 file\(s\) with a syntax error \(Broken\.al\): the result shows what could be read of it\. Fix the syntax in the AL editor; bca check names every file\.$/u);
    // Start says it above the tiles.
    const atlas = await new Workspace(directory, {}, { live: false }).atlas();
    assert.deepEqual(atlas.unread, ["Broken.al"]);
    const start = P.start({ atlas, tiles: S.dashboard(atlas, S.index(atlas)) });
    assert.match(start, /data-notice="unread"><b>1 file with a syntax error:<\/b> Broken\.al\. The map shows what could be read of it; fix the syntax in the AL editor and the rest appears\./u);
    assert.doesNotMatch(P.start({ atlas: { ...atlas, unread: undefined }, tiles: S.dashboard(atlas, S.index(atlas)) }), /data-notice/u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("no UI tests: the list and Start say what a guide is written from", async () => {
  const directory = copyOf("multi-app");
  try {
    const list = bca("docs", directory, "--list");
    assert.equal(list.status, 0, list.stderr);
    assert.equal(list.stdout.trim(), noUiTests(directory));
    assert.match(noUiTests(directory), /^No AL UI tests in .*: a user guide is written from a test codeunit that drives pages \(a TestPage\)\. Add one, or name its folder as sources\.uiTests\.path in \.bca\.json$/u);
    const atlas = await new Workspace(directory, {}, { live: false }).atlas();
    assert.match(P.start({ atlas, tiles: S.dashboard(atlas, S.index(atlas)) }), /No user guide yet<\/p><p>A guide is written from an AL UI test with documentation tags\. <code>bca docs tag<\/code> drafts the tags of the tests that have none\./u);
    // A viewpoint or a status that needs guides is not offered, and asking for it says what there is.
    const process = bca("view", directory, "--viewpoint", "process");
    assert.equal(process.status, 2);
    assert.match(process.stderr, /unknown viewpoint "process"; this project has: /u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("no Git: a comparison outside a repository says so, and so does an unknown state", () => {
  const directory = copyOf("multi-app");
  try {
    for (const command of ["view", "check"]) {
      const result = bca(command, directory, "--against", "main");
      assert.equal(result.status, 1, command);
      assert.equal(result.stderr.trim().split("\n")[0], `bca: ${directory} is in no Git repository, so there is nothing to compare with. Run git init and commit, or leave --against and sources.git.against out`, command);
    }
    // Start without a comparison, when the tile is asked for.
    mkdirSync(path.join(directory, "x"), { recursive: true });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("no comparison: the tile of Start names how to set one", async () => {
  const directory = copyOf("multi-app", { dashboard: [{ tile: "changes" }] });
  try {
    const atlas = await new Workspace(directory, {}, { live: false }).atlas();
    assert.match(P.start({ atlas, tiles: S.dashboard(atlas, S.index(atlas)) }), /Nothing to compare with<\/p><p>Name a branch, tag, or commit: <code>--against main<\/code>, or <code>sources\.git\.against<\/code> in \.bca\.json\./u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
