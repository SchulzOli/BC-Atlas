import { appKey } from "./graph/lenses/dependency.js";
import { documentationCoverage, isTestApp, shareText } from "./coverage.js";
import { qualityFindings } from "./quality-rules.js";
import { FAIL_LEVELS, SEVERITIES } from "./capabilities.js";
import { analyzeContractFallbacks } from "./contract-analysis.js";
import { analyzeContextResponsibilities } from "./context-analysis.js";
import { rulesOf, severityOf } from "./rules.js";

const SEVERITY_RANK = { error: 3, warning: 2, info: 1 };

function positive(value, name, fallback) {
  const number = value === undefined ? fallback : Number(value);
  if (!Number.isInteger(number) || number < 1) throw new Error(`${name} must be a positive integer`);
  return number;
}

function objectLabel(object) {
  if (!object) return "unknown object";
  return [object.type, object.id, object.name].filter(Boolean).join(" ");
}

function countBy(items, key) {
  const counts = {};
  for (const item of items) {
    const value = key(item);
    counts[value] = (counts[value] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).sort(([a, x], [b, y]) => y - x || a.localeCompare(b)));
}

function distinctDegrees(model, internal) {
  const incoming = new Map();
  const outgoing = new Map();
  const loose = new Set(model.insights?.loose ?? []);
  for (const edge of model.edges) {
    if (!edge.to || edge.from === edge.to || loose.has(edge.kind)) continue;
    if (!internal.has(edge.from) || !internal.has(edge.to)) continue;
    if (!outgoing.has(edge.from)) outgoing.set(edge.from, new Set());
    if (!incoming.has(edge.to)) incoming.set(edge.to, new Set());
    outgoing.get(edge.from).add(edge.to);
    incoming.get(edge.to).add(edge.from);
  }
  return { incoming, outgoing };
}

function finding(severity, rule, message, details = {}) {
  return { severity, rule, message, ...details };
}

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * An app that uses another without naming it in the `dependencies` of its
 * app.json: the AL compiler does not build it. One finding per pair of apps,
 * on the first place that uses the other app.
 * @param levels what depends on what (projectLevels of src/project.js)
 */
function undeclaredDependencies(levels, model, severity) {
  if (!levels?.app || severity === "off") return [];
  const apps = new Map(levels.app.nodes.map((node) => [node.id, node]));
  const manifests = new Map((model.apps ?? []).map((app) => [appKey(app), app.path]));
  const findings = [];
  for (const edge of levels.app.edges.filter(({ dependency }) => dependency === "undeclared")) {
    const [from, to] = [apps.get(edge.source), apps.get(edge.target)];
    if (!from || !to || from.origin !== "workspace") continue;
    const uses = levels.object.edges.filter(({ sourceApp, targetApp, dependency }) =>
      sourceApp === edge.source && targetApp === edge.target && dependency === "undeclared");
    const evidence = uses.flatMap(({ evidence: items }) => items ?? []).find(({ file, line }) => file && line !== undefined);
    const objects = [...new Set(uses.map(({ source }) => levels.object.nodes.find(({ id }) => id === source)?.label).filter(Boolean))].sort();
    findings.push(finding(severity, "undeclared-app-dependency",
      `${from.label} uses ${to.label} (${plural(edge.weight ?? edge.objectEdges, "relation")}) without naming it in the dependencies of its app.json`, {
        fix: `Add ${to.label} to "dependencies" in ${manifests.get(edge.source) ?? `the app.json of ${from.label}`}, or remove the use.`,
        app: from.label,
        dependency: to.label,
        objects,
        manifest: manifests.get(edge.source),
        ...(evidence ? { file: evidence.file, line: evidence.line } : {})
      }));
  }
  return findings;
}

/**
 * What the user guides do not cover yet (opt-in, `check.documentation`):
 * a page a user opens that no guide shows, and a UI test without a
 * [SCENARIO]. The guides come from src/guides.js.
 */
function documentationFindings(guides, model, severity) {
  if (!guides || severity === "off") return [];
  const byKey = new Map(model.objects.map((object) => [object.key, object]));
  return [
    ...guides.uncovered.map((key) => {
      const page = byKey.get(key);
      return finding(severity, "page-without-guide", `${objectLabel(page)} is shown in no user guide`, {
        fix: `Write a UI test that opens ${page?.name ?? "the page"}, with a // [SCENARIO] comment, in ${guides.path}.`,
        object: objectLabel(page),
        ...(page?.file ? { file: page.file, line: page.location?.line } : {})
      });
    }),
    ...guides.undocumented.map(({ file, line, procedure }) => finding(severity, "undocumented-ui-test",
      `The UI test ${procedure} has no documentation`, {
        fix: `Add // [SCENARIO] with what the user achieves, and [WHEN] and [THEN] for the steps (bca docs tag drafts them).`,
        file,
        line
      }))
  ];
}

/**
 * A table of the project that no permission set permits: no user can read or
 * write its data. Only where the project has permission sets of its own, and
 * not for a temporary table, which needs none.
 */
function unpermittedTables(model, objects, severity) {
  if (severity === "off" || !objects.some(({ type }) => type === "permissionset")) return [];
  // A permission set that permits by a wildcard (tabledata *) permits every table.
  if (model.edges.some(({ kind, wildcard }) => kind === "permits" && wildcard)) return [];
  const permitted = new Set(model.edges.filter(({ kind, to }) => kind === "permits" && to).map(({ to }) => to));
  return objects
    .filter((object) => object.type === "table" && !permitted.has(object.key) && String(object.metadata?.tableType ?? "").toLowerCase() !== "temporary")
    .map((object) => finding(SEVERITIES.includes(severity) ? severity : "info", "table-without-permission",
      `${objectLabel(object)} is in no permission set`, {
        object: objectLabel(object),
        fix: "Add tabledata permissions for the table to a permission set of the app.",
        ...(object.file && !String(object.file).includes("#") ? { file: object.file } : {}),
        ...(object.location?.line ? { line: object.location.line } : {})
      }));
}

/** How much of each app is documented, by app; an app that tests others is not one to document. */
function documentationByApp(objects, guides) {
  const apps = new Map();
  for (const object of objects) (apps.get(appKey(object.app)) ?? apps.set(appKey(object.app), []).get(appKey(object.app))).push(object);
  return [...apps.values()].map((own) => ({ app: own[0].app?.name ?? "(no app.json)", own })).filter(({ app, own }) => !isTestApp(app, own))
    .sort((a, b) => a.app.localeCompare(b.app))
    .map(({ app, own }) => {
      const { missing: _missing, ...shares } = documentationCoverage(own, guides);
      return { app, ...shares };
    });
}

/**
 * Builds a health report for the model of a project (src/project.js).
 * Thresholds come from CLI options or the `check` section of .bca.json.
 * @param context { levels, guides }: what depends on what, for the rules
 *   about apps; the guides of src/guides.js, for `check.documentation`
 */
export function assessHealth(model, settings = {}, { levels, guides } = {}) {
  const failOn = settings.failOn ?? "error";
  if (!FAIL_LEVELS.includes(failOn)) throw new Error(`fail-on must be one of: ${FAIL_LEVELS.join(", ")}`);
  const maxFanIn = positive(settings.maxFanIn, "max-fan-in", 25);
  const maxFanOut = positive(settings.maxFanOut, "max-fan-out", 25);
  const cycleSeverity = settings.cycles ?? "warning";
  if (![...SEVERITIES, "off"].includes(cycleSeverity)) {
    throw new Error(`check.cycles must be one of: ${[...SEVERITIES, "off"].join(", ")}`);
  }
  const documentationSeverity = settings.documentation ?? "off";
  if (![...SEVERITIES, "off"].includes(documentationSeverity)) {
    throw new Error(`check.documentation must be one of: ${[...SEVERITIES, "off"].join(", ")}`);
  }
  const undeclaredSeverity = settings.undeclaredDependencies ?? "warning";
  if (![...SEVERITIES, "off"].includes(undeclaredSeverity)) {
    throw new Error(`check.undeclaredDependencies must be one of: ${[...SEVERITIES, "off"].join(", ")}`);
  }

  const objects = model.objects.filter(({ externalSymbol, boundaryCategory }) => !externalSymbol && !boundaryCategory);
  const byKey = new Map(model.objects.map((object) => [object.key, object]));
  const internal = new Set(objects.map(({ key }) => key));
  const findings = [];

  // Info diagnostics are noise in a health report.
  for (const diagnostic of model.diagnostics.filter(({ severity }) => severity !== "info")) {
    findings.push(finding(diagnostic.severity === "error" ? "error" : "warning", diagnostic.code,
      diagnostic.message, Object.fromEntries(Object.entries({
        file: diagnostic.file,
        line: diagnostic.line,
        column: diagnostic.column,
        endLine: diagnostic.endLine,
        endColumn: diagnostic.endColumn
      }).filter(([, value]) => value !== undefined))));
  }

  // The most objects a dependency cycle names in its message.
  const LONGEST_NAMED = 8;
  if (cycleSeverity !== "off") {
    (model.insights?.cycles ?? []).forEach((cycle, at) => {
      const names = cycle.map((key) => objectLabel(byKey.get(key)));
      // A circle of a few objects is named whole. A knot of many is counted, by what its objects are,
      // and named by its shortest circle: where to cut first.
      const circle = model.insights.cycleCircles?.[at] ?? cycle;
      // A circle of very many objects names where it starts and how many follow: the finding has every one (objects, circle).
      const label = (key) => objectLabel(byKey.get(key));
      const ring = circle.length > LONGEST_NAMED
        ? `${circle.slice(0, LONGEST_NAMED - 2).map(label).join(" -> ")} -> ... (${circle.length - LONGEST_NAMED + 2} more) -> ${label(circle[0])}`
        : [...circle, circle[0]].map(label).join(" -> ");
      const types = new Map();
      for (const key of cycle) types.set(byKey.get(key)?.type ?? "object", (types.get(byKey.get(key)?.type ?? "object") ?? 0) + 1);
      const counted = [...types].sort(([a], [b]) => a.localeCompare(b)).map(([type, count]) => `${count} ${count === 1 ? type : type.endsWith("y") ? `${type.slice(0, -1)}ies` : `${type}s`}`).join(", ");
      findings.push(finding(cycleSeverity, "dependency-cycle",
        circle.length === cycle.length ? `Dependency cycle: ${ring}` : `Dependency cycle of ${cycle.length} objects (${counted}): each depends on every other, directly or through others. The shortest circle: ${ring}`, {
          objects: names,
          circle: circle.map((key) => objectLabel(byKey.get(key))),
          keys: cycle,
          fix: "Cut one relation of the circle: move what both sides need into an object of its own, or let one side raise an event the other subscribes to."
        }));
    });
  }

  const { incoming, outgoing } = distinctDegrees(model, internal);
  for (const [key, sources] of incoming) {
    if (sources.size > maxFanIn) {
      findings.push(finding("warning", "high-fan-in",
        `${objectLabel(byKey.get(key))} is used by ${sources.size} objects (limit ${maxFanIn})`, { object: objectLabel(byKey.get(key)) }));
    }
  }
  for (const [key, targets] of outgoing) {
    if (targets.size > maxFanOut) {
      findings.push(finding("warning", "high-fan-out",
        `${objectLabel(byKey.get(key))} depends on ${targets.size} objects (limit ${maxFanOut})`, { object: objectLabel(byKey.get(key)) }));
    }
  }

  const orphans = (model.insights?.orphans ?? []).filter((key) => internal.has(key)).map((key) => objectLabel(byKey.get(key)));
  if (orphans.length) {
    findings.push(finding("info", "orphan-objects",
      `${orphans.length} object(s) without relationships: ${orphans.slice(0, 5).join(", ")}${orphans.length > 5 ? ", ..." : ""}`,
      { objects: orphans }));
  }
  const unresolved = model.edges.filter(({ to, wildcard }) => !to && !wildcard);
  if (unresolved.length) {
    const targets = [...new Set(unresolved.map(({ unresolved: target }) =>
      target ? `${target.type ?? "object"} ${target.name}` : "unknown"))].sort();
    findings.push(finding("info", "unresolved-references",
      `${unresolved.length} reference(s) to ${targets.length} external or unresolved target(s); add .alpackages symbols to resolve them`,
      { targets }));
  }

  findings.push(...undeclaredDependencies(levels, model, undeclaredSeverity));
  // The two rules about the user guides: check.documentation sets both, check.severities each.
  for (const rule of ["page-without-guide", "undocumented-ui-test"]) {
    const severity = severityOf(rule, settings);
    findings.push(...documentationFindings(guides, model, severity).filter((item) => item.rule === rule));
  }
  findings.push(...analyzeContractFallbacks(model, settings.contractExpectations));
  const contextResponsibilities = analyzeContextResponsibilities(model, settings.contexts);
  findings.push(...contextResponsibilities.findings);
  // Documentation of the public API (what the AL analyzers do not check).
  findings.push(...qualityFindings(objects, settings));
  findings.push(...unpermittedTables(model, objects, severityOf("table-without-permission", settings)));

  // check.severities sets any rule: off takes its findings away, a level gives them that severity.
  for (let at = findings.length - 1; at >= 0; at--) {
    const level = severityOf(findings[at].rule, settings);
    if (level === "off") findings.splice(at, 1);
    else if (SEVERITIES.includes(level)) findings[at] = { ...findings[at], severity: level };
  }

  findings.sort((left, right) =>
    SEVERITY_RANK[right.severity] - SEVERITY_RANK[left.severity] ||
    left.rule.localeCompare(right.rule) ||
    left.message.localeCompare(right.message)
  );
  const counts = { error: 0, warning: 0, info: 0 };
  for (const item of findings) counts[item.severity]++;
  const threshold = SEVERITY_RANK[failOn] ?? Infinity;
  const failing = findings.filter(({ severity }) => SEVERITY_RANK[severity] >= threshold);
  const hubs = objects
    .map((object) => ({
      object: objectLabel(object),
      incoming: incoming.get(object.key)?.size ?? 0,
      outgoing: outgoing.get(object.key)?.size ?? 0
    }))
    .map((item) => ({ ...item, total: item.incoming + item.outgoing }))
    .filter(({ total }) => total > 0)
    .sort((left, right) => right.total - left.total || left.object.localeCompare(right.object))
    .slice(0, 10);

  return {
    schemaVersion: 1,
    passed: failing.length === 0,
    failOn,
    thresholds: { maxFanIn, maxFanOut, cycles: cycleSeverity, undeclaredDependencies: undeclaredSeverity, documentation: documentationSeverity },
    summary: {
      apps: (model.apps ?? []).map(({ name, publisher, version }) => ({ name, publisher, version })),
      files: model.files,
      objects: objects.length,
      relationships: model.edges.length,
      unresolved: unresolved.length,
      cycles: model.insights?.cycles?.length ?? 0,
      objectsByType: countBy(objects, ({ type }) => type),
      relationshipsByKind: countBy(model.edges, ({ kind }) => kind)
    },
    counts,
    hubs,
    documentation: documentationByApp(objects, guides),
    findings,
    // Every rule with its severity, its threshold, and its findings: what Setup shows.
    rules: rulesOf(settings, findings),
    ...(settings.contexts !== undefined ? { contextResponsibilities } : {})
  };
}

function list(counts) {
  return Object.entries(counts).map(([name, count]) => `${name} ${count}`).join(", ") || "none";
}

function appLine(summary) {
  return summary.apps.map(({ name, version }) => version ? `${name} ${version}` : name).join(", ") || "AL project";
}

const MAX_DISPLAY_EVIDENCE = 5;

function evidenceLocation(item) {
  return item.file ? `${item.file}${item.line ? `:${item.line}` : ""}` : undefined;
}

function evidenceDescription(item) {
  const details = [item.kind, item.operation, item.member].filter(Boolean);
  return details.length ? `${details.join(" ")} (${evidenceLocation(item) ?? "location unavailable"})` : evidenceLocation(item);
}

function primaryEvidenceOf(item) {
  return item.primaryEvidence ?? item.evidence?.find(({ file, line }) => file && line !== undefined);
}

function sameEvidence(left, right) {
  return left === right || Boolean(left && right &&
    left.file === right.file && left.line === right.line &&
    left.kind === right.kind && left.operation === right.operation && left.member === right.member);
}

function supportingEvidence(item) {
  const primary = primaryEvidenceOf(item);
  const evidence = item.evidence ?? [];
  const primaryIndex = evidence.findIndex((item) => sameEvidence(item, primary));
  return evidence.filter((_, index) => index !== primaryIndex);
}

function evidenceSummary(item, { markdown = false } = {}) {
  const primary = primaryEvidenceOf(item);
  const support = supportingEvidence(item);
  const shown = support.slice(0, Math.max(0, MAX_DISPLAY_EVIDENCE - (primary ? 1 : 0)));
  const omitted = Math.max(0, support.length - shown.length);
  const label = (value) => markdown ? `\`${escapeCell(value)}\`` : value;
  return [
    ...(primary && evidenceLocation(primary) ? [`Primary location: ${label(evidenceLocation(primary))}`] : []),
    ...(shown.length ? [`Supporting locations: ${shown.map(evidenceDescription).filter(Boolean).map(label).join(", ")}`] : []),
    ...(omitted ? [`${omitted} additional evidence item(s) omitted`] : []),
    ...(item.limitations?.length
      ? [`Limitations: ${markdown ? escapeCell(item.limitations.join("; ")) : item.limitations.join("; ")}`]
      : [])
  ];
}

export function healthResultLine(report) {
  const { counts } = report;
  return `Result: ${report.passed ? "PASSED" : "FAILED"} - ${counts.error} error(s), ${counts.warning} warning(s), ${counts.info} info (fail on: ${report.failOn})`;
}

/**
 * The report as text. Every finding is a line with its rule, and a hint many findings share is
 * said once below them.
 * @param sources [[name, value]]: what the check read, named above the numbers
 */
export function formatHealthText(report, { limit = 50, sources = [] } = {}) {
  const { summary } = report;
  const labels = { error: "ERROR", warning: "WARN ", info: "INFO " };
  const wide = Math.max(14, ...sources.map(([name]) => name.length + 2));
  const lines = [
    `BC Atlas health check - ${appLine(summary)}`,
    "",
    ...(sources.length ? ["Read from", ...sources.map(([name, value]) => `  ${name.padEnd(wide)} ${value}`), ""] : []),
    `  Files          ${summary.files}`,
    `  Objects        ${summary.objects} (${list(summary.objectsByType)})`,
    `  Relationships  ${summary.relationships} (${list(summary.relationshipsByKind)})`,
    `  Unresolved     ${summary.unresolved}`,
    `  Cycles         ${summary.cycles}`,
    ""
  ];
  const documented = report.documentation ?? [];
  if (documented.length) {
    const longest = Math.max(...documented.map(({ app }) => app.length));
    lines.push("Documented in the source");
    for (const { app, objects, procedures, pages } of documented) {
      lines.push(`  ${app.padEnd(longest)}  ${[["objects", objects], ["public procedures", procedures], ["pages with a guide", pages]].filter(([, share]) => share?.total).map(([name, share]) => `${name} ${shareText(share)}`).join(", ") || "nothing to document"}`);
    }
    lines.push("");
  }
  if (report.hubs.length) {
    lines.push("Most connected objects");
    for (const hub of report.hubs.slice(0, 5)) {
      lines.push(`  ${hub.object.padEnd(48)} in ${String(hub.incoming).padStart(3)}  out ${String(hub.outgoing).padStart(3)}`);
    }
    lines.push("");
  }
  lines.push(report.findings.length ? "Findings" : "Findings: none");
  const shown = report.findings.slice(0, limit);
  const rules = Math.max(0, ...shown.map(({ rule }) => rule.length));
  shown.forEach((item, at) => {
    const location = item.file ? ` (${item.file}${item.line ? `:${item.line}` : ""})` : "";
    const metadata = item.basis
      ? ` [basis: ${item.basis}]`
      : "";
    lines.push(`  ${labels[item.severity]}  ${item.rule.padEnd(rules)}  ${item.message}${location}${metadata}`);
    for (const detail of evidenceSummary(item)) lines.push(`      ${detail}`);
    // The hint of a rule is said once, below the last finding it belongs to.
    const hint = item.fix ?? item.help;
    const same = (other) => other && other.rule === item.rule && other.severity === item.severity && (other.fix ?? other.help) === hint;
    if (hint && !same(shown[at + 1])) {
      let count = 1;
      while (same(shown[at - count])) count++;
      lines.push(`      ${count > 1 ? `These ${count}: ` : ""}${hint}`);
    }
  });
  if (report.findings.length > limit) {
    lines.push(`  ... ${report.findings.length - limit} more; --format markdown lists them all`);
  }
  lines.push("", healthResultLine(report));
  return `${lines.join("\n")}\n`;
}

function escapeCell(value) {
  return String(value ?? "").replaceAll("|", "\\|").replace(/\r?\n/gu, " ");
}

export function formatHealthMarkdown(report, { heading = "## Architecture health", limit = 100 } = {}) {
  const { summary, counts } = report;
  const icon = { error: "Error", warning: "Warning", info: "Info" };
  const lines = [
    heading,
    "",
    `**${report.passed ? "Passed" : "Failed"}** - ${counts.error} error(s), ${counts.warning} warning(s), ${counts.info} info. Fails on: \`${report.failOn}\`.`,
    "",
    "| Metric | Value |",
    "| --- | --- |",
    `| Apps | ${escapeCell(appLine(summary))} |`,
    `| Files | ${summary.files} |`,
    `| Objects | ${summary.objects} |`,
    `| Relationships | ${summary.relationships} |`,
    `| Unresolved references | ${summary.unresolved} |`,
    `| Dependency cycles | ${summary.cycles} |`,
    ""
  ];
  if (Object.keys(summary.objectsByType).length) {
    lines.push("| Object type | Count |", "| --- | --- |");
    for (const [type, count] of Object.entries(summary.objectsByType)) lines.push(`| ${type} | ${count} |`);
    lines.push("");
  }
  const documented = report.documentation ?? [];
  if (documented.length) {
    const pages = documented.some((app) => app.pages);
    lines.push(`| Documented in the source | Objects | Public procedures |${pages ? " Pages with a guide |" : ""}`, `| --- | --- | --- |${pages ? " --- |" : ""}`);
    for (const row of documented) lines.push(`| ${escapeCell(row.app)} | ${shareText(row.objects)} | ${shareText(row.procedures)} |${pages ? ` ${shareText(row.pages)} |` : ""}`);
    lines.push("");
  }
  if (report.hubs.length) {
    lines.push("**Most connected objects**", "", "| Object | Used by | Depends on |", "| --- | --- | --- |");
    for (const hub of report.hubs) lines.push(`| ${escapeCell(hub.object)} | ${hub.incoming} | ${hub.outgoing} |`);
    lines.push("");
  }
  if (report.findings.length) {
    lines.push("| Severity | Rule | Finding | Evidence |", "| --- | --- | --- | --- |");
    for (const item of report.findings.slice(0, limit)) {
      const location = item.file ? ` (\`${escapeCell(`${item.file}${item.line ? `:${item.line}` : ""}`)}\`)` : "";
      const metadata = item.basis
        ? `<br>Basis: \`${item.basis}\``
        : "";
      const evidence = evidenceSummary(item, { markdown: true }).join("<br>");
      lines.push(`| ${icon[item.severity]} | \`${item.rule}\` | ${escapeCell(item.message)}${location}${metadata} | ${evidence} |`);
    }
    if (report.findings.length > limit) lines.push(`| | | ${report.findings.length - limit} more finding(s) | |`);
    lines.push("");
  } else {
    lines.push("No findings.", "");
  }
  return `${lines.join("\n")}`;
}
