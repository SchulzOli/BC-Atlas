#!/usr/bin/env node

import { realpathSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";

import { FAIL_LEVELS, VIEW_FORMATS, VIEW_FORMS, VIEW_COLUMNS, VIEW_GROUPS, VIEW_LEVELS, VIEW_METRICS, VIEW_SORTS, VIEW_STATUSES, VIEW_VIEWPOINTS } from "./capabilities.js";
import { runHealthCheck } from "./commands/check.js";
import { writeView } from "./commands/view.js";
import { viewOverview } from "./app/view.js";
import { loadProject } from "./project.js";
import { INSPECT_LIMIT, inspectModel } from "./inspect.js";
import { linkGuides, loadGuideCorpus } from "./guides.js";
import { planMetadataEdit, writeMetadataEdit } from "./docs/al-ui-writer.js";
import { documentationGlossary } from "./docs/tags.js";
import { suggestTags } from "./docs/suggest.js";
import { EXPORT_FORMATS } from "./docs/export.js";
import { scenarioSummary } from "./docs/model.js";
import { createService } from "./app/service.js";
import { Workspace } from "./app/workspace.js";

// What of the view service writes .bca.json: the MCP app does not offer it.
export const APP_WRITES = new Set(["saveFilter", "changeSetting"]);

const pkg = JSON.parse(await fs.readFile(new URL("../package.json", import.meta.url)));

// What every tool that reads a project takes.
const projectFields = {
  path: z.string().min(1).describe("AL file or project directory"),
  projectRoot: z.string().min(1).optional().describe("App or multi-app workspace root; path becomes the focus"),
  namespace: z.array(z.string()).optional(),
  type: z.array(z.string()).optional(),
  include: z.array(z.string()).optional(),
  exclude: z.array(z.string()).optional(),
  paths: z.array(z.string()).optional().describe("Only analyze AL files below these project-relative folders or globs"),
  config: z.string().optional(),
  against: z.string().min(1).optional().describe("Compare the working copy with this branch, tag, or commit of Git: the view marks what is new, changed, removed, and affected (status changes); the check reports only new findings")
};

function text(value) {
  return {
    content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }]
  };
}

function tool(handler) {
  return async (args) => {
    try {
      return text(await handler(args));
    } catch (error) {
      return {
        content: [{ type: "text", text: error instanceof Error ? error.message : String(error) }],
        isError: true
      };
    }
  };
}

// The BC Atlas view as an MCP App (SEP-1865, io.modelcontextprotocol/ui): the page, and one
// workspace per project so that the page asks on an analysis that is there, as in VS Code.
const APP_URI = "ui://bc-atlas/view.html";
const APP_MIME = "text/html;profile=mcp-app";
const appServices = new Map();
function appService(input) {
  const root = path.resolve(input ?? ".");
  if (!appServices.has(root)) appServices.set(root, createService(new Workspace(root, {}, { live: true })));
  return { root, service: appServices.get(root) };
}

function createMcpServer(version = pkg.version) {
  const server = new McpServer({ name: "bc-atlas", version });

  // BC Atlas has four tasks, with the same names on every surface: view, check, docs, export.
  // Each is a tool; bc_atlas_init writes the settings, and bc_atlas_view_call is how the view
  // inside the chat asks for more.

  // ---------------------------------------------------------------- view
  // The BC Atlas view inside the chat (MCP Apps, io.modelcontextprotocol/ui): the same page the
  // VS Code extension shows. In a client that renders MCP Apps, the answer of bc_atlas_view is
  // that page; the page asks for everything else through bc_atlas_view_call.
  server.registerResource("BC Atlas view", APP_URI, {
    description: "The BC Atlas view: the map of the project with its levels, viewpoints, and statuses, its findings, and its stories.",
    mimeType: APP_MIME
  }, async () => {
    const { renderAppHtml } = await import("./app/page.js");
    return { contents: [{ uri: APP_URI, mimeType: APP_MIME, text: renderAppHtml({ mode: "mcp" }), _meta: { ui: { prefersBorder: true } } }] };
  });

  server.registerTool("bc_atlas_view", {
    title: "BC Atlas view",
    description: `Understand the system. Everything read from the AL source is one graph (apps, namespaces, objects, health rules, user guides, and what they do with each other); every node is an ArchiMate element and every relation an ArchiMate relationship. Without level, viewpoint, status, story, inside, focus, or objects it returns what there is to see: the levels, viewpoints, statuses, and stories of the project. Three switches select a part of the graph: level (how close: landscape, how it works in columns of ArchiMate elements from the application interfaces over the application components to the data objects; apps; modules; objects; procedures of one object), viewpoint (which elements and relationships: layered, information, cooperation, structure, usage, organization), and status (what the colors say: health, guides, permissions, coupling, visibility). Any of them returns that part: nodes with their facts and findings, and relations. inside goes into one node: an object opens to its procedures and what each does, an app or a namespace to its objects; focus returns a node and what is near it; story returns a generated walk through the graph (system: what the system is; fix: what to fix; journey-<name>: an end-to-end journey of the user guides). objects returns the resolved model of the objects its selectors name, a part at a time (at most limit, default ${INSPECT_LIMIT}; next is the offset of the following page): detail summary gives each object in a line and the relations counted by kind, full every member and every relation with its evidence; a page lists its user guides. format text, md, or csv returns that text; with output it writes a file, also a picture (svg, png) in a form (2d, diagram, 3d). In a client that renders MCP Apps the user also sees the interactive view, opened on what was asked for. Reads the source; changes nothing but the output file.`,
    inputSchema: z.object({
      ...projectFields,
      level: z.enum(VIEW_LEVELS).optional().describe("How close: landscape (default; how it works, in columns), apps, modules, objects, or procedures (with inside: one object)"),
      viewpoint: z.enum(VIEW_VIEWPOINTS).optional().describe("Which elements and relationships, by the ArchiMate viewpoint: layered (default, all), information (data objects and what uses them), cooperation (calls and events), structure (interfaces and what implements them), usage (pages, reports, user guides), organization (permission sets as business roles)"),
      status: z.enum(VIEW_STATUSES).optional().describe("What the colors say: health (worst finding), guides (what a user guide documents and reaches), permissions, coupling (stable or unstable), cohesion, propagation (how far a change reaches), visibility"),
      inside: z.string().optional().describe("Go into this node: an object (codeunit:50100, table:Sales Header, or a name), or an app or a namespace"),
      focus: z.string().optional().describe("Only this node and what is near it: a name, an ID, or a selector such as table:Customer"),
      depth: z.number().int().positive().optional().describe("Steps from the focus node (default 1)"),
      direction: z.enum(["both", "in", "out"]).optional().describe("Which side of the focus node: both (default), in (what leads to it), out (what it leads to)"),
      path: z.string().optional().describe("The shortest ways from the focus node to this one, in place of what is near"),
      in: z.array(z.string()).optional().describe("The scope: only these apps, namespaces, and objects (app:Contoso Core, namespace:Contoso.Core, table:Customer, a name with *; ! in front leaves it out)"),
      only: z.array(z.string()).optional().describe("Only these elements and relationships, by ArchiMate name (DataObject, Triggering) or AL name (table, calls); ! in front leaves it out"),
      state: z.array(z.string()).optional().describe("Only nodes in one of these states: the worst finding (error, warning, info, none), the reach of the user guides (documented, reached, unreached), the permission (permitted, unpermitted), or a rule of the check by its name (the nodes it has a finding on)"),
      dim: z.boolean().optional().describe("What the filter leaves out steps back in a picture instead of going away"),
      filter: z.string().optional().describe("A filter of .bca.json (filters) by its name; the fields above add to it"),
      find: z.string().optional().describe("Only nodes whose name, type, namespace, or ID match (in a picture they stand out)"),
      hide: z.array(z.string()).optional().describe("Kinds of node to leave out: codeunit, table, other apps, ..."),
      off: z.array(z.string()).optional().describe("Kinds of relation to leave out: uses, reads, permits, ..."),
      check: z.boolean().optional().describe("Text: the findings with their fixes below each node. Picture: a ring on every node with a finding"),
      story: z.string().optional().describe("A story by id (system, fix)"),
      step: z.number().int().positive().optional().describe("One step of the story, from 1: the nodes it is about"),
      stories: z.boolean().optional().describe("Every story as one document"),
      objects: z.array(z.string()).optional().describe("The resolved model of these objects instead of a part of the graph: selectors as in .bca.json, such as object:codeunit:50100, object:table:Customer, type:table, namespace:Contoso.Sales, app:Contoso Core, file:src/Sales/*.al, id:50100..50199. Objects that match any of them; [] for every object of the workspace"),
      offset: z.number().int().min(0).optional().describe("With objects: skip this many of the selected objects (next of the page before)"),
      limit: z.number().int().min(1).max(500).optional().describe(`With objects: at most this many (default ${INSPECT_LIMIT})`),
      detail: z.enum(["summary", "full"]).optional().describe("With objects: summary (default), each object in a line, the relations counted by kind; full, members and relations with their evidence"),
      form: z.enum(VIEW_FORMS).optional().describe("Form: 2d, diagram, 3d for a picture; list for a table of the same nodes, grouped like the map (format md)"),
      sort: z.enum(VIEW_SORTS).optional().describe("The column a list is sorted by; user guides also have role, pages, requires, next, reach, test"),
      columns: z.array(z.enum(VIEW_COLUMNS)).optional().describe("Columns a list has on top of its own"),
      size: z.enum(VIEW_METRICS).optional(),
      tint: z.enum(VIEW_METRICS).optional().describe("Tint the area of each group by this metric (svg, png)."),
      ring: z.enum(VIEW_METRICS).optional().describe("A ring around each node, as wide as this metric says (svg, png)."),
      line: z.enum(["sites"]).optional().describe("Draw each relation as thick as the places in the code it has (svg, png)."),
      group: z.enum(VIEW_GROUPS).optional().describe("Hold the nodes together by this: namespace, app, kind, element, aspect, cycle (nodes that reach each other), community (computed from the relations); user guides by feature, journey, role, page, file"),
      select: z.string().optional().describe("The selected node of a picture, and of the view the user sees"),
      theme: z.enum(["light", "dark"]).optional(),
      width: z.number().int().optional(),
      height: z.number().int().optional(),
      format: z.enum(["data", ...VIEW_FORMATS]).optional().describe("data (default): nodes and relations as structured data; text, md, csv, link; svg and png need output"),
      rows: z.enum(["nodes", "relations", "matrix"]).optional().describe("csv, and a list in md: one row per node or per relation; matrix (a list in md): the relations counted aspect by aspect"),
      output: z.string().min(1).optional().describe("Write to this file; its extension selects the format when format is omitted"),
      strict: z.boolean().optional()
    }),
    annotations: { idempotentHint: true },
    _meta: { ui: { resourceUri: APP_URI }, "ui/resourceUri": APP_URI }
  }, async (args) => {
    try {
      const { path: input, objects, offset, limit, detail, strict, namespace, type, include, exclude, ...values } = args;
      // What the view inside the chat opens on: the project, and the address of what was asked for.
      const address = new URLSearchParams(Object.entries({ level: values.level === "procedures" ? "" : values.level, viewpoint: values.viewpoint, status: values.status, story: values.story, inside: values.inside, sel: values.select }).filter(([, value]) => value)).toString();
      const shown = { path: path.resolve(values.projectRoot ?? input), address: address ? `#${address}` : "" };
      const answer = (value) => ({ content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }], structuredContent: shown });
      if (objects) {
        const { model, options } = await loadProject(input, { ...values, namespace, type, include, exclude, strict });
        const asked = { select: objects.length ? objects : undefined, offset, limit, detail };
        const result = inspectModel(model, asked);
        // The user guides are read when the page holds a page: reading the UI tests costs a parse of their own.
        if (!result.objects.some(({ type: kind }) => kind === "page")) return answer(result);
        const guides = linkGuides(model, await loadGuideCorpus(options), options);
        return answer(guides ? inspectModel(model, { ...asked, guides }) : result);
      }
      const asked = ["level", "viewpoint", "status", "inside", "focus", "story", "stories", "find", "select", "hide", "off", "filter", "in", "only", "state"].some((name) => values[name] !== undefined && values[name] !== false);
      const format = values.format === "data" ? "json" : values.format ?? (values.output ? undefined : "json");
      if ((format === "svg" || format === "png") && !values.output) throw new Error(`a ${format} picture needs output, the file to write`);
      const { content, output, scene, atlas, counts, format: written } = await writeView(input, { ...values, format });
      if (output) return answer({ output, format: written, project: atlas.title, ...(scene ? { title: scene.title, nodes: counts?.nodes ?? scene.entries.length, relations: counts?.relations ?? scene.edges.length } : {}) });
      // What there is to see, and not every node of the project at once.
      if (!asked && written === "json") return answer(viewOverview(atlas));
      return answer(written === "json" ? JSON.parse(content) : content);
    } catch (error) {
      return { content: [{ type: "text", text: error instanceof Error ? error.message : String(error) }], isError: true };
    }
  });

  server.registerTool("bc_atlas_view_call", {
    title: "BC Atlas view: a request of the page",
    description: "A request of the BC Atlas view (bc_atlas_view) to the project it shows: what the VS Code extension answers for the same page. Only the page calls it.",
    inputSchema: z.object({
      path: z.string().describe("The project the view shows"),
      method: z.string().describe("The method of the view service"),
      params: z.record(z.string(), z.unknown()).optional()
    }),
    _meta: { ui: { resourceUri: APP_URI, visibility: ["app"] }, "ui/resourceUri": APP_URI }
  }, async ({ path: input, method, params = {} }) => {
    try {
      const { root, service } = appService(input);
      let result;
      if (method === "saveFile") {
        // A chat client has no save dialog: what the view exports goes into the project.
        const directory = path.join(root, ".bca", "exports");
        const file = path.join(directory, path.basename(String(params.name ?? "export")));
        await fs.mkdir(directory, { recursive: true });
        await fs.writeFile(file, Buffer.from(String(params.content ?? ""), params.encoding === "base64" ? "base64" : "utf8"));
        result = { path: path.relative(root, file).replaceAll("\\", "/") };
      } else if (method === "openFile") {
        throw new Error(`${params.file}${params.line ? `:${params.line}` : ""}`);
      } else if (APP_WRITES.has(method)) {
        // The view in a chat reads: .bca.json is changed in VS Code, or by hand.
        throw new Error("The BC Atlas view in a chat is read only: it does not change .bca.json. Change it in VS Code (Setup), or by hand.");
      } else {
        result = await service.call(method, params);
      }
      return { content: [{ type: "text", text: JSON.stringify(result ?? null) }] };
    } catch (error) {
      return { isError: true, content: [{ type: "text", text: error.message }] };
    }
  });

  // --------------------------------------------------------------- check
  server.registerTool("bc_atlas_check", {
    description: "Check the health of the code: cycles, forbidden dependencies, fan-in/fan-out hot spots, undocumented public API, diagnostics, unresolved references, and, when check.documentation is set, what the user guides do not cover.",
    inputSchema: z.object({
      ...projectFields,
      failOn: z.enum(FAIL_LEVELS).optional(),
      maxFanIn: z.number().int().positive().optional(),
      maxFanOut: z.number().int().positive().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true }
  }, tool(async ({ path: input, ...values }) => (await runHealthCheck(input, values)).report));

  // ---------------------------------------------------------------- docs
  server.registerTool("bc_atlas_docs", {
    description: "Document the system. action write (default) writes the one documentation of a project, in sync with the source, for one app or many: README.md (how it works, where to start), architecture.md, findings.md, one page per app, namespace, and object, each with a picture, and in guides/ a user guide per documented AL UI test; pages and guides link to each other. check writes nothing and reports whether that documentation is in sync and the documentation tags are valid. list returns the documented UI tests (with id: one of them, with its source hash) and the tests without documentation. tag works on the tags in the AL source of the UI tests: without set or unset it drafts a [SCENARIO] and a [WHEN] for the tests that have none (write puts them into the files); with id and set or unset it changes one tag of a documented test (dryRun is the default; a real write needs expectedFileHash from list); tags returns the tags BC Atlas reads.",
    inputSchema: z.object({
      path: projectFields.path,
      projectRoot: projectFields.projectRoot,
      config: projectFields.config,
      action: z.enum(["write", "check", "list", "tag"]).default("write"),
      output: z.string().min(1).optional().describe("write, check: the folder of the documentation (default: docs.outputDir in .bca.json, else docs/atlas)"),
      formats: z.array(z.enum(EXPORT_FORMATS)).optional().describe("write, check: the formats of the user guides (default: docs.formats in .bca.json, else markdown)"),
      pictures: z.enum(["auto", "all", "none"]).optional().describe("write, check: pictures of single objects: auto (up to 400 objects), all, or none"),
      language: z.string().optional().describe("write, check: language of the user guides, such as de-DE; captions come from the XLIFF files of the app"),
      profile: z.string().min(1).optional().describe("write, check: a documentation profile of docs.profiles in .bca.json"),
      strict: z.boolean().optional().describe("check: warnings in the documentation tags count too"),
      id: z.string().min(1).optional().describe("list: only this documented test. tag: the test whose tag set or unset changes"),
      procedure: z.string().optional().describe("tag: draft only this test"),
      write: z.boolean().default(false).describe("tag: put the drafts into the AL files"),
      set: z.object({ tag: z.string().min(1), value: z.string(), qualifier: z.string().optional() }).optional().describe("tag: add or replace this tag of the test id"),
      unset: z.object({ tag: z.string().min(1), value: z.string().optional(), qualifier: z.string().optional() }).optional().describe("tag: remove this tag of the test id (only the entry with value, when given)"),
      dryRun: z.boolean().default(true).describe("tag with set or unset: preview without writing"),
      expectedFileHash: z.string().optional().describe("tag with set or unset: the fileHash list returned; needed for a real write"),
      tags: z.boolean().optional().describe("tag: return the tags BC Atlas reads, and the prerequisite types")
    }),
    annotations: { readOnlyHint: false, idempotentHint: true }
  }, tool(async ({ path: input, action, id, procedure, write, set, unset, dryRun, expectedFileHash, tags, ...values }) => {
    if (action === "tag") {
      if (tags) return documentationGlossary();
      if (!set && !unset) return { drafts: await suggestTags(input, { procedure, write }) };
      if (set && unset) throw new Error("set and unset change one tag each; use one of them");
      if (!id) throw new Error("set and unset need id, the document ID of the test (action list returns them)");
      if (!dryRun && !expectedFileHash) throw new Error("expectedFileHash is required when dryRun is false");
      const change = set ?? unset;
      const plan = await planMetadataEdit(input, id, { tag: change.tag, value: change.value, qualifier: change.qualifier, remove: Boolean(unset), expectedFileHash });
      if (!dryRun) await writeMetadataEdit(plan);
      return { applied: !dryRun, changed: plan.changed, file: plan.file, documentId: plan.documentId, fileHash: plan.fileHash, preview: plan.preview };
    }
    if (action === "list") {
      const root = path.resolve(values.projectRoot ?? input);
      const workspace = new Workspace(root, { config: values.config }, { live: false });
      const found = await workspace.guideCorpus((await workspace.model()).options);
      if (!found) return { tests: undefined, scenarios: [], undocumented: [] };
      const { corpus } = found;
      if (id) {
        const scenario = corpus.byId.get(id);
        if (!scenario) throw new Error(`document ID "${id}" was not found`);
        return { ...scenarioSummary(scenario), fileHash: scenario.fileHash, value: scenario.value, diagnostics: corpus.diagnostics.filter(({ documentId }) => documentId === id) };
      }
      return {
        tests: found.path,
        scenarios: corpus.scenarios.map(scenarioSummary),
        undocumented: corpus.undocumented.map(({ path: file, procedure: name, line }) => ({ file: path.relative(corpus.root, file).replaceAll("\\", "/"), procedure: name, line })),
        diagnostics: corpus.diagnostics
      };
    }
    const { syncDocs } = await import("./commands/docs.js");
    const { output, check, inSync, current, profile, diagnostics, guides, changed } = await syncDocs(input, { ...values, check: action === "check" });
    return {
      output,
      ...(profile ? { profile } : {}),
      start: current.fixed.readme ? `${output}/${current.fixed.readme}` : undefined,
      check,
      inSync,
      valid: !diagnostics.length,
      diagnostics,
      guides,
      counts: current.manifest.counts,
      files: current.files,
      written: check ? 0 : current.written.length,
      removed: check ? 0 : current.removed.length,
      ...(check ? { differs: changed.slice(0, 50) } : {})
    };
  }));

  // -------------------------------------------------------------- export
  server.registerTool("bc_atlas_export", {
    description: "Share the view: write it as one offline HTML file that opens in any browser, with every level, viewpoint, and status of the map, every finding, and every story, for people without BC Atlas; or, with format archimate, write the model as an ArchiMate Model Exchange File that ArchiMate tools open. open names where the file opens: a part of the map (such as apps, information, or health), a story (such as journey-<name>), or a user guide by its document ID.",
    inputSchema: z.object({
      ...projectFields,
      format: z.enum(["html", "archimate"]).optional().describe("html (default): the view as one offline file. archimate: the model as an ArchiMate Model Exchange File of the Open Group, for an ArchiMate tool"),
      output: z.string().min(1).optional().describe("The file to write (default: bc-atlas.html, or bc-atlas.archimate.xml, in the project)"),
      title: z.string().optional(),
      open: z.string().optional().describe("Where the file opens: a part of the map, a story, or a user guide by its document ID")
    }),
    annotations: { readOnlyHint: false, idempotentHint: true }
  }, tool(async ({ path: input, output, ...values }) => {
    const { writeExport } = await import("./commands/export.js");
    const [file] = await writeExport(input, { ...values, output: output ?? path.join(path.resolve(values.projectRoot ?? input), values.format === "archimate" ? "bc-atlas.archimate.xml" : "bc-atlas.html") });
    return { output: file };
  }));

  // ---------------------------------------------------------------- init
  server.registerTool("bc_atlas_init", {
    description: "Write the first .bca.json of a project, or rewrite an older one in the sections of today. Every setting of a project is in this one file (sources, check, elements, relationships, map, filters, dashboard, docs, export). dryRun (the default) writes nothing and returns the file as it would be.",
    inputSchema: z.object({
      path: projectFields.path,
      config: projectFields.config,
      dryRun: z.boolean().default(true)
    }),
    annotations: { readOnlyHint: false, idempotentHint: true }
  }, tool(async ({ path: input, ...values }) => {
    const { initConfig } = await import("./commands/init.js");
    return initConfig(input, values);
  }));

  return server;
}

export async function startMcpServer(version = pkg.version) {
  serveStdio(() => createMcpServer(version), {
    onerror: (error) => console.error(`bca-mcp: ${error.message}`)
  });
  console.error(`BC Atlas ${version} MCP server running on stdio.`);
}

// npm installs bin entries as symlinks, so compare real paths.
function invokedDirectly() {
  try {
    return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}
if (invokedDirectly()) await startMcpServer();
