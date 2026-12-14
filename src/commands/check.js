import { readFileSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { loadProject, projectLevels } from "../project.js";
import { CheckFailedError } from "../cli/errors.js";
import { displayPath } from "../output.js";
import { assessHealth, formatHealthMarkdown, formatHealthText, healthResultLine } from "../health.js";
import { renderSarif } from "../sarif.js";
import { linkGuides, loadGuideCorpus } from "../guides.js";
import { feeds } from "../config.js";
import { earlier, findingKey } from "../against.js";
import { rulesOf, severityOf } from "../rules.js";
import { commonSources } from "../app/atlas.js";

/**
 * Reads a project and assesses its health.
 * @returns { loaded, levels, report }: what src/project.js read, what depends on what, and the health report
 */
export async function runHealthCheck(input, values = {}, context = {}) {
  // Strict mode becomes a fail threshold so the report is still produced.
  const loaded = await loadProject(input, { ...values, task: values.task ?? "check", strict: false }, context);
  const settings = { ...(loaded.options.check ?? {}) };
  if (values.strict) settings.failOn = "warning";
  for (const name of ["failOn", "maxFanIn", "maxFanOut"]) {
    if (values[name] !== undefined) settings[name] = values[name];
  }
  const levels = projectLevels(loaded);
  // The guides are read only for the rule that needs them: reading the UI tests costs a parse of their own.
  let guides;
  const asksGuides = ["page-without-guide", "undocumented-ui-test"].some((rule) => severityOf(rule, settings) !== "off");
  if (asksGuides && feeds(loaded.options.sources?.uiTests, "check")) {
    const found = await (context.guideCorpus ?? loadGuideCorpus)(loaded.options);
    guides = linkGuides(loaded.model, found, loaded.options);
  }
  const report = assessHealth(loaded.model, settings, { levels, guides });
  // What the check read, for the head of the report.
  report.sources = [
    ...commonSources({ model: loaded.model, context: loaded.context ?? { projectRoot: loaded.options.projectRoot } }),
    ...(guides ? [["AL UI tests", "read for the rules about the user guides"]] : [])
  ];
  // Against another Git state, only what is new counts: a finding that was there before is left out.
  const source = loaded.options.sources?.git;
  const against = context.all ? undefined : values.against ?? (feeds(source, "check") ? source?.against : undefined);
  if (!against) return { loaded, levels, report };
  const config = loaded.context?.config?.path;
  const { against: _against, projectRoot, ...rest } = values;
  const state = await earlier(input, loaded.options.projectRoot, against, async (was, root) => {
    const before = await runHealthCheck(was, { ...rest, ...(projectRoot ? { projectRoot: root } : {}), ...(config ? { config } : {}) }, { all: true });
    return new Set(before.report.findings.map(findingKey));
  });
  const findings = report.findings.filter((finding) => !state.base?.has(findingKey(finding)));
  const counts = { error: 0, warning: 0, info: 0 };
  for (const finding of findings) counts[finding.severity]++;
  const rank = { error: 3, warning: 2, info: 1 };
  return {
    loaded,
    levels,
    report: {
      ...report,
      passed: !findings.some(({ severity }) => rank[severity] >= (rank[report.failOn] ?? Infinity)),
      counts,
      findings,
      rules: rulesOf(settings, findings),
      sources: [...report.sources, ["Git", `only what is new against ${against} (${state.commit.slice(0, 8)})`]],
      against: { ref: against, commit: state.commit.slice(0, 8), known: report.findings.length - findings.length }
    }
  };
}

const VERSION = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).version;

function renderHealth(report, format, { root, fallbackFile } = {}) {
  if (format === "sarif") return renderSarif(report, { root, fallbackFile, version: VERSION });
  if (format === "markdown") return formatHealthMarkdown(report, { heading: "# Architecture health" });
  return formatHealthText(report, { sources: report.sources });
}

export async function checkCommand(input, values) {
  const { report, loaded } = await runHealthCheck(input, values);
  const { model, options } = loaded;
  const content = renderHealth(report, values.format ?? "text", {
    root: options.projectRoot,
    fallbackFile: model.apps?.[0]?.path ?? "app.json"
  });
  if (values.output) {
    const output = path.resolve(values.output);
    await fs.mkdir(path.dirname(output), { recursive: true });
    await fs.writeFile(output, content);
    console.error(healthResultLine(report));
    console.error(`Wrote ${displayPath(output)}`);
  } else {
    process.stdout.write(content);
  }
  if (report.against) console.error(`Compared with ${report.against.ref} (${report.against.commit}): ${report.against.known} finding(s) that were there before are left out.`);
  if (!report.passed) throw new CheckFailedError("health check failed");
}
