import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { LEVELS, STATUSES, VIEWPOINTS } from "../src/app/atlas.js";
import { renderView, viewOverview, viewState } from "../src/app/view.js";
import { Workspace } from "../src/app/workspace.js";
import { createCapabilities, findCommand, VIEW_FORMATS, VIEW_FORMS, VIEW_LEVELS, VIEW_STATUSES, VIEW_VIEWPOINTS } from "../src/capabilities.js";

// The view without a window (src/app/view.js): what `bca view` and the MCP
// tool write is what the page shows, from the same code (src/app/ui/scene.js
// and graph.js).
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "src", "cli.js");
const multi = new Workspace(path.join(root, "examples", "multi-app"), {}, { live: false });
const purchasing = new Workspace(path.join(root, "examples", "purchasing-app"), {}, { live: false });
const S = globalThis.BCA_SCENE;

test("the command offers every level, viewpoint, status, form, and format of the view", () => {
  assert.deepEqual(VIEW_LEVELS, LEVELS.map(({ id }) => id), "the levels the command accepts are the levels of the atlas");
  assert.deepEqual(VIEW_VIEWPOINTS, VIEWPOINTS.map(({ id }) => id));
  assert.deepEqual(VIEW_STATUSES, STATUSES.map(({ id }) => id));
  assert.deepEqual(VIEW_FORMS, S.FORMS);
  const command = findCommand(createCapabilities("0.0.0"), "view");
  assert.deepEqual([command.options.level.enum, command.options.viewpoint.enum, command.options.status.enum], [VIEW_LEVELS, VIEW_VIEWPOINTS, VIEW_STATUSES]);
  assert.deepEqual(command.options.format.enum, VIEW_FORMATS);
  assert.deepEqual(command.options.size.enum, S.SIZES);
  assert.deepEqual(command.options.group.enum, S.GROUPS);
  // Everything the page sets has an option; a lens and a color are the three switches now.
  for (const option of ["level", "viewpoint", "status", "form", "find", "check", "story", "step", "inside", "focus", "depth", "hide", "off", "size", "group", "select"]) assert.ok(command.options[option], option);
  for (const removed of ["lens", "color"]) assert.equal(command.options[removed], undefined, removed);
});

test("without a switch the view says what there is to see", async () => {
  const { content, format } = await renderView(multi);
  assert.equal(format, "text");
  assert.match(content, /^multi-app: 12 objects in 3 apps, 26 relations\.\nHealth passed: 0 errors, 1 warning, 7 info\.\n/u);
  assert.match(content, /Levels \(bca view --level <id>\): how close\n {2}landscape {7}12 nodes, 10 relations {8}How it works, from left to right: .+\n {2}apps {12}4 nodes, 4 relations/u);
  assert.match(content, /\n {2}procedures {6}with --inside <object> {8}The procedures, triggers, and events of one object/u);
  assert.match(content, /Viewpoints \(bca view --viewpoint <id>\): which elements and relationships, here on the level of the objects\n {2}layered {9}13 nodes, 30 relations {8}Every element and every relationship\.\n {2}information {5}8 nodes, 9 relations/u);
  assert.match(content, /Statuses \(bca view --status <id>\): what the colors say\n {2}health {10}Each node in the color of its worst finding\.\n {2}permissions /u);
  assert.match(content, /Stories \(bca view --story <id>\)\n {2}system {2}10 steps/u);
  assert.match(content, /Read from\n {2}AL source: 5 files with 12 objects/u);

  const overview = viewOverview(await multi.atlas());
  assert.deepEqual(overview.levels.find(({ id }) => id === "modules"), {
    id: "modules",
    title: "Modules",
    summary: "Namespaces and what they use of each other.",
    reads: "the namespaces of the objects and the relations that cross them",
    nodes: 4,
    relations: 5
  });
  assert.deepEqual(overview.viewpoints.map(({ id, nodes, relations }) => [id, nodes, relations]), [["layered", 13, 30], ["information", 8, 9], ["cooperation", 5, 5], ["structure", 2, 1], ["usage", 5, 4], ["motivation", 17, 15], ["implementation", 17, 12], ["organization", 4, 3]]);
  assert.deepEqual(overview.statuses.map(({ id }) => id), ["health", "permissions", "coupling", "cohesion", "propagation", "visibility"]);
  assert.deepEqual(overview.stories.map(({ id, steps }) => [id, steps]), [["system", 10], ["fix", 1]]);

  // As JSON: the whole atlas, every node, relation, level, viewpoint, status, finding, and story.
  const atlas = JSON.parse((await renderView(multi, { format: "json" })).content);
  assert.deepEqual(Object.keys(atlas).filter((key) => ["nodes", "relations", "edges", "lenses", "levels", "viewpoints", "statuses", "findings", "stories"].includes(key)), ["nodes", "relations", "edges", "levels", "viewpoints", "statuses", "findings", "stories"]);
});

test("a view is the part of the graph the page shows, as text, data, and a table", async () => {
  const text = (await renderView(multi, { level: "objects", viewpoint: "information", check: true })).content;
  assert.match(text, /^multi-app: Information Structure\n8 nodes, 9 relations\. Data objects and the code that reads, writes, relates, and extends them\./u);
  assert.match(text, /\nContoso\.Integration\n(?: {2,}.*\n)* {2}codeunit CON Item Sync \(50201; 2 findings, worst warning\)\n {4}-> reads CON Item\n {4}-> writes CON Item\n {4}! warning undeclared-app-dependency: Contoso Integration uses Contoso Core/u, "a node with what it does, and with --check its findings");
  assert.match(text, /\nOther apps\n {2}table Customer \(other app\)/u);

  const { content, scene } = await renderView(multi, { level: "objects", viewpoint: "information", format: "json" });
  const data = JSON.parse(content);
  assert.deepEqual([data.level, data.viewpoint, data.status], ["objects", "information", undefined]);
  assert.equal(data.nodes.length, scene.entries.length);
  assert.deepEqual(new Set(data.relations.map(({ kind }) => kind)), new Set(["reads", "writes", "relates"]));
  const sync = data.nodes.find(({ label }) => label === "CON Item Sync");
  assert.deepEqual({ group: sync.group, relations: sync.relations, color: sync.color, findings: sync.findings.map(({ rule }) => rule) },
    { group: "Contoso.Integration", relations: 2, color: undefined, findings: ["undeclared-app-dependency", "undocumented-public-api"] });
  assert.ok(data.relations.every(({ from, to }) => data.nodes.some(({ id }) => id === from) && data.nodes.some(({ id }) => id === to)));

  // The same as the page exports: one implementation.
  const atlas = await multi.atlas();
  const found = S.index(atlas);
  const state = viewState(atlas, { level: "objects", viewpoint: "information" });
  const same = S.scene(atlas, found, state);
  assert.deepEqual(data, JSON.parse(JSON.stringify(S.sceneData(atlas, found, same, S.shown(same, state)))));

  const nodes = (await renderView(multi, { level: "objects", viewpoint: "information", format: "csv" })).content.trim().split("\n");
  assert.match(nodes[0], /^id,kind,label,type,objectId,.*,relations,findings$/u);
  assert.equal(nodes.length, 9);
  const relations = (await renderView(multi, { level: "objects", viewpoint: "information", format: "csv", rows: "relations" })).content.trim().split("\n");
  assert.equal(relations[0], "from,to,kind,relationship,weight");
  assert.ok(relations.includes("CON Item Sync,CON Item,writes,Access Write,1"));
  const markdown = (await renderView(multi, { level: "objects", viewpoint: "information", format: "md" })).content;
  assert.match(markdown, /^# multi-app: Information Structure\n\nData objects and the code/u);
  assert.match(markdown, /\| CON Item Sync \| codeunit \| Contoso\.Integration \| 2 \|/u);
  assert.match(markdown, /## Findings\n\n- \*\*warning\*\* `undeclared-app-dependency`: .+ Fix: Add Contoso Core to "dependencies" in integration\/app\.json, or remove the use\.\n- \*\*info\*\* `undocumented-public-api`: /u);
});

test("find, hide, off, and focus narrow what shows, as in the page", async () => {
  const count = async (options) => JSON.parse((await renderView(multi, { format: "json", ...options })).content);
  const all = await count({ level: "objects" });
  assert.deepEqual([all.nodes.length, all.relations.length], [13, 30]);
  // Hidden kinds of node and of relation are out, and what they connected with them.
  const noTables = await count({ level: "objects", hide: "table,other apps" });
  assert.ok(noTables.nodes.every(({ type, external }) => type !== "table" && !external));
  assert.ok(noTables.relations.every(({ from, to }) => noTables.nodes.some(({ id }) => id === from) && noTables.nodes.some(({ id }) => id === to)));
  const onlyData = await count({ level: "objects", off: ["uses,permits", "calls"] });
  assert.ok(!onlyData.relations.some(({ kind }) => ["uses", "permits", "calls"].includes(kind)));
  assert.equal(onlyData.nodes.length, 13, "the nodes stay");
  // A search lists what it finds.
  assert.deepEqual((await count({ level: "objects", find: "pricing" })).nodes.map(({ label }) => label).sort(), ["CON Price Calculation", "CON Pricing Mgt.", "CON Standard Pricing"], "by name, and by the namespace Contoso.Core.Pricing");
  assert.deepEqual((await count({ level: "objects", find: "contoso.integration" })).nodes.map(({ label }) => label).sort(), ["CON Item Sync", "CON Quote Export"], "also by namespace");
  // A node and what is near it, by name, by type and ID, and a step further.
  const near = await count({ level: "objects", focus: "codeunit:50201" });
  assert.deepEqual(near.nodes.map(({ label }) => label).sort(), ["CON Item", "CON Item Sync"]);
  const further = await count({ level: "objects", focus: "CON Item Sync", depth: 2 });
  assert.ok(further.nodes.length > near.nodes.length);
});

test("an object opens from the terminal too", async () => {
  const text = (await renderView(multi, { inside: "codeunit:50201" })).content;
  assert.match(text, /^multi-app: Inside CON Item Sync\n3 nodes, 4 relations\. Its procedures, triggers, and events/u);
  assert.match(text, / {2}procedure Sync\(Code\[20\]\)\n {4}-> reads CON Item\n {4}-> writes CON Item/u);
  await assert.rejects(renderView(multi, { inside: "CON Sales Quote" }), /--inside "CON Sales Quote" names 2 nodes: (?:page|table):50100, (?:page|table):50100; add the type, as in (?:page|table):50100/u);
  await assert.rejects(renderView(multi, { focus: "Nope" }), /--focus "Nope" names no node/u);
});

// The element of the AL types the hand-made atlases below use (src/archimate.js).
const ELEMENT = { page: "ApplicationInterface", codeunit: "ApplicationComponent", table: "DataObject" };
// Their viewpoints: as the atlas hands them out, with the relations of the project in place of "all of them".
const HAND_VIEWPOINTS = VIEWPOINTS.map((viewpoint) => ({ ...viewpoint, relations: viewpoint.relations === "*" ? ["calls"] : viewpoint.relations }));

test("the overview shows how it works, in columns from the application interfaces to the data objects", async () => {
  const atlas = await purchasing.atlas();
  const found = S.index(atlas);
  // The view opens on it, as a diagram.
  assert.deepEqual([S.DEFAULTS.level, S.DEFAULTS.viewpoint, S.DEFAULTS.status, S.DEFAULTS.form, atlas.levels[0].id, S.formOf(atlas, S.DEFAULTS)], ["landscape", "layered", "", "", "landscape", "diagram"]);
  assert.equal(S.formOf(atlas, { ...S.DEFAULTS, level: "objects" }), "2d", "a level without a form of its own is a graph in a plane");
  assert.equal(S.formOf(atlas, { ...S.DEFAULTS, form: "3d" }), "3d", "the form a state names wins");
  const scene = S.scene(atlas, found, { ...S.DEFAULTS });
  assert.equal(scene.flow, true);
  assert.deepEqual(scene.columns.map(({ title }) => title), ["Application Interfaces", "Application Components", "Data Objects"]);
  const column = (title) => scene.nodes.filter(({ rank }) => rank === scene.columns.find((entry) => entry.title === title).rank).map(({ label }) => label);
  assert.deepEqual(column("Application Interfaces").sort(), ["Purchase Request Setup", "Purchase Requests", "Request Approval Entries"]);
  assert.deepEqual(column("Application Components").sort(), ["Purchase Order Creation", "Purchase Request Mgt.", "Request Notifications"]);
  assert.deepEqual(column("Data Objects").sort(), ["Purchase Request", "Purchase Request Setup", "Purchase Request Status", "Request Approval Entry"]);
  // What is no application interface, component, or data object is not in it, nor is the test codeunit: permission sets are business roles.
  for (const label of ["PR - APPROVE", "Purchase Request UI Tests"]) assert.ok(!scene.nodes.some((node) => node.label === label), label);
  assert.equal(atlas.nodes.find(({ label }) => label === "Purchase Request UI Tests").test, true);
  // One kind of relation, each from a column on the left to one on the right, each pair once.
  assert.deepEqual(scene.kinds.map(({ kind }) => kind), ["uses"]);
  assert.ok(scene.edges.every(([from, to]) => scene.nodes[from].rank < scene.nodes[to].rank));
  assert.equal(new Set(scene.edges.map(([from, to]) => `${from}>${to}`)).size, scene.edges.length);
  const at = (label, title) => scene.nodes.findIndex((node) => node.label === label && (!title || node.rank === scene.columns.find((entry) => entry.title === title).rank));

  // The way of an object: what uses it and what it uses, all the way.
  const names = (set) => [...set].map((index) => scene.nodes[index].label).sort();
  assert.deepEqual(names(S.highlight(atlas, scene, { ...S.DEFAULTS, sel: scene.nodes[at("Request Notifications")].id })), ["Purchase Request", "Request Notifications"]);
  const way = names(S.highlight(atlas, scene, { ...S.DEFAULTS, sel: scene.nodes[at("Purchase Request Mgt.")].id }));
  assert.ok(way.includes("Purchase Requests") && way.includes("Request Approval Entry") && !way.includes("Request Notifications"));
  // Another level lights nothing by a selection alone.
  assert.equal(S.highlight(atlas, S.scene(atlas, found, { ...S.DEFAULTS, level: "objects" }), { ...S.DEFAULTS, level: "objects", sel: scene.nodes[at("Request Notifications")].id }), undefined);

  // As text it reads in the order of the columns; as a picture the columns have their titles.
  const text = (await renderView(purchasing, { level: "landscape" })).content;
  assert.match(text, /^BC Atlas Purchasing Example: Landscape\n10 nodes, 12 relations\. How it works, from left to right: /u);
  assert.deepEqual([...text.matchAll(/^(\S[^\n]*)$/gmu)].map(([line]) => line).slice(2), ["Application Interfaces", "Application Components", "Data Objects"]);
  const picture = (await renderView(purchasing, { level: "landscape", format: "svg" })).content;
  for (const title of ["APPLICATION INTERFACES", "APPLICATION COMPONENTS", "DATA OBJECTS"]) assert.ok(picture.includes(`>${title}</text>`), title);
  // The columns stand from left to right.
  const x = (label) => Number(picture.match(new RegExp(`<text x="([\\d.-]+)"[^>]*>${label}</text>`, "u"))[1]);
  assert.ok(x("APPLICATION INTERFACES") < x("APPLICATION COMPONENTS") && x("APPLICATION COMPONENTS") < x("DATA OBJECTS"));
  assert.ok(Math.abs(x("Request Notifications") - x("APPLICATION COMPONENTS")) < 40, "each node under the title of its column");

  const plain = S.scene(await multi.atlas(), S.index(await multi.atlas()), { ...S.DEFAULTS });
  assert.deepEqual(plain.columns.map(({ title }) => title), ["Application Interfaces", "Application Components", "Data Objects"]);
  assert.ok(plain.nodes.some(({ label }) => label === "Customer"), "what it uses of other apps is part of how it works");
});

test("a large project shows areas in the overview, and an area opens to its objects", async () => {
  // 60 pages, codeunits, and tables in three namespaces: more than the overview shows one by one.
  const nodes = [];
  const edges = [];
  for (const [component, count] of [["Sales", 30], ["Stock", 20], ["Finance", 10]]) {
    nodes.push({ id: `module::${component}`, kind: "module", label: component, color: "#000000" });
    for (let at = 0; at < count; at++) {
      const type = ["page", "codeunit", "table"][at % 3];
      nodes.push({ id: `${component}-${at}`, kind: "object", type, element: ELEMENT[type], label: `${component} ${type} ${at}`, namespace: component, color: "#000000" });
      // A page uses the codeunit after it, a codeunit the table after it.
      if (type !== "table") edges.push([nodes.length - 1, nodes.length, 0, 1]);
    }
  }
  // Stock uses the data of Sales.
  edges.push([nodes.findIndex(({ id }) => id === "Stock-1"), nodes.findIndex(({ id }) => id === "Sales-2"), 0, 3]);
  const atlas = { title: "Large", nodes, edges, relations: [{ kind: "calls" }], objectRelations: ["calls"], levels: LEVELS, viewpoints: HAND_VIEWPOINTS, statuses: [], findings: [], stories: [], visibility: {} };
  const found = S.index(atlas);
  const scene = S.scene(atlas, found, { ...S.DEFAULTS });
  assert.deepEqual(scene.columns.map(({ title }) => title), ["Application Interfaces", "Application Components", "Data Objects"]);
  // One box per area and column, the largest area first in every column.
  assert.deepEqual(scene.nodes.filter(({ rank }) => rank === 0).sort((a, b) => a.order - b.order).map(({ label }) => label), ["Sales · 10", "Stock · 7", "Finance · 4"]);
  assert.equal(scene.nodes.length, 9);
  const area = scene.entries.find(({ node }) => node.id === "area::component::Stock").node;
  assert.deepEqual([area.kind, area.count, area.holder], ["area", 7, "module::Stock"]);
  assert.match(area.about, /^7 application components of Stock: Stock codeunit 1, /u);
  // Relations between areas, with how many there are; what runs through the column between is told by that way.
  const edge = (from, to) => scene.edges.find(([a, b]) => scene.nodes[a].id === from && scene.nodes[b].id === to);
  assert.equal(edge("area::interface::Sales", "area::component::Sales")[3], 10);
  assert.equal(edge("area::component::Stock", "area::data::Sales")[3], 3);
  assert.equal(edge("area::interface::Sales", "area::data::Sales"), undefined);
  // A double click on an area goes into its namespace: how that works, object by object.
  assert.deepEqual(S.into(atlas, area, { ...S.DEFAULTS }), { inside: "module::Stock", focus: "", sel: "", story: "" });
  const inside = S.scene(atlas, found, { ...S.DEFAULTS, inside: "module::Stock" });
  assert.equal(inside.title, "Stock");
  assert.equal(inside.nodes.length, 20);
  assert.ok(inside.nodes.every(({ label }) => label.startsWith("Stock ")));
});

test("every area of a large overview leads on: to its namespace, or to the level that lists what it holds", () => {
  // 20 namespaces of 6 objects each, and tables of another app: more areas than a column shows.
  const nodes = [];
  const edges = [];
  for (let n = 0; n < 20; n++) {
    nodes.push({ id: `module::app::NS${n}`, kind: "module", label: `NS${n}`, app: "App", color: "#000000" });
    for (let at = 0; at < 6; at++) {
      const type = ["page", "codeunit", "table"][at % 3];
      nodes.push({ id: `NS${n}-${at}`, kind: "object", type, element: ELEMENT[type], label: `NS${n} ${type} ${at}`, namespace: `NS${n}`, app: "App", color: "#000000" });
      if (type !== "table") edges.push([nodes.length - 1, nodes.length, 0, 1]);
    }
  }
  for (const [id, label] of [[18, "Customer"], [23, "Vendor"], [27, "Item"]]) {
    nodes.push({ id: `base::table::${id}`, kind: "object", type: "table", element: "DataObject", label, external: true, color: "#000000" });
    edges.push([nodes.findIndex(({ id: key }) => key === "NS0-1"), nodes.length - 1, 0, 1]);
  }
  const atlas = { title: "Large", nodes, edges, relations: [{ kind: "calls" }], objectRelations: ["calls"], levels: LEVELS, viewpoints: HAND_VIEWPOINTS, statuses: [], findings: [], stories: [], visibility: {} };
  const scene = S.scene(atlas, S.index(atlas), { ...S.DEFAULTS });
  const areas = scene.entries.map(({ node }) => node).filter(({ kind }) => kind === "area");
  const more = areas.find(({ label }) => / more areas · /u.test(label));
  const other = areas.find(({ label }) => label.startsWith("Other apps"));
  assert.ok(more && other, "a large overview has a box for the rest, and one for the other apps");
  for (const area of areas) assert.ok(S.into(atlas, area, { ...S.DEFAULTS }), `${area.label} leads on`);
  assert.deepEqual(S.into(atlas, areas.find(({ label }) => label.startsWith("NS0 ")), { ...S.DEFAULTS }).inside, "module::app::NS0", "a namespace opens to its objects");
  assert.equal(S.into(atlas, more, { ...S.DEFAULTS }).level, "modules", "the rest: every namespace, on the level of the modules");
  assert.equal(S.into(atlas, other, { ...S.DEFAULTS }).level, "apps", "the other apps: on the level of the apps");

  // A namespace above the limit opens to its objects, one by one: areas only where they divide.
  const big = [];
  for (let at = 0; at < 60; at++) big.push({ id: `Big-${at}`, kind: "object", type: ["page", "codeunit", "table"][at % 3], element: ELEMENT[["page", "codeunit", "table"][at % 3]], label: `Big ${at}`, namespace: "Big", app: "App", color: "#000000" });
  const many = { ...atlas, nodes: [...nodes, { id: "module::app::Big", kind: "module", label: "Big", app: "App", color: "#000000" }, ...big] };
  const inside = S.scene(many, S.index(many), { ...S.DEFAULTS, inside: "module::app::Big" });
  assert.equal(inside.entries.filter(({ node }) => node.kind === "object").length, 60);
  assert.ok(!inside.entries.some(({ node }) => node.kind === "area"), "no box that only names the namespace again");

  // A namespace of two apps is an area per app, and each opens to all of its objects.
  const shared = [];
  for (const app of ["First", "Second"]) {
    shared.push({ id: `module::${app}::Shared`, kind: "module", label: "Shared", app, color: "#000000" });
    for (let at = 0; at < 30; at++) shared.push({ id: `${app}-${at}`, kind: "object", type: "codeunit", element: "ApplicationComponent", label: `${app} ${at}`, namespace: "Shared", app, color: "#000000" });
  }
  const two = { ...atlas, nodes: [...nodes, ...shared] };
  const split = S.scene(two, S.index(two), { ...S.DEFAULTS }).entries.map(({ node }) => node).filter(({ kind, area }) => kind === "area" && area?.startsWith("Shared"));
  assert.deepEqual(split.map(({ area, holder }) => [area, holder]).sort(), [["Shared (First)", "module::First::Shared"], ["Shared (Second)", "module::Second::Shared"]]);
});

test("an app and a namespace open to their objects", async () => {
  assert.match((await renderView(multi, { level: "objects", inside: "Contoso Core" })).content, /^multi-app: Contoso Core\n6 nodes, 9 relations\. The objects of the app Contoso Core, and what they do with each other\./u);
  // From the overview a namespace opens to how it works: its application interfaces, its application components, its data objects.
  assert.match((await renderView(multi, { inside: "Contoso.Core.Items" })).content, /^multi-app: Contoso\.Core\.Items\n3 nodes, 1 relation\. How the namespace Contoso\.Core\.Items works, from left to right: its application interfaces, its application components, and its data objects\.\n\nApplication Interfaces\n {2}page CON Item Card/u);
  const namespace = JSON.parse((await renderView(multi, { level: "objects", inside: "Contoso.Core.Items", format: "json" })).content);
  assert.deepEqual(namespace.nodes.map(({ label }) => label).sort(), ["CON Item", "CON Item Card", "CON Price Group"]);
  assert.equal(namespace.relations.length, 2);
  await assert.rejects(renderView(multi, { inside: "component:Core" }), /names no node/u);
});

test("every node leads on, and the way back is a trail", async () => {
  const atlas = await multi.atlas();
  const found = S.index(atlas);
  const node = (label, kind) => atlas.nodes.find((candidate) => candidate.label === label && (!kind || candidate.kind === kind));
  const state = { ...S.DEFAULTS, level: "modules" };
  const core = node("Contoso.Core.Items", "module");
  const item = node("CON Item", "object");
  // A double click goes into what a node is made of: a namespace into its objects, an object into its procedures.
  assert.deepEqual(S.into(atlas, core, state), { inside: core.id, focus: "", sel: core.id, story: "" });
  assert.deepEqual(S.into(atlas, item, { ...state, inside: core.id }), { inside: item.id, focus: "", sel: item.id, story: "" });
  assert.equal(S.into(atlas, item, { ...state, inside: item.id }), undefined, "it is open already");
  assert.equal(S.into(atlas, { kind: "member", id: "x" }, state), undefined, "a procedure opens in the source");
  // What is in another app has no inside here: the view shows what is next to it.
  const customer = atlas.nodes.find(({ external }) => external);
  assert.deepEqual(S.into(atlas, customer, state), { level: "objects", viewpoint: "layered", inside: "", focus: customer.id, depth: "1", sel: customer.id, story: "" });

  // Where the view is: the level, the opened object, and what it is near.
  const trail = S.trail(atlas, found, { ...state, inside: item.id, focus: node("CON Item Sync").id });
  assert.deepEqual(trail.map(({ label }) => label), ["Modules", "CON Item", "near CON Item Sync"]);
  assert.deepEqual(trail[0].change, { inside: "", focus: "", story: "" });
  assert.deepEqual(trail[1].change, { inside: item.id, focus: "", story: "" });
  assert.deepEqual(S.trail(atlas, found, state).map(({ label }) => label), ["Modules"], "a level alone has no way back");

  // The same node from another side: the viewpoints it is in.
  assert.deepEqual(S.viewpointsOf(atlas, found, item.id).map(({ id }) => id), ["layered", "information", "usage", "implementation"]);
  assert.deepEqual(S.viewpointsOf(atlas, found, core.id).map(({ id }) => id), []);

});

test("a story reads as text and as a document, and each step is a view", async () => {
  const text = (await renderView(multi, { story: "fix" })).content;
  assert.match(text, /^multi-app: What to fix\n1 finding, the most severe first/u, "what is serious comes before what is only info");
  assert.match(text, /\n1\. warning: undeclared-app-dependency \[warning\]\n/u);
  const markdown = (await renderView(multi, { story: "fix", format: "md" })).content;
  assert.match(markdown, /^# What to fix\n\n1 finding, the most severe first.+\n\n_Generated by BC Atlas .+ from the AL source of multi-app\. Do not edit; export it again\._\n\n## 1\. /u);
  assert.equal(JSON.parse((await renderView(purchasing, { story: "system", format: "json" })).content).steps.length, 8);

  // One step: the nodes it is about, in its view.
  const step = JSON.parse((await renderView(multi, { story: "fix", step: 1, format: "json" })).content);
  assert.deepEqual([step.level, step.viewpoint, step.status], ["objects", "layered", "health"]);
  assert.ok(step.nodes.some(({ label }) => label === "CON Item Sync"));

  // Every story as one document: the documentation of the system.
  const documentation = (await renderView(multi, { stories: true, format: "md" })).content;
  assert.match(documentation, /^# multi-app\n/u);
  for (const title of ["What multi-app is", "What to fix"]) assert.ok(documentation.includes(`\n## ${title}\n`), title);

  await assert.rejects(renderView(purchasing, { story: "nope" }), /unknown story "nope"; this project has: system, journey-purchase-request-to-order$/u);
  await assert.rejects(renderView(multi, { story: "fix", step: 9 }), /--step must be a number from 1 to 1/u);
  await assert.rejects(renderView(purchasing, { viewpoint: "structure" }), /unknown viewpoint "structure"; this project has: layered, information, cooperation, usage, process, implementation, organization$/u, "a viewpoint with nothing in it does not exist for a project");
  await assert.rejects(renderView(multi, { status: "guides" }), /unknown status "guides"; this project has: health, permissions, coupling, cohesion, propagation, visibility$/u, "nor does a status with nothing to say");
  await assert.rejects(renderView(multi, { level: "procedures" }), /--level procedures needs --inside, the object to look into/u);
});

test("a picture is drawn without a browser, in every form, the same every time", async () => {
  const picture = async (options) => (await renderView(purchasing, { format: "svg", ...options })).content;
  const diagram = await picture({ level: "objects", viewpoint: "information", form: "diagram" });
  assert.match(diagram, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 1440 900" width="1440" height="900" role="img" aria-label="Information Structure">/u);
  // Boxes with their names, and relations as curves between them.
  assert.equal([...diagram.matchAll(/<text /gu)].length, 7, "one name per node");
  for (const name of ["Purchase Request", "Purchase Request Mgt.", "Request Approval Entry"]) assert.ok(diagram.includes(`>${name}</text>`), name);
  assert.match(diagram, /<path d="M[\d. -]+C[\d. -]+"/u);
  assert.equal(diagram, await picture({ level: "objects", viewpoint: "information", form: "diagram" }), "the same options give the same picture");

  const flat = await picture({ level: "objects", viewpoint: "information" });
  // Every node in the symbol of what it is: a cylinder for a table, a hexagon for a codeunit, a circle for the rest.
  const symbols = [...flat.matchAll(/<path d="[^"]+" fill="#[0-9A-Fa-f]{6}" fill-opacity="[\d.]+" stroke="[^"]+" stroke-width="[\d.]+" stroke-linejoin="round"\/>/gu)].length;
  assert.equal([...flat.matchAll(/<circle /gu)].length + symbols, 7, "one symbol per node");
  assert.ok(symbols >= 2, "tables and codeunits have a symbol of their own");
  assert.notEqual(flat, await picture({ level: "objects", viewpoint: "information", form: "3d" }), "3D is another picture of the same nodes");
  // Dark, another size, a selection, and what a search finds standing out.
  const dark = await picture({ level: "objects", viewpoint: "organization", form: "diagram", theme: "dark", width: 800, height: 600, select: "codeunit:50220" });
  assert.match(dark, /viewBox="0 0 800 600"/u);
  assert.match(dark, /<rect width="800" height="600" fill="#0a1226"\/>/u);
  const found = await picture({ level: "objects", find: "setup" });
  assert.ok([...found.matchAll(/fill-opacity="0\.26"/gu)].length > 5, "the rest steps back");
  // Check: a ring on what has a finding.
  const rings = (await renderView(multi, { format: "svg", check: true })).content;
  assert.ok(rings.length > (await renderView(multi, { format: "svg" })).content.length && rings.includes('stroke="#2A78D6"'), "the findings are on the graph");

  const png = (await renderView(purchasing, { level: "apps", form: "diagram", format: "png" })).content;
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "a PNG");
  await assert.rejects(renderView(purchasing, { format: "svg", width: 50 }), /--width must be a number of pixels from 200 to 8000/u);
  await assert.rejects(renderView(purchasing, { story: "system", format: "csv" }), /a story writes text, md, or json; add --step/u);
});

test("a link opens the same view in the app", async () => {
  const link = (await renderView(purchasing, { level: "objects", viewpoint: "information", form: "diagram", check: true, find: "Setup", format: "link" })).content.trim();
  assert.equal(link, "#level=objects&viewpoint=information&form=diagram&q=Setup&check=1");
  const atlas = await purchasing.atlas();
  const state = viewState(atlas, { inside: "codeunit:50220", form: "3d" });
  assert.equal(atlas.nodes.find(({ id }) => id === state.inside).label, "Purchase Request Mgt.");
  assert.match(S.stateHash(state), /^#form=3d&inside=.+codeunit%3A%3A50220$/u);
});

test("bca view prints to the terminal and writes files by their extension", () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-view-"));
  const run = (...args) => spawnSync(process.execPath, [cli, "view", path.join(root, "examples", "purchasing-app"), ...args], { encoding: "utf8", timeout: 180_000 });
  try {
    const overview = run();
    assert.equal(overview.status, 0, overview.stderr);
    assert.match(overview.stdout, /^BC Atlas Purchasing Example: 16 objects in 1 app/u);
    assert.match(overview.stdout, /\n {2}information {5}7 nodes, 11 relations/u);

    const svg = path.join(directory, "out", "data.svg");
    const written = run("--level", "objects", "--viewpoint", "information", "--form", "diagram", "-o", svg);
    assert.equal(written.status, 0, written.stderr);
    assert.match(written.stderr, /Information Structure: 7 node\(s\), 11 relation\(s\)\nWrote /u);
    assert.equal(written.stdout, "");
    assert.match(readFileSync(svg, "utf8"), /^<svg .*>Purchase Request Mgt\.<\/text>/su);

    const csv = path.join(directory, "relations.csv");
    assert.equal(run("--level", "objects", "--viewpoint", "information", "--rows", "relations", "-o", csv).status, 0);
    assert.match(readFileSync(csv, "utf8"), /\nPurchase Request Mgt\.,Purchase Request,(?:reads,Access Read|writes,Access Write),\d+/u);
    const png = path.join(directory, "system.png");
    assert.equal(run("--form", "3d", "--check", "-o", png).status, 0);
    assert.equal(readFileSync(png).subarray(1, 4).toString(), "PNG");
    const docs = path.join(directory, "system.md");
    assert.equal(run("--stories", "-o", docs).status, 0);
    assert.match(readFileSync(docs, "utf8"), /^# BC Atlas Purchasing Example\n/u);

    // The model has one file format, the ArchiMate exchange file: no JSON of our own.
    const json = run("--story", "system", "--format", "json");
    assert.equal(json.status, 2);
    assert.match(json.stderr, /--format must be one of: text, md, csv, svg, png, link/u);
    const wrong = run("--level", "nope");
    assert.equal(wrong.status, 2);
    assert.match(wrong.stderr, /--level must be one of: landscape, apps, modules, objects, procedures \(received "nope"\)/u);
    const none = run("--viewpoint", "structure");
    assert.equal(none.status, 2);
    assert.match(none.stderr, /unknown viewpoint "structure"; this project has: layered, information, cooperation, usage, process, implementation, organization\n/u);
    for (const removed of ["--lens", "--color"]) assert.equal(run(removed, "x").status, 2, `${removed} is no option anymore`);
    const noFile = run("--format", "png");
    assert.equal(noFile.status, 2);
    assert.match(noFile.stderr, /a PNG needs --output/u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
