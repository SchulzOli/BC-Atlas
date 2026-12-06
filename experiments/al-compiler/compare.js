import { readFileSync } from "node:fs";
import { Workspace } from "../../src/app/workspace.js";
const [dir, file] = process.argv.slice(2);
const t = Date.now();
const atlas = await new Workspace(dir, {}, { live: false }).atlas();
const ms = Date.now() - t;
const objects = atlas.nodes.map((n, i) => [n, i]).filter(([n]) => n.kind === "object");
console.log("sample node", JSON.stringify(objects[0][0]).slice(0, 400));
const key = (n) => `${String(n.type ?? n.objectType).toLowerCase()} ${n.label.toLowerCase()}`;
const byIndex = new Map(objects.map(([n, i]) => [i, n]));
const ours = new Map();
const kinds = {}; let outside = 0;
for (const [from, to, relation] of atlas.edges) {
  const a = byIndex.get(from), b = byIndex.get(to);
  if (!a || !b || a === b) continue;
  const k = `${key(a)} -> ${key(b)}`;
  ours.set(k, atlas.relations[relation].kind);
}
const ms2 = JSON.parse(readFileSync(file, "utf8"));
const theirs = new Map(ms2.edges.map(([a, b, n]) => [`${a.toLowerCase()} -> ${b.toLowerCase()}`, n]));
const declared = new Set(ms2.objects.map((o) => o.toLowerCase()));
for (const k of [...ours.keys()]) { const [a, b] = k.split(" -> "); if (!declared.has(a) || !declared.has(b)) { ours.delete(k); outside++; } }
const onlyOurs = [...ours.keys()].filter((k) => !theirs.has(k)), onlyTheirs = [...theirs.keys()].filter((k) => !ours.has(k));
for (const k of onlyOurs) kinds[ours.get(k)] = (kinds[ours.get(k)] ?? 0) + 1;
console.log({ atlasMs: ms, atlasObjects: objects.length, compilerObjects: ms2.objects.length, ours: ours.size, theirs: theirs.size, both: ours.size - onlyOurs.length, onlyOurs: onlyOurs.length, onlyTheirs: onlyTheirs.length, onlyOursByRelation: kinds, oursToOutsideSource: outside });
const pick = (list) => list.filter((_, i) => i % Math.ceil(list.length / 12) === 0);
console.log("only BC Atlas:", pick(onlyOurs).map((k) => `${k} [${ours.get(k)}]`));
const w = new Map(ms2.edges.map(([a, b, n, at]) => [`${a.toLowerCase()} -> ${b.toLowerCase()}`, at])); const by = {}; for (const k of onlyTheirs) { const [kind, sym] = w.get(k).split("|"); const g = `${kind} (${sym})`; (by[g] ??= []).push(w.get(k).split("|").slice(2).join("  ")); } for (const [g, l] of Object.entries(by).sort((a, b) => b[1].length - a[1].length)) console.log(l.length, g, "\n    ", l[0].slice(0, 150), "\n    ", (l[1] ?? "").slice(0, 150));
