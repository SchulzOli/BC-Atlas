import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { changedLines, setSetting } from "../src/config-edit.js";
import { parseConfig } from "../src/config.js";
import { RULES, severityOf } from "../src/rules.js";
import { createService } from "../src/app/service.js";
import { renderAppHtml } from "../src/app/page.js";
import { renderSnapshotHtml } from "../src/app/snapshot.js";
import { Workspace } from "../src/app/workspace.js";
import "../src/app/ui/graph-layout.js";
import "../src/app/ui/graph-draw.js";
import "../src/app/ui/scene.js";
import "../src/app/ui/panels.js";

// Setup shows every rule, threshold, metric, element and relationship with a
// definition, and writes .bca.json from VS Code after showing the change.
// Turning a rule off there changes one line of the file and the result of
// bca check. The MCP app and the exported file show the same, read only.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const P = globalThis.BCA_PANELS;

/** A copy of an example to write into. */
function copyOf(example) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-setup-"));
  cpSync(path.join(root, "examples", example), directory, { recursive: true });
  return directory;
}

test("turning a rule off in Setup changes one line of .bca.json and the result of the check", async () => {
  const directory = copyOf("multi-app");
  try {
    const file = path.join(directory, ".bca.json");
    writeFileSync(file, '{\n  "title": "Contoso",\n  "check": {\n    "failOn": "error"\n  }\n}\n');
    const before = readFileSync(file, "utf8");
    const workspace = new Workspace(directory, {}, { live: true });
    const { call } = createService(workspace);
    const service = Object.fromEntries(["health", "atlas", "changeSetting"].map((method) => [method, (params) => call(method, params)]));
    const report = await service.health();
    assert.ok(report.findings.some(({ rule }) => rule === "undocumented-public-api"));
    const rule = (await service.atlas()).check.rules.find(({ id }) => id === "undocumented-public-api");
    assert.deepEqual([rule.severity, rule.findings, rule.setting], ["info", 6, ["check", "severities", "undocumented-public-api"]]);

    // First the change is shown: nothing is written.
    const shown = await service.changeSetting({ setting: rule.setting, value: "off" });
    assert.equal(shown.written, false);
    assert.equal(shown.file, ".bca.json");
    assert.equal(shown.lines.length, 1, "one line of the file");
    assert.equal(shown.lines[0].before, undefined, "a line is added, none is changed");
    assert.match(shown.lines[0].after, /"severities": \{ "undocumented-public-api": "off" \}|"undocumented-public-api": "off"/u);
    assert.equal(readFileSync(file, "utf8"), before);

    // Then it is written, and the check has no finding of the rule any more.
    const written = await service.changeSetting({ setting: rule.setting, value: "off", write: true });
    assert.equal(written.written, true);
    const after = readFileSync(file, "utf8");
    assert.equal(changedLines(before, after).length, 1);
    assert.equal(after.split("\n").length, before.split("\n").length + 1);
    assert.equal(parseConfig(after).check.severities["undocumented-public-api"], "off");
    const next = await service.health();
    assert.ok(!next.findings.some(({ rule: id }) => id === "undocumented-public-api"));
    assert.equal(next.findings.length, report.findings.length - 6);
    assert.equal(next.counts.info, report.counts.info - 6);
    const off = (await service.atlas()).check.rules.find(({ id }) => id === "undocumented-public-api");
    assert.deepEqual([off.severity, off.findings], ["off", 0]);

    // On again: the same line changes, and no other.
    const again = await service.changeSetting({ setting: rule.setting, value: "warning", write: true });
    assert.deepEqual(again.lines.map(({ before: old, after: now }) => [old.trim(), now.trim()]).length, 1);
    assert.match(again.lines[0].before, /"off"/u);
    assert.match(again.lines[0].after, /"warning"/u);
    assert.equal((await service.health()).findings.filter(({ rule: id, severity }) => id === "undocumented-public-api" && severity === "warning").length, 6);

    // A threshold, and what the check fails on, are settings like any other.
    await service.changeSetting({ setting: ["check", "failOn"], value: "warning", write: true });
    assert.equal((await service.health()).passed, false);
    await assert.rejects(service.changeSetting({ setting: ["check", "failOn"], value: "sometimes", write: true }), /\.bca\.json:\d+/u, "what the schema does not allow is not written");
    await assert.rejects(service.changeSetting({ setting: [], value: 1 }), /a setting is named by its keys/u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("a setting is set in its place, and the rest of the file stays as it is", () => {
  const text = `{
  "title": "Contoso",
  "check": {
    "failOn": "error",
    "cycles": "warning"
  },
  "docs": { "outputDir": "docs" }
}
`;
  const one = (path_, value) => changedLines(text, setSetting(text, path_, value));
  // A value that is there is replaced in its line.
  assert.deepEqual(one(["check", "cycles"], "off"), [{ line: 5, before: '    "cycles": "warning"', after: '    "cycles": "off"' }]);
  // A new value is one new line, the first of its section.
  assert.deepEqual(one(["check", "maxFanIn"], 40), [{ line: 4, after: '    "maxFanIn": 40,' }]);
  assert.deepEqual(one(["check", "severities", "high-fan-in"], "off"), [{ line: 4, after: '    "severities": { "high-fan-in": "off" },' }]);
  assert.deepEqual(one(["filters", "Mine", "mode"], "dim"), [{ line: 2, after: '  "filters": { "Mine": { "mode": "dim" } },' }]);
  // A section on one line stays on its line.
  assert.deepEqual(one(["docs", "title"], "Handbook"), [{ line: 7, before: '  "docs": { "outputDir": "docs" }', after: '  "docs": { "title": "Handbook", "outputDir": "docs" }' }]);
  // What is written reads as what was asked for.
  const next = setSetting(setSetting(text, ["check", "severities", "high-fan-in"], "off"), ["check", "severities", "orphan-objects"], "off");
  assert.deepEqual(parseConfig(next).check, { severities: { "orphan-objects": "off", "high-fan-in": "off" }, failOn: "error", cycles: "warning" });
  // No file yet, and an empty one.
  assert.equal(setSetting("", ["check", "failOn"], "never"), '{\n  "check": {\n    "failOn": "never"\n  }\n}\n');
  assert.equal(setSetting("{}\n", ["check", "failOn"], "never"), '{\n  "check": { "failOn": "never" }\n}\n');
});

test("every rule has a definition, a default, and a setting the schema knows", () => {
  const schema = JSON.parse(readFileSync(path.join(root, "schemas", "bca.schema.json"), "utf8")).properties.check.properties;
  for (const rule of RULES) {
    assert.ok(rule.definition.length > 30, `${rule.id} is defined`);
    assert.ok(["error", "warning", "info", "off", "found"].includes(rule.default));
    const [, key, id] = rule.setting;
    assert.ok(id ? schema[key].properties[id] : schema[key], `${rule.setting.join(".")} is in the schema`);
    if (rule.threshold) assert.equal(schema[rule.threshold.setting[1]].type, "integer");
    assert.equal(severityOf(rule.id, {}), rule.default);
  }
  // check.documentation sets both rules about the guides; each can be set alone.
  assert.equal(severityOf("page-without-guide", { documentation: "info" }), "info");
  assert.equal(severityOf("page-without-guide", { documentation: "info", severities: { "page-without-guide": "off" } }), "off");
  assert.equal(severityOf("dependency-cycle", { cycles: "error" }), "error");
});

test("Setup shows every rule, threshold, metric, element and relationship with a definition", async () => {
  const atlas = await new Workspace(path.join(root, "examples", "purchasing-app"), {}, { live: false }).atlas();
  const read = P.setup({ atlas, live: false, edit: false });
  for (const rule of RULES) {
    assert.ok(read.includes(`data-rule="${rule.id}"`), `${rule.id} is listed`);
    assert.ok(read.includes(P.esc(rule.definition).replace(/`([^`]+)`/gu, "<code>$1</code>")), `${rule.id} has its definition`);
  }
  assert.match(read, /more than <b>25<\/b> objects that use it/u);
  for (const metric of atlas.glossary.metrics) assert.ok(read.includes(P.esc(metric.summary)), `${metric.id} is defined`);
  for (const element of new Set(atlas.nodes.map(({ element: name }) => name))) {
    assert.ok(read.includes(`data-element="${element}"`), `${element} is listed`);
    assert.ok(atlas.glossary.elements[element].length > 20, `${element} is defined`);
  }
  for (const { relationship, kind } of atlas.relations) {
    assert.ok(read.includes(`data-relationship="${relationship}"`), `${relationship} is listed`);
    assert.ok(atlas.glossary.relationships[relationship].length > 20, `${relationship} is defined`);
    assert.ok(atlas.glossary.relations[kind].length > 10, `${kind} is defined`);
  }
  for (const type of new Set(atlas.nodes.map((node) => (node.kind === "object" ? node.type : node.kind)))) assert.ok(atlas.glossary.types[type], `${type} is defined`);

  // Read only: no control. In VS Code the same page has one per setting.
  assert.doesNotMatch(read.slice(read.indexOf('<div class="tiles">')), /<select|<input/u);
  const edit = P.setup({ atlas, live: true, edit: true }).replaceAll("&quot;", '"');
  assert.equal([...edit.matchAll(/<select data-setting='\["check","(?:severities|cycles|undeclaredDependencies)"/gu)].length, RULES.length);
  assert.equal([...edit.matchAll(/<input type="number"[^>]*data-setting='\["check","maxFan(?:In|Out)"\]'/gu)].length, 2);
  assert.match(edit, /<select data-setting='\["check","failOn"\]'/u);
  assert.equal(read.replace(/<select[\s\S]*?<\/select>|<input[^>]*>/gu, "").length > 1000, true);

  // What .bca.json marks as important is marked in the glossary.
  const marked = P.setup({ atlas: { ...atlas, important: ["instability", "DataObject"] }, live: false });
  assert.match(marked, /<dt class="important"[^>]*>Instability<\/dt>/u);
  assert.match(marked, /<th scope="row" class="important"[^>]*>Data Object/u);
  // The change, before it is written.
  assert.match(P.change({ file: ".bca.json", lines: [{ line: 3, after: '  "check": { "cycles": "off" },' }] }), /1 line of the file changes[\s\S]*class="new"><span>3<\/span><code>\+ {3}&quot;check&quot;/u);
});

let chromium;
try {
  ({ chromium } = (await import("node:module")).createRequire(import.meta.url)("playwright"));
} catch {
  chromium = undefined;
}
test("the exported file shows Setup read only, and a count leads to the map", { skip: !chromium && !process.env.BCA_BROWSER_TEST && "Playwright is not installed" }, async () => {
  assert.ok(chromium, "BCA_BROWSER_TEST is set, but Playwright is not installed");
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-setup-"));
  const browser = await chromium.launch();
  try {
    const file = path.join(directory, "atlas.html");
    writeFileSync(file, (await renderSnapshotHtml(new Workspace(path.join(root, "examples", "multi-app"), {}, { live: false }))).html);
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`file://${file}#area=setup`);
    await page.waitForSelector("#setup:not([hidden]) .tile");
    assert.deepEqual(await page.$$eval("#setup .tile", (tiles) => tiles.map((tile) => tile.dataset.tile)), ["sources", "check", "levels", "viewpoints", "statuses", "metrics", "elements", "relationships"]);
    assert.equal(await page.$$eval("#setup .tile select, #setup .tile input", (controls) => controls.length), 0);
    assert.equal(await page.$$eval("#setup tr[data-rule]", (rows) => rows.length), RULES.length);
    await page.click('#setup tr[data-rule="undocumented-public-api"] button.link');
    await page.waitForSelector("#shows:not([hidden])");
    assert.match(page.url(), /state=undocumented-public-api/u);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("in VS Code a rule is turned off in Setup: the change is shown, then written", { skip: !chromium && !process.env.BCA_BROWSER_TEST && "Playwright is not installed" }, async () => {
  assert.ok(chromium, "BCA_BROWSER_TEST is set, but Playwright is not installed");
  const directory = copyOf("multi-app");
  const browser = await chromium.launch();
  try {
    const config = path.join(directory, ".bca.json");
    writeFileSync(config, '{\n  "title": "Contoso",\n  "check": {\n    "failOn": "error"\n  }\n}\n');
    const before = readFileSync(config, "utf8");
    const { call } = createService(new Workspace(directory, {}, { live: true }));
    const file = path.join(directory, "view.html");
    writeFileSync(file, renderAppHtml({ mode: "vscode" }));
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // The editor, as the page sees it: its requests go to the service, and the answers come back as messages.
    await page.exposeFunction("bcaRequest", async ({ id, method, params }) => {
      try {
        return { type: "response", id, result: await call(method, params) };
      } catch (error) {
        return { type: "response", id, error: error.message };
      }
    });
    await page.addInitScript(() => {
      window.acquireVsCodeApi = () => ({
        postMessage: (message) => { if (message.type === "request") window.bcaRequest(message).then((answer) => window.postMessage(answer, "*")); },
        getState: () => undefined,
        setState: () => undefined
      });
    });
    await page.goto(`file://${file}#area=setup`);
    const row = '#setup tr[data-rule="undocumented-public-api"]';
    await page.waitForSelector(`${row} select`);
    assert.equal(await page.inputValue(`${row} select`), "info");
    assert.equal(await page.innerText(`${row} td.number`), "6");

    // Cancel: nothing is written, and the control is as before.
    await page.selectOption(`${row} select`, "off");
    await page.waitForSelector("#change[open]");
    assert.match(await page.innerText("#change"), /Change \.bca\.json\s+1 line of the file changes[\s\S]*\+\s+"severities": \{ "undocumented-public-api": "off" \},/u);
    await page.click('#change button[value="cancel"]');
    await page.waitForFunction((selector) => document.querySelector(selector)?.value === "info", `${row} select`);
    assert.equal(readFileSync(config, "utf8"), before);

    // Write: one line of the file, and the rule has no findings any more.
    await page.selectOption(`${row} select`, "off");
    await page.waitForSelector("#change[open]");
    await page.click('#change button[value="write"]');
    await page.waitForFunction((selector) => document.querySelector(selector)?.textContent.trim() === "", `${row} td.number`);
    assert.equal(await page.inputValue(`${row} select`), "off");
    assert.equal(changedLines(before, readFileSync(config, "utf8")).length, 1);
    assert.equal((await page.innerText(`${row} td.number`)).trim(), "");
    assert.ok(!(await call("health")).findings.some(({ rule }) => rule === "undocumented-public-api"));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
