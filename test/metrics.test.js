import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { renderView } from "../src/app/view.js";
import { Workspace } from "../src/app/workspace.js";

// Groups and metrics: the map groups by namespace, app, kind, element,
// aspect, cycle, or computed community; an app and a namespace have incoming
// and outgoing coupling, instability, cohesion, and propagation, on the
// group, as columns of the list, and as a status; and the relations
// publishes, starts, and events are produced.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const example = (name) => new Workspace(path.join(root, "examples", name), {}, { live: false });
const S = globalThis.BCA_SCENE;

/** A project of one app from AL files: { "Name.al": "source" }. */
function project(files) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-metrics-"));
  writeFileSync(path.join(directory, "app.json"), JSON.stringify({ id: "6a6b5a44-7f6c-4c58-9d38-0b0a4c1f1a01", name: "Metrics", publisher: "BCA", version: "1.0.0.0", idRanges: [{ from: 50000, to: 50099 }] }));
  mkdirSync(path.join(directory, "src"));
  for (const [name, source] of Object.entries(files)) writeFileSync(path.join(directory, "src", name), source);
  return directory;
}

const SOURCE = {
  "Order.al": `namespace Shop.Orders;
using Shop.Stock;
table 50000 "Shop Order" { fields { field(1; "No."; Code[20]) { } } }
codeunit 50001 "Order Mgt."
{
    procedure Release(var Order: Record "Shop Order")
    var
        Stock: Codeunit "Stock Mgt.";
    begin
        Order.Modify();
        Stock.Reserve();
        OnAfterRelease(Order);
        Codeunit.Run(Codeunit::"Order Post");
        TaskScheduler.CreateTask(Codeunit::"Order Archive", Codeunit::"Order Failed");
    end;

    [IntegrationEvent(false, false)]
    local procedure OnAfterRelease(var Order: Record "Shop Order")
    begin
    end;
}
codeunit 50002 "Order Post" { trigger OnRun() var Mgt: Codeunit "Order Mgt."; Order: Record "Shop Order"; begin Mgt.Release(Order); end; }
codeunit 50003 "Order Archive" { trigger OnRun() begin end; }
codeunit 50004 "Order Failed" { trigger OnRun() begin end; }
`,
  "Stock.al": `namespace Shop.Stock;
using Shop.Orders;
codeunit 50010 "Stock Mgt."
{
    procedure Reserve()
    var
        Publisher: Codeunit "Stock Events";
    begin
        Publisher.OnReserved();
        StartSession(SessionId, Codeunit::"Stock Sync");
    end;

    var
        SessionId: Integer;
}
codeunit 50011 "Stock Events"
{
    [IntegrationEvent(false, false)]
    procedure OnReserved()
    begin
    end;
}
codeunit 50012 "Stock Sync" { trigger OnRun() begin end; }
codeunit 50013 "Stock Listener"
{
    [EventSubscriber(ObjectType::Codeunit, Codeunit::"Order Mgt.", 'OnAfterRelease', '', false, false)]
    local procedure Listen(var Order: Record "Shop Order")
    begin
    end;
}
`
};

test("publishes, starts, and events are produced", async () => {
  const directory = project(SOURCE);
  try {
    const workspace = new Workspace(directory, {}, { live: false });
    const atlas = await workspace.atlas();
    const said = new Set(atlas.edges.map(([from, to, relation]) => `${atlas.nodes[from].label} ${atlas.relations[relation].kind} ${atlas.nodes[to].label}`));
    // An object that raises an event of another object publishes it.
    assert.ok(said.has("Stock Mgt. publishes Stock Events"));
    // StartSession and TaskScheduler.CreateTask start a codeunit; Codeunit.Run runs it.
    assert.ok(said.has("Stock Mgt. starts Stock Sync"));
    assert.ok(said.has("Order Mgt. starts Order Archive"));
    assert.ok(said.has("Order Mgt. starts Order Failed"));
    assert.ok(said.has("Order Mgt. runs Order Post"));
    assert.ok(said.has("Stock Listener subscribes Order Mgt."));
    for (const kind of ["publishes", "starts"]) assert.equal(atlas.relations.find((relation) => relation.kind === kind).relationship, "Triggering");
    assert.ok(atlas.viewpoints.find(({ id }) => id === "cooperation").relations.includes("starts"));

    // Inside the publisher: the procedure raises the event, and the event starts its subscriber.
    const mgt = atlas.nodes.find(({ label }) => label === "Order Mgt.");
    const inside = await workspace.inside(mgt.id);
    const label = (id) => inside.nodes.find((node) => node.id === id)?.label ?? atlas.nodes.find((node) => node.id === id)?.label;
    const told = new Set(inside.edges.map(([from, to, relation]) => `${label(from)} ${inside.relations[relation].kind} ${label(to)}`));
    assert.ok([...told].some((line) => /^Release\(.*\) publishes OnAfterRelease\(/u.test(line)), [...told].join("\n"));
    assert.ok([...told].some((line) => /^OnAfterRelease\(.*\) events Stock Listener$/u.test(line)));
    assert.ok([...told].some((line) => /^Release\(.*\) starts Order Archive$/u.test(line)));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("an app and a namespace have the same numbers: coupling, instability, cohesion, propagation", async () => {
  const directory = project(SOURCE);
  try {
    const workspace = new Workspace(directory, {}, { live: false });
    const atlas = await workspace.atlas();
    const found = S.index(atlas);
    const at = (label) => atlas.nodes.findIndex((node) => node.label === label);
    const numbers = found.metrics();
    const orders = numbers.module.get(at("Shop.Orders"));
    const stock = numbers.module.get(at("Shop.Stock"));
    // Orders: Order Mgt. uses Stock Mgt. (one object outside); Stock Listener uses Order Mgt. and the table.
    assert.deepEqual([orders.objects, orders.uses, orders.usedBy], [5, 1, 1]);
    assert.deepEqual([stock.objects, stock.uses, stock.usedBy], [4, 2, 1]);
    assert.equal(orders.instability, 0.5);
    assert.equal(stock.instability.toFixed(2), "0.67");
    // Cohesion: the relations inside, plus one, by the objects.
    assert.equal(orders.cohesion, (6 + 1) / 5);
    assert.equal(stock.cohesion, (2 + 1) / 4);
    // Propagation: a change to Stock Events reaches Stock Mgt., through it Order Mgt., and through that Order Post and Stock Listener.
    const reach = (label) => Math.round(numbers.reach[at(label)] * 8);
    assert.equal(reach("Stock Events"), 4);
    assert.equal(reach("Order Mgt."), 2, "Order Post and Stock Listener");
    assert.equal(reach("Stock Listener"), 0);
    assert.ok(orders.propagation > 0 && orders.propagation < 1 && stock.propagation > 0);
    // One app: nothing outside it.
    const app = numbers.app.get(at("Metrics"));
    assert.deepEqual([app.objects, app.usedBy, app.uses, app.instability], [9, 0, 0, -1]);

    // As columns of the list, where the nodes are namespaces or apps ...
    const list = await renderView(workspace, { level: "modules", form: "list", format: "md" });
    assert.match(list.content, /\| Name \| Kind \| Element \| In \| Out \| Findings \| Used by \| Uses \| Instability \| Cohesion \| Propagation \|/u);
    assert.match(list.content, /\| Shop\.Orders \| module \| Application Component \| \d+ \| \d+ \| \d+ \| 1 \| 1 \| 0\.50 \| 1\.40 \| \d+\.\d % \|/u);
    assert.match(list.content, /\| Shop\.Stock \| module \| Application Component \| \d+ \| \d+ \| \d+ \| 1 \| 2 \| 0\.67 \| 0\.75 \| \d+\.\d % \|/u);
    const sorted = await renderView(workspace, { level: "modules", form: "list", sort: "cohesion", format: "json" });
    assert.deepEqual(sorted.state.sort, "cohesion");
    // ... on the group, where the objects are grouped by them ...
    const grouped = await renderView(workspace, { level: "objects", form: "list", format: "md" });
    assert.match(grouped.content, /## Shop\.Orders\n\nused by 1, uses 1, instability 0\.50, cohesion 1\.40, propagation \d+\.\d %\./u);
    const scene = S.scene(atlas, found, { ...S.DEFAULTS, level: "objects", group: "app" });
    assert.equal(scene.groupMetrics[scene.groups.indexOf("Metrics")].objects, 9);
    // ... and as a status.
    for (const status of ["cohesion", "propagation"]) {
      assert.ok(atlas.statuses.some(({ id }) => id === status));
      const colored = S.scene(atlas, found, { ...S.DEFAULTS, level: "modules", status });
      assert.ok(colored.classes.length >= 1 && colored.classes.every(({ label }) => label));
    }
    const cohesion = S.scene(atlas, found, { ...S.DEFAULTS, level: "modules", status: "cohesion" });
    assert.deepEqual(cohesion.entries.map(({ node }, index) => [node.label, cohesion.classOf[index].key]).sort(), [["Shop.Orders", "medium"], ["Shop.Stock", "low"]]);
    const propagation = S.scene(atlas, found, { ...S.DEFAULTS, level: "objects", status: "propagation" });
    assert.equal(propagation.classOf[propagation.place.get(atlas.nodes[at("Stock Events")].id)].key, "wide");
    assert.equal(propagation.classOf[propagation.place.get(atlas.nodes[at("Stock Listener")].id)].key, "none");
    assert.deepEqual(S.numbersOf(found, atlas.nodes[at("Shop.Orders")], at("Shop.Orders")).map(([title]) => title), ["Used by", "Uses", "Instability", "Cohesion", "Propagation"]);
    // Every metric has a definition in the glossary.
    for (const id of ["usedBy", "uses", "instability", "cohesion", "propagation"]) assert.ok(atlas.glossary.metrics.find((metric) => metric.id === id).summary.length > 40);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("the map groups by element, aspect, cycle, and computed community", async () => {
  const directory = project(SOURCE);
  try {
    const workspace = new Workspace(directory, {}, { live: false });
    const atlas = await workspace.atlas();
    const found = S.index(atlas);
    const grouped = (group, level = "objects") => {
      const scene = S.scene(atlas, found, { ...S.DEFAULTS, level, group });
      const groups = new Map();
      scene.nodes.forEach(({ label, group: at }) => (groups.get(scene.groups[at]) ?? groups.set(scene.groups[at], []).get(scene.groups[at])).push(label));
      return groups;
    };
    assert.deepEqual([...grouped("element").keys()].sort(), ["Application Component", "Data Object"]);
    assert.deepEqual([...grouped("aspect").keys()].sort(), ["Active Structure", "Passive Structure"]);
    // Order Mgt. and Order Post use each other: one cycle; the rest is in none.
    const cycles = grouped("cycle");
    assert.deepEqual(cycles.get("Cycle 1: Order Mgt. and 1 more").sort(), ["Order Mgt.", "Order Post"]);
    assert.equal(cycles.get("No cycle").length, 7);
    // Communities follow the relations, not the namespaces: every node is in one, named by its hub.
    const communities = grouped("community");
    assert.ok(communities.size >= 2 && communities.size < 9);
    assert.equal([...communities.values()].flat().length, 9);
    assert.ok([...communities.keys()].every((name) => /^(Around |Alone: |No relation)/u.test(name)));
    assert.deepEqual([...grouped("community").keys()], [...communities.keys()], "the same groups every time");
    // The same options on the command line, on every level.
    for (const group of S.GROUPS) for (const level of ["apps", "modules", "objects"]) assert.ok((await renderView(workspace, { level, group, form: "list", format: "json" })).counts.nodes > 0, `${level} by ${group}`);
    await assert.rejects(renderView(workspace, { group: "color" }), /--group must be one of: namespace, app, kind, element, layer, aspect, cycle, community, feature, journey, role, page, file, none/u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("the examples keep their relations, and the purchasing example compares its namespace", async () => {
  const atlas = await example("multi-app").atlas();
  const found = S.index(atlas);
  const modules = S.table(found, S.scene(atlas, found, { ...S.DEFAULTS, level: "modules" }), S.shown(S.scene(atlas, found, { ...S.DEFAULTS, level: "modules" }), S.DEFAULTS, atlas));
  const rows = modules.groups.flatMap(({ rows: members }) => members);
  assert.equal(rows.length, 4);
  for (const { cells } of rows) for (const { key } of S.HOLDER_METRICS) assert.equal(typeof cells[key], "number", `${cells.name} has ${key}`);
  // Sorted by a metric, the largest first.
  const byUses = S.table(found, S.scene(atlas, found, { ...S.DEFAULTS, level: "modules", group: "none" }), S.shown(S.scene(atlas, found, { ...S.DEFAULTS, level: "modules", group: "none" }), S.DEFAULTS, atlas), "uses").groups[0].rows.map(({ cells }) => cells.uses);
  assert.deepEqual(byUses, [...byUses].sort((a, b) => b - a));
});
