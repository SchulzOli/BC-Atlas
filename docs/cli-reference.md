# BC Atlas CLI reference

Every command, option, default, and configuration setting of `bca`, grouped by
task. Run `bca --help` for the overview, and `bca help <command>` or
`bca <command> --help` for one command.

Command-line values override values loaded from `.bca.json`. An omitted
`[app-root]` means the current directory.

## Command overview

BC Atlas has four tasks, with the same names in the CLI, the MCP server, and
the VS Code extension: understand (`view`), check (`check`), document
(`docs`), and share (`export`).

| Task | Command | Purpose |
| --- | --- | --- |
| Understand | `view` | The BC Atlas view without a window: any level, viewpoint, status, story, or object of the one graph as text, CSV, Markdown, SVG, or PNG. |
| Check | `check` | Assess the health of the code and fail CI on cycles, forbidden dependencies, or diagnostics. |
| Document | `docs` | Write the one documentation of a project from its code and its UI tests, in sync with the source. |
| Document | `docs tag` | Write the documentation tags of AL UI tests: draft them, or set and remove one. |
| Share | `export` | Write the BC Atlas view as one offline HTML file to share. |
| Set up | `init` | Write the first `.bca.json` of a project, or rewrite an older one in the sections of today. |
| Set up | `mcp` | Start the MCP stdio server for AI agents (also installed as `bca-mcp`). |

```text
bca view [app-root] [options]
bca check [app-root] [options]
bca docs [app-root] [options]
bca docs tag [test-root] [options]
bca export [app-root] [-o <path>] [options]
bca init [app-root] [--dry-run]
bca mcp
bca help [<command>]
```

A pipeline is three lines ([`examples/pipeline.yml`](../examples/pipeline.yml)):

```sh
bca check
bca docs --check
bca export
```

### Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success. |
| `1` | Operation failed, or a check (`check`, `docs --check`) found blocking issues. |
| `2` | Invalid usage: unknown command, unknown option, invalid enum value, or missing required value. Also a folder BC Atlas finds no AL object in, or one the filters leave none of. |

Global flags: `-h`, `--help` shows help; `-V`, `--version` shows the version.

## Understand

### `view`

```text
bca view [app-root] [--level <id>] [--viewpoint <id>] [--status <id>] [--story <id> | --inside <node>] [--form <form>] [-f <format>] [-o <path>] [options]
```

The BC Atlas view without a window. Everything BC Atlas reads from the AL
source is one graph, and the app shows it as a map with three switches
([The BC Atlas view](./vscode.md#the-bc-atlas-view)). `bca view` does what
the map does, from a terminal, a pipeline, or an agent: one
implementation draws the page and writes these files, so they always agree.

```sh
bca view ./app                                            # what there is to see: levels, viewpoints, statuses, stories
bca view ./app --level landscape                          # how it works: interfaces, components, data objects
bca view ./app --level landscape -o landscape.svg         # the same as a picture, in columns
bca view ./app --level objects --viewpoint information    # as text: data objects and the code that reads and writes them
bca view ./app --level objects --viewpoint information --form diagram -o information.svg
bca view ./app --level modules --viewpoint cooperation    # the same question, one level up
bca view ./app --level objects --status health            # the findings with their fixes, on the objects they are about
bca view ./app --level objects --status coupling -f md    # what is stable, balanced, or unstable
bca view ./app --level modules --form list --sort instability -f md   # the namespaces by the same numbers: coupling, instability, cohesion, propagation
bca view ./app --level objects --viewpoint process --form list --group journey --sort reach -f md   # the user guides by journey, the widest reach first
bca view ./app --level objects --form list --rows relations -f md   # the relationships: from, relationship, to
bca view ./app --level objects --form list --rows matrix -f md      # who uses whom, aspect by aspect
bca view ./app --inside codeunit:50100 --form diagram -o posting.png
bca view ./app --inside codeunit:50100 --form list -f md   # its procedures: what each reads, writes, calls, and raises
bca view ./app --inside codeunit:50100 --only writes       # inside, only what writes: every filter applies there too
bca view ./app --inside "Contoso Core"                    # how an app or a namespace works: its interfaces, components, data objects
bca view ./app --level objects --inside "Contoso Core"    # its objects, and everything they do with each other
bca view ./app --focus "table:Sales Header" --depth 2
bca view ./app --story fix                                # a story, step by step
bca view ./app --stories -o docs/system.md                # every story as one document
bca view ./app --level objects --rows relations -o relations.csv
```

| In the app | `bca view` |
| --- | --- |
| Level, Viewpoint, Status | `--level`, `--viewpoint`, `--status` |
| 2D, Diagram, 3D | `--form 2d`, `diagram`, `3d` (for `svg` and `png`) |
| List | `--form list` (for `md`, `csv`, and `text`), sorted by `--sort`, with `--columns`, `--rows relations` for the relationships, and `--rows matrix` for the matrix of the aspects |
| Find | `--find` |
| Check | `--check` |
| Story, and a step of it | `--story`, `--step`; `--stories` for all |
| Double-click an object, an app, or a namespace | `--inside` |
| Neighbors on a node | `--focus`, `--depth` |
| Filter: scope | `--in` |
| Filter: elements and relationships | `--only` |
| Filter: state | `--state` |
| Filter: focus, its direction, and a path | `--focus`, `--depth`, `--direction`, `--path` |
| Filter: what is left out steps back | `--dim` (in a picture) |
| A filter saved in `.bca.json` | `--filter` |
| Hide a kind of node or relation | `--hide`, `--off` |
| Display: group, tint, size, ring, line | `--group`, `--tint`, `--size`, `--ring`, `--line` |
| Click a node | `--select` (in a picture), or `--focus` |
| Export: Picture, Drawing | `--format png`, `svg` |
| Export: Nodes, Relations | `--format csv`, `--rows nodes` or `relations` |
| Export: This view, Documentation | `--format md`; with `--stories` |
| Export: Link | `--format link`: the address that opens this view in the app |

| Option | Value | Description |
| --- | --- | --- |
| `--level` | id | How close: `landscape` (default: how it works, in columns of ArchiMate elements: application interfaces, application components, data objects), `apps`, `modules`, `objects`, or `procedures` (one object from the inside; needs `--inside`). |
| `--viewpoint` | id | Which elements and relationships show, by the ArchiMate viewpoint: `layered` (default: all), `information` (data objects and what reads, writes, relates, and extends them), `cooperation` (calls, runs, and events), `structure` (interfaces and what implements them), `usage` (pages and reports, and the user guides that document them), `process` (Business Process Cooperation: the permission sets the user guides name as business roles, the guides in their order, and the pages that serve them; only in a project with user guides), `motivation` (the rules of the check as constraints, each finding as an assessment, and the objects they are about; only in a project with findings), `implementation` (the files of the source and the objects written in each), `migration` (the two states of Git as plateaus and the gap between them; only with a comparison, `--against`), `organization` (permission sets and what they permit). On the level of the apps or the modules the relations of the objects are summed up between their holders. |
| `--status` | id | What the colors say: `health` (the worst finding; the same as `--check`), `changes` (new, changed, removed, and affected against `--against`), `guides` (what a user guide documents and reaches), `permissions` (what a permission set permits), `coupling` (stable, balanced, unstable), `cohesion` (how much the objects of a namespace or app have to do with each other), `propagation` (how far a change reaches), or `visibility` (public, internal, local). Without it each node has the color of what it is. Markdown and CSV get a column for it. |
| `--inside` | node | Go into one node. An object opens to its procedures, triggers, and events, and what each does with other objects; an app or a namespace opens to how it works (its application interfaces, application components, and data objects), or with `--level objects` to its objects and everything they do with each other. A name, an ID, or a selector such as `codeunit:50100`. |
| `--focus` | node | Only this node and what is near it. A name, an ID, or a selector such as `table:Customer`. |
| `--depth` | n | How many steps from the `--focus` node, or `all`: everything that can be reached. Default: `1`. |
| `--in` | selectors | The scope: only these apps, namespaces, and objects, comma-separated or repeated. `app:Contoso Core`, `namespace:Contoso.Core` (with what is below it), `module:Contoso.Core` (that namespace only), `table:Customer`, or a name with `*` for any text; `!` in front leaves it out (`'!*Test*'`). |
| `--only` | names | Only these elements and relationships, by their ArchiMate name (`DataObject`, `Triggering`) or what AL calls them (`table`, `calls`); `!` in front leaves it out. A relationship filter leaves the nodes. |
| `--state` | states | Only nodes in one of these states: the worst finding (`error`, `warning`, `info`, `none`), the reach of the user guides (`documented`, `reached`, `unreached`), the permission (`permitted`, `unpermitted`), or a rule of the check by its name (the nodes it has a finding on). |
| `--direction` | side | Which side of the `--focus` node: `both` (default), `in` (only what leads to it), or `out` (only what it leads to). |
| `--path` | node | The shortest ways from the `--focus` node to this one, in place of what is near; `--direction` says whether they follow the relations. |
| `--dim` | | What the filter leaves out steps back in a picture instead of going away. |
| `--filter` | name | A filter of `.bca.json` ([`filters`](./configuration.md#the-view)) by its name. The options above add to it or change it, key by key. |
| `--find` | text | In a picture, the nodes whose name, type, namespace, or ID match stand out; a list holds only them. |
| `--hide` | kinds | Kinds of node to leave out, as the legend names them (`codeunit`, `table`, `other apps`), comma-separated or repeated. |
| `--off` | kinds | Kinds of relation to leave out (`uses`, `reads`, `permits`), comma-separated or repeated. |
| `--check` | flag | In a picture, a ring on every node with a finding; in text, the findings with their fixes below each node. |
| `--story` | id | A story instead of a part of the map: its steps with their texts. `bca view` without options lists the stories of the project. |
| `--step` | n | One step of the `--story`, from 1: its nodes, on its level and in its viewpoint. |
| `--stories` | flag | Every story of the system as one document (`text` or `md`). |
| `--form` | form | The form: `2d`, `diagram`, or `3d` for a picture, or `list` for a table of the same nodes, grouped like the map (`md`; also `csv`, `text`). Without it, the form the level reads best in: `diagram` for the landscape, the apps, and the business processes, `2d` for the rest. |
| `--sort` | column | The column a list is sorted by: `name` (default), `kind`, `element`, `status`, `in`, `out`, `findings`, the numbers of apps and namespaces (`usedBy`, `uses`, `instability`, `cohesion`, `propagation`), a chosen column (`visibility`, `guides`, `file`, `id`, `changed`), for user guides `role`, `pages`, `requires`, `next`, `reach`, or `test`, and for the list of relations `from`, `relation`, `relationship`, `to`, or `sites`. Text from A to Z, numbers from the largest; sorted by a number, the groups order themselves by it too. |
| `--columns` | columns | Columns a list has on top of its own, comma-separated: `visibility`, `guides` (what a guide reaches), `file`, `id` (the object ID), `instability`, `changed` (against `--against`). |
| `--size` | metric | Size the nodes by a metric of the glossary: `relations`, `usedBy`, `uses`, `instability`, `cohesion`, `propagation`, `lines`, `complexity`, `commits`, `objects`, or `findings`. |
| `--group` | by | Hold the nodes together by where they are (`namespace`, `app`), what they are (`kind`, `element`, `layer`, `aspect`), what their relations say (`cycle`: nodes that reach each other; `community`: computed from the relations), for user guides what they are about (`feature`, `journey`, `role`, `page`, `file`: the test file), or `none`. In a plane and in space a group is an outlined area with its name and its numbers: how many nodes, and for an app or a namespace its instability and cohesion. |
| `--tint` | metric | Tint the area of each group by a metric, in place of its cohesion, and leave every node its color: an app and a namespace by their own number, any other group by the mean of its nodes. |
| `--ring` | metric | A ring around each node, as wide as a metric says. `--check` draws its own ring where a node has a finding. |
| `--line` | by | Draw each relation as thick as `sites` says: the places in the code it has. |
| `--select` | node | The selected node of a picture: it and its relations stand out. |
| `--theme` | theme | Colors of a picture: `light` (default) or `dark`. |
| `--width`, `--height` | px | Size of a picture. Default: 1440 × 900. |
| `-f`, `--format` | format | `text` (default), `md`, `csv`, `svg`, `png`, or `link`. Inferred from the extension of `--output`. |
| `--rows` | rows | One row per node (`nodes`, default) or per relation (`relations`): for `csv`, and for a list in Markdown (`--form list -f md`), where `relations` lists from, relationship, and to. `matrix` (a list only) counts the relations aspect by aspect: who uses whom. |
| `-o`, `--output` | path | Write to this file instead of stdout. A PNG needs it. |
| `--project-root` | path | Analyze this app or multi-app workspace; the positional path becomes the focus. |
| `--config` | path | Configuration file. Default: `<app-root>/.bca.json` when present. |
| `--against` | ref | Compare the working copy with this branch, tag, or commit of Git. Default: `sources.git.against` of `.bca.json`. See [Compare with Git](./configuration.md#compare-with-git). |
| `--paths` | glob | Only analyze AL files below these project-relative folders or globs. |

- Without a switch, a story, or an object, `text` lists the levels,
  viewpoints, statuses, and stories of the project. A value the project does
  not have is an error that names the ones it has.
- The same options give the same output every time, also for pictures. SVG
  and PNG are drawn by BC Atlas itself, without a browser.
- Text, CSV, and Markdown hold what shows: what `--hide`, `--off`,
  `--find`, and `--focus` leave.

#### From lenses to switches

Earlier versions had twelve lenses (`--lens`). Each is a combination of the
three switches; the same names open the page (`#level=…&viewpoint=…`) and the
MCP tool `bc_atlas_view`.

| Lens | Now |
| --- | --- |
| `overview` | `--level landscape` |
| `system` | `--level objects` |
| `apps` | `--level apps` |
| `modules` | `--level modules` |
| `data` | `--level objects --viewpoint information` |
| `calls`, `events` | `--level objects --viewpoint cooperation` |
| `contracts` | `--level objects --viewpoint structure` |
| `pages` | `--level objects --viewpoint usage` |
| `security` | `--level objects --viewpoint organization` |
| `visibility` | `--level objects --status visibility` |
| `health` | `--level objects --status health` |

The rules of the health check are no longer nodes of the map: a finding shows
as a ring on the nodes it is about, and `bca check` lists them by rule.
`--color` is replaced by `--status`.

## Check

### `check`

```text
bca check [app-root] [options]
```

Analyzes the project and evaluates health rules: diagnostics, forbidden
dependencies, dependency cycles, fan-in/fan-out hot spots, orphan objects, and
unresolved references. The report names what it read, puts the rule on every
line, and says a hint many findings share once. Exits with `1` when a finding
reaches `--fail-on`. See
[Architecture health checks](./health-checks.md).

```text
bca check ./app
bca check ./app --fail-on warning
bca check ./app --format markdown -o health.md
bca check ./app --format sarif -o bca.sarif
bca check ./app --against main               # only what the branch adds
```

| Option | Value | Description |
| --- | --- | --- |
| `--fail-on` | level | Lowest severity that fails the check: `error`, `warning`, `info`, or `never`. Default: `error`. |
| `-f`, `--format` | format | `text`, `markdown`, or `sarif` (SARIF 2.1.0 for GitHub code scanning and Azure DevOps). Default: `text`. |
| `-o`, `--output` | path | Write the report to a file instead of stdout. |
| `--max-fan-in` | integer | Warn when an object has more distinct dependents. Default: `25`. |
| `--max-fan-out` | integer | Warn when an object has more distinct dependencies. Default: `25`. |
| `--namespace`, `--type`, `--include`, `--exclude`, `--paths` | glob | Filters, as for [`export`](#export). |
| `--project-root` | path | Analyze this app or workspace root; the positional path becomes the focus. |
| `--config` | path | Configuration file. Default: `<app-root>/.bca.json`. |
| `--against` | ref | Report only the findings that were not there at this branch, tag, or commit of Git: what the working copy adds. Default: `sources.git.against` of `.bca.json`. See [Compare with Git](./configuration.md#compare-with-git). |
| `--strict` | flag | Fail when analysis produces warning or error diagnostics: the same as `--fail-on warning`. |

## Document

### `docs`

```text
bca docs [app-root] [-o <folder>] [--check | --list] [options]
```

Writes the one documentation of a project, from its code and its UI tests, in
sync with the source: the system explained from the whole down to each
procedure, one page per app, namespace, and object, each with a picture, and
a user guide per documented AL UI test in `guides/`. See
[The pages of the system](./layers.md) and
[User guides from AL UI tests](./al-ui-test-documentation.md).

```sh
bca docs ./app                                     # docs/atlas: the source as it is now
bca docs ./app --check                             # fails when the documentation is behind the source
bca docs ./app --list                              # the documented UI tests, and those without documentation
bca docs ./app --formats markdown,html --language de-DE
bca docs ./app --profile management                # the pages of one documentation profile
bca docs ./app -o docs/system --pictures none      # another folder, no pictures
```

| Option | Value | Meaning |
| --- | --- | --- |
| `-o`, `--output` | path | The folder of the documentation (default: `docs.outputDir` in `.bca.json`, else `docs/atlas`). |
| `--check` | flag | Write nothing; fail (exit code 1) when the documentation is not in sync with the source, or a documentation tag of a UI test is not valid. |
| `--list` | flag | Write nothing; list the documented UI tests with their IDs and what is wrong with them, and the UI tests without documentation. |
| `--formats` | formats | The formats of the user guides, comma-separated: `markdown` (a page per guide), `html` (all guides as one page). Default: `docs.formats` in `.bca.json`, else `markdown`. |
| `--pictures` | `auto`, `all`, `none` | Pictures of single objects: `auto` (up to 400 objects), `all`, or `none` (no pictures at all). The system, apps, namespaces, and views always get one unless `none`. |
| `--language` | tag | Language of the user guides, such as `de-DE`; captions come from the `.xlf` files of the app. Default: `en-US`. |
| `--profile` | name | A [documentation profile](./layers.md#what-is-written-and-how-the-documentation-profile) of `docs.profiles` in `.bca.json`: which pages and sections are written, for which part of the system, in which language, under which file names, and from which templates. Each profile writes to a folder of its own. |
| `--strict` | flag | Also fail on warnings in the documentation tags. |
| `--project-root` | path | Analyze this app or workspace root; the positional path becomes the focus. |
| `--config` | path | Configuration file. Default: `<app-root>/.bca.json`. |
| `--paths` | glob | Only analyze AL files below these project-relative folders or globs. Repeatable. |

- The user guides are in `guides/`: `<id>.md` per documented UI test,
  `use-case-<feature>.md`, `journey-<name>.md`, `runbook.md`, `index.md`, and
  `diagrams/*.svg`; with `html`, also `index.html`. A page of the system lists
  its guides, and a guide links to the pages it uses.
- The UI tests are found in `sources.uiTests.path` of `.bca.json`, or in the
  folder with the most scenarios.
- The same source gives the same files, byte for byte: a run changes only what
  changed and removes what it wrote before and no longer writes.

### `docs tag`

```text
bca docs tag [test-root] [--procedure <name>] [--write]
bca docs tag [test-root] --id <document-id> (--set <tag=value> | --unset <tag>) [--dry-run]
bca docs tag --tags
```

Writes the documentation tags of AL UI tests. A UI test without `[SCENARIO]`
documents nothing: without `--set` or `--unset`, `docs tag` drafts its tags
from what it does, a `[SCENARIO]` (`Create a new <record>.` when it creates
one, otherwise the page it opens and its name) and a `[WHEN]` before its first
step. With `--write` the drafts go into the AL files, and the tests become
scenarios: refine them with `--set`, and add `[THEN]` with what the user sees.

```sh
bca docs tag ./test/UITest
bca docs tag ./test/UITest --procedure NoSeriesPage_DrillDown --write
bca docs tag ./test/UITest --id partner-create --set OWNER=Integration --dry-run
bca docs tag ./test/UITest --id partner-create --unset RELATED=partner-edit
bca docs tag --tags
```

| Option | Value | Description |
| --- | --- | --- |
| `--procedure` | name | Draft only this test. |
| `--write` | flag | Put the drafts into the AL files; without it they are only shown. |
| `--id` | document ID | The stable `[DOC-ID]` of the test whose tag `--set` or `--unset` changes (`bca docs --list` shows them). |
| `--set` | tag=value | Add or replace a tag, such as `OWNER="Integration Ops"`. |
| `--unset` | tag | Remove a tag: `TAG`, or `TAG=value` for only that entry. |
| `--qualifier` | type | The prerequisite type of a `[GIVEN]` tag, such as `MASTER-DATA`. |
| `--expected-hash` | SHA-256 | Reject the write when the AL file changed after reading. |
| `--dry-run` | flag | With `--set` or `--unset`: preview without writing AL. |
| `--tags` | flag | List the tags BC Atlas reads, and the prerequisite types. |

## Share

### `export`

```text
bca export [app-root] [-o <path>] [options]
```

Writes the BC Atlas view as one self-contained, offline HTML file to share: a
page with Start, the map on every level, in every viewpoint, and by every
status, each finding and story, and Setup. A picture or a list
of one part of the map, story, or object is what [`bca view`](#view) writes; Markdown
pages of the project are what [`bca docs`](#docs) writes.

With `--format archimate` it writes the model instead: every element and
relationship as an [ArchiMate Model Exchange File](./archimate.md#the-exchange-file)
that an ArchiMate tool opens.

The file opens on **Start**, the dashboard of the project: the state of the
check, what to do now, documentation from tests, permissions, the map, and
the numbers of the project. **Check** opens every finding as a table. Its tiles, their order and their size come from
`dashboard` in `.bca.json`; every tile names its source, and every number
leads to the nodes or findings behind it. `--open` opens the file on a part
of the map, a story, or a user guide instead.

```text
bca export ./app -o atlas.html
bca export ./app -o atlas.html --watch
bca export ./app -o onboarding.html --open journey-inbound-warehouse-request
bca export ./app --format archimate -o model.xml   # for an ArchiMate tool
```

#### Output

| Option | Value | Description |
| --- | --- | --- |
| `-f`, `--format` | format | `html` (default): the view as one offline file. `archimate`: the model as an [ArchiMate Model Exchange File](./archimate.md#the-exchange-file) of the Open Group, for an ArchiMate tool. Without it, a file name that ends in `.xml` means `archimate`. |
| `-o`, `--output` | path | Output file. Default: `bc-atlas.html`, or `bc-atlas.archimate.xml`. |
| `--title` | text | Title of the view. |
| `--open` | id | Where the file opens: a level (`modules`), a viewpoint (`information`), a status (`coupling`), a story (such as `journey-<name>`), or a user guide by its document ID. A link to the file with its own address (`#level=objects&viewpoint=information`) still wins. |
| `--watch` | flag | Write again whenever AL source, `app.json`, or `.bca.json` changes. Stop with `Ctrl+C`. |
| `--debounce` | milliseconds | Delay before writing again with `--watch`. Default: `250`. |

#### Filters

| Option | Value | Description |
| --- | --- | --- |
| `--namespace` | glob | Include matching namespaces. Repeatable. |
| `--type` | types | Include object types. Comma-separated and repeatable. |
| `--include` | glob | Include matching file paths or object selectors. Repeatable. |
| `--exclude` | glob | Exclude matching file paths or object selectors. Repeatable. |
| `--paths` | path or glob | Only analyze AL files in these folders (or matching these globs), relative to the project root. Repeatable. Speeds up large repositories such as BCApps. |

#### General

| Option | Value | Description |
| --- | --- | --- |
| `--project-root` | path | Analyze this app or multi-app workspace; the positional path becomes the focus. |
| `--config` | path | Configuration file. Default: `<app-root>/.bca.json` when present. |
| `--strict` | flag | Fail when analysis produces warning or error diagnostics. |

## Set up

### `init`

```text
bca init [app-root] [--config <path>] [--dry-run]
```

Writes `.bca.json` with the title of the app and the `$schema` that gives an
editor the keys. A file that exists keeps every setting; keys of older
versions (`paths`, `include`, `exclude`, `namespaces`, `types`, `al`,
`layers`, `docs.tests`) move to their section of today. `--dry-run` writes
nothing and prints the file.

### `mcp`

```text
bca mcp
bca-mcp
```

Starts the Model Context Protocol server on stdio. See
[Agent integration](./agent-integration.md).

## Configuration file

`.bca.json` at the input root is loaded automatically; `--config` selects
another file. Command-line values go over it.

| Section | Description |
| --- | --- |
| `title`, `projectRoot` | Title of the view, and the root of the AL project, relative to the file. |
| `sourceUrl`, `sourceRef`, `sourcePathPrefix` | Link template for source locations, with `{file}`, `{line}`, and `{ref}`. |
| `sources` | What is read and which task it feeds: `al` (`paths`, `include`, `exclude`, `namespaces`, `types`), `uiTests` (`path`), `project` (`workspaceFile`), `git` (`against`); each with `use`. |
| `check`, `forbiddenDependencies` | Health-check defaults (`failOn`, `cycles`, `maxFanIn`, `maxFanOut`, `severities`, `contexts`, `contractExpectations`, `undeclaredDependencies`, `documentation`) and the dependency rules. |
| `elements`, `relationships` | Per ArchiMate element and relationship: whether it shows and counts as a dependency, and per AL type its color and symbol. |
| `important`, `map`, `filters`, `dashboard` | What counts in the project, what the map opens with, named filters, and the tiles of the start page. |
| `docs` | The documentation: `outputDir`, `formats`, `pictures`, and the [documentation profile](./layers.md#what-is-written-and-how-the-documentation-profile). |
| `export` | What `bca export` writes: `outputDir`, `formats`. |

A key BC Atlas does not know is an error that names the file and the line.
See [Configuration](./configuration.md) for every section.

BC Atlas resolves the complete `projectRoot` before it applies a folder,
namespace, or include focus. References that cross the focus become aggregated
boundary nodes with a `boundaryCategory` of `microsoft-base-app`,
`declared-dependency`, `same-app-outside-focus`, or `unknown`. Dependency
symbols are loaded from `.app` files under `.alpackages` and in every
`al.packageCachePath` of `.vscode/settings.json` or the `.code-workspace` file;
an unreadable package produces a `symbol-package-error` diagnostic.

See [`.bca.example.json`](../.bca.example.json) for a complete example.