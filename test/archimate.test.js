// ArchiMate is the one vocabulary: every node is an element and every relation
// a relationship of the Open Group exchange format, on every example.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ACCESS_TYPES, AL_TYPE_ELEMENTS, ELEMENTS, KIND_ELEMENTS, RELATION_RELATIONSHIPS, RELATIONSHIPS, elementOf, mappingTables, relationshipOf } from "../src/archimate.js";
import { createInside } from "../src/app/atlas.js";
import { Workspace } from "../src/app/workspace.js";
import { RELATION_STYLES, TYPE_STYLES } from "../src/styles.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** What is wrong with the ArchiMate names of a graph; nothing when all is well. */
export function archimateErrors({ nodes, relations }) {
  const errors = [];
  for (const node of nodes) {
    if (!ELEMENTS[node.element]) errors.push(`${node.id}: "${node.element}" is no ArchiMate element`);
    else if (node.layer !== ELEMENTS[node.element][0] || node.aspect !== ELEMENTS[node.element][1]) errors.push(`${node.id}: layer or aspect is not that of ${node.element}`);
  }
  for (const relation of relations) {
    if (!RELATIONSHIPS.includes(relation.relationship)) errors.push(`${relation.kind}: "${relation.relationship}" is no ArchiMate relationship`);
    if ((relation.relationship === "Access") !== (relation.access !== undefined) || (relation.access && !ACCESS_TYPES.includes(relation.access))) errors.push(`${relation.kind}: access type "${relation.access}"`);
  }
  return errors;
}

test("the mapping names only elements and relationships of the exchange format", () => {
  for (const [name, [element]] of Object.entries({ ...AL_TYPE_ELEMENTS, ...KIND_ELEMENTS })) assert.ok(ELEMENTS[element], `${name}: ${element}`);
  for (const [kind, [relationship, access]] of Object.entries(RELATION_RELATIONSHIPS)) {
    assert.ok(RELATIONSHIPS.includes(relationship), `${kind}: ${relationship}`);
    assert.equal(relationship === "Access", access !== undefined, `${kind}: only an Access relationship has an access type`);
    if (access) assert.ok(ACCESS_TYPES.includes(access), `${kind}: ${access}`);
  }
});

test("every AL type and every relation BC Atlas knows has an element or a relationship", () => {
  // The object types of the grammar (src/analyzer/syntax.js), what is inside an object, and the kinds of node.
  const syntax = readFileSync(path.join(root, "src", "analyzer", "syntax.js"), "utf8");
  const types = [...syntax.matchAll(/\["\w+_declaration", "(\w+)"\]/gu)].map(([, type]) => type);
  assert.ok(types.length >= 19, "the object types are read from the grammar table");
  // "system" is a system object of the platform, found on BCApps (scripts/bcapps.js).
  for (const type of [...types, "system", ...Object.keys(TYPE_STYLES).filter((type) => type !== "module")]) assert.ok(elementOf({ kind: "object", type }).element, type);
  const schema = JSON.parse(readFileSync(path.join(root, "schemas", "output.schema.json"), "utf8"));
  for (const kind of schema.$defs.node.properties.kind.enum.filter((kind) => !["object", "member"].includes(kind))) assert.ok(elementOf({ kind }).element, kind);
  // The relations of the source, and those the atlas adds.
  const atlas = readFileSync(path.join(root, "src", "app", "atlas.js"), "utf8");
  const added = [...atlas.match(/const ATLAS_RELATIONS = \{([\s\S]*?)\n\};/u)[1].matchAll(/^\s+(?:"([^"]+)"|(\w+)):/gmu)].map(([, quoted, plain]) => quoted ?? plain);
  assert.ok(added.includes("depends on") && added.includes("documents"));
  // And every way one app depends on another (src/graph/lenses/dependency.js).
  const dependency = readFileSync(path.join(root, "src", "graph", "lenses", "dependency.js"), "utf8");
  const depends = [...new Set([...dependency.matchAll(/"(declared(?:-unused)?|undeclared|unresolved|implicit|cross-module)"/gu)].map(([, kind]) => kind))];
  assert.equal(depends.length, 6);
  for (const kind of [...Object.keys(RELATION_STYLES), ...added, ...depends]) assert.ok(relationshipOf(kind).relationship, kind);
  // Without an entry there is no node and no relation: it fails, loudly.
  assert.throws(() => elementOf({ kind: "object", type: "newobjecttype" }), /No ArchiMate element for the AL type "newobjecttype"/u);
  assert.throws(() => elementOf({ kind: "newkind" }), /No ArchiMate element for the node kind "newkind"/u);
  assert.throws(() => relationshipOf("newrelation"), /No ArchiMate relationship for the relation "newrelation"/u);
});

test("every node and every relation of the examples carries an ArchiMate name", async () => {
  for (const example of ["purchasing-app", "warehouse-app", "multi-app"]) {
    const workspace = new Workspace(path.join(root, "examples", example), {}, { live: false });
    const atlas = await workspace.atlas();
    assert.ok(atlas.nodes.length && atlas.relations.length, example);
    assert.deepEqual(archimateErrors(atlas), [], example);
    // And from the inside: the procedures, triggers, and events of every object.
    for (const node of atlas.nodes.filter(({ kind, external }) => kind === "object" && !external)) {
      assert.deepEqual(archimateErrors(await createInside(workspace, node.id)), [], `${example}: inside ${node.label}`);
    }
  }
  const purchasing = await new Workspace(path.join(root, "examples", "purchasing-app"), {}, { live: false }).atlas();
  const element = (label, type) => purchasing.nodes.find((node) => node.label === label && node.type === type);
  assert.deepEqual([element("Purchase Request Mgt.", "codeunit").element, element("Purchase Request", "table").element, element("Purchase Requests", "page").element], ["ApplicationComponent", "DataObject", "ApplicationInterface"]);
  assert.deepEqual([element("Purchase Request", "table").layer, element("Purchase Request", "table").aspect], ["Application", "Passive Structure"]);
  assert.equal(purchasing.nodes.find(({ type }) => type === "permissionset").element, "BusinessRole");
  assert.deepEqual(purchasing.relations.find(({ kind }) => kind === "writes"), { kind: "writes", relationship: "Access", access: "Write", color: RELATION_STYLES.writes.color });
});

test("docs/archimate.md shows the mapping as it is in the code", () => {
  const page = readFileSync(path.join(root, "docs", "archimate.md"), "utf8").replaceAll("\r\n", "\n");
  for (const [name, table] of Object.entries(mappingTables())) assert.ok(page.includes(table), `the table of ${name} is up to date`);
});
