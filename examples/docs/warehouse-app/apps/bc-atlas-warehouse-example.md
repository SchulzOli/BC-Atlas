# App BC Atlas Warehouse Example

[System](../README.md) › Apps

The app BC Atlas Warehouse Example holds 9 objects (3 codeunits, 1 enum, 1 interface, 1 page, 1 pageextension, 1 permissionset, 1 table). It depends on no other app, and none depends on it.

| Fact | Value |
| --- | --- |
| Publisher | BC Atlas contributors |
| Version | 1.0.0.0 |
| Runtime | 13.0 |
| Objects | 9 |

![BC Atlas Warehouse Example](bc-atlas-warehouse-example.svg)

## In depth

| Page | Holds |
| --- | --- |
| [Data model](bc-atlas-warehouse-example/data.md) | Its tables, how they refer to each other, and what writes them |
| [Flows](bc-atlas-warehouse-example/flows.md) | What happens from an action, an event, or a run in the background |
| [Permissions](bc-atlas-warehouse-example/permissions.md) | What each permission set lets its users do |
| [Public and internal](bc-atlas-warehouse-example/visibility.md) | What other apps can use, and what stays inside |

## Entry points

What a user finds with the search of Business Central, and the role centers.

| Object | Type | Category |
| --- | --- | --- |
| [Warehouse Requests](../objects/page-50110-warehouse-requests.md) | page | Lists |

## User guides

How it is used, from the AL UI tests.

- [Create a new Warehouse Request](../guides/warehouse-request-create.md) (Purchasing Agent)
- [Process an existing warehouse request from the request list](../guides/warehouse-request-process.md) (Warehouse Worker)

## Data

The tables of the app, the most used first.

| Table | Fields | Used by |
| --- | ---: | ---: |
| [Warehouse Request](../objects/table-50100-warehouse-request.md) | 3 | 4 |

## For other apps

What is public: another app can call it, subscribe to it, or implement it.

### Events

| Object | Events |
| --- | --- |
| [Warehouse Processor](../objects/codeunit-50101-warehouse-processor.md) | `OnRequestProcessed` |

### Interfaces and extensible enums

| Object | Type |
| --- | --- |
| [Handles Warehouse Activity](../objects/interface-handles-warehouse-activity.md) | interface |

### Public procedures

| Codeunit | Procedures |
| --- | --- |
| [Warehouse Processor](../objects/codeunit-50101-warehouse-processor.md) | `Process` |

## Namespaces

[BCA.Example.Automation](../namespaces/bca-example-automation.md), [BCA.Example.Inventory](../namespaces/bca-example-inventory.md), [BCA.Example.UI](../namespaces/bca-example-ui.md)

## Documentation

| Objects with a purpose | Public procedures with a summary | Pages with a user guide |
| --- | --- | --- |
| 0 of 8 (0%) | 0 of 3 (0%) | 1 of 1 (100%) |

Describe first, with a `/// <summary>` in the source (the most used first): [codeunit 50101 Warehouse Processor](../objects/codeunit-50101-warehouse-processor.md), [table 50100 Warehouse Request](../objects/table-50100-warehouse-request.md), [page 50110 Warehouse Requests](../objects/page-50110-warehouse-requests.md), [interface Handles Warehouse Activity](../objects/interface-handles-warehouse-activity.md), [codeunit 50120 Warehouse Notifications](../objects/codeunit-50120-warehouse-notifications.md), [enum 50102 Warehouse Handler](../objects/enum-50102-warehouse-handler.md), [pageextension 50111 Warehouse Request Ext.](../objects/pageextension-50111-warehouse-request-ext.md), [permissionset 50121 WAREHOUSE PROCESS](../objects/permissionset-50121-warehouse-process.md).

## Objects

| Object | Purpose | Type | ID | Namespace | Lines | Uses | Used by | Findings |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | --- |
| [Warehouse Processor](../objects/codeunit-50101-warehouse-processor.md) |  | codeunit | 50101 | BCA.Example.Inventory | 32 | 2 | 4 | 1 (info) |
| [Warehouse Notifications](../objects/codeunit-50120-warehouse-notifications.md) |  | codeunit | 50120 | BCA.Example.Automation | 12 | 1 | 1 |  |
| [WarehouseUITests](../objects/codeunit-50122-warehouseuitests.md) | Verifies and documents the primary warehouse request workflows through the user interface. | codeunit | 50122 | BCA.Example.UI | 86 | 2 | 0 |  |
| [Warehouse Handler](../objects/enum-50102-warehouse-handler.md) |  | enum | 50102 | BCA.Example.Inventory | 7 | 2 | 0 |  |
| [Handles Warehouse Activity](../objects/interface-handles-warehouse-activity.md) |  | interface |  | BCA.Example.Inventory | 4 | 0 | 2 | 1 (info) |
| [Warehouse Requests](../objects/page-50110-warehouse-requests.md) |  | page | 50110 | BCA.Example.UI | 58 | 2 | 3 |  |
| [Warehouse Request Ext.](../objects/pageextension-50111-warehouse-request-ext.md) |  | pageextension | 50111 | BCA.Example.UI | 3 | 1 | 0 |  |
| [WAREHOUSE PROCESS](../objects/permissionset-50121-warehouse-process.md) |  | permissionset | 50121 | BCA.Example.Automation | 9 | 4 | 0 |  |
| [Warehouse Request](../objects/table-50100-warehouse-request.md) |  | table | 50100 | BCA.Example.Inventory | 19 | 0 | 4 |  |

## Findings

- **info** `undocumented-public-api`: codeunit 50101 Warehouse Processor: 2 public procedure(s) without a /// summary: Process, Process
  - On: [Warehouse Processor](../objects/codeunit-50101-warehouse-processor.md)
  - Source: `Inventory.al:35`
- **info** `undocumented-public-api`: interface Handles Warehouse Activity: 1 public procedure(s) without a /// summary: Process
  - On: [Handles Warehouse Activity](../objects/interface-handles-warehouse-activity.md)
  - Source: `Inventory.al:5`

_Generated by BC Atlas from the AL source. Do not edit; run `bca docs` again._
