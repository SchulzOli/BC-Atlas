// The view without a window: what the toolbar of the app does, from a
// terminal or an agent. A state (level, viewpoint, status, form, what is opened, found, hidden,
// the step of a story) gives the same scene the page draws (ui/scene.js) and
// the same picture (ui/graph.js), written as text, JSON, CSV, Markdown, SVG,
// or PNG. `bca view` and the MCP tool bc_atlas_view call it.
import { textWidth } from "../diagram/text.js";
import { UsageError } from "../cli/errors.js";
import { AL_TYPE_ELEMENTS, RELATION_RELATIONSHIPS } from "../archimate.js";
// They register themselves, as they do in the page, and in this order.
import "./ui/graph-layout.js";
import "./ui/graph-draw.js";
import "./ui/graph.js";
import "./ui/scene.js";

const S = globalThis.BCA_SCENE;
const GRAPH = globalThis.BCA_GRAPH;

export const VIEW_FORMATS = Object.freeze(["text", "json", "md", "csv", "svg", "png", "link"]);
export const VIEW_FORMS = S.FORMS;

// The colors of the page (ui/atlas.css), light and dark.
const LOOKS = {
  light: { background: "#edf1f9", surface: "#ffffff", text: "#0b1b3a", muted: "#5a6b8c" },
  dark: { background: "#0a1226", surface: "#152040", text: "#eaf0ff", muted: "#9aa9cc" }
};
const FONT = "Liberation Sans, Arial, Helvetica, sans-serif";

const plural = (count, word, many = `${word}s`) => `${Number(count).toLocaleString("en-US")} ${count === 1 ? word : many}`;
const simple = (value) => String(value ?? "").toLowerCase().replace(/[\s_-]+/gu, "");
const normal = (value) => String(value ?? "").trim().toLowerCase().replaceAll('"', "");
const several = (value) => [value ?? []].flat().flatMap((item) => String(item).split(",")).map((item) => item.trim()).filter(Boolean);

/**
 * The node a selector names: an id, `codeunit:50100`, `table:Sales Header`,
 * or a name. Workspace objects come before those of other apps.
 */
function findNode(atlas, selector, what) {
  const exact = atlas.nodes.find(({ id }) => id === selector);
  if (exact) return exact;
  const [type, identity] = String(selector).includes(":") && !String(selector).includes("::") ? String(selector).split(/:(.*)/su, 2) : [undefined, selector];
  const wanted = normal(identity);
  const named = (node) => [node.label, node.objectId, String(node.label).replace(/ \(.*\)$/u, "")].some((value) => value !== undefined && normal(value) === wanted);
  const typed = (node) => !type || [node.type, node.kind].includes(type.toLowerCase());
  const matches = atlas.nodes.filter((node) => typed(node) && named(node));
  const own = matches.filter(({ external }) => !external);
  const found = own.length ? own : matches;
  if (!found.length) throw new UsageError(`${what} "${selector}" names no node; use a name, an ID, or a selector such as codeunit:50100`);
  if (found.length > 1) {
    throw new UsageError(`${what} "${selector}" names ${found.length} nodes: ${found.slice(0, 6).map((node) => `${S.kindOf(node)}:${node.objectId ?? node.label}`).join(", ")}; add the type, as in ${S.kindOf(found[0])}:${found[0].objectId ?? found[0].label}`);
  }
  return found[0];
}

const oneOf = (value, allowed, name) => {
  if (value !== undefined && value !== "" && !allowed.includes(value)) throw new UsageError(`${name} must be one of: ${allowed.join(", ")}`);
  return value ?? "";
};

/**
 * The state of the view a set of options asks for, as the page keeps it in its address.
 * @param options { level, viewpoint, status, form, inside, focus, depth, select, find, check, story, step, size, group, hide, off }
 */
export function viewState(atlas, options = {}) {
  // What the project opens with (`map` of .bca.json), unless an option says otherwise.
  const state = { ...S.defaultsOf(atlas) };
  const story = options.story ? atlas.stories.find(({ id, title }) => id === options.story || normal(title) === normal(options.story)) : undefined;
  if (options.story && !story) throw new UsageError(`unknown story "${options.story}"; this project has: ${atlas.stories.map(({ id }) => id).join(", ")}`);
  if (story) {
    const step = Number(options.step ?? 1);
    if (!Number.isInteger(step) || step < 1 || step > story.steps.length) throw new UsageError(`--step must be a number from 1 to ${story.steps.length} for the story "${story.id}"`);
    Object.assign(state, { story: story.id, step: String(step - 1), ...S.viewState(story.steps[step - 1].view) });
  } else {
    if (options.step !== undefined) throw new UsageError("--step needs --story");
    // The three switches: a level, a viewpoint, a status. This project may not have every one of them.
    for (const [name, offered] of [["level", atlas.levels], ["viewpoint", atlas.viewpoints], ["status", atlas.statuses]]) {
      if (options[name] === undefined || options[name] === "") continue;
      if (!offered.some(({ id }) => id === options[name])) throw new UsageError(`unknown ${name} "${options[name]}"; this project has: ${offered.map(({ id }) => id).join(", ")}`);
      state[name] = options[name];
    }
    // The procedures are those of one object: the level is where --inside leads.
    if (state.level === "procedures") {
      if (!options.inside) throw new UsageError("--level procedures needs --inside, the object to look into");
      state.level = "objects";
    }
    if (options.inside) {
      const node = findNode(atlas, options.inside, "--inside");
      if (!["object", "app", "module"].includes(node.kind) || node.external) {
        throw new UsageError(`--inside needs an object, an app, or a namespace of the workspace; "${options.inside}" is ${node.external ? "in another app" : `a ${node.kind}`}. Use --focus for it and what is near it`);
      }
      state.inside = node.id;
    }
    if (options.focus) state.focus = findNode(atlas, options.focus, "--focus").id;
    // The filter: a named one of .bca.json, and what this call adds to it or changes of it.
    if (options.filter !== undefined && options.filter !== "") {
      const names = Object.keys(atlas.filters ?? {});
      if (!names.includes(options.filter)) throw new UsageError(`unknown filter "${options.filter}"; ${names.length ? `.bca.json has: ${names.join(", ")}` : "the filters of a project are in .bca.json (filters)"}`);
      state.filter = options.filter;
    }
    if (several(options.in).length) state.in = several(options.in).join("|");
    if (several(options.only).length) {
      // Inside an object there are members and relations the map of the objects does not have.
      const inner = state.inside ? [...Object.keys(AL_TYPE_ELEMENTS), ...Object.values(AL_TYPE_ELEMENTS).map(([element]) => element), ...Object.keys(RELATION_RELATIONSHIPS)] : [];
      const known = new Set([...atlas.nodes.flatMap(({ element, type, kind }) => [element, type, kind]), ...atlas.relations.flatMap(({ kind, relationship }) => [kind, relationship]), ...inner].filter(Boolean).map(simple));
      const unknown = several(options.only).filter((name) => !known.has(simple(name.replace(/^!/u, ""))));
      if (unknown.length) throw new UsageError(`--only ${unknown.join(", ")}: no element or relationship of this project has that name; it has: ${[...new Set([...atlas.nodes.map(({ type, kind }) => type ?? kind), ...atlas.relations.map(({ kind }) => kind)])].sort().join(", ")}, and their ArchiMate names`);
      state.only = several(options.only).join("|");
    }
    if (several(options.state).length) {
      // A state is a severity, a reach, a permission, or a rule of the check by its name.
      const rules = atlas.nodes.filter(({ kind }) => kind === "rule").map(({ label }) => label);
      state.state = several(options.state).map((item) => (rules.includes(item) ? item : oneOf(item, S.STATES, "--state"))).join("|");
    }
    if (options.direction !== undefined) {
      state.direction = oneOf(options.direction, S.DIRECTIONS, "--direction");
      if (!state.focus && !(state.filter && atlas.filters[state.filter].focus)) throw new UsageError("--direction needs --focus, the node to start from");
    }
    if (options.path) {
      if (!state.focus) throw new UsageError("--path needs --focus: the way leads from the --focus node to the --path node");
      state.path = findNode(atlas, options.path, "--path").id;
    }
    if (options.dim) state.dim = "1";
    if (options.depth !== undefined) {
      if (!/^([1-9]\d*|all)$/u.test(String(options.depth))) throw new UsageError("--depth must be a positive integer, or all");
      state.depth = String(options.depth);
    }
  }
  if (options.select) state.sel = findNode(atlas, options.select, "--select").id;
  // Without --form a level is drawn in the form it reads best in.
  state.form = oneOf(options.form, S.FORMS, "--form") || state.form;
  if (options.sort !== undefined) {
    if (options.form !== "list") throw new UsageError("--sort sorts the list: add --form list");
    state.sort = oneOf(options.sort, S.SORTS, "--sort");
  }
  const columns = [options.columns ?? []].flat().flatMap((value) => String(value).split(",")).map((value) => value.trim()).filter(Boolean);
  if (columns.length) {
    if (options.form !== "list") throw new UsageError("--columns are columns of the list: add --form list");
    const known = S.COLUMNS.map(({ key }) => key);
    for (const column of columns) if (!known.includes(column)) throw new UsageError(`--columns must be of: ${known.join(", ")}`);
    state.cols = known.filter((key) => columns.includes(key)).join("|");
  }
  if (options.rows === "matrix" && options.form !== "list") throw new UsageError("--rows matrix is a list: add --form list");
  if (["relations", "matrix"].includes(options.rows) && options.form === "list") state.rows = options.rows;
  state.size = oneOf(options.size, S.SIZES, "--size");
  state.tint = oneOf(options.tint, S.SIZES, "--tint");
  state.ring = oneOf(options.ring, S.SIZES, "--ring");
  state.line = oneOf(options.line, S.LINES, "--line");
  state.group = oneOf(options.group, S.GROUPS, "--group") || state.group;
  state.q = options.find ?? "";
  state.check = options.check ? "1" : "";
  state.hide = several(options.hide).join("|");
  state.off = several(options.off).join("|");
  return state;
}

/** The size of what each level and each viewpoint shows: [{ id, title, summary, reads, nodes, relations }]. */
function sizes(atlas, found, offered, name) {
  return offered.filter(({ id }) => id !== "procedures").map((item) => {
    const scene = S.scene(atlas, found, { ...S.DEFAULTS, level: name === "level" ? item.id : "objects", viewpoint: name === "viewpoint" ? item.id : S.DEFAULTS.viewpoint });
    return { id: item.id, title: item.title, summary: item.summary, reads: item.reads, nodes: scene.entries.length, relations: scene.edges.length };
  });
}

/** What there is to see, as data: the levels, viewpoints, statuses, and stories of the project, and what they are read from. */
export function viewOverview(atlas) {
  const found = S.index(atlas);
  return {
    project: atlas.title,
    summary: atlas.summary,
    levels: [...sizes(atlas, found, atlas.levels, "level"), ...atlas.levels.filter(({ id }) => id === "procedures").map(({ id, title, summary, reads }) => ({ id, title, summary, reads }))],
    viewpoints: sizes(atlas, found, atlas.viewpoints, "viewpoint"),
    statuses: atlas.statuses.map(({ id, title, summary }) => ({ id, title, summary })),
    stories: atlas.stories.map(({ id, title, summary, kind, steps }) => ({ id, title, summary, kind, steps: steps.length })),
    findings: atlas.findings.length,
    sources: Object.fromEntries(atlas.sources)
  };
}

/** The overview: what there is to see, as the switches of the map offer it. */
function overviewText(atlas, found) {
  const { summary } = atlas;
  const width = (items) => Math.max(...items.map((item) => item.length), 0);
  const storyWidth = width(atlas.stories.map(({ id }) => id));
  const idWidth = width([...atlas.levels, ...atlas.viewpoints, ...atlas.statuses].map(({ id }) => id));
  const sized = (rows) => rows.map(({ id, nodes, relations, summary: text }) => `  ${id.padEnd(idWidth)}  ${`${plural(nodes, "node")}, ${plural(relations, "relation")}`.padEnd(28)}  ${text}`);
  return [
    `${atlas.title}: ${plural(summary.objects, "object")} in ${plural(summary.apps, "app")}, ${plural(summary.relations, "relation")}.`,
    `Health ${summary.health.passed ? "passed" : "failed"}: ${plural(summary.health.error, "error")}, ${plural(summary.health.warning, "warning")}, ${summary.health.info} info.`,
    "",
    "Levels (bca view --level <id>): how close",
    ...sized(sizes(atlas, found, atlas.levels, "level")),
    ...atlas.levels.filter(({ id }) => id === "procedures").map(({ id, summary: text }) => `  ${id.padEnd(idWidth)}  ${"with --inside <object>".padEnd(28)}  ${text}`),
    "",
    "Viewpoints (bca view --viewpoint <id>): which elements and relationships, here on the level of the objects",
    ...sized(sizes(atlas, found, atlas.viewpoints, "viewpoint")),
    "",
    "Statuses (bca view --status <id>): what the colors say",
    ...atlas.statuses.map(({ id, summary: text }) => `  ${id.padEnd(idWidth)}  ${text}`),
    "",
    "Stories (bca view --story <id>)",
    ...atlas.stories.map((story) => `  ${story.id.padEnd(storyWidth)}  ${plural(story.steps.length, "step").padEnd(9)}  ${story.title}: ${story.summary}`),
    "",
    "Read from",
    ...atlas.sources.map(([name, value]) => `  ${name}: ${value}`),
    ""
  ].join("\n");
}

/** A scene as lines: its nodes by group, each with its findings and what it does. */
function sceneText(atlas, found, scene, flags, state) {
  const lit = S.highlight(atlas, scene, state);
  const rows = scene.entries.map((entry, at) => ({ ...entry, at: entry.at, place: at })).filter(({ place }) => flags.nodes[place] && (!lit || lit.has(place)));
  const out = new Map();
  for (const [from, to, kind] of scene.edges) {
    if (!flags.nodes[from] || !flags.nodes[to] || !flags.kinds[kind]) continue;
    const kinds = out.get(from) ?? out.set(from, new Map()).get(from);
    (kinds.get(kind) ?? kinds.set(kind, []).get(kind)).push(scene.entries[to].node.label);
  }
  const lines = [
    `${atlas.title}: ${scene.title}`,
    `${plural(rows.length, "node")}, ${plural(scene.edges.filter(([from, to, kind]) => flags.nodes[from] && flags.nodes[to] && flags.kinds[kind]).length, "relation")}. ${scene.summary}`,
    ""
  ];
  const groups = new Map();
  for (const row of rows) {
    const group = scene.groups[scene.nodes[row.place].group] || "";
    (groups.get(group) ?? groups.set(group, []).get(group)).push(row);
  }
  // The overview reads in the order of its columns; everything else by name.
  for (const [group, members] of [...groups].sort(([a], [b]) => (scene.flow ? scene.groups.indexOf(a) - scene.groups.indexOf(b) : a.localeCompare(b)))) {
    if (groups.size > 1 || group) lines.push(group || "(no group)");
    for (const { node, at, place } of members) {
      const findings = at >= 0 ? found.findingsOf.get(at) ?? [] : [];
      const facts = [
        node.objectId,
        node.external ? "other app" : undefined,
        node.level && scene.view.status?.id === "visibility" ? `${node.level}${node.canBe ? `, can be ${node.canBe}` : ""}` : undefined,
        node.status,
        node.change,
        findings.length ? `${plural(findings.length, "finding")}, worst ${found.worst(at)}` : undefined
      ].filter(Boolean);
      lines.push(`  ${S.kindOf(node)} ${node.label}${facts.length ? ` (${facts.join("; ")})` : ""}`);
      for (const [kind, targets] of out.get(place) ?? []) {
        lines.push(`    -> ${scene.kinds[kind].kind} ${targets.slice(0, 8).join(", ")}${targets.length > 8 ? `, and ${targets.length - 8} more` : ""}`);
      }
      if (S.checks(state)) for (const finding of findings) lines.push(`    ! ${finding.severity} ${finding.rule}: ${finding.message}${finding.fix ? ` Fix: ${finding.fix}` : ""}`);
    }
  }
  if (!rows.length) lines.push("Nothing to show here.");
  lines.push("");
  return lines.join("\n");
}

function storyText(atlas, story) {
  return [
    `${atlas.title}: ${story.title}`,
    story.summary,
    "",
    ...story.steps.flatMap((step, at) => [
      `${at + 1}. ${step.title}${step.status ? ` [${step.status}]` : ""}`,
      `   ${step.text}`,
      ...(step.nodes.length ? [`   On: ${step.nodes.slice(0, 8).map((node) => atlas.nodes[node].label).join(", ")}${step.nodes.length > 8 ? `, and ${step.nodes.length - 8} more` : ""}`] : []),
      ""
    ])
  ].join("\n");
}

// What is looked up in an atlas is made once per atlas: the documentation asks for a view of every object.
const indexes = new WeakMap();
/** One function for all pictures: with it, the same graph keeps its boxes (drawing in graph-draw.js). */
const labelWidth = (text) => textWidth(text, 12);
const indexOf = (atlas) => indexes.get(atlas) ?? indexes.set(atlas, S.index(atlas)).get(atlas);

/**
 * What the view shows for a set of options, in a format.
 * @param workspace the analyzed project (workspace.js)
 * @param options the state (see viewState), and: format (VIEW_FORMATS), rows ("nodes" | "relations" | "matrix", for csv and the list),
 *   stories (true: every story as one document), width, height, theme ("light" | "dark")
 * @returns { content: string | Buffer, format, state, scene?, atlas }
 */
export async function renderView(workspace, options = {}) {
  const format = options.format ?? "text";
  if (!VIEW_FORMATS.includes(format)) throw new UsageError(`--format must be one of: ${VIEW_FORMATS.join(", ")}`);
  const atlas = await workspace.atlas();
  const found = indexOf(atlas);
  const state = viewState(atlas, options);
  const asked = ["level", "viewpoint", "status", "inside", "focus", "story", "find", "select", "hide", "off", "filter", "in", "only", "state"].some((name) => options[name] !== undefined && options[name] !== "" && options[name] !== false);

  // Every story as one document.
  if (options.stories) {
    if (format === "json") return { content: `${JSON.stringify({ project: atlas.title, stories: atlas.stories }, null, 2)}\n`, format, state, atlas };
    if (format === "md") return { content: `${S.documentation(atlas)}\n`, format, state, atlas };
    if (format === "text") return { content: atlas.stories.map((story) => storyText(atlas, story)).join("\n"), format, state, atlas };
    throw new UsageError(`--stories writes text or md, not ${format}`);
  }
  // The toolbar itself: what there is to see.
  if (!asked && format === "text") return { content: overviewText(atlas, found), format, state, atlas };
  if (!asked && format === "json") return { content: `${JSON.stringify(atlas, null, 2)}\n`, format, state, atlas };
  if (format === "link") return { content: `${S.stateHash(state, S.defaultsOf(atlas))}\n`, format, state, atlas };

  const story = atlas.stories.find(({ id }) => id === state.story);
  const pictures = format === "svg" || format === "png";
  // A story as a whole is text; one step of it (--step) is a view like any other.
  if (story && options.step === undefined && !pictures) {
    if (format === "text") return { content: storyText(atlas, story), format, state, atlas };
    if (format === "md") return { content: `${S.storyMarkdown(atlas, story)}\n`, format, state, atlas };
    if (format === "json") return { content: `${JSON.stringify({ project: atlas.title, ...story }, null, 2)}\n`, format, state, atlas };
    throw new UsageError("a story writes text or md; add --step for the nodes of one step");
  }

  const inner = state.inside ? atlas.nodes[found.position.get(state.inside)] : undefined;
  const within = inner?.kind === "object" ? await workspace.inside(state.inside) : undefined;
  // A picture draws at most map.maxNodes; text, Markdown, and CSV list everything.
  const scene = S.scene(atlas, found, state, within, { max: pictures });
  const flags = S.shown(scene, state, atlas);
  // In a list, what a search or a step lights up is what is listed.
  const lit = S.highlight(atlas, scene, state);
  if (lit && !pictures) flags.nodes.forEach((visible, at) => { if (visible && !lit.has(at)) flags.nodes[at] = 0; });
  // What a file holds: the nodes and relations that show (a run shows what it reached so far).
  const counts = { nodes: flags.nodes.reduce((sum, visible) => sum + (visible ? 1 : 0), 0), relations: scene.edges.filter(([from, to, kind]) => flags.nodes[from] && flags.nodes[to] && (!flags.kinds.length || flags.kinds[kind])).length };
  const result = (content) => ({ content, format, state, scene, atlas, counts });

  if (format === "text") return result(sceneText(atlas, found, scene, S.shown(scene, state, atlas), state));
  if (format === "json") return result(`${JSON.stringify(S.sceneData(atlas, found, scene, flags), null, 2)}\n`);
  // The list: the same nodes as a table, grouped like the map and sorted by a column.
  const listed = state.form === "list";
  if (listed && pictures) throw new UsageError("a list is text: write it with --format md, csv, or text");
  // A named filter says how its list shows: its sorting, its columns, and its rows.
  const now = S.effective(atlas, found, state);
  if (format === "md") return result(`${listed ? S.listMarkdown(atlas, found, scene, flags, now.sort, { cols: now.cols, rows: now.rows }) : S.viewMarkdown(atlas, found, scene, flags)}\n`);
  if (format === "csv") {
    const rows = options.rows ?? "nodes";
    if (!["nodes", "relations"].includes(rows)) throw new UsageError("--rows must be nodes or relations");
    return result(`${rows === "nodes" ? S.nodesCsv(found, scene, flags) : S.relationsCsv(scene, flags)}\n`);
  }

  // The picture, as the page draws it.
  const size = (value, name, fallback) => {
    if (value === undefined) return fallback;
    if (!/^[1-9]\d*$/u.test(String(value)) || Number(value) < 200 || Number(value) > 8000) throw new UsageError(`--${name} must be a number of pixels from 200 to 8000`);
    return Number(value);
  };
  const theme = options.theme ?? "light";
  if (!LOOKS[theme]) throw new UsageError("--theme must be light or dark");
  const svg = GRAPH.drawing(scene, {
    form: S.formOf(atlas, state),
    width: size(options.width, "width", 1440),
    height: size(options.height, "height", 900),
    visible: flags.nodes,
    shown: flags.kinds,
    highlight: lit,
    rings: S.checks(state) ? S.rings(scene, found) : S.ringValues(scene, found, state, flags.degree),
    groups: S.groupFacts(scene, found, state, flags),
    widths: S.lineWidths(scene, state),
    marks: S.marks(atlas, scene),
    sizes: S.sizeValues(scene, found, state.size, flags.degree),
    selected: state.sel && scene.place.has(state.sel) ? scene.place.get(state.sel) : -1,
    look: { ...LOOKS[theme], font: FONT },
    measure: labelWidth
  });
  if (format === "svg") return result(`${svg}\n`);
  const { svgToPng } = await import("../diagram/png.js");
  return result(await svgToPng(svg));
}
