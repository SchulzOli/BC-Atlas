// The user guides in the one graph: every documented AL UI test is a node,
// linked to the pages its steps use (src/guides.js), and every end-to-end
// journey ([JOURNEY]) is a story that walks through its stages.

export const GUIDE_COLOR = "#7C3AED";
// The viewpoint that shows the guides, next to the pages they use.
export const GUIDE_VIEWPOINT = "usage";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
const slug = (value) => String(value).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/gu, "-").replace(/^-|-$/gu, "") || "journey";

/**
 * Adds a node per guide, a `documents` relation to every page it uses (a page counts its guides),
 * and a `triggers` relation from a guide to the one that follows it ([NEXT], or the other end of [REQUIRES]).
 */
export function addGuides(graph, linked) {
  // A UI test without documentation is a process nobody wrote down yet: a node of its own, drawn dashed.
  for (const test of linked?.undocumented ?? []) {
    graph.node({
      id: `test::${test.file}#${test.procedure}`,
      kind: "guide",
      type: "guide",
      label: String(test.procedure).replaceAll("_", " ").replace(/([a-z])([A-Z])/gu, "$1 $2"),
      color: GUIDE_COLOR,
      draft: true,
      about: "An AL UI test without documentation: it drives pages, but no user guide is written from it. `bca docs tag` drafts its tags.",
      file: test.file,
      line: test.line
    });
  }
  if (!linked?.guides.length) return;
  // The permission sets of the project by name: a guide names the one a person needs.
  const sets = new Map(graph.nodes.filter((node) => node.kind === "object" && node.type === "permissionset").map((node) => [String(node.label).toLowerCase(), node.id]));
  const follows = new Set();
  for (const guide of linked.guides) {
    for (const next of guide.next ?? []) follows.add(`${guide.id}\n${next}`);
    for (const before of guide.requires ?? []) follows.add(`${before}\n${guide.id}`);
  }
  for (const guide of linked.guides) {
    const id = `guide::${guide.id}`;
    graph.node(Object.fromEntries(Object.entries({
      id,
      kind: "guide",
      type: "guide",
      label: guide.title,
      color: GUIDE_COLOR,
      about: guide.goal === guide.title || guide.goal === `${guide.title}.` ? undefined : guide.goal,
      features: guide.features.join(", ") || undefined,
      journeys: guide.journeys.join(", ") || undefined,
      roles: guide.roles.join(", ") || undefined,
      permissions: guide.permissions.join(", ") || undefined,
      actions: [...new Set(guide.pages.flatMap(({ actions }) => actions))].join(", ") || undefined,
      document: guide.id,
      // The guide itself, so it reads where there is no `bca docs`: in an exported file and in a chat.
      text: guide.text && (guide.text.before.length || guide.text.sections.length || guide.text.result.length) ? guide.text : undefined,
      file: guide.file,
      line: guide.line
    }).filter(([, value]) => value !== undefined)));
    // The permission set a guide names is the business role that performs it.
    for (const name of guide.permissions) {
      const set = sets.get(String(name).toLowerCase());
      if (set) graph.edge(set, id, "performs");
    }
    for (const page of guide.pages) {
      if (!graph.has(page.key) || !graph.has(id)) continue;
      graph.edge(id, page.key, "documents", page.steps);
      const node = graph.nodes[graph.at(page.key)];
      node.guides = (node.guides ?? 0) + 1;
    }
  }
  for (const pair of [...follows].sort()) {
    const [from, to] = pair.split("\n").map((id) => `guide::${id}`);
    if (from !== to && graph.has(from) && graph.has(to)) graph.edge(from, to, "triggers");
  }
}

/** The viewpoint of the pages also shows the guides and what they document. */
export function withGuides(viewpoints, graph) {
  if (!graph.nodes.some(({ kind }) => kind === "guide")) return viewpoints;
  return viewpoints.map((viewpoint) => viewpoint.id !== GUIDE_VIEWPOINT ? viewpoint : {
    ...viewpoint,
    summary: `${viewpoint.summary} The user guides from the AL UI tests show which pages they document.`,
    reads: `${viewpoint.reads}, and the documented AL UI tests`,
    kinds: ["guide"],
    relations: [...viewpoint.relations, "documents"],
    from: viewpoint.from && [...viewpoint.from, "guide"]
  });
}

/** The stages of a journey in the order of their links: what is required, and what comes before, first. */
function inOrder(stages) {
  const ids = new Set(stages.map(({ id }) => id));
  const before = new Map(stages.map(({ id }) => [id, new Set()]));
  for (const stage of stages) {
    for (const id of stage.requires) if (ids.has(id)) before.get(stage.id).add(id);
    for (const id of stage.next) if (ids.has(id)) before.get(id).add(stage.id);
  }
  const byId = new Map(stages.map((stage) => [stage.id, stage]));
  const ordered = [];
  const state = new Map();
  const visit = (id) => {
    if (state.has(id)) return;
    state.set(id, "visiting");
    for (const previous of [...before.get(id)].sort()) visit(previous);
    ordered.push(byId.get(id));
  };
  for (const { id } of [...stages].sort((a, b) => a.id.localeCompare(b.id))) visit(id);
  return ordered;
}

/** A story per end-to-end journey: one step per stage, on its guide and the pages it uses. */
export function journeyStories(graph, linked) {
  const journeys = new Map();
  for (const guide of linked?.guides ?? []) {
    for (const name of guide.journeys) (journeys.get(name) ?? journeys.set(name, []).get(name)).push(guide);
  }
  return [...journeys].sort(([a], [b]) => a.localeCompare(b)).map(([name, unordered]) => [name, inOrder(unordered)]).map(([name, stages]) => ({
    id: `journey-${slug(name)}`,
    kind: "journey",
    title: name,
    summary: `The end-to-end journey "${name}": ${plural(stages.length, "stage")}, each a user guide and the pages it uses.`,
    steps: stages.map((guide) => {
      const who = [...guide.roles, ...guide.permissions];
      const pages = guide.pages.filter(({ key }) => graph.has(key));
      return {
        title: guide.title,
        text: `${guide.goal}${who.length ? ` Performed by ${who.join(", ")}.` : ""}`,
        view: { level: "objects", viewpoint: GUIDE_VIEWPOINT },
        nodes: [graph.at(`guide::${guide.id}`), ...pages.map(({ key }) => graph.at(key))]
      };
    })
  }));
}
