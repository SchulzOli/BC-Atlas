# BC Atlas

[![CI](https://github.com/SchulzOli/BC-Atlas/actions/workflows/ci.yml/badge.svg)](https://github.com/SchulzOli/BC-Atlas/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Docs](https://img.shields.io/badge/docs-schulzoli.github.io%2FBC--Atlas-0b62d6)](https://schulzoli.github.io/BC-Atlas/)

![BC Atlas: your AL apps as one graph, read from the source: see it, check it, and tell its story, right in VS Code](./vscode/marketing/social-preview.jpg)

**Understand and document Microsoft Dynamics 365 Business Central AL
projects - straight from source.**

BC Atlas (`bca`) parses AL with
[`tree-sitter-al`](https://github.com/SShadowS/tree-sitter-al), resolves
objects, calls, events, data access, and permissions into one graph, and
does two things with it: it **shows** the graph in one view (VS Code, a
browser, the terminal, or a chat), and it **writes** the documentation of the
repository, in sync with the source. A health check guards it in CI.
Parser and renderer are WebAssembly: Node.js is the only requirement.

**Documentation: [schulzoli.github.io/BC-Atlas](https://schulzoli.github.io/BC-Atlas/)**

## Start here

In the folder of your repository, with one app or many:

```sh
npm install --global bc-atlas
cd path/to/repository
bca docs                    # writes docs/atlas: the documentation of the repository
```

`docs/atlas/README.md` is where to start reading. It leads to:

| Page | Answers |
| --- | --- |
| `README.md` | **How it works**: application interfaces, application components, and data objects in one picture; every app with what it is for, where to start, and how much of each app is documented. |
| `apps/<app>.md` | **What an app is**: its README, its entry points, its data, and what other apps can build on. |
| `apps/<app>/` | **An app in depth**: its data model, what happens from each action (flows), its permissions, how it runs, what is public and internal, and what to refactor. |
| `objects.md` | **Where an object is**: every object of every app by its name, with its purpose. |
| `architecture.md` | **How it is connected**: the apps and what each uses of the others (declared, undeclared, not found), and the namespaces and what depends on what. |
| `findings.md` | **What the health check found**, on which objects. |
| `guides/index.md` | **How it is used**: a user guide per documented AL UI test. |

The pages are generated from the AL source, its UI tests, and the README of each app alone, and the same source gives
the same pages, so they can be kept in sync:

```sh
bca docs --check            # fails when the pages differ from the source: a step for a pipeline
```

The same without files: `bca view` prints what there is to see, `bca export`
writes the view as one file to open in a browser, and in VS Code the
**BC Atlas** extension shows it next to the code. An AI agent gets it through
the MCP tools `bc_atlas_docs` and `bc_atlas_view`.
[Guide](./docs/layers.md), [example](./examples/docs/warehouse-app/README.md).

More commands:

```sh
bca check                   # health gate for CI
bca view                    # what there is to see: the levels, viewpoints, statuses, and stories of the app
bca export -o atlas.html   # the view as one offline HTML file to share
```

In VS Code, install the **BC Atlas** extension and open an AL project:

![The BC Atlas view: the map of an app in three columns (application interfaces, application components, data objects), a codeunit selected with its facts and relations](./docs/generated/images/view.png)

One page with three areas: **Start** (the dashboard of the project), **Map**, and
**Setup** (what is read, and what the words mean). On the map three switches
choose the part of the one graph BC Atlas reads from the source: the
**level** (how close), the **viewpoint** (which elements and relationships),
and the **status** (what the colors say); in **2D**, as a **diagram**, in
**3D**, or as a **list**. **Check** puts the findings on the nodes; a **story** walks through
it step by step, as documentation, test, and demonstration.
[Guide](./docs/vscode.md)

## Features at a glance

| Area | Command | What you get |
| --- | --- | --- |
| **Show** | BC Atlas extension | The view in the editor: Start, Map, and Setup. Every object, app, and namespace is a node of one graph; level, viewpoint, and status choose a part of it, as a 2D graph, a diagram, or a 3D graph; stories walk through it; everything exports. The graph follows the source and the editor; findings in the Problems panel; CodeLens above AL objects; the MCP server for agents. [Guide](./docs/vscode.md) |
| | `bca export` | The same view as one offline HTML file to share. |
| | `bca view` | The view without a window, for the terminal, pipelines, and agents: any level, viewpoint, status, story, or object of the one graph as text, CSV, Markdown, SVG, or PNG. `bca view --level objects --viewpoint information --form diagram -o information.svg`, `bca view --story fix`, `bca view --inside codeunit:50100`. The same code draws the app and writes these files. [Reference](./docs/cli-reference.md#view) |
| | MCP App (`bc_atlas_view`) | The same view inside the conversation, in every client that renders [MCP Apps](./docs/agent-integration.md#the-view-in-the-chat-mcp-app). Released together with the extension. |
| **Document** | `bca docs` | The one documentation of a repository: how it works, how its apps and namespaces are connected (`architecture.md`), and the system explained from the whole down to each procedure, one page per app, namespace, and object, each with a picture. In sync with the source (`--check`). [Guide](./docs/layers.md), [example](./examples/docs/multi-app/README.md) |
| | | In the same folder, user guides from AL UI tests (`[SCENARIO]`, `[GIVEN]`, `[WHEN]`, `[THEN]`) as Markdown or HTML, with real captions and translations, a flow diagram per scenario, and a process per use case; `bca docs tag` drafts the tags of tests that have none. [Guide](./docs/al-ui-test-documentation.md), [example](./examples/docs/warehouse-app/guides/index.md) |
| **Check** | `bca check` | Health findings - dependency cycles, forbidden dependencies, hot spots, undocumented public API, and diagnostics - with a CI exit code, also as SARIF for code scanning. [Rules](./docs/health-checks.md) |
| **Set up** | `bca init` | The first `.bca.json` of a project: every setting in one file. [Configuration](./docs/configuration.md) |
| | `bca mcp` | A Model Context Protocol server for AI agents, with six tools named like the commands. |

Run `bca` for the same overview in your terminal and `bca help <command>` for
options and examples.

## The switches of the map

Three switches choose a part of the one graph. `bca view` lists what a
project has.

| Switch | Values | Answers |
| --- | --- | --- |
| `--level` | `landscape`, `apps`, `modules`, `objects`, `procedures` | How close: how it works in three columns, the apps, the namespaces, every object, or one object from the inside (`--inside`). |
| `--viewpoint` | `layered`, `information`, `cooperation`, `structure`, `usage`, `process`, `motivation`, `implementation`, `migration`, `organization` | Which elements and relationships, by the ArchiMate viewpoint: everything, the data and what reads and writes it, calls and events, interfaces and what implements them, pages and reports, who does what (business roles, the user guides as business processes, and their pages), the rules of the check and what they find, the files and what is written in each, two states of Git and the gap between them, permission sets. |
| `--status` | `health`, `guides`, `permissions`, `coupling`, `cohesion`, `propagation`, `visibility` | What the colors say: the worst finding, what a user guide reaches, what a permission set permits, how stable a node is, how much a namespace holds together, how far a change reaches, what is public. |

```sh
bca view --level landscape -o landscape.svg
bca view --level objects --viewpoint information --form diagram -o information.svg
bca view --level modules --viewpoint cooperation
bca view --level objects --status coupling -f md
```

The lenses of earlier versions are combinations of the switches:
[the table](./docs/cli-reference.md#from-lenses-to-switches).

`--inside codeunit:50100` opens one object to its procedures and what each
does; `--focus "table:Sales Header" --depth 2` shows a node and what is near it.

### Pictures

Drawn by `bca view` from the checked-in [warehouse example](./examples/README.md).

![The landscape of the warehouse example: application interfaces, application components, and data objects in three columns](./docs/generated/images/landscape-view.png)

| Information structure | Application usage |
| --- | --- |
| ![The information structure viewpoint: the code that reads and writes the table](./docs/generated/images/information-view.png) | ![The application usage viewpoint: a page, its extension, and its source table](./docs/generated/images/usage-view.png) |

## What BC Atlas understands

- extensions and customization targets, implemented interfaces, and
  enum-mediated implementations;
- dependencies through `Record`, object references, and database types;
- procedure calls, including typed codeunit variables, overloads, chained
  calls, and `EventSubscriber` attributes;
- table reads, writes, schema relations, explicit commits, and safe
  cardinality evidence;
- permission sets: table-data `RIMD` rights, execute rights, and composed sets
  across dependent apps;
- pages, parts, actions, and navigation;
- what characterizes each object, field, and procedure: captions, `///`
  summaries, access, obsolete state, data classification, page and table
  types, size, and cyclomatic complexity, also for objects in symbol
  packages;
- `app.json` metadata, `.alpackages` symbols and `al.packageCachePath`,
  `.code-workspace` multi-root workspaces, cycles, hubs, orphans, and
  unresolved references.

Calls are resolved from the source, by name and number of arguments. Colors
of relations are the same on every level and in every viewpoint, and every relation keeps its evidence
(operations, source procedures, locations).

## Guard it in CI

```sh
bca check --fail-on warning
```

```json
{
  "check": { "failOn": "warning", "cycles": "error", "maxFanIn": 25, "maxFanOut": 25 },
  "forbiddenDependencies": [
    { "from": "Contoso.Core:**", "to": "Contoso.UI:**", "severity": "error", "message": "Core must not depend on UI" }
  ]
}
```

`--format markdown` produces a summary for pull requests or job pages, and
`--format sarif` a report for code scanning. A pipeline is three steps,
`bca check`, `bca docs --check`, and `bca export`
([`examples/pipeline.yml`](./examples/pipeline.yml)).

## See how it works

```sh
bca view --level landscape                    # which interfaces, with which components, on which data objects
bca view --level landscape -o landscape.svg   # the same as a picture, in three columns
bca export -o atlas.html                      # the view as one file; it opens on the landscape
```

The overview is the first thing the view shows: application interfaces, application components, and data objects
in columns, read from left to right. Lines are quiet; select an object and
its way through the app lights up. See
[the view](./docs/vscode.md#the-overview-how-it-works).

## Documentation

Read the docs at **[schulzoli.github.io/BC-Atlas](https://schulzoli.github.io/BC-Atlas/)**, with
search, or browse them here, starting with the [table of contents](./docs/_TOC_.md):

- [Getting started](./docs/getting-started.md) and [BC Atlas for VS Code](./docs/vscode.md)
- [The pages of the system](./docs/layers.md) and [user guides from AL UI tests](./docs/al-ui-test-documentation.md)
- [Health checks](./docs/health-checks.md)
- [Configuration](./docs/configuration.md) and the complete [`.bca.example.json`](./.bca.example.json)
- [Agent integration and MCP](./docs/agent-integration.md)
- [CLI reference](./docs/cli-reference.md) and [troubleshooting](./docs/troubleshooting.md)
- Generated examples: the documentation of the [warehouse example](./examples/docs/warehouse-app/README.md) with its [user guides](./examples/docs/warehouse-app/guides/index.md), and of the [three-app example](./examples/docs/multi-app/README.md)

## AI agents and tools

```sh
bca mcp                  # MCP stdio server (also installed as bca-mcp)
bca help <command>       # options and examples of one command
```

Agents should pass arguments as arrays, parse stdout only after a successful
exit code, and preview changes with `--dry-run`. The MCP server has six
tools, named like the commands (`bc_atlas_view`, `bc_atlas_check`,
`bc_atlas_docs`, `bc_atlas_export`, `bc_atlas_init`), and shows the view
itself as an MCP App. See
[agent integration](./docs/agent-integration.md).

## How it works

```text
*.al + app.json + .alpackages
  -> tree-sitter AL syntax tree
  -> objects, members, relations          (src/analyzer.js)
  -> resolved model with evidence         (src/resolver.js, call analysis, semantics)
  -> one project: selection and insights  (src/project.js)
  -> health findings                      (src/health.js)
  -> the atlas: everything as one graph with levels, viewpoints, statuses, findings, and stories (src/app/atlas.js)
  -> the view: Start, Map, and Setup, in VS Code (vscode/), as one file, or as text and pictures (src/app)
  -> the documentation: pages and guides  (src/app/layers.js, src/docs)
```

Every command starts at `src/project.js` and reads the same analysis, so the
VS Code extension, `bca view`, `bca docs`, `bca export`, and `bca check`
always agree. Every command is defined once in `src/capabilities.js`; help,
argument validation, the MCP tools, and the generated reference derive
from it.

### Current limits

Object references resolve by object type, ID, name, namespace, app
preference, and declared dependencies, including symbol packages. Calls
resolve by name and number of arguments; dynamic calls and unusual subscriber
forms stay syntactic or unresolved when the source does not identify a target.
Conditional compilation is represented as parsed, not evaluated: what every
branch of an `#if` declares and refers to is in the
model. A declaration whose header differs by branch while the body is shared
(`#if X` / `table 50100 "A"` / `#else` / `table 50101 "A"` / `#endif` /
`{ ... }`) is there once, with the header of the first branch.

## Development

```sh
git clone https://github.com/SchulzOli/BC-Atlas.git
cd BC-Atlas
npm ci
npm run check      # syntax check and generated-docs check
npm test
npm run examples   # regenerate examples/output and examples/docs
npm run site:dev   # documentation website with live reload
```

The website is built with VitePress from the Markdown in this repository
(`README.md`, `docs/`, `examples/`) and published to GitHub Pages by the `Docs`
workflow on every push to `main`.

Container:

```sh
docker build -t bc-atlas .
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/workspace" bc-atlas docs /workspace/app -o /workspace/docs/atlas
```

The AL grammar ships as `vendor/tree-sitter-al.wasm`. Dependabot proposes its
new versions; `npm run update:grammar` takes one over (see
[vendor/README.md](./vendor/README.md)). The [roadmap](./ROADMAP.md)
lists planned work.

### Repository layout

| Folder | What it is |
|---|---|
| `src/`, `vendor/`, `schemas/` | BC Atlas itself: the `bca` CLI and the MCP server (npm package `bc-atlas`) |
| [`vscode/`](./vscode/) | The VS Code extension |

### Publishing

Releases are published manually through the `Release` workflow
(`.github/workflows/publish-npm.yml`). Set the version of both packages with
`npm run version:set -- <version>`, merge it, then run the workflow on `main`
with that exact version. It rejects mismatched, already published, or already
tagged versions, and tests the npm package and the VS Code extension, the
packaged `.vsix` included, before anything is published. Then it publishes the
npm package with the selected dist-tag and, unless switched off, the extension
to the Visual Studio Marketplace and, with the secret `OVSX_PAT`, to Open VSX.
Last, it tags the commit as `v<version>` and creates a GitHub release with
the version's `CHANGELOG.md` section and the `.vsix`.

No token is stored for either registry. npm authenticates through
[trusted publishing](https://docs.npmjs.com/trusted-publishers): the package's
trusted publisher on npmjs.com is this repository's `publish-npm.yml`
workflow. The Marketplace publisher `SchulzOli` is signed in with Microsoft
Entra ID through GitHub's OIDC token in the `marketplace` environment (see the
[launch checklist](https://github.com/SchulzOli/BC-Atlas/blob/main/vscode/marketing/README.md#launch-checklist)).
Every CI run uploads the `.vsix` as the `bc-atlas-vsix` artifact.

## Contributing and support

Contributions are welcome - see [CONTRIBUTING.md](./CONTRIBUTING.md) and the
[Code of Conduct](./CODE_OF_CONDUCT.md). Use [SUPPORT.md](./SUPPORT.md) for
help and [SECURITY.md](./SECURITY.md) for private vulnerability reports.
Release notes are in [CHANGELOG.md](./CHANGELOG.md).

## License

[MIT](./LICENSE). Dependencies retain their own licenses: `tree-sitter-al` and
`web-tree-sitter` are MIT, elkjs is EPL-2.0, resvg is MPL-2.0, and the
Liberation Sans font is OFL-1.1. See
[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
