# BC Atlas for VS Code

![BC Atlas: your AL apps as one graph, read from the source: see it, check it, and tell its story, right in VS Code](marketing/social-preview.jpg)

**See your Business Central AL apps as one graph, read from the source:
every object, what it does with the others, what is wrong with it, and the
story of how it works.** One view, a toolbar and the graph, right next to
your code.

[![CI](https://github.com/SchulzOli/BC-Atlas/actions/workflows/ci.yml/badge.svg)](https://github.com/SchulzOli/BC-Atlas/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2f6fe0.svg)](https://github.com/SchulzOli/BC-Atlas/blob/main/LICENSE)
[![Docs](https://img.shields.io/badge/docs-schulzoli.github.io-2f6fe0.svg)](https://schulzoli.github.io/BC-Atlas/)

Open a folder with an `app.json`, and BC Atlas analyzes it. There is nothing
else to install: the extension brings its engine along and runs it on the
editor's own Node.js runtime. Everything stays on your machine.

## First: how it works

![The landscape of the purchasing example: application interfaces, application components, and data objects in three columns; a codeunit is selected, and its way from the page to the tables is lit](marketing/screenshots/view.png)

The view opens on the **Overview**: how the app works, from left to right.
The application interfaces, the application components behind them, and the data objects. Lines stay quiet until you
click something; then its way lights up, from the screen to the tables it
ends in. A large project
shows areas in place of single objects, and an area opens with a double
click.

## Three areas: Start, Map, Setup

The source code is the only fact. Everything BC Atlas reads from it is one
graph. **Start** says how the project stands and leads into the map,
**Setup** says what is read and what the words mean, and the **Map** shows
the graph. Three switches above the map decide what you see of it:

- the **level** is how close you are: the landscape, the apps, the modules,
  the objects, the procedures of one object;
- the **viewpoint** is which elements and relationships show, by the names
  of ArchiMate: layered (everything), information structure, application
  cooperation, application structure, application usage, business process
  cooperation (the user guides), organization;
- the **status** is what the colors say: health, guide reach, permissions,
  coupling, cohesion, propagation, or visibility;
- **2D**, **Diagram**, **3D**, or **List** is the form, for any of them: the
  list is a table of the same nodes, sortable by column;
- **Find** lights up what you look for, **Check** puts the findings on the
  nodes they are about;
- click a node for what it is, its findings with the fix, and its
  relations; **Go to source** opens its line;
- double-click to go into it: an app or a namespace opens to its objects, an
  object to its procedures. A trail next to the switches says where you are,
  and every part of it is one click back. Nothing jumps: what stays in the
  picture stays where it is.

## The same graph as a diagram, and in space

![The information structure viewpoint as a diagram: tables on the right, the code that reads and writes them on the left](marketing/screenshots/diagram.png)

A diagram puts the same nodes in layers, in the direction of their
relations: who uses whom reads from left to right. In 3D, drag to turn the
graph. The selection, the search, and what the filter leaves out stay when
you switch.

![The objects in 3D with the findings as rings](marketing/screenshots/space.png)

## Open an object

![A codeunit from the inside: its procedures and events as nodes, and what each of them reads, writes, and calls](marketing/screenshots/inside.png)

Double-click an object and it opens: its procedures, triggers, and events
become nodes, with what each of them does to other objects. Double-click a
procedure and the editor is at its line.

## Stories: documentation and demonstration

A story is generated from the source, like everything else. It walks through
the graph step by step, with a text for each step and the nodes it is about:

- **what the system is**, from the outside in, to explain it to someone new;
- **what to fix**, one finding at a time, with the fix.

Press **Play** to demonstrate, **Markdown** to keep the story as a document.

## Right where you code

- **The graph follows the source**: save a file and it is read again.
- **The graph follows the editor**: the object of the file in front is the
  selected node.
- **CodeLens** above every object: how often it is used and how much it
  uses.
- **Problems panel**: health findings at their file and line,
  with the fix in the message.
- **Right-click in an AL file**: Show This Object, Show This Object in 3D,
  Show This Object from the Inside.
- **Status bar**: health at a glance.

## Everything you see, you can keep

**Export** saves the picture (PNG, SVG), the nodes and
relations (CSV), the view and every story (Markdown), and a link to the view
as it is. **BC Atlas: Export…** writes the whole view as one offline HTML
file for people without VS Code: a few hundred kilobytes for thousands of
objects.

## For AI agents

The extension registers the **BC Atlas MCP server**, so agents in VS Code, for
example GitHub Copilot in agent mode, can check the health, read any level, viewpoint, status, or
story of the map, fix a finding, and check again.

## Get started

1. Install BC Atlas and open a folder with an `app.json` (or a folder above
   several apps).
2. Click the BC Atlas icon in the activity bar, or run **BC Atlas: Open Start**.
3. Choose **Story › What … is** for a first walk through the system.
4. Turn on **Check** to see the findings on the graph. The Problems panel
   shows the same findings, and `bca check` gates on them in CI.

## Commands

All commands are in the Command Palette under `BC Atlas: ...`.

| Command | Does |
| --- | --- |
| Open Start | Shows the view. |
| Open Map | Shows the map, on the AL object at the cursor when there is one. |
| Run Check | Analyzes again and fills the Problems panel; the same rules as `bca check` in CI. |
| Write Documentation | Writes the pages of the system and the user guides from the AL UI tests (`bca docs`). |
| Suggest Tags for UI Tests | Drafts the documentation tags of UI tests that have none (`bca docs tag`). |
| Export… | Writes the view as one offline HTML file to share, or the model as an ArchiMate exchange file. |
| Set Up… | Chooses the app, or a folder above several apps, and opens `.bca.json`, the one file with every setting. |

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `bcAtlas.project` | empty | Folder to analyze, relative to the workspace. Empty: the first app, or the workspace folder when it holds several apps. |
| `bcAtlas.paths` | `[]` | Only analyze these folders or globs (like `--paths`); speeds up large repositories such as BCApps. |
| `bcAtlas.problems` | `true` | Findings in the Problems panel. |
| `bcAtlas.codeLens` | `true` | CodeLens above AL objects. |
| `bcAtlas.followEditor` | `true` | Select the object of the active editor in the graph. |
| `bcAtlas.nodePath` | empty | Node.js 22 or later for the engine; empty uses the runtime built into VS Code. |

## CI, pipelines, and the command line

The same engine is the `bc-atlas` npm package: `bca check` gates pull
requests, `bca export` writes reports and the view as one file, and
`bca docs --check` keeps the generated documentation in sync. See the [documentation](https://schulzoli.github.io/BC-Atlas/).

## Privacy

The analysis runs locally, inside VS Code. BC Atlas sends no telemetry and
makes no network requests.

## Requirements

VS Code 1.101 or later. No AL symbols needed; with `.alpackages`, references
into Microsoft's apps resolve too. Large projects take a while on the first
analysis (the Base Application with the System Application and Business
Foundation: about two minutes); afterwards the view opens in about a second.

The screenshots show the example apps of the
[BC Atlas repository](https://github.com/SchulzOli/BC-Atlas/tree/main/examples)
(`purchasing-app` and `multi-app`); `vscode/marketing/screenshots.mjs` takes
them.

## License

MIT. BC Atlas bundles `tree-sitter-al` and `web-tree-sitter` (MIT), elkjs
(EPL-2.0), resvg (MPL-2.0), and Liberation Sans (OFL-1.1).
