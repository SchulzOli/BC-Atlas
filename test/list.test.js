import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { renderView } from "../src/app/view.js";
import { Workspace } from "../src/app/workspace.js";
import { parseConfig } from "../src/config.js";
import "../src/app/ui/graph-layout.js";
import "../src/app/ui/graph-draw.js";
import "../src/app/ui/panels.js";

// The list, complete: columns that are chosen, groups that fold and order
// themselves by the column that sorts, the relationships as rows, what a user
// guide has as columns and as groups, and a saved filter that keeps it all.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const S = globalThis.BCA_SCENE;
const P = globalThis.BCA_PANELS;
const purchasing = () => new Workspace(path.join(root, "examples", "purchasing-app"), {}, { live: false });
const multi = () => new Workspace(path.join(root, "examples", "multi-app"), {}, { live: false });
const GUIDES = { ...S.DEFAULTS, level: "objects", viewpoint: "process", form: "list" };

test("the guides of the purchasing example are sorted by reach and grouped by journey", async () => {
  const atlas = await purchasing().atlas();
  const found = S.index(atlas);
  const state = { ...GUIDES, group: "journey", sort: "reach" };
  const scene = S.scene(atlas, found, state);
  const table = S.table(found, scene, S.shown(scene, state, atlas), state.sort, { atlas });
  // What a guide has more than an object is a column each.
  for (const key of ["role", "pages", "requires", "next", "reach", "test"]) assert.ok(table.columns.some((column) => column.key === key), key);
  assert.equal(table.sort, "reach");
  assert.equal(table.descending, true);
  // The journey is the first group: its guides reach the most.
  assert.deepEqual(table.groups.map(({ title }) => title), ["Purchase request to order", "No journey", "Not a user guide"]);
  const journey = table.groups[0].rows;
  assert.equal(journey.length, 4);
  for (const [at, row] of journey.entries()) if (at) assert.ok(journey[at - 1].cells.reach >= row.cells.reach);
  const create = journey.find(({ cells }) => cells.name === "Create a new Purchase Request").cells;
  assert.equal(create.role, "Employee");
  assert.equal(create.pages, "Purchase Requests");
  assert.equal(create.requires, "");
  assert.equal(create.next, "Release a purchase request so that it can be approved");
  assert.ok(create.reach > 0);
  assert.equal(create.test, "processes/PurchaseRequestUITests.al");
  const setup = table.groups[1].rows[0].cells;
  assert.equal(setup.role, "Administrator");
  assert.ok(setup.reach > 0 && setup.reach < create.reach);

  // The other groups of the guides: feature, role, page, and test file.
  const groupsBy = (group) => S.scene(atlas, found, { ...GUIDES, group }).groups;
  assert.deepEqual(groupsBy("feature"), ["Not a user guide", "purchase-requests", "purchase-setup"]);
  assert.deepEqual(groupsBy("role"), ["Administrator", "Approver", "Employee", "Not a user guide", "Purchaser"]);
  assert.deepEqual(groupsBy("page"), ["Not a user guide", "Purchase Request Setup", "Purchase Requests"]);
  assert.deepEqual(groupsBy("file"), ["Not a user guide", "processes/PurchaseRequestUITests.al"]);

  // The same list from the command line.
  const { content } = await renderView(purchasing(), { level: "objects", viewpoint: "process", form: "list", group: "journey", sort: "reach", format: "md" });
  assert.ok(content.indexOf("## Purchase request to order") < content.indexOf("## No journey"));
  assert.match(content, /\| Business role \| Application interface \| Requires \| Next \| Reach \| Test \|/u);
});

test("a list takes the columns that are chosen", async () => {
  const atlas = await multi().atlas();
  const found = S.index(atlas);
  const state = { ...S.DEFAULTS, level: "objects", form: "list" };
  const scene = S.scene(atlas, found, state);
  const flags = S.shown(scene, state, atlas);
  const plain = S.table(found, scene, flags, "", { atlas });
  for (const { key } of S.COLUMNS) assert.ok(!plain.columns.some((column) => column.key === key), `${key} is chosen, not there anyway`);
  const all = S.table(found, scene, flags, "id", { atlas, cols: S.COLUMNS.map(({ key }) => key).join("|") });
  assert.deepEqual(all.columns.slice(-S.COLUMNS.length).map(({ key }) => key), S.COLUMNS.map(({ key }) => key));
  const rows = all.groups.flatMap(({ rows: members }) => members);
  const own = rows.filter(({ node }) => node.kind === "object" && !node.external);
  assert.ok(own.length > 0);
  for (const { node, cells } of own) {
    assert.equal(cells.id, node.objectId ?? "");
    assert.equal(cells.file, node.file ?? "");
    assert.equal(cells.visibility, node.level ?? "");
    assert.ok(cells.instability === -1 || (cells.instability >= 0 && cells.instability <= 1));
  }
  assert.ok(own.some(({ cells }) => cells.file) && own.some(({ cells }) => cells.id !== ""));
  assert.ok(own.every(({ cells }) => ["documented", "reached", "partly", "unreached", ""].includes(cells.guides)));
  // One chosen column is one column more, and a list sorts by it.
  const one = S.table(found, scene, flags, "file", { atlas, cols: "file" });
  assert.equal(one.columns.length, plain.columns.length + 1);
  assert.equal(one.sort, "file");

  const { content } = await renderView(multi(), { level: "objects", form: "list", columns: ["id,file"], format: "md" });
  assert.match(content, /\| Findings \| File \| ID \|/u);
  await assert.rejects(renderView(multi(), { level: "objects", form: "list", columns: ["beauty"], format: "md" }), /--columns must be of: visibility, guides, file, id, instability, changed/u);
  await assert.rejects(renderView(multi(), { level: "objects", columns: ["id"], format: "md" }), /--columns are columns of the list: add --form list/u);
});

test("sorted by a number, the groups order themselves by it, and a group folds", async () => {
  const atlas = await multi().atlas();
  const found = S.index(atlas);
  const state = { ...S.DEFAULTS, level: "objects", form: "list", group: "kind" };
  const scene = S.scene(atlas, found, state);
  const flags = S.shown(scene, state, atlas);
  const byName = S.table(found, scene, flags, "", { atlas });
  assert.deepEqual(byName.groups.map(({ title }) => title), [...byName.groups.map(({ title }) => title)].sort((a, b) => a.localeCompare(b)));
  const byIn = S.table(found, scene, flags, "in", { atlas });
  const sums = byIn.groups.map(({ rows }) => rows.reduce((sum, { cells }) => sum + cells.in, 0));
  assert.deepEqual(sums, [...sums].sort((a, b) => b - a));
  assert.notDeepEqual(byIn.groups.map(({ title }) => title), byName.groups.map(({ title }) => title));
  const turned = S.table(found, scene, flags, "-in", { atlas });
  assert.deepEqual(turned.groups.map(({ title }) => title), [...byIn.groups.map(({ title }) => title)].reverse().sort((a, b) => turned.groups.findIndex(({ title }) => title === a) - turned.groups.findIndex(({ title }) => title === b)));
  assert.equal(turned.descending, false);

  // A folded group keeps its line and leaves its rows out.
  const first = byIn.groups[0];
  const open = P.list(scene, byIn, { selected: -1 });
  const shut = P.list(scene, byIn, { selected: -1, folded: new Set([first.title]) });
  const rows = (html) => [...html.matchAll(/<tr data-row=/gu)].length;
  assert.equal(rows(open), byIn.groups.reduce((sum, { rows: members }) => sum + members.length, 0));
  assert.equal(rows(shut), rows(open) - first.rows.length);
  assert.ok(shut.includes(`data-fold="${first.title}" aria-expanded="false"`));
  assert.equal([...open.matchAll(/data-fold="[^"]*" aria-expanded="true"/gu)].length, byIn.groups.length);
});

test("the relationships are a list of their own: from, relationship, to", async () => {
  const atlas = await purchasing().atlas();
  const found = S.index(atlas);
  const state = { ...S.DEFAULTS, level: "objects", form: "list", rows: "relations" };
  const scene = S.scene(atlas, found, state);
  const flags = S.shown(scene, state, atlas);
  const table = S.table(found, scene, flags, "", { atlas, rows: "relations" });
  assert.equal(table.relations, true);
  assert.deepEqual(table.columns.map(({ key }) => key), ["from", "relation", "relationship", "to", "sites"]);
  const rows = table.groups.flatMap(({ rows: members }) => members);
  assert.equal(rows.length, scene.edges.length);
  for (const { index, to, cells } of rows) {
    assert.equal(cells.from, String(scene.entries[index].node.label));
    assert.equal(cells.to, String(scene.entries[to].node.label));
    assert.ok(cells.relation && cells.relationship);
  }
  const bySites = S.table(found, scene, flags, "sites", { atlas, rows: "relations" }).groups[0].rows.map(({ cells }) => cells.sites);
  assert.deepEqual(bySites, [...bySites].sort((a, b) => b - a));
  // Both ends of a row have their symbol.
  const html = P.list(scene, table, { selected: -1 });
  assert.equal([...html.matchAll(/<svg/gu)].length, rows.length * 2);

  const { content } = await renderView(purchasing(), { level: "objects", form: "list", rows: "relations", sort: "sites", format: "md" });
  assert.match(content, /\| From \| Relation \| Relationship \| To \| Places \|/u);
  assert.equal(content.split("\n").filter((line) => line.startsWith("| ") && !line.startsWith("| From") && !line.startsWith("| ---")).length, scene.edges.length);
});

test("a saved filter keeps the group, the sorting, the columns, and the rows", async () => {
  const atlas = await purchasing().atlas();
  const found = S.index(atlas);
  const state = { ...GUIDES, group: "journey", sort: "-reach", cols: "file|id" };
  const saved = S.savedFilter(atlas, found, state);
  assert.deepEqual(saved.list, { groupBy: "journey", sort: "-reach", columns: ["file", "id"] });
  assert.deepEqual(S.savedFilter(atlas, found, { ...state, cols: "", rows: "relations" }).list, { groupBy: "journey", sort: "-reach", rows: "relations" });
  assert.equal(S.savedFilter(atlas, found, { ...S.DEFAULTS, only: "table" }).list, undefined);
  // .bca.json accepts what the page writes.
  const schema = JSON.parse(fs.readFileSync(path.join(root, "schemas", "bca.schema.json"), "utf8"));
  const list = schema.properties.filters.additionalProperties.properties.list.properties;
  assert.deepEqual(list.groupBy.enum, S.GROUPS);
  assert.deepEqual(list.columns.items.enum, S.COLUMNS.map(({ key }) => key));
  assert.deepEqual(list.rows.enum, S.ROWS);
  assert.doesNotThrow(() => parseConfig(JSON.stringify({ filters: { Journeys: saved } }), ".bca.json"));

  // The filter by its name shows its list, until the view says otherwise.
  const withFilter = { ...atlas, filters: { Journeys: saved } };
  const now = S.effective(withFilter, found, { ...GUIDES, filter: "Journeys" });
  assert.deepEqual([now.group, now.sort, now.cols, now.rows], ["journey", "-reach", "file|id", ""]);
  assert.equal(S.effective(withFilter, found, { ...GUIDES, filter: "Journeys", sort: "name" }).sort, "name");
  const scene = S.scene(withFilter, found, { ...GUIDES, filter: "Journeys" });
  assert.ok(scene.groups.includes("Purchase request to order"));

  // The display panel of the list: rows, groups, and the columns to choose.
  const panel = P.menus.view({ state: { ...GUIDES, filter: "Journeys" }, now, scene });
  assert.match(panel, /<select data-view="rows">/u);
  assert.match(panel, /<option value="journey" selected>/u);
  for (const { key } of S.COLUMNS) assert.match(panel, new RegExp(`data-col="${key}" ${["file", "id"].includes(key) ? "checked" : ">"}`, "u"), key);
  assert.equal(S.stateHash({ ...S.DEFAULTS, cols: "file|id", rows: "relations" }), "#cols=file%7Cid&rows=relations");
});
