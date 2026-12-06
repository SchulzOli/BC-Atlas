// What `elements` and `relationships` of .bca.json say about the map: whether
// an element, a relationship, an AL type, or a relation shows, its color, its
// symbol, its line, and whether a relationship counts as a dependency. One
// place reads them, so the map, the check, and Setup agree.
import { AL_TYPE_ELEMENTS, KIND_ELEMENTS, RELATION_RELATIONSHIPS } from "./archimate.js";
import { RELATION_STYLES, SYMBOLS, TYPE_STYLES, TYPE_SYMBOLS } from "./styles.js";

const NEUTRAL = "#64748B";

/**
 * @param settings .bca.json as written (its `elements` and `relationships`)
 * @param relationStyles the colors of relations the caller knows beyond RELATION_STYLES
 */
export function createLooks(settings = {}, relationStyles = {}) {
  const elements = settings.elements ?? {};
  const relationships = settings.relationships ?? {};
  const elementOfType = (type) => (AL_TYPE_ELEMENTS[type] ?? KIND_ELEMENTS[type])?.[0];
  const typeDefault = (type) => ({ show: true, color: TYPE_STYLES[type]?.[1] ?? NEUTRAL, symbol: TYPE_SYMBOLS[type] ?? "circle" });
  const relationDefault = (kind) => {
    const style = relationStyles[kind] ?? RELATION_STYLES[kind] ?? { color: NEUTRAL };
    return { show: true, color: style.color, dash: Boolean(style.dash) };
  };
  /** An AL type, or a kind of node that is no AL object: { show, color, symbol }. */
  const type = (name, element = elementOfType(name)) => {
    const of = elements[element] ?? {};
    const own = of.al?.[name] ?? {};
    const base = typeDefault(name);
    return { show: of.show !== false && own.show !== false, color: own.color ?? base.color, symbol: own.symbol ?? base.symbol };
  };
  /** A kind of relation: { show, color, dash }. */
  const relation = (kind) => {
    const of = relationships[RELATION_RELATIONSHIPS[kind]?.[0]] ?? {};
    const own = of.al?.[kind] ?? {};
    const base = relationDefault(kind);
    return { show: of.show !== false && own.show !== false, color: own.color ?? base.color, dash: own.dash ?? base.dash };
  };
  /** Whether a kind of relation counts as a dependency: for cycles, fan-in, and fan-out. */
  const dependency = (kind) => relationships[RELATION_RELATIONSHIPS[kind]?.[0]]?.dependency !== false;
  return {
    type,
    relation,
    dependency,
    typeDefault,
    relationDefault,
    /** Whether anything is said about dependencies at all. */
    dependencies: Object.values(relationships).some((of) => of.dependency === false),
    element: (name) => ({ show: elements[name]?.show !== false }),
    relationship: (name) => ({ show: relationships[name]?.show !== false, dependency: relationships[name]?.dependency !== false })
  };
}

export { SYMBOLS };
