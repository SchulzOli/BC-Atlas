// The HTML of the panels of the view: the legend, the inspector, the story
// bar, and the menus. Pure templates: they get what to show and return
// markup; atlas.js owns the state and the events. Registers BCA_PANELS.
(() => {
  "use strict";

  const esc = (value) => String(value ?? "").replace(/[&<>"']/gu, (character) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const fmt = (value) => Number(value ?? 0).toLocaleString("en-US");
  const plural = (count, word, many = `${word}s`) => `${fmt(count)} ${count === 1 ? word : many}`;
  // `code` and **bold** in generated text.
  const rich = (text) => esc(text).replace(/`([^`]+)`/gu, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/gu, "<b>$1</b>");

  const FACTS = [
    ["objectId", "ID"], ["namespace", "Namespace"], ["app", "App"], ["origin", "Origin"],
    ["publisher", "Publisher"], ["version", "Version"], ["access", "Access"], ["obsolete", "Obsolete"], ["severity", "Severity"],
    ["objects", "Objects"], ["procedures", "Procedures"], ["lines", "Lines"], ["complexity", "Complexity"], ["uses", "Uses"], ["usedBy", "Used by"],
    ["guides", "User guides"], ["document", "Document ID"], ["features", "Features"], ["journeys", "Journeys"], ["roles", "Roles"], ["permissions", "Permission sets"], ["actions", "Actions"],
    ["header", "Declaration"]
  ];
  const SIZES = [["", "Same size"], ["relations", "Relations"], ["usedBy", "Used by"], ["uses", "Uses"], ["lines", "Lines of code"], ["complexity", "Complexity"], ["objects", "Objects"], ["findings", "Findings"]];

  /** The legend: what shows, its classes of node and kinds of relation to switch on and off. */
  function legend(scene, { hidden, off, fold }) {
    const counts = new Map();
    for (const edge of scene.edges) counts.set(edge[2], (counts.get(edge[2]) ?? 0) + 1);
    return `
      <div class="where"><b>${esc(scene.title)}</b><span>${plural(scene.entries.length, "node")}, ${plural(scene.edges.length, "relation")}</span><button class="fold" data-fold aria-expanded="${!fold}" title="${fold ? "Show the legend" : "Hide the legend"}" aria-label="Legend"></button>${fold ? "" : `<p>${esc(scene.summary)}</p>`}</div>
      ${fold ? "" : `<div class="chips">${scene.classes.map((entry) => `<button class="chip ${hidden.has(String(entry.key)) ? "off" : ""}" data-class="${esc(entry.key)}" title="Show or hide"><i style="color:${esc(entry.color)}"></i>${esc(entry.label)} <small>${fmt(entry.count)}</small></button>`).join("")}</div>
      ${scene.kinds.length && !scene.flow ? `<div class="chips">${scene.kinds.map((kind, index) => `<button class="chip ${off.has(kind.kind) ? "off" : ""}" data-kind="${esc(kind.kind)}" title="Show or hide"><i class="line ${kind.dash ? "dash" : ""}" style="color:${esc(kind.color)}"></i>${esc(kind.kind)} <small>${fmt(counts.get(index) ?? 0)}</small></button>`).join("")}</div>` : ""}`}`;
  }

  /**
   * The inspector of the selected node: its facts, what can be done with it,
   * the viewpoints it is in, its findings, and its relations.
   */
  function inspector({ scene, index, findings, off, kindNames, canOpen, sides, focus, live }) {
    const { node } = scene.entries[index];
    const facts = FACTS.filter(([key]) => node[key] !== undefined && node[key] !== "").map(([key, label]) => [label, node[key]]);
    if (node.level) facts.splice(3, 0, ["Visibility", `${node.level}${node.canBe ? `; can be ${node.canBe}` : ""}${node.why ? ` (${node.why})` : ""}`]);
    if (node.file) facts.push(["Source", `${node.file}${node.line ? `:${node.line}` : ""}`]);
    const out = new Map();
    const into = new Map();
    for (const [from, to, kind] of scene.edges) {
      if (off.has(scene.kinds[kind].kind)) continue;
      if (from === index) (out.get(kind) ?? out.set(kind, []).get(kind)).push(to);
      if (to === index) (into.get(kind) ?? into.set(kind, []).get(kind)).push(from);
    }
    const rows = (groups, arrow) => [...groups].map(([kind, others]) => others.slice(0, 12).map((other) =>
      `<li><small>${arrow} ${esc(scene.kinds[kind].kind)}</small><button data-go="${esc(scene.entries[other].node.id)}">${esc(scene.entries[other].node.label)}</button></li>`).join("")
      + (others.length > 12 ? `<li><small>and ${fmt(others.length - 12)} more</small></li>` : "")).join("");
    const kind = node.kind === "object" || node.kind === "member" ? node.type : kindNames[node.kind] ?? node.kind;
    return `
      <header>
        <div style="flex:1;min-width:0"><div class="kind"><i style="background:${esc(scene.nodes[index].color)}"></i>${esc(kind)}${node.external ? " · other app" : ""}</div><h2>${esc(node.label)}</h2></div>
        <button class="close" data-close aria-label="Close" title="Close (Esc)">×</button>
      </header>
      ${node.about || node.caption ? `<p class="about">${rich(node.about ?? node.caption)}</p>` : ""}
      ${facts.length ? `<dl class="facts">${facts.map(([label, value]) => `<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`).join("")}</dl>` : ""}
      <div class="actions">
        ${canOpen ? `<button class="btn primary" data-act="inside" title="${node.kind === "object" ? "Its procedures and what each does" : "Its objects and what they do with each other"} (double click)">Open</button>` : ""}
        <button class="btn" data-act="focus">${focus === node.id ? "Show all" : "Neighbors"}</button>
        ${node.file ? `<button class="btn" data-act="source">${live ? "Go to source" : "Source"}</button>` : ""}
        <button class="btn" data-act="link">Link</button>
      </div>
      ${sides.length ? `<h3>See in</h3><div class="chips sides">${sides.map((viewpoint) => `<button class="chip" data-side="${esc(viewpoint.id)}" title="${esc(viewpoint.summary)}">${esc(viewpoint.title)}</button>`).join("")}</div>` : ""}
      ${findings.length ? `<h3>${plural(findings.length, "finding")}</h3>${findings.slice(0, 20).map((finding) => `<div class="finding ${esc(finding.severity)}"><b>${esc(finding.severity)} · ${esc(finding.rule)}</b><p>${rich(finding.message)}</p>${finding.fix ? `<p class="fix">${rich(finding.fix)}</p>` : ""}</div>`).join("")}` : ""}
      ${out.size ? `<h3>From here</h3><ul class="rows">${rows(out, "→")}</ul>` : ""}
      ${into.size ? `<h3>To here</h3><ul class="rows">${rows(into, "←")}</ul>` : ""}`;
  }

  /** The bar of a story: the step, where it is, and the controls. */
  function storyBar(story, step, at, playing) {
    return `
      <i class="progress" style="width:${((at + 1) / story.steps.length) * 100}%"></i>
      <div class="head"><h2>${esc(step.title)}</h2>${step.status ? `<span class="state ${esc(step.status)}">${esc(step.status)}</span>` : ""}<small>${at + 1} / ${story.steps.length}</small><button class="close" data-story="end" aria-label="End the story" title="End the story (Esc)">×</button></div>
      <p>${rich(step.text)}</p>
      <div class="controls">
        <button class="btn" data-story="previous" ${at ? "" : "disabled"} title="Previous step (←)">←</button>
        <button class="btn primary" data-story="play" title="Play or pause (Space)">${playing ? "Pause" : "Play"}</button>
        <button class="btn" data-story="next" ${at < story.steps.length - 1 ? "" : "disabled"} title="Next step (→)">→</button>
        <span class="title">${esc(story.title)}</span>
        <button class="btn" data-story="save" title="This story as a document">Markdown</button>
      </div>`;
  }

  // The menus of the toolbar, by the data-menu of their button.
  const menus = {
    // The viewpoints by their ArchiMate names; each in one line, its full text on hover.
    viewpoint: ({ atlas, state }) => `<h3>Viewpoint: which elements and relationships</h3>${atlas.viewpoints.map((viewpoint) =>
      `<button class="item line" role="menuitemradio" data-set-viewpoint="${esc(viewpoint.id)}" title="${esc(viewpoint.summary)}" ${viewpoint.id === state.viewpoint ? 'aria-current="true"' : ""}><b>${esc(viewpoint.title)}</b><small>${esc(viewpoint.hint)}</small></button>`).join("")}`,
    // What the colors say; none: what each node is.
    status: ({ atlas, state }) => `<h3>Status: what the colors say</h3>${[{ id: "", title: "None", summary: "Each node in the color of what it is." }, ...atlas.statuses].map((status) =>
      `<button class="item line" role="menuitemradio" data-set-status="${esc(status.id)}" title="${esc(status.summary)}" ${status.id === state.status ? 'aria-current="true"' : ""}><b>${esc(status.title)}</b><small>${esc(status.summary)}</small></button>`).join("")}`,
    story: ({ atlas, state }) => `${atlas.stories.map((story) => `<button class="item" role="menuitem" data-set-story="${esc(story.id)}" ${story.id === state.story ? 'aria-current="true"' : ""}><b>${esc(story.title)}</b><span>${plural(story.steps.length, "step")}</span><small>${esc(story.summary)}</small></button>`).join("")}
      <hr><p class="text" style="color:var(--muted);font-size:12.5px">A story is generated from the source. It explains, documents, tests, or demonstrates the system on the graph, and saves as Markdown.</p>`,
    view: ({ state }) => {
      const groups = [["", "As the level does"], ["namespace", "Namespace"], ["app", "App"], ["kind", "Type"], ["none", "Nothing"]];
      const select = (name, options, value) => `<label class="field"><span>${name}</span><select data-view="${name.toLowerCase()}">${options.map(([key, label]) => `<option value="${key}" ${key === value ? "selected" : ""}>${label}</option>`).join("")}</select></label>`;
      return `${select("Group", groups, state.group)}${select("Size", SIZES, state.size)}
        ${state.focus ? `<label class="field"><span>Depth</span><select data-view="depth">${[1, 2, 3].map((depth) => `<option ${String(depth) === state.depth ? "selected" : ""}>${depth}</option>`).join("")}</select></label>` : ""}
        <hr><div class="actions"><button class="btn" data-view-act="arrange">Arrange again</button><button class="btn" data-view-act="reset">Reset the view</button></div>`;
    },
    // One place for every filter: saved ones, the scope, the focus, elements, relationships, state, and hide or dim.
    filter: ({ atlas, scene, state, now, names, live }) => {
      const S = globalThis.BCA_SCENE;
      const only = S.split(now.only);
      const out = new Set(only.exclude.map((name) => name.toLowerCase()));
      const states = new Set(now.state ? now.state.split("|") : S.STATES);
      const scope = S.split(now.in);
      const short = (selector) => selector.replace(/^(app|namespace|module|[a-z]+):/u, "");
      const chip = (attribute, key, label, off, color) => `<button class="chip ${off ? "off" : ""}" ${attribute}="${esc(key)}" aria-pressed="${!off}" title="Show or leave out">${color ? `<i style="color:${esc(color)}"></i>` : ""}${esc(label)}</button>`;
      const types = [...new Map(atlas.nodes.filter(({ kind }) => kind !== "rule").map((node) => [node.kind === "object" ? node.type : node.kind, node.color])).entries()].sort(([a], [b]) => a.localeCompare(b));
      const relations = atlas.relations.filter(({ kind }) => !["error", "warning", "info"].includes(kind));
      const saved = Object.keys(atlas.filters ?? {});
      const direction = [["both", "Both sides"], ["in", "What leads to it"], ["out", "What it leads to"]];
      return `
        ${saved.length ? `<h3>Saved in .bca.json</h3>${saved.map((name) => `<div class="step"><button class="item" role="menuitemradio" data-filter-use="${esc(name)}" ${name === state.filter ? 'aria-current="true"' : ""}><b>${esc(name)}</b></button>${live ? `<button class="mini" data-filter-drop="${esc(name)}" title="Remove from .bca.json" aria-label="Remove ${esc(name)}">×</button>` : ""}</div>`).join("")}<hr>` : ""}
        <h3>Scope</h3>
        <p class="text">${scope.include.length || scope.exclude.length ? `${scope.include.length ? `Only ${esc(scope.include.map(short).join(", "))}` : "Everything"}${scope.exclude.length ? `, without ${esc(scope.exclude.map(short).join(", "))}` : ""}.` : "The whole project."}</p>
        <div class="actions"><button class="btn" data-filter-act="scope">Choose apps, modules, objects…</button></div>
        <h3>Focus</h3>
        ${names.focus ? `<p class="text"><b>${esc(names.focus)}</b>${names.path ? ` to <b>${esc(names.path)}</b>: the shortest ways` : " and what is near it"}.</p>
          ${names.path ? "" : `<label class="field"><span>Depth</span><select data-view="depth">${[1, 2, 3, 4].map((depth) => `<option ${String(depth) === String(now.depth) ? "selected" : ""}>${depth}</option>`).join("")}</select></label>`}
          <label class="field"><span>Direction</span><select data-view="direction">${direction.map(([key, label]) => `<option value="${key === "both" ? "" : key}" ${(now.direction || "both") === key ? "selected" : ""}>${label}</option>`).join("")}</select></label>
          <div class="actions">${names.selected && !names.path ? `<button class="btn" data-filter-act="path">Path to ${esc(names.selected)}</button>` : ""}${names.path ? `<button class="btn" data-filter-act="nopath">Near it, not the path</button>` : ""}<button class="btn" data-filter-act="nofocus">Show all</button></div>`
          : `<p class="text" style="color:var(--muted)">${names.selected ? "" : "Select a node first. "}Only a node and what is near it, where it leads, or the way to another node.</p>${names.selected ? `<div class="actions"><button class="btn" data-filter-act="focus">Focus on ${esc(names.selected)}</button></div>` : ""}`}
        <h3>Elements</h3>
        <div class="chips">${types.map(([type, color]) => chip("data-filter-only", type, type, out.has(type.toLowerCase()), color)).join("")}</div>
        <h3>Relationships</h3>
        <div class="chips">${relations.map(({ kind, color }) => chip("data-filter-only", kind, kind, out.has(kind.toLowerCase()), color)).join("")}</div>
        <h3>State</h3>
        <div class="chips">${[["error", "with an error"], ["warning", "with a warning"], ["info", "with an info"], ["none", "without a finding"]].map(([key, label]) => chip("data-filter-state", key, label, !states.has(key))).join("")}</div>
        <hr>
        <label class="field wide"><span>What is left out</span><select data-view="dim"><option value="">goes away</option><option value="1" ${now.dim ? "selected" : ""}>steps back</option></select></label>
        <label class="field wide"><span>Keep as</span><input type="text" id="filter-name" placeholder="a name" value="${esc(state.filter)}" autocomplete="off" spellcheck="false"></label>
        <div class="actions"><button class="btn primary" data-filter-act="save" title="${live ? "Keeps the filter in .bca.json" : "Copies the filter for .bca.json: an exported file does not write"}">${live ? "Save in .bca.json" : "Copy for .bca.json"}</button><button class="btn" data-filter-act="reset">Reset</button></div>`;
    },
    export: ({ exports }) => exports.map(([id, title, text]) => `<button class="item" role="menuitem" data-export="${id}"><b>${title}</b><small>${text}</small></button>`).join(""),
    sync: ({ atlas, scene, live, snapshot }) => `
      <p class="text"><b>${live ? "Live." : "A snapshot."}</b> ${live
        ? "The graph follows the AL source of this workspace: save a file and it is read again."
        : `Read on ${esc(new Date(snapshot.generatedAt).toLocaleString())} with BC Atlas ${esc(atlas.version)}. Run <code>bca export</code> again to bring it up to date.`}</p>
      <p class="text" style="color:var(--muted)">The source code is the only fact. Everything you see is generated from it.</p>
      <h3>Read from</h3>
      <dl class="facts">${[["This view", scene.view.reads], ...atlas.sources].map(([name, value]) => `<dt>${esc(name)}</dt><dd>${rich(value)}</dd>`).join("")}</dl>
      ${live ? `<div class="actions"><button class="btn" data-sync="refresh">Read the source again</button></div>` : ""}`
  };

  /**
   * The active filters, as chips above the map: each says what it does, and a click takes it away.
   * @param parts [{ key, label, title }] from atlas.js
   */
  const chips = (parts) => parts.map(({ key, label, title }) => `<button class="chip" data-chip="${esc(key)}" title="${esc(title ?? "Remove this filter")}">${esc(label)}<span aria-hidden="true">×</span></button>`).join("");

  /**
   * The scope as a tree: the project, its apps, their namespaces, and their objects.
   * @param tree [{ app, selector, count, modules: [{ name, selector, objects: [{ label, type, selector, checked }] }] }]
   */
  function scope(tree, title) {
    const box = (selector, label, extra = "", checked = false) => `<label><input type="checkbox" data-scope="${esc(selector)}" ${checked ? "checked" : ""}> <span>${esc(label)}</span>${extra}</label>`;
    return `
      <form method="dialog">
        <header><h2>Scope</h2><p>What of ${esc(title)} the map shows. Everything checked: the whole project.</p></header>
        <div class="tree">
          ${tree.map((app) => `<details open><summary>${box(app.selector, app.app, ` <small>${fmt(app.count)}</small>`)}</summary>
            ${app.modules.map((module) => `<details><summary>${box(module.selector, module.name || "No namespace", ` <small>${fmt(module.objects.length)}</small>`)}</summary>
              <div class="leaves">${module.objects.map((object) => box(object.selector, object.label, ` <small>${esc(object.type)}</small>`, object.checked)).join("")}</div></details>`).join("")}</details>`).join("")}
        </div>
        <footer><button class="btn" type="button" data-scope-act="all">Whole project</button><span class="spacer"></span><button class="btn" value="cancel">Cancel</button><button class="btn primary" value="apply">Apply</button></footer>
      </form>`;
  }

  /**
   * The map as a list: a table of the same nodes, grouped like the map, sortable by column.
   * @param table S.table(...); lit: the rows a search or a story step lights up; selected: the index of the selected node
   */
  function list(scene, table, { lit, selected }) {
    const { columns, groups, sort, descending } = table;
    const head = `<thead><tr>${columns.map(({ key, title, number }) => `<th scope="col" class="${number ? "number" : ""}" aria-sort="${key === sort ? (descending ? "descending" : "ascending") : "none"}"><button data-sort="${key}" title="Sort by ${esc(title.toLowerCase())}">${esc(title)}</button></th>`).join("")}</tr></thead>`;
    const row = ({ index, cells }) => `<tr data-row="${index}" tabindex="0" aria-selected="${index === selected}" class="${lit && !lit.has(index) ? "dim" : ""}">${columns.map(({ key, number }) => (key === "name"
      ? `<th scope="row"><i style="background:${scene.nodes[index].color}"></i>${esc(cells.name)}</th>`
      : `<td class="${number ? "number" : ""}${key === "findings" && cells.findings ? " has" : ""}">${number ? (cells[key] ? fmt(cells[key]) : "") : esc(cells[key])}</td>`)).join("")}</tr>`;
    const body = groups.map(({ title, rows }) => `<tbody>${groups.length > 1 || title ? `<tr class="group"><th colspan="${columns.length}" scope="colgroup">${esc(title || "No group")} <small>${fmt(rows.length)}</small></th></tr>` : ""}${rows.map(row).join("")}</tbody>`).join("");
    return `<table>${head}${body}</table>`;
  }

  /**
   * Start: how the project stands, and the ways into the map.
   * @param sizes { levels, viewpoints }: [{ id, title, summary, nodes, relations }] (what each shows)
   */
  function start({ atlas, sizes }) {
    const { summary } = atlas;
    const counts = { error: 0, warning: 0, info: 0 };
    for (const finding of atlas.findings) counts[finding.severity] = (counts[finding.severity] ?? 0) + 1;
    const worst = counts.error ? "error" : counts.warning ? "warning" : "";
    const way = (go, title, text, count) => `<button class="way" data-go='${esc(JSON.stringify(go))}'><b>${esc(title)}</b>${count === undefined ? "" : `<span>${count}</span>`}<small>${esc(text)}</small></button>`;
    const sized = (item) => `${plural(item.nodes, "node")}, ${plural(item.relations, "relation")}`;
    return `
      <header><h1>${esc(atlas.title)}</h1><p>${plural(summary.objects, "object")} in ${plural(summary.apps, "app")}, ${plural(summary.relations, "relation")}. Everything here is read from the AL source.</p></header>
      <div class="tiles">
        <section class="tile state ${worst}">
          <h2>State</h2>
          <p class="big">${summary.health.passed ? "Check passed" : "Check failed"}</p>
          <p>${plural(counts.error, "error")}, ${plural(counts.warning, "warning")}, ${fmt(counts.info)} info. It fails on ${esc(summary.health.failOn ?? "error")}.</p>
          <div class="actions">
            <button class="btn primary" data-go='${esc(JSON.stringify({ area: "map", level: "objects", viewpoint: "layered", status: "health" }))}'>Show on the map</button>
            ${atlas.stories.some(({ id }) => id === "fix") ? `<button class="btn" data-go='${esc(JSON.stringify({ area: "map", story: "fix", step: "0" }))}'>What to fix, step by step</button>` : ""}
          </div>
          <small class="source">From the rules of bca check and .bca.json</small>
        </section>
        <section class="tile">
          <h2>The map, by level</h2>
          ${sizes.levels.map((level) => way({ area: "map", level: level.id, viewpoint: "layered", status: "" }, level.title, level.summary, sized(level))).join("")}
          ${Object.keys(atlas.filters ?? {}).length ? `<h2 style="margin-top:14px">Filters</h2>${Object.keys(atlas.filters).map((name) => way({ area: "map", level: "objects", filter: name }, name, "A filter of .bca.json, on the level of the objects.")).join("")}` : ""}
          <small class="source">From the AL source and app.json</small>
        </section>
        <section class="tile">
          <h2>The map, by viewpoint</h2>
          ${sizes.viewpoints.map((viewpoint) => way({ area: "map", level: "objects", viewpoint: viewpoint.id, status: "" }, viewpoint.title, viewpoint.summary, sized(viewpoint))).join("")}
          <small class="source">ArchiMate viewpoints, on the level of the objects</small>
        </section>
        <section class="tile">
          <h2>Stories</h2>
          ${atlas.stories.map((story) => way({ area: "map", story: story.id, step: "0" }, story.title, story.summary, plural(story.steps.length, "step"))).join("")}
          <small class="source">Generated from the source${atlas.stories.some(({ kind }) => kind === "journey") ? " and the AL UI tests" : ""}</small>
        </section>
      </div>`;
  }

  /** Setup: what BC Atlas reads, and what the words of the map mean. */
  function setup({ atlas, live }) {
    const elements = new Map();
    for (const node of atlas.nodes) {
      const entry = elements.get(node.element) ?? elements.set(node.element, { layer: node.layer, aspect: node.aspect, count: 0, kinds: new Set() }).get(node.element);
      entry.count++;
      entry.kinds.add(node.kind === "object" ? node.type : node.kind);
    }
    const relationships = new Map();
    for (const relation of atlas.relations) {
      const name = [relation.relationship, relation.access].filter(Boolean).join(" ");
      (relationships.get(name) ?? relationships.set(name, []).get(name)).push(relation.kind);
    }
    const words = (title, text, items) => `<section class="tile wide"><h2>${title}</h2><p>${text}</p><dl class="facts">${items.map(({ title: name, summary: about }) => `<dt>${esc(name)}</dt><dd>${esc(about)}</dd>`).join("")}</dl></section>`;
    return `
      <header><h1>Setup</h1><p>What BC Atlas reads for ${esc(atlas.title)}, and what the words of the map mean. ${live ? "The settings of the project are in <code>.bca.json</code>; <b>BC Atlas: Set Up…</b> opens the file." : "The settings of the project are in <code>.bca.json</code>."}</p></header>
      <div class="tiles">
        <section class="tile wide"><h2>Read from</h2><dl class="facts">${atlas.sources.map(([name, value]) => `<dt>${esc(name)}</dt><dd>${rich(value)}</dd>`).join("")}</dl></section>
        ${words("Levels", "How close the map is.", atlas.levels)}
        ${words("Viewpoints", "Which elements and relationships show, by the name of the ArchiMate viewpoint.", atlas.viewpoints)}
        ${words("Statuses", "What the colors say, on every level and in every viewpoint.", atlas.statuses)}
        <section class="tile wide"><h2>Elements</h2><p>Every node is an ArchiMate element. What AL knows more exactly, such as table or codeunit, is a fact of the node.</p>
          <table><thead><tr><th>Element</th><th>Layer</th><th>Aspect</th><th>In AL</th><th class="number">Nodes</th></tr></thead><tbody>${[...elements].sort((a, b) => b[1].count - a[1].count).map(([name, entry]) => `<tr><td>${esc(name.replace(/([a-z])([A-Z])/gu, "$1 $2"))}</td><td>${esc(entry.layer)}</td><td>${esc(entry.aspect)}</td><td>${esc([...entry.kinds].sort().join(", "))}</td><td class="number">${fmt(entry.count)}</td></tr>`).join("")}</tbody></table></section>
        <section class="tile wide"><h2>Relationships</h2><p>Every relation is an ArchiMate relationship; its kind in AL stays next to it.</p>
          <table><thead><tr><th>Relationship</th><th>In AL</th></tr></thead><tbody>${[...relationships].sort(([a], [b]) => a.localeCompare(b)).map(([name, kinds]) => `<tr><td>${esc(name)}</td><td>${esc(kinds.join(", "))}</td></tr>`).join("")}</tbody></table></section>
      </div>`;
  }

  globalThis.BCA_PANELS = { esc, fmt, plural, rich, SIZES, legend, inspector, storyBar, list, chips, scope, menus, start, setup };
})();
