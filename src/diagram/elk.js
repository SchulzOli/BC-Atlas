// ELK is a 1.6 MB script, and the memory it takes (about 50 MB) does not come
// back while its process lives, not even when it ran in a thread. So it runs in
// a process of its own, which starts with the first layout the cache does not
// have and ends when no more follow (releaseElk, or after a while). Where no process can be started, ELK runs
// in this one.
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";

const PROGRAM = fileURLToPath(new URL("./elk-process.js", import.meta.url));
/** How long the process waits for another layout, in milliseconds. */
const IDLE = 1000;

let helper;
let here;

async function layoutHere(graph) {
  here ??= import("elkjs/lib/elk.bundled.js").then(({ default: ELK }) => new ELK());
  return (await here).layout(graph);
}

function start() {
  // The options of this process (a loader, a profiler) are not for the helper.
  const child = fork(PROGRAM, [], { execArgv: [], stdio: "ignore" });
  const waiting = new Map();
  const own = { child, waiting, next: 0, idle: undefined };
  // An idle helper does not keep this process alive; one that works does.
  own.hold = () => {
    clearTimeout(own.idle);
    child.ref();
    child.channel?.ref();
  };
  own.rest = () => {
    child.unref();
    child.channel?.unref();
    own.idle = setTimeout(own.end, IDLE).unref();
  };
  own.end = () => {
    if (waiting.size) return;
    clearTimeout(own.idle);
    if (helper === own) helper = undefined;
    child.kill();
  };
  const lost = () => {
    clearTimeout(own.idle);
    if (helper === own) helper = undefined;
    for (const { graph, resolve } of waiting.values()) resolve(layoutHere(graph));
    waiting.clear();
  };
  child.on("message", ({ id, layout, error }) => {
    const request = waiting.get(id);
    if (!request) return;
    waiting.delete(id);
    if (!waiting.size) own.rest();
    if (error === undefined) request.resolve(layout);
    else request.reject(new Error(error));
  });
  child.on("error", lost);
  child.on("exit", lost);
  return own;
}

/** The layout of a graph, by ELK. */
export async function elkLayout(graph) {
  try {
    helper ??= start();
  } catch {
    return layoutHere(graph);
  }
  const own = helper;
  const id = own.next++;
  return new Promise((resolve, reject) => {
    own.waiting.set(id, { graph, resolve, reject });
    own.hold();
    // A helper that is gone answers with "error" or "exit" (see lost).
    own.child.send({ id, graph }, () => {});
  });
}

/** Ends the helper now, unless a layout is under way: what follows needs the memory. The next layout starts a new one. */
export function releaseElk() {
  helper?.end();
}
