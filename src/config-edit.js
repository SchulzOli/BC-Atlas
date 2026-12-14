// Changes one setting in the text of .bca.json and leaves the rest of the
// file as it is: its order, its indentation, and its comments. Setup writes
// with it, so a change of one setting is a change of one line.

/** Where the values of a JSON text with comments are: { type, start, end, members: [{ key, start, value }] }. */
function scan(text) {
  let at = 0;
  const skip = () => {
    for (;;) {
      while (at < text.length && /\s/u.test(text[at])) at++;
      if (text.startsWith("//", at)) while (at < text.length && text[at] !== "\n") at++;
      else if (text.startsWith("/*", at)) at = text.indexOf("*/", at) < 0 ? text.length : text.indexOf("*/", at) + 2;
      else return;
    }
  };
  const string = () => {
    const start = at++;
    while (at < text.length && text[at] !== "\"") at += text[at] === "\\" ? 2 : 1;
    at++;
    return JSON.parse(text.slice(start, at));
  };
  const value = () => {
    skip();
    const start = at;
    if (text[at] === "{") {
      at++;
      const members = [];
      for (;;) {
        skip();
        if (text[at] === "}" || at >= text.length) break;
        if (text[at] === ",") { at++; continue; }
        const keyStart = at;
        const key = string();
        skip();
        at++; // the colon
        members.push({ key, start: keyStart, value: value() });
      }
      at++;
      return { type: "object", start, end: at, members };
    }
    if (text[at] === "[") {
      at++;
      for (;;) {
        skip();
        if (text[at] === "]" || at >= text.length) break;
        if (text[at] === ",") { at++; continue; }
        value();
      }
      at++;
      return { type: "array", start, end: at };
    }
    if (text[at] === "\"") string();
    else while (at < text.length && !/[\s,}\]]/u.test(text[at])) at++;
    return { type: "value", start, end: at };
  };
  return value();
}

/** A value on one line, as people write it: { "a": 1 }. */
function inline(value) {
  if (Array.isArray(value)) return `[${value.map(inline).join(", ")}]`;
  if (value && typeof value === "object") {
    const members = Object.entries(value).map(([key, item]) => `${JSON.stringify(key)}: ${inline(item)}`);
    return members.length ? `{ ${members.join(", ")} }` : "{}";
  }
  return JSON.stringify(value);
}

/**
 * The text with one setting set: an existing value is replaced in its place; a new one is the
 * first member of the section it belongs to, on a line of its own when the section has lines.
 * @param path the keys from the root, such as ["check", "severities", "high-fan-in"]
 */
export function setSetting(text, path, value) {
  if (!text.trim()) return `${JSON.stringify(path.reduceRight((inner, key) => ({ [key]: inner }), value), null, 2)}\n`;
  let node = scan(text);
  if (node.type !== "object") throw new Error("the configuration root must be an object");
  for (let depth = 0; depth < path.length; depth++) {
    const member = node.members.find(({ key }) => key === path[depth]);
    const rest = path.slice(depth + 1).reduceRight((inner, key) => ({ [key]: inner }), value);
    if (member && (depth === path.length - 1 || member.value.type !== "object")) return text.slice(0, member.value.start) + inline(rest) + text.slice(member.value.end);
    if (member) {
      node = member.value;
      continue;
    }
    const entry = `${JSON.stringify(path[depth])}: ${inline(rest)}`;
    const first = node.members[0];
    if (!first) {
      // An empty section: the root gets lines, a section inside stays on its line.
      const root = node.start === scan(text).start;
      return text.slice(0, node.start) + (root ? `{\n  ${entry}\n}` : `{ ${entry} }`) + text.slice(node.end);
    }
    const lead = text.slice(text.lastIndexOf("\n", first.start) + 1, first.start);
    const ownLine = text.slice(node.start, first.start).includes("\n") && !lead.trim();
    if (!ownLine) return text.slice(0, first.start) + entry + ", " + text.slice(first.start);
    // The line after the brace: above a comment that belongs to what was first.
    const line = text.indexOf("\n", node.start) + 1;
    return `${text.slice(0, line)}${lead}${entry},\n${text.slice(line)}`;
  }
  return text;
}

/**
 * The text without one setting: a value that is set back to its default leaves the file, and with
 * it every section that would stay empty. A setting that is not in the text leaves it as it is.
 */
export function unsetSetting(text, path) {
  if (!text.trim()) return text;
  let node = scan(text);
  const chain = [];
  for (const key of path) {
    const member = node.type === "object" ? node.members.find((entry) => entry.key === key) : undefined;
    if (!member) return text;
    chain.push({ parent: node, member });
    node = member.value;
  }
  // The section that would stay empty goes too, up to the root.
  let at = chain.length - 1;
  while (at > 0 && chain[at].parent.members.length === 1) at--;
  const { parent, member } = chain[at];
  let start = member.start;
  let end = member.value.end;
  const comma = /^[ \t]*,/u.exec(text.slice(end));
  if (comma) end += comma[0].length;
  else {
    // The last of its section: the comma before it goes.
    const before = /,\s*$/u.exec(text.slice(0, start));
    if (before && parent.members.length > 1) start = before.index;
  }
  // A line of its own goes as a whole; on a shared line the space after it.
  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const lineEnd = text.indexOf("\n", end);
  if (!text.slice(lineStart, start).trim() && lineEnd >= 0 && !text.slice(end, lineEnd).trim()) return text.slice(0, lineStart) + text.slice(lineEnd + 1);
  const rest = text.slice(end);
  const cut = text.slice(0, start) + (comma ? rest.replace(/^ +/u, "") : rest);
  // A section on one line that is empty now: {  } is {}.
  return parent.members.length === 1 ? cut.slice(0, parent.start) + cut.slice(parent.start).replace(/^\{\s*\}/u, "{}") : cut;
}

/** The lines two texts differ in: [{ line, before?, after? }], line by line from both ends. */
export function changedLines(before, after) {
  const old = before.split("\n");
  const now = after.split("\n");
  let head = 0;
  while (head < old.length && head < now.length && old[head] === now[head]) head++;
  let tail = 0;
  while (tail < old.length - head && tail < now.length - head && old[old.length - 1 - tail] === now[now.length - 1 - tail]) tail++;
  const lines = [];
  const removed = old.slice(head, old.length - tail);
  const added = now.slice(head, now.length - tail);
  for (let at = 0; at < Math.max(removed.length, added.length); at++) {
    lines.push({ line: head + at + 1, ...(at < removed.length ? { before: removed[at] } : {}), ...(at < added.length ? { after: added[at] } : {}) });
  }
  return lines;
}
