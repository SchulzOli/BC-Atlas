// Every rule of bca check, with what it means and what sets it. Setup shows
// this list, and src/health.js reads the severities from it.
//
//   id          the name a finding carries
//   definition  what the rule finds, and why it matters
//   default     its severity without a setting: error, warning, info, off,
//               or "found": the finding decides (a diagnostic of the analysis)
//   setting     where .bca.json sets its severity (a path below the root)
//   threshold   { setting, default, unit }: the number above which it finds
//   needs       the section of .bca.json without which it finds nothing

const severities = (id) => ["check", "severities", id];

export const RULES = Object.freeze([
  { id: "dependency-cycle", title: "Dependency cycle", definition: "Objects that depend on each other in a circle. None of them can be understood, tested, or changed without the others.", default: "warning", setting: ["check", "cycles"] },
  { id: "high-fan-in", title: "Used by many", definition: "An object more objects use than the limit allows. A change to it reaches all of them.", default: "warning", setting: severities("high-fan-in"), threshold: { setting: ["check", "maxFanIn"], default: 25, unit: "objects that use it" } },
  { id: "high-fan-out", title: "Uses many", definition: "An object that uses more objects than the limit allows. It knows too much and changes with each of them.", default: "warning", setting: severities("high-fan-out"), threshold: { setting: ["check", "maxFanOut"], default: 25, unit: "objects it uses" } },
  { id: "undeclared-app-dependency", title: "Undeclared app dependency", definition: "An app uses an object of another app that its app.json does not name in `dependencies`.", default: "warning", setting: ["check", "undeclaredDependencies"] },
  { id: "forbidden-dependency", title: "Forbidden dependency", definition: "A relation that `forbiddenDependencies` of .bca.json rules out.", default: "found", setting: severities("forbidden-dependency"), needs: "forbiddenDependencies" },
  { id: "undocumented-public-api", title: "Undocumented public API", definition: "Public procedures of public codeunits and interfaces without a `///` summary. Other apps call them and have nothing to read.", default: "info", setting: severities("undocumented-public-api") },
  { id: "page-without-guide", title: "Page without a guide", definition: "A page a person opens that no user guide from the AL UI tests shows.", default: "off", setting: severities("page-without-guide") },
  { id: "undocumented-ui-test", title: "UI test without documentation", definition: "An AL UI test without `[SCENARIO]`: it drives pages, but no user guide is written from it.", default: "off", setting: severities("undocumented-ui-test") },
  { id: "contract-fallback", title: "Silent contract fallback", definition: "An implementation of an interface method that does nothing, or returns a constant, for a value of the enum that selects it. With `check.contractExpectations` a method that is required is a warning.", default: "found", setting: severities("contract-fallback") },
  { id: "context-responsibility", title: "Context responsibility", definition: "What an object of a context of `check.contexts` does that the context is not responsible for, such as writing data or committing.", default: "found", setting: severities("context-responsibility"), needs: "check.contexts" },
  { id: "table-without-permission", title: "Table in no permission set", definition: "A table of the project that no permission set permits, where the project has permission sets: no user can read or write its data. A temporary table needs none. Off until `check.severities` sets it.", default: "off", setting: severities("table-without-permission") },
  { id: "orphan-objects", title: "Objects without relations", definition: "Objects nothing uses and that use nothing. They may be entry points, or left over.", default: "info", setting: severities("orphan-objects") },
  { id: "unresolved-references", title: "Unresolved references", definition: "References to objects that are not in the source and in no symbol package. With `.alpackages` they resolve.", default: "info", setting: severities("unresolved-references") },
  { id: "parse-error", title: "Parse error", definition: "An AL file that could not be read completely. What is in it may be missing on the map.", default: "found", setting: severities("parse-error") },
  { id: "ambiguous-reference", title: "Ambiguous reference", definition: "A name that fits more than one object, so the relation could not be drawn to one of them.", default: "found", setting: severities("ambiguous-reference") },
  { id: "symbol-package-error", title: "Symbol package error", definition: "A package of `.alpackages` that could not be read.", default: "found", setting: severities("symbol-package-error") }
]);

// What a rule is about: whether the system holds when it changes (stability), who may do what
// (security), or how well it reads and is documented (quality). Start tells its state by them.
export const RULE_AREAS = Object.freeze(["stability", "security", "quality"]);
const AREAS = {
  stability: ["dependency-cycle", "high-fan-in", "high-fan-out", "undeclared-app-dependency", "forbidden-dependency", "contract-fallback", "context-responsibility"],
  security: ["table-without-permission"]
};
/** The area of a rule; a rule that is on no list is about quality. */
export const areaOf = (id) => RULE_AREAS.find((area) => AREAS[area]?.includes(id)) ?? "quality";

export const RULE_LEVELS = Object.freeze(["error", "warning", "info", "off"]);
const BY_ID = new Map(RULES.map((rule) => [rule.id, rule]));

/** A rule of the list, or what is known of one that is not on it (a diagnostic of the analysis). */
export const ruleOf = (id) => BY_ID.get(id) ?? { id, title: id, definition: "A diagnostic of the analysis.", default: "found", setting: severities(id) };

const read = (settings, [, ...path]) => path.reduce((value, key) => value?.[key], settings);

/**
 * The severity a rule has with the `check` section of .bca.json: what its setting says, else its default.
 * `check.documentation` sets the two rules about the user guides at once; each of them can be set alone.
 */
export function severityOf(id, check = {}) {
  const rule = ruleOf(id);
  const own = read(check, rule.setting) ?? check.severities?.[id];
  if (own !== undefined) return own;
  if ((id === "page-without-guide" || id === "undocumented-ui-test") && check.documentation !== undefined) return check.documentation;
  return rule.default;
}

/**
 * The rules as Setup shows them: each with its severity now, its threshold, and how many findings it has.
 * @param findings the findings of the report, for the counts and for rules that are not on the list
 */
export function rulesOf(check = {}, findings = []) {
  const counts = new Map();
  for (const { rule } of findings) counts.set(rule, (counts.get(rule) ?? 0) + 1);
  const ids = [...RULES.map(({ id }) => id), ...[...counts.keys()].filter((id) => !BY_ID.has(id)).sort()];
  return ids.map((id) => {
    const rule = ruleOf(id);
    return {
      id,
      title: rule.title,
      area: areaOf(id),
      definition: rule.definition,
      default: rule.default,
      severity: severityOf(id, check),
      setting: rule.setting,
      ...(rule.threshold ? { threshold: { ...rule.threshold, value: read(check, rule.threshold.setting) ?? rule.threshold.default } } : {}),
      ...(rule.needs ? { needs: rule.needs } : {}),
      findings: counts.get(id) ?? 0
    };
  });
}
