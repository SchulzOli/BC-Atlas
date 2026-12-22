// What the body of a routine does with names, read from its text: which fields
// it assigns, which globals it touches, which addresses it names, and its
// statements in a form that two copies of the same code share. The grammar
// says where the body is; its tokens are cut here, which is many times faster
// than walking every node of the tree.
const TOKEN = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|^[ \t]*#[^\n]*|'(?:[^'\n]|'')*'|"(?:[^"\n]|"")*"|[\p{L}_][\p{L}\p{N}_]*|\d+(?:\.\d+)?|::|:=|\+=|-=|\*=|\/=|<>|<=|>=|\.\.|\S/gmu;
/** Where one statement, or the head of one, ends. begin and end are layout: a single statement has none. */
const BREAKS = new Set([";", ":", "begin", "end", "then", "else", "do", "of", "repeat"]);
const ASSIGNS = new Set([":=", "+=", "-=", "*=", "/="]);
const OBJECT_TYPE = /^(?:codeunit|report)$/iu;
/** Shorter routines are not compared: two getters look alike without being copies. */
const LEAST_STEPS = 4;

const isName = (token) => /^["\p{L}_]/u.test(token);
const nameOf = (token) => (token.startsWith("\"") ? token.slice(1, -1).replaceAll("\"\"", "\"") : token);

/** FNV-1a: a number per statement keeps the model small. */
function hashOf(text) {
  let hash = 0x811c9dc5;
  for (let at = 0; at < text.length; at++) {
    hash ^= text.charCodeAt(at);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * @param text the body of a routine, from begin to end
 * @param line the line it starts on
 * @param context { locals: Map(name => type), globals: Set(name) }, names in lower case
 * @returns {
 *   assigns?: [{ record?, field, line, object? }] what is assigned: a field of a record, or a name alone;
 *     object is the codeunit or report assigned (Codeunit::"X"),
 *   globals?: the globals it reads or writes,
 *   hosts?: the hosts of the addresses it names,
 *   steps?: { hashes, lines, sizes } its statements: a local variable counts by its type, not its name
 * }
 */
export function codeFacts(text, line, { locals, globals }) {
  const assigns = [];
  const touched = new Set();
  const hosts = new Set();
  const steps = { hashes: [], lines: [], sizes: [] };
  let current = [];
  let started = line;
  const close = () => {
    if (!current.length) return;
    // Name := or Record.Field :=
    const names = current[1] === "." ? [current[0], current[2]] : [current[0]];
    if (names.every((name) => name && isName(name)) && ASSIGNS.has(current[names.length * 2 - 1])) {
      const value = current.slice(names.length * 2);
      assigns.push({
        ...(names.length === 2 ? { record: nameOf(names[0]) } : {}),
        field: nameOf(names.at(-1)),
        line: started,
        ...(value.length === 3 && OBJECT_TYPE.test(value[0]) && value[1] === "::" ? { object: { type: value[0].toLowerCase(), name: nameOf(value[2]) } } : {})
      });
    }
    const said = current.map((token, at) => {
      const name = nameOf(token).toLowerCase();
      return isName(token) && current[at - 1] !== "." && current[at - 1] !== "::" && locals.has(name) ? `<${locals.get(name)}>` : token.startsWith("'") ? token : name;
    });
    steps.hashes.push(hashOf(said.join(" ")));
    steps.lines.push(started);
    steps.sizes.push(current.length);
    current = [];
  };
  let at = 0;
  let row = line;
  let before;
  for (const match of text.matchAll(TOKEN)) {
    for (; at < match.index; at++) if (text.charCodeAt(at) === 10) row++;
    const token = match[0];
    if (token.startsWith("//") || token.startsWith("/*") || /^[ \t]*#/u.test(token)) continue;
    const lower = token.toLowerCase();
    if (BREAKS.has(lower)) close();
    else {
      if (!current.length) started = row;
      current.push(token);
      if (isName(token) && before !== "." && before !== "::") {
        const name = nameOf(token).toLowerCase();
        if (globals.has(name) && !locals.has(name)) touched.add(name);
      }
      const host = /^'https?:\/\/(?:[^\s/@']*@)?([\w.-]+)/iu.exec(token)?.[1];
      if (host) hosts.add(host.toLowerCase());
    }
    before = token;
  }
  close();
  return {
    ...(assigns.length ? { assigns } : {}),
    ...(touched.size ? { globals: [...touched].sort() } : {}),
    ...(hosts.size ? { hosts: [...hosts].sort() } : {}),
    ...(steps.hashes.length >= LEAST_STEPS ? { steps } : {})
  };
}
