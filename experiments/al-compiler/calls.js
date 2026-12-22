// The calls and field assignments of the compiler (extract with a fourth
// argument) against those the flows and the data model of the pages read:
// node calls.js <app folder> calls.json
import { readFileSync } from "node:fs";
import { analyze } from "../../src/analyzer.js";
import { resolveModel } from "../../src/resolver.js";
import { codeIndex } from "../../src/knowledge/code-index.js";
import { fieldWriters } from "../../src/knowledge/data-model.js";

const [folder, file] = process.argv.slice(2);
const index = codeIndex(resolveModel(await analyze(folder)));
const key = (at, object, name) => `${at} ${object.type} ${object.name}.${name}`.toLowerCase();
const calls = new Set();
const fields = new Set();
const writersOf = fieldWriters(index);
for (const object of index.own) {
  for (const { procedure } of index.routines(object)) {
    for (const call of procedure.calls ?? []) {
      const { record, object: owner } = index.reached(object, procedure, call);
      if (record) calls.add(key(`${call.location.file}:${call.location.line}`, owner, record.procedure.name));
    }
  }
  if (object.type !== "table") continue;
  for (const { name } of [object, ...index.to(object, "extends").map((edge) => index.byKey.get(edge.from))].flatMap((part) => part.fields ?? [])) {
    for (const { object: by, how, line } of writersOf(object, name).code) if (how === "sets") fields.add(key(`${by.file}:${line}`, object, name));
  }
}
const theirs = JSON.parse(readFileSync(file, "utf8"));
const compare = (kind, ours) => {
  const all = new Set(theirs.filter(([what]) => what === kind).map(([, at, object, name]) => `${at} ${object}.${name}`.toLowerCase()));
  const only = (a, b) => [...a].filter((item) => !b.has(item));
  const [missed, extra] = [only(all, ours), only(ours, all)];
  console.log(kind, { compiler: all.size, atlas: ours.size, both: all.size - missed.length, onlyCompiler: missed.length, onlyAtlas: extra.length });
  for (const [who, list] of [["only the compiler", missed], ["only BC Atlas", extra]]) console.log(`  ${who}:`, list.filter((_, at) => at % Math.ceil(list.length / 8) === 0));
};
compare("call", calls);
compare("field", fields);
