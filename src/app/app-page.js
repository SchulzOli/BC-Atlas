// The page of an app as its profile: where a user starts, which data it has,
// what it gives to other apps, and what it changes in them. The list of every
// object says what is there; this says what matters from outside. In a
// repository with many apps each table names the other apps that use a thing,
// and leads with what they use.
import { isUserPage } from "../guides.js";
import { ownCaption } from "./object-page.js";
import { cell, prose, some, table } from "./page-text.js";

/** A table of the profile names this many; the section Objects has all of them. */
const MOST = 25;
const PAGE_TYPES = new Set(["page", "pageextension", "pagecustomization"]);
/** A permission set names an object; it does not use it. */
const NO_USE = new Set(["permits", "includes"]);

const property = (object, name) => object.properties?.find((entry) => entry.name?.toLowerCase() === name)?.value?.trim();
const unquoted = (value) => String(value ?? "").replace(/'/gu, "").replace(/\s*,\s*/gu, ", ").trim();
const category = (object) => (/^none$/iu.test(object.metadata?.usageCategory ?? "none") ? undefined : object.metadata.usageCategory);
const isEvent = ({ kind, attributes }) => kind === "event" && (attributes ?? []).some((text) => /\[\s*(?:Integration|Business|ExternalBusiness)Event\b/iu.test(text));
const isOffered = ({ kind, visibility }) => kind === "procedure" && (visibility ?? "public") === "public";
const isApi = (object) => /^api$/iu.test(object.metadata?.pageType ?? object.metadata?.queryType ?? "");

/** The facts of app.json that say where an app is and what it is for. */
export function appFacts(manifest = {}) {
  const folder = String(manifest.path ?? "").replaceAll("\\", "/").split("/").slice(0, -1).join("/");
  return [
    ["Folder", folder && `\`${folder}\``],
    ["ID ranges", (manifest.idRanges ?? []).map(({ from, to }) => `${from}–${to}`).join(", ")],
    ["Application", manifest.application],
    ["Runtime", manifest.runtime]
  ];
}

/**
 * The sections of the profile of an app.
 * @param node the app in the atlas
 * @param own its objects in the atlas
 * @param context { raw: Map(id => object of the model), out, into: Map(id => [[relation, node]]),
 *   link(node), appLink(name), purpose(node), guides: the lines of its user guides }
 * @returns lines of Markdown: only the sections that have something to say
 */
export function appProfile(node, own, { raw, out, into, link, appLink, purpose, guides }) {
  const parts = own.filter(({ test }) => !test).map((object) => ({ node: object, object: raw.get(object.id) })).filter(({ object }) => object);
  const users = new Map();
  /** The other apps that use an object. */
  const usersOf = ({ node: { id } }) => {
    if (!users.has(id)) users.set(id, [...new Set((into.get(id) ?? []).filter(([kind, other]) => !NO_USE.has(kind) && other.app && other.app !== node.label).map(([, other]) => other.app))].sort());
    return users.get(id);
  };
  const usedIn = (part) => usersOf(part).map(appLink).join(", ");
  // First what other apps use, then what is used most.
  const ranked = (list) => list.slice().sort((a, b) => usersOf(b).length - usersOf(a).length || (b.node.usedBy ?? 0) - (a.node.usedBy ?? 0) || a.node.label.localeCompare(b.node.label));
  const lines = [];
  const list = (head, all, row) => {
    lines.push(table(head, all.slice(0, MOST).map(row)), "");
    if (all.length > MOST) lines.push(`And ${(all.length - MOST).toLocaleString("en-US")} more, in [Objects](#objects).`, "");
  };

  // Where a user starts: what the search of Business Central finds, and the role centers.
  const found = parts.filter(({ object }) => ["page", "report"].includes(object.type) && (category(object) || /^rolecenter$/iu.test(object.metadata?.pageType ?? "")));
  const opened = ({ node: { id } }) => (into.get(id) ?? []).some(([, other]) => PAGE_TYPES.has(other.type) && other.id !== id);
  const entries = found.length ? found : parts.filter((part) => isUserPage(part.object) && !opened(part));
  if (entries.length) {
    lines.push("## Entry points", "", found.length ? "What a user finds with the search of Business Central, and the role centers." : "No page or report has a `UsageCategory`, so the search of Business Central finds none. These pages are opened by no other page.", "");
    entries.sort((a, b) => (category(a.object) ?? "").localeCompare(category(b.object) ?? "") || a.node.label.localeCompare(b.node.label));
    list(["Object", "Type", "Caption?", "Category?", "Purpose?"], entries, (part) => [link(part.node), part.node.type, prose(ownCaption(part.node.caption, part.node.label)), category(part.object), purpose(part.node)]);
  }

  if (guides.length) lines.push("## User guides", "", "How it is used, from the AL UI tests.", "", ...guides, "");

  const tables = ranked(parts.filter(({ object }) => object.type === "table"));
  if (tables.length) {
    lines.push("## Data", "", "The tables of the app, the most used first.", "");
    list(["Table", "Purpose?", "Fields:", "Used by:", "Other apps that use it?"], tables, (part) => [link(part.node), purpose(part.node), part.object.metadata?.size?.fields ?? 0, part.node.usedBy ?? 0, usedIn(part)]);
  }

  // What other apps can build on: only what is public.
  const open = ranked(parts.filter(({ node: { level } }) => (level ?? "public") === "public"));
  const groups = [
    ["APIs", ["Object", "Address", "Purpose?"], open.filter(({ object }) => isApi(object)), (part) => {
      const address = ["apipublisher", "apigroup", "apiversion", "entitysetname"].map((name) => unquoted(property(part.object, name))).filter(Boolean).join("/");
      return [link(part.node), address ? `\`/api/${address}\`` : "", purpose(part.node)];
    }],
    ["Events", ["Object", "Events", "Other apps that use it?"], open.filter(({ object }) => (object.procedures ?? []).some(isEvent)), (part) => [link(part.node), some(part.object.procedures.filter(isEvent).map(({ name }) => `\`${name}\``), 12), usedIn(part)]],
    ["Interfaces and extensible enums", ["Object", "Type", "Purpose?", "Other apps that use it?"], open.filter(({ object }) => object.type === "interface" || (object.type === "enum" && object.metadata?.extensible)), (part) => [link(part.node), part.node.type, purpose(part.node), usedIn(part)]],
    ["Public procedures", ["Codeunit", "Purpose?", "Procedures", "Other apps that use it?"], open.filter(({ object }) => object.type === "codeunit" && (object.procedures ?? []).some(isOffered)), (part) => [link(part.node), purpose(part.node), some([...new Set(part.object.procedures.filter(isOffered).map(({ name }) => `\`${cell(name)}\``))]), usedIn(part)]]
  ].filter(([, , members]) => members.length);
  if (groups.length) {
    lines.push("## For other apps", "", "What is public: another app can call it, subscribe to it, or implement it.", "");
    for (const [title, head, members, row] of groups) {
      lines.push(`### ${title}`, "");
      list(head, members, row);
    }
  }

  // What it changes outside of itself: the extensions of objects of other apps.
  const extensions = parts.flatMap((part) => (out.get(part.node.id) ?? []).filter(([kind, target]) => kind === "extends" && target.app !== node.label).map(([, target]) => ({ part, target })));
  if (extensions.length) {
    lines.push("## Extends", "", "The objects of other apps this app changes.", "");
    extensions.sort((a, b) => a.target.type.localeCompare(b.target.type) || a.target.label.localeCompare(b.target.label) || a.part.node.label.localeCompare(b.part.node.label));
    list(["Object", "Type", "App", "With", "Purpose?"], extensions, ({ part, target }) => [link(target), target.type, /^\(/u.test(target.app ?? "(") ? "not found" : appLink(target.app), link(part.node), purpose(part.node)]);
  }
  return lines;
}
