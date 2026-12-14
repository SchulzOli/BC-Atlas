import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createService } from "../src/app/service.js";
import { renderSnapshotHtml } from "../src/app/snapshot.js";
import { renderView } from "../src/app/view.js";
import { Workspace } from "../src/app/workspace.js";
import { parseConfig } from "../src/config.js";

// Filters in one place: the scope, the focus with its depth, direction, and
// path, the elements, the relationships, and the state. The page, `bca view`,
// and .bca.json share one filter: a filter saved from the page gives the same
// nodes in `bca view` and in the exported file.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const multi = new Workspace(path.join(root, "examples", "multi-app"), {}, { live: false });
const S = globalThis.BCA_SCENE;
const labels = (scene) => scene.entries.map(({ node }) => node.label).sort();
const kinds = (scene) => [...new Set(scene.edges.map(([, , kind]) => scene.kinds[kind].kind))].sort();

test("a scope, elements, relationships, and a state filter every level the same way", async () => {
  const atlas = await multi.atlas();
  const found = S.index(atlas);
  const show = (state) => S.scene(atlas, found, { ...S.DEFAULTS, level: "objects", ...state });
  const all = show({});

  // The scope: an app, a namespace with what is below it, one namespace, an object, a name with *; "!" leaves out.
  const core = show({ in: "app:Contoso Core" });
  assert.ok(core.entries.length > 0 && core.entries.every(({ node }) => node.app === "Contoso Core"));
  assert.deepEqual(labels(show({ in: "namespace:Contoso.Core" })), labels(core), "a namespace holds what is below it");
  assert.ok(show({ in: "module:Contoso.Core" }).entries.length === 0, "module: is one namespace only");
  assert.ok(show({ in: "module:Contoso.Core.Items" }).entries.every(({ node }) => node.namespace === "Contoso.Core.Items"));
  assert.deepEqual(labels(show({ in: "table:CON Item|table:CON Price Group" })), ["CON Item", "CON Price Group"]);
  assert.ok(show({ in: "!*Sales*" }).entries.every(({ node }) => !/Sales/u.test(`${node.app} ${node.namespace} ${node.label}`)));
  assert.ok(show({ in: "Contoso Core|!CON Item" }).entries.every(({ node }) => node.app === "Contoso Core" && node.label !== "CON Item"));

  // Elements and relationships by their ArchiMate name or by what AL calls them.
  assert.ok(show({ only: "table" }).entries.every(({ node }) => node.type === "table"));
  assert.deepEqual(labels(show({ only: "DataObject" })), labels(show({ only: "table" })), "a table is a data object");
  assert.ok(show({ only: "!page" }).entries.every(({ node }) => node.type !== "page"));
  assert.deepEqual(kinds(show({ only: "calls" })), ["calls"]);
  assert.deepEqual(kinds(show({ only: "Triggering" })), ["calls", "subscribes"], "calls and events are triggering relationships");
  assert.ok(!kinds(show({ only: "!permits" })).includes("permits"));
  assert.equal(show({ only: "calls" }).entries.length, all.entries.length, "a relationship filter leaves the nodes");

  // The state: the worst finding of a node.
  const warned = show({ state: "warning" });
  assert.ok(warned.entries.length > 0 && warned.entries.every(({ at }) => found.worst(at) === "warning"));
  assert.equal(show({ state: "error|warning|info" }).entries.length + show({ state: "none" }).entries.length, all.entries.length);

  // The same filter on the other levels: the landscape, the namespaces, the apps.
  assert.ok(show({ level: "landscape", in: "app:Contoso Core" }).entries.every(({ node }) => node.app === "Contoso Core"));
  assert.deepEqual(labels(show({ level: "modules", in: "app:Contoso Core" })), ["Contoso.Core.Items", "Contoso.Core.Pricing"]);
  assert.deepEqual(labels(show({ level: "apps", in: "app:Contoso Core" })), ["Contoso Core"]);
  assert.ok(labels(show({ level: "modules", only: "table" })).includes("Contoso.Core.Items"), "a namespace is in with one of its objects");
  assert.ok(!labels(show({ level: "modules", only: "table" })).includes("Contoso.Core.Pricing"), "and out without one");

  // Dim: nothing goes away; what the filter leaves out steps back, and a search works among the rest.
  const dimmed = show({ in: "app:Contoso Core", dim: "1" });
  assert.equal(dimmed.entries.length, all.entries.length);
  assert.equal(dimmed.dimmed.size, all.entries.length - core.entries.length, "what is not in the scope steps back");
  assert.ok([...dimmed.dimmed].every((at) => dimmed.entries[at].node.app !== "Contoso Core"));
  const lit = S.highlight(atlas, dimmed, { ...S.DEFAULTS, in: "app:Contoso Core", dim: "1" });
  assert.deepEqual([...lit].map((at) => dimmed.entries[at].node.label).sort(), [...new Set(labels(core))]);
  assert.equal(S.highlight(atlas, all, { ...S.DEFAULTS }), undefined, "without a filter nothing steps back");
});

test("a focus has a depth, a direction, and a path to another node", async () => {
  const atlas = await multi.atlas();
  const found = S.index(atlas);
  const id = (label, type) => atlas.nodes.find((node) => node.label === label && (!type || node.type === type)).id;
  const show = (state) => S.scene(atlas, found, { ...S.DEFAULTS, level: "objects", ...state });
  const item = id("CON Item", "table");
  const near = show({ focus: item });
  const into = show({ focus: item, direction: "in" });
  const out = show({ focus: item, direction: "out" });
  const at = (scene) => scene.place.get(item);
  assert.ok(into.edges.every(([, to]) => to === at(into)), "in: only what leads to the node");
  assert.ok(out.edges.every(([from]) => from === at(out)), "out: only what it leads to");
  assert.deepEqual([...new Set([...labels(into), ...labels(out)])].sort(), [...new Set(labels(near))], "both sides together are what is near");
  assert.ok(show({ focus: item, depth: "2" }).entries.length > near.entries.length);
  assert.ok(show({ focus: item, depth: "2", direction: "out" }).entries.length <= show({ focus: item, depth: "2" }).entries.length);

  // The shortest ways from one node to another.
  const path2 = show({ focus: id("CON Quote Export"), path: id("CON Price Group") });
  assert.deepEqual(labels(path2), ["CON Item", "CON Price Group", "CON Quote Export", "CON Sales Quote"]);
  // Against the direction of the relations there is no way: the two ends stay.
  assert.deepEqual(labels(show({ focus: id("CON Price Group"), path: id("CON Quote Export"), direction: "out" })), ["CON Price Group", "CON Quote Export"]);
});

test("bca view takes the same filters: --in, --only, --state, --direction, --path, --dim, --filter", async () => {
  const data = async (options) => JSON.parse((await renderView(multi, { level: "objects", format: "json", ...options })).content);
  const names = (view) => view.nodes.map(({ label }) => label).sort();
  const atlas = await multi.atlas();
  const found = S.index(atlas);
  const scene = (state) => labels(S.scene(atlas, found, { ...S.DEFAULTS, level: "objects", ...state }));
  assert.deepEqual(names(await data({ in: ["app:Contoso Core", "!CON Item"] })), scene({ in: "app:Contoso Core|!CON Item" }));
  assert.deepEqual(names(await data({ in: "app:Contoso Core,!CON Item" })), scene({ in: "app:Contoso Core|!CON Item" }), "comma-separated");
  assert.deepEqual(names(await data({ only: "table,!relates" })), scene({ only: "table" }));
  assert.deepEqual(names(await data({ state: "warning,info" })), scene({ state: "warning|info" }));
  const way = await data({ focus: "codeunit:CON Quote Export", path: "table:CON Price Group" });
  assert.deepEqual(names(way), ["CON Item", "CON Price Group", "CON Quote Export", "CON Sales Quote"]);
  assert.equal(names(await data({ focus: "table:CON Item", direction: "out" })).length, 2);
  // A filter without a level shows the landscape, filtered.
  assert.match((await renderView(multi, { in: "app:Contoso Core", format: "text" })).content, /multi-app: Landscape/u);
  // A picture dims; a list holds what is left.
  const picture = await renderView(multi, { level: "objects", in: "app:Contoso Core", dim: true, format: "svg" });
  assert.equal(picture.scene.entries.length, 13);
  assert.equal(picture.scene.dimmed.size, 7);

  await assert.rejects(renderView(multi, { level: "objects", only: "nope" }), /--only nope: no element or relationship of this project has that name/u);
  await assert.rejects(renderView(multi, { level: "objects", state: "bad" }), /--state must be one of: error, warning, info, none/u);
  await assert.rejects(renderView(multi, { level: "objects", path: "CON Item" }), /--path needs --focus/u);
  await assert.rejects(renderView(multi, { level: "objects", direction: "in" }), /--direction needs --focus/u);
  await assert.rejects(renderView(multi, { level: "objects", focus: "CON Item", direction: "up" }), /--direction must be one of: both, in, out/u);
  await assert.rejects(renderView(multi, { level: "objects", filter: "nope" }), /unknown filter "nope"; the filters of a project are in \.bca\.json \(filters\)/u);
});

test("a filter saved in VS Code gives the same nodes in bca view and in the exported file", async () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-filters-"));
  try {
    const project = path.join(directory, "multi-app");
    cpSync(path.join(root, "examples", "multi-app"), project, { recursive: true });
    // The page in VS Code: the extension answers its requests from this service.
    const live = new Workspace(project, {}, { live: true });
    const service = createService(live);
    assert.ok(service.methods.includes("saveFilter"));
    let atlas = await service.call("atlas");
    let found = S.index(atlas);
    const id = (label, type) => atlas.nodes.find((node) => node.label === label && (!type || node.type === type)).id;
    const chosen = { ...S.DEFAULTS, level: "objects", in: "app:Contoso Core|app:Contoso Sales|!CON Sales", only: "!page|!subscribes", state: "info|none", focus: id("CON Item", "table"), depth: "2", direction: "in", dim: "" };
    const before = S.scene(atlas, found, chosen);
    assert.ok(before.entries.length > 1 && before.entries.length < 13);

    const filter = S.savedFilter(atlas, found, chosen);
    assert.deepEqual(filter, {
      scope: { include: ["app:Contoso Core", "app:Contoso Sales"], exclude: ["CON Sales"] },
      elements: { exclude: ["page"] },
      relationships: { exclude: ["subscribes"] },
      state: ["info", "none"],
      focus: { node: "table:CON Item", depth: 2, direction: "in" }
    });
    const saved = await service.call("saveFilter", { name: "Core data", filter });
    assert.deepEqual(saved, { file: ".bca.json", name: "Core data", filters: ["Core data"] });
    const written = parseConfig(readFileSync(path.join(project, ".bca.json"), "utf8"));
    assert.deepEqual(written.filters, { "Core data": filter }, "the filter is in .bca.json, and the file is valid");

    // The page reads the atlas again and names the filter in its address.
    atlas = await service.call("atlas");
    found = S.index(atlas);
    assert.deepEqual(atlas.filters, { "Core data": filter });
    const inPage = S.scene(atlas, found, { ...S.DEFAULTS, level: "objects", filter: "Core data" });
    assert.deepEqual(labels(inPage), labels(before), "the saved filter shows what was chosen");
    assert.deepEqual(inPage.edges.length, before.edges.length);

    // bca view, in a process of its own.
    const fresh = new Workspace(project, {}, { live: false });
    const viewed = JSON.parse((await renderView(fresh, { level: "objects", filter: "Core data", format: "json" })).content);
    assert.deepEqual(viewed.nodes.map(({ label }) => label).sort(), labels(before), "bca view --filter");
    assert.equal(viewed.relations.length, before.edges.length);
    // What the call adds wins over the filter, key by key.
    const wider = JSON.parse((await renderView(fresh, { level: "objects", filter: "Core data", state: "error,warning,info,none", format: "json" })).content);
    assert.ok(wider.nodes.length >= viewed.nodes.length);

    // The exported file takes the filter along; its address names it.
    const { snapshot, html } = await renderSnapshotHtml(fresh, { start: "level=objects&filter=Core+data" });
    assert.deepEqual(snapshot.atlas.filters, { "Core data": filter });
    const exported = S.scene(snapshot.atlas, S.index(snapshot.atlas), { ...S.DEFAULTS, level: "objects", filter: "Core data" });
    assert.deepEqual(labels(exported), labels(before), "the exported file");
    assert.equal(exported.edges.length, before.edges.length);
    assert.match(html, /level=objects&filter=Core\+data/u);

    // A second filter is added next to the first; a filter the schema does not know is not kept; a filter goes away again.
    await service.call("saveFilter", { name: "Tables", filter: { elements: { include: ["table"] }, mode: "dim" } });
    assert.deepEqual(Object.keys(parseConfig(readFileSync(path.join(project, ".bca.json"), "utf8")).filters), ["Core data", "Tables"]);
    await assert.rejects(service.call("saveFilter", { name: "Bad", filter: { colour: "red" } }), /colour/u);
    await assert.rejects(service.call("saveFilter", { name: " ", filter }), /a filter needs a name/u);
    assert.deepEqual((await service.call("saveFilter", { name: "Core data" })).filters, ["Tables"]);
    assert.deepEqual(Object.keys((await service.call("atlas")).filters), ["Tables"]);

    // A file that is there keeps its other settings.
    writeFileSync(path.join(project, ".bca.json"), `${JSON.stringify({ check: { failOn: "warning" } }, null, 2)}\n`);
    live.reset();
    await service.call("saveFilter", { name: "Tables", filter: { elements: { include: ["table"] } } });
    assert.deepEqual(parseConfig(readFileSync(path.join(project, ".bca.json"), "utf8")), { check: { failOn: "warning" }, filters: { Tables: { elements: { include: ["table"] } } } });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

let chromium;
try {
  ({ chromium } = (await import("node:module")).createRequire(import.meta.url)("playwright"));
} catch {
  chromium = undefined;
}
test("in the page one panel holds every filter, and the active ones are chips above the map", { skip: !chromium && !process.env.BCA_BROWSER_TEST && "Playwright is not installed" }, async () => {
  assert.ok(chromium, "BCA_BROWSER_TEST is set, but Playwright is not installed");
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-filter-page-"));
  const browser = await chromium.launch();
  try {
    const project = path.join(directory, "multi-app");
    cpSync(path.join(root, "examples", "multi-app"), project, { recursive: true });
    writeFileSync(path.join(project, ".bca.json"), `${JSON.stringify({ filters: { Tables: { elements: { include: ["table"] } } } }, null, 2)}\n`);
    const file = path.join(directory, "multi.html");
    writeFileSync(file, (await renderSnapshotHtml(new Workspace(project, {}, { live: false }))).html);
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const nodes = () => page.$eval("#shows", (element) => Number(element.textContent.match(/^([\d,]+)(?: of [\d,]+)? node/u)[1].replace(",", "")));
    const chips = () => page.$$eval("#chips .chip", (items) => items.map((item) => item.textContent.replace("×", "").trim()));
    await page.goto(`file://${file}#level=objects`);
    await page.waitForSelector("#shows:not([hidden])");
    assert.equal(await nodes(), 13);
    assert.deepEqual(await chips(), []);

    // The panel: a saved filter, the scope, the focus, elements, relationships, state, hide or dim.
    await page.click("#filter-button");
    const panel = await page.innerText("#popover");
    for (const part of ["SAVED IN .BCA.JSON", "Tables", "SCOPE", "FOCUS", "ELEMENTS", "RELATIONSHIPS", "STATE", "What is left out", "Keep as"]) assert.ok(panel.toUpperCase().includes(part.toUpperCase()), part);
    await page.click('[data-filter-use="Tables"]');
    await page.waitForFunction(() => document.querySelector("#chips .chip"));
    assert.deepEqual(await chips(), ["Filter: Tables"]);
    assert.equal(await nodes(), 4, "the saved filter shows the tables");
    assert.match(page.url(), /filter=Tables/u);

    // A click on an element leaves it out; the chip above the map takes that back.
    await page.click('[data-filter-act="reset"]');
    await page.click('[data-filter-only="page"]');
    await page.click('[data-filter-only="permits"]');
    await page.keyboard.press("Escape");
    assert.deepEqual(await chips(), ["No page", "No permits"]);
    assert.equal(await nodes(), 11);
    await page.click('#chips [data-chip="only:!page"]');
    assert.deepEqual(await chips(), ["No permits"]);
    assert.equal(await nodes(), 13);

    // The scope is a tree in a window of its own.
    await page.click("#filter-button");
    await page.click('[data-filter-act="scope"]');
    await page.waitForSelector("#scope[open]");
    assert.deepEqual(await page.$$eval("#scope .tree > details > summary span", (items) => items.map((item) => item.textContent)), ["Project multi-app"], "the project is the root");
    assert.deepEqual(await page.$$eval('#scope [data-tier="app"] > summary span', (items) => items.map((item) => item.textContent)), ["Contoso Core", "Contoso Integration", "Contoso Sales"]);
    await page.uncheck('#scope [data-scope="app:Contoso Sales"]');
    await page.uncheck('#scope [data-scope="module:Contoso.Core.Pricing"]');
    await page.click('#scope button[value="apply"]');
    await page.waitForFunction(() => document.querySelectorAll("#chips .chip").length === 3);
    assert.deepEqual(await chips(), ["Only Contoso.Core.Items", "Only Contoso Integration", "No permits"]);
    assert.equal(await nodes(), 5);

    // Dim: everything is back, and what is out steps back.
    await page.click("#filter-button");
    await page.selectOption('#popover [data-view="dim"]', "1");
    await page.keyboard.press("Escape");
    assert.equal(await nodes(), 13);
    assert.ok((await chips()).includes("Dimmed"));

    // An exported file does not write: the filter is copied for .bca.json.
    await page.click("#filter-button");
    await page.fill("#filter-name", "Mine");
    await page.click('[data-filter-act="save"]');
    await page.waitForSelector("#toast.show");
    // (Where the browser gives no clipboard, the text itself is shown.)
    assert.match(await page.innerText("#toast"), /\.bca\.json|"filters": \{ "Mine": \{"scope":\{"include":\["module:Contoso\.Core\.Items","app:Contoso Integration"\]\},"relationships":\{"exclude":\["permits"\]\},"mode":"dim"\} \}/u);

    // The focus with a direction, and a path to the selected node.
    const { snapshot } = await renderSnapshotHtml(new Workspace(project, {}, { live: false }));
    const id = (label, type) => snapshot.atlas.nodes.find((node) => node.label === label && (!type || node.type === type)).id;
    await page.goto(`file://${file}#${new URLSearchParams({ level: "objects", focus: id("CON Quote Export"), sel: id("CON Price Group") })}`);
    await page.waitForSelector("#shows:not([hidden])");
    assert.deepEqual(await chips(), ["Near CON Quote Export"]);
    await page.goto(`file://${file}#${new URLSearchParams({ level: "objects", focus: id("CON Quote Export"), path: id("CON Price Group") })}`);
    await page.waitForFunction(() => document.querySelector("#chips .chip")?.textContent.startsWith("Path"));
    assert.deepEqual(await chips(), ["Path: CON Quote Export to CON Price Group"]);
    assert.equal(await nodes(), 4);
    await page.click("#filter-button");
    await page.selectOption('#popover [data-view="direction"]', "in");
    await page.keyboard.press("Escape");
    assert.equal(await nodes(), 2, "against the direction there is no way");
    // Start lists the saved filters as ways into the map.
    await page.click('#areas [data-area="start"]');
    await page.click('#start .way:has-text("Tables")');
    await page.waitForFunction(() => document.querySelector("#chips .chip")?.textContent.startsWith("Filter: Tables"));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
