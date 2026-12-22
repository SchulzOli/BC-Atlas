# Configuration

Every setting of a project is in one file: `.bca.json` in the input root.
Nothing is set per user. Use `--config` to select another file; an option on
the command line goes over the file for that one call.

## Create a configuration

```sh
bca init
```

writes `.bca.json` next to `app.json`, with the title of the app and the
`$schema` that gives an editor completion and checks (the VS Code extension
applies the schema on its own). A file of an older version is rewritten in
the sections of today; `bca init --dry-run` shows the result first. The
complete reference is [`.bca.example.json`](../.bca.example.json). A small
file looks like this:

```json
{
  "$schema": "./node_modules/bc-atlas/schemas/bca.schema.json",
  "title": "Sales",
  "sources": {
    "al": { "namespaces": ["Contoso.**"], "exclude": ["**/obsolete/**"] }
  }
}
```

Every key is optional; without a file the defaults apply. A key BC Atlas does
not know, or a value of the wrong kind, is an error that names the file and
the line:

```text
bca: .bca.json:4: "paths" is now sources.al.paths; run "bca init" to rewrite the file
```

## The sections

| Section | Sets |
| --- | --- |
| `title`, `projectRoot`, `sourceUrl`, `sourceRef`, `sourcePathPrefix` | The name, the root of the AL project, and the [link to the source](#link-to-the-source) |
| [`sources`](#sources-what-is-read) | What is read, and which task each source feeds |
| [`check`, `forbiddenDependencies`](#check-dependency-rules) | The rules, the limits, and when a pipeline fails |
| [`elements`, `relationships`](#elements-and-relationships) | Per ArchiMate element and relationship: whether it shows and counts as a dependency; per AL type its color and symbol |
| [`important`, `map`, `filters`, `dashboard`](#the-view) | What counts in the project, what the map opens with, named filters, the tiles of the start page |
| [`docs`](#shape-the-generated-documentation) | Where and how the documentation is written |
| [`export`](#export) | Where `bca export` writes, and in which formats |

## Sources: what is read

```json
{
  "sources": {
    "al": { "paths": ["core", "sales"], "namespaces": ["Contoso.**"], "exclude": ["**/obsolete/**"] },
    "uiTests": { "path": "test/processes", "use": ["docs", "check"] },
    "project": { "workspaceFile": "contoso.code-workspace" },
    "git": { "against": "main" }
  }
}
```

| Source | Keys | Reads |
| --- | --- | --- |
| `al` | `paths`, `include`, `exclude`, `namespaces`, `types` | The AL source: only these folders (globs allowed), files, namespaces, and object types (such as `table` or `codeunit`) |
| `uiTests` | `path` | The folder of the documented AL UI tests, relative to the project root. Default: the folder with the most scenarios |
| `project` | `workspaceFile` | The `.code-workspace` file whose folders and `al.packageCachePath` apply. Default: the one in the root, when there is exactly one |
| `git` | `against` | The branch, tag, or commit the source is compared with |

Every source has `use`: the tasks it feeds, of `view`, `check`, `docs`, and
`export`. Without `use` it feeds every task. UI tests with
`"use": ["docs"]` are written as guides but are not part of the view and
not checked by `check.documentation`. The AL source is what every task
reads: a task that `sources.al.use` does not name stops and says so. A task
that `sources.project.use` does not name reads the project without the
`workspaceFile` named there.

### Compare with Git

With `sources.git.against`, or `--against <ref>` on `bca view`, `bca check`,
and `bca export`, BC Atlas compares the working copy with a branch, a tag,
or a commit:

- **The map** has the status `changes`: every object and user guide is new,
  changed (a changed line is one of its own), removed, or affected. An
  object is affected when it uses one that changed; a user guide when a
  page it shows changed or is affected. The same words are states of a
  filter (`--state changed,affected`), and what was removed is on the map
  only where the changes are asked for.
- **Start** has the tile `changes`: the four numbers, the user guides to
  look at again, and the objects that change most often.
- **`bca check`** reports only the findings that were not there before, and
  fails only on those.
- **Commits** is a number of every object when `sources.git` is set: how
  often its file changed in the last 1,000 commits. Size the map by it
  (`--size commits`) to see where the project moves.

The earlier state is put together in a temporary folder (the files of
today, and from Git the ones that changed), analyzed with the settings of
today, and the folder is removed afterwards. Nothing is stored, the
repository is not touched, and neither authors nor commit messages are
read. A sparse or shallow checkout works as long as it has the commit to
compare with. In a pipeline the branch to compare with has to
be fetched (`git fetch origin main`, then `--against origin/main`).

Symbol packages are read from `.alpackages` and from every
`al.packageCachePath` of `.vscode/settings.json` and the `.code-workspace`
file.

## Link to the source

```json
{
  "sourceUrl": "https://github.com/example/repo/blob/{ref}/{file}#L{line}",
  "sourceRef": "main",
  "sourcePathPrefix": "apps/Sales"
}
```

The source file is relative to `projectRoot`. Use `sourcePathPrefix` when that
root is inside a larger repository.

## Check dependency rules

Add a `forbiddenDependencies` array to detect invalid architectural dependencies:

```json
{
  "forbiddenDependencies": [
    {
      "from": "Contoso.Core:**",
      "to": "Contoso.UI:**",
      "severity": "warning",
      "message": "Core must not depend on UI"
    }
  ]
}
```

Run `bca check` in CI. A rule with `"severity": "error"` fails the default
check; use `--fail-on warning` (or `--strict`) to fail on warnings too.

## Configure health checks

```json
{
  "check": {
    "failOn": "error",
    "cycles": "warning",
    "undeclaredDependencies": "warning",
    "documentation": "off",
    "maxFanIn": 25,
    "maxFanOut": 25,
    "contractExpectations": [
      {
        "interface": "object:interface:IPipelineStep",
        "methods": ["Execute"]
      }
    ],
    "contexts": [
      {
        "object": "object:codeunit:EDIPlatformContext",
        "maxCallDepth": 3,
        "roles": {
          "planning": ["object:codeunit:EDIPipelinePlanFactory"],
          "partnerResolution": ["object:codeunit:EDIPartnerContextResolver"]
        },
        "lazyReadMethods": ["TryGetExchange()"],
        "forbid": ["persistent-writes", "commits"]
      }
    ]
  }
}
```

`check.contractExpectations` opts selected interface methods into a warning
when a resolved enum implementation can complete silently through an empty
body, a constant `true` return, or a conditional path with no error. Each
`interface` selector must match exactly one existing interface object, and
every method name must exist on that interface. Selectors use the same syntax
everywhere, such as `object:interface:IPipelineStep`,
`id:50100`, or `namespace:Contoso.Pipeline`. Without an expectation, detected
neutral fallbacks are informational and do not fail the default check. Set
`failOn` to `"warning"` (or use `--fail-on warning`) to fail on configured
expectations.

The body classification is structural evidence from supported source syntax,
not proof of runtime behavior. Symbol-only bodies, unresolved delegation, and
ambiguous implementation signatures remain unknown rather than being treated
as empty or safe.

`check.contexts` opts specific objects into context-responsibility summaries.
Each `object` and role entry uses an existing object selector and must match
objects in the analyzed project. `maxCallDepth` is a positive integer with a
default of `3`; direct operations are reported separately from bounded
indirect call candidates. The analysis reports reads, persistent and temporary
writes, explicit commits, resolved calls, and in-memory assignments to global
variables. Permission grants and cache assignments are not persistent writes.
If temporary state cannot be determined, the write remains uncertain.

Planning and partner-resolution responsibilities are attributed only to
objects explicitly listed under `roles.planning` and
`roles.partnerResolution`. `lazyReadMethods` takes exact procedure signatures
on the selected object, such as `"TryGetExchange()"`; method names alone do not
establish a responsibility. Read-only lazy reads remain visible and permitted
unless `"lazy-reads"` is in `forbid`. The supported `forbid` values are
`"persistent-writes"`, `"commits"`, `"planning"`, `"partner-resolution"`, and
`"lazy-reads"`. An empty or omitted `forbid` reports evidence without asserting
a policy violation. Configured violations are warnings and follow the normal
`failOn` threshold.

Indirect findings are bounded candidates, not proof of runtime behavior.
Unresolved calls, cycles, and depth limits are disclosed in
`contextResponsibilities.summaries[].limitations`; the finding evidence
also identifies direct versus indirect effects. With no `check.contexts`
setting, health output retains its existing shape. CLI and MCP checks use the
same canonical analysis.

These policies are opt-in: without `check.contractExpectations`, detected
neutral contract fallbacks remain informational and do not become warnings.
Without `check.contexts`, no context-responsibility findings or
`contextResponsibilities` report section are produced.

See [Architecture health checks](./health-checks.md).

## Elements and relationships

BC Atlas speaks [ArchiMate](./archimate.md). The keys of `elements` and
`relationships` are the names of the ArchiMate exchange format; below each,
`al` sets the look per AL type or relation.

```json
{
  "elements": {
    "ApplicationComponent": { "al": { "codeunit": { "color": "#A96300", "symbol": "hexagon" } } },
    "BusinessRole": { "show": false }
  },
  "relationships": {
    "Serving": { "dependency": true, "al": { "uses": { "color": "#6B7280", "dash": true } } },
    "Association": { "dependency": false }
  }
}
```

| Key | Does |
| --- | --- |
| `show` | `false` leaves the element, the relationship, one AL type, or one relation out of the map, the list, and the exported files. Setup still lists it, with how many there are |
| `dependency` | Whether a relationship counts as a dependency: `false` takes its relations out of the cycles and out of the fan-in and fan-out of `bca check`. The map still draws them |
| `al.<type>.color`, `al.<type>.symbol` | The color (`#RRGGBB`) and the symbol (`box`, `circle`, `hexagon`, `diamond`, `cylinder`, `document`, `person`) of an AL type |
| `al.<relation>.color`, `al.<relation>.dash` | The color and the line of a relation |

Every node has a symbol next to its color, so what it is reads without the
color too: on the map, in the diagram, in the list, and in the filter.
Without a setting a table is a `cylinder`, an enum a `diamond`, a codeunit
and a query a `hexagon`, a page a `box`, a report and an XMLport a
`document`, a permission set and a profile a `person`, and the rest a
`circle`. In VS Code, Setup edits all of this: a change is shown as the
lines of `.bca.json` it changes, and a value set back to its default leaves
the file.

## The view

```json
{
  "important": { "propagationCost": true, "instability": true, "visibility": false },
  "map": { "level": "modules", "viewpoint": "Layered", "status": "health", "form": "2d", "groupBy": "module", "maxNodes": 2000 },
  "filters": {
    "Without permissions": { "elements": { "exclude": ["BusinessRole"] }, "relationships": { "exclude": ["Association"] } },
    "Around the item": { "scope": { "include": ["app:Contoso Core"] }, "focus": { "node": "table:CON Item", "depth": 2, "direction": "in" }, "state": ["warning", "none"], "mode": "dim" },
    "Guides by journey": { "elements": { "include": ["BusinessProcess", "ApplicationInterface"] }, "list": { "groupBy": "journey", "sort": "reach", "columns": ["file"] } }
  },
  "dashboard": [{ "tile": "health", "size": "wide" }, { "tile": "map", "filter": "Without permissions" }]
}
```

| Section | Does |
| --- | --- |
| `important` | The terms and metrics that count in this project: the glossary of Setup marks those that are `true` (a metric such as `instability` or `propagationCost`, an element such as `DataObject`, a relationship, a level, a viewpoint, a status). What is `false` does not count here: a status of that name is not offered, a tile, a way into the map, a number, or an AL type of that name is not on Start, and a rule of that name has no finding in the view (`bca check` still reports it; `check.severities` turns a rule off) |
| `map` | What the map opens with, in the page, in an exported file, and for `bca view` without the option: `level` (`apps`, `modules`, `objects`), the ArchiMate `viewpoint` by its name or id (`Information Structure`, `information`), `status` (`none`, `health`, `changes`, `guides`), `form` (`2d`, `diagram`, `3d`, `list`), `groupBy` (what `--group` takes: `namespace` or `module`, `app`, `kind`, `element`, `layer`, `aspect`, `cycle`, `community`, `none`), and `maxNodes` (default 2,000): a map never draws more nodes. Above it each namespace stands for its objects, then each app, and where no group can (a focus, the inside of a namespace) the most connected nodes stay; the map says so and names the next step. Text, Markdown, and CSV of `bca view` list everything |
| `filters` | Named filters of the map. `scope` by selector (`app:Contoso Core`, `namespace:Contoso.Core`, `table:Customer`, a name with `*`), `elements` and `relationships` by ArchiMate name or by what AL calls them (`DataObject` or `table`, `Triggering` or `calls`), each with `include` and `exclude`; `state` (the worst finding of a node: `error`, `warning`, `info`, `none`; the reach of the user guides: `documented`, `reached`, `unreached`; the permission: `permitted`, `unpermitted`; or a rule of the check by its name); `focus` (`node`, `depth`, a number or `all`, `direction`: `both`, `in`, `out`, and `path` to another node); `mode` (`hide`, the default, or `dim`); `crossing` (`true`: only the relations between objects of two namespaces or apps); `list` (how the list shows with this filter: `groupBy` as `--group` takes it, with `feature`, `journey`, `role`, `page`, and `file` for user guides; `sort`, a column such as `reach` or `findings`, `-` in front turns it round; `columns` on top of its own: `visibility`, `guides`, `file`, `id`, `instability`, `changed`; `rows`: `nodes` or `relations`). The Filter panel of the view writes them (**Save in .bca.json**) and lists them, Start shows them as ways into the map, and `bca view --filter <name>` and `#filter=<name>` in an exported file show the same nodes |
| `dashboard` | The tiles of Start in their order: `tile` (`health`: the state of the check; `todo`: the rules with findings, the most severe first; `guides`: documentation from tests; `map`: the ways into the map; `permissions`; `hotspots`: what changes often times how many objects use it, from the history of Git; `metrics`: the numbers of the project; `sources`: what is read; `changes`: what is new, changed, removed, and affected against Git), `size` (`normal`, `wide`), and for the map tile a `filter` of `filters` it counts and opens through. Without it Start shows `health`, `todo`, `guides`, `permissions`, `hotspots` (when the history of Git is read), `map`, `metrics`, and `sources`, and `changes` after `health` when there is a comparison. In VS Code **Customize** on Start writes it. Every tile names its source, and every number is a way to the nodes or findings behind it |

All four sections are read, checked, and applied.

## Export

```json
{ "export": { "outputDir": "docs/atlas", "formats": ["html", "archimate"] } }
```

`bca export` without `--format` and `--output` writes every format of
`formats` (default `html`) into `outputDir`: `bc-atlas.html` and
`bc-atlas.archimate.xml`.

## Shape the generated documentation

[`bca docs`](./layers.md) writes every page and section in English unless
`docs` says otherwise:

```json
{
  "docs": {
    "outputDir": "docs/atlas",
    "formats": ["markdown", "html"],
    "pictures": "auto",
    "pages": { "stories": false, "views": ["information", "cooperation"] },
    "scope": { "apps": ["Contoso Sales"], "types": ["table", "codeunit", "page"], "exclude": ["*Test*"] },
    "sections": { "object": ["Inside", "Uses", "Used by"] },
    "titles": { "Used by": "Who uses it", "README": "Our system" },
    "language": "de",
    "names": { "objects": "objekte/{type}/{name}.md", "readme": "index.md" },
    "templates": "docs/templates",
    "profiles": {
      "management": { "outputDir": "docs/overview", "pages": { "objects": false } }
    }
  }
}
```

| Key | Default | Does |
| --- | --- | --- |
| `outputDir` | `docs/atlas` | The folder of the documentation; the user guides are in `guides/` below it |
| `formats` | `["markdown"]` | The formats of the user guides: `markdown`, `html` |
| `pictures` | `auto` | Pictures of single objects: `auto` (up to 400 objects), `all`, or `none` |
| `pages` | every page | Per kind (`readme`, `architecture`, `findings`, `index`, `map`, `apps`, `namespaces`, `objects`, `views`, `stories`): `false` leaves it out, a list of names, IDs, or patterns with `*` keeps those |
| `scope` | the whole system | Only objects that match `apps`, `namespaces`, `types`, and no entry of `exclude` are documented |
| `sections` | every section | Per kind of page (`readme`, `architecture`, `findings`, `index`, `map`, `app`, `data`, `flows`, `permissions`, `operations`, `visibility`, `refactoring`, `namespace`, `object`, `view`, `story`): the sections to write, in that order |
| `titles` | | A heading in English, and what to call it; `object.Used by` for one kind of page, `README` for the title of the first page |
| `language` | `en` | `de`: the fixed headings, table headers, labels, and the footer in German |
| `names` | | The file of a kind of page, with `{name}`, `{type}`, `{id}`, `{app}`, `{namespace}`; links and pictures follow |
| `templates` | | Folder with `<kind>.md` templates: <code v-pre>{{title}}</code>, <code v-pre>{{summary}}</code>, <code v-pre>{{picture}}</code>, <code v-pre>{{section "Uses"}}</code>, <code v-pre>{{body "Uses"}}</code>, <code v-pre>{{sections}}</code>, <code v-pre>{{footer}}</code>, and facts such as <code v-pre>{{name}}</code> |
| `profiles` | | Named sets of the keys above for `bca docs --profile <name>`; each writes to its `outputDir`, or to `<outputDir>-<name>` |

A setting that is not valid writes nothing: the error names the key and
lists what can be chosen. See
[the documentation profile](./layers.md#what-is-written-and-how-the-documentation-profile)
for each key, the sections of each kind of page, and what `language`
translates.

See the [CLI reference](./cli-reference.md#configuration-file) for all properties.
