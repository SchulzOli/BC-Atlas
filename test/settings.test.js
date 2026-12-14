import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { setSetting, unsetSetting } from "../src/config-edit.js";
import { parseConfig } from "../src/config.js";
import { createService } from "../src/app/service.js";
import { renderView } from "../src/app/view.js";
import { Workspace } from "../src/app/workspace.js";
import { writeExport } from "../src/commands/export.js";
import { runHealthCheck } from "../src/commands/check.js";
import { loadProject } from "../src/project.js";
import "../src/app/ui/panels.js";

// Every setting .bca.json can have does something: a key the schema accepts and
// no code reads is a promise the file cannot keep. The first test finds such a
// key by its name; the others show what the settings of the map do: `elements`,
// `relationships`, `important`, `map`, `export.formats`, and `use` of a source.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const S = globalThis.BCA_SCENE;
const P = globalThis.BCA_PANELS;

/** A copy of an example with these settings. */
function project(settings, example = "purchasing-app") {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-settings-"));
  cpSync(path.join(root, "examples", example), directory, { recursive: true });
  writeFileSync(path.join(directory, ".bca.json"), `${JSON.stringify({ sources: { uiTests: { path: "processes" } }, ...settings }, null, 2)}\n`);
  return directory;
}
const atlasOf = (directory) => new Workspace(directory, {}, { live: false }).atlas();
const typesOf = (atlas) => new Set(atlas.nodes.map((node) => (node.kind === "object" ? node.type : node.kind)));

test("no key of the schema is one that no code reads", () => {
  const schema = JSON.parse(readFileSync(path.join(root, "schemas", "bca.schema.json"), "utf8"));
  // Every name a settings file can have, with where the schema has it.
  const keys = new Map();
  const walk = (rule, where) => {
    if (!rule || typeof rule !== "object") return;
    for (const [key, child] of Object.entries(rule.properties ?? {})) {
      if (key !== "$schema" && !keys.has(key)) keys.set(key, `${where}.${key}`);
      walk(child, `${where}.${key}`);
    }
    for (const part of [rule.additionalProperties, rule.items, ...(rule.oneOf ?? [])]) walk(part, where);
  };
  walk(schema, "");
  for (const [name, rule] of Object.entries(schema.$defs)) walk(rule, `$defs.${name}`);
  assert.ok(keys.size > 60, "the schema is walked");

  // The source, without the schema and the list of keys that moved.
  const files = [];
  const read = (folder) => {
    for (const name of readdirSync(folder)) {
      const file = path.join(folder, name);
      if (statSync(file).isDirectory()) read(file);
      else if (name.endsWith(".js")) files.push(readFileSync(file, "utf8"));
    }
  };
  read(path.join(root, "src"));
  const source = files.join("\n").replace(/export const RENAMED = Object\.freeze\(\{[\s\S]*?\}\);/u, "");
  const unread = [...keys].filter(([key]) => {
    const name = key.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
    // Read as a property (.key, ?.key), by its name ("key"), or taken apart ({ key }, key: value).
    return !new RegExp(`\\.${name}\\b|["'\`]${name}["'\`]|[{,]\\s*${name}\\s*[,}:=]`, "u").test(source);
  });
  assert.deepEqual(unread.map(([, where]) => where), [], "every key of schemas/bca.schema.json is read somewhere in src");
});

test("elements: what is left out is not on the map, and an AL type has its color and its symbol", async () => {
  const plain = await atlasOf(project({}));
  assert.ok(typesOf(plain).has("permissionset") && typesOf(plain).has("enum"));
  assert.equal(plain.looks.types.table.symbol, "cylinder");
  assert.equal(plain.looks.types.codeunit.symbol, "hexagon");
  assert.equal(plain.looks.types.permissionset.symbol, "person");

  const directory = project({
    elements: {
      ApplicationComponent: { al: { codeunit: { color: "#B00020", symbol: "diamond" } } },
      BusinessRole: { show: false },
      DataObject: { al: { enum: { show: false } } }
    }
  });
  try {
    const atlas = await atlasOf(directory);
    assert.ok(!typesOf(atlas).has("permissionset"), "an element that is left out has no node");
    assert.ok(!typesOf(atlas).has("enum") && typesOf(atlas).has("table"), "one AL type of an element is left out, the others stay");
    assert.ok(atlas.edges.length < plain.edges.length, "and no relation leads to what is not there");
    for (const node of atlas.nodes.filter(({ type, external }) => type === "codeunit" && !external)) assert.equal(node.color, "#B00020");
    // What is left out is still listed, so Setup can show it again.
    assert.deepEqual([atlas.looks.elements.BusinessRole.show, atlas.looks.types.permissionset.show, atlas.looks.types.enum.show], [false, false, false]);
    assert.equal(atlas.looks.types.permissionset.count, [...plain.nodes].filter(({ type }) => type === "permissionset").length);
    assert.deepEqual(atlas.looks.types.codeunit, { ...atlas.looks.types.codeunit, color: "#B00020", symbol: "diamond", was: { color: plain.looks.types.codeunit.color, symbol: "hexagon" } });
    assert.ok(atlas.glossary.elements.BusinessRole.length > 20, "with its definition");

    // The map draws the symbol: in the scene, in a picture, and in the list.
    const found = S.index(atlas);
    const scene = S.scene(atlas, found, { ...S.DEFAULTS, level: "objects" });
    const codeunit = scene.entries.findIndex(({ node }) => node.type === "codeunit" && !node.external);
    const table = scene.entries.findIndex(({ node }) => node.type === "table" && !node.external);
    assert.deepEqual([scene.nodes[codeunit].symbol, scene.nodes[table].symbol], ["diamond", "cylinder"]);
    assert.match(P.sym("diamond", "#B00020"), /<svg class="sym"[^>]*style="color:#B00020"><path d="M[^"]+Z"/u);
    assert.match(P.sym("circle", "#000000"), /<circle r="1"/u);
    const inside = await new Workspace(directory, {}, { live: false }).inside(atlas.nodes.find(({ type, external }) => type === "codeunit" && !external).id);
    assert.ok(inside.nodes.length > 0 && inside.nodes.every((node) => node.color));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("relationships: what is left out is not drawn, a relation has its color and its line, and what is no dependency is in no fan-in", async () => {
  const directory = project({
    relationships: {
      Association: { show: false },
      Triggering: { al: { calls: { color: "#111111", dash: true } } },
      Access: { al: { writes: { show: false } } }
    }
  });
  try {
    const plain = await atlasOf(project({}));
    assert.ok(plain.relations.some(({ kind }) => kind === "writes") && plain.relations.some(({ relationship }) => relationship === "Association"));
    const atlas = await atlasOf(directory);
    assert.ok(!atlas.relations.some(({ relationship }) => relationship === "Association"), "a relationship that is left out has no relation");
    assert.ok(!atlas.relations.some(({ kind }) => kind === "writes") && atlas.relations.some(({ kind }) => kind === "reads"), "one relation of a relationship is left out");
    assert.deepEqual(atlas.relations.find(({ kind }) => kind === "calls"), { ...plain.relations.find(({ kind }) => kind === "calls"), color: "#111111", dash: true });
    assert.equal(atlas.looks.relations.writes.show, false);
    assert.ok(atlas.looks.relations.writes.count > 0, "what is left out is counted");
    assert.deepEqual(atlas.looks.relationships.Association, { show: false, dependency: true });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }

  // dependency: false takes a relationship out of the fan-in and fan-out of the check.
  const count = async (settings) => {
    const folder = project({ check: { maxFanIn: 1 }, ...settings });
    try {
      const { report } = await runHealthCheck(folder, {});
      return report.findings.filter(({ rule }) => rule === "high-fan-in").length;
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  };
  const all = await count({});
  const without = await count({ relationships: { Access: { dependency: false }, Triggering: { dependency: false }, Serving: { dependency: false }, Association: { dependency: false } } });
  assert.ok(all > 0 && without < all, `fewer objects are used by many: ${without} of ${all}`);
});

test("map: what the map opens with, in the page and in bca view", async () => {
  const directory = project({ map: { level: "objects", viewpoint: "Information Structure", status: "health", form: "list", groupBy: "layer" } });
  try {
    const atlas = await atlasOf(directory);
    assert.deepEqual(atlas.map, { level: "objects", viewpoint: "information", status: "health", form: "list", group: "layer" });
    const start = S.defaultsOf(atlas);
    assert.deepEqual([start.level, start.viewpoint, start.status, start.form, start.group], ["objects", "information", "health", "list", "layer"]);
    // The address names only what differs from that start, and reads back the same.
    assert.equal(S.stateHash({ ...start }, start), "#");
    assert.equal(S.stateHash({ ...start, status: "" }, start), "#status=");
    assert.equal(S.stateHash({ ...start, level: "landscape" }, start), "#level=landscape");
    // bca view without options shows the same part of the map; an option wins.
    const view = await renderView(new Workspace(directory, {}, { live: false }), { format: "json" });
    assert.deepEqual([view.state.level, view.state.viewpoint, view.state.status, view.state.form, view.state.group], ["objects", "information", "health", "list", "layer"]);
    const asked = await renderView(new Workspace(directory, {}, { live: false }), { format: "json", level: "modules", group: "app" });
    assert.deepEqual([asked.state.level, asked.state.group], ["modules", "app"]);
    // Grouped by layer, the groups are the ArchiMate layers.
    const scene = S.scene(atlas, S.index(atlas), { ...start, form: "2d" });
    assert.ok(scene.groups.includes("Application"), scene.groups.join(", "));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
  // Without `map` nothing changes.
  const plain = await atlasOf(project({}));
  assert.equal(plain.map, undefined);
  assert.equal(S.defaultsOf(plain), S.DEFAULTS);
});

test("important: what does not count is not on Start, no status, and no finding", async () => {
  const plain = await atlasOf(project({}, "multi-app"));
  assert.ok(plain.statuses.some(({ id }) => id === "visibility") && plain.findings.some(({ rule }) => rule === "undocumented-public-api"));
  const directory = project({ important: { propagationCost: true, visibility: false, sources: false, "undocumented-public-api": false } }, "multi-app");
  try {
    const atlas = await atlasOf(directory);
    assert.deepEqual(atlas.important, ["propagationCost"]);
    assert.ok(!atlas.statuses.some(({ id }) => id === "visibility"), "no status");
    assert.ok(!atlas.findings.some(({ rule }) => rule === "undocumented-public-api"), "no finding");
    assert.ok(atlas.findings.length < plain.findings.length);
    const tiles = S.dashboard(atlas, S.index(atlas)).map(({ tile }) => tile);
    assert.ok(!tiles.includes("sources") && tiles.includes("health"), "not on Start");
    // A metric is marked as it is written: propagationCost is the metric Propagation.
    const setup = P.setup({ atlas, live: true, edit: true }).replaceAll("&quot;", '"');
    assert.match(setup, /<dt class="important"[^>]*>Propagation <select class="counts" data-setting='\["important","propagationCost"\]'/u);
    assert.match(setup, /<input type="color" value="#[0-9A-Fa-f]{6}" data-setting='\["elements","DataObject","al","table","color"\]' data-kind="color"/u);
    assert.match(setup, /data-setting='\["relationships","Serving","dependency"\]' data-kind="bool" data-default="true" checked/u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("export.formats: bca export writes every format it names", async () => {
  const directory = project({ export: { outputDir: "out", formats: ["html", "archimate"] } });
  try {
    const files = await writeExport(directory, {});
    assert.deepEqual(files.map((file) => path.basename(file)), ["bc-atlas.html", "bc-atlas.archimate.xml"]);
    for (const file of files) assert.ok(existsSync(file) && path.dirname(file) === path.join(directory, "out"));
    // --format names one.
    assert.deepEqual((await writeExport(directory, { format: "archimate" })).map((file) => path.basename(file)), ["bc-atlas.archimate.xml"]);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("use of a source: a task the AL source does not feed says so", async () => {
  const directory = project({ sources: { al: { use: ["check"] }, uiTests: { path: "processes" } } });
  try {
    const { report } = await runHealthCheck(directory, {});
    assert.equal(typeof report.passed, "boolean");
    await assert.rejects(atlasOf(directory), /sources\.al in \.bca\.json feeds check, not view/u);
    await assert.rejects(writeExport(directory, {}), /not export/u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
  // The workspace file is one way to read the project: a task it does not feed finds the project without it.
  const named = project({ sources: { project: { workspaceFile: "app.code-workspace", use: ["docs"] }, uiTests: { path: "processes" } } });
  try {
    assert.equal((await loadProject(named, { task: "docs" })).options.al.workspaceFile, "app.code-workspace");
    assert.equal((await loadProject(named, { task: "view" })).options.al, undefined);
  } finally {
    rmSync(named, { recursive: true, force: true });
  }
});

test("a setting that is set back to its default leaves the file", async () => {
  const text = '{\n  "title": "X",\n  "elements": { "DataObject": { "al": { "table": { "color": "#112233", "symbol": "box" } } } },\n  "check": {\n    "failOn": "warning",\n    "severities": {\n      "a": "off"\n    }\n  }\n}\n';
  // One of two leaves its neighbor; the last one takes its sections with it.
  const one = unsetSetting(text, ["elements", "DataObject", "al", "table", "color"]);
  assert.ok(one.includes('"elements": { "DataObject": { "al": { "table": { "symbol": "box" } } } },'));
  const none = unsetSetting(one, ["elements", "DataObject", "al", "table", "symbol"]);
  assert.equal(none, '{\n  "title": "X",\n  "check": {\n    "failOn": "warning",\n    "severities": {\n      "a": "off"\n    }\n  }\n}\n');
  assert.equal(unsetSetting(none, ["check", "severities", "a"]), '{\n  "title": "X",\n  "check": {\n    "failOn": "warning"\n  }\n}\n');
  assert.equal(unsetSetting(text, ["not", "there"]), text);
  for (const result of [one, none]) parseConfig(result);
  assert.equal(unsetSetting(setSetting(none, ["map", "level"], "objects"), ["map", "level"]), none, "set and set back is the file as it was");

  // Through the page: no value means the default, shown first and then written.
  const directory = project({ elements: { DataObject: { al: { table: { symbol: "box" } } } } });
  try {
    const file = path.join(directory, ".bca.json");
    const { call } = createService(new Workspace(directory, {}, { live: true }));
    assert.equal((await call("atlas")).looks.types.table.symbol, "box");
    const shown = await call("changeSetting", { setting: ["elements", "DataObject", "al", "table", "symbol"], value: null });
    assert.equal(shown.written, false);
    assert.ok(shown.lines.length > 0 && shown.lines.every(({ after }) => after === undefined), "only lines that go");
    await call("changeSetting", { setting: ["elements", "DataObject", "al", "table", "symbol"], value: null, write: true });
    assert.equal(JSON.parse(readFileSync(file, "utf8")).elements, undefined, "the empty sections went with it");
    assert.equal((await call("atlas")).looks.types.table.symbol, "cylinder");
    // And a switch of Setup: an element is left out, then shown again.
    await call("changeSetting", { setting: ["elements", "BusinessRole", "show"], value: false, write: true });
    assert.ok(!(await call("atlas")).nodes.some(({ type }) => type === "permissionset"));
    await call("changeSetting", { setting: ["elements", "BusinessRole", "show"], value: null, write: true });
    assert.ok((await call("atlas")).nodes.some(({ type }) => type === "permissionset"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
