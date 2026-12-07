// `bca export`: the BC Atlas view as one offline HTML file to share, or the
// model as an ArchiMate Model Exchange File for an ArchiMate tool.
import { watch as fsWatch } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { renderSnapshotHtml } from "../app/snapshot.js";
import { Workspace } from "../app/workspace.js";
import { displayPath } from "../output.js";
import { positiveInteger } from "../project.js";
import { UsageError } from "../cli/errors.js";
import { loadConfig } from "../config.js";
import { VIEWS } from "../app/atlas.js";
import { renderExchange } from "../archimate-exchange.js";
import { unreadNotice } from "./view.js";

/**
 * Where the file opens: a part of the map (a level, a viewpoint, or a status),
 * a story (a journey of the user guides is one), or a user guide, by its id;
 * as the address of the view.
 */
export function startOf(atlas, what) {
  const id = String(what).trim();
  const offered = (view) => atlas.levels.some((level) => level.id === view.level)
    && (!view.viewpoint || atlas.viewpoints.some((viewpoint) => viewpoint.id === view.viewpoint))
    && (!view.status || atlas.statuses.some((status) => status.id === view.status));
  const views = VIEWS.filter(({ view }) => offered(view));
  const named = views.find((candidate) => candidate.id === id);
  if (named) return new URLSearchParams(named.view).toString();
  if (atlas.stories.some((story) => story.id === id)) return `story=${encodeURIComponent(id)}`;
  const guide = atlas.nodes.find((node) => node.kind === "guide" && (node.document === id || node.id === id));
  if (guide) return new URLSearchParams({ level: "objects", viewpoint: "usage", sel: guide.id }).toString();
  const known = [
    ...views.map((view) => view.id),
    ...atlas.stories.map((story) => story.id),
    ...atlas.nodes.filter((node) => node.kind === "guide").map((node) => node.document)
  ];
  throw new UsageError(`--open ${id} is no part of the map, story, or user guide of this project; use one of: ${[...new Set(known)].join(", ")}`);
}

export const EXPORT_FORMATS = Object.freeze(["html", "archimate"]);
const DEFAULT_FILES = { html: "bc-atlas.html", archimate: "bc-atlas.archimate.xml" };

/**
 * Writes the view as one offline HTML file, or the model as an ArchiMate Model Exchange File
 * (--format archimate); returns the files written.
 */
export async function writeExport(input, values = {}, { log = () => {} } = {}) {
  if (values.output === "-") throw new UsageError("bca export writes a file; -o - is not supported. For text on stdout, use bca view");
  const settings = (await loadConfig(path.resolve(values.projectRoot ?? input), values.config)).values.export ?? {};
  // The format: --format, or what the name of the file says; without both, every format export.formats of .bca.json names.
  const formats = values.format ? [values.format] : values.output ? [/\.(xml|archimate)$/iu.test(values.output) ? "archimate" : "html"] : settings.formats ?? ["html"];
  for (const format of formats) if (!EXPORT_FORMATS.includes(format)) throw new UsageError(`--format must be one of: ${EXPORT_FORMATS.join(", ")} (received "${format}")`);
  if (values.open && !formats.includes("html")) throw new UsageError("--open says where the HTML file opens; an ArchiMate file has no such place");
  const workspace = new Workspace(input, values, { live: false, task: "export" });
  const written = [];
  for (const format of formats) written.push(...await writeFormat(input, values, { log, workspace, format, folder: values.output ? undefined : settings.outputDir }));
  return written;
}

async function writeFormat(input, values, { log, workspace, format, folder }) {
  // Where the file goes: --output, or the folder export.outputDir of .bca.json names, or here.
  const output = path.resolve(values.output ?? (folder ? path.join(path.resolve(values.projectRoot ?? input), folder, DEFAULT_FILES[format]) : DEFAULT_FILES[format]));
  if (format === "archimate") {
    const atlas = await workspace.atlas();
    // With what is inside every object of the project: the procedures, triggers, and events.
    const inside = {};
    for (const node of atlas.nodes) {
      if (node.kind !== "object" || node.external) continue;
      const within = await workspace.inside(node.id).catch(() => undefined);
      if (within?.nodes.length) inside[node.id] = within;
    }
    const model = renderExchange(atlas, { title: values.title ?? atlas.title, inside });
    await fs.mkdir(path.dirname(output), { recursive: true });
    await fs.writeFile(output, model.xml);
    log(`${values.title ?? atlas.title}: ${model.elements} element(s), ${model.relationships} relationship(s)${model.associations ? `; ${model.associations} of them an Association, because ArchiMate has no other relationship between the two elements` : ""}.`);
    return [output];
  }
  // The file opens on Start, the dashboard of the project, unless --open names a view.
  const start = values.open ? startOf(await workspace.atlas(), values.open) : "area=start";
  const { html, snapshot } = await renderSnapshotHtml(workspace, { log, title: values.title, start });
  await fs.mkdir(path.dirname(output), { recursive: true });
  await fs.writeFile(output, html);
  const { title, summary } = snapshot.atlas;
  log(`${title}: ${summary.objects} object(s), health ${summary.health.passed ? "passed" : "failed"}.`);
  if (snapshot.atlas.unread?.length) log(unreadNotice(snapshot.atlas.unread));
  return [output];
}

async function watchExport(input, values, build) {
  const debounce = positiveInteger(values.debounce, "debounce", 250);
  let timer;
  let building = false;
  let pending = false;
  const rebuild = async () => {
    if (building) {
      pending = true;
      return;
    }
    building = true;
    try {
      await build();
    } catch (error) {
      console.error(`bca: rebuild failed: ${error.message}`);
    } finally {
      building = false;
      if (pending) {
        pending = false;
        void rebuild();
      }
    }
  };
  const root = path.resolve(values.projectRoot ?? input);
  const watcher = fsWatch(root, { recursive: true }, (_event, filename) => {
    if (filename) {
      const name = path.basename(filename);
      if (!filename.toLowerCase().endsWith(".al") && name !== "app.json" && name !== ".bca.json") return;
    }
    clearTimeout(timer);
    timer = setTimeout(rebuild, debounce);
  });
  watcher.on("error", (error) => console.error(`bca: watcher error: ${error.message}`));
  const stop = () => {
    watcher.close();
    clearTimeout(timer);
    process.exit(0);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  console.log(`Watching ${displayPath(root)} for AL changes. Press Ctrl+C to stop.`);
}

export async function exportCommand(input, values) {
  const log = (message) => console.log(message);
  const build = async () => {
    const files = await writeExport(input, values, { log });
    for (const file of files) log(`Wrote ${displayPath(file)}`);
  };
  await build();
  if (values.watch) await watchExport(input, values, build);
}
