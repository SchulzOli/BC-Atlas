// Writes the documentation catalog in one or more formats.
import fs from "node:fs/promises";
import path from "node:path";
import { loadCaptionIndex } from "./captions.js";
import { SUPPORTED_PHRASE_LANGUAGES } from "./phrases.js";
import { layoutProcess, scenarioProcess, useCaseProcess } from "./process.js";
import { renderHtml } from "./render/html.js";
import { renderGuide, renderIndex, renderJourney, renderRunbook, renderUseCase } from "./render/markdown.js";
import { renderProcessSvg } from "./render/process-svg.js";
import { buildCatalog, linkMapScene } from "./task.js";
import { sceneToSvg } from "../diagram/index.js";

/** The formats of the user guides. */
export const EXPORT_FORMATS = Object.freeze(["markdown", "html"]);

export function parseFormats(value) {
  const formats = (Array.isArray(value) ? value : [value ?? "markdown"])
    .flatMap((item) => String(item).split(","))
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  const invalid = formats.filter((format) => !EXPORT_FORMATS.includes(format));
  if (invalid.length) throw new Error(`unsupported export format: ${invalid.join(", ")} (use ${EXPORT_FORMATS.join(", ")})`);
  return [...new Set(formats.length ? formats : ["markdown"])];
}

async function renderLinkMapSvg(catalog) {
  const scene = linkMapScene(catalog);
  return scene ? sceneToSvg(scene) : undefined;
}

/**
 * The pages of the system each guide uses: the page objects of its steps, as
 * links from the folder of the guides. `objectPages` is the page of every
 * object ({ type, id, name, page }), `pagesFrom` the way from the guides to them.
 */
function linkPages(catalog, { objectPages, pagesFrom = "../" }) {
  if (!Array.isArray(objectPages)) return;
  const key = (name) => String(name).toLowerCase().replace(/[^a-z0-9]+/gu, "");
  const pages = new Map(objectPages.filter(({ type }) => type === "page").map((object) => [key(object.name), object]));
  for (const task of catalog.tasks) {
    const used = [...new Set(task.pages)].map((name) => pages.get(key(name))).filter(Boolean);
    task.system = used.map((object) => ({
      title: `${object.type} ${object.id ? `${object.id} ` : ""}${object.name}`,
      href: `${pagesFrom}${object.page}`
    }));
  }
}

async function prepareCatalog(corpus, options) {
  if (corpus.diagnostics.some(({ severity }) => severity === "error")) {
    throw new Error("the documentation tags of the UI tests have errors; run bca docs --check for details");
  }
  const language = options.language ?? "en-US";
  const warnings = [];
  const base = language.toLowerCase().split(/[-_]/u)[0];
  if (!SUPPORTED_PHRASE_LANGUAGES.includes(base)) {
    warnings.push(`no built-in wording for ${language}; instructions use English, captions use the ${language} translation when available`);
  }

  let captions;
  if (options.appRoot) {
    captions = await loadCaptionIndex(options.appRoot, { language: options.language, parseCache: options.parseCache });
    // English is the usual source language of AL captions; it needs no XLIFF.
    if (options.language && !captions.translationFile && !/^en\b/iu.test(options.language)) {
      warnings.push(`no ${options.language} XLIFF file found under ${options.appRoot}; using the captions from the AL source`);
    }
  }
  const catalog = buildCatalog(corpus, {
    language,
    captions,
    title: options.title ?? (captions?.appName ? `${captions.appName}` : undefined)
  });
  linkPages(catalog, options);
  // Every scenario gets a BPMN-style flow of its clicks; every use case and
  // every end-to-end journey a process with one lane per permission set.
  const named = catalog.useCases.filter(({ feature }) => feature);
  const processes = new Map([
    ...named.map((useCase) => [useCase.id, useCaseProcess(useCase, catalog)]),
    ...catalog.journeys.map((journey) => [journey.id, useCaseProcess({ ...journey, main: journey.tasks, alternatives: [] }, catalog)])
  ]);
  return { catalog, warnings, named, processes };
}

function renderHtmlPage({ catalog, processes }, linkMapSvg) {
  const flows = new Map(catalog.tasks.map((task) => [task.id, renderProcessSvg(layoutProcess(scenarioProcess(task)))]));
  const processSvgs = new Map([...processes].map(([id, process]) => [id, renderProcessSvg(layoutProcess(process), {
    linkFor: (node) => (node.task ? `#${node.task.id}` : undefined)
  })]));
  return renderHtml(catalog, { linkMapSvg, flows, processes: processSvgs });
}

/** The documentation as one self-contained HTML page, without writing files. */
export async function documentationHtml(corpus, options = {}) {
  const prepared = await prepareCatalog(corpus, options);
  return renderHtmlPage(prepared, await renderLinkMapSvg(prepared.catalog));
}

/**
 * The user guides as files, without writing them.
 * @param options { formats, language, appRoot, title, objectPages, pagesFrom }
 * @returns { files: Map<name, content>, catalog, warnings }
 */
export async function renderGuides(corpus, options = {}) {
  const formats = parseFormats(options.formats);
  const prepared = await prepareCatalog(corpus, options);
  const { catalog, warnings, named, processes } = prepared;
  const files = new Map();
  const linkMapSvg = await renderLinkMapSvg(catalog);
  if (formats.includes("markdown")) {
    for (const task of catalog.tasks) {
      files.set(`diagrams/${task.id}.svg`, renderProcessSvg(layoutProcess(scenarioProcess(task))));
      files.set(`${task.id}.md`, renderGuide(task, { flowImage: `diagrams/${task.id}.svg` }));
    }
    for (const useCase of named) {
      files.set(`diagrams/${useCase.id}.svg`, renderProcessSvg(layoutProcess(processes.get(useCase.id))));
      files.set(`${useCase.id}.md`, renderUseCase(useCase, catalog, { processImage: `diagrams/${useCase.id}.svg` }));
    }
    for (const item of catalog.journeys) {
      files.set(`diagrams/${item.id}.svg`, renderProcessSvg(layoutProcess(processes.get(item.id))));
      files.set(`${item.id}.md`, renderJourney(item, catalog, { processImage: `diagrams/${item.id}.svg` }));
    }
    if (catalog.runbook.length) files.set("runbook.md", renderRunbook(catalog));
    if (linkMapSvg) files.set("link-map.svg", linkMapSvg);
    files.set("index.md", renderIndex(catalog, { linkMapImage: linkMapSvg ? "link-map.svg" : undefined }));
  }
  if (formats.includes("html")) files.set("index.html", renderHtmlPage(prepared, linkMapSvg));
  return { files, catalog, warnings };
}

/**
 * Writes the user guides into a folder.
 * @param options those of renderGuides, and outputDirectory
 * @returns { files, catalog, warnings }: the paths written
 */
export async function exportDocumentation(corpus, options = {}) {
  const rendered = await renderGuides(corpus, options);
  const directory = path.resolve(options.outputDirectory ?? "docs/atlas/guides");
  const files = [];
  for (const [name, content] of rendered.files) {
    const file = path.join(directory, name);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, content);
    files.push(file);
  }
  return { files, catalog: rendered.catalog, warnings: rendered.warnings };
}
