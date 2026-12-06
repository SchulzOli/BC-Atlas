# Roadmap

BC Atlas does two things: it **shows** the architecture of an AL project in
one view, and it **writes** its documentation, in sync with the source, from
the code and from the AL UI tests. `bca check` guards both in CI.

It is written for three readers: **AL developers**, who use the view in
VS Code and read the generated pages; **AI agents**, which read a project
through the MCP tools and `bca view`; and **product owners and customers**,
who open the exported file and install nothing.

Items are candidates, not commitments; open an issue to discuss priorities.

## Shipped

- **0.28** cut BC Atlas down to its core and made it dependable.
- **0.29** joined the two halves: guides are nodes of the one graph, coverage
  is a finding, and the pages link to each other.
- **Proven on BCApps.** CI analyses Microsoft's BCApps at a pinned commit
  (`scripts/bcapps.js`) with floors for resolved references and for UI tests
  that become a guide. BCApps stays the reference project for every step
  below: a step is not done while that job is red.

## Next: the redesign, step by step

The redesign keeps what BC Atlas does and reorders how it is reached: four
tasks (understand, check, document, hand over), the same names on every
surface, one file for every setting, and ArchiMate as the only vocabulary.
The steps are ordered so that each one ships on its own and the next one
builds on it. Renames come without aliases; each step that breaks something
says so in the changelog. All steps are worked through in one pull request.
The design concept they implement is in [`design/`](design/README.md).

### 1. ArchiMate in the core

Every node is an ArchiMate element and every edge an ArchiMate relationship.
What AL knows more precisely stays as a property (`al.type`, `al.kind`,
`al.relation`).

- A mapping in one place: AL object types, procedures, events, guides,
  permission sets, findings and rules to elements; the relations of today to
  Triggering, Serving, Access, Association, Realization, Specialization,
  Composition, Aggregation and Assignment.
- Layer and aspect come from the element and replace the screens, logic and
  data columns of the overview.
- `docs/archimate.md` documents the mapping and links the specification.

Done when: every node and edge of the three examples and of BCApps carries
an element or relationship name that exists in the Open Group exchange
format schema, and a test fails for an AL type or relation without one.

### 2. One file for every setting

`.bca.json` holds everything, per project, nothing per user.

- New sections: `sources` (which source feeds which task), `elements`,
  `relationships`, `important`, `map`, `filters`, `dashboard`, `docs`,
  `export`. Keys of `elements` and `relationships` are ArchiMate names.
- The schema describes all of it; the examples are migrated; old keys are
  renamed without an alias.
- `bca init` writes a first file.

Done when: the schema validates a file that sets every section, and a
project without a file behaves as today.

### 3. Four tasks, the same names everywhere

- CLI, 13 commands to 6: `view`, `check`, `docs`, `export`, `mcp`, `init`.
  `docs` writes the one documentation from code and tests and takes over
  `layers`; `docs --check` and `docs --list` replace `validate`, `list` and
  `show`; `docs tag` replaces `suggest`, `set` and `unset`.
- MCP, 14 tools to 6, named like the commands.
- VS Code, 11 commands to 7.
- Guides as HTML and Markdown only. DITA, Azure DevOps CSV, BPMN and
  `docs automation` go, and so does the JSON output with a schema of our own.

Done when: the contract tests of CLI, MCP and extension list exactly these
names, and the pipeline of the examples is three lines: `bca check`,
`bca docs --check`, `bca export`.

### 4. The new shell

- Three areas on every surface: Start, Map, Setup.
- Three switches replace the twelve lenses: level (landscape, apps, modules,
  objects, procedures), viewpoint (ArchiMate viewpoints) and status (health,
  guide reach, permissions, coupling, visibility).
- The look of the design concept: the map fills the view, controls float
  above it, the selection leads and the rest steps back, light and dark.

Done when: every lens of today is reachable as a combination of the three
switches, in VS Code, the MCP app and the exported file.

### 5. Four forms, on every level

2D, diagram, 3D and, new, the list: a real table with the same elements,
filters and selection as the graph, sortable by column and grouped like the
map. The selection survives a change of form.

Done when: the guides of the purchasing example can be read as a list,
a graph and a diagram in the Business Process Cooperation viewpoint.

### 6. Filters in one place

- One panel: scope (project, app, module, object as a tree in its own
  window), focus with depth and path, elements, relationships, state.
- Hide or dim. Active filters are chips above the map.
- A named filter is saved in `.bca.json` and can be a tile on Start.
- The same filters as options of `bca view`: `--only`, `--path`,
  `--direction`, `--in`.

Done when: a filter saved in VS Code gives the same nodes in `bca view` and
in the exported file.

### 7. Start

The dashboard of the project: state, what to do now, documentation from
tests, the map, permissions. Tiles, order and size come from `dashboard` in
`.bca.json`; every tile names its source. `bca export` opens on Start.

Done when: the exported file of BCApps opens on Start and every number on
it leads to the nodes or findings behind it.

### 8. Setup and glossary

Setup shows every rule, threshold, metric, element and relationship with a
definition, and writes `.bca.json` from VS Code after showing the change.
The MCP app and the exported file show the same, read only.

Done when: turning a rule off in Setup changes one line of `.bca.json` and
the result of `bca check`.

### 9. Groups and metrics

- Group by module, app, aspect, element, cycle or computed community.
- Incoming and outgoing coupling, instability, cohesion and propagation
  cost per module and app, shown on the group, as a column of the list and
  as a status.
- The three relations that have a colour but no producer (`publishes`,
  `starts`, `events`) are produced.

Done when: two modules of BCApps can be compared by the same numbers.

### 10. Inspector and the inside of an object

One inspector for every element, and the inside view of an object:
its procedures, what each reads, writes, calls and raises, with every
filter still applying.

Done when: the inside of a codeunit of the warehouse example shows which
procedure writes and which raises an event, and the same inspector opens
for an app, a module, an object, a procedure and a guide.

### 11. Git

The only new source. Compare the working copy with a branch, tag or commit:
new, changed, removed and affected elements on the map, in the list and on
Start; `bca check --against main` reports only new findings; hotspots from
how often an object changes. Nothing is stored, and no names of people are
read.

Done when: a pull request on BCApps shows its affected guides.

### 12. ArchiMate exchange file

`bca export --format archimate` writes the model in the Open Group exchange
format, valid against its schema, so that it opens in an ArchiMate tool.
Before this ships, the mapping of step 1 is checked against the
specification itself, including which relationship is allowed between which
elements.

Done when: the file of the multi-app example validates and opens.

### 13. Large projects and empty states

Thresholds and aggregation for projects the size of BCApps (`map.maxNodes`),
and a clear message with one next action for every empty or broken state:
no project, parse errors, no UI tests, no git, too many nodes.

Done when: BCApps opens on every level without a view that draws more nodes
than `map.maxNodes`, and each of the states above has a test that names its
message.

### Open questions

- The exchange file is valid against the schema and follows the relationship
  table of the specification, but has not been opened in an ArchiMate tool
  yet.
- Whether BC Atlas resolves the platform's objects once the System symbol
  package is in `.alpackages`. Microsoft's AL tool and its MCP server were
  looked at (18.1): they bring no platform symbols of their own and read the
  same downloaded packages BC Atlas reads, so they add nothing here. Not
  tried yet, for lack of a System package: BCApps with one.
- What to do with the experiment in `experiments/al-compiler`: on the System
  Application the compiler library finds 195 references between objects that
  BC Atlas does not (5.5 %), 150 of them syntax BC Atlas could read itself
  (`Enum::"X"`, `Page::"X"`, `LookupPageId`), 45 that need the type of a
  field. Teach the parser the first, and decide whether the second is worth
  an optional .NET helper.

## Not planned

Removed on purpose, and not coming back without a new reason:

- A target architecture as a model of its own: proposals, components,
  baselines. Rules on what may depend on what stay.
- Running the AL compiler or its code analyzers as part of the product. An
  experiment compares what the compiler library finds with what BC Atlas
  finds: `experiments/al-compiler`.
- A stored history of the documentation by commit or release, and trend
  reports built on one. Comparing two git states on demand stores nothing
  and is not ruled out.
- D2 or PDF output.
- The Markdown report and the knowledge graph (RDF, OWL). The ArchiMate
  exchange file is the one model format.
- Roles, personal views and settings per user: one view per project.
- The pipeline as a source: test runs, coverage and analyzer reports are
  not read.
