# Experiment: Microsoft's AL compiler as a second reader

BC Atlas reads AL with tree-sitter and resolves references by type and name.
This experiment asks what Microsoft's own compiler library
(`Microsoft.Dynamics.Nav.CodeAnalysis`, part of the NuGet package
`Microsoft.Dynamics.BusinessCentral.Development.Tools`) finds in the same
source, and what it costs. Nothing here is part of the product.

## Run it

Needs the .NET 8 SDK. The Microsoft package is downloaded, not committed; its
use is subject to Microsoft's license terms.

```bash
curl -L -o al.nupkg https://api.nuget.org/v3-flatcontainer/microsoft.dynamics.businesscentral.development.tools/18.1.43.24897/microsoft.dynamics.businesscentral.development.tools.18.1.43.24897.nupkg
unzip -q al.nupkg 'tools/net8.0/any/*' -d al
dotnet build -c Release -o out -p:AlTools=$PWD/al/tools/net8.0/any
dotnet out/extract.dll <app folder> compiler.json [<.alpackages folder>]
node compare.js <app folder> compiler.json
```

`extract` parses every `.al` file of one app, asks the semantic model for the
symbol behind every identifier, and writes the references between objects.
`compare.js` sets them against the edges between objects of BC Atlas.

## Result (BCApps, System Application, 1345 files, 1244 objects)

| | BC Atlas (tree-sitter) | Compiler library 18.1 |
|---|---:|---:|
| Time | 3 to 7 s for the whole atlas | 8.4 s for parse and references |
| Peak memory | | 367 MB |
| Syntax errors | 0 | 0 |
| Pairs of objects in the source that refer to each other | 3339 | 3530 |
| Found by both | 3335 | 3335 |
| Found by one only | 4 | 195 |
| References to objects outside the source | 1229, named but unresolved | none: 3004 times "table is missing" |

What only the compiler found:

| Count | What | Needs semantics |
|---:|---|---|
| 121 | `Enum::"X"`, `Page::"X"`, `Codeunit::"X"` and `"Enum"::Value` in expressions | no |
| 22 | Object properties such as `LookupPageId`, `CardPageId`, `TableNo` | no |
| 7 | Included permission sets, table relations, a qualified name | no |
| 30 | `Rec.Field::Value`: the enum behind a field | yes |
| 15 | Fields in filters and of table extensions, constants in filters | yes |

## Reading

- Where both have the source, tree-sitter and the compiler agree on 99.9 % of
  what BC Atlas finds; the compiler finds 5.5 % more, and three quarters of
  that is syntax BC Atlas can learn to read without a compiler.
- The compiler does not close the gap to the platform: without the System
  symbol package it resolves nothing there, and BC Atlas at least names what
  is missing.
- The library is usable from a small program: 90 lines, no private API.
- Not measured: a run with symbol packages, other apps than the System
  Application, and versions other than 18.1.

## What came of it

BC Atlas now reads what the comparison showed: the three rows that need no
semantics, and the enum behind a field (`Rec.Field::Value`), which it can
tell from the variables of an object and the fields of a table. Three faults
the comparison showed are fixed (a subscriber with a comment after its
attribute, a preprocessor line in a list of permission sets, a dot in the
quoted name of a qualified type). The same comparison afterwards:

| | BC Atlas | Compiler library |
|---|---:|---:|
| Pairs of objects in the source that refer to each other | 3519 | 3530 |
| Found by both | 3515 | 3515 |
| Found by one only | 4 | 15 |

The 15: fields in the link of a page part (9), constants in filters (4), and
a field a table extension adds (2). On all of BCApps the resolved references
went from 24280 to 28361.
