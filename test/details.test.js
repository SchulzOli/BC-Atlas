import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Workspace } from "../src/app/workspace.js";
import { parseConfig } from "../src/config.js";
import "../src/app/ui/graph-layout.js";
import "../src/app/ui/graph-draw.js";
import "../src/app/ui/scene.js";
import "../src/app/ui/panels.js";

// The filter and the inspector, the details: the scope window, what the
// filter offers more, the facts of an object and an app, and the inside of an
// object in three columns.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const S = globalThis.BCA_SCENE;
const P = globalThis.BCA_PANELS;
const example = (name) => new Workspace(path.join(root, "examples", name), {}, { live: false });
const OBJECTS = { ...S.DEFAULTS, level: "objects" };
const names = { selected: "", focus: "", path: "" };

test("the scope window has the project as its root, a search, and says how much is chosen", () => {
  const tree = [{ app: "Contoso Core", selector: "app:Contoso Core", count: 3, modules: [
    { name: "Contoso.Core", selector: "module:Contoso.Core", objects: [{ id: "a", label: "CON Item", type: "table", selector: "table:CON Item", checked: true }, { id: "b", label: "CON Item Card", type: "page", selector: "page:CON Item Card", checked: true }] },
    { name: "", selector: "module:", objects: [{ id: "c", label: "CON Setup", type: "codeunit", selector: "codeunit:CON Setup", checked: false }] }
  ] }];
  const html = P.scope(tree, "multi-app");
  // The project above the apps, with the count of everything below it.
  assert.match(html, /<details open data-tier="root"><summary><label><input type="checkbox" data-scope="\*" > <span>Project multi-app<\/span> <small>3<\/small>/u);
  assert.equal(html.match(/data-tier="app"/gu).length, 1);
  assert.equal(html.match(/data-tier="module"/gu).length, 2);
  // Search, expand and collapse, only what is chosen, and the procedures.
  assert.match(html, /<input type="search" data-scope-find placeholder="Search the tree"/u);
  for (const act of ["expand", "collapse", "all"]) assert.ok(html.includes(`data-scope-act="${act}"`), act);
  assert.match(html, /data-scope-opt="chosen"> <span>Only what is chosen<\/span>/u);
  assert.match(html, /data-scope-opt="procedures"> <span>Procedures<\/span>/u);
  // A row is found by its name and its type; an object can show its procedures.
  assert.match(html, /<div class="leaf" data-name="con item card page">[\s\S]*?data-scope-procs="b" aria-expanded="false"/u);
  assert.match(html, /data-scope-count/u);
  assert.equal(P.scopeCount({ modules: 2, chosenModules: 1, objects: 16, chosenObjects: 15 }), "1 of 2 namespaces · 15 of 16 objects chosen");
  const members = P.scopeProcedures("a", [{ id: "a::procedure::Run()", type: "procedure", label: "Run()" }]);
  assert.match(members, /data-scope-go="a" data-member="a::procedure::Run\(\)"><small>procedure<\/small> Run\(\)<\/button>/u);
  assert.match(P.scopeProcedures("a", []), /No procedure\./u);
});

test("only the relations that cross a module: a filter of the state, of .bca.json, and a chip", async () => {
  const atlas = await example("multi-app").atlas();
  const found = S.index(atlas);
  const all = S.scene(atlas, found, OBJECTS);
  const crossing = S.scene(atlas, found, { ...OBJECTS, cross: "1" });
  assert.ok(crossing.edges.length > 0 && crossing.edges.length < all.edges.length);
  for (const [from, to] of crossing.edges) {
    const [a, b] = [crossing.entries[from].node, crossing.entries[to].node];
    assert.ok(S.crosses(a, b), `${a.label} > ${b.label}`);
    assert.ok(a.kind !== "object" || b.kind !== "object" || a.app !== b.app || a.namespace !== b.namespace);
  }
  assert.equal(all.edges.filter(([from, to]) => !S.crosses(all.entries[from].node, all.entries[to].node)).length, all.edges.length - crossing.edges.length);
  assert.equal(S.stateHash({ ...OBJECTS, cross: "1" }, S.DEFAULTS), "#level=objects&cross=1");
  // A saved filter keeps it, and the schema knows the key.
  const saved = S.savedFilter(atlas, found, { ...OBJECTS, cross: "1" });
  assert.deepEqual(saved, { crossing: true });
  assert.equal(S.filterState(atlas, found, saved).cross, "1");
  assert.equal(parseConfig(JSON.stringify({ filters: { Borders: saved } })).filters.Borders.crossing, true);
  const menu = P.menus.filter({ atlas, scene: crossing, state: { ...OBJECTS, cross: "1" }, now: { ...OBJECTS, cross: "1" }, names, live: false });
  assert.match(menu, /<button class="chip " data-filter-cross aria-pressed="true"[^>]*>only between modules<\/button>/u);
  assert.match(P.menus.filter({ atlas, scene: all, state: OBJECTS, now: OBJECTS, names, live: false }), /<button class="chip off" data-filter-cross aria-pressed="false"/u);
});

test("the filter names the ArchiMate element next to the AL type, and offers without a guide and changed", async () => {
  const atlas = await example("warehouse-app").atlas();
  const found = S.index(atlas);
  const scene = S.scene(atlas, found, OBJECTS);
  const menu = P.menus.filter({ atlas, scene, state: OBJECTS, now: OBJECTS, names, live: false });
  assert.match(menu, /data-filter-only="codeunit"[^>]*>.*?codeunit <em>Application Component<\/em> <small>\d+<\/small><\/button>/u);
  assert.match(menu, /data-filter-only="table"[^>]*>.*?table <em>Data Object<\/em>/u);
  assert.match(menu, /data-filter-only="calls"[^>]*>.*?calls <em>Triggering<\/em>/u);
  // The project has guides, so what no guide reaches is a state; without a comparison nothing has changed.
  assert.match(menu, /<button class="chip off" data-filter-state="unreached" aria-pressed="false"[^>]*>without a guide<\/button>/u);
  assert.ok(!menu.includes('data-filter-state="changed"'));
  const asked = { ...OBJECTS, state: "unreached" };
  assert.match(P.menus.filter({ atlas, scene, state: asked, now: asked, names, live: false }), /<button class="chip " data-filter-state="unreached" aria-pressed="true"/u);
  assert.match(P.menus.filter({ atlas: { ...atlas, changes: { against: "main", counts: {} } }, scene, state: OBJECTS, now: OBJECTS, names, live: false }), /data-filter-state="changed"[^>]*>changed<\/button>/u);
  const unreached = S.scene(atlas, found, asked);
  assert.ok(unreached.entries.length > 0 && unreached.entries.length < scene.entries.length);
});

test("a focus reaches as far as it can with the depth all, and the map says how many of how many show", async () => {
  const atlas = await example("multi-app").atlas();
  const found = S.index(atlas);
  const start = atlas.nodes.find(({ label }) => label === "CON Quote Export");
  const sizes = ["1", "2", "all"].map((depth) => S.scene(atlas, found, { ...OBJECTS, focus: start.id, depth, direction: "out" }).entries.length);
  assert.ok(sizes[0] < sizes[2] && sizes[1] <= sizes[2], sizes.join(" "));
  const far = S.scene(atlas, found, { ...OBJECTS, focus: start.id, depth: "9", direction: "out" });
  assert.equal(sizes[2], far.entries.length, "all is every step there is");
  assert.equal(S.savedFilter(atlas, found, { ...OBJECTS, focus: start.id, depth: "all" }).focus.depth, "all");
  assert.equal(parseConfig(JSON.stringify({ filters: { Far: { focus: { node: "codeunit:CON Quote Export", depth: "all" } } } })).filters.Far.focus.depth, "all");
  const focused = { ...OBJECTS, focus: start.id, names: { ...names, focus: start.label } };
  assert.match(P.menus.filter({ atlas, scene: far, state: focused, now: focused, names: focused.names, live: false }), /<option >4<\/option><option >all<\/option>/u);

  // "10 of 16 nodes": what shows of what there is without the filter.
  const state = { ...OBJECTS, only: "codeunit" };
  const some = S.scene(atlas, found, state);
  const total = S.totalOf(atlas, found, state);
  assert.equal(total, S.scene(atlas, found, OBJECTS).entries.length);
  assert.ok(some.entries.length < total);
  assert.equal(P.shows(some, total), `${some.entries.length} of ${total} nodes, ${some.edges.length} relation${some.edges.length === 1 ? "" : "s"}`);
  assert.equal(S.totalOf(atlas, found, OBJECTS), undefined, "without a filter there is nothing to count from");
  assert.match(P.shows(S.scene(atlas, found, OBJECTS)), /^\d+ nodes, \d+ relations$/u);
});

test("the inspector of an object says what it implements, who permits it, its guides, and its events", async () => {
  const atlas = await example("warehouse-app").atlas();
  const found = S.index(atlas);
  const scene = S.scene(atlas, found, OBJECTS);
  const card = (label, live = false) => {
    const index = scene.entries.findIndex(({ node }) => node.label === label && node.kind === "object");
    const { node, at } = scene.entries[index];
    const numbers = S.numbersOf(found, node, at, atlas);
    return { numbers: Object.fromEntries(numbers), html: P.inspector({ scene, index, findings: found.findingsOf.get(at) ?? [], off: new Set(), kindNames: S.KIND_NAMES, canOpen: true, sides: [], focus: "", live, numbers }) };
  };
  const processor = card("Warehouse Processor");
  assert.equal(processor.numbers.Implements, "Handles Warehouse Activity");
  assert.equal(processor.numbers["Permitted by"], "WAREHOUSE PROCESS");
  assert.match(processor.html, /<dt>Procedures<\/dt><dd>3 and 1 event<\/dd>/u);
  assert.match(processor.html, /<dt>Implements<\/dt><dd>Handles Warehouse Activity<\/dd><dt>Permitted by<\/dt><dd>WAREHOUSE PROCESS<\/dd>/u);
  // A page two guides show: the fact, and a button to them.
  const page = card("Warehouse Requests");
  assert.equal(page.numbers.Guides, "2 show this object");
  assert.match(page.html, /<button class="btn" data-act="guides"[^>]*>Guides<\/button>/u);
  assert.ok(!processor.html.includes('data-act="guides"'), "an object no guide shows has no such button");
  // Without the atlas the numbers are what they were: the reach of a change.
  const index = scene.entries.findIndex(({ node }) => node.label === "Warehouse Processor");
  assert.deepEqual(S.numbersOf(found, scene.entries[index].node, scene.entries[index].at).map(([title]) => title), ["Propagation"]);
});

test("a finding in the inspector has its message as the headline and links to its place", async () => {
  const atlas = await example("multi-app").atlas();
  const found = S.index(atlas);
  const scene = S.scene(atlas, found, OBJECTS);
  const index = scene.entries.findIndex(({ at }) => found.findingsOf.get(at)?.some(({ file }) => file));
  assert.ok(index >= 0);
  const { node, at } = scene.entries[index];
  const findings = found.findingsOf.get(at);
  const finding = findings.find(({ file }) => file);
  const html = P.inspector({ scene, index, findings, off: new Set(), kindNames: S.KIND_NAMES, canOpen: true, sides: [], focus: "", live: true, numbers: S.numbersOf(found, node, at, atlas) });
  assert.ok(html.includes(`<small class="rule"><b>${finding.severity}</b> · ${finding.rule}</small><h4>`), "the rule above, the message as the headline");
  assert.ok(html.includes(`data-place="${finding.file}"${finding.line ? ` data-line="${finding.line}"` : ""} title="Open the place in the source">${finding.file}${finding.line ? `:${finding.line}` : ""}</button>`));
});

test("the inspector of an app has its abstractness and its guide reach", async () => {
  const multi = await example("multi-app").atlas();
  const found = S.index(multi);
  const at = multi.nodes.findIndex(({ kind, label }) => kind === "app" && label === "Contoso Core");
  const numbers = Object.fromEntries(S.numbersOf(found, multi.nodes[at], at, multi));
  const members = multi.nodes.filter(({ kind, app, external }) => kind === "object" && !external && app === "Contoso Core");
  const interfaces = members.filter(({ type }) => type === "interface").length;
  assert.ok(interfaces > 0);
  assert.equal(numbers.Abstractness, `${(interfaces / members.length).toFixed(2)} (${interfaces} of ${members.length} objects are an interface)`);
  assert.equal(numbers["Guide reach"], undefined, "a project without guides has no reach to tell");
  const warehouse = await example("warehouse-app").atlas();
  const index = S.index(warehouse);
  const app = warehouse.nodes.findIndex(({ kind, external }) => kind === "app" && !external);
  assert.match(Object.fromEntries(S.numbersOf(index, warehouse.nodes[app], app, warehouse))["Guide reach"], /^\d+ % of its objects$/u);
});

test("the inside of an object stands in three columns: who calls, its procedures, what they touch", async () => {
  const workspace = example("warehouse-app");
  const atlas = await workspace.atlas();
  const found = S.index(atlas);
  const object = atlas.nodes.find(({ label }) => label === "Warehouse Processor");
  const within = await workspace.inside(object.id);
  const scene = S.scene(atlas, found, { ...OBJECTS, inside: object.id }, within);
  assert.deepEqual(scene.columns.map(({ title }) => title), ["Who calls", "Warehouse Processor", "What they touch"]);
  assert.ok(!scene.flow);
  const column = (rank) => scene.entries.filter((entry, index) => scene.nodes[index].rank === rank).map(({ node }) => node.label).sort();
  assert.deepEqual(column(0), ["WAREHOUSE PROCESS", "Warehouse Handler", "Warehouse Requests"]);
  assert.deepEqual(column(2), ["Handles Warehouse Activity", "Warehouse Notifications", "Warehouse Request"]);
  const middle = scene.entries.filter((entry, index) => scene.nodes[index].rank === 1);
  assert.equal(middle.length, 5);
  for (const { node } of middle) assert.ok(node.id === object.id || node.parent === object.id, node.label);
  // The object first, then its procedures in the order of the source.
  const ordered = middle.map((entry) => [scene.nodes[scene.entries.indexOf(entry)].order, entry.node.label]).sort(([a], [b]) => a - b).map(([, label]) => label);
  assert.deepEqual(ordered, ["Warehouse Processor", "Process()", 'Process(Record "Warehouse Request")', 'ValidateRequest(Record "Warehouse Request")', "OnRequestProcessed()"]);
});
