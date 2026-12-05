// .bca.json: one file for every setting, checked against its schema when read.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { RELATION_RELATIONSHIPS, ELEMENTS, RELATIONSHIPS, AL_TYPE_ELEMENTS } from "../src/archimate.js";
import { feeds, loadConfig, migrateConfig, parseConfig, parseWithLines, RENAMED, schemaErrors, TASKS, toOptions } from "../src/config.js";
import { initConfig } from "../src/commands/init.js";
import { Workspace } from "../src/app/workspace.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const schema = JSON.parse(readFileSync(path.join(root, "schemas", "bca.schema.json"), "utf8"));
const bca = (args, options = {}) => spawnSync(process.execPath, [path.join(root, "src", "cli.js"), ...args], { encoding: "utf8", ...options });
const inFolder = (run) => {
  const folder = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-config-"));
  return Promise.resolve(run(folder)).finally(() => rmSync(folder, { recursive: true, force: true }));
};

test("the schema validates a file that sets every section", () => {
  const example = readFileSync(path.join(root, ".bca.example.json"), "utf8");
  const settings = parseConfig(example, ".bca.example.json");
  // Every section of the schema is in the example, so the reference is complete.
  assert.deepEqual(Object.keys(schema.properties).filter((key) => !(key in settings)), []);
  for (const section of ["sources", "elements", "relationships", "important", "map", "filters", "dashboard", "docs", "export"]) assert.ok(settings[section], section);
  assert.deepEqual(Object.keys(settings.sources), ["al", "uiTests", "project", "git"]);
  // The names it can use are the ones of ArchiMate and of the mapping.
  assert.deepEqual(schema.$defs.element.enum, Object.keys(ELEMENTS));
  assert.deepEqual(schema.$defs.relationship.enum, RELATIONSHIPS);
  assert.deepEqual(schema.$defs.elementSettings.properties.al.propertyNames.enum, Object.keys(AL_TYPE_ELEMENTS));
  assert.deepEqual(schema.$defs.relationshipSettings.properties.al.propertyNames.enum, Object.keys(RELATION_RELATIONSHIPS));
  assert.deepEqual(schema.$defs.use.items.enum, TASKS);
});

test("a key that is not known, or a value of the wrong kind, is an error with its line", () => {
  const says = (settings, pattern) => assert.throws(() => parseConfig(JSON.stringify(settings, null, 2), ".bca.json"), pattern);
  says({ title: "A", colour: "red" }, /^Error: \.bca\.json:3: "colour" is not known in the file; it has: title, projectRoot, /u);
  says({ check: { failOn: "always" } }, /\.bca\.json:3: check\.failOn must be one of: /u);
  says({ sources: { al: { paths: "src" } } }, /\.bca\.json:4: sources\.al\.paths must be an array/u);
  says({ sources: { al: { use: ["deploy"] } } }, /sources\.al\.use\.0 must be one of: view, check, docs, export/u);
  says({ elements: { Codeunit: {} } }, /\.bca\.json:3: "Codeunit" is not known in elements; it has: BusinessActor, /u);
  says({ elements: { DataObject: { al: { table: { color: "blue" } } } } }, /elements\.DataObject\.al\.table\.color is "blue"/u);
  says({ relationships: { Serving: { al: { used: {} } } } }, /"used" is not known in relationships\.Serving\.al; it has: calls, /u);
  says({ dashboard: [{ size: "wide" }] }, /dashboard\.0 needs "tile"/u);
  says({ map: { maxNodes: 0 } }, /map\.maxNodes must be at least 1/u);
  assert.throws(() => parseConfig('{\n  "title": "A",\n  "check": {,}\n}', ".bca.json"), /Invalid JSON in \.bca\.json: a key in quotes is expected in line 3/u);
  assert.throws(() => parseConfig("[]", ".bca.json"), /configuration root must be an object/u);
  // The lines are those of the keys.
  const { lines } = parseWithLines('{\n  "a": {\n    "b": [1,\n      2]\n  }\n}');
  assert.deepEqual([lines.get("/a"), lines.get("/a/b"), lines.get("/a/b/1")], [2, 3, 4]);
  assert.deepEqual(schemaErrors({}), []);
});

test("keys of older files are renamed without an alias, and bca init rewrites the file", async () => {
  for (const [old, now] of Object.entries(RENAMED)) {
    if (old.includes(".")) continue;
    assert.throws(() => parseConfig(JSON.stringify({ [old]: old === "al" || old === "layers" ? {} : [] }), ".bca.json"), new RegExp(`"${old}" is now ${now.replaceAll(".", "\\.")}; run "bca init" to rewrite the file`, "u"), old);
  }
  assert.throws(() => parseConfig(JSON.stringify({ docs: { tests: "processes" } }), ".bca.json"), /"docs\.tests" is now sources\.uiTests\.path/u);
  const old = {
    title: "Old", paths: ["app"], namespaces: ["Contoso.**"], types: ["table"], include: ["**/*.al"], exclude: ["**/test/**"],
    check: { failOn: "warning" }, al: { workspaceFile: "a.code-workspace" },
    layers: { outputDir: "docs/layers", pictures: "none", view: true, profiles: { short: { view: false, pages: { objects: false } } } },
    docs: { tests: "processes" }
  };
  const next = migrateConfig(old);
  assert.deepEqual(next, {
    title: "Old",
    sources: { al: { paths: ["app"], include: ["**/*.al"], exclude: ["**/test/**"], namespaces: ["Contoso.**"], types: ["table"] }, uiTests: { path: "processes" }, project: { workspaceFile: "a.code-workspace" } },
    check: { failOn: "warning" },
    docs: { outputDir: "docs/layers", pictures: "none", profiles: { short: { pages: { objects: false } } } },
    export: { formats: ["html"] }
  });
  assert.deepEqual(schemaErrors(next), []);
  assert.deepEqual(migrateConfig(next), next, "a file of today stays as it is");

  await inFolder(async (folder) => {
    writeFileSync(path.join(folder, "app.json"), JSON.stringify({ name: "Contoso Sales" }));
    // Without a file: a first one, with the name of the app.
    assert.deepEqual((await initConfig(folder, { dryRun: true })).action, "created");
    assert.equal((await loadConfig(folder)).path, undefined, "a dry run writes nothing");
    const created = bca(["init", folder]);
    assert.equal(created.status, 0, created.stderr);
    assert.match(created.stdout, /^Wrote .+\.bca\.json\./u);
    assert.deepEqual(JSON.parse(readFileSync(path.join(folder, ".bca.json"), "utf8")), { $schema: "./node_modules/bc-atlas/schemas/bca.schema.json", title: "Contoso Sales" });
    assert.match(bca(["init", folder]).stdout, /\.bca\.json is up to date\./u);
    // An older file: every command names what moved, and init moves it.
    writeFileSync(path.join(folder, ".bca.json"), JSON.stringify(old, null, 2));
    const refused = bca(["check", folder]);
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /\.bca\.json:3: "paths" is now sources\.al\.paths; run "bca init" to rewrite the file/u);
    const migrated = JSON.parse(bca(["init", folder, "--format", "json"]).stdout);
    assert.equal(migrated.action, "migrated");
    assert.deepEqual((await loadConfig(folder)).settings, next);
  });
});

test("the rest of BC Atlas reads the sections, and a source feeds the tasks its use names", async () => {
  const options = toOptions({ title: "A", sources: { al: { paths: ["app"], exclude: ["x/**"], use: ["view"] }, project: { workspaceFile: "a.code-workspace" }, uiTests: { path: "t", use: ["docs"] } }, map: { form: "3d" } });
  assert.deepEqual([options.paths, options.exclude, options.al, options.map, options.use], [["app"], ["x/**"], { workspaceFile: "a.code-workspace" }, { form: "3d" }, undefined]);
  assert.deepEqual(TASKS.map((task) => feeds(options.sources.uiTests, task)), [false, false, true, false]);
  assert.ok(feeds(undefined, "view") && feeds({}, "check"), "without use: every task");

  // A project without a file behaves as before: the guides of the warehouse example are in the view.
  const warehouse = path.join(root, "examples", "warehouse-app");
  assert.equal((await loadConfig(warehouse)).path, undefined);
  const guides = (atlas) => atlas.nodes.filter(({ kind }) => kind === "guide").length;
  assert.ok(guides(await new Workspace(warehouse, {}, { live: false }).atlas()) > 0);
  // With use, the UI tests feed only the documentation.
  await inFolder(async (folder) => {
    const config = path.join(folder, "docs-only.json");
    writeFileSync(config, JSON.stringify({ sources: { uiTests: { use: ["docs"] } } }));
    assert.equal(guides(await new Workspace(warehouse, { config }, { live: false }).atlas()), 0);
  });
});
