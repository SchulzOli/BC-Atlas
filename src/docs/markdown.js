import { renderGuide } from "./render/markdown.js";
import { buildTask } from "./task.js";

/**
 * Renders one scenario as a Markdown guide.
 * @param options { catalog, language, captions }
 */
export function renderDocumentation(source, options = {}) {
  return renderGuide(buildTask(source, options));
}
