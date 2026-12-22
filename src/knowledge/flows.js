// What happens from where something starts: an action on a page, an event of
// another app, or a run in the background. Each flow is the way through the
// code as the source has it, over objects and apps: what is called, which
// events are raised and who listens, what is written, and where the
// transaction ends. Calls without any such effect are left out. Conditions
// are not evaluated: a flow says what can happen, in the order of the source.
import { isCommitCall } from "../operation-semantics.js";
import { isTest, objectArgument, property, unquoted } from "./code-index.js";

/** Further down than this a flow ends with an ellipsis. */
const DEEPEST = 10;
const MOST_STEPS = 80;
const WRITES = { insert: "inserts", modify: "modifies", modifyall: "modifies", delete: "deletes", deleteall: "deletes", rename: "renames" };
const RUN_TRIGGER = { insert: "oninsert", modify: "onmodify", delete: "ondelete", modifyall: "onmodify", deleteall: "ondelete" };
const HTTP = new Set(["send", "get", "post", "put", "patch", "delete"]);
const isTrue = (text) => /^true$/iu.test(text ?? "");

/** @returns { starts(objects), flowFrom(record) } over a code index (src/knowledge/code-index.js) */
export function flowReader(index) {
  const direct = new Map();
  const routineOf = (object, name, more) => index.trigger(object, name, more);
  const bodies = (records) => records.filter(({ owner }) => !isTest(owner));

  /** What a routine does itself, in order: [{ kind, ... , next: [record] }]. */
  function stepsOf(record) {
    if (direct.has(record)) return direct.get(record);
    const { owner, procedure } = record;
    const steps = [];
    direct.set(record, steps);
    for (const call of procedure.calls ?? []) {
      const name = call.name.toLowerCase();
      const receiver = call.receiver?.toLowerCase();
      const line = call.location?.line;
      const add = (kind, more = {}) => steps.push({ kind, line, next: [], ...more });
      if (isCommitCall(call)) {
        add("commits");
        continue;
      }
      if (["codeunit", "page", "report", "xmlport"].includes(receiver) && ["run", "runmodal", "execute"].includes(name)) {
        const target = objectArgument(call.arguments?.[0]);
        const object = target && index.resolver.object(target.type, target.name);
        if (target) add(target.type === "codeunit" ? "runs" : "opens", { object, name: object?.name ?? target.name, type: target.type, next: target.type === "codeunit" && object ? [routineOf(object, "onrun")].filter(Boolean) : [] });
        continue;
      }
      if ((name === "startsession" && (!receiver || receiver === "session")) || (name === "createtask" && receiver === "taskscheduler")) {
        const target = (call.arguments ?? []).map(objectArgument).find((argument) => argument?.type === "codeunit");
        const object = target && index.resolver.object("codeunit", target.name);
        if (target) add("starts", { object, name: object?.name ?? target.name, type: "codeunit", next: object ? [routineOf(object, "onrun")].filter(Boolean) : [] });
        continue;
      }
      if (!receiver && name === "confirm") {
        add("asks");
        continue;
      }
      const variable = call.receiver && !call.receiverCall ? index.variable(owner, procedure, call.receiver) : undefined;
      if (variable && /^httpclient$/iu.test(variable.type ?? "") && HTTP.has(name)) {
        add("http");
        continue;
      }
      if (variable?.targetType && ["codeunit", "page", "report"].includes(variable.targetType) && ["run", "runmodal"].includes(name)) {
        const object = index.resolver.object(variable.targetType, variable.target);
        add(variable.targetType === "codeunit" ? "runs" : "opens", { object, name: object?.name ?? variable.target, type: variable.targetType, next: variable.targetType === "codeunit" && object ? [routineOf(object, "onrun")].filter(Boolean) : [] });
        continue;
      }
      // A record: what it writes, and the triggers of the table that run with it.
      const inTable = ["table", "tableextension"].includes(owner.type);
      const written = WRITES[name] || name === "validate";
      if (written && !call.receiverCall && (call.receiver || inTable)) {
        const target = index.recordOf(owner, procedure, call.receiver ?? "Rec");
        if (target) {
          if (name === "validate") {
            const field = unquoted(/(?:^|\.)("(?:[^"]|"")*"|[^."]+)$/u.exec(call.arguments?.[0] ?? "")?.[1]);
            const run = target.table && field ? routineOf(target.table, "onvalidate", { field }) : undefined;
            if (run) add("validates", { object: target.table, name: target.name, field, type: "table", next: [run] });
          } else if (!target.temporary) {
            const flag = name === "modifyall" ? call.arguments?.[2] : call.arguments?.[0];
            const run = target.table && (name === "rename" ? routineOf(target.table, "onrename") : isTrue(flag) ? routineOf(target.table, RUN_TRIGGER[name]) : undefined);
            add("writes", { verb: WRITES[name], object: target.table, name: target.name, type: "table", next: run ? [run] : [] });
          }
          continue;
        }
      }
      const { record: reached, object: targetOwner } = index.reached(owner, procedure, call);
      if (!reached || reached === record) continue;
      if (reached.procedure.kind === "event") {
        add("raises", { object: targetOwner, name: reached.procedure.name, type: targetOwner.type, next: bodies(index.subscribers(targetOwner, reached.procedure.name)) });
      } else if (targetOwner.type === "interface") {
        const next = index.implementers(targetOwner).flatMap((object) => index.routines(object).filter(({ procedure: own }) => own.kind === "procedure" && index.same(own.name, reached.procedure.name) && own.arity === reached.procedure.arity));
        add("chooses", { object: targetOwner, name: reached.procedure.name, type: "interface", next: bodies(next) });
      } else add("calls", { object: targetOwner, name: reached.procedure.name, type: targetOwner.type, external: Boolean(targetOwner.externalSymbol), next: reached.procedure.hasBody ? [reached] : [] });
    }
    return steps;
  }

  // Whether anything below a routine has an effect: what has none is no step of a flow.
  const effect = new Map();
  function matters(record, on = new Set()) {
    if (effect.has(record)) return effect.get(record);
    if (on.has(record)) return false;
    on.add(record);
    let open = false;
    const found = stepsOf(record).some((step) => {
      if (step.kind !== "calls" && step.kind !== "validates" && step.kind !== "chooses") return true;
      return step.next.some((next) => {
        if (on.has(next)) open = true;
        return matters(next, on);
      });
    });
    on.delete(record);
    // Inside a circle "no" holds only for this way round.
    if (found || !open) effect.set(record, found);
    return found;
  }

  /**
   * The flow from a routine.
   * @returns { record, steps: [{ kind, object?, name?, inner: [{ record, again?, steps }] }], tables, apps, commits, count,
   *   http, cut: whether it goes further than told, acts: whether it does more than to open a page }
   */
  function flowFrom(record) {
    const seen = new Set([record]);
    const tables = new Map();
    const apps = new Set([index.appOf(record.owner)]);
    const facts = { commits: 0, count: 0, cut: false, http: false, acts: false };
    const expand = (current, depth) => stepsOf(current).flatMap((step) => {
      // Who listens to an event is a part of the flow, whatever it does.
      const next = step.kind === "raises" ? step.next : step.next.filter((candidate) => matters(candidate));
      if (["calls", "validates", "chooses"].includes(step.kind) && !next.length) return [];
      if (facts.count >= MOST_STEPS) {
        facts.cut = true;
        return [];
      }
      facts.count++;
      if (step.kind === "commits") facts.commits++;
      if (step.kind === "http") facts.http = true;
      if (step.kind !== "opens" && step.kind !== "asks" && step.kind !== "calls" && step.kind !== "chooses") facts.acts = true;
      if (step.kind === "writes") tables.set(step.object?.key ?? step.name, step);
      const inner = next.map((candidate) => {
        apps.add(index.appOf(candidate.owner));
        if (seen.has(candidate)) return { record: candidate, again: true, steps: [] };
        if (depth >= DEEPEST) {
          facts.cut = true;
          return { record: candidate, steps: [] };
        }
        seen.add(candidate);
        return { record: candidate, steps: expand(candidate, depth + 1) };
      });
      const { next: _next, ...said } = step;
      return [{ ...said, inner }];
    }).filter((step, at, all) => {
      // The same thing done twice in a row (two branches of a condition) is said once.
      const before = all[at - 1];
      return !before || step.inner.length || before.inner.length || before.kind !== step.kind || before.name !== step.name || before.verb !== step.verb;
    });
    /** What reads better: an overload that only calls the next one is that one, and a call told a moment ago is not told again. */
    const tidy = (steps) => {
      let told = new Set();
      return steps.map((step) => {
        let said = { ...step, inner: step.inner.map((each) => ({ ...each, steps: tidy(each.steps) })) };
        while (said.kind === "calls" && said.inner[0]?.steps.length === 1) {
          const [only] = said.inner[0].steps;
          if (only.kind !== "calls" || only.object !== said.object || only.name !== said.name) break;
          said = only;
        }
        return said;
      }).filter((step) => {
        // After a commit the same call is another transaction.
        if (step.kind === "commits") told = new Set();
        const [first] = step.inner;
        if (step.kind !== "calls" || !first) return true;
        if (first.again && told.has(first.record)) return false;
        told.add(first.record);
        return true;
      });
    };
    const steps = tidy(expand(record, 1));
    return { record, steps, tables: [...tables.values()], apps: [...apps].filter(Boolean), ...facts };
  }

  /** Where flows start in these objects: { actions, events, background }, each [{ record, ... }]. */
  function starts(objects) {
    const actions = [];
    const events = [];
    const background = [];
    const started = new Map();
    for (const object of index.own) {
      for (const record of index.routines(object)) {
        for (const step of stepsOf(record)) if (step.kind === "starts" && step.object) started.set(step.object.key, "a session of its own");
        for (const { object: target } of record.procedure.code?.assigns ?? []) {
          const job = target?.type === "codeunit" ? index.resolver.object("codeunit", target.name) : undefined;
          if (job) started.set(job.key, "the job queue");
        }
      }
    }
    const wanted = new Set(objects.map(({ key }) => key));
    for (const object of objects) {
      if (isTest(object)) continue;
      const routines = index.routines(object);
      if (["page", "pageextension"].includes(object.type)) {
        for (const record of routines) {
          const { procedure } = record;
          if (procedure.kind !== "trigger" || !matters(record)) continue;
          if (procedure.action) actions.push({ record, action: procedure.action, caption: object.actions?.find(({ name, kind }) => name === procedure.action && kind !== "action-ref")?.properties?.find(({ name }) => name?.toLowerCase() === "caption")?.value });
          else if (procedure.field) actions.push({ record, field: procedure.field });
          else actions.push({ record, trigger: procedure.name });
        }
      }
      if (object.type === "codeunit") {
        const run = routineOf(object, "onrun");
        const by = started.get(object.key) ?? (/^"?job queue entry"?$/iu.test(property(object, "tableno") ?? "") ? "the job queue" : undefined);
        if (run && by && matters(run)) background.push({ record: run, by });
      }
    }
    for (const { record, edge } of index.subscriptions) {
      if (!wanted.has(record.owner.key) || isTest(record.owner) || !matters(record)) continue;
      const publisher = index.byKey.get(edge.to);
      // An event of the own app is a step of the flow that raises it.
      if (publisher && !publisher.externalSymbol && index.appOf(publisher) === index.appOf(record.owner)) continue;
      events.push({ record, publisher, name: publisher?.name ?? edge.unresolved?.name, type: publisher?.type ?? edge.unresolved?.type, event: edge.event });
    }
    return { actions, events, background };
  }
  return { starts, flowFrom, stepsOf };
}
