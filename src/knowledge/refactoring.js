// Where the code of an app could be cleaner, each with the reason: copies of
// the same code, codeunits that hold several things which have nothing to do
// with each other, objects that belong to another app or namespace, and
// business logic in pages. Candidates, not findings: whoever knows the app
// decides, so what is only a guess is not in it.
import { isSetup } from "./operations.js";

// ------------------------------------------------------------------ copies
/** A copied routine has at least this many tokens, a copied part of one this many and that many statements. */
const WHOLE = { tokens: 60, steps: 5 };
const PART = { tokens: 110, steps: 10 };
/** Code that looks the same in more places than this is a pattern of the language, not a copy. */
const MOST_PLACES = 24;

const sum = (values) => values.reduce((total, value) => total + value, 0);
const place = ({ record, steps }, from, length) => ({ record, line: steps.lines[from], endLine: from + length === steps.lines.length ? record.procedure.location.endLine : steps.lines[from + length - 1], from, length });

/**
 * The same code in more than one place. A local variable counts by its type, so a copy with other names is one.
 * @returns [{ whole, lines, tokens, places: [{ record, line, endLine }] }] the most lines to save first
 */
export function copies(index) {
  const units = [];
  const obsolete = ({ metadata }) => Boolean(metadata?.obsolete);
  for (const object of index.own) {
    // Upgrade code stays as it was written.
    if (index.forTests(object) || obsolete(object) || /^(?:install|upgrade)$/iu.test(object.metadata?.subtype ?? "")) continue;
    for (const record of index.routines(object)) {
      const steps = record.procedure.code?.steps;
      if (steps && !obsolete(record.procedure)) units.push({ record, steps });
    }
  }

  const groups = [];
  const bodies = new Map();
  for (const unit of units) {
    const key = unit.steps.hashes.join(" ");
    (bodies.get(key) ?? bodies.set(key, []).get(key)).push(unit);
  }
  const single = [];
  for (const same of bodies.values()) {
    const [{ steps }] = same;
    single.push(same[0]);
    if (same.length < 2 || same.length > MOST_PLACES || sum(steps.sizes) < WHOLE.tokens || steps.hashes.length < WHOLE.steps) continue;
    groups.push({ whole: true, tokens: sum(steps.sizes), places: same.map((unit) => place(unit, 0, steps.hashes.length)) });
  }

  // Parts of routines: runs of the same statements, grown from windows of a few.
  const WINDOW = 6;
  const windows = new Map();
  single.forEach(({ steps: { hashes } }, unit) => {
    for (let at = 0; at + WINDOW <= hashes.length; at++) {
      const key = hashes.slice(at, at + WINDOW).join(" ");
      (windows.get(key) ?? windows.set(key, []).get(key)).push([unit, at]);
    }
  });
  const runs = new Map();
  for (const found of windows.values()) {
    if (found.length < 2 || found.length > MOST_PLACES) continue;
    for (let i = 0; i < found.length; i++) {
      for (let j = i + 1; j < found.length; j++) {
        const [a, from] = found[i];
        const [b, start] = found[j];
        const left = single[a].steps.hashes;
        const right = single[b].steps.hashes;
        // Only where a run begins: what goes on from the statement before is a part of that run.
        if (from && start && left[from - 1] === right[start - 1]) continue;
        let length = WINDOW;
        while (from + length < left.length && start + length < right.length && left[from + length] === right[start + length]) length++;
        if (a === b && start < from + length) continue;
        const tokens = sum(single[a].steps.sizes.slice(from, from + length));
        if (length < PART.steps || tokens < PART.tokens) continue;
        const key = left.slice(from, from + length).join(" ");
        const run = runs.get(key) ?? runs.set(key, { whole: false, tokens, places: new Map() }).get(key);
        for (const [unit, at] of [[a, from], [b, start]]) run.places.set(`${unit}:${at}`, place(single[unit], at, length));
      }
    }
  }
  groups.push(...[...runs.values()].map((run) => ({ ...run, places: [...run.places.values()] })));

  // A copy inside of a larger one with the same places is not said again.
  groups.sort((a, b) => b.tokens - a.tokens || b.places.length - a.places.length);
  const covered = new Map();
  const kept = [];
  for (const group of groups) {
    const inside = group.places.filter(({ record, from, length }) => (covered.get(record) ?? []).some(([start, end]) => start <= from && from + length <= end));
    if (inside.length >= group.places.length - 1) continue;
    for (const { record, from, length } of group.places) (covered.get(record) ?? covered.set(record, []).get(record)).push([from, from + length]);
    kept.push(group);
  }
  return kept.map(({ whole, tokens, places }) => {
    const sorted = places.sort((a, b) => index.appOf(a.record.owner).localeCompare(index.appOf(b.record.owner)) || a.record.owner.name.localeCompare(b.record.owner.name) || a.line - b.line);
    return { whole, tokens, lines: sorted[0].endLine - sorted[0].line + 1, places: sorted };
  }).sort((a, b) => b.lines * (b.places.length - 1) - a.lines * (a.places.length - 1) || a.places[0].record.owner.name.localeCompare(b.places[0].record.owner.name) || a.places[0].line - b.places[0].line);
}

/** What each app of the workspace can use: name => Set of the apps it depends on, directly or not, and itself. */
function reachOfApps(index) {
  const apps = new Map(index.own.filter(({ app }) => app?.name).map(({ app }) => [app.name, app]));
  const byId = new Map([...apps.values()].map((app) => [String(app.id ?? app.name).toLowerCase(), app.name]));
  const reach = (name, seen = new Set()) => {
    if (seen.has(name)) return seen;
    seen.add(name);
    for (const dependency of apps.get(name)?.dependencies ?? []) {
      const next = byId.get(String(dependency.id ?? dependency.appId ?? dependency.name).toLowerCase()) ?? (apps.has(dependency.name) ? dependency.name : undefined);
      if (next) reach(next, seen);
    }
    return seen;
  };
  return new Map([...apps.keys()].map((name) => [name, reach(name)]));
}

/** The apps of the workspace that every one of these apps can use: where shared code can go, the closest first. */
export function sharedHomes(index, names) {
  const reach = reachOfApps(index);
  return [...reach.keys()].filter((name) => names.every((user) => reach.get(user)?.has(name))).sort((a, b) => reach.get(b).size - reach.get(a).size || a.localeCompare(b));
}

// ---------------------------------------------------------------- split up
/** A part of a codeunit is worth one of its own from this size. */
const GROUP = { routines: 3, lines: 40 };

/**
 * Codeunits whose routines fall into groups that share nothing: no call, no global variable, no table, no interface.
 * @returns [{ object, groups: [{ routines, lines, tables, users }], rest }] the largest first; rest counts the routines of no group
 */
export function splits(index, objects) {
  const result = [];
  for (const object of objects) {
    if (object.type !== "codeunit" || index.forTests(object) || /^(?:install|upgrade)$/iu.test(object.metadata?.subtype ?? "") || object.metadata?.obsolete) continue;
    const routines = index.routines(object).filter(({ procedure }) => procedure.hasBody);
    if (routines.length < GROUP.routines * 2) continue;
    const parent = routines.map((_, at) => at);
    const root = (at) => (parent[at] === at ? at : (parent[at] = root(parent[at])));
    const tie = (a, b) => (parent[root(a)] = root(b));
    const together = (keys) => {
      const first = new Map();
      routines.forEach((record, at) => {
        for (const key of keys(record)) first.has(key) ? tie(at, first.get(key)) : first.set(key, at);
      });
    };
    const named = new Map();
    routines.forEach(({ procedure }, at) => (named.get(procedure.name.toLowerCase()) ?? named.set(procedure.name.toLowerCase(), []).get(procedure.name.toLowerCase())).push(at));
    // Overloads belong together, and so does everything one of them calls.
    for (const same of named.values()) for (const at of same) tie(at, same[0]);
    routines.forEach(({ procedure }, at) => {
      for (const call of procedure.calls ?? []) if (!call.receiver || /^this$/iu.test(call.receiver)) for (const callee of named.get(call.name.toLowerCase()) ?? []) tie(at, callee);
    });
    // A label is a constant, not a state that routines share.
    const constants = new Set((object.variables ?? []).filter(({ global, type }) => global && /^(?:label|textconst)\b/iu.test(type ?? "")).map(({ name }) => name.toLowerCase()));
    together(({ procedure }) => (procedure.code?.globals ?? []).filter((name) => !constants.has(name)));
    const contracts = new Set(index.from(object, "implements").flatMap((edge) => (index.byKey.get(edge.to)?.procedures ?? []).map(({ name }) => name.toLowerCase())));
    together(({ procedure }) => (contracts.has(procedure.name.toLowerCase()) ? ["contract"] : []));
    const tablesOf = new Map(routines.map((record) => {
      const names = new Set();
      for (const { targetType, target, scope, global } of object.variables ?? []) if (targetType === "record" && (scope === record.procedure.scope || (global && record.procedure.code?.globals?.length))) names.add(target);
      return [record, [...names].map((name) => index.resolver.object("table", name) ?? { name, key: name.toLowerCase() })];
    }));
    // Everyone reads the setup: that ties nothing together.
    together((record) => tablesOf.get(record).filter((table) => !isSetup(table)).map(({ key }) => key));

    const byRoot = new Map();
    routines.forEach((record, at) => (byRoot.get(root(at)) ?? byRoot.set(root(at), []).get(root(at))).push(record));
    const lines = (records) => sum(records.map(({ procedure }) => procedure.metadata?.lines ?? 0));
    const groups = [...byRoot.values()].filter((records) => records.length >= GROUP.routines && lines(records) >= GROUP.lines)
      .map((records) => ({ routines: records, lines: lines(records), tables: [...new Set(records.flatMap((record) => tablesOf.get(record).map(({ name }) => name)))].sort() }))
      .sort((a, b) => b.lines - a.lines || a.routines[0].procedure.name.localeCompare(b.routines[0].procedure.name));
    if (groups.length >= 2) result.push({ object, groups, rest: routines.length - sum(groups.map((group) => group.routines.length)) });
  }
  return result.sort((a, b) => sum(b.groups.map(({ lines: size }) => size)) - sum(a.groups.map(({ lines: size }) => size)) || a.object.name.localeCompare(b.object.name));
}

// ------------------------------------------------------------- other place
/** What is there because of another object, or for others to implement, stays where it is. */
const FIXED = new Set(["interface", "tableextension", "pageextension", "pagecustomization", "reportextension", "enumextension", "permissionset", "permissionsetextension", "profile", "controladdin"]);

/**
 * Objects that have more to do with another app or namespace than with their own, counted in objects.
 * What an app builds on another (a connector, an implementation, a subscriber) is where it belongs, and so is
 * what uses the namespace above it.
 * @returns [{ object, kind: "app" | "namespace", to, there, here }]
 */
export function misplaced(index, objects) {
  const result = [];
  const workspace = new Set(index.own.map(({ key }) => key));
  const reach = reachOfApps(index);
  const inside = (a, b) => `${a}.`.toLowerCase().startsWith(`${b}.`.toLowerCase());
  for (const object of objects) {
    if (FIXED.has(object.type) || index.forTests(object) || /^(?:install|upgrade)$/iu.test(object.metadata?.subtype ?? "")) continue;
    const uses = new Set();
    const near = new Set();
    const users = new Set();
    let bound = false;
    for (const edge of [...index.from(object), ...index.to(object)]) {
      if (edge.kind === "permits" || edge.kind === "includes") continue;
      const other = index.byKey.get(edge.from === object.key ? edge.to : edge.from);
      if (!other || other === object || !workspace.has(other.key) || index.forTests(other)) continue;
      // It listens to the other one, or is a choice for it, from outside: that is what events and interfaces are for.
      if (["subscribes", "implements"].includes(edge.kind) && edge.from === object.key && index.appOf(other) !== index.appOf(object)) bound = true;
      near.add(other);
      (edge.from === object.key ? uses : users).add(other);
    }
    const count = (of) => {
      const counts = new Map();
      for (const other of near) if (of(other)) counts.set(of(other), (counts.get(of(other)) ?? 0) + 1);
      return counts;
    };
    const best = (counts, own) => [...counts].filter(([name]) => name !== own).sort(([a, x], [b, y]) => y - x || a.localeCompare(b))[0];
    const app = index.appOf(object);
    const apps = count(index.appOf);
    const [toApp, there = 0] = best(apps, app) ?? [];
    const here = apps.get(app) ?? 0;
    // Only one app uses it, and that is not its own.
    const onlyThere = users.size >= 2 && [...users].every((other) => index.appOf(other) === toApp);
    // What it uses of its own app the other one could not reach; and two apps that do not know each other share only a name.
    const rooted = [...uses].some((other) => index.appOf(other) === app);
    if (!bound && !rooted && toApp && (reach.get(app)?.has(toApp) || reach.get(toApp)?.has(app)) && ((there >= 4 && there > here * 3) || (!here && onlyThere))) {
      result.push({ object, kind: "app", to: toApp, there, here });
      continue;
    }
    const spelled = new Map();
    // A namespace is the same in capitals or not.
    const space = (other) => {
      if (index.appOf(other) !== app || !other.namespace || other.namespace === "(global)") return undefined;
      const key = other.namespace.toLowerCase();
      return spelled.get(key) ?? spelled.set(key, other.namespace).get(key);
    };
    if (!space(object)) continue;
    const spaces = count(space);
    const [toSpace, inSpace = 0] = best(spaces, space(object)) ?? [];
    const inOwn = spaces.get(space(object)) ?? 0;
    if (toSpace && inSpace >= 3 && inSpace > inOwn * 3 && !inside(toSpace, object.namespace) && !inside(object.namespace, toSpace)) result.push({ object, kind: "namespace", to: toSpace, there: inSpace, here: inOwn });
  }
  return result.sort((a, b) => a.kind.localeCompare(b.kind) || (b.there - b.here) - (a.there - a.here) || a.object.name.localeCompare(b.object.name));
}

// ----------------------------------------------------------- logic in pages
const LOGIC = { complexity: 6, lines: 25 };

/**
 * Routines of pages that write data and are long or have many ways through: code only this page can use, and no test without it.
 * @returns [{ record, tables, lines, complexity }]
 */
export function pageLogic(index, objects) {
  return objects.filter(({ type }) => type === "page" || type === "pageextension").filter((object) => !index.forTests(object)).flatMap((object) => {
    const writes = index.from(object, "writes").filter(({ temporary, via }) => !temporary && !via);
    return index.routines(object).map((record) => {
      const { procedure } = record;
      const tables = [...new Set(writes.filter(({ sourceProcedure, location }) => sourceProcedure === procedure.signature && location.line >= procedure.location.line && location.line <= procedure.location.endLine).map((edge) => index.byKey.get(edge.to)?.name ?? edge.unresolved?.name))].filter(Boolean).sort();
      return { record, tables, lines: procedure.metadata?.lines ?? 0, complexity: procedure.metadata?.complexity ?? 1 };
    }).filter(({ tables, lines, complexity }) => tables.length && (complexity >= LOGIC.complexity || lines >= LOGIC.lines));
  }).sort((a, b) => b.complexity - a.complexity || b.lines - a.lines || a.record.owner.name.localeCompare(b.record.owner.name));
}
