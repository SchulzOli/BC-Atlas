// What the page of an object says about the parts it is made of: the fields of
// a table or a page, and the values of an enum, in the words of the source
// (captions, tooltips), so a reader knows them without opening the source.
import { normalizeIdentifier } from "../resolver.js";
import { prose, table } from "./page-text.js";

const plain = (value) => String(value ?? "").trim().replace(/^['"]|['"]$/gu, "");
const property = (item, name) => item.properties?.find((entry) => entry.name?.toLowerCase() === name)?.value?.replace(/\s+/gu, " ").trim();
/** Text of the source as code in a cell; a long one is cut. */
const code = (text, most = 100) => `\`${(text.length > most ? `${text.slice(0, most)}…` : text).replaceAll("`", "'")}\``;
/** A caption says something only when it is not the name again. */
export const ownCaption = (caption, name) => (caption && caption.trim() !== String(name).trim() ? caption : undefined);

function fieldNotes(field, keys) {
  const meta = field.metadata ?? {};
  const related = property(field, "tablerelation");
  return [
    keys.has(normalizeIdentifier(field.name)) ? "primary key" : undefined,
    related ? `from ${code(related)}` : undefined,
    meta.calcFormula ? `calculated: ${code(meta.calcFormula.replace(/\s+/gu, " "))}` : meta.fieldClass && !/^normal$/iu.test(meta.fieldClass) ? meta.fieldClass : undefined,
    meta.obsolete ? `obsolete (${meta.obsolete.state})${meta.obsolete.reason ? `: ${prose(meta.obsolete.reason)}` : ""}` : undefined
  ].filter(Boolean).join("; ");
}

/**
 * The fields of a table or a page.
 * @param object the object of the model
 * @param source for a page, the table it shows: a field without a tooltip of its own has the one of the table
 */
export function fieldTable(object, source) {
  const fields = (object?.fields ?? []).filter(({ kind }) => kind === "field" || kind === "page-field");
  if (!fields.length) return "";
  const keys = new Set((object.primaryKeyFields ?? []).map(normalizeIdentifier));
  const ofTable = new Map((source?.fields ?? []).map((field) => [normalizeIdentifier(field.name), field.metadata ?? {}]));
  return table(["No.:?", "Field", "Type?", "Caption?", "Purpose?", "Notes?"], fields.map((field) => {
    const meta = field.metadata ?? {};
    const shown = field.kind === "page-field" ? /^(?:Rec\.)?("[^"]+"|\w+)$/iu.exec(field.sourceExpression ?? "")?.[1] : undefined;
    const behind = shown ? ofTable.get(normalizeIdentifier(plain(shown))) ?? {} : {};
    return [field.number, prose(field.name), field.type ? code(field.type) : undefined, prose(ownCaption(meta.caption ?? behind.caption, field.name)), prose(meta.toolTip ?? behind.toolTip), fieldNotes(field, keys)];
  }));
}

/** The values of an enum, and what implements each. */
export function valueTable(object) {
  const values = (object?.elements ?? []).filter(({ kind }) => kind === "enum-value");
  return table(["No.:?", "Value", "Caption?", "Implementation?"], values.map((value) => [value.ordinal, prose(value.name), prose(ownCaption(plain(property(value, "caption")), value.name)), property(value, "implementation") && code(property(value, "implementation"))]));
}
