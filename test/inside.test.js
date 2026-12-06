import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { renderSnapshotHtml } from "../src/app/snapshot.js";
import { renderView } from "../src/app/view.js";
import { Workspace } from "../src/app/workspace.js";
import "../src/app/ui/panels.js";

// One inspector for every element, and the inside of an object: its
// procedures, what each reads, writes, calls and raises, with every filter
// still applying.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const warehouse = new Workspace(path.join(root, "examples", "warehouse-app"), {}, { live: false });
const S = globalThis.BCA_SCENE;
const P = globalThis.BCA_PANELS;
const PROCESS = 'Process(Record "Warehouse Request")';

/** The rows of a list by name: { name: cells }. */
async function rows(options) {
  const atlas = await warehouse.atlas();
  const found = S.index(atlas);
  const view = await renderView(warehouse, { inside: "Warehouse Processor", form: "list", format: "link", ...options });
  const within = await warehouse.inside(view.state.inside);
  const scene = S.scene(atlas, found, view.state, within);
  const table = S.table(found, scene, S.shown(scene, view.state, atlas));
  return { table, scene, byName: Object.fromEntries(table.groups.flatMap(({ rows: members }) => members).map(({ cells }) => [cells.name, cells])) };
}

test("the inside of a codeunit of the warehouse example shows which procedure writes and which raises an event", async () => {
  const { table, scene, byName } = await rows({});
  assert.equal(scene.title, "Inside Warehouse Processor");
  assert.deepEqual(table.columns.map(({ title }) => title), ["Name", "Kind", "Element", "In", "Out", "Findings", "Reads", "Writes", "Calls", "Raises"]);
  // Process(Record) validates, changes the request, and raises the event; no other procedure writes or raises.
  assert.equal(byName[PROCESS].writes, "Warehouse Request");
  assert.equal(byName[PROCESS].raises, "OnRequestProcessed()");
  assert.equal(byName[PROCESS].calls, 'ValidateRequest(Record "Warehouse Request")');
  assert.equal(byName["Process()"].reads, "Warehouse Request");
  assert.equal(byName["Process()"].calls, PROCESS);
  for (const [name, cells] of Object.entries(byName)) {
    if (name !== PROCESS) assert.deepEqual([cells.writes, cells.raises], ["", ""], `${name} neither writes nor raises`);
  }
  assert.equal(byName["OnRequestProcessed()"].kind, "event");
  // The event leads to the codeunit that subscribes to it.
  const edges = scene.edges.map(([from, to, kind]) => `${scene.nodes[from].label} ${scene.kinds[kind].kind} ${scene.nodes[to].label}`);
  assert.ok(edges.includes("OnRequestProcessed() events Warehouse Notifications"));
  assert.ok(edges.includes(`${PROCESS} publishes OnRequestProcessed()`));
  assert.ok(edges.includes(`${PROCESS} writes Warehouse Request`));

  // The same as text.
  const text = await renderView(warehouse, { inside: "Warehouse Processor", form: "list", group: "none", format: "md" });
  assert.ok(text.content.split("\n").some((line) => line.startsWith(`| ${PROCESS} | procedure | Application Function | `) && line.endsWith(`|  | Warehouse Request | ValidateRequest(Record "Warehouse Request") | OnRequestProcessed() |`)), text.content);
});

test("every filter still applies inside an object", async () => {
  const names = async (options) => Object.keys((await rows(options)).byName).sort();
  const all = await names({});
  assert.equal(all.length, 11);
  // By relationship: what writes, and what it writes.
  assert.deepEqual(await names({ only: ["writes"] }), [PROCESS, "Warehouse Processor", "Warehouse Request"]);
  assert.deepEqual(await names({ only: ["Access"] }), ["Process()", PROCESS, "Warehouse Processor", "Warehouse Request"]);
  assert.deepEqual(await names({ only: ["publishes", "events"] }), ["OnRequestProcessed()", PROCESS, "Warehouse Notifications", "Warehouse Processor"]);
  // By element: the procedures, without the event and without other objects.
  assert.deepEqual(await names({ only: ["procedure"] }), ["Process()", PROCESS, 'ValidateRequest(Record "Warehouse Request")', "Warehouse Processor"]);
  assert.ok(!(await names({ only: ["!ApplicationEvent"] })).includes("OnRequestProcessed()"));
  // By scope and by state: the objects outside follow, the members stay.
  const tables = await names({ in: ["table:*"] });
  assert.ok(tables.includes("Warehouse Request") && !tables.includes("Warehouse Notifications") && tables.includes(PROCESS));
  const noted = await names({ state: ["info"] });
  assert.ok(noted.includes("Handles Warehouse Activity") && !noted.includes("Warehouse Request"));
  // The legend hides, as on the map.
  const hidden = await rows({ hide: "event" });
  assert.ok(!Object.keys(hidden.byName).includes("OnRequestProcessed()"));
  await assert.rejects(renderView(warehouse, { inside: "Warehouse Processor", only: ["nothing-like-it"] }), /--only nothing-like-it: no element or relationship/u);
});

test("the same inspector opens for an app, a module, an object, a procedure, and a guide", async () => {
  const atlas = await warehouse.atlas();
  const found = S.index(atlas);
  const processor = atlas.nodes.find(({ label }) => label === "Warehouse Processor");
  const within = await warehouse.inside(processor.id);
  const card = (state, pick, inner) => {
    const scene = S.scene(atlas, found, { ...S.DEFAULTS, ...state }, inner);
    const index = scene.entries.findIndex(({ node }) => pick(node));
    assert.ok(index >= 0, JSON.stringify(state));
    const { node, at } = scene.entries[index];
    return P.inspector({ scene, index, findings: at >= 0 ? found.findingsOf.get(at) ?? [] : [], off: new Set(), kindNames: S.KIND_NAMES, canOpen: true, sides: [], focus: "", live: false, numbers: S.numbersOf(found, node, at) });
  };
  const cards = {
    app: card({ level: "apps" }, (node) => node.kind === "app" && !node.external),
    module: card({ level: "modules" }, (node) => node.kind === "module"),
    object: card({ level: "objects" }, (node) => node.id === processor.id),
    procedure: card({ level: "objects", inside: processor.id }, (node) => node.label === PROCESS, within),
    guide: card({ level: "objects", viewpoint: "process" }, (node) => node.kind === "guide" && !node.draft)
  };
  const elements = { app: "Application Component", module: "Application Component", object: "Application Component", procedure: "Application Function", guide: "Business Process" };
  for (const [kind, html] of Object.entries(cards)) {
    // The same parts in the same order: what it is, its facts, what to do with it, and its relations.
    const parts = [...html.matchAll(/data-part="(\w+)"/gu)].map(([, part]) => part);
    assert.deepEqual([...new Set(parts)], kind === "guide" ? ["kind", "facts", "actions", "guide", "relations"] : ["kind", "facts", "actions", "relations"], kind);
    assert.ok(html.includes(`<span class="element" title="The ArchiMate element: `) && html.includes(`>${elements[kind]}</span>`), `${kind} says its element`);
    assert.match(html, /<h2>[^<]+<\/h2>/u);
    assert.match(html, /data-act="focus"[\s\S]*data-act="link"/u);
  }
  // Each with what only it has: the numbers of an app and a namespace, the reach of an object, what a procedure does.
  for (const kind of ["app", "module"]) assert.match(cards[kind], /<dt>Cohesion<\/dt>|<dt>Propagation<\/dt>/u, kind);
  assert.match(cards.object, /<dt>Propagation<\/dt><dd>[\d.]+ % of the objects depend on it<\/dd>/u);
  assert.match(cards.procedure, /→ writes<\/small><button data-go="[^"]+">Warehouse Request<\/button>/u);
  assert.match(cards.procedure, /→ publishes<\/small><button data-go="[^"]+">OnRequestProcessed\(\)<\/button>/u);
  assert.match(cards.guide, /<dt>Document ID<\/dt>/u);
});

let chromium;
try {
  ({ chromium } = (await import("node:module")).createRequire(import.meta.url)("playwright"));
} catch {
  chromium = undefined;
}
test("in the page an object opens, a procedure is selected, and a filter still applies", { skip: !chromium && !process.env.BCA_BROWSER_TEST && "Playwright is not installed" }, async () => {
  assert.ok(chromium, "BCA_BROWSER_TEST is set, but Playwright is not installed");
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-inside-"));
  const browser = await chromium.launch();
  try {
    const { html, snapshot } = await renderSnapshotHtml(warehouse);
    const file = path.join(directory, "warehouse.html");
    writeFileSync(file, html);
    const processor = snapshot.atlas.nodes.find(({ label }) => label === "Warehouse Processor").id;
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`file://${file}#${new URLSearchParams({ level: "objects", inside: processor, form: "list" })}`);
    await page.waitForSelector("#list tbody tr[data-row]");
    assert.deepEqual(await page.$$eval("#list thead th", (cells) => cells.map((cell) => cell.textContent.trim()).slice(-4)), ["Reads", "Writes", "Calls", "Raises"]);
    await page.locator("#list tbody tr").filter({ has: page.locator("th", { hasText: PROCESS }) }).click();
    await page.waitForSelector("#inspector:not([hidden])");
    const card = await page.innerText("#inspector");
    assert.match(card, /procedure\s*Application Function/iu);
    assert.match(card, /writes\s*Warehouse Request/u);
    assert.match(card, /publishes\s*OnRequestProcessed\(\)/u);

    // A filter by relationship: only what writes stays.
    await page.goto(`file://${file}#${new URLSearchParams({ level: "objects", inside: processor, form: "list", only: "writes" })}`);
    await page.waitForFunction(() => document.querySelectorAll("#list tbody tr[data-row]").length === 3);
    assert.match(await page.innerText("#chips"), /writes/u);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
