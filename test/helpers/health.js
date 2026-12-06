// What `bca check` finds, as JSON for the tests: the health report itself.
// The CLI writes text, Markdown, and SARIF; this prints the report they render.
// Usage: node test/helpers/health.js <project> [options of bca check]
import { createCapabilities, findCommand } from "../../src/capabilities.js";
import { parseCommandArgs } from "../../src/cli/args.js";
import { describeError } from "../../src/cli/errors.js";
import { runHealthCheck } from "../../src/commands/check.js";

try {
  const { input, values } = parseCommandArgs(findCommand(createCapabilities("0"), "check"), process.argv.slice(2));
  const { report } = await runHealthCheck(input, values);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  process.exitCode = report.passed ? 0 : 1;
} catch (error) {
  console.error(`bca: ${describeError(error)}`);
  process.exitCode = error?.exitCode ?? 1;
}
