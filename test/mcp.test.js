import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadLocalMcpServer() {
  return JSON.parse(readFileSync(path.join(root, ".mcp.json"), "utf8")).mcpServers["bc-atlas"];
}

test("provides a portable MCP config for direct local tool calls", () => {
  assert.deepEqual(loadLocalMcpServer(), {
    command: "node",
    args: ["src/mcp.js"]
  });
});

test("serves BC Atlas tools over MCP stdio", async () => {
  const mcpServer = loadLocalMcpServer();
  const config = path.join(root, "test", `task3-mcp-policy-${process.pid}.json`);
  const contextConfig = path.join(root, "test", `task5-mcp-context-${process.pid}.json`);
  writeFileSync(config, JSON.stringify({
    forbiddenDependencies: [{ from: "**", to: "**:table:*", severity: "warning", message: "no table access" }]
  }));
  const client = new Client({ name: "bc-atlas-test", version: "1.0.0" });
  const transport = new StdioClientTransport({
    command: mcpServer.command,
    args: mcpServer.args,
    cwd: root,
    env: { ...process.env },
    stderr: "pipe"
  });

  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    assert.deepEqual(
      tools.map(({ name }) => name).sort(),
      ["bc_atlas_check", "bc_atlas_docs", "bc_atlas_export", "bc_atlas_init", "bc_atlas_view", "bc_atlas_view_call"],
      "six tools, named like the commands; bc_atlas_view_call is what the page of the view calls"
    );

    // The facts of objects: bc_atlas_view with objects.
    const inspection = await client.callTool({ name: "bc_atlas_view", arguments: { path: path.join(root, "test", "fixtures"), objects: [] } });
    assert.equal(inspection.isError, undefined);
    const part = JSON.parse(inspection.content[0].text);
    assert.ok(part.summary.files > 0 && part.objects.length > 0);
    const one = JSON.parse((await client.callTool({ name: "bc_atlas_view", arguments: { path: path.join(root, "test", "fixtures"), objects: ["object:codeunit:Sales Poster"], detail: "full" } })).content[0].text);
    assert.deepEqual(one.objects.map(({ name }) => name), ["Sales Poster"]);
    assert.ok(one.objects[0].procedures.length, "full detail has the members");

    // The view without a window: what there is to see, a part of the map, an opened object, a story, a picture.
    // The view as an MCP App: a tool that shows it, the page as a ui:// resource, and the requests of the page.
    {
      const shows = tools.find(({ name }) => name === "bc_atlas_view");
      assert.deepEqual(shows._meta.ui, { resourceUri: "ui://bc-atlas/view.html" });
      assert.equal(shows._meta["ui/resourceUri"], "ui://bc-atlas/view.html", "hosts of the first version read this key");
      assert.deepEqual(tools.find(({ name }) => name === "bc_atlas_view_call")._meta.ui.visibility, ["app"], "only the page calls it");
      const { resources } = await client.listResources();
      assert.equal(resources.find(({ uri }) => uri === "ui://bc-atlas/view.html").mimeType, "text/html;profile=mcp-app");
      const page = (await client.readResource({ uri: "ui://bc-atlas/view.html" })).contents[0];
      assert.equal(page.mimeType, "text/html;profile=mcp-app");
      assert.ok(page.text.includes('data-host="mcp"') && page.text.includes("window.BCA_MCP_HOST") && page.text.includes('"mode":"mcp"'));
      assert.ok(!/<script[^>]+src=|<link[^>]+href="http/u.test(page.text), "the page loads nothing from elsewhere");

      const copy = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-mcp-app-"));
      try {
        cpSync(path.join(root, "examples", "purchasing-app"), copy, { recursive: true });
        const opened = await client.callTool({ name: "bc_atlas_view", arguments: { path: copy, level: "objects", viewpoint: "information", status: "coupling", select: "table:50200" } });
        assert.equal(opened.structuredContent.address, "#level=objects&viewpoint=information&status=coupling&sel=table%3A50200");
        assert.ok(JSON.parse(opened.content[0].text).relations.length, "the model reads the same part the user sees");
        // What the page asks: the same service the VS Code extension answers with.
        const ask = async (method, params) => {
          const answer = await client.callTool({ name: "bc_atlas_view_call", arguments: { path: opened.structuredContent.path, method, ...(params ? { params } : {}) } });
          return answer.isError ? { error: answer.content[0].text } : JSON.parse(answer.content[0].text);
        };
        const atlas = await ask("atlas");
        assert.ok(atlas.live && atlas.nodes.length && atlas.levels.length && atlas.viewpoints.length && atlas.statuses.length);
        assert.ok((await ask("inside", { id: atlas.nodes.find(({ kind, type, external }) => kind === "object" && type === "codeunit" && !external).id })).nodes.length);
        // What the view exports is saved into the project; a chat client has no editor to open a file in.
        assert.deepEqual(await ask("saveFile", { name: "../../picture.svg", content: "<svg/>" }), { path: ".bca/exports/picture.svg" });
        assert.equal(readFileSync(path.join(copy, ".bca", "exports", "picture.svg"), "utf8"), "<svg/>");
        assert.equal((await ask("openFile", { file: "src/A.al", line: 3 })).error, "src/A.al:3");
        assert.match((await ask("nope")).error, /unknown|method/iu);
        // The view in a chat reads: it does not change .bca.json.
        const before = readFileSync(path.join(copy, ".bca.json"), "utf8");
        assert.match((await ask("saveFilter", { name: "Tables", filter: { elements: { include: ["table"] } } })).error, /read only: it does not change \.bca\.json/u);
        assert.match((await ask("changeSetting", { setting: ["title"], value: "Other", write: true })).error, /read only/u);
        assert.equal(readFileSync(path.join(copy, ".bca.json"), "utf8"), before);
      } finally {
        rmSync(copy, { recursive: true, force: true });
      }
    }

    const view = async (args) => client.callTool({ name: "bc_atlas_view", arguments: { path: path.join(root, "examples", "purchasing-app"), ...args } });
    const overview = JSON.parse((await view({})).content[0].text);
    assert.deepEqual(overview.levels.map(({ id }) => id), ["landscape", "apps", "modules", "objects", "procedures"]);
    assert.deepEqual(overview.viewpoints.map(({ id }) => id), ["layered", "information", "cooperation", "usage", "process", "implementation", "organization"], "only what the project has");
    assert.deepEqual(overview.statuses.map(({ id }) => id), ["health", "guides", "permissions", "coupling", "cohesion", "propagation", "visibility"]);
    assert.equal(overview.nodes, undefined, "not every node of the project at once");
    const data = JSON.parse((await view({ level: "objects", viewpoint: "information", focus: "table:50200" })).content[0].text);
    assert.ok(data.relations.some(({ kind }) => kind === "writes"));
    assert.match((await view({ inside: "codeunit:50220", format: "text" })).content[0].text, /^BC Atlas Purchasing Example: Inside Purchase Request Mgt\./u);
    assert.ok(JSON.parse((await view({ story: "system" })).content[0].text).steps.length > 3);
    assert.equal((await view({ story: "architecture" })).isError, true);
    // The documentation of a repository in sync with the source.
    const layerPages = path.join(os.tmpdir(), `bc-atlas-mcp-layers-${process.pid}`);
    try {
      const docs = async (args) => JSON.parse((await client.callTool({ name: "bc_atlas_docs", arguments: { path: path.join(root, "examples", "multi-app"), output: layerPages, pictures: "none", ...args } })).content[0].text);
      const first = await docs({});
      assert.deepEqual([first.start, first.counts.apps, first.counts.namespaces, first.check], [`${layerPages}/README.md`, 3, 4, false]);
      assert.match(readFileSync(path.join(layerPages, "architecture.md"), "utf8"), /^# How it is connected\n/u);
      const inSync = await docs({ action: "check" });
      assert.deepEqual([inSync.check, inSync.inSync, inSync.written], [true, true, 0]);
      // The documented UI tests, the tags, and the first settings file.
      const listed = JSON.parse((await client.callTool({ name: "bc_atlas_docs", arguments: { path: path.join(root, "examples", "warehouse-app"), action: "list" } })).content[0].text);
      assert.ok(listed.scenarios.length >= 2 && listed.undocumented.length === 1);
      const tags = JSON.parse((await client.callTool({ name: "bc_atlas_docs", arguments: { path: ".", action: "tag", tags: true } })).content[0].text);
      assert.ok(JSON.stringify(tags).includes("SCENARIO"));
      const init = JSON.parse((await client.callTool({ name: "bc_atlas_init", arguments: { path: path.join(root, "examples", "multi-app") } })).content[0].text);
      assert.deepEqual([init.action, init.settings.title], ["created", "multi-app"]);
      const shared = path.join(layerPages, "atlas.html");
      const exported = JSON.parse((await client.callTool({ name: "bc_atlas_export", arguments: { path: path.join(root, "examples", "multi-app"), output: shared } })).content[0].text);
      assert.equal(exported.output, shared);
      assert.match(readFileSync(shared, "utf8"), /^<!doctype html>/iu);
    } finally {
      rmSync(layerPages, { recursive: true, force: true });
    }
    const picture = path.join(os.tmpdir(), `bc-atlas-mcp-view-${process.pid}.svg`);
    try {
      const written = JSON.parse((await view({ level: "objects", viewpoint: "information", form: "diagram", output: picture })).content[0].text);
      assert.deepEqual({ format: written.format, title: written.title, nodes: written.nodes }, { format: "svg", title: "Information Structure", nodes: 7 });
      assert.match(readFileSync(picture, "utf8"), /^<svg /u);
    } finally {
      rmSync(picture, { force: true });
    }
    const noFile = await view({ viewpoint: "information", format: "png" });
    assert.equal(noFile.isError, true);
    assert.match(noFile.content[0].text, /a png picture needs output/u);

    const health = await client.callTool({
      name: "bc_atlas_check",
      arguments: { path: path.join(root, "test", "fixtures") }
    });
    assert.equal(health.isError, undefined);
    const healthReport = JSON.parse(health.content[0].text);
    assert.equal(healthReport.passed, true);
    assert.equal("contextResponsibilities" in healthReport, false);

    const architectureHealth = await client.callTool({
      name: "bc_atlas_check",
      arguments: { path: path.join(root, "examples", "multi-app"), config }
    });
    assert.equal(architectureHealth.isError, undefined);
    const report = JSON.parse(architectureHealth.content[0].text);
    assert.ok(report.findings.some(({ rule, message }) => rule === "forbidden-dependency" && message === "no table access"));
    const cliReport = spawnSync(process.execPath, [path.join(root, "test", "helpers", "health.js"), path.join(root, "examples", "multi-app"), "--config", config], { encoding: "utf8" });
    assert.equal(cliReport.status, 0, cliReport.stderr);
    assert.deepEqual(JSON.parse(cliReport.stdout), report, "CLI and MCP check with the same report");

    writeFileSync(contextConfig, JSON.stringify({
      check: {
        contexts: [{
          object: "object:codeunit:Context",
          roles: { partnerResolution: ["object:codeunit:PartnerResolver"] },
          lazyReadMethods: ["LoadPartner()"],
          forbid: []
        }]
      }
    }));
    const contextHealth = await client.callTool({
      name: "bc_atlas_check",
      arguments: {
        path: path.join(root, "test", "context-fixtures"),
        config: contextConfig
      }
    });
    assert.equal(contextHealth.isError, undefined);
    const contextReport = JSON.parse(contextHealth.content[0].text);
    assert.equal(contextReport.passed, true);
    assert.ok(contextReport.contextResponsibilities.summaries[0].responsibilities.partnerResolution
      .some(({ target }) => target === "PartnerResolver"));
    assert.ok(contextReport.findings.some(({ rule, category, severity }) =>
      rule === "context-responsibility" && category === "lazy-reads" && severity === "info"
    ));

  } finally {
    await client.close();
    rmSync(config, { force: true });
    rmSync(contextConfig, { force: true });
  }
});
