import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { elkLayout, releaseElk } from "../src/diagram/elk.js";

const graph = (count) => ({
  id: "root",
  layoutOptions: { "elk.algorithm": "layered" },
  children: Array.from({ length: count }, (_, at) => ({ id: `n${at}`, width: 20, height: 10 })),
  edges: Array.from({ length: count - 1 }, (_, at) => ({ id: `e${at}`, sources: [`n${at}`], targets: [`n${at + 1}`] }))
});
const script = (text) => spawnSync(process.execPath, ["--input-type=module", "-e", text], { encoding: "utf8", timeout: 30000, cwd: new URL("..", import.meta.url) });

test("layouts asked for together each get their own answer, and an error is told", async () => {
  const laid = await Promise.all([2, 5, 3].map((count) => elkLayout(graph(count))));
  assert.deepEqual(laid.map(({ children }) => children.length), [2, 5, 3]);
  assert.ok(laid[1].children.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)));
  await assert.rejects(elkLayout({ id: "root", children: [{ id: "a" }], edges: [{ id: "e", sources: ["a"], targets: ["nowhere"] }] }), /nowhere/u);
  assert.equal((await elkLayout(graph(4))).children.length, 4, "after an error the next layout works");
});

test("releasing ELK never stops a layout that is under way", async () => {
  const laid = elkLayout(graph(3));
  releaseElk();
  assert.equal((await laid).children.length, 3);
  releaseElk();
  releaseElk();
  assert.equal((await elkLayout(graph(2))).children.length, 2, "the next layout starts it again");
});

test("ELK leaves this process alone and does not keep it alive", () => {
  const result = script(`
    import { elkLayout } from "./src/diagram/elk.js";
    const started = performance.now();
    process.on("exit", () => console.log(JSON.stringify({ waited: performance.now() - started - took })));
    await elkLayout(${JSON.stringify(graph(2))});
    const took = performance.now() - started;
  `);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(JSON.parse(result.stdout).waited < 900, result.stdout);
});

test("where no process can be started, ELK runs in this one", () => {
  const result = script(`
    process.execPath = "/no/such/node";
    const { elkLayout } = await import("./src/diagram/elk.js");
    const both = await Promise.all([elkLayout(${JSON.stringify(graph(2))}), elkLayout(${JSON.stringify(graph(3))})]);
    console.log(both.map(({ children }) => children.length).join());
  `);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), "2,3");
});
