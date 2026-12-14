import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { runHealthCheck } from "../src/commands/check.js";
import { formatHealthText } from "../src/health.js";
import { areaOf, RULE_AREAS, RULES } from "../src/rules.js";
import { Workspace } from "../src/app/workspace.js";
import "../src/app/ui/graph-layout.js";
import "../src/app/ui/graph-draw.js";
import "../src/app/ui/scene.js";
import "../src/app/ui/panels.js";

// Check opens the findings as a table, and Start leads to every one of them:
// by severity, by what the rules are about, by rule, and one by one. `bca
// check` names what it read and the rule of every line, and says a hint many
// findings share once.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const S = globalThis.BCA_SCENE;
const P = globalThis.BCA_PANELS;
const example = (name, values = {}) => new Workspace(path.join(root, "examples", name), values, { live: false });
/** A configuration next to nothing: the examples stay as they are. */
function withSettings(settings, run) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-findings-"));
  const config = path.join(directory, ".bca.json");
  writeFileSync(config, JSON.stringify(settings));
  return run(config).finally(() => rmSync(directory, { recursive: true, force: true }));
}
const PERMISSIONS = { check: { severities: { "table-without-permission": "warning" } } };

test("every finding of bca check is one click from Start", async () => {
  const { report } = await runHealthCheck(path.join(root, "examples", "multi-app"), {});
  const atlas = await example("multi-app").atlas();
  const found = S.index(atlas);
  const table = S.findingsTable(atlas, found, S.DEFAULTS);
  // The table has what the check reports: one row per finding, the most severe first.
  assert.equal(table.total, report.findings.length);
  assert.deepEqual(table.rows.map(({ rule, message }) => `${rule}: ${message}`).sort(), report.findings.map(({ rule, message }) => `${rule}: ${message}`).sort());
  assert.deepEqual(table.rows.map(({ severity }) => severity), [...table.rows.map(({ severity }) => severity)].sort((a, b) => ["error", "warning", "info"].indexOf(a) - ["error", "warning", "info"].indexOf(b)));

  const tiles = Object.fromEntries(S.dashboard(atlas, found).map((tile) => [tile.tile, tile]));
  const rows = (go) => S.findingsTable(atlas, found, { ...S.DEFAULTS, ...go }).rows;
  // The state opens them all, a severity its own, and what the rules are about theirs.
  assert.deepEqual(tiles.health.list, { area: "map", check: "list" });
  assert.equal(rows(tiles.health.list).length, report.findings.length);
  for (const { id, count, go } of tiles.health.severities) if (count) assert.deepEqual(rows(go).map(({ severity }) => severity), Array(count).fill(id));
  assert.deepEqual(tiles.health.areas.map(({ id }) => id), RULE_AREAS);
  assert.equal(tiles.health.areas.reduce((sum, { count }) => sum + count, 0), report.findings.length);
  for (const { id, count, worst, go } of tiles.health.areas) {
    if (!count) continue;
    assert.equal(rows(go).length, count);
    assert.ok(rows(go).every(({ area, rule }) => area === id && areaOf(rule) === id));
    assert.equal(worst, rows(go)[0].severity);
  }
  // What to do now: a rule opens its findings, and the single findings have their file and line.
  for (const rule of tiles.todo.rules) assert.equal(rows(rule.go).length, rule.count, rule.id);
  assert.equal(tiles.todo.findings.length, report.findings.length);
  const first = tiles.todo.findings[0];
  assert.deepEqual([first.rule, first.file, first.line], ["undeclared-app-dependency", "integration/ItemSync.al", 10]);
  assert.ok(rows(first.go).some(({ index }) => index === first.index));

  const start = P.start({ atlas, tiles: Object.values(tiles) });
  assert.match(start, /data-area="stability"><button data-go='[^']*&quot;rule&quot;:&quot;stability&quot;/u);
  assert.match(start, />Open the findings<\/button>/u);
  assert.match(start, /data-finding="\d+"[^>]*><b>warn<\/b><span>Contoso Integration uses Contoso Core[^<]*<small><code>integration\/ItemSync\.al:10<\/code>/u);
});

test("the table of the findings: tabs by severity, a filter by rule and scope, and only what is new", async () => {
  const atlas = await example("multi-app").atlas();
  const found = S.index(atlas);
  const all = S.findingsTable(atlas, found, S.DEFAULTS);
  assert.deepEqual(all.tabs.map(({ id, count }) => [id, count]), [["", 8], ["error", 0], ["warning", 1], ["info", 7]]);
  assert.deepEqual(all.rules.map(({ id, count }) => [id, count]), [["undeclared-app-dependency", 1], ["undocumented-public-api", 6], ["unresolved-references", 1]]);
  assert.equal(S.findingsTable(atlas, found, { ...S.DEFAULTS, sev: "warning" }).rows.length, 1);
  // A rule narrows the tabs too; the rules to choose from stay.
  const api = S.findingsTable(atlas, found, { ...S.DEFAULTS, rule: "undocumented-public-api" });
  assert.equal(api.rows.length, 6);
  assert.deepEqual(api.tabs.map(({ count }) => count), [6, 0, 0, 6]);
  assert.equal(api.rules.length, 3);
  // The scope: an app or a namespace that holds a finding.
  const core = all.scopes.find(({ title }) => title === "App: Contoso Core");
  const inCore = S.findingsTable(atlas, found, { ...S.DEFAULTS, where: core.id });
  assert.ok(inCore.rows.length > 0 && inCore.rows.length < all.rows.length);
  for (const row of inCore.rows) assert.equal(atlas.nodes[found.position.get(row.node)].app, "Contoso Core");
  // Only new: against a compared state.
  assert.equal(all.compared, false);
  const compared = { ...atlas, changes: { against: "main" }, findings: atlas.findings.map((finding, at) => ({ ...finding, new: at === 0 })) };
  const fresh = S.findingsTable(compared, found, { ...S.DEFAULTS, fresh: "1" });
  assert.equal(fresh.compared, true);
  assert.equal(fresh.rows.length, 1);
  assert.equal(fresh.rows[0].fresh, true);

  // A row leads to its rule in Setup, its place in the source, and its node.
  const html = P.findings(all, { state: S.DEFAULTS });
  assert.equal([...html.matchAll(/<tr data-finding="\d+"/gu)].length, 8);
  assert.equal([...html.matchAll(/data-find-rule="/gu)].length, 8);
  assert.equal([...html.matchAll(/data-find-place="/gu)].length, all.rows.filter(({ file }) => file).length);
  assert.equal([...html.matchAll(/data-find-node="/gu)].length, all.rows.filter(({ node }) => node).length);
  assert.equal([...html.matchAll(/role="tab"/gu)].length, 4);
  assert.doesNotMatch(html, /data-find="fresh"/u);
  assert.match(P.findings(fresh, { state: { ...S.DEFAULTS, fresh: "1" } }), /data-find="fresh" checked/u);
  assert.match(P.setup({ atlas, live: false, edit: false }), /<tr data-rule="undocumented-public-api"/u);
  assert.equal(S.stateHash({ ...S.DEFAULTS, check: "list", sev: "warning", rule: "quality" }), "#check=list&sev=warning&rule=quality");
});

test("bca check names its sources, the rule of every line, and a shared hint once", async () => {
  await withSettings(PERMISSIONS, async (config) => {
    const { report } = await runHealthCheck(path.join(root, "examples", "multi-app"), { config });
    const text = formatHealthText(report, { sources: report.sources });
    assert.match(text, /\nRead from\n {2}AL source +5 files with 12 objects\n {2}app\.json +Contoso Core 1\.0\.0\.0, /u);
    assert.match(text, /\n {2}Settings +\S*\.bca\.json\n/u);
    const lines = text.split("\n").filter((line) => /^ {2}(ERROR|WARN |INFO ) /u.test(line));
    assert.equal(lines.length, report.findings.length);
    report.findings.forEach((finding, at) => assert.ok(lines[at].includes(`  ${finding.rule}`) && lines[at].includes(finding.message), finding.rule));
    // A table no permission set permits: one finding each, and the hint of both once.
    const tables = report.findings.filter(({ rule }) => rule === "table-without-permission");
    assert.deepEqual(tables.map(({ message, severity, file }) => [message, severity, file]), [["table 50000 CON Item is in no permission set", "warning", "core/Items.al"], ["table 50001 CON Price Group is in no permission set", "warning", "core/Items.al"]]);
    assert.equal(text.split("Add tabledata permissions for the table to a permission set of the app.").length - 1, 1);
    assert.match(text, /\n {6}These 2: Add tabledata permissions/u);
    // On Start it is what security is about.
    const atlas = await example("multi-app", { config }).atlas();
    const security = S.dashboard(atlas, S.index(atlas)).find(({ tile }) => tile === "health").areas.find(({ id }) => id === "security");
    assert.deepEqual([security.count, security.worst], [2, "warning"]);
  });
  // Without the setting the rule is off, and a project without permission sets has no such finding.
  const usual = await runHealthCheck(path.join(root, "examples", "multi-app"), {});
  assert.ok(!usual.report.findings.some(({ rule }) => rule === "table-without-permission"));
  for (const rule of RULES) assert.ok(RULE_AREAS.includes(areaOf(rule.id)), rule.id);
  assert.equal(areaOf("table-without-permission"), "security");
  assert.equal(areaOf("dependency-cycle"), "stability");
  assert.equal(areaOf("a-diagnostic"), "quality");
});

test("Start tells the UI tests, the pages with a guide, and the hotspots", async () => {
  const atlas = await example("purchasing-app").atlas();
  const found = S.index(atlas);
  const guides = S.dashboard(atlas, found).find(({ tile }) => tile === "guides");
  assert.deepEqual(guides.tests, { documented: 5, total: 5 });
  const pages = atlas.nodes.filter((node) => node.kind === "object" && node.type === "page" && !node.external);
  assert.equal(guides.pages.total, pages.length);
  assert.equal(guides.pages.guided, pages.length - atlas.summary.pages.uncovered);
  const shown = S.scene(atlas, found, { ...S.DEFAULTS, ...guides.pages.go }).entries.filter(({ node }) => node.type === "page");
  assert.equal(shown.length, guides.pages.guided);

  // Without the history of Git there is no hotspot tile; with it, what changes often and is used by many is first.
  assert.ok(!S.dashboard(atlas, found).some(({ tile }) => tile === "hotspots"));
  const own = atlas.nodes.filter((node) => node.kind === "object" && !node.external && node.usedBy > 0);
  assert.ok(own.length > 2);
  const history = { ...atlas, nodes: atlas.nodes.map((node) => (node.kind === "object" && !node.external ? { ...node, commits: node === own[0] ? 9 : node === own[1] ? 2 : 0 } : node)) };
  const index = S.index(history);
  const tiles = S.dashboard(history, index);
  const hotspots = tiles.find(({ tile }) => tile === "hotspots");
  assert.ok(hotspots, "the tile is there with a history");
  assert.equal(hotspots.spots.length, 2);
  assert.deepEqual(hotspots.spots.map(({ count, commits, usedBy }) => count === commits * usedBy), [true, true]);
  assert.ok(hotspots.spots[0].count >= hotspots.spots[1].count);
  assert.equal(S.scene(history, index, { ...S.DEFAULTS, ...hotspots.spots[0].go }).place.has(hotspots.spots[0].id), true);
  const html = P.start({ atlas: history, tiles });
  assert.match(html, /data-tile="hotspots"/u);
  assert.match(html, /data-part="tests">5 of 5 documented/u);
  // .bca.json may place the tile where there is no history: it says why it is empty.
  const placed = S.dashboard({ ...atlas, dashboard: [{ tile: "hotspots" }] }, found);
  assert.match(P.start({ atlas, tiles: placed }), /No hotspot/u);
});

test("Customize chooses, orders, and sizes the tiles of Start", async () => {
  const atlas = await example("purchasing-app").atlas();
  const found = S.index(atlas);
  const tiles = S.dashboard(atlas, found);
  // Only where .bca.json can be written.
  assert.doesNotMatch(P.start({ atlas, tiles }), /data-custom/u);
  assert.match(P.start({ atlas, tiles, edit: true }), /data-custom="start"/u);
  const custom = [{ tile: "map", size: "wide" }, { tile: "health" }];
  const html = P.start({ atlas, tiles: S.dashboard({ ...atlas, dashboard: custom }, found), edit: true, custom });
  assert.deepEqual([...html.matchAll(/data-tile="(\w+)"/gu)].map(([, tile]) => tile), ["map", "health"]);
  assert.equal([...html.matchAll(/<li data-at="\d+">/gu)].length, 2);
  assert.match(html, /<li data-at="0"><b>The map<\/b>\s*<select data-custom-size[^>]*><option value="">Normal<\/option><option value="wide" selected>/u);
  assert.match(html, /data-custom="up" disabled/u);
  for (const act of ["save", "usual", "cancel", "remove", "down"]) assert.ok(html.includes(`data-custom="${act}"`), act);
  // The tiles that are not there yet are the ones to add.
  const offered = [...html.match(/<select data-custom-add>.*?<\/select>/su)[0].matchAll(/<option value="(\w+)"/gu)].map(([, tile]) => tile);
  assert.deepEqual(offered, Object.keys(S.TILES).filter((tile) => !["map", "health"].includes(tile)));
  // What is saved is what the schema of .bca.json takes.
  const { parseConfig } = await import("../src/config.js");
  assert.doesNotThrow(() => parseConfig(JSON.stringify({ dashboard: [...custom, { tile: "hotspots" }] }), ".bca.json"));
});
