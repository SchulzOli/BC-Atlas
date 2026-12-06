import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { renderView } from "../src/app/view.js";
import { Workspace } from "../src/app/workspace.js";
import "../src/app/ui/panels.js";

// A group shows on the graph: an outlined, named area with its numbers on it,
// in a plane and in space. A metric tints the area and leaves every node its
// color. Four channels take a metric of the glossary: the size of a node, the
// tint of a group, a ring, and the thickness of a line.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const S = globalThis.BCA_SCENE;
const P = globalThis.BCA_PANELS;
const multi = () => new Workspace(path.join(root, "examples", "multi-app"), {}, { live: false });
const AREA = /<path d="M[^"]+Z" fill="#[0-9A-Fa-f]{6}" fill-opacity="[\d.]+" stroke="#[0-9A-Fa-f]{6}" stroke-opacity="[\d.]+" stroke-width="1" stroke-linejoin="round"\/>/gu;

test("a group is an area with its name and its numbers, and Other apps is one", async () => {
  const atlas = await multi().atlas();
  const found = S.index(atlas);
  const state = { ...S.DEFAULTS, level: "objects", group: "namespace" };
  const scene = S.scene(atlas, found, state);
  const flags = S.shown(scene, state, atlas);
  const facts = S.groupFacts(scene, found, state, flags);
  assert.deepEqual(facts.map(({ label }) => label), scene.groups);
  assert.ok(scene.groups.includes("Other apps"));
  // Every node is in one group, and a namespace has its instability and its cohesion on it.
  assert.equal(facts.reduce((sum, { count }) => sum + count, 0), scene.entries.length);
  const quotes = facts.find(({ label }) => label === "Contoso.Sales.Quotes");
  assert.match(quotes.text, /^\d+ nodes · instability \d\.\d\d · cohesion \d\.\d\d$/u);
  assert.match(facts.find(({ label }) => label === "Other apps").text, /^\d+ nodes?$/u);
  assert.ok(facts.every(({ tint }) => tint === undefined), "no tint without a metric");

  // In a plane and in space the picture has one area per group, with the name on it; a diagram has its boxes.
  for (const form of ["2d", "3d"]) {
    const { content } = await renderView(multi(), { format: "svg", level: "objects", group: "namespace", form });
    assert.equal([...content.matchAll(AREA)].length, scene.groups.length, `${form}: one area per group`);
    for (const name of scene.groups) assert.ok(content.includes(`>${name}</text>`), `${form}: ${name} is named`);
    assert.match(content, />\d+ nodes · instability \d\.\d\d · cohesion \d\.\d\d<\/text>/u);
  }
  assert.equal([...(await renderView(multi(), { format: "svg", level: "objects", group: "namespace", form: "diagram" })).content.matchAll(AREA)].length, 0);
  // Without groups there is no area.
  assert.equal([...(await renderView(multi(), { format: "svg", level: "objects", group: "none" })).content.matchAll(AREA)].length, 0);
});

test("a metric tints the group and leaves the node its color", async () => {
  const atlas = await multi().atlas();
  const found = S.index(atlas);
  const state = { ...S.DEFAULTS, level: "objects", group: "namespace", tint: "cohesion" };
  const scene = S.scene(atlas, found, state);
  const flags = S.shown(scene, state, atlas);
  const facts = S.groupFacts(scene, found, state, flags);
  // A namespace is tinted by its own cohesion: the highest is 1, and what has none is not tinted.
  const tinted = facts.filter(({ tint }) => tint !== undefined);
  assert.ok(tinted.length >= 3);
  assert.equal(Math.max(...tinted.map(({ tint }) => tint)), 1);
  assert.equal(facts.find(({ label }) => label === "Other apps").tint, undefined);
  for (const { label, value } of tinted) {
    const member = scene.entries.find(({ node }) => node.namespace === label && !node.external);
    assert.equal(value, found.metrics().module.get(found.holderOf.module[member.at]).cohesion, label);
  }
  // The nodes are as they are without the tint.
  assert.deepEqual(scene.nodes.map(({ color }) => color), S.scene(atlas, found, { ...state, tint: "" }).nodes.map(({ color }) => color));
  // Any other group is tinted by the mean of its nodes; a count by the sum.
  const byKind = { ...S.DEFAULTS, level: "objects", group: "kind", tint: "lines" };
  const kinds = S.scene(atlas, found, byKind);
  const lines = S.groupFacts(kinds, found, byKind, S.shown(kinds, byKind, atlas));
  const tables = kinds.entries.filter(({ node }) => node.type === "table" && !node.external);
  assert.ok(tables.length > 0);
  assert.match(lines.find(({ label }) => label === "codeunit").text, /lines [\d,]+$/u);

  const plain = (await renderView(multi(), { format: "svg", level: "objects", group: "namespace" })).content;
  const picture = (await renderView(multi(), { format: "svg", level: "objects", group: "namespace", tint: "cohesion" })).content;
  assert.notEqual(picture, plain);
  const tintedArea = 'stroke="#D55E00" stroke-opacity="0.55" stroke-width="1" stroke-linejoin="round"';
  assert.ok(picture.includes(tintedArea) && !plain.includes(tintedArea));
  await assert.rejects(renderView(multi(), { format: "svg", tint: "beauty" }), /--tint must be one of: relations, usedBy, uses, instability, cohesion, propagation/u);
});

test("size, ring, and line take a metric too", async () => {
  const atlas = await multi().atlas();
  const found = S.index(atlas);
  const state = { ...S.DEFAULTS, level: "objects", ring: "complexity", line: "sites", size: "instability" };
  const scene = S.scene(atlas, found, state);
  const flags = S.shown(scene, state, atlas);
  // Every metric of the glossary that is a number of a node is offered.
  for (const { id } of atlas.glossary.metrics) assert.ok(S.SIZES.includes(id), `${id} can be shown`);
  for (const by of S.SIZES) assert.equal(S.metricValues(scene, found, by, flags.degree).length, scene.entries.length, by);
  // An object has its instability from what it uses and what uses it; another app has none.
  const instability = S.metricValues(scene, found, "instability", flags.degree);
  scene.entries.forEach(({ node }, index) => {
    if (node.external) assert.equal(instability[index], -1);
    else assert.ok(instability[index] === -1 || (instability[index] >= 0 && instability[index] <= 1));
  });
  assert.ok(S.sizeValues(scene, found, "instability", flags.degree));
  // A ring is wider the higher the number; a node without the number has none.
  const rings = S.ringValues(scene, found, state, flags.degree);
  const complex = scene.entries.map(({ node }) => node.complexity ?? 0);
  const most = complex.indexOf(Math.max(...complex));
  assert.equal(rings[most].width, 4);
  rings.forEach((ring, index) => assert.equal(Boolean(ring), complex[index] > 0));
  assert.equal(S.ringValues(scene, found, { ...state, ring: "" }, flags.degree), undefined);
  // A line is as thick as the places in the code a relation has: three steps.
  const widths = S.lineWidths(scene, state);
  assert.equal(widths.length, scene.edges.length);
  const heaviest = scene.edges.reduce((best, edge, at) => (edge[3] > scene.edges[best][3] ? at : best), 0);
  assert.equal(widths[heaviest], 2);
  assert.ok(widths.includes(0));
  assert.equal(S.lineWidths(scene, { ...state, line: "" }), undefined);

  const plain = (await renderView(multi(), { format: "svg", level: "objects" })).content;
  const picture = (await renderView(multi(), { format: "svg", level: "objects", ring: "complexity", line: "sites" })).content;
  const ring = /<circle [^>]*fill="none" stroke="#7C3AED"/u;
  assert.ok(ring.test(picture) && !ring.test(plain), "a ring");
  assert.ok(/stroke-width="4\.2"/u.test(picture) && !/stroke-width="4\.2"/u.test(plain), "a thick line");
});

test("group, tint, size, ring, and line are one display panel, and the address keeps them", () => {
  const panel = P.menus.view({ state: { ...S.DEFAULTS, group: "app", tint: "cohesion", ring: "findings", line: "sites" } });
  for (const [field, value] of [["group", "app"], ["tint", "cohesion"], ["ring", "findings"], ["line", "sites"]]) {
    assert.match(panel, new RegExp(`<select data-view="${field}">[\\s\\S]*?<option value="${value}" selected>`, "u"), field);
  }
  assert.match(panel, /<select data-view="size">/u);
  assert.equal(S.stateHash({ ...S.DEFAULTS, tint: "cohesion", ring: "findings", line: "sites" }), "#tint=cohesion&ring=findings&line=sites");
});
