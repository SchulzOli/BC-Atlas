// Single source of truth for every BC Atlas command. The CLI parser, the
// built-in help, and the generated documentation are all derived from this
// catalog. BC Atlas has four tasks, with the same names on every surface
// (CLI, MCP server, VS Code): view, check, docs, export.

export const SEVERITIES = Object.freeze(["error", "warning", "info"]);
export const FAIL_LEVELS = Object.freeze(["error", "warning", "info", "never"]);
// What the map shows (the three switches of src/app/atlas.js), its forms, and what `bca view` writes.
export const VIEW_LEVELS = Object.freeze(["landscape", "apps", "modules", "objects", "procedures"]);
export const VIEW_VIEWPOINTS = Object.freeze(["layered", "information", "cooperation", "structure", "usage", "process", "motivation", "implementation", "migration", "organization"]);
/** The metrics of the glossary a channel of the map can show: the size of a node, the tint of a group, a ring. */
export const VIEW_METRICS = Object.freeze(["relations", "usedBy", "uses", "instability", "cohesion", "propagation", "lines", "complexity", "commits", "objects", "findings"]);
export const VIEW_GROUPS = Object.freeze(["namespace", "app", "kind", "element", "layer", "aspect", "cycle", "community", "feature", "journey", "role", "page", "file", "none"]);
/** The columns a list is sorted by: its own, the chosen ones, those of user guides, and those of the list of relations. */
export const VIEW_SORTS = Object.freeze(["name", "kind", "element", "status", "in", "out", "findings", "usedBy", "uses", "instability", "cohesion", "propagation", "reads", "writes", "calls", "raises",
  "visibility", "guides", "file", "id", "changed", "role", "pages", "requires", "next", "reach", "test", "from", "relation", "relationship", "to", "sites"]);
/** The columns a list takes on top of its own. */
export const VIEW_COLUMNS = Object.freeze(["visibility", "guides", "file", "id", "instability", "changed"]);
export const VIEW_STATUSES = Object.freeze(["health", "changes", "guides", "permissions", "coupling", "cohesion", "propagation", "visibility"]);
export const VIEW_FORMS = Object.freeze(["2d", "diagram", "3d", "list"]);
export const VIEW_FORMATS = Object.freeze(["text", "md", "csv", "svg", "png", "link"]);
/** The four tasks, and the command of each. */
export const TASKS = Object.freeze(["view", "check", "docs", "export"]);

export const FEATURE_AREAS = Object.freeze([
  { id: "view", title: "Understand", summary: "See how the system works: the map of apps, namespaces, and objects, and any part of it from the terminal." },
  { id: "check", title: "Check", summary: "Gate CI on the health of the code: cycles, forbidden dependencies, hot spots, and diagnostics." },
  { id: "docs", title: "Document", summary: "Write the documentation from the code and the UI tests, and keep it in sync with the source." },
  { id: "export", title: "Share", summary: "Write the view as one file to hand on." },
  { id: "setup", title: "Set up", summary: "Create the settings of a project, and connect BC Atlas to AI agents." }
]);

const string = (description, extra = {}) => ({ type: "string", description, ...extra });
const flag = (description, extra = {}) => ({ type: "boolean", description, ...extra });

const OUTPUT = "Output";
const SELECTION = "View selection";
const FILTER = "Filter";
const FILTERS = "Filters";
const RENDERING = "Rendering";
const GENERAL = "General";

const projectOptions = {
  projectRoot: string("Analyze this app or workspace root; the positional path becomes the focus.", {
    group: GENERAL,
    value: "path"
  }),
  config: string("Configuration file (default: <app-root>/.bca.json).", { group: GENERAL, value: "path" }),
  against: string("Compare the working copy with this branch, tag, or commit of Git: the map marks what is new, changed, removed, and affected (--status changes), and the check reports only findings that were not there before. Default: sources.git.against in .bca.json.", { group: GENERAL, value: "ref" }),
  strict: flag("Fail when analysis produces warning or error diagnostics.", { group: GENERAL })
};

const filterOptions = {
  namespace: string("Namespace glob.", { group: FILTERS, repeatable: true, value: "glob" }),
  type: string("Comma-separated AL object types.", { group: FILTERS, repeatable: true, value: "types" }),
  include: string("File or object glob to include.", { group: FILTERS, repeatable: true, value: "glob" }),
  exclude: string("File or object glob to exclude.", { group: FILTERS, repeatable: true, value: "glob" })
};

const pathsOption = string("Only analyze AL files in this folder or matching this glob, relative to the project root.", {
  group: FILTERS,
  repeatable: true,
  value: "path"
});

const exportOptions = {
  format: string("What to write: html (the view as one offline file), or archimate (the model as an ArchiMate Model Exchange File of the Open Group, for an ArchiMate tool). Without it, what the name of --output says: .xml is archimate.", { group: OUTPUT, short: "f", enum: ["html", "archimate"], default: "html" }),
  output: string("Output file (default: bc-atlas.html, or bc-atlas.archimate.xml).", { group: OUTPUT, short: "o", value: "path" }),
  title: string("Title of the view.", { group: OUTPUT, value: "text" }),
  open: string("Where the file opens: a level, a viewpoint, or a status of the map (such as apps, information, or health), a story (such as journey-<name>), or a user guide by its document ID. A link to the file with its own address still wins.", { group: OUTPUT, value: "id" }),
  watch: flag("Write again whenever AL source, app.json, or .bca.json changes.", { group: OUTPUT }),
  debounce: string("Delay before writing again with --watch, in milliseconds.", { group: OUTPUT, value: "ms", default: "250" }),
  ...filterOptions,
  paths: pathsOption,
  ...projectOptions
};

const checkOptions = {
  failOn: string("Lowest severity that fails the check.", { group: GENERAL, enum: FAIL_LEVELS, default: "error" }),
  format: string("Report format; sarif for GitHub code scanning and Azure DevOps.", { group: OUTPUT, short: "f", enum: ["text", "markdown", "sarif"], default: "text" }),
  output: string("Write the report to a file instead of stdout.", { group: OUTPUT, short: "o", value: "path" }),
  maxFanIn: string("Warn when an object has more distinct dependents.", { group: GENERAL, value: "n", default: "25" }),
  maxFanOut: string("Warn when an object has more distinct dependencies.", { group: GENERAL, value: "n", default: "25" }),
  ...filterOptions,
  paths: pathsOption,
  ...projectOptions
};

const cliName = (name) => `--${name.replaceAll(/([a-z])([A-Z])/gu, "$1-$2").toLowerCase()}`;

function command(definition) {
  const { options = {}, rules = [], examples = [], ...rest } = definition;
  return {
    ...rest,
    options: Object.fromEntries(Object.entries(options).map(([name, option]) => {
      const { short, ...value } = option;
      return [name, {
        cli: cliName(name),
        ...(short ? { short: `-${short}` } : {}),
        ...value
      }];
    })),
    rules,
    examples
  };
}

/**
 * @param version BC Atlas version
 */
export function createCapabilities(version) {
  return {
    schemaVersion: 2,
    name: "bc-atlas",
    version,
    exitCodes: { success: 0, operation: 1, usage: 2 },
    conventions: {
      optionSyntax: "Use each option as a separate argv token. Repeat repeatable options.",
      paths: "Pass paths as single argv values; do not build a shell command string. An omitted [app-root] means the current directory.",
      mutations: "Use --dry-run first and pass --expected-hash when writing AL metadata.",
      sourceOfTruth: "AL source is authoritative; generated Markdown, HTML, and SVG are outputs.",
      tasks: "Four tasks with the same names on every surface: view, check, docs, export. The MCP tools are bc_atlas_<command>."
    },
    areas: FEATURE_AREAS,
    commands: [
      command({
        id: "check",
        area: "check",
        argv: ["bca", "check", "[app-root]"],
        purpose: "Assess the health of the code and fail CI on cycles, forbidden dependencies, or diagnostics.",
        options: checkOptions,
        output: { type: "sarif", when: "--format sarif" },
        rules: ["Exit code 1 means at least one finding reached --fail-on."],
        examples: [
          "bca check ./app",
          "bca check ./app --fail-on warning",
          "bca check ./app --format markdown -o health.md"
        ]
      }),
      command({
        id: "export",
        area: "export",
        argv: ["bca", "export", "[app-root]"],
        purpose: "Write the BC Atlas view as one offline HTML file to share: a toolbar and the graph, with every level, viewpoint, and status of the map, every finding, and every story. Or, with --format archimate, the model as an ArchiMate Model Exchange File that ArchiMate tools open.",
        options: exportOptions,
        output: { type: "file", pathOption: "output", default: "bc-atlas.html" },
        rules: [
          "A picture or a list of one part of the map, of a story, or of an object is what bca view writes."
        ],
        examples: [
          "bca export ./app -o atlas.html",
          "bca export ./app -o atlas.html --watch",
          "bca export ./app -o onboarding.html --open journey-inbound-warehouse-request",
          "bca export ./app --format archimate -o model.xml"
        ]
      }),
      command({
        id: "view",
        area: "view",
        argv: ["bca", "view", "[app-root]"],
        purpose: "The map without a window: any part of the one graph, a story, or an object as text, CSV, Markdown, SVG, or PNG. What the switches of the app do, from the terminal.",
        options: {
          level: string("How close: the landscape (how it works, in columns from the application interfaces to the data objects), the apps, the modules (namespaces), the objects, or the procedures of one object (with --inside). Without a level, a viewpoint, a status, or a story, the command lists what the project has.", { group: SELECTION, enum: VIEW_LEVELS, default: "landscape" }),
          viewpoint: string("Which elements and relationships, by the name of the ArchiMate viewpoint: layered (all of them), information (Information Structure: data objects and what uses them), cooperation (Application Cooperation: calls and events), structure (Application Structure: interfaces and what implements them), usage (Application Usage: pages, reports, and the user guides), process (Business Process Cooperation: the business roles, the user guides they perform in their order, and the pages that serve them), motivation (the rules of the check and the objects each has a finding on), organization (permission sets as business roles). It applies on every level.", { group: SELECTION, enum: VIEW_VIEWPOINTS, default: "layered" }),
          status: string("What the colors say, on every level and in every viewpoint: health (the worst finding of a node, with a ring), changes (what is new, changed, removed, and affected against --against), guides (what a user guide documents and reaches), permissions (what a permission set permits), coupling (stable or unstable, sized by relations), cohesion (how much the objects of a namespace or app have to do with each other), propagation (how far a change reaches), visibility (public, internal, local). Without it, what each node is.", { group: SELECTION, enum: VIEW_STATUSES }),
          inside: string("Go into a node: an object opens to its procedures, triggers, and events and what each does with other objects; an app or a namespace to its objects. A name, an ID, or a selector such as codeunit:50100.", { group: SELECTION, value: "node" }),
          focus: string("Only this node and what is near it (see --depth). A name, an ID, or a selector such as table:Customer.", { group: SELECTION, value: "node" }),
          depth: string("How many steps from the --focus node, or all: everything that can be reached.", { group: SELECTION, value: "n", default: "1" }),
          in: string("The scope: only these apps, namespaces, and objects, comma-separated. app:Contoso Core, namespace:Contoso.Core (with what is below it), table:Customer, or a name with * for any text; ! in front leaves it out.", { group: FILTER, repeatable: true, value: "selectors" }),
          only: string("Only these elements and relationships, comma-separated, by their ArchiMate name (DataObject, Triggering) or what AL calls them (table, calls); ! in front leaves it out.", { group: FILTER, repeatable: true, value: "names" }),
          state: string("Only nodes in one of these states, comma-separated: the worst finding (error, warning, info, none), the reach of the user guides (documented, reached, unreached), the permission (permitted, unpermitted), or a rule of the check by its name.", { group: FILTER, repeatable: true, value: "states" }),
          direction: string("Which side of the --focus node: both, in (only what leads to it), or out (only what it leads to).", { group: FILTER, enum: ["both", "in", "out"], default: "both" }),
          path: string("The shortest ways from the --focus node to this one, in place of what is near.", { group: FILTER, value: "node" }),
          dim: flag("What the filter leaves out steps back in a picture instead of going away.", { group: FILTER }),
          filter: string("A filter of .bca.json (filters) by its name; the options above add to it or change it.", { group: FILTER, value: "name" }),
          find: string("What Find does: in a picture, the nodes whose name, type, namespace, or ID match stand out; a list holds only them.", { group: SELECTION, value: "text" }),
          hide: string("Kinds of node to leave out, as the filter names them (codeunit, table, other apps, ...), comma-separated.", { group: SELECTION, repeatable: true, value: "kinds" }),
          off: string("Kinds of relation to leave out (uses, reads, permits, ...), comma-separated.", { group: SELECTION, repeatable: true, value: "kinds" }),
          check: flag("What Check does: a ring on every node with a finding in a picture; the findings with their fixes below each node in text.", { group: SELECTION }),
          story: string("A story instead of a part of the map: its steps with their texts. With --step, the nodes of that step, where the step shows them.", { group: "Stories", value: "id" }),
          step: string("One step of the --story, from 1: what stands out in it.", { group: "Stories", value: "n" }),
          stories: flag("Every story of the system as one document (text or md).", { group: "Stories" }),
          form: string("The form: a graph in a plane, boxes in layers in the direction of the relations, a graph in space, or a list (a table of the same nodes, grouped like the map; text formats only). Without it, the form the level reads best in: a diagram for the landscape and the apps, a plane for the rest.", { group: RENDERING, enum: VIEW_FORMS }),
          sort: string("The column a list (--form list) is sorted by: text from A to Z, numbers from the largest. Sorted by a number, the groups order themselves by it too. User guides also have role, pages, requires, next, reach, and test; the list of relations (--rows relations) has from, relation, relationship, to, and sites.", { group: RENDERING, enum: VIEW_SORTS, default: "name" }),
          columns: string("Columns a list (--form list) has on top of its own, comma-separated: visibility, guides, file, id, instability, changed.", { group: RENDERING, repeatable: true, value: "columns" }),
          size: string("Size the nodes by this metric.", { group: RENDERING, enum: VIEW_METRICS }),
          tint: string("Tint the area of each group by this metric and leave every node its color: an app and a namespace by their own number, any other group by the mean of its nodes. In a picture (svg, png).", { group: RENDERING, enum: VIEW_METRICS }),
          ring: string("A ring around each node, as wide as this metric says. In a picture; --check draws its own ring where a node has a finding.", { group: RENDERING, enum: VIEW_METRICS }),
          line: string("Draw each relation as thick as this says: sites, the places in the code it has. In a picture.", { group: RENDERING, enum: ["sites"] }),
          group: string("Hold the nodes together by this instead of what the level does: where they are (namespace, app), what they are (kind, element, layer, aspect), what their relations say (cycle: nodes that reach each other; community: nodes with more relations to each other than to the rest), or for user guides what they are about (feature, journey, role, page, file: the test file).", { group: RENDERING, enum: VIEW_GROUPS }),
          select: string("The selected node of a picture: it and its relations stand out.", { group: RENDERING, value: "node" }),
          theme: string("Colors of a picture.", { group: RENDERING, enum: ["light", "dark"], default: "light" }),
          width: string("Width of a picture in pixels.", { group: RENDERING, value: "px", default: "1440" }),
          height: string("Height of a picture in pixels.", { group: RENDERING, value: "px", default: "900" }),
          format: string("text (default), md, csv, svg, png, or link (the address of this view in the app). Inferred from the extension of --output.", { group: OUTPUT, short: "f", enum: VIEW_FORMATS }),
          rows: string("One row per node or per relation: for csv, and for a list in Markdown (--form list -f md), where relations lists from, relationship, and to. matrix (a list only) counts the relations aspect by aspect: who uses whom.", { group: OUTPUT, enum: ["nodes", "relations", "matrix"], default: "nodes" }),
          output: string("Write to this file instead of stdout (a PNG always needs it).", { group: OUTPUT, short: "o", value: "path" }),
          projectRoot: projectOptions.projectRoot,
          against: projectOptions.against,
          config: projectOptions.config,
          paths: string("Only analyze AL files below these project-relative folders or globs.", { group: FILTERS, repeatable: true, value: "glob" })
        },
        output: { type: "text" },
        rules: [
          "The same graph, switches, stories, and exports as the app: one implementation draws the page and writes these files.",
          "A level, viewpoint, or status with nothing in it does not exist for a project: modules need namespaces, guides need documented AL UI tests.",
          "The same options give the same picture every time; SVG and PNG are drawn by BC Atlas itself, without a browser."
        ],
        examples: [
          "bca view ./app",
          "bca view ./app --viewpoint information",
          "bca view ./app --level objects --viewpoint information --form diagram -o data.svg",
          "bca view ./app --level apps --status coupling -o apps.png",
          "bca view ./app --inside codeunit:50100 --form diagram -o posting.svg",
          "bca view ./app --focus \"table:Sales Header\" --depth 2",
          "bca view ./app --level objects --status health",
          "bca view ./app --story fix",
          "bca view ./app --stories --format md -o docs/system.md",
          "bca view ./app --level objects --format csv --rows relations -o relations.csv"
        ]
      }),
      command({
        id: "docs",
        area: "docs",
        argv: ["bca", "docs", "[app-root]"],
        purpose: "Write the one documentation of a project, from its code and its UI tests, in sync with the source: the system explained from the whole down to each procedure, one page per app, namespace, and object, each with a picture, and a user guide per documented AL UI test.",
        options: {
          output: string("The folder of the documentation (default: docs.outputDir in .bca.json, else docs/atlas).", { group: OUTPUT, short: "o", value: "path" }),
          check: flag("Write nothing; fail (exit code 1) when the documentation is not in sync with the source, or a documentation tag of a UI test is not valid.", { group: OUTPUT }),
          list: flag("Write nothing; list the documented UI tests with their IDs and what is wrong with them, and the UI tests without documentation.", { group: OUTPUT }),
          formats: string("The formats of the user guides, comma-separated: markdown (a page per guide), html (all guides as one page). Default: docs.formats in .bca.json, else markdown.", { group: OUTPUT, value: "formats" }),
          pictures: string("Pictures of single objects: auto (up to 400 objects), all, or none (no pictures at all). The system, apps, namespaces, and views always get one unless none.", { group: OUTPUT, enum: ["auto", "all", "none"], default: "auto" }),
          language: string("Language of the user guides, such as de-DE; captions come from the .xlf files of the app.", { group: OUTPUT, value: "tag", default: "en-US" }),
          profile: string("A documentation profile of docs.profiles in .bca.json: which pages and sections are written, for which part of the system, in which language, under which file names, and from which templates. Without it, the settings of docs itself.", { group: SELECTION, value: "name" }),
          strict: flag("Also fail on warnings in the documentation tags.", { group: GENERAL }),
          projectRoot: projectOptions.projectRoot,
          config: projectOptions.config,
          paths: string("Only analyze AL files below these project-relative folders or globs.", { group: FILTERS, repeatable: true, value: "glob" })
        },
        output: { type: "directory", pathOption: "output", default: "docs/atlas", entry: "README.md" },
        rules: [
          "Layers: 0 the system, 1 apps, 2 namespaces, 3 objects, 4 the procedures, triggers, and events inside each object. Lenses, stories, and findings cut across them.",
          "The user guides are in guides/: <id>.md per documented UI test, use-case-<feature>.md, journey-<name>.md, runbook.md, index.md, and diagrams/*.svg. A page of the system lists its guides, and a guide links to the pages it uses.",
          "The UI tests are found in sources.uiTests.path of .bca.json, or in the folder with the most scenarios.",
          "The same source gives the same files, byte for byte: a run changes only what changed, and removes what it wrote before and no longer writes.",
          "A profile (docs in .bca.json: pages, scope, sections, titles, language, names, templates) says what is written and how; each profile writes to a folder of its own."
        ],
        examples: [
          "bca docs ./app",
          "bca docs ./app --check",
          "bca docs ./app --list",
          "bca docs ./app --formats markdown,html --language de-DE",
          "bca docs ./app --profile management",
          "bca docs ./app -o docs/system --pictures none"
        ]
      }),
      command({
        id: "docs.tag",
        area: "docs",
        argv: ["bca", "docs", "tag", "[test-root]"],
        purpose: "Write the documentation tags of AL UI tests: draft a [SCENARIO] and a [WHEN] for tests without documentation, or set and remove one tag of a documented test.",
        options: {
          procedure: string("Draft only this test.", { value: "name" }),
          write: flag("Put the drafts into the AL files; without it, show them."),
          id: string("The stable document ID of the test whose tag --set or --unset changes.", { value: "document-id" }),
          set: string("Add or replace a tag: TAG=value, such as OWNER=\"Integration Ops\".", { value: "tag=value" }),
          unset: string("Remove a tag: TAG, or TAG=value for only that entry.", { value: "tag" }),
          qualifier: string("The prerequisite type of a GIVEN tag.", { value: "type" }),
          expectedHash: string("Reject the write if the AL file changed (SHA-256).", { value: "hash" }),
          dryRun: flag("With --set or --unset: preview without writing."),
          tags: flag("List the tags BC Atlas reads, and the prerequisite types.")
        },
        output: { type: "text" },
        rules: [
          "A draft is a start: read it, refine it with --set, and add [THEN] with what the user sees.",
          "Use --dry-run before --set or --unset writes."
        ],
        examples: [
          "bca docs tag ./test/UITest",
          "bca docs tag ./test/UITest --procedure NoSeriesPage_DrillDown --write",
          "bca docs tag ./test/UITest --id partner-create --set OWNER=Integration --dry-run",
          "bca docs tag ./test/UITest --id partner-create --unset RELATED=partner-edit",
          "bca docs tag --tags"
        ]
      }),
      command({
        id: "init",
        area: "setup",
        argv: ["bca", "init", "[app-root]"],
        purpose: "Write the first .bca.json of a project, or rewrite an older one in the sections of today. Every setting of a project is in this one file.",
        options: {
          config: projectOptions.config,
          dryRun: flag("Write nothing; print what would be written.", { group: OUTPUT })
        },
        output: { type: "file", default: ".bca.json" },
        rules: [
          "A file that exists keeps every setting; only keys of older versions move to their section of today.",
          "A key BC Atlas does not know is an error with its line, in every command."
        ],
        examples: ["bca init ./app", "bca init ./app --dry-run"]
      }),
      command({
        id: "mcp",
        area: "setup",
        argv: ["bca", "mcp"],
        aliases: ["bca-mcp"],
        purpose: "Start the Model Context Protocol server on stdio for AI agents.",
        output: { type: "process", transport: "stdio", termination: "SIGINT" },
        examples: ["bca mcp"]
      })
    ]
  };
}

export function findCommand(capabilities, id) {
  return capabilities.commands.find((item) => item.id === id);
}
