import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));

test("the npm package and the VS Code extension are released under one version", () => {
  const version = read("package.json").version;
  assert.equal(read("vscode/package.json").version, version, "set both with npm run version:set -- <version>");
  for (const file of ["package-lock.json", "vscode/package-lock.json"]) {
    const lock = read(file);
    assert.equal(lock.version, version, `${file} is out of date`);
    assert.equal(lock.packages[""].version, version, `${file} is out of date`);
  }
});

test("the grammar that ships is the one of the package Dependabot watches", () => {
  const packaged = new URL("../node_modules/@sshadows/tree-sitter-al/", import.meta.url);
  const { version } = JSON.parse(readFileSync(new URL("package.json", packaged), "utf8"));
  const fix = "run npm run update:grammar, then the tests";
  assert.equal(read("package.json").devDependencies["@sshadows/tree-sitter-al"], version, "the version is pinned exactly");
  assert.ok(readFileSync(new URL("../vendor/tree-sitter-al.wasm", import.meta.url)).equals(readFileSync(new URL("tree-sitter-al.wasm", packaged))),
    `vendor/tree-sitter-al.wasm is not tree-sitter-al ${version}: ${fix}`);
  assert.match(readFileSync(new URL("../vendor/README.md", import.meta.url), "utf8"), new RegExp(`Pinned version: \`v${version.replaceAll(".", "\\.")}\``, "u"),
    `vendor/README.md names another version: ${fix}`);
});
