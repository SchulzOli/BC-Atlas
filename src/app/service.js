// What the BC Atlas view and the editor can ask for, independent of the
// transport: the VS Code extension calls it through a worker process
// (worker.js), and tests call it directly. Every method takes one plain
// object and returns JSON.


export function createService(workspace) {
  const methods = {
    overview: () => workspace.overview(),
    health: () => workspace.healthReport(),
    objects: () => workspace.objects(),
    object: async ({ id } = {}) => {
      const object = await workspace.object(String(id ?? ""));
      if (!object) throw new Error("object not found");
      return object;
    },
    atlas: () => workspace.atlas(),
    inside: async ({ id } = {}) => {
      const inside = await workspace.inside(String(id ?? ""));
      if (!inside) throw new Error("object not found");
      return inside;
    },
    docs: async () => {
      const docs = await workspace.docs();
      return docs ? { path: docs.path, scenarios: docs.scenarios } : { scenarios: 0 };
    },
    // Keeps a filter of the map in .bca.json, or removes it (without `filter`).
    saveFilter: ({ name, filter } = {}) => workspace.saveFilter(name, filter),
    // Changes one setting of .bca.json; without `write` it only says which lines would change.
    changeSetting: ({ setting, value, write } = {}) => workspace.changeSetting(setting, value, { write: write === true }),
    // Git: the states the map can be compared with, and comparing with one of them ("" for none) in this session.
    compareStates: () => workspace.compareStates(),
    compare: ({ against } = {}) => workspace.compare(against),
    refresh: () => {
      workspace.reset();
      return { generation: workspace.generation, updatedAt: workspace.updatedAt };
    }
  };
  return {
    methods: Object.keys(methods),
    async call(method, params) {
      if (!Object.hasOwn(methods, method)) throw new Error(`unknown method "${method}"`);
      return methods[method](params ?? {});
    }
  };
}
