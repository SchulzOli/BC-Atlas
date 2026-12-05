import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { ACCESS_TYPES, ELEMENTS, RELATIONSHIPS, RELATION_RELATIONSHIPS } from "../src/archimate.js";
import { EXCHANGE_NAMESPACE, exchangeRelationship, permitted, renderExchange } from "../src/archimate-exchange.js";
import { Workspace } from "../src/app/workspace.js";

// `bca export --format archimate` writes the model as an ArchiMate Model
// Exchange File of the Open Group. The file of the multi-app example is checked
// here for what the schema asks, and against the schema itself where
// BCA_ARCHIMATE_XSD names archimate3_Model.xsd (the pipeline does).
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "src", "cli.js");
const example = (name) => path.join(root, "examples", name);

/** Validates a file against the schema of the Open Group with xmllint; undefined when no schema is named. */
function validate(file) {
  const schema = process.env.BCA_ARCHIMATE_XSD;
  if (!schema) return undefined;
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-xsd-"));
  try {
    // The schema imports the one of the xml namespace from w3.org: what it needs of it, without the network.
    writeFileSync(path.join(directory, "xml.xsd"), '<?xml version="1.0"?>\n<xs:schema targetNamespace="http://www.w3.org/XML/1998/namespace" xmlns:xs="http://www.w3.org/2001/XMLSchema"><xs:attribute name="lang" type="xs:language"/></xs:schema>\n');
    writeFileSync(path.join(directory, "catalog.xml"), `<?xml version="1.0"?>\n<catalog xmlns="urn:oasis:names:tc:entity:xmlns:xml:catalog"><system systemId="http://www.w3.org/2001/xml.xsd" uri="${pathToFileURL(path.join(directory, "xml.xsd"))}"/><uri name="http://www.w3.org/2001/xml.xsd" uri="${pathToFileURL(path.join(directory, "xml.xsd"))}"/></catalog>\n`);
    const result = spawnSync("xmllint", ["--noout", "--nonet", "--schema", schema, file], { encoding: "utf8", env: { ...process.env, XML_CATALOG_FILES: path.join(directory, "catalog.xml") } });
    assert.equal(result.error, undefined, "BCA_ARCHIMATE_XSD is set: xmllint has to be installed");
    return `${result.stdout}${result.stderr}`;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

const attribute = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`, "u").exec(tag)?.[1];

test("the model of the multi-app example is an ArchiMate exchange file", async () => {
  const atlas = await new Workspace(example("multi-app"), {}, { live: false }).atlas();
  const model = renderExchange(atlas);
  const { xml } = model;
  assert.match(xml, new RegExp(`^<\\?xml version="1\\.0" encoding="UTF-8"\\?>\\n<model xmlns="${EXCHANGE_NAMESPACE.replaceAll(".", "\\.")}"`, "u"));
  // The parts of a model in the order of the schema.
  const order = ["<name ", "<documentation ", "<elements>", "<relationships>", "<organizations>", "<propertyDefinitions>", "</model>"].map((part) => xml.indexOf(part));
  assert.ok(order.every((at, index) => at > 0 && (!index || at > order[index - 1])), "name, documentation, elements, relationships, organizations, propertyDefinitions");

  // Every node of the map is an element of a type the format has; the rules of the check are not part of the model.
  const elements = [...xml.matchAll(/<element [^>]*>/gu)].map(([tag]) => ({ id: attribute(tag, "identifier"), type: attribute(tag, "xsi:type") }));
  const nodes = atlas.nodes.filter((node) => node.kind !== "rule");
  assert.equal(elements.length, nodes.length);
  assert.equal(model.elements, nodes.length);
  assert.deepEqual(elements.map(({ type }) => type), nodes.map(({ element }) => element));
  assert.ok(elements.every(({ type }) => ELEMENTS[type]));
  for (const type of ["ApplicationComponent", "ApplicationInterface", "DataObject", "BusinessRole"]) assert.ok(elements.some((element) => element.type === type), type);

  // An identifier is an xs:ID and there is one of each; every reference names one.
  const identifiers = [...xml.matchAll(/\sidentifier="([^"]*)"/gu)].map(([, id]) => id);
  assert.ok(identifiers.every((id) => /^[A-Za-z_][\w.-]*$/u.test(id)));
  assert.equal(new Set(identifiers).size, identifiers.length);
  const known = new Set(identifiers);
  for (const [, , reference] of xml.matchAll(/\s(source|target|identifierRef|propertyDefinitionRef)="([^"]*)"/gu)) assert.ok(known.has(reference), reference);

  // Every relationship is one of the format, between two elements ArchiMate has it for.
  const typeOf = new Map(elements.map(({ id, type }) => [id, type]));
  const relationships = [...xml.matchAll(/<relationship [^>]*>/gu)].map(([tag]) => ({ type: attribute(tag, "xsi:type"), source: attribute(tag, "source"), target: attribute(tag, "target"), access: attribute(tag, "accessType") }));
  assert.equal(relationships.length, model.relationships);
  for (const { type, source, target, access } of relationships) {
    assert.ok(RELATIONSHIPS.includes(type), type);
    assert.ok(permitted(type, typeOf.get(source), typeOf.get(target)), `${type} from ${typeOf.get(source)} to ${typeOf.get(target)}`);
    assert.equal(type === "Access", ACCESS_TYPES.includes(access), "an Access says how it accesses, and nothing else does");
  }
  for (const type of ["Serving", "Access", "Triggering", "Composition", "Association"]) assert.ok(relationships.some((relationship) => relationship.type === type), type);
  // The same model every time: the identifiers come from the names.
  assert.equal(renderExchange(await new Workspace(example("multi-app"), {}, { live: false }).atlas()).xml, xml);

  // The folders: the apps with their namespaces.
  assert.match(xml, /<organizations><item><label xml:lang="en">Apps<\/label><item><label xml:lang="en">Contoso Core<\/label>/u);
  assert.match(xml, /<item><label xml:lang="en">Contoso\.Core\.Items<\/label><item identifierRef="id-/u);
});

test("a relation ArchiMate does not have between two elements is an Association that says what it was", () => {
  const [codeunit, table, page, role, guide] = ["ApplicationComponent", "DataObject", "ApplicationInterface", "BusinessRole", "BusinessProcess"].map((element) => ({ element }));
  // A uses B is "B serves A".
  assert.deepEqual(exchangeRelationship("uses", page, codeunit), { relationship: "Serving", reversed: true });
  assert.deepEqual(exchangeRelationship("reads", codeunit, table), { relationship: "Access", access: "Read", reversed: false });
  assert.deepEqual(exchangeRelationship("source", page, table), { relationship: "Access", access: "ReadWrite", reversed: false });
  assert.deepEqual(exchangeRelationship("documents", guide, page), { relationship: "Serving", reversed: true });
  assert.deepEqual(exchangeRelationship("includes", role, role), { relationship: "Aggregation", reversed: false });
  // A data object neither serves nor triggers: it is accessed.
  assert.deepEqual(exchangeRelationship("uses", codeunit, table), { relationship: "Association", reversed: false, as: "Serving" });
  assert.deepEqual(exchangeRelationship("calls", codeunit, table), { relationship: "Association", reversed: false, as: "Triggering" });
  assert.deepEqual(exchangeRelationship("extends", page, table), { relationship: "Association", reversed: false, as: "Specialization" });
  assert.equal(permitted("Access", "DataObject", "ApplicationComponent"), false, "data does not access");
  assert.equal(permitted("Specialization", "DataObject", "DataObject"), true);
  assert.equal(permitted("Association", "Constraint", "DataObject"), true);
  // Every relation of the graph has an answer between any two elements BC Atlas writes.
  for (const kind of Object.keys(RELATION_RELATIONSHIPS)) {
    for (const from of [codeunit, table, page, role, guide]) {
      for (const to of [codeunit, table, page, role, guide]) {
        const made = exchangeRelationship(kind, from, to);
        const [source, target] = made.reversed ? [to, from] : [from, to];
        assert.ok(permitted(made.relationship, source.element, target.element), `${kind} from ${from.element} to ${to.element}`);
      }
    }
  }
});

test("bca export --format archimate writes a file that validates against the schema of the Open Group", () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-exchange-"));
  try {
    for (const name of ["multi-app", "purchasing-app", "warehouse-app"]) {
      const file = path.join(directory, `${name}.xml`);
      const result = spawnSync(process.execPath, [cli, "export", example(name), "--format", "archimate", "-o", file], { encoding: "utf8" });
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /\d+ element\(s\), \d+ relationship\(s\)/u);
      assert.match(readFileSync(file, "utf8"), /<model xmlns="http:\/\/www\.opengroup\.org\/xsd\/archimate\/3\.0\/"/u);
      const validation = validate(file);
      if (validation !== undefined) assert.match(validation, / validates\s*$/u, validation);
    }
    // The user guides are business processes, served by the pages they show.
    assert.match(readFileSync(path.join(directory, "purchasing-app.xml"), "utf8"), /xsi:type="BusinessProcess"><name xml:lang="en">Create a new Purchase Request<\/name>/u);
    // The name of the file says the format; --open is of the HTML file.
    const named = spawnSync(process.execPath, [cli, "export", example("multi-app"), "-o", path.join(directory, "named.xml")], { encoding: "utf8" });
    assert.equal(named.status, 0, named.stderr);
    assert.match(readFileSync(path.join(directory, "named.xml"), "utf8"), /^<\?xml/u);
    const open = spawnSync(process.execPath, [cli, "export", example("multi-app"), "--format", "archimate", "--open", "apps", "-o", path.join(directory, "open.xml")], { encoding: "utf8" });
    assert.equal(open.status, 2);
    assert.match(open.stderr, /--open says where the HTML file opens/u);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
