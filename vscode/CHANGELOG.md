# Changelog

## Unreleased

## 0.32.0 - 2026-12-22

- **The documentation gives an overview**: the first page leads with the
  apps, what each is for, and how much of it is documented; the page of an
  app holds its README, its entry points, its data, and what other apps can
  build on; and `objects.md` lists every object by its name.
- **Each app in depth**: its data model, its flows from an action to the
  tables it writes, its permissions, how it runs, what is public and
  internal, and what to refactor, each on a page.
- **Changed in `.bca.json`**: `docs.sections.readme` no longer has `Levels`,
  `Views`, and `Stories`; they are on `views.md`.

## 0.31.0 - 2026-12-14

- **A group shows its cohesion and its coupling**: the fill of its area is
  the share of its relations that stay inside, its outline how much it
  hangs on other groups, and one line from area to area is what one group
  uses of the other. For every grouping, not only apps and namespaces.
- **A dependency cycle reads**: a large cycle is counted and named by its
  shortest circle in place of one line with every object; the story shows
  the fix on a line of its own.
- **Export… writes the ArchiMate file too**: the command asks what to
  write, the offline HTML file or the model as an ArchiMate exchange file.
- **Find, Check, Story, and Export on Start** as on the map; **a relation
  in 2D is a soft bow**; and **the zoom stands in percent**, a click sets
  100%.
- **An exported file names its commit.** The MCP App is read only: only
  VS Code writes `.bca.json`.
- **ArchiMate, further**: public procedures and interface methods are
  Application Services; the viewpoints Implementation and Deployment (the
  files and what is written in each) and Migration (two states of Git and
  the gap, with **Compare**); Motivation shows each finding as an assessment
  between its rule and its object.
- **The diagram draws relationships in ArchiMate notation**, and the list
  has the **matrix of the aspects** as rows: who uses whom.
- **The scope window, complete**: the project as the root, a search, expand
  and collapse, only what is chosen, procedures, and how much is chosen.
- **More to filter by**: only between modules, without a guide, changed,
  the depth all, ArchiMate names next to the AL names, and "10 of 16
  nodes". A right click makes a node the focus.
- **The inspector says more**: implements, permitted by, guides, events,
  abstractness, and guide reach; a finding links to its place.
- **The inside of an object in three columns**: who calls, its procedures,
  what they touch.
- **Every empty or broken state is a card with its next step**: no
  `.bca.json` (set up, or go on with defaults), too many nodes (a scope, or
  all anyway), a filter without hits (remove the last, or reset), a file
  with a syntax error (open it, or show the finding), and targets outside of
  the source (how to load symbols).
- **Who does what**: Business Process Cooperation stands in three columns,
  the permission sets the guides name, the guides in their order, and their
  pages. A UI test without documentation is a dashed node.
- **The guide reads in the inspector**: what has to be there, the steps, and
  the result.
- **A viewpoint Motivation**: the rules of the check and what they find.
- **Check opens the findings as a table**, with tabs by severity, a filter
  by rule and scope, and only what is new against the compared state. A row
  leads to the node on the map, the place in the source, and the rule in
  Setup.
- **A fuller Start**: the state by stability, security, and quality, the
  single findings with file and line, documented UI tests and pages with a
  guide, and a tile for hotspots. **Customize** chooses, orders, and sizes
  the tiles and writes them to `.bca.json`.

- **The list, complete.** More columns to choose (visibility, guides, file,
  object ID, instability, changed), groups that fold and order themselves by
  the column that sorts, and the relationships as a list of their own. User
  guides list with their role, pages, what they require, what comes next,
  their reach, and their test, grouped by feature, journey, role, page, or
  test file. A saved filter keeps how its list shows.

- **Groups show on the map.** Every group is an outlined area with its name
  and numbers; a metric tints the area and leaves the nodes their colors.
  The display panel has **Group**, **Tint**, **Size**, **Ring**, and
  **Line**, and is reachable in the list too.

- **A symbol per node.** A table is a cylinder, a codeunit a hexagon, a page
  a box, a report a document, a permission set a person: on the map, in the
  diagram, in the list, and in the filter.
- **Setup edits elements, relationships, and what counts.** Whether an
  element, a relationship, an AL type, or a relation shows, its color, its
  symbol, and its line; whether a relationship is a dependency for the
  check; and a switch per term for whether it counts in the project. A
  value set back to its default leaves `.bca.json`. With a search and **Only
  what counts**.
- **`map` in `.bca.json` is what the map opens with**: level, viewpoint,
  status, form, and group.

- **Compare with Git from the map.** The new **Compare** switch chooses a
  branch, a tag, or a commit: the map shows what is new, changed, removed,
  and affected, marks new relations, and lists it all in a panel. Nothing is
  written to `.bca.json`.
- **The legend is part of the filter.** The panel at the bottom left of the
  map is gone: the **Filter** menu shows every element and relationship in
  its color with how many show now, and a click leaves it out.

## 0.30.0 - 2026-12-06

- **Three areas: Start, Map, and Setup.** Start is the dashboard of the
  project; the map has three switches (level, viewpoint, and status), a list
  next to 2D, Diagram, and 3D, and one panel for every filter; Setup shows
  the check and the glossary and writes `.bca.json`.
- **ArchiMate is the vocabulary** of the map, and **Export…** writes the
  model as an ArchiMate exchange file.
- **Compare with Git:** with `sources.git.against` in `.bca.json`, the map
  marks what is new, changed, removed, and affected.
- **A large project stays readable:** a map never draws more nodes than
  `map.maxNodes`.
- More of what an object refers to is read (`Page::"X"`, `Enum::"X"`, the
  enum behind a field), with `tree-sitter-al` 5.4.0.
- **Breaking: seven commands, named like the areas and the four tasks.**
  **Open Start**, **Open Map** (on the AL object at the cursor), **Run
  Check**, **Write Documentation** (`bca docs`: the pages of the system and
  the user guides), **Suggest Tags for UI Tests** (`bca docs tag`),
  **Export…**, and **Set Up…** (chooses the project and opens `.bca.json`).
  They replace Open, Open Lens, Show Object, Show Object in 3D, Object
  Diagram, Refresh, Generate Documentation, Select Project, and Show Output.
- The export of the view no longer offers a JSON file.

## 0.29.0 - 2026-11-23

- **User guides in the view.** The Pages lens shows the user guides from the
  AL UI tests and the pages they use; a page counts its guides, the inspector
  shows a guide's goal, roles, permission sets, and actions, and **Go to
  source** opens its test. Every `[JOURNEY]` is a story.
- With `check.documentation` in `.bca.json`, pages without a guide and UI
  tests without documentation are findings in the Problems panel and Check.
- A save reads again only the UI tests that changed.

## 0.28.0 - 2026-11-22

- Back to the core: the view shows the architecture of the source and
  nothing else. Removed the lenses for processes, people, requirements, the
  simulation, process models, and flows, the **Simulate** and **Flow** menus
  with their builders, and the commands **Set Up Automation** and **Run Tasks
  of a Trigger**. The export no longer offers the 3D explorer file and the
  handbook. The overview is three columns: screens, logic, data.
- Removed the target architecture: the Components lens, the **Architecture**
  menu, and the commands **Show the Components** and **Accept Current
  Violations in the Baseline**. Objects are grouped by namespace.
- Removed the AL compiler and code analyzers (`bcAtlas.alCompiler`,
  `bcAtlas.alAnalyzers`); the AL Language extension reports those itself.
- **Export…** writes the view as one offline HTML file; the Markdown report
  and the knowledge graph are removed.

## 0.27.0

- The MCP server of the extension shows the BC Atlas view inside the chat as
  an **MCP App** (`bc_atlas_app`): the same page as the panel, in VS Code
  chat and in every other client that renders MCP Apps.

## 0.26.0

- **Architecture** menu: the goals with their scores and weights, the
  templates, why each component is what it is, and the current next to the
  target architecture with the steps to get there. The panel of a component
  and of an object says why it is where it is.

## 0.25.0

- The engine of the extension has the new architecture commands and MCP
  tools: why a component is what it is (`bca architecture --explain`), the
  current and the target architecture side by side
  (`bca architecture compare`), goals with weights, and templates
  (`bca architecture templates`). The view does not show them yet.
- Names of proposed components no longer clash: they are compared without
  case and told apart by what they are.
## 0.24.0

- **The canvas of the flow builder is React Flow**, with BC Atlas' nodes on
  it: a minimap, zoom and fit controls, touch, Shift-drag to select several,
  the buttons of a node above it, and the choice on a wire at the wire.
- **Triggers of your own**: **New trigger…** in the builder, and a form on
  every trigger node: pipeline events with branches, paths, and tags, a
  cron, a Git hook, or a name your own script calls.
- A `layers` step of a flow can name a **documentation profile**: which
  pages and sections are written, for which part of the system, in which
  language, and from which templates.
- **Undo** in the builder (the button, or Ctrl+Z).
- A change to the flows or the processes no longer analyses the project
  again: the graph is read again on the analysis that is there.
- **For Azure Pipelines**, next to For GitHub Actions, in the form of a
  flow.

## 0.23.0

- The engine is BC Atlas 0.23.0.
- **Flow**, new in the toolbar: a builder with two sides.
  - **Flows**: a canvas of nodes to place and wire freely. A flow says
    what to make from the source, when, and where to save it. Wires
    branch and join, a click on a wire says when it holds, **Run now**
    runs a flow, and **GitHub Actions** writes it as a workflow.
  - **Processes**: lanes, as in BPMN. Take a process as the process tests
    have it, drag tests into the lanes of the roles, pull wires (also
    back, for a loop), and **Play** it with the people of the
    simulation. Steps show whether their lane gets through, and with
    telemetry how often they are done and how long they take.
- The lenses **Flows** and **Process models**, a story per process, and
  the findings of a process on its steps.
- Every change is written to `.bca.json`; where the nodes of the flows
  are is kept in `.bca/flow-canvas.json`.

## 0.22.0

- The engine is BC Atlas 0.22.0.
- The view opens on the new **Overview**: how the app works in five
  columns (people, processes, screens, logic, data), with quiet lines. A
  click lights the way of what is selected through the columns; a large
  project shows areas that open with a double click.
- The lens menu is grouped by what a lens answers, one line each, and a
  lens opens in the form it reads best in.
- The story **What to change, and how** walks through every change to the
  architecture on the graph, the most important first, each with why and
  how. It replaces "Dependencies the wrong way".

## 0.21.0

- The engine is BC Atlas 0.21.0.
- **Simulate › Run, step by step** plays the simulation of one person on
  the graph: each step shows where the person is, what the step needs, and
  where it stops, and the picture is built step by step. The new lens
  **Run** shows all runs together.
- **Simulate › Build the bundle** writes validation, the simulation with
  its runs and snapshots, the documentation, and the view as one folder
  and one ZIP file next to the project.
- **Simulate** lists what stops the simulation at the top of its menu, each
  finding one click from the person it is about, and **Start from the
  process tests** writes the company the tests describe as the start of
  your own.

## 0.20.0

- The engine is BC Atlas 0.20.0.
- **Simulate**, next to Story: define who uses the app (agents, roles, task
  groups, requirements) in a form; a change is written to `.bca.json` and
  the simulation runs again. The new lens **Simulation** shows the company
  as one picture, with the recordings each process test stands on.
- **3D is in space.** What is in front is larger, what is behind fades;
  nodes are balls, the graph stands over a floor and turns slowly until you
  turn it, point at it, or select a node.

## 0.19.0

- The engine is BC Atlas 0.19.0.
- **One view: a toolbar and the graph.** The pages, the list of contents,
  and the tabs are gone. Everything BC Atlas reads from the AL source is one
  graph; a lens shows a part of it (system, components, apps, data, calls,
  events, contracts, pages, permissions, visibility, findings, processes,
  people, requirements) as a 2D graph, a diagram, or a 3D graph.
- Double-click an object to open it: its procedures and events as nodes,
  and what each does with other objects.
- **Navigation without a jump.** A double click goes into an app, a
  component, or a namespace too; a trail next to the lens says where the
  view is, and every part of it is one click back; **See in** on the card of
  a node changes the lens around it. Nodes that stay in the picture stay
  where they are, and between 2D, Diagram, and 3D they glide. Keys: `[` `]`
  the lens before and after, `Backspace` one step up.
- **Recordings**, a lens of the built-in sync plugin: what was recorded in
  Business Central, whether it is synced, and the objects it runs through.
  Plugins can add lenses, findings, and stories of their own.
- **Check** puts the findings on the nodes they are about; the card of a
  node lists them with the fix.
- **Stories** walk through the graph step by step: what the system is, each
  process test by test, who can do what, what to fix. Play one, or save it
  as Markdown.
- **Export** saves what you see: PNG, SVG, JSON, CSV, Markdown, and a link
  to the view as it is.
- The graph follows the editor: the object of the active file is the
  selected node (`bcAtlas.followEditor`). **Go to source** opens a node at
  its line.
- Commands: **Open a Lens…** (was Open Page…), **Show This Object from the
  Inside** (was Diagram of This Object), **Show the Components** (was
  Propose an Architecture). The side bar opens the view and has no list.
- Removed from the panel: the 3D explorer with its timeline, the handbook
  pages, and the user guides. **Export…** still writes them as files.

## 0.18.0

- The engine is BC Atlas 0.18.0.
- **Dashboard**, the page the panel now opens with: pick a content (a diagram
  view, the components, the objects, the apps, the findings) and a form (2D
  graph, 3D graph, table, diagram). The same filter and tools for all, and
  **New view from this** keeps what you see under a name.
- One list on the left of the panel instead of tabs: every content and page
  by topic, with a filter and the sources of what is shown. The side bar
  lists the same pages as shortcuts.
- **Visibility view**: every object, procedure, event, and field in the
  color of its level (public, internal, local), as a canvas of graphs inside
  graphs or as a diagram.
- **Docs** and **Handbook** are one page: the system handbook first, then
  the user guides and test cases from UI tests. It is there without UI tests
  too.
- **Battle test** in Docs: which roles of your company can perform the
  process tests of the app, and which permissions each step needs.
- Objects, fields, and procedures whose header or body is split by `#if`
  are in the model, an object's properties are its own, and a wildcard
  permission (`tabledata * = RIMD`) is no longer an unresolved reference.

## 0.17.0

- The engine is BC Atlas 0.17.0.
- Far fewer "references ambiguous" warnings: only the newest version of an
  app in the package caches loads, and the source of a workspace app wins
  over its own `.app`. A warning that remains names the objects it matches.
- `Access = Internal` objects used by another component of the same app are
  no longer reported; set `architecture.internalAccess` to `"component"` for
  components you plan to split into apps.
- Findings the AL analyzers already report (DataClassification, ToolTips,
  ObsoleteTag and ObsoleteReason, complexity) are no longer repeated.

## 0.16.0

- The engine is BC Atlas 0.16.0.
- **Handbook** page: what the app consists of, its events, data,
  permissions, interfaces, user interface, and code health, across all
  objects, in English or German; object names open their object page.
- Object pages show **About** (documentation, caption, access, obsolete
  state, kind, size, complexity) and **Why in …** (the selector that assigns
  the object and its coupling to each component).
- Proposals: choose the structures to start from, the granularity, and the
  shared core; **Keep component** and **Exclude from shaping** save your
  choices in `.bca.json`; **What was considered** shows how a proposal was
  made.
- `.bca.json` gets completion and checks from the BC Atlas schema.
- Findings for missing DataClassification and ToolTips, obsolete markings
  without a tag, complex procedures, and undocumented public API.
- Objects from symbol packages are read completely, enums and nested
  namespaces of the Base Application included.

## 0.15.0

- The engine is BC Atlas 0.15.0: saved graph queries and rendering are
  available through the extension's MCP server as `bc_atlas_graph_query`
  and `bc_atlas_graph_render`.
- Reuse an analyzed graph for message migrations, impact analysis, and
  focused diagrams without analyzing AL again. Select roots, depth,
  direction, relation kinds, and temporal presence; retain IDs and evidence.
- Render selections as SVG, static HTML, DOT, or JSON locally, without
  Graphviz, with highlighted roots and explicit size limits.

## 0.14.0

- A root `.mcp.json` registers BC Atlas for direct MCP tool calls in
  Copilot-compatible workspaces; run `npm ci` and approve the server when
  prompted.

## 0.13.0

- The engine is BC Atlas 0.13.0: health checks find interface methods that
  fall back silently, summarize the responsibilities of selected objects, and
  show the evidence and limitations behind every finding.
- Component cycles show the path and the dependencies behind each step.

## 0.12.0

- Diagrams are drawn by BC Atlas itself instead of D2, with a cleaner layout,
  right-angled routes, and a legend. **SVG**, **PNG**, and **D2** save the
  diagram; the extension is half the size (about 4.5 instead of 9 MB).
- Diagrams and Docs work the same way: a filterable list with the settings on
  the left, the selected view, use case, or scenario on the right. `J`/`K`
  step through the list, and the address keeps the selection.
- Diagrams page: hover an object to light up its relations, click it to open
  its page, find objects by name, and click the legend to hide a kind of
  relation. On a dark theme the diagrams are dark too.
- Large views start as an overview of their groups: click a group to open it,
  its name to close it. The Base Application's project view has a diagram now.
- Docs page: the guides are part of the panel, one overview, use case, or
  scenario at a time, as a user guide or a test case, in English or German.
- **Export…** writes the project as a knowledge graph in RDF with the BC
  Atlas OWL ontology (Turtle, RDF/XML, OWL, N-Triples, JSON-LD), for triple
  stores, graph databases, and Protégé.

## 0.11.0

- 3D explorer: objects are grouped and colored by their relation clusters,
  which float like galaxies around their app candidate and app, each with its
  name at its center; on a dark theme the graph glows.
- 3D explorer: a **Clusters** filter, and a click on a cluster name in the
  graph or the legend shows only that cluster; a second click or `Esc`
  shows all again.
- Faster: clustering is about twice as fast (4.5 instead of 9 seconds for
  the Base Application), and after a saved file only the changed apps and
  modules are clustered again.
- Docs: guides and test cases show tag text such as `<Posted>` or `*now*`
  as written instead of turning it into formatting.

## 0.10.0

The extension and the BC Atlas npm package now share one version number;
this release follows 0.9.0 of the extension and 0.8.0 of the package.

- Faster: parse results stay on disk and across changes, so reopening a
  project or saving a file parses only what changed. On a 2,931-object app
  the overview opens in about 8 seconds instead of 15, and the Docs page in
  about 11 instead of 25.
- Architecture: the proposal comes from the relations between the objects,
  so apps without namespaces (type folders, ID blocks) and apps with a mix get
  real components too. It shows a shared core, app candidates (components
  that could become one app together), and a suggested namespace per
  component.
- Architecture: click a component for a page of its own, with its groups,
  a graph of its objects, its links to other components (green allowed, red
  wrong way), should vs. is per other component, and its work items. A map
  and a matrix show the dependencies between all components.
- Docs: guides come from AL tests written the way Microsoft writes the
  Business Central tests too (`[SCENARIO 218101]`, `[FEATURE] [A] [B]`,
  handlers, `Page.Trap()`, `asserterror`, filters, lookups, and more), and
  tests without UI steps are left out.
- Docs: opening a scenario or use case no longer leaves the page blank.

## 0.9.0

- Smaller and faster to load: the extension and the BC Atlas engine are
  bundled with esbuild, so the package holds about 50 files instead of 1,200
  (9 MB instead of 12 MB).
- The panel inherits your color theme: colors, accents, selection, and
  fonts, for any theme including high contrast; the 3D explorer and the Docs
  page follow too.
- The BC Atlas side bar is the panel's navigation and marks the page the
  panel shows; the panel no longer repeats the pages next to it.
- Works with Microsoft's AL Language extension: its AL compiler resolves every
  call and reports compiler and code-analyzer findings on the Health page, in
  the background after each change. BC Atlas reads the editor's `al.*`
  settings (`al.packageCachePath`, `al.codeAnalyzers`, `al.ruleSetPath`) and
  analyzes again after **AL: Download Symbols**, a new `.app`, or changed AL
  settings. New settings `bcAtlas.alCompiler` and `bcAtlas.alAnalyzers`.
- Problems: exact ranges and help links for findings; compiler findings are
  left to the AL Language extension.

## 0.8.0

- First release: the BC Atlas panel (overview, health, architecture,
  dependencies in 3D, diagrams, objects, docs), findings in the Problems panel,
  CodeLens above AL objects, a status bar item, a side bar, commands for
  export, documentation, setup, and tasks, and the BC Atlas MCP server for
  agents in VS Code.
- The BC Atlas icon, and a Marketplace listing with screenshots of
  Microsoft's Shopify Connector.
