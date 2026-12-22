// ELK in a process of its own (started by src/diagram/elk.js): it gets a graph
// and answers with its layout. It ends with the process that started it.
import ELK from "elkjs/lib/elk.bundled.js";

const elk = new ELK();
process.on("message", async ({ id, graph }) => {
  const answer = await elk.layout(graph).then((layout) => ({ id, layout }), (error) => ({ id, error: String(error?.message ?? error) }));
  if (process.connected) process.send(answer);
});
