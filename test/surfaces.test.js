import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { gitHead } from "../src/git.js";
import { APP_WRITES } from "../src/mcp.js";
import { createService } from "../src/app/service.js";
import { renderSnapshotHtml } from "../src/app/snapshot.js";
import { renderView, viewOverview } from "../src/app/view.js";
import { buildLayers } from "../src/app/layers.js";
import { Workspace } from "../src/app/workspace.js";
import "../src/app/ui/graph-layout.js";
import "../src/app/ui/graph-draw.js";
import "../src/app/ui/scene.js";
import "../src/app/ui/panels.js";

// The surfaces, tidied: the view in a chat reads and does not write, an
// exported file names its commit, the data has no schema of our own, the
// pages name the levels of the map, and a relation in the plane is a bow.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const S = globalThis.BCA_SCENE;
const P = globalThis.BCA_PANELS;
const example = (name) => new Workspace(path.join(root, "examples", name), {}, { live: false });
const source = (file) => readFileSync(path.join(root, file), "utf8");
const git = (cwd, ...args) => execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8" });

test("the view in a chat does not write .bca.json: it copies a filter, and has nothing to remove", async () => {
  // What of the service writes is what the MCP app refuses; the rest it answers.
  const service = createService(example("warehouse-app"));
  for (const method of APP_WRITES) assert.ok(service.methods.includes(method), method);
  assert.deepEqual([...APP_WRITES].sort(), ["changeSetting", "saveFilter"]);
  assert.match(source("src/mcp.js"), /APP_WRITES\.has\(method\)[\s\S]{0,200}The BC Atlas view in a chat is read only/u);

  // The filter panel: only where the page can write is there a save and a remove.
  const workspace = new Workspace(path.join(root, "examples", "multi-app"), {}, { live: false });
  const atlas = { ...await workspace.atlas(), filters: { Core: { elements: { include: ["table"] } } } };
  const found = S.index(atlas);
  const state = { ...S.DEFAULTS, level: "objects" };
  const scene = S.scene(atlas, found, state);
  const panel = (edit) => P.menus.filter({ atlas, scene, state, now: S.effective(atlas, found, state), names: { focus: "", path: "", selected: "" }, edit });
  assert.match(panel(true), /data-filter-drop="Core"/u);
  assert.match(panel(true), />Save in \.bca\.json</u);
  assert.doesNotMatch(panel(false), /data-filter-drop/u);
  assert.match(panel(false), />Copy for \.bca\.json</u);
  // The page asks the same switch for both: only VS Code edits.
  assert.match(source("src/app/ui/atlas.js"), /const EDIT = LIVE && !MCP;/u);
  assert.match(source("src/app/ui/atlas.js"), /async function saveFilter\(name\) \{[\s\S]{0,400}if \(!EDIT\) \{/u);
});

test("an exported file names the commit it was read from", async () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-commit-"));
  try {
    cpSync(path.join(root, "examples", "warehouse-app"), directory, { recursive: true });
    assert.equal(await gitHead(directory), undefined, "no repository, no commit");
    assert.equal((await renderSnapshotHtml(new Workspace(directory, {}, { live: false }))).snapshot.commit, undefined);
    git(directory, "init", "-q", "-b", "main");
    git(directory, "add", "-A");
    git(directory, "commit", "-q", "-m", "base");
    const commit = git(directory, "rev-parse", "HEAD").trim();
    assert.deepEqual(await gitHead(directory), { commit, short: commit.slice(0, 8), branch: "main", changed: 0 });
    writeFileSync(path.join(directory, "New.al"), 'codeunit 50190 "Request Archive"\n{\n}\n');
    const { snapshot } = await renderSnapshotHtml(new Workspace(directory, {}, { live: false }));
    assert.deepEqual(snapshot.commit, { commit, short: commit.slice(0, 8), branch: "main", changed: 1 });
    const said = P.menus.sync({ atlas: snapshot.atlas, scene: { view: { reads: "the source" } }, live: false, snapshot });
    assert.ok(said.includes(`from commit <code data-part="commit" title="${commit}">${commit.slice(0, 8)}</code> of <b>main</b> and 1 file changed since`), said);
    assert.doesNotMatch(P.menus.sync({ atlas: snapshot.atlas, scene: { view: { reads: "the source" } }, live: false, snapshot: { generatedAt: snapshot.generatedAt } }), /commit/u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("the data of a view has no schema of our own, and the pages name the levels of the map", async () => {
  const workspace = example("multi-app");
  const atlas = await workspace.atlas();
  assert.equal(atlas.schema, undefined);
  assert.equal(viewOverview(atlas).schema, undefined);
  for (const options of [{ level: "objects" }, { stories: true }, { story: "system" }]) {
    assert.equal(JSON.parse((await renderView(workspace, { ...options, format: "json" })).content).schema, undefined, JSON.stringify(options));
  }
  for (const file of ["src/app/atlas.js", "src/app/view.js", "src/app/ui/scene.js", "src/inspect.js"]) assert.doesNotMatch(source(file), /bc-atlas\.[a-z]+\/\d/u, file);

  const { files } = await buildLayers(workspace, { pictures: "none" });
  for (const [file, text] of files) if (file.endsWith(".md")) assert.doesNotMatch(text, /\bLayer \d/u, file);
  assert.match(files.get("README.md"), /\n## Levels\n\n[^\n]+\n\n\| Level \| Count \| Where \|\n\| --- \| ---: \| --- \|\n\| System \| 1 \| this page \|\n\| Apps \| 3 \| \[below\]\(#apps\) \|/u);
  assert.match(files.get("apps/contoso-core.md"), /^# App Contoso Core\n\n\[System\]\(\.\.\/README\.md\) › Apps\n/u);
});

test("in the plane a relation is a bow, in space a straight line; the page says the zoom in percent", async () => {
  const workspace = example("multi-app");
  // Without groups: what one group uses of another is a bow in space too.
  const flat = (await renderView(workspace, { level: "objects", form: "2d", group: "none", format: "svg" })).content;
  const space = (await renderView(workspace, { level: "objects", form: "3d", group: "none", format: "svg" })).content;
  const strokes = (svg) => [...svg.matchAll(/<path d="(M[^"]*)" fill="none" stroke=/gu)].map((match) => match[1]);
  assert.ok(strokes(flat).length > 0 && strokes(flat).every((d) => d.includes("C")), "every relation of the 2D picture is a curve");
  assert.ok(strokes(space).length > 0 && strokes(space).every((d) => !d.includes("C")), "3D keeps straight lines");

  const html = source("src/app/ui/index.html");
  assert.match(html, /<button data-zoom="reset" id="zoom-level"[^>]*>100%<\/button>/u);
  assert.match(source("src/app/ui/graph.js"), /onZoom\(percent = Math\.round\(camera\.zoom \* 100\)\)/u);
  // Find, Check, Story, and Export are on Start as on the map: only Setup hides them.
  const css = source("src/app/ui/atlas.css");
  assert.match(css, /#app\[data-area="setup"\] :is\(\.search, #check-button, #story-button, #export-button\) \{ display: none; \}/u);
  assert.doesNotMatch(css, /#app:not\(\[data-area="map"\]\) :is\(\.search/u);
});
