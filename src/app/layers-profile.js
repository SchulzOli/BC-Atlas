// The documentation profile: what of the layered documentation (src/app/layers.js)
// is written, and how. It is read from "docs" in .bca.json:
//
//   pages      which kinds of page, and which pages of a kind
//   scope      which objects get a page (app, namespace, type, exclude)
//   sections   the sections of each kind of page, in their order
//   titles     other headings
//   language   "de": the fixed headings and labels in German
//   names      the file name of each kind of page
//   templates  a folder with a Markdown template per kind of page
//   profiles   named sets of the same keys (bca docs --profile <name>)
//
// layersProfile() checks the settings and makes them one profile; nothing is
// written from settings that are not valid. buildLayers() asks the profile
// which pages to build (profileWants, profileInScope) and hands the built
// pages to applyProfile(), which names, cuts, titles, translates, and lays
// them out, and makes every link follow.
import fs from "node:fs/promises";
import path from "node:path";
import { UsageError } from "../cli/errors.js";
import { relative } from "./page-text.js";
import { fences } from "./readme.js";
import { TOPICS } from "./topics.js";

/** The kinds of page `pages` and `names` speak of. */
export const LAYERS_PAGE_KINDS = Object.freeze(["readme", "architecture", "findings", "index", "map", "apps", "data", "flows", "permissions", "operations", "visibility", "refactoring", "namespaces", "objects", "views", "stories"]);
/** The kinds with one page: `pages` takes only true or false for them. */
const SINGLE = new Set(["readme", "architecture", "findings", "index", "map"]);
/** The kind of page `sections` and the templates speak of, by the kind of `pages`. */
const SECTION_KIND = Object.freeze({ readme: "readme", architecture: "architecture", findings: "findings", index: "index", map: "map", apps: "app", ...Object.fromEntries(TOPICS.map(([kind]) => [kind, kind])), namespaces: "namespace", objects: "object", views: "view", stories: "story" });
/**
 * The sections (H2) each kind of page can have, in the order they are written. A page has a
 * section only when there is something to say in it. The sections of a story are its steps,
 * so they have no fixed names.
 */
export const LAYERS_SECTIONS = Object.freeze({
  readme: Object.freeze(["Apps", "Namespaces", "Start here", "Documentation", "Findings", "Read from"]),
  architecture: Object.freeze(["Apps", "Namespaces"]),
  findings: Object.freeze(["Error", "Warning", "Info"]),
  // The list of every object, and the one of every view and story.
  index: Object.freeze(["Objects"]),
  map: Object.freeze(["Levels", "Viewpoints", "Statuses", "Stories"]),
  app: Object.freeze(["About", "In depth", "Entry points", "User guides", "Data", "For other apps", "Extends", "Namespaces", "Depends on", "Used by", "Documentation", "Objects", "Findings"]),
  data: Object.freeze(["Tables", "Extended tables", "Relations", "Written in many places"]),
  flows: Object.freeze(["Actions", "Events of other apps", "In the background"]),
  permissions: Object.freeze(["Permission sets", "Tables", "Objects", "Rights of code"]),
  operations: Object.freeze(["Install and upgrade", "Jobs", "External services", "Setup", "Isolated storage", "Telemetry"]),
  visibility: Object.freeze(["Overview", "Public", "Internal"]),
  refactoring: Object.freeze(["Copies", "Split up", "Another place", "Logic in pages"]),
  namespace: Object.freeze(["Depends on", "Used by", "Objects", "Findings"]),
  object: Object.freeze(["Fields", "Values", "Written by", "Inside", "Uses", "Used by", "User guides", "Findings"]),
  view: Object.freeze(["Findings"]),
  story: null
});
const LAYERS_SECTION_KINDS = Object.freeze(Object.keys(LAYERS_SECTIONS));
const LAYERS_LANGUAGES = Object.freeze(["en", "de"]);
const LAYERS_SCOPE_KEYS = Object.freeze(["apps", "namespaces", "types", "exclude"]);
/** What a pattern of `names` can hold; a kind with one page has no placeholders. */
const LAYERS_NAME_PLACEHOLDERS = Object.freeze({
  apps: Object.freeze(["name"]),
  ...Object.fromEntries(TOPICS.map(([kind]) => [kind, Object.freeze(["name"])])),
  namespaces: Object.freeze(["name", "app"]),
  objects: Object.freeze(["name", "type", "id", "app", "namespace"]),
  views: Object.freeze(["name", "id"]),
  stories: Object.freeze(["name", "id"])
});
/** What a template can hold: the parts of a page, and facts about what the page is of. */
const LAYERS_TEMPLATE_PLACEHOLDERS = Object.freeze(["title", "summary", "picture", "sections", "footer", "section \"<name>\"", "body \"<name>\"", "name", "type", "id", "app", "namespace", "system"]);
const TEMPLATE_PARTS = new Set(["title", "summary", "picture", "sections", "footer", "name", "type", "id", "app", "namespace", "system"]);
const TEMPLATE_SECTION_PARTS = new Set(["section", "body"]);
/** The titles of the pages there is one of, as `titles` names them. The first page has the name of the system. */
const FIXED_TITLES = Object.freeze({ readme: "README", architecture: "How it is connected", findings: "Findings", index: "All objects", map: "Views and stories" });
/** The titles of the topics of an app, by their kind of page. */
const topicTitles = new Map(TOPICS);
const PROFILE_KEYS = ["outputDir", "pictures", "pages", "scope", "sections", "titles", "language", "names", "templates"];
export const DEFAULT_OUTPUT = "docs/atlas";

const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const oneOf = (names) => names.join(", ");
const slug = (text) => String(text).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/gu, "-").replace(/^-|-$/gu, "");
/** A pattern with * and ?, without regard to case. */
const glob = (pattern) => new RegExp(`^${String(pattern).replace(/[.+^${}()|[\]\\]/gu, "\\$&").replaceAll("*", ".*").replaceAll("?", ".")}$`, "iu");
const matches = (patterns, ...candidates) => patterns.some((pattern) => candidates.some((candidate) => candidate !== undefined && candidate !== "" && pattern.test(String(candidate))));
const folderKey = (folder) => path.posix.normalize(String(folder).replaceAll("\\", "/")).replace(/\/$/u, "").toLowerCase();

function strings(value, where) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !item.trim())) throw new UsageError(`${where} in .bca.json must be a list of names`);
  return value.map((item) => item.trim());
}

function keysOf(value, allowed, where) {
  if (!isObject(value)) throw new UsageError(`${where} in .bca.json must be an object with: ${oneOf(allowed)}`);
  for (const key of Object.keys(value)) if (!allowed.includes(key)) throw new UsageError(`${where}.${key} in .bca.json is not known; ${where} has: ${oneOf(allowed)}`);
  return value;
}

/** A pattern of `names`: a path below the folder of the pages that ends with .md. */
function namePattern(kind, pattern, where) {
  if (typeof pattern !== "string" || !/^[A-Za-z0-9._{}/-]+\.md$/u.test(pattern)) throw new UsageError(`${where} in .bca.json must be a file name that ends with .md, of letters, digits, ".", "-", "_", "/", and placeholders such as {name}`);
  const parts = pattern.split("/");
  if (parts.some((part) => !part || part === "." || part === "..")) throw new UsageError(`${where} in .bca.json must be a path below the folder of the pages: "${pattern}"`);
  const allowed = LAYERS_NAME_PLACEHOLDERS[kind] ?? [];
  const used = [...pattern.matchAll(/\{([^{}]*)\}/gu)].map(([, name]) => name);
  for (const name of used) if (!allowed.includes(name)) throw new UsageError(`${where} in .bca.json: {${name}} is not known; ${allowed.length ? `${kind} has ${allowed.map((item) => `{${item}}`).join(", ")}` : `${kind} is one page and has no placeholders`}`);
  if (pattern.replace(/\{[^{}]*\}/gu, "").match(/[{}]/u)) throw new UsageError(`${where} in .bca.json: a placeholder is written {name}: "${pattern}"`);
  if (!SINGLE.has(kind) && !used.length) throw new UsageError(`${where} in .bca.json needs a placeholder such as {name}: every one of the ${kind} gets a page of its own`);
  return pattern;
}

/** The keys of one set of settings, checked and made uniform. */
function normalise(settings, where) {
  const profile = {};
  if (settings.pages !== undefined) {
    const pages = keysOf(settings.pages, LAYERS_PAGE_KINDS, `${where}.pages`);
    profile.pages = {};
    for (const [kind, value] of Object.entries(pages)) {
      if (typeof value === "boolean") profile.pages[kind] = value;
      else if (SINGLE.has(kind)) throw new UsageError(`${where}.pages.${kind} in .bca.json must be true or false: there is one such page`);
      else profile.pages[kind] = strings(value, `${where}.pages.${kind}`).map(glob);
    }
  }
  if (settings.scope !== undefined) {
    const scope = keysOf(settings.scope, LAYERS_SCOPE_KEYS, `${where}.scope`);
    const lists = Object.fromEntries(LAYERS_SCOPE_KEYS.map((key) => [key, scope[key] === undefined ? [] : strings(scope[key], `${where}.scope.${key}`)]));
    if (Object.values(lists).some((list) => list.length)) profile.scope = { ...Object.fromEntries(Object.entries(lists).map(([key, list]) => [key, list.map(glob)])), text: LAYERS_SCOPE_KEYS.filter((key) => lists[key].length).map((key) => `${key === "exclude" ? "without" : `${key}:`} ${lists[key].join(", ")}`).join("; ") };
  }
  if (settings.sections !== undefined) {
    const sections = keysOf(settings.sections, LAYERS_SECTION_KINDS, `${where}.sections`);
    profile.sections = {};
    for (const [kind, value] of Object.entries(sections)) {
      const list = strings(value, `${where}.sections.${kind}`);
      const known = LAYERS_SECTIONS[kind];
      for (const name of list) if (known && !known.includes(name)) throw new UsageError(`${where}.sections.${kind} in .bca.json: "${name}" is not a section of the page of ${kind === "object" || kind === "app" ? "an" : "a"} ${kind}; it has: ${oneOf(known)}`);
      if (new Set(list).size !== list.length) throw new UsageError(`${where}.sections.${kind} in .bca.json names a section twice`);
      profile.sections[kind] = list;
    }
  }
  if (settings.titles !== undefined) {
    if (!isObject(settings.titles) || Object.values(settings.titles).some((title) => typeof title !== "string" || !title.trim() || /[\n\r]/u.test(title))) throw new UsageError(`${where}.titles in .bca.json must be an object of headings and what to call them, such as { "Used by": "Who uses it" }`);
    profile.titles = Object.fromEntries(Object.entries(settings.titles).map(([from, to]) => [from, to.trim()]));
  }
  if (settings.language !== undefined) {
    if (!LAYERS_LANGUAGES.includes(settings.language)) throw new UsageError(`${where}.language in .bca.json must be one of: ${oneOf(LAYERS_LANGUAGES)}`);
    profile.language = settings.language;
  }
  if (settings.names !== undefined) {
    const names = keysOf(settings.names, LAYERS_PAGE_KINDS, `${where}.names`);
    profile.names = Object.fromEntries(Object.entries(names).map(([kind, pattern]) => [kind, namePattern(kind, pattern, `${where}.names.${kind}`)]));
  }
  if (settings.templates !== undefined) {
    if (typeof settings.templates !== "string" || !settings.templates.trim()) throw new UsageError(`${where}.templates in .bca.json must be a folder, relative to the project`);
    profile.templatesDir = settings.templates.trim();
  }
  for (const key of ["outputDir", "pictures"]) if (settings[key] !== undefined) profile[key] = settings[key];
  if (profile.outputDir !== undefined && (typeof profile.outputDir !== "string" || !profile.outputDir.trim())) throw new UsageError(`${where}.outputDir in .bca.json must be a folder`);
  return profile;
}

/**
 * The profile the settings of "docs" in .bca.json give: checked, and with every key in one form.
 * @param layers the "docs" section, or undefined
 * @param name a profile of layers.profiles; without it, the keys of the section itself
 * @returns { name?, outputDir, pictures?, view?, pages, scope?, sections, titles, language, names, templatesDir?, templates, plain }
 *   plain says that nothing is set that changes the pages. Throws a UsageError that says what is wrong.
 */
export function layersProfile(layers = {}, name) {
  if (!isObject(layers)) throw new UsageError("docs in .bca.json must be an object");
  const profiles = layers.profiles ?? {};
  if (!isObject(profiles)) throw new UsageError("docs.profiles in .bca.json must be an object of named profiles");
  const top = normalise(layers, "docs");
  const named = {};
  for (const [key, settings] of Object.entries(profiles)) {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/u.test(key)) throw new UsageError(`docs.profiles in .bca.json: "${key}" is not a name of letters, digits, ".", "-", and "_"`);
    named[key] = normalise(keysOf(settings, PROFILE_KEYS, `docs.profiles.${key}`), `docs.profiles.${key}`);
  }
  // A folder holds the pages of one profile: a run removes what it wrote before and no longer writes.
  const folders = new Map([[folderKey(top.outputDir ?? DEFAULT_OUTPUT), "the settings of docs itself"]]);
  for (const [key, settings] of Object.entries(named)) {
    settings.outputDir ??= `${top.outputDir ?? DEFAULT_OUTPUT}-${key}`;
    const folder = folderKey(settings.outputDir);
    if (folders.has(folder)) throw new UsageError(`docs.profiles.${key} in .bca.json writes to ${settings.outputDir}, as ${folders.get(folder)} ${folders.get(folder).startsWith("the settings") ? "do" : "does"}; each profile needs a folder (outputDir) of its own, or a run of the one removes the pages of the other`);
    folders.set(folder, `the profile ${key}`);
  }
  if (name !== undefined && name !== "" && !Object.hasOwn(named, name)) throw new UsageError(`"${name}" is not a profile of docs.profiles in .bca.json${Object.keys(named).length ? `; there ${Object.keys(named).length === 1 ? "is" : "are"}: ${oneOf(Object.keys(named))}` : "; it has none"}`);
  // A profile's keys go over the ones of the section, each as a whole.
  const picked = name ? { ...top, ...named[name] } : top;
  const profile = { ...(name ? { name } : {}), pages: {}, sections: {}, titles: {}, language: "en", names: {}, templates: {}, ...picked };
  profile.outputDir ??= DEFAULT_OUTPUT;
  // A title for a heading of one kind of page is written "object.Used by".
  for (const key of Object.keys(profile.titles)) {
    const [kind] = key.split(".");
    if (key.includes(".") && !LAYERS_SECTION_KINDS.includes(kind) && !key.includes(". ")) throw new UsageError(`docs.titles in .bca.json: "${key}" names no kind of page before the "."; the kinds are: ${oneOf(LAYERS_SECTION_KINDS)}`);
  }
  profile.plain = !Object.keys(profile.pages).length && !profile.scope && !Object.keys(profile.sections).length && !Object.keys(profile.titles).length && profile.language === "en" && !Object.keys(profile.names).length && !profile.templatesDir;
  return profile;
}

/** The names of the profiles of the "docs" section. */
export const layersProfiles = (layers = {}) => Object.keys(isObject(layers?.profiles) ? layers.profiles : {});

/**
 * A template as the parts it is made of.
 * @param file what to call the template in an error
 * @param kind the kind of page it is for (LAYERS_SECTION_KINDS)
 * @returns { file, lines: [[text | { part, section? }]] }
 */
export function parseTemplate(file, text, kind) {
  const known = LAYERS_SECTIONS[kind];
  const lines = String(text).replaceAll("\r\n", "\n").split("\n").map((line) => {
    const parts = [];
    let from = 0;
    for (const match of line.matchAll(/\{\{(.*?)\}\}/gu)) {
      if (match.index > from) parts.push(line.slice(from, match.index));
      from = match.index + match[0].length;
      const inner = /^\s*([A-Za-z]+)(?:\s+"([^"]*)")?\s*$/u.exec(match[1]);
      const [part, section] = inner ? [inner[1], inner[2]] : [];
      const valid = inner && (section === undefined ? TEMPLATE_PARTS.has(part) : TEMPLATE_SECTION_PARTS.has(part));
      if (!valid) throw new UsageError(`The template ${file} holds the placeholder ${match[0]}, which is not known. A template has: ${LAYERS_TEMPLATE_PLACEHOLDERS.map((name) => `{{${name}}}`).join(", ")}`);
      if (section !== undefined && known && !known.includes(section)) throw new UsageError(`The template ${file} asks for the section "${section}" (${match[0]}), which the page of ${kind === "object" || kind === "app" ? "an" : "a"} ${kind} does not have; it has: ${oneOf(known)}`);
      parts.push(section === undefined ? { part } : { part, section });
    }
    if (from < line.length) parts.push(line.slice(from));
    return parts;
  });
  return { file, lines };
}

/**
 * The profile of a project, with its templates read.
 * @param root the project
 * @param layers the "docs" section of its .bca.json
 */
export async function loadLayersProfile(root, layers, name) {
  const profile = layersProfile(layers, name);
  if (!profile.templatesDir) return profile;
  const folder = path.resolve(root, profile.templatesDir);
  const entries = await fs.readdir(folder).catch(() => undefined);
  if (!entries) throw new UsageError(`docs.templates in .bca.json: the folder ${profile.templatesDir} is not found in the project`);
  profile.templates = {};
  for (const kind of LAYERS_SECTION_KINDS) {
    if (!entries.includes(`${kind}.md`)) continue;
    const file = `${profile.templatesDir.replace(/[\\/]+$/u, "")}/${kind}.md`;
    profile.templates[kind] = parseTemplate(file, await fs.readFile(path.join(folder, `${kind}.md`), "utf8"), kind);
  }
  return profile;
}

/**
 * Whether a page is wanted (`pages`).
 * @param kind a kind of LAYERS_PAGE_KINDS
 * @param candidates what the page can be named by in a list: its name, id, or file name
 */
export function profileWants(profile, kind, ...candidates) {
  const wanted = profile?.pages?.[kind];
  if (wanted === undefined || wanted === true) return true;
  if (wanted === false) return false;
  return matches(wanted, ...candidates.flatMap((candidate) => (candidate === undefined || candidate === "" ? [] : [candidate, slug(candidate)])));
}

/** Whether an object of the atlas is in the scope: only then it is documented. */
export function profileInScope(profile, node) {
  const scope = profile?.scope;
  if (!scope) return true;
  const name = `${node.type} ${node.objectId ? `${node.objectId} ` : ""}${node.label}`;
  if (scope.apps.length && !matches(scope.apps, node.app)) return false;
  if (scope.namespaces.length && !matches(scope.namespaces, node.namespace)) return false;
  if (scope.types.length && !matches(scope.types, node.type)) return false;
  return !matches(scope.exclude, node.label, name);
}

// ------------------------------------------------------------------ German
// The headings and labels buildLayers() writes itself. What it makes from the
// source (the sentence about a part, the
// message of a finding, the pages of the views and stories) stays as it is.
const DE_HEADINGS = {
  "Start here": "Einstieg", Levels: "Ebenen", Viewpoints: "Viewpoints", Statuses: "Status", Apps: "Apps", Namespaces: "Namespaces", Documentation: "Dokumentation", "All objects": "Alle Objekte", "Views and stories": "Sichten und Rundgänge", Stories: "Rundgänge", Findings: "Befunde",
  "Read from": "Gelesen aus",
  "Depends on": "Hängt ab von", "Used by": "Verwendet von", Uses: "Verwendet", Inside: "Innenleben", Fields: "Felder", About: "Über die App", "Entry points": "Einstiegspunkte", Data: "Daten", "For other apps": "Für andere Apps", Extends: "Erweitert", Values: "Werte", "User guides": "Anleitungen", Objects: "Objekte", Error: "Fehler", Warning: "Warnungen", Info: "Hinweise",
  "How it is connected": "Wie es zusammenhängt",
  "In depth": "Im Detail", "Written by": "Geschrieben von",
  "Data model": "Datenmodell", Flows: "Abläufe", Permissions: "Berechtigungen", Operations: "Betrieb", "Public and internal": "Öffentlich und intern", Refactoring: "Refactoring",
  Tables: "Tabellen", "Extended tables": "Erweiterte Tabellen", Relations: "Beziehungen", "Written in many places": "An vielen Stellen geschrieben",
  Actions: "Aktionen", "Events of other apps": "Ereignisse anderer Apps", "In the background": "Im Hintergrund",
  "Permission sets": "Berechtigungssätze", "Rights of code": "Rechte des Codes",
  "Install and upgrade": "Installation und Upgrade", Jobs: "Jobs", "External services": "Externe Dienste", Setup: "Einrichtung", "Isolated storage": "Isolierter Speicher", Telemetry: "Telemetrie",
  Overview: "Übersicht", Public: "Öffentlich", Internal: "Intern",
  Copies: "Kopien", "Split up": "Aufteilen", "Another place": "Anderer Ort", "Logic in pages": "Logik in Seiten"
};
const DE_HOLDERS = { App: "App", Namespace: "Namespace" };
const DE_COLUMNS = {
  Fact: "Merkmal", Member: "Element", Kind: "Art", Lines: "Zeilen", Complexity: "Komplexität", Does: "Tut", Object: "Objekt", Type: "Typ",
  "You want to": "Du willst", "Start with": "Beginne mit", "Objects with a purpose": "Objekte mit Zweck", "Public procedures with a summary": "Öffentliche Prozeduren mit Beschreibung", "Pages with a user guide": "Seiten mit Anleitung",
  Objects: "Objekte", What: "Was",
  "No.": "Nr.", Field: "Feld", Value: "Wert", Caption: "Beschriftung", Purpose: "Zweck", Notes: "Bemerkung", Implementation: "Implementierung",
  Category: "Kategorie", Table: "Tabelle", Fields: "Felder", Address: "Adresse", Events: "Ereignisse", Procedures: "Prozeduren", With: "Durch", "Other apps that use it": "Andere Apps, die es verwenden",
  View: "Sicht", Nodes: "Knoten", Node: "Knoten", Group: "Gruppe", Relations: "Beziehungen", Shows: "Zeigt", Source: "Quelle",
  "Depends on": "Hängt ab von", "Used by": "Verwendet von", Uses: "Verwendet", Findings: "Befunde",
  Page: "Seite", Pages: "Seiten", Holds: "Enthält", Key: "Schlüssel", "Refers to": "Verweist auf", "Its field": "Dessen Feld", Condition: "Bedingung", "Written by": "Geschrieben von",
  Flow: "Ablauf", "External service": "Externer Dienst", Writes: "Schreibt", "Permission set": "Berechtigungssatz", Assignable: "Zuweisbar", Includes: "Enthält", Rights: "Rechte",
  When: "Wann", Triggers: "Trigger", "Run by": "Gestartet durch", Message: "Meldung", "Sent by": "Gesendet von",
  Level: "Stufe", Internal: "Intern", Where: "Wo", "One place for it": "Ein Ort dafür", Group: "Gruppe", Tables: "Tabellen", Procedure: "Prozedur",
  "Is in": "Ist in", "Belongs to": "Gehört zu", "Relations there": "Beziehungen dort", "Relations here": "Beziehungen hier"
};
/** The cells that are words of BC Atlas below one column, whatever the others of the table are. */
const DE_VALUES = {
  Holds: {
    "Its tables, how they refer to each other, and what writes them": "Ihre Tabellen, wie sie aufeinander verweisen und was sie schreibt",
    "What happens from an action, an event, or a run in the background": "Was bei einer Aktion, einem Ereignis oder im Hintergrund passiert",
    "What each permission set lets its users do": "Was jeder Berechtigungssatz erlaubt",
    "Install and upgrade, jobs, external services, setup, and telemetry": "Installation und Upgrade, Jobs, externe Dienste, Einrichtung und Telemetrie",
    "What other apps can use, and what stays inside": "Was andere Apps verwenden können und was intern bleibt",
    "Copies, codeunits to split, objects in another place, and logic in pages": "Kopien, Codeunits zum Aufteilen, Objekte am falschen Ort und Logik in Seiten"
  },
  Condition: { yes: "ja" },
  "External service": { yes: "ja" },
  Assignable: { yes: "ja", no: "nein" },
  When: { install: "Installation", upgrade: "Upgrade" },
  "Run by": { "the job queue": "die Aufgabenwarteschlange", "a session of its own": "eine eigene Sitzung" },
  Level: { public: "öffentlich", internal: "intern", protected: "geschützt", local: "lokal" },
  Internal: { "all of it": "ganz" },
  What: { "whole procedure": "ganze Prozedur", part: "Teil" },
  "One place for it": { "no app all of them use": "keine App, die alle verwenden" }
};
/** The cells below these columns that are words of BC Atlas, not of the source. */
const DE_CELLS = {
  "Fact|Value": { Type: "Typ", Caption: "Beschriftung", Visibility: "Sichtbarkeit", Lines: "Zeilen", Procedures: "Prozeduren", Complexity: "Komplexität", Uses: "Verwendet", "Used by": "Verwendet von", Source: "Quelle", Publisher: "Herausgeber", Folder: "Ordner", "ID ranges": "ID-Bereiche", Objects: "Objekte" },
  "You want to|Start with": { "know what it is": "wissen, was es ist", "use it": "es benutzen", "build on it": "darauf aufbauen", "change it": "es ändern", "know its data, flows, and permissions": "Daten, Abläufe und Berechtigungen kennen", "In depth, on the page of each [app](#apps)": "„Im Detail“ auf der Seite jeder [App](#apps)", "make it better": "es verbessern",
    "the entry points on the page of each [app](#apps)": "den Einstiegspunkten auf der Seite jeder [App](#apps)",
    "[User guides](guides/index.md), and the entry points on the page of each [app](#apps)": "den [Anleitungen](guides/index.md) und den Einstiegspunkten auf der Seite jeder [App](#apps)",
    "[User guides](guides/index.html), and the entry points on the page of each [app](#apps)": "den [Anleitungen](guides/index.html) und den Einstiegspunkten auf der Seite jeder [App](#apps)",
    "what the page of each [app](#apps) has for other apps": "dem, was die Seite jeder [App](#apps) für andere Apps hat" }
};
const DE_CRUMBS = { "All objects": "Alle Objekte", "Views and stories": "Sichten und Rundgänge", Findings: "Befunde", "How it is connected": "Wie es zusammenhängt",
  "Data model": "Datenmodell", Flows: "Abläufe", Permissions: "Berechtigungen", Operations: "Betrieb", "Public and internal": "Öffentlich und intern" };
const DE_LINES = {
  "Its procedures, triggers, and events, and what each of them does.": "Seine Prozeduren, Trigger und Ereignisse, und was jedes davon tut.",
  "How much of each app is documented; tests are not counted. The page of an app says what to describe first.": "Wie viel von jeder App dokumentiert ist; Tests zählen nicht mit. Die Seite einer App sagt, was zuerst zu beschreiben ist.",
  "The same system on each level, in each viewpoint, and by each status: every view is a part of the one graph.": "Dasselbe System auf jeder Ebene, in jedem Viewpoint und nach jedem Status: jede Sicht ist ein Teil des einen Graphen.",
  "What a user finds with the search of Business Central, and the role centers.": "Was ein Benutzer mit der Suche von Business Central findet, und die Rollencenter.",
  "No page or report has a `UsageCategory`, so the search of Business Central finds none. These pages are opened by no other page.": "Keine Seite und kein Bericht hat eine `UsageCategory`, die Suche von Business Central findet also nichts. Diese Seiten öffnet keine andere Seite.",
  "How it is used, from the AL UI tests.": "Wie sie verwendet wird, aus den AL-UI-Tests.",
  "The tables of the app, the most used first.": "Die Tabellen der App, die meistverwendeten zuerst.",
  "What is public: another app can call it, subscribe to it, or implement it.": "Was öffentlich ist: eine andere App kann es aufrufen, abonnieren oder implementieren.",
  "The objects of other apps this app changes.": "Die Objekte anderer Apps, die diese App ändert.",
  "### Events": "### Ereignisse",
  "### Interfaces and extensible enums": "### Interfaces und erweiterbare Enums",
  "### Public procedures": "### Öffentliche Prozeduren",
  "Walks through the system, step by step.": "Rundgänge durch das System, Schritt für Schritt.",
  "The checks found nothing.": "Die Prüfungen haben nichts gefunden.",
  "An app is what is built and installed as one. A line is what one app uses of another: declared in app.json, undeclared (used, but not named there), or unresolved (not found anywhere).": "Eine App ist, was als Ganzes gebaut und installiert wird. Eine Linie ist, was eine App von einer anderen verwendet: deklariert in app.json, nicht deklariert (verwendet, aber dort nicht genannt) oder nicht aufgelöst (nirgends gefunden).",
  "A namespace is how the source itself groups its objects. A line is what the objects of one namespace use of another.": "Ein Namespace ist, wie der Quelltext selbst seine Objekte gruppiert. Eine Linie ist, was die Objekte eines Namespace von einem anderen verwenden.",
  "The code that sets or validates each field, and the pages a user enters it on.": "Der Code, der jedes Feld setzt oder validiert, und die Seiten, auf denen ein Benutzer es eingibt.",
  "Every table with its key (PK) and the fields that refer to another table (→).": "Jede Tabelle mit ihrem Schlüssel (PK) und den Feldern, die auf eine andere Tabelle verweisen (→).",
  "What each table refers to, and which code writes its records.": "Worauf jede Tabelle verweist und welcher Code ihre Datensätze schreibt.",
  "The tables of other apps this app adds fields to.": "Die Tabellen anderer Apps, denen diese App Felder hinzufügt.",
  "Each field that takes its value from another table. A condition means: only for some records.": "Jedes Feld, dessen Wert aus einer anderen Tabelle kommt. Eine Bedingung heißt: nur für manche Datensätze.",
  "The fields more than one object sets: who changes a rule about them has to look at each. The page of a table has every field.": "Die Felder, die mehr als ein Objekt setzt: wer eine Regel dazu ändert, muss jedes davon ansehen. Die Seite einer Tabelle hat alle Felder.",
  "The way through the code in the order of the source, over objects and apps. Conditions are not evaluated: a flow says what can happen. What writes nothing, raises nothing, and opens nothing is left out, and so is an action that only opens a page.": "Der Weg durch den Code in der Reihenfolge des Quelltexts, über Objekte und Apps hinweg. Bedingungen werden nicht ausgewertet: ein Ablauf sagt, was passieren kann. Was nichts schreibt, auslöst oder öffnet, ist weggelassen, ebenso Aktionen, die nur eine Seite öffnen.",
  "What a user sets off on a page.": "Was ein Benutzer auf einer Seite auslöst.",
  "What the app does when another app raises an event.": "Was die App tut, wenn eine andere App ein Ereignis auslöst.",
  "What runs without a user.": "Was ohne Benutzer läuft.",
  "The flow goes further than what is told here.": "Der Ablauf geht weiter, als hier erzählt wird.",
  "What is given to users, and the sets each of them includes.": "Was Benutzern gegeben wird, und welche Sätze jeder davon enthält.",
  "R reads, I inserts, M modifies, D deletes. A small letter is an indirect right: only through code that has it.": "R liest, I fügt ein, M ändert, D löscht. Ein kleiner Buchstabe ist ein indirektes Recht: nur durch Code, der es hat.",
  "X: users of the set may run it.": "X: Benutzer mit dem Satz dürfen es ausführen.",
  "What code may do with data also when its user may not (its `Permissions` property).": "Was Code mit Daten tun darf, auch wenn sein Benutzer es nicht darf (seine Eigenschaft `Permissions`).",
  "The code that runs when the app is installed or gets a new version.": "Der Code, der läuft, wenn die App installiert wird oder eine neue Version bekommt.",
  "The code that sends HTTP requests, and the hosts its source names. An address from a setup table is not in it.": "Der Code, der HTTP-Anfragen sendet, und die Hosts, die sein Quelltext nennt. Eine Adresse aus einer Einrichtungstabelle ist nicht dabei.",
  "The tables with one record that say how the app works, and where to fill them in.": "Die Tabellen mit einem Datensatz, die sagen, wie die App arbeitet, und wo man sie ausfüllt.",
  "The code that stores values apart from the tables, such as keys and passwords.": "Der Code, der Werte getrennt von den Tabellen speichert, etwa Schlüssel und Passwörter.",
  "The events it sends, by their ID.": "Die Ereignisse, die sie sendet, nach ihrer ID.",
  "Orange is public, blue is internal.": "Orange ist öffentlich, Blau ist intern.",
  "Public: other apps can use it. Internal: only this app. Local: only the object it is in.": "Öffentlich: andere Apps können es verwenden. Intern: nur diese App. Lokal: nur das Objekt, in dem es steht.",
  "What other apps can call, subscribe to, or implement, and the apps of this workspace that do.": "Was andere Apps aufrufen, abonnieren oder implementieren können, und die Apps dieses Workspace, die es tun.",
  "What only this app can use, and how many of its objects do.": "Was nur diese App verwenden kann, und wie viele ihrer Objekte es tun.",
  "Candidates, each with its reason. They come from the structure of the code: whoever knows the app decides.": "Kandidaten, jeder mit seinem Grund. Sie kommen aus der Struktur des Codes: wer die App kennt, entscheidet.",
  "The same statements in more than one place, the most lines first. A local variable with another name is still the same.": "Dieselben Anweisungen an mehr als einer Stelle, die meisten Zeilen zuerst. Eine lokale Variable mit anderem Namen zählt trotzdem als gleich.",
  "The same statements in more than one place, the most lines first. A local variable with another name is still the same. Where several apps have a copy, the last column is the closest app all of them depend on: it could hold the one version.": "Dieselben Anweisungen an mehr als einer Stelle, die meisten Zeilen zuerst. Eine lokale Variable mit anderem Namen zählt trotzdem als gleich. Haben mehrere Apps eine Kopie, ist die letzte Spalte die nächste App, von der alle abhängen: sie könnte die eine Fassung enthalten.",
  "Codeunits with groups of procedures that share nothing: no call, no global variable, no table, and no interface. Each group could be a codeunit of its own.": "Codeunits mit Gruppen von Prozeduren, die nichts teilen: keinen Aufruf, keine globale Variable, keine Tabelle und kein Interface. Jede Gruppe könnte eine eigene Codeunit sein.",
  "Objects that have more to do with another app or namespace than with their own, counted in the objects they use or are used by.": "Objekte, die mehr mit einer anderen App oder einem anderen Namespace zu tun haben als mit dem eigenen, gezählt in Objekten, die sie verwenden oder die sie verwenden.",
  "Code in pages that writes data and is long or has many ways through. In a codeunit, other code and a test could use it too.": "Code in Seiten, der Daten schreibt und lang ist oder viele Wege hat. In einer Codeunit könnten ihn auch anderer Code und ein Test verwenden.",
  "_Generated by BC Atlas from the AL source. Do not edit; run `bca docs` again._": "_Von BC Atlas aus dem AL-Quelltext erzeugt. Nicht bearbeiten; `bca docs` erneut ausführen._"
};
/** Lines of which a part comes from the source. */
const DE_PATTERNS = [
  [/^(\[layers\.json\]\([^)]*\)) lists what this folder holds\.$/u, "$1 listet auf, was dieser Ordner enthält."],
  [/^Describe first, with a `\/\/\/ <summary>` in the source \(the most used first\): /u, "Zuerst beschreiben, mit `/// <summary>` im Quelltext (die meistverwendeten zuerst): "],
  [/^And ([\d,]+) more, in \[Objects\]\((.+)\)\.$/u, "Und $1 weitere, unter [Objekte]($2)."],
  [/^ {2}- Fix: /u, "  - Lösung: "],
  [/^ {2}- On: /u, "  - Betrifft: "],
  [/^ {2}- Source: /u, "  - Quelle: "],
  [/^In no permission set: /u, "In keinem Berechtigungssatz: "],
  [/^The (\d+) tables with the most relations\.$/u, "Die $1 Tabellen mit den meisten Beziehungen."],
  [/^On: (.*), the job queue\.$/u, "Bei: $1, die Aufgabenwarteschlange."],
  [/^On: (.*), a session of its own\.$/u, "Bei: $1, eine eigene Sitzung."],
  [/^On: /u, "Bei: "],
  [/^(codeunit .*): (\d+) groups(?:, and (\d+) procedures? in none)?\.$/u, (_, object, groups, rest) => `${object}: ${groups} Gruppen${rest ? `, und ${rest} Prozedur${rest === "1" ? "" : "en"} in keiner` : ""}.`],
  // The steps of a flow.
  [/^( *- )\*\*commits\*\*$/u, "$1**Commit**"],
  [/^( *- )asks the user to confirm$/u, "$1fragt den Benutzer"],
  [/^( *- )calls an external service$/u, "$1ruft einen externen Dienst auf"],
  [/^( *- )\*\*(inserts|modifies|deletes|renames)\*\* (.*)$/u, (_, pad, verb, what) => `${pad}**${{ inserts: "fügt ein", modifies: "ändert", deletes: "löscht", renames: "benennt um" }[verb]}** ${what.replace(", which runs `", ", mit `")}`],
  [/^( *- )validates /u, (_, pad) => `${pad}validiert `],
  // The field of a table, the event or the procedure of an object.
  [/^( *- (?:validiert|raises|calls) `[^`]*`) of /u, "$1 von "],
  [/^( *- )runs (?=codeunit )/u, "$1führt aus: "],
  [/^( *- )starts (.*) in a session of its own( \(as above\))?$/u, "$1startet $2 in einer eigenen Sitzung$3"],
  [/^( *- )opens (?=page |report |xmlport )/u, "$1öffnet "],
  [/^( *- )raises (.*?)(, heard by:|, which nothing here listens to)$/u, (_, pad, what, end) => `${pad}löst aus: ${what}${end === ", heard by:" ? ", darauf hören:" : ", hier hört niemand darauf"}`],
  [/^( *- )calls (`.*), which is one of:$/u, "$1ruft auf: $2, das ist eines von:"],
  [/^( *- )calls (?=`)/u, "$1ruft auf: "],
  [/ \(as above\)$/u, " (wie oben)"]
];
const LANGUAGES = { de: { headings: DE_HEADINGS, holders: DE_HOLDERS, columns: DE_COLUMNS, values: DE_VALUES, cells: DE_CELLS, crumbs: DE_CRUMBS, lines: DE_LINES, patterns: DE_PATTERNS, share: "$1 von $2 ($3)" } };

const cellsOf = (line) => line.replace(/^\|\s?/u, "").replace(/\s?\|$/u, "").split(" | ");
const isRule = (line) => /^\|(?: -{3}:? \|)+$/u.test(line ?? "");

/** A block of a page with the fixed lines and labels in another language. */
/** A cell that says how many of how many, as shareText() of src/coverage.js writes it. */
const SHARE = /(?<=\| )([\d,]+) of ([\d,]+) \((\d+%)\)(?= \|)/u;
function translate(text, words) {
  const lines = text.split("\n");
  let columns;
  let below = [];
  let fenced = false;
  return lines.map((line, at) => {
    if (line.startsWith("```")) fenced = !fenced;
    if (fenced) return line;
    if (line.startsWith("|")) {
      if (isRule(lines[at + 1])) {
        const head = cellsOf(line);
        columns = words.cells[head.join("|")];
        below = head.map((name) => words.values[name]);
        return `| ${head.map((name) => words.columns[name] ?? name).join(" | ")} |`;
      }
      if (isRule(line)) return line;
      // How much is documented: "3 of 12 (25%)".
      if (SHARE.test(line)) return line.replace(new RegExp(SHARE, "gu"), words.share);
      if (!columns && !below.some(Boolean)) return line;
      return `| ${cellsOf(line).map((value, column) => columns?.[value] ?? below[column]?.[value] ?? value).join(" | ")} |`;
    }
    columns = undefined;
    below = [];
    if (words.lines[line]) return words.lines[line];
    if (line.startsWith("[System](") && line.includes(" › ")) {
      return line.split(" › ").map((part) => words.crumbs[part] ?? part).join(" › ");
    }
    let said = line;
    for (const [pattern, to] of words.patterns) said = said.replace(pattern, to);
    return said;
  }).join("\n");
}

// ------------------------------------------------------------------ pages
/** The anchor of a heading in a Markdown page, as GitHub and Azure DevOps make it. */
const anchor = (title) => String(title).trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/gu, "-");
const PICTURE = /^!\[[^\]]*\]\([^)\s]+\.svg\)$/u;
const FOOTER = /^_Generated by BC Atlas/u;

/**
 * A page of the layers as its parts.
 * @returns { title, summary, picture, sections: [{ title, body }], footer }: each a block of Markdown without the empty lines around it
 */
export function parsePage(text, kind) {
  const lines = text.replace(/\n+$/u, "").split("\n");
  const block = (part) => part.join("\n").replace(/^\n+|\n+$/gu, "");
  let end = lines.length;
  let footer = "";
  if (FOOTER.test(lines.at(-1))) {
    end -= 1;
    // The first page ends with what the folder holds: that goes with the footer, whatever the sections are.
    let from = end;
    if (kind === "readme") {
      const closing = lines.findLastIndex((line, at) => at < end && line.startsWith("[layers.json]("));
      if (closing > 0) from = closing;
    }
    footer = block(lines.slice(from));
    end = from;
  }
  const heads = [];
  const code = fences();
  for (let at = 1; at < end; at++) if (!code(lines[at]) && lines[at].startsWith("## ")) heads.push(at);
  const lead = lines.slice(1, heads[0] ?? end);
  const pictures = lead.filter((line) => PICTURE.test(line));
  return {
    title: lines[0].replace(/^# /u, ""),
    summary: block(lead),
    plain: block(lead.filter((line) => !PICTURE.test(line))).replace(/\n{3,}/gu, "\n\n"),
    picture: pictures.join("\n\n"),
    sections: heads.map((at, position) => ({ title: lines[at].slice(3).trim(), body: block(lines.slice(at + 1, heads[position + 1] ?? end)) })),
    footer
  };
}

/** The file of a page from a pattern of `names`. */
function fileOf(pattern, facts) {
  return pattern.replace(/\{([^{}]*)\}/gu, (_, key) => slug(facts[key] ?? "")).split("/")
    .map((part) => part.replace(/-{2,}/gu, "-").replace(/^-+|-+(?=\.md$)|-+$/gu, "").replace(/^\.md$/u, "unnamed.md") || "unnamed").join("/");
}

/**
 * Makes the built pages the pages of the profile: leaves out, names, cuts, titles, translates, and
 * lays out, and lets every link and picture follow. A link to a page that is not written becomes its text.
 * @param files Map<path, text> as buildLayers() made it
 * @param pages Map<path, { kind, name, type?, id?, app?, namespace? }>: what each Markdown page is of; kind is a kind of LAYERS_PAGE_KINDS
 * @param pictures Map<path of a picture, { page, suffix }>: the page each picture belongs to
 * @param options { system }: the name of the system
 * @returns { files: Map<path, text>, fixed: { readme?, architecture?, findings? }, moved: Map<path, path> } the paths of the pages there is one of, and where each page went
 */
export function applyProfile(files, pages, pictures, profile, { system = "" } = {}) {
  const fixedOf = (to) => Object.fromEntries([...pages].filter(([file, page]) => SINGLE.has(page.kind) && to.has(file)).map(([file, page]) => [page.kind, to.get(file)]));
  if (!profile || profile.plain) {
    const same = new Map([...files.keys()].map((file) => [file, file]));
    return { files, fixed: fixedOf(same), moved: same };
  }
  const words = LANGUAGES[profile.language];

  // Where each file goes, and which are left out.
  const to = new Map();
  const taken = new Map();
  const claim = (target, source, what) => {
    const key = target.toLowerCase();
    if (taken.has(key)) throw new UsageError(`docs.names in .bca.json gives two pages one file: ${taken.get(key)} and ${what} would both be ${target}. Add a placeholder that tells them apart, such as {id} or {type}`);
    taken.set(key, what);
    to.set(source, target);
  };
  const said = (page) => `${SECTION_KIND[page.kind]} "${page.type ? `${page.type} ${page.id ? `${page.id} ` : ""}` : ""}${page.name}"`;
  for (const [file, page] of pages) {
    if (!files.has(file) || (SINGLE.has(page.kind) && profile.pages[page.kind] === false)) continue;
    claim(profile.names[page.kind] ? fileOf(profile.names[page.kind], page) : file, file, said(page));
  }
  for (const file of files.keys()) {
    if (pages.has(file)) continue;
    const picture = pictures.get(file);
    if (!picture) claim(file, file, file);
    else if (to.has(picture.page)) {
      const target = to.get(picture.page);
      // The picture of the first page is system.svg next to it; the others have the name of their page.
      claim(target === picture.page ? file : picture.page === "README.md" ? path.posix.join(path.posix.dirname(target), "system.svg") : target.replace(/\.md$/u, `${picture.suffix}.svg`), file, `the picture of ${said(pages.get(picture.page))}`);
    }
  }

  const title = (kind, name) => profile.titles[`${kind}.${name}`] ?? profile.titles[name] ?? words?.headings[name] ?? name;
  // What the pages there is one of are called now, for the links that name them.
  const called = new Map([...pages].filter(([, page]) => page.kind !== "readme" && FIXED_TITLES[page.kind]).map(([file, page]) => [file, [FIXED_TITLES[page.kind], title(page.kind, FIXED_TITLES[page.kind])]]));

  for (const [file, { kind }] of pages) if (topicTitles.has(kind)) called.set(file, [topicTitles.get(kind), title(kind, topicTitles.get(kind))]);

  const result = new Map();
  for (const [file, text] of files) {
    if (!to.has(file)) continue;
    const target = to.get(file);
    const page = pages.get(file);
    if (!page) {
      result.set(target, text);
      continue;
    }
    const kind = SECTION_KIND[page.kind];
    const parsed = parsePage(text, kind);
    const order = profile.sections[kind];
    const kept = order ? order.map((name) => parsed.sections.find((section) => section.title === name)).filter(Boolean) : parsed.sections;
    const sections = kept.map((section) => ({ ...section, heading: title(kind, section.title) }));
    // The anchors of this page: a link to a section that has another title follows, one to a section that is gone becomes text.
    const anchors = new Map(parsed.sections.map((section) => [anchor(section.title), sections.find((candidate) => candidate.title === section.title)]));
    const relink = (block) => block.replace(/(!?)\[((?:[^\]\\]|\\.)*)\]\(([^)\s]+)\)/gu, (whole, image, label, href) => {
      if (/^[a-z][a-z0-9+.-]*:/iu.test(href)) return whole;
      const [where, hash] = href.split("#");
      if (!where) {
        if (!anchors.has(hash)) return whole;
        const section = anchors.get(hash);
        // A link that is the name of the section follows the section.
        return section ? `[${label === section.title ? section.heading : label}](#${anchor(section.heading)})` : label;
      }
      const source = path.posix.normalize(path.posix.join(path.posix.dirname(file), where));
      // What is not a file of the layers stays where it is.
      const outside = source.startsWith("../") || !files.has(source);
      if (!outside && !to.has(source)) return image ? "" : label;
      const text = !image && called.get(source)?.[0] === label ? called.get(source)[1] : label;
      return `${image}[${text}](${relative(target, outside ? source : to.get(source))}${hash === undefined ? "" : `#${hash}`})`;
    });
    const made = (block, own = false) => relink(words && !own ? translate(block, words) : block).replace(/\n{3,}/gu, "\n\n").replace(/^\n+|\n+$/gu, "");
    const heading = page.kind === "readme" ? profile.titles.README ?? parsed.title
      : topicTitles.has(page.kind) ? `${title(kind, topicTitles.get(page.kind))}: ${page.name}`
      : FIXED_TITLES[page.kind] ? title(kind, parsed.title)
        : words && ["app", "namespace"].includes(kind) ? parsed.title.replace(/^(App|Namespace) /u, (_, holder) => `${words.holders[holder]} `) : parsed.title;
    const parts = { title: heading, summary: made(parsed.summary), plain: made(parsed.plain), picture: made(parsed.picture), footer: made(parsed.footer) };
    // What a team wrote itself stays in its words.
    const bodies = new Map(sections.map((section) => [section.title, made(section.body, kind === "app" && section.title === "About")]));
    const whole = (section) => `## ${section.heading}${bodies.get(section.title) ? `\n\n${bodies.get(section.title)}` : ""}`;
    const template = profile.templates[kind];
    if (!template) {
      result.set(target, `${[`# ${heading}`, parts.summary, ...sections.map(whole), parts.footer].filter(Boolean).join("\n\n")}\n`);
      continue;
    }
    const placed = new Set(template.lines.flat().filter((part) => part.section !== undefined).map((part) => part.section));
    const ownPicture = template.lines.flat().some((part) => part.part === "picture");
    const facts = { name: page.name, type: page.type, id: page.id, app: page.app, namespace: page.namespace, system };
    const value = ({ part, section }) => {
      if (part === "section" || part === "body") {
        const found = sections.find((candidate) => candidate.title === section);
        return found ? (part === "section" ? whole(found) : bodies.get(found.title)) : "";
      }
      if (part === "sections") return sections.filter((section) => !placed.has(section.title)).map(whole).join("\n\n");
      if (part === "summary") return ownPicture ? parts.plain : parts.summary;
      return parts[part] ?? String(facts[part] ?? "");
    };
    const lines = [];
    for (const line of template.lines) {
      const written = line.map((part) => (typeof part === "string" ? part : value(part))).join("");
      // A line of placeholders with nothing to say is no line.
      if (!written.trim() && line.some((part) => typeof part !== "string")) continue;
      lines.push(written);
    }
    result.set(target, `${lines.join("\n").replace(/\n{3,}/gu, "\n\n").replace(/^\n+|\s+$/gu, "")}\n`);
  }
  return { files: result, fixed: fixedOf(to), moved: to };
}
