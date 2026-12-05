// `bca docs tag`: the documentation tags of AL UI tests. Drafts the tags of
// tests that have none, sets or removes one tag of a documented test, and
// lists the tags BC Atlas reads.
import { documentationGlossary } from "./tags.js";
import { suggestTags } from "./suggest.js";
import { planMetadataEdit, writeMetadataEdit } from "./al-ui-writer.js";
import { UsageError } from "../cli/errors.js";

/** "OWNER=Integration Ops" as { tag, value }; the value is optional for --unset. */
function assignment(text, needsValue) {
  const at = String(text).indexOf("=");
  const tag = (at < 0 ? String(text) : String(text).slice(0, at)).trim().replace(/^\[|\]$/gu, "");
  const value = at < 0 ? undefined : String(text).slice(at + 1);
  if (!tag) throw new UsageError(`"${text}" names no tag; write it as TAG=value`);
  if (needsValue && (value === undefined || value === "")) throw new UsageError(`--set ${text} has no value; write it as ${tag}=value`);
  return { tag, value };
}

/** Sets or removes one tag of a documented test. */
async function edit(input, values) {
  if (values.set !== undefined && values.unset !== undefined) throw new UsageError("--set and --unset change one tag each; use one of them");
  if (!values.id) throw new UsageError("--set and --unset need --id, the document ID of the test (bca docs --list shows them)");
  const remove = values.unset !== undefined;
  const { tag, value } = assignment(remove ? values.unset : values.set, !remove);
  const plan = await planMetadataEdit(input, values.id, { tag, value, qualifier: values.qualifier?.toUpperCase(), expectedFileHash: values.expectedHash, remove });
  if (values.dryRun) return void console.log(plan.preview);
  await writeMetadataEdit(plan);
  console.log(`${plan.changed ? "Updated" : "Unchanged"} ${plan.relativePath}#${plan.procedure}`);
  return undefined;
}

/** Drafts the tags of the tests without documentation. */
async function draft(input, values) {
  const drafts = await suggestTags(input, { procedure: values.procedure, write: Boolean(values.write) });
  if (!drafts.length) return void console.log("Every UI test is documented.");
  for (const item of drafts) {
    console.log(`${item.file}:${item.line} ${item.procedure}`);
    console.log(`  // [SCENARIO] ${item.scenario}`);
    if (item.when) console.log(`  // [WHEN] ${item.when}`);
  }
  console.log(values.write
    ? `Wrote ${drafts.length} draft(s). Read them, refine them with --set, and add [THEN] with what the user sees.`
    : `${drafts.length} draft(s). Run again with --write to put them into the AL files.`);
  return undefined;
}

export async function tagCommand(input, values = {}) {
  if (values.tags) {
    for (const item of documentationGlossary()) console.log(`[${item.tag}]\t${item.value}\t${item.cardinality}\t${item.description}`);
    return undefined;
  }
  if (values.set !== undefined || values.unset !== undefined) return edit(input, values);
  for (const name of ["id", "qualifier", "expectedHash", "dryRun"]) if (values[name] !== undefined && values[name] !== false) throw new UsageError(`--${name.replace(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`)} goes with --set or --unset`);
  return draft(input, values);
}
