#!/usr/bin/env node
// How well BC Atlas reads a real project: Microsoft's BCApps (System
// Application, Business Foundation, and the Test Framework at a pinned
// commit; the CI job `bcapps` fetches it). Usage:
//
//   node scripts/bcapps.js <BCApps src folder> [--json <file>]
//     [--min-resolved 0.75] [--min-guides 69]
//
// It measures three things and fails (exit code 1) below their floors:
//
// - Resolution: the share of references BC Atlas resolves. What it does not
//   resolve is named by kind and target; a reference to an object that IS in
//   the source and stays unresolved is a miss, and one miss fails.
// - Guides: how many UI tests (tests that drive a TestPage) become a user
//   guide, and that the guides of the whole corpus can be generated.
//
// - ArchiMate: every node of the graph is an ArchiMate element and every
//   relation an ArchiMate relationship (src/archimate.js); one without fails.
//
// - Start: the exported file opens on Start, and every number on it leads to
//   the nodes or the findings behind it; one that leads nowhere fails.
//
// - Metrics: every namespace has the same numbers (incoming and outgoing
//   coupling, instability, cohesion, propagation), so two of them compare;
//   the two with the most objects are shown side by side.
//
// Raise a floor when BC Atlas gets better, so it does not slip back.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { loadProject } from "../src/project.js";
import { loadCorpus } from "../src/docs/model.js";
import { exportDocumentation } from "../src/docs/export.js";
import { Workspace } from "../src/app/workspace.js";
import { writeExport } from "../src/commands/export.js";
import "../src/app/ui/scene.js";
import { ACCESS_TYPES, ELEMENTS, RELATIONSHIPS } from "../src/archimate.js";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    json: { type: "string" },
    "min-resolved": { type: "string", default: "0.75" },
    "min-guides": { type: "string", default: "69" }
  }
});
const root = path.resolve(positionals[0] ?? ".");
const percent = (share) => `${(share * 100).toFixed(1)} %`;
const top = (counts, most = 10) => Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, most);

// ------------------------------------------------------------ resolution
let started = performance.now();
// In a block of its own: the model is let go before the next reading of the project.
const byTarget = {};
let resolution;
{
  const { model } = await loadProject(root);
  const references = model.edges.filter(({ wildcard }) => !wildcard);
  const unresolved = references.filter(({ to }) => !to);
  const own = new Set(model.objects.filter(({ externalSymbol }) => !externalSymbol).map(({ type, name }) => `${type}:${name}`.toLowerCase()));
  const misses = unresolved.filter(({ unresolved: target }) => target && own.has(`${target.type}:${target.name}`.toLowerCase()));
  const byType = {};
  for (const { unresolved: target } of unresolved) {
    byType[target?.type ?? "unknown"] = (byType[target?.type ?? "unknown"] ?? 0) + 1;
    const name = target ? `${target.type} ${target.name}` : "unknown";
    byTarget[name] = (byTarget[name] ?? 0) + 1;
  }
  resolution = {
    ms: Math.round(performance.now() - started),
    objects: model.objects.filter(({ externalSymbol }) => !externalSymbol).length,
    references: references.length,
    resolved: references.length - unresolved.length,
    share: (references.length - unresolved.length) / references.length,
    unresolvedByType: Object.fromEntries(top(byType, 20)),
    unresolvedTargets: Object.fromEntries(top(byTarget, 15)),
    misses: misses.map(({ kind, unresolved: target, location }) => ({ kind, target, file: location?.file, line: location?.line }))
  };
}
// One reading of the project for everything the map shows.
let shared = new Workspace(root, {}, { live: false });


// ---------------------------------------------------------------- guides
started = performance.now();
const corpus = await loadCorpus(root);
const output = mkdtempSync(path.join(os.tmpdir(), "bca-bcapps-"));
let generated;
try {
  generated = (await exportDocumentation(corpus, { outputDirectory: output, formats: "markdown", appRoot: root })).files.length;
} catch (error) {
  generated = error.message;
} finally {
  rmSync(output, { recursive: true, force: true });
}
const uiTests = corpus.scenarios.length + corpus.undocumented.length;
const guides = {
  ms: Math.round(performance.now() - started),
  uiTests,
  guides: corpus.scenarios.length,
  share: uiTests ? corpus.scenarios.length / uiTests : 0,
  undocumented: corpus.undocumented.length,
  // A [SCENARIO] on a test that drives no page documents nothing a user does.
  withoutUiSteps: corpus.skipped.length,
  diagnostics: corpus.diagnostics.map(({ code, message }) => `${code}: ${message}`),
  generated
};

// -------------------------------------------------------------- archimate
started = performance.now();
const archimate = { ms: 0, nodes: 0, relations: 0, elements: {}, relationships: {}, unnamed: [] };
try {
  const atlas = await shared.atlas();
  archimate.nodes = atlas.nodes.length;
  archimate.relations = atlas.relations.length;
  for (const node of atlas.nodes) {
    if (ELEMENTS[node.element]) archimate.elements[node.element] = (archimate.elements[node.element] ?? 0) + 1;
    else archimate.unnamed.push(`node ${node.id}`);
  }
  for (const relation of atlas.relations) {
    const named = RELATIONSHIPS.includes(relation.relationship) && (relation.relationship === "Access") === ACCESS_TYPES.includes(relation.access);
    if (named) archimate.relationships[relation.kind] = [relation.relationship, relation.access].filter(Boolean).join(" ");
    else archimate.unnamed.push(`relation ${relation.kind}`);
  }
} catch (error) {
  archimate.unnamed.push(error.message);
}
archimate.ms = Math.round(performance.now() - started);

// ------------------------------------------------------------------ start
started = performance.now();
const start = { ms: 0, opensOn: "", tiles: [], numbers: 0, nowhere: [] };
const exported = mkdtempSync(path.join(os.tmpdir(), "bca-bcapps-"));
try {
  const file = path.join(exported, "bc-atlas.html");
  await writeExport(root, { output: file });
  start.opensOn = /"start":"area=(\w+)"/u.exec(readFileSync(file, "utf8"))?.[1] ?? "map";
  const S = globalThis.BCA_SCENE;
  const atlas = await shared.atlas();
  const found = S.index(atlas);
  const tiles = S.dashboard(atlas, found);
  start.tiles = tiles.map(({ tile }) => tile);
  // Every { count, go } of the tiles: what it leads to has nodes, or steps that tell its findings.
  const walk = (tile, value) => {
    if (Array.isArray(value)) return value.forEach((item) => walk(tile, item));
    if (!value || typeof value !== "object") return undefined;
    const count = value.count ?? value.nodes;
    if (typeof count === "number" && count > 0) {
      start.numbers++;
      const { go } = value;
      const behind = !go ? 0 : go.area === "setup" ? 1 : go.story ? atlas.stories.find(({ id }) => id === go.story)?.steps.length ?? 0 : S.scene(atlas, found, { ...S.DEFAULTS, ...go }).entries.length;
      if (!behind) start.nowhere.push(`${tile} ${value.id ?? value.title}: ${count}`);
    }
    return Object.entries(value).forEach(([key, item]) => key !== "go" && walk(tile, item));
  };
  for (const tile of tiles) for (const [key, value] of Object.entries(tile)) if (key !== "go") walk(tile.tile, value);
} catch (error) {
  start.nowhere.push(error.message);
} finally {
  rmSync(exported, { recursive: true, force: true });
}
start.ms = Math.round(performance.now() - started);

// ---------------------------------------------------------------- metrics
started = performance.now();
const metrics = { ms: 0, modules: 0, incomplete: [], compared: [] };
try {
  const S = globalThis.BCA_SCENE;
  const atlas = await shared.atlas();
  const found = S.index(atlas);
  const numbers = found.metrics();
  const modules = [...numbers.module].map(([at, values]) => ({ name: atlas.nodes[at].label, ...values })).sort((a, b) => b.objects - a.objects || a.name.localeCompare(b.name));
  metrics.modules = modules.length;
  metrics.incomplete = modules.filter((module) => S.HOLDER_METRICS.some(({ key }) => !Number.isFinite(module[key]))).map(({ name }) => name);
  metrics.compared = modules.slice(0, 2).map((module) => ({ name: module.name, objects: module.objects, ...Object.fromEntries(S.HOLDER_METRICS.map(({ key, text }) => [key, text(module[key])])) }));
} catch (error) {
  metrics.incomplete.push(error.message);
}
metrics.ms = Math.round(performance.now() - started);

// ------------------------------------------------------------------ large
// No view draws more nodes than map.maxNodes: on every level, in every viewpoint, by every status.
started = performance.now();
const large = { ms: 0, max: 0, views: 0, most: 0, over: [], stood: 0 };
try {
  const S = globalThis.BCA_SCENE;
  const atlas = await shared.atlas();
  const found = S.index(atlas);
  large.max = atlas.map?.maxNodes ?? S.MAX_NODES;
  for (const level of atlas.levels.filter(({ id }) => id !== "procedures")) {
    for (const viewpoint of atlas.viewpoints) {
      for (const status of ["", ...atlas.statuses.map(({ id }) => id)]) {
        const scene = S.scene(atlas, found, { ...S.DEFAULTS, level: level.id, viewpoint: viewpoint.id, status }, undefined, { max: true });
        large.views++;
        large.most = Math.max(large.most, scene.entries.length);
        if (scene.most) large.stood++;
        if (scene.entries.length > large.max) large.over.push(`${level.id} ${viewpoint.id} ${status}: ${scene.entries.length}`);
      }
    }
  }
} catch (error) {
  large.over.push(error.message);
}
large.ms = Math.round(performance.now() - started);

// ---------------------------------------------------------------- changes
// What a pull request does: a page that a user guide shows changes in the working copy.
// Against HEAD the page is changed and its guides are affected. The file is put back.
started = performance.now();
const changes = { ms: 0, page: "", guides: [], expected: [], counts: {}, skipped: "" };
try {
  // Picked in a function of its own, so the atlas it read is let go before the comparison.
  const pick = async () => {
    const atlas = await shared.atlas();
    const documents = atlas.relations.findIndex(({ kind }) => kind === "documents");
    const shown = atlas.edges.filter(([, to, relation]) => relation === documents && atlas.nodes[to].file && atlas.nodes[to].line);
    if (!shown.length) return undefined;
    const { id, type, label, file, line } = atlas.nodes[shown[0][1]];
    return { id, type, label, file, line, guides: shown.filter(([, to]) => atlas.nodes[to].id === id).map(([from]) => atlas.nodes[from].label).sort((a, b) => a.localeCompare(b)) };
  };
  const page = await pick();
  shared = undefined;
  if (!page) changes.skipped = "no user guide shows a page";
  else {
    changes.page = `${page.type} ${page.label}`;
    changes.expected = page.guides;
    const file = path.resolve(root, page.file);
    const before = readFileSync(file, "utf8");
    try {
      const text = before.split("\n");
      text[page.line - 1] = `${text[page.line - 1].replace(/\r$/u, "")} // changed by scripts/bcapps.js`;
      writeFileSync(file, text.join("\n"));
      const after = await new Workspace(root, { against: "HEAD" }, { live: false }).atlas();
      changes.counts = after.changes.counts;
      changes.changed = after.nodes.find((node) => node.id === page.id)?.change;
      changes.guides = after.changes.guides;
    } finally {
      writeFileSync(file, before);
    }
  }
} catch (error) {
  // Without Git (an archive of the source) there is nothing to compare with.
  if (/in no Git repository/u.test(error.message)) changes.skipped = "the source is not in a Git repository";
  else changes.failed = error.message;
}
changes.ms = Math.round(performance.now() - started);
const affectedGuides = changes.expected.filter((guide) => changes.guides.includes(guide)).length;

// ------------------------------------------------------------- the floors
const minResolved = Number(values["min-resolved"]);
const minGuides = Number(values["min-guides"]);
const failures = [
  ...(resolution.share < minResolved ? [`resolved ${percent(resolution.share)} of the references, below the floor of ${percent(minResolved)}`] : []),
  ...(resolution.misses.length ? [`${resolution.misses.length} reference(s) to objects in the source are not resolved`] : []),
  ...(guides.guides < minGuides ? [`${guides.guides} UI tests became a guide, below the floor of ${minGuides}`] : []),
  ...(guides.diagnostics.length ? [`the documentation corpus has ${guides.diagnostics.length} diagnostic(s)`] : []),
  ...(archimate.unnamed.length || !archimate.nodes ? [`${archimate.unnamed.length} node(s) or relation(s) without an ArchiMate name: ${archimate.unnamed.slice(0, 5).join("; ")}`] : []),
  ...(start.opensOn !== "start" ? [`the exported file opens on ${start.opensOn}, not on Start`] : []),
  ...(start.nowhere.length || !start.numbers ? [`${start.nowhere.length} number(s) of Start lead nowhere: ${start.nowhere.slice(0, 5).join("; ")}`] : []),
  ...(metrics.incomplete.length || metrics.compared.length < 2 ? [`${metrics.incomplete.length} namespace(s) without every number: ${metrics.incomplete.slice(0, 5).join("; ")}`] : []),
  ...(large.over.length || !large.views ? [`${large.over.length} view(s) draw more than ${large.max} nodes: ${large.over.slice(0, 5).join("; ")}`] : []),
  ...(changes.failed ? [`the comparison with Git failed: ${changes.failed}`] : []),
  ...(!changes.skipped && !changes.failed && (changes.changed !== "changed" || affectedGuides < changes.expected.length) ? [`a change of ${changes.page} is ${changes.changed ?? "not seen"} and affects ${affectedGuides} of its ${changes.expected.length} guide(s)`] : []),
  ...(typeof generated === "string" ? [`the guides could not be generated: ${generated}`] : [])
];

const lines = [
  "## BC Atlas on BCApps",
  "",
  "| Measure | Value | Floor |",
  "|---|---:|---:|",
  `| Objects | ${resolution.objects} | |`,
  `| References resolved | ${resolution.resolved} of ${resolution.references} (${percent(resolution.share)}) | ${percent(minResolved)} |`,
  `| References to objects in the source not resolved | ${resolution.misses.length} | 0 |`,
  `| UI tests that become a guide | ${guides.guides} of ${guides.uiTests} (${percent(guides.share)}) | ${minGuides} |`,
  `| UI tests without [SCENARIO] | ${guides.undocumented} | |`,
  `| Corpus diagnostics | ${guides.diagnostics.length} | 0 |`,
  `| Nodes that are an ArchiMate element | ${archimate.nodes - archimate.unnamed.filter((entry) => entry.startsWith("node ")).length} of ${archimate.nodes} | all |`,
  `| Kinds of relation that are an ArchiMate relationship | ${Object.keys(archimate.relationships).length} of ${archimate.relations} | all |`,
  `| Numbers of Start that lead to nodes or findings | ${start.numbers - start.nowhere.length} of ${start.numbers} | all |`,
  `| Namespaces with every number to compare by | ${metrics.modules - metrics.incomplete.length} of ${metrics.modules} | all |`,
  `| Views that draw at most map.maxNodes (${large.max}) nodes; the largest draws ${large.most}, and in ${large.stood} a group stands for its nodes | ${large.views - large.over.length} of ${large.views} | all |`,
  `| Guides affected by a change of the page they show (${changes.skipped || changes.page}) | ${changes.skipped ? "not compared" : `${affectedGuides} of ${changes.expected.length}`} | all |`,
  `| Guides generated | ${typeof generated === "string" ? "failed" : `${generated} files`} | |`,
  "",
  "The two namespaces with the most objects, by the same numbers:",
  "",
  "| Namespace | Objects | Used by | Uses | Instability | Cohesion | Propagation |",
  "|---|---:|---:|---:|---:|---:|---:|",
  ...metrics.compared.map((module) => `| ${module.name} | ${module.objects} | ${module.usedBy} | ${module.uses} | ${module.instability} | ${module.cohesion} | ${module.propagation} |`),
  "",
  "What is not resolved points outside the source (the platform's System app, whose symbols are not in the repository):",
  "",
  ...top(byTarget, 10).map(([target, count]) => `- ${target}: ${count}`),
  "",
  failures.length ? `**Failed:** ${failures.join("; ")}.` : "Every floor holds."
];
console.log(lines.join("\n"));
if (values.json) writeFileSync(values.json, `${JSON.stringify({ commit: process.env.BCAPPS_COMMIT, resolution, guides, archimate, start, metrics, large, changes, failures }, null, 2)}\n`);
if (failures.length) process.exit(1);
