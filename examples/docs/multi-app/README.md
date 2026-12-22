# multi-app

Quotes for customers, from the items of Contoso Core to the systems that take them over.

12 objects in 3 apps, 26 relations. Health passed: 0 errors, 1 warning, 7 info.

![Landscape](system.svg)

## Start here

1. **How it works**: the picture above, and [what is in it](views/landscape.md).
2. **[How it is connected](architecture.md)**: 3 apps, 4 namespaces, and what depends on what.
3. **Down the levels**: from the apps to each procedure, below.

## Levels

The system from the whole down to each procedure, on the levels of the map. Every page links one level up and one level down.

| Level | Count | Where |
| --- | ---: | --- |
| System | 1 | this page |
| Apps | 3 | [below](#apps) |
| Namespaces | 4 | [below](#namespaces) |
| Objects | 12 | from the pages of the apps and the namespaces |
| Procedures, triggers, and events |  | inside the page of each object |

## Apps

| App | Purpose | Version | Objects | Depends on | Findings |
| --- | --- | --- | ---: | --- | --- |
| [Contoso Core](apps/contoso-core.md) | Items and their prices. | 1.0.0.0 | 6 |  | 3 (info) |
| [Contoso Integration](apps/contoso-integration.md) | Exchange with other systems. | 1.0.0.0 | 2 | declared [Contoso Sales](apps/contoso-sales.md), objects that are not found, undeclared [Contoso Core](apps/contoso-core.md) | 3 (warning) |
| [Contoso Sales](apps/contoso-sales.md) | Quotes for customers. | 1.0.0.0 | 4 | declared [Contoso Core](apps/contoso-core.md) | 1 (info) |

## Namespaces

| Namespace | App | Objects | Depends on | Findings |
| --- | --- | ---: | --- | --- |
| [Contoso.Core.Items](namespaces/contoso-core-items.md) | Contoso Core | 3 |  |  |
| [Contoso.Core.Pricing](namespaces/contoso-core-pricing.md) | Contoso Core | 3 | depends on [Contoso.Core.Items](namespaces/contoso-core-items.md) | 3 (info) |
| [Contoso.Integration](namespaces/contoso-integration.md) | Contoso Integration | 2 | depends on [Contoso.Sales.Quotes](namespaces/contoso-sales-quotes.md), depends on [Contoso.Core.Items](namespaces/contoso-core-items.md) | 3 (warning) |
| [Contoso.Sales.Quotes](namespaces/contoso-sales-quotes.md) | Contoso Sales | 4 | depends on [Contoso.Core.Items](namespaces/contoso-core-items.md), depends on [Contoso.Core.Pricing](namespaces/contoso-core-pricing.md) | 1 (info) |

## Views

The same system on each level, in each viewpoint, and by each status: every view is a part of the one graph.

| View | Nodes | Relations | Shows |
| --- | ---: | ---: | --- |
| [Landscape](views/landscape.md) | 12 | 10 | How it works, from left to right: the application interfaces, the application components behind them, and the data objects. |
| [Apps](views/apps.md) | 4 | 4 | The apps of the workspace, the apps they depend on, and what they use of each other. |
| [Modules](views/modules.md) | 4 | 5 | Namespaces and what they use of each other. |
| [Objects](views/objects.md) | 13 | 30 | Every object and every relation between them. |
| [Information Structure](views/information.md) | 8 | 9 | Data objects and the code that reads, writes, relates, and extends them. |
| [Application Cooperation](views/cooperation.md) | 5 | 5 | Which application components call and run which, and which publish events others subscribe to. |
| [Application Structure](views/structure.md) | 2 | 1 | Application interfaces and what implements them. |
| [Application Usage](views/usage.md) | 5 | 4 | Pages and reports, and what they show, run, and contain. |
| [Motivation](views/motivation.md) | 17 | 15 | Why something has to change: the rules of the check as constraints, and the objects each has a finding on. |
| [Implementation and Deployment](views/implementation.md) | 17 | 12 | Where everything is written: the files of the source as artifacts, and the objects each realizes. |
| [Organization](views/organization.md) | 4 | 3 | Permission sets, as business roles, and what they permit and include. |
| [Health](views/health.md) | 13 | 30 | Each node in the color of its worst finding. |
| [Permissions](views/permissions.md) | 13 | 30 | What a permission set permits, and what none does. |
| [Coupling](views/coupling.md) | 13 | 30 | How much depends on a node and how much it depends on: stable, balanced, or unstable. |
| [Cohesion](views/cohesion.md) | 13 | 30 | How much the objects of a namespace or an app have to do with each other: the relations inside against the objects. |
| [Propagation](views/propagation.md) | 13 | 30 | How far a change reaches: the share of all objects that depend on a node, directly or through others. |
| [Visibility](views/visibility.md) | 13 | 30 | What is public, internal, or local. |

## Stories

Walks through the system, step by step.

- [What multi-app is](stories/system.md): The system from the outside in: how it works, then its apps, hubs, data, events, the user interface, and its health.
- [What to fix](stories/fix.md): 1 finding, the most severe first, each on the nodes it is about.

## Findings

[0 errors, 1 warning, 7 info](findings.md).

## Read from

| Source | What |
| --- | --- |
| AL source | 5 files with 12 objects |
| app.json | Contoso Core 1.0.0.0, Contoso Integration 1.0.0.0, Contoso Sales 1.0.0.0 |
| Symbol packages | none |
| Settings | no .bca.json; defaults |
| README | the repository, Contoso Core |

[layers.json](layers.json) lists what this folder holds.

_Generated by BC Atlas from the AL source. Do not edit; run `bca docs` again._
