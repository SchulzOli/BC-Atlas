# Changelog

All notable changes to BC Atlas will be documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project
follows [Semantic Versioning](https://semver.org/).

## Unreleased

## 0.32.0 - 2026-12-22

- **The documentation says what things are for.** Every list has a
  **Purpose** column: the `/// <summary>` of an object, else its
  `AboutText`, `Description`, or caption; for an app the `brief` or
  `description` of its `app.json`. The page of an object shows its fields or
  values with captions and tooltips, and the summary of each procedure.
- **The page of an app is its profile**: its entry points, user guides, and
  data, what other apps can build on (APIs, events, interfaces, public
  procedures) with the apps that do, and what it extends.
- **Each app in depth**: six more pages per app, read from the code.
  `data.md` is the data model with keys and relations, `flows.md` what
  happens from an action, an event, or a job over all apps (calls, events,
  triggers, written tables, commits), `permissions.md` the permission
  matrix, `operations.md` install and upgrade, jobs, external services,
  setup, and telemetry, `visibility.md` what is public and internal and which
  apps use it, and `refactoring.md` copied code also over apps, codeunits to
  split, objects in another place, and logic in pages. The page of a table
  says what writes each field.
- **Fixed**: a table relation to a field that ends with a dot
  (`Customer."No."`) lost the dot, so it did not match the primary key. A call through `this` or
  `Rec` of a page, and a call that only the types of its arguments tell
  from an overload, now reach their procedure in the flows.
- **Less memory and time for the pictures**: the same map in the color of
  another status keeps its layout, and ELK, which lays out the data model and
  the flows, runs in a process of its own that ends when they are drawn.
- **The README next to an `app.json` is a part of the page of the app**, with
  its links and pictures leading to the same files. The one of a repository
  with many apps says on the first page what the system is. Both are part of
  `bca docs --check`.
- **The first page leads with the apps** and says where to start by what
  someone wants. Every object by its name is on `objects.md`; every view and
  story is on `views.md`.
- **How much is documented, per app**: objects with a purpose, public
  procedures with a summary, and pages with a user guide, on the first page
  and in `bca check`. The page of an app says what to describe first.
- **Changed in the profile (`docs` in `.bca.json`)**: the first page no
  longer has the sections `Levels`, `Views`, and `Stories`: take them out of
  `docs.sections.readme`. New kinds of pages are `index` (`objects.md`) and
  `map` (`views.md`). The next `bca docs` writes most pages again.

## 0.31.0 - 2026-12-14

- **A group shows its cohesion and its coupling.** Until now the area of a
  group only had the two numbers written on it, and only an app and a
  namespace had them. Now the picture says it, whatever the map is grouped
  by: the area is filled as strong as the group holds together (the share of
  its relations that stay inside), its outline is as thick as it hangs on
  the others, and what one group uses of another is one line from area to
  area, as thick as the relations it stands for, with their number. A
  relation inside a group stays quiet. Under its name a group says
  `6 inside · 4 across`, counted over the relations that show. **Tint**
  still colors the area by a metric instead.
- **A dependency cycle reads.** A knot of many objects was one line with
  every name in it, joined by arrows as if it were one path. Now it says how
  many objects it holds, counted by what they are, and names its shortest
  circle: where to cut first. A circle of a few objects is named whole, as
  before. The finding is on every object of the cycle (the map and the story
  show them all, and each object says so), and it has a fix. In the story
  the fix stands on a line of its own.
- **The view in a chat is read only.** The MCP App no longer saves or
  removes filters in `.bca.json`: as in an exported file, **Copy for
  .bca.json** gives the filter as text. Only VS Code writes.
- **An exported file names its commit**: in the bar next to the day it was
  written (with a `+` where the working copy differed), and in the menu
  behind it with the branch and how many files had changed.
- **VS Code exports the ArchiMate file**: **BC Atlas: Export…** asks what to
  write, the offline HTML file or the model for Archi and other tools.
- **Find, Check, Story, and Export on Start** as on the map: a search goes
  to the objects on the map, a story starts, and an export of the map shows
  the map first. `/` puts the cursor into Find on Start too.
- **A relation in 2D is a soft bow**, so two relations between the same
  nodes, there and back, do not lie on each other. 3D and very large graphs
  keep straight lines.
- **The zoom in percent** between the zoom buttons; a click sets 100%.
- **Changed: the pages of `bca docs` name the levels of the map** in place
  of "Layer 0" to "Layer 4": the way up reads "System › Apps", the first
  page has the section **Levels** (before: Layers), and the object page says
  what is inside without a number. A profile that names the section
  (`docs.sections.readme`) has to say `Levels`.
- **Removed: the `schema` of the data** `bc_atlas_view` answers with
  (`bc-atlas.view/1`, `bc-atlas.overview/1`, and the like). The JSON output
  with a schema of our own went with 0.30; this was the last of it.
- **ArchiMate, further.** A public procedure and every method of an
  interface is an **Application Service**; a local or internal procedure
  stays an Application Function. The files of the source are **Artifacts**
  with what is written in each (the viewpoint **Implementation and
  Deployment**, `--viewpoint implementation`, a diagram in two columns). A finding is an
  **Assessment** between its rule and its object, so **Motivation** reads in
  three columns: constraints, assessments, what they are about. Compared
  with another state of Git, the two states are **Plateaus** and what
  differs is the **Gap** (the viewpoint **Migration**, `--viewpoint
  migration`).
- **The diagram draws relationships in ArchiMate notation**: a diamond for
  what is composed, a hollow triangle and a dashed line for a realization,
  an open arrow for serving and access, a dot and an arrow for an
  assignment. See [the notation](docs/archimate.md#the-notation).
- **A matrix of the aspects** as rows of the list (`--rows matrix`, and
  **Rows** in the display panel): how many relations go from active
  structure to behavior to passive structure. Who uses whom.
- **The exchange file carries more.** The files, and every procedure,
  trigger, and event of the project are elements, each object assigned to
  its procedures. **Changed:** the properties are named `al.*` (`al.type`,
  `al.id`, `al.file`, `al.line`, `al.access`, `al.declaration`,
  `al.relation`, `al.weight`, `al.mappedFrom`, and more) in place of "AL
  type", "Object ID", "Weight", and "Mapped from"; a tool that read those
  names has to read the new ones.
- **Changed:** the viewpoint Motivation has the relations `finds` and
  `about` in place of error, warning, and info between a rule and an object.
- **The scope window, complete.** The project is the root of the tree; a
  search, **Expand all** and **Collapse all**, **Only what is chosen**, the
  procedures of an object (a click opens the object at one), and a line
  that says how much is chosen.
- **More to filter by.** **only between modules** leaves the relations that
  cross a namespace or an app (`crossing` of a filter in `.bca.json`,
  `#cross=1`); **without a guide** and **changed** are states next to the
  findings; the depth of a focus can be **all** (`--depth all`,
  `"depth": "all"`); elements and relationships show their ArchiMate name
  next to the AL name; and with a filter the map says "10 of 16 nodes".
- **A right click makes a node the focus**, on the map and in the list.
- **The inspector says more.** An object: what it implements, which
  permission sets permit it, how many guides show it with a button to them,
  and its procedures and events. An app or a namespace: its abstractness
  and its guide reach. A finding has its message as the headline and its
  place in the source as a link.
- **The inside of an object in three columns** as a diagram: who calls, the
  object with its procedures in the order of the source, and what they
  touch. The pictures of the object pages `bca docs` writes change with it.
- **Every empty or broken state is a card with its next step.** A project
  without `.bca.json`: set it up, or go on with the defaults. Too many
  nodes: choose a scope, or show all anyway (`#all=1`). A filter without
  hits: the filters by name, remove the last, or reset them. A file with a
  syntax error, on the map too: open it, or show the finding. Targets
  outside of the source: how many, and how to load symbols. A note is hidden
  with its ×, and stays hidden for the project.
- **`bca` exits with 2 where it finds no AL.** A folder without AL objects,
  or one the filters leave none of, is how `bca` was called, not a failed
  operation: the exit code was 1. A script that tells the two apart reads 2
  now.
- **Who does what, on the map.** The permission set a user guide names is
  the business role that performs it: a new relationship `performs` (an
  ArchiMate Assignment). The viewpoint Business Process Cooperation stands
  in three columns: business roles, the processes in the order `[NEXT]` and
  `[REQUIRES]` give them, and the pages that serve each.
- **A UI test without documentation shows.** It is a node with a dashed
  outline next to the guides, and it does not count as a guide.
- **The guide reads in the inspector.** What has to be there, the steps, and
  the result, in the editor, in an exported file, and in a chat: no
  `bca docs` needed to read how something is done.
- **A viewpoint Motivation** (`--viewpoint motivation`): the rules of the
  check and the objects each has a finding on. Only in a project with
  findings.
- **Check opens the findings as a table.** Severity, rule, finding, place,
  and node, with tabs by severity, a filter by rule or by what the rules are
  about, a scope (an app or a namespace), and **Only new** against the
  compared state. The node of a row opens it on the map, the place the
  source, the rule its entry in Setup; **Show on the map** draws the rings
  as before. `#check=list` is its address.
- **`bca check` says more per line.** The report names what it read, every
  finding has its rule on its line, and a hint that many findings of a rule
  share is said once. The text of the report changed: a script that reads
  it reads the rule after the severity now.
- **A fuller Start.** The state is told by stability, security, and
  quality; under what to do now are the single findings with file and line;
  the guides tile says how many UI tests are documented and how many pages
  have a guide; **Hotspots** lists what changes often times how many objects
  use it (with the history of Git). Every finding is one click away.
  **Customize** (VS Code) chooses, orders, and sizes the tiles and writes
  `dashboard`.
- **A rule for tables in no permission set**: `table-without-permission`,
  off until `check.severities` sets it.

- **The list, complete.** The display panel chooses more columns:
  visibility, guides, file, object ID, instability, and changed. A group
  folds with a click on its name, and sorted by a number the groups order
  themselves by it too. **Rows** turns the list into the list of the
  relationships: from, relation, relationship, to, and the places in the
  code. User guides have their business role, application interface, what
  they require, what comes next, their reach (the objects their pages
  reach), and their test as columns, and group by feature, journey, role,
  page, or test file. A saved filter keeps the group, the sorting, the
  columns, and the rows (`list` of a filter in `.bca.json`). `bca view`
  takes `--columns`, `--rows relations` for a list in Markdown, and the new
  values of `--group` and `--sort`. The purchasing example names its journey
  and its roles.

- **Groups show on the graph.** In a plane and in space every group is an
  outlined area with its name and its numbers: how many nodes, and for an
  app or a namespace its instability and cohesion. **Other apps** is one.
  Four channels take a metric of the glossary: **Tint** colors the area of a
  group and leaves every node its color, **Size** and **Ring** are per node,
  and **Line** draws a relation as thick as the places in the code it has.
  They are in one display panel, also reachable in the list, in the address
  of the view, and `bca view` takes them as `--tint`, `--ring`, and `--line`.
  `--size` takes `instability`, `cohesion`, and `propagation` too.

- **Every setting of `.bca.json` does something.** `elements` and
  `relationships` are applied: `show: false` leaves an element, a
  relationship, an AL type, or a relation out, `color`, `symbol`, and `dash`
  set how it looks, and `dependency: false` takes a relationship out of the
  cycles and the fan-in and fan-out of the check. `map` (`level`,
  `viewpoint`, `status`, `form`, `groupBy`) is what the map opens with, in
  the page and for `bca view`; `groupBy` takes what `--group` takes, with the
  new group `layer`. `important: false` keeps a status, a tile of Start, or
  the findings of a rule out of the view. `bca export` writes every format
  of `export.formats`, and a task `sources.al.use` does not name says so.
- **A symbol per node.** Next to its color every node has a symbol for what
  it is: a cylinder for a table, a hexagon for a codeunit, a box for a page,
  a document for a report, a person for a permission set. On the map, in the
  diagram, in the list, in the filter, and in the pictures `bca view` and
  `bca docs` write.
- **Setup edits the whole file.** In VS Code every term has a switch for
  whether it counts, and every element, relationship, AL type, and relation
  one for whether it shows, with its color, symbol, and line. A value set
  back to its default leaves `.bca.json`. Setup has a search and **Only what
  counts**.

- **Compare with Git, in the page.** A switch **Compare** next to Viewpoint
  and Status, and on Start, chooses the branch, tag, or commit the working
  copy is compared with: in VS Code and the MCP app without touching
  `.bca.json`, for the session. Its panel lists what changed, is new, and is
  gone with the file and what each affects, the relations and findings that
  came and went, and the numbers then and now. A relation that is new is
  drawn strong on the map, the procedures inside an object say which of them
  changed, and **Only what changed** leaves the rest out. Without Git the
  switch is grey and says why. The view service answers `compareStates` and
  `compare`.
- **The legend is part of the filter.** The panel at the bottom left of the
  map is gone: the **Filter** menu names the elements and relationships in
  their colors and lines with how many show now, what the colors of a status
  say, and the other apps, and a click leaves each out. How many nodes and
  relations show stands next to the button.

## 0.30.0 - 2026-12-06

The redesign (see the [roadmap](./ROADMAP.md)): four tasks (`view`, `check`,
`docs`, `export`) with the same names on every surface, three areas (Start,
Map, Setup), and ArchiMate as the one vocabulary. Breaking: the commands,
the address of the page, `.bca.json`, and the pages of the documentation
changed, and the JSON output is gone.

### Added

- **A large project stays readable.** A map never draws more nodes than
  `map.maxNodes` (default 2,000): above it each namespace stands for its
  objects, then each app, and where no group can the most connected nodes
  stay. The map says so and names the next step. Pictures of `bca view`
  keep to it; text, Markdown, and CSV list everything.
- **A message with a next step for every empty or broken state:** no AL
  objects in the folder (or none the filters leave), files with a syntax
  error (the check names them, Start and `bca view` say that they show what
  could be read), no UI tests, no Git repository or no such state to
  compare with, and too many nodes.
- **The model as an ArchiMate exchange file.** `bca export --format
  archimate` (and `format` of the MCP tool) writes every app, namespace,
  object, and user guide as an element and every relation as a relationship
  in the ArchiMate Model Exchange File Format of the Open Group, valid
  against its schema, with the apps and namespaces as the folders of the
  model. A relation ArchiMate does not have between two elements (a data
  object that is called) is an Association that says what it was; which
  relationship is between which elements is the relationship table of
  ArchiMate 3.2, Appendix B, compared pair by pair. See
  [ArchiMate](./docs/archimate.md#the-exchange-file).
- **Compare with Git.** `--against <ref>` on `bca view`, `bca check`, and
  `bca export` (or `sources.git.against` in `.bca.json`) compares the
  working copy with a branch, a tag, or a commit. The map has the status
  `changes`: every object and user guide is new, changed, removed, or
  affected (it uses what changed; a guide, when a page it shows did), and
  the same words are states of a filter. Start has the tile `changes` with
  the user guides to look at again, and `bca check --against main` reports
  only the findings the working copy adds. With `sources.git` every object
  has the number `commits` (how often its file changed), to size the map
  by. Nothing is stored, and no author or commit message is read.
- **`bca init`** writes the first `.bca.json` of a project, or rewrites an
  older one in the sections of today (`--dry-run` shows it first).

- **Three areas on every surface: Start, Map, and Setup.** Start says how
  the project stands and leads into the map by level, by viewpoint, and by
  story; Setup says what BC Atlas reads and what the words of the map mean.
  The same page in VS Code, as an MCP App, and in an exported file.
  **BC Atlas: Open Start** opens Start.
- **Three switches for the map: level, viewpoint, and status.** The level
  is how close (`landscape`, `apps`, `modules`, `objects`, `procedures`),
  the viewpoint which elements and relationships show, by the ArchiMate
  viewpoint (`layered`, `information`, `cooperation`, `structure`, `usage`,
  `organization`), and the status what the colors say (`health`, `guides`,
  `permissions`, `coupling`, `visibility`). Any viewpoint and any status on
  any level: on the level of the apps or the modules a viewpoint sums up
  the relations of the objects between their holders.
- **A fourth form: the list.** Next to 2D, Diagram, and 3D, the map shows as
  a table of the same nodes, grouped like the map, with the status and the
  relations in and out as columns. A click on a column sorts by it; the
  selection, the search, and what the legend hides are the same in every
  form. `bca view --form list` writes it (`md`, `csv`, `json`, `text`),
  sorted by `--sort`; the MCP tool takes `form: "list"` and `sort`.
- **The viewpoint Business Process Cooperation** (`--viewpoint process`):
  the user guides as business processes, which leads to which, and the pages
  that serve them. A guide `triggers` the guide its `[NEXT]` names, and the
  one a `[REQUIRES]` names triggers it. `bca docs` writes it as
  `views/process.md`.
- **The inside of an object says what each procedure does.** Every
  statement of the object is read for it, so a procedure shows what it
  reads, writes, calls, and raises, also where the map of the objects keeps
  only a few statements as evidence. As a list the view has the columns
  Reads, Writes, Calls, and Raises (`bca view --inside <object> --form
  list`). Every filter applies inside as well: scope, state, elements
  (`--only procedure`), and relationships (`--only writes`).
- **One card for every element.** The card of a selected app, namespace,
  object, procedure, or user guide has the same parts: what it is with its
  ArchiMate element, its facts and numbers, its actions, its findings, and
  its relations.
- **Numbers for apps and namespaces.** Incoming and outgoing coupling
  (used by, uses), instability, cohesion, and propagation, the same for
  each, so two compare: as columns of the list on the levels of the apps
  and the modules (`--sort instability`), on the group when objects are
  grouped by app or namespace, in the card of a selected one, and as the
  statuses `cohesion` and `propagation` next to `coupling`. Setup defines
  each.
- **More ways to group the map.** `--group` and View › Group take
  `element` and `aspect` (ArchiMate), `cycle` (nodes that reach each
  other), and `community` (computed from the relations by modularity,
  named by the most connected node), next to `namespace`, `app`, and
  `kind`.
- **The relations `publishes`, `starts`, and `events` are produced.** An
  object that raises an event of another object publishes it; inside an
  object a procedure publishes the event it raises, and the event leads to
  the objects that subscribe to it (`events`). `StartSession` and
  `TaskScheduler.CreateTask` start a codeunit; `Codeunit.Run`,
  `Page.Run`, `Page.RunModal`, and `Report.Run` with a named object run it
  (`runs`). Inside an object the calls between its procedures show.
- **Setup shows the check and the glossary, and writes `.bca.json`.**
  Every rule of `bca check` with its definition, severity, threshold, and
  findings; every level, viewpoint, status, and metric, and every ArchiMate
  element and relationship in use, with what each is in AL. In VS Code the
  severity of a rule, a threshold, and what the check fails on are
  controls: the lines of `.bca.json` that change are shown first, then
  written, and the rest of the file stays as it is. The MCP App and an
  exported file show the same, read only. `important` of `.bca.json` marks
  the terms that count in the project.
- **Every rule of the check can be set by its name.** `check.severities`
  takes any rule (`high-fan-in`, `orphan-objects`, `parse-error`, ...):
  `off` takes its findings away, a level gives them that severity. The
  report of `bca check` lists the rules with their severity (`rules`).
- **Start is the dashboard of the project.** Its tiles are the state of
  the check, what to do now (the rules with findings, the most severe
  first), documentation from tests, permissions, the ways into the map, the
  numbers of the project, and what is read. Tiles, order, and size come
  from `dashboard` in `.bca.json` (the map tile can count and open through
  a filter); every tile names its source, and every number is a way to the
  nodes or findings behind it. `bca export` opens on Start unless `--open`
  names a view.
- **More states to filter by.** `--state`, `state` of a filter, and
  `#state=` take the reach of the user guides (`documented`, `reached`,
  `unreached`), the permission (`permitted`, `unpermitted`), and a rule of
  the check by its name (the nodes it has a finding on), next to the worst
  finding.
- **Filters in one place.** One panel of the map holds every filter: the
  scope (apps, namespaces, and objects, as a tree in a window of its own),
  the focus with its depth, its direction, and the path to another node,
  elements, relationships, and the state (the worst finding of a node). What
  a filter leaves out goes away or steps back (dim). The active filters are
  chips above the map; a click takes one away. A filter is kept under a name
  in `.bca.json` (`filters`: `scope`, `elements`, `relationships`, `state`,
  `focus`, `mode`), from the panel in VS Code or by hand; the panel and Start
  list it, and an exported file takes it along (`#filter=<name>`).
- **The same filters in `bca view` and the MCP tool**: `--in` (scope),
  `--only` (elements and relationships, by ArchiMate or AL name),
  `--state`, `--direction` and `--path` (with `--focus`), `--dim`, and
  `--filter <name>`. A filter saved in VS Code gives the same nodes in
  `bca view` and in the exported file.
- **A new look.** The map fills the view and its controls float above it:
  top left where it looks, top right how it is drawn, the selection on the
  right, the legend and the zoom at the bottom. Light and dark; in VS Code
  the colors and the font of the editor. The font is Hanken Grotesk
  (SIL Open Font License), shipped in `vendor/fonts`.

### Changed

- **The AL grammar is `tree-sitter-al` 5.4.0** (before: 3.0.1). It reads
  three things right that the old one read wrong: an `else` after an `if` in
  the branch of a `case` belongs to the `if`; a trigger of a control add-in
  has its name (`Tour::TourEnded`, before `Tour` for every trigger of the
  control); `X in [A, B]` is one expression. A `RunPageLink` is no longer
  taken for a call of `field`. Reading takes about 8 % longer; the grammar
  file grew from 9 to 16 MB.
- **Dependabot proposes new versions of the AL grammar:** it is a
  devDependency (`@sshadows/tree-sitter-al`) now, and `npm run update:grammar`
  copies it from there. A test fails while the grammar that ships is another
  one than the package's. Users install nothing more.
- **Dependencies:** elkjs 0.12.2, web-tree-sitter 0.27.2, cross-spawn 7.1.2;
  for the VS Code extension @vscode/vsce 4.1.1, @azure/identity 4.14.1, and
  @azure/msal-node 7.2.4.
- **More of what an object refers to is read**, found by comparing with
  Microsoft's AL compiler (`experiments/al-compiler`): `Page::"X"`,
  `Codeunit::"X"`, `Report::`, `Query::`, and `XmlPort::` in code,
  `Enum::"X"` and `"X"::Value` where an enum of that name exists, the
  properties `LookupPageId`, `DrillDownPageId`, `CardPageId`, `RoleCenter`,
  and `TableNo`, a `TableRelation` that names a table alone, and the enum behind a field
  (`Header.Status::Open`, `Rec.Status::Open`, `Status::Open` in the table
  itself, and a variable of an enum). On BCApps that is 4000 more resolved
  references. Expect more relations, and with
  them changed numbers in the views, the documentation, and `bca check`.

- **Breaking: the lenses are gone.** `bca view --lens` and `--color` are
  replaced by `--level`, `--viewpoint`, and `--status`, and so are the
  parameters of the MCP tool `bc_atlas_view`. Every lens is a combination
  of the switches: `data` is `--level objects --viewpoint information`,
  `health` is `--level objects --status health`; the whole table is in the
  [CLI reference](./docs/cli-reference.md#from-lenses-to-switches).
  `bca export --open` takes a level, a viewpoint, a status, a story, or a
  user guide.
- **Breaking: the address of the page.** The keys `lens` and `color` are
  replaced by `area`, `level`, `viewpoint`, and `status`
  (`#level=objects&viewpoint=information`). Links of earlier versions open
  the landscape.
- **Breaking: the pages of the documentation.** `bca docs` writes
  `views/<id>.md` in place of `lenses/<id>.md`, one page per level,
  viewpoint, and status, and the section of the README is `Views`. In
  `.bca.json`, `docs.pages.lenses` and `docs.names.lenses` are
  `docs.pages.views` and `docs.names.views`, and the kind of section
  `lens` is `view`.
- **Breaking: the rules of the health check are not nodes of the map.** A
  finding shows as a ring on the nodes it is about (Check, or the status
  Health); `bca check` lists the findings by rule.
- **Pictures in the new colors.** `bca view -o picture.svg` and the
  pictures of `bca docs` use the light and dark colors of the page.
- **ArchiMate is the vocabulary.** Every node of the graph is an ArchiMate
  element and carries `element`, `layer`, and `aspect`; every kind of
  relation is an ArchiMate relationship and carries `relationship`, for
  Access also `access`, and `reversed` where ArchiMate points the other way.
  The mapping is in one file (`src/archimate.js`) and on one page
  ([ArchiMate in BC Atlas](./docs/archimate.md)); a node or relation
  without a name fails.
- **Breaking: the overview reads in ArchiMate elements.** Its columns are
  Application Interfaces, Application Components, and Data Objects, in place
  of Screens, Logic, and Data. AL interfaces and XMLports are application
  interfaces, queries are application components, and enums are data
  objects and now part of the overview. Area ids are
  `area::interface::…`, `area::component::…`, and `area::data::…`.
- **Breaking: the relations table has a column more.** `bca view --format csv
  --rows relations` writes `from,to,kind,relationship,weight`.
- **Breaking: one file for every setting.** `.bca.json` has sections:
  `sources` (`al`, `uiTests`, `project`, `git`, each with `use`: the tasks
  it feeds), `check`, `forbiddenDependencies`, `elements`, `relationships`,
  `important`, `map`, `filters`, `dashboard`, `docs`, and `export`. Older
  keys moved without an alias: `paths`, `include`, `exclude`, `namespaces`,
  `types` to `sources.al`; `al` to `sources.project`; `docs.tests` to
  `sources.uiTests.path`; `layers` to `docs`. `bca init` rewrites a file.
- **Breaking: the file is checked when it is read.** A key BC Atlas does not
  know, or a value of the wrong kind, is an error that names the file and
  the line, in every command.
- The BCApps check also fails when a node or relation of BCApps has no
  ArchiMate name.
- **Breaking: four tasks, the same names everywhere.** Understand is `view`,
  Check is `check`, Document is `docs`, Share is `export`.
  - **CLI, six commands:** `view`, `check`, `docs`, `export`, `mcp`, `init`.
    `bca docs` writes the one documentation of a project and takes over
    `bca layers`: the pages of the system and, in `guides/`, the user guides
    from the AL UI tests, linked to each other. Its default folder is
    `docs/atlas`. `bca docs --check` replaces `docs validate` and
    `layers --check`, `bca docs --list` replaces `docs list` and `docs show`,
    and `bca docs tag` replaces `docs suggest`, `docs set`, `docs unset`
    (`--set TAG=value`, `--unset TAG`), and `docs glossary` (`--tags`).
  - **MCP, six tools:** `bc_atlas_view` (also the MCP App, and with `objects`
    what `bc_atlas_inspect` returned), `bc_atlas_view_call` (the page of the
    app), `bc_atlas_check`, `bc_atlas_docs` (`action`: write, check, list,
    tag), `bc_atlas_export`, `bc_atlas_init`. Gone: `bc_atlas_app`,
    `bc_atlas_app_call`, `bc_atlas_inspect`, `bc_atlas_capabilities`,
    `bc_atlas_layers`, and the seven `bc_atlas_docs_*`.
  - **VS Code, seven commands:** Open Start, Open Map, Run Check, Write
    Documentation, Suggest Tags for UI Tests, Export…, Set Up….
- A pipeline is three lines: `bca check`, `bca docs --check`, `bca export`
  ([example](./examples/pipeline.yml)).

### Fixed

- **A documentation rule set alone:** `page-without-guide` or
  `undocumented-ui-test` turned on by its name in `check.severities` now reads
  the user guides; before, it only did with `check.documentation` set.
- **Subscribers with a comment after the attribute** are read: a `//` behind
  `[EventSubscriber(...)]` hid the subscription. The event is read without
  quotes as well.
- **A preprocessor line inside `IncludedPermissionSets`** is no longer taken
  for a name: the set behind `#if` was missing and `endif` was reported as an
  unresolved permission set.
- **A dot inside the quoted name of a namespace-qualified type**
  (`Enum System.Storage."Ext. File Connector"`) is kept, so the type resolves.

### Removed

- **The JSON output with a schema of our own:** `--format json` of `view`,
  `check`, `docs`, `layers`, and `init`, `bca help --format json`,
  `schemas/output.schema.json`, the JSON export of the view, and `atlas.json`
  and `view.html` in the documentation folder. `bca check` writes text,
  Markdown, and SARIF; `bca export` writes the view as one HTML file.
- **Guide formats other than Markdown and HTML:** DITA, the Azure DevOps
  test-case CSV, BPMN, and test-case documents (`--as testcase`).
- **`bca docs automation`.**

## 0.29.0 - 2026-11-23

One atlas: the architecture of the source and the user guides from its AL
UI tests are one graph, and the documentation of both links to each other.
No breaking change.

### Added

- **User guides in the graph.** Every documented AL UI test is a node of the
  Pages lens that `documents` the pages its steps use; a page counts its
  guides, the inspector shows goal, roles, permission sets, and actions, and
  every `[JOURNEY]` is a story through its stages.
- **What the guides do not cover is a finding.** `check.documentation`
  (off by default) reports `page-without-guide` and `undocumented-ui-test`
  in `bca check`, SARIF, the Problems panel, and Check in the view.
- **Layer pages and guides link to each other.** The page of a page in
  `bca layers` lists its guides; `layers.json` names the page of every
  object; `bca docs generate --layers` gives every guide an "In the system"
  section with links to the pages it uses.
- **Agents get the guides.** `bc_atlas_inspect` lists the guides of a page
  (with `detail: "full"` their goal, roles, steps, and actions), and
  `bc_atlas_view` returns them in the Pages lens and the journeys as stories.
- **Open VSX:** the Release workflow warns when `OVSX_PAT` is missing, and
  the Open VSX workflow publishes the extension of a release afterwards.
- **A first draft of the tags.** `bca docs suggest` (and the MCP tool
  `bc_atlas_docs_suggest`) drafts a `[SCENARIO]` and a `[WHEN]` for a UI test
  without documentation; `--write` puts them into the source.
- **The exported view opens where it should.** `bca export --open <id>` opens
  the file at a lens, a story such as a journey, or a user guide.
- **Measured on BCApps.** The CI job `bcapps` measures resolved references and
  the UI tests that become a guide on Microsoft's BCApps, with floors.

### Fixed

- Tests of different codeunits with the same procedure name got the same
  document ID, which made the documentation corpus invalid (on BCApps, no
  guide could be generated). A derived ID now takes its file's name in front.
- A save in the editor reads again only the UI tests that changed.

## 0.28.0 - 2026-11-22

BC Atlas goes back to its core: the view of an AL project, the
documentation of the repository (`bca layers`, `bca docs`), and `bca check`
as its health gate. This release is breaking; the Removed and Changed
sections below are the migration note. In short:

- `bca export` writes the view as one HTML file. For Markdown pages of the
  project, use `bca layers`; for a picture of a lens, `bca view --lens <id>
  -o <file>.svg`.
- `bca check` reports health only; the target architecture, the AL
  compiler, and the history of the layers are gone, and with them their
  `.bca.json` sections.
- Agents read the model a page at a time through `bc_atlas_inspect`, and
  every JSON document names its shape in `schema`.

### Added

- **An app that uses another without declaring it is a finding.**
  `bca check` reports `undeclared-app-dependency` (a warning) on the line
  that uses the other app, with the `app.json` to fix; set its severity with
  `check.undeclaredDependencies`. The finding is on the graph, in the
  Problems panel, and in the pages of `bca layers`.
- **Answers that fit an agent's context.** `bc_atlas_inspect` returns a part
  of the model: the objects `select` names (selectors as in `.bca.json`), a
  page of `limit` (default 50) with `next`, the relations that touch them, and
  a summary of the project. `detail: "summary"` (default) gives each object in
  a line; `detail: "full"` every member and every relation with its evidence.
- **A published, versioned schema for JSON output.** Every document of
  `bca view --format json`, `bc_atlas_view`, and `bc_atlas_inspect` names its
  shape and version in `schema` (`bc-atlas.view/1`, ...), as
  `schemas/output.schema.json` publishes them.
- **End-to-end journeys in `bca docs`.** Scenarios with the same
  `[JOURNEY]` are documented as one business process: `journey-<name>.md`
  (and `.bpmn`), stage by stage in the order of their `[REQUIRES]` and
  `[NEXT]` links, with who performs each.
- **Indexes by feature and role.** `[ROLE]` names who performs a scenario;
  the index lists scenarios by feature, role, page, and permission set.
- **Coverage of the documentation.** The index and `bca docs validate` list
  the UI tests without documentation (a `TestPage` but no `[SCENARIO]`); with
  `--app`, the index also lists the pages without a guide.
- **Support runbooks.** `[MONITOR]`, `[RECOVERY]`, and `[TROUBLESHOOT]` give a
  guide a “Support” section (`tasktroubleshooting` and `postreq` in DITA) and
  the documentation a `runbook.md`.
- **Performance in CI.** `npm run benchmark` measures time and peak memory,
  also of a save in the editor; CI compares a pull request with its base and
  fails on a regression.

### Fixed

- **The view follows a save in half the time.** On a workspace of 1,441 AL
  files, from a saved file to an updated view took about 2 s, now under 1 s.
- **Every area of the overview leads on.** The box of the smaller areas leads
  to the Modules lens and "Other apps" to the Apps lens, where they led
  nowhere. A namespace too large for areas opens to its objects instead of to
  one box of itself per column, and a namespace of several apps is one area
  per app, so each opens to all of its objects.

- The same source gives the same output on Windows and Linux: file paths
  are read with forward slashes, and generated files keep LF line endings on
  checkout.
- The apps table of `bca layers` says "objects that are not found" where it
  said "unresolved (unresolved)".
- `bca export -o -` is a usage error instead of writing a file named `-`.
- `types` in `.bca.json` is part of the schema.

### Removed

BC Atlas goes back to its core: read the AL source, show the architecture,
check it, and document it. Everything else is gone.

- **Commands:** `bca setup`, `bca run`, `bca simulate`, `bca process`,
  `bca flow`, `bca bundle`, `bca refactor`, `bca graph`, `bca update`,
  `bca plugins`, and the plugin commands `bca sync` and `bca ai`.
- **Exports:** `bca export --view explorer` (the standalone 3D explorer with
  its Git timeline) and `--view handbook`; `--handbook` of the report. The
  view keeps its 3D form.
- **The report and the knowledge graph:** `bca export --view report`
  (Markdown with a picture of each lens; `bca layers` writes the
  documentation of a repository), `--view knowledge-graph` (RDF and the OWL
  ontology), the MCP tool `bc_atlas_report`, and the `report` section of
  `.bca.json`. `bca export` writes the view as one HTML file and has no
  `--view`, `--format`, `--lenses`, `--json`, `--base-iri`, or
  `--no-evidence` any more.
- **`journey.d2`** of `bca docs generate`; the map of the links between
  scenarios is an SVG.
- **The view:** the lenses Processes, People, Requirements, Simulation,
  Process models, Flows, and Run; the Simulate and Flow menus; the flow and
  process builders; the stories of processes, people, and runs. The overview
  is three columns: screens, logic, data.
- **The plugin system**, with the built-in plugins `sync` and `ai`.
- **BC OpenBridge** (`openbridge/`).
- **Automation:** generated Git hooks, pipelines, schedules, and VS Code
  tasks, the GitHub Action (`action.yml`), the update notice, and Dependabot
  set-up. In a pipeline, call `bca check` and `bca layers --check` directly.
- **MCP tools** of all of the above: `bc_atlas_setup_plan`,
  `bc_atlas_setup_apply`, `bc_atlas_run`, `bc_atlas_update_check`,
  `bc_atlas_simulate`, `bc_atlas_simulation_define`, `bc_atlas_bundle`,
  `bc_atlas_process`, `bc_atlas_process_define`, `bc_atlas_flow_define`,
  `bc_atlas_flow_export`, `bc_atlas_refactor_move`,
  `bc_atlas_refactor_surface`, `bc_atlas_explore`, `bc_atlas_graph_query`,
  `bc_atlas_graph_render`, `bc_atlas_handbook`.
- **Settings** in `.bca.json`: `plugins`, `simulation`, `processes`,
  `processTelemetry`, `flows`, `automation`, `handbook`, `report.handbook`.
  They are ignored when present.

- **The target architecture:** `bca architecture`, `bca architecture compare`,
  and `bca architecture templates`; proposals, components and their layers,
  goals and templates, work items, extraction plans, the baseline and the
  surface file; the `architecture` section of `.bca.json`; the Components lens
  and the Architecture menu of the view; the rules of `bca check` that needed
  it. BC Atlas shows what the source has: apps, namespaces, objects, and
  procedures. `forbiddenDependencies` stays as the way to forbid a dependency.
- **"What to change, and how":** `changes.md` of `bca layers` and the story
  `architecture`.
- **The AL compiler:** compiling with `alc` or the AL Development Tools, the
  code analyzers, and the import of error logs (`--compiler`,
  `--compiler-log`, `--analyzers`, the `al` settings for them). Calls are
  resolved from the source. `al.packageCachePath` is still read to find symbol
  packages.
- **The history of `bca layers`:** `--at`, `--releases`, `--last`,
  `--refresh`, and `layers.history`.
- **The diagram views of `bca export`** (`--view project`, `module`, `object`,
  `data`, `call`, `boundary`, `contracts`, `events`, `ui`, `workflow`,
  `visibility`) with their options and `.bca.json` keys, **D2 and PDF output**,
  and the **object catalog** (`--view catalog`, `--codegraph`). A picture of a
  part of the system is `bca view --lens <id> -o <file>.svg` (or `.png`);
  `bca layers` writes a page per object.
- **MCP tools:** `bc_atlas_architecture`, `bc_atlas_architecture_explain`,
  `bc_atlas_architecture_compare`, `bc_atlas_architecture_adopt`,
  `bc_atlas_architecture_templates`, `bc_atlas_extraction_plan`, and
  `bc_atlas_generate_diagram`.
- The examples `examples/monolith` and the dependencies `graphology` and
  `graphology-communities-louvain`.

### Changed

- **`bca docs`:** the map of the links between scenarios is `link-map.svg`
  (was `journey.svg`), so it is not confused with the end-to-end journeys;
  `bca docs list --format json` and `bc_atlas_docs_list` name the features of
  a scenario `features` (was `feature`).
- `bc_atlas_inspect` returns a page of the model, not the whole model.
- `bca view --stories --format json` writes `{ schema, project, stories }`
  instead of a bare list, and `atlas.json` names its schema
  `bc-atlas.atlas/1` instead of `1`.

- The layers of `bca layers` are: the system, apps, namespaces, objects, and
  the procedures inside each object. `architecture.md` shows the apps and the
  namespaces and what depends on what. The schema of `layers.json` is
  `bc-atlas.layers/2`; a first run replaces the pages of the schema before.
- The view groups objects by namespace where it grouped by component, and
  holds objects of other apps together as "Other apps".
- The command contract (`bca help --format json`) is `schemaVersion` 2.
- `--paths` narrows `bca check` and `bca export` as it narrows the view.

## 0.27.0 - 2026-11-17

### Added

- **The BC Atlas view as an MCP App.** In a chat client that renders MCP
  Apps (Claude, ChatGPT, VS Code, Goose, ...) the MCP tool `bc_atlas_app`
  shows the interactive view inside the conversation: the graph with every
  lens, the findings, the stories, the builders for flows and processes,
  and the Architecture menu. It is the page the VS Code extension shows,
  answered by the same service, so it also changes flows, processes, the
  simulation, and the architecture. What the view exports is saved to
  `.bca/exports/`. From now on the view is released for both hosts
  together; a test keeps every request of the page answered by both.

### Fixed

- **A proposal for a large app no longer falls into one component.** Groups
  smaller than 1% of the app joined a neighbour, so in an app of 1,500
  objects or more a real module of a dozen objects counted as dust; with a
  finer `granularity` every group was that small, all of them joined each
  other, and one component was left. The limit is now at most 10 objects,
  and a group that took others in and is no longer small stays. Large apps
  get more and smaller components from the default settings too.

## 0.26.0 - 2026-11-17

### Added

- **The architecture in the view.** A new **Architecture** menu shows how
  well the architecture meets the goals of the template in use (each goal
  with its score and weight), lists the components with why each is what it
  is, takes a template into use, saves your weights as a template of your
  own, and compares the current with the target architecture: choose the two
  states and the weights, read the scores, the mapping of the components,
  the proposals that competed, and the steps with commands to copy, and make
  the target the architecture of the project. The panel of a component says
  **Why this component**, the panel of an object **Why in …**. An exported
  file carries the comparison it was exported with.

### Changed

- Components named after the same word are told apart by the namespace or
  folder most of each is in (`Posting (Sales)`) before a number is used.

## 0.25.0 - 2026-11-17

### Added

- **Why a component is what it is.** A proposal remembers for every object
  the step that placed it (its coupling, the shared core, a small group that
  joined, a neighbour by namespace, folder, or ID, a permission set that
  follows what it grants, kept, ...) with the numbers that step looked at,
  and for every component what it is named after, what its objects agree on,
  and every threshold that applied. `bca architecture --explain` takes an
  object or a component, the report has **Why these components**, and the
  MCP tool `bc_atlas_architecture_explain` answers both for an agent.
- **Current and target architecture.** `bca architecture compare` puts the
  architecture as it is (the namespaces, folders, and apps of the source, or
  what `.bca.json` configures) next to the one it should be (configured, the
  proposal, or the best of several proposals): both scored from 0 to 100
  with the same weighted goals, how the components of one become those of
  the other, the objects that have to move with the command for each, and
  the steps in order. `--write` makes the target the architecture of the
  project.
- **Goals with weights, and templates.** Twelve goals say what is preferred
  (cohesion, modularity, layering, no cycles, data ownership, extractable,
  stable dependencies, size, following namespaces, folders, and apps, few
  moves); `--weight <goal>=<n>` and `architecture.goals` weigh them. A
  template bundles the weights with the settings of the proposal: six
  presets (`balanced`, `follow-structure`, `by-coupling`, `layered`,
  `modular-monolith`, `small-steps`) and your own, which can extend another
  and live in `.bca.json` or in a file several repositories share.
  `bca architecture templates` lists, uses, saves (`--save <name>`: the
  settings as they are), and removes them.
- **For agents**: the MCP tools `bc_atlas_architecture_compare`,
  `bc_atlas_architecture_templates`, and `bc_atlas_architecture_adopt`, and
  `template`, `weights`, and `size` on `bc_atlas_architecture`, which now
  also returns the score of the architecture for every goal.

### Changed

- **Names of components no longer clash.** Names are compared without case
  everywhere. Two components that would get one name are told apart by what
  they are: the level above first (`Sales Setup`, `Purchase Setup`), then
  the app, and a number only last. `architecture.proposal.naming` renames
  components (`rename`), chooses what tells them apart (`qualify`), and
  keeps a component from sharing its name with an app, a module, or a
  namespace it only partly covers (`avoid`).

## 0.24.0 - 2026-11-17

### Added

- **Triggers of your own.** A flow no longer runs on one of five triggers
  only: any other name under `automation.triggers` is a trigger of your own,
  started by pipeline events (`push`, `pull-request`, `tag`, `release`,
  `manual`, with `branches`, `paths`, and `tags`), by a `cron`, by a Git
  `hook` (`post-merge`, `post-commit`, ...), or by its name only
  (`bca run --trigger <name>` from a script of yours).
  `bca flow define --trigger/--untrigger` defines them, the builder has
  **New trigger…** and a form on every trigger node, `bca setup` keeps them
  and installs those that are a hook, and `bca flow export` writes a
  pipeline that starts on them, finds out which trigger it was, and delivers
  the way that trigger says.
- **Documentation profiles.** What the layered documentation writes, and
  how, is set under `layers` in `.bca.json`: `pages` (which kinds of page,
  which lenses and stories), `scope` (apps, components, namespaces, object
  types, names to leave out), `sections` (which sections of each kind of
  page, in which order), `titles` and `language` (`de`: the headings,
  tables, and fixed texts in German), `names` (file and folder names by
  pattern; every link follows), and `templates` (a Markdown file per kind
  of page with placeholders for the title, the summary, the picture, and
  each section). Named
  `profiles` write several documentations from one source, each to a folder
  of its own: `bca layers --profile <name>`, the `profile` argument of
  `bc_atlas_layers`, and the option `profile` of a `layers` step in a flow.
  Without any of these keys the pages are byte for byte what they were.

- **Undo in the builder** (the button, or Ctrl+Z), for flows and for
  processes: the last change is taken back as one checked operation.
- **`bca flow export --to azure-devops`** writes a flow as a pipeline of
  its own for Azure Pipelines (`azure-pipelines.bc-atlas-<flow>.yml`); the
  builder has **For Azure Pipelines** next to For GitHub Actions.
- **How sure the telemetry is.** Mining and the run say how the events
  found their step: only one step can have them, by who did them, or only
  by where the case was. When a third or more are of the last kind, the
  finding `process-telemetry-uncertain` says that the times are an
  estimate. The guide has a sketch in AL for sending one event per step.

### Changed

- **The canvas of the flow builder is React Flow** (`@xyflow/react`, MIT,
  vendored: nothing is loaded from the internet) instead of a canvas of our
  own, with BC Atlas' nodes for triggers, flows, and artifacts on it. New
  with it: a minimap, zoom and fit controls, touch, Shift-drag to select and
  remove several nodes at once, wires that show while they are pulled
  whether they may end where they are, and the buttons of a node and the
  choice on a wire as the library's own toolbars on what is selected. The flows, `.bca.json`, and `bca run`
  are as before. An exported view (`bca export --view app`) is about 410 KB
  larger for it.
- `bca run --trigger` and the MCP tools take any trigger name, not only the
  five built-in ones.

- **A change to the flows or the processes no longer reads the project
  again.** In VS Code the graph is read again on the analysis that is
  there, so a wire or a step is as fast on a large project as on a small
  one. A change to anything else in `.bca.json` reads the project as
  before.
- A custom dimension and an event id of the app are taken with or without
  the prefix Business Central may give them (`al`).
- An exported view refuses a change the project would refuse (a place that
  is saved twice, a file of the wrong kind, a step that comes after a step
  that is not there) instead of keeping it for later.

## 0.23.0 - 2026-11-15

### Added

- **Processes: how the company works with the app.** A process is a model
  in lanes, as in BPMN (`"processes"` in `.bca.json`): every step in the
  lane of the role that does it, with the process test or recording that
  shows it works, and what it comes after; a wire with a name is one way
  of several.
  - **Telemetry gives the time.** With exported telemetry of Business
    Central (`processTelemetry.path`, `--telemetry`; or `processTelemetry.appId` and
    `BCA_TELEMETRY_API_KEY` to ask Application Insights), mining and the
    run have the cases, how long a case takes, the ways really taken
    (the variants), per step how often and how long, and per way how
    long the work waits. Findings from it: where the work waits longest,
    rework, a step that is far slower than the others, a way that is
    gone and not in the model, a step that is never seen.
  - **Loops**: a wire may lead back to an earlier step, in the builder,
    in `.bca.json`, and from BPMN.
  - **Process mining**: `bca process --mine` discovers the processes as
    they are from the process tests and the recordings of Business
    Central: the order, the role that performs each step, the handovers,
    and the events of each step (clicks, pages opened, code run, reads,
    writes). `bca process define --adopt` takes one as a model.
  - **The run** is the test and the demonstration: `bca process run`
    walks each process with the people of the simulation and says who
    performs a step, what stops a lane (the missing permissions), and
    where the work changes hands. It exits with 1 when a process stops.
  - **What to improve**: a step that is blocked, done by another role,
    unstaffed, or unproven; a lane that is no role; work that goes back
    and forth; steps the tests have and the model has not; an order the
    app does not allow. Each with what to do.
  - **The process builder** (**Flow → Open the process builder**): lanes
    to build on. Take a mined process, drag process tests and recordings
    into the lanes, drag a step to another lane, pull wires between
    steps, name the ways, and **Play** the process on the graph.
  - **The lens Process models**, a story per process, and the findings on
    its steps.
  - **BPMN 2.0** out (`bca process export`, **BPMN** in the builder) and
    in (`bca process define --import`).
  - The MCP tools `bc_atlas_process` and `bc_atlas_process_define`.
  - Guide.

- **Flows: your own workflows.** A flow says what to make from the source,
  when, and where to save it: an id, the triggers it runs on, and steps,
  each one artifact with its place and options (`"flows"` in `.bca.json`).
  The artifacts are everything BC Atlas makes: `layers`, `report`,
  `handbook`, `catalog`, `docs`, `simulate`, `check`, `view` (any lens or
  story as a picture, a page, or data), `diagram`, `app`,
  `knowledge-graph`, and the tasks of plugins. The same artifact can be
  made more than once, with other options, in other places.
  - **The Flow menu of the view** is the builder: a flow with its
    triggers, its steps with a form for the options of each artifact, the
    order of the steps, the sync mode of each trigger, and **Run now**. In
    VS Code a change is written to `.bca.json`; an exported view saves the
    changes as `flow-changes.json`.
  - **The steps of a flow are a graph.** A step can come after others
    (`"id"` and `"after"`, or `--id` and `--after`), if each of them
    passed (the default), failed, or always. `bca run` runs every step
    after those it waits for and skips one whose condition does not hold:
    "write the pages only when the health check passed", "save the report
    when it failed". Steps that wait in a circle are not valid. A flow
    written as a list is unchanged: every step starts with the flow.
  - **The flow builder** (**Open the builder** in the Flow menu) opens on a
    **canvas** to place and wire freely: every trigger, flow, and step is
    a node with ports. Drag nodes from the palette onto the canvas and pull
    wires: a trigger into a flow, a flow into the steps it starts with, a
    step into those that come after it. Wires branch and join, a click on
    a wire says when it holds (passed, fails, in any case), and a wire
    that would close a circle is refused. Select a node or a wire and
    remove it, double-click a node for its form, pan and zoom. A node no
    wire leads to stays on the canvas, in no flow; steps that leave a flow
    together keep their wires and come back together. Where
    the nodes are is kept in `.bca/flow-canvas.json`.
  - **One rule for a step that is removed**, in a flow and in a process,
    wherever it is removed (the canvas, a form, `--unstep`, an agent):
    the way closes around it, and what came after it comes after what it
    came after, on the condition it had. A step that came after nothing
    else starts the flow, and BC Atlas names it. Taking a wire away
    leaves a step in no flow, kept on the canvas with what ran only
    through it. The earlier lanes board of the builder is gone: its
    place is taken by the processes.
  - **The lens Flows** shows them as a diagram: the trigger that starts a
    flow, the artifacts it makes, and where each is saved.
  - **`bca flow`** shows the flows and the catalog of artifacts
    (`--artifacts`); **`bca flow define`** changes them (`--flow`,
    `--step`, `--to`, `--set`, `--at`, `--up`, `--down`, `--unstep`,
    `--remove`, `--deliver`, `--from`). A flow that is not valid is never
    written.
  - **`bca run`** runs the flows of a trigger after its tasks and delivers
    what they save with the sync mode of the trigger; `--flow <id>` runs
    one by name. The pipeline `bca setup` writes knows their places.
  - **`bca flow export --flow <id>`** writes a flow as a workflow of its
    own for GitHub Actions (`.github/workflows/bc-atlas-<flow>.yml`): it
    runs on the events of the flow's triggers (pull requests and pushes,
    the schedule, by hand) and delivers what the flow saves as the sync
    mode of the trigger says (verify, artifact, pull request, commit). The
    Flow menu has the same as **Export → For GitHub Actions**, and agents
    the MCP tool `bc_atlas_flow_export`.
  - The MCP tool **`bc_atlas_flow_define`**, and `flows` on `bc_atlas_run`.
  - Guide.

## 0.22.0 - 2026-11-12

### Added

- **The overview: how it works.** The view opens on a new lens. It shows
  how the app works in columns with their titles, from left to right:
  people, processes, screens, logic, data. Lines are quiet (no arrows, no
  colors; a line runs from a column on the left to one on the right), and
  a click lights the way of what is selected: a process test with who
  performs it and everything it touches, an object with what uses it,
  what it uses, and the process tests that touch it. Permission sets,
  enums, and test codeunits are not part of it. Above 48 objects a box is
  an area (a component, a namespace, or an app) with the number of objects
  it holds, and a double click goes into it. `bca view --lens overview`
  writes it as text in the order of the columns, or as a picture.

- **How it is connected, what to change, and how.** `bca layers` now
  answers these on two new pages. `architecture.md` shows the apps of a
  repository and what each uses of the others (declared, undeclared, not
  found), the components in their layers with what depends on what, and
  the tables written from outside their component, each part with a
  picture. `changes.md` lists every change to the architecture the
  analysis finds, the most important first: decide on an architecture,
  declare a dependency between apps, break a cycle, resolve a dependency
  the wrong way, let a component own its table, narrow the public surface,
  extract a component as an app. Each change says why, gives the steps and
  the effort, and names the command when BC Atlas can do it. The first
  page starts with where to read, and the page of an app, a component, a
  namespace, and an object names the changes about it. The command says
  where to start and what there is to change.
- **The list of changes is part of the atlas** (`changes` in the
  `atlas.json` of the documentation): the story **What to change, and
  how** of the view walks through it on the graph, and
  `bca view --story architecture` prints it. It replaces the story "Dependencies the wrong way" and is
  there also when nothing is to change.
- **MCP tool `bc_atlas_layers`**: writes or checks the documentation and
  returns the changes.
- `bca` without a command starts with where to begin.
- Component nodes carry `cohesion` (how much of the coupling stays inside,
  in percent) and `cycle`; the summary of the architecture carries
  `inside`.

### Changed

- **Less noise in the view.** The lens menu lists the lenses under what
  they answer (how it works, structure, parts, people and rules, quality),
  one line each. A lens opens in the form it reads best in: the overview,
  processes, people, requirements, the simulation, runs, components, and
  apps as a diagram, the rest in a plane; `--form` and the address of the
  view still say otherwise. The legend of the overview starts folded.
- The story of the system starts with how it works.
- `bca view` without `--lens` and with a picture or `--inside` shows the
  overview, no longer the System lens; `--lens system` gives that.
- Object nodes of test codeunits carry `test: true`.

## 0.21.0 - 2026-11-11

### Added

- **`bca bundle`: everything as one artifact.** One folder and one ZIP file
  with a manifest: validation (the health check), the simulation, a snapshot
  of every process test, the layered documentation with the view, narrative
  pages when a model is set up, and the test results (`--test-results`,
  JUnit or xUnit XML) and build outputs (`--include`) it is given.
  `bundle.json` names the commit, every step with its result, and every file
  with its hash. Exit code 1 when a step failed; the bundle is written all
  the same. MCP tool `bc_atlas_bundle`. See The bundle.
- **Simulate on recordings.** With `simulation.recordings` (or
  `--recordings`) the agents perform the recordings of Business Central as
  well. What really ran says what it takes: Execute on the pages,
  codeunits, and reports on the call stacks, and the table right of every
  read and write. A recording with the title of a process test adds what
  really ran to that test; any other recording is a process of its own, so
  a process can be simulated before anyone wrote a UI test for it.
- **Snapshots from the source.** `bca simulate --snapshots <folder>` (or
  `simulation.snapshotDir`) writes one fact snapshot per process test in the
  schema of the recordings: its steps as phases, what each step needs as
  technical steps, and who performs it.
- **A run of the simulation, step by step.** A run shows how the result
  came about: one person performs the assigned process tests, and each step
  shows where the person is. The picture is built by it: it starts with the
  person, every step adds the process test and the objects it needs, and
  where the person is stopped the step says which permission is missing and
  what to add. In the view under **Simulate › Run, step by step**; in the
  terminal and for agents as the stories `run:<person>` of `bca view` and
  `bc_atlas_view`; in `bca layers` and `bca bundle` as one page per run
  with its picture. The new lens **Run** is the canvas of all runs.
- **Simulate and build in one place.** The Simulate menu of the view builds
  the bundle (in VS Code), and the bundle has the step **Runs, step by
  step**.
- **Simulate in the view says what stops it.** The menu lists the findings
  of the simulation at the top, each one click from the person or the
  process test it is about, and **Start from the process tests** writes the
  company the tests describe as the start of your own.

## 0.20.0 - 2026-11-11

### Added

- **`bca layers`: the layered documentation, in sync with the source.** The
  system explained from the whole down to each procedure: one page per app,
  component, namespace, and object, each with a picture and a sentence that
  says what it is; the procedures, triggers, and events of an object with
  what each reads, writes, and calls; and lenses, stories, and findings
  across them. Every page links one layer up and one layer down. See
  [Layered documentation](./docs/layers.md).
  - **In sync.** The same source gives the same files, byte for byte, so a
    run writes only what changed and removes what it no longer writes.
    `--check` writes nothing and fails when the pages are behind the
    source. `layers` is a task of `bca run`, with `layers.outputDir`,
    `pictures`, `history`, and `view` in `.bca.json`.
  - **The source as it was.** `--at <commit, tag, or release>` records the
    same pages for that state below `history/`, read from a temporary
    checkout; `--releases` records every release not recorded yet.
    `history/README.md` lists the states and what changed from each to the
    next: objects added, removed, and changed, relations, and findings new
    and fixed. A recorded state also holds `view.html`, the BC Atlas view
    of it to open in a browser.

- **BC Atlas AI, an optional built-in plugin: narrative documentation
  written by a language model, from facts.** BC Atlas itself still calls no
  model. The plugin `ai` is the one place one is called, through one
  OpenAI-compatible endpoint, so a gateway routes to any model of any
  provider. See BC Atlas AI.
  - `bca ai context` prints the **grounding** of a subject (the system, or a
    process of the battle test): steps with what each needs, who performs
    or is blocked, requirements, what the recording of Business Central
    shows, findings with fixes. No source code. It calls no model.
  - `bca ai write` writes one page per subject next to its grounding, and
    again only when the grounding, the model, or the language changed, so a
    run without changes calls no model. `--dry-run` says what would be
    written.
  - Settings: `ai.endpoint`, `ai.model`, `ai.outputDir`, `ai.language` in
    `.bca.json`, or `BCA_AI_ENDPOINT` and `BCA_AI_MODEL`. The key comes
    from `BCA_AI_API_KEY` only, never from a file.
  - The `ai` task of `bca run`, and the MCP tools `bc_atlas_ai_context` and
    `bc_atlas_ai_write`.
  - Plugins get `context.services.atlas()`: the whole graph.
- **Define the simulation, from the view, the terminal, and an agent.** The
  company of the battle test is changed by operations instead of by hand:
  add or change an agent, a role, a task group, or a requirement, remove
  one, ground a process test on a recording. Each change runs the simulation
  at once, and what is not valid never reaches `.bca.json`. See
  Define the simulation.
  - **Simulate**, a menu next to Story in the toolbar of the view: the
    company, its agents and roles, and a form for each; **Define…** on the
    card of a person, a role, or a requirement. In VS Code a change is
    written and the graph shows the new result; an exported file saves the
    changes as `simulation-changes.json`.
  - **`bca simulate define`**: `--agent`, `--role`, `--task-group`,
    `--requirement` with their fields, `--remove`, `--ground`, `--init`,
    `--from`, `--dry-run`. Without options it shows the simulation.
  - **`bc_atlas_simulation_define`**, an MCP tool that takes the operations
    and returns the definition and the result of the run.
- **The Simulation canvas.** A new lens shows the company as one picture:
  people, their roles, the process tests each role does or must not do, who
  is blocked, the requirements the tests prove, and the recordings they
  stand on. Roles are nodes of the graph.
- **Grounding.** A process test stands on the recording of the same process
  in Business Central (by title, or `simulation.grounding`). Where the test
  and the recording go through different objects is the finding
  `grounding-differs`; a named recording that is not there is
  `grounding-missing`.

### Fixed

- **The 3D form is in space.** It looked like the 2D graph seen from the
  side. Now the eye stands closer, so what is in front is clearly larger;
  nodes are balls with light on them; relations behind are fainter and
  those in front stronger; the graph stands over a floor of rings and
  spokes and turns slowly until you turn it, point at it, or select a
  node. Pictures of `bca view --form 3d` show the same.

## 0.19.0 - 2026-11-11

### Changed

- **The app is one view: a toolbar and the graph.** The pages, the list of
  contents, and the tabs are gone, in VS Code and in the file `bca export`
  writes. The AL source is the only fact; everything BC Atlas reads from it
  is one graph, and the toolbar decides which part of it shows, in which
  form, and what stands out. See [The BC Atlas view](./docs/vscode.md#the-bc-atlas-view).
  - **One graph.** Apps, components, namespaces, objects, the rules of the
    health check, process tests, the people who perform them, and
    requirements are nodes; what they do with each other are relations, one
    per kind (reads, writes, calls, permits, depends on, the wrong way,
    touches, performs, blocked, ...). A node keeps its identity everywhere:
    select an object, switch the lens, and it is still selected.
  - **Lenses** show a part of it: System, Components, Apps, Modules, Data,
    Calls, Events, Contracts, Pages, Permissions, Visibility, Findings,
    Processes, People, Requirements. A lens with nothing in it is left out.
  - **Three forms on one canvas, for every lens:** a 2D graph, a diagram
    (the same nodes as boxes in layers, in the direction of their relations,
    with relations routed between the boxes), and a 3D graph. Selection,
    search, and what is hidden stay when the form changes.
  - **Open an object:** a double click shows it from the inside, its
    procedures, triggers, and events as nodes and what each of them does
    with other objects; a double click on a procedure goes to its line.
  - **Check** puts every finding on the nodes it is about: health rules, AL
    compiler and analyzer findings, architecture violations, and what blocks
    a person in the battle test. The card of a node lists its findings with
    the fix.
  - **Stories**, generated from the source, walk through the graph step by
    step, each step with a text and the nodes it is about: what the system
    is, one story per process (its tests in order, every step on the objects
    it touches), who can do what, what to fix, and the dependencies that
    point the wrong way. Play a story to demonstrate, save it as Markdown to
    document.
  - **Everything exports:** the picture as PNG or SVG, the graph as JSON,
    nodes and relations as CSV, a lens and all stories as Markdown, and a
    link: the whole state of the view is in its address.
  - **In step with the source:** in VS Code the graph is read again when a
    file is saved and keeps its lens, form, and selection; the object of the
    active editor is the selected node (`bcAtlas.followEditor`); **Go to
    source** opens a node at its line; **Live** says what the graph is read
    from and saves a proposed architecture or the baseline.
- **`bca view`: the view without a window.** Everything the toolbar does is
  an option, and every export a format, so the terminal, a pipeline, and an
  agent get what the app shows: `--lens`, `--inside`, `--focus` with
  `--depth`, `--find`, `--hide`, `--off`, `--check`, `--story` with
  `--step`, `--stories`, `--color`, `--size`, `--group`, and `--format`
  `text`, `json`, `md`, `csv`, `svg`, `png`, or `link`. Pictures come in
  every form (`--form 2d`, `diagram`, `3d`), light or dark, drawn without a
  browser, the same every time. Without options it lists the lenses and
  stories of the project; `--format json` prints the whole graph. One
  implementation draws the page and writes these files
  (`src/app/ui/scene.js`, `graph.js`). The MCP tool `bc_atlas_view` gives
  agents the same.
- **Navigation without a jump.** Every node leads on: a double click goes
  into an app, a component, or a namespace (its objects), into an object
  (its procedures), or to the lens a person, a process test, a requirement,
  or a recording lives in. A trail next to the lens says where the view is
  (`Components › Core › CON Item`), and every part of it is one click back.
  **See in** on the card of a node lists the other lenses it is in and
  changes the lens around it. A node that is in the picture before and
  after a step stays where it is; between 2D, Diagram, and 3D the nodes
  glide and the camera turns; the picture fits next to the card of the
  selected node, not under it; the Back and Forward keys of a browser
  follow every step. Keys: `[` `]` the lens before and after, `Backspace` one step
  up. `bca view --inside` takes an app, a component, or a namespace too.
- **Plugins add to the graph.** The new contribution `atlas` lets a plugin
  put nodes, relations, lenses, findings, and stories into the one graph;
  they show in the view, in `bca view`, in the MCP tool `bc_atlas_view`,
  and in every export, like those of BC Atlas. See
  What a plugin adds to the graph.
  `bca view --lens` accepts the lenses of plugins.
- **Recordings of Business Central are in the view.** The built-in plugin
  `sync` adds the lens **Recordings**: the channels, every recorded process
  with its state (in sync, or why it waits), and the AL objects it runs
  through and changes. A recording that waits for a sync is the finding
  `sync-outdated` on its node, and the story "What runs in Business
  Central" walks through every recording phase by phase. The purchasing
  example has two recordings.
- An export of a lens (JSON, CSV, Markdown) holds what shows: what the
  legend hides is left out, and findings come the most severe first.
- The exported file is much smaller (the example with three apps: 120 KB
  instead of 940 KB; 3,150 objects with 11,000 relations: 300 KB) and opens
  in half a second.
- VS Code: **Open a Lens…** replaces Open Page…, **Show This Object from the
  Inside** replaces Diagram of This Object, **Show the Components** replaces
  Propose an Architecture. The side bar opens the view and has no list.

### Removed

- The pages of the app: Overview, Health, Architecture, component pages,
  Dependencies, Diagrams with settings, Objects, object pages, and Docs, and
  with them the table form, saved views, and the visibility canvas of
  circles. What they showed is in the graph: as lenses, as facts and
  findings on the card of a node, and as stories.
- In the app: the 3D explorer with its timeline, the handbook pages, and the
  user guides. They are still written as files: `bca export --view explorer
  --history`, `bca export --view handbook`, and `bca docs generate`.
  `--history` no longer applies to `bca export --view app`.
- Choosing a grouping for a proposed architecture in the app, and keeping a
  component or excluding an object from shaping. Set `architecture.proposal`
  in `.bca.json` or use `bca architecture --propose`.

## 0.18.0 - 2026-11-10

### Added

- **Plugins** (plugin API 1): a plugin declares in
  `plugin.json` what it contributes — commands (`bca <plugin> <command>`),
  tasks for `bca run` (placed with before/after, outputs included in verify,
  stage, artifacts, and pull requests), health rules for `bca check`, MCP
  tools, hooks (`run:before`, `task:after`, `run:after`, `check:after`), and
  extension points for other plugins. Code runs only when a contribution is
  used, through `activate(context)` with the project, its config section, a
  log, and services (architecture model, docs renderer). Plugins come built in
  (`plugins/`), from npm (`bc-atlas-plugin-*` dependencies, no configuration),
  from `"plugins"` in `.bca.json`, or from `BCA_PLUGINS`.
- **`bca plugins list|show|doctor|new`**: see what a project's plugins
  contribute, check every declared contribution, and start a plugin from a
  working template.
- **Built-in plugin `sync`** (formerly the separate bc-atlas-sync repository,
  imported with its history into `plugins/sync`): Business Central process
  recordings (clicks, writes, AL call stacks as fact snapshots) synced into
  documents, BC Atlas UI tests, the architecture layer, and a process index —
  `bca sync plan|run|status|describe`, the `sync` task (before `docs`), the
  `sync-outdated` health rule, the `bc_atlas_sync_status` MCP tool, and the
  extension points `sync.sources` and `sync.formats`. Includes the BC Atlas
  Sync AL extension, its tests, and the Playwright run.
- **Visibility view** (`bca export --view visibility`): what is public,
  internal, or local, in three levels and three colors. Every app, object,
  procedure, event, and table field is a data point with its level: public
  (other apps can use it), internal (this app), local (this object). A
  relation is as wide as the border it crosses. Where the uses found need
  less, a dashed border says what the data point can be: a procedure nobody
  calls from outside its object can be local, a codeunit no other app uses
  can be `Access = Internal`. One box per object by default,
  `--expand-procedures` for every member inside its object, `--focus` for a
  part, `--format json` for the data points and uses. Also in
  `bca export --view report --views ...,visibility` and in the MCP tools.
- In VS Code and the offline app the visibility view opens as a **canvas**:
  graphs in graphs. An app holds its objects, an object its members, and a
  procedure the data points it uses and that use it, which open again,
  without an end; local sits at the core of every circle, public at the rim.
  Click a circle to go into it, search by name, show only some levels, and
  switch to the diagram of boxes. See
  Architecture diagrams.
- **Dashboard**, the page where VS Code and the offline app now open: every
  content in every form. Pick what to look at (a diagram view, the
  components of the architecture, the objects, the apps, the health
  findings) and how (2D graph, 3D graph, table, and for diagram views their
  diagram), independently. A diagram view can be a 3D graph, the
  architecture a table, the objects a graph. The filter and the tools are
  the same for all: filter by name, type, group, and kind of relation, show
  only a node and its neighbors, hide nodes, size them by a number, put them
  where you want them, sort the table, save a PNG or CSV. **New view from
  this** keeps what you see under a name in My views. See
  [The Dashboard](./docs/vscode.md#the-dashboard).
- **One list instead of tabs.** The pages (Overview, Health, Architecture,
  Dependencies, Diagrams, Objects, Docs) are no longer tabs: one list on the
  left holds everything by topic, the contents of the Dashboard next to the
  page of the same topic, with a filter above it. Every page works as
  before. In VS Code the panel has this list too, so the BC Atlas side bar
  is a set of shortcuts and no longer the only way to a page.
- Every page says what it is read from: **Sources** below the list (AL files
  and objects, apps, symbol packages, AL compiler, settings), and for a
  content of the Dashboard what that content reads.
- **Battle test: simulate the use in your company.** `bca simulate` lets
  agents with the roles, permission sets, and task groups of your company
  perform the process tests of the app (the AL UI tests with `[SCENARIO]`)
  step by step. For every step it follows the code behind it and checks what
  the agent needs: Execute on the page and on every codeunit, page, or report
  the code calls or runs, the table-data rights for what it reads and writes,
  and the codeunits of event subscribers. One run is an automatic test (exit
  code 1 when a role is blocked, or can do what it must not), a process test
  (does each use case run end to end across roles?), and the data the
  documentation is written from: who can do what, an explanation of every
  permission a step needs, the permissions a role holds but no task needs,
  and a fit-gap analysis of your requirements against the app (fit, gap in
  permissions, nobody assigned, not proven by a process test, not in the
  app). Describe the company under `simulation` in `.bca.json` (`roles`,
  `agents`, `taskGroups`, `requirements`, `mustNot` for segregation of
  duties) or in a file (`--company`); without it, every combination of
  `[PERMISSIONS]` in the tests is a role. Text, Markdown, or JSON, in English
  or German. Also a task of `bca run` (`simulate`, report in
  `docs/simulation`), a page of **Docs** in VS Code and the offline app, and
  the MCP tool `bc_atlas_simulate`. See Battle test
  and the new purchasing example (`examples/purchasing-app`,
  report).
- The model keeps which rights a permission grants only indirectly
  (`indirectRights`: `tabledata "X" = Ri` reads directly and inserts
  indirectly).

### Changed

- `bca setup` (and `bca update`, which runs `setup apply --from-config`) keeps
  the tasks it does not ask about in their triggers: plugin tasks, `simulate`,
  `handbook`, and `diagrams` were dropped before.
- A group in a diagram is at least as wide as its name.
- **Docs** and **Handbook** are one page in VS Code and the offline app. The
  list shows the system handbook first, then the user guides and test cases
  from UI tests. **Sources** beside each page says what it is read from. The
  page is there without UI tests too. Old `#/handbook/...` links open the
  same page in Docs.
- Every handbook page starts with **Based on:**, the parts of the AL code it
  reads. The overview ends with a **Sources** table: AL files and objects,
  apps, symbol packages with versions, the AL compiler, the architecture, and
  `.bca.json`.

### Fixed

- An object's `properties` are its own. The properties of a group, repeater,
  grid, cue group, action group, view, request page, rendering layout, field
  group, or `modify(...)` inside it no longer count as the object's, so the
  caption of a page is the page's `Caption`, not that of its last captioned
  group (the same for `ApplicationArea`, `Editable`, `ToolTip`, `Visible`,
  and `SourceTableTemporary` of a request page). An XMLport element no
  longer lists the properties of its attributes.
- Objects, table fields, page fields, and procedures whose header is split
  by `#if` (`#if X` / `table 50100 "A"` / `#else` / `table 50101 "A"` /
  `#endif` / `{ ... }`) are in the model. They were missing: a table declared
  this way did not exist, nor did its fields. Each is there once, with the
  header of the first branch (`#if`): ID, name, type, source expression,
  access modifier, parameters, return type, and attributes. Its
  `conditionalSymbols` names the condition of that branch. The body is shared,
  so its properties, fields, and code count as usual. What the other branches
  refer to still becomes a relation with the condition of its branch: the
  interfaces of an `implements` list, the record types of parameters, and a
  base object that differs by branch.
- A relation found in the shared body after `#endif` of a procedure with a
  split header no longer carries the condition of the last branch (`else`).
- A wildcard permission (`tabledata * = RIMD`, `codeunit * = X`) is a
  wildcard, not a reference to a missing object named `*`: no
  `unresolved-reference` diagnostic, and it no longer counts as unresolved
  in `bca check`. In the model its edge has `wildcard: { type }` instead of
  `unresolved: { name: "*", type }`. Diagrams draw it to a node of its own
  (`table *`) instead of "External / unresolved", the handbook lists it as
  `table *` and knows that `tabledata *` covers every table, and the
  dependency explorer and the knowledge graph no longer show an external
  object `*`. A quoted `"*"` stays the name of an object.
- The permission set of the warehouse example lacked Execute on the codeunit
  that subscribes to `OnRequestProcessed`. The battle test found it: with
  `WAREHOUSE PROCESS` alone, the Process action would have failed.
- `bca run --tasks` and the MCP tool `bc_atlas_run` accept the `handbook`
  task, as `.bca.json` triggers already did.
- The `header` of a procedure or trigger is its declaration line only:
  `local procedure Plain(var R: Record Customer): Boolean`. It included the
  `var` section (`... : Boolean var L: Integer`), and a comment or `#pragma`
  between the declaration and its variables or `begin`.
- A procedure or trigger whose body is split by `#if` (`procedure A()` /
  `#if X` / `var ... begin ... end;` / `#else` / `begin end;` / `#endif`, or
  branches that open the body and share its end) has a body: `hasBody` is
  `true`, so it has a complexity and counts as code. It read as a declaration
  without a body, with the whole body in its `header`. Its statements are one
  condition with a path per branch, followed by what all branches share, so a
  contract check sees it as conditional. Without the AL compiler the branches
  are not evaluated: the calls, variables, and complexity of all of them count.

## 0.17.0 - 2026-11-06

### Fixed

- Far fewer "references ambiguous table ..." warnings. When a package cache
  holds several versions of the same app (Base Application 26.5 and 27.0),
  only the newest loads, as the AL compiler picks it; the older ones are
  listed as `symbol-package-superseded` info. When the workspace contains the
  source of an app whose compiled `.app` also lies in a package cache (App A
  in the `.alpackages` of App B), the source wins and the package is listed
  as `symbol-package-shadowed`. A reference that is still ambiguous now names
  the objects it matches: type, ID, namespace, app, and version.
- `internal-access` ("uses 1 internal object(s) of …; use a public object of
  the other component") no longer fires for `Access = Internal` objects used
  by another component of the same app. `Access = Internal` hides an object
  from other apps only, and the AL compiler allows it within the app. Set
  `architecture.internalAccess` to `"component"` for the strict reading, when
  you plan to split components into apps of their own (the monolith example
  does). `exposes` still limits what other components may use either way.

### Removed

- The quality rules of `bca check` that the AL analyzers already report:
  `missing-data-classification`, `missing-tooltip`, `obsolete-without-tag`,
  `obsolete-without-reason`, and `high-complexity` (with
  `check.maxComplexity`). With the AL compiler available, `bca check` runs
  the analyzers of `al.codeAnalyzers` (CodeCop, UICop, AppSourceCop,
  PerTenantExtensionCop, LinterCop) and reports their diagnostics, so the same
  problem no longer shows up twice. `undocumented-public-api` stays, as no
  analyzer checks `///` summaries. The metadata (captions, ToolTips,
  complexity, obsolete state) stays in the model, the catalog, and the
  handbook.

## 0.16.0 - 2026-11-06

### Added

- You decide what the architecture proposal takes into account and how it
  builds components: `architecture.proposal` in `.bca.json` sets the grouping,
  the structures it starts from (`startFrom`), relation kinds that never shape
  components (`ignore`), how finely it splits (`granularity`,
  `appGranularity`), whether a shared core forms (`sharedCore`), components
  you define yourself (`keep`), objects that should not shape components
  (`exclude`), and which moves it lists (`moves`). `bca architecture
  --propose` has `--start-from`, `--ignore`, `--granularity`, and
  `--shared-core`, and the MCP tool and the app take the same settings.
- Every proposal says how it was made (`proposal.basis` in JSON, **How this
  proposal was made** in the reports, **What was considered** in the app):
  which objects and relation kinds shaped it, their weights, the settings, and
  whether each value came from `.bca.json` or an option.
- `schemas/bca.schema.json` describes `.bca.json`; the VS Code extension
  applies it, so `.bca.json` gets completion and checks.
- The system handbook (`bca export --view handbook`, the `handbook` task of
  `bca run` and the GitHub Action) explains an app across all its objects, on
  pages generated from the source:
  - what it consists of: apps, components, object types, central objects
  - its events, with publishers and subscribers
  - its data: who inserts, modifies, deletes, and reads each table
  - its permission sets, and the tables none of them covers
  - its interfaces, with implementations and enum bindings
  - what users can open, by usage category, and its APIs
  - its code health: complexity, size, obsolete code, documentation coverage

  See `docs/handbook.md` and `examples/handbook`.
- The handbook links object names to their pages in the object catalog: use
  `--catalog <folder>`, or `handbook.catalog` in `.bca.json`. `bca run` links
  them on its own when the same run writes the catalog.
- The app and the VS Code panel have a **Handbook** page. Object names there
  open their object page.
- Objects from symbol packages (`.app`) carry metadata too: caption, access,
  obsolete state, data classification, kind, and size, read from
  `SymbolReference.json`. Objects that newer symbol files nest under
  `Namespaces` are read as well.
- The handbook in German: `--language de` (`handbook.language`). The terms
  follow the German Business Central client, and the app and the VS Code
  panel switch between English and German.
- `bca export --view report --handbook` (`report.handbook`) adds the handbook
  to the report, linked to the catalog with `--codegraph`. The new MCP tool
  `bc_atlas_handbook` lets agents read it.
- `bca architecture --explain <object>` and **Why in …** on the app's object
  page explain where an object belongs: the selector that assigns it and its
  coupling to each component.
- The app edits what the proposal considers. **Keep component** and
  **Release component** change `architecture.proposal.keep`; **Exclude from
  shaping** and **Shape components again** change `architecture.proposal.exclude`.
- `bca check` has quality rules that read the objects' metadata:
  - `missing-data-classification` and `obsolete-without-tag` (warning)
  - `high-complexity` above `check.maxComplexity`, default 25 (warning)
  - `missing-tooltip`, `obsolete-without-reason`, and
    `undocumented-public-api` (info)

  Each rule reports once per object, and `check.severities` sets it to
  error, warning, info, or off. On Microsoft's System Application they find 17
  public codeunits with undocumented procedures and 5 codeunits with
  procedures above complexity 25, and no false positives in the samples
  checked against the source.
- Event subscriber relations record the event they subscribe to (`event` on
  `subscribes` edges).
- Objects, fields, and procedures carry `metadata` that describes what they
  are. The values are normalized from the AL source:
  - from `///` documentation comments: the summary text
  - from properties: caption and translator comment, access, extensible,
    obsolete state, reason, and tag, and data classification
  - the object's kind: page, table, and query type, subtype, source table,
    `TableNo`, usage category, application area, and API
  - permissions and inherent permissions
  - size: lines, fields, keys, procedures, triggers, events, actions
  - cyclomatic complexity per procedure, plus total and maximum per object

  The object catalog has an **Overview** section, and its procedure tables add
  lines, complexity, and descriptions. Tables and pages list their procedures
  and triggers too. The app's object page has an **About** card. The knowledge
  graph exports documentation, obsolete state, data classification, page type,
  line count, and complexity.

### Fixed

Found by running BC Atlas on Microsoft's System Application source (1,345
files) and on the real Base Application 29 symbols:

- Symbol packages:
  - objects nested under `Namespaces` are read (with #85); before, almost
    every object of the Base Application was missing
  - enums (`EnumTypes`, `EnumExtensionTypes`), profiles, profile extensions,
    and control add-ins load too
  - page field counts read the numeric control kinds, action counts include
    the actions inside groups, and local methods count as local
  - a page's source table is named instead of given by ID, and application
    areas lose their `#`
- An object that refers to itself (a variable of its own type) is no longer
  reported as a dependency cycle.
- The architecture proposal keeps an app or module whose objects have no
  relations to each other (a module of only permission sets or control
  add-ins) as one component named after it, not "Unconnected". Permission
  sets the relations leave unconnected join the component, within their own
  app or module, that holds most of the objects they grant.
- The handbook's documentation coverage counts only public procedures of
  public objects (the API other apps can call); on the System Application,
  96% instead of a misleading 47%.
- The handbook with `--catalog` analyzes the project once instead of twice.
- `///` summaries are found above `#pragma` and other preprocessor lines,
  as the System Application writes them.

- Knowledge graph captions no longer include `Comment = ...` and other options
  of the Caption property. `bca:access` now comes from the `Access` property of
  every object, not only permission sets.
- The object catalog's global-variable table no longer has a Properties column
  that was always empty.
- The AL compiler no longer fails with AL1018 ("Directory could not be
  found") on every run: assembly probing folders that do not exist, such as
  the AL default `./.netpackages` that VS Code reports even when it is
  absent, are left out of the call, as package cache folders already were.
- VS Code: symbols that the AL Language extension resolves are found by BC
  Atlas too. The extension passed the AL defaults (`./.alpackages`,
  `./.netpackages`) of settings nobody set, and these overrode every
  project's own `.vscode/settings.json` and the `.code-workspace` settings,
  so a `al.packageCachePath` such as `../symbols` was ignored and the
  compiler and the symbol loader reported missing packages. Now only values
  someone set are passed, by layer (user, workspace, workspace folder), and a
  project's own settings win, as in VS Code.
- The explorer timeline loads symbols from the configured `al.packageCachePath`
  too, not only from `.alpackages`.
- A rule set or analyzer that does not exist no longer stops the compile:
  it is left out and reported as `al-ruleset-missing` or
  `al-analyzer-missing` next to `app.json`. A toolchain without an analyzer
  folder skips code analysis instead of failing the whole run.
- `al.*` path settings expand `${workspaceFolder}`, `${userHome}`,
  `${env:NAME}`, and `~`, as VS Code does; before, such a path pointed nowhere.
  In VS Code, `${workspaceFolder}` is the editor's workspace folder.

### Changed

- The BC Atlas GitHub Action (new `cache` input, on by default) and the
  workflows and pipelines that `bca setup` writes keep the BC Atlas cache
  folder between runs (`actions/cache`, Azure `Cache@2`), so CI benefits from
  the parse and layout caches too. Generated GitHub workflows use
  `actions/checkout@v7`, `actions/setup-node@v7`, `actions/cache@v6`, and
  `actions/upload-artifact@v7`.
- Dependabot also updates the VS Code extension's dependencies.
- Repeated `bca check`, `bca export`, and `bca run` calls are several times
  faster with identical output: diagram layouts are cached by their exact
  content, the CLI reuses the parse results of unchanged files (as VS Code
  already did), and views no longer deep-copy the analyzed model. On a
  synthetic 390-file app, a warm `bca export --view report` takes 0.5 instead
  of 5.1 s, a project diagram 0.4 instead of 3.7 s, and `bca check` 0.4
  instead of 1.2 s. `BCA_LAYOUT_CACHE=off` and `BCA_PARSE_CACHE=off` turn the
  caches off.
- `scripts/benchmark.js` (`npm run benchmark`) generates a synthetic app and
  times commands cold and warm.
- `bca --version`, help, and usage errors start in about 50 instead of 280 ms:
  command modules load only when their command runs.
- Faster 3D explorer and architecture proposal; on a 2,800-object app with a
  Base-Application-sized symbol package, the explorer opens in 0.4 instead of
  2.3 s and a proposal takes 0.4 instead of 1.3 s, with identical results:
  - symbol packages are unzipped and parsed once per file version instead of
    for every page;
  - the explorer and the architecture pages reuse the app's analyzed model
    instead of analyzing or copying it again;
  - `object:` selectors are looked up by name: a proposal has one per
    misplaced object, and each was tested against every object of the model;
  - AL names are normalized once.
- A failed compile without any symbol package reports one
  `al-symbols-missing` hint ("Run AL: Download Symbols") next to `app.json`.

## 0.15.0 - 2026-11-05

### Added

- Saved graphs are a reusable platform: analyze once, query repeatedly, and
  render for a specific use case without re-analyzing AL.
- `bca graph query` and the MCP tool `bc_atlas_graph_query` select roots,
  named root groups, traversal depth, dependency or caller direction,
  relation kinds, graph levels, and temporal presence frames. Native Atlas
  graphs and version 1 nodes/edges snapshots retain their original IDs,
  evidence, unresolved boundaries, and metadata in reusable JSON slices.
- `bca graph render` and `bc_atlas_graph_render` write SVG, self-contained
  static HTML, Graphviz DOT, or JSON. SVG and HTML use the existing local
  renderer without requiring Graphviz; roots are highlighted and every
  selected node and edge is retained.
- Graph validation rejects unsupported versions, invalid roots, and missing
  endpoints, prevents overwriting the input, and rejects oversized visual
  selections explicitly rather than truncating dependencies.

## 0.14.0 - 2026-11-05

### Added

- A root `.mcp.json` starts BC Atlas from the local checkout for direct MCP
  tool calls in Copilot-compatible hosts. The MCP integration test uses the
  same configuration, and the agent guide explains setup and server approval.

### Fixed

- Git-history analysis waits for its `git cat-file` reader to exit before
  removing temporary snapshots, avoiding file-lock failures on Windows.

## 0.13.0 - 2026-11-04

### Added

- `bca check` flags interface methods whose enum implementation can complete
  silently: an empty body, a constant `true` return, or a conditional path
  with no error (`contract-fallback`). Without configuration these are
  informational; `check.contractExpectations` names the interface methods
  that must not fall back silently and turns them into warnings. Unresolved
  delegation, symbol-only bodies, and ambiguous signatures stay unknown
  instead of counting as safe. See [Configuration](./docs/configuration.md).
- `check.contexts` summarizes the responsibilities of selected objects:
  reads, persistent and temporary writes, commits, resolved calls, and global
  state, direct and up to `maxCallDepth` calls away. `roles`,
  `lazyReadMethods`, and `forbid` turn them into policy warnings; bounded or
  unresolved evidence is reported with its limitations.
- Architecture component selectors accept `file:` (one file, globs allowed),
  more specific than a namespace, folder, or ID range.
- Enum bindings keep `DefaultImplementation` and `UnknownValueImplementation`
  as evidence, and calls keep their arguments.

### Changed

- Health and architecture findings carry their basis (`configured-policy`,
  `observed-code-fact`, or `heuristic` for a proposed architecture), a
  primary location, all evidence, and limitations. Text and Markdown show up
  to five locations; JSON and SARIF keep everything.
- Component cycles are explained by a representative path with the
  dependencies behind each hop, and, where several providers call back into
  the same orchestrator procedure, suggest extracting a shared service.
- `bca refactor move` defaults to the common parent folder of a component's
  objects instead of the folder most of them are in.
- Records of pages and tables with `SourceTableTemporary` count as temporary,
  and record parameters of unknown temporariness are no longer reported as
  persistent writes.
- Release: one *Release* workflow publishes the npm package and the VS Code
  extension under one version, after testing both, and attaches the `.vsix`
  to the GitHub release.

### Fixed

- Health reports no longer print `architecture origin: undefined`, and
  Markdown evidence cells with `|` no longer break the table.

## 0.12.0 - 2026-10-29

### Added

- `bca export --view knowledge-graph` writes the project as RDF with the BC
  Atlas OWL ontology, for triple stores, graph databases, and ontology
  editors: Turtle (`.ttl`), RDF/XML (`.rdf`, `.owl`), N-Triples (`.nt`), or
  JSON-LD (`.jsonld`). Apps, namespaces, objects with fields, keys, and
  procedures, every relation as a property (`bca:calls`, `bca:writes`, ...)
  and as a `bca:Relation` with its evidence, objects outside the workspace,
  architecture components, and violations. Stable IRIs (`urn:bc-atlas:...`, or
  `--base-iri`), and `SOURCE_DATE_EPOCH` for reproducible files. (Removed in
  0.28.0.)
- Knowledge graph: `--no-evidence` writes only the direct relation triples,
  without a `bca:Relation` per relation; the Base Application's graph drops
  from 4.4 million triples (270 MB of Turtle) to 1.1 million (78 MB).
- The BC Atlas ontology is published at its IRI,
  `https://schulzoli.github.io/BC-Atlas/ontology`: a page with every class
  and property (each term's IRI opens its row), and the ontology as
  `ontology.ttl`, `.owl`, `.rdf`, `.nt`, and `.jsonld` next to it, for
  Protégé and other tools that resolve IRIs. Exports point to it with
  `rdfs:seeAlso`.

### Changed

- App and VS Code panel: Diagrams and Docs work the same way. On the left, a
  filterable list (the views; the overview, use cases, and scenarios) with
  the settings below it; on the right, the selected item with its tools.
  `J`/`K` and **‹**/**›** step through the list, **Enter** in the filter opens
  the first match, and the address keeps the selection and the settings.
- Diagrams: views are listed with what they show, choices apply at once,
  **PNG** saves the diagram besides **SVG** and **D2**, and a click on an
  object opens its page.
- Diagrams are drawn by BC Atlas itself instead of D2: an ELK layered layout
  with groups, right-angled routes (curves beyond 120 relations), labels, and
  a legend, as SVG, PNG, or vector PDF. `--format png` and `--format pdf` no
  longer need the `d2` executable, and every drawing still writes its D2
  source next to it. Text is sized with the metrics of the bundled Liberation
  Sans (Arial and Helvetica widths), so boxes fit in all three formats. Large
  views are faster and far less tall (a 200-object project view: 5 instead of
  19 seconds, 7499 × 6811 instead of 6112 × 25030 pixels).
- Diagrams page: hover an object to light up its relations and neighbors,
  click it to open its page, find objects by name (**Enter** jumps to the next
  match), and click a legend entry to hide that kind of relation.
- The npm package no longer installs `@terrastruct/d2` (58 MB); it uses
  `elkjs` and `@resvg/resvg-wasm`. The VS Code extension shrinks from about 9
  to 4.5 MB. The `layout` and `theme` settings of `.bca.json` (D2 options)
  have no effect any more.
- Docs: the guides are part of the page instead of a page in a frame, one
  overview, use case, or scenario at a time. Switch between user guide and
  test case and between English and German; **Open test** opens the AL test
  at its procedure; **Markdown**, **DITA**, **BPMN**, and **SVG** save the
  page, **All as HTML** the whole documentation. Links between guides and
  from a use case's process to its scenarios stay on the page.
- Large diagrams as an overview of their groups: every closed group is one
  box with its object count and main object types, and the relations into,
  out of, and between closed groups are bundled (one route per pair of groups
  with the number of relations, per kind towards single objects). On the
  Diagrams page, views with more than 120 objects or 250 relations start this
  way; click a box to open its group, a group's name to close it, or use
  **Open groups** and **Close groups**. Files of views with more than 1,500
  objects are drawn as the overview instead of only writing the D2 source, so
  the Base Application's project view (8,083 objects) now has a diagram.
- Diagrams page and the flows on the Docs page: on a dark theme the diagrams
  turn dark too (saved files stay light).
- PDF diagrams with text outside Windows-1252 (Polish, Czech, Greek,
  Cyrillic, ...) embed Liberation Sans, so the text shows and can be copied
  and searched; other PDFs keep using Helvetica and stay small.
- The README's diagram images are rendered from the example SVGs by
  `npm run examples`, and CI checks them with the other generated examples.

### Security

- The Azure DevOps test-case CSV (`--export ado-csv`) writes cells that start
  with `=`, `+`, `-`, or `@` with a leading apostrophe, so Excel and Google
  Sheets do not run them as formulas.

## 0.11.0 - 2026-10-29

### Changed

- Dependency explorer: without an architecture, objects are colored and
  grouped by their relation clusters (the clustering of the architecture
  proposal) instead of one color per app. Clusters float like galaxies
  around their app candidate and their app, clusters of one app candidate
  share a family of colors, each cluster shows its name at its center, links
  inside a cluster take its color, and links between groups are faint arcs.
  Labels that would overlap a more important one are hidden. On a dark
  background the graph glows (**Glow** turns it off); dense graphs get
  fainter links and less glow.
- Dependency explorer: a **Clusters** filter lists the clusters by app
  candidate; **only** shows one cluster (or one app) and frames it, and so
  does a click on a cluster name in the graph or in the legend, which lists
  the largest clusters on screen. A second click or `Esc` shows all again.
  Neighbors in other clusters stay visible in gray.
- Dependency explorer: the glow fades when you zoom in close, so large
  spheres no longer bloom into white discs.
- The graph document (`bca export --view explorer --format json`) carries
  the clusters: `clusters` with name, size, and app candidate, and `cluster`
  on every workspace object.
- Clustering by relations is about twice as fast (4.5 instead of 9 seconds for
  the Base Application) with the same result, and the explorer and the
  architecture proposal share it: after a saved file, only the apps and
  modules whose objects or relations changed are clustered again.
- The explorer's browser bundle (3d-force-graph with three.js and its bloom
  pass) is built into `vendor/graph-viewer.js` (`npm run update:graph-vendor`);
  3d-force-graph is no longer installed with the package.

### Fixed

- `bca docs set` and `unset` understand Microsoft's tags: `[SCENARIO 218101]`
  and `[FEATURE] [A] [B]` are edited in place (the work item stays, one
  feature of a list can be removed), setting `SCENARIO` again replaces the
  line instead of adding a second one, and a value with a line break is
  rejected instead of being written as AL code. Removing a feature that is
  set for the whole codeunit says to change it in `OnRun`.
- Markdown guides and test cases show the author's text as written: `<Posted>`,
  `<b>`, `*now*`, `_done_`, and `|` are escaped instead of disappearing or
  turning into formatting.

## 0.10.0 - 2026-10-29

The npm package skips 0.9.0 so it shares its version with the VS Code
extension, whose previous release was 0.9.0.

### Added

- Shared core: objects that many components use but none owns (setup
  tables, master data) form a component of their own instead of gluing the
  others together.
- App candidates and namespaces: components that are coupled more to each
  other than to the rest could become one app together. Every proposed
  component gets a role (app, component, shared core) and a suggested
  namespace, in the JSON (`proposal.recommendations`), the reports, the
  component's description, and the Architecture page.
- `id:50100..50199` selects objects by ID range; proposals use it for code
  without namespaces or functional folders.
- A page per component (click it on the Architecture page): its role, layer,
  the components it may use, suggested namespace, app candidate, and
  selectors; the groups inside it (sub-domains clustered by coupling and
  named after their namespace, folder, or shared words); a graph of its
  objects with one island per group and, on request, its links to other
  components in green (allowed) and red (wrong way); per other component
  whether it may be used and how often it is; every object; and its work
  items. Also in the exported app.
- Dependencies between components, should vs. is: a map of the components in
  their layers with green arrows for allowed and red arrows for wrong-way
  dependencies, and a matrix that tints every pair by the rules and counts
  today's object links in it.
- `bca docs` turns more TestPage code into steps: `Field.Value :=`,
  `Filter.SetFilter`, `GoToKey`, the `OK`, `Cancel`, `Yes`, and `No` buttons,
  `First`/`Last`/`Next`/`Previous`, `Lookup`, `Drilldown`, `AssistEdit`,
  `Page.Trap()` ("The ... page opens."), `asserterror` ("Business Central
  shows an error message."), calls over several lines, and the pages and
  confirmations a test answers in `[ModalPageHandler]`, `[PageHandler]`,
  `[RequestPageHandler]`, and `[ConfirmHandler]` procedures ("If the ... page
  opens, ...").

### Changed

- The architecture proposal comes from the relations, not from namespaces.
  Relations are typed (structural, data, behavioral, loose, administrative)
  and weighted; inside each app or module, the objects that are coupled more
  to each other than to the rest form a component (the best of several
  Louvain runs, refined object by object, with today's namespaces and
  folders competing as candidates). It works the same for apps without
  namespaces (type folders, ID blocks) and for a mix. `--group-by coupling`
  is now the same as `auto`; `namespace` and `folder` let the structure
  decide and place objects without one by their relations.
- A page or query and its source table are a relation of their own
  (`source`, weight 4) instead of a read.
- VS Code and `bca export --view app` keep the parse results of every AL file
  on disk (`BCA_CACHE_DIR`, default `<temp>/bc-atlas/parse`) and across
  changes, so reopening a project or saving a file parses only what changed.
  The Docs page and the explorer reuse them instead of parsing the app again.
  On a 2,931-object app the overview opens in about 8 seconds instead of 15,
  and the Docs page in about 11 instead of 25.
- The npm package and the VS Code extension are released under one version
  number from now on, starting with 0.10.0; `npm run version:set -- <version>`
  sets both, and the tests and publish workflows refuse a mismatch.
- Dependencies: zod 4.6.7, web-tree-sitter 0.27.1, and the MCP SDK 2.4.0.

### Fixed

- The report no longer writes an absolute path into README.md when a view has
  too many nodes for the bundled SVG renderer: it keeps the view as D2, links
  it relative to the README, removes an SVG left by an earlier run, and the
  MCP report tool marks it `d2Only`.
- Opening a scenario or use case on the Docs page no longer leaves the page
  blank in VS Code (or loads the whole app into the frame in an exported
  app): the guide is embedded through `srcdoc`, where `#links` resolve
  against the host page, so it now scrolls to the target itself.
- `bca docs` reads AL tests written the way Microsoft writes the Business
  Central tests: `[SCENARIO 218101]` with a work item number (kept as a
  reference), `[FEATURE] [Sales] [Invoice]` lists (`[UI]` and `[UT]` are left
  out), the codeunit's `[FEATURE]` in its `OnRun` trigger, and `[VERIFY]` as
  an expected result. Such test codeunits used to give no scenarios at all.
- A documented test ends where its procedure ends: tags and TestPage calls of
  helper procedures after it (and, for the last test, the codeunit's global
  variables) no longer leak into its guide and its fingerprint.
- Directory runs of `bca docs` leave out `[SCENARIO]` tests without any UI
  step (unless they have a `[DOC-ID]`) and report how many; they used to
  become empty guides.
- Guides for descriptive scenarios ("Users can post ...") no longer read
  "Use this guide to users can ...", empty values no longer show as `****`,
  the note about example values only appears when the steps show any, and
  test case tables keep the context of loops and dialogs in one row.

## 0.8.0 - 2026-10-29

### Added

- Coupling weights: every dependency weighs what it takes to cut it
  (`writes` 5, `extends` 4, `relates`/`implements` 3, calls and reads 2,
  subscribers 1, permission grants 0.1; repeats count logarithmically;
  `architecture.couplingWeights` changes them). The proposal orders
  components, merges small groups, and finds objects that belong elsewhere
  by coupling; PageRank and communities use it too.
- `--group-by coupling`: components from namespaces that are tightly coupled
  to each other (Louvain communities on the coupling).
- Every architecture gets a score: cohesion per component, the share of the
  coupling inside components, and modularity, to compare groupings.
- Dependency explorer: in open space, what drifts together follows the
  color (apps, components, communities, types, build layers), groups are
  spread apart, and tightly coupled objects sit closer together.
- Dependency explorer: the new default layout **Open space** lets the graph
  float freely in a large space, like the large-graph example of
  3d-force-graph: small nodes, hairline links, apps or components that only
  drift together, and the camera frames the connected objects once the layout
  has settled. The filters start collapsed (☰ or `F`) so the graph has the
  whole window.
- Tools to split a monolith into apps (see the new guide
  Split a monolith into apps and the example
  `examples/monolith`):
  - **Data ownership:** for every table that other components use, who
    owns, writes, reads, relates to, and extends it; `bca check` reports
    tables other components write (`foreign-table-write`).
  - **Extraction plans:** `bca architecture --extract <component>` (and the
    MCP tool `bc_atlas_extraction_plan`, and the Architecture page) lists what
    moves, the blockers with their work items (including app cycles), the new
    app's `app.json` with a stable ID, dependencies, and `idRanges`, the tables
    whose data moves with `ObsoleteState = PendingMove`/`MovedTo`/`MovedFrom`,
    and the steps in order.
  - **Public surface:** per component, the objects other components use (its
    de facto API) and the objects that could be `Access = Internal`
    (`could-be-internal`). `bca refactor surface` (and MCP
    `bc_atlas_refactor_surface`) sets `Access = Internal` on them and writes
    the API to `exposes`. `bca architecture --update-surface` records the
    surface in `.bca-surface.json`; `bca check` then reports changes that
    break its users, like AppSourceCop for internal boundaries
    (`public-surface-change`: removed or internal objects, changed procedure
    signatures, removed events, fields, and enum values).
  - **`bca refactor move`:** moves an AL object to another component: its
    file, or the object cut out of a shared file, goes to the component's
    folder, its namespace becomes the component's, and referencing files get
    the `using` they need. Dry run by default; also the MCP tool
    `bc_atlas_refactor_move`. Work items that are moves carry the command.
- VS Code: the extension and its engine are bundled with esbuild; the
  `.vsix` holds about 50 instead of 1,200 files, and CI tests the packaged
  extension.
- More architecture rules in `bca check`, `bca architecture`, and the
  Architecture page:
  - **Public objects:** a component may use only public objects of another
    one: `internal-access` for objects with `Access = Internal` (no other app
    can see them) or outside the component's new `exposes` selectors.
  - **Strict layers:** `strictLayers` lets a component use only the layer
    directly below it (`layer-skip-dependency`).
  - **Rules of your own:** `architecture.rules` forbids dependencies by
    selectors, now also `component:` and `layer:`, with relation `kinds`
    (e.g. only `writes`), `except`, `across`, and a message and resolution
    (`dependency-rule`). Its violations are baselined like the others.
  - **Checks of the architecture:** empty components, unused selectors, unused
    or layer-contradicting `dependsOn` entries, declared cycles, components
    above `maxObjects`, and dependencies on less stable components. Checks of
    the configuration point at the component in `.bca.json`.
  - **Severities:** `architecture.severities` sets the severity of each rule
    or turns it off.
  - New strategies `use-public-api`, `go-through-layer`, and `follow-rule`;
    the report counts violations by rule.
- VS Code: the BC Atlas panel takes its design from the editor's color theme
  (background, text, borders, accent, selection, status colors, and fonts),
  for any theme including high contrast; the 3D explorer and the Docs page
  inside the panel follow too. Exported pages keep the BC Atlas design.
- VS Code: the BC Atlas side bar is the panel's navigation and marks the page
  it shows; the panel no longer repeats the pages in a navigation of its own.
- Microsoft's AL toolchain replaces BC Atlas's own analysis where it knows
  better. With the AL Language extension or the AL Development Tools
  installed (`al.compiler: auto`, the default), BC Atlas compiles a copy of the
  workspace in dependency order and:
  - resolves calls with the compiler's call graph (`al graph`): overloads,
    variables, interfaces, and built-in methods, which no longer show up as
    unresolved calls;
  - reports compiler errors and warnings and CodeCop, UICop, AppSourceCop, and
    PerTenantExtensionCop findings in `bca check`, with exact ranges and help
    links; compiler syntax errors replace tree-sitter parse errors.

  Results are cached by file content; nothing is written into the repository.
  `--compiler auto|off|<path>`, `BCA_AL_COMPILER`, and the `al` section of
  `.bca.json` choose the compiler; `--analyzers CodeCop,UICop` picks analyzers.
- `bca check --compiler-log <file|folder>` imports AL compiler error logs from
  any build (alc `/errorlog`, `al workspace compile --errorlogdirectory`,
  AL-Go, BcContainerHelper) without a compiler on the machine.
- `bca check --format sarif`: SARIF 2.1.0 with BC Atlas and AL findings for
  GitHub code scanning and Azure DevOps.
- AL settings like the AL Language extension reads them: `al.packageCachePath`
  (string or list) for symbols, `al.codeAnalyzers` with
  `al.enableCodeAnalysis`, `al.ruleSetPath`, and `al.assemblyProbingPaths`
  from `.vscode/settings.json` and `.code-workspace` files, whose `folders`
  also define the projects. The same symbol package in several caches loads
  once.
- VS Code: the extension uses the AL Language extension's compiler and the
  editor's `al.*` settings, compiles in the background after each change, and
  analyzes again after **AL: Download Symbols**, a new `.app`, or changed AL
  settings. Settings `bcAtlas.alCompiler` and `bcAtlas.alAnalyzers`. Compiler
  findings in the Problems panel are left to the AL Language extension.
- Generated GitHub Actions workflows and Azure Pipelines, and the BC Atlas
  GitHub Action (`al-compiler` input), install the AL Development Tools.
- BC Atlas for VS Code (`vscode/`, `SchulzOli.bc-atlas`): everything BC Atlas
  does, in the editor, with the engine inside. A panel with one look and feel
  for all of it: an overview, health findings, the architecture (layers, work
  items, components; adopt a proposal or accept violations with one click),
  the 3D dependency explorer, diagrams for every view with zoom and pan, a
  searchable object list with one page per object (dependencies, members,
  violations; open the source at its line), and the UI-test documentation.
  Findings in the Problems panel, CodeLens above AL objects, a status bar
  item, a side bar, commands for export, documentation, setup, and tasks,
  and the BC Atlas MCP server for agents in VS Code. The engine analyzes in
  a background process and the panel refreshes when AL files change.
  `bca setup --editor vscode` recommends the extension.
- `bca export`: one command for every file output. `--view app` (default)
  writes the BC Atlas pages as one offline HTML file to share or publish from CI;
  `report`, `explorer`, `catalog`, and the ten diagram views write what the
  former commands wrote; `--watch` writes again on every change.
- The Git timeline can step by merged pull request (`--history-by prs`:
  GitHub, Azure DevOps, GitLab, and squash merges, with the number of commits
  each brought) or by release tag (`--history-by releases`, plus unreleased
  commits); `--last n` keeps the most recent steps. The Dependencies page in
  VS Code has the same choice.
- Explorer: a Spacing slider (50 % to 500 %) gives crowded graphs room:
  longer links, longest between large nodes, stronger repulsion, and more
  distance between clusters and floors.
- One design system (`src/ui/theme.css`) for the VS Code panel, the explorer, and the
  HTML documentation, with light and dark themes.

- `bca architecture`: clean architecture for AL apps. Define components
  (namespace, folder, app, module, type, or object selectors), layers, and
  allowed dependencies in `.bca.json`, or let BC Atlas propose them from
  today's dependencies (`--propose`, weighted feedback arc set and layering).
  Every dependency that points outward, sideways, or undeclared becomes a work
  item with a resolution strategy in AL terms: declare the dependency, move an
  extension, subscriber, permissions, or navigation, move a related field into
  a table extension, move an object, or invert the dependency with an
  interface or event. Reports instability, abstractness, and distance per
  component and which components can become apps of their own; text,
  Markdown with a Mermaid diagram, and JSON.
- `--write` saves the architecture to `.bca.json`; `--update-baseline`
  accepts today's violations. `bca check` fails on new violations, reports
  fixed ones so the baseline only shrinks, and warns about component cycles.
- The dependency explorer shows the architecture: a Components level, violating edges
  in red with their resolution, an Architecture panel with the largest work
  items, violations per commit on the timeline, and architecture layers as a
  layout. The MCP server offers `bc_atlas_architecture`.

- Dependency explorer (`bca export --view explorer`, and the Dependencies
  page in VS Code): an interactive 3D dependency explorer in one
  self-contained, offline HTML file. Dependencies inside one app are kept apart from
  dependencies across apps, which are checked against `app.json`: `declared`,
  `implicit` (Microsoft apps), `undeclared`, and `unresolved`. Switch between
  an object level and an app level; filter by app, dependency class, object
  type, and relation kind; search, isolate neighborhoods, and inspect the
  evidence behind every edge.
- `--history` replays Git history as a fourth dimension: one frame per commit
  that changed AL files or `app.json`, with added, changed, and removed
  objects highlighted. Without Git, the timeline replays the build order.
- `--format json` writes the `bc-atlas.graph` document: a temporal graph with
  presence spans, PageRank, Louvain communities, build layers, and cycles,
  built with graphology. The MCP server offers it as `bc_atlas_explore`.
- `examples/multi-app`, a three-app workspace, and its explorer example.
- Nested `app.json` files are modules of the enclosing app, as in BCApps'
  System Application and Base Application. The explorer adds a module level,
  checks module dependencies against the module manifests, and marks
  dependencies between modules of one app as `cross-module`.
- Platform system objects (`Integer`, `Date`, `Field`, `AllObjWithCaption`,
  `Company`, ...) and `System "..."` permissions count as implicit
  dependencies instead of unresolved ones.
- `--paths` analyzes and replays only some folders of a large
  repository. Large explorer files embed their graph gzip-compressed and start
  on the module level.

- `bca docs generate` draws every scenario as a flow of its clicks in BPMN
  notation ("At a glance"): user tasks, milestones for `[THEN]` between
  `[WHEN]` phases, loop markers for repeated blocks, and wrapping rows for long
  flows.
- Every use case gets a process diagram with one lane per permission set, the
  scenarios in `[NEXT]`/`[REQUIRES]` order, and an exclusive gateway where
  `[ALTERNATIVE]` paths branch. In HTML, each scenario links to its guide.
- `--export bpmn`: `use-case-<feature>.bpmn`, a BPMN 2.0 file with diagram
  layout and colors for Camunda Modeler, bpmn.io, and Signavio. Each scenario
  is a collapsed sub-process; double-click it to see its clicks as user tasks.

### Changed

- `internal-access` is on by default: a configured architecture can report
  new violations where a component uses an `Access = Internal` object of
  another one. Accept them with `bca architecture --update-baseline`, or set
  `"severities": { "internal-access": "off" }` when components are layers of
  one app that never split.
- The *Publish VS Code extension* workflow signs in to the Marketplace with
  Microsoft Entra ID (GitHub OIDC, `vsce --azure-credential`) instead of the
  `VSCE_PAT` token, because Azure DevOps retires global personal access
  tokens on December 1, 2026. It needs the secrets `AZURE_CLIENT_ID` and
  `AZURE_TENANT_ID` and checks access to the publisher before publishing.
- A new BC Atlas icon and logo (an "A" drawn as a dependency graph with an
  orbit), used by the extension, its activity bar, and the panel. The
  extension has a Marketplace listing with screenshots, a banner, and a social
  preview image; sources and the render script are in `vscode/marketing/`.
- Fewer commands: 8 instead of 15. `bca report`, `bca graph`, `bca watch`,
  `bca inspect`, and `bca codegraph` are now `bca export --view report`,
  `--view <view>`, `--watch`, `--format json`, and `--view catalog`; `-o`
  replaces `--output-dir`. `bca init` is part of `bca setup`, and
  `bca capabilities` is `bca help --format json`. `bca <app-root>` is no
  longer a shortcut; the interactive views are in the VS Code extension. See
  the table in the CLI reference.
- The journey diagram shows each scenario with its permission set and number
  of steps. `[NEXT]` and `[REQUIRES]` between the same scenarios are one
  arrow in flow direction; `[ALTERNATIVE]` and `[RELATED]` are dashed lines.

### Fixed

- The warehouse example declares `using BCA.Example.UI;` for the page its
  permission set grants; the AL compiler reported it as missing.
- The 3D explorer inside the panel follows a dark theme: it now asks for the
  theme once its graph is unpacked, instead of missing the message sent while
  it was still loading.
- Namespace-qualified references such as
  `Record Microsoft.Sales.Document."Sales Header"`,
  `TableData Microsoft.Sales.Document."Sales Line" = R`, and
  `Database::Microsoft.Sales.Document."Sales Header"` resolve to their object
  instead of an unresolved object named `Microsoft`.
- The call view no longer slows down quadratically on large apps: resolving
  calls in the Base Application takes about 2.5 instead of 70 seconds.

- Steps on quoted fields and actions, such as
  `SalesOrder."Sell-to Customer No.".SetValue(...)`, are no longer dropped from
  generated documentation.

## 0.7.0 - 2026-10-04

### Added

- Documentation website on GitHub Pages
  (https://schulzoli.github.io/BC-Atlas/), built with VitePress from the
  repository Markdown, with search, a sidebar by feature area, and the
  generated examples.
- `bca setup`: guided setup of features, Git hooks (Husky or plain Git),
  pipelines (GitHub Actions or Azure Pipelines), cron schedules, and sync of
  generated files, as a terminal wizard or with `--yes`.
- `bca setup plan` and `bca setup apply`: the same setup as detectable facts,
  questions with recommendations, and a validated, idempotent apply with
  `--dry-run`.
- `bca setup --editor vscode`: VS Code tasks for the local loop: health check
  with findings in the Problems panel, report and docs builds, hook dry runs,
  a live architecture diagram, and the setup wizard. Existing tasks are kept.
- `bca setup agent --agent claude|copilot|cursor`: a `/bca-setup` command that
  lets the user's AI agent guide the setup through the CLI.
- `bca run --trigger pre-commit|pre-push|ci|schedule`: one entry point for
  every trigger, configured in the new `automation` section of `.bca.json`,
  with `verify` and `stage` sync and `docs`, `codegraph`, and `diagrams` tasks.
- A GitHub Action (`uses: SchulzOli/BC-Atlas@v0.7.0`) with `outputs` and
  `passed` outputs.
- MCP tools `bc_atlas_setup_plan`, `bc_atlas_setup_apply`, `bc_atlas_run`, and
  `bc_atlas_update_check`.
- Update cycle: interactive commands show a notice when a newer version is
  available (checked at most once a day in the background, off in CI, hooks,
  `bca run`, and JSON output, or with `BCA_NO_UPDATE_CHECK`).
- `bca update`: release notes since the installed version, a confirmed update
  of the global or project installation, and regenerated hooks, VS Code tasks,
  pipelines, and agent commands. `--check` exits with `1` when an update exists.
- `bca setup --updates dependabot`: Dependabot pull requests for new
  `bc-atlas` versions; `bca setup apply --from-config` reproduces an existing
  setup.
- With a `package.json` that declares `bc-atlas`, generated pipelines and VS
  Code tasks use that version (`npm ci`, `npx --no-install bca`).
- `bca docs generate` presents scenarios in the structure of an OASIS DITA 1.3
  task topic (prerequisites, steps, step results, result, related links).
  The AL tags are unchanged.
- `--export markdown,html,dita,ado-csv`: Markdown, one self-contained HTML
  file, DITA 1.3 task topics with a map, and an Azure DevOps Test Plans CSV.
- `--as testcase`: test case specification with preconditions, an
  action/expected result/pass-fail table, and a sign-off block.
- `--app`: real page, field, part, and action captions and tooltips from the
  app's AL source, plus page and action coverage in the index.
- `--language`: German and English wording; captions and tooltips from the
  app's XLIFF translations.
- Use-case pages per `[FEATURE]`, a journey diagram of scenario links, and
  indexes by page and permission set.
- `[THEN]` between two `[WHEN]` phases becomes the result of that phase.
- The MCP tool `bc_atlas_docs_generate` accepts formats, mode, app, and
  language.
- Generated example documentation in `examples/docs`.

### Changed

- Instructions follow Business Central help conventions ("Choose the 🔍
  icon, enter ...", "In the **Field** field, enter ...", "Choose the
  **Action** action."). Scenarios with one `[WHEN]` phase list their
  instructions as top-level steps; repeated blocks become sub-steps.
- Node.js 22 or later is required; Node.js 20 reached end of life in April 2026.
  The Docker image and generated pipelines use Node.js 24.
- CI runs once per pull request instead of twice, starts with one fast check
  job, then tests Node.js 22 and 24 on Linux and Node.js 24 on Windows.

## 0.6.0 - 2026-10-04

### Added

- `bca init` creates a `.bca.json` tailored to the project: app title, excluded
  test folders, and source links for GitHub, GitLab, or Azure DevOps remotes.
- `bca report` writes a static Markdown architecture report with an
  at-a-glance table, diagrams for six views, the health summary, and optional
  object catalog and JSON model.
- `bca check` evaluates architecture health (diagnostics, forbidden
  dependencies, cycles, fan-in/fan-out hot spots, orphans, unresolved
  references) with `--fail-on` levels and text, JSON, or Markdown output.
- `bca mcp` starts the MCP server; new MCP tools `bc_atlas_check` and
  `bc_atlas_report`.
- `bca help <command>` and per-command `--help` with grouped options and
  examples; `bca` without arguments shows all features by area.
- Feature areas and views in the `bca capabilities` contract.
- `check` and `report` sections in `.bca.json`.
- Example report in `examples/report`, regenerated by `npm run examples`.
- Public contribution, support, conduct, and security policies.
- Reproducible example project, generated diagrams, and feature screenshots.

### Changed

- Every command is defined once in `src/capabilities.js`; help, parsing, enum
  validation, the JSON contract, and generated docs derive from it.
- Commands only accept their own options and validate enum values; invalid
  usage exits with code `2`, failed operations and checks with `1`.
- `[app-root]` defaults to the current directory.
- Clearer errors for missing paths, empty results, and unknown commands.
- Several views of one project share a single parse.
- Documentation reorganized by feature area; repository URLs point to
  `SchulzOli/BC-Atlas`.
- The npm package ships only runtime files.
- Updated `@modelcontextprotocol/server`, `zod`, and `web-tree-sitter` (0.27).

### Removed

- The local web Control Center: `bca serve`, `bca docs serve`, and the
  `marked` and `dompurify` dependencies. Use `bca report` for a browsable
  overview.

### Fixed

- Rendering more than one SVG in a single process could exit early because the
  D2 worker was unreferenced between renders.
- `bca-mcp` did not start when invoked through an npm bin symlink.
- `codegraph` no longer deletes a non-empty output directory that it did not
  generate.

## 0.5.0 - 2026-07-30

### Added

- Project, module, object, data, call, boundary, contracts, events, UI, and
  workflow diagram views.
- D2, JSON, and WebAssembly-rendered SVG output.
- AL UI-test-to-Markdown documentation generation.
- Configuration, watch mode, diagnostics, dependency policies, and Docker
  support.
