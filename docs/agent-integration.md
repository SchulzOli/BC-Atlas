# Agent integration

An agent uses BC Atlas through its [MCP server](#mcp-server) or through the
CLI. Both have the same four tasks under the same names: understand (`view`),
check (`check`), document (`docs`), and share (`export`).

## Invocation rules

1. Pass each argument as a separate array item.
2. Do not construct a shell command string.
3. Read `bca view` as `text`, `md`, or `csv`, and `bca check` as `text`,
   `markdown`, or `sarif`. Over MCP, the tools return structured content.
4. Check for exit code `0` before you parse standard output.
5. Run `bca docs tag --set` and `--unset` with `--dry-run` first.
6. Pass `--expected-hash` when you write AL metadata.

## Source of truth

AL source is authoritative. Markdown, HTML, SVG, and PNG files are generated outputs.

Read the [generated capability summary](./reference/cli-capabilities.md) for
the current command list, and `bca help <command>` for the options of one
command.

## MCP server

BC Atlas includes a local MCP server. Install the package, then configure your MCP host to start `bca-mcp` (or `bca mcp`; both start the same server).

In VS Code, the [BC Atlas extension](./vscode.md) registers the server for you: agents in the editor (for example GitHub Copilot in agent mode) list **BC Atlas** among their MCP servers without any configuration.

### `.mcp.json` example

Copy [the MCP JSON example](./examples/mcp.json) to the configuration location for your MCP host.

When you open this repository in a Copilot-compatible host, its root `.mcp.json`
starts the local checkout with `node src/mcp.js`. Run `npm ci` first so the
server dependencies are available, then approve the server when prompted.

The tools that analyze a project accept `projectRoot` separately from `path`.
Set `path` to the folder that the agent should look at and `projectRoot` to
the app or multi-app workspace that it should analyze.

```json
{
  "mcpServers": {
    "bc-atlas": {
      "command": "npx",
      "args": ["--yes", "--package", "bc-atlas", "bca-mcp"]
    }
  }
}
```

This configuration uses `npx` to get BC Atlas and start its `bca-mcp` executable.

If BC Atlas is installed globally, use this shorter configuration:

```json
{
  "mcpServers": {
    "bc-atlas": {
      "command": "bca-mcp"
    }
  }
}
```

For a repository checkout, use an absolute source path:

```json
{
  "mcpServers": {
    "bc-atlas": {
      "command": "node",
      "args": ["C:/path/to/BC-Atlas/src/mcp.js"]
    }
  }
}
```

The server uses stdio. It writes protocol messages to standard output and logs to standard error.

### MCP tools

Six tools, named like the commands.

- `bc_atlas_view` is the [BC Atlas view](./vscode.md#the-bc-atlas-view) without a window, and in a client that renders MCP Apps the view itself ([The view in the chat](#the-view-in-the-chat-mcp-app)). Without arguments it returns the levels, viewpoints, statuses, and stories of the project; `level`, `viewpoint`, and `status` return that part of the one graph (nodes with their facts and findings, and relations), `inside` an object's procedures and what each does, `focus` a node and what is near it, `story` a generated walk through the graph (`system`: what the system is; `fix`: what to fix). `format` `data` (the default) returns structured content, `text`, `md`, or `csv` that text; `output` writes a file, also a picture (`svg`, `png`) in a `form`. The same as `bca view`.
- `bc_atlas_view` with `objects` returns a part of the resolved model, sized for a context: the objects its selectors name (as in `.bca.json`: `object:codeunit:50100`, `type:table`, `namespace:Contoso.Sales`, `app:Contoso Core`, ...), at most `limit` of them (default 50) with `next` as the `offset` of the following page, the relations that touch them, and a summary of the whole project. `detail: "summary"` (default) gives each object in a line and the relations counted by kind; `detail: "full"` gives every member and every relation with its evidence: ask for it for a few objects.
- `bc_atlas_view_call` is what the page of the view calls; an agent does not.
- `bc_atlas_check` returns the health report used by `bca check`.
- `bc_atlas_docs` writes the [documentation of a repository](./layers.md),
  in sync with the source, for one app or many: how it works, how its apps
  and namespaces are connected, the findings, one page per app, namespace,
  and object, and in `guides/` a
  [user guide per documented AL UI test](./al-ui-test-documentation.md). Its
  `action` says what it does:
  - `write` (default) writes the folder and returns where it is and what
    changed.
  - `check` writes nothing and says whether the folder matches the source and
    the documentation tags are valid.
  - `list` returns the documented UI tests and the tests without
    documentation; with `id`, one of them with its source hash.
  - `tag` works on the tags in the AL source: without `set` or `unset` it
    drafts the tags of the tests without documentation (`write: true` puts
    them into the AL files); `set` and `unset` change one tag of the test
    `id`; `tags: true` returns the tags BC Atlas reads.
- `bc_atlas_export` writes the view as one offline HTML file, like `bca export`.
- `bc_atlas_init` writes the first `.bca.json` of a project, or rewrites an
  older one; `dryRun` (the default) returns the file as it would be.

`set` and `unset` preview by default. A real write requires `dryRun: false`
and the latest `expectedFileHash`, the `fileHash` that `list` returned.

### The view in the chat: MCP App

The MCP server also brings the [BC Atlas view](./vscode.md#the-bc-atlas-view)
itself: in a chat client that renders
[MCP Apps](https://github.com/modelcontextprotocol/ext-apps) (Claude,
ChatGPT, VS Code, Goose, and others) the tool `bc_atlas_view` also shows the
interactive graph inside the conversation. It is the same page the VS Code
extension shows: Start, the map on every level and in every viewpoint, the findings, the stories, and Setup.

- The view opens on what `bc_atlas_view` was asked for: `level`, `viewpoint`, `status`, `story`,
  `inside` (an object, an app, or a namespace), `select`.
  The model gets the content back, and is told which level, viewpoint, status, or
  story the user looks at when the client supports that.
- The page asks the MCP server for everything else through
  `bc_atlas_view_call`, a tool only the page can call. It answers with the
  service the VS Code extension uses, on one analysis per project.
- Three things differ from the editor. The view is read only: Setup shows
  the settings without changing them, and a filter is copied as text for
  `.bca.json` and not saved, as in an exported file. What the view exports
  is saved to `.bca/exports/` in the project, because a chat client has no
  save dialog. And **Source** shows the file and line instead of opening it.
- The page is one HTML resource, `ui://bc-atlas/view.html`, about 830 kB,
  with everything inside: it loads nothing from the internet and needs no
  extra allowance from the client.

A client without MCP Apps ignores the page; `bc_atlas_view` gives the same
content there as text, data, or a picture.

The view is released for both hosts together: a version of BC Atlas has one
page, shown by the VS Code extension and by the MCP server. A test keeps
them in step: every request the page makes is answered by both.

## Test with MCP Inspector

Run the Inspector through `npx`:

```sh
npx @modelcontextprotocol/inspector bca-mcp
```

For a checkout, use this command:

```sh
npx @modelcontextprotocol/inspector node src/mcp.js
```
