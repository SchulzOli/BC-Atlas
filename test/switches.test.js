import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { LEVELS, STATUSES, VIEWPOINTS, VIEWS } from "../src/app/atlas.js";
import { renderAppHtml } from "../src/app/page.js";
import { renderSnapshotHtml } from "../src/app/snapshot.js";
import { renderView } from "../src/app/view.js";
import { Workspace } from "../src/app/workspace.js";
import { startOf } from "../src/commands/export.js";

// Three switches replace the lenses of earlier versions: the level (how
// close), the viewpoint (which elements and relationships) and the status
// (what the colors say). Every lens there was is one combination of them, on
// every surface: the page is the same in VS Code, as an MCP App, and in the
// exported file, and `bca view` and the MCP tool take the same three names.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const multi = new Workspace(path.join(root, "examples", "multi-app"), {}, { live: false });
const warehouse = new Workspace(path.join(root, "examples", "warehouse-app"), {}, { live: false });
const S = globalThis.BCA_SCENE;

/**
 * Each lens of earlier versions, the switches that show it now, and what it showed:
 * its title, some of its kinds of relation, and some of its kinds of node or classes of color.
 */
const LENSES = [
  { lens: "overview", view: { level: "landscape" }, title: "Landscape", relations: ["uses"], nodes: ["page", "codeunit", "table"], columns: true },
  { lens: "system", view: { level: "objects" }, title: "Objects", relations: ["calls", "reads", "writes", "source", "implements", "permits", "subscribes"], nodes: ["codeunit", "table", "page", "interface", "permissionset"] },
  { lens: "apps", view: { level: "apps" }, title: "Apps", relations: ["declared", "undeclared"], nodes: ["app"] },
  { lens: "modules", view: { level: "modules" }, title: "Modules", relations: ["depends on"], nodes: ["module"] },
  { lens: "data", view: { level: "objects", viewpoint: "information" }, title: "Information Structure", relations: ["reads", "writes", "relates"], only: ["reads", "writes", "relates", "extends"], nodes: ["table", "codeunit"] },
  { lens: "calls", view: { level: "objects", viewpoint: "cooperation" }, title: "Application Cooperation", relations: ["calls"], only: ["calls", "runs", "starts", "publishes", "subscribes", "events"], nodes: ["codeunit"] },
  { lens: "events", view: { level: "objects", viewpoint: "cooperation" }, title: "Application Cooperation", relations: ["subscribes"], only: ["calls", "runs", "starts", "publishes", "subscribes", "events"], nodes: ["codeunit"] },
  { lens: "contracts", view: { level: "objects", viewpoint: "structure" }, title: "Application Structure", relations: ["implements"], only: ["implements", "selects"], nodes: ["interface", "codeunit"] },
  { lens: "pages", view: { level: "objects", viewpoint: "usage" }, title: "Application Usage", relations: ["source"], nodes: ["page", "table"] },
  { lens: "security", view: { level: "objects", viewpoint: "organization" }, title: "Organization", relations: ["permits"], only: ["permits", "includes"], nodes: ["permissionset"] },
  { lens: "visibility", view: { level: "objects", status: "visibility" }, title: "Objects", relations: ["calls"], nodes: ["codeunit", "table"], classes: ["public", "none"] },
  { lens: "health", view: { level: "objects", status: "health" }, title: "Objects", relations: ["calls"], nodes: ["codeunit", "table"], classes: ["warning", "info", "none"], rings: true }
];
const typesOf = (scene) => new Set(scene.entries.map(({ node }) => (node.kind === "object" ? node.type : node.kind)));

test("every lens of earlier versions is one combination of the three switches", async () => {
  const atlas = await multi.atlas();
  const found = S.index(atlas);
  assert.deepEqual(LENSES.map(({ lens }) => lens), ["overview", "system", "apps", "modules", "data", "calls", "events", "contracts", "pages", "security", "visibility", "health"], "the twelve lenses there were");
  for (const { lens, view, title, relations, only, nodes, classes, columns, rings } of LENSES) {
    // Only names the project has: the page, the command, and the MCP tool offer exactly these.
    assert.ok(atlas.levels.some(({ id }) => id === view.level), `${lens}: the level ${view.level}`);
    assert.ok(!view.viewpoint || atlas.viewpoints.some(({ id }) => id === view.viewpoint), `${lens}: the viewpoint ${view.viewpoint}`);
    assert.ok(!view.status || atlas.statuses.some(({ id }) => id === view.status), `${lens}: the status ${view.status}`);
    const state = { ...S.DEFAULTS, ...S.viewState(view) };
    const scene = S.scene(atlas, found, state);
    assert.equal(scene.title, title, lens);
    assert.ok(scene.entries.length > 0 && scene.edges.length > 0, `${lens} shows nodes and relations`);
    const kinds = scene.kinds.map(({ kind }) => kind);
    for (const kind of relations) assert.ok(kinds.includes(kind), `${lens} shows ${kind}; it shows ${kinds.join(", ")}`);
    if (only) assert.ok(kinds.every((kind) => only.includes(kind)), `${lens} shows nothing but ${only.join(", ")}; it shows ${kinds.join(", ")}`);
    const types = typesOf(scene);
    for (const type of nodes) assert.ok(types.has(type), `${lens} shows a ${type}`);
    if (classes) assert.deepEqual(scene.classes.map(({ key }) => String(key)).sort(), [...classes].sort(), `${lens}: what the colors say`);
    assert.equal(Boolean(scene.flow), Boolean(columns), `${lens}: columns only on the landscape`);
    assert.equal(S.checks(state), Boolean(rings), `${lens}: the findings are on the nodes with the status Health`);
    // The same from the terminal and for an agent: `bca view` and bc_atlas_view take the same three names.
    const text = (await renderView(multi, { ...view, format: "text" })).content;
    assert.ok(text.startsWith(`multi-app: ${title}\n${scene.entries.length} nodes, ${scene.edges.length} relation${scene.edges.length === 1 ? "" : "s"}.`), `${lens}: bca view shows the same part`);
    // And as an address of the page, which is the same in VS Code, in the MCP App, and in the file.
    const address = S.stateHash(state);
    assert.equal(address, `#${new URLSearchParams(Object.entries(view).filter(([key, value]) => S.DEFAULTS[key] !== value))}`, lens);
  }
  // What a lens had and a switch has not: the rules of the health check are not nodes of the map.
  const health = S.scene(atlas, found, { ...S.DEFAULTS, level: "objects", status: "health" });
  assert.ok(!health.entries.some(({ node }) => node.kind === "rule"), "the findings are on the nodes, by their color and a ring");
  assert.ok(S.rings(health, found).some(Boolean));
});

test("the pages lens with its user guides is the viewpoint Application Usage, and the guides have a status", async () => {
  const atlas = await warehouse.atlas();
  const found = S.index(atlas);
  const usage = S.scene(atlas, found, { ...S.DEFAULTS, level: "objects", viewpoint: "usage" });
  assert.ok(typesOf(usage).has("guide") && usage.kinds.some(({ kind }) => kind === "documents"));
  assert.ok(!typesOf(S.scene(atlas, found, { ...S.DEFAULTS, level: "objects" })).has("guide"), "only there");
  const reach = S.scene(atlas, found, { ...S.DEFAULTS, level: "objects", status: "guides" });
  assert.deepEqual(reach.classes.map(({ key }) => key).sort(), ["documented", "reached", "unreached"]);
});

test("the switches are free: every level in every viewpoint and every status shows without an error", async () => {
  for (const workspace of [multi, warehouse]) {
    const atlas = await workspace.atlas();
    const found = S.index(atlas);
    for (const level of atlas.levels.filter(({ id }) => id !== "procedures")) {
      for (const viewpoint of atlas.viewpoints) {
        for (const status of [{ id: "" }, ...atlas.statuses]) {
          const state = { ...S.DEFAULTS, level: level.id, viewpoint: viewpoint.id, status: status.id };
          const scene = S.scene(atlas, found, state);
          const name = `${atlas.title}: ${level.id}, ${viewpoint.id}, ${status.id || "no status"}`;
          assert.equal(scene.view.level.id, level.id, name);
          assert.equal(scene.view.viewpoint.id, viewpoint.id, name);
          assert.equal(scene.view.status?.id ?? "", status.id, name);
          assert.equal(scene.classOf.length, scene.entries.length, name);
          assert.ok(scene.classes.every(({ label, color }) => label && /^#[0-9a-f]{6}$/iu.test(color)), `${name}: every class has a name and a color`);
          assert.ok(scene.edges.every(([from, to, kind]) => scene.entries[from] && scene.entries[to] && scene.kinds[kind]), name);
        }
      }
    }
    // A status colors the holders too: an app and a namespace by the objects they hold.
    for (const level of ["apps", "modules"]) {
      const permitted = S.scene(atlas, found, { ...S.DEFAULTS, level, status: "permissions" });
      assert.ok(permitted.classes.every(({ key }) => ["permitted", "partly", "unpermitted", "free"].includes(key)), `${atlas.title}: ${level}`);
    }
    // The procedures are those of one object: the level of what was gone into.
    const object = atlas.nodes.find(({ kind, external, type }) => kind === "object" && !external && type === "codeunit");
    assert.equal(S.levelOf(atlas, found, { ...S.DEFAULTS, level: "objects", inside: object.id }), "procedures");
    assert.equal(S.levelOf(atlas, found, { ...S.DEFAULTS, level: "modules" }), "modules");
    const inside = S.scene(atlas, found, { ...S.DEFAULTS, level: "objects", inside: object.id, status: "visibility" }, await workspace.inside(object.id));
    assert.ok(inside.entries.some(({ node }) => node.kind === "member"), "its procedures, in the color of the status");
  }
});

test("a named view, a story step, and --open name the same combinations", async () => {
  const atlas = await multi.atlas();
  assert.deepEqual(VIEWS.map(({ id }) => id), [
    ...LEVELS.filter(({ id }) => id !== "procedures").map(({ id }) => id),
    ...VIEWPOINTS.filter(({ id }) => id !== "layered").map(({ id }) => id),
    ...STATUSES.map(({ id }) => id)
  ]);
  for (const { id, view } of VIEWS) {
    const offered = !["guides", "process", "changes", "migration"].includes(id);
    if (!offered) {
      assert.throws(() => startOf(atlas, id), /is no part of the map, story, or user guide of this project/u, "a status or a viewpoint the project has nothing for");
      continue;
    }
    assert.equal(`#${startOf(atlas, id)}`, S.stateHash({ ...S.DEFAULTS, ...S.viewState(view) }) === "#" ? "#level=landscape" : S.stateHash({ ...S.DEFAULTS, ...S.viewState(view) }), id);
  }
  for (const story of atlas.stories) {
    for (const step of story.steps) {
      assert.deepEqual(Object.keys(step.view).filter((key) => !["level", "viewpoint", "status"].includes(key)), [], `${story.id}: a step names only the switches`);
      assert.ok(S.scene(atlas, S.index(atlas), { ...S.DEFAULTS, ...S.viewState(step.view) }).entries.length > 0, `${story.id}: ${step.title}`);
    }
  }
});

test("the switches are on the one page of VS Code, the MCP App, and the exported file", async () => {
  const pages = {
    vscode: renderAppHtml({ mode: "vscode", csp: "default-src 'none'" }),
    mcp: renderAppHtml({ mode: "mcp" }),
    file: (await renderSnapshotHtml(multi)).html
  };
  const markup = readFileSync(path.join(root, "src", "app", "ui", "index.html"), "utf8");
  const body = (html) => html.slice(html.indexOf('<div id="app"'), html.lastIndexOf("</main>"));
  for (const [surface, html] of Object.entries(pages)) {
    assert.equal(body(html), body(markup), `${surface}: the markup of src/app/ui/index.html`);
    // Three areas, and the three switches of the map in its top left corner.
    for (const area of ["start", "map", "setup"]) assert.ok(html.includes(`<button data-area="${area}"`), `${surface}: the area ${area}`);
    for (const id of ["levels", "viewpoint-button", "status-button", "forms", "start", "setup"]) assert.ok(html.includes(`id="${id}"`), `${surface}: #${id}`);
    // The same code draws them and reads them from the address.
    for (const code of ["function toLevel(id)", "item.dataset.setViewpoint", "item.dataset.setStatus !== undefined", "S.viewState(step.view)", 'area: "map", level: "landscape", viewpoint: "layered", status: ""']) {
      assert.ok(html.includes(code), `${surface}: ${code}`);
    }
    assert.doesNotMatch(html, /state\.lens|atlas\.lenses|data-set-lens|id="lens-button"/u, `${surface}: no lens is left`);
  }
  // Only the hosts differ: the editor, the chat client, or nothing but the file.
  assert.ok(pages.vscode.includes('data-host="vscode"') && pages.mcp.includes('data-host="mcp"') && pages.file.includes('<html lang="en">'));
  // The chat client is told what the page shows in the words of the switches (vendor/mcp-app.js is built from scripts/mcp-app-entry.js).
  const entry = readFileSync(path.join(root, "scripts", "mcp-app-entry.js"), "utf8");
  assert.match(entry, /message\.view \? `\$\{message\.view\}` : ""/u);
  assert.doesNotMatch(entry, /message\.lens/u);
  assert.match(pages.mcp, /\.view\?`\$\{\w+\.view\}`:""/u, "the built adapter is the current one: npm run update:mcp-app-vendor");
  assert.doesNotMatch(readFileSync(path.join(root, "vendor", "mcp-app.js"), "utf8"), /\.lens\b/u);
});
