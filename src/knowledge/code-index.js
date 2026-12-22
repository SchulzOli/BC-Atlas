// The code of a project as one index: every routine, what a call reaches,
// which record a name stands for, who subscribes to an event, and who
// implements an interface. The pages about the data, the flows, the operation,
// and the refactoring of an app (src/app/topics.js) all read it.
import { createCallResolver } from "../call-analysis.js";
import { normalizeIdentifier } from "../resolver.js";
import { isTest, isTestApp } from "../coverage.js";

const property = (item, name) => item?.properties?.find((entry) => entry.name?.toLowerCase() === name)?.value?.trim();
const unquoted = (value) => (value === undefined ? undefined : /^".*"$/su.test(value) ? value.slice(1, -1).replaceAll("\"\"", "\"") : value);
/** The object an argument names: Codeunit::"X", Page::X, Database::X. */
const OBJECT_ARGUMENT = /^\s*(codeunit|page|report|xmlport|query|database)\s*::\s*(?:"((?:""|[^"])*)"|([\w.]+))\s*$/iu;

export function objectArgument(text) {
  const match = OBJECT_ARGUMENT.exec(text ?? "");
  if (!match) return undefined;
  const type = match[1].toLowerCase();
  return { type: type === "database" ? "table" : type, name: (match[2] ?? match[3]).replaceAll("\"\"", "\"") };
}

export { isTest, property, unquoted };

/** @param model a resolved model (src/resolver.js) */
export function codeIndex(model) {
  const byKey = new Map(model.objects.map((object) => [object.key, object]));
  const own = model.objects.filter((object) => !object.externalSymbol && !object.boundaryCategory && Array.isArray(object.relations));
  const records = [];
  const routinesOf = new Map();
  for (const owner of model.objects) {
    const routines = (owner.procedures ?? []).map((procedure, at) => {
      const record = { owner, procedure, node: { key: `${owner.key}::${at}` } };
      record.node.record = record;
      return record;
    });
    routinesOf.set(owner.key, routines);
    // A trigger is run by the platform: no call names it.
    for (const record of routines) if (record.procedure.kind !== "trigger") records.push(record);
  }
  const resolver = createCallResolver(model, records);

  // Edges by what they say, with the object at the other end.
  const edgesFrom = new Map();
  const edgesTo = new Map();
  for (const edge of model.edges) {
    (edgesFrom.get(edge.from) ?? edgesFrom.set(edge.from, []).get(edge.from)).push(edge);
    if (edge.to) (edgesTo.get(edge.to) ?? edgesTo.set(edge.to, []).get(edge.to)).push(edge);
  }
  const from = (object, kind) => (edgesFrom.get(object.key) ?? []).filter((edge) => !kind || edge.kind === kind);
  const to = (object, kind) => (edgesTo.get(object.key) ?? []).filter((edge) => !kind || edge.kind === kind);

  const trigger = (object, name, { field, action } = {}) => (routinesOf.get(object?.key) ?? []).find(({ procedure }) => procedure.kind === "trigger"
    && procedure.name.toLowerCase() === name
    && normalizeIdentifier(procedure.field ?? "") === normalizeIdentifier(field ?? "")
    && normalizeIdentifier(procedure.action ?? "") === normalizeIdentifier(action ?? ""));

  /** The table an object works on as Rec. */
  const ownTables = new Map();
  const ownTable = (object) => {
    if (!ownTables.has(object.key)) {
      const base = object.type === "table" ? object
        : ["tableextension", "pageextension", "pagecustomization"].includes(object.type) ? byKey.get(from(object, "extends").find((edge) => edge.to)?.to)
          : ["sourcetable", "tableno"].map((name) => byKey.get(from(object).find((edge) => edge.property === name && edge.to)?.to)).find(Boolean);
      ownTables.set(object.key, base && base.type !== "table" && base !== object ? ownTable(base) : base);
    }
    return ownTables.get(object.key);
  };

  /** The variable a name stands for in a routine. */
  const variable = (owner, procedure, name) => resolver.variableFor(owner, { receiver: name, scope: procedure.scope });
  /** The table a record name stands for in a routine: { table?, name, temporary }. */
  const recordOf = (owner, procedure, name) => {
    const found = variable(owner, procedure, name);
    if (found) return found.targetType === "record" ? { table: resolver.object("table", found.target), name: found.target, temporary: found.temporary } : undefined;
    if (!/^x?rec$/iu.test(name)) return undefined;
    const table = ownTable(owner);
    return table && { table, name: table.name, temporary: /^true$/iu.test(property(owner, "sourcetabletemporary") ?? "") };
  };

  /** What an argument is, as far as its text says: the type of a variable, or of a literal. */
  const typeOf = (owner, procedure, text) => {
    const said = String(text ?? "").trim();
    if (/^'/u.test(said)) return "text";
    if (/^\d+$/u.test(said)) return "integer";
    if (/^(?:true|false)$/iu.test(said)) return "boolean";
    if (/^x?rec$/iu.test(said)) {
      const table = ownTable(owner);
      return table && `record ${table.name}`.toLowerCase();
    }
    if (!/^(?:"[^"]+"|\w+)$/u.test(said)) return undefined;
    return variable(owner, procedure, unquoted(said))?.type;
  };
  const plain = (type) => String(type).toLowerCase().replaceAll("\"", "").replace(/\btemporary$/u, "").replace(/\s+/gu, " ").replace(/^(?:code|text)\s*(?:\[.*\])?$|^label$/u, "text").trim();
  /**
   * The routine a call reaches: { record, object }. Overloads with as many parameters are told apart by the
   * types of the arguments; a call that still fits several reaches none.
   */
  const reached = (owner, procedure, call) => {
    // Rec.Post() on a page is a procedure of its table.
    const table = /^x?rec$/iu.test(call.receiver ?? "") && !variable(owner, procedure, call.receiver) ? ownTable(owner) : undefined;
    const { target, targetOwner, candidates } = resolver.resolveCall(table ?? owner, table ? { ...call, receiver: undefined } : call);
    if (target) return { record: target.record, object: targetOwner };
    if (!candidates?.length) return {};
    const given = (call.arguments ?? []).map((text) => typeOf(owner, procedure, text));
    const score = ({ node: { record } }) => given.reduce((total, type, at) => {
      const wanted = record.procedure.parameters?.[at]?.type;
      return type === undefined || wanted === undefined ? total : plain(type) === plain(wanted) ? total + 1 : total - 100;
    }, 0);
    const ranked = candidates.map((candidate) => [score(candidate), candidate]).filter(([points]) => points >= 0).sort(([a], [b]) => b - a);
    if (!ranked.length || (ranked.length > 1 && ranked[0][0] === ranked[1][0])) return {};
    return { record: ranked[0][1].node.record, object: targetOwner };
  };

  // The routines that subscribe to an event, by the object and the name of the event.
  const subscribers = new Map();
  for (const edge of model.edges) {
    if (edge.kind !== "subscribes" || !edge.event) continue;
    const target = edge.to ?? `${edge.unresolved?.type}:${normalizeIdentifier(edge.unresolved?.name)}`;
    const key = `${target}\n${normalizeIdentifier(edge.event)}`;
    const record = (routinesOf.get(edge.from) ?? []).find(({ procedure }) => procedure.name === (edge.member ?? edge.sourceProcedure) && procedure.location?.line === edge.location?.line)
      ?? (routinesOf.get(edge.from) ?? []).find(({ procedure }) => procedure.name === (edge.member ?? edge.sourceProcedure));
    if (record) (subscribers.get(key) ?? subscribers.set(key, []).get(key)).push({ record, edge });
  }

  // What tests others, or helps to, is not a part of the product.
  const byApp = new Map();
  for (const object of own) (byApp.get(object.app?.name) ?? byApp.set(object.app?.name, []).get(object.app?.name)).push(object);
  const testApps = new Set([...byApp].filter(([app, objects]) => isTestApp(app, objects) || /\btests?\b.*\blibrar(?:y|ies)\b/iu.test(app ?? "")).map(([app]) => app));

  return {
    forTests: (object) => isTest(object) || testApps.has(object.app?.name),
    model, byKey, own, resolver, from, to, trigger, ownTable, variable, recordOf, reached,
    routines: (object) => routinesOf.get(object.key) ?? [],
    subscribers: (object, event) => (subscribers.get(`${object.key}\n${normalizeIdentifier(event)}`) ?? []).map(({ record }) => record),
    subscriptions: [...subscribers.values()].flat(),
    implementers: (contract) => to(contract, "implements").map((edge) => byKey.get(edge.from)).filter(Boolean),
    appOf: (object) => object?.app?.name ?? "",
    same: (a, b) => normalizeIdentifier(a ?? "") === normalizeIdentifier(b ?? "")
  };
}
