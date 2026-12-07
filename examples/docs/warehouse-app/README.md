# BC Atlas Warehouse Example

9 objects in 1 app, 29 relations. Health passed: 0 errors, 0 warnings, 2 info.

![Landscape](system.svg)

## Start here

1. **How it works**: the picture above, and [what is in it](views/landscape.md).
2. **[How it is connected](architecture.md)**: 1 app, 3 namespaces, and what depends on what.
3. **Down the levels**: from the apps to each procedure, below.

## Levels

The system from the whole down to each procedure, on the levels of the map. Every page links one level up and one level down.

| Level | Count | Where |
| --- | ---: | --- |
| System | 1 | this page |
| Apps | 1 | [below](#apps) |
| Namespaces | 3 | [below](#namespaces) |
| Objects | 9 | from the pages of the apps and the namespaces |
| Procedures, triggers, and events |  | inside the page of each object |

## Apps

| App | Version | Objects | Depends on | Findings |
| --- | --- | ---: | --- | --- |
| [BC Atlas Warehouse Example](apps/bc-atlas-warehouse-example.md) | 1.0.0.0 | 9 |  | 2 (info) |

## Namespaces

| Namespace | App | Objects | Depends on | Findings |
| --- | --- | ---: | --- | --- |
| [BCA.Example.Automation](namespaces/bca-example-automation.md) | BC Atlas Warehouse Example | 2 | depends on [BCA.Example.Inventory](namespaces/bca-example-inventory.md), depends on [BCA.Example.UI](namespaces/bca-example-ui.md) |  |
| [BCA.Example.Inventory](namespaces/bca-example-inventory.md) | BC Atlas Warehouse Example | 4 |  | 2 (info) |
| [BCA.Example.UI](namespaces/bca-example-ui.md) | BC Atlas Warehouse Example | 3 | depends on [BCA.Example.Inventory](namespaces/bca-example-inventory.md) |  |

## Views

The same system on each level, in each viewpoint, and by each status: every view is a part of the one graph.

| View | Nodes | Relations | Shows |
| --- | ---: | ---: | --- |
| [Landscape](views/landscape.md) | 7 | 6 | How it works, from left to right: the application interfaces, the application components behind them, and the data objects. |
| [Apps](views/apps.md) | 1 | 0 | The apps of the workspace, the apps they depend on, and what they use of each other. |
| [Modules](views/modules.md) | 3 | 3 | Namespaces and what they use of each other. |
| [Objects](views/objects.md) | 9 | 21 | Every object and every relation between them. |
| [Information Structure](views/information.md) | 5 | 5 | Data objects and the code that reads, writes, relates, and extends them. |
| [Application Cooperation](views/cooperation.md) | 3 | 2 | Which application components call and run which, and which publish events others subscribe to. |
| [Application Structure](views/structure.md) | 3 | 3 | Application interfaces and what implements them. |
| [Application Usage](views/usage.md) | 7 | 6 | Pages and reports, and what they show, run, and contain. The user guides from the AL UI tests show which pages they document. |
| [Business Process Cooperation](views/process.md) | 5 | 5 | Who does what: the business roles, the processes the user guides tell in their order, and the pages that serve each. |
| [Motivation](views/motivation.md) | 5 | 4 | Why something has to change: the rules of the check as constraints, and the objects each has a finding on. |
| [Implementation and Deployment](views/implementation.md) | 13 | 9 | Where everything is written: the files of the source as artifacts, and the objects each realizes. |
| [Organization](views/organization.md) | 6 | 6 | Permission sets, as business roles, and what they permit and include. |
| [Health](views/health.md) | 9 | 21 | Each node in the color of its worst finding. |
| [Guide reach](views/guides.md) | 9 | 21 | What a user guide documents, what it reaches from there, and what no guide reaches. |
| [Permissions](views/permissions.md) | 9 | 21 | What a permission set permits, and what none does. |
| [Coupling](views/coupling.md) | 9 | 21 | How much depends on a node and how much it depends on: stable, balanced, or unstable. |
| [Cohesion](views/cohesion.md) | 9 | 21 | How much the objects of a namespace or an app have to do with each other: the relations inside against the objects. |
| [Propagation](views/propagation.md) | 9 | 21 | How far a change reaches: the share of all objects that depend on a node, directly or through others. |
| [Visibility](views/visibility.md) | 9 | 21 | What is public, internal, or local. |

## Stories

Walks through the system, step by step.

- [What BC Atlas Warehouse Example is](stories/system.md): The system from the outside in: how it works, then its apps, hubs, data, events, the user interface, and its health.
- [What to fix](stories/fix.md): 2 findings, the most severe first, each on the nodes it is about.
- [Inbound warehouse request](stories/journey-inbound-warehouse-request.md): The end-to-end journey "Inbound warehouse request": 2 stages, each a user guide and the pages it uses.

## Findings

[0 errors, 0 warnings, 2 info](findings.md).

## Read from

| Source | What |
| --- | --- |
| AL source | 4 files with 9 objects |
| app.json | BC Atlas Warehouse Example 1.0.0.0 |
| Symbol packages | none |
| Settings | no .bca.json; defaults |

[layers.json](layers.json) lists what this folder holds.

_Generated by BC Atlas from the AL source. Do not edit; run `bca docs` again._
