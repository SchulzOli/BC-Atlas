import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

import { renderView } from "../src/app/view.js";
import { Workspace } from "../src/app/workspace.js";
import { relationshipOf } from "../src/archimate.js";
import "../src/app/ui/graph-layout.js";
import "../src/app/ui/graph-draw.js";
import "../src/app/ui/scene.js";
import "../src/app/ui/panels.js";

// Guides and roles on the map: who does what, the UI tests nobody documented,
// the guide itself in the inspector, and the rules as a viewpoint.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "src", "cli.js");
const S = globalThis.BCA_SCENE;
const P = globalThis.BCA_PANELS;
const example = (name) => path.join(root, "examples", name);
const purchasing = () => new Workspace(example("purchasing-app"), {}, { live: false });
const PROCESS = { ...S.DEFAULTS, level: "objects", viewpoint: "process" };
const WHO = [
  "PR - APPROVE > Approve a released purchase request",
  "PR - ORDER > Order what an approved purchase request asks for",
  "PR - REQUEST > Create a new Purchase Request",
  "PR - REQUEST > Release a purchase request so that it can be approved",
  "PR - SETUP > Set the highest amount that can be approved"
];

test("the permission set a guide names is the business role that performs it", async () => {
  const atlas = await purchasing().atlas();
  assert.equal(relationshipOf("performs").relationship, "Assignment");
  const performs = atlas.relations.findIndex(({ kind }) => kind === "performs");
  const who = atlas.edges.filter(([, , relation]) => relation === performs).map(([from, to]) => `${atlas.nodes[from].label} > ${atlas.nodes[to].label}`).sort();
  assert.deepEqual(who, WHO);
  for (const [from, to, relation] of atlas.edges) {
    if (relation !== performs) continue;
    assert.equal(atlas.nodes[from].type, "permissionset");
    assert.equal(atlas.nodes[to].kind, "guide");
  }
});

test("Business Process Cooperation stands in three columns: role, process, application interface", async () => {
  const atlas = await purchasing().atlas();
  const scene = S.scene(atlas, S.index(atlas), PROCESS);
  assert.deepEqual(scene.columns.map(({ title }) => title), ["Business Roles", "Business Processes", "Application Interfaces"]);
  assert.ok(!scene.flow, "every relation shows as usual, not the flow of the overview");
  const rankOf = (entry) => scene.nodes[scene.entries.indexOf(entry)].rank;
  for (const entry of scene.entries) {
    const { node } = entry;
    assert.equal(rankOf(entry), node.kind === "guide" ? 1 : node.type === "permissionset" ? 0 : 2, node.label);
  }
  // Inside the column of the processes what leads to what stands above it.
  const orderOf = (label) => scene.nodes[scene.entries.findIndex(({ node }) => node.label === label)].order;
  const chain = ["Create a new Purchase Request", "Release a purchase request so that it can be approved", "Approve a released purchase request", "Order what an approved purchase request asks for"];
  for (let at = 1; at < chain.length; at += 1) assert.ok(orderOf(chain[at - 1]) < orderOf(chain[at]), `${chain[at - 1]} before ${chain[at]}`);

  // The list groups by the same columns, and the picture names them.
  const list = await renderView(purchasing(), { level: "objects", viewpoint: "process", form: "list", format: "md" });
  assert.match(list.content, /## Business Roles\n\n[\s\S]*\| PR - REQUEST \| permissionset \| Business Role \| 0 \| 2 \|/u);
  const picture = await renderView(purchasing(), { level: "objects", viewpoint: "process", format: "svg" });
  for (const title of ["Business Roles", "Business Processes", "Application Interfaces"]) assert.ok(picture.content.includes(title.toUpperCase()), title);
});

test("a UI test without documentation is a dashed node", async () => {
  const workspace = new Workspace(example("warehouse-app"), {}, { live: false });
  const atlas = await workspace.atlas();
  const draft = atlas.nodes.find((node) => node.draft);
  assert.equal(draft.id, "test::WarehouseUITests.al#WarehouseRequests_OpenList_ShowsRequests");
  assert.equal(draft.text, undefined, "nothing is written down yet");
  const scene = S.scene(atlas, S.index(atlas), PROCESS);
  const index = scene.entries.findIndex(({ node }) => node === draft);
  assert.equal(scene.nodes[index].dashed, true);
  assert.equal(scene.nodes.filter(({ dashed }) => dashed).length, 1);
  for (const form of ["diagram", "2d"]) {
    const picture = await renderView(workspace, { level: "objects", viewpoint: "process", form, format: "svg" });
    assert.equal(picture.content.match(/stroke-dasharray="5 4"/gu)?.length, 1, form);
  }
  // It is not counted as a guide: the purchasing example, with every test documented, has none.
  const none = await purchasing().atlas();
  assert.ok(!none.nodes.some((node) => node.draft));
  const html = P.inspector({ scene, index, findings: [], off: new Set(), kindNames: S.KIND_NAMES, canOpen: true, sides: [], focus: "", live: false, numbers: S.numbersOf(S.index(atlas), draft, scene.entries[index].at) });
  assert.match(html, /UI test without documentation/u);
  assert.ok(!html.includes('data-part="guide"'));
});

test("the guide reads in the inspector, and in the exported file", async () => {
  const atlas = await purchasing().atlas();
  const found = S.index(atlas);
  const guide = atlas.nodes.find(({ label }) => label === "Approve a released purchase request");
  assert.deepEqual(guide.text.before, ["A released purchase request below the approval limit exists."]);
  assert.equal(guide.text.sections[0].title, "The approver chooses Approve on the purchase request.");
  assert.equal(guide.text.sections[0].steps.length, 4);
  const scene = S.scene(atlas, found, PROCESS);
  const index = scene.entries.findIndex(({ node }) => node === guide);
  const html = P.inspector({ scene, index, findings: [], off: new Set(), kindNames: S.KIND_NAMES, canOpen: true, sides: [], focus: "", live: false, numbers: S.numbersOf(found, guide, scene.entries[index].at) });
  assert.match(html, /<section class="guide" data-part="guide">/u);
  assert.match(html, /Before you start[\s\S]*A released purchase request below the approval limit exists\.[\s\S]*<ol>[\s\S]*Approve<\/b> action[\s\S]*Result[\s\S]*the approval is logged\./u);
  assert.ok(!html.includes("**Approve**"), "the marks of the text are drawn, not shown");

  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-roles-"));
  try {
    const output = path.join(directory, "atlas.html");
    const result = spawnSync(process.execPath, [cli, "export", example("purchasing-app"), "-o", output], { encoding: "utf8", timeout: 180_000 });
    assert.equal(result.status, 0, result.stderr);
    const packed = /window\.BCA_SNAPSHOT_GZIP = "([A-Za-z0-9+/=]+)";/u.exec(readFileSync(output, "utf8"))[1];
    const snapshot = JSON.parse(gunzipSync(Buffer.from(packed, "base64")).toString("utf8"));
    const exported = snapshot.atlas.nodes.find(({ label }) => label === guide.label);
    assert.deepEqual(exported.text, guide.text, "the file answers how it is done, without `bca docs`");
    const performs = snapshot.atlas.relations.findIndex(({ kind }) => kind === "performs");
    assert.equal(snapshot.atlas.edges.filter(([, , relation]) => relation === performs).length, WHO.length, "and who does it");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("the viewpoint Motivation shows the rules and what each has a finding on", async () => {
  const workspace = new Workspace(example("multi-app"), {}, { live: false });
  const atlas = await workspace.atlas();
  const at = atlas.viewpoints.findIndex(({ id }) => id === "motivation");
  assert.equal(atlas.viewpoints[at + 1].id, "implementation");
  const scene = S.scene(atlas, S.index(atlas), { ...S.DEFAULTS, level: "objects", viewpoint: "motivation" });
  const rules = scene.entries.filter(({ node }) => node.kind === "rule");
  assert.ok(rules.length > 0 && rules.length < scene.entries.length);
  // A rule has its findings, and a finding is about an object: constraint, assessment, and what it is about.
  const findings = scene.entries.filter(({ node }) => node.kind === "finding");
  assert.equal(findings.length, atlas.findings.length);
  for (const { node } of findings) assert.equal(node.element, "Assessment");
  for (const [from, to, kind] of scene.edges) {
    const [a, b] = [scene.entries[from].node, scene.entries[to].node];
    if (scene.kinds[kind].kind === "finds") assert.deepEqual([a.kind, b.kind], ["rule", "finding"]);
    else assert.deepEqual([scene.kinds[kind].kind, a.kind, b.kind], ["about", "finding", "object"]);
  }
  assert.deepEqual(scene.columns.map(({ title }) => title), ["Constraints", "Assessments", "What they are about"]);
  const list = await renderView(workspace, { level: "objects", viewpoint: "motivation", form: "list", format: "md" });
  assert.match(list.content, /# multi-app: Motivation/u);
  // A project without findings has nothing to say here.
  const clean = await purchasing().atlas();
  assert.ok(!clean.viewpoints.some(({ id }) => id === "motivation"));
});
