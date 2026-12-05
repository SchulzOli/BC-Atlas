// The model as an ArchiMate Model Exchange File: the format of the Open Group
// that ArchiMate tools read (https://www.opengroup.org/xsd/archimate/). Every
// node of the atlas is an element, every relation a relationship, and the apps
// and namespaces are the folders of the model (`organizations`).

import { createHash } from "node:crypto";
import { ELEMENTS, RELATION_RELATIONSHIPS, elementTitle } from "./archimate.js";

export const EXCHANGE_NAMESPACE = "http://www.opengroup.org/xsd/archimate/3.0/";
export const EXCHANGE_SCHEMA = "http://www.opengroup.org/xsd/archimate/3.1/archimate3_Model.xsd";

const ACTIVE = "Active Structure";
const BEHAVIOR = "Behavior";
const PASSIVE = "Passive Structure";

/**
 * Whether ArchiMate has this relationship from one element to another. The rules by the aspect
 * of the elements, for the layers BC Atlas writes (business and application):
 * - Association: between any two elements.
 * - Specialization: between two elements of the same type.
 * - Composition and Aggregation: between two elements of the same type, from an application
 *   component to its interfaces, and from a Grouping to anything.
 * - Access: from what acts or behaves to a passive structure element.
 * - Serving, Triggering, and Flow: between elements that act or behave; never a passive one.
 * - Realization: between elements that act or behave, or between two passive ones.
 */
export function permitted(relationship, source, target) {
  const [from, to] = [ELEMENTS[source]?.[1], ELEMENTS[target]?.[1]];
  if (!from || !to) return false;
  const doing = (aspect) => aspect === ACTIVE || aspect === BEHAVIOR;
  switch (relationship) {
    case "Association": return true;
    case "Specialization": return source === target;
    case "Composition":
    case "Aggregation": return source === target || source === "Grouping" || (source === "ApplicationComponent" && target === "ApplicationInterface");
    case "Access": return doing(from) && to === PASSIVE;
    case "Serving":
    case "Triggering":
    case "Flow": return doing(from) && doing(to);
    case "Realization": return (doing(from) && doing(to)) || (from === PASSIVE && to === PASSIVE);
    default: return false;
  }
}

/**
 * The relationship the file has for one relation of the graph between two elements:
 * { relationship, access?, reversed, as? }; `reversed` says the relationship points from `to` to `from`. What ArchiMate does not have between these two
 * elements (a codeunit calls a procedure of a table: no Triggering to a data object) is an
 * Association with the name of the relation; `as` then says what it would have been.
 * @param from, to the nodes in the direction BC Atlas draws
 */
export function exchangeRelationship(kind, from, to) {
  const [relationship, access, reversed] = RELATION_RELATIONSHIPS[kind] ?? ["Association"];
  const [source, target] = reversed ? [to, from] : [from, to];
  if (permitted(relationship, source.element, target.element)) return { relationship, ...(access ? { access } : {}), reversed: Boolean(reversed) };
  return { relationship: "Association", reversed: false, as: relationship };
}

const esc = (value) => String(value).replace(/[&<>"]/gu, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char])
  // What XML 1.0 has no place for.
  .replace(/[^\u0009\u000A\u000D -퟿-�\u{10000}-\u{10FFFF}]/gu, "");
// An identifier is an xs:ID: it starts with a letter and is the same for the same node every time.
const idOf = (prefix, text) => `${prefix}-${createHash("sha1").update(text).digest("hex").slice(0, 16)}`;

const PROPERTIES = [
  ["alType", "AL type"], ["objectId", "Object ID"], ["namespace", "Namespace"], ["app", "App"], ["file", "File"],
  ["origin", "Origin"], ["publisher", "Publisher"], ["version", "Version"], ["relation", "BC Atlas relation"], ["weight", "Weight"], ["mapped", "Mapped from"]
];

/**
 * @param atlas what createAtlas() returns
 * @returns { xml, elements, relationships, associations: how many relations became an Association because ArchiMate has no other between the two elements }
 */
export function renderExchange(atlas, { title = atlas.title, version } = {}) {
  // The model is the system: the rules of the check and what Git says is gone are not part of it.
  const kept = atlas.nodes.map((node) => node.kind !== "rule" && !node.removed);
  const ids = atlas.nodes.map((node) => idOf("id", node.id));
  const property = (key, value) => (value === undefined || value === "" ? "" : `<property propertyDefinitionRef="prop-${key}"><value xml:lang="en">${esc(value)}</value></property>`);
  const block = (properties) => (properties ? `<properties>${properties}</properties>` : "");
  const name = (text) => `<name xml:lang="en">${esc(text)}</name>`;
  const documentation = (text) => (text ? `<documentation xml:lang="en">${esc(text)}</documentation>` : "");

  const elements = [];
  atlas.nodes.forEach((node, at) => {
    if (!kept[at]) return;
    const properties = [
      property("alType", node.kind === "object" ? node.type : undefined), property("objectId", node.objectId),
      property("namespace", node.kind === "object" ? node.namespace : undefined), property("app", node.kind === "app" ? undefined : node.app),
      property("file", node.file), property("origin", node.external ? "another app" : undefined), property("publisher", node.publisher), property("version", node.version)
    ].join("");
    elements.push(`<element identifier="${ids[at]}" xsi:type="${node.element}">${name(node.label)}${documentation(node.about ?? node.caption)}${block(properties)}</element>`);
  });

  const relationships = [];
  const seen = new Set();
  let associations = 0;
  const relate = ({ relationship, access, source, target, as }, kind, weight) => {
    const id = idOf("rel", `${source}\n${target}\n${kind}`);
    if (seen.has(id)) return;
    seen.add(id);
    if (as) associations++;
    const properties = [property("relation", kind), property("weight", weight > 1 ? weight : undefined), property("mapped", as)].join("");
    relationships.push(`<relationship identifier="${id}" source="${source}" target="${target}" xsi:type="${relationship}"${access ? ` accessType="${access}"` : ""}>${name(kind)}${block(properties)}</relationship>`);
  };
  for (const [from, to, relation, weight] of atlas.edges) {
    if (!kept[from] || !kept[to]) continue;
    const { kind } = atlas.relations[relation];
    const made = exchangeRelationship(kind, atlas.nodes[from], atlas.nodes[to]);
    relate({ ...made, source: ids[made.reversed ? to : from], target: ids[made.reversed ? from : to] }, kind, weight);
  }
  // An app is composed of its namespaces.
  const apps = new Map();
  atlas.nodes.forEach((node, at) => { if (kept[at] && node.kind === "app") apps.set(node.label, at); });
  atlas.nodes.forEach((node, at) => {
    if (kept[at] && node.kind === "module" && apps.has(node.app)) relate({ relationship: "Composition", source: ids[apps.get(node.app)], target: ids[at] }, "contains", 1);
  });

  // The folders of the model: the apps with their namespaces, the user guides, and what is of other apps.
  const tree = new Map();
  const folder = (...labels) => {
    let level = tree;
    for (const label of labels) level = level.get(label) ?? level.set(label, new Map()).get(label);
    return level;
  };
  atlas.nodes.forEach((node, at) => {
    if (!kept[at]) return;
    const where = node.kind === "guide" ? ["User guides"]
      : node.external ? ["Other apps", ...(node.kind === "object" && node.app ? [node.app] : [])]
        : node.kind === "app" ? ["Apps", node.label]
          : node.kind === "module" ? ["Apps", node.app ?? "(no app)", node.label]
            : node.kind === "object" ? ["Apps", node.app ?? "(no app)", ...(node.namespace ? [node.namespace] : [])]
              : ["Other"];
    const items = folder(...where);
    items.set(`\0${ids[at]}`, ids[at]);
  });
  const item = (entries) => [...entries].sort(([a], [b]) => a.localeCompare(b)).map(([label, value]) => (typeof value === "string"
    ? `<item identifierRef="${value}"/>`
    : `<item><label xml:lang="en">${esc(label)}</label>${item(value)}</item>`)).join("");

  const used = new Set([...elements, ...relationships].flatMap((text) => [...text.matchAll(/propertyDefinitionRef="prop-(\w+)"/gu)].map(([, key]) => key)));
  const definitions = PROPERTIES.filter(([key]) => used.has(key)).map(([key, label]) => `<propertyDefinition identifier="prop-${key}" type="string">${name(label)}</propertyDefinition>`).join("");
  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<model xmlns="${EXCHANGE_NAMESPACE}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${EXCHANGE_NAMESPACE} ${EXCHANGE_SCHEMA}" identifier="${idOf("model", title)}"${version ? ` version="${esc(version)}"` : ""}>`,
    name(title),
    documentation(`Written by BC Atlas${atlas.version ? ` ${atlas.version}` : ""} from the AL source. ${[...new Set(atlas.nodes.filter((_, at) => kept[at]).map(({ element }) => element))].sort().map(elementTitle).join(", ")}.`),
    elements.length ? `<elements>\n${elements.join("\n")}\n</elements>` : "",
    relationships.length ? `<relationships>\n${relationships.join("\n")}\n</relationships>` : "",
    tree.size ? `<organizations>${item(tree)}</organizations>` : "",
    definitions ? `<propertyDefinitions>${definitions}</propertyDefinitions>` : "",
    `</model>`,
    ""
  ].filter((line, at, lines) => line || at === lines.length - 1).join("\n");
  return { xml, elements: elements.length, relationships: relationships.length, associations };
}
