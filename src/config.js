// .bca.json: every setting of a project, in one file. The file is checked
// against schemas/bca.schema.json when it is read: a key BC Atlas does not
// know, or a value of the wrong kind, is an error that names the line.
//
// The rest of BC Atlas reads the settings as `options` (see toOptions): the
// sections of the file, with what selects the source at the top.
import fs from "node:fs/promises";
import { readFileSync } from "node:fs";
import path from "node:path";

export const CONFIG_FILE = ".bca.json";
/** The tasks a source can feed. */
export const TASKS = Object.freeze(["view", "check", "docs", "export"]);

let schemaCache;
const schema = () => (schemaCache ??= JSON.parse(readFileSync(new URL("../schemas/bca.schema.json", import.meta.url), "utf8")));

/** Keys of older files, and where each setting is now. There is no alias: `bca init` rewrites a file. */
export const RENAMED = Object.freeze({
  paths: "sources.al.paths",
  include: "sources.al.include",
  exclude: "sources.al.exclude",
  namespaces: "sources.al.namespaces",
  types: "sources.al.types",
  al: "sources.project",
  layers: "docs",
  "docs.tests": "sources.uiTests.path",
  "layers.view": "export.formats"
});

/**
 * Parses JSON and remembers the line of every value.
 * @returns { value, lines: Map<pointer, line> } with pointers such as "/check/failOn"
 */
export function parseWithLines(text) {
  const lines = new Map();
  let at = 0;
  let line = 1;
  const fail = (message) => { throw new SyntaxError(`${message} in line ${line}`); };
  const space = () => {
    for (; at < text.length; at++) {
      if (text[at] === "\n") line++;
      else if (!" \t\r".includes(text[at])) break;
    }
  };
  const string = () => {
    const start = at++;
    for (; at < text.length && text[at] !== '"'; at++) {
      if (text[at] === "\\") at++;
      else if (text[at] === "\n") fail("a string does not end");
    }
    if (at >= text.length) fail("a string does not end");
    at++;
    try {
      return JSON.parse(text.slice(start, at));
    } catch {
      return fail("a string is not valid");
    }
  };
  const value = (pointer) => {
    space();
    lines.set(pointer, line);
    const char = text[at];
    if (char === "{") {
      at++;
      const object = {};
      space();
      if (text[at] === "}") return at++, object;
      for (;;) {
        space();
        if (text[at] !== '"') fail("a key in quotes is expected");
        const keyLine = line;
        const key = string();
        space();
        if (text[at++] !== ":") fail(`":" is expected after "${key}"`);
        const child = `${pointer}/${key.replaceAll("~", "~0").replaceAll("/", "~1")}`;
        object[key] = value(child);
        lines.set(child, keyLine);
        space();
        if (text[at] === ",") at++;
        else if (text[at] === "}") return at++, object;
        else fail('"," or "}" is expected');
      }
    }
    if (char === "[") {
      at++;
      const array = [];
      space();
      if (text[at] === "]") return at++, array;
      for (;;) {
        array.push(value(`${pointer}/${array.length}`));
        space();
        if (text[at] === ",") at++;
        else if (text[at] === "]") return at++, array;
        else fail('"," or "]" is expected');
      }
    }
    if (char === '"') return string();
    const literal = text.slice(at).match(/^(?:true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/u)?.[0];
    if (literal === undefined) fail(at >= text.length ? "the file ends too early" : `"${char}" is not expected`);
    at += literal.length;
    return JSON.parse(literal);
  };
  const parsed = value("");
  space();
  if (at < text.length) fail(`"${text[at]}" is not expected after the end`);
  return { value: parsed, lines };
}

const typeOf = (value) => (Array.isArray(value) ? "array" : value === null ? "null" : Number.isInteger(value) ? "integer" : typeof value);
const oneOf = (items) => items.join(", ");
const shown = (pointer) => pointer.slice(1).split("/").map((part) => part.replaceAll("~1", "/").replaceAll("~0", "~")).join(".") || "the file";

/**
 * Checks a value against the part of JSON Schema that schemas/bca.schema.json uses.
 * @returns [{ pointer, message }]
 */
export function schemaErrors(value, rule = schema(), pointer = "", root = schema()) {
  if (rule.$ref) return schemaErrors(value, root.$defs[rule.$ref.replace("#/$defs/", "")], pointer, root);
  const errors = [];
  const error = (message, where = pointer) => errors.push({ pointer: where, message });
  const type = typeOf(value);
  if (rule.oneOf) {
    const matches = rule.oneOf.filter((part) => !schemaErrors(value, part, pointer, root).length).length;
    if (matches !== 1) error(`${shown(pointer)} has a value that is not allowed here`);
    return errors;
  }
  if (rule.type && !(rule.type === type || (rule.type === "number" && type === "integer"))) {
    error(`${shown(pointer)} must be ${rule.type === "array" ? "an array" : rule.type === "object" ? "an object" : rule.type === "integer" ? "a whole number" : `a ${rule.type}`}`);
    return errors;
  }
  if (rule.enum && !rule.enum.includes(value)) error(`${shown(pointer)} must be one of: ${oneOf(rule.enum)}`);
  if (type === "string") {
    if (rule.minLength && value.length < rule.minLength) error(`${shown(pointer)} must not be empty`);
    if (rule.pattern && !new RegExp(rule.pattern, "u").test(value)) error(`${shown(pointer)} is "${value}", which does not have the form ${rule.pattern}`);
  }
  if ((type === "integer" || type === "number") && rule.minimum !== undefined && value < rule.minimum) error(`${shown(pointer)} must be at least ${rule.minimum}`);
  if (type === "array") {
    if (rule.minItems && value.length < rule.minItems) error(`${shown(pointer)} must not be empty`);
    if (rule.uniqueItems && new Set(value.map((item) => JSON.stringify(item))).size !== value.length) error(`${shown(pointer)} names something twice`);
    if (rule.items) value.forEach((item, index) => errors.push(...schemaErrors(item, rule.items, `${pointer}/${index}`, root)));
  }
  if (type === "object" && (rule.properties || rule.additionalProperties !== undefined || rule.propertyNames || rule.required)) {
    for (const key of rule.required ?? []) if (!(key in value)) error(`${shown(pointer)} needs "${key}"`);
    for (const [key, child] of Object.entries(value)) {
      const where = `${pointer}/${key.replaceAll("~", "~0").replaceAll("/", "~1")}`;
      const known = rule.properties?.[key];
      if (rule.propertyNames && schemaErrors(key, rule.propertyNames, where, root).length) {
        const names = (rule.propertyNames.$ref ? root.$defs[rule.propertyNames.$ref.replace("#/$defs/", "")] : rule.propertyNames).enum;
        error(names ? `"${key}" is not known in ${shown(pointer)}; it has: ${names.join(", ")}` : `"${key}" is not a name ${shown(pointer)} can have`, where);
      } else if (known) errors.push(...schemaErrors(child, known, where, root));
      else if (rule.additionalProperties === false) {
        const moved = RENAMED[shown(where)];
        const has = Object.keys(rule.properties ?? {}).filter((name) => name !== "$schema");
        error(moved ? `"${shown(where)}" is now ${moved}; run "bca init" to rewrite the file` : `"${key}" is not known in ${shown(pointer)}; it has: ${has.join(", ")}`, where);
      } else if (typeof rule.additionalProperties === "object") errors.push(...schemaErrors(child, rule.additionalProperties, where, root));
    }
  }
  return errors;
}

/** Reads and checks a settings file. @throws with the file, the line, and what is wrong. */
export function parseConfig(text, file = CONFIG_FILE) {
  let parsed;
  try {
    parsed = parseWithLines(text.replace(/^﻿/u, ""));
  } catch (error) {
    throw new Error(`Invalid JSON in ${file}: ${error.message}`);
  }
  if (typeOf(parsed.value) !== "object") throw new Error(`${file}: configuration root must be an object`);
  const errors = schemaErrors(parsed.value);
  if (errors.length) {
    const said = errors.slice(0, 8).map(({ pointer, message }) => `${file}:${parsed.lines.get(pointer) ?? 1}: ${message}`);
    throw new Error(`${said.join("\n")}${errors.length > 8 ? `\nand ${errors.length - 8} more` : ""}`);
  }
  return parsed.value;
}

/** Whether a source feeds a task: every task, unless `use` names the ones it does. */
export const feeds = (source, task) => !source?.use || source.use.includes(task);

/**
 * The settings as the rest of BC Atlas reads them: the sections of the file,
 * and at the top what selects the source (sources.al) and how the workspace is read.
 */
export function toOptions(settings) {
  const { sources = {}, ...rest } = settings;
  const { use: _use, ...selection } = sources.al ?? {};
  return {
    ...rest,
    ...selection,
    sources,
    ...(sources.project?.workspaceFile ? { al: { workspaceFile: sources.project.workspaceFile } } : {})
  };
}

/**
 * The settings of a project: .bca.json in its folder, or the file named.
 * @returns { path?, values, settings }: `values` as toOptions gives them, `settings` the file as written
 */
export async function loadConfig(input, explicitPath) {
  const inputPath = path.resolve(input);
  const stat = await fs.stat(inputPath);
  const base = stat.isDirectory() ? inputPath : path.dirname(inputPath);
  const configPath = explicitPath ? path.resolve(explicitPath) : path.join(base, CONFIG_FILE);
  let text;
  try {
    text = await fs.readFile(configPath, "utf8");
  } catch (error) {
    if (error.code === "ENOENT" && !explicitPath) return { values: {}, settings: {} };
    throw error;
  }
  const settings = parseConfig(text, configPath);
  return { path: configPath, values: toOptions(settings), settings };
}

/**
 * An older file in the sections of today (see RENAMED). What is already in
 * its place stays; a file of today comes back unchanged.
 */
export function migrateConfig(old) {
  const { paths, include, exclude, namespaces, types, al, layers, docs, sources = {}, ...rest } = old;
  const alSource = Object.fromEntries(Object.entries({ paths, include, exclude, namespaces, types }).filter(([, value]) => value !== undefined));
  const { tests, ...guideSettings } = docs ?? {};
  const { view, outputDir, ...pageSettings } = layers ?? {};
  const next = { ...sources };
  if (Object.keys(alSource).length) next.al = { ...alSource, ...next.al };
  if (tests !== undefined) next.uiTests = { path: tests, ...next.uiTests };
  if (al?.workspaceFile !== undefined) next.project = { workspaceFile: al.workspaceFile, ...next.project };
  const documentation = { ...(outputDir !== undefined && guideSettings.outputDir === undefined ? { outputDir } : {}), ...guideSettings, ...pageSettings };
  for (const profile of Object.values(documentation.profiles ?? {})) delete profile.view;
  const ordered = {};
  for (const key of ["$schema", "title", "projectRoot", "sourceUrl", "sourceRef", "sourcePathPrefix"]) if (rest[key] !== undefined) ordered[key] = rest[key];
  if (Object.keys(next).length) ordered.sources = next;
  for (const [key, value] of Object.entries(rest)) if (!(key in ordered) && key !== "export") ordered[key] = value;
  if (Object.keys(documentation).length) ordered.docs = documentation;
  const exported = { ...(view === true ? { formats: ["html"] } : {}), ...rest.export };
  if (Object.keys(exported).length) ordered.export = exported;
  return ordered;
}
