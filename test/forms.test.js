import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { relationshipOf } from "../src/archimate.js";
import { renderSnapshotHtml } from "../src/app/snapshot.js";
import { renderView } from "../src/app/view.js";
import { Workspace } from "../src/app/workspace.js";

// Four forms on every level: a graph in a plane, a diagram, a graph in
// space, and a list. The list is a table of the same nodes as the graph,
// grouped like the map and sortable by column, and the selection survives a
// change of form. The guides of the purchasing example read in each of them,
// in the viewpoint Business Process Cooperation.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const purchasing = new Workspace(path.join(root, "examples", "purchasing-app"), {}, { live: false });
const S = globalThis.BCA_SCENE;
const PROCESS = { level: "objects", viewpoint: "process" };
const GUIDES = [
  "Create a new Purchase Request",
  "Release a purchase request so that it can be approved",
  "Approve a released purchase request",
  "Order what an approved purchase request asks for",
  "Set the highest amount that can be approved"
];

test("the user guides are business processes that trigger each other, served by the pages they use", async () => {
  const atlas = await purchasing.atlas();
  const found = S.index(atlas);
  assert.equal(atlas.viewpoints.find(({ id }) => id === "process").title, "Business Process Cooperation");
  assert.deepEqual(relationshipOf("triggers").relationship, "Triggering");
  const scene = S.scene(atlas, found, { ...S.DEFAULTS, ...PROCESS });
  const labels = scene.entries.map(({ node }) => node.label);
  for (const guide of GUIDES) assert.ok(labels.includes(guide), `${guide} shows`);
  for (const { node } of scene.entries.filter(({ node: entry }) => entry.kind === "guide")) assert.equal(node.element, "BusinessProcess");
  assert.deepEqual(scene.kinds.map(({ kind }) => kind).sort(), ["documents", "performs", "triggers"]);
  // [NEXT] and [REQUIRES] name the same order from both ends: each pair is one relation.
  const order = scene.edges.filter(([, , kind]) => scene.kinds[kind].kind === "triggers").map(([from, to]) => `${scene.entries[from].node.label} > ${scene.entries[to].node.label}`).sort();
  assert.deepEqual(order, [
    `${GUIDES[2]} > ${GUIDES[3]}`,
    `${GUIDES[0]} > ${GUIDES[1]}`,
    `${GUIDES[1]} > ${GUIDES[2]}`
  ]);
  // A project without guides has no such viewpoint.
  const multi = await new Workspace(path.join(root, "examples", "multi-app"), {}, { live: false }).atlas();
  assert.ok(!multi.viewpoints.some(({ id }) => id === "process"));
});

test("the guides of the purchasing example read as a list, a graph, and a diagram", async () => {
  const list = await renderView(purchasing, { ...PROCESS, form: "list", format: "md" });
  assert.match(list.content, /# BC Atlas Purchasing Example: Business Process Cooperation/u);
  assert.match(list.content, /## Business Processes\n\n\| Name \| Kind \| Element \| In \| Out \| Findings \|/u);
  for (const guide of GUIDES) assert.ok(list.content.includes(`| ${guide} | guide | Business Process |`), `${guide} is a row`);
  assert.match(list.content, /\| Purchase Requests \| page \| Application Interface \| 4 \| 0 \| 0 \|/u);

  for (const form of ["2d", "diagram", "3d"]) {
    const picture = await renderView(purchasing, { ...PROCESS, form, format: "svg" });
    assert.match(picture.content, /^<svg/u);
    assert.equal(picture.counts.nodes, list.counts.nodes, `${form} shows the nodes of the list`);
    assert.equal(picture.counts.relations, list.counts.relations);
    assert.ok(picture.content.includes("Purchase Requests"));
  }
  // Without a form the viewpoint is drawn as a diagram: the order of the processes reads from left to right.
  const best = await renderView(purchasing, { ...PROCESS, format: "link" });
  const atlas = await purchasing.atlas();
  assert.equal(S.formOf(atlas, best.state), "diagram");
  assert.equal(S.formOf(atlas, { ...best.state, form: "list" }), "list");

  await assert.rejects(renderView(purchasing, { ...PROCESS, form: "list", format: "svg" }), /a list is text: write it with --format md, csv, or text/u);
  await assert.rejects(renderView(purchasing, { ...PROCESS, sort: "in" }), /--sort sorts the list: add --form list/u);
  await assert.rejects(renderView(purchasing, { ...PROCESS, form: "list", sort: "size" }), /--sort must be one of: name, kind, element, status, in, out, findings/u);
});

test("the list has the nodes of the graph, grouped like the map, sorted by a column, on every level", async () => {
  const atlas = await purchasing.atlas();
  const found = S.index(atlas);
  for (const level of atlas.levels.filter(({ id }) => id !== "procedures")) {
    for (const status of ["", "coupling"]) {
      const state = { ...S.DEFAULTS, level: level.id, status };
      const scene = S.scene(atlas, found, state);
      const flags = S.shown(scene, state, atlas);
      const table = S.table(found, scene, flags);
      const rows = table.groups.flatMap(({ rows: members }) => members);
      assert.equal(rows.length, scene.entries.length, `${level.id}: one row per node`);
      assert.deepEqual(table.groups.map(({ title }) => title), scene.groups.filter((_, at) => scene.nodes.some(({ group }) => group === at)), `${level.id}: the groups of the map`);
      assert.equal(table.columns.some(({ key }) => key === "status"), Boolean(status), "a status is a column");
      assert.equal(rows.reduce((sum, { cells }) => sum + cells.in, 0), scene.edges.length, "every relation comes in somewhere");
      assert.equal(rows.reduce((sum, { cells }) => sum + cells.out, 0), scene.edges.length);
    }
  }
  // Text from A to Z, numbers from the largest; "-" turns it round.
  const state = { ...S.DEFAULTS, level: "objects", group: "none" };
  const scene = S.scene(atlas, found, state);
  const flags = S.shown(scene, state, atlas);
  const column = (sort, key) => S.table(found, scene, flags, sort).groups[0].rows.map(({ cells }) => cells[key]);
  const names = column("name", "name");
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })));
  assert.deepEqual(column("-name", "name"), [...names].reverse());
  const used = column("in", "in");
  assert.deepEqual(used, [...used].sort((a, b) => b - a));
  assert.equal(column("-in", "in")[0], Math.min(...used));
  // What the legend hides is not in the list either.
  const hidden = { ...state, hide: "table" };
  const fewer = S.table(found, scene, S.shown(scene, hidden, atlas));
  assert.ok(fewer.groups[0].rows.every(({ cells }) => cells.kind !== "table"));
  assert.ok(fewer.groups[0].rows.length < names.length);
});

let chromium;
try {
  ({ chromium } = (await import("node:module")).createRequire(import.meta.url)("playwright"));
} catch {
  chromium = undefined;
}
test("in the page the list is a real table, and the selection survives a change of form", { skip: !chromium && !process.env.BCA_BROWSER_TEST && "Playwright is not installed" }, async () => {
  assert.ok(chromium, "BCA_BROWSER_TEST is set, but Playwright is not installed");
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-forms-"));
  const browser = await chromium.launch();
  try {
    const file = path.join(directory, "purchasing.html");
    writeFileSync(file, (await renderSnapshotHtml(purchasing)).html);
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`file://${file}#level=objects&viewpoint=process`);
    await page.waitForSelector("#shows:not([hidden])");
    assert.equal(await page.getAttribute('#forms [data-form="diagram"]', "aria-checked"), "true", "the processes open as a diagram");

    await page.click('#forms [data-form="list"]');
    await page.waitForSelector("#list table");
    assert.deepEqual(await page.$$eval("#list thead th", (cells) => cells.map((cell) => cell.textContent.trim())), ["Name", "Kind", "Element", "In", "Out", "Findings", "Business role", "Application interface", "Requires", "Next", "Reach", "Test"], "with user guides in the list, their columns too");
    assert.deepEqual(await page.$$eval("#list tr.group th", (cells) => cells.map((cell) => cell.firstChild.textContent.trim())), ["Business Roles", "Business Processes", "Application Interfaces"], "grouped like the three columns of the diagram");
    const rows = await page.$$eval("#list tbody tr[data-row] th", (cells) => cells.map((cell) => cell.textContent.trim()));
    for (const guide of GUIDES) assert.ok(rows.includes(guide), `${guide} is a row`);
    for (const zoom of ["in", "out", "reset", "fit"]) assert.ok(await page.isHidden(`#zoom [data-zoom="${zoom}"]`), `a list has no zoom: ${zoom}`);
    assert.ok(await page.isVisible('#zoom [data-menu="view"]'), "the display of the list stays");

    // A click on a row selects the node: the card shows it, and the address keeps it.
    await page.click(`#list tbody tr:has-text("${GUIDES[2]}")`);
    await page.waitForSelector("#inspector:not([hidden])");
    assert.match(await page.innerText("#inspector"), /Approve a released purchase request/u);
    assert.equal(await page.getAttribute('#list tr[aria-selected="true"]', "data-row") !== null, true);
    assert.match(page.url(), /sel=guide/u);

    // A click on a column sorts by it; a second one turns it round.
    await page.click('#list [data-sort="out"]');
    assert.equal(await page.getAttribute("#list thead th:nth-child(5)", "aria-sort"), "descending");
    await page.click('#list [data-sort="out"]');
    assert.equal(await page.getAttribute("#list thead th:nth-child(5)", "aria-sort"), "ascending");
    assert.match(page.url(), /sort=-out/u);

    // The search dims the rows it does not find, as it dims the nodes of the graph.
    await page.fill("#search", "approve");
    await page.waitForSelector("#list tr.dim");
    assert.ok(!(await page.getAttribute(`#list tbody tr:has-text("${GUIDES[2]}")`, "class")).includes("dim"));
    await page.fill("#search", "");

    // Back to a graph, and to the list again: the same node is selected.
    for (const form of ["2d", "diagram", "3d", "list"]) {
      await page.click(`#forms [data-form="${form}"]`);
      await page.waitForFunction((wanted) => document.querySelector(`#forms [data-form="${wanted}"]`).getAttribute("aria-checked") === "true", form);
      assert.match(await page.innerText("#inspector"), /Approve a released purchase request/u, `${form} keeps the selection`);
    }
    assert.match(await page.innerText('#list tr[aria-selected="true"]'), /Approve a released purchase request/u);

    // The list works on every level.
    for (const level of ["landscape", "apps", "modules", "objects"]) {
      await page.goto(`file://${file}#level=${level}&form=list`);
      await page.waitForSelector("#list tbody tr[data-row]");
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
