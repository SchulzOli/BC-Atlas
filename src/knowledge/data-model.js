// The data of an app: its tables with their keys, how they refer to each
// other, and what writes each field: which code assigns or validates it, and
// on which pages a user enters it.
import { normalizeIdentifier } from "../resolver.js";
import { property, unquoted } from "./code-index.js";

const isField = ({ kind }) => kind === "field";
const no = (value) => /^false$/iu.test(value ?? "");

/** The relations of a table to others, one per field and target. */
export function relationsOf(index, object) {
  const seen = new Map();
  for (const edge of index.from(object)) {
    if (edge.property !== "tablerelation" && edge.property !== "calcformula") continue;
    const target = index.byKey.get(edge.to);
    const key = [edge.property, edge.sourceField, edge.to ?? edge.unresolved?.name, edge.relatedField].join("\n");
    if (!seen.has(key)) seen.set(key, { field: edge.sourceField, target, name: target?.name ?? edge.unresolved?.name, targetField: edge.relatedField, conditional: Boolean(edge.condition), computed: edge.property === "calcformula" });
  }
  return [...seen.values()];
}

/**
 * What writes the fields of the tables of the workspace.
 * @returns (table, field name) => { code: [{ object, procedure, how, line }], pages: [object] }
 */
export function fieldWriters(index) {
  const writers = new Map();
  const at = (table, field) => {
    const key = `${table.key}\n${normalizeIdentifier(field)}`;
    return writers.get(key) ?? writers.set(key, { code: [], pages: [] }).get(key);
  };
  const names = new Map();
  /** Whether a name alone is a field of the table the object works on. */
  const isOwnField = (table, field) => {
    if (!names.has(table.key)) names.set(table.key, new Set([table, ...index.to(table, "extends").map((edge) => index.byKey.get(edge.from))].flatMap((object) => (object?.fields ?? []).filter(isField).map(({ name }) => normalizeIdentifier(name)))));
    return names.get(table.key).has(normalizeIdentifier(field));
  };
  for (const object of index.own) {
    for (const { procedure } of index.routines(object)) {
      const add = (record, field, how, line) => {
        const found = record === undefined ? { table: index.ownTable(object) } : index.recordOf(object, procedure, record);
        // A temporary record is a list in memory, not the table.
        if (!found?.table || found.temporary) return;
        if (record === undefined && (index.variable(object, procedure, field) || !isOwnField(found.table, field))) return;
        at(found.table, field).code.push({ object, procedure, how, line });
      };
      for (const { record, field, line } of procedure.code?.assigns ?? []) add(record, field, "sets", line);
      for (const call of procedure.calls ?? []) {
        const name = call.name.toLowerCase();
        if ((name !== "validate" && name !== "modifyall") || !call.arguments?.length || call.receiverCall) continue;
        // Rec.Validate(Rec.Name) and Validate(Name)
        const field = unquoted(/(?:^|\.)("(?:[^"]|"")*"|[^."]+)$/u.exec(call.arguments[0])?.[1]);
        if (field && (call.receiver || name === "validate")) add(call.receiver ?? "Rec", field, name === "validate" ? "validates" : "sets", call.location?.line);
      }
    }
    if (object.type !== "page" && object.type !== "pageextension") continue;
    if (no(property(object, "editable"))) continue;
    const table = index.ownTable(object);
    if (!table) continue;
    for (const field of object.fields ?? []) {
      if (field.kind !== "page-field" || no(property(field, "editable"))) continue;
      // Rec."No.", "No.", or No: a quoted name can have dots.
      const said = String(field.sourceExpression ?? "").trim().replace(/^Rec\./iu, "");
      const source = /^"[^"]+"$/u.test(said) ? unquoted(said) : /[()+]/u.test(said) ? undefined : said;
      if (source && isOwnField(table, source)) {
        const entry = at(table, source);
        if (!entry.pages.includes(object)) entry.pages.push(object);
      }
    }
  }
  const none = { code: [], pages: [] };
  return (table, field) => writers.get(`${table.key}\n${normalizeIdentifier(field)}`) ?? none;
}

/** The fields of a table or table extension as a model shows them: the key, and what refers to other tables. */
export function tableShape(index, object) {
  const fields = (object.fields ?? []).filter(isField);
  const relations = relationsOf(index, object);
  return { fields, key: object.primaryKeyFields ?? [], relations: relations.filter(({ computed }) => !computed), computed: relations.filter(({ computed }) => computed) };
}
