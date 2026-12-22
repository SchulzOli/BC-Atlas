// The atlas: everything BC Atlas reads from the AL source as ONE graph.
//
// The source code is the only fact. Apps, namespaces, objects, and health
// rules are nodes; what they do with each other are
// relations. Three switches select a part of that graph: a level (how close),
// a viewpoint (which elements and relationships), and a status (what the
// colors say). A story walks through it step by step, and a finding points
// at the nodes it is about. The map of the app (src/app/ui) draws any of it
// as a 2D graph, a diagram, or a 3D graph.
//
// {
//   nodes:     [{ id, kind, label, type?, element, layer, aspect, ...facts }]
//   relations: [{ kind, relationship, access?, reversed?, color, dash? }]   the kinds of relation
//   edges:     [[from, to, relation, weight]]      by index
//   levels, viewpoints, statuses:  what the three switches offer in this project
//   findings:  [{ severity, rule, message, fix?, nodes: [index], file?, line? }]
//   stories:   [{ id, title, summary, kind, steps: [{ title, text, view: { level, viewpoint?, status? }, nodes: [index] }] }]
// }
import { addGuides, GUIDE_COLOR, journeyStories, withGuides } from "./atlas-guides.js";
import path from "node:path";
import { findingKey } from "../against.js";
import { AL_TYPE_ELEMENTS, ELEMENTS, ELEMENT_DEFINITIONS, KIND_ELEMENTS, RELATIONSHIP_DEFINITIONS, RELATION_RELATIONSHIPS, elementOf, relationshipOf } from "../archimate.js";
import { RELATION_STYLES, SYMBOLS } from "../styles.js";
import { createLooks } from "../looks.js";
import { analyzeVisibility, LEVEL_COLORS } from "../visibility.js";
import { purposeOf } from "../coverage.js";
import { appKey } from "../graph/lenses/dependency.js";

const NEUTRAL = "#64748B";
const SEVERITY_COLORS = { error: "#C0392B", warning: "#B7791F", info: "#2A78D6" };
const KIND_COLORS = {
  app: "#0072B2",
  module: "#4E5D78",
  rule: "#B7791F"
};
// Relations the atlas adds to those of the AL source (src/styles.js).
const ATLAS_RELATIONS = {
  "depends on": { color: "#0072B2" },
  declared: { color: "#0072B2" },
  implicit: { color: "#009E73" },
  undeclared: { color: SEVERITY_COLORS.error },
  unresolved: { color: SEVERITY_COLORS.warning, dash: true },
  error: { color: SEVERITY_COLORS.error },
  warning: { color: SEVERITY_COLORS.warning },
  info: { color: SEVERITY_COLORS.info },
  source: { color: "#31783B" },
  documents: { color: GUIDE_COLOR },
  triggers: { color: "#B45309" },
  performs: { color: "#0F766E" },
  defines: { color: "#64748B", dash: true },
  finds: { color: "#64748B" },
  about: { color: "#64748B", dash: true },
  between: { color: "#0072B2" },
  changes: { color: "#0072B2", dash: true }
};


/**
 * What the map can show: three switches in place of a list of lenses.
 *
 * LEVELS      how close: the landscape, the apps, the modules, the objects,
 *             the procedures of one object.
 * VIEWPOINTS  which elements and relationships, by the name of the ArchiMate
 *             viewpoint. `relations` are its kinds of relation ("*": every
 *             relation between objects); only nodes that take part in one show,
 *             `types` keeps objects of these types even when nothing connects
 *             them, `from` keeps only relations that start at these types, and
 *             `kinds` adds kinds of node to the objects.
 * STATUSES    what the colors say, on every level and in every viewpoint.
 *
 * The page and `bca view` resolve a combination in src/app/ui/scene.js.
 */
export const LEVELS = [
  { id: "landscape", title: "Landscape", hint: "how it works, from the application interfaces to the data objects", summary: "How it works, from left to right: the application interfaces, the application components behind them, and the data objects.", form: "diagram", reads: "the objects of the AL source and what they do with each other" },
  { id: "apps", title: "Apps", hint: "the apps and what they use of each other", summary: "The apps of the workspace, the apps they depend on, and what they use of each other.", form: "diagram", kinds: ["app"], relations: ["declared", "implicit", "undeclared", "unresolved"], group: "origin", reads: "`app.json` of every app, its `dependencies`, and the relations between objects of different apps" },
  { id: "modules", title: "Modules", hint: "namespaces and what they use", summary: "Namespaces and what they use of each other.", kinds: ["module"], relations: ["depends on"], group: "app", reads: "the namespaces of the objects and the relations that cross them" },
  { id: "objects", title: "Objects", hint: "every object and every relation", summary: "Every object and every relation between them.", reads: "the objects of the AL source and all their relations: calls, data access, events, extensions, permissions" },
  { id: "procedures", title: "Procedures", hint: "one object from the inside", summary: "The procedures, triggers, and events of one object, and what each of them does with other objects.", reads: "the procedures, triggers, and events of the object and the statements in them" }
];
export const VIEWPOINTS = [
  { id: "layered", title: "Layered", hint: "every element and every relationship", summary: "Every element and every relationship.", relations: "*", reads: "every relation of the AL source" },
  { id: "information", title: "Information Structure", hint: "data objects and the code that uses them", summary: "Data objects and the code that reads, writes, relates, and extends them.", relations: ["reads", "writes", "relates", "extends"], types: ["table", "tableextension"], reads: "tables and the `reads`, `writes`, `relates`, and `extends` relations" },
  { id: "cooperation", title: "Application Cooperation", hint: "what calls, runs, and triggers what", summary: "Which application components call and run which, and which publish events others subscribe to.", relations: ["calls", "runs", "starts", "publishes", "subscribes", "events"], reads: "the procedure calls, `Run`, `StartSession`, and `TaskScheduler.CreateTask` statements in the code, and `[IntegrationEvent]`, `[BusinessEvent]`, and `[EventSubscriber]` procedures" },
  { id: "structure", title: "Application Structure", hint: "interfaces and what implements them", summary: "Application interfaces and what implements them.", relations: ["implements", "selects"], types: ["interface"], reads: "`interface` objects, `implements`, and the `Implementation` of enum values" },
  { id: "usage", title: "Application Usage", hint: "pages, reports, and what they show", summary: "Pages and reports, and what they show, run, and contain.", relations: "*", from: ["page", "pageextension", "pagecustomization", "report", "reportextension"], types: ["page", "report"], reads: "pages, page extensions, reports, their source tables, parts, and actions" },
  { id: "process", title: "Business Process Cooperation", hint: "the user guides and the order they follow", summary: "Who does what: the business roles, the processes the user guides tell in their order, and the pages that serve each.", relations: ["performs", "triggers", "documents"], kinds: ["guide"], form: "diagram",
    // Three columns, from who does it to where: a relation between two processes is their order, top to bottom.
    lanes: [{ key: "role", title: "Business Roles", types: ["permissionset"] }, { key: "process", title: "Business Processes", kinds: ["guide"] }, { key: "interface", title: "Application Interfaces" }],
    reads: "the documented AL UI tests, the permission sets they name, their `[NEXT]` and `[REQUIRES]` links, and the pages their steps use" },
  { id: "motivation", title: "Motivation", hint: "the rules of the check and what they find", summary: "Why something has to change: the rules of the check as constraints, and the objects each has a finding on.", relations: ["finds", "about"], kinds: ["rule", "finding"], form: "diagram",
    lanes: [{ key: "constraint", title: "Constraints", kinds: ["rule"] }, { key: "assessment", title: "Assessments", kinds: ["finding"] }, { key: "object", title: "What they are about" }],
    reads: "the findings of `bca check`: every rule that found something, each finding, and where" },
  { id: "implementation", title: "Implementation and Deployment", hint: "the files of the source and what is written in each", summary: "Where everything is written: the files of the source as artifacts, and the objects each realizes.", relations: ["defines"], kinds: ["file"], form: "diagram",
    lanes: [{ key: "file", title: "Files", kinds: ["file"] }, { key: "object", title: "What is written in them" }], reads: "the `.al` files of the source and the objects in each" },
  { id: "migration", title: "Migration", hint: "two states of Git and what lies between them", summary: "The state compared with and the working copy as plateaus, and the gap between them: what is new, changed, and removed.", relations: ["between", "changes"], kinds: ["plateau", "gap"], reads: "Git: the state compared with (`--against`, or `sources.git.against`) and the working copy" },
  { id: "organization", title: "Organization", hint: "business roles and what they permit", summary: "Permission sets, as business roles, and what they permit and include.", relations: ["permits", "includes"], types: ["permissionset"], reads: "`permissionset` objects, their `Permissions`, and `IncludedPermissionSets`" }
];
/** The numbers of a node: what its size on the map and the columns of the list can show. */
const METRICS = [
  { id: "usedBy", title: "Used by", summary: "Incoming coupling. Of a node: how many nodes use it. Of an app or a namespace: how many objects outside use an object inside. A change can reach each of them." },
  { id: "uses", title: "Uses", summary: "Outgoing coupling. Of a node: how many nodes it uses. Of an app or a namespace: how many objects outside its objects use. It can change with each of them." },
  { id: "relations", title: "Relations", summary: "Used by and uses together: how connected a node is." },
  { id: "instability", title: "Instability", summary: "Uses divided by used by and uses together. Near 0 a node is stable (much depends on it, it depends on little); near 1 it is unstable. The status Coupling colors by it." },
  { id: "cohesion", title: "Cohesion", summary: "Of an app or a namespace: the relations between its objects, plus one, divided by its objects. Below 1 its objects have little to do with each other; the status Cohesion colors by it." },
  { id: "propagation", title: "Propagation", summary: "The share of all objects that depend on a node, directly or through others: how far a change to it reaches. Of an app or a namespace it is the average of its objects. The status Propagation colors by it." },
  { id: "commits", title: "Commits", summary: "How often the file of an object changed in the last 1,000 commits of Git: where it changes often, look first. Read when Git is a source of the project." },
  { id: "lines", title: "Lines of code", summary: "The lines of the object in the AL source." },
  { id: "complexity", title: "Complexity", summary: "The branches in the code of an object: every if, case, and loop adds one." },
  { id: "objects", title: "Objects", summary: "How many objects an app, a namespace, or an area holds." },
  { id: "findings", title: "Findings", summary: "How many findings of the check are on a node." }
];

export const STATUSES = [
  { id: "health", title: "Health", summary: "Each node in the color of its worst finding." },
  { id: "changes", title: "Changes", summary: "What is new, changed, removed, and affected against another state in Git." },
  { id: "guides", title: "Guide reach", summary: "What a user guide documents, what it reaches from there, and what no guide reaches." },
  { id: "permissions", title: "Permissions", summary: "What a permission set permits, and what none does." },
  { id: "coupling", title: "Coupling", summary: "How much depends on a node and how much it depends on: stable, balanced, or unstable." },
  { id: "cohesion", title: "Cohesion", summary: "How much the objects of a namespace or an app have to do with each other: the relations inside against the objects." },
  { id: "propagation", title: "Propagation", summary: "How far a change reaches: the share of all objects that depend on a node, directly or through others." },
  { id: "visibility", title: "Visibility", summary: "What is public, internal, or local." }
];
/** What a lens of earlier versions is now: stories, pages of the documentation, and --open name a view this way. */
export const VIEWS = [
  { id: "landscape", view: { level: "landscape" } },
  { id: "apps", view: { level: "apps" } },
  { id: "modules", view: { level: "modules" } },
  { id: "objects", view: { level: "objects" } },
  ...VIEWPOINTS.slice(1).map(({ id }) => ({ id, view: { level: "objects", viewpoint: id } })),
  ...STATUSES.map(({ id }) => ({ id, view: { level: "objects", status: id } }))
];

const plural = (count, word, many = `${word}s`) => `${Number(count).toLocaleString("en-US")} ${count === 1 ? word : many}`;
const list = (items, most = 4) => (items.length > most ? `${items.slice(0, most).join(", ")}, and ${items.length - most} more` : items.join(", "));

/** What everything is read from: source, apps, symbols, settings. */
export function commonSources({ model, context }) {
  const root = context.projectRoot;
  const relative = (file) => (root ? path.relative(root, file).replaceAll("\\", "/") || file : file);
  const workspace = model.objects.filter(({ externalSymbol }) => !externalSymbol);
  const apps = (model.apps ?? []).filter(({ external }) => !external).map(({ name, version }) => [name, version].filter(Boolean).join(" "));
  const packages = (model.symbolPackages ?? []).map(({ name, version, publisher }) => [publisher, name, version].filter(Boolean).join(" ")).sort();
  const config = context.config?.path;
  return [
    ["AL source", `${plural(model.files ?? 0, "file")} with ${plural(workspace.length, "object")}`],
    ["app.json", apps.length ? apps.join(", ") : "none found"],
    ["Symbol packages", packages.length ? `${packages.length}: ${packages.slice(0, 6).join(", ")}${packages.length > 6 ? ", ..." : ""}` : "none"],
    ["Settings", config ? relative(config) : "no .bca.json; defaults"]
  ];
}

/** A link to a place in the source, from the `sourceUrl` template of .bca.json. */
export function sourceUrl(template, options, file, line) {
  if (!template || !file) return undefined;
  const prefixed = [options.sourcePathPrefix, file.replaceAll("\\", "/")].filter(Boolean).join("/").replaceAll(/\/+/gu, "/");
  return template
    .replaceAll("{file}", prefixed)
    .replaceAll("{line}", String(line ?? 1))
    .replaceAll("{ref}", options.sourceRef ?? "main");
}

/** Collects nodes and relations by name, and hands out their indexes. */
function builder(looks = createLooks({}, ATLAS_RELATIONS)) {
  const nodes = [];
  // What .bca.json leaves out (`show: false` of elements and relationships), counted: Setup can show it again.
  const hidden = { types: new Map(), relations: new Map() };
  const count = (map, key, by = 1) => map.set(key, (map.get(key) ?? 0) + by);
  const index = new Map();
  const relations = [];
  const relationIndex = new Map();
  const edges = [];
  const seen = new Map();
  return {
    nodes,
    relations,
    edges,
    hidden,
    looks,
    has: (id) => index.has(id),
    at: (id) => index.get(id),
    node(node) {
      if (!index.has(node.id)) {
        // Every node is an ArchiMate element (src/archimate.js).
        const element = elementOf(node);
        const type = node.kind === "object" ? node.type : node.kind;
        if (!looks.type(type, element.element).show) {
          count(hidden.types, type);
          return undefined;
        }
        index.set(node.id, nodes.length);
        nodes.push({ ...node, ...element });
      }
      return index.get(node.id);
    },
    edge(from, to, kind, weight = 1) {
      const a = index.get(from);
      const b = index.get(to);
      if (a === undefined || b === undefined || a === b) return;
      if (!relationIndex.has(kind)) {
        const style = looks.relation(kind);
        if (!style.show) {
          relationshipOf(kind);
          count(hidden.relations, kind, weight);
          return;
        }
        relationIndex.set(kind, relations.length);
        relations.push({ kind, ...relationshipOf(kind), color: style.color, ...(style.dash ? { dash: true } : {}) });
      }
      const relation = relationIndex.get(kind);
      const key = `${a}>${b}>${relation}`;
      if (seen.has(key)) edges[seen.get(key)][3] += weight;
      else {
        seen.set(key, edges.length);
        edges.push([a, b, relation, weight]);
      }
    }
  };
}

const compact = (object) => Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && value !== "" && value !== null));

/** The objects of the source, their apps and namespaces, and what they do with each other. */
async function structure(workspace, graph) {
  const [{ model, options, context }, levels, index] = await Promise.all([workspace.model(), workspace.levels(), workspace.objectIndex()]);
  const appLabel = new Map(levels.app.nodes.map(({ id, label }) => [id, label]));
  const raw = new Map(model.objects.map((object) => [object.key, object]));
  const summary = new Map(index.list.map((object) => [object.id, object]));
  let visibility = new Map();
  try {
    visibility = new Map(analyzeVisibility(model).points.filter(({ kind }) => kind === "object").map((point) => [point.id, point]));
  } catch {
    // Without levels the status Visibility colors by type.
  }

  // Objects of the workspace, and those of other apps that the workspace refers to.
  const referred = new Set();
  const workspaceIds = new Set(levels.object.nodes.filter(({ origin }) => origin === "workspace").map(({ id }) => id));
  for (const edge of levels.object.edges) {
    if (workspaceIds.has(edge.source)) referred.add(edge.target);
    if (workspaceIds.has(edge.target)) referred.add(edge.source);
  }
  const namespaces = new Map();
  for (const node of levels.object.nodes) {
    const own = node.origin === "workspace";
    if (!own && !referred.has(node.id)) continue;
    const object = raw.get(node.id);
    const level = visibility.get(node.id);
    const meta = object?.metadata;
    graph.node(compact({
      id: node.id,
      kind: "object",
      label: node.label,
      type: node.type,
      color: own ? graph.looks.type(node.type).color : "#94A3B8",
      objectId: node.objectId,
      namespace: node.namespace,
      app: appLabel.get(node.app),
      external: own ? undefined : true,
      file: node.file,
      line: object?.location?.line ?? node.line,
      url: sourceUrl(options.sourceUrl, options, node.file, object?.location?.line ?? node.line),
      level: level?.level,
      canBe: level?.canBe,
      why: level?.why,
      caption: meta?.caption,
      // What it is for: its /// summary, else what its teaching tip or its description says.
      about: purposeOf(object),
      access: meta?.access,
      obsolete: meta?.obsolete?.state,
      // A test codeunit tests the app; it is not part of how the app works.
      test: /^test/iu.test(meta?.subtype ?? "") ? true : undefined,
      lines: meta?.size?.lines,
      procedures: meta?.size?.procedures,
      events: meta?.size?.events,
      complexity: meta?.complexity?.total,
      uses: summary.get(node.id)?.uses,
      usedBy: summary.get(node.id)?.usedBy
    }));
    if (own && node.namespace) {
      const key = `module::${node.app}::${node.namespace}`;
      const entry = namespaces.get(key) ?? namespaces.set(key, { id: key, namespace: node.namespace, app: appLabel.get(node.app), objects: 0 }).get(key);
      entry.objects++;
    }
  }
  const moduleOf = (node) => (node?.origin === "workspace" && node.namespace ? `module::${node.app}::${node.namespace}` : undefined);
  const objectNode = new Map(levels.object.nodes.map((node) => [node.id, node]));
  for (const module of namespaces.values()) {
    graph.node({ id: module.id, kind: "module", label: module.namespace, color: KIND_COLORS.module, app: module.app, objects: module.objects });
  }
  for (const edge of levels.object.edges) {
    for (const [kind, weight] of Object.entries(edge.kinds ?? { uses: edge.weight ?? 1 })) graph.edge(edge.source, edge.target, kind, weight);
    const from = moduleOf(objectNode.get(edge.source));
    const to = moduleOf(objectNode.get(edge.target));
    if (from && to && from !== to) graph.edge(from, to, "depends on", edge.weight ?? 1);
  }

  // Apps and what they use of each other; what each is for is in its app.json.
  const manifests = new Map((model.apps ?? []).map((app) => [appKey(app), app]));
  for (const app of levels.app.nodes) {
    const own = app.origin === "workspace";
    if (!own && !levels.app.edges.some((edge) => edge.source === app.id || edge.target === app.id)) continue;
    graph.node(compact({
      id: `app::${app.id}`,
      kind: "app",
      label: app.label,
      color: own ? KIND_COLORS.app : "#94A3B8",
      origin: own ? "This workspace" : "Dependencies",
      external: own ? undefined : true,
      about: own ? manifests.get(app.id)?.description ?? manifests.get(app.id)?.brief : undefined,
      brief: own ? manifests.get(app.id)?.brief : undefined,
      publisher: app.publisher,
      version: app.version,
      objects: app.objectCount
    }));
  }
  for (const edge of levels.app.edges) {
    const kind = edge.dependency === "intra-app" ? undefined : edge.dependency ?? "declared";
    if (kind) graph.edge(`app::${edge.source}`, `app::${edge.target}`, kind, edge.weight ?? 1);
  }

  return { model, context, levels };
}

/** The health findings: every rule a node, pointing at the objects it found. */
async function health(workspace, graph, findings, out = new Set()) {
  const report = await workspace.healthReport();
  for (const finding of report.findings) {
    // A rule .bca.json says does not count here (`important: false`) is no finding of the view; `bca check` still reports it.
    if (out.has(finding.rule.toLowerCase().replace(/[\s_-]+/gu, ""))) continue;
    const rule = `rule::${finding.rule}`;
    graph.node({ id: rule, kind: "rule", label: finding.rule, color: SEVERITY_COLORS[finding.severity] ?? NEUTRAL, severity: finding.severity });
    const target = finding.object && graph.has(finding.object) ? finding.object : undefined;
    if (target) graph.edge(rule, target, finding.severity);
    // A finding about several objects, such as a cycle, is on each of them.
    const members = (finding.keys ?? []).filter((key) => key !== target && graph.has(key));
    for (const member of members) graph.edge(rule, member, finding.severity);
    // The finding itself is an assessment: of one place, by one rule.
    const assessment = `finding::${findings.length}`;
    graph.node({ id: assessment, kind: "finding", label: finding.message.length > 72 ? `${finding.message.slice(0, 70).trimEnd()}…` : finding.message, color: SEVERITY_COLORS[finding.severity] ?? NEUTRAL, severity: finding.severity, about: finding.message, file: finding.file?.replaceAll("\\", "/"), line: finding.line });
    if (graph.has(assessment)) {
      graph.edge(rule, assessment, "finds");
      if (target) graph.edge(assessment, target, "about");
      for (const member of members) graph.edge(assessment, member, "about");
    }
    findings.push(compact({
      severity: finding.severity,
      rule: finding.rule,
      message: finding.message,
      fix: finding.fix ?? finding.help,
      nodes: [graph.at(rule), ...(target ? [graph.at(target)] : []), ...members.map((member) => graph.at(member))].filter((at) => at !== undefined),
      // With forward slashes on every system, so the same source gives the same pages.
      file: finding.file?.replaceAll("\\", "/"),
      line: finding.line,
      origin: "health"
    }));
  }
  // A rule is as severe as its worst finding.
  const rank = { error: 3, warning: 2, info: 1 };
  for (const finding of findings) {
    const node = graph.nodes[finding.nodes[0]];
    if (node?.kind === "rule" && (rank[finding.severity] ?? 0) > (rank[node.severity] ?? 0)) {
      node.severity = finding.severity;
      node.color = SEVERITY_COLORS[finding.severity];
    }
  }
  return report;
}

/** The stories: walks through the graph that explain, document, test, and demonstrate the system. */
function stories({ graph, findings, report, title }) {
  const result = [];
  const { nodes, edges, relations } = graph;
  const objects = nodes.map((node, index) => ({ node, index })).filter(({ node }) => node.kind === "object" && !node.external);
  const relationOf = (kind) => relations.findIndex((relation) => relation.kind === kind);
  const ends = (kinds) => {
    const wanted = new Set(kinds.map(relationOf).filter((position) => position >= 0));
    const found = new Set();
    for (const [from, to, relation] of edges) {
      if (!wanted.has(relation)) continue;
      found.add(from);
      found.add(to);
    }
    return [...found];
  };
  const names = (indexes, most) => list(indexes.map((index) => nodes[index].label), most);
  const ofType = (...types) => objects.filter(({ node }) => types.includes(node.type)).map(({ index }) => index);

  // 1. The system, from the outside in.
  const tour = [];
  const byType = new Map();
  for (const { node } of objects) byType.set(node.type, (byType.get(node.type) ?? 0) + 1);
  const apps = nodes.map((node, index) => ({ node, index })).filter(({ node }) => node.kind === "app" && !node.external);
  // First how it works: the application interfaces, the components behind them, and the data objects.
  const own = objects.filter(({ node }) => !node.test);
  const of = (element) => own.filter(({ node }) => node.element === element).length;
  const parts = [
    [of("ApplicationInterface"), "application interface"],
    [of("ApplicationComponent"), "application component"],
    [of("DataObject"), "data object"]
  ].filter(([count]) => count);
  tour.push({
    title: "How it works",
    text: `From left to right: ${parts.map(([count, one, many]) => plural(count, one, many)).join(", ")}. The interfaces run the components, and the components read and write the data objects. A line leads from what uses to what is used.`,
    view: { level: "landscape" },
    nodes: []
  });
  tour.push({
    title,
    text: `${plural(objects.length, "object")} in ${plural(apps.length, "app")}: ${[...byType].sort((a, b) => b[1] - a[1]).map(([type, count]) => `${count} ${type}${count === 1 ? "" : "s"}`).join(", ")}. Every dot is one of them, every line something one does with another. All of it is read from the AL source.`,
    view: { level: "objects" },
    nodes: []
  });
  if (apps.length > 1) {
    tour.push({ title: "The apps", text: `${names(apps.map(({ index }) => index), 6)}. A line is what one app uses of another.`, view: { level: "apps" }, nodes: apps.map(({ index }) => index) });
  }
  const hubs = objects.slice().sort((a, b) => ((b.node.uses ?? 0) + (b.node.usedBy ?? 0)) - ((a.node.uses ?? 0) + (a.node.usedBy ?? 0))).slice(0, 5).filter(({ node }) => (node.uses ?? 0) + (node.usedBy ?? 0) > 0);
  if (hubs.length) {
    tour.push({ title: "What everything depends on", text: `${hubs.map(({ node }) => `${node.label} (used by ${node.usedBy ?? 0}, uses ${node.uses ?? 0})`).join("; ")}. A change here reaches furthest.`, view: { level: "objects" }, nodes: hubs.map(({ index }) => index) });
  }
  const tables = ofType("table", "tableextension");
  if (tables.length) {
    tour.push({ title: "The data", text: `${plural(tables.length, "table")}: ${names(tables, 6)}. Orange lines write, blue lines read.`, view: { level: "objects", viewpoint: "information" }, nodes: tables });
  }
  const eventful = ends(["publishes", "subscribes", "events"]);
  if (eventful.length) tour.push({ title: "Events", text: `${names(eventful, 6)} publish events or subscribe to them. This is where other code can step in without changing these objects.`, view: { level: "objects", viewpoint: "cooperation" }, nodes: eventful });
  const interfaces = ofType("interface");
  if (interfaces.length) tour.push({ title: "Contracts", text: `${plural(interfaces.length, "interface")}: ${names(interfaces, 6)}. What implements an interface can be exchanged.`, view: { level: "objects", viewpoint: "structure" }, nodes: interfaces });
  const pages = ofType("page", "pageextension", "report");
  if (pages.length) tour.push({ title: "The user interface", text: `${plural(pages.length, "page and report", "pages and reports")}: ${names(pages, 6)}.`, view: { level: "objects", viewpoint: "usage" }, nodes: pages });
  const sets = ofType("permissionset");
  if (sets.length) tour.push({ title: "Permissions", text: `${plural(sets.length, "permission set")}: ${names(sets, 6)}.`, view: { level: "objects", viewpoint: "organization" }, nodes: sets });
  const counts = report.counts ?? {};
  tour.push({
    title: report.passed ? "Health: passed" : "Health: failed",
    text: `${plural(counts.error ?? 0, "error")}, ${plural(counts.warning ?? 0, "warning")}, ${counts.info ?? 0} info. ${findings.length ? "Turn on Check to see them on the graph." : "Nothing to fix."}`,
    view: { level: "objects", status: "health" },
    nodes: [...new Set(findings.filter(({ origin }) => origin === "health").flatMap((finding) => finding.nodes))]
  });
  result.push({ id: "system", kind: "tour", title: `What ${title} is`, summary: "The system from the outside in: how it works, then its apps, hubs, data, events, the user interface, and its health.", steps: tour });

  // 2. What to fix, one finding at a time.
  const serious = findings.filter(({ severity }) => severity !== "info");
  const fixes = (serious.length ? serious : findings).slice(0, 40);
  if (fixes.length) {
    result.push({
      id: "fix",
      kind: "check",
      title: "What to fix",
      summary: `${plural(fixes.length, "finding")}, the most severe first, each on the nodes it is about.`,
      steps: fixes
        .slice()
        .sort((a, b) => ({ error: 0, warning: 1, info: 2 })[a.severity] - ({ error: 0, warning: 1, info: 2 })[b.severity])
        .map((finding) => ({
          title: `${finding.severity}: ${finding.rule}`,
          text: `${finding.message}${finding.fix ? ` Fix: ${finding.fix}` : ""}`,
          // The same in two parts, for the card of the story: what is wrong, and what to do.
          ...(finding.fix ? { message: finding.message, fix: finding.fix } : {}),
          view: { level: "objects", status: "health" },
          nodes: finding.nodes,
          status: finding.severity
        }))
    });
  }

  return result;
}

/** The looks as the page reads them: every AL type and relation of the project, shown or left out. */
function looksOf(graph, looks) {
  const types = {};
  const counts = new Map();
  for (const node of graph.nodes) {
    const type = node.kind === "object" ? node.type : node.kind;
    counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  for (const [type, count] of [...counts, ...graph.hidden.types]) {
    const element = (AL_TYPE_ELEMENTS[type] ?? KIND_ELEMENTS[type])?.[0];
    const now = looks.type(type, element);
    const was = looks.typeDefault(type);
    // The settings name AL types; an app, a namespace, a guide, and a rule have their element only.
    types[type] = { element, count, ...now, was: { color: was.color, symbol: was.symbol }, ...(AL_TYPE_ELEMENTS[type] ? { al: true } : {}) };
  }
  // What is inside an object: its symbol and color are set the same way.
  for (const type of ["procedure", "trigger", "subscriber", "action", "event"]) {
    const was = looks.typeDefault(type);
    types[type] ??= { element: AL_TYPE_ELEMENTS[type][0], count: 0, ...looks.type(type), was: { color: was.color, symbol: was.symbol }, al: true, member: true };
  }
  const relations = {};
  const weights = new Map();
  for (const [, , relation, weight] of graph.edges) weights.set(graph.relations[relation].kind, (weights.get(graph.relations[relation].kind) ?? 0) + weight);
  for (const [kind, count] of [...weights, ...graph.hidden.relations]) {
    const was = looks.relationDefault(kind);
    relations[kind] = { relationship: RELATION_RELATIONSHIPS[kind][0], count, ...looks.relation(kind), was: { color: was.color, dash: was.dash } };
  }
  const elements = Object.fromEntries([...new Set(Object.values(types).map(({ element }) => element))].sort().map((name) => [name, looks.element(name)]));
  const relationships = Object.fromEntries([...new Set(Object.values(relations).map(({ relationship }) => relationship))].sort().map((name) => [name, looks.relationship(name)]));
  return { symbols: SYMBOLS, elements, types, relationships, relations };
}

/** `map` of .bca.json as the switches name it: { level, viewpoint, status, form, group, maxNodes }, only what is set and offered. */
function opensWith(map = {}, { levels, viewpoints, statuses }) {
  const plain = (value) => String(value ?? "").toLowerCase().replace(/[\s_-]+/gu, "");
  const viewpoint = map.viewpoint && viewpoints.find(({ id, title }) => plain(id) === plain(map.viewpoint) || plain(title) === plain(map.viewpoint));
  return compact({
    level: levels.some(({ id }) => id === map.level) ? map.level : undefined,
    viewpoint: viewpoint ? viewpoint.id : undefined,
    status: map.status === "none" ? "none" : statuses.some(({ id }) => id === map.status) ? map.status : undefined,
    form: map.form,
    // What holds the nodes together, as the view calls it: a module is a namespace there.
    group: map.groupBy === "module" ? "namespace" : map.groupBy,
    maxNodes: map.maxNodes
  });
}

/**
 * The whole atlas of one analyzed project.
 * @param workspace the analyzed project (workspace.js)
 */
export async function createAtlas(workspace) {
  const settings = (await workspace.model()).context.config?.settings ?? {};
  const looks = createLooks(settings, ATLAS_RELATIONS);
  const graph = builder(looks);
  const findings = [];
  const { model, context } = await structure(workspace, graph);
  // The user guides: a project without documented UI tests has none.
  const guides = await workspace.guides().catch(() => undefined);
  addGuides(graph, guides);
  // The files of the source are artifacts: each realizes the objects written in it.
  for (const node of [...graph.nodes]) {
    if (node.kind !== "object" || node.external || !node.file) continue;
    const file = `file::${node.file}`;
    graph.node({ id: file, kind: "file", label: node.file, color: "#64748B", file: node.file, about: "A file of the AL source." });
    if (graph.has(file)) graph.edge(file, node.id, "defines");
  }
  const report = await health(workspace, graph, findings, new Set(Object.entries(settings.important ?? {}).filter(([, yes]) => !yes).map(([name]) => name.toLowerCase().replace(/[\s_-]+/gu, ""))));
  const overview = await workspace.overview();
  const unread = [...new Set(report.findings.filter(({ rule }) => rule === "parse-error").map(({ file }) => file).filter(Boolean))].sort();
  // What the source names and nobody has symbols for: objects of other apps, known by name only.
  const outside = report.findings.find(({ rule }) => rule === "unresolved-references")?.targets ?? [];
  // Git: what is new, changed, removed, and affected against another state, and how often each object changes.
  const changes = markChanges(graph, await workspace.changes(), (await workspace.model()).options.projectRoot, {
    links: (await workspace.levels()).object.edges,
    // The findings as the check reports them, in the order of `findings`: what makes one the same in two states.
    keys: (await workspace.health()).report.findings.map(findingKey),
    findings,
    summary: report.summary,
    guides: guides?.guides?.length ?? 0
  });

  // Compared with another state: the two states are plateaus, and what differs is the gap between them.
  if (changes) {
    const [was, now, gap] = [`plateau::${changes.against}`, "plateau::working copy", `gap::${changes.against}`];
    const { counts } = changes;
    graph.node({ id: was, kind: "plateau", label: changes.against, color: "#64748B", about: "The state of Git the working copy is compared with." });
    graph.node({ id: now, kind: "plateau", label: "Working copy", color: "#0072B2", about: "The source as it is on disk now." });
    graph.node({ id: gap, kind: "gap", label: `${changes.against} to the working copy`, color: "#B7791F", about: `${counts.new} new, ${counts.changed} changed, and ${counts.removed} removed objects; ${counts.affected} more use what changed.` });
    if (graph.has(gap)) {
      for (const plateau of [was, now]) if (graph.has(plateau)) graph.edge(gap, plateau, "between");
      for (const node of [...graph.nodes]) if (node.kind === "object" && ["new", "changed", "removed"].includes(node.change)) graph.edge(gap, node.id, "changes");
    }
  }

  // What the switches offer: a level, a viewpoint, or a status with nothing in it is left out.
  const kinds = new Set(graph.nodes.map(({ kind }) => kind));
  const present = new Set(graph.relations.map(({ kind }) => kind));
  // "*": every kind of relation that connects two objects.
  const between = new Set(graph.edges.filter(([from, to]) => graph.nodes[from].kind === "object" && graph.nodes[to].kind === "object").map(([, , relation]) => relation));
  const objectRelations = graph.relations.filter((_, relation) => between.has(relation)).map(({ kind }) => kind);
  const levels = LEVELS.filter((level) => !level.kinds || level.kinds.every((kind) => kinds.has(kind)))
    .map((level) => (level.relations ? { ...level, relations: level.relations.filter((kind) => present.has(kind)) } : level));
  const viewpoints = withGuides(VIEWPOINTS.filter(({ relations }) => relations === "*" || relations.some((kind) => present.has(kind)))
    .map((viewpoint) => ({ ...viewpoint, relations: viewpoint.relations === "*" ? objectRelations : viewpoint.relations.filter((kind) => present.has(kind)) })), graph);
  const has = {
    health: true,
    changes: Boolean(changes),
    cohesion: true,
    propagation: true,
    guides: kinds.has("guide"),
    permissions: present.has("permits"),
    coupling: true,
    visibility: graph.nodes.some(({ level }) => level)
  };
  // What .bca.json says does not count here (`important: false`) is no status.
  const plainName = (value) => String(value ?? "").toLowerCase().replace(/[\s_-]+/gu, "");
  const out = new Set(Object.entries(settings.important ?? {}).filter(([, yes]) => !yes).map(([name]) => plainName(name)));
  const counts = ({ id, title }) => !out.has(plainName(id)) && !out.has(plainName(title));
  const statuses = STATUSES.filter(({ id }) => has[id]).filter(counts);

  const opens = opensWith(settings.map, { levels, viewpoints, statuses });
  // Every AL type and relation of the project, also those .bca.json leaves out: Setup lists them all.
  const looked = looksOf(graph, looks);

  return {
    title: overview.title,
    version: overview.version,
    live: overview.live,
    updatedAt: overview.updatedAt,
    summary: {
      apps: report.summary.apps.length,
      files: report.summary.files,
      objects: report.summary.objects,
      relations: report.summary.relationships,
      health: { passed: report.passed, failOn: report.failOn, ...report.counts },
      // The AL UI tests a guide is written from, those without documentation, and the pages no guide shows.
      ...(guides ? { uiTests: { documented: guides.guides?.length ?? 0, undocumented: guides.undocumented?.length ?? 0 }, pages: { uncovered: guides.uncovered?.length ?? 0 } } : {})
    },
    sources: commonSources({ model, context }),
    config: overview.config,
    // The named filters of .bca.json: the page lists them, and an exported file takes them along.
    filters: context.config?.settings?.filters ?? {},
    // What Setup shows of the check: what it fails on, and every rule with its definition, severity, and threshold.
    check: { failOn: report.failOn, rules: report.rules },
    // What the words of the map mean: the metrics, and the ArchiMate elements and relationships in use.
    glossary: {
      metrics: METRICS,
      elements: Object.fromEntries(Object.keys(looked.elements).map((element) => [element, ELEMENT_DEFINITIONS[element] ?? ""])),
      // The layer and the aspect of each element.
      places: Object.fromEntries(Object.keys(looked.elements).map((element) => [element, ELEMENTS[element]])),
      relationships: Object.fromEntries(Object.keys(looked.relationships).map((relationship) => [relationship, RELATIONSHIP_DEFINITIONS[relationship] ?? ""])),
      relations: Object.fromEntries(Object.keys(looked.relations).map((kind) => [kind, RELATION_RELATIONSHIPS[kind]?.[3] ?? ""])),
      types: Object.fromEntries(Object.entries(looked.types).filter(([, { member }]) => !member).map(([type]) => type).sort().map((type) => [type, (AL_TYPE_ELEMENTS[type] ?? KIND_ELEMENTS[type])?.[1] ?? ""]))
    },
    // The terms and metrics .bca.json marks as the ones that count here.
    important: Object.entries(settings.important ?? {}).filter(([, yes]) => yes).map(([name]) => name),
    // And those it says do not count: they are not on Start, no status, and no finding.
    unimportant: Object.entries(settings.important ?? {}).filter(([, yes]) => !yes).map(([name]) => name),
    // How each element and relationship looks, and what .bca.json leaves out: the map draws by it, Setup edits it.
    looks: looked,
    ...(changes ? { changes } : {}),
    // What the map draws at most (map.maxNodes): above it a group stands for its nodes.
    // And what it opens with (map.level, viewpoint, status, form, groupBy), as the switches name them.
    ...(Object.keys(opens).length ? { map: opens } : {}),
    // The files with a syntax error: what is in them may be missing on the map.
    ...(unread.length ? { unread } : {}),
    ...(outside.length ? { outside: { count: outside.length, targets: outside.slice(0, 6), packages: (model.symbolPackages ?? []).length } } : {}),
    // No .bca.json: everything shows with the defaults.
    ...(context.config?.path ? {} : { unconfigured: true }),
    // The tiles of Start, when .bca.json names them: their order and size.
    dashboard: context.config?.settings?.dashboard,
    visibility: Object.fromEntries(Object.entries(LEVEL_COLORS).map(([level, { color }]) => [level, color])),
    nodes: graph.nodes,
    relations: graph.relations,
    edges: graph.edges,
    levels,
    viewpoints,
    statuses,
    objectRelations,
    findings,
    stories: [...stories({ graph, findings, report, title: overview.title }), ...journeyStories(graph, guides)]
  };
}

/**
 * Marks what changed against another Git state on the graph: `change` of a node is new, changed,
 * removed, or affected (it uses something that changed; a guide, when a page it shows did), and
 * `commits` is how often its file changed. What was removed comes back as a node of its own.
 * A finding that was not there is `new`.
 * @param today { links, keys, findings, summary, guides }: the relations between objects, the findings with what makes each the same, and the numbers of today
 * @returns { against, commit, counts: { new, changed, removed, affected }, guides: [label],
 *   relations: { new: [[from id, to id, kind]], removed: [...] }, findings: { new, fixed: [{ severity, rule, message }] },
 *   numbers: [{ id, title, before, now }] } or undefined
 */
function markChanges(graph, changes, projectRoot, today = {}) {
  if (!changes) return undefined;
  const fileOf = (node) => (node.file ? path.resolve(projectRoot, node.file) : undefined);
  const perFile = new Map();
  for (const node of graph.nodes) if (node.kind === "object" && !node.external && node.file) perFile.set(node.file, (perFile.get(node.file) ?? 0) + 1);
  const touched = new Set();
  for (const node of graph.nodes) {
    if (node.external || (node.kind !== "object" && node.kind !== "guide")) continue;
    const file = fileOf(node);
    if (file && changes.counts.get(file)) node.commits = changes.counts.get(file);
    if (!changes.base) continue;
    const entry = file && changes.files.get(file);
    if (!changes.base.nodes.has(node.id)) node.change = "new";
    else if (entry) {
      // A file of several objects: the object changed when a changed line is one of its own.
      const [first, last] = [node.line ?? 1, (node.line ?? 1) + (node.lines ?? Infinity) - 1];
      if (entry.status === "new" || perFile.get(node.file) === 1 || !node.lines || entry.ranges.some(([from, to]) => from <= last && to >= first)) node.change = "changed";
    }
    if (node.change) touched.add(node.id);
  }
  if (!changes.base) return undefined;
  // What is gone is on the map once more, to say so.
  const removed = [];
  for (const [id, node] of changes.base.nodes) {
    if (graph.has(id) || node.kind !== "object") continue;
    graph.node(compact({ ...node, color: NEUTRAL, change: "removed", removed: true }));
    removed.push(id);
  }
  // Affected: what uses something that changed, directly; and the guides that show such a page.
  const affected = new Set();
  const documents = graph.relations.findIndex(({ kind }) => kind === "documents");
  for (const [from, to, relation] of graph.edges) {
    if (relation !== documents && touched.has(graph.nodes[to].id) && graph.nodes[from].kind === "object" && !graph.nodes[from].external) affected.add(from);
  }
  for (const id of removed) for (const user of changes.base.users.get(id) ?? []) if (graph.has(user)) affected.add(graph.at(user));
  for (const at of affected) if (!graph.nodes[at].change) graph.nodes[at].change = "affected";
  const guides = new Set();
  for (const [from, to, relation] of graph.edges) {
    if (relation === documents && graph.nodes[to].change && graph.nodes[from].kind === "guide") guides.add(from);
  }
  for (const at of guides) if (!graph.nodes[at].change) graph.nodes[at].change = "affected";
  const counts = { new: 0, changed: 0, removed: 0, affected: 0 };
  for (const node of graph.nodes) if (node.change) counts[node.change]++;
  // Relations between objects that are there in both states: a new or a removed object says the rest itself.
  const { base } = changes;
  const both = (id) => base.nodes.has(id) && graph.has(id) && !graph.nodes[graph.at(id)].removed;
  const relations = { new: [], removed: [] };
  const now = new Map();
  for (const link of today.links ?? []) {
    now.set(`${link.source}\n${link.target}`, new Set(Object.keys(link.kinds ?? {})));
    if (!both(link.source) || !both(link.target)) continue;
    const before = base.links?.get(`${link.source}\n${link.target}`);
    for (const kind of Object.keys(link.kinds ?? {})) if (!before?.has(kind)) relations.new.push([link.source, link.target, kind]);
  }
  for (const [key, kinds] of base.links ?? []) {
    const [source, target] = key.split("\n");
    if (!both(source) || !both(target)) continue;
    for (const kind of kinds) if (!now.get(key)?.has(kind)) relations.removed.push([source, target, kind]);
  }
  // Findings: the ones of today that were not there, and the ones that are gone.
  let fresh = 0;
  const still = new Set(today.keys ?? []);
  (today.findings ?? []).forEach((finding, at) => {
    if (today.keys?.[at] === undefined || base.findings?.has(today.keys[at])) return;
    finding.new = true;
    fresh++;
  });
  const fixed = [...base.findings ?? []].filter(([key]) => !still.has(key)).map(([, finding]) => finding);
  const was = base.numbers;
  const numbers = was && today.summary ? [
    { id: "objects", title: "Objects", before: was.objects, now: today.summary.objects },
    { id: "relations", title: "Relations", before: was.relations, now: today.summary.relationships },
    { id: "cycles", title: "Cycles", before: was.cycles, now: today.summary.cycles },
    { id: "guides", title: "User guides", before: was.guides, now: today.guides ?? 0 },
    { id: "findings", title: "Findings", before: base.findings.size, now: today.findings?.length ?? 0 }
  ] : [];
  return {
    against: changes.against,
    commit: changes.commit.slice(0, 8),
    counts,
    guides: [...guides].map((at) => graph.nodes[at].label).sort((a, b) => a.localeCompare(b)),
    relations,
    findings: { new: fresh, fixed },
    numbers
  };
}

/**
 * One object from the inside: its procedures, triggers, and fields as nodes,
 * and what each of them does with other objects.
 * @returns { id, nodes: [{ id, kind: "member", label, type, ... }], relations: [{ kind, color, dash? }], edges: [[from id, to id, relation, weight]] }
 */
export async function createInside(workspace, id) {
  // Read once for every object that is opened: who is where, and the statements and relations of each object.
  const index = await workspace.remember("inside-index", async () => {
    const [{ model }, levels] = await Promise.all([workspace.model(), workspace.levels()]);
    const push = (map, key, value) => (map.get(key) ?? map.set(key, []).get(key)).push(value);
    const built = { objects: new Map(), shown: new Set(levels.object.nodes.map((node) => node.id)), statements: new Map(), links: new Map() };
    for (const object of model.objects) if (!built.objects.has(object.key)) built.objects.set(object.key, object);
    for (const relation of model.edges) if (relation.from && relation.to && !relation.wildcard) push(built.statements, relation.from, relation);
    for (const link of levels.object.edges) {
      push(built.links, link.source, link);
      if (link.target !== link.source) push(built.links, link.target, link);
    }
    return built;
  });
  const object = index.objects.get(id);
  if (!object) return undefined;
  const looks = createLooks((await workspace.model()).context.config?.settings, ATLAS_RELATIONS);
  // Against another Git state: a procedure changed when a changed line is one of its own; in a new object all are new.
  const changes = await workspace.changes().catch(() => undefined);
  const touched = changes?.base && object.file ? changes.files.get(path.resolve((await workspace.model()).options.projectRoot, object.file)) : undefined;
  const fresh = Boolean(changes?.base) && !changes.base.nodes.has(id);
  const changeOf = (line, lines) => (fresh || touched?.status === "new" ? "new"
    : touched && line && touched.ranges.some(([from, to]) => from <= line + (lines ?? 1) - 1 && to >= line) ? "changed" : undefined);
  const nodes = [];
  const member = new Map();
  const add = (name, type, facts = {}) => {
    const key = `${id}::${type}::${name}`;
    if (!member.has(name)) {
      // A procedure others can call is a service: every method of an interface, and what is public elsewhere.
      const service = type === "procedure" && (object.type === "interface" || (facts.level ?? "public") === "public");
      const element = elementOf({ kind: "member", type, service });
      const look = looks.type(type, element.element);
      // What .bca.json leaves out is not inside either.
      if (!look.show) return undefined;
      member.set(name, key);
      nodes.push(compact({ id: key, kind: "member", label: name, type, ...element, color: look.color, parent: id, ...facts }));
    }
    return member.get(name);
  };
  for (const procedure of object.procedures ?? []) {
    const subscriber = (procedure.attributes ?? []).some((attribute) => /EventSubscriber/iu.test(attribute));
    add(procedure.signature ?? procedure.name, procedure.kind === "trigger" ? "trigger" : procedure.kind === "event" ? "event" : subscriber ? "subscriber" : "procedure", {
      level: procedure.visibility,
      line: procedure.location?.line,
      file: object.file,
      lines: procedure.metadata?.lines,
      complexity: procedure.metadata?.complexity,
      about: procedure.metadata?.documentation,
      header: procedure.header,
      change: changeOf(procedure.location?.line, procedure.metadata?.lines)
    });
  }
  const edges = [];
  const relations = [];
  const seen = new Set();
  const edge = (from, to, kind) => {
    const key = `${from}>${to}>${kind}`;
    if (!from || !to || from === to || seen.has(key)) return;
    seen.add(key);
    let relation = relations.findIndex((entry) => entry.kind === kind);
    if (relation < 0) {
      const style = looks.relation(kind);
      if (!style.show) return;
      relation = relations.push({ kind, ...relationshipOf(kind), color: style.color, ...(style.dash ? { dash: true } : {}) }) - 1;
    }
    edges.push([from, to, relation, 1]);
  };
  for (const key of member.values()) edge(id, key, "contains");
  // Inside the object: which procedure calls which, and which raises an event of the object.
  const byName = new Map();
  for (const procedure of object.procedures ?? []) {
    const name = procedure.name.toLowerCase();
    if (!byName.has(name)) byName.set(name, procedure);
  }
  for (const procedure of object.procedures ?? []) {
    for (const call of procedure.calls ?? []) {
      // Of procedures with the same name, the one with as many parameters as the call has arguments.
      const target = call.receiver ? undefined : (object.procedures ?? []).find((candidate) => candidate.name.toLowerCase() === call.name.toLowerCase() && (candidate.arity ?? 0) === (call.arity ?? 0)) ?? byName.get(call.name.toLowerCase());
      if (target) edge(member.get(procedure.signature ?? procedure.name), member.get(target.signature ?? target.name), target.kind === "event" ? "publishes" : "calls");
    }
  }
  const eventOf = (name) => {
    const publisher = name && byName.get(String(name).toLowerCase());
    return publisher?.kind === "event" ? member.get(publisher.signature ?? publisher.name) : undefined;
  };
  // What each procedure does with other objects, from every statement of the object: the map of the
  // objects keeps only a few of them as evidence.
  const memberOf = (name) => (name ? member.get(name) ?? (byName.has(String(name).toLowerCase()) ? member.get(byName.get(String(name).toLowerCase()).signature ?? byName.get(String(name).toLowerCase()).name) : undefined) : undefined);
  const { shown } = index;
  for (const relation of index.statements.get(id) ?? []) {
    if (!shown.has(relation.to) || !RELATION_STYLES[relation.kind] && !ATLAS_RELATIONS[relation.kind]) continue;
    const kind = relation.kind === "reads" && ["sourcetable", "dataitemtable"].includes(relation.property) ? "source" : relation.kind;
    edge(memberOf(relation.sourceProcedure ?? relation.member) ?? id, relation.to, kind);
  }
  for (const link of index.links.get(id) ?? []) {
    if (link.source === id) {
      for (const evidence of link.evidence ?? []) {
        const from = evidence.member && member.get(evidence.member);
        edge(from ?? id, link.target, evidence.kind);
      }
    } else if (link.target === id) {
      for (const kind of Object.keys(link.kinds ?? {})) edge(link.source, id, kind);
      // An event of the object starts the objects that subscribe to it.
      for (const evidence of link.evidence ?? []) if (evidence.kind === "subscribes" && eventOf(evidence.event)) edge(eventOf(evidence.event), link.source, "events");
    }
  }
  return { id, nodes, relations, edges };
}
