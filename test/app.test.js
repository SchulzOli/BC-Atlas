import test from "node:test";
import assert from "node:assert/strict";
import { fork, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

import { renderAppHtml } from "../src/app/page.js";
import { createService } from "../src/app/service.js";
import { Workspace } from "../src/app/workspace.js";
import { openParseCache, parseCacheFile } from "../src/parse-cache.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "src", "cli.js");
const workspace = path.join(root, "examples", "multi-app");

function copyWorkspace() {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-app-"));
  cpSync(workspace, directory, { recursive: true });
  return directory;
}

function deepFreeze(value, seen = new Set()) {
  if (!value || typeof value !== "object" || seen.has(value)) return value;
  seen.add(value);
  for (const key of Reflect.ownKeys(value)) deepFreeze(value[key], seen);
  return Object.freeze(value);
}

// The view shares the one resolved model instead of copying it; a write to
// it would throw here (modules are strict).
test("the atlas only reads the shared model", async () => {
  const directory = copyWorkspace();
  try {
    const shared = new Workspace(directory);
    deepFreeze((await shared.model()).model);
    await shared.overview();
    await shared.levels();
    const atlas = await shared.atlas();
    const object = atlas.nodes.find(({ kind, external }) => kind === "object" && !external);
    assert.ok((await shared.inside(object.id)).nodes.length >= 0);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("the service answers the view and the editor from one analysis", async () => {
  const service = createService(new Workspace(workspace));
  const overview = await service.call("overview");
  assert.equal(overview.title, "multi-app");
  assert.equal(overview.projectRoot, workspace);
  assert.equal(overview.summary.objects, 12);
  assert.equal(overview.architecture, undefined, "no target architecture: what is shown is what the source has");
  assert.equal(overview.health.passed, true);
  assert.match(overview.sources[0][1], /5 files with 12 objects/u, "what everything is read from");

  const health = await service.call("health");
  const finding = health.findings.find(({ rule, message }) => rule === "undocumented-public-api" && message.includes("CON Item Sync"));
  assert.ok(finding.object, "findings link to the object at their location");

  const objects = await service.call("objects");
  assert.equal(objects.length, 12);
  const sync = objects.find(({ label }) => label === "CON Item Sync");
  assert.equal(sync.component, undefined);
  assert.equal(finding.object, sync.id);

  const detail = await service.call("object", { id: sync.id });
  assert.deepEqual(detail.uses.map(({ label }) => label), ["CON Item"]);
  assert.match(detail.source.file, /ItemSync\.al$/u);
  assert.ok(detail.members.procedures.length > 0);
  await assert.rejects(service.call("object", { id: "nope" }), /object not found/u);

  for (const removed of ["lenses", "architecture", "adoptArchitecture", "updateBaseline", "compareArchitecture", "deleteEverything"]) await assert.rejects(service.call(removed), /unknown method/u);
});

test("the atlas is everything read from the source as one graph", async () => {
  const service = createService(new Workspace(workspace));
  const atlas = await service.call("atlas");
  assert.equal(atlas.title, "multi-app");
  assert.deepEqual({ objects: atlas.summary.objects, apps: atlas.summary.apps, passed: atlas.summary.health.passed }, { objects: 12, apps: 3, passed: true });
  assert.deepEqual(atlas.sources.map(([term]) => term), ["AL source", "app.json", "Symbol packages", "Settings"]);

  // Nodes of every kind there is, each with a name and a color.
  const count = (kind) => atlas.nodes.filter((node) => node.kind === kind && !node.external).length;
  assert.deepEqual({ object: count("object"), app: count("app"), component: count("component"), module: count("module") }, { object: 12, app: 3, component: 0, module: 4 });
  assert.ok(atlas.nodes.some(({ kind }) => kind === "rule"), "the rules of the health check are nodes");
  assert.equal(new Set(atlas.nodes.map(({ id }) => id)).size, atlas.nodes.length, "every node once");
  assert.ok(atlas.nodes.every(({ label, kind, color }) => label && kind && /^#[0-9a-f]{6}$/iu.test(color)));
  assert.ok(atlas.nodes.some(({ external, label }) => external && label === "Customer"), "what the workspace refers to in other apps is there, marked");

  // Relations point at nodes and at their kind; every kind has a color.
  assert.ok(atlas.edges.every(([from, to, relation, weight]) => atlas.nodes[from] && atlas.nodes[to] && from !== to && atlas.relations[relation] && weight > 0));
  assert.ok(atlas.relations.every(({ kind, color }) => kind && /^#[0-9a-f]{6}$/iu.test(color)));
  const related = (from, to) => atlas.edges.filter(([a, b]) => atlas.nodes[a].label === from && atlas.nodes[b].label === to).map(([, , relation]) => atlas.relations[relation].kind).sort();
  assert.deepEqual(related("CON Item Sync", "CON Item"), ["reads", "uses", "writes"], "one relation per kind, not one line for all");
  assert.deepEqual(related("Contoso Integration", "Contoso Core"), ["undeclared"]);
  assert.deepEqual(related("Contoso Sales", "Contoso Core"), ["declared"]);
  assert.deepEqual(related("Contoso.Core.Pricing", "Contoso.Core.Items"), ["depends on"]);

  // An object carries what the view says about it.
  const sync = atlas.nodes.find(({ label }) => label === "CON Item Sync");
  assert.deepEqual(
    { type: sync.type, app: sync.app, namespace: sync.namespace, level: sync.level, canBe: sync.canBe, file: sync.file, line: sync.line },
    { type: "codeunit", app: "Contoso Integration", namespace: "Contoso.Integration", level: "public", canBe: "internal", file: "integration/ItemSync.al", line: 6 }
  );

  // Three switches choose the part of the one graph that shows: how close, which relationships, what the colors say.
  assert.equal(atlas.lenses, undefined, "no lenses: a lens of earlier versions is a combination of the switches");
  assert.deepEqual(atlas.levels.map(({ id }) => id), ["landscape", "apps", "modules", "objects", "procedures"]);
  assert.deepEqual(atlas.viewpoints.map(({ id }) => id), ["layered", "information", "cooperation", "structure", "usage", "motivation", "implementation", "organization"]);
  assert.deepEqual(atlas.statuses.map(({ id }) => id), ["health", "permissions", "coupling", "cohesion", "propagation", "visibility"], "one with nothing to say is left out: this project has no guides");
  const kinds = new Set(atlas.relations.map(({ kind }) => kind));
  for (const level of atlas.levels) assert.ok(level.title && level.summary && level.reads, `${level.id} says what it shows and what it reads`);
  for (const viewpoint of atlas.viewpoints) {
    assert.ok(viewpoint.title && viewpoint.summary && viewpoint.reads, `${viewpoint.id} says what it shows and what it reads`);
    assert.ok(viewpoint.relations.length > 0 && viewpoint.relations.every((kind) => kind === "*" || kinds.has(kind)), `${viewpoint.id} names relations that exist`);
  }
  for (const status of atlas.statuses) assert.ok(status.title && status.summary, status.id);
  assert.ok(atlas.objectRelations.includes("source"), "every relation between objects, also a page's source table");

  // Findings point at the nodes they are about: the rule and the object.
  const finding = atlas.findings.find(({ rule, message }) => rule === "undocumented-public-api" && message.includes("CON Item Sync"));
  assert.deepEqual(finding.nodes.map((index) => atlas.nodes[index].label), ["undocumented-public-api", "CON Item Sync"]);
  assert.equal(finding.severity, "info");
  assert.equal(atlas.nodes[finding.nodes[0]].severity, "info", "a rule is as severe as its worst finding");
  assert.ok(atlas.findings.every(({ nodes }) => nodes.every((index) => atlas.nodes[index])));

  // Stories: walks through the graph, generated from the same source.
  assert.deepEqual(atlas.stories.map(({ id }) => id), ["system", "fix"]);
  const has = (list, id) => id === undefined || list.some((item) => item.id === id);
  for (const story of atlas.stories) {
    assert.ok(story.title && story.summary && story.steps.length > 0);
    assert.ok(story.steps.every(({ title, text, view, nodes }) => title && text && has(atlas.levels, view.level) && has(atlas.viewpoints, view.viewpoint) && has(atlas.statuses, view.status) && nodes.every((index) => atlas.nodes[index])), `${story.id}: every step has a text, a view, and nodes that exist`);
  }
  // The story of the system starts with how it works, then what it is made of.
  const [how, first] = atlas.stories[0].steps;
  assert.deepEqual([how.title, how.view], ["How it works", { level: "landscape" }]);
  assert.match(how.text, /^From left to right: 3 application interfaces, 5 application components, 3 data objects\. The interfaces run the components, and the components read and write the data objects\./u);
  assert.match(first.text, /^12 objects in 3 apps: 5 codeunits, 3 tables, 2 pages, 1 interface, 1 permissionset\./u);
  assert.equal(atlas.changes, undefined);
  assert.equal(atlas.architecture, undefined);

  // One object from the inside: its procedures, and what each does with other objects.
  const inside = await service.call("inside", { id: sync.id });
  assert.deepEqual(inside.nodes.map(({ label, type, kind, parent }) => ({ label, type, kind, parent })), [{ label: "Sync(Code[20])", type: "procedure", kind: "member", parent: sync.id }]);
  const item = atlas.nodes.find(({ label, type }) => label === "CON Item" && type === "table");
  const does = inside.edges.filter(([from, to]) => from === inside.nodes[0].id && to === item.id).map(([, , relation]) => inside.relations[relation].kind).sort();
  assert.deepEqual(does, ["reads", "writes"], "the procedure reads and writes the table");
  await assert.rejects(service.call("inside", { id: "nope" }), /object not found/u);
});

test("the workspace keeps parse results on disk and parses only changed files again", async () => {
  const directory = copyWorkspace();
  const cacheDirectory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-parse-cache-"));
  const previous = process.env.BCA_CACHE_DIR;
  process.env.BCA_CACHE_DIR = cacheDirectory;
  try {
    const first = new Workspace(directory);
    const objects = (await first.overview()).summary.objects;
    assert.equal(await first.flush(), true);
    assert.ok(existsSync(parseCacheFile(directory)));

    // The next editor session reads every file's objects from disk.
    const second = new Workspace(directory);
    assert.equal((await second.parseCache()).size, 5);
    assert.equal((await second.overview()).summary.objects, objects);
    assert.equal(await second.flush(), false, "nothing was parsed, so nothing is written");

    // A changed file is parsed again; its old entry is dropped.
    const file = path.join(directory, "sales", "Quotes.al");
    writeFileSync(file, `${readFileSync(file, "utf8")}\n// changed\n`);
    second.reset();
    await second.overview();
    assert.ok(second.pendingSave, "in an editor the write waits until the saves have settled");
    assert.equal(await second.flush(), true);
    assert.equal((await openParseCache(directory)).size, 5);

    // A damaged file starts over instead of failing.
    writeFileSync(parseCacheFile(directory), "not a cache");
    assert.equal((await openParseCache(directory)).size, 0);
    assert.equal((await new Workspace(directory).overview()).summary.objects, objects);
  } finally {
    if (previous === undefined) delete process.env.BCA_CACHE_DIR;
    else process.env.BCA_CACHE_DIR = previous;
    rmSync(directory, { recursive: true, force: true });
    rmSync(cacheDirectory, { recursive: true, force: true });
  }
});

test("the worker process answers requests over IPC, for editors", async () => {
  const child = fork(path.join(root, "src", "app", "worker.js"), [workspace, "{}"], { stdio: ["ignore", "ignore", "inherit", "ipc"] });
  const replies = new Map();
  const ready = new Promise((resolve) => child.once("message", resolve));
  child.on("message", (message) => replies.get(message.id)?.(message));
  const request = (id, method, params) => new Promise((resolve) => {
    replies.set(id, resolve);
    child.send({ id, method, params });
  });
  try {
    assert.ok((await ready).methods.includes("overview"));
    assert.equal((await request(1, "overview")).result.summary.objects, 12);
    assert.match((await request(2, "object", { id: "nope" })).error, /object not found/u);
  } finally {
    child.disconnect();
  }
});

test("in VS Code the view talks to the extension and carries its Content-Security-Policy", () => {
  const html = renderAppHtml({ mode: "vscode", csp: "default-src 'none'" });
  assert.match(html, /window\.BCA_APP = \{"mode":"vscode"/u);
  assert.match(html, /<meta http-equiv="Content-Security-Policy" content="default-src 'none'">/u);
  assert.match(html, /acquireVsCodeApi\(\)/u);
  assert.throws(() => renderAppHtml({ mode: "live" }), /unknown page mode/u);
});

test("in VS Code the view inherits the editor's color theme", () => {
  const html = renderAppHtml({ mode: "vscode", csp: "default-src 'none'" });
  assert.match(html, /<html lang="en" data-host="vscode">/u);
  for (const [token, variable] of [
    ["--bg", "--vscode-editor-background"], ["--text", "--vscode-foreground"], ["--accent", "--vscode-button-background"],
    ["--border", "--vscode-panel-border"], ["--font", "--vscode-font-family"], ["--mono", "--vscode-editor-font-family"],
    ["--selected", "--vscode-list-activeSelectionBackground"], ["--error", "--vscode-editorError-foreground"]
  ]) {
    assert.match(html, new RegExp(`${token}: var\\(${variable}`, "u"), `${token} follows ${variable}`);
  }
  assert.match(html, /body\.vscode-high-contrast[\s\S]*--accent: var\(--vscode-focusBorder/u, "high contrast themes use their contrast colors");
  assert.match(html, /:root\[data-host="vscode"\] \{ --canvas: var\(--bg\);/u, "the map lies on the editor's background");
  assert.doesNotMatch(html, /@font-face/u, "and is set in the editor's font");

  const exported = renderAppHtml({ mode: "static", snapshot: {} });
  assert.match(exported, /<html lang="en">/u, "an exported file keeps the BC Atlas design");
  assert.match(exported, /@font-face \{[^}]*font-family: "Hanken Grotesk"[^}]*url\(data:font\/woff2;base64,/u, "with its font in the file");
});

test("the app is one page with three areas, and the map fills the view", () => {
  const html = renderAppHtml({ mode: "vscode", csp: "default-src 'none'" });
  const body = html.slice(html.indexOf("<body>"), html.indexOf("<script>"));
  assert.match(body, /<header id="bar" role="toolbar"/u);
  assert.match(body, /<div id="graph"><\/div>/u);
  // Three areas: Start, Map, Setup. No side bar, no list of pages.
  assert.deepEqual([...body.matchAll(/<button data-area="(\w+)"/gu)].map(([, area]) => area), ["start", "map", "setup"]);
  assert.match(body, /<main id="start" class="page"[^>]* hidden><\/main>\s*<main id="setup" class="page"[^>]* hidden><\/main>/u);
  assert.doesNotMatch(body, /role="tablist"|id="sidebar"|id="lens-button"/u);
  // Top left where the map looks: the level, the viewpoint, the status, and the way that was gone.
  assert.match(body, /<div id="where" class="corner">\s*<div class="segments float" id="levels"[^\n]+\n\s*<button class="pill float menu" id="viewpoint-button"[^\n]+\n\s*<button class="pill float menu" id="status-button"[^\n]+\n\s*<button class="pill float menu" id="compare-button"[^\n]+\n\s*<button class="pill float menu" id="filter-button"[^\n]+\n\s*<span id="shows"[^>]* hidden><\/span>\s*<nav id="trail"[^>]* hidden><\/nav>\s*<div id="chips"/u);
  assert.match(html, /history\[moved \? "pushState" : "replaceState"\]/u, "a step to another place is one Back takes back");
  assert.match(html, /addEventListener\("popstate", followAddress\)/u);
  // The picture after a step starts from the picture before it.
  assert.match(html, /const before = graph\?\.snapshot\(\);[\s\S]{0,260}from: before,/u);
  // Top right how it is drawn.
  assert.match(body, /<div id="how" class="corner">\s*<div class="segments float" id="forms"/u);
  assert.deepEqual([...body.matchAll(/data-form="(\w+)"/gu)].map(([, form]) => form), ["2d", "diagram", "3d", "list"], "any part of the map in four forms");
  assert.deepEqual([...body.matchAll(/data-menu="(\w+)"/gu)].map(([, menu]) => menu), ["story", "export", "sync", "viewpoint", "status", "compare", "filter", "view"]);
  // What floats on the map starts hidden: what shows, the selected node, the story.
  for (const id of ["shows", "inspector", "story"]) assert.match(body, new RegExp(`id="${id}" class="(pill )?float"[^>]* hidden>`, "u"));
  assert.match(html, /root\.BCA_GRAPH = \{ create, drawing, seed, step, random, layered \}/u, "the graph is part of the file");
  // What shows and how it reads as text is one module, shared with `bca view` (test/view.test.js).
  assert.ok(html.indexOf("root.BCA_SCENE = {") > html.indexOf("root.BCA_GRAPH = {") && html.indexOf("const S = BCA_SCENE;") > html.indexOf("root.BCA_SCENE = {"), "graph, scene, then the view");
  // The whole state of the page is in its address, and the editor hears of it.
  assert.match(html, /const DEFAULTS = Object\.freeze\(\{ area: "map", level: "landscape", viewpoint: "layered", status: "", form: "", q: "", sel: ""/u, "the map opens on the landscape, in the form its level reads best in");
  assert.match(html, /vscode\.postMessage\(\{ type: "state", area: state\.area, view: said\(\), story: state\.story \}\)/u);
  // Everything that shows can be saved.
  for (const format of ["png", "svg", "nodes", "relations", "view", "docs", "link"]) assert.ok(html.includes(`["${format}", "`), `export: ${format}`);
});

test("bca export writes the app as one offline file with the whole atlas", () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-export-"));
  try {
    const output = path.join(directory, "atlas.html");
    const result = spawnSync(process.execPath, [cli, "export", workspace, "-o", output], { encoding: "utf8", timeout: 180_000 });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr + result.stdout, /multi-app: 12 object\(s\), health passed\./u);
    const html = readFileSync(output, "utf8");
    assert.match(html, /window\.BCA_APP = \{"mode":"static"/u);
    assert.match(html, /<title>multi-app · BC Atlas<\/title>/u);
    assert.doesNotMatch(html, /"token"/u);
    const packed = /window\.BCA_SNAPSHOT_GZIP = "([A-Za-z0-9+/=]+)";/u.exec(html)[1];
    const text = gunzipSync(Buffer.from(packed, "base64")).toString("utf8");
    const snapshot = JSON.parse(text);
    // In a repository the file names its commit (test/surfaces.test.js).
    assert.deepEqual(Object.keys(snapshot).filter((key) => key !== "commit"), ["generatedAt", "atlas", "inside"]);
    assert.equal(snapshot.atlas.summary.objects, 12);
    assert.equal(snapshot.atlas.live, false);
    assert.ok(!text.includes(JSON.stringify(workspace).slice(1, -1)), "no local paths in a file meant to be shared");
    assert.ok(snapshot.atlas.levels.length === 5 && snapshot.atlas.viewpoints.length === 8 && snapshot.atlas.stories.length >= 2 && snapshot.atlas.findings.length > 0);
    // What is inside every object comes along, so a double click works offline.
    const objects = snapshot.atlas.nodes.filter(({ kind, external }) => kind === "object" && !external);
    const withMembers = objects.filter(({ id }) => snapshot.inside[id]);
    assert.ok(withMembers.length >= 5 && withMembers.length <= objects.length);
    assert.ok(Object.values(snapshot.inside).every(({ nodes, edges, relations }) => (nodes.length || edges.length) && edges.every(([, , relation]) => relations[relation])));
    // The canvas of the builder (React Flow) comes along, so the file builds flows offline too.
    assert.ok(html.length < 900_000, `one small file (${html.length} bytes)`);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("the view is the same page in VS Code, as an MCP App, and as a file: every request it makes is answered in each", () => {
  const vscodePage = renderAppHtml({ mode: "vscode" });
  const mcpPage = renderAppHtml({ mode: "mcp" });
  // One page: the MCP App is the page of the extension with the adapter for its host in front.
  assert.ok(mcpPage.includes('data-host="mcp"') && mcpPage.includes("window.BCA_MCP_HOST"));
  assert.ok(!vscodePage.includes("window.BCA_MCP_HOST ="), "the adapter is only in the MCP App");
  const body = (html) => html.slice(html.indexOf('<div id="app"'), html.lastIndexOf("</main>"));
  assert.ok(body(vscodePage).includes('id="levels"') && body(vscodePage).includes('id="setup"'));
  assert.equal(body(mcpPage), body(vscodePage));
  // Every method the page calls is one the service has, or one the host answers itself.
  const service = createService(new Workspace(fileURLToPath(new URL("../examples/warehouse-app", import.meta.url)), {}, { live: true }));
  const page = ["atlas.js", "host.js"].map((name) => readFileSync(new URL(`../src/app/ui/${name}`, import.meta.url), "utf8")).join("\n");
  const called = [...new Set([...page.matchAll(/\bcall\("(\w+)"/gu)].map(([, method]) => method))];
  const hostOnly = ["openFile", "saveFile"];
  assert.deepEqual(called.slice().sort(), ["atlas", "changeSetting", "compare", "compareStates", "inside", "openFile", "refresh", "saveFile", "saveFilter"]);
  for (const method of called) assert.ok(service.methods.includes(method) || hostOnly.includes(method), `the view calls ${method}, which no host answers`);
  // Both hosts answer the two that are theirs.
  const extension = readFileSync(new URL("../vscode/src/extension.js", import.meta.url), "utf8");
  const server = readFileSync(new URL("../src/mcp.js", import.meta.url), "utf8");
  for (const method of hostOnly) {
    assert.ok(extension.includes(`async ${method}(`), `the extension answers ${method}`);
    assert.ok(server.includes(`method === "${method}"`), `the MCP server answers ${method}`);
  }
});

// The page in a real browser: every menu opens and a selected node shows its facts, without an
// error of the page. Runs where Playwright with Chromium is installed; with BCA_BROWSER_TEST set
// (one CI job), a missing Playwright fails the test instead of skipping it.
let chromium;
try {
  ({ chromium } = (await import("node:module")).createRequire(import.meta.url)("playwright"));
} catch {
  chromium = undefined;
}
test("the exported page works in a browser: the three areas, a selection, every menu, and every level, viewpoint, and status", { skip: !chromium && !process.env.BCA_BROWSER_TEST && "Playwright is not installed" }, async () => {
  assert.ok(chromium, "BCA_BROWSER_TEST is set, but Playwright is not installed");
  const { renderSnapshotHtml } = await import("../src/app/snapshot.js");
  const { html, snapshot } = await renderSnapshotHtml(new Workspace(workspace, {}, { live: false }));
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-browser-"));
  const file = path.join(directory, "atlas.html");
  writeFileSync(file, html);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const sync = snapshot.atlas.nodes.find(({ label }) => label === "CON Item Sync");
    const failed = () => page.evaluate(() => document.body.innerText.includes("BC Atlas could not show this"));
    const address = () => page.evaluate(() => Object.fromEntries(new URLSearchParams(location.hash.slice(1))));
    const settled = () => page.waitForTimeout(150);
    await page.goto(`file://${file}#${new URLSearchParams({ level: "objects", sel: sync.id })}`);
    await page.waitForSelector("#inspector:not([hidden])");
    assert.match(await page.innerText("#inspector"), /CON Item Sync[\s\S]*Contoso\.Integration/u, "the selected node shows its facts");
    // An exported file without a comparison has nothing to compare: the switch says so and does not open.
    assert.equal(await page.getAttribute('[data-menu="compare"]', "aria-disabled"), "true");
    for (const menu of ["story", "export", "sync", "viewpoint", "status", "filter", "view"]) {
      await page.click(`[data-menu="${menu}"]`);
      assert.ok(await page.isVisible("#popover"), `${menu} opens`);
      await page.keyboard.press("Escape");
      assert.ok(await page.isHidden("#popover"), `${menu} closes`);
    }

    // The procedures are those of one object: the selected one.
    await page.click('#levels button[data-level="procedures"]');
    await settled();
    assert.deepEqual([(await address()).inside, await page.getAttribute('#levels button[data-level="procedures"]', "aria-checked")], [sync.id, "true"]);
    assert.match(await page.innerText("#trail"), /CON Item Sync/u, "the way that was gone is in the trail");

    // Every level, every viewpoint, every status: by its switch on the map.
    for (const { id } of snapshot.atlas.levels.filter((level) => level.id !== "procedures")) {
      await page.click(`#levels button[data-level="${id}"]`);
      await settled();
      assert.equal((await address()).level ?? "landscape", id);
      assert.equal(await page.getAttribute(`#levels button[data-level="${id}"]`, "aria-checked"), "true");
      assert.equal(await failed(), false, `the level ${id} shows`);
    }
    for (const level of ["objects", "modules", "apps", "landscape"]) {
      await page.click(`#levels button[data-level="${level}"]`);
      for (const { id, title } of snapshot.atlas.viewpoints) {
        await page.click('[data-menu="viewpoint"]');
        await page.click(`[data-set-viewpoint="${id}"]`);
        await settled();
        assert.equal((await address()).viewpoint ?? "layered", id);
        assert.equal(await page.innerText("#viewpoint-name"), title);
        assert.equal(await failed(), false, `${level}: the viewpoint ${id} shows`);
      }
      for (const { id, title } of [...snapshot.atlas.statuses, { id: "", title: "None" }]) {
        await page.click('[data-menu="status"]');
        await page.click(`[data-set-status="${id}"]`);
        await settled();
        assert.equal((await address()).status ?? "", id);
        assert.equal(await page.innerText("#status-name"), title);
        assert.equal(await failed(), false, `${level}: the status ${id || "none"} shows`);
      }
    }
    // By its address: every combination of the three switches.
    for (const level of snapshot.atlas.levels.filter(({ id }) => id !== "procedures")) {
      for (const viewpoint of snapshot.atlas.viewpoints) {
        for (const status of snapshot.atlas.statuses) {
          await page.goto(`file://${file}#${new URLSearchParams({ level: level.id, viewpoint: viewpoint.id, status: status.id, check: "1" })}`);
          await page.waitForTimeout(40);
          assert.equal(await failed(), false, `${level.id}, ${viewpoint.id}, ${status.id} shows`);
        }
      }
    }

    // Start: how the project stands, and the ways into the map. Setup: what the words mean.
    await page.click('#areas button[data-area="start"]');
    await page.waitForSelector("#start:not([hidden])");
    assert.ok(await page.isHidden("#stage"));
    assert.match(await page.innerText("#start"), /multi-app[\s\S]*12 objects in 3 apps[\s\S]*Check passed[\s\S]*Information Structure\s+8 nodes, 9 relations/u);
    await page.click(`#start .way[data-go*='"viewpoint":"information"']`);
    await page.waitForSelector("#stage:not([hidden])");
    assert.deepEqual(await address(), { level: "objects", viewpoint: "information" }, "a way of Start leads into the map");
    assert.equal(await page.innerText("#shows"), "8 nodes, 9 relations", "to what it promised");
    assert.match(await page.getAttribute("#shows", "title"), /^Information Structure: /u);
    await page.click('#areas button[data-area="setup"]');
    await page.waitForSelector("#setup:not([hidden])");
    assert.match(await page.innerText("#setup"), /Read from[\s\S]*Levels[\s\S]*Viewpoints[\s\S]*Statuses[\s\S]*Elements[\s\S]*Application Component[\s\S]*Relationships/iu);
    assert.equal((await address()).area, "setup");
    await page.goBack();
    await page.waitForSelector("#stage:not([hidden])");
    assert.equal((await address()).area, undefined, "Back leads to the map again");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("an exported file opens at a journey or a user guide, and its own address still wins", { skip: !chromium && !process.env.BCA_BROWSER_TEST && "Playwright is not installed" }, async () => {
  assert.ok(chromium, "BCA_BROWSER_TEST is set, but Playwright is not installed");
  const { renderSnapshotHtml } = await import("../src/app/snapshot.js");
  const { startOf } = await import("../src/commands/export.js");
  const warehouse = new Workspace(fileURLToPath(new URL("../examples/warehouse-app", import.meta.url)), {}, { live: false });
  const atlas = await warehouse.atlas();
  assert.equal(startOf(atlas, "journey-inbound-warehouse-request"), "story=journey-inbound-warehouse-request");
  assert.equal(startOf(atlas, "warehouse-request-process"), "level=objects&viewpoint=usage&sel=guide%3A%3Awarehouse-request-process");
  assert.equal(startOf(atlas, "information"), "level=objects&viewpoint=information");
  assert.equal(startOf(atlas, "guides"), "level=objects&status=guides");
  assert.throws(() => startOf(atlas, "nope"), /--open nope is no part of the map, story, or user guide of this project; use one of: landscape, apps, modules, objects, /u);
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-open-"));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const journey = path.join(directory, "journey.html");
    writeFileSync(journey, (await renderSnapshotHtml(warehouse, { start: startOf(atlas, "journey-inbound-warehouse-request") })).html);
    await page.goto(`file://${journey}`);
    await page.waitForSelector("#story:not([hidden])");
    assert.match(await page.innerText("#story"), /Create a new Warehouse Request[\s\S]*1 \/ 2/u, "the journey plays from its first stage");

    const guide = path.join(directory, "guide.html");
    writeFileSync(guide, (await renderSnapshotHtml(warehouse, { start: startOf(atlas, "warehouse-request-process") })).html);
    await page.goto(`file://${guide}`);
    await page.waitForSelector("#inspector:not([hidden])");
    assert.match(await page.innerText("#inspector"), /User guide[\s\S]*Process an existing warehouse request[\s\S]*Warehouse Worker/iu, "the guide is selected");

    await page.goto(`file://${guide}#level=objects&viewpoint=information`);
    await page.waitForTimeout(200);
    assert.ok(await page.isHidden("#inspector"), "a link with its own address opens there");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
