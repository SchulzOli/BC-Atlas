import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { findCycles, shortestCircles } from "../src/insights.js";
import { Workspace } from "../src/app/workspace.js";
import "../src/app/ui/graph-layout.js";
import "../src/app/ui/graph-draw.js";
import "../src/app/ui/scene.js";
import "../src/app/ui/panels.js";

// A dependency cycle reads: a circle of a few objects is named whole; a knot
// of many is counted and named by its shortest circle, and the finding is on
// every object of it.
const S = globalThis.BCA_SCENE;
const P = globalThis.BCA_PANELS;

function project(files) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-cycles-"));
  writeFileSync(path.join(directory, "app.json"), JSON.stringify({ id: "5d1f7c0e-7a52-4d0a-9b1c-3e2a6c1b9f10", name: "Cycles", publisher: "Test", version: "1.0.0.0" }));
  mkdirSync(path.join(directory, "src"));
  for (const [name, text] of Object.entries(files)) writeFileSync(path.join(directory, "src", name), text);
  return directory;
}
const codeunit = (id, name, ...calls) => `codeunit ${id} "${name}"\n{\n    procedure Run()\n    var\n${calls.map((other, at) => `        Other${at}: Codeunit "${other}";`).join("\n")}\n    begin\n${calls.map((_, at) => `        Other${at}.Run();`).join("\n")}\n    end;\n}\n`;

test("the shortest circle of a cycle is found, the same one every time", () => {
  const objects = ["a", "b", "c", "d", "e"].map((key) => ({ key }));
  // a -> b -> c -> a is a ring of three; a <-> d is one of two; e is outside.
  const edges = [["a", "b"], ["b", "c"], ["c", "a"], ["a", "d"], ["d", "a"], ["d", "e"], ["a", "a"]].map(([from, to]) => ({ from, to }));
  assert.deepEqual(findCycles(objects, edges), [["a", "b", "c", "d"]]);
  assert.deepEqual(shortestCircles(objects, edges), [["a", "d"]]);
  assert.deepEqual(shortestCircles(objects, [...edges].reverse()), [["a", "d"]]);
  // A ring is its own shortest circle, in the order of the dependencies.
  const ring = [["c", "a"], ["a", "b"], ["b", "c"]].map(([from, to]) => ({ from, to }));
  assert.deepEqual(shortestCircles(objects, ring), [["a", "b", "c"]]);
  assert.deepEqual(shortestCircles(objects, []), []);
});

test("a knot of many objects is counted and named by its shortest circle; a small circle is named whole", async () => {
  const directory = project({
    // Hub, Left, Right and Far are one knot: Hub -> Left -> Right -> Hub, and Hub <-> Far.
    "Hub.al": codeunit(50000, "Hub", "Left", "Far"),
    "Left.al": codeunit(50001, "Left", "Right"),
    "Right.al": codeunit(50002, "Right", "Hub"),
    "Far.al": codeunit(50003, "Far", "Hub"),
    // Ping and Pong are a circle of their own.
    "Ping.al": codeunit(50010, "Ping", "Pong"),
    "Pong.al": codeunit(50011, "Pong", "Ping"),
    "Alone.al": codeunit(50020, "Alone")
  });
  try {
    const atlas = await new Workspace(directory, {}, { live: false }).atlas();
    const cycles = atlas.findings.filter(({ rule }) => rule === "dependency-cycle");
    assert.deepEqual(cycles.map(({ message }) => message), [
      "Dependency cycle of 4 objects (4 codeunits): each depends on every other, directly or through others. The shortest circle: codeunit 50000 Hub -> codeunit 50003 Far -> codeunit 50000 Hub",
      "Dependency cycle: codeunit 50010 Ping -> codeunit 50011 Pong -> codeunit 50010 Ping"
    ]);
    for (const { fix } of cycles) assert.match(fix, /^Cut one relation of the circle/u);
    // The finding is on every object of the cycle: the map shows them, and each says so.
    const labels = ({ nodes }) => nodes.map((at) => atlas.nodes[at]).filter(({ kind }) => kind === "object").map(({ label }) => label).sort();
    assert.deepEqual(labels(cycles[0]), ["Far", "Hub", "Left", "Right"]);
    assert.deepEqual(labels(cycles[1]), ["Ping", "Pong"]);
    const found = S.index(atlas);
    const at = (label) => atlas.nodes.findIndex((node) => node.kind === "object" && node.label === label);
    const cyclesOf = (label) => (found.findingsOf.get(at(label)) ?? []).map((index) => atlas.findings[index] ?? index).filter((finding) => finding.rule === "dependency-cycle").length;
    assert.equal(cyclesOf("Left"), 1);
    assert.equal(cyclesOf("Alone"), 0);

    // The story of what to fix says what is wrong and what to do in two parts.
    const step = atlas.stories.find(({ id }) => id === "fix").steps.find(({ title }) => title === "warning: dependency-cycle");
    assert.equal(step.message, cycles[0].message);
    assert.equal(step.fix, cycles[0].fix);
    assert.equal(step.text, `${cycles[0].message} Fix: ${cycles[0].fix}`);
    const card = P.storyBar({ title: "What to fix", steps: [step] }, step, 0, false);
    assert.match(card, /<p>Dependency cycle of 4 objects[^<]*<\/p><p class="fix"><b>Fix<\/b> Cut one relation/u);
    assert.doesNotMatch(card, /Fix: Cut/u);
    // A step without a fix reads as before.
    assert.match(P.storyBar({ title: "T", steps: [{ title: "A", text: "Only this." }] }, { title: "A", text: "Only this." }, 0, false), /<p>Only this\.<\/p>\s*<div class="controls">/u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
