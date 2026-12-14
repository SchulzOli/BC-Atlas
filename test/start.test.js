import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { writeExport } from "../src/commands/export.js";
import "../src/app/ui/panels.js";
import { renderView } from "../src/app/view.js";
import { Workspace } from "../src/app/workspace.js";

// Start is the dashboard of the project: its tiles, their order and their size
// come from `dashboard` in .bca.json, every tile names its source, and every
// number is a way to the nodes or the findings behind it. An exported file
// opens on it.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const example = (name) => new Workspace(path.join(root, "examples", name), {}, { live: false });
const S = globalThis.BCA_SCENE;
const P = globalThis.BCA_PANELS;

/** Every number of the tiles: { tile, id, count, go }. */
export function numbers(tiles) {
  const found = [];
  const walk = (tile, value) => {
    if (Array.isArray(value)) return value.forEach((item) => walk(tile, item));
    if (!value || typeof value !== "object") return undefined;
    if (typeof value.count === "number" || typeof value.nodes === "number") found.push({ tile, id: value.id, count: value.count ?? value.nodes, go: value.go });
    return Object.entries(value).forEach(([key, item]) => key !== "go" && walk(tile, item));
  };
  for (const tile of tiles) for (const [key, value] of Object.entries(tile)) if (key !== "go") walk(tile.tile, value);
  return found;
}
/** What a number leads to: the nodes of the map it opens, or the steps of the story that tells its findings. */
export function behind(atlas, found, go) {
  if (go.area === "setup") return atlas.sources.length;
  if (go.story) return atlas.stories.find(({ id }) => id === go.story)?.steps.length ?? 0;
  // Check opens the findings as a table.
  if (go.check === "list") return S.findingsTable(atlas, found, { ...S.DEFAULTS, ...go }).rows.length;
  return S.scene(atlas, found, { ...S.DEFAULTS, ...go }).entries.length;
}

test("every number of Start leads to the nodes or the findings behind it", async () => {
  for (const name of ["purchasing-app", "multi-app", "warehouse-app"]) {
    const atlas = await example(name).atlas();
    const found = S.index(atlas);
    const tiles = S.dashboard(atlas, found);
    assert.deepEqual(tiles.map(({ tile }) => tile), S.DASHBOARD.map(({ tile }) => tile).filter((tile) => tile !== "hotspots"), `${name}: the tiles of a project that names none`);
    const all = numbers(tiles);
    assert.ok(all.length > 10, `${name}: Start has numbers`);
    for (const { tile, id, count, go } of all) {
      if (!count) continue;
      assert.ok(go, `${name}: ${tile} ${id} (${count}) leads somewhere`);
      assert.ok(behind(atlas, found, go) > 0, `${name}: ${tile} ${id} shows what it counts`);
    }
    for (const tile of tiles) assert.ok(tile.source.length > 10, `${name}: ${tile.tile} names its source`);
  }
});

test("a number counts what the map shows behind it", async () => {
  const atlas = await example("purchasing-app").atlas();
  const found = S.index(atlas);
  const tiles = Object.fromEntries(S.dashboard(atlas, found).map((tile) => [tile.tile, tile]));
  const objects = (go) => S.scene(atlas, found, { ...S.DEFAULTS, ...go }).entries.filter(({ node }) => node.kind === "object" && !node.external).length;
  for (const entry of [...tiles.guides.reach, ...tiles.permissions.classes, ...tiles.metrics.types]) assert.equal(objects(entry.go), entry.count, `${entry.id}: ${entry.count} objects on the map`);
  assert.equal(tiles.guides.reach.reduce((sum, { count }) => sum + count, 0), tiles.guides.objects);
  assert.equal(tiles.guides.guides.count, 5);
  assert.equal(S.scene(atlas, found, { ...S.DEFAULTS, ...tiles.guides.guides.go }).entries.filter(({ node }) => node.kind === "guide").length, 5);
  for (const level of tiles.map.levels) assert.equal(behind(atlas, found, level.go), level.nodes);

  // A rule of the check leads to its findings in the table, and is a state of the filter: the nodes it has a finding on.
  const multi = await example("multi-app").atlas();
  const index = S.index(multi);
  const todo = S.dashboard(multi, index).find(({ tile }) => tile === "todo");
  assert.deepEqual(todo.rules.map(({ id, severity, count }) => [id, severity, count]), [["undeclared-app-dependency", "warning", 1], ["undocumented-public-api", "info", 6], ["unresolved-references", "info", 1]]);
  const api = todo.rules[1];
  assert.deepEqual(api.go, { area: "map", check: "list", rule: api.id });
  assert.equal(behind(multi, index, api.go), api.count);
  const shown = S.scene(multi, index, { ...S.DEFAULTS, level: "objects", status: "health", state: api.id }).entries.filter(({ node }) => node.kind === "object");
  assert.equal(shown.length, api.count);
  for (const { node } of shown) assert.ok(index.findingsOf.get(index.position.get(node.id)).some(({ rule }) => rule === api.id));
  // A finding of the project, on no node, is a row of the table too.
  assert.equal(behind(multi, index, todo.rules[2].go), 1);
  // The same nodes on the command line.
  const view = await renderView(example("multi-app"), { level: "objects", state: [api.id], form: "list", format: "json" });
  assert.equal(view.counts.nodes, api.count);
  await assert.rejects(renderView(example("multi-app"), { level: "objects", state: ["no-such-rule"] }), /--state must be one of/u);
});

test("tiles, order and size come from dashboard in .bca.json", async () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-start-"));
  try {
    const source = path.join(root, "examples", "purchasing-app");
    const settings = JSON.parse(readFileSync(path.join(source, ".bca.json"), "utf8"));
    const config = path.join(directory, ".bca.json");
    writeFileSync(config, JSON.stringify({
      ...settings,
      filters: { "Requests only": { scope: { include: ["*Request*"] } } },
      dashboard: [{ tile: "map", size: "wide", filter: "Requests only" }, { tile: "guides" }, { tile: "health", size: "wide" }]
    }));
    const workspace = new Workspace(source, { config }, { live: false });
    const atlas = await workspace.atlas();
    const found = S.index(atlas);
    const tiles = S.dashboard(atlas, found);
    assert.deepEqual(tiles.map(({ tile, size }) => [tile, size]), [["map", "wide"], ["guides", "normal"], ["health", "wide"]]);
    // The map tile counts through its filter, and leads into the map with it.
    const whole = S.dashboard({ ...atlas, dashboard: undefined }, found).find(({ tile }) => tile === "map");
    assert.equal(tiles[0].filter, "Requests only");
    assert.ok(tiles[0].levels.at(-1).nodes < whole.levels.at(-1).nodes);
    assert.equal(tiles[0].levels.at(-1).go.filter, "Requests only");
    assert.equal(behind(atlas, found, tiles[0].levels.at(-1).go), tiles[0].levels.at(-1).nodes);

    const html = P.start({ atlas, tiles });
    assert.deepEqual([...html.matchAll(/data-tile="(\w+)"/gu)].map(([, tile]) => tile), ["map", "guides", "health"]);
    assert.equal([...html.matchAll(/class="tile wide/gu)].length, 2);
    assert.equal([...html.matchAll(/class="source"/gu)].length, 3, "every tile names its source");
    // Every number that counts something is a button with the state of the page behind it.
    for (const [, tag, id] of html.matchAll(/<(button|span) class="num[^"]*"[^>]*data-number="([^"]+)"/gu)) {
      const count = Number(new RegExp(`data-number="${id}"[^>]*><b>([\\d,.]+)`, "u").exec(html)[1].replace(/\D/gu, ""));
      assert.equal(tag, count ? "button" : "span", `${id}: ${count}`);
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("bca export opens on Start, and --open on the view it names", async () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-start-"));
  try {
    const file = path.join(directory, "atlas.html");
    const run = (values = {}) => writeExport(path.join(root, "examples", "purchasing-app"), { output: file, ...values });
    await run();
    assert.match(readFileSync(file, "utf8"), /"start":"area=start"/u);
    await run({ open: "information" });
    assert.doesNotMatch(readFileSync(file, "utf8"), /"start":"area=start"/u);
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
test("in the exported file a click on a number shows its nodes on the map", { skip: !chromium && !process.env.BCA_BROWSER_TEST && "Playwright is not installed" }, async () => {
  assert.ok(chromium, "BCA_BROWSER_TEST is set, but Playwright is not installed");
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-start-"));
  const browser = await chromium.launch();
  try {
    const file = path.join(directory, "atlas.html");
    await writeExport(path.join(root, "examples", "multi-app"), { output: file });
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`file://${file}`);
    await page.waitForSelector("#start:not([hidden]) .tile");
    assert.equal(await page.getAttribute('#areas [data-area="start"]', "aria-current"), "true", "the file opens on Start");
    assert.deepEqual(await page.$$eval("#start .tile", (tiles) => tiles.map((tile) => tile.dataset.tile).filter((tile) => tile !== "hotspots")), S.DASHBOARD.map(({ tile }) => tile).filter((tile) => tile !== "hotspots"), "the hotspots show where Git has a history");

    // A rule with findings opens the findings of the check, filtered by it.
    const count = Number(await page.innerText('#start [data-number="undocumented-public-api"] b'));
    await page.click('#start [data-number="undocumented-public-api"]');
    await page.waitForSelector("#list tbody tr[data-finding]");
    assert.match(page.url(), /check=list&rule=undocumented-public-api/u);
    assert.equal(await page.$$eval("#list tbody tr[data-finding]", (rows) => rows.length), count);

    // Back on Start, the warnings lead to the one finding that is a warning.
    await page.click('#areas [data-area="start"]');
    await page.click('#start [data-number="warning"]');
    await page.waitForSelector("#list tbody tr[data-finding]");
    assert.match(page.url(), /check=list&sev=warning/u);
    assert.equal(await page.$$eval("#list tbody tr[data-finding]", (rows) => rows.length), 1);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
