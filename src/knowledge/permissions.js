// What a permission set lets its users do: its own entries, those of the sets
// it includes, and those extensions add to it. A small letter is an indirect
// right: only through code that has it.
const ORDER = "RIMDX";

/** Two grants on the same thing: every right of both, the direct one over the indirect. */
function join(a = "", b = "") {
  return [...ORDER].map((right) => (`${a}${b}`.includes(right) ? right : `${a}${b}`.toUpperCase().includes(right) ? right.toLowerCase() : "")).join("");
}

function written(edge) {
  const indirect = new Set((edge.indirectRights ?? []).map((right) => ({ read: "R", insert: "I", modify: "M", delete: "D", execute: "X" })[right]));
  return [...String(edge.access ?? "")].map((right) => (indirect.has(right) ? right.toLowerCase() : right)).join("");
}

/** @returns (set) => { tables: Map(key => { object?, name, rights }), objects: Map(...), allTables, allObjects: Map(type => rights), includes: [{ object?, name }] } */
export function permissionReader(index) {
  const known = new Map();
  return function granted(set, on = new Set()) {
    if (known.has(set.key)) return known.get(set.key);
    const result = { tables: new Map(), objects: new Map(), allTables: "", allObjects: new Map(), includes: [] };
    if (on.has(set.key)) return result;
    on.add(set.key);
    const add = (map, key, entry) => map.set(key, { ...entry, rights: join(map.get(key)?.rights, entry.rights) });
    for (const source of [set, ...index.to(set, "extends").map((edge) => index.byKey.get(edge.from)).filter(Boolean)]) {
      for (const edge of index.from(source, "permits")) {
        const rights = written(edge);
        const data = edge.permissionKind === "tabledata";
        if (edge.wildcard) {
          if (data) result.allTables = join(result.allTables, rights);
          else result.allObjects.set(edge.wildcard.type, join(result.allObjects.get(edge.wildcard.type), rights));
          continue;
        }
        const object = index.byKey.get(edge.to);
        const type = object?.type ?? edge.unresolved?.type;
        const name = object?.name ?? edge.unresolved?.name;
        add(data ? result.tables : result.objects, `${type}:${object?.key ?? name}`, { object, type, name, rights });
      }
      for (const edge of index.from(source, "includes")) {
        const object = index.byKey.get(edge.to);
        result.includes.push({ object, name: object?.name ?? edge.unresolved?.name });
        if (!object) continue;
        const inner = granted(object, on);
        for (const [key, entry] of inner.tables) add(result.tables, key, entry);
        for (const [key, entry] of inner.objects) add(result.objects, key, entry);
        result.allTables = join(result.allTables, inner.allTables);
        for (const [type, rights] of inner.allObjects) result.allObjects.set(type, join(result.allObjects.get(type), rights));
      }
    }
    on.delete(set.key);
    // Inside of a circle of sets the answer is not whole yet.
    if (!on.size) known.set(set.key, result);
    return result;
  };
}

/** The rights of code itself: what an object may do with data its user may not (its Permissions property). */
export function elevated(index, objects) {
  return objects.filter(({ type }) => !/^permissionset/u.test(type)).map((object) => {
    const entries = new Map();
    for (const edge of index.from(object, "permits")) {
      const target = index.byKey.get(edge.to);
      const name = target?.name ?? edge.unresolved?.name;
      if (name) entries.set(target?.key ?? name, { object: target, name, rights: join(entries.get(target?.key ?? name)?.rights, written(edge)) });
    }
    return { object, entries: [...entries.values()] };
  }).filter(({ entries }) => entries.length);
}
