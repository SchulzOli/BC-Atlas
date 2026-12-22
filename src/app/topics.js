// The pages about one side of an app, next to its own page: its data, what
// happens when something starts, who may do what, how it runs, what is public
// and what internal, and where its code could be cleaner. Read from the code
// itself (src/knowledge/); a page that has nothing to say is not written.
import { sceneToSvg } from "../diagram/index.js";
import { analyzeVisibility, LEVELS } from "../visibility.js";
import { alText } from "../metadata.js";
import { codeIndex } from "../knowledge/code-index.js";
import { fieldWriters, tableShape } from "../knowledge/data-model.js";
import { flowReader } from "../knowledge/flows.js";
import { operationsOf } from "../knowledge/operations.js";
import { elevated, permissionReader } from "../knowledge/permissions.js";
import { copies, misplaced, pageLogic, sharedHomes, splits } from "../knowledge/refactoring.js";
import { cell, plural, prose, some, table } from "./page-text.js";
import { ownCaption } from "./object-page.js";

/** The topics, in their order: the kind of page, its title, and what it holds. */
export const TOPICS = Object.freeze([
  ["data", "Data model", "Its tables, how they refer to each other, and what writes them"],
  ["flows", "Flows", "What happens from an action, an event, or a run in the background"],
  ["permissions", "Permissions", "What each permission set lets its users do"],
  ["operations", "Operations", "Install and upgrade, jobs, external services, setup, and telemetry"],
  ["visibility", "Public and internal", "What other apps can use, and what stays inside"],
  ["refactoring", "Refactoring", "Copies, codeunits to split, objects in another place, and logic in pages"]
].map((topic) => Object.freeze(topic)));

const code = (text) => `\`${cell(text)}\``;
/** A picture shows this many tables; more could not be read. */
const MOST_TABLES = 40;
/** With more tables than this, the ones that are not in the workspace (Customer, Currency) are left to the lists. */
const MOST_WITH_OTHERS = 15;
/** So many flows are told step by step, the ones that do most; the table has all of them. */
const MOST_FLOWS = 30;
const MOST_FLOW_PICTURES = 12;
const MOST_ROWS = 100;
/** So many permission sets stand next to each other. */
const SETS_IN_A_ROW = 6;

/** Everything the topics read, once for the whole project. */
export function topicReader(model) {
  const index = codeIndex(model);
  const once = (make) => {
    let made;
    return () => (made ??= make());
  };
  return {
    index,
    writers: once(() => fieldWriters(index)),
    flows: once(() => flowReader(index)),
    granted: permissionReader(index),
    copies: once(() => copies(index)),
    visibility: once(() => analyzeVisibility(model))
  };
}

/** What writes the fields of a table, for its own page: lines of the section, or nothing. */
export function writtenBy(reader, object, ref) {
  const { index } = reader;
  const base = object.type === "tableextension" ? index.ownTable(object) : object;
  if (!base || !["table", "tableextension"].includes(object.type)) return [];
  const rows = (object.fields ?? []).filter(({ kind }) => kind === "field").map((field) => {
    const { code: written, pages } = reader.writers()(base, field.name);
    const by = new Map();
    for (const { object: from, procedure } of written) if (!index.forTests(from)) (by.get(from) ?? by.set(from, new Set()).get(from)).add(procedure.name);
    return [cell(field.name), some([...by].sort(([a], [b]) => a.name.localeCompare(b.name)).map(([from, names]) => `${ref(from)} (${some([...names].map(code), 3)})`), 6), some(pages.map((page) => ref(page)), 6)];
  }).filter(([, from, pages]) => from || pages);
  return rows.length ? ["## Written by", "", "The code that sets or validates each field, and the pages a user enters it on.", "", table(["Field", "Code?", "Pages?"], rows), ""] : [];
}

/**
 * The topic pages of an app.
 * @param reader topicReader()
 * @param context { app: its name, objects: its objects in the model, fileOf(kind), ref(object, from, text), color(object),
 *   appRef(name, from), wants(kind), pictures: boolean, map(file): the picture of the app by visibility }
 * @returns [{ kind, title, file, lines, images: Map(suffix => svg) }]
 */
export async function appTopics(reader, context) {
  const { index } = reader;
  const { app, fileOf, wants } = context;
  const objects = context.objects.filter((object) => !index.forTests(object));
  const makers = { data: dataPage, flows: flowsPage, permissions: permissionsPage, operations: operationsPage, visibility: visibilityPage, refactoring: refactoringPage };
  const pages = [];
  for (const [kind, title] of TOPICS) {
    if (!objects.length || !wants(kind)) continue;
    const file = fileOf(kind);
    const images = new Map();
    const lines = await makers[kind]({
      ...context, reader, index, objects, app, file,
      ref: (object, text) => context.ref(object, file, text),
      typed: (object, text) => `${object.type} ${context.ref(object, file, text)}`,
      appRef: (name) => context.appRef(name, file),
      image: async (scene, suffix, alt) => {
        if (!context.pictures) return [];
        images.set(suffix, await sceneToSvg(scene));
        return [`![${cell(alt)}](${file.split("/").at(-1).replace(/\.md$/u, `${suffix}.svg`)})`, ""];
      }
    });
    if (lines) pages.push({ kind, title, file, lines, images });
  }
  return pages;
}

const byName = (a, b) => a.name.localeCompare(b.name) || a.type.localeCompare(b.type);
const box = (color) => ({ stroke: color ?? "#64748B", fill: "#ffffff" });
const NEUTRAL = "#64748B";

/** Boxes by the app they are in: one app needs no frame. */
function grouped(nodes, app) {
  const groups = new Map();
  for (const node of nodes) (groups.get(node.app) ?? groups.set(node.app, []).get(node.app)).push(node);
  return [...groups].map(([name, members], at) => ({ key: `g${at}`, label: name || "not in this workspace", bare: groups.size === 1, external: name !== app, dash: name ? undefined : 4, nodes: members }));
}

// -------------------------------------------------------------- data model
async function dataPage({ index, reader, objects, app, ref, appRef, color, purpose, image }) {
  const tables = objects.filter(({ type }) => type === "table").sort(byName);
  const extensions = objects.filter(({ type }) => type === "tableextension").sort(byName);
  if (!tables.length && !extensions.length) return undefined;
  const shapes = new Map([...tables, ...extensions].map((object) => [object, tableShape(index, object)]));
  const targetRef = ({ target, name }) => (target ? ref(target) : prose(name));

  // The picture: every table with its key and what refers to others.
  const connected = new Map();
  const tie = (object) => connected.set(object, (connected.get(object) ?? 0) + 1);
  for (const [object, { relations }] of shapes) for (const { target } of relations) {
    tie(object);
    if (target) tie(target);
  }
  const candidates = [...shapes.keys()].filter((object) => object.type === "table" || shapes.get(object).relations.length);
  const drawn = candidates.length > MOST_TABLES ? candidates.filter((object) => connected.has(object)).sort((a, b) => connected.get(b) - connected.get(a) || byName(a, b)).slice(0, MOST_TABLES) : candidates;
  const nodes = new Map();
  const node = (object, name) => {
    const id = object?.key ?? `?${name}`;
    if (!nodes.has(id)) {
      const shape = shapes.get(object);
      const refers = shape ? [...new Set(shape.relations.map(({ field }) => field))].filter((field) => !shape.key.includes(field)) : [];
      nodes.set(id, {
        path: id, app: object ? index.appOf(object) : "", type: "table", ...box(object && color(object)),
        ...(object && !object.externalSymbol ? {} : { dash: 4 }),
        label: [object ? `${object.type}${object.id ? ` ${object.id}` : ""}` : "table", object?.name ?? name, ...(shape?.key ?? []).map((field) => `PK ${field}`), ...refers.slice(0, 8).map((field) => `→ ${field}`), ...(refers.length > 8 ? [`and ${refers.length - 8} more`] : [])].join("\n")
      });
    }
    return id;
  };
  const edges = new Map();
  for (const object of drawn) {
    const from = node(object);
    for (const { field, target, name } of shapes.get(object).relations) {
      if (candidates.length > MOST_WITH_OTHERS && (!target || target.externalSymbol)) continue;
      if (candidates.length > MOST_TABLES && target && shapes.has(target) && !drawn.includes(target)) continue;
      const to = node(target, name);
      const key = `${from}\n${to}`;
      (edges.get(key) ?? edges.set(key, { from, to, kind: "relates", color: NEUTRAL, fields: new Set() }).get(key)).fields.add(field);
    }
  }
  const picture = nodes.size > 1
    ? await image({ direction: "right", groups: grouped(nodes.values(), app), edges: [...edges.values()].map(({ fields, ...edge }) => ({ ...edge, label: some([...fields], 2), tooltip: [...fields].join(", ") })) }, "", "Data model")
    : [];

  const writers = (object) => {
    const by = new Set();
    for (const edge of index.to(object, "writes")) {
      const from = index.byKey.get(edge.from);
      if (from && !edge.temporary && !index.forTests(from)) by.add(from);
    }
    return [...by].sort(byName);
  };
  const relations = [...shapes].flatMap(([object, { relations: own }]) => own.map((relation) => [object, relation]));
  const spread = tables.flatMap((object) => shapes.get(object).fields.map(({ name }) => {
    const { code: written } = reader.writers()(object, name);
    return { object, name, by: [...new Set(written.map(({ object: from }) => from))].filter((from) => !index.forTests(from)).sort(byName) };
  })).filter(({ by }) => by.length > 1).sort((a, b) => b.by.length - a.by.length || a.object.name.localeCompare(b.object.name) || a.name.localeCompare(b.name));
  return [
    ...(picture.length ? [`${candidates.length > drawn.length ? `The ${drawn.length} tables with the most relations.` : "Every table with its key (PK) and the fields that refer to another table (→)."}`, "", ...picture] : []),
    ...(tables.length ? ["## Tables", "", "What each table refers to, and which code writes its records.", "",
      table(["Table", "Purpose?", "Key", "Refers to?", "Written by?"], tables.map((object) => [ref(object), purpose(object), shapes.get(object).key.map(code).join(", "), some([...new Set(shapes.get(object).relations.map(targetRef))]), some(writers(object).map((from) => ref(from)), 5)])), ""] : []),
    ...(extensions.length ? ["## Extended tables", "", "The tables of other apps this app adds fields to.", "",
      table(["Table", "App?", "With", "Fields"], extensions.map((object) => {
        const base = index.ownTable(object);
        const name = base?.name ?? index.from(object, "extends")[0]?.unresolved?.name;
        return [base ? ref(base) : prose(name), base ? appRef(index.appOf(base)) : "", ref(object), some(shapes.get(object).fields.map(({ name: field }) => code(field)), 12)];
      })), ""] : []),
    ...(relations.length ? ["## Relations", "", "Each field that takes its value from another table. A condition means: only for some records.", "",
      table(["Table", "Field", "Refers to", "Its field?", "Condition?"], relations.map(([object, relation]) => [ref(object), code(relation.field), targetRef(relation), relation.targetField && code(relation.targetField), relation.conditional ? "yes" : ""])), ""] : []),
    ...(spread.length ? ["## Written in many places", "", "The fields more than one object sets: who changes a rule about them has to look at each. The page of a table has every field.", "",
      table(["Table", "Field", "Objects:", "Code"], spread.slice(0, MOST_ROWS).map(({ object, name, by }) => [ref(object), code(name), by.length, some(by.map((from) => ref(from)), 6)])), ""] : [])
  ];
}

// ------------------------------------------------------------------- flows
const anchorOf = (title) => title.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/gu, "-");

async function flowsPage({ index, reader, objects, app, ref, typed, appRef, color, image }) {
  const { starts, flowFrom } = reader.flows();
  const found = starts(objects);
  const captionOf = (value) => ownCaption(alText(value)?.text, "");
  const sections = [
    ["Actions", "What a user sets off on a page.", found.actions.map((start) => ({ ...start, title: `${start.record.owner.name}: ${start.action ?? (start.field ? `${start.field} (${start.record.procedure.name})` : start.trigger)}`, by: `${typed(start.record.owner)}${start.caption && captionOf(start.caption) ? `, "${prose(captionOf(start.caption))}"` : ""}` }))],
    ["Events of other apps", "What the app does when another app raises an event.", found.events.map((start) => ({ ...start, title: `${start.name}: ${start.event}`, by: `${start.publisher ? typed(start.publisher) : `${start.type} ${prose(start.name)}`}, ${code(start.record.procedure.name)} in ${typed(start.record.owner)}` }))],
    ["In the background", "What runs without a user.", found.background.map((start) => ({ ...start, title: `${start.record.owner.name}: ${start.record.procedure.name}`, by: `${typed(start.record.owner)}, ${start.by}` }))]
  ].filter(([, , list]) => list.length);
  if (!sections.length) return undefined;
  const flows = new Map(sections.flatMap(([, , list]) => list).map((start) => [start, flowFrom(start.record)]));
  // To open a page is on every page; it says nothing here.
  for (const section of sections) section[2] = section[2].filter((start) => flows.get(start).acts || flows.get(start).apps.length > 1);
  for (const [start] of flows) if (!sections.some(([, , list]) => list.includes(start))) flows.delete(start);
  if (!flows.size) return undefined;
  const told = new Set([...flows].sort(([a, x], [b, y]) => y.count - x.count || a.title.localeCompare(b.title)).slice(0, MOST_FLOWS).map(([start]) => start));
  const taken = new Map();
  const lines = ["The way through the code in the order of the source, over objects and apps. Conditions are not evaluated: a flow says what can happen. What writes nothing, raises nothing, and opens nothing is left out, and so is an action that only opens a page.", ""];
  let pictures = 0;

  const say = (steps, depth, from) => steps.flatMap((step) => {
    const pad = "  ".repeat(depth);
    const where = (object) => `${typed(object)}${index.appOf(object) !== index.appOf(from) && index.appOf(object) ? ` (app ${appRef(index.appOf(object))})` : ""}`;
    const target = step.object ? ref(step.object) : prose(step.name);
    const inner = (more, next = depth + 1) => step.inner.flatMap(({ record, steps: below }) => say(below, next + more, record.owner));
    const again = step.inner[0]?.again ? " (as above)" : "";
    const listed = () => step.inner.flatMap(({ record, again: seen, steps: below }) => [`${pad}  - ${code(record.procedure.name)} in ${where(record.owner)}${seen ? " (as above)" : ""}`, ...say(below, depth + 2, record.owner)]);
    switch (step.kind) {
      case "commits": return [`${pad}- **commits**`];
      case "asks": return [`${pad}- asks the user to confirm`];
      case "http": return [`${pad}- calls an external service`];
      case "writes": return [`${pad}- **${step.verb}** ${target}${step.inner.length ? `, which runs ${step.inner.map(({ record }) => code(record.procedure.name)).join(", ")}${again}` : ""}`, ...inner(0)];
      case "validates": return [`${pad}- validates ${code(step.field)} of ${target}${again}`, ...inner(0)];
      case "runs": return [`${pad}- runs ${step.type} ${target}${again}`, ...inner(0)];
      case "starts": return [`${pad}- starts ${step.type} ${target} in a session of its own${again}`, ...inner(0)];
      case "opens": return [`${pad}- opens ${step.type} ${target}`];
      case "raises": return [`${pad}- raises ${code(step.name)} of ${where(step.object)}${step.inner.length ? ", heard by:" : ", which nothing here listens to"}`, ...listed()];
      case "chooses": return [`${pad}- calls ${code(step.name)} of ${where(step.object)}, which is one of:`, ...listed()];
      default: return [`${pad}- calls ${code(step.name)}${step.object === from ? "" : ` in ${where(step.object)}`}${again}`, ...inner(0)];
    }
  });

  for (const [title, summary, list] of sections) {
    if (!list.length) continue;
    list.sort((a, b) => a.title.localeCompare(b.title) || a.record.owner.name.localeCompare(b.record.owner.name));
    for (const start of list) {
      if (!told.has(start)) continue;
      const base = anchorOf(start.title);
      const count = taken.get(base) ?? 0;
      taken.set(base, count + 1);
      start.anchor = count ? `${base}-${count}` : base;
    }
    lines.push(`## ${title}`, "", summary, "");
    lines.push(table(["Flow", "Writes?", "Commits:?", "External service?", "Apps?"], list.slice(0, MOST_ROWS * 3).map((start) => {
      const flow = flows.get(start);
      return [start.anchor ? `[${prose(start.title)}](#${start.anchor})` : prose(start.title), some(flow.tables.map(({ object, name }) => (object ? ref(object) : prose(name))), 5), flow.commits || "", flow.http ? "yes" : "", flow.apps.length > 1 ? flow.apps.filter((name) => name !== app).map(appRef).join(", ") : ""];
    })), "");
    for (const start of list) {
      if (!start.anchor) continue;
      const flow = flows.get(start);
      lines.push(`### ${prose(start.title)}`, "", `On: ${start.by}.`, "");
      const scene = pictures < MOST_FLOW_PICTURES ? flowScene(index, flow, app, color) : undefined;
      if (scene) lines.push(...await image(scene, `-${++pictures}`, start.title));
      lines.push(...say(flow.steps, 0, start.record.owner), "");
      if (flow.cut) lines.push("The flow goes further than what is told here.", "");
    }
  }
  return lines;
}

/** The objects a flow goes through, with the number of the step that leads to each; nothing for a flow of two boxes. */
function flowScene(index, flow, app, color) {
  const nodes = new Map();
  const edges = new Map();
  let count = 0;
  const node = (object, name, type, detail) => {
    const id = object?.key ?? `?${type} ${name}`;
    const known = nodes.get(id) ?? nodes.set(id, { path: id, app: object ? index.appOf(object) : "", type, name: object?.name ?? name, details: new Set(), ...box(object && color(object)), ...(object && !object.externalSymbol ? {} : { dash: 4 }) }).get(id);
    if (detail) known.details.add(detail);
    return id;
  };
  const edge = (from, to, kind) => {
    if (from === to) return;
    const key = `${from}\n${to}\n${kind}`;
    count++;
    if (!edges.has(key)) edges.set(key, { from, to, kind, label: `${count} ${kind}`, color: kind === "raises" ? "#D97706" : ["inserts", "modifies", "deletes", "renames"].includes(kind) ? "#B91C1C" : NEUTRAL });
  };
  const go = (record, steps) => {
    const from = node(record.owner, record.owner.name, record.owner.type, record.procedure.action ?? record.procedure.name);
    for (const step of steps) {
      const said = step.kind === "writes" ? step.verb : step.kind === "chooses" ? "calls" : step.kind;
      if (step.kind === "http") edge(from, node(undefined, "External service", "http"), "calls");
      else if (step.object || step.name) {
        if (step.kind === "raises") {
          node(step.object, step.name, step.type, step.name);
          if (step.object !== record.owner) edge(from, step.object.key, "calls");
          for (const { record: next } of step.inner) edge(step.object.key, node(next.owner, next.owner.name, next.owner.type, next.procedure.name), "raises");
        } else if (step.kind === "chooses") for (const { record: next } of step.inner) edge(from, node(next.owner, next.owner.name, next.owner.type, next.procedure.name), "calls");
        else edge(from, node(step.object, step.name, step.type, step.kind === "calls" ? step.name : undefined), said);
      }
      for (const { record: next, steps: below } of step.inner) go(next, below);
    }
  };
  go(flow.record, flow.steps);
  if (nodes.size < 3 || nodes.size > 30) return undefined;
  return {
    direction: "right",
    groups: grouped([...nodes.values()].map(({ details, name, type, ...rest }) => ({ ...rest, type, label: [type, name, ...[...details].slice(0, 5)].join("\n") })), app),
    edges: [...edges.values()]
  };
}

// ------------------------------------------------------------- permissions
function permissionsPage({ index, reader, objects, app, ref, typed, appRef, purpose }) {
  const mine = new Set(objects);
  const sets = objects.filter(({ type }) => type === "permissionset").sort(byName);
  const others = index.own.filter((object) => object.type === "permissionset" && !mine.has(object) && !index.forTests(object) && [...reader.granted(object).tables.values(), ...reader.granted(object).objects.values()].some(({ object: on }) => mine.has(on))).sort(byName);
  const rights = elevated(index, objects);
  const all = [...sets, ...others];
  if (!all.length && !rights.length) return undefined;
  const head = (set) => `${ref(set)}${mine.has(set) ? "" : ` (${appRef(index.appOf(set))})`}`;
  const lines = [];
  if (sets.length) {
    lines.push("## Permission sets", "", "What is given to users, and the sets each of them includes.", "",
      table(["Permission set", "Purpose?", "Assignable", "Includes?"], sets.map((set) => [ref(set), purpose(set), set.assignable ? "yes" : "no", some(reader.granted(set).includes.map(({ object, name }) => (object ? ref(object) : prose(name))))])), "");
  }
  /** Rows of things, columns of sets, a few sets at a time; a set that gives nothing here is no column. */
  const matrix = (first, rows, rightsOf) => {
    const given = all.filter((set) => rows.some((row) => rightsOf(set, row)));
    const used = rows.filter((row) => given.some((set) => rightsOf(set, row)));
    for (let at = 0; at < given.length; at += SETS_IN_A_ROW) {
      const some = given.slice(at, at + SETS_IN_A_ROW);
      lines.push(table([first, ...some.map(head)], used.filter((row) => some.some((set) => rightsOf(set, row))).map((row) => [row.said, ...some.map((set) => rightsOf(set, row))])), "");
    }
  };
  const collect = (part) => {
    const rows = new Map();
    for (const set of all) for (const [key, entry] of reader.granted(set)[part]) if (mine.has(entry.object) || mine.has(set)) rows.set(key, { key, ...entry, own: mine.has(entry.object) });
    return [...rows.values()];
  };
  const tables = collect("tables");
  for (const object of objects) if (object.type === "table" && !/^temporary$/iu.test(object.metadata?.tableType ?? "") && !tables.some((row) => row.object === object)) tables.push({ key: `table:${object.key}`, object, name: object.name, own: true, none: true });
  const order = (a, b) => Number(b.own) - Number(a.own) || String(a.type).localeCompare(String(b.type)) || a.name.localeCompare(b.name);
  const dataRights = (set, { key, own }) => {
    const granted = reader.granted(set);
    return granted.tables.get(key)?.rights || (own || mine.has(set) ? granted.allTables : "");
  };
  if (all.length && tables.length) {
    lines.push("## Tables", "", "R reads, I inserts, M modifies, D deletes. A small letter is an indirect right: only through code that has it.", "");
    matrix("Table", tables.sort(order).map((row) => ({ ...row, said: row.object ? ref(row.object) : prose(row.name) })), dataRights);
    const none = tables.filter((row) => row.own && !all.some((set) => dataRights(set, row)));
    if (none.length) lines.push(`In no permission set: ${none.map(({ object }) => ref(object)).join(", ")}.`, "");
  }
  const run = collect("objects");
  if (run.length) {
    lines.push("## Objects", "", "X: users of the set may run it.", "");
    matrix("Object", run.sort(order).map((row) => ({ ...row, said: row.object ? typed(row.object) : `${row.type} ${prose(row.name)}` })), (set, { key, type }) => reader.granted(set).objects.get(key)?.rights || reader.granted(set).allObjects.get(type) || "");
  }
  if (rights.length) {
    lines.push("## Rights of code", "", "What code may do with data also when its user may not (its `Permissions` property).", "",
      table(["Object", "Rights"], rights.sort((a, b) => byName(a.object, b.object)).map(({ object, entries }) => [typed(object), some(entries.sort((a, b) => a.name.localeCompare(b.name)).map(({ object: on, name, rights: letters }) => `${on ? ref(on) : prose(name)} ${letters}`), 12)])), "");
  }
  return lines.length ? lines : undefined;
}

// -------------------------------------------------------------- operations
function operationsPage({ index, reader, objects, ref, typed, purpose }) {
  const { lifecycle, background, services, setup, storage, telemetry } = operationsOf(index, objects, reader.flows().starts(objects));
  const names = (list) => some([...new Set(list)].map(code));
  const lines = [
    ...(lifecycle.length ? ["## Install and upgrade", "", "The code that runs when the app is installed or gets a new version.", "",
      table(["Codeunit", "When", "Triggers", "Writes?"], lifecycle.sort((a, b) => a.kind.localeCompare(b.kind) || byName(a.object, b.object)).map(({ object, kind, triggers, tables }) => [ref(object), kind, names(triggers), some(tables.map(prose))])), ""] : []),
    ...(background.length ? ["## Jobs", "", "What runs without a user.", "",
      table(["Codeunit", "Purpose?", "Run by"], background.sort((a, b) => byName(a.record.owner, b.record.owner)).map(({ record, by }) => [ref(record.owner), purpose(record.owner), by])), ""] : []),
    ...(services.length ? ["## External services", "", "The code that sends HTTP requests, and the hosts its source names. An address from a setup table is not in it.", "",
      table(["Object", "Procedures", "Hosts?"], services.sort((a, b) => byName(a.object, b.object)).map(({ object, procedures, hosts }) => [typed(object), names(procedures), some(hosts.map(code))])), ""] : []),
    ...(setup.length ? ["## Setup", "", "The tables with one record that say how the app works, and where to fill them in.", "",
      table(["Table", "Purpose?", "Pages?"], setup.sort((a, b) => byName(a.table, b.table)).map(({ table: object, pages }) => [ref(object), purpose(object), some(pages.sort(byName).map((page) => ref(page)))])), ""] : []),
    ...(storage.length ? ["## Isolated storage", "", "The code that stores values apart from the tables, such as keys and passwords.", "",
      table(["Object", "Procedures"], storage.sort((a, b) => byName(a.object, b.object)).map(({ object, procedures }) => [typed(object), names(procedures)])), ""] : []),
    ...(telemetry.length ? ["## Telemetry", "", "The events it sends, by their ID.", "",
      table(["ID", "Message?", "Sent by"], telemetry.map(({ object, id, message, procedure }) => [code(id), prose(message), `${ref(object)} (${code(procedure)})`])), ""] : [])
  ];
  return lines.length ? lines : undefined;
}

// ----------------------------------------------------- public and internal
async function visibilityPage({ index, reader, objects, ref, appRef, app, file, map }) {
  const { points, uses } = reader.visibility();
  const mine = new Map(objects.map((object) => [object.key, object]));
  const parents = new Map(points.map((point) => [point.id, point.kind === "object" ? point.id : point.parent]));
  const own = points.filter((point) => mine.has(parents.get(point.id)));
  const members = new Map();
  for (const point of own) if (point.kind !== "object") (members.get(point.parent) ?? members.set(point.parent, []).get(point.parent)).push(point);
  // Who uses an object, or a member of it, by the app.
  const usersOf = new Map();
  for (const { from, to } of uses) {
    const [a, b] = [index.byKey.get(parents.get(from)), index.byKey.get(parents.get(to))];
    if (a && b && a !== b && !index.forTests(a)) (usersOf.get(b.key) ?? usersOf.set(b.key, new Set()).get(b.key)).add(a);
  }
  const users = (key, other) => [...(usersOf.get(key) ?? [])].filter((object) => (index.appOf(object) !== app) === other);
  const kinds = [["Objects", "object"], ["Procedures", "procedure"], ["Events", "event"], ["Fields", "field"]];
  const names = (key, kind, level) => some([...new Set((members.get(key) ?? []).filter((point) => point.kind === kind && point.level === level).map(({ name }) => code(name)))], 10);
  const rows = own.filter(({ kind }) => kind === "object").sort((a, b) => a.name.localeCompare(b.name) || a.type.localeCompare(b.type));
  const open = rows.filter(({ level, id, type }) => level === "public" && (names(id, "procedure", "public") || names(id, "event", "public") || ["interface", "enum"].includes(type) || users(id, true).length));
  const inside = rows.filter(({ level, id }) => level === "internal" || (members.get(id) ?? []).some((point) => point.level === "internal"));
  const levels = new Set(rows.map(({ level }) => level));
  return [
    // One color says nothing.
    ...(levels.size > 1 ? ["Orange is public, blue is internal.", "", ...await map(file)] : []),
    "## Overview", "", "Public: other apps can use it. Internal: only this app. Local: only the object it is in.", "",
    table(["Level", ...kinds.map(([title]) => `${title}:`)], LEVELS.map((level) => [level, ...kinds.map(([, kind]) => own.filter((point) => point.kind === kind && point.level === level).length)])), "",
    ...(open.length ? ["## Public", "", "What other apps can call, subscribe to, or implement, and the apps of this workspace that do.", "",
      table(["Object", "Type", "Procedures?", "Events?", "Other apps that use it?"], open.map(({ id, type }) => [ref(mine.get(id)), type, names(id, "procedure", "public"), names(id, "event", "public"), [...new Set(users(id, true).map(index.appOf))].sort().map(appRef).join(", ")])), ""] : []),
    ...(inside.length ? ["## Internal", "", "What only this app can use, and how many of its objects do.", "",
      table(["Object", "Type", "Internal", "Used by:"], inside.map(({ id, type, level }) => [ref(mine.get(id)), type, level === "internal" ? "all of it" : some([names(id, "procedure", "internal"), names(id, "event", "internal"), names(id, "field", "internal")].filter(Boolean)), users(id, false).length])), ""] : [])
  ];
}

// ------------------------------------------------------------- refactoring
function refactoringPage({ index, reader, objects, app, ref, typed, appRef }) {
  const mine = new Set(objects);
  const same = reader.copies().filter(({ places }) => places.some(({ record }) => mine.has(record.owner)));
  const apart = splits(index, objects);
  const moved = misplaced(index, objects);
  const logic = pageLogic(index, objects);
  if (!same.length && !apart.length && !moved.length && !logic.length) return undefined;
  const at = ({ record, line }) => `${code(record.procedure.action ?? record.procedure.field ?? record.procedure.name)} in ${ref(record.owner)} (\`${record.owner.file}:${line}\`)`;
  const across = same.some(({ places }) => places.some(({ record }) => index.appOf(record.owner) !== app));
  const home = ({ places }) => {
    const apps = [...new Set(places.map(({ record }) => index.appOf(record.owner)))];
    return apps.length > 1 ? sharedHomes(index, apps).slice(0, 1).map(appRef).join("") || "no app all of them use" : "";
  };
  return [
    "Candidates, each with its reason. They come from the structure of the code: whoever knows the app decides.", "",
    ...(same.length ? ["## Copies", "", `The same statements in more than one place, the most lines first. A local variable with another name is still the same.${across ? " Where several apps have a copy, the last column is the closest app all of them depend on: it could hold the one version." : ""}`, "",
      table(["Lines:", "What", "Where", "One place for it?"], same.slice(0, MOST_ROWS).map((group) => [group.lines, group.whole ? "whole procedure" : "part", some(group.places.map(at), 5), home(group)])), ""] : []),
    ...(apart.length ? ["## Split up", "", "Codeunits with groups of procedures that share nothing: no call, no global variable, no table, and no interface. Each group could be a codeunit of its own.", "",
      ...apart.flatMap(({ object, groups, rest }) => [`### ${prose(object.name)}`, "", `${typed(object)}: ${plural(groups.length, "group")}${rest ? `, and ${plural(rest, "procedure")} in none` : ""}.`, "",
        table(["Group", "Lines:", "Procedures", "Tables?"], groups.map((group, number) => [number + 1, group.lines, some([...new Set(group.routines.map(({ procedure }) => code(procedure.name)))], 8), some(group.tables.map(prose), 6)])), ""])] : []),
    ...(moved.length ? ["## Another place", "", "Objects that have more to do with another app or namespace than with their own, counted in the objects they use or are used by.", "",
      table(["Object", "Is in", "Belongs to", "Relations there:", "Relations here:"], moved.map(({ object, kind, to, there, here }) => [typed(object), kind === "app" ? appRef(index.appOf(object)) : prose(object.namespace), kind === "app" ? appRef(to) : prose(to), there, here])), ""] : []),
    ...(logic.length ? ["## Logic in pages", "", "Code in pages that writes data and is long or has many ways through. In a codeunit, other code and a test could use it too.", "",
      table(["Page", "Procedure", "Lines:", "Complexity:", "Writes"], logic.map(({ record, tables, lines, complexity }) => [ref(record.owner), code(record.procedure.action ? `${record.procedure.action} (${record.procedure.name})` : record.procedure.field ? `${record.procedure.field} (${record.procedure.name})` : record.procedure.name), lines, complexity, tables.map(prose).join(", ")])), ""] : [])
  ];
}

