// The HTML of the panels of the view: the inspector, the story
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

  /** The symbol of a node in its color, as the map draws it (src/app/ui/graph-draw.js). */
  const sym = (symbol, color) => {
    const d = globalThis.BCA_GRAPH_DRAW.symbolPath(symbol);
    return `<svg class="sym" viewBox="-1.2 -1.2 2.4 2.4" aria-hidden="true" style="color:${esc(color)}">${d ? `<path d="${d}" fill="currentColor"/>` : '<circle r="1" fill="currentColor"/>'}</svg>`;
  };

  const FACTS = [
    ["objectId", "ID"], ["namespace", "Namespace"], ["app", "App"], ["origin", "Origin"],
    ["publisher", "Publisher"], ["version", "Version"], ["access", "Access"], ["obsolete", "Obsolete"], ["severity", "Severity"],
    ["objects", "Objects"], ["procedures", "Procedures"], ["lines", "Lines"], ["complexity", "Complexity"], ["commits", "Commits"], ["change", "Against Git"], ["uses", "Uses"], ["usedBy", "Used by"],
    ["guides", "User guides"], ["document", "Document ID"], ["features", "Features"], ["journeys", "Journeys"], ["roles", "Roles"], ["permissions", "Permission sets"], ["actions", "Actions"],
    ["header", "Declaration"]
  ];
  // The metrics of the glossary a channel of the map can show: the size of a node, the tint of a group, a ring.
  const METRICS = [["relations", "Relations"], ["usedBy", "Used by"], ["uses", "Uses"], ["instability", "Instability"], ["cohesion", "Cohesion"], ["propagation", "Propagation"], ["lines", "Lines of code"], ["complexity", "Complexity"], ["commits", "Commits"], ["objects", "Objects"], ["findings", "Findings"]];
  const SIZES = [["", "Same size"], ...METRICS];

  /** What the map shows, in a line next to the filter: how many nodes and relations. */
  const shows = (scene, total) => `${total !== undefined && total !== scene.entries.length ? `${fmt(scene.entries.length)} of ${plural(total, "node")}` : plural(scene.entries.length, "node")}, ${plural(scene.edges.length, "relation")}`;
  const words = (name) => String(name ?? "").replace(/([a-z])([A-Z])/gu, "$1 $2");

  /**
   * The inspector of the selected node: its facts, what can be done with it,
   * the viewpoints it is in, its findings, and its relations.
   */
  function inspector({ scene, index, findings, off, kindNames, canOpen, sides, focus, live, numbers = [] }) {
    const { node } = scene.entries[index];
    // An event is a procedure of its own kind: the two are told apart.
    const facts = FACTS.filter(([key]) => node[key] !== undefined && node[key] !== "").map(([key, label]) => [label, key === "procedures" && node.events ? `${node[key]} and ${plural(node.events, "event")}` : node[key]]);
    if (node.kind === "object" && node.events && node.procedures === undefined) facts.push(["Procedures", `none, and ${plural(node.events, "event")}`]);
    const shownBy = node.kind === "object" && numbers.some(([label, value]) => label === "Guides" && /^\d/u.test(value));
    if (node.level) facts.splice(3, 0, ["Visibility", `${node.level}${node.canBe ? `; can be ${node.canBe}` : ""}${node.why ? ` (${node.why})` : ""}`]);
    if (node.file) facts.push(["Source", `${node.file}${node.line ? `:${node.line}` : ""}`]);
    // The numbers of an app or a namespace, and how far a change to an object reaches.
    facts.push(...numbers);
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
    const kind = node.draft ? "UI test without documentation" : node.kind === "object" || node.kind === "member" ? node.type : kindNames[node.kind] ?? node.kind;
    return `
      <header>
        <div style="flex:1;min-width:0"><div class="kind" data-part="kind">${sym(scene.nodes[index].symbol, scene.nodes[index].color)}${esc(kind)}${node.external ? " · other app" : ""}${node.element ? ` <span class="element" title="The ArchiMate element: ${esc(node.layer)}, ${esc(node.aspect)}">${esc(String(node.element).replace(/([a-z])([A-Z])/gu, "$1 $2"))}</span>` : ""}</div><h2>${esc(node.label)}</h2></div>
        <button class="close" data-close aria-label="Close" title="Close (Esc)">×</button>
      </header>
      ${node.about || node.caption ? `<p class="about">${rich(node.about ?? node.caption)}</p>` : ""}
      ${facts.length ? `<dl class="facts" data-part="facts">${facts.map(([label, value]) => `<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`).join("")}</dl>` : ""}
      <div class="actions" data-part="actions">
        ${canOpen ? `<button class="btn primary" data-act="inside" title="${node.kind === "object" ? "Its procedures and what each does" : "Its objects and what they do with each other"} (double click)">Open</button>` : ""}
        <button class="btn" data-act="focus">${focus === node.id ? "Show all" : "Neighbors"}</button>
        ${node.file ? `<button class="btn" data-act="source">${live ? "Go to source" : "Source"}</button>` : ""}
        ${shownBy ? `<button class="btn" data-act="guides" title="The user guides that show this object, in Application Usage">Guides</button>` : ""}
        <button class="btn" data-act="link">Link</button>
      </div>
      ${node.text ? `<section class="guide" data-part="guide"><h3>The guide</h3>
        ${node.text.before.length ? `<h4>Before you start</h4><ul>${node.text.before.map((line) => `<li>${rich(line)}</li>`).join("")}</ul>` : ""}
        ${node.text.sections.map(({ title, steps }) => `${title ? `<h4>${rich(title)}</h4>` : ""}<ol>${steps.map((step) => `<li>${rich(step)}</li>`).join("")}</ol>`).join("")}
        ${node.text.result.length ? `<h4>Result</h4><ul>${node.text.result.map((line) => `<li>${rich(line)}</li>`).join("")}</ul>` : ""}</section>` : ""}
      ${sides.length ? `<h3>See in</h3><div class="chips sides">${sides.map((viewpoint) => `<button class="chip" data-side="${esc(viewpoint.id)}" title="${esc(viewpoint.summary)}">${esc(viewpoint.title)}</button>`).join("")}</div>` : ""}
      ${findings.length ? `<h3>${plural(findings.length, "finding")}</h3>${findings.slice(0, 20).map((finding) => `<div class="finding ${esc(finding.severity)}"><small class="rule"><b>${esc(finding.severity)}</b> · ${esc(finding.rule)}</small><h4>${rich(finding.message)}</h4>${finding.fix ? `<p class="fix">${rich(finding.fix)}</p>` : ""}${finding.file ? `<button class="place" data-place="${esc(finding.file)}"${finding.line ? ` data-line="${esc(finding.line)}"` : ""} title="${live ? "Open the place in the source" : "The place in the source"}">${esc(finding.file)}${finding.line ? `:${esc(finding.line)}` : ""}</button>` : ""}</div>`).join("")}` : ""}
      ${out.size ? `<h3>From here</h3><ul class="rows" data-part="relations">${rows(out, "→")}</ul>` : ""}
      ${into.size ? `<h3>To here</h3><ul class="rows" data-part="relations">${rows(into, "←")}</ul>` : ""}
      ${out.size || into.size ? "" : '<p class="about" data-part="relations">No relation in this view.</p>'}`;
  }

  /** The bar of a story: the step, where it is, and the controls. */
  function storyBar(story, step, at, playing) {
    return `
      <i class="progress" style="width:${((at + 1) / story.steps.length) * 100}%"></i>
      <div class="head"><h2>${esc(step.title)}</h2>${step.status ? `<span class="state ${esc(step.status)}">${esc(step.status)}</span>` : ""}<small>${at + 1} / ${story.steps.length}</small><button class="close" data-story="end" aria-label="End the story" title="End the story (Esc)">×</button></div>
      <p>${rich(step.message ?? step.text)}</p>${step.fix ? `<p class="fix"><b>Fix</b> ${rich(step.fix)}</p>` : ""}
      <div class="controls">
        <button class="btn" data-story="previous" ${at ? "" : "disabled"} title="Previous step (←)">←</button>
        <button class="btn primary" data-story="play" title="Play or pause (Space)">${playing ? "Pause" : "Play"}</button>
        <button class="btn" data-story="next" ${at < story.steps.length - 1 ? "" : "disabled"} title="Next step (→)">→</button>
        <span class="title">${esc(story.title)}</span>
        <button class="btn" data-story="save" title="This story as a document">Markdown</button>
      </div>`;
  }

  // The menus of the toolbar, by the data-menu of their button.
  /** The commit an exported file was read from, as the end of a sentence. */
  const snapshotCommit = ({ commit } = {}) => (commit
    ? `, from commit <code data-part="commit" title="${esc(commit.commit)}">${esc(commit.short)}</code>${commit.branch ? ` of <b>${esc(commit.branch)}</b>` : ""}${commit.changed ? ` and ${plural(commit.changed, "file")} changed since` : ""}`
    : "");
  const menus = {
    // The viewpoints by their ArchiMate names; each in one line, its full text on hover.
    viewpoint: ({ atlas, state }) => `<h3>Viewpoint: which elements and relationships</h3>${atlas.viewpoints.map((viewpoint) =>
      `<button class="item line" role="menuitemradio" data-set-viewpoint="${esc(viewpoint.id)}" title="${esc(viewpoint.summary)}" ${viewpoint.id === state.viewpoint ? 'aria-current="true"' : ""}><b>${esc(viewpoint.title)}</b><small>${esc(viewpoint.hint)}</small></button>`).join("")}`,
    // What the colors say; none: what each node is.
    status: ({ atlas, state }) => `<h3>Status: what the colors say</h3>${[{ id: "", title: "None", summary: "Each node in the color of what it is." }, ...atlas.statuses].map((status) =>
      `<button class="item line" role="menuitemradio" data-set-status="${esc(status.id)}" title="${esc(status.summary)}" ${status.id === state.status ? 'aria-current="true"' : ""}><b>${esc(status.title)}</b><small>${esc(status.summary)}</small></button>`).join("")}`,
    // The comparison with another Git state: what it says, and the states to compare with.
    compare: ({ atlas, state, live, compared, states, hide = new Set() }) => {
      const MOST = 8;
      const more = (rows) => (rows.length > MOST ? `<li><small>and ${fmt(rows.length - MOST)} more</small></li>` : "");
      const reach = (row) => (row.affects ? `affects ${plural(row.affects, "object")} through ${row.via.join(", ")}` : "");
      const objects = (title, rows) => (rows.length ? `<h3>${title} <small>${fmt(rows.length)}</small></h3><ul class="rows" data-part="${title.toLowerCase()}">${rows.slice(0, MOST).map((row) =>
        `<li><small>${esc(row.type ?? "")}</small><button data-compare-go="${esc(row.id)}" title="${esc(row.file ?? "")}">${esc(row.label)}</button>${row.file || reach(row) ? `<small class="wide">${esc([row.file, reach(row)].filter(Boolean).join(" · "))}</small>` : ""}</li>`).join("")}${more(rows)}</ul>` : "");
      const relations = (title, rows) => (rows.length ? `<h3>${title} <small>${fmt(rows.length)}</small></h3><ul class="rows" data-part="relations">${rows.slice(0, MOST).map((row) =>
        `<li><small>${esc(row.kind)}</small><button data-compare-go="${esc(row.from)}">${esc(row.fromLabel)} → ${esc(row.toLabel)}</button></li>`).join("")}${more(rows)}</ul>` : "");
      const findings = (title, rows, go) => (rows.length ? `<h3>${title} <small>${fmt(rows.length)}</small></h3>${rows.slice(0, MOST).map((finding) =>
        `<div class="finding ${esc(finding.severity)}"><b>${esc(finding.severity)} · ${esc(finding.rule)}</b><p>${rich(finding.message)}</p>${go && finding.file ? `<p class="fix">${esc(finding.file)}${finding.line ? `:${finding.line}` : ""}</p>` : ""}</div>`).join("")}${rows.length > MOST ? `<p class="text"><small>and ${fmt(rows.length - MOST)} more</small></p>` : ""}` : "");
      const said = compared ? (() => {
        const { objects: of, counts } = compared;
        const parts = [`${plural(of.changed.length, "object")} changed`, `${fmt(of.new.length)} new`, `${fmt(of.removed.length)} removed`, `${fmt(compared.affected)} affected`,
          ...(compared.relations.new.length || compared.relations.removed.length ? [`${plural(compared.relations.new.length, "relation")} new, ${fmt(compared.relations.removed.length)} gone`] : []),
          `${plural(compared.findings.new.length, "finding")} new, ${fmt(compared.findings.fixed.length)} fixed`];
        const only = state.status === "changes" && hide.has("same");
        const any = counts.new + counts.changed + counts.removed + counts.affected > 0;
        return `
          <p class="text" data-part="summary">The working copy against <b>${esc(compared.against)}</b> (${esc(compared.commit)}). ${parts.join(" · ")}.</p>
          <div class="actions">${any ? `<button class="btn primary" data-compare-act="only" aria-pressed="${only}" title="Leaves out what is as it was">${only ? "Show everything" : "Only what changed"}</button>` : ""}<button class="btn" data-compare-act="map">Show on the map</button>${live ? '<button class="btn" data-compare="">Stop comparing</button>' : ""}</div>
          ${objects("Changed", of.changed)}${objects("New", of.new)}${objects("Removed", of.removed)}
          ${relations("New relations", compared.relations.new)}${relations("Relations that are gone", compared.relations.removed)}
          ${findings("New findings", compared.findings.new, true)}${findings("Fixed findings", compared.findings.fixed)}
          ${compared.guides.length ? `<h3>User guides to look at again <small>${fmt(compared.guides.length)}</small></h3><p class="text">${compared.guides.slice(0, MOST).map(esc).join(", ")}${compared.guides.length > MOST ? `, and ${fmt(compared.guides.length - MOST)} more` : ""}</p>` : ""}
          ${compared.numbers.length ? `<h3>Numbers, then and now</h3><dl class="facts" data-part="numbers">${compared.numbers.map(({ title, before, now }) => `<dt>${esc(title)}</dt><dd>${fmt(before)} → <b>${fmt(now)}</b>${now === before ? "" : ` <small>(${now > before ? "+" : "−"}${fmt(Math.abs(now - before))})</small>`}</dd>`).join("")}</dl>` : ""}
          <hr>`;
      })() : "";
      if (!live) return `${said}<p class="text" style="color:var(--muted)">${compared ? "An exported file keeps the comparison it was written with." : "This file was exported without a comparison."} <code>bca export --against main</code> writes one against a branch, a tag, or a commit.</p>`;
      if (!states?.repository) return `${said}<p class="text"><b>Nothing to compare with.</b> ${esc(states?.reason ?? "Git could not be asked.")}</p>`;
      const KINDS = { branch: "branch", remote: "remote branch", tag: "tag" };
      const offered = states.refs.filter(({ name }) => name !== states.current);
      return `${said}
        <h3>Compare the working copy with</h3>
        ${offered.length ? `<div class="refs">${offered.map(({ name, kind }) => `<button class="item line" role="menuitemradio" data-compare="${esc(name)}" ${name === states.against ? 'aria-current="true"' : ""}><b>${esc(name)}</b><small>${KINDS[kind]}${name === states.configured ? " · in .bca.json" : ""}</small></button>`).join("")}</div>` : `<p class="text" style="color:var(--muted)">No other branch or tag${states.current ? ` than ${esc(states.current)}` : ""} yet.</p>`}
        <label class="field wide"><span>A commit</span><input type="text" id="compare-ref" placeholder="HEAD~1, a hash, a tag" autocomplete="off" spellcheck="false"></label>
        <div class="actions"><button class="btn" data-compare-act="ref">Compare</button></div>
        <p class="text" style="color:var(--muted);font-size:12.5px">For this session: nothing is stored. <code>sources.git.against</code> in .bca.json keeps a state for everyone.</p>`;
    },
    story: ({ atlas, state }) => `${atlas.stories.map((story) => `<button class="item" role="menuitem" data-set-story="${esc(story.id)}" ${story.id === state.story ? 'aria-current="true"' : ""}><b>${esc(story.title)}</b><span>${plural(story.steps.length, "step")}</span><small>${esc(story.summary)}</small></button>`).join("")}
      <hr><p class="text" style="color:var(--muted);font-size:12.5px">A story is generated from the source. It explains, documents, tests, or demonstrates the system on the graph, and saves as Markdown.</p>`,
    view: ({ state: given, now, scene }) => {
      // A named filter says how its list shows: the panel shows what holds.
      const state = now ?? given;
      const groups = [["", "As the level does"], ["namespace", "Namespace"], ["app", "App"], ["kind", "Type"], ["element", "Element"], ["layer", "Layer"], ["aspect", "Aspect"], ["cycle", "Cycle"], ["community", "Community"], ["none", "Nothing"]];
      const select = (name, options, value) => `<label class="field"><span>${name}</span><select data-view="${name.toLowerCase()}">${options.map(([key, label]) => `<option value="${key}" ${key === value ? "selected" : ""}>${label}</option>`).join("")}</select></label>`;
      // One panel for what the map shows beyond its colors: the groups, and four channels that take a metric.
      // The list has the groups as its sections; the channels are on the map.
      if (state.form === "list") {
        const S = globalThis.BCA_SCENE;
        const chosen = new Set(String(state.cols ?? "").split("|").filter(Boolean));
        const guided = [["feature", "Feature"], ["journey", "Journey"], ["role", "Business role"], ["page", "Page"], ["file", "Test file"]];
        return `${select("Rows", [["", "Nodes"], ["relations", "Relationships"], ["matrix", "Matrix of the aspects"]], state.rows ?? "")}
        ${state.rows === "relations" || state.rows === "matrix" ? "" : `${select("Group", [...groups.slice(0, -1), ...(scene?.entries.some(({ node }) => node.kind === "guide") || guided.some(([key]) => key === state.group) ? guided : []), groups.at(-1)], state.group)}
        <h3>Columns</h3>
        <div class="checks">${S.COLUMNS.map(({ key, title }) => `<label><input type="checkbox" data-col="${key}" ${chosen.has(key) ? "checked" : ""}> ${esc(title)}</label>`).join("")}</div>`}
        <p class="text" style="color:var(--muted);font-size:12.5px">${state.rows === "relations" ? "One row per relation: from, relationship, to." : state.rows === "matrix" ? "Who uses whom: a row per ArchiMate aspect a relation starts in, a column per aspect it ends in, and how many relations go that way." : "A group folds, and orders itself by the column that sorts. A saved filter keeps the group, the sorting, and the columns."} Tint, size, ring, and line show on the map.</p>
        <hr><div class="actions"><button class="btn" data-view-act="reset">Reset the view</button></div>`;
      }
      return `${select("Group", groups, state.group)}${select("Tint", [["", "No tint"], ...METRICS], state.tint)}${select("Size", SIZES, state.size)}${select("Ring", [["", "No ring"], ...METRICS], state.ring)}${select("Line", [["", "All the same"], ["sites", "Places in the code"]], state.line)}
        <p class="text" style="color:var(--muted);font-size:12.5px">A group is an area with its name and numbers. Tint colors the area by a metric and leaves every node its color; size and ring are per node, the line per relation.</p>
        ${state.focus ? `<label class="field"><span>Depth</span><select data-view="depth">${[1, 2, 3].map((depth) => `<option ${String(depth) === state.depth ? "selected" : ""}>${depth}</option>`).join("")}</select></label>` : ""}
        <hr><div class="actions"><button class="btn" data-view-act="arrange">Arrange again</button><button class="btn" data-view-act="reset">Reset the view</button></div>`;
    },
    // One place for every filter, and the key of the map: saved filters, the scope, the focus, what the
    // colors say, elements, relationships (each with how many show), state, and hide or dim.
    filter: ({ atlas, scene, state, now, names, edit, hide = new Set(), off = new Set() }) => {
      const S = globalThis.BCA_SCENE;
      const only = S.split(now.only);
      const out = new Set(only.exclude.map((name) => name.toLowerCase()));
      const asked = (now.state ?? "").split("|").filter((entry) => S.SEVERITIES.includes(entry));
      const states = new Set(asked.length ? asked : S.SEVERITIES);
      const scope = S.split(now.in);
      const short = (selector) => selector.replace(/^(app|namespace|module|[a-z]+):/u, "");
      // `also` is the ArchiMate name next to the AL name: what the element or the relationship is in the model.
      const chip = (attribute, key, label, out, color, count, line, symbol, also) => `<button class="chip ${out ? "off" : ""}" ${attribute}="${esc(key)}" aria-pressed="${!out}" title="Show or leave out">${symbol ? sym(symbol, color) : color ? `<i ${line ? `class="line ${line === "dash" ? "dash" : ""}" ` : ""}style="color:${esc(color)}"></i>` : ""}${esc(label)}${also ? ` <em>${esc(words(also))}</em>` : ""}${count ? ` <small>${fmt(count)}</small>` : ""}</button>`;
      // More states than the findings: what no guide reaches, and what changed against the compared state.
      const more = [...(atlas.statuses?.some(({ id }) => id === "guides") ? [["unreached", "without a guide"]] : []), ...(atlas.changes ? [["changed", "changed"]] : [])];
      const also = new Set((now.state ?? "").split("|"));
      // How many of each show now: the nodes of this project by what they are, the relations by their kind.
      const shown = new Map();
      for (const { node } of scene.entries) {
        if (node.external) continue;
        const type = node.kind === "object" || node.kind === "member" ? node.type : node.kind;
        shown.set(type, (shown.get(type) ?? 0) + 1);
      }
      const drawn = new Map();
      for (const edge of scene.edges) drawn.set(scene.kinds[edge[2]].kind, (drawn.get(scene.kinds[edge[2]].kind) ?? 0) + 1);
      // What the colors say: the classes of a status, or what is not an element of its own (other apps).
      const status = scene.view.status;
      const classChip = (entry) => chip("data-filter-class", entry.key, entry.label, hide.has(String(entry.key)) || hide.has(String(entry.label)), entry.color, entry.count);
      const types = [...new Map(atlas.nodes.filter(({ kind }) => kind !== "rule").map((node) => [node.kind === "object" ? node.type : node.kind, node.color])).entries()].sort(([a], [b]) => a.localeCompare(b));
      const relations = atlas.relations.filter(({ kind }) => !["error", "warning", "info"].includes(kind));
      const saved = Object.keys(atlas.filters ?? {});
      const direction = [["both", "Both sides"], ["in", "What leads to it"], ["out", "What it leads to"]];
      const known = new Set(types.map(([type]) => type));
      const others = status ? [] : scene.classes.filter((entry) => !known.has(String(entry.label)));
      return `
        <p class="text shows"><b>${esc(scene.title)}</b> ${shows(scene)}. <span>${esc(scene.summary)}</span></p>
        ${saved.length ? `<h3>Saved in .bca.json</h3>${saved.map((name) => `<div class="step"><button class="item" role="menuitemradio" data-filter-use="${esc(name)}" ${name === state.filter ? 'aria-current="true"' : ""}><b>${esc(name)}</b></button>${edit ? `<button class="mini" data-filter-drop="${esc(name)}" title="Remove from .bca.json" aria-label="Remove ${esc(name)}">×</button>` : ""}</div>`).join("")}<hr>` : ""}
        <h3>Scope</h3>
        <p class="text">${scope.include.length || scope.exclude.length ? `${scope.include.length ? `Only ${esc(scope.include.map(short).join(", "))}` : "Everything"}${scope.exclude.length ? `, without ${esc(scope.exclude.map(short).join(", "))}` : ""}.` : "The whole project."}</p>
        <div class="actions"><button class="btn" data-filter-act="scope">Choose apps, modules, objects…</button></div>
        <h3>Focus</h3>
        ${names.focus ? `<p class="text"><b>${esc(names.focus)}</b>${names.path ? ` to <b>${esc(names.path)}</b>: the shortest ways` : " and what is near it"}.</p>
          ${names.path ? "" : `<label class="field"><span>Depth</span><select data-view="depth">${[1, 2, 3, 4, "all"].map((depth) => `<option ${String(depth) === String(now.depth) ? "selected" : ""}>${depth}</option>`).join("")}</select></label>`}
          <label class="field"><span>Direction</span><select data-view="direction">${direction.map(([key, label]) => `<option value="${key === "both" ? "" : key}" ${(now.direction || "both") === key ? "selected" : ""}>${label}</option>`).join("")}</select></label>
          <div class="actions">${names.selected && !names.path ? `<button class="btn" data-filter-act="path">Path to ${esc(names.selected)}</button>` : ""}${names.path ? `<button class="btn" data-filter-act="nopath">Near it, not the path</button>` : ""}<button class="btn" data-filter-act="nofocus">Show all</button></div>`
          : `<p class="text" style="color:var(--muted)">${names.selected ? "" : "Select a node first. "}Only a node and what is near it, where it leads, or the way to another node.</p>${names.selected ? `<div class="actions"><button class="btn" data-filter-act="focus">Focus on ${esc(names.selected)}</button></div>` : ""}`}
        ${status ? `<h3>Status: ${esc(status.title)}</h3><div class="chips" data-part="classes">${scene.classes.map(classChip).join("")}</div>` : ""}
        <h3>Elements</h3>
        <div class="chips" data-part="elements">${types.map(([type, color]) => chip("data-filter-only", type, type, out.has(type.toLowerCase()) || hide.has(type), color, shown.get(type), undefined, atlas.looks?.types[type]?.symbol ?? "circle", atlas.looks?.types[type]?.element)).join("")}${others.map(classChip).join("")}</div>
        <h3>Relationships</h3>
        <div class="chips" data-part="relationships">${relations.map(({ kind, color, dash }) => chip("data-filter-only", kind, kind, out.has(kind.toLowerCase()) || off.has(kind), color, drawn.get(kind), dash ? "dash" : "solid", undefined, atlas.relations.find((relation) => relation.kind === kind)?.relationship)).join("")}</div>
        <div class="chips" data-part="crossing"><button class="chip ${now.cross ? "" : "off"}" data-filter-cross aria-pressed="${Boolean(now.cross)}" title="Only the relations between objects of two namespaces or apps">only between modules</button></div>
        <h3>State</h3>
        <div class="chips">${[["error", "with an error"], ["warning", "with a warning"], ["info", "with an info"], ["none", "without a finding"]].map(([key, label]) => chip("data-filter-state", key, label, !states.has(key))).join("")}${more.map(([key, label]) => chip("data-filter-state", key, label, !also.has(key))).join("")}</div>
        <hr>
        <label class="field wide"><span>What is left out</span><select data-view="dim"><option value="">goes away</option><option value="1" ${now.dim ? "selected" : ""}>steps back</option></select></label>
        <label class="field wide"><span>Keep as</span><input type="text" id="filter-name" placeholder="a name" value="${esc(state.filter)}" autocomplete="off" spellcheck="false"></label>
        <div class="actions"><button class="btn primary" data-filter-act="save" title="${edit ? "Keeps the filter in .bca.json" : "Copies the filter for .bca.json: only VS Code writes it"}">${edit ? "Save in .bca.json" : "Copy for .bca.json"}</button><button class="btn" data-filter-act="reset">Reset</button></div>`;
    },
    export: ({ exports }) => exports.map(([id, title, text]) => `<button class="item" role="menuitem" data-export="${id}"><b>${title}</b><small>${text}</small></button>`).join(""),
    sync: ({ atlas, scene, live, snapshot }) => `
      <p class="text"><b>${live ? "Live." : "A snapshot."}</b> ${live
        ? "The graph follows the AL source of this workspace: save a file and it is read again."
        : `Read on ${esc(new Date(snapshot.generatedAt).toLocaleString())} with BC Atlas ${esc(atlas.version)}${snapshotCommit(snapshot)}. Run <code>bca export</code> again to bring it up to date.`}</p>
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
    const total = tree.reduce((sum, app) => sum + app.count, 0);
    return `
      <form method="dialog">
        <header><h2>Scope</h2><p>What of ${esc(title)} the map shows. Everything checked: the whole project.</p>
          <div class="tools">
            <input type="search" data-scope-find placeholder="Search the tree" aria-label="Search the tree" autocomplete="off" spellcheck="false">
            <button class="btn" type="button" data-scope-act="expand">Expand all</button><button class="btn" type="button" data-scope-act="collapse">Collapse all</button>
            <label><input type="checkbox" data-scope-opt="chosen"> <span>Only what is chosen</span></label>
            <label title="The procedures of an object, to open it at one of them"><input type="checkbox" data-scope-opt="procedures"> <span>Procedures</span></label>
          </div></header>
        <div class="tree">
          <details open data-tier="root"><summary>${box("*", `Project ${title}`, ` <small>${fmt(total)}</small>`)}</summary>
          ${tree.map((app) => `<details open data-tier="app"><summary>${box(app.selector, app.app, ` <small>${fmt(app.count)}</small>`)}</summary>
            ${app.modules.map((module) => `<details data-tier="module"><summary>${box(module.selector, module.name || "No namespace", ` <small>${fmt(module.objects.length)}</small>`)}</summary>
              <div class="leaves">${module.objects.map((object) => `<div class="leaf" data-name="${esc(`${object.label} ${object.type}`.toLowerCase())}">${box(object.selector, object.label, ` <small>${esc(object.type)}</small>`, object.checked)}${object.id ? `<button class="mini procs" type="button" data-scope-procs="${esc(object.id)}" aria-expanded="false" title="Its procedures">▸</button>` : ""}</div>`).join("")}</div></details>`).join("")}</details>`).join("")}
          </details>
        </div>
        <footer><span data-scope-count aria-live="polite"></span><span class="spacer"></span><button class="btn" type="button" data-scope-act="all">Choose all</button><button class="btn" value="cancel">Cancel</button><button class="btn primary" value="apply">Apply</button></footer>
      </form>`;
  }
  /** The procedures of an object in the scope window: each opens the object at it. */
  const scopeProcedures = (object, members) => `<div class="members">${members.length ? members.map((member) => `<button class="item" type="button" data-scope-go="${esc(object)}" data-member="${esc(member.id)}"><small>${esc(member.type)}</small> ${esc(member.label)}</button>`).join("") : "<small>No procedure.</small>"}</div>`;
  /** How much of the tree is chosen: "1 of 2 namespaces · 15 of 16 objects chosen". */
  const scopeCount = ({ modules, chosenModules, objects, chosenObjects }) => `${fmt(chosenModules)} of ${plural(modules, "namespace")} · ${fmt(chosenObjects)} of ${plural(objects, "object")} chosen`;

  /**
   * The map as a list: a table of the same nodes, grouped like the map, sortable by column.
   * @param table S.table(...); lit: the rows a search or a story step lights up; selected: the index of the selected node
   */
  function list(scene, table, { lit, selected, folded = new Set() }) {
    const S = globalThis.BCA_SCENE;
    const { columns, groups, sort, descending, relations } = table;
    const head = `<thead><tr>${columns.map(({ key, title, number }) => `<th scope="col" class="${number ? "number" : ""}" aria-sort="${key === sort ? (descending ? "descending" : "ascending") : "none"}"><button data-sort="${key}" title="Sort by ${esc(title.toLowerCase())}">${esc(title)}</button></th>`).join("")}</tr></thead>`;
    const named = (index, text) => `${sym(scene.nodes[index].symbol, scene.nodes[index].color)}${esc(text)}`;
    const cell = (key, number, metric, cells) => (metric ? esc(S.cellText(key, cells[key])) : number ? (cells[key] ? fmt(cells[key]) : "") : esc(cells[key]));
    // A relation is a row of its own: both ends have their symbol, and the row selects where it starts.
    // In the matrix a row is an aspect, not a node: it has nothing to select, and a zero is a zero.
    const count = ({ aspect, cells }) => `<tr>${columns.map(({ key, number }) => (number ? `<td class="number${key !== "total" && cells[key] ? " has" : ""}">${fmt(cells[key])}</td>` : `<th scope="row">${esc(aspect)}</th>`)).join("")}</tr>`;
    const row = table.matrix ? count : ({ index, to, cells }) => `<tr data-row="${index}" tabindex="0" aria-selected="${index === selected}" class="${lit && !lit.has(index) && !(relations && lit.has(to)) ? "dim" : ""}">${columns.map(({ key, number, metric }) => (key === "name" || key === "from"
      ? `<th scope="row">${named(index, cells[key])}</th>`
      : key === "to" && relations ? `<td>${named(to, cells.to)}</td>`
      : `<td class="${number ? "number" : ""}${key === "findings" && cells.findings ? " has" : ""}">${cell(key, number, metric, cells)}</td>`)).join("")}</tr>`;
    // A group folds: its line stays with its name, its count, and its numbers.
    const body = groups.map(({ title, rows, metrics }) => {
      const shut = folded.has(title);
      const line = groups.length > 1 || title ? `<tr class="group"><th colspan="${columns.length}" scope="colgroup"><button data-fold="${esc(title)}" aria-expanded="${!shut}" title="${shut ? "Show" : "Fold"} this group">${esc(title || "No group")}</button> <small>${fmt(rows.length)}</small>${metrics ? `<span class="metrics">${esc(S.metricsText(metrics))}</span>` : ""}</th></tr>` : "";
      return `<tbody>${line}${shut && line ? "" : rows.map(row).join("")}</tbody>`;
    }).join("");
    return `<table>${head}${body}</table>`;
  }

  /**
   * The findings of the check as a table: what Check opens. A row opens the node, the place the source,
   * the rule its entry in Setup.
   * @param table BCA_SCENE.findingsTable(...)
   */
  function findings(table, { state }) {
    const choice = (value, title, count) => `<option value="${esc(value)}" ${value === state.rule || value === state.where ? "selected" : ""}>${esc(title)}${count === undefined ? "" : ` (${fmt(count)})`}</option>`;
    const filtered = Boolean(state.sev || state.rule || state.where || state.fresh);
    return `<div class="findings">
      <header><h2>Findings</h2><p data-part="count">${table.rows.length === table.total ? plural(table.total, "finding") : `${fmt(table.rows.length)} of ${plural(table.total, "finding")}`} of <code>bca check</code>.</p>
        <div class="segments tabs" role="tablist" aria-label="Severity">${table.tabs.map((tab) => `<button role="tab" data-find-sev="${tab.id}" aria-selected="${tab.id === state.sev}" class="${tab.id}">${esc(tab.title)} <small>${fmt(tab.count)}</small></button>`).join("")}</div>
        <div class="bar">
          <label class="field"><span>Rule</span><select data-find="rule"><option value="">Every rule</option>${table.areas.length ? `<optgroup label="About">${table.areas.map((area) => choice(area.id, area.title, area.count)).join("")}</optgroup>` : ""}<optgroup label="Rule">${table.rules.map((rule) => choice(rule.id, rule.title, rule.count)).join("")}</optgroup></select></label>
          <label class="field"><span>Scope</span><select data-find="where"><option value="">Everywhere</option>${table.scopes.map((scope) => choice(scope.id, scope.title)).join("")}</select></label>
          ${table.compared ? `<label class="switch" title="Only the findings that were not there in the compared state"><input type="checkbox" data-find="fresh" ${state.fresh ? "checked" : ""}> Only new</label>` : ""}
          ${filtered ? `<button class="btn" data-find-act="reset">Every finding</button>` : ""}
          <button class="btn" data-find-act="map" title="The findings as rings on the nodes">Show on the map</button>
        </div>
      </header>
      ${table.rows.length ? `<table><thead><tr><th scope="col">Severity</th><th scope="col">Rule</th><th scope="col">Finding</th><th scope="col">Place</th><th scope="col">Node</th></tr></thead><tbody>${table.rows.map((row) => `
        <tr data-finding="${row.index}" class="${esc(row.severity)}"><td class="severity"><b>${esc(row.severity)}</b>${row.fresh ? " <small>new</small>" : ""}</td>
          <td><button class="link" data-find-rule="${esc(row.rule)}" title="${esc(row.title)}: its entry in Setup"><code>${esc(row.rule)}</code></button></td>
          <td class="message">${esc(row.message)}${row.fix ? `<small>${esc(row.fix)}</small>` : ""}</td>
          <td>${row.file ? `<button class="link" data-find-place="${row.index}" title="Open the source"><code>${esc(row.file)}${row.line ? `:${row.line}` : ""}</code></button>` : ""}</td>
          <td>${row.node ? `<button class="link" data-find-node="${esc(row.node)}" title="Show the node on the map">${esc(row.label)}</button>` : ""}</td></tr>`).join("")}</tbody></table>`
    : `<p class="none"><b>${table.total ? "No finding here." : "No finding."}</b> ${table.total ? "Another tab, rule, or scope has them." : "The check has nothing to report."}</p>`}
    </div>`;
  }

  /**
   * Start: the dashboard of the project. Every tile names its source, and every number is a way to
   * the nodes or the findings behind it.
   * @param tiles what BCA_SCENE.dashboard gives: the tiles of `dashboard` in .bca.json with their facts
   */
  /** An empty or a broken state (scene.js `states`): what is the matter, and the next step as a button. */
  function card({ id, tone, title, text, how, actions = [], center }) {
    const data = (action) => ["key", "file", "line", "rule"].filter((name) => action[name] !== undefined).map((name) => ` data-${name}="${esc(action[name])}"`).join("");
    return `<section class="note${tone ? ` ${esc(tone)}` : ""}${center ? " center" : ""}" data-state="${esc(id)}">
      <div class="says"><b>${esc(title)}</b><p>${rich(text)}</p>${how ? `<details><summary>${esc(how.label)}</summary><p>${rich(how.text)}</p></details>` : ""}</div>
      ${actions.length ? `<div class="actions">${actions.map((action) => `<button class="btn${action.primary ? " primary" : ""}" data-state-act="${esc(action.act)}"${data(action)}>${esc(action.label)}</button>`).join("")}</div>` : ""}
      ${center || actions.some(({ act }) => act === "dismiss") ? "" : `<button class="close" data-state-act="dismiss" aria-label="Hide this note" title="Hide this note">×</button>`}
    </section>`;
  }
  const cards = (list = []) => list.map(card).join("");

  function start({ atlas, tiles, edit = false, custom, notes = [] }) {
    const { summary } = atlas;
    const S = globalThis.BCA_SCENE;
    const to = (go) => `data-go='${esc(JSON.stringify(go))}'`;
    // A number with what it counts: a button when something is behind it.
    const number = ({ count, title, go, id }, tone = "") => (go && count
      ? `<button class="num ${tone}" ${to(go)} data-number="${esc(id ?? title)}" title="Show ${esc(title)} on the map"><b>${fmt(count)}</b><span>${esc(title)}</span></button>`
      : `<span class="num none ${tone}" data-number="${esc(id ?? title)}"><b>${fmt(count)}</b><span>${esc(title)}</span></span>`);
    const way = ({ go, title, summary: text, nodes, relations, count }, unit) => `<button class="way" ${to(go)}><b>${esc(title)}</b><span>${nodes === undefined ? plural(count, unit) : `${plural(nodes, "node")}, ${plural(relations, "relation")}`}</span>${text ? `<small>${esc(text)}</small>` : ""}</button>`;
    const share = (part, whole) => (whole ? `${Math.round((part / whole) * 100)} %` : "");
    const bar = (parts, whole) => (whole ? `<div class="bar" aria-hidden="true">${parts.map(({ id, count }) => `<i class="${esc(id)}" style="flex:${count}"></i>`).join("")}</div>` : "");
    const body = {
      health: (tile) => `
        <p class="big">${tile.passed ? "Check passed" : "Check failed"}</p>
        <div class="nums">${tile.severities.map((severity) => number({ ...severity, title: plural(severity.count, severity.id).replace(/^[\d.,\s]+/u, "") }, severity.id)).join("")}</div>
        <ul class="areas">${tile.areas.map((area) => `<li class="${esc(area.worst || "good")}" data-area="${esc(area.id)}">${area.go
    ? `<button ${to(area.go)} title="Show the findings about ${esc(area.title.toLowerCase())}"><b>${esc(area.title)}</b><span>${plural(area.count, "finding")}, the worst ${area.worst === "info" ? "an info" : `${area.worst === "error" ? "an" : "a"} ${esc(area.worst)}`}</span></button>`
    : `<span><b>${esc(area.title)}</b><span>no finding</span></span>`}</li>`).join("")}</ul>
        <p>It fails on ${esc(tile.failOn)}.</p>
        <div class="actions"><button class="btn primary" ${to(tile.list)}>Open the findings</button><button class="btn" ${to(tile.go)}>Show on the map</button></div>`,
      todo: (tile) => (tile.rules.length ? `
        <ol class="todo">${tile.rules.slice(0, tile.size === "wide" ? 12 : 6).map((rule) => `<li class="${esc(rule.severity)}"><button ${to(rule.go)} data-number="${esc(rule.id)}" title="Show the findings of ${esc(rule.title)}"><b>${fmt(rule.count)}</b><span><code>${esc(rule.title)}</code>${rule.fix && rule.count === 1 ? `<small>${esc(rule.fix)}</small>` : ""}</span></button></li>`).join("")}</ol>
        ${tile.rules.length > (tile.size === "wide" ? 12 : 6) ? `<p>And ${plural(tile.rules.length - (tile.size === "wide" ? 12 : 6), "more rule")}.</p>` : ""}
        <h3>The findings</h3>
        <ol class="todo single">${tile.findings.slice(0, tile.size === "wide" ? 10 : 5).map((finding) => `<li class="${esc(finding.severity)}"><button ${to(finding.go)} data-finding="${finding.index}" title="Open this finding in the list"><b>${esc(finding.severity === "warning" ? "warn" : finding.severity)}</b><span>${esc(finding.message)}${finding.file ? `<small><code>${esc(finding.file)}${finding.line ? `:${finding.line}` : ""}</code></small>` : ""}</span></button></li>`).join("")}</ol>
        ${tile.findings.length > (tile.size === "wide" ? 10 : 5) ? `<p><button class="link" ${to(tile.list)}>All ${plural(tile.findings.length, "finding")}</button></p>` : ""}
        ${tile.story ? `<div class="actions"><button class="btn" ${to(tile.story)}>What to fix, step by step</button></div>` : ""}` : `<p class="big">Nothing to do</p><p>No rule of the check has a finding.</p>`),
      guides: (tile) => (tile.guides.count ? `
        <div class="nums">${number({ ...tile.guides, id: "guides", title: tile.guides.count === 1 ? "user guide" : "user guides" })}</div>
        <p>Of ${plural(tile.objects, "object")}, the guides reach ${share(tile.reach[0].count + tile.reach[1].count, tile.objects)}.</p>
        ${bar(tile.reach, tile.objects)}
        <div class="nums small">${tile.reach.map((entry) => number(entry, entry.id)).join("")}</div>
        ${tile.tests || tile.pages ? `<dl class="facts">${tile.tests ? `<dt>UI tests</dt><dd data-part="tests">${fmt(tile.tests.documented)} of ${fmt(tile.tests.total)} documented</dd>` : ""}${tile.pages ? `<dt>Pages</dt><dd data-part="pages">${tile.pages.go ? `<button class="link" ${to(tile.pages.go)}>${fmt(tile.pages.guided)} of ${fmt(tile.pages.total)} with a guide</button>` : `${fmt(tile.pages.guided)} of ${fmt(tile.pages.total)} with a guide`}${tile.pages.missing ? `, <button class="link" ${to(tile.pages.missing)}>${fmt(tile.pages.total - tile.pages.guided)} without</button>` : ""}</dd>` : ""}</dl>` : ""}
        ${tile.stories.map((story) => way(story, "step")).join("")}` : `<p class="big">No user guide yet</p><p>A guide is written from an AL UI test with documentation tags. <code>bca docs tag</code> drafts the tags of the tests that have none.</p>`),
      permissions: (tile) => (tile.sets.count || tile.needing ? `
        <div class="nums">${number({ ...tile.sets, id: "sets", title: tile.sets.count === 1 ? "permission set" : "permission sets" })}</div>
        <p>${tile.needing ? `Of ${plural(tile.needing, "object")} that need a permission, ${share(tile.classes[0].count, tile.needing)} are in a permission set.` : "No object needs a permission."}</p>
        ${bar(tile.classes, tile.needing)}
        <div class="nums small">${tile.classes.map((entry) => number(entry, entry.id)).join("")}</div>` : `<p class="big">No permission set</p><p>The source has no object a permission set could permit.</p>`),
      map: (tile) => `
        ${tile.filter ? `<p>Through the filter <b>${esc(tile.filter)}</b> of .bca.json.</p>` : ""}
        <div class="ways"><div><h3>By level</h3>${tile.levels.map((level) => way(level)).join("")}</div>
        <div><h3>By viewpoint</h3>${tile.viewpoints.map((viewpoint) => way(viewpoint)).join("")}</div>
        ${tile.filters.length || tile.stories.length ? `<div>${tile.stories.length ? `<h3>Stories</h3>${tile.stories.map((story) => way(story, "step")).join("")}` : ""}${tile.filters.length ? `<h3>Filters</h3>${tile.filters.map((filter) => way(filter)).join("")}` : ""}</div>` : ""}</div>`,
      metrics: (tile) => `
        <div class="nums">${tile.totals.map((total) => number({ ...total, title: total.count === 1 ? total.title.replace(/s$/u, "") : total.title })).join("")}</div>
        <div class="nums small">${tile.types.map((type) => number(type)).join("")}</div>`,
      hotspots: (tile) => (tile.spots.length ? `
        <p>What changes often and is used by many: a change there is likely, and it reaches far.</p>
        <table class="spots"><thead><tr><th>Object</th><th class="number">Commits</th><th class="number">Used by</th><th class="number">Hotspot</th></tr></thead><tbody>${tile.spots.map((spot) => `
          <tr><th scope="row"><button class="link" ${to(spot.go)} data-number="${esc(spot.id)}" title="Show what uses it">${esc(spot.title)}</button> <small>${esc(spot.type)}</small></th><td class="number">${fmt(spot.commits)}</td><td class="number">${fmt(spot.usedBy)}</td><td class="number"><b>${fmt(spot.count)}</b></td></tr>`).join("")}</tbody></table>
        ${tile.more ? `<p>And ${plural(tile.more, "more object")}.</p>` : ""}
        <div class="actions"><button class="btn" ${to(tile.go)}>Open as a list</button></div>`
        : `<p class="big">No hotspot</p><p>${tile.history ? "Nothing that changed is used by another object." : "The history of Git is not read: <code>sources.git</code> in .bca.json turns it on."}</p>`),
      sources: (tile) => `<dl class="facts">${tile.sources.map(([name, value]) => `<dt>${esc(name)}</dt><dd>${rich(value)}</dd>`).join("")}</dl><div class="actions"><button class="btn" ${to(tile.go)}>Open Setup</button></div>`,
      changes: (tile) => (tile.classes ? `
        <p>The working copy against <b>${esc(tile.against)}</b> (${esc(tile.commit)}).</p>
        <div class="nums">${tile.classes.map((entry) => number(entry, entry.id)).join("")}</div>
        ${tile.guides.length ? `<h3>${plural(tile.guides.length, "user guide")} to look at again</h3><div class="ways"><div>${tile.guides.slice(0, 8).map((guide) => `<button class="way" ${to(guide.go)}><b>${esc(guide.title)}</b></button>`).join("")}</div></div>${tile.guides.length > 8 ? `<p>And ${fmt(tile.guides.length - 8)} more.</p>` : ""}` : `<p>No user guide shows a page that changed.</p>`}
        <p data-part="findings">${plural(tile.findings.new, "finding")} new, ${fmt(tile.findings.fixed)} fixed${tile.relations ? `; ${plural(tile.relations, "relation")} new` : ""}.</p>
        ${tile.hot.length ? `<h3>Changes most often</h3><div class="nums small">${tile.hot.map((entry) => number(entry)).join("")}</div>` : ""}
        <div class="actions"><button class="btn" ${to(tile.go)}>Open the changes</button><button class="btn" data-menu="compare" aria-haspopup="true">What changed</button></div>`
        : `<p class="big">Nothing to compare with</p><p>Name a branch, tag, or commit: <code>--against main</code>, or <code>sources.git.against</code> in .bca.json.</p><div class="actions"><button class="btn" data-menu="compare" aria-haspopup="true">Compare</button></div>`)
    };
    const tone = (tile) => (tile.tile === "health" ? ` state ${tile.severities.find(({ count }) => count)?.id ?? ""}` : "");
    return `
      <header><h1>${esc(atlas.title)}</h1><p>${plural(summary.objects, "object")} in ${plural(summary.apps, "app")}, ${plural(summary.relations, "relation")}. Everything here is read from the AL source.</p>
        <button class="btn compare" data-menu="compare" aria-haspopup="true" aria-expanded="false" title="Compare the working copy with another state of Git"><span>Compare</span> <b>${esc(atlas.changes?.against ?? "Off")}</b></button>${edit && !custom ? `<button class="btn customize" data-custom="start" title="Choose, order, and size the tiles">Customize</button>` : ""}</header>
      ${notes.length ? `<div class="notes">${cards(notes)}</div>` : ""}
      ${custom ? `<section class="customize" data-custom-panel aria-label="Customize Start">
        <h2>Customize Start</h2><p>The tiles in their order. What is saved is <code>dashboard</code> in .bca.json; the change is shown before it is written.</p>
        <ol>${custom.map((entry, at) => `<li data-at="${at}"><b>${esc(S.TILES[entry.tile]?.title ?? entry.tile)}</b>
          <select data-custom-size aria-label="Size of ${esc(S.TILES[entry.tile]?.title ?? entry.tile)}"><option value="">Normal</option><option value="wide" ${entry.size === "wide" ? "selected" : ""}>Wide</option></select>
          ${entry.tile === "map" && Object.keys(atlas.filters ?? {}).length ? `<select data-custom-filter aria-label="Filter of the map tile"><option value="">No filter</option>${Object.keys(atlas.filters).map((name) => `<option ${name === entry.filter ? "selected" : ""}>${esc(name)}</option>`).join("")}</select>` : ""}
          <button class="btn" data-custom="up" ${at ? "" : "disabled"} title="Earlier" aria-label="Move ${esc(entry.tile)} earlier">↑</button><button class="btn" data-custom="down" ${at < custom.length - 1 ? "" : "disabled"} title="Later" aria-label="Move ${esc(entry.tile)} later">↓</button><button class="btn" data-custom="remove" title="Take this tile away" aria-label="Remove ${esc(entry.tile)}">Remove</button></li>`).join("")}</ol>
        ${Object.keys(S.TILES).some((tile) => !custom.some((entry) => entry.tile === tile)) ? `<label class="field"><span>Add a tile</span><select data-custom-add><option value="">Choose</option>${Object.entries(S.TILES).filter(([tile]) => !custom.some((entry) => entry.tile === tile)).map(([tile, { title }]) => `<option value="${esc(tile)}">${esc(title)}</option>`).join("")}</select></label>` : ""}
        <div class="actions"><button class="btn primary" data-custom="save">Save in .bca.json</button><button class="btn" data-custom="usual" title="Take dashboard out of .bca.json">The usual tiles</button><button class="btn" data-custom="cancel">Cancel</button></div>
      </section>` : ""}
      <div class="tiles">${tiles.map((tile) => `
        <section class="tile ${tile.size === "wide" ? "wide" : ""}${tone(tile)}" data-tile="${esc(tile.tile)}">
          <h2>${esc(tile.title)}</h2>${body[tile.tile](tile)}
          <small class="source">${rich(tile.source)}</small>
        </section>`).join("")}
      </div>`;
  }

  /**
   * Setup: what BC Atlas reads, every rule of the check with its definition, severity, and threshold,
   * and what the words of the map mean. With `edit` (VS Code) the settings are controls that write .bca.json.
   */
  function setup({ atlas, live, edit }) {
    const titled = (name) => name.replace(/([a-z])([A-Z])/gu, "$1 $2");
    const counted = (items, key) => {
      const counts = new Map();
      for (const item of items) for (const name of [].concat(key(item))) counts.set(name, (counts.get(name) ?? 0) + 1);
      return counts;
    };
    const to = (go) => `data-go='${esc(JSON.stringify(go))}'`;
    const MAP = { area: "map", level: "objects", viewpoint: "layered" };
    // A metric is named as the glossary names it or as people write it: propagationCost is propagation.
    const norm = (name) => String(name).toLowerCase().replace(/[\s_-]+/gu, "").replace(/^propagationcost$/u, "propagation");
    const important = new Set((atlas.important ?? []).map(norm));
    const unimportant = new Set((atlas.unimportant ?? []).map(norm));
    const marked = (...names) => (names.some((name) => important.has(norm(name))) ? ' class="important" title="Counts in this project (important in .bca.json)"'
      : names.some((name) => unimportant.has(norm(name))) ? ' class="unimportant" title="Does not count in this project (important: false in .bca.json): not on Start, no status, no finding"' : "");
    const setting = (path) => esc(JSON.stringify(path));
    // A switch per term: it counts here, it does not, or .bca.json says nothing about it.
    const counts = (...names) => {
      if (!edit) return "";
      const written = [...(atlas.important ?? []), ...(atlas.unimportant ?? [])].find((name) => names.some((own) => norm(own) === norm(name))) ?? names[0];
      const now = names.some((name) => important.has(norm(name))) ? "true" : names.some((name) => unimportant.has(norm(name))) ? "false" : "";
      return ` <select class="counts" data-setting='${setting(["important", written])}' data-kind="tri" aria-label="Whether ${esc(names[0])} counts in this project">${[["", "as it is"], ["true", "counts"], ["false", "does not count"]].map(([value, label]) => `<option value="${value}" ${value === now ? "selected" : ""}>${label}</option>`).join("")}</select>`;
    };
    // How an AL type and a relation look, and whether they show (`elements` and `relationships` of .bca.json).
    const looks = atlas.looks ?? { symbols: [], elements: {}, types: {}, relationships: {}, relations: {} };
    const onOff = (path, on, label, title) => (edit
      ? `<label class="switch" title="${esc(title)}"><input type="checkbox" data-setting='${setting(path)}' data-kind="bool" data-default="true" ${on ? "checked" : ""}> ${label}</label>`
      : on ? "" : ` <small class="out">${label === "shown" ? "left out" : `no ${label}`}</small>`);
    const typeLook = (element, type) => {
      const look = looks.types[type];
      if (!edit || !look?.al) return "";
      const path = ["elements", element, "al", type];
      return `<span class="look">${onOff([...path, "show"], look.show, "shown", "Whether this AL type is on the map")}
        <input type="color" value="${esc(look.color)}" data-setting='${setting([...path, "color"])}' data-kind="color" data-default='${esc(JSON.stringify(look.was.color.toUpperCase()))}' aria-label="Color of ${esc(type)}">
        <select data-setting='${setting([...path, "symbol"])}' data-default='${esc(JSON.stringify(look.was.symbol))}' aria-label="Symbol of ${esc(type)}">${looks.symbols.map((symbol) => `<option ${symbol === look.symbol ? "selected" : ""}>${symbol}</option>`).join("")}</select></span>`;
    };
    const relationLook = (relationship, kind) => {
      const look = looks.relations[kind];
      if (!edit || !look) return "";
      const path = ["relationships", relationship, "al", kind];
      return `<span class="look">${onOff([...path, "show"], look.show, "shown", "Whether this relation is on the map")}
        <input type="color" value="${esc(look.color)}" data-setting='${setting([...path, "color"])}' data-kind="color" data-default='${esc(JSON.stringify(look.was.color.toUpperCase()))}' aria-label="Color of ${esc(kind)}">
        <label class="switch" title="A dashed line"><input type="checkbox" data-setting='${setting([...path, "dash"])}' data-kind="bool" data-default='${JSON.stringify(look.was.dash)}' ${look.dash ? "checked" : ""}> dashed</label></span>`;
    };
    const { failOn, rules } = atlas.check;

    // The check: what it fails on, and every rule.
    const level = (rule) => (edit
      ? `<select data-setting='${setting(rule.setting)}'${rule.default && rule.default !== "found" ? ` data-default='${esc(JSON.stringify(rule.default))}'` : ""} aria-label="Severity of ${esc(rule.id)}">${[...(rule.default === "found" && !["error", "warning", "info", "off"].includes(rule.severity) ? [["found", "as found"]] : []), ["error", "error"], ["warning", "warning"], ["info", "info"], ["off", "off"]].map(([value, label]) => `<option value="${value}" ${value === rule.severity ? "selected" : ""}>${label}</option>`).join("")}</select>`
      : `<span class="level ${esc(rule.severity)}">${rule.severity === "found" ? "as found" : esc(rule.severity)}</span>`);
    const limit = (rule) => (!rule.threshold ? "" : edit
      ? `<label class="limit">more than <input type="number" min="1" step="1" value="${rule.threshold.value}" data-setting='${setting(rule.threshold.setting)}' data-number${rule.threshold.default ? ` data-default="${rule.threshold.default}"` : ""} aria-label="Limit of ${esc(rule.id)}"> ${esc(rule.threshold.unit)}</label>`
      : `<span class="limit">more than <b>${fmt(rule.threshold.value)}</b> ${esc(rule.threshold.unit)}</span>`);
    const findings = (rule) => (rule.findings
      ? `<button class="link" ${to({ ...MAP, status: "health", state: rule.id })} title="Show the nodes on the map">${fmt(rule.findings)}</button>`
      : rule.severity === "off" ? "" : "0");
    const check = `
      <section class="tile wide" data-tile="check"><h2>Check</h2>
        <p>The rules of <code>bca check</code>. The check fails on ${edit
    ? `<select data-setting='${setting(["check", "failOn"])}' data-default='"error"' aria-label="The check fails on">${["error", "warning", "info", "never"].map((value) => `<option ${value === failOn ? "selected" : ""}>${value}</option>`).join("")}</select>`
    : `<b>${esc(failOn)}</b>`}${failOn === "never" ? "" : " and above"}. ${edit ? "A change is shown before it is written to <code>.bca.json</code>." : "The <code>check</code> section of <code>.bca.json</code> sets them."}</p>
        <table class="rules"><thead><tr><th>Rule</th><th>What it finds</th><th>Severity</th><th class="number">Findings</th></tr></thead><tbody>${rules.map((rule) => `
          <tr data-rule="${esc(rule.id)}" class="${rule.severity === "off" ? "off" : ""}"><th scope="row"><b>${esc(rule.title)}</b><code>${esc(rule.id)}</code></th>
            <td>${rich(rule.definition)}${rule.threshold ? `<br>${limit(rule)}` : ""}${rule.needs ? `<br><small>Needs ${rich(`\`${rule.needs}\``)} in .bca.json.</small>` : ""}</td>
            <td>${level(rule)}</td><td class="number">${findings(rule)}</td></tr>`).join("")}</tbody></table>
        <small class="source">From <code>check</code> in .bca.json; what is not set there has its default</small>
      </section>`;

    // The glossary: every word of the map with what it means.
    const words = (title, text, items, id) => `<section class="tile wide" data-tile="${id}"><h2>${title}</h2><p>${text}</p><dl class="facts">${items.map(({ id: key, title: name, summary: about }) => `<dt${marked(key, name)}>${esc(name)}${counts(key, name)}</dt><dd>${esc(about)}</dd>`).join("")}</dl></section>`;
    const nodes = counted(atlas.nodes, (node) => node.element);
    const types = new Map();
    for (const node of atlas.nodes) {
      const type = node.kind === "object" ? node.type : node.kind;
      const entry = types.get(type) ?? types.set(type, { element: node.element, count: 0 }).get(type);
      entry.count++;
    }
    // What .bca.json leaves out is listed too: here it can be shown again.
    for (const [type, look] of Object.entries(looks.types)) if (!types.has(type) && !look.member) types.set(type, { element: look.element, count: look.count });
    const elements = Object.entries(atlas.glossary.elements).map(([name, definition]) => {
      const [layer, aspect] = atlas.glossary.places?.[name] ?? [atlas.nodes.find((node) => node.element === name)?.layer, atlas.nodes.find((node) => node.element === name)?.aspect];
      const own = [...types].filter(([, entry]) => entry.element === name).sort((a, b) => b[1].count - a[1].count);
      const shown = looks.elements[name]?.show !== false;
      return `<tr data-element="${esc(name)}" class="${shown ? "" : "off"}"><th scope="row"${marked(name, titled(name))}>${esc(titled(name))}<small>${esc(layer)}, ${esc(aspect)}</small>${onOff(["elements", name, "show"], shown, "shown", "Whether this element is on the map")}${counts(name)}</th><td>${esc(definition)}
        <dl class="in-al">${own.map(([type, entry]) => `<dt class="${looks.types[type]?.show === false ? "off" : ""}">${sym(looks.types[type]?.symbol ?? "circle", looks.types[type]?.color ?? "currentColor")} <button class="link" ${to({ ...MAP, only: type })} title="Show on the map">${esc(type)}</button> <small>${fmt(entry.count)}</small>${edit ? "" : looks.types[type]?.show === false ? ' <small class="out">left out</small>' : ""}${typeLook(name, type)}</dt><dd>${esc(atlas.glossary.types[type] ?? "")}</dd>`).join("")}</dl></td>
        <td class="number"><button class="link" ${to({ ...MAP, only: name })} title="Show on the map">${fmt(nodes.get(name) ?? 0)}</button></td></tr>`;
    });
    const kinds = new Map();
    for (const relation of atlas.relations) (kinds.get(relation.relationship) ?? kinds.set(relation.relationship, []).get(relation.relationship)).push(relation);
    // The relations .bca.json leaves out are listed too.
    for (const [kind, look] of Object.entries(looks.relations)) if (!look.show) (kinds.get(look.relationship) ?? kinds.set(look.relationship, []).get(look.relationship)).push({ kind, color: look.color, dash: look.dash, out: true });
    const relationships = Object.entries(atlas.glossary.relationships).map(([name, definition]) => {
      const look = looks.relationships[name] ?? { show: true, dependency: true };
      return `<tr data-relationship="${esc(name)}" class="${look.show ? "" : "off"}"><th scope="row"${marked(name)}>${esc(name)}${onOff(["relationships", name, "show"], look.show, "shown", "Whether this relationship is on the map")}${onOff(["relationships", name, "dependency"], look.dependency, "dependency", "Whether it counts as a dependency: for cycles, fan-in, and fan-out of the check")}${counts(name)}</th><td>${esc(definition)}
        <dl class="in-al">${(kinds.get(name) ?? []).map((relation) => `<dt class="${relation.out ? "off" : ""}"><i class="line ${relation.dash ? "dash" : ""}" style="color:${esc(relation.color)}"></i>${esc(relation.kind)}${relation.access ? ` <small>${esc(relation.access)}</small>` : ""}${relation.reversed ? " <small>reversed</small>" : ""}${!edit && relation.out ? ' <small class="out">left out</small>' : ""}${relationLook(name, relation.kind)}</dt><dd>${esc(atlas.glossary.relations[relation.kind] ?? "")}</dd>`).join("")}</dl></td></tr>`;
    });

    return `
      <header><h1>Setup</h1><div class="sift"><input type="search" id="setup-search" placeholder="Search Setup" aria-label="Search Setup"><label class="switch" title="Only the terms .bca.json marks as important"><input type="checkbox" id="setup-counts"> Only what counts</label></div><p>What BC Atlas reads for ${esc(atlas.title)}, what the check asks for, and what the words of the map mean. ${edit ? "Every setting of the project is in <code>.bca.json</code>; a change here is shown first and then written there." : live ? "Every setting of the project is in <code>.bca.json</code>." : "Every setting of the project is in <code>.bca.json</code>; this page shows them and changes nothing."}</p></header>
      <div class="tiles">
        <section class="tile wide" data-tile="sources"><h2>Read from</h2><dl class="facts">${atlas.sources.map(([name, value]) => `<dt>${esc(name)}</dt><dd>${rich(value)}</dd>`).join("")}</dl></section>
        ${check}
        ${words("Levels", "How close the map is.", atlas.levels, "levels")}
        ${words("Viewpoints", "Which elements and relationships show, by the name of the ArchiMate viewpoint.", atlas.viewpoints, "viewpoints")}
        ${words("Statuses", "What the colors say, on every level and in every viewpoint.", atlas.statuses, "statuses")}
        ${words("Metrics", "The numbers of a node: its size on the map, and the columns of the list.", atlas.glossary.metrics, "metrics")}
        <section class="tile wide" data-tile="elements"><h2>Elements</h2><p>Every node is an ArchiMate element. What AL knows more exactly, such as table or codeunit, is a fact of the node${edit ? ", and has its color and its symbol here" : ""}.</p>
          <table class="glossary"><thead><tr><th>Element</th><th>What it is, and what it is in AL</th><th class="number">Nodes</th></tr></thead><tbody>${elements.join("")}</tbody></table>
          <small class="source">Elements of the ArchiMate specification; the mapping is docs/archimate.md</small></section>
        <section class="tile wide" data-tile="relationships"><h2>Relationships</h2><p>Every relation is an ArchiMate relationship; its kind in AL stays next to it. Reversed: BC Atlas draws "A uses B", ArchiMate says "B serves A".</p>
          <table class="glossary"><thead><tr><th>Relationship</th><th>What it says, and what it is in AL</th></tr></thead><tbody>${relationships.join("")}</tbody></table>
          <small class="source">Relationships of the ArchiMate specification; the mapping is docs/archimate.md</small></section>
      </div>`;
  }

  /** A change of .bca.json before it is written: the lines that go and the lines that come. */
  function change({ file, lines }) {
    return `
      <form method="dialog">
        <header><h2>Change ${esc(file)}</h2><p>${lines.length ? `${plural(lines.length, "line")} of the file ${lines.length === 1 ? "changes" : "change"}. Nothing else is touched.` : "The file already says this."}</p></header>
        <div class="diff">${lines.map(({ line, before, after }) => `${before === undefined ? "" : `<div class="old"><span>${line}</span><code>- ${esc(before)}</code></div>`}${after === undefined ? "" : `<div class="new"><span>${line}</span><code>+ ${esc(after)}</code></div>`}`).join("")}</div>
        <footer><span class="spacer"></span><button class="btn" value="cancel">Cancel</button>${lines.length ? '<button class="btn primary" value="write">Write</button>' : ""}</footer>
      </form>`;
  }

  globalThis.BCA_PANELS = { esc, sym, fmt, plural, rich, SIZES, shows, inspector, storyBar, list, findings, chips, card, cards, scopeProcedures, scopeCount, words, scope, change, menus, start, setup };
})();
