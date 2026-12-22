// What someone who runs an app has to know: the code of install and upgrade,
// what runs without a user, which services it calls, which tables hold its
// setup, what it stores apart, and which telemetry it sends.
import { isUserPage } from "../guides.js";

const TELEMETRY = { logmessage: "Session", logusage: "Feature Telemetry", loguptake: "Feature Telemetry", logerror: "Feature Telemetry" };
const HTTP_TYPES = /^(?:httpclient|httprequestmessage)$/iu;
const text = (value) => /^'((?:[^']|'')*)'$/u.exec(value ?? "")?.[1]?.replaceAll("''", "'");

/** A table with one record: its key is one code field nobody fills, called Primary Key by convention. */
export function isSetup(table) {
  if (/^temporary$/iu.test(table.metadata?.tableType ?? "")) return false;
  const [key, ...more] = table.primaryKeyFields ?? [];
  return table.type === "table" && !more.length && /^(?:primary ?key|pk)$/iu.test(key ?? "");
}

/**
 * @param flows { background } what flowReader().starts() found for these objects
 * @returns { lifecycle, background, services, setup, storage, telemetry }
 */
export function operationsOf(index, objects, { background }) {
  const own = objects.filter((object) => !index.forTests(object));
  const lifecycle = own.filter(({ metadata }) => /^(?:install|upgrade)$/iu.test(metadata?.subtype ?? "")).map((object) => ({
    object,
    kind: object.metadata.subtype.toLowerCase(),
    triggers: index.routines(object).filter(({ procedure }) => procedure.kind === "trigger").map(({ procedure }) => procedure.name),
    tables: [...new Set(index.from(object, "writes").filter(({ temporary }) => !temporary).map((edge) => index.byKey.get(edge.to)?.name ?? edge.unresolved?.name).filter(Boolean))]
  }));
  const services = [];
  const storage = [];
  const telemetry = [];
  for (const object of own) {
    const labels = new Map((object.variables ?? []).filter(({ host }) => host).map(({ name, host, scope }) => [name.toLowerCase(), { host, scope }]));
    const calls = [];
    const hosts = new Set();
    const keys = new Set();
    for (const { procedure } of index.routines(object)) {
      const http = (object.variables ?? []).some(({ type, scope, global }) => HTTP_TYPES.test(type ?? "") && (scope === procedure.scope || (global && procedure.code?.globals?.length)));
      for (const host of procedure.code?.hosts ?? []) hosts.add(host);
      for (const call of procedure.calls ?? []) {
        const name = call.name.toLowerCase();
        const variable = call.receiver && index.variable(object, procedure, call.receiver);
        if (http && HTTP_TYPES.test(variable?.type ?? "") && ["send", "get", "post", "put", "patch", "delete"].includes(name)) calls.push(procedure.name);
        if (/^isolatedstorage$/iu.test(call.receiver ?? "") && /^set/iu.test(name)) keys.add(procedure.name);
        if (TELEMETRY[name] && text(call.arguments?.[0]) && (call.receiver ? /session|telemetry/iu.test(`${call.receiver} ${variable?.target ?? ""}`) : name === "logmessage")) {
          telemetry.push({ object, id: text(call.arguments[0]), message: text(call.arguments[1]), procedure: procedure.name, line: call.location?.line });
        }
      }
    }
    if (calls.length) {
      for (const { host } of labels.values()) hosts.add(host);
      services.push({ object, procedures: [...new Set(calls)], hosts: [...hosts].sort() });
    }
    if (keys.size) storage.push({ object, procedures: [...keys] });
  }
  const setup = own.filter(isSetup).map((table) => ({
    table,
    pages: [...new Set(index.to(table).filter(({ property }) => property === "sourcetable").map((edge) => index.byKey.get(edge.from)))].filter((page) => page && isUserPage(page))
  })).filter(({ table, pages }) => pages.length || /setup|settings|config/iu.test(table.name));
  return { lifecycle, background, services, setup, storage, telemetry: telemetry.sort((a, b) => a.id.localeCompare(b.id) || a.object.name.localeCompare(b.object.name)) };
}
