// How much of an app is documented, in the source and by user guides: the
// share instead of a list of single findings, so the apps of a repository
// compare. Read by `bca docs` (src/app/layers.js) and `bca check`
// (src/health.js). Tests document the app and are not counted themselves.
import { isUserPage } from "./guides.js";

export const isTest = (object) => /^test/iu.test(object.metadata?.subtype ?? "");

/**
 * What an object is for, in the words of the source: its /// summary, else its teaching tip or its
 * description. The caption of a permission set is written to say what it permits.
 */
export const purposeOf = ({ type, metadata } = {}) => metadata?.documentation ?? metadata?.aboutText ?? metadata?.description ?? (type === "permissionset" ? metadata?.caption : undefined);

/** The procedures of an object other apps can call: the public ones of a public codeunit or an interface. */
export function publicApi(object) {
  if (!["codeunit", "interface"].includes(object.type) || (object.metadata?.access ?? "public") !== "public" || isTest(object)) return [];
  return (object.procedures ?? []).filter(({ kind, visibility }) => kind === "procedure" && (visibility ?? "public") === "public");
}

/** Whether an app is there to test others: it holds tests, and by its name or by what else is in it nothing a user works with. */
export function isTestApp(name, objects) {
  const tests = objects.filter(isTest).length;
  if (!tests) return false;
  return /(?:^|[^a-z])tests?(?:[^a-z]|$)/iu.test(name ?? "") || objects.every((object) => isTest(object) || (object.type === "codeunit" && tests * 2 >= objects.length));
}

/**
 * @param objects the objects of an app, or of several
 * @param guides what linkGuides() of src/guides.js returned; without it pages are not counted
 * @returns { objects, procedures, pages? }: each { documented, total }, and missing: the objects without a purpose
 */
export function documentationCoverage(objects, guides) {
  const counted = objects.filter((object) => !isTest(object));
  const share = (items, documented) => ({ documented: items.filter(documented).length, total: items.length });
  const uncovered = guides && new Set(guides.uncovered);
  return {
    objects: share(counted, purposeOf),
    procedures: share(counted.flatMap(publicApi), ({ metadata }) => metadata?.documentation),
    ...(uncovered ? { pages: share(counted.filter(isUserPage), ({ key }) => !uncovered.has(key)) } : {}),
    missing: counted.filter((object) => !purposeOf(object))
  };
}

/** "3 of 12 (25%)"; nothing when there is nothing to document. Never rounded up to all of them. */
export const shareText = ({ documented, total } = { total: 0 }) => (total ? `${documented.toLocaleString("en-US")} of ${total.toLocaleString("en-US")} (${Math.floor((documented / total) * 100)}%)` : "");
