import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ELEMENTS, RELATIONSHIPS, elementOf } from "../src/archimate.js";
import { PROPERTIES, renderExchange } from "../src/archimate-exchange.js";
import { Workspace } from "../src/app/workspace.js";
import { renderView } from "../src/app/view.js";
import { parseConfig } from "../src/config.js";
import "../src/app/ui/graph-layout.js";
import "../src/app/ui/graph-draw.js";
import "../src/app/ui/scene.js";
import "../src/app/ui/panels.js";

// ArchiMate, further: a procedure that is offered is a service; files,
// findings, and the states of Git are elements; the exchange file carries
// procedures and events with what AL says about them; the diagram draws
// relationships as ArchiMate does; and a matrix counts them aspect by aspect.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const S = globalThis.BCA_SCENE;
const P = globalThis.BCA_PANELS;
const example = (name) => new Workspace(path.join(root, "examples", name), {}, { live: false });

test("a public procedure and a method of an interface are services, a local procedure is a function", async () => {
  assert.deepEqual(elementOf({ kind: "member", type: "procedure", service: true }), { element: "ApplicationService", layer: "Application", aspect: "Behavior" });
  assert.equal(elementOf({ kind: "member", type: "procedure" }).element, "ApplicationFunction");
  assert.equal(elementOf({ kind: "member", type: "event", service: true }).element, "ApplicationEvent", "only a procedure");

  const workspace = example("warehouse-app");
  const atlas = await workspace.atlas();
  const inside = async (label) => (await workspace.inside(atlas.nodes.find((node) => node.kind === "object" && node.label === label).id)).nodes.filter(({ kind }) => kind === "member");
  const processor = Object.fromEntries((await inside("Warehouse Processor")).map((node) => [node.label.replace(/\(.*$/u, ""), node.element]));
  assert.equal(processor.Process, "ApplicationService");
  assert.equal(processor.ValidateRequest, "ApplicationFunction");
  const methods = await inside("Handles Warehouse Activity");
  assert.ok(methods.length > 0);
  for (const method of methods) assert.equal(method.element, "ApplicationService", method.label);
});

test("the files of the source are artifacts, and a finding is an assessment between its rule and its object", async () => {
  const atlas = await example("warehouse-app").atlas();
  const files = atlas.nodes.filter(({ kind }) => kind === "file");
  const objects = atlas.nodes.filter((node) => node.kind === "object" && !node.external);
  assert.deepEqual(files.map(({ label }) => label).sort(), [...new Set(objects.map(({ file }) => file))].sort());
  for (const file of files) assert.deepEqual([file.element, file.layer], ["Artifact", "Technology"]);
  const kindOf = (at) => atlas.relations[at].kind;
  const defined = atlas.edges.filter((edge) => kindOf(edge[2]) === "defines");
  assert.equal(defined.length, objects.length, "every object is written in one file");
  assert.equal(atlas.relations.find(({ kind }) => kind === "defines").relationship, "Realization");

  const findings = atlas.nodes.filter(({ kind }) => kind === "finding");
  assert.equal(findings.length, atlas.findings.length);
  for (const finding of findings) assert.deepEqual([finding.element, finding.layer], ["Assessment", "Motivation"]);
  assert.equal(atlas.edges.filter((edge) => kindOf(edge[2]) === "finds").length, findings.length, "one rule each");

  // The viewpoint of the files: each file and what is written in it.
  const found = S.index(atlas);
  const state = { ...S.DEFAULTS, level: "objects", viewpoint: "implementation" };
  const scene = S.scene(atlas, found, state);
  assert.equal(scene.entries.filter(({ node }) => node.kind === "file").length, files.length);
  assert.equal(scene.edges.length, defined.length);
  for (const [from, to] of scene.edges) assert.deepEqual([scene.entries[from].node.kind, scene.entries[to].node.kind], ["file", "object"]);
  // Technology, Motivation, and the Application layer all have elements now.
  const layers = new Set(atlas.nodes.map(({ layer }) => layer));
  for (const layer of ["Application", "Technology", "Motivation"]) assert.ok(layers.has(layer), layer);
});

const git = (cwd, ...args) => execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8" });

test("compared with another state, the two states are plateaus and what differs is the gap", async () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-plateau-"));
  try {
    cpSync(path.join(root, "examples", "warehouse-app"), directory, { recursive: true });
    const config = path.join(directory, ".bca.json");
    if (existsSync(config)) writeFileSync(config, readFileSync(config, "utf8").replace(/^\s*"\$schema".*\n/mu, ""));
    git(directory, "init", "-q", "-b", "main");
    git(directory, "add", "-A");
    git(directory, "commit", "-q", "-m", "base");
    writeFileSync(path.join(directory, "New.al"), 'codeunit 50190 "Request Archive"\n{\n    procedure Archive()\n    begin\n    end;\n}\n');

    const atlas = await new Workspace(directory, { against: "main" }, { live: false }).atlas();
    const of = (kind) => atlas.nodes.filter((node) => node.kind === kind);
    assert.deepEqual(of("plateau").map(({ label, element }) => [label, element]), [["main", "Plateau"], ["Working copy", "Plateau"]]);
    const [gap] = of("gap");
    assert.deepEqual([gap.element, gap.layer], ["Gap", ELEMENTS.Gap[0]]);
    assert.ok(gap.about.startsWith(`${atlas.changes.counts.new} new, 0 changed, and 0 removed objects`), gap.about);
    const at = (id) => atlas.nodes.findIndex((node) => node.id === id);
    const from = atlas.edges.filter((edge) => edge[0] === at(gap.id)).map((edge) => [atlas.relations[edge[2]].kind, atlas.nodes[edge[1]].label]);
    assert.deepEqual(from.sort(), [["between", "Working copy"], ["between", "main"], ["changes", "Request Archive"]]);
    assert.ok(atlas.viewpoints.some(({ id }) => id === "migration"));

    const scene = S.scene(atlas, S.index(atlas), { ...S.DEFAULTS, level: "objects", viewpoint: "migration" });
    assert.deepEqual(scene.entries.map(({ node }) => node.label).sort(), ["Request Archive", "Working copy", "main", "main to the working copy"]);
    // What Git says is not part of the model of the system.
    const { xml } = renderExchange(atlas);
    assert.doesNotMatch(xml, /xsi:type="(?:Plateau|Gap|Assessment|Constraint)"/u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
  // Without a comparison there is nothing to migrate.
  assert.ok(!(await example("warehouse-app").atlas()).viewpoints.some(({ id }) => id === "migration"));
});

test("the exchange file carries the procedures and events, and what AL says as al.* properties", async () => {
  const workspace = example("warehouse-app");
  const atlas = await workspace.atlas();
  const inside = {};
  for (const node of atlas.nodes) if (node.kind === "object" && !node.external) inside[node.id] = await workspace.inside(node.id);
  const members = new Map(Object.values(inside).flatMap(({ nodes }) => nodes.filter(({ kind }) => kind === "member")).map((node) => [node.id, node]));
  assert.ok(members.size > 0);

  const without = renderExchange(atlas);
  const model = renderExchange(atlas, { inside });
  assert.equal(model.elements, without.elements + members.size);
  for (const element of new Set([...members.values()].map((node) => node.element))) assert.ok(model.xml.includes(`xsi:type="${element}"`), element);
  assert.match(model.xml, /<element identifier="[^"]+" xsi:type="ApplicationService"><name xml:lang="en">Process\(\)<\/name>/u);
  // An object is assigned to each of its procedures, and what a procedure does is a relationship of its own.
  assert.ok(model.relationships >= without.relationships + members.size);
  assert.ok((model.xml.match(/xsi:type="Assignment"/gu) ?? []).length >= [...members.values()].filter(({ type }) => type !== "event").length);
  assert.match(model.xml, /<item><label xml:lang="en">Files<\/label>/u);

  // Every property is named al.*, is defined once, and every value refers to a definition.
  for (const [, name] of PROPERTIES) assert.match(name, /^al\.[a-zA-Z]+$/u);
  const defined = [...model.xml.matchAll(/<propertyDefinition identifier="([^"]+)" type="string"><name[^>]*>([^<]+)<\/name>/gu)];
  assert.deepEqual(defined.map((match) => match[2]), PROPERTIES.filter(([key]) => model.xml.includes(`propertyDefinitionRef="prop-${key}"`)).map(([, name]) => name), "what is used, in the order of the list");
  const ids = new Set(defined.map((match) => match[1]));
  const used = new Set([...model.xml.matchAll(/propertyDefinitionRef="([^"]+)"/gu)].map((match) => match[1]));
  for (const id of used) assert.ok(ids.has(id), id);
  for (const key of ["type", "id", "file", "line", "access", "declaration", "relation"]) assert.ok(used.has(`prop-${key}`), key);
});

test("the diagram draws a relationship as ArchiMate does", async () => {
  // Every relationship of ArchiMate has its line and its ends.
  const { NOTATION } = globalThis.BCA_GRAPH_DRAW;
  assert.deepEqual(Object.keys(NOTATION).sort(), [...RELATIONSHIPS].sort());
  assert.deepEqual(NOTATION.Realization, { dash: true, target: "triangle" });
  assert.deepEqual(NOTATION.Composition, { source: "filled-diamond" });
  assert.deepEqual(NOTATION.Serving, { target: "open" });
  for (const dashed of ["Access", "Influence", "Flow", "Realization"]) assert.equal(NOTATION[dashed].dash, true, dashed);

  const workspace = example("warehouse-app");
  const atlas = await workspace.atlas();
  const within = await workspace.inside(atlas.nodes.find((node) => node.label === "Warehouse Processor").id);
  const count = (kind) => within.edges.filter((edge) => within.relations[edge[2]].kind === kind).length;
  const { content: svg } = await renderView(workspace, { inside: "Warehouse Processor", form: "diagram", format: "svg" });
  const ends = [...svg.matchAll(/Z" fill="(#[0-9a-fA-F]{6})" fill-opacity="1" stroke="(#[0-9a-fA-F]{6})"/gu)];
  // What an object contains hangs on a filled diamond; what it implements ends in a hollow triangle.
  assert.equal(ends.filter(([, fill, stroke]) => fill === stroke).length, count("contains"));
  assert.equal(ends.filter(([, fill, stroke]) => fill !== stroke).length, count("implements"));
  assert.ok(count("contains") > 0 && count("implements") > 0);
  // Access and realization are dashed, whatever the line of the relation is elsewhere.
  assert.ok((svg.match(/stroke-dasharray="4 3"/gu) ?? []).length >= count("implements"));
});

test("the matrix counts the relations aspect by aspect: who uses whom", async () => {
  const atlas = await example("warehouse-app").atlas();
  const found = S.index(atlas);
  const state = { ...S.DEFAULTS, level: "objects", form: "list", rows: "matrix" };
  const scene = S.scene(atlas, found, state);
  const flags = S.shown(scene, state, atlas);
  const table = S.table(found, scene, flags, "", { atlas, rows: "matrix" });
  assert.equal(table.matrix, true);
  const aspects = table.columns.slice(1, -1).map(({ key }) => key);
  assert.deepEqual(aspects, ["Active Structure", "Passive Structure"]);
  const rows = table.groups[0].rows;
  // Every cell is the number of relations from the aspect of the row to the aspect of the column.
  const aspect = (index) => scene.entries[index].node.aspect;
  for (const { aspect: from, cells } of rows) {
    for (const to of aspects) assert.equal(cells[to], scene.edges.filter(([a, b]) => aspect(a) === from && aspect(b) === to).length, `${from} to ${to}`);
  }
  assert.equal(rows.reduce((sum, { cells }) => sum + cells.total, 0), scene.edges.length);
  // The page shows it as a table without rows to select; Markdown as a table.
  const html = P.list(scene, table, { selected: -1 });
  assert.match(html, /<th scope="row">Active Structure<\/th>/u);
  assert.doesNotMatch(html, /data-row/u);
  const { content } = await renderView(example("warehouse-app"), { level: "objects", form: "list", rows: "matrix", format: "md" });
  assert.match(content, /\| From, and to \| Active Structure \| Passive Structure \| Total \|\n\| --- \| ---: \| ---: \| ---: \|\n\| Active Structure \| \d+ \| \d+ \| \d+ \|/u);
  await assert.rejects(renderView(example("warehouse-app"), { level: "objects", rows: "matrix", format: "md" }), /--rows matrix is a list: add --form list/u);
  // Inside an object the behavior has its row, and a saved filter keeps the matrix.
  const inner = await renderView(example("warehouse-app"), { inside: "Warehouse Processor", form: "list", rows: "matrix", format: "md" });
  assert.match(inner.content, /\| Behavior \| \d+ \| \d+ \| \d+ \| \d+ \|/u);
  const saved = S.savedFilter(atlas, found, { ...state, only: "table" });
  assert.equal(saved.list.rows, "matrix");
  assert.doesNotThrow(() => parseConfig(JSON.stringify({ filters: { Matrix: saved } }), ".bca.json"));
});
