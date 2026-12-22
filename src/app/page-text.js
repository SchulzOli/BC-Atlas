// The words and tables of the pages of the documentation (src/app/layers.js).

export const slug = (text) => String(text).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/gu, "-").replace(/^-|-$/gu, "") || "unnamed";
export const cell = (value) => String(value ?? "").replaceAll("\\", "\\\\").replaceAll("|", "\\|").replace(/\s*\n\s*/gu, " ");
/** What someone wrote in the source (a summary, a tooltip), in a page: a < of it is no tag. */
export const prose = (value) => cell(value).replaceAll("<", "&lt;");
export const plural = (count, word, many = `${word}s`) => `${Number(count).toLocaleString("en-US")} ${count === 1 ? word : many}`;
/** The first items of a list, and how many more there are. */
export const some = (items, most = 8) => `${items.slice(0, most).join(", ")}${items.length > most ? `, and ${items.length - most} more` : ""}`;

/**
 * A Markdown table.
 * @param head the columns: a name that ends with ":" holds numbers and is set to the right, one that ends
 *   with "?" is left out when no row has a value in it
 */
export function table(head, rows) {
  if (!rows.length) return "";
  const said = (value) => value !== undefined && value !== null && value !== "";
  const columns = head.map((name, at) => ({ name: name.replace(/[:?]+$/u, ""), at, number: /:\??$/u.test(name), optional: name.endsWith("?") }))
    .filter(({ at, optional }) => !optional || rows.some((row) => said(row[at])));
  return [
    `| ${columns.map(({ name }) => name).join(" | ")} |`,
    `| ${columns.map(({ number }) => (number ? "---:" : "---")).join(" | ")} |`,
    ...rows.map((row) => `| ${columns.map(({ at }) => String(row[at] ?? "").replace(/(?<!\\)\|/gu, "\\|").replace(/\s*\n\s*/gu, " ")).join(" | ")} |`)
  ].join("\n");
}

/** A path from one page of the folder to another. */
export function relative(from, to) {
  const here = from.split("/").slice(0, -1);
  const there = to.split("/");
  let shared = 0;
  while (shared < here.length && shared < there.length - 1 && here[shared] === there[shared]) shared++;
  return [...new Array(here.length - shared).fill(".."), ...there.slice(shared)].join("/") || ".";
}

/**
 * The affix the names of an app begin with ("CON" of "CON Item"): AL apps have one so that names do not
 * collide, and a list by the alphabet has everything under one letter with it.
 */
export function commonAffix(names) {
  const counts = new Map();
  for (const name of names) {
    const affix = /^([A-Z][A-Z0-9]{1,4})[ _-]/u.exec(name)?.[1];
    if (affix) counts.set(affix, (counts.get(affix) ?? 0) + 1);
  }
  const [affix, count] = [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b))[0] ?? [];
  return count >= 3 && count * 2 > names.length ? affix : "";
}

// A full stop that ends no sentence.
const ABBREVIATION = /(?:^|[\s(])(?:e\.g|i\.e|etc|vs|approx|incl|resp|no|nr|z\.\s?B|d\.\s?h|bzw|ggf|inkl|ca|usw|\p{L})\.$/iu;

/** The first sentence of a text, cut when it is long: what a table has room for. */
export function firstSentence(text, most = 160) {
  const whole = String(text ?? "").replace(/\s+/gu, " ").trim();
  let end = whole.length;
  for (const match of whole.matchAll(/[.!?](?=\s+[\p{Lu}\p{N}])/gu)) {
    if (ABBREVIATION.test(whole.slice(0, match.index + 1))) continue;
    end = match.index + 1;
    break;
  }
  const sentence = whole.slice(0, end);
  return sentence.length <= most ? sentence : `${sentence.slice(0, most).replace(/\s+\S*$/u, "")}…`;
}
