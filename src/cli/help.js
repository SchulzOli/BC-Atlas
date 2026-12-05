import { FEATURE_AREAS } from "../capabilities.js";

const DOCS_URL = "https://github.com/SchulzOli/BC-Atlas/tree/main/docs";

function columns(rows, indent = 2, gap = 2) {
  const width = Math.max(...rows.map(([left]) => left.length));
  return rows.map(([left, right]) =>
    right ? `${" ".repeat(indent)}${left.padEnd(width + gap)}${right}` : `${" ".repeat(indent)}${left}`
  );
}

const OVERVIEW_WIDTH = 16;

function aligned(rows) {
  return rows.map(([left, right]) => `  ${left.padEnd(OVERVIEW_WIDTH)}${right}`);
}

function commandName(definition) {
  return definition.argv.slice(1).filter((token) => !/^[<[]/u.test(token)).join(" ");
}

function visibleCommands(capabilities) {
  return capabilities.commands.filter(({ variantOf }) => !variantOf);
}

function topLevelName(definition) {
  return definition.id.split(".")[0];
}

// One-line summaries for the overview; the full purpose is in each command's help.
const SHORT = {
  view: "The map without a window: any part of it, a story, or an object as text, CSV, Markdown, SVG, or PNG",
  check: "Gate CI on health: cycles, forbidden dependencies, hot spots, diagnostics",
  docs: "Write the documentation from the code and the UI tests, in sync with the source (--check, --list, docs tag)",
  export: "Write the view as one offline HTML file to share",
  init: "Write the first .bca.json of a project, or rewrite an older one",
  mcp: "Start the Model Context Protocol server for AI agents"
};

export function overviewHelp(capabilities) {
  const lines = [
    `BC Atlas ${capabilities.version} - the architecture of Business Central AL, shown, checked, and documented`,
    "",
    "Usage",
    "  bca <command> [app-root] [options]",
    "  In VS Code, the BC Atlas extension shows all of it in the editor.",
    "",
    "Start here, in the folder of your repository (one app or many)",
    ...[
      ["bca view", "what there is to see, in the terminal: the levels, viewpoints, statuses, and stories of the map"],
      ["bca check", "the health of the code: fails on a finding (a step for a pipeline)"],
      ["bca docs", "write the documentation: how it works, down to each procedure, and the user guides from the UI tests"],
      ["bca docs --check", "fail when that documentation is not in sync with the source (a step for a pipeline)"],
      ["bca export", "the view as one file to open in a browser: it opens on how it works"]
    ].map(([command, does]) => `  ${command.padEnd(31)}${does}`),
    ""
  ];
  for (const area of FEATURE_AREAS) {
    const seen = new Set();
    const rows = [];
    for (const definition of visibleCommands(capabilities).filter((item) => item.area === area.id)) {
      const name = topLevelName(definition);
      if (seen.has(name)) continue;
      seen.add(name);
      rows.push([name, SHORT[name] ?? definition.purpose.replace(/\.$/u, "")]);
    }
    lines.push(area.title, ...aligned(rows), "");
  }
  lines.push(
    "Common options",
    ...aligned([
      ["-h, --help", "Show help for any command"],
      ["-V, --version", "Show the installed version"]
    ]),
    "",
    "Next steps",
    "  bca check ./app            health gate for an AL project",
    "  bca help <command>         show options and examples for one command",
    "",
    `Documentation: ${DOCS_URL}`
  );
  return `${lines.join("\n")}\n`;
}

const MAX_INLINE_ENUM = 24;

function longEnum(option) {
  return option.enum && option.enum.join("|").length > MAX_INLINE_ENUM;
}

function optionLabel(option) {
  const names = option.short ? `${option.short}, ${option.cli}` : `    ${option.cli}`;
  if (option.type === "boolean") return names;
  const value = longEnum(option)
    ? option.cli.slice(2).split("-").at(-1)
    : option.enum?.join("|") ?? option.const ?? option.value ?? "value";
  return `${names} <${value}>`;
}

function optionDescription(option) {
  const notes = [];
  if (longEnum(option)) notes.push(`one of: ${option.enum.join(", ")}`);
  if (option.required) notes.push("required");
  if (option.repeatable) notes.push("repeatable");
  if (option.default !== undefined) notes.push(`default: ${option.default}`);
  return notes.length ? `${option.description} (${notes.join("; ")})` : option.description;
}

export function commandHelp(definition) {
  const usage = [`  ${definition.argv.join(" ")} [options]`, ...(definition.aliases ?? []).map((alias) => `  ${alias} [options]`)];
  const lines = [`bca ${commandName(definition)} - ${definition.purpose}`, "", "Usage", ...usage, ""];
  const groups = new Map();
  for (const option of Object.values(definition.options)) {
    const group = option.group ?? "Options";
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push([optionLabel(option), optionDescription(option)]);
  }
  groups.set("General", [...(groups.get("General") ?? []), ["-h, --help", "Show this help."]]);
  const width = Math.max(...[...groups.values()].flat().map(([label]) => label.length));
  for (const [group, rows] of groups) {
    lines.push(group === "Options" ? "Options" : group);
    for (const [label, description] of rows) lines.push(`  ${label.padEnd(width + 2)}${description}`);
    lines.push("");
  }
  if (definition.rules.length) lines.push("Rules", ...definition.rules.map((rule) => `  - ${rule}`), "");
  if (definition.examples.length) lines.push("Examples", ...definition.examples.map((example) => `  ${example}`), "");
  return lines.join("\n");
}
