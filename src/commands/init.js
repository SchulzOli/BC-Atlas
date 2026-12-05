// `bca init`: the first .bca.json of a project, or an older one in the
// sections of today.
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { UsageError } from "../cli/errors.js";
import { CONFIG_FILE, migrateConfig, parseConfig, parseWithLines } from "../config.js";
import { displayPath } from "../output.js";

const SCHEMA = "./node_modules/bc-atlas/schemas/bca.schema.json";

/** The name of the app in a folder, or of the folder. */
async function titleOf(root) {
  try {
    const name = JSON.parse((await fs.readFile(path.join(root, "app.json"), "utf8")).replace(/^﻿/u, "")).name;
    if (typeof name === "string" && name.trim()) return name.trim();
  } catch {
    // No app.json here: a workspace of several apps.
  }
  return path.basename(root);
}

/**
 * Writes .bca.json, or says what it would write.
 * @param values { config, dryRun, format }
 * @returns { path, action: "created" | "migrated" | "unchanged", settings }
 */
export async function initConfig(input = ".", values = {}) {
  const root = path.resolve(input);
  const file = values.config ? path.resolve(values.config) : path.join(root, CONFIG_FILE);
  let settings;
  let action;
  if (existsSync(file)) {
    let old;
    try {
      old = parseWithLines((await fs.readFile(file, "utf8")).replace(/^﻿/u, "")).value;
    } catch (error) {
      throw new UsageError(`Invalid JSON in ${displayPath(file)}: ${error.message}`);
    }
    settings = migrateConfig(old);
    action = JSON.stringify(settings) === JSON.stringify(old) ? "unchanged" : "migrated";
  } else {
    // Only what differs from the defaults: the name, and what tells an editor the keys.
    settings = { $schema: SCHEMA, title: await titleOf(root) };
    action = "created";
  }
  const text = `${JSON.stringify(settings, null, 2)}\n`;
  // What is written is a file BC Atlas reads: a key it does not know stays an error, with its line.
  parseConfig(text, displayPath(file));
  if (action !== "unchanged" && !values.dryRun) await fs.writeFile(file, text);
  return { path: file, action, settings };
}

export async function initCommand(input, values = {}) {
  const result = await initConfig(input, values);
  if (values.format === "json") return void process.stdout.write(`${JSON.stringify({ ...result, path: displayPath(result.path), dryRun: Boolean(values.dryRun) }, null, 2)}\n`);
  const file = displayPath(result.path);
  const said = {
    created: `${values.dryRun ? "Would write" : "Wrote"} ${file}. Every setting of the project goes here; docs/configuration.md lists them.`,
    migrated: `${values.dryRun ? "Would rewrite" : "Rewrote"} ${file} in the sections of today.`,
    unchanged: `${file} is up to date.`
  }[result.action];
  console.log(said);
  if (values.dryRun && result.action !== "unchanged") process.stdout.write(`\n${JSON.stringify(result.settings, null, 2)}\n`);
  return undefined;
}
