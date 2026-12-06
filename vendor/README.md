# Vendored artifacts

## tree-sitter-al.wasm

`tree-sitter-al.wasm` is built and published by
[`SShadowS/tree-sitter-al`](https://github.com/SShadowS/tree-sitter-al).

- Pinned version: `v5.4.0`
- License: MIT
- Update: Dependabot proposes a new version of the devDependency
  `@sshadows/tree-sitter-al`. Its pull request fails a test until the grammar
  here is the one of the package: `npm install`, `npm run update:grammar`, then
  the tests, and `experiments/al-compiler` as a second opinion.

The binary is vendored so users do not need a Rust/C++ compiler, a network
request at runtime, or the package with its sources and native bindings.

## mcp-app.js

The adapter that lets the BC Atlas view run as an
[MCP App](https://github.com/modelcontextprotocol/ext-apps) in a chat
client: the MCP Apps SDK (`@modelcontextprotocol/ext-apps`, with the parts of
the MCP SDK and zod it needs) behind the interface of
`scripts/mcp-app-entry.js`. The MCP server inlines it into the page it serves
as `ui://bc-atlas/view.html`.

- Update command: `npm run update:mcp-app-vendor` (after updating the SDK or
  the entry)

## fonts/

Liberation Sans Regular and Bold (SIL Open Font License 1.1, see
`fonts/LICENSE-LiberationSans.txt`), which has the metrics of Arial and
Helvetica. PNG diagrams are rendered with it, and `src/diagram/metrics.js`
holds its glyph widths so SVG and PNG pictures size their boxes alike.

- Update command: `npm run update:font-metrics` (after replacing a font file)

## fonts/HankenGrotesk-latin.woff2

The typeface of the page outside VS Code: the Latin subset of the variable
font Hanken Grotesk, from the npm package
`@fontsource-variable/hanken-grotesk` 5.3.0
(`files/hanken-grotesk-latin-wght-normal.woff2`).

- License: SIL Open Font License 1.1 (`fonts/LICENSE-HankenGrotesk.txt`)
- `src/app/page.js` embeds it in the exported file and in the MCP App, so
  the page loads nothing from elsewhere.
