// `bca docs`: the one documentation of a project, from its code and its UI
// tests, kept in sync with the source.
//
//   docs/atlas/
//     README.md, architecture.md, findings.md, apps/, namespaces/, objects/, views/, stories/, ...
//     guides/     the user guides from the documented AL UI tests (src/docs)
//
// The pages of the system (src/app/layers.js) and the guides link to each other.
// In sync means: a run changes only the files whose content changed and
// removes the ones it wrote before and no longer writes. --check changes
// nothing and fails when a run would change something.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { buildLayers } from "../app/layers.js";
import { DEFAULT_OUTPUT, loadLayersProfile } from "../app/layers-profile.js";
import { Workspace } from "../app/workspace.js";
import { CheckFailedError, UsageError } from "../cli/errors.js";
import { feeds, loadConfig } from "../config.js";
import { EXPORT_FORMATS, renderGuides } from "../docs/export.js";
import { scenarioSummary } from "../docs/model.js";
import { displayPath } from "../output.js";

const DOCS_DEFAULTS = Object.freeze({ outputDir: DEFAULT_OUTPUT, pictures: "auto" });
/** The folder of the user guides, in the folder of the documentation. */
export const GUIDES_FOLDER = "guides";
const DOCS_PICTURES = Object.freeze(["auto", "all", "none"]);

const digest = (content) => createHash("sha256").update(content).digest("hex");
const readJson = async (file) => JSON.parse(await fs.readFile(file, "utf8"));

/**
 * Brings a folder in line with the files it should hold.
 * @param files Map<relative path, content>
 * @param previous the files a run before wrote there (layers.json), so what is no longer written can go
 * @returns { written, removed, unchanged }: relative paths; with check nothing is touched
 */
async function syncFolder(directory, files, previous = [], { check = false } = {}) {
  const result = { written: [], removed: [], unchanged: [] };
  // Many small files: several at a time, and each folder is made once.
  const folders = new Map();
  const folder = (target) => {
    const name = path.dirname(target);
    if (!folders.has(name)) folders.set(name, fs.mkdir(name, { recursive: true }));
    return folders.get(name);
  };
  const same = new Map();
  const entries = [...files];
  let next = 0;
  const work = async () => {
    while (next < entries.length) {
      const [file, content] = entries[next++];
      const target = path.join(directory, file);
      const existing = await fs.readFile(target).catch(() => undefined);
      const wanted = Buffer.isBuffer(content) ? content : Buffer.from(content);
      same.set(file, Boolean(existing?.equals(wanted)));
      if (same.get(file) || check) continue;
      await folder(target);
      await fs.writeFile(target, wanted);
    }
  };
  await Promise.all(Array.from({ length: Math.min(16, entries.length) }, work));
  // In the order of the files, whatever order they were written in.
  for (const [file] of files) (same.get(file) ? result.unchanged : result.written).push(file);
  for (const file of previous) {
    // Only what this command wrote itself, and never anything outside the folder.
    if (files.has(file) || path.isAbsolute(file) || file.split(/[\\/]/u).includes("..")) continue;
    const target = path.join(directory, file);
    if (!(await fs.stat(target).catch(() => undefined))) continue;
    result.removed.push(file);
    if (!check) await fs.rm(target, { force: true });
  }
  if (!check) {
    // Folders that became empty go too.
    for (const folder of [...new Set(result.removed.map((file) => path.dirname(file)))].sort((a, b) => b.length - a.length)) {
      if (folder !== ".") await fs.rmdir(path.join(directory, folder)).catch(() => {});
    }
  }
  return result;
}

const portable = (file) => file.replaceAll("\\", "/");

/** What is wrong with the tags of the UI tests: errors, and with strict also warnings. */
const serious = (corpus, strict) => (corpus?.diagnostics ?? []).filter(({ severity }) => severity === "error" || (strict && severity === "warning"));

/**
 * Writes the documentation of a project, or checks it.
 * @param input the project
 * @param values { output, check, pictures, profile, formats, language, strict, config, ... } and the analysis options;
 *   profile names a documentation profile of docs.profiles in .bca.json (src/app/layers-profile.js)
 * @returns { output, check, inSync, changed, diagnostics, guides, current: { written, removed, unchanged, manifest, atlas, files, fixed }, profile? }
 */
export async function syncDocs(input, values = {}) {
  const root = path.resolve(values.projectRoot ?? input ?? ".");
  // The settings of the documentation: `docs` in .bca.json. Settings that are not valid write nothing.
  const { formats: configuredFormats, ...configured } = (await loadConfig(root, values.config)).values.docs ?? {};
  const profile = await loadLayersProfile(root, configured, values.profile);
  const settings = { ...DOCS_DEFAULTS, ...Object.fromEntries(Object.keys(DOCS_DEFAULTS).filter((key) => profile[key] !== undefined).map((key) => [key, profile[key]])) };
  const pictures = values.pictures ?? settings.pictures;
  if (!DOCS_PICTURES.includes(pictures)) throw new UsageError(`--pictures must be one of: ${DOCS_PICTURES.join(", ")}`);
  const formats = [values.formats ?? configuredFormats ?? ["markdown"]].flat().flatMap((item) => String(item).split(",")).map((item) => item.trim()).filter(Boolean);
  const unknown = formats.filter((format) => !EXPORT_FORMATS.includes(format));
  if (unknown.length) throw new UsageError(`--formats must be of: ${EXPORT_FORMATS.join(", ")}; not ${unknown.join(", ")}`);
  const output = values.output ? path.resolve(values.output) : path.resolve(root, settings.outputDir);
  const check = Boolean(values.check);
  const { output: _output, format: _format, profile: _profile, check: _check, pictures: _pictures, formats: _formats, language: _language, list: _list, ...analysis } = values;
  // A folder holds the pages of one profile: a run removes what the run before wrote and this one does not.
  const previous = await readJson(path.join(output, "layers.json")).catch(() => undefined);
  const known = typeof previous?.schema === "string" && previous.schema.startsWith("bc-atlas.layers/");
  if (known && (previous.profile ?? "") !== (profile.name ?? "")) {
    const said = (name) => (name ? `the profile ${name}` : "the settings without a profile");
    throw new UsageError(`${displayPath(output)} holds the pages of ${said(previous.profile)}; a run with ${said(profile.name)} would replace them. Give each profile a folder of its own (outputDir), or delete ${displayPath(path.join(output, "layers.json"))} to give this folder to ${said(profile.name)}`);
  }
  const workspace = new Workspace(root, analysis, { live: false, task: "docs" });
  // The user guides: from the documented UI tests, when that source feeds the documentation.
  const { options } = await workspace.model();
  const found = feeds(options.sources?.uiTests, "docs") ? await workspace.guideCorpus(options) : undefined;
  const corpus = found?.corpus.scenarios.length ? found.corpus : undefined;
  const diagnostics = serious(found?.corpus, values.strict);
  // Tags that are not valid write nothing: a guide of half a scenario helps no one.
  if (diagnostics.some(({ severity }) => severity === "error") && !check) {
    throw new CheckFailedError(`${diagnostics.map(({ severity, code, message }) => `${severity}: ${code}: ${message}`).join("\n")}\n${diagnostics.length} diagnostic(s) in the documentation tags of the UI tests; nothing was written`);
  }
  const writesGuides = corpus && !diagnostics.some(({ severity }) => severity === "error");
  const guideLink = (id, from) => (writesGuides && formats.includes("markdown") && corpus.byId.has(id)
    ? portable(path.relative(path.dirname(from), path.join(GUIDES_FOLDER, `${id}.md`))) : undefined);
  const guidesIndex = writesGuides ? `${GUIDES_FOLDER}/index.${formats.includes("markdown") ? "md" : "html"}` : undefined;
  const warnings = [];
  const addFiles = async ({ objects }) => {
    if (!writesGuides) return [];
    const guides = await renderGuides(corpus, { formats, language: values.language, appRoot: root, title: options.title, objectPages: objects, pagesFrom: "../", parseCache: await workspace.parseCache() });
    warnings.push(...guides.warnings);
    return [...guides.files].map(([name, content]) => [`${GUIDES_FOLDER}/${name}`, content]);
  };
  const built = await buildLayers(workspace, { pictures, profile, output, guideLink, guidesIndex, addFiles });
  const current = { ...(await syncFolder(output, built.files, known ? previous.files : [], { check })), manifest: built.manifest, atlas: built.atlas, files: built.files.size, fixed: built.fixed };
  const changed = [...current.written, ...current.removed];
  return {
    output, check, inSync: check ? !changed.length : true, changed, current, profile: profile.name, diagnostics, warnings,
    guides: { tests: found?.path, scenarios: corpus?.scenarios.length ?? 0, undocumented: found?.corpus.undocumented.length ?? 0, written: Boolean(writesGuides) }
  };
}

/** What to say when a project has no AL UI test to write a guide from. */
export const noUiTests = (root) => `No AL UI tests in ${root}: a user guide is written from a test codeunit that drives pages (a TestPage). Add one, or name its folder as sources.uiTests.path in .bca.json`;

/** The documented UI tests of a project, and the ones without documentation. */
async function listScenarios(input, values) {
  const root = path.resolve(values.projectRoot ?? input ?? ".");
  const { list: _list, output: _output, check: _check, ...analysis } = values;
  const workspace = new Workspace(root, analysis, { live: false, task: "docs" });
  const { options } = await workspace.model();
  const found = await workspace.guideCorpus(options);
  if (!found) return void console.log(noUiTests(root));
  const { corpus } = found;
  const file = (scenario) => portable(path.relative(corpus.root, scenario.path)) || path.basename(scenario.path);
  if (!corpus.scenarios.length) console.log(`No documented UI tests in ${found.path}: a user guide is written from a UI test with a [SCENARIO] tag. Run \`bca docs tag\` to draft the tags.`);
  for (const scenario of corpus.scenarios) {
    const item = scenarioSummary(scenario);
    console.log(`${item.id}\t${item.title}\t${file(scenario)}#${item.procedure}`);
    for (const diagnostic of corpus.diagnostics.filter(({ documentId }) => documentId === item.id)) console.log(`  ${diagnostic.severity}: ${diagnostic.code}: ${diagnostic.message}`);
  }
  if (corpus.undocumented.length) {
    console.error(`${corpus.undocumented.length} UI test(s) have no [SCENARIO]; \`bca docs tag\` drafts their tags:`);
    for (const { path: test, procedure } of corpus.undocumented) console.error(`  ${portable(path.relative(corpus.root, test)) || path.basename(test)}#${procedure}`);
  }
  if (corpus.skipped.length) console.error(`${corpus.skipped.length} [SCENARIO] test(s) without UI steps are not documented.`);
  return undefined;
}

export async function docsCommand(input, values) {
  if (values.list) return listScenarios(input, values);
  const result = await syncDocs(input, values).catch((error) => {
    // A check that fails ends quietly (exit code 1): say here why nothing was written.
    if (error instanceof CheckFailedError) console.error(error.message);
    throw error;
  });
  const { output, check, current, guides, diagnostics } = result;
  const counts = current.manifest.counts;
  const lines = [`${current.manifest.title}: ${counts.objects} object(s) in ${counts.apps} app(s), ${counts.namespaces} namespace(s)${guides.scenarios ? `, ${guides.scenarios} user guide(s)` : ""}; ${current.files} file(s) in ${displayPath(output)}`];
  for (const warning of result.warnings) lines.push(`warning: ${warning}`);
  for (const { severity, code, message } of diagnostics) lines.push(`${severity}: ${code}: ${message}`);
  lines.push(check
    ? (current.written.length || current.removed.length ? `Not in sync: ${current.written.length} file(s) differ, ${current.removed.length} to remove` : "In sync with the source.")
    : `${current.written.length} written, ${current.removed.length} removed, ${current.unchanged.length} unchanged`);
  for (const file of [...current.written.slice(0, 12).map((name) => `  ${check ? "differs" : "wrote"} ${name}`), ...current.removed.slice(0, 6).map((name) => `  ${check ? "to remove" : "removed"} ${name}`)]) lines.push(file);
  if (current.written.length > 12) lines.push(`  and ${current.written.length - 12} more`);
  if (guides.undocumented) lines.push(`${guides.undocumented} UI test(s) have no [SCENARIO] and no guide; \`bca docs tag\` drafts their tags.`);
  if (!check) {
    if (current.fixed.readme) lines.push("", `Start with ${displayPath(path.join(output, current.fixed.readme))}: how it works, how it is connected, and the way down to every object.`);
    lines.push("Keep it in sync: `bca docs --check` fails when the documentation differs from the source (a pipeline step).");
  }
  console.error(lines.join("\n"));
  if (check && (!result.inSync || diagnostics.length)) process.exitCode = 1;
  return undefined;
}
