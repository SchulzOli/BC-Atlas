# Architecture health checks

`bca check` turns the analyzed project into a short list of findings and an
exit code, so dependency rules can block a pull request like a failing test.

```sh
bca check ./app
```

```text
BC Atlas health check - BC Atlas Warehouse Example 1.0.0.0

Read from
  AL source         4 files with 9 objects
  app.json          BC Atlas Warehouse Example 1.0.0.0
  Symbol packages   none
  Settings          no .bca.json; defaults

  Files          4
  Objects        9 (codeunit 3, enum 1, interface 1, page 1, ...)
  Relationships  28 (uses 8, permits 6, writes 5, reads 4, ...)
  Unresolved     0
  Cycles         0

Documented in the source
  BC Atlas Warehouse Example  objects 0 of 8 (0%), public procedures 0 of 3 (0%)

Most connected objects
  codeunit 50101 Warehouse Processor               in   4  out   2
  ...

Findings
  INFO   undocumented-public-api  codeunit 50101 Warehouse Processor: 2 public procedure(s) without a /// summary: Process, Process (Inventory.al:35)
  INFO   undocumented-public-api  interface Handles Warehouse Activity: 1 public procedure(s) without a /// summary: Process (Inventory.al:5)

Result: PASSED - 0 error(s), 0 warning(s), 2 info (fail on: error)
```

The report names what it read, and every finding is a line with its
severity and its rule. A hint that many findings of a rule share is said once,
below the last of them (`These 2: ...`).

**Documented in the source** compares the apps of the repository: how many
objects say what they are for, and how many public procedures have a `///`
summary. With `check.documentation` it also counts the pages with a user
guide. It is a number, not a rule: it never fails the check. Tests and apps
of tests are not counted. In the JSON report it is `documentation`.

## Rules

Every rule is about one of three things, and Start tells the state by them:
**stability** (cycles, fan-in and fan-out, undeclared and forbidden
dependencies, contracts, and contexts), **security** (permissions), and
**quality** (everything else: documentation, objects without relations,
references, and what could not be read).

| Rule | Default severity | Trigger |
| --- | --- | --- |
| `parse-error` | error | A file has a syntax error and was read only in part: what is in it may be missing on the map. Fix the syntax in the AL editor. |
| `forbidden-dependency` | from the policy | A dependency matches a `forbiddenDependencies` rule. |
| other diagnostics | warning or error | Analysis diagnostics such as unreadable symbol packages. |
| `undeclared-app-dependency` | warning | An app uses another without naming it in the `dependencies` of its `app.json`; the AL compiler does not build it. One finding per pair of apps, on the first line that uses the other app. Configure with `check.undeclaredDependencies`. |
| `dependency-cycle` | warning | Objects depend on each other in a cycle. A circle of a few objects is named whole; a knot of many is counted by what its objects are and named by its shortest circle, where to cut first. The finding is on every object of the cycle. Configure with `check.cycles`. |
| `high-fan-in` | warning | More than `maxFanIn` distinct objects depend on one object. |
| `high-fan-out` | warning | One object depends on more than `maxFanOut` distinct objects. |
| `contract-fallback` | info; warning for configured expectations | A resolved enum implementation or inherited interface default has an empty body, a constant `true` return, or a conditional path that can complete without an error. Configure `check.contractExpectations` to make the selected methods warnings. |
| `context-responsibility` | info; warning for direct effects forbidden by policy | An explicitly selected context has record reads/writes, temporary writes, commits, resolved calls, selected role responsibilities, in-memory global assignments, or bounded indirect effect candidates. Configure `check.contexts` and its `forbid` list to assert selected responsibilities. |
| `undocumented-public-api` | info | Public procedures of public codeunits and interfaces without a `///` summary. `Access = Internal` objects and test codeunits are not API. |
| `page-without-guide` | off; opt in with `check.documentation` | A page a user opens (not a part, an API page, or a role center) that no user guide from the AL UI tests shows. On the page, with what to write. |
| `undocumented-ui-test` | off; opt in with `check.documentation` | A UI test that drives a `TestPage` but has no `// [SCENARIO]`, so it documents nothing. On the test. |
| `table-without-permission` | off; opt in with `check.severities` | A table of the project that no permission set permits, where the project has permission sets of its own: no user can read or write its data. Not a temporary table, and not where a permission set permits by a wildcard (`tabledata * = R`). On the table. |
| `orphan-objects` | info | Objects without any relationship. |
| `unresolved-references` | info | References to objects outside the analyzed source. Add `.alpackages` symbols to resolve them. A wildcard permission (`tabledata * = R`) is not one. |

`undocumented-public-api` reports once per object and lists the procedures,
so a large app does not flood the results.

Every rule can be set to `error`, `warning`, `info`, or `off` by its name
in `check.severities`: `off` takes its findings away, a level gives them
that severity. `cycles` and `undeclaredDependencies` set their rule under
their own name, and `documentation` sets both rules about the user guides
at once.

```json
{ "check": { "severities": { "undocumented-public-api": "warning", "high-fan-out": "off" } } }
```

**Setup** of the view lists every rule with its definition, its severity,
its threshold, and its findings. In VS Code each of them is a control: a
change is shown as the lines of `.bca.json` it changes, and written when
you confirm. Turning a rule off is one line of the file.

BC Atlas does not repeat what the AL analyzers check: DataClassification,
ToolTips, `ObsoleteTag` and `ObsoleteReason`, or cyclomatic complexity.

`contract-fallback` is based on supported source structure, not a proof of
runtime behavior or a business obligation. Direct `Error` calls,
conditional behavior, delegation, and unknown bodies remain distinct; an
unresolved helper or symbol-only body is never promoted to a proven silent
success. Findings include `basis`, `resolution`, primary and supporting source
locations, and `limitations`. Unknown-value enum implementations are not used
as ordinary fallbacks.

`context-responsibility` runs only for objects explicitly selected by
`check.contexts`. The health report includes `contextResponsibilities.summaries`
with direct effects, bounded indirect candidates, resolved calls, selected
planning/partner-resolution roles, explicitly selected lazy-read methods, and
traversal limitations. `maxCallDepth` defaults to `3`. Temporary writes,
permission grants, and in-memory assignments are not persistent writes;
unknown temporary state stays uncertain. Planning and partner resolution are
never inferred from method names. Read-only lazy reads are informational and
permitted unless `"lazy-reads"` is explicitly forbidden. With no
`check.contexts` setting, the report shape is unchanged.

## Fail levels

`--fail-on` selects the lowest severity that fails the command:

| Value | Fails on |
| --- | --- |
| `error` (default) | errors |
| `warning` | errors and warnings (same as `--strict`) |
| `info` | any finding |
| `never` | nothing; report only |

## Output formats

```sh
bca check                                # text, for the terminal and the job log
bca check --format markdown -o health.md # for PR comments or job summaries
bca check --format sarif -o bca.sarif    # GitHub code scanning, Azure DevOps
```

The MCP tool `bc_atlas_check` returns the health report itself: `passed`,
`failOn`, `thresholds`, `summary` (apps, files, objects, relationships,
unresolved references, cycles, and object and relationship counts), `counts`,
`hubs`, and `findings`, with the complete evidence arrays and any
`limitations`.

Findings are ordered deterministically by severity, rule, then message. Text
and Markdown display the primary location plus up to four supporting locations
per finding. When more evidence exists, they state how many items were
omitted; limitations remain visible. SARIF uses the primary
location for the finding and emits file-backed supporting evidence as
`relatedLocations`, with `limitations` in result properties.

## Configure

```json
{
  "check": {
    "failOn": "warning",
    "cycles": "error",
    "undeclaredDependencies": "error",
    "maxFanIn": 30,
    "maxFanOut": 20,
    "severities": { "undocumented-public-api": "warning" },
    "contractExpectations": [
      {
        "interface": "object:interface:IPipelineStep",
        "methods": ["Execute"]
      }
    ],
    "contexts": [
      {
        "object": "object:codeunit:EDIPlatformContext",
        "maxCallDepth": 3,
        "roles": {
          "planning": ["object:codeunit:EDIPipelinePlanFactory"],
          "partnerResolution": ["object:codeunit:EDIPartnerContextResolver"]
        },
        "lazyReadMethods": ["TryGetExchange()"],
        "forbid": ["persistent-writes", "commits"]
      }
    ]
  },
  "forbiddenDependencies": [
    {
      "from": "Contoso.Core:**",
      "to": "Contoso.UI:**",
      "severity": "error",
      "message": "Core must not depend on UI"
    }
  ]
}
```

Command-line options override the `check` section. Patterns in
`forbiddenDependencies` match `Namespace:ObjectType:ObjectName`. See
[configuration](./configuration.md#configure-health-checks-and-reports) for
contract expectation and context selector validation details.
