# BC Atlas for VS Code

The BC Atlas extension brings everything BC Atlas does into VS Code, where
AL developers already work. Open a folder with an `app.json` and BC Atlas
analyzes it; nothing else needs to be installed. The extension contains the
BC Atlas engine and runs it on VS Code's own Node.js runtime, in a background
process, so the editor stays responsive while large apps are analyzed.

Install **BC Atlas** (`SchulzOli.bc-atlas`) from the Extensions view, or
from a `.vsix` file with **Extensions: Install from VSIX…**.

## The BC Atlas view

Open it with **BC Atlas: Open Start** or **BC Atlas: Open Map**, the BC Atlas icon in the activity bar, the
status bar item, or the BC Atlas button above an AL file.

The view is one page with three areas, the same in VS Code, in a chat as an
MCP App, and in an exported file:

| Area | Shows |
| --- | --- |
| **Start** | The dashboard of the project: the state of the check (by severity, and by what the rules are about: stability, security, and quality), what to do now (the rules with findings, the most severe first, and below them the single findings with file and line), documentation from tests (with how many UI tests are documented and how many pages have a guide), permissions, the hotspots (what changes often times how many objects use it, with the history of Git), the ways into the map by level, by viewpoint, by story, and by filter, the numbers of the project, and what is read. Every tile names its source, and every number is a way to the nodes or findings behind it. Tiles, order, and size come from `dashboard` in `.bca.json`; in VS Code **Customize** chooses, orders, and sizes them, shows the change, and writes it. **BC Atlas: Open Start** opens it, and an exported file opens on it. |
| **Map** | The system. The map fills the view and its controls float above it. **BC Atlas: Open Map** opens it on the object at the cursor. |
| **Setup** | What BC Atlas reads for this project, the check, and the glossary. **Check** lists every rule of `bca check` with its definition, its severity, its threshold, and its findings (a click on the count shows the nodes); in VS Code the severity, the threshold, and what the check fails on are controls: a change is shown as the lines of `.bca.json` it changes and written when you confirm. The glossary defines every level, viewpoint, status, and metric, and every ArchiMate element and relationship that is there, with what each is in AL; what `important` of `.bca.json` names is marked. In VS Code every term has a switch (it counts here, it does not, or nothing is said), every element, relationship, AL type, and relation a switch for whether it shows, an AL type its color and its symbol, a relation its color and its line, and a relationship whether it counts as a dependency; what is left out stays listed, so it can be shown again, and a value set back to its default leaves the file. **Search Setup** keeps the rows with the words, **Only what counts** those that are marked. The MCP App and an exported file show the same, read only. |

The AL source is the only fact; everything BC Atlas reads from it is one
graph, and three switches decide which part of it the map shows. In VS Code
the page takes its colors and font from the editor's theme; elsewhere it has
a light and a dark look of its own.

### The landscape: how it works

The map opens on the level **Landscape**. It is not every object and every
relation; it is how the app works, read from left to right, in columns
with their titles:

| Column | Holds |
| --- | --- |
| **Application Interfaces** | Where the application is used: pages, reports, XMLports, control add-ins, and AL interfaces. |
| **Application Components** | What holds the behavior: codeunits and queries. |
| **Data Objects** | What the application keeps: tables and enums. |

The columns are ArchiMate elements; [ArchiMate in BC Atlas](./archimate.md) says which AL type is which.

- **Lines are quiet.** A line leads from what uses to what is used, each
  pair once, with no arrow and no color, because every line runs from a
  column on the left to one on the right.
- **Click anything to see its way.** An object lights what uses it and
  what it uses, all the way. Everything else steps back.
- **What is not part of how it works is not in it:** permission sets,
  enums, and test codeunits. They are on the level of the objects, in the viewpoints made for them.
- **A large project shows areas.** Above 48 objects a box is an area (a
  namespace or an app) with the number of application interfaces, application components, or data objects
  it holds, the largest first, and a line carries how
  many relations it stands for. Double-click an area for how it works
  inside, object by object.

`bca view --level landscape` writes the same as text, in the order of the
columns, and `-o landscape.svg` draws it.

Each corner of the map holds what belongs together:

| Where | Control | Does |
| --- | --- | --- |
| Top left: where the map looks | **Level** | How close: Landscape, Apps, Modules, Objects, Procedures. Procedures are those of one object: select or open one first. |
| | **Viewpoint** | Which elements and relationships show, by the name of the ArchiMate viewpoint. See [Level, viewpoint, and status](#level-viewpoint-and-status). |
| | **Status** | What the colors say: health, guide reach, permissions, coupling, cohesion, propagation, or visibility. None: each node in the color of what it is. |
| | **Compare** | The working copy against another state of Git: choose a branch, a tag, or a commit, and the status shows what is new, changed, removed, and affected; a relation that is new is drawn strong, and inside an object the procedures say which of them changed. The panel lists the objects with their file and what each affects, the relations and findings that came and went, and the numbers then and now; **Only what changed** leaves the rest out. Choosing a state is for the session and writes nothing; `sources.git.against` in `.bca.json` keeps one for everyone. **Stop comparing** puts the status back. The button is on Start too. An exported file shows the comparison it was written with (`bca export --against`). |
| | **Filter** | One panel for every filter: the scope (the project, its apps, namespaces, and objects as a tree in a window of its own, with a search, **Expand all** and **Collapse all**, **Only what is chosen**, the procedures of an object, and how much is chosen), the focus with its depth (a number, or **all**), direction, and the path to another node, what the colors of a status say, elements and relationships (each with its ArchiMate name next to the AL name, how many show now, its color and line; **only between modules** leaves the relations that cross a namespace or an app), and the state (the worst finding, **without a guide**, and **changed** against the compared state; a number of Start adds the permission or a rule of the check). What is left out goes away or steps back. Next to the button is how many nodes and relations show, with a filter as "10 of 16 nodes". A right click on a node, or on a row of the list, makes it the focus. The active filters are chips below it; a click on a chip takes it away. **Save in .bca.json** keeps the filter under a name: the panel and Start list it, and `bca view --filter` and an exported file show the same nodes. Only VS Code writes: in the MCP App and in an exported file the button is **Copy for .bca.json**. |
| | The **trail** | Where you are once you went into something: `Contoso Core › CON Item`. Every part of the way is one click back, and **‹** goes one step up. |
| Top right: how it is drawn | **2D**, **Diagram**, **3D**, **List** | The form. The same nodes as a graph in a plane, as boxes in layers in the direction of their relations, as a graph in space, or as a list: a table grouped like the map, with a column for the status and for the relations in and out. A click on a column sorts by it, a click on a row selects the node, a double click goes into it. A click on the name of a group folds it, and sorted by a number the groups order themselves by it too. The display panel chooses more columns (visibility, guides, file, object ID, instability, changed), changes the groups, and turns the list into the list of the relationships (from, relationship, to). User guides have their business role, application interface, what they require, what comes next, their reach, and their test as columns, and group by feature, journey, business role, page, or test file. A saved filter keeps the group, the sorting, the columns, and the rows. Anything in any form, and the selection, the search, and what the filter leaves out stay; a level opens in the form it reads best in (the landscape, the apps, and the business processes as a diagram). |
| Right | The card of the selected node | What it is, its facts, its findings, and its relations. |
| Bottom right | **+**, **−**, fit, and display | Zoom; size and grouping of the nodes; arrange again; reset. |

In the bar at the top:

| Control | Does |
| --- | --- |
| **Start**, **Map**, **Setup** | The area. |
| **Find** | Lights up the nodes whose name, type, namespace, or ID matches. **Enter** goes to the next match, **Shift+Enter** to the one before. |
| **Check** | Opens the findings of `bca check` as a table: severity, rule, finding, place, and node. Tabs by severity, a filter by rule (or by what the rules are about), a scope (an app or a namespace), and **Only new** against the compared state. The node of a row opens it on the map, the place the source, the rule its entry in Setup. **Show on the map** puts a ring on every node with a finding, in the color of the worst one. The number on the button is the errors and warnings. |
| **Story** | Walks through the map step by step. See [Stories](#stories). |
| **Export** | Saves what you see. See [Export](#export). |
| **Live** | What the map is read from, and reading it again. See [In step with the source](#in-step-with-the-source). In an exported file: the day it was written and its commit. |

On the map:

- **Click** a node to select it. A card says what it is, its facts, its
  findings with how to fix them, and its relations in this view; click a
  relation to go to the node at its other end.
- **Double-click** a node to go into it. An app or a namespace opens to
  its objects and what they do with each other. An object opens to
  its procedures, triggers, and events, and what each of them does with
  other objects. A procedure goes to its line in the source. Anything else
  (an object of another app, a user guide) goes to the level and viewpoint
  it lives in and shows it with what is next to it.
- **See in** on the card lists the other viewpoints a node is in. Choose one
  and the map changes around the node: it stays selected and in the middle.
- **Drag** a node to put it where you want it, the background to move the
  picture (in 3D: to turn it, Shift-drag to move), and **scroll** to zoom.

Keys: `/` find, `1` `2` `3` `4` the form, `F` the filter, `[` `]` the level before and after,
`C` check, `+` `-` `0` zoom and fit, `Backspace` one step up the trail,
`Esc` back (closes the card, ends a story, then goes one step up).

Nothing jumps. A node that is in the picture before and after a step stays
where it is, and the rest comes and goes around it: when the level or the viewpoint changes,
when you go into an app or come back, when the source changes. Between
2D, Diagram, and 3D the nodes glide to their new places and the camera
turns. The picture fits next to the card of the selected node, not under
it. Every step to another place (an area, a level, a viewpoint, something you went into, a
story) is one the **Back** and **Forward** keys of a browser take back and
forth; in an exported file the address changes with it. With "reduce
motion" set in the operating system, the next picture stands at once.

### Level, viewpoint, and status

Three switches choose a part of the one graph. Nodes keep their identity:
select an object, switch, and it is still selected.

| Level | Nodes | Relations | `--level` |
| --- | --- | --- | --- |
| Landscape | application interfaces, application components, and data objects, in columns | uses | `landscape` |
| Apps | the apps of the workspace and the apps they depend on | declared, implicit, and undeclared dependencies | `apps` |
| Modules | namespaces | what they use of each other | `modules` |
| Objects | every AL object | everything objects do with each other | `objects` |
| Procedures | the procedures, triggers, and events of one object | what each does with other objects | `--inside <object>` |

| Viewpoint | Nodes | Relations | `--viewpoint` |
| --- | --- | --- | --- |
| Layered | every element | every relationship | `layered` |
| Information Structure | tables and the code that touches them | reads, writes, relates, extends | `information` |
| Application Cooperation | application components | calls, runs, starts, publishes, subscribes | `cooperation` |
| Application Structure | interfaces and what implements them | implements, selects | `structure` |
| Application Usage | pages, reports, and what they show; the user guides from the AL UI tests | source tables, parts, actions; documents (a guide and the pages its steps use) | `usage` |
| Business Process Cooperation | who does what, in three columns: the permission sets the guides name, as business roles; the user guides, as business processes in their order; and the pages that serve them. A UI test without documentation is a dashed node (only in a project with UI tests) | performs (the permission set a guide names), triggers (`[NEXT]` and `[REQUIRES]`: which process leads to which), documents | `process` |
| Motivation | in three columns: the rules of the check as constraints, each finding as an assessment, and the objects they are about (only in a project with findings) | finds, about | `motivation` |
| Implementation and Deployment | in two columns: the files of the source, as artifacts, and the objects written in each | defines | `implementation` |
| Migration | the state compared with and the working copy, as plateaus, the gap between them, and what is new, changed, and removed (only with a comparison) | between, changes | `migration` |
| Organization | permission sets, as business roles, and what they cover | permits, includes | `organization` |

On the level of the apps or the modules a viewpoint sums up the relations of
the objects between their holders: Modules with Information Structure shows
which namespace reads and writes the data of which.

| Status | Colors say | `--status` |
| --- | --- | --- |
| Health | the worst finding on a node | `health` |
| Guide reach | what a user guide documents, what it reaches from there, and what no guide reaches | `guides` |
| Permissions | what a permission set permits, and what none does | `permissions` |
| Coupling | stable (much depends on it), balanced, or unstable (it depends on much) | `coupling` |
| Cohesion | how much the objects of a namespace or an app have to do with each other: the relations inside, plus one, by the objects (high, medium, low) | `cohesion` |
| Propagation | how far a change reaches: the share of all objects that depend on a node, directly or through others (wide, medium, narrow) | `propagation` |
| Visibility | public, internal, or local | `visibility` |

A value with nothing in it is left out: Guide reach needs a user guide. The
lenses of earlier versions are combinations of these switches
([the table](./cli-reference.md#from-lenses-to-switches)).

**User guides.** When the project has documented AL UI tests
([Documentation from AL UI tests](./al-ui-test-documentation.md)), every
scenario is a node of the viewpoint Application Usage, a *user guide*, with a `documents`
relation to each page its steps use. Select a page to see its guides and how
many steps of each happen there; select a guide for its goal, roles,
permission sets, journeys, and actions, and **Go to source** opens its test.
The tests are found in `sources.uiTests.path` of `.bca.json`, or in the folder with the
most scenarios.

### Stories

A story is generated from the source, like everything else. It walks
through the map: each step has a text, the level and viewpoint it is told in, and the
nodes it is about, which stand out while the rest steps back. **←** and
**→** move, **Play** runs it by itself, **Markdown** saves it as a document.

| Story | Tells | Use it to |
| --- | --- | --- |
| What the system is | How it works, the apps, what everything depends on, the data, events, contracts, the user interface, permissions, health | explain and demonstrate the system |
| What to fix | Every finding, the most severe first, on the nodes it is about, with the fix | work through the health check |
| An end-to-end journey | One story per `[JOURNEY]` of the UI tests: every stage on its user guide and the pages it uses, with who performs it | show how a business process runs through the app |

**Export › Documentation** writes every story as one Markdown document.

### Export

Everything that shows can be saved, as it shows:

| Export | Writes |
| --- | --- |
| Picture, Drawing | PNG and SVG of the graph as you see it |
| Nodes, Relations | CSV, one row each |
| This view | Markdown: what shows, what it is read from, and its findings |
| Documentation | Markdown: every story of the system |
| Link | the address of this view |

From Start, an export of the map shows the map first. An exported file says
in its bar when it was written and from which commit (with a `+` where the
working copy differed); the menu behind it names the branch and how many
files had changed.

The whole state of the view (area, level, viewpoint, status, form, selection, search, what is hidden,
the step of a story) is in its address, so a link opens the same picture.

### In step with the source

- **The graph follows the source.** Save an AL file, `app.json`,
  or `.bca.json`, and the source is read again; the view keeps its level, viewpoint,
  form, and selection.
- **The graph follows the editor.** The object of the file that comes to the
  front is the selected node (`bcAtlas.followEditor`).
- **The editor follows the graph.** **Go to source** on the card of a node
  opens its file at its line.
- **Live** in the bar says what the graph is read from: the AL files and
  objects, the apps, the symbol packages, and `.bca.json`, and what the view
  reads of them. **Read the source again** analyzes at
  once.

The view takes its design from your VS Code color theme: background, text,
borders, accent, selection, error and warning colors, and the editor's
fonts, including high contrast and custom themes. An exported file
(`bca export`) keeps the BC Atlas design with its light and dark mode.

## In the editor

- **Problems panel**: every health finding with a location, at its file and
  line.
- **CodeLens** above each object declaration: how often it is used and how
  much it uses (`used by 3 · uses 5`). Click it to select the object in the
  view.
- **Context menu and title bar of AL files**: **Open Map** shows the map with
  the object at the cursor selected.
- **Status bar**: health at a glance; click it to open the view.
- **Side bar** (BC Atlas icon): opens the view, and holds the buttons to
  run the check, write the documentation, export, and set up. It has no list of
  pages, because there are none.

## Commands

| Command | Does |
| --- | --- |
Seven commands, named like the areas of the view and the four tasks.

| Command | ID | Does |
| --- | --- | --- |
| BC Atlas: Open Start | `bcAtlas.start` | Shows the view. |
| BC Atlas: Open Map | `bcAtlas.map` | Shows the map, on the AL object at the cursor when there is one. |
| BC Atlas: Run Check | `bcAtlas.check` | Analyzes again and fills the Problems panel (`bca check`). |
| BC Atlas: Write Documentation | `bcAtlas.docs` | Writes the pages of the system and the user guides (`bca docs`). |
| BC Atlas: Suggest Tags for UI Tests | `bcAtlas.tag` | Drafts the tags of the UI tests without documentation, and writes them into the AL files when you say so (`bca docs tag`). |
| BC Atlas: Export… | `bcAtlas.export` | Asks what to write: the view as one offline HTML file to share (`bca export`), or the model as an [ArchiMate exchange file](./archimate.md#the-exchange-file) for Archi and other tools (`bca export --format archimate`). |
| BC Atlas: Set Up… | `bcAtlas.setup` | Picks the app, or a folder above several apps, when there are several, and opens `.bca.json`; `bca init` writes it when it is not there. |

## AI agents

The extension registers the BC Atlas MCP server with VS Code, so agents in
the editor (for example GitHub Copilot in agent mode) can use the BC Atlas
tools: read any part or story of the map, check the health, write the
documentation, and export the view. See
[Agent integration](./agent-integration.md).

### The same view in the chat

The MCP server the extension registers also shows this view inside the chat,
as an [MCP App](./agent-integration.md#the-view-in-the-chat-mcp-app): ask the
agent to show a level, a viewpoint, an object, or a story, and the graph
appears in the conversation, in VS Code and in every other client that
renders MCP Apps. Both are released together and are one page.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `bcAtlas.project` | empty | Folder to analyze, relative to the workspace. Empty: the first app, or the workspace folder when it holds several apps. |
| `bcAtlas.paths` | `[]` | Only analyze these folders or globs, like `--paths`. Speeds up large repositories such as BCApps. |
| `bcAtlas.problems` | `true` | Findings in the Problems panel. |
| `bcAtlas.codeLens` | `true` | CodeLens above AL objects. |
| `bcAtlas.followEditor` | `true` | Select the object of the active editor in the graph. |
| `bcAtlas.nodePath` | empty | Node.js 22 or later for the engine. Empty uses the runtime built into VS Code (1.101 or later). |

## With the AL Language extension

BC Atlas works next to Microsoft's AL Language extension:

- BC Atlas reads the editor's `al.packageCachePath` to find the symbol
  packages. Only a value someone set counts, with VS Code's precedence: user,
  workspace, workspace folder, then each project's own
  `.vscode/settings.json`;
- **AL: Download Symbols**, a new `.app`, or a changed `al.packageCachePath`
  starts a new analysis, so BC Atlas stays in step with the code and its
  symbols.

## Without VS Code, and without a window

Nothing in the view needs a window. `bca view` does what the map does,
from a terminal, a pipeline, or an agent, with the same code that draws the
page:

```sh
bca view ./app                                         # the levels, viewpoints, statuses, and stories
bca view ./app --viewpoint information --level objects --form diagram -o information.svg
bca view ./app --level objects --status health         # the findings on the objects, as text
bca view ./app --inside codeunit:50100                 # an object from the inside
bca view ./app --story fix                             # a story, step by step
bca view ./app --stories -o docs/system.md             # every story as one document
```

Every control of the map has an option, and every export a format; see
[`bca view`](./cli-reference.md#view). Agents use the same through the MCP
tool `bc_atlas_view` ([Agent integration](./agent-integration.md)).

To hand the view itself to someone:

```sh
bca export ./app -o atlas.html
```

writes the same view as one self-contained HTML file that works offline:
publish it from CI, attach it to a pull request, or send it to people who do
not use VS Code. The file holds the whole graph with every level, viewpoint, status, finding,
and story, and what is inside each object (for projects of up to 2,500
objects). It is small, a few hundred kilobytes for thousands of objects,
and it cannot change files. A link with its address opens the same picture
for everyone who has the file.

## Large projects

The first analysis of the Base Application with the System Application and
Business Foundation (about 9,500 objects) takes about two minutes; afterwards
the view opens in about a second. BC Atlas keeps the parse results of every
file on disk (in `BCA_CACHE_DIR`, default `<temp>/bc-atlas`), so reopening a project or saving a file parses only the
files that changed.

The graph draws thousands of nodes: a synthetic app of 3,150 objects with
11,000 relations opens in half a second and stays fluid in every form. With
that many nodes, names show where there is room, and a diagram breaks its
layers into lines; use a viewpoint, **Find**, the filter, or **Neighbors** on a
node to get to a part you can read. Use `bcAtlas.paths` to analyze only some
folders of a large repository.

## When something is missing, too large, or unreadable

Nothing is left out without a word. Each of these states is a card that says
what is the matter and has the next step as a button; a note at the edge of
the map is hidden with its ×, and stays hidden for the project.

| State | Where | What the card says | Next step |
| --- | --- | --- | --- |
| No `.bca.json` | Start | This project is not set up yet | **Set up** opens Setup; **Go on with defaults** hides the card |
| Too many nodes (`map.maxNodes`) | the map | Too much for one view: each namespace or app stands for its objects, or the most connected nodes stay | **Choose a scope**, or **Show all anyway** (`#all=1`; **Back to the limit** takes it back) |
| A filter without hits | the map | Nothing matches these filters, with the filters by name | **Remove the last filter**, or **Reset all filters** |
| A file with a syntax error | Start and the map | How many files could not be read, and the first by name | **Open file** (in the editor), or **Show the finding** |
| Targets outside of the source | the map | How many objects of other apps BC Atlas knows by name only | **How to load symbols**, or **Show the finding** |

On the command line the same states are one sentence on standard error.
`bca` exits with `2` where it finds no AL object in the folder it is given.

## Build the extension from source

```sh
cd vscode
npm ci
npm test
npm run package      # bc-atlas-<version>.vsix with the engine inside
```

`npm run package` packs the BC Atlas engine with `npm pack`, adds it to the
extension, and bundles both with esbuild: the extension becomes
`dist/extension.js`, and each engine entry it starts (the analysis worker, the
view, the CLI, the MCP server) becomes one file with its dependencies.
Only resvg and web-tree-sitter stay packages, because they load their
WebAssembly from next to themselves; the diagram font is in the engine's
`vendor/` folder. The `.vsix` holds about 45
files.

```sh
unzip -q bc-atlas-<version>.vsix -d .packaged
BCA_EXTENSION_MAIN=.packaged/extension/dist/extension.js npm test   # the tests against the package
```

## Groups and numbers

The display panel (the button under the zoom buttons, also in the list)
sets what the map shows beyond its colors. **Group** holds the nodes together
by where they are (namespace, app), by what they are (type, ArchiMate
element, layer, aspect), or by what their relations say: **Cycle** puts nodes
that reach each other in one group, and **Community** computes the groups
from the relations alone (nodes with more relations to each other than to
the rest, by modularity), each named by its most connected node.

In a plane and in space a group is an outlined area with its name and its
numbers on it: how many nodes, and for an app or a namespace its instability
and its cohesion. What belongs to other apps is the group **Other apps**. Two
namespaces compare on the graph that way, not only in the list.

A group shows its cohesion and its coupling without a metric being chosen,
whatever the map is grouped by:

| On the map | Says |
| --- | --- |
| How strong the area is filled | Cohesion: the share of the relations of the group that stay inside it. |
| How thick its outline is | Coupling: its relations across the border, against the group that has the most. |
| A line from area to area, with a number | What one group uses of the other, as thick as the relations it stands for. The arrow points at what is used. |
| A relation inside a group | Stays quiet; a relation that crosses a border stands out. |

Under its name a group says the same in numbers: `6 inside · 4 across`.
They count the relations that show: switch a relation off in the legend and
the groups follow. Two nodes with several relations count once per
direction. Two areas that lie on each other have no line between them.

Four channels take a metric of the glossary:

| Channel | Shows the metric as |
| --- | --- |
| **Tint** | The color of the area of each group, in place of how it holds together; every node keeps its own color. An app and a namespace are tinted by their own number, any other group by the mean of its nodes. |
| **Size** | The size of each node. |
| **Ring** | A ring around each node, wider the higher the number. With **Check** on, a node with a finding has the ring of the finding. |
| **Line** | The thickness of each relation: the places in the code it has. |

`bca view` takes the same as `--group`, `--tint`, `--size`, `--ring`, and
`--line` for a picture.

An app and a namespace have the same five numbers, so any two compare:

| Number | Says |
| --- | --- |
| Used by | Incoming coupling: the objects outside that use an object inside. |
| Uses | Outgoing coupling: the objects outside that the objects inside use. |
| Instability | Uses by used by and uses together: 0 is stable, 1 unstable. |
| Cohesion | The relations inside, plus one, by the objects: below 1 the objects have little to do with each other. |
| Propagation | The share of all objects a change to one object inside reaches, on average. |

They are columns of the **List** on the levels of the apps and the modules
(a click on a column sorts by it), stand on the group when objects are
grouped by app or namespace, are in the card of a selected app or namespace,
and color the map as the statuses Coupling, Cohesion, and Propagation.
Setup defines each of them.

## The inside of an object, and the card

Double-click an object and it opens: its procedures, triggers, and events
are nodes, with what each of them does. A procedure **reads** and **writes**
the tables it works on, **calls** other procedures (of the object and of
other objects), and **publishes** the events it raises; an event leads to
the objects that subscribe to it (**events**). As a **List** the same view
has a column for each: Reads, Writes, Calls, Raises, so the row of a
procedure says what it does.

Every filter of the map applies inside as well: the scope and the state
take objects outside away, an element (`procedure`, `Application Event`)
takes members away, and a relationship (`writes`, `Triggering`) leaves what
takes part in it.

As a **Diagram** the inside stands in three columns: who calls the object,
the object with its procedures in the order of the source, and what they
touch.

The card of a selected node is the same for every element, an app, a
namespace, an object, a procedure, or a user guide: what it is and its
ArchiMate element, its facts and numbers, what to do with it (open it, its
neighbors, its source, a link), its findings, and its relations from here
and to here. An object says what it implements, which permission sets
permit it, how many guides show it (**Guides** opens them), and its
procedures and events; an app or a namespace its abstractness (the share of
its objects that are an interface) and its guide reach. A finding has its
message as the headline and its place in the source as a link.
