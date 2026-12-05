// `bca view`: the map of the app without a window. Any part of it, story, or
// object of the one graph as text, JSON, CSV, Markdown, SVG, or PNG.
import fs from "node:fs/promises";
import path from "node:path";
import { renderView, VIEW_FORMATS } from "../app/view.js";
import { Workspace } from "../app/workspace.js";
import { UsageError } from "../cli/errors.js";
import { displayPath } from "../output.js";

const EXTENSIONS = { ".json": "json", ".md": "md", ".markdown": "md", ".csv": "csv", ".svg": "svg", ".png": "png", ".txt": "text" };

/**
 * Writes what the view shows for these options.
 * @returns { content, format, output?, state, scene?, atlas }
 */
export async function writeView(input, values = {}) {
  const format = values.format ?? (values.output ? EXTENSIONS[path.extname(values.output).toLowerCase()] : undefined) ?? "text";
  if (!VIEW_FORMATS.includes(format)) throw new UsageError(`--format must be one of: ${VIEW_FORMATS.join(", ")}`);
  if (format === "png" && !values.output) throw new UsageError("a PNG needs --output");
  const workspace = new Workspace(input, values, { live: false });
  const result = await renderView(workspace, { ...values, format });
  let output;
  if (values.output) {
    output = path.resolve(values.output);
    await fs.mkdir(path.dirname(output), { recursive: true });
    await fs.writeFile(output, result.content);
  }
  return { ...result, output };
}

/** What to say when files have a syntax error: the result is what could be read. */
export const unreadNotice = (files) => `${files.length} file(s) with a syntax error (${files.slice(0, 5).join(", ")}${files.length > 5 ? `, and ${files.length - 5} more` : ""}): the result shows what could be read of ${files.length === 1 ? "it" : "them"}. Fix the syntax in the AL editor; bca check names every file.`;

export async function viewCommand(input, values) {
  // The model has one file format, the ArchiMate exchange file; a JSON of our own is not written.
  if ((values.format ?? EXTENSIONS[path.extname(values.output ?? "").toLowerCase()]) === "json") throw new UsageError("bca view writes text, md, csv, svg, png, or link, not json");
  const { content, output, scene, atlas, counts } = await writeView(input, values);
  if (atlas?.unread?.length) console.error(unreadNotice(atlas.unread));
  if (!output) {
    process.stdout.write(content);
    return;
  }
  const what = scene ? `${scene.title}: ${(counts?.nodes ?? scene.entries.length).toLocaleString("en-US")} node(s), ${(counts?.relations ?? scene.edges.length).toLocaleString("en-US")} relation(s)` : atlas.title;
  console.error(`${what}\nWrote ${displayPath(output)}`);
}
