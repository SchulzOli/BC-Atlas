// What the view shows, without the view: the part of the atlas
// (src/app/atlas.js) a state asks for, and that part as text. The page
// (atlas.js) draws it; `bca view` and the MCP tool write the same from a
// terminal (src/app/view.js). One place, so both always agree.
//
// A state is what the switches set, as it stands in the address of the view:
// { area, level, viewpoint, status, form, q, sel, focus, depth, check, story, step, size, group, off, hide, inside }.
// Level (how close), viewpoint (which elements and relationships), and status
// (what the colors say) are the three switches of the map (src/app/atlas.js).
(function (root) {
  "use strict";

  const NEUTRAL = "#94A3B8";
  const SEVERITY = { error: "#C0392B", warning: "#B7791F", info: "#2A78D6" };
  const RANK = { error: 3, warning: 2, info: 1 };
  // Calm colors that stay apart for people who see colors differently.
  const PALETTE = ["#0072B2", "#D55E00", "#009E73", "#CC79A7", "#E69F00", "#56B4E9", "#7C3AED", "#4E5D78", "#A23636", "#14766E", "#8B7400", "#A21CAF"];
  const KIND_NAMES = { object: "Object", app: "App", module: "Namespace", rule: "Rule", member: "Member", area: "Area", guide: "User guide" };
  const DEFAULTS = Object.freeze({ area: "map", level: "landscape", viewpoint: "layered", status: "", form: "", q: "", sel: "", focus: "", depth: "1", sort: "", check: "", story: "", step: "0", size: "", group: "", off: "", hide: "", inside: "", filter: "", in: "", only: "", state: "", direction: "", path: "", dim: "", cross: "", all: "", tint: "", ring: "", line: "", cols: "", rows: "", sev: "", rule: "", where: "", fresh: "" });
  // What a status says about a node: the classes of each, in the order of the legend.
  const STATUS_CLASSES = {
    changes: [["new", "new", "#009E73"], ["changed", "changed", "#0072B2"], ["removed", "removed", "#D55E00"], ["affected", "affected: it uses what changed", "#B7791F"], ["same", "as it was", NEUTRAL]],
    guides: [["documented", "documented by a guide", "#7C3AED"], ["reached", "reached by a guide", "#009E73"], ["partly", "partly reached", "#B7791F"], ["unreached", "no guide reaches it", NEUTRAL]],
    permissions: [["permitted", "in a permission set", "#009E73"], ["partly", "partly permitted", "#B7791F"], ["unpermitted", "in no permission set", "#D55E00"], ["free", "needs no permission", NEUTRAL]],
    cohesion: [["high", "holds together: 1.5 relations inside per object, or more", "#009E73"], ["medium", "holds: about one relation inside per object", "#0072B2"], ["low", "loose: fewer relations inside than objects", "#D55E00"], ["single", "one object, or none", NEUTRAL]],
    propagation: [["wide", "a change reaches more than 10 % of the objects", "#D55E00"], ["medium", "a change reaches 1 to 10 %", "#B7791F"], ["narrow", "a change reaches under 1 %", "#009E73"], ["none", "nothing depends on it", NEUTRAL]],
    coupling: [["stable", "stable: much depends on it", "#0072B2"], ["balanced", "balanced", "#009E73"], ["unstable", "unstable: it depends on much", "#D55E00"], ["isolated", "no relation", NEUTRAL]]
  };
  // The AL types a permission set can permit.
  const PERMITTED_TYPES = new Set(["table", "codeunit", "page", "report", "query", "xmlport"]);
  const FORMS = Object.freeze(["2d", "diagram", "3d", "list"]);
  // The columns a list can be sorted by: text from A to Z, numbers from the largest ("-in": the other way round).
  const SORTS = Object.freeze(["name", "kind", "element", "status", "in", "out", "findings", "usedBy", "uses", "instability", "cohesion", "propagation", "reads", "writes", "calls", "raises",
    "visibility", "guides", "file", "id", "changed", "role", "pages", "requires", "next", "reach", "test", "from", "relation", "relationship", "to", "sites"]);
  // The columns a list can have on top of its own: chosen in the display panel (`cols` of the state).
  const COLUMNS = Object.freeze([
    { key: "visibility", title: "Visibility" },
    { key: "guides", title: "Guides" },
    { key: "file", title: "File" },
    { key: "id", title: "ID" },
    { key: "instability", title: "Instability", number: true, metric: true },
    { key: "changed", title: "Changed" }
  ]);
  // What a user guide has more than an object: who does it, on which pages, what comes before and after, and how far it reaches.
  const GUIDE_COLUMNS = Object.freeze([
    { key: "role", title: "Business role" },
    { key: "pages", title: "Application interface" },
    { key: "requires", title: "Requires" },
    { key: "next", title: "Next" },
    { key: "reach", title: "Reach", number: true },
    { key: "test", title: "Test" }
  ]);
  const ROWS = Object.freeze(["nodes", "relations", "matrix"]);
  // The aspects of ArchiMate, in the order a matrix names them.
  const ASPECTS = Object.freeze(["Active Structure", "Behavior", "Passive Structure", "Motivation", "Composite"]);
  const SIZES = Object.freeze(["relations", "usedBy", "uses", "instability", "cohesion", "propagation", "lines", "complexity", "commits", "objects", "findings"]);
  // What the thickness of a line can say: how many places in the code a relation has.
  const LINES = Object.freeze(["sites"]);
  // What holds nodes together on the map: where they are, what they are, or what their relations say.
  const GROUPS = Object.freeze(["namespace", "app", "kind", "element", "layer", "aspect", "cycle", "community", "feature", "journey", "role", "page", "file", "none"]);
  // The groups of the user guides: what a guide is about, who does it, where, and the test it is written from.
  const GUIDE_GROUPS = { feature: "features", journey: "journeys", role: "roles" };
  // The numbers of an app or a namespace, the same for each, so two of them compare.
  // What a procedure does, as columns of the list inside an object: the kinds of relation each column tells.
  const MEMBER_COLUMNS = Object.freeze([
    { key: "reads", title: "Reads", kinds: ["reads", "source"] },
    { key: "writes", title: "Writes", kinds: ["writes"] },
    { key: "calls", title: "Calls", kinds: ["calls", "runs", "starts", "uses"] },
    { key: "raises", title: "Raises", kinds: ["publishes"] }
  ]);
  const HOLDER_METRICS = Object.freeze([
    { key: "usedBy", title: "Used by", text: (value) => String(value) },
    { key: "uses", title: "Uses", text: (value) => String(value) },
    { key: "instability", title: "Instability", text: (value) => (value < 0 ? "" : value.toFixed(2)) },
    { key: "cohesion", title: "Cohesion", text: (value) => (value < 0 ? "" : value.toFixed(2)) },
    { key: "propagation", title: "Propagation", text: (value) => `${(value * 100).toFixed(1)} %` }
  ]);

  // What an app and a namespace hold: the objects that name them.
  const HOLDERS = {
    app: (node, holder) => node.app === holder.label,
    module: (node, holder) => node.namespace === holder.label && (!holder.app || node.app === holder.app)
  };

  // The overview reads from left to right in ArchiMate elements (src/archimate.js): the
  // application interfaces, the application components behind them, and the data objects.
  // Each is a column; what is in none of them is not in the overview.
  const FLOW = [
    { key: "interface", title: "Application Interfaces", one: "application interface", of: (node) => node.kind === "object" && node.element === "ApplicationInterface" },
    { key: "component", title: "Application Components", one: "application component", of: (node) => node.kind === "object" && node.element === "ApplicationComponent" },
    { key: "data", title: "Data Objects", one: "data object", of: (node) => node.kind === "object" && node.element === "DataObject" }
  ];
  // What is used serves what uses it: an ArchiMate Serving relationship, drawn from the user.
  const USES = Object.freeze({ kind: "uses", relationship: "Serving", reversed: true });
  /** Above this many objects the overview shows areas (namespaces or apps) in place of single objects. */
  const FLOW_OBJECTS = 48;
  /** A column of the overview holds at most this many areas; the smallest are one box. */
  const FLOW_AREAS = 12;

  const list = (value) => new Set(value ? String(value).split("|") : []);

  // ---------------------------------------------------------------- filters
  // One filter for the page, `bca view`, and .bca.json. In a state it is these keys:
  //   in         the scope: apps, namespaces, and objects by selector ("!" in front: not these)
  //   only       elements and relationships by name, ArchiMate or AL ("!" in front: not these)
  //   state      the worst finding of a node: error, warning, info, none
  //   focus, depth, direction, path   a node and what is near it, where it leads, or the way to another
  //   dim        what the filter leaves out steps back instead of going away
  //   cross      only the relations between two namespaces or apps: what crosses a module
  //   filter     a filter of .bca.json by its name; a key of the state wins over it
  const FILTER_KEYS = Object.freeze(["in", "only", "state", "focus", "depth", "direction", "path", "dim", "cross"]);
  const DIRECTIONS = Object.freeze(["both", "in", "out"]);
  // What `state` filters by: the worst finding of a node, how a guide reaches it, or whether a permission set permits it.
  // A rule of the check is a state too, by its name: the nodes it has a finding on.
  const STATES = Object.freeze(["error", "warning", "info", "none", "documented", "reached", "unreached", "permitted", "unpermitted", "new", "changed", "removed", "affected"]);
  const SEVERITIES = Object.freeze(STATES.slice(0, 4));
  const STATE_GROUPS = { documented: "guides", reached: "guides", unreached: "guides", permitted: "permissions", unpermitted: "permissions", new: "changes", changed: "changes", removed: "changes", affected: "changes" };
  /** The states a filter names, by what they ask: { severity, guides, permissions, rules }; what is no state is left out. */
  function statesOf(atlas, value) {
    const asked = { severity: [], guides: [], permissions: [], changes: [], rules: [], all: [] };
    for (const item of list(value)) {
      const rule = !STATES.includes(item) && atlas.nodes.some((node) => node.kind === "rule" && node.label === item);
      if (!rule && !STATES.includes(item)) continue;
      asked[rule ? "rules" : STATE_GROUPS[item] ?? "severity"].push(item);
      asked.all.push(item);
    }
    return asked;
  }
  const plain = (value) => String(value ?? "").toLowerCase().replace(/[\s_-]+/gu, "");
  const glob = (pattern) => new RegExp(`^${String(pattern).trim().replace(/[.+?^${}()|[\]\\]/gu, "\\$&").replaceAll("*", ".*")}$`, "iu");
  const split = (value) => {
    const include = [];
    const exclude = [];
    for (const item of list(value)) (item.startsWith("!") ? exclude : include).push(item.replace(/^!/u, "").trim());
    return { include: include.filter(Boolean), exclude: exclude.filter(Boolean) };
  };
  const joined = ({ include = [], exclude = [] } = {}) => [...include, ...exclude.map((item) => `!${item}`)].join("|");

  /** The node a filter names: its id, `type:name`, or its name; own objects first. */
  function nodeOf(atlas, found, selector) {
    if (!selector) return undefined;
    if (found.position.has(selector)) return atlas.nodes[found.position.get(selector)];
    const [type, name] = /^[a-z]+:(?!:)/iu.test(selector) ? selector.split(/:(.*)/su, 2) : [undefined, selector];
    const wanted = plain(name);
    const hits = atlas.nodes.filter((node) => (!type || plain(kindOf(node)) === plain(type)) && (plain(node.label) === wanted || String(node.objectId ?? "") === name));
    return hits.find(({ external }) => !external) ?? hits[0];
  }
  /** How a node is named in a filter that is kept: `type:name`, which stays the same when the source changes. */
  const selectorOf = (node) => `${kindOf(node)}:${node.label}`;

  /** A filter of .bca.json as the keys of a state. */
  function filterState(atlas, found, saved = {}) {
    const focus = saved.focus ?? {};
    return {
      in: joined(saved.scope),
      only: [joined(saved.elements), joined(saved.relationships)].filter(Boolean).join("|"),
      state: (saved.state ?? []).join("|"),
      focus: nodeOf(atlas, found, focus.node)?.id ?? "",
      depth: focus.depth ? String(focus.depth) : "",
      direction: focus.direction ?? "",
      path: nodeOf(atlas, found, focus.path)?.id ?? "",
      dim: saved.mode === "dim" ? "1" : "",
      cross: saved.crossing ? "1" : "",
      // How the list shows what the filter lets through.
      group: saved.list?.groupBy ?? "",
      sort: saved.list?.sort ?? "",
      cols: (saved.list?.columns ?? []).join("|"),
      rows: saved.list?.rows ?? ""
    };
  }
  /** The filter of a state as .bca.json keeps it: only what is set. */
  function savedFilter(atlas, found, state) {
    const now = effective(atlas, found, state);
    const names = split(now.only);
    const isRelation = (name) => atlas.relations.some((relation) => plain(relation.kind) === plain(name) || plain(relation.relationship) === plain(name));
    const part = (lists, keep) => {
      const made = Object.fromEntries(Object.entries(lists).map(([key, items]) => [key, items.filter(keep)]).filter(([, items]) => items.length));
      return Object.keys(made).length ? made : undefined;
    };
    const node = (id) => (found.position.has(id) ? selectorOf(atlas.nodes[found.position.get(id)]) : undefined);
    const focus = now.focus && node(now.focus) ? Object.fromEntries(Object.entries({
      node: node(now.focus),
      depth: now.depth === "all" ? "all" : Number(now.depth) > 1 ? Number(now.depth) : undefined,
      direction: DIRECTIONS.includes(now.direction) && now.direction !== "both" ? now.direction : undefined,
      path: node(now.path)
    }).filter(([, value]) => value !== undefined)) : undefined;
    return Object.fromEntries(Object.entries({
      scope: part(split(now.in), () => true),
      elements: part(names, (name) => !isRelation(name)),
      relationships: part(names, isRelation),
      state: statesOf(atlas, now.state).all.length ? statesOf(atlas, now.state).all : undefined,
      focus,
      mode: now.dim ? "dim" : undefined,
      crossing: now.cross ? true : undefined,
      list: listPart(now)
    }).filter(([, value]) => value !== undefined));
  }
  const LIST_KEYS = Object.freeze(["group", "sort", "cols", "rows"]);
  /** The grouping, sorting, columns, and rows of a state as a filter keeps them, or nothing. */
  function listPart(state) {
    const columns = [...list(state.cols)].filter((key) => COLUMNS.some((column) => column.key === key));
    const made = Object.fromEntries(Object.entries({
      groupBy: GROUPS.includes(state.group) ? state.group : undefined,
      sort: state.sort || undefined,
      columns: columns.length ? columns : undefined,
      rows: ROWS.indexOf(state.rows) > 0 ? state.rows : undefined
    }).filter(([, value]) => value !== undefined));
    return Object.keys(made).length ? made : undefined;
  }
  /** The state with its named filter resolved: what the scene is built from. */
  function effective(atlas, found, state) {
    const saved = state.filter && atlas.filters?.[state.filter];
    if (!saved) return state;
    const base = filterState(atlas, found, saved);
    const merged = { ...state };
    for (const key of FILTER_KEYS) if (!state[key] || (key === "depth" && state.depth === DEFAULTS.depth && base.depth)) merged[key] = base[key] || state[key];
    // The filter says how its list shows, until the view says otherwise.
    for (const key of LIST_KEYS) if (!state[key]) merged[key] = base[key] || state[key];
    return merged;
  }
  /** Whether a state filters at all: then the page says so above the map. */
  const filtered = (state) => Boolean(state.filter || state.in || state.only || state.state || state.focus || state.hide || state.off);

  /**
   * What a filter lets through, by position in the atlas.
   * @returns { nodes: Uint8Array, kind: (relation) => boolean } or undefined when nothing is filtered
   */
  function masks(atlas, found, state, inner = []) {
    const scope = split(state.in);
    const names = split(state.only);
    const asked = statesOf(atlas, state.state);
    const states = asked.all;
    // Inside an object there are relations the map of the objects does not have (a procedure calls another).
    const isRelation = (name) => [...atlas.relations, ...inner].some((relation) => plain(relation.kind) === plain(name) || plain(relation.relationship) === plain(name));
    const elements = { include: names.include.filter((name) => !isRelation(name)).map(plain), exclude: names.exclude.filter((name) => !isRelation(name)).map(plain) };
    const relations = { include: names.include.filter(isRelation).map(plain), exclude: names.exclude.filter(isRelation).map(plain) };
    const scoped = scope.include.length || scope.exclude.length;
    const typed = elements.include.length || elements.exclude.length;
    const related = relations.include.length || relations.exclude.length;
    // What is gone since the state compared with is on the map only where the changes are asked for.
    const ghosts = Boolean(atlas.changes?.counts.removed) && state.status !== "changes" && !asked.changes.includes("removed");
    if (!scoped && !typed && !states.length && !related && !ghosts) return undefined;

    // A selector names an app (app:), a namespace with what is below it (namespace:), an object (type:name), or any of them by name.
    const matcher = (selector) => {
      const [prefix, rest] = /^[a-z]+:(?!:)/iu.test(selector) ? selector.split(/:(.*)/su, 2) : [undefined, selector];
      const test = glob(rest);
      const below = glob(`${rest}.*`);
      const app = (node) => test.test(node.kind === "app" ? node.label : node.app ?? "");
      const namespace = (node) => {
        const name = node.kind === "module" ? node.label : node.namespace ?? "";
        return test.test(name) || below.test(name);
      };
      if (prefix && plain(prefix) === "app") return app;
      if (prefix && plain(prefix) === "namespace") return namespace;
      // module: one namespace, without what is below it.
      if (prefix && plain(prefix) === "module") return (node) => test.test(node.kind === "module" ? node.label : node.namespace ?? "");
      if (prefix) return (node) => plain(kindOf(node)) === plain(prefix) && (test.test(node.label) || String(node.objectId ?? "") === rest);
      return (node) => app(node) || namespace(node) || test.test(node.label) || node.id === selector;
    };
    const included = scope.include.map(matcher);
    const excluded = scope.exclude.map(matcher);
    const inScope = (node) => (!included.length || included.some((match) => match(node))) && !excluded.some((match) => match(node));
    const names_ = (node) => [node.element, node.type, node.kind].filter(Boolean).map(plain);
    const isElement = (node) => {
      const own = names_(node);
      return (!elements.include.length || elements.include.some((name) => own.includes(name))) && !elements.exclude.some((name) => own.includes(name));
    };
    // One of each kind of state that is asked for: its worst finding, its rule, its reach, its permission.
    const inState = (at) => {
      if (!states.length) return true;
      if (asked.severity.length && !asked.severity.includes(found.worst(at) ?? "none")) return false;
      if (asked.rules.length && !found.findingsOf.get(at)?.some(({ rule }) => asked.rules.includes(rule))) return false;
      if (asked.changes.length && !asked.changes.includes(atlas.nodes[at].change)) return false;
      for (const status of ["guides", "permissions"]) {
        if (asked[status].length && (atlas.nodes[at].external || !asked[status].includes(objectStatus(atlas, found, at, status)))) return false;
      }
      return true;
    };

    const nodes = new Uint8Array(atlas.nodes.length);
    if (!scoped && !typed && !states.length) nodes.fill(1);
    else {
      // The objects first; an object of the scope draws in what is next to it and is no object (a user guide).
      const inside = new Uint8Array(atlas.nodes.length);
      atlas.nodes.forEach((node, at) => {
        if (node.kind !== "object") return;
        inside[at] = inScope(node) ? 1 : 0;
        nodes[at] = inside[at] && isElement(node) && inState(at) ? 1 : 0;
      });
      const near = new Uint8Array(atlas.nodes.length);
      for (const [from, to] of atlas.edges) {
        if (inside[from]) near[to] = 1;
        if (inside[to]) near[from] = 1;
      }
      const holds = { app: new Uint8Array(atlas.nodes.length), module: new Uint8Array(atlas.nodes.length) };
      const empty = { app: new Uint8Array(atlas.nodes.length).fill(1), module: new Uint8Array(atlas.nodes.length).fill(1) };
      for (const key of ["app", "module"]) {
        found.holderOf[key].forEach((holder, object) => {
          if (holder === undefined || holder < 0) return;
          empty[key][holder] = 0;
          if (nodes[object]) holds[key][holder] = 1;
        });
      }
      atlas.nodes.forEach((node, at) => {
        if (node.kind === "object") return;
        // An app or a namespace is in with one of its objects; one without objects (an app that is only depended on) by its name.
        if (node.kind === "app" || node.kind === "module") nodes[at] = holds[node.kind][at] || (empty[node.kind][at] && !typed && !states.length && inScope(node)) ? 1 : 0;
        else nodes[at] = isElement(node) && inState(at) && (!scoped || near[at] || (included.length > 0 && inScope(node))) ? 1 : 0;
      });
    }
    if (ghosts) atlas.nodes.forEach((node, at) => { if (node.removed) nodes[at] = 0; });
    const kind = (relation) => {
      const own = [plain(relation.kind), plain(relation.relationship)];
      return (!relations.include.length || relations.include.some((name) => own.includes(name))) && !relations.exclude.some((name) => own.includes(name));
    };
    return { nodes, kind: related ? kind : () => true, element: isElement, typed: Boolean(typed), related: Boolean(related), filters: Boolean(scoped || typed || states.length || related) };
  }
  const kindOf = (node) => (node.kind === "object" || node.kind === "member" ? node.type : node.kind);
  /** A relation crosses a module when its ends are not two objects of one namespace of one app. */
  const crosses = (a, b) => !(a.kind === "object" && b.kind === "object" && a.app === b.app && (a.namespace ?? "") === (b.namespace ?? ""));
  const fmtCount = (value) => Number(value).toLocaleString("en-US");

  /** Where each node of an atlas is, the findings on it, and the worst of them. */
  function index(atlas) {
    const position = new Map(atlas.nodes.map((node, at) => [node.id, at]));
    const findingsOf = new Map();
    for (const finding of atlas.findings) {
      for (const at of finding.nodes) (findingsOf.get(at) ?? findingsOf.set(at, []).get(at)).push(finding);
    }
    const worst = (at) => {
      let found;
      for (const finding of findingsOf.get(at) ?? []) if (!found || RANK[finding.severity] > RANK[found]) found = finding.severity;
      return found;
    };
    // The app and the namespace of each object, as nodes of the atlas.
    const holderNodes = { app: new Map(), module: new Map() };
    atlas.nodes.forEach((node, at) => {
      if (node.kind === "app") holderNodes.app.set(node.label, at);
      if (node.kind === "module") holderNodes.module.set(`${node.app ?? ""}\n${node.label}`, at);
    });
    const holderOf = {
      app: atlas.nodes.map((node) => (node.kind === "object" ? holderNodes.app.get(node.app) ?? -1 : -1)),
      module: atlas.nodes.map((node) => (node.kind === "object" && !node.external && !node.removed ? holderNodes.module.get(`${node.app ?? ""}\n${node.namespace}`) ?? holderNodes.module.get(`\n${node.namespace}`) ?? -1 : -1))
    };
    let facts;
    /** What the statuses need of each node: who documents and reaches it, and who permits it. Computed once. */
    const status = () => {
      if (facts) return facts;
      const documents = atlas.relations.findIndex(({ kind }) => kind === "documents");
      const permits = atlas.relations.findIndex(({ kind }) => kind === "permits");
      const documented = new Uint8Array(atlas.nodes.length);
      const reached = new Uint8Array(atlas.nodes.length);
      const permitted = new Uint8Array(atlas.nodes.length);
      const out = atlas.nodes.map(() => []);
      for (const [from, to, relation] of atlas.edges) {
        if (relation === documents) documented[to] = 1;
        else if (relation === permits) permitted[to] = 1;
        else if (atlas.nodes[from].kind === "object" && atlas.nodes[to].kind === "object") out[from].push(to);
      }
      // What a documented page uses, and what that uses, is reached by its guide.
      const open = [];
      documented.forEach((yes, at) => { if (yes) { reached[at] = 1; open.push(at); } });
      while (open.length) {
        for (const next of out[open.pop()]) {
          if (reached[next]) continue;
          reached[next] = 1;
          open.push(next);
        }
      }
      facts = { documented, reached, permitted };
      return facts;
    };
    let guideFacts;
    /**
     * What each user guide has, by its node: the pages it shows, the guides before and after it, and its
     * reach (the objects its pages use, and what those use). Computed once.
     * @returns Map(node => { pages: [label], requires: [label], next: [label], reach })
     */
    const guides = () => {
      if (guideFacts) return guideFacts;
      guideFacts = new Map();
      const documents = atlas.relations.findIndex(({ kind }) => kind === "documents");
      const triggers = atlas.relations.findIndex(({ kind }) => kind === "triggers");
      const out = atlas.nodes.map(() => []);
      const of = (at) => guideFacts.get(at) ?? guideFacts.set(at, { pages: [], requires: [], next: [], reach: 0, shown: [] }).get(at);
      atlas.nodes.forEach((node, at) => { if (node.kind === "guide") of(at); });
      for (const [from, to, relation] of atlas.edges) {
        if (relation === documents) {
          of(from).pages.push(String(atlas.nodes[to].label));
          of(from).shown.push(to);
        } else if (relation === triggers) {
          of(from).next.push(String(atlas.nodes[to].label));
          of(to).requires.push(String(atlas.nodes[from].label));
        } else if (atlas.nodes[from].kind === "object" && atlas.nodes[to].kind === "object") out[from].push(to);
      }
      for (const facts of guideFacts.values()) {
        const seen = new Set(facts.shown);
        const open = [...facts.shown];
        while (open.length) for (const next of out[open.pop()]) if (!seen.has(next)) { seen.add(next); open.push(next); }
        facts.reach = seen.size;
        for (const key of ["pages", "requires", "next"]) facts[key] = [...new Set(facts[key])].sort((a, b) => a.localeCompare(b));
        delete facts.shown;
      }
      return guideFacts;
    };
    let numbers;
    /**
     * The numbers of the apps and namespaces, and how far a change to each object reaches. Computed once.
     * Counted over the objects of the source and every relation between objects:
     *   usedBy       incoming coupling: objects outside that use an object inside
     *   uses         outgoing coupling: objects outside that objects inside use
     *   instability  uses / (usedBy + uses); -1 without a relation to the outside
     *   cohesion     (relations inside + 1) / objects; -1 for fewer than two objects
     *   propagation  the share of all objects a change to one object inside reaches, on average
     * @returns { reach: Float32Array by node, app: Map(node => numbers), module: Map(node => numbers) }
     */
    const metrics = () => {
      if (numbers) return numbers;
      const count = atlas.nodes.length;
      const isObject = atlas.nodes.map((node) => node.kind === "object");
      const own = atlas.nodes.map((node) => node.kind === "object" && !node.external);
      const out = atlas.nodes.map(() => []);
      const seen = new Set();
      for (const [from, to] of atlas.edges) {
        if (from === to || !isObject[from] || !isObject[to] || seen.has(from * count + to)) continue;
        seen.add(from * count + to);
        out[from].push(to);
      }
      // What depends on an object, directly or through others: the circles first (Tarjan), then from the users down.
      const order = new Int32Array(count).fill(-1);
      const low = new Int32Array(count);
      const part = new Int32Array(count).fill(-1);
      const stack = [];
      const onStack = new Uint8Array(count);
      const parts = [];
      let next = 0;
      for (let root = 0; root < count; root++) {
        if (order[root] >= 0 || !isObject[root]) continue;
        const work = [[root, 0]];
        order[root] = low[root] = next++;
        stack.push(root);
        onStack[root] = 1;
        while (work.length) {
          const frame = work[work.length - 1];
          const [node] = frame;
          if (frame[1] < out[node].length) {
            const to = out[node][frame[1]++];
            if (order[to] < 0) {
              order[to] = low[to] = next++;
              stack.push(to);
              onStack[to] = 1;
              work.push([to, 0]);
            } else if (onStack[to]) low[node] = Math.min(low[node], order[to]);
          } else {
            work.pop();
            if (work.length) low[work[work.length - 1][0]] = Math.min(low[work[work.length - 1][0]], low[node]);
            if (low[node] === order[node]) {
              const members = [];
              for (;;) {
                const member = stack.pop();
                onStack[member] = 0;
                part[member] = parts.length;
                members.push(member);
                if (member === node) break;
              }
              parts.push(members);
            }
          }
        }
      }
      // Tarjan closes what is used before what uses it: walked backwards, every user is done before what it uses.
      const words = Math.ceil(parts.length / 32) || 1;
      const users = parts.map(() => undefined);
      const reach = new Float32Array(count);
      const total = own.filter(Boolean).length;
      const ownIn = parts.map((members) => members.filter((member) => own[member]).length);
      for (let at = parts.length - 1; at >= 0; at--) {
        const mine = users[at] ?? new Uint32Array(words);
        mine[at >> 5] |= 1 << (at & 31);
        let reached = 0;
        for (let word = 0; word < words; word++) {
          let bits = mine[word];
          while (bits) {
            const bit = 31 - Math.clz32(bits & -bits);
            reached += ownIn[word * 32 + bit];
            bits &= bits - 1;
          }
        }
        for (const member of parts[at]) {
          if (own[member]) reach[member] = total > 1 ? (reached - 1) / (total - 1) : 0;
          for (const to of out[member]) {
            if (part[to] === at) continue;
            const theirs = users[part[to]] ??= new Uint32Array(words);
            for (let word = 0; word < words; word++) theirs[word] |= mine[word];
          }
        }
        users[at] = undefined;
      }
      const holders = {};
      for (const key of ["app", "module"]) {
        const facts = new Map();
        const of = (holder) => facts.get(holder) ?? facts.set(holder, { objects: 0, inside: 0, from: new Set(), to: new Set(), reach: 0 }).get(holder);
        const holderAt = holderOf[key];
        holderAt.forEach((holder, object) => {
          if (holder === undefined || holder < 0 || !own[object]) return;
          const entry = of(holder);
          entry.objects++;
          entry.reach += reach[object];
        });
        for (let from = 0; from < count; from++) {
          for (const to of out[from]) {
            const [a, b] = [own[from] ? holderAt[from] : -1, own[to] ? holderAt[to] : -1];
            if (a >= 0 && a === b) of(a).inside++;
            else {
              if (a >= 0) of(a).to.add(to);
              if (b >= 0) of(b).from.add(from);
            }
          }
        }
        holders[key] = new Map([...facts].map(([holder, entry]) => [holder, {
          objects: entry.objects,
          usedBy: entry.from.size,
          uses: entry.to.size,
          instability: entry.from.size + entry.to.size ? entry.to.size / (entry.from.size + entry.to.size) : -1,
          cohesion: entry.objects > 1 ? (entry.inside + 1) / entry.objects : -1,
          propagation: entry.objects ? entry.reach / entry.objects : 0
        }]));
      }
      numbers = { reach, ...holders };
      return numbers;
    };
    return { position, findingsOf, worst, holderOf, status, metrics, guides };
  }

  /** The numbers of a node that is an app or a namespace, or nothing. */
  const holderMetrics = (found, node, at) => (at >= 0 && (node.kind === "app" || node.kind === "module") ? found.metrics()[node.kind].get(at) : undefined);
  /** The numbers of a node as the inspector shows them: [[label, text]]. */
  function numbersOf(found, node, at, atlas) {
    const holder = holderMetrics(found, node, at);
    if (holder) {
      const numbers = HOLDER_METRICS.filter(({ key, text }) => text(holder[key])).map(({ key, title, text }) => [title, key === "usedBy" || key === "uses" ? `${text(holder[key])} objects outside` : text(holder[key])]);
      if (!atlas) return numbers;
      // Of its objects: how many are an interface (what others can stand in for), and how many a guide reaches.
      const members = [];
      found.holderOf[node.kind].forEach((held, object) => { if (held === at) members.push(object); });
      if (members.length) {
        const share = (count) => `${(count / members.length * 100).toFixed(0)} %`;
        const abstract = members.filter((object) => atlas.nodes[object].type === "interface").length;
        numbers.push(["Abstractness", `${(abstract / members.length).toFixed(2)} (${abstract} of ${members.length} objects are an interface)`]);
        if (atlas.nodes.some(({ kind, draft }) => kind === "guide" && !draft)) numbers.push(["Guide reach", `${share(members.filter((object) => objectStatus(atlas, found, object, "guides") !== "unreached").length)} of its objects`]);
      }
      return numbers;
    }
    if (!(at >= 0 && node.kind === "object" && !node.external)) return [];
    const numbers = [];
    if (atlas) {
      // What an object is to others: the interfaces it implements, who permits it, and the guides that show it.
      const kindAt = (name) => atlas.relations.findIndex(({ kind }) => kind === name);
      const [implementsAt, permitsAt, documentsAt] = ["implements", "permits", "documents"].map(kindAt);
      const names = (ends) => [...new Set(ends.map((end) => atlas.nodes[end].label))].sort();
      const implemented = names(atlas.edges.filter(([from, , relation]) => from === at && relation === implementsAt).map(([, to]) => to));
      const permitted = names(atlas.edges.filter(([from, to, relation]) => to === at && relation === permitsAt && atlas.nodes[from].type === "permissionset").map(([from]) => from));
      const guides = atlas.edges.filter(([, to, relation]) => to === at && relation === documentsAt).length;
      if (implemented.length) numbers.push(["Implements", implemented.join(", ")]);
      if (permitted.length) numbers.push(["Permitted by", permitted.join(", ")]);
      if (guides) numbers.push(["Guides", `${guides} ${guides === 1 ? "shows" : "show"} this object`]);
      else if (objectStatus(atlas, found, at, "guides") === "reached") numbers.push(["Guides", "reached by a guide, shown by none"]);
    }
    numbers.push(["Propagation", `${(found.metrics().reach[at] * 100).toFixed(1)} % of the objects depend on it`]);
    return numbers;
  }
  /** How many nodes the view has without its filter: what "10 of 16 nodes" counts from. Nothing when no filter is set. */
  function totalOf(atlas, found, given, within) {
    const state = effective(atlas, found, given);
    if (!FILTER_KEYS.some((key) => key !== "depth" && key !== "dim" && state[key])) return undefined;
    const bare = { ...given, filter: "" };
    for (const key of FILTER_KEYS) bare[key] = DEFAULTS[key];
    return sceneOf(atlas, found, bare, within).entries.length;
  }
  /** The class of a node for the statuses that are counted: cohesion (of its namespace, for an object) and propagation. */
  function metricStatus(atlas, found, node, at, status) {
    const numbers = found.metrics();
    const members = Array.isArray(node.objects) ? node.objects : undefined;
    if (status === "propagation") {
      const share = members ? members.reduce((sum, object) => sum + numbers.reach[object], 0) / (members.length || 1) : holderMetrics(found, node, at)?.propagation ?? (at >= 0 && node.kind === "object" && !node.external ? numbers.reach[at] : -1);
      return share < 0 ? "none" : share > 0.1 ? "wide" : share >= 0.01 ? "medium" : share > 0 ? "narrow" : "none";
    }
    const holder = holderMetrics(found, node, at) ?? (at >= 0 && node.kind === "object" && !node.external ? numbers.module.get(found.holderOf.module[at]) : members?.length ? numbers.module.get(found.holderOf.module[members[0]]) : undefined);
    const cohesion = holder?.cohesion ?? -1;
    return cohesion < 0 ? "single" : cohesion >= 1.5 ? "high" : cohesion >= 1 ? "medium" : "low";
  }

  /**
   * Groups the relations of a scene say: the circles (nodes that reach each other), or the communities
   * (nodes with more relations to each other than to the rest, by modularity).
   * @returns the name of the group per node
   */
  function relationGroups(labels, edges, by) {
    const count = labels.length;
    if (by === "cycle") {
      const out = labels.map(() => []);
      for (const [from, to] of edges) if (from !== to) out[from].push(to);
      const order = new Int32Array(count).fill(-1);
      const low = new Int32Array(count);
      const onStack = new Uint8Array(count);
      const stack = [];
      const names = labels.map(() => "No cycle");
      const circles = [];
      let next = 0;
      for (let root = 0; root < count; root++) {
        if (order[root] >= 0) continue;
        const work = [[root, 0]];
        order[root] = low[root] = next++;
        stack.push(root);
        onStack[root] = 1;
        while (work.length) {
          const frame = work[work.length - 1];
          const [node] = frame;
          if (frame[1] < out[node].length) {
            const to = out[node][frame[1]++];
            if (order[to] < 0) {
              order[to] = low[to] = next++;
              stack.push(to);
              onStack[to] = 1;
              work.push([to, 0]);
            } else if (onStack[to]) low[node] = Math.min(low[node], order[to]);
          } else {
            work.pop();
            if (work.length) low[work[work.length - 1][0]] = Math.min(low[work[work.length - 1][0]], low[node]);
            if (low[node] !== order[node]) continue;
            const members = [];
            for (;;) {
              const member = stack.pop();
              onStack[member] = 0;
              members.push(member);
              if (member === node) break;
            }
            if (members.length > 1) circles.push(members);
          }
        }
      }
      // The largest circle first; each is named by the node in it that comes first by name.
      circles.sort((a, b) => b.length - a.length);
      circles.forEach((members, at) => {
        const first = members.map((member) => labels[member]).sort((a, b) => a.localeCompare(b))[0];
        for (const member of members) names[member] = `Cycle ${at + 1}: ${first} and ${members.length - 1} more`;
      });
      return names;
    }
    // Communities: every node moves to the neighbors it gains the most modularity with, until none moves.
    const weightOf = labels.map(() => new Map());
    const degree = new Float64Array(count);
    let total = 0;
    for (const [from, to, , weight = 1] of edges) {
      if (from === to) continue;
      weightOf[from].set(to, (weightOf[from].get(to) ?? 0) + weight);
      weightOf[to].set(from, (weightOf[to].get(from) ?? 0) + weight);
      degree[from] += weight;
      degree[to] += weight;
      total += weight;
    }
    // Louvain: the moves, then every community as one node, and the moves again, until nothing moves.
    const community = Int32Array.from(labels, (_, at) => at);
    let links = weightOf;
    let weights = degree;
    let owner = Int32Array.from(labels, (_, at) => at);
    for (let level = 0; level < 12 && total; level++) {
      const size = links.length;
      const home = Int32Array.from({ length: size }, (_, at) => at);
      const sum = Float64Array.from(weights);
      let changed = false;
      for (let round = 0, moved = true; moved && round < 20; round++) {
        moved = false;
        for (let node = 0; node < size; node++) {
          if (!weights[node]) continue;
          const near = new Map();
          for (const [other, weight] of links[node]) if (other !== node) near.set(home[other], (near.get(home[other]) ?? 0) + weight);
          const from = home[node];
          sum[from] -= weights[node];
          let best = from;
          let gain = (near.get(from) ?? 0) - (sum[from] * weights[node]) / (2 * total);
          for (const [candidate, weight] of [...near].sort((x, y) => x[0] - y[0])) {
            const value = weight - (sum[candidate] * weights[node]) / (2 * total);
            if (value > gain + 1e-12) {
              gain = value;
              best = candidate;
            }
          }
          sum[best] += weights[node];
          if (best !== from) {
            home[node] = best;
            moved = true;
            changed = true;
          }
        }
      }
      if (!changed) break;
      // The communities become the nodes of the next round.
      const number = new Map();
      for (let node = 0; node < size; node++) if (!number.has(home[node])) number.set(home[node], number.size);
      const nextLinks = Array.from({ length: number.size }, () => new Map());
      const nextWeights = new Float64Array(number.size);
      for (let node = 0; node < size; node++) {
        const mine = number.get(home[node]);
        nextWeights[mine] += weights[node];
        for (const [other, weight] of links[node]) {
          const theirs = number.get(home[other]);
          nextLinks[mine].set(theirs, (nextLinks[mine].get(theirs) ?? 0) + weight);
        }
      }
      owner = owner.map((at) => number.get(home[at]));
      links = nextLinks;
      weights = nextWeights;
    }
    owner.forEach((id, node) => { community[node] = id; });
    const members = new Map();
    community.forEach((id, node) => (members.get(id) ?? members.set(id, []).get(id)).push(node));
    const names = labels.map(() => "No relation");
    for (const nodes of members.values()) {
      if (nodes.length < 2) {
        if (degree[nodes[0]]) names[nodes[0]] = `Alone: ${labels[nodes[0]]}`;
        continue;
      }
      // A community is named by its most connected node.
      const hub = nodes.reduce((best, node) => (degree[node] > degree[best] || (degree[node] === degree[best] && labels[node].localeCompare(labels[best]) < 0) ? node : best));
      for (const node of nodes) names[node] = `Around ${labels[hub]}`;
    }
    return names;
  }

  /** The class of one object for a status that is read from the atlas: its key in STATUS_CLASSES. */
  function objectStatus(atlas, found, at, status) {
    const node = atlas.nodes[at];
    if (status === "changes") return node.change ?? "same";
    const facts = found.status();
    if (status === "guides") return (node.kind === "guide" && !node.draft) || facts.documented[at] ? "documented" : facts.reached[at] ? "reached" : "unreached";
    if (node.kind !== "object" || node.external || !PERMITTED_TYPES.has(node.type)) return "free";
    return facts.permitted[at] ? "permitted" : "unpermitted";
  }
  /** The class of what holds objects (an app, a namespace, an area): all, some, or none of them. */
  function holderStatus(atlas, found, members, status) {
    const counts = new Map();
    for (const at of members) {
      const key = objectStatus(atlas, found, at, status);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    // What holds something that changed has changed; else it is affected where one of its objects is.
    if (status === "changes") return counts.get("new") || counts.get("changed") || counts.get("removed") ? "changed" : counts.get("affected") ? "affected" : "same";
    const [good, bad] = status === "guides" ? [(counts.get("documented") ?? 0) + (counts.get("reached") ?? 0), counts.get("unreached") ?? 0] : [counts.get("permitted") ?? 0, counts.get("unpermitted") ?? 0];
    if (!good && !bad) return status === "guides" ? "unreached" : "free";
    return !bad ? (status === "guides" ? "reached" : "permitted") : good ? "partly" : status === "guides" ? "unreached" : "unpermitted";
  }

  /** The class a node falls into for a color mode: { key, label, color }. */
  function classOf(atlas, found, node, at, mode, coupling) {
    if (STATUS_CLASSES[mode]) {
      let key;
      if (mode === "coupling") key = coupling;
      else if (mode === "cohesion" || mode === "propagation") key = metricStatus(atlas, found, node, at, mode);
      // Inside an object the single procedures say whether they changed.
      else if (mode === "changes" && (node.kind === "member" || at < 0)) key = node.change ?? "same";
      else if (node.kind === "object" || node.kind === "guide") key = at >= 0 ? objectStatus(atlas, found, at, mode) : "free";
      else key = holderStatus(atlas, found, Array.isArray(node.objects) ? node.objects : (HOLDERS[node.kind] && at >= 0 ? found.holderOf[node.kind].flatMap((holder, object) => (holder === at ? [object] : [])) : []), mode);
      const [, label, color] = STATUS_CLASSES[mode].find(([id]) => id === key);
      return { key, label, color };
    }
    if (mode === "visibility") return { key: node.level ?? "none", label: node.level ?? "no level", color: atlas.visibility[node.level] ?? NEUTRAL };
    if (mode === "health") {
      const severity = node.kind === "rule" ? node.severity : at >= 0 ? found.worst(at) : undefined;
      return { key: severity ?? "none", label: severity ?? "no finding", color: SEVERITY[severity] ?? NEUTRAL };
    }
    if (node.kind === "area") return { key: node.column, label: `${node.column}, by area`, color: node.color };
    if (node.external) return { key: "external", label: "other apps", color: node.color };
    return { key: kindOf(node), label: node.kind === "object" || node.kind === "member" ? node.type : (KIND_NAMES[node.kind] ?? node.kind).toLowerCase(), color: node.color };
  }

  // The tiles of Start when .bca.json names none, and what each is read from.
  const TILES = Object.freeze({
    health: { title: "State", source: "From the rules of bca check and `check` in .bca.json" },
    todo: { title: "What to do now", source: "From the findings of bca check, the most severe rule first" },
    guides: { title: "Documentation from tests", source: "From the AL UI tests and their documentation tags (bca docs)" },
    map: { title: "The map", source: "From the AL source and app.json" },
    permissions: { title: "Permissions", source: "From the permission sets of the AL source" },
    hotspots: { title: "Hotspots", source: "From the history of Git and the relations: how often an object changed times how many objects use it" },
    changes: { title: "Changes", source: "From Git: the working copy against `--against` or `sources.git.against` in .bca.json" },
    sources: { title: "Read from", source: "From `sources` in .bca.json" },
    metrics: { title: "Numbers", source: "Counted in the AL source" }
  });
  const DASHBOARD = Object.freeze([{ tile: "health" }, { tile: "todo" }, { tile: "guides" }, { tile: "permissions" }, { tile: "hotspots" }, { tile: "map", size: "wide" }, { tile: "metrics" }, { tile: "sources" }]);
  // What a rule of the check is about: Start tells the state by these.
  const AREAS = Object.freeze([["stability", "Stability"], ["security", "Security"], ["quality", "Quality"]]);
  const areaOf = (atlas, rule) => atlas.check?.rules?.find(({ id }) => id === rule)?.area ?? "quality";

  /**
   * The findings of the check as a table: what Check opens. Tabs by severity, a filter by rule (or by
   * what the rules are about), by the app or namespace a finding is in, and only what is new against
   * the compared state.
   * @returns { tabs: [{ id, title, count }], rules: [{ id, title, count }], areas: [{ id, title, count }], scopes: [{ id, title }],
   *   compared, total, rows: [{ index, severity, rule, title, area, message, fix?, file?, line?, node?, label?, fresh }] }
   */
  function findingsTable(atlas, found, state) {
    const titles = new Map((atlas.check?.rules ?? []).map(({ id, title }) => [id, title]));
    const holders = (at) => [found.holderOf.app[at], found.holderOf.module[at]].filter((holder) => holder >= 0);
    const all = atlas.findings.map((finding, index) => {
      const at = finding.nodes.find((node) => atlas.nodes[node].kind !== "rule");
      const node = at === undefined ? undefined : atlas.nodes[at];
      return {
        index, severity: finding.severity, rule: finding.rule, title: titles.get(finding.rule) ?? finding.rule, area: areaOf(atlas, finding.rule),
        message: finding.message, fix: finding.fix, file: finding.file ?? node?.file, line: finding.file ? finding.line : node?.line,
        node: node?.id, label: node ? String(node.label) : undefined, at, fresh: Boolean(finding.new)
      };
    });
    // The apps and namespaces that hold a finding: the scope to choose from.
    const scopes = new Map();
    for (const row of all) if (row.at !== undefined) for (const holder of holders(row.at)) scopes.set(atlas.nodes[holder].id, `${atlas.nodes[holder].kind === "app" ? "App" : "Namespace"}: ${atlas.nodes[holder].label}`);
    const where = state.where && found.position.has(state.where) ? found.position.get(state.where) : -1;
    const isArea = AREAS.some(([id]) => id === state.rule);
    const passes = (row, { rule = true } = {}) => (!rule || !state.rule || (isArea ? row.area === state.rule : row.rule === state.rule))
      && (where < 0 || (row.at !== undefined && holders(row.at).includes(where)))
      && (!state.fresh || !atlas.changes || row.fresh);
    const scoped = all.filter((row) => passes(row));
    const count = (rows, key, value) => rows.filter((row) => row[key] === value).length;
    const offered = all.filter((row) => passes(row, { rule: false }));
    const rows = scoped.filter((row) => !state.sev || row.severity === state.sev)
      .sort((a, b) => RANK[b.severity] - RANK[a.severity] || a.rule.localeCompare(b.rule) || String(a.file ?? "").localeCompare(String(b.file ?? "")) || (a.line ?? 0) - (b.line ?? 0) || a.message.localeCompare(b.message));
    return {
      tabs: [{ id: "", title: "All", count: scoped.length }, ...["error", "warning", "info"].map((id) => ({ id, title: id === "info" ? "Info" : `${id[0].toUpperCase()}${id.slice(1)}s`, count: count(scoped, "severity", id) }))],
      rules: [...new Set(offered.map(({ rule }) => rule))].sort().map((id) => ({ id, title: titles.get(id) ?? id, count: count(offered, "rule", id) })),
      areas: AREAS.map(([id, title]) => ({ id, title, count: count(offered, "area", id) })).filter(({ count: has }) => has),
      scopes: [...scopes].map(([id, title]) => ({ id, title })).sort((a, b) => a.title.localeCompare(b.title)),
      compared: Boolean(atlas.changes),
      total: all.length,
      rows: rows.map(({ at, ...row }) => row)
    };
  }
  /**
   * Start: the tiles of the project in the order of `dashboard` in .bca.json, and behind every number
   * the state of the page that shows its nodes (`go`).
   * @returns [{ tile, title, size, source, filter?, ...facts }]: a fact is { count, go } or a list of { title, count, go }
   */
  function dashboard(atlas, found) {
    const MAP = { area: "map", level: "objects", viewpoint: "layered" };
    // The findings as a table: what Check opens.
    const LIST = { area: "map", check: "list" };
    const own = atlas.nodes.flatMap((node, at) => (node.kind === "object" && !node.external && !node.removed ? [at] : []));
    const has = (id, list) => list.some((item) => item.id === id);
    const size = (view) => {
      const shows = scene(atlas, found, { ...DEFAULTS, ...view });
      return { nodes: shows.entries.length, relations: shows.edges.length };
    };
    const story = (id) => (atlas.stories.some((entry) => entry.id === id) ? { area: "map", story: id, step: "0" } : undefined);
    // What .bca.json says does not count here (`important: false`) is not on Start.
    const out = new Set((atlas.unimportant ?? []).map(plain));
    const counts_ = (...names) => !names.some((name) => out.has(plain(name)));
    const counted = (status) => {
      const counts = {};
      for (const at of own) {
        const key = objectStatus(atlas, found, at, status);
        counts[key] = (counts[key] ?? 0) + 1;
      }
      return counts;
    };
    const facts = {
      health() {
        // A finding without a node (one of the project) is shown where the findings are told step by step.
        const severities = ["error", "warning", "info"].map((severity) => {
          const findings = atlas.findings.filter((finding) => finding.severity === severity);
          const onNode = findings.some((finding) => finding.nodes.some((at) => atlas.nodes[at].kind !== "rule"));
          return { id: severity, title: severity, count: findings.length, go: findings.length ? { ...LIST, sev: severity } : undefined, map: findings.length && onNode ? { ...MAP, status: "health", state: severity } : undefined };
        });
        // By what the rules are about: the worst finding of each, and how many.
        const areas = AREAS.map(([id, title]) => {
          const findings = atlas.findings.filter((finding) => areaOf(atlas, finding.rule) === id);
          const worst = findings.reduce((best, { severity }) => (RANK[severity] > (RANK[best] ?? 0) ? severity : best), "");
          return { id, title, count: findings.length, worst, go: findings.length ? { ...LIST, rule: id } : undefined };
        });
        return { passed: atlas.summary.health.passed, failOn: atlas.summary.health.failOn ?? "error", severities, areas, story: story("fix"), go: { ...MAP, status: "health" }, list: LIST };
      },
      todo() {
        const rank = { error: 3, warning: 2, info: 1 };
        const rules = new Map();
        for (const finding of atlas.findings) {
          const rule = rules.get(finding.rule) ?? rules.set(finding.rule, { id: finding.rule, title: finding.rule, severity: finding.severity, count: 0, onNode: false, fix: finding.fix }).get(finding.rule);
          rule.count++;
          if (rank[finding.severity] > rank[rule.severity]) rule.severity = finding.severity;
          if (finding.nodes.some((at) => atlas.nodes[at].kind !== "rule")) rule.onNode = true;
        }
        const sorted = [...rules.values()].sort((a, b) => rank[b.severity] - rank[a.severity] || b.count - a.count || a.title.localeCompare(b.title));
        // The single findings, the most severe first, each with its place in the source.
        const findings = findingsTable(atlas, found, DEFAULTS).rows.map((row) => ({ ...row, go: { ...LIST, rule: row.rule, ...(row.node ? { sel: row.node } : {}) } }));
        return { rules: sorted.map(({ onNode, ...rule }) => ({ ...rule, go: { ...LIST, rule: rule.id } })), findings, story: story("fix"), list: LIST };
      },
      guides() {
        const guides = atlas.nodes.filter((node) => node.kind === "guide" && !node.draft).length;
        const counts = counted("guides");
        const process = has("process", atlas.viewpoints);
        return {
          guides: { count: guides, go: guides ? { ...MAP, viewpoint: process ? "process" : "layered", only: process ? "" : "guide" } : undefined },
          objects: own.length,
          // The UI tests a guide is written from, and the pages a guide shows.
          tests: atlas.summary.uiTests ? { documented: atlas.summary.uiTests.documented, total: atlas.summary.uiTests.documented + atlas.summary.uiTests.undocumented } : undefined,
          pages: guides ? (() => {
            const pages = own.filter((at) => atlas.nodes[at].type === "page");
            const guided = pages.filter((at) => objectStatus(atlas, found, at, "guides") === "documented").length;
            return { guided, total: pages.length, go: guided ? { ...MAP, only: "page", status: "guides", state: "documented" } : undefined, missing: pages.length - guided ? { ...MAP, only: "page", status: "guides", state: "reached,unreached" } : undefined };
          })() : undefined,
          reach: guides ? ["documented", "reached", "unreached"].map((key) => ({ id: key, title: STATUS_CLASSES.guides.find(([id]) => id === key)[1], count: counts[key] ?? 0, go: counts[key] ? { ...MAP, status: "guides", state: key } : undefined })) : [],
          stories: atlas.stories.filter((entry) => entry.kind === "journey").map((entry) => ({ id: entry.id, title: entry.title, count: entry.steps.length, go: story(entry.id) }))
        };
      },
      permissions() {
        const sets = own.filter((at) => atlas.nodes[at].type === "permissionset").length;
        const counts = counted("permissions");
        const organization = has("organization", atlas.viewpoints);
        return {
          sets: { count: sets, go: sets ? { ...MAP, viewpoint: organization ? "organization" : "layered", only: organization ? "" : "permissionset" } : undefined },
          needing: (counts.permitted ?? 0) + (counts.unpermitted ?? 0),
          classes: ["permitted", "unpermitted"].map((key) => ({ id: key, title: STATUS_CLASSES.permissions.find(([id]) => id === key)[1], count: counts[key] ?? 0, go: counts[key] ? { ...MAP, status: "permissions", state: key } : undefined }))
        };
      },
      map({ filter }) {
        const named = filter && atlas.filters?.[filter] ? { filter } : {};
        const way = (item, view) => ({ id: item.id, title: item.title, summary: item.summary, ...size({ ...view, ...named }), go: { area: "map", ...view, ...named } });
        return {
          filter: named.filter,
          levels: atlas.levels.filter(({ id, title }) => id !== "procedures" && counts_(id, title)).map((level) => way(level, { level: level.id, viewpoint: "layered" })),
          viewpoints: atlas.viewpoints.filter(({ id, title }) => id !== "layered" && counts_(id, title)).map((viewpoint) => way(viewpoint, { level: "objects", viewpoint: viewpoint.id })),
          filters: named.filter ? [] : Object.keys(atlas.filters ?? {}).map((name) => ({ id: name, title: name, ...size({ level: "objects", filter: name }), go: { ...MAP, filter: name } })),
          stories: atlas.stories.filter((entry) => entry.kind !== "journey" && entry.id !== "fix").map((entry) => ({ id: entry.id, title: entry.title, summary: entry.summary, count: entry.steps.length, go: story(entry.id) }))
        };
      },
      metrics() {
        const types = new Map();
        for (const at of own) types.set(atlas.nodes[at].type, (types.get(atlas.nodes[at].type) ?? 0) + 1);
        const level = (id) => (has(id, atlas.levels) ? { area: "map", level: id, viewpoint: "layered" } : undefined);
        return {
          totals: [
            { id: "apps", title: "apps", count: atlas.nodes.filter((node) => node.kind === "app" && !node.external).length, go: level("apps") },
            { id: "modules", title: "namespaces", count: atlas.nodes.filter((node) => node.kind === "module").length, go: level("modules") },
            { id: "objects", title: "objects", count: own.length, go: MAP },
            { id: "relations", title: "relations", count: atlas.summary.relations, go: { ...MAP, form: "list", sort: "in" } }
          ].filter(({ id, title }) => counts_(id, title)),
          types: [...types].filter(([type]) => counts_(type, atlas.nodes.find((node) => node.type === type)?.element)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([type, count]) => ({ id: type, title: type, count, go: { ...MAP, only: type } }))
        };
      },
      sources: () => ({ sources: atlas.sources, go: { area: "setup" } }),
      // A hotspot changes often and many objects use it: a change there is likely, and it reaches far.
      hotspots() {
        const spots = own.map((at) => ({ at, node: atlas.nodes[at] })).filter(({ node }) => node.commits > 0 && node.usedBy > 0)
          .map(({ node }) => ({ id: node.id, title: String(node.label), type: node.type, commits: node.commits, usedBy: node.usedBy, count: node.commits * node.usedBy, go: { ...MAP, sel: node.id, focus: node.id, direction: "in" } }))
          .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
        return { history: own.some((at) => atlas.nodes[at].commits !== undefined), spots: spots.slice(0, 8), more: Math.max(0, spots.length - 8), go: { ...MAP, form: "list", sort: "in", size: "commits" } };
      },
      // A comparison comes from Git: until one is set there is nothing to count.
      changes() {
        const changes = atlas.changes;
        if (!changes) return {};
        const WORDS = { new: "new", changed: "changed", removed: "removed", affected: "affected" };
        // The objects; the user guides are told on their own.
        const counts = {};
        for (const node of atlas.nodes) if (node.kind === "object" && node.change) counts[node.change] = (counts[node.change] ?? 0) + 1;
        return {
          against: changes.against,
          commit: changes.commit,
          findings: { new: atlas.findings.filter((finding) => finding.new).length, fixed: changes.findings?.fixed.length ?? 0 },
          relations: changes.relations?.new.length ?? 0,
          classes: Object.keys(WORDS).map((key) => ({ id: key, title: WORDS[key], count: counts[key] ?? 0, go: counts[key] ? { ...MAP, status: "changes", state: key } : undefined })),
          guides: changes.guides.map((title) => ({ id: title, title, go: { ...MAP, status: "changes", viewpoint: has("process", atlas.viewpoints) ? "process" : "layered", q: title } })),
          hot: own.filter((at) => atlas.nodes[at].commits > 1).sort((a, b) => atlas.nodes[b].commits - atlas.nodes[a].commits || atlas.nodes[a].label.localeCompare(atlas.nodes[b].label)).slice(0, 5)
            .map((at) => ({ id: atlas.nodes[at].id, title: atlas.nodes[at].label, count: atlas.nodes[at].commits, go: { ...MAP, sel: atlas.nodes[at].id } })),
          go: { ...MAP, status: "changes" }
        };
      }
    };
    // A comparison is told first when there is one, unless .bca.json places the tiles.
    // The hotspots need the history of Git: without it the tile is left out, unless .bca.json places it.
    const usual = DASHBOARD.filter(({ tile }) => tile !== "hotspots" || own.some((at) => atlas.nodes[at].commits > 0));
    const tiles = atlas.dashboard?.length ? atlas.dashboard : atlas.changes ? [usual[0], { tile: "changes" }, ...usual.slice(1)] : usual;
    return tiles.filter(({ tile }) => facts[tile] && counts_(tile)).map((entry) => ({ ...entry, title: TILES[entry.tile].title, source: TILES[entry.tile].source, size: entry.size ?? "normal", ...facts[entry.tile](entry) }));
  }

  /**
   * What a combination of the switches shows: the level and the viewpoint as one definition.
   * @param level the level to resolve for, when what is gone into decides it
   * @returns { id, level, viewpoint, status, title, summary, reads, kinds, relations, connected?, types?, from?, holders?, flow?, form?, group }
   */
  function viewOf(atlas, state, level = state.level) {
    const at = atlas.levels.find(({ id }) => id === level) ?? atlas.levels[0];
    const viewpoint = atlas.viewpoints.find(({ id }) => id === state.viewpoint) ?? atlas.viewpoints[0];
    const status = atlas.statuses.find(({ id }) => id === state.status);
    const layered = viewpoint.id === "layered";
    const base = {
      id: `${at.id}/${viewpoint.id}`,
      level: at,
      viewpoint,
      status,
      title: layered ? at.title : at.id === "objects" ? viewpoint.title : `${at.title}: ${viewpoint.title}`,
      summary: layered ? at.summary : at.id === "objects" ? viewpoint.summary : `${viewpoint.summary} Seen on the level of the ${at.title.toLowerCase()}.`,
      reads: layered ? at.reads : viewpoint.reads,
      form: at.id === "objects" && viewpoint.form ? viewpoint.form : at.form
    };
    if (at.id === "landscape") return { ...base, flow: true, kinds: ["object"], relations: viewpoint.relations, group: "kind" };
    if (at.kinds && layered) return { ...base, kinds: at.kinds, relations: at.relations, group: at.group };
    // The apps or the namespaces, connected by what their objects do with each other in this viewpoint.
    if (at.kinds) return { ...base, kinds: at.kinds, holders: at.kinds[0], relations: viewpoint.relations, group: at.group };
    return { ...base, kinds: ["object", ...(viewpoint.kinds ?? [])], relations: viewpoint.relations, connected: !layered, types: viewpoint.types, from: viewpoint.from, group: "namespace" };
  }

  /** The level the view is on: what is gone into decides it before the switch does. */
  function levelOf(atlas, found, state) {
    const inner = state.inside && found.position.has(state.inside) ? atlas.nodes[found.position.get(state.inside)] : undefined;
    if (inner?.kind === "object") return "procedures";
    if (inner && HOLDERS[inner.kind] && state.level !== "landscape") return "objects";
    return atlas.levels.some(({ id }) => id === state.level && id !== "procedures") ? state.level : atlas.levels[0].id;
  }

  /**
   * The part of the atlas a state asks for, as the graph draws it.
   * @param found index(atlas)
   * @param within the inside of state.inside (createInside in src/app/atlas.js), when the state opens an object
   * @returns { key, view, title, summary, within, entries: [{ node, at }], place, nodes: [{ label, group, color }],
   *   classOf, classes: [{ key, label, color, count }], edges: [[from, to, kind, weight]], kinds, groups }
   */
  // What a map draws at most when .bca.json names no map.maxNodes.
  const MAX_NODES = 2000;
  const STANDS = { modules: ["namespace", "namespaces"], apps: ["app", "apps"] };
  /**
   * The scene, and with `max` never more nodes than the map draws (map.maxNodes of .bca.json, with `max: true`).
   * Above it a group stands for its nodes: the namespaces for the objects, then the apps. Where no group can
   * (a focus, the inside of a namespace), the most connected nodes stay. `most` of the result says so:
   * { nodes: what there was, max, by: "modules" | "apps" | undefined }, and the summary names the next step.
   */
  function scene(atlas, found, given, within, { max } = {}) {
    const full = sceneOf(atlas, found, given, within);
    const limit = max === true ? Number(atlas.map?.maxNodes) || MAX_NODES : Number(max) || 0;
    if (!limit || full.entries.length <= limit) return full;
    const count = fmtCount(full.entries.length);
    const told = (shown, by, text) => ({ ...shown, key: `${shown.key}\nmost:${limit}:${by ?? ""}`, summary: `${text} ${shown.summary}`, most: { nodes: full.entries.length, max: limit, by } });
    const state = effective(atlas, found, given);
    if (!full.within && !full.flow && !state.focus) {
      for (const level of { objects: ["modules", "apps"], modules: ["apps"] }[state.level] ?? []) {
        if (!atlas.levels.some(({ id }) => id === level)) continue;
        const stood = sceneOf(atlas, found, { ...given, level, inside: "" });
        if (!stood.entries.length || stood.entries.length > limit) continue;
        return told(stood, level, `${count} nodes are more than the map draws (map.maxNodes: ${fmtCount(limit)}), so each ${STANDS[level][0]} stands for its objects. Open ${level === "apps" ? "an app" : "a namespace"}, or set a filter, to see single objects.`);
      }
    }
    return told(sceneOf(atlas, found, given, within, { most: limit }), undefined, `The ${fmtCount(limit)} most connected of ${count} nodes (map.maxNodes). Set a filter or a focus to see the others.`);
  }
  function sceneOf(atlas, found, given, within, { most } = {}) {
    const state = effective(atlas, found, given);
    const resolved = viewOf(atlas, state, levelOf(atlas, found, state));
    // The filter: what it lets through of the atlas. Dimmed, everything stays and what is out steps back.
    const mask = masks(atlas, found, state, within?.relations);
    // What is gone is never dimmed: it is out.
    const hides = mask && (!state.dim || !mask.filters);
    const ok = (at) => !hides || Boolean(mask.nodes[at]);
    const shows = mask ? { ...resolved, relations: resolved.relations.filter((kind) => mask.kind(atlas.relations.find((relation) => relation.kind === kind) ?? { kind })) } : resolved;
    const { position } = found;
    const entries = [];
    const place = new Map();
    const enter = (node, at) => {
      if (!place.has(node.id)) {
        place.set(node.id, entries.length);
        entries.push({ node, at });
      }
      return place.get(node.id);
    };
    const kindIndex = new Map();
    const kinds = [];
    const kindAt = (relation) => {
      if (!kindIndex.has(relation.kind)) {
        kindIndex.set(relation.kind, kinds.length);
        kinds.push({ ...relation });
      }
      return kindIndex.get(relation.kind);
    };
    let links = [];
    let title = shows.title;
    let summary = shows.summary;
    const opened = within && state.inside && position.has(state.inside);
    // An app or a namespace that is gone into: its objects.
    const holder = !opened && state.inside && position.has(state.inside) ? atlas.nodes[position.get(state.inside)] : undefined;
    const holds = holder && HOLDERS[holder.kind];
    // What the overview adds to a node: its column, and its place in it.
    const ranks = new Map();
    let columns;
    // Columns of a viewpoint (its lanes), not of the overview: every relation shows as usual.
    let laned = false;
    if (shows.flow && !opened) {
      const inside = holds ? (node) => holds(node, holder) : undefined;
      if (holds) {
        title = holder.label;
        summary = `How the ${(KIND_NAMES[holder.kind] ?? holder.kind).toLowerCase()} ${holder.label} works, from left to right: its application interfaces, its application components, and its data objects.`;
      }
      const column = atlas.nodes.map((node) => (node.test ? -1 : FLOW.findIndex(({ of }) => of(node))));
      if (hides) column.forEach((_, at) => { if (!mask.nodes[at]) column[at] = -1; });
      // In a holder: its objects.
      if (inside) atlas.nodes.forEach((node, at) => { if (column[at] >= 0 && (node.external || !inside(node))) column[at] = -1; });
      const objects = column.filter((at) => at >= 0).length;
      // Many objects: an area stands for the objects of one kind it holds.
      let areaOf;
      let unit = (at) => atlas.nodes[at];
      let finish = () => {};
      const own = objects > FLOW_OBJECTS ? atlas.nodes.filter((node, at) => column[at] >= 0 && !node.external) : [];
      // Areas only where they divide: the objects of one namespace of one app (a namespace gone into) show one by one.
      const by = ["namespace", "app"].find((key) => new Set(own.map((node) => node[key] ?? "")).size > 1);
      if (by) {
        // A namespace of several apps is one area per app, so each opens to all of its objects.
        const appsOf = new Map();
        for (const node of own) (appsOf.get(node.namespace) ?? appsOf.set(node.namespace, new Set()).get(node.namespace)).add(node.app);
        const shared = (node) => by === "namespace" && node.namespace !== undefined && appsOf.get(node.namespace)?.size > 1;
        areaOf = (node) => (node.external ? "Other apps" : `${node[by] ?? `No ${by}`}${shared(node) ? ` (${node.app})` : ""}`);
        const size = FLOW.map(() => new Map());
        atlas.nodes.forEach((node, at) => { if (column[at] >= 0) size[column[at]].set(areaOf(node), (size[column[at]].get(areaOf(node)) ?? 0) + 1); });
        const kept = size.map((areas) => new Set([...areas].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, areas.size > FLOW_AREAS ? FLOW_AREAS - 1 : FLOW_AREAS).map(([name]) => name)));
        const named = areaOf;
        areaOf = (node, at) => (kept[column[at]].has(named(node)) ? named(node) : "");
        const holderKind = { namespace: "module", app: "app" }[by];
        const areas = new Map();
        const areaAt = (at) => {
          const node = atlas.nodes[at];
          const name = areaOf(node, at);
          const key = `area::${FLOW[column[at]].key}::${name}`;
          if (!areas.has(key)) {
            const real = name && atlas.nodes.find((candidate) => candidate.kind === holderKind && candidate.label === (by === "namespace" ? node.namespace : name) && (by !== "namespace" || !candidate.app || candidate.app === node.app));
            const made = { id: key, kind: "area", element: "Grouping", layer: "Other", aspect: "Composite", column: FLOW[column[at]].key, area: name, label: "", color: node.color, holder: real?.id, count: 0, members: [] };
            // The objects an area stands for, for what a status says about it; not a fact of the node.
            Object.defineProperty(made, "objects", { value: [], enumerable: false });
            areas.set(key, made);
          }
          const area = areas.get(key);
          area.count++;
          area.objects.push(at);
          if (area.members.length < 6) area.members.push(node.label);
          return area;
        };
        const units = atlas.nodes.map((_, at) => (column[at] < 0 ? undefined : areaAt(at)));
        unit = (at) => units[at];
        finish = () => {
          const others = FLOW.map((_, at) => (size[at].size > kept[at].size ? size[at].size - kept[at].size : 0));
          for (const area of areas.values()) {
            const at = FLOW.findIndex(({ key }) => key === area.column);
            const what = `${fmtCount(area.count)} ${FLOW[at].one}${area.count === 1 ? "" : "s"}`;
            area.label = `${area.area || `${fmtCount(others[at])} more areas`} · ${fmtCount(area.count)}`;
            // An area that is no app or namespace leads to the level that lists what it holds, one by one.
            if (!area.holder) area.leadsTo = area.area === "Other apps" ? "apps" : by === "app" ? "apps" : "modules";
            area.about = `${what} ${area.area ? `of ${area.area}` : `of ${fmtCount(others[at])} smaller areas`}: ${area.members.join(", ")}${area.count > area.members.length ? `, and ${fmtCount(area.count - area.members.length)} more` : ""}.`;
          }
        };
      }
      // Relations between columns, each once, from the left column to the right.
      const between = new Set(shows.relations);
      const weights = new Map();
      const flows = new Map();
      const add = (from, to, kind, weight) => {
        if (column[from] < 0 || column[to] < 0 || column[from] === column[to]) return;
        const [a, b] = column[from] < column[to] ? [from, to] : [to, from];
        const key = `${unit(a).id}\n${unit(b).id}\n${kind}`;
        if (!weights.has(key)) flows.set(key, [a, b, kind]);
        weights.set(key, (weights.get(key) ?? 0) + (weight ?? 1));
      };
      // By position, not taken apart: the documentation draws hundreds of pictures, and each goes over every edge.
      for (const edge of atlas.edges) {
        if (column[edge[0]] >= 0 && column[edge[1]] >= 0 && between.has(atlas.relations[edge[2]].kind)) add(edge[0], edge[1], "uses", edge[3]);
      }
      // What each object or area leads to, one column on.
      const after = new Map();
      for (const [a, b] of flows.values()) (after.get(unit(a).id) ?? after.set(unit(a).id, new Set()).get(unit(a).id)).add(unit(b).id);
      // Between areas, a relation that also runs through the column in between is told by that way.
      if (areaOf) {
        for (const [key, [a, b]] of [...flows]) {
          if (column[b] - column[a] < 2) continue;
          const through = [...(after.get(unit(a).id) ?? [])].some((middle) => middle !== unit(b).id && after.get(middle)?.has(unit(b).id));
          if (through) flows.delete(key);
        }
      }
      const order = new Map();
      // Areas stand in the same order in every column: the largest first, the rest of them last.
      if (areaOf) {
        const total = new Map();
        atlas.nodes.forEach((_, at) => { if (column[at] >= 0) total.set(unit(at).area, (total.get(unit(at).area) ?? 0) + 1); });
        const sorted = [...total.keys()].sort((a, b) => (a === "") - (b === "") || total.get(b) - total.get(a) || a.localeCompare(b, undefined, { numeric: true }));
        atlas.nodes.forEach((_, at) => { if (column[at] >= 0) order.set(unit(at).id, sorted.indexOf(unit(at).area)); });
      }
      atlas.nodes.forEach((node, at) => {
        if (column[at] < 0) return;
        const shown = unit(at);
        if (!place.has(shown.id)) ranks.set(shown.id, column[at]);
        enter(shown, shown === node ? at : -1);
      });
      finish();
      if (flows.size) kindAt({ ...USES });
      for (const [key, [a, b, kind]] of flows) {
        if (!place.has(unit(a).id) || !place.has(unit(b).id)) continue;
        links.push([place.get(unit(a).id), place.get(unit(b).id), kindAt({ ...USES, kind }), weights.get(key)]);
      }
      columns = FLOW.map(({ key, title: name }, rank) => ({ key, title: name, rank })).filter(({ rank }) => [...ranks.values()].includes(rank));
      for (const [id, at] of order) ranks.set(id, { rank: ranks.get(id), order: at });
    } else if (holds) {
      title = holder.label;
      summary = `The objects of the ${(KIND_NAMES[holder.kind] ?? holder.kind).toLowerCase()} ${holder.label}, and what they do with each other.`;
      const relations = new Set(shows.relations);
      const member = atlas.nodes.map((node, at) => node.kind === "object" && !node.external && holds(node, holder) && ok(at));
      atlas.nodes.forEach((node, at) => { if (member[at]) enter(node, at); });
      for (const kind of shows.relations) {
        const relation = atlas.relations.find((candidate) => candidate.kind === kind);
        if (relation && atlas.edges.some((edge) => atlas.relations[edge[2]] === relation && member[edge[0]] && member[edge[1]])) kindAt(relation);
      }
      for (const edge of atlas.edges) {
        if (!member[edge[0]] || !member[edge[1]] || !relations.has(atlas.relations[edge[2]].kind)) continue;
        links.push([place.get(atlas.nodes[edge[0]].id), place.get(atlas.nodes[edge[1]].id), kindAt(atlas.relations[edge[2]]), edge[3]]);
      }
    } else if (opened) {
      const center = atlas.nodes[position.get(state.inside)];
      title = `Inside ${center.label}`;
      summary = "Its procedures, triggers, and events, and what each of them does with other objects.";
      enter(center, position.get(state.inside));
      // A viewpoint other than Layered keeps its relationships, and the members that take part in them.
      const wanted = shows.viewpoint.id === "layered" ? undefined : new Set(shows.relations);
      const inner = new Map(within.nodes.map((node) => [node.id, node]));
      // Every filter applies inside as well: a member by what it is, a relation by its kind, an object outside by all of them.
      const member = (node) => !hides || mask.element(node);
      const all = !wanted && !(hides && mask.related);
      if (all) for (const node of within.nodes) if (member(node)) enter(node, -1);
      for (const [from, to, relation, weight] of within.edges) {
        const kind = within.relations[relation];
        if (wanted && !wanted.has(kind.kind)) continue;
        if (hides && !mask.kind(kind)) continue;
        // What holds the members is no relation to filter by: it shows with all of them.
        if (!all && kind.kind === "contains") continue;
        if ([from, to].some((id) => (inner.has(id) ? !member(inner.get(id)) : id !== center.id && !(position.has(id) && ok(position.get(id)))))) continue;
        for (const id of [from, to]) {
          if (place.has(id)) continue;
          if (inner.has(id)) enter(inner.get(id), -1);
          else if (position.has(id) && ok(position.get(id))) enter(atlas.nodes[position.get(id)], position.get(id));
        }
        if (place.has(from) && place.has(to)) links.push([place.get(from), place.get(to), kindAt(within.relations[relation]), weight]);
      }
      // Three columns: who calls, the object with its procedures, and what they touch.
      const sides = new Map();
      for (const [from, to] of links) {
        const [a, b] = [entries[from].node, entries[to].node];
        const own = (node) => node.id === center.id || inner.has(node.id);
        if (own(a) && !own(b)) sides.set(b.id, (sides.get(b.id) ?? 0) + 1);
        if (!own(a) && own(b)) sides.set(a.id, (sides.get(a.id) ?? 0) - 1);
      }
      if (sides.size) {
        for (const { node } of entries) ranks.set(node.id, node.id === center.id || inner.has(node.id) ? { rank: 1, order: node.id === center.id ? 0 : 1 + (node.line ?? 0) } : (sides.get(node.id) ?? 1) < 0 ? 0 : 2);
        columns = [{ key: "callers", title: "Who calls", rank: 0 }, { key: "procedures", title: center.label, rank: 1 }, { key: "touched", title: "What they touch", rank: 2 }];
        laned = true;
      }
    } else if (shows.holders) {
      // Apps or namespaces, and what their objects do with each other in this viewpoint.
      const holderOf = found.holderOf[shows.holders];
      const relations = new Set(shows.relations);
      const sums = new Map();
      for (const edge of atlas.edges) {
        const from = edge[0];
        const to = edge[1];
        const relation = edge[2];
        const weight = edge[3];
        const a = holderOf[from];
        const b = holderOf[to];
        if (a === undefined || b === undefined || a < 0 || b < 0 || a === b || !relations.has(atlas.relations[relation].kind) || !ok(from) || !ok(to)) continue;
        const key = `${a}\n${b}\n${relation}`;
        sums.set(key, (sums.get(key) ?? 0) + (weight ?? 1));
      }
      const touched = new Set([...sums.keys()].flatMap((key) => key.split("\n").slice(0, 2).map(Number)));
      atlas.nodes.forEach((node, at) => { if (node.kind === shows.holders && (!node.external || touched.has(at)) && ok(at)) enter(node, at); });
      for (const kind of shows.relations) {
        const relation = atlas.relations.findIndex((candidate) => candidate.kind === kind);
        if ([...sums.keys()].some((key) => Number(key.split("\n")[2]) === relation)) kindAt(atlas.relations[relation]);
      }
      links = [...sums].map(([key, weight]) => {
        const [a, b, relation] = key.split("\n").map(Number);
        return [place.get(atlas.nodes[a].id), place.get(atlas.nodes[b].id), kindAt(atlas.relations[relation]), weight];
      });
    } else {
      const wanted = new Set(shows.kinds);
      const relations = new Set(shows.relations);
      const from = shows.from && new Set(shows.from);
      const types = new Set(shows.types ?? []);
      const candidate = atlas.nodes.map((node, at) => wanted.has(node.kind) && ok(at));
      const picked = [];
      const touched = new Set();
      for (const edge of atlas.edges) {
        const relation = atlas.relations[edge[2]];
        if (!relations.has(relation.kind) || !candidate[edge[0]] || !candidate[edge[1]]) continue;
        if (from && !from.has(atlas.nodes[edge[0]].type)) continue;
        if (state.cross && !crosses(atlas.nodes[edge[0]], atlas.nodes[edge[1]])) continue;
        picked.push(edge);
        touched.add(edge[0]);
        touched.add(edge[1]);
      }
      atlas.nodes.forEach((node, at) => {
        if (!candidate[at]) return;
        const always = node.kind !== "object" || (types.has(node.type) && !node.external);
        if (shows.connected && !touched.has(at) && !always) return;
        enter(node, at);
      });
      // In the order of the viewpoint, so the legend reads the same every time.
      for (const kind of shows.relations) {
        const relation = atlas.relations.find((candidateRelation) => candidateRelation.kind === kind);
        if (relation && picked.some((edge) => atlas.relations[edge[2]] === relation)) kindAt(relation);
      }
      links = picked.map((edge) => [place.get(atlas.nodes[edge[0]].id), place.get(atlas.nodes[edge[1]].id), kindAt(atlas.relations[edge[2]]), edge[3]]);
      // A viewpoint with lanes stands in columns: who does it, what is done, and where. The last lane takes the rest.
      const lanes = shows.connected && shows.viewpoint.lanes;
      if (lanes && entries.length) {
        const laneOf = (node) => {
          const at = lanes.findIndex(({ kinds: laneKinds, types: laneTypes }) => (laneKinds ? laneKinds.includes(node.kind) : laneTypes ? node.kind === "object" && laneTypes.includes(node.type) : true));
          return at < 0 ? lanes.length - 1 : at;
        };
        entries.forEach(({ node }) => ranks.set(node.id, laneOf(node)));
        // Inside a lane a relation is an order: what leads to what stands above it.
        const inLane = links.filter(([from, to]) => from !== to && ranks.get(entries[from].node.id) === ranks.get(entries[to].node.id));
        const before = new Map();
        for (const [from, to] of inLane) (before.get(to) ?? before.set(to, new Set()).get(to)).add(from);
        const placed = new Map();
        const byLabel = (a, b) => Number(Boolean(entries[a].node.draft)) - Number(Boolean(entries[b].node.draft)) || String(entries[a].node.label).localeCompare(String(entries[b].node.label));
        const visit = (at, on = new Set()) => {
          if (placed.has(at) || on.has(at)) return;
          on.add(at);
          for (const previous of [...(before.get(at) ?? [])].sort(byLabel)) visit(previous, on);
          placed.set(at, placed.size);
        };
        const ordered = new Set(inLane.flat().filter((value, at) => at % 4 < 2));
        // First the chains, in their order; then what stands alone, by name.
        for (const at of [...entries.keys()].filter((at) => ordered.has(at)).sort(byLabel)) visit(at);
        for (const at of [...entries.keys()].sort(byLabel)) visit(at);
        for (const [at, order] of placed) ranks.set(entries[at].node.id, { rank: ranks.get(entries[at].node.id), order });
        columns = lanes.map(({ key, title: name }, rank) => ({ key, title: name, rank }));
        laned = true;
      }
    }

    // Only a node and what is near it: on both sides, only what leads to it, or only what it leads to.
    // With a path, the shortest ways from the node to another one.
    let keep;
    if (state.focus && place.has(state.focus)) {
      const start = place.get(state.focus);
      const direction = DIRECTIONS.includes(state.direction) ? state.direction : "both";
      // The steps from a set of nodes: forwards along the relations, backwards, or both.
      const walk = (from, forwards, backwards, most = Infinity) => {
        const distance = new Map([[from, 0]]);
        let rim = [from];
        for (let depth = 1; rim.length && depth <= most; depth++) {
          const next = [];
          for (const [a, b] of links) {
            for (const [here, there, allowed] of [[a, b, forwards], [b, a, backwards]]) {
              if (!allowed || !distance.has(here) || distance.get(here) !== depth - 1 || distance.has(there)) continue;
              distance.set(there, depth);
              next.push(there);
            }
          }
          rim = next;
        }
        return distance;
      };
      const out = direction !== "in";
      const into = direction !== "out";
      if (state.path && place.has(state.path) && state.path !== state.focus) {
        const end = place.get(state.path);
        const there = walk(start, out, into);
        const back = walk(end, into, out);
        keep = new Set([start, end]);
        if (there.has(end)) for (const [at, steps] of there) if (back.has(at) && steps + back.get(at) === there.get(end)) keep.add(at);
      } else keep = new Set(walk(start, out, into, state.depth === "all" ? Infinity : Math.max(1, Number(state.depth) || 1)).keys());
    }
    // More than the map draws and no group to stand for them: the most connected stay.
    if (most && (keep ? keep.size : entries.length) > most) {
      const degree = new Uint32Array(entries.length);
      for (const [from, to] of links) {
        degree[from]++;
        degree[to]++;
      }
      keep = new Set([...(keep ?? entries.keys())].sort((a, b) => degree[b] - degree[a] || a - b).slice(0, most));
    }
    const renumber = new Map();
    const shownEntries = [];
    entries.forEach((entry, at) => {
      if (keep && !keep.has(at)) return;
      renumber.set(at, shownEntries.length);
      shownEntries.push(entry);
    });
    const edges = links.filter(([from, to]) => renumber.has(from) && renumber.has(to)).map(([from, to, kind, weight]) => [renumber.get(from), renumber.get(to), kind, weight]);

    // Groups hold together; classes give the colors and the legend.
    const groupBy = state.group || (opened ? "kind" : holds ? (holder.kind === "module" ? "kind" : "namespace") : shows.group);
    // The overview groups by its columns, in their order.
    const byColumn = columns && !state.group;
    const columnOf = (node) => columns.find(({ rank }) => rank === (ranks.get(node.id)?.rank ?? ranks.get(node.id)))?.title ?? "";
    const titled = (name) => String(name ?? "").replace(/([a-z])([A-Z])/gu, "$1 $2");
    const related = groupBy === "cycle" || groupBy === "community" ? relationGroups(shownEntries.map(({ node }) => String(node.label)), edges, groupBy) : undefined;
    const relatedOf = related && new Map(shownEntries.map(({ node }, at) => [node, related[at]]));
    // The user guides by what they are about: the first feature, journey, or role each names, its first page, or its test file.
    const guided = GUIDE_GROUPS[groupBy] || groupBy === "page" || groupBy === "file";
    const firstOf = (value) => String(value ?? "").split(", ")[0];
    const guideGroup = (node) => (node.kind !== "guide" ? (groupBy === "page" && node.type === "page" ? String(node.label) : "Not a user guide")
      : groupBy === "page" ? found.guides().get(found.position.get(node.id))?.pages[0] ?? "No page"
        : groupBy === "file" ? node.file ?? "No file" : firstOf(node[GUIDE_GROUPS[groupBy]] ?? (groupBy === "role" ? node.permissions : undefined)) || `No ${groupBy}`);
    const groupOf = (node) => (byColumn ? columnOf(node) : guided ? guideGroup(node) : related ? relatedOf.get(node) : groupBy === "element" || groupBy === "aspect" || groupBy === "layer" ? titled(node[groupBy]) : groupBy === "none" ? "" : groupBy === "kind" ? kindOf(node) : (node.external && groupBy === "namespace" ? undefined : node[groupBy]) ?? (node.external ? "Other apps" : node.kind === "object" ? "" : node.kind === "guide" ? "User guides" : node.kind));
    const groups = [...new Set(shownEntries.map(({ node }) => String(groupOf(node))))].sort((a, b) => (byColumn ? columns.findIndex(({ title: name }) => name === a) - columns.findIndex(({ title: name }) => name === b) : a.localeCompare(b)));
    const groupPosition = new Map(groups.map((group, at) => [group, at]));
    // Grouped by app or namespace, a group has the numbers of the app or namespace it is.
    const holderKind = !byColumn && groupBy === "app" ? "app" : !byColumn && groupBy === "namespace" ? "module" : undefined;
    const groupMetrics = holderKind && shownEntries.some(({ node }) => node.kind === "object") ? groups.map((group) => {
      const member = shownEntries.find(({ node, at }) => at >= 0 && node.kind === "object" && !node.external && String(groupOf(node)) === group);
      return member ? found.metrics()[holderKind].get(found.holderOf[holderKind][member.at]) : undefined;
    }) : undefined;
    // The colors say what the status asks for; without one, what each node is.
    const mode = shows.status?.id ?? "kind";
    // Coupling: how much depends on a node (Ca) against how much it depends on (Ce), among what shows.
    let coupling;
    if (mode === "coupling") {
      const into = new Uint32Array(shownEntries.length);
      const out = new Uint32Array(shownEntries.length);
      for (const [from, to, , weight] of edges) {
        out[from] += weight ?? 1;
        into[to] += weight ?? 1;
      }
      coupling = shownEntries.map((_, at) => {
        const total = into[at] + out[at];
        const instability = total ? out[at] / total : -1;
        return instability < 0 ? "isolated" : instability < 1 / 3 ? "stable" : instability > 2 / 3 ? "unstable" : "balanced";
      });
    }
    const classes = new Map();
    const own = [];
    const classed = shownEntries.map(({ node, at }, place) => {
      const hit = classOf(atlas, found, node, at, mode, coupling?.[place]);
      const entry = classes.get(hit.key) ?? classes.set(hit.key, { ...hit, count: 0 }).get(hit.key);
      entry.count++;
      // A color of its own stays.
      own.push(hit.color);
      return entry;
    });
    // Classes without a color of their own share the palette, in a fixed order.
    [...classes.values()].filter(({ color }) => !color).sort((a, b) => String(a.key).localeCompare(String(b.key)))
      .forEach((entry, at) => { entry.color = entry.key === "none" ? NEUTRAL : PALETTE[at % PALETTE.length]; });
    // A status has its classes in a fixed order; the rest are the largest first.
    const order = STATUS_CLASSES[mode]?.map(([key]) => key);
    return {
      key: [opened || holds ? `inside:${state.inside}${columns ? ":flow" : ""}:${shows.viewpoint.id}` : shows.id, state.focus, state.depth, groupBy, state.direction, state.path, state.cross, state.dim ? "" : `${state.in}\n${state.only}\n${state.state}`, mask ? shows.relations.join() : ""].join("\n"),
      // What a filter that dims leaves out: these nodes step back.
      ...(mask && state.dim ? { dimmed: new Set(shownEntries.map(({ at }, index) => (at >= 0 && !mask.nodes[at] ? index : -1)).filter((index) => index >= 0)) } : {}),
      view: shows,
      title,
      summary,
      within: Boolean(opened || holds),
      entries: shownEntries,
      place: new Map(shownEntries.map(({ node }, at) => [node.id, at])),
      // Each with its id, so a node keeps its place when what shows changes.
      nodes: shownEntries.map(({ node }, at) => {
        const rank = ranks.get(node.id);
        return { id: node.id, label: node.label, group: groupPosition.get(String(groupOf(node))), color: own[at] ?? classed[at].color, symbol: symbolOf(atlas, node), ...(node.draft ? { dashed: true } : {}),
          ...(rank === undefined ? {} : typeof rank === "number" ? { rank } : rank) };
      }),
      // The overview: its columns, and relations that stay quiet until something is selected.
      ...(columns ? { ...(laned ? {} : { flow: true }), columns: columns.filter(({ rank }) => shownEntries.some(({ node }) => (ranks.get(node.id)?.rank ?? ranks.get(node.id)) === rank)) } : {}),
      classOf: classed,
      classes: [...classes.values()].sort((a, b) => (order ? order.indexOf(a.key) - order.indexOf(b.key) : b.count - a.count)),
      edges,
      kinds,
      groups,
      ...(groupMetrics ? { groupMetrics } : {})
    };
  }

  /**
   * What of a scene shows: the classes and kinds of relation a state hides are out.
   * @returns { nodes: Uint8Array, kinds: Uint8Array, degree: Uint32Array } flags by index, and how many relations each node has among what shows
   */
  function shown(view, state, atlas) {
    const hidden = list(state.hide);
    const off = list(state.off);
    // A class by its key, or by its name in the legend ("other apps").
    const nodes = Uint8Array.from(view.classOf, (entry) => (hidden.has(String(entry.key)) || hidden.has(String(entry.label)) ? 0 : 1));
    const kinds = Uint8Array.from(view.kinds, ({ kind }) => (off.has(kind) ? 0 : 1));
    const degree = new Uint32Array(view.entries.length);
    for (const [from, to, kind] of view.edges) {
      if (!nodes[from] || !nodes[to] || !kinds[kind]) continue;
      degree[from]++;
      degree[to]++;
    }
    return { nodes, kinds, degree };
  }

  /** The nodes of a scene a search finds, by index. */
  function matches(view, query) {
    const wanted = String(query ?? "").trim().toLowerCase();
    if (!wanted) return [];
    return view.entries.map(({ node }, at) => ([node.label, node.type, node.kind, node.namespace, node.app, node.objectId]
      .some((value) => String(value ?? "").toLowerCase().includes(wanted)) ? at : -1)).filter((at) => at >= 0);
  }

  /**
   * A metric of the glossary as a number per node of a scene; below 0 where a node has none.
   * An app and a namespace have their own instability, cohesion, and propagation; an object has the
   * cohesion of its namespace.
   */
  function metricValues(view, found, by, degree) {
    if (by === "relations") return Array.from(degree);
    if (by === "findings") return view.entries.map(({ at }) => (at >= 0 ? found.findingsOf.get(at)?.length ?? 0 : 0));
    if (by === "instability" || by === "cohesion" || by === "propagation") {
      const numbers = found.metrics();
      return view.entries.map(({ node, at }) => {
        const holder = holderMetrics(found, node, at);
        if (holder) return holder[by];
        if (at < 0 || node.kind !== "object" || node.external) return -1;
        if (by === "propagation") return numbers.reach[at];
        if (by === "cohesion") return numbers.module.get(found.holderOf.module[at])?.cohesion ?? -1;
        const total = (node.uses ?? 0) + (node.usedBy ?? 0);
        return total ? (node.uses ?? 0) / total : -1;
      });
    }
    return view.entries.map(({ node }) => Number(node[by]) || 0);
  }

  /** A number per node to size it by, or nothing for the same size. */
  function sizeValues(view, found, by, degree) {
    // Coupling reads best when what has many relations is large.
    by ||= view.view.status?.id === "coupling" ? "relations" : "";
    if (!SIZES.includes(by)) return undefined;
    const values = metricValues(view, found, by, degree);
    return values.some((value) => value > 0) ? values : undefined;
  }

  const metricText = (by, value) => (by === "propagation" ? `${(value * 100).toFixed(1)} %` : Number.isInteger(value) ? fmtCount(value) : value.toFixed(2));
  const METRIC_WORDS = { usedBy: "used by", uses: "uses", relations: "relations", instability: "instability", cohesion: "cohesion", propagation: "propagation", lines: "lines", complexity: "complexity", commits: "commits", objects: "objects", findings: "findings" };

  /**
   * The groups of a scene as the map draws them: an outlined, named area each, with its numbers on it.
   * Whatever the nodes are grouped by, a group says how it holds together and how it hangs on the others,
   * counted over the relations that show (two nodes with several relations count once per direction):
   *   inside  relations between two nodes of the group
   *   across  relations that leave the group or come into it
   *   inner   the share of its relations that stay inside, from 0 to 1: the area is filled as strong (cohesion)
   *   outer   its relations across against the most of any group, from 0 to 1: the outline is as thick (coupling)
   *   to      what it uses of each other group: [[group, relations]], a line as thick between the two areas
   * A group that is no app and no namespace has its instability and its cohesion from the same count.
   * A metric (`tint` of the state) tints the area instead and leaves every node its color: an app and a
   * namespace by their own number, any other group by the mean of its nodes (a count by the sum).
   * @returns [{ label, count, text, inside, across, inner?, outer, to, tint? }] by the index of the group
   */
  function groupFacts(view, found, state, flags) {
    const by = SIZES.includes(state.tint) ? state.tint : "";
    const values = by ? metricValues(view, found, by, flags.degree) : undefined;
    const summed = by === "objects" || by === "findings" || by === "lines" || by === "commits";
    const groups = view.groups.map((label) => ({ label, count: 0, sum: 0, with: 0, inside: 0, across: 0, from: new Set(), uses: new Set(), to: new Map() }));
    const total = view.nodes.length;
    const pairs = new Set();
    for (const [from, to, kind] of view.edges) {
      if (from === to || !flags.nodes[from] || !flags.nodes[to] || (flags.kinds.length && !flags.kinds[kind]) || pairs.has(from * total + to)) continue;
      pairs.add(from * total + to);
      const [a, b] = [view.nodes[from].group ?? 0, view.nodes[to].group ?? 0];
      if (!groups[a] || !groups[b]) continue;
      if (a === b) groups[a].inside++;
      else {
        groups[a].across++;
        groups[b].across++;
        groups[a].uses.add(to);
        groups[b].from.add(from);
        groups[a].to.set(b, (groups[a].to.get(b) ?? 0) + 1);
      }
    }
    const widest = Math.max(0, ...groups.map(({ across }) => across));
    view.nodes.forEach((node, index) => {
      const group = groups[node.group ?? 0];
      if (!group || !flags.nodes[index]) return;
      group.count++;
      if (values && values[index] >= 0) {
        group.sum += values[index];
        group.with++;
      }
    });
    const tints = groups.map((group, at) => {
      if (!by || !group.count) return undefined;
      const own = view.groupMetrics?.[at]?.[by];
      if (own !== undefined) return own >= 0 ? own : undefined;
      return group.with ? (summed ? group.sum : group.sum / group.with) : undefined;
    });
    const most = Math.max(0, ...tints.filter((value) => value !== undefined));
    return groups.map((group, at) => {
      // An app and a namespace have their own numbers, of the whole source; any other group the ones of what shows.
      const metrics = view.groupMetrics ? view.groupMetrics[at] : view.groups.length > 1 ? {
        instability: group.from.size + group.uses.size ? group.uses.size / (group.from.size + group.uses.size) : -1,
        cohesion: group.count > 1 ? (group.inside + 1) / group.count : -1
      } : undefined;
      const parts = [`${fmtCount(group.count)} ${group.count === 1 ? "node" : "nodes"}`];
      if (view.groups.length > 1 && group.inside + group.across) parts.push(`${fmtCount(group.inside)} inside`, `${fmtCount(group.across)} across`);
      for (const key of ["instability", "cohesion"]) if (metrics && metrics[key] >= 0 && key !== by) parts.push(`${key} ${metrics[key].toFixed(2)}`);
      if (tints[at] !== undefined) parts.push(`${METRIC_WORDS[by]} ${metricText(by, tints[at])}`);
      const related = group.inside + group.across;
      return {
        label: group.label, count: group.count, text: parts.join(" · "), inside: group.inside, across: group.across,
        ...(related ? { inner: group.inside / related } : {}), outer: widest ? group.across / widest : 0, to: [...group.to].sort((a, b) => a[0] - b[0]),
        ...(tints[at] !== undefined ? { tint: most > 0 ? tints[at] / most : 0, value: tints[at] } : {})
      };
    });
  }

  /** A ring per node as wide as a metric says (`ring` of the state), or nothing. */
  function ringValues(view, found, state, degree, color = "#7C3AED") {
    if (!SIZES.includes(state.ring)) return undefined;
    const values = metricValues(view, found, state.ring, degree);
    const most = Math.max(0, ...values);
    if (!(most > 0)) return undefined;
    return values.map((value) => (value > 0 ? { color, width: 1 + 3 * Math.sqrt(value / most) } : undefined));
  }

  /** How thick each relation is drawn (`line` of the state): 0, 1, or 2 by how many places in the code it has; or nothing. */
  function lineWidths(view, state) {
    if (!LINES.includes(state.line)) return undefined;
    const most = Math.max(1, ...view.edges.map(([, , , weight]) => weight ?? 1));
    if (most <= 1) return undefined;
    const top = Math.log(most);
    return Uint8Array.from(view.edges, ([, , , weight]) => {
      const share = Math.log(Math.max(weight ?? 1, 1)) / top;
      return share < 0.34 ? 0 : share < 0.67 ? 1 : 2;
    });
  }

  /** Check: a ring per node in the color of its worst finding, or nothing. */
  function rings(view, found) {
    return view.entries.map(({ at }) => {
      const severity = at >= 0 ? found.worst(at) : undefined;
      return severity ? { color: SEVERITY[severity], width: severity === "info" ? 1.2 : 2.4 } : undefined;
    });
  }

  /**
   * What a comparison with another Git state says, for its panel: the objects that changed, are new, or are gone,
   * each with what it affects and through which relations; the relations and findings that came and went; the numbers.
   * @returns { against, commit, counts, objects: { changed, new, removed: [{ id, label, type, file, affects, via: [kind] }] },
   *   affected, relations: { new, removed: [{ from, to, fromLabel, toLabel, kind }] }, findings: { new: [finding], fixed }, numbers, guides } or undefined
   */
  function comparison(atlas, found) {
    const changes = atlas.changes;
    if (!changes) return undefined;
    // Who uses each object, and how: what a change of it reaches directly.
    const users = new Map();
    for (const [from, to, relation] of atlas.edges) {
      const [user, used] = [atlas.nodes[from], atlas.nodes[to]];
      if (user.kind !== "object" || user.external || used.kind !== "object" || !used.change || used.change === "affected" || from === to) continue;
      const entry = users.get(to) ?? users.set(to, { nodes: new Set(), kinds: new Set() }).get(to);
      entry.nodes.add(from);
      entry.kinds.add(atlas.relations[relation].kind);
    }
    const objects = { changed: [], new: [], removed: [] };
    let affected = 0;
    atlas.nodes.forEach((node, at) => {
      if (node.kind !== "object" || !node.change) return;
      if (node.change === "affected") affected++;
      else objects[node.change]?.push({ id: node.id, label: node.label, type: node.type, file: node.file, affects: users.get(at)?.nodes.size ?? 0, via: [...users.get(at)?.kinds ?? []].sort() });
    });
    for (const rows of Object.values(objects)) rows.sort((a, b) => b.affects - a.affects || a.label.localeCompare(b.label));
    const label = (id) => (found.position.has(id) ? atlas.nodes[found.position.get(id)].label : id);
    const told = (rows) => (rows ?? []).map(([from, to, kind]) => ({ from, to, fromLabel: label(from), toLabel: label(to), kind }));
    return {
      against: changes.against,
      commit: changes.commit,
      counts: changes.counts,
      objects,
      affected,
      relations: { new: told(changes.relations?.new), removed: told(changes.relations?.removed) },
      findings: { new: atlas.findings.filter((finding) => finding.new), fixed: changes.findings?.fixed ?? [] },
      numbers: changes.numbers ?? [],
      guides: changes.guides ?? []
    };
  }

  /**
   * The relations of a scene that are new against the compared state, to draw them strong: by the index of the edge.
   * Where the scene has no relation of the new kind between the two (a viewpoint merges kinds), all between them count.
   * @returns Map(edge index => color), or nothing
   */
  function marks(atlas, view, color = "#009E73") {
    const fresh = atlas.changes?.relations?.new;
    if (!fresh?.length || view.view.status?.id !== "changes") return undefined;
    const kinds = new Map();
    for (const [from, to, kind] of fresh) (kinds.get(`${from}\n${to}`) ?? kinds.set(`${from}\n${to}`, new Set()).get(`${from}\n${to}`)).add(kind);
    const between = new Map();
    view.edges.forEach(([from, to, kind], at) => {
      const key = `${view.entries[from].node.id}\n${view.entries[to].node.id}`;
      if (!kinds.has(key)) return;
      const entry = between.get(key) ?? between.set(key, { all: [], same: [] }).get(key);
      entry.all.push(at);
      if (kinds.get(key).has(view.kinds[kind].kind)) entry.same.push(at);
    });
    const marked = new Map();
    for (const { all, same } of between.values()) for (const at of same.length ? same : all) marked.set(at, color);
    return marked.size ? marked : undefined;
  }

  /** The nodes that stand out: the step of a story, else what a search finds. A Set of indexes, or nothing. */
  function lights(atlas, view, state) {
    const story = atlas.stories.find(({ id }) => id === state.story);
    const step = story?.steps[Math.min(Number(state.step) || 0, story.steps.length - 1)];
    if (step) return new Set(step.nodes.map((at) => view.place.get(atlas.nodes[at]?.id)).filter((at) => at !== undefined));
    const hits = matches(view, state.q);
    if (String(state.q ?? "").trim()) return new Set(hits);
    // In the overview a selected node lights its way: what leads to it, and what it leads to.
    if (view.flow && state.sel && view.place.has(state.sel)) return pathOf(view, view.place.get(state.sel));
    return undefined;
  }
  /** What stands out, and what a filter that dims lets through of it. */
  function highlight(atlas, view, state) {
    const lit = lights(atlas, view, state);
    if (!view.dimmed?.size) return lit;
    const kept = new Set();
    view.entries.forEach((_, at) => { if (!view.dimmed.has(at) && (!lit || lit.has(at))) kept.add(at); });
    return kept;
  }

  /** The way of an object through the overview: what uses it and what it uses, all the way. */
  function pathOf(view, start) {
    const lit = new Set([start]);
    const walk = (here, there) => {
      const open = [start];
      while (open.length) {
        const at = open.pop();
        for (const edge of view.edges) {
          if (edge[here] !== at || lit.has(edge[there])) continue;
          lit.add(edge[there]);
          open.push(edge[there]);
        }
      }
    };
    walk(0, 1);
    walk(1, 0);
    return lit;
  }

  // ---------------------------------------------------------------- as text
  const stamp = (atlas) => `_Generated by BC Atlas ${atlas.version} from the AL source of ${atlas.title}. Do not edit; export it again._`;

  function storyMarkdown(atlas, story, level = 1) {
    const head = "#".repeat(level);
    return [
      `${head} ${story.title}`, "", story.summary, "",
      ...(level === 1 ? [stamp(atlas), ""] : []),
      ...story.steps.flatMap((step, at) => [
        `${head}# ${at + 1}. ${step.title}`, "", step.text, "",
        ...(step.nodes.length ? [`Shown: ${step.nodes.slice(0, 12).map((node) => `\`${atlas.nodes[node].label}\``).join(", ")}${step.nodes.length > 12 ? `, and ${step.nodes.length - 12} more` : ""}.`, ""] : [])
      ])
    ].join("\n");
  }

  /** Every story of the system as one document. */
  function documentation(atlas) {
    return [
      `# ${atlas.title}`, "", stamp(atlas), "",
      "## Read from", "", ...atlas.sources.map(([name, value]) => `- **${name}:** ${value}`), "",
      ...atlas.stories.flatMap((story) => [storyMarkdown(atlas, story, 2), ""])
    ].join("\n");
  }

  const visibleEntries = (view, flags) => view.entries.map((entry, at) => ({ ...entry, index: at })).filter(({ index: at }) => flags.nodes[at]);
  const visibleEdges = (view, flags) => view.edges.filter(([from, to, kind]) => flags.nodes[from] && flags.nodes[to] && flags.kinds[kind]);
  // The findings on these nodes, each once, the most severe first.
  const findingsIn = (found, entries) => [...new Set(entries.flatMap(({ at }) => (at >= 0 ? found.findingsOf.get(at) ?? [] : [])))]
    .sort((a, b) => (RANK[b.severity] ?? 0) - (RANK[a.severity] ?? 0));

  /** What a view shows, what it is read from, and its findings. */
  function viewMarkdown(atlas, found, view, flags) {
    const entries = visibleEntries(view, flags);
    const findings = findingsIn(found, entries.filter(({ node }) => node.kind !== "member"));
    const grouped = view.groups.length > 1;
    // What the status says about each node, when one is set.
    const status = view.view.status;
    const head = ["Node", "Kind", ...(grouped ? ["Group"] : []), ...(status ? [status.title] : []), "Relations"];
    return [
      `# ${atlas.title}: ${status ? `${status.title}, ${view.title}` : view.title}`, "", status ? `${status.summary} ${view.summary}` : view.summary, "", stamp(atlas), "",
      `Read from ${view.view.reads}.`, "",
      `| ${head.join(" | ")} |`, `| ${head.map((name) => (name === "Relations" ? "---:" : "---")).join(" | ")} |`,
      ...entries.map(({ node, index: at }) => `| ${[String(node.label).replaceAll("|", "\\|"), kindOf(node), ...(grouped ? [view.groups[view.nodes[at].group] || ""] : []), ...(status ? [view.classOf[at].label] : []), flags.degree[at]].join(" | ")} |`), "",
      ...(findings.length ? ["## Findings", "", ...findings.map((finding) => `- **${finding.severity}** \`${finding.rule}\`: ${finding.message}${finding.fix ? ` Fix: ${finding.fix}` : ""}`), ""] : [])
    ].join("\n");
  }

  /**
   * The view as a table: the same nodes as the graph, grouped like the map, sorted by a column.
   * @param sort a key of SORTS (text from A to Z, numbers from the largest), with "-" in front for the other way round; without one, by name
   * @returns { columns: [{ key, title, number? }], sort, descending, groups: [{ title, rows: [{ index, node, cells }] }] }
   */
  /**
   * @param more { atlas, cols, rows }: the atlas (for the columns that read it), the columns chosen on top
   *   (COLUMNS, "|" between them), and "relations" for one row per relation in place of one per node
   */
  function table(found, view, flags, sort = "", { atlas, cols = "", rows: what = "" } = {}) {
    if (what === "relations") return relationTable(view, flags, sort);
    if (what === "matrix") return matrixTable(view, flags, sort);
    const chosen = list(cols);
    const reversed = String(sort).startsWith("-");
    const by = SORTS.includes(String(sort).replace(/^-/u, "")) ? String(sort).replace(/^-/u, "") : "name";
    const status = view.view.status;
    const into = new Uint32Array(view.entries.length);
    const out = new Uint32Array(view.entries.length);
    for (const [from, to] of visibleEdges(view, flags)) {
      out[from]++;
      into[to]++;
    }
    const columns = [
      { key: "name", title: "Name" },
      { key: "kind", title: "Kind" },
      { key: "element", title: "Element" },
      ...(status ? [{ key: "status", title: status.title }] : []),
      { key: "in", title: "In", number: true },
      { key: "out", title: "Out", number: true },
      { key: "findings", title: "Findings", number: true },
      // Apps and namespaces have their numbers as columns: two of them compare by the same ones.
      ...(view.entries.some(({ node }) => node.kind === "app" || node.kind === "module") ? HOLDER_METRICS.map(({ key, title }) => ({ key, title, number: true, metric: true })) : [])
    ];
    // The columns that are chosen, and for user guides what a guide has.
    for (const column of COLUMNS) if (chosen.has(column.key) && !columns.some(({ key }) => key === column.key)) columns.push(column);
    const guided = view.entries.some(({ node }) => node.kind === "guide");
    if (guided) columns.push(...GUIDE_COLUMNS);
    const guideFacts = guided ? found.guides() : undefined;
    const optional = (node, at) => {
      const cells = {};
      if (chosen.has("visibility")) cells.visibility = node.level ?? "";
      if (chosen.has("guides")) cells.guides = atlas && at >= 0 && (node.kind === "object" || node.kind === "guide") && !node.external ? objectStatus(atlas, found, at, "guides") : "";
      if (chosen.has("file")) cells.file = node.file ?? "";
      if (chosen.has("id")) cells.id = node.objectId ?? "";
      if (chosen.has("changed")) cells.changed = node.change ?? "";
      if (chosen.has("instability") && !holderMetrics(found, node, at)) {
        const total = (node.uses ?? 0) + (node.usedBy ?? 0);
        cells.instability = node.kind === "object" && !node.external && total ? (node.uses ?? 0) / total : -1;
      }
      if (guided) {
        const facts = node.kind === "guide" ? guideFacts.get(at) : undefined;
        Object.assign(cells, { role: node.kind === "guide" ? node.roles ?? node.permissions ?? "" : "", pages: facts?.pages.join(", ") ?? "", requires: facts?.requires.join(", ") ?? "", next: facts?.next.join(", ") ?? "", reach: facts?.reach ?? 0, test: node.kind === "guide" ? node.file ?? "" : "" });
      }
      return cells;
    };
    const blank = Object.fromEntries(HOLDER_METRICS.map(({ key }) => [key, -1]));
    // Inside an object: what each procedure reads, writes, calls, and raises, by name.
    const members = view.entries.some(({ node }) => node.kind === "member");
    const does = view.entries.map(() => ({ reads: [], writes: [], calls: [], raises: [] }));
    if (members) {
      columns.push(...MEMBER_COLUMNS.map(({ key, title }) => ({ key, title, does: true })));
      for (const [from, to, kind] of visibleEdges(view, flags)) {
        const column = MEMBER_COLUMNS.find(({ kinds }) => kinds.includes(view.kinds[kind].kind));
        if (column && view.entries[from].node.kind === "member") does[from][column.key].push(String(view.entries[to].node.label));
      }
    }
    const rows = visibleEntries(view, flags).map(({ node, at, index }) => ({
      index,
      node,
      cells: {
        name: String(node.label),
        kind: kindOf(node),
        element: String(node.element ?? "").replace(/([a-z])([A-Z])/gu, "$1 $2"),
        status: status ? view.classOf[index].label : "",
        in: into[index],
        out: out[index],
        findings: at >= 0 ? found.findingsOf.get(at)?.length ?? 0 : 0,
        ...(columns.some(({ metric }) => metric) ? holderMetrics(found, node, at) ?? blank : {}),
        ...optional(node, at),
        ...(members ? Object.fromEntries(MEMBER_COLUMNS.map(({ key }) => [key, [...new Set(does[index][key])].sort((a, b) => a.localeCompare(b)).join(", ")])) : {})
      }
    }));
    const column = columns.find(({ key }) => key === by) ?? columns[0];
    const descending = Boolean(column.number) !== reversed;
    const order = (a, b) => (column.number ? a.cells[column.key] - b.cells[column.key] : String(a.cells[column.key]).localeCompare(String(b.cells[column.key]), undefined, { numeric: true }));
    rows.sort((a, b) => (descending ? order(b, a) : order(a, b)) || a.cells.name.localeCompare(b.cells.name, undefined, { numeric: true }));
    const groups = view.groups.map((title, at) => ({ title, rows: [], ...(view.groupMetrics?.[at] ? { metrics: view.groupMetrics[at] } : {}) }));
    for (const row of rows) groups[view.nodes[row.index].group].rows.push(row);
    const filled = groups.filter(({ rows: members }) => members.length);
    // Sorted by a number, the groups order themselves by it too: by their own number, else by the sum of their rows.
    if (column.number && by !== "name" && SORTS.includes(String(sort).split("-").pop())) {
      const of = (group) => (column.metric && group.metrics ? group.metrics[column.key] : group.rows.reduce((sum, { cells }) => sum + Math.max(Number(cells[column.key]) || 0, 0), 0));
      filled.sort((a, b) => (descending ? of(b) - of(a) : of(a) - of(b)) || a.title.localeCompare(b.title));
    }
    return { columns, sort: column.key, descending, groups: filled };
  }

  /** The relations of a scene as a list: from, relation, relationship, to, and the places in the code. */
  function relationTable(view, flags, sort = "") {
    const reversed = String(sort).startsWith("-");
    const columns = [
      { key: "from", title: "From" },
      { key: "relation", title: "Relation" },
      { key: "relationship", title: "Relationship" },
      { key: "to", title: "To" },
      { key: "sites", title: "Places", number: true }
    ];
    const column = columns.find(({ key }) => key === String(sort).split("-").pop()) ?? columns[0];
    const rows = visibleEdges(view, flags).map(([from, to, kind, weight]) => ({
      index: from,
      to,
      node: view.entries[from].node,
      cells: {
        from: String(view.entries[from].node.label),
        relation: view.kinds[kind].kind,
        relationship: [view.kinds[kind].relationship, view.kinds[kind].access].filter(Boolean).join(" "),
        to: String(view.entries[to].node.label),
        sites: weight ?? 1
      }
    }));
    const descending = Boolean(column.number) !== reversed;
    const order = (a, b) => (column.number ? a.cells[column.key] - b.cells[column.key] : String(a.cells[column.key]).localeCompare(String(b.cells[column.key]), undefined, { numeric: true }));
    rows.sort((a, b) => (descending ? order(b, a) : order(a, b)) || a.cells.from.localeCompare(b.cells.from) || a.cells.to.localeCompare(b.cells.to) || a.cells.relation.localeCompare(b.cells.relation));
    return { relations: true, columns, sort: column.key, descending, groups: rows.length ? [{ title: "", rows }] : [] };
  }

  /**
   * Who uses whom, aspect by aspect: a row per aspect a relation starts in, a column per aspect it ends in,
   * and in each cell how many relations of the scene go that way.
   */
  function matrixTable(view, flags, sort = "") {
    const reversed = String(sort).startsWith("-");
    const of = (index) => view.entries[index].node.aspect ?? "No aspect";
    const counts = new Map();
    const present = new Set();
    for (const [from, to] of visibleEdges(view, flags)) {
      const [a, b] = [of(from), of(to)];
      present.add(a).add(b);
      counts.set(`${a}>${b}`, (counts.get(`${a}>${b}`) ?? 0) + 1);
    }
    const place = (aspect) => (ASPECTS.includes(aspect) ? ASPECTS.indexOf(aspect) : ASPECTS.length);
    const aspects = [...present].sort((a, b) => place(a) - place(b) || a.localeCompare(b));
    const columns = [{ key: "from", title: "From, and to" }, ...aspects.map((aspect) => ({ key: aspect, title: aspect, number: true })), { key: "total", title: "Total", number: true }];
    const column = columns.find(({ key }) => key === String(sort).replace(/^-/u, ""));
    const rows = aspects.map((aspect) => {
      const cells = { from: aspect, total: 0 };
      for (const other of aspects) cells.total += cells[other] = counts.get(`${aspect}>${other}`) ?? 0;
      return { aspect, cells };
    }).filter(({ cells }) => cells.total);
    if (column?.number) rows.sort((a, b) => (reversed ? a.cells[column.key] - b.cells[column.key] : b.cells[column.key] - a.cells[column.key]));
    else if (reversed) rows.reverse();
    return { matrix: true, columns, sort: column?.key ?? "from", descending: Boolean(column?.number) !== reversed, groups: rows.length ? [{ title: "", rows }] : [] };
  }

  /** A cell of the list as text: a number of an app or namespace in its form, the rest as it is. */
  const cellText = (key, value) => HOLDER_METRICS.find((metric) => metric.key === key)?.text(value) ?? String(value);
  /** The numbers of an app or a namespace in one line. */
  const metricsText = (metrics) => HOLDER_METRICS.map(({ key, title, text }) => (text(metrics[key]) ? `${title.toLowerCase()} ${text(metrics[key])}` : "")).filter(Boolean).join(", ");

  /** The list as text: what the view is, then a table per group. */
  function listMarkdown(atlas, found, view, flags, sort, more = {}) {
    const { columns, groups } = table(found, view, flags, sort, { atlas, ...more });
    const status = view.view.status;
    const cell = (value) => String(value).replaceAll("|", "\\|");
    return [
      `# ${atlas.title}: ${status ? `${status.title}, ${view.title}` : view.title}`, "", status ? `${status.summary} ${view.summary}` : view.summary, "", stamp(atlas), "",
      `Read from ${view.view.reads}.`, "",
      ...groups.flatMap(({ title, rows, metrics }) => [
        ...(groups.length > 1 || title ? [`## ${title || "No group"}`, ""] : []),
        ...(metrics ? [`${metricsText(metrics)}.`, ""] : []),
        `| ${columns.map(({ title: name }) => name).join(" | ")} |`, `| ${columns.map(({ number }) => (number ? "---:" : "---")).join(" | ")} |`,
        ...rows.map(({ cells }) => `| ${columns.map(({ key }) => cell(cellText(key, cells[key]))).join(" | ")} |`), ""
      ])
    ].join("\n");
  }

  const csv = (rows) => rows.map((row) => row.map((value) => (/[",\n]/u.test(String(value ?? "")) ? `"${String(value).replaceAll('"', '""')}"` : String(value ?? ""))).join(",")).join("\n");

  /** One row per node, with every fact a node of this scene has. */
  function nodesCsv(found, view, flags) {
    const entries = visibleEntries(view, flags);
    const keys = [...new Set(entries.flatMap(({ node }) => Object.keys(node)))].filter((key) => !["color", "id"].includes(key));
    return csv([["id", ...keys, "relations", "findings"], ...entries.map(({ node, at, index: place }) => [node.id, ...keys.map((key) => node[key]), flags.degree[place], at >= 0 ? found.findingsOf.get(at)?.length ?? 0 : 0])]);
  }

  /** One row per relation. */
  function relationsCsv(view, flags) {
    return csv([["from", "to", "kind", "relationship", "weight"], ...visibleEdges(view, flags).map(([from, to, kind, weight]) => [view.entries[from].node.label, view.entries[to].node.label, view.kinds[kind].kind, [view.kinds[kind].relationship, view.kinds[kind].access].filter(Boolean).join(" "), weight])]);
  }

  /** The scene as data: nodes with their facts and findings, and relations by node id. */
  function sceneData(atlas, found, view, flags) {
    return {
      generator: `BC Atlas ${atlas.version}`,
      project: atlas.title,
      level: view.view.level.id,
      viewpoint: view.view.viewpoint.id,
      status: view.view.status?.id,
      title: view.title,
      summary: view.summary,
      sources: Object.fromEntries(atlas.sources),
      nodes: visibleEntries(view, flags).map(({ node, at, index: place }) => ({
        ...node,
        color: undefined,
        group: view.groups[view.nodes[place].group] || undefined,
        relations: flags.degree[place],
        findings: at >= 0 ? found.findingsOf.get(at)?.map(({ severity, rule, message, fix }) => ({ severity, rule, message, fix })) : undefined
      })),
      relations: visibleEdges(view, flags).map(([from, to, kind, weight]) => ({ from: view.entries[from].node.id, to: view.entries[to].node.id, kind: view.kinds[kind].kind, relationship: view.kinds[kind].relationship, access: view.kinds[kind].access, reversed: view.kinds[kind].reversed, weight }))
    };
  }

  /**
   * Where going into a node leads: an object opens to its procedures; an app or a
   * namespace to its objects; anything else to itself and what is near it, on the level it lives on.
   * @returns the change of state, or nothing for a node that has no inside (a procedure: its source)
   */
  function into(atlas, node, state) {
    if (node.kind === "member") return undefined;
    if (node.kind === "area") {
      if (node.holder) return node.holder !== state.inside ? { inside: node.holder, focus: "", sel: "", story: "" } : undefined;
      const level = atlas.levels.find(({ id }) => id === node.leadsTo) ?? atlas.levels.find(({ id }) => id === "objects");
      return level ? { level: level.id, inside: "", focus: "", depth: "1", sel: "", story: "" } : undefined;
    }
    if ((node.kind === "object" && !node.external) || HOLDERS[node.kind]) {
      return node.id === state.inside ? undefined : { inside: node.id, focus: "", sel: node.id, story: "" };
    }
    // A guide lives next to the pages it documents; an app on the level of the apps;
    // an object of another app among the objects, with every relationship.
    const home = node.kind === "guide" ? { level: "objects", viewpoint: "usage" }
      : node.kind === "app" ? { level: "apps" }
        : node.kind === "object" ? { level: "objects", viewpoint: "layered" } : {};
    return { ...home, inside: "", focus: node.id, depth: "1", sel: node.id, story: "" };
  }

  /**
   * The viewpoints a node is in on the level of the objects, so the same node can be looked at from another side.
   * @returns the viewpoints of the atlas that show the node, in their order
   */
  function viewpointsOf(atlas, found, id) {
    found.inViewpoint ??= new Map();
    return atlas.viewpoints.filter((viewpoint) => {
      if (!found.inViewpoint.has(viewpoint.id)) found.inViewpoint.set(viewpoint.id, new Set(scene(atlas, found, { ...DEFAULTS, level: "objects", viewpoint: viewpoint.id }).place.keys()));
      return found.inViewpoint.get(viewpoint.id).has(id);
    });
  }

  /**
   * The way to where the view is: the level, then what was gone into, from the outside in.
   * @returns [{ label, change }] where change is the state that leads there; the last is where the view is
   */
  function trail(atlas, found, given) {
    const state = effective(atlas, found, given);
    const level = atlas.levels.find(({ id }) => id === state.level) ?? atlas.levels[0];
    const crumbs = [{ label: level.title, change: { inside: "", focus: "", story: "" } }];
    const node = (id) => (found.position.has(id) ? atlas.nodes[found.position.get(id)] : undefined);
    const inner = node(state.inside);
    if (inner) {
      crumbs.push({ label: inner.label, change: { inside: inner.id, focus: "", story: "" } });
    }
    const near = node(state.focus);
    if (near) crumbs.push({ label: `near ${near.label}`, change: {} });
    return crumbs;
  }

  /** The form a state is drawn in: the one it names, else the one its level reads best in. */
  function formOf(atlas, state) {
    if (FORMS.includes(state.form)) return state.form;
    const best = viewOf(atlas, state).form;
    return FORMS.includes(best) && !state.inside ? best : "2d";
  }

  /** Whether the findings show on the nodes: Check is on, or the status is Health. */
  const checks = (state) => Boolean(state.check) || state.status === "health";

  /** The state a story step, a page of the documentation, or --open asks for: the switches it names, the rest at their start. */
  const viewState = (view = {}) => ({ level: view.level ?? DEFAULTS.level, viewpoint: view.viewpoint ?? DEFAULTS.viewpoint, status: view.status ?? DEFAULTS.status });

  /**
   * What the switches stand on before anything is chosen: the start of every view, and for a project
   * what `map` of .bca.json opens with (level, viewpoint, status, form, groupBy).
   */
  const starts = new WeakMap();
  function defaultsOf(atlas) {
    if (!atlas?.map) return DEFAULTS;
    if (!starts.has(atlas)) {
      const { level, viewpoint, status, form, group } = atlas.map;
      const own = { level, viewpoint, status: status === "none" ? "" : status, form: FORMS.includes(form) ? form : undefined, group: GROUPS.includes(group) ? group : undefined };
      starts.set(atlas, Object.freeze({ ...DEFAULTS, ...Object.fromEntries(Object.entries(own).filter(([, value]) => value !== undefined)) }));
    }
    return starts.get(atlas);
  }

  /** The address of a state: only what differs from the start (`base`: defaultsOf of the atlas). */
  function stateHash(state, base = DEFAULTS) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(state)) if (key in DEFAULTS && value !== base[key] && value !== undefined) params.set(key, value);
    return `#${params}`;
  }

  /** The symbol of a node (`symbol` of `elements` in .bca.json, else that of its type): box, circle, hexagon, ... */
  const symbolOf = (atlas, node) => atlas.looks?.types[kindOf(node)]?.symbol ?? (node.kind === "area" ? "box" : "circle");

  const count = (value, word, many = `${word}s`) => `${fmtCount(value)} ${value === 1 ? word : many}`;
  /**
   * What is missing, too large, or unreadable, where it shows (`area`: start or map). Each state is a card:
   * { id, title, text, how?: { label, text }, actions: [{ act, label, primary?, ... }], center? }. It says what
   * is the matter and offers the next step; nothing is left out without a word.
   * @param filters the active filters of the map, in the order they were set: { key, label }
   */
  function states(atlas, { area = "map", scene: view, state = DEFAULTS, filters = [], live = atlas.live !== false } = {}) {
    const cards = [];
    // First start: no .bca.json. Only where the project is at hand; an exported file is read, not set up.
    if (area === "start" && atlas.unconfigured && live) {
      cards.push({
        id: "unconfigured",
        title: "This project is not set up yet",
        text: "BC Atlas shows everything with its defaults. A `.bca.json` says what counts here, and everyone sees the same. `bca init` writes one in a terminal.",
        actions: [{ act: "setup", label: "Set up", primary: true }, { act: "dismiss", label: "Go on with defaults" }]
      });
    }
    // A file with a syntax error: what is in it may be missing, on Start and on the map.
    if (atlas.unread?.length) {
      const first = atlas.findings?.find(({ rule, file }) => rule === "parse-error" && file === atlas.unread[0]);
      const rest = atlas.unread.length - 1;
      cards.push({
        id: "unread",
        tone: "error",
        title: `${count(atlas.unread.length, "file")} could not be read`,
        text: `\`${atlas.unread[0]}\`${first?.line ? `, line ${first.line}` : ""}${rest ? `, and ${fmtCount(rest)} more` : ""}: the syntax is not recognized. The map shows what could be read of ${rest ? "them" : "it"}, and every number counts without the rest.`,
        // An exported file has no editor to open the file in.
        actions: [...(live ? [{ act: "open", label: "Open file", file: atlas.unread[0], line: first?.line, primary: true }] : []), { act: "finding", label: "Show the finding", rule: "parse-error", ...(live ? {} : { primary: true }) }]
      });
    }
    if (area !== "map" || !view) return cards;
    // A filter without hits: which filters, and the way back.
    if (!view.entries.length) {
      const set = filters.filter(({ key }) => key !== "dim");
      cards.push(set.length
        ? {
          id: "nohits",
          center: true,
          title: "Nothing matches these filters",
          text: `${set.map(({ label }) => label).join(" · ")}. Together they leave no node of ${view.title}.`,
          actions: [{ act: "unfilter", label: set.length > 1 ? "Remove the last filter" : "Remove the filter", key: set.at(-1).key, primary: true }, ...(set.length > 1 ? [{ act: "reset", label: "Reset all filters" }] : [])]
        }
        : {
          id: "empty",
          center: true,
          title: "Nothing to show here",
          text: "This part of the source has no such nodes.",
          actions: state.viewpoint && state.viewpoint !== "layered" ? [{ act: "layered", label: "Show every element", primary: true }] : []
        });
      return cards;
    }
    // Too many nodes: a group stands for its nodes, or the most connected stay.
    if (view.most) {
      const { nodes, max, by } = view.most;
      cards.push({
        id: "most",
        title: "Too much for one view",
        text: by
          ? `${fmtCount(nodes)} nodes are more than the map draws (\`map.maxNodes\`: ${fmtCount(max)}), so each ${STANDS[by][0]} stands for its objects. Choose a scope to go deeper.`
          : `The ${fmtCount(max)} most connected of ${fmtCount(nodes)} nodes show (\`map.maxNodes\`). Choose a scope to see the others.`,
        actions: [{ act: "scope", label: "Choose a scope", primary: true }, { act: "all", label: "Show all anyway" }]
      });
    } else if (state.all && view.entries.length > (Number(atlas.map?.maxNodes) || MAX_NODES)) {
      cards.push({
        id: "all",
        title: `All ${fmtCount(view.entries.length)} nodes show`,
        text: `More than the map draws by itself (\`map.maxNodes\`: ${fmtCount(Number(atlas.map?.maxNodes) || MAX_NODES)}). It may be slow to move.`,
        actions: [{ act: "limit", label: "Back to the limit", primary: true }]
      });
    }
    // Objects of other apps without symbols: known by name only.
    if (atlas.outside) {
      const { count: targets, targets: names, packages } = atlas.outside;
      cards.push({
        id: "outside",
        title: `${count(targets, "target lies", "targets lie")} outside of the source`,
        text: `${names.join(", ")}${targets > names.length ? `, and ${fmtCount(targets - names.length)} more` : ""}. ${packages ? "No symbol package has them, so" : "Without `.alpackages`"} BC Atlas knows them by name only and draws no relation to them.`,
        how: { label: "How to load symbols", text: "In VS Code run **AL: Download Symbols**, or put the `.app` files the project depends on into `.alpackages` next to `app.json`. BC Atlas reads them with the next change; `sources.symbols` in `.bca.json` names another folder." },
        actions: [{ act: "finding", label: "Show the finding", rule: "unresolved-references" }]
      });
    }
    return cards;
  }

  root.BCA_SCENE = {
    states, totalOf, crosses, DEFAULTS, defaultsOf, symbolOf, COLUMNS, GUIDE_COLUMNS, ROWS, listPart, metricValues, groupFacts, ringValues, lineWidths, LINES, MAX_NODES, FORMS, SORTS, SIZES, GROUPS, FILTER_KEYS, DIRECTIONS, STATES, SEVERITIES, HOLDER_METRICS, MEMBER_COLUMNS, holderMetrics, numbersOf, metricsText, cellText, TILES, DASHBOARD, dashboard, statesOf, objectStatus, effective, filtered, filterState, savedFilter, nodeOf, selectorOf, split, masks, SEVERITY, KIND_NAMES, formOf, pathOf, viewOf, levelOf, viewState, checks,
    findingsTable, AREAS, index, scene, shown, matches, sizeValues, rings, comparison, marks, highlight, kindOf, into, trail, viewpointsOf,
    storyMarkdown, documentation, viewMarkdown, table, listMarkdown, nodesCsv, relationsCsv, sceneData, stateHash
  };
})(globalThis);
