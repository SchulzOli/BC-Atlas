// BC Atlas: one page with three areas: Start, Map and Setup. On the map
// three switches choose what shows: the level (how close), the viewpoint
// (which elements and relationships) and the status (what the colors say);
// then the form (2D, diagram, 3D) and what stands out (a search, the
// findings, a story). In VS Code the extension
// answers the view's requests (LIVE); an exported file reads the same atlas
// from an embedded snapshot. The whole state of the view is in the address,
// so any picture can be linked to and opened again.
(async () => {
  "use strict";

  const BOOT = window.BCA_APP ?? { mode: "static" };
  // Where the view runs, and what answers its requests (host.js).
  const { MCP, LIVE, vscode, inflate, call, toast, message, download, fileName } = BCA_HOST.connect(BOOT);
  // Setup writes .bca.json in VS Code only; the MCP app and an exported file show the same, read only.
  const EDIT = LIVE && !MCP;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  // The markup of the panels and menus (panels.js).
  const P = BCA_PANELS;
  const { esc, fmt, plural } = P;

  // What shows and how it reads as text is shared with the terminal (scene.js).
  const S = BCA_SCENE;
  const { KIND_NAMES } = S;

  // ------------------------------------------------------------------ data
  const SNAPSHOT = LIVE ? undefined : JSON.parse(await inflate(window.BCA_SNAPSHOT_GZIP));

  let atlas;
  let found;
  // Git: the states the map can be compared with (where something answers), and the status of before a comparison.
  let states;
  let statusBefore;
  let position = new Map();
  let findingsOf = new Map();
  const insides = new Map();
  /** Reads the atlas, and what follows from it: where each node is, and its findings. */
  async function load() {
    const first = !atlas;
    atlas = LIVE ? await call("atlas") : SNAPSHOT.atlas;
    found = S.index(atlas);
    // The address is read with what the project opens with; a change of that later leaves the view where it is.
    DEFAULTS = S.defaultsOf(atlas);
    if (first) state = readState();
    ({ position, findingsOf } = found);
    insides.clear();
  }
  /** One object from the inside (src/app/atlas.js), or nothing when it is not part of an export. */
  async function inside(id) {
    if (!insides.has(id)) {
      insides.set(id, LIVE ? await call("inside", { id }).catch(() => undefined) : SNAPSHOT.inside?.[id]);
    }
    return insides.get(id);
  }
  // ----------------------------------------------------------------- state
  // The whole view, as it is in the address: #level=objects&viewpoint=information&form=diagram&sel=...
  // What the switches stand on before anything is chosen: `map` of .bca.json sets it for a project.
  let DEFAULTS = S.DEFAULTS;
  function readState() {
    // An exported file opens where it was exported to start (bca export --open), unless its address names a view.
    const hash = location.hash.replace(/^#\/?/u, "") || (BOOT.start ?? "");
    // Links of earlier versions to one object.
    if (hash.startsWith("object/")) return { ...DEFAULTS, sel: decodeURIComponent(hash.slice(7).split("?")[0]) };
    const params = new URLSearchParams(hash.includes("=") ? hash : "");
    return { ...DEFAULTS, ...Object.fromEntries([...params].filter(([key]) => key in DEFAULTS)) };
  }
  let state = readState();
  const stateHash = (from = state) => S.stateHash(from, DEFAULTS);
  // Where the view is: a step to another place is one the Back key takes back; anything else changes the place it is at.
  const placeOf = (from) => (from.story ? `story\n${from.story}` : [from.area, from.level, from.viewpoint, from.inside, from.focus].join("\n"));
  let place;
  function remember() {
    const hash = stateHash();
    if (hash === (location.hash || "#")) return;
    const moved = place !== undefined && placeOf(state) !== place;
    place = placeOf(state);
    // An embedded page may not be allowed to change its address; the view works without.
    try { history[moved ? "pushState" : "replaceState"](null, "", hash); } catch { /* optional */ }
    if (LIVE) vscode.postMessage({ type: "state", area: state.area, view: said(), story: state.story });
  }
  /** What the page shows, in words: for the host, which tells the model of a chat. */
  function said() {
    if (state.area !== "map") return `the area ${state.area === "setup" ? "Setup" : "Start"}`;
    const shows = S.viewOf(atlas, state, S.levelOf(atlas, found, state));
    return [`the level ${shows.level.title}`, `the viewpoint ${shows.viewpoint.title}`, shows.status ? `the status ${shows.status.title}` : ""].filter(Boolean).join(", ");
  }
  /** Changes the view and draws it. */
  function set(change) {
    Object.assign(state, change);
    remember();
    return render();
  }
  const list = (value) => new Set(value ? value.split("|") : []);
  const toggled = (value, key) => {
    const items = list(value);
    if (items.has(key)) items.delete(key);
    else items.add(key);
    return [...items].join("|");
  };

  // ----------------------------------------------------------------- scene
  const storyOf = (id) => atlas.stories.find((story) => story.id === id);

  /** The part of the atlas the state asks for (scene.js); an object that is opened is read first. */
  async function sceneFor() {
    const inner = state.inside && position.has(state.inside) ? atlas.nodes[position.get(state.inside)] : undefined;
    const within = inner?.kind === "object" ? await inside(state.inside) : undefined;
    // A large export leaves out what is inside each object: then the view shows what is next to it.
    if (inner?.kind === "object" && !within) Object.assign(state, { inside: "", focus: inner.id });
    // Never more nodes than map.maxNodes: above it a group stands for its nodes.
    return S.scene(atlas, found, state, within, { max: state.all ? 0 : true });
  }

  // ----------------------------------------------------------------- graph
  let scene;
  let flags;
  let graph;
  let applied = {};
  let rendering = Promise.resolve();
  let told = false;

  function render() {
    rendering = rendering.then(draw).catch((error) => {
      message(`<b>BC Atlas could not show this.</b><span>${esc(error.message)}</span>`);
    });
    return rendering;
  }

  async function draw() {
    if (!atlas) return;
    if (!["start", "map", "setup"].includes(state.area)) state.area = "map";
    // A story is told on the map, and decides what each step looks at.
    const story = storyOf(state.story);
    const step = story?.steps[Math.min(Number(state.step) || 0, story.steps.length - 1)];
    if (state.story && !story) state.story = "";
    if (step) Object.assign(state, { area: "map", ...S.viewState(step.view), inside: "", focus: "" });
    if (!atlas.levels.some(({ id }) => id === state.level)) state.level = atlas.levels[0].id;
    if (!atlas.viewpoints.some(({ id }) => id === state.viewpoint)) state.viewpoint = atlas.viewpoints[0].id;
    if (!atlas.statuses.some(({ id }) => id === state.status)) state.status = "";
    areas();
    if (state.area !== "map") {
      toolbar();
      remember();
      place = placeOf(state);
      return;
    }

    const next = await sceneFor();
    // The card of the selected node floats on the right: the picture fits next to it.
    const room = roomFor(next);
    // The form the state names, else the one its level reads best in.
    // A list is a table over the same scene; the graph behind it keeps its form.
    const listed = S.formOf(atlas, state) === "list";
    const form = listed ? applied.form ?? S.formOf(atlas, { ...state, form: "" }) : S.formOf(atlas, state);
    const moved = !graph || next.key !== applied.key || applied.form !== form;
    if (!graph || next.key !== applied.key) {
      // What stays in the picture stays where it is; the rest comes and goes around it.
      const before = graph?.snapshot();
      graph?.destroy();
      scene = next;
      graph = BCA_GRAPH.create($("#graph"), scene, {
        mode: form,
        from: before,
        room,
        onInfo: ({ selected }) => {
          const id = selected >= 0 ? scene.entries[selected].node.id : "";
          if (id === state.sel) return;
          state.sel = id;
          remember();
          inspector();
          // In the overview what is selected lights its way through the columns, and the picture
          // makes room for the card: a moment later, so that a double click still lands.
          if (scene.flow && !state.story && !state.q.trim()) {
            graph.highlight(S.highlight(atlas, scene, state));
            const mine = scene;
            clearTimeout(roomTimer);
            roomTimer = setTimeout(() => { if (scene === mine) graph.room(roomFor(scene), { follow: true }); }, 480);
          }
        },
        onOpen: (index) => open(scene.entries[index]),
        // A right click makes a node the focus: it and what is next to it.
        onFocus: (index) => focusOn(scene.entries[index].node.id),
        onZoom: (percent) => { $("#zoom-level").textContent = `${percent}%`; }
      });
      applied = { key: next.key, form };
    } else {
      scene = { ...next, nodes: scene.nodes };
      const colors = next.nodes.map(({ color }) => color);
      if (colors.join() !== applied.colors) graph.colors(colors);
    }
    applied.colors = scene.nodes.map(({ color }) => color).join();
    if (applied.form !== form) {
      graph.mode(form);
      applied.form = form;
    }

    // What shows: classes and kinds of relation switched off.
    flags = S.shown(scene, state, atlas);
    const showKey = `${state.hide}\n${state.off}`;
    if (applied.show !== showKey) {
      if (applied.show !== undefined || state.hide || state.off) graph.show(flags.nodes, flags.kinds.length ? flags.kinds : new Uint8Array(1).fill(1));
      applied.show = showKey;
    }
    graph.room(room, { follow: moved });
    graph.size(S.sizeValues(scene, found, state.size, flags.degree));
    // The groups as areas with their numbers, tinted by a metric; and the lines as thick as their places in the code.
    graph.groups(S.groupFacts(scene, found, state, flags));
    graph.widths(S.lineWidths(scene, state));
    // Check: a ring in the color of the worst finding on a node. Else a ring as wide as a metric says.
    const worst = S.checks(state) ? S.rings(scene, found) : undefined;
    const measured = S.ringValues(scene, found, state, flags.degree);
    graph.rings(worst && measured ? worst.map((ring, index) => ring ?? measured[index]) : worst ?? measured);
    // Compared with another state: a relation that is new stands out.
    graph.marks(S.marks(atlas, scene));

    // What stands out: the step of a story, else what the search finds.
    const query = state.q.trim();
    const lit = S.highlight(atlas, scene, state);
    graph.highlight(lit);
    $(".search").classList.toggle("none", Boolean(query) && !step && !lit?.size);

    const selected = state.sel && scene.place.has(state.sel) ? scene.place.get(state.sel) : -1;
    if (graph.selected() !== selected) graph.select(selected);
    const focusKey = `${applied.key}\n${state.story}\n${state.step}`;
    if (step && applied.focus !== focusKey) {
      if (lit?.size) graph.center([...lit], { animate: told });
      else graph.fit();
      told = true;
    }
    if (!step) told = false;
    applied.focus = focusKey;

    listing(listed, lit);
    notes();
    toolbar();
    chips();
    shows();
    inspector();
    storyBar(story, step);
    remember();
    place = placeOf(state);
  }

  /** The list: the same nodes as a table, in place of the graph. */
  function listing(listed, lit) {
    const element = $("#list");
    // Check opens the findings as a table, in place of the map.
    const finds = state.check === "list";
    $("#stage").dataset.form = finds ? "findings" : listed ? "list" : "graph";
    element.hidden = !listed && !finds;
    $("#graph").style.visibility = listed || finds ? "hidden" : "";
    if (finds) {
      const top = element.dataset.shown === "findings" ? element.scrollTop : 0;
      element.innerHTML = P.findings(S.findingsTable(atlas, found, state), { state });
      element.scrollTop = top;
      element.dataset.shown = "findings";
      // The finding Start led to is in sight.
      if (state.sel) element.querySelector(`[data-find-node="${CSS.escape(state.sel)}"]`)?.closest("tr")?.classList.add("lit");
      return;
    }
    if (!listed) {
      element.innerHTML = "";
      return;
    }
    const selected = state.sel && scene.place.has(state.sel) ? scene.place.get(state.sel) : -1;
    const top = element.scrollTop;
    // A named filter brings its sorting, its columns, and its rows along.
    const now = S.effective(atlas, found, state);
    element.innerHTML = P.list(scene, S.table(found, scene, flags, now.sort, { atlas, cols: now.cols, rows: now.rows }), { lit, selected, folded });
    element.scrollTop = top;
    // The selection comes along from the graph: it is in sight.
    const row = selected >= 0 && element.dataset.shown !== `${scene.key}\n${state.sel}` ? element.querySelector(`[data-row="${selected}"]`) : undefined;
    row?.scrollIntoView({ block: "center" });
    element.dataset.shown = `${scene.key}\n${state.sel}`;
  }
  /** The table of the findings: a tab, a node, a place in the source, a rule of Setup. */
  function findingClick(event) {
    const on = (name) => event.target.closest(`[data-${name}]`);
    if (on("find-sev")) return set({ sev: on("find-sev").dataset.findSev });
    const act = on("find-act")?.dataset.findAct;
    if (act === "reset") return set({ sev: "", rule: "", where: "", fresh: "" });
    // On the map the findings are rings on the nodes.
    if (act === "map") return set({ check: "1", level: "objects", viewpoint: "layered", inside: "", form: state.form === "list" ? "" : state.form });
    if (on("find-rule")) {
      const rule = on("find-rule").dataset.findRule;
      return set({ area: "setup" }).then(() => {
        const entry = $(`#setup [data-rule="${CSS.escape(rule)}"]`);
        entry?.scrollIntoView({ block: "center" });
        entry?.classList.add("lit");
      });
    }
    if (on("find-place")) {
      const finding = atlas.findings[Number(on("find-place").dataset.findPlace)];
      const node = finding.nodes.map((at) => atlas.nodes[at]).find(({ kind }) => kind !== "rule");
      return source(finding.file ? { file: finding.file, line: finding.line, url: node?.file === finding.file ? node.url : undefined } : node);
    }
    if (on("find-node")) {
      const id = on("find-node").dataset.findNode;
      const node = atlas.nodes[position.get(id)];
      const level = node.kind === "app" ? "apps" : node.kind === "module" ? "modules" : "objects";
      return set({ check: "1", level, viewpoint: "layered", inside: "", focus: "", filter: "", in: "", only: "", state: "", form: state.form === "list" ? "" : state.form, sel: id })
        .then(() => { if (scene.place.has(id)) graph.center([scene.place.get(id)]); });
    }
    return undefined;
  }
  $("#list").addEventListener("change", (event) => {
    const field = event.target.dataset.find;
    if (state.check !== "list" || !field) return;
    set({ [field]: event.target.type === "checkbox" ? (event.target.checked ? "1" : "") : event.target.value });
  });
  // The groups that are folded, by name: for this page, not for the address.
  const folded = new Set();
  $("#list").addEventListener("click", (event) => {
    if (state.check === "list") return findingClick(event);
    const fold = event.target.closest("[data-fold]");
    if (fold) {
      const name = fold.dataset.fold;
      if (!folded.delete(name)) folded.add(name);
      return render().then(() => $$("#list [data-fold]").find((button) => button.dataset.fold === name)?.focus());
    }
    const sort = event.target.closest("[data-sort]")?.dataset.sort;
    // A click on the column that sorts turns it round.
    const sorted = S.effective(atlas, found, state).sort;
    if (sort) return set({ sort: sorted === sort ? `-${sort}` : sort });
    const row = event.target.closest("[data-row]");
    if (row) set({ sel: scene.entries[Number(row.dataset.row)].node.id });
    return undefined;
  });
  $("#list").addEventListener("dblclick", (event) => {
    const row = event.target.closest("[data-row]");
    if (row) open(scene.entries[Number(row.dataset.row)]);
  });
  $("#list").addEventListener("keydown", (event) => {
    const row = event.target.closest("[data-row]");
    if (!row) return;
    if (event.key === "Enter" && state.sel === scene.entries[Number(row.dataset.row)].node.id) open(scene.entries[Number(row.dataset.row)]);
    else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const at = row.dataset.row;
      set({ sel: scene.entries[Number(at)].node.id }).then(() => $(`#list [data-row="${at}"]`)?.focus());
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const rows = $$("#list [data-row]");
      rows[rows.indexOf(row) + (event.key === "ArrowDown" ? 1 : -1)]?.focus();
    }
  });

  /** What floats on the stage: the card of the selected node, on the right. */
  let roomTimer;
  function roomFor(view) {
    const stage = $("#stage").clientWidth;
    return { right: state.sel && view.place.has(state.sel) && stage > 680 ? Math.min(340, stage - 24) + 24 : 0 };
  }

  /** A double click goes into a node: a member to its source, anything else to what it is made of or stands next to. */
  function open({ node }) {
    if (node.kind === "member") return source(node);
    const change = S.into(atlas, node, state);
    return change ? set(change) : undefined;
  }
  /** One step up the trail: out of what was gone into, back to the level. */
  function up() {
    const crumbs = S.trail(atlas, found, state);
    if (crumbs.length < 2) return false;
    set(crumbs[crumbs.length - 2].change);
    return true;
  }
  /** The level the map is on now: the one chosen, or the one that was gone into. */
  const levelNow = () => S.levelOf(atlas, found, state);
  /** The own object that is selected or opened: what the level of the procedures shows the inside of. */
  function openable() {
    const id = [state.inside, state.sel].find((candidate) => {
      const node = candidate && position.has(candidate) ? atlas.nodes[position.get(candidate)] : undefined;
      return node?.kind === "object" && !node.external && (LIVE || Boolean(SNAPSHOT.inside?.[node.id]));
    });
    return id ?? "";
  }
  /** Another level: closer or further away. The procedures are those of one object. */
  function toLevel(id) {
    if (id === "procedures") {
      const object = openable();
      if (!object) return toast("Select an object first: the procedures are those of one object.");
      return set({ level: "objects", inside: object, focus: "", sel: object, story: "" });
    }
    return set({ level: id, inside: "", focus: "", story: "", hide: "", off: "", group: "" });
  }
  /** The level before or after this one. */
  function turn(by) {
    const ids = atlas.levels.map(({ id }) => id).filter((id) => id !== "procedures" || openable());
    const next = ids[ids.indexOf(levelNow()) + by];
    return next ? toLevel(next) : undefined;
  }

  // ----------------------------------------------------------------- areas
  /** Start, Map or Setup: one shows, the others wait. */
  function areas() {
    $("#app").dataset.area = state.area;
    for (const button of $$("#areas button")) button.setAttribute("aria-current", String(button.dataset.area === state.area));
    $("#stage").hidden = state.area !== "map";
    for (const id of ["start", "setup"]) {
      const page = $(`#${id}`);
      page.hidden = state.area !== id;
      if (page.hidden) continue;
      closeMenu();
      const html = id === "start" ? P.start({ atlas, tiles: dashboard(), edit: EDIT, custom, notes: statesOf("start") }) : P.setup({ atlas, live: LIVE, edit: EDIT });
      if (page.dataset.of !== html.length + atlas.title) page.innerHTML = html;
      page.dataset.of = html.length + atlas.title;
      if (id === "setup") sift();
    }
  }
  /** The tiles of Start with their numbers: counted once for an atlas. */
  let tiles;
  // Customize: the tiles as they are being chosen, ordered, and sized, until they are written or left.
  let custom;
  const dashboard = () => (custom ? S.dashboard({ ...atlas, dashboard: custom }, found) : (tiles ??= S.dashboard(atlas, found)));
  const startAgain = () => { $("#start").dataset.of = ""; areas(); };
  $("#start").addEventListener("click", (event) => {
    const act = event.target.closest("[data-custom]")?.dataset.custom;
    if (!act || !EDIT) return;
    const at = Number(event.target.closest("[data-at]")?.dataset.at);
    if (act === "start") custom = dashboard().map(({ tile, size, filter }) => ({ tile, ...(size === "wide" ? { size } : {}), ...(filter ? { filter } : {}) }));
    else if (act === "cancel") custom = undefined;
    else if (act === "up" && at > 0) custom.splice(at - 1, 2, custom[at], custom[at - 1]);
    else if (act === "down" && at < custom.length - 1) custom.splice(at, 2, custom[at + 1], custom[at]);
    else if (act === "remove") custom.splice(at, 1);
    else if (act === "save" || act === "usual") {
      // The usual tiles are no setting: `dashboard` leaves the file.
      const value = act === "usual" || !custom.length ? null : custom;
      custom = undefined;
      writeSetting(["dashboard"], value, startAgain);
      return;
    }
    startAgain();
  });
  $("#start").addEventListener("change", (event) => {
    if (!custom) return;
    const at = Number(event.target.closest("[data-at]")?.dataset.at);
    if (event.target.dataset.customSize !== undefined) custom[at] = { ...custom[at], size: event.target.value === "wide" ? "wide" : undefined };
    else if (event.target.dataset.customFilter !== undefined) custom[at] = { ...custom[at], filter: event.target.value || undefined };
    else if (event.target.dataset.customAdd !== undefined && event.target.value) custom.push({ tile: event.target.value });
    else return;
    custom = custom.map((entry) => Object.fromEntries(Object.entries(entry).filter(([, value]) => value !== undefined)));
    startAgain();
  });
  $("#areas").addEventListener("click", (event) => {
    const area = event.target.closest("button")?.dataset.area;
    if (area) set({ area });
  });
  /** A setting changed in Setup: the lines of .bca.json that would change are shown, then written. */
  async function changeSetting(control) {
    const setting = JSON.parse(control.dataset.setting);
    const kind = control.dataset.kind;
    let value = kind === "bool" ? control.checked : kind === "tri" ? (control.value === "" ? null : control.value === "true") : kind === "color" ? control.value.toUpperCase() : control.dataset.number === undefined ? control.value : Number(control.value);
    // Back at its default a setting leaves the file.
    if (control.dataset.default !== undefined && JSON.stringify(value) === control.dataset.default) value = null;
    const again = () => { $("#setup").dataset.of = ""; areas(); };
    if (control.dataset.number !== undefined && value !== null && !(Number.isInteger(value) && value > 0)) {
      again();
      return toast("a limit is a whole number above 0");
    }
    return writeSetting(setting, value, again);
  }
  /** One setting of .bca.json: what would change is shown, then written; `again` draws the page as the file is. */
  async function writeSetting(setting, value, again) {
    try {
      const shown = await call("changeSetting", { setting, value });
      const dialog = $("#change");
      dialog.innerHTML = P.change(shown);
      dialog.onclose = async () => {
        if (dialog.returnValue !== "write") return again();
        try {
          const written = await call("changeSetting", { setting, value, write: true });
          await load();
          again();
          return toast(`Wrote ${written.file}`);
        } catch (error) {
          again();
          return toast(error.message);
        }
      };
      dialog.returnValue = "";
      return dialog.showModal();
    } catch (error) {
      again();
      return toast(error.message);
    }
  }
  $("#setup").addEventListener("change", (event) => {
    const control = event.target.closest("[data-setting]");
    if (control && EDIT) changeSetting(control);
    if (event.target.id === "setup-counts") sift();
  });
  // Setup, searched: a row, a term, or a rule stays when it has the words; "Only what counts" keeps what .bca.json marks as important.
  const sifted = { q: "", counts: false };
  function sift() {
    const page = $("#setup");
    const search = page.querySelector("#setup-search");
    if (!search) return;
    if (document.activeElement !== search) search.value = sifted.q;
    else sifted.q = search.value;
    const only = page.querySelector("#setup-counts");
    if (document.activeElement === only) sifted.counts = only.checked;
    else only.checked = sifted.counts;
    const words = sifted.q.trim().toLowerCase().split(/ +/u).filter(Boolean);
    const has = (...parts) => {
      const text = parts.map((part) => part?.textContent ?? "").join(" ").toLowerCase();
      return words.every((word) => text.includes(word));
    };
    const counts = (part) => !sifted.counts || Boolean(part.matches(".important") || part.querySelector(".important"));
    for (const tile of page.querySelectorAll(".tile")) {
      let rows = 0;
      let shown = 0;
      for (const row of tile.querySelectorAll("tbody > tr")) {
        rows++;
        row.hidden = !(has(row) && counts(row));
        if (!row.hidden) shown++;
      }
      for (const term of tile.querySelectorAll(":scope > dl.facts > dt")) {
        rows++;
        const about = term.nextElementSibling;
        term.hidden = about.hidden = !(has(term, about) && counts(term));
        if (!term.hidden) shown++;
      }
      tile.hidden = Boolean(words.length || sifted.counts) && (rows ? !shown : !has(tile) || sifted.counts);
    }
  }
  $("#setup").addEventListener("input", (event) => {
    if (event.target.id === "setup-search") sift();
  });
  for (const id of ["start", "setup"]) {
    $(`#${id}`).addEventListener("click", (event) => {
      const go = event.target.closest("[data-go]")?.dataset.go;
      if (!go) return;
      stop();
      set({ ...DEFAULTS, form: state.form, ...JSON.parse(go) });
    });
  }

  function source(node) {
    if (!node.file) return toast("This node has no place in the source.");
    // A chat client has no editor to open the file in: the place is shown, and the model is told.
    if (MCP) return toast(`${node.file}${node.line ? `:${node.line}` : ""}`);
    if (LIVE) return call("openFile", { file: node.file, line: node.line }).catch((error) => toast(error.message));
    if (node.url) return window.open(node.url, "_blank", "noopener");
    return toast(`${node.file}${node.line ? `:${node.line}` : ""}`);
  }

  // --------------------------------------------------------------- toolbar
  function toolbar() {
    $("#project-name").textContent = atlas.title;
    document.title = `${atlas.title} · BC Atlas`;
    if (state.area === "map" && scene) mapBar();
    comparePill();
    const counts = { error: 0, warning: 0, info: 0 };
    for (const finding of atlas.findings) counts[finding.severity] = (counts[finding.severity] ?? 0) + 1;
    const total = counts.error + counts.warning || counts.info;
    const badge = $("#check-count");
    badge.hidden = !total;
    badge.textContent = fmt(total);
    badge.className = `count ${counts.error ? "error" : counts.warning ? "warning" : ""}`;
    const check = $("#check-button");
    check.setAttribute("aria-pressed", String(state.area === "map" && S.checks(state)));
    check.title = `${plural(counts.error, "error")}, ${plural(counts.warning, "warning")}, ${counts.info} info. Open them as a list (C)`;
    $("#story-button").setAttribute("aria-pressed", String(Boolean(state.story)));
    const sync = $("#sync-button");
    sync.className = `tool status menu ${LIVE ? "live" : ""}`;
    $("#sync-text").textContent = LIVE ? "Live" : [new Date(SNAPSHOT.generatedAt).toLocaleDateString(), SNAPSHOT.commit && `${SNAPSHOT.commit.short}${SNAPSHOT.commit.changed ? "+" : ""}`].filter(Boolean).join(" · ");
  }
  /** The corners of the map: where it looks, and how it is drawn. */
  function mapBar() {
    // Where the map looks: the level, the viewpoint and the status.
    const level = levelNow();
    const object = openable();
    $("#levels").innerHTML = atlas.levels.map(({ id, title, summary }) => `<button role="radio" data-level="${esc(id)}" aria-checked="${id === level}" ${id === "procedures" && !object ? 'aria-disabled="true"' : ""} title="${esc(id === "procedures" && !object ? "Select an object first: the procedures are those of one object." : summary)}">${esc(title)}</button>`).join("");
    $("#viewpoint-name").textContent = scene.view.viewpoint.title;
    $("#viewpoint-button").classList.toggle("set", scene.view.viewpoint.id !== "layered");
    $("#status-name").textContent = scene.view.status?.title ?? "None";
    $("#status-button").classList.toggle("set", Boolean(scene.view.status));
    // What was gone into, after the level: every part of the way is one click back.
    const crumbs = S.trail(atlas, found, state);
    const trail = $("#trail");
    trail.hidden = crumbs.length < 2;
    trail.innerHTML = crumbs.length < 2 ? "" : `<button class="up" data-crumb="${crumbs.length - 2}" title="Back to ${esc(crumbs[crumbs.length - 2].label)} (Backspace)" aria-label="Back">‹</button>`
      + crumbs.slice(1).map((crumb, index) => (index + 1 === crumbs.length - 1
        ? `<b aria-current="location" title="${esc(crumb.label)}">${esc(crumb.label)}</b>`
        : `<button data-crumb="${index + 1}" title="${esc(crumb.label)}">${esc(crumb.label)}</button>`)).join("");
    for (const button of $$("#forms button")) button.setAttribute("aria-checked", String(button.dataset.form === S.formOf(atlas, state)));
    const search = $("#search");
    if (document.activeElement !== search) search.value = state.q;
  }

  $("#trail").addEventListener("click", (event) => {
    const at = event.target.closest("[data-crumb]")?.dataset.crumb;
    if (at !== undefined) set(S.trail(atlas, found, state)[Number(at)].change);
  });

  // --------------------------------------------------------------- filters
  const nodeLabel = (id) => (id && position.has(id) ? atlas.nodes[position.get(id)].label : "");
  /** The active filters, each as a chip above the map: a click takes it away. */
  function activeFilters() {
    const parts = [];
    if (state.filter) parts.push({ key: "filter", label: `Filter: ${state.filter}`, title: "A filter of .bca.json. Click to remove it" });
    const scope = S.split(state.in);
    const short = (selector) => selector.replace(/^[a-z]+:/u, "");
    if (scope.include.length + scope.exclude.length > 3) parts.push({ key: "in", label: `Scope: ${scope.include.length ? `${scope.include.length} chosen` : "everything"}${scope.exclude.length ? `, ${scope.exclude.length} left out` : ""}` });
    else {
      for (const item of scope.include) parts.push({ key: `in:${item}`, label: `Only ${short(item)}` });
      for (const item of scope.exclude) parts.push({ key: `in:!${item}`, label: `Without ${short(item)}` });
    }
    const only = S.split(state.only);
    for (const item of only.include) parts.push({ key: `only:${item}`, label: `Only ${item}` });
    for (const item of only.exclude) parts.push({ key: `only:!${item}`, label: `No ${item}` });
    if (state.state) parts.push({ key: "state", label: `State: ${state.state.split("|").join(", ")}` });
    if (state.focus && nodeLabel(state.focus)) {
      const side = { in: "what leads to ", out: "what follows from " }[state.direction] ?? "near ";
      parts.push({ key: "focus", label: state.path && nodeLabel(state.path) ? `Path: ${nodeLabel(state.focus)} to ${nodeLabel(state.path)}` : `${side[0].toUpperCase()}${side.slice(1)}${nodeLabel(state.focus)}${Number(state.depth) > 1 ? `, ${state.depth} steps` : ""}` });
    }
    for (const item of list(state.hide)) {
      // Of a comparison, what is as it was: said as what stays.
      const changed = item === "same" && state.status === "changes";
      parts.push({ key: `hide:${item}`, label: changed ? "Only what changed" : `No ${scene?.classes.find(({ key }) => String(key) === item)?.label ?? item}` });
    }
    for (const item of list(state.off)) parts.push({ key: `off:${item}`, label: `No ${item}` });
    if (S.effective(atlas, found, state).cross && !state.filter) parts.push({ key: "cross", label: "Only between modules", title: "Only the relations that cross a namespace or an app. Click to remove it" });
    if (state.dim && parts.length) parts.push({ key: "dim", label: "Dimmed", title: "What the filter leaves out steps back. Click to hide it instead" });
    return parts;
  }
  function chips() {
    const parts = activeFilters();
    $("#chips").innerHTML = P.chips(parts);
    const button = $("#filter-button");
    button.classList.toggle("set", parts.length > 0);
    button.innerHTML = `<b>Filter</b>${parts.length ? `<span class="count">${parts.length}</span>` : ""}`;
  }
  // ------------------------------------------------- empty and broken states
  // What the person said to hide: for this project, until the page of it is closed for good.
  const hiddenKey = () => `bca.hidden.${atlas?.title ?? ""}`;
  let hiddenSet;
  const hiddenStates = () => (hiddenSet ??= new Set((() => { try { return JSON.parse(localStorage.getItem(hiddenKey())) ?? []; } catch { return []; } })()));
  /** The states of an area that still show (scene.js `states`). */
  function statesOf(area) {
    return S.states(atlas, { area, scene: area === "map" ? scene : undefined, state, filters: area === "map" ? activeFilters() : [], live: LIVE }).filter(({ id, center }) => center || !hiddenStates().has(id));
  }
  /** On the map: what leaves nothing stands in the middle, the rest as notes at the edge. */
  function notes() {
    const all = statesOf("map");
    $("#message").innerHTML = P.cards(all.filter(({ center }) => center));
    $("#notes").innerHTML = P.cards(all.filter(({ center }) => !center));
  }
  function stateAct(event) {
    const button = event.target.closest("[data-state-act]");
    if (!button) return undefined;
    const { stateAct: act, key = "", file, line, rule } = button.dataset;
    const id = button.closest("[data-state]").dataset.state;
    if (act === "dismiss") {
      hiddenStates().add(id);
      try { localStorage.setItem(hiddenKey(), JSON.stringify([...hiddenStates()])); } catch { /* optional */ }
      return render();
    }
    if (act === "setup") return set({ area: "setup" });
    if (act === "open") return source({ file, line: line ? Number(line) : undefined });
    if (act === "finding") return set({ area: "map", check: "list", rule, sev: "", where: "", fresh: "", story: "" });
    if (act === "scope") return chooseScope();
    if (act === "all") return set({ all: "1" });
    if (act === "limit") return set({ all: "" });
    if (act === "layered") return set({ viewpoint: "layered" });
    if (act === "reset") return set(NO_FILTER);
    if (act === "unfilter") {
      const [name, ...rest] = key.split(":");
      const item = rest.join(":");
      if (name === "focus") return set(NO_FOCUS);
      return set({ [name]: item ? toggled(state[name], item) : "" });
    }
    return undefined;
  }
  for (const id of ["message", "notes", "start"]) $(`#${id}`).addEventListener("click", stateAct);

  const NO_FOCUS = { focus: "", path: "", direction: "", depth: "1" };
  const NO_FILTER = { filter: "", in: "", only: "", state: "", dim: "", cross: "", hide: "", off: "", ...NO_FOCUS };
  $("#chips").addEventListener("click", (event) => {
    const key = event.target.closest("[data-chip]")?.dataset.chip;
    if (!key) return undefined;
    const [name, ...rest] = key.split(":");
    const item = rest.join(":");
    if (name === "focus") return set(NO_FOCUS);
    if (!item) return set({ [name]: "" });
    return set({ [name]: toggled(state[name], item) });
  });
  /** A filter that is kept: in .bca.json where the page can write, else as text for it. */
  async function saveFilter(name) {
    if (!name) return toast("Give the filter a name first.");
    const filter = S.savedFilter(atlas, found, state);
    if (!Object.keys(filter).length) return toast("Nothing is filtered yet: choose a scope, a focus, elements, relationships, or a state.");
    if (!EDIT) {
      const text = `"filters": { ${JSON.stringify(name)}: ${JSON.stringify(filter)} }`;
      const done = () => toast(`Copied. Put it into .bca.json: ${MCP ? "the view in a chat" : "an exported file"} does not write.`);
      if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text).then(done, () => toast(text));
      return toast(text);
    }
    try {
      const saved = await call("saveFilter", { name, filter });
      await load();
      tiles = undefined;
      $("#start").dataset.of = "";
      toast(`Saved "${name}" in ${saved.file}.`);
      return set({ ...NO_FILTER, filter: name });
    } catch (error) {
      return toast(error.message);
    }
  }
  async function dropFilter(name) {
    try {
      await call("saveFilter", { name });
      await load();
      $("#start").dataset.of = "";
      return set(state.filter === name ? { filter: "" } : {});
    } catch (error) {
      return toast(error.message);
    }
  }
  /** The scope as a tree in a window of its own: the apps, their namespaces, and their objects. */
  function chooseScope() {
    const now = S.effective(atlas, found, state);
    const mask = S.masks(atlas, found, { ...DEFAULTS, in: now.in });
    const apps = new Map();
    atlas.nodes.forEach((node, at) => {
      if (node.kind !== "object" || node.external) return;
      const app = apps.get(node.app ?? "") ?? apps.set(node.app ?? "", new Map()).get(node.app ?? "");
      const module = app.get(node.namespace ?? "") ?? app.set(node.namespace ?? "", []).get(node.namespace ?? "");
      module.push({ id: node.id, label: node.label, type: node.type, selector: S.selectorOf(node), checked: !mask || Boolean(mask.nodes[at]) });
    });
    const tree = [...apps].sort(([a], [b]) => a.localeCompare(b)).map(([app, modules]) => ({
      app: app || "No app",
      selector: `app:${app}`,
      count: [...modules.values()].reduce((sum, objects) => sum + objects.length, 0),
      modules: [...modules].sort(([a], [b]) => a.localeCompare(b)).map(([name, objects]) => ({ name, selector: `module:${name}`, objects: objects.sort((a, b) => a.label.localeCompare(b.label)) }))
    }));
    const dialog = $("#scope");
    dialog.innerHTML = P.scope(tree, atlas.title);
    dialog.classList.remove("procedures");
    // A box of an app or a namespace says what is below it: all, none, or some.
    const settle = () => {
      for (const details of $$("details", dialog).reverse()) {
        const own = $("summary input", details);
        const below = $$(".leaves input, details > summary input", details).filter((box) => box !== own);
        const leaves = $$(".leaves input", details);
        own.checked = leaves.length > 0 && leaves.every((box) => box.checked);
        own.indeterminate = !own.checked && leaves.some((box) => box.checked) && below.length > 0;
      }
      // How much is chosen, in words.
      const modules = $$('details[data-tier="module"]', dialog);
      const leaves = $$(".leaves input", dialog);
      $("[data-scope-count]", dialog).textContent = P.scopeCount({ modules: modules.length, chosenModules: modules.filter((module) => $$(".leaves input", module).some((box) => box.checked)).length, objects: leaves.length, chosenObjects: leaves.filter((box) => box.checked).length });
    };
    // The search and "only what is chosen" leave out rows; a namespace or an app without a row goes with them.
    const sift = () => {
      const query = $("[data-scope-find]", dialog).value.trim().toLowerCase();
      const chosen = $('[data-scope-opt="chosen"]', dialog).checked;
      for (const leaf of $$(".leaf", dialog)) leaf.hidden = (Boolean(query) && !leaf.dataset.name.includes(query)) || (chosen && !$("input", leaf).checked);
      for (const details of $$("details[data-tier]", dialog).reverse()) {
        if (details.dataset.tier === "root") continue;
        details.hidden = !$$(".leaf", details).some((leaf) => !leaf.hidden);
        if (query && !details.hidden) details.open = true;
      }
    };
    settle();
    dialog.onchange = (event) => {
      if (event.target.dataset.scopeOpt === "procedures") dialog.classList.toggle("procedures", event.target.checked);
      const details = event.target.closest("summary")?.parentElement;
      if (details) for (const box of $$("input[data-scope]", details)) box.checked = event.target.checked;
      settle();
      sift();
    };
    dialog.oninput = (event) => { if (event.target.matches("[data-scope-find]")) sift(); };
    dialog.onclick = async (event) => {
      const act = event.target.closest("[data-scope-act]")?.dataset.scopeAct;
      if (act === "all") for (const box of $$("input[data-scope]", dialog)) box.checked = true;
      if (act === "expand" || act === "collapse") for (const details of $$("details[data-tier]", dialog)) details.open = act === "expand" || details.dataset.tier === "root";
      if (act) {
        settle();
        return sift();
      }
      // The procedures of an object are read when they are asked for.
      const procs = event.target.closest("[data-scope-procs]");
      if (procs) {
        const leaf = procs.closest(".leaf");
        const open = procs.getAttribute("aria-expanded") !== "true";
        procs.setAttribute("aria-expanded", String(open));
        procs.textContent = open ? "▾" : "▸";
        $(".members", leaf)?.remove();
        if (!open) return undefined;
        const within = await inside(procs.dataset.scopeProcs).catch(() => undefined);
        if (procs.getAttribute("aria-expanded") === "true") leaf.insertAdjacentHTML("beforeend", P.scopeProcedures(procs.dataset.scopeProcs, (within?.nodes ?? []).filter(({ kind }) => kind === "member")));
        return undefined;
      }
      const go = event.target.closest("[data-scope-go]");
      if (go) {
        dialog.close("cancel");
        return set({ level: "objects", inside: go.dataset.scopeGo, focus: "", story: "", sel: go.dataset.member });
      }
      return undefined;
    };
    dialog.onclose = () => {
      if (dialog.returnValue === "cancel" || !dialog.returnValue) return;
      // The shortest way to say it: an app, a namespace, or single objects.
      const chosen = [];
      let all = true;
      for (const app of $$('.tree details[data-tier="app"]', dialog)) {
        const own = $("summary input", app);
        if (own.checked) {
          chosen.push(own.dataset.scope);
          continue;
        }
        all = false;
        for (const module of $$('details[data-tier="module"]', app)) {
          const box = $("summary input", module);
          if (box.checked) chosen.push(box.dataset.scope);
          else chosen.push(...$$(".leaves input", module).filter((leaf) => leaf.checked).map((leaf) => leaf.dataset.scope));
        }
      }
      set({ in: all ? "" : chosen.length ? chosen.join("|") : "!*" });
    };
    dialog.returnValue = "";
    dialog.showModal();
  }

  /** Next to the filter: how many nodes and relations show. What they are is the key in the filter menu. */
  function shows() {
    const element = $("#shows");
    element.hidden = !scene.entries.length;
    // With a filter: how many of the nodes there are without it.
    element.textContent = P.shows(scene, scene.most || scene.within ? undefined : S.totalOf(atlas, found, state));
    element.title = `${scene.title}: ${scene.summary}`;
  }

  // ------------------------------------------------------------- inspector
  function inspector() {
    const element = $("#inspector");
    const index = state.sel && scene?.place.has(state.sel) ? scene.place.get(state.sel) : -1;
    element.hidden = index < 0;
    if (index < 0) return;
    const { node, at } = scene.entries[index];
    // A large export leaves out what is inside each object: there is nothing to open then.
    const canOpen = Boolean(S.into(atlas, node, state)?.inside) && (node.kind !== "object" || LIVE || Boolean(SNAPSHOT.inside?.[node.id]));
    element.innerHTML = P.inspector({
      scene,
      index,
      findings: at >= 0 ? findingsOf.get(at) ?? [] : [],
      off: list(state.off),
      kindNames: KIND_NAMES,
      canOpen,
      // The same node from another side: the viewpoints it is in.
      sides: at >= 0 ? S.viewpointsOf(atlas, found, node.id).filter(({ id }) => id !== state.viewpoint || state.level !== "objects" || state.inside || state.focus) : [],
      focus: state.focus,
      live: LIVE,
      numbers: S.numbersOf(found, node, at, atlas)
    });
  }
  $("#inspector").addEventListener("click", (event) => {
    const index = scene.place.get(state.sel);
    const entry = scene.entries[index];
    if (event.target.closest("[data-close]")) return set({ sel: "" });
    const go = event.target.closest("[data-go]")?.dataset.go;
    if (go) {
      set({ sel: go }).then(() => graph.center([scene.place.get(go)]));
      return undefined;
    }
    const side = event.target.closest("[data-side]")?.dataset.side;
    if (side) {
      // Another viewpoint, the same node: it stays selected and in the middle.
      const id = entry.node.id;
      set({ level: "objects", viewpoint: side, inside: "", focus: "", story: "", sel: id }).then(() => {
        if (scene.place.has(id)) graph.center([scene.place.get(id)]);
      });
      return undefined;
    }
    const spot = event.target.closest("[data-place]");
    if (spot) return source({ file: spot.dataset.place, line: spot.dataset.line ? Number(spot.dataset.line) : undefined });
    const act = event.target.closest("[data-act]")?.dataset.act;
    // Its guides: the viewpoint of the pages and the guides, with this object and what is next to it.
    if (act === "guides") return set({ level: "objects", viewpoint: "usage", inside: "", focus: entry.node.id, depth: "1", direction: "", path: "", story: "", sel: entry.node.id });
    if (act === "inside") return open(entry);
    if (act === "focus") return set({ focus: state.focus === entry.node.id ? "" : entry.node.id, story: "" });
    if (act === "source") return source(entry.node);
    if (act === "link") return copyLink();
    return undefined;
  });

  /** A node as the focus of the map; the same node again shows all. */
  function focusOn(id) {
    return set(state.focus === id ? { focus: "", path: "" } : { focus: id, path: "", story: "", sel: id });
  }
  $("#list").addEventListener("contextmenu", (event) => {
    const row = event.target.closest("tr[data-row]");
    if (!row || !scene?.entries[Number(row.dataset.row)]) return;
    event.preventDefault();
    focusOn(scene.entries[Number(row.dataset.row)].node.id);
  });

  function copyLink() {
    const link = LIVE ? stateHash() : `${location.href.split("#")[0]}${stateHash()}`;
    const done = () => toast(LIVE ? "Copied. Open it with \"BC Atlas: Open Start\"." : "Link to this view copied.");
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(link).then(done, () => toast(link));
    else toast(link);
  }

  // ----------------------------------------------------------------- story
  let playing;
  function stop() {
    clearTimeout(playing);
    playing = undefined;
  }
  function play(story) {
    stop();
    const step = story.steps[Number(state.step) || 0];
    // As long as it takes to read the step.
    playing = setTimeout(() => {
      const next = (Number(state.step) || 0) + 1;
      if (next >= story.steps.length) {
        stop();
        storyBar(story, step);
        return;
      }
      set({ step: String(next) }).then(() => play(story));
    }, Math.max(3500, Math.min(12000, 2200 + (step?.text.length ?? 0) * 42)));
  }
  function storyBar(story, step) {
    const element = $("#story");
    element.hidden = !step;
    $("#stage").classList.toggle("telling", Boolean(step));
    if (!step) return stop();
    const at = Math.min(Number(state.step) || 0, story.steps.length - 1);
    element.innerHTML = P.storyBar(story, step, at, playing);
    return undefined;
  }
  function storyAct(action) {
    const story = storyOf(state.story);
    if (!story) return undefined;
    const at = Number(state.step) || 0;
    if (action === "end") {
      stop();
      return set({ story: "", step: "0" });
    }
    if (action === "previous" && at > 0) {
      stop();
      return set({ step: String(at - 1) });
    }
    if (action === "next" && at < story.steps.length - 1) {
      stop();
      return set({ step: String(at + 1) });
    }
    if (action === "play") {
      if (playing) stop();
      else if (at >= story.steps.length - 1) return set({ step: "0" }).then(() => play(story)).then(render);
      else play(story);
      return render();
    }
    if (action === "save") return download(`${fileName(story.title)}.md`, S.storyMarkdown(atlas, story), "text/markdown");
    return undefined;
  }
  $("#story").addEventListener("click", (event) => {
    const action = event.target.closest("[data-story]")?.dataset.story;
    if (action) storyAct(action);
  });

  // ---------------------------------------------------------------- export
  const base = () => fileName(`${atlas.title} ${scene.title}`);
  const EXPORTS = [
    ["png", "Picture", "PNG, as you see it", async () => download(`${base()}.png`, new Uint8Array(await (await graph.image()).arrayBuffer()), "image/png")],
    ["svg", "Drawing", "SVG, as you see it", () => download(`${base()}.svg`, graph.svg(), "image/svg+xml")],
    ["nodes", "Nodes", "CSV, one row per node", () => download(`${base()}-nodes.csv`, S.nodesCsv(found, scene, flags), "text/csv")],
    ["relations", "Relations", "CSV, one row per relation", () => download(`${base()}-relations.csv`, S.relationsCsv(scene, flags), "text/csv")],
    ["view", "This view", "Markdown: what shows, with its findings", () => download(`${base()}.md`, S.viewMarkdown(atlas, found, scene, flags), "text/markdown")],
    ["docs", "Documentation", "Markdown: every story of the system", () => download(`${fileName(atlas.title)}.md`, S.documentation(atlas), "text/markdown")],
    ["link", "Link", "To this view, as it is now", copyLink]
  ];

  // --------------------------------------------------------------- popover
  let openMenu;
  function closeMenu() {
    if (!openMenu) return;
    $("#popover").hidden = true;
    openMenu.setAttribute("aria-expanded", "false");
    openMenu = undefined;
  }
  function menuHtml(button) {
    const now = S.effective(atlas, found, state);
    const names = { focus: nodeLabel(now.focus), path: nodeLabel(now.path), selected: state.sel && state.sel !== now.focus ? nodeLabel(state.sel) : "" };
    return P.menus[button.dataset.menu]({ atlas, scene, state, now, names, live: LIVE, edit: EDIT, snapshot: SNAPSHOT, exports: EXPORTS, hide: list(state.hide), off: list(state.off), compared: S.comparison(atlas, found), states });
  }
  /** A menu that stays open while its switches change shows what they are now. */
  function refreshMenu() {
    if (!openMenu) return;
    const popover = $("#popover");
    const top = popover.scrollTop;
    const name = $("#filter-name")?.value;
    popover.innerHTML = menuHtml(openMenu);
    popover.scrollTop = top;
    if (name !== undefined && $("#filter-name")) $("#filter-name").value = name;
  }
  function showMenu(button) {
    if (openMenu === button) return closeMenu();
    closeMenu();
    // The comparison is told on Start too, where no map is drawn yet.
    if (!atlas || (!scene && button.dataset.menu !== "compare")) return undefined;
    const popover = $("#popover");
    popover.dataset.menu = button.dataset.menu;
    popover.innerHTML = menuHtml(button);
    popover.hidden = false;
    const box = button.getBoundingClientRect();
    const width = popover.offsetWidth;
    // Below its button; above it when the button is at the bottom of the page.
    const height = popover.offsetHeight;
    popover.style.top = `${box.bottom + 6 + height > innerHeight && box.top - 6 - height > 0 ? box.top - 6 - height : box.bottom + 6}px`;
    popover.style.left = `${Math.max(8, Math.min(box.left, innerWidth - width - 8))}px`;
    button.setAttribute("aria-expanded", "true");
    openMenu = button;
    popover.querySelector("button, select")?.focus({ preventScroll: true });
    return undefined;
  }
  for (const button of $$("[data-menu]")) button.addEventListener("click", () => showMenu(button));
  // Start is written anew with every atlas: its menus are found when they are asked for.
  $("#start").addEventListener("click", (event) => {
    const button = event.target.closest("[data-menu]");
    if (button) showMenu(button);
  });

  // ---------------------------------------------------------------- compare
  /** The switch of the comparison: the state it compares with, and how much changed. */
  function comparePill() {
    const on = atlas.changes;
    const reason = !LIVE && !on ? "This file was exported without a comparison. bca export --against main writes one."
      : LIVE && states && !states.repository ? states.reason : "";
    const total = on ? on.counts.new + on.counts.changed + on.counts.removed : 0;
    const pill = $("#compare-button");
    pill.classList.toggle("set", Boolean(on));
    pill.innerHTML = `<span>Compare</span><b id="compare-name">${esc(on?.against ?? "Off")}</b>${total ? `<span class="count" title="${plural(total, "object")} new, changed, or removed">${fmt(total)}</span>` : ""}`;
    for (const button of $$('[data-menu="compare"]')) {
      button.setAttribute("aria-disabled", String(Boolean(reason)));
      button.title = reason || (on ? `The working copy against ${on.against} (${on.commit})` : "Compare the working copy with another state of Git");
    }
  }
  /** Compares with another state of Git, or with none (""): the status shows the changes, and gives way to the one of before. */
  async function compareWith(ref) {
    closeMenu();
    try {
      await call("compare", { against: ref });
    } catch (error) {
      return toast(error.message);
    }
    if (ref && state.status !== "changes") statusBefore = state.status;
    await reload(ref ? `Comparing with ${ref}` : "Reading");
    if (ref) return atlas.changes ? set({ status: "changes", hide: "" }) : undefined;
    return state.status === "changes" || !atlas.statuses.some(({ id }) => id === state.status) ? set({ status: statusBefore ?? "", hide: "" }) : render();
  }
  $("#popover").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target.id === "compare-ref" && event.target.value.trim()) compareWith(event.target.value.trim());
  });
  addEventListener("pointerdown", (event) => {
    if (openMenu && !event.target.closest("#popover, [data-menu]")) closeMenu();
  });
  $("#popover").addEventListener("click", async (event) => {
    const item = event.target.closest("button");
    if (!item) return;
    if (item.dataset.compare !== undefined) compareWith(item.dataset.compare);
    else if (item.dataset.compareGo) {
      // An object of the comparison: on the map, selected, in the colors of the changes.
      closeMenu();
      set({ area: "map", level: "objects", viewpoint: "layered", status: "changes", inside: "", focus: "", story: "", q: "", sel: item.dataset.compareGo });
    } else if (item.dataset.compareAct === "ref") {
      const ref = $("#compare-ref").value.trim();
      if (ref) compareWith(ref);
      else toast("Name a branch, a tag, or a commit first.");
    } else if (item.dataset.compareAct === "map") {
      closeMenu();
      set({ area: "map", status: "changes", story: "" });
    } else if (item.dataset.compareAct === "only") {
      // Only what changed: what is as it was steps out, and comes back the same way.
      const only = state.status === "changes" && list(state.hide).has("same");
      set({ area: "map", status: "changes", story: "", hide: only ? toggled(state.hide, "same") : [...list(state.status === "changes" ? state.hide : ""), "same"].join("|") }).then(refreshMenu);
    } else if (item.dataset.setViewpoint) {
      closeMenu();
      set({ viewpoint: item.dataset.setViewpoint, story: "", hide: "", off: "" });
    } else if (item.dataset.setStatus !== undefined) {
      closeMenu();
      set({ status: item.dataset.setStatus, story: "", hide: "" });
    } else if (item.dataset.setStory) {
      closeMenu();
      stop();
      set({ area: "map", story: item.dataset.setStory, step: "0", q: "" });
    } else if (item.dataset.export) {
      closeMenu();
      try {
        // What is exported is the map: from Start it shows first. The documentation and the link are of where you are.
        if (state.area !== "map" && !["docs", "link"].includes(item.dataset.export)) await set({ area: "map" });
        await EXPORTS.find(([id]) => id === item.dataset.export)[3]();
      } catch (error) {
        toast(error.message);
      }
    } else if (item.dataset.filterUse) {
      // A saved filter, as it is kept: what was chosen here before gives way to it.
      set({ ...NO_FILTER, filter: state.filter === item.dataset.filterUse ? "" : item.dataset.filterUse }).then(refreshMenu);
    } else if (item.dataset.filterDrop) dropFilter(item.dataset.filterDrop).then(refreshMenu);
    else if (item.dataset.filterOnly) {
      const now = S.effective(atlas, found, state);
      const name = item.dataset.filterOnly;
      // What a link or `bca view` hid by name comes back the same way.
      if (list(state.hide).has(name)) set({ hide: toggled(state.hide, name) }).then(refreshMenu);
      else if (list(state.off).has(name)) set({ off: toggled(state.off, name) }).then(refreshMenu);
      else set({ only: toggled(now.only, `!${name}`) }).then(refreshMenu);
    } else if (item.dataset.filterClass !== undefined) {
      // A class of the status, or the other apps: by its key, or by its name when a link said it so.
      const entry = scene.classes.find(({ key }) => String(key) === item.dataset.filterClass);
      const named = entry && list(state.hide).has(String(entry.label)) ? String(entry.label) : item.dataset.filterClass;
      set({ hide: toggled(state.hide, named) }).then(refreshMenu);
    } else if (item.dataset.filterCross !== undefined) {
      set({ cross: S.effective(atlas, found, state).cross ? "" : "1" }).then(refreshMenu);
    } else if (item.dataset.filterState && !S.SEVERITIES.includes(item.dataset.filterState)) {
      // Without a guide, changed: one that is asked for on top of the findings.
      set({ state: toggled(S.effective(atlas, found, state).state, item.dataset.filterState) }).then(refreshMenu);
    } else if (item.dataset.filterState) {
      const now = S.effective(atlas, found, state);
      // The chips are the four severities; a rule or a reach that is asked for stays as it is.
      const other = now.state.split("|").filter((entry) => entry && !S.SEVERITIES.includes(entry));
      const severities = now.state.split("|").filter((entry) => S.SEVERITIES.includes(entry));
      const next = toggled((severities.length ? severities : S.SEVERITIES).join("|"), item.dataset.filterState).split("|").filter(Boolean);
      set({ state: [...(next.length === S.SEVERITIES.length ? [] : next), ...other].join("|") }).then(refreshMenu);
    } else if (item.dataset.filterAct) {
      const act = item.dataset.filterAct;
      const now = S.effective(atlas, found, state);
      if (act === "scope") {
        closeMenu();
        chooseScope();
      } else if (act === "focus") set({ focus: state.sel, path: "", story: "" }).then(refreshMenu);
      else if (act === "path") set({ focus: now.focus, path: state.sel, story: "" }).then(refreshMenu);
      else if (act === "nopath") set({ path: "" }).then(refreshMenu);
      else if (act === "nofocus") set({ ...NO_FOCUS, filter: state.filter && atlas.filters[state.filter]?.focus ? "" : state.filter }).then(refreshMenu);
      else if (act === "reset") set(NO_FILTER).then(refreshMenu);
      else if (act === "save") {
        const name = $("#filter-name").value.trim();
        closeMenu();
        saveFilter(name);
      }
    } else if (item.dataset.viewAct === "arrange") graph.relayout();
    else if (item.dataset.viewAct === "reset") {
      closeMenu();
      set({ size: "", group: DEFAULTS.group, tint: "", ring: "", line: "", cols: "", rows: "", sort: "", hide: "", off: "", focus: "", depth: "1", q: "" }).then(() => graph.fit());
    } else if (item.dataset.sync === "refresh") {
      closeMenu();
      reload("Reading the source again");
    }
  });
  $("#popover").addEventListener("change", (event) => {
    const field = event.target.dataset.view;
    if (field) set({ [field]: event.target.value }).then(refreshMenu);
    const column = event.target.dataset.col;
    if (column) {
      // A column of a named filter stays when another is added to it.
      const columns = new Set(list(S.effective(atlas, found, state).cols));
      if (event.target.checked) columns.add(column);
      else columns.delete(column);
      set({ cols: S.COLUMNS.map(({ key }) => key).filter((key) => columns.has(key)).join("|") }).then(refreshMenu);
    }
  });

  // --------------------------------------------------------------- toolbar
  $("#levels").addEventListener("click", (event) => {
    const level = event.target.closest("button")?.dataset.level;
    if (level) toLevel(level);
  });
  $("#forms").addEventListener("click", (event) => {
    const form = event.target.closest("button")?.dataset.form;
    if (form) set({ form }).then(refreshMenu);
  });
  /** Check: the findings on the nodes, on and off; the status Health shows them too. */
  const check = () => {
    stop();
    return set(state.area === "map" && state.check === "list" ? { check: "" } : { area: "map", check: "list", story: "" });
  };
  $("#check-button").addEventListener("click", check);
  let cursor = -1;
  $("#search").addEventListener("input", (event) => {
    cursor = -1;
    // From Start a search goes to the map, to the objects: there is what a name finds.
    set({ q: event.target.value, story: "", ...(state.area === "map" ? {} : { area: "map", level: "objects", check: "" }) });
  });
  $("#search").addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.target.value = "";
      set({ q: "" });
      $(".graph-canvas")?.focus();
    }
    if (event.key !== "Enter") return;
    const hits = S.matches(scene, state.q);
    if (!hits.length) return;
    cursor = (cursor + (event.shiftKey ? -1 : 1) + hits.length) % hits.length;
    set({ sel: scene.entries[hits[cursor]].node.id }).then(() => graph.center([hits[cursor]]));
  });
  $("#zoom").addEventListener("click", (event) => {
    const action = event.target.closest("button")?.dataset.zoom;
    if (action === "in") graph?.zoom(1.3);
    else if (action === "out") graph?.zoom(1 / 1.3);
    else if (action === "fit") graph?.fit();
    else if (action === "reset") graph?.zoom(100 / (parseInt($("#zoom-level").textContent, 10) || 100));
  });

  addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const typing = event.target.closest?.("input, select, textarea");
    if (event.key === "Escape") {
      if (openMenu) closeMenu();
      else if (typing) return;
      else if (state.area !== "map") return;
      else if (state.story) storyAct("end");
      else if (state.sel) set({ sel: "" });
      else if (atlas) up();
      return;
    }
    if (typing || !atlas || state.area === "setup") return;
    if (event.key === "/") {
      event.preventDefault();
      return $("#search").focus();
    }
    if (state.area !== "map") return;
    if (event.key === "Backspace") {
      if (up()) event.preventDefault();
    } else if (event.key === "[" || event.key === "]") turn(event.key === "[" ? -1 : 1);
    else if (["1", "2", "3", "4"].includes(event.key)) set({ form: S.FORMS[Number(event.key) - 1] });
    else if (event.key === "c" || event.key === "C") check();
    else if (event.key === "f" || event.key === "F") {
      event.preventDefault();
      showMenu($("#filter-button"));
    }
    else if (state.story && event.key === "ArrowRight") storyAct("next");
    else if (state.story && event.key === "ArrowLeft") storyAct("previous");
    else if (state.story && event.key === " " && !event.target.closest?.("#list")) {
      event.preventDefault();
      storyAct("play");
    }
  });

  // ---------------------------------------------------------- live updates
  async function reload(text) {
    $("#sync-button").className = "tool status menu busy";
    $("#sync-text").textContent = text;
    try {
      if (text !== "Reading" && LIVE) await call("refresh").catch(() => undefined);
      await load();
      if (LIVE) states = await call("compareStates").catch((error) => ({ repository: false, reason: error.message }));
      tiles = undefined;
      applied = { ...applied, key: undefined };
      await render();
    } catch (error) {
      message(`<b>The analysis failed.</b><span>${esc(error.message)}</span>`);
      $("#sync-text").textContent = "Failed";
    }
  }
  if (LIVE) {
    // From the extension: the source changed, show a view, or show the object of the editor.
    addEventListener("message", (event) => {
      const data = event.data;
      if (data?.type === "changed") {
        load().then(() => {
          tiles = undefined;
          applied = { ...applied, key: undefined };
          toast("The source changed; the map shows the new analysis.");
          return render();
        }).catch(() => {});
      }
      if (data?.type === "host-missing") message("<b>This page is the BC Atlas view as an MCP App.</b><span>It shows a project inside a chat client that renders MCP Apps. Open it from there, or use <code>bca export</code> for a file that stands alone.</span>");
      if (data?.type === "navigate" && typeof data.hash === "string") {
        location.hash = data.hash;
        state = readState();
        place = placeOf(state);
        render();
      }
      if (data?.type === "reveal" && typeof data.id === "string" && atlas && position.has(data.id)) {
        set({ area: "map", sel: data.id }).then(() => {
          const index = scene.place.get(data.id);
          if (index !== undefined) graph.center([index]);
        });
      }
    });
  }
  // Back and Forward of the browser, and an address that is typed or followed.
  const followAddress = () => {
    if (stateHash() === (location.hash || "#")) return;
    state = readState();
    place = placeOf(state);
    render();
  };
  addEventListener("popstate", followAddress);
  addEventListener("hashchange", followAddress);

  message("<b>Reading the AL source</b><span>Every object and what it does with the others.</span>");
  await reload("Reading");
})();
