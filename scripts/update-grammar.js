#!/usr/bin/env node

// Copies the AL grammar from the package that names its version
// (@sshadows/tree-sitter-al, a devDependency) to vendor/, where it ships.
// Dependabot proposes a new version of the package; this makes it the grammar
// BC Atlas reads with: npm install, then npm run update:grammar, then the tests.
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const manifestPath = require.resolve("@sshadows/tree-sitter-al/package.json");
const { version } = JSON.parse(await fs.readFile(manifestPath, "utf8"));
const vendor = fileURLToPath(new URL("../vendor/", import.meta.url));

const bytes = await fs.readFile(path.join(path.dirname(manifestPath), "tree-sitter-al.wasm"));
await fs.writeFile(path.join(vendor, "tree-sitter-al.wasm"), bytes);

const readme = path.join(vendor, "README.md");
const text = await fs.readFile(readme, "utf8");
await fs.writeFile(readme, text.replace(/(- Pinned version: `)v[^`]+(`)/u, `$1v${version}$2`));
console.log(`vendor/tree-sitter-al.wasm is tree-sitter-al ${version} (${bytes.length} bytes)`);
