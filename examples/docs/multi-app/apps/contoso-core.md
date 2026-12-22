# App Contoso Core

[System](../README.md) › Apps

Items and their prices.

The items every other app of Contoso works with, and one place that says what an item costs.

The app Contoso Core holds 6 objects (2 codeunits, 2 tables, 1 interface, 1 page). It depends on no other app, and 2 other apps depend on it.

| Fact | Value |
| --- | --- |
| Publisher | BC Atlas contributors |
| Version | 1.0.0.0 |
| Folder | `core` |
| ID ranges | 50000–50099 |
| Runtime | 13.0 |
| Objects | 6 |

![Contoso Core](contoso-core.svg)

## About

Every other app of Contoso builds on this one, so a change here reaches all
of them.

### Why prices are calculated here

A quote, an order, and an export must not calculate a price in three ways.
**CON Pricing Mgt.** is the one place that does.

- To **change** a price, subscribe to `OnAfterCalculate`.
- To **replace** the calculation, implement `CON Price Calculation`.

## In depth

| Page | Holds |
| --- | --- |
| [Data model](contoso-core/data.md) | Its tables, how they refer to each other, and what writes them |
| [Public and internal](contoso-core/visibility.md) | What other apps can use, and what stays inside |

## Entry points

No page or report has a `UsageCategory`, so the search of Business Central finds none. These pages are opened by no other page.

| Object | Type | Purpose |
| --- | --- | --- |
| [CON Item Card](../objects/page-50000-con-item-card.md) | page | Shows and edits one item. |

## Data

The tables of the app, the most used first.

| Table | Purpose | Fields | Used by | Other apps that use it |
| --- | --- | ---: | ---: | --- |
| [CON Item](../objects/table-50000-con-item.md) | What Contoso sells, with its price and price group. | 4 | 4 | [Contoso Integration](contoso-integration.md), [Contoso Sales](contoso-sales.md) |
| [CON Price Group](../objects/table-50001-con-price-group.md) | A discount that a group of items has in common. | 2 | 2 |  |

## For other apps

What is public: another app can call it, subscribe to it, or implement it.

### Events

| Object | Events | Other apps that use it |
| --- | --- | --- |
| [CON Pricing Mgt.](../objects/codeunit-50011-con-pricing-mgt.md) | `OnAfterCalculate` | [Contoso Sales](contoso-sales.md) |

### Interfaces and extensible enums

| Object | Type | Purpose |
| --- | --- | --- |
| [CON Price Calculation](../objects/interface-con-price-calculation.md) | interface | How the price of an item is found. |

### Public procedures

| Codeunit | Purpose | Procedures | Other apps that use it |
| --- | --- | --- | --- |
| [CON Pricing Mgt.](../objects/codeunit-50011-con-pricing-mgt.md) |  | `Calculate` | [Contoso Sales](contoso-sales.md) |
| [CON Standard Pricing](../objects/codeunit-50010-con-standard-pricing.md) | The price of the item, less the discount of its price group. | `UnitPrice` |  |

## Namespaces

[Contoso.Core.Items](../namespaces/contoso-core-items.md), [Contoso.Core.Pricing](../namespaces/contoso-core-pricing.md)

## Used by

- declared [Contoso Sales](contoso-sales.md)
- undeclared [Contoso Integration](contoso-integration.md)

## Documentation

| Objects with a purpose | Public procedures with a summary |
| --- | --- |
| 5 of 6 (83%) | 0 of 3 (0%) |

Describe first, with a `/// <summary>` in the source (the most used first): [codeunit 50011 CON Pricing Mgt.](../objects/codeunit-50011-con-pricing-mgt.md).

## Objects

| Object | Purpose | Type | ID | Namespace | Lines | Uses | Used by | Findings |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | --- |
| [CON Standard Pricing](../objects/codeunit-50010-con-standard-pricing.md) | The price of the item, less the discount of its price group. | codeunit | 50010 | Contoso.Core.Pricing | 13 | 3 | 1 | 1 (info) |
| [CON Pricing Mgt.](../objects/codeunit-50011-con-pricing-mgt.md) |  | codeunit | 50011 | Contoso.Core.Pricing | 17 | 1 | 1 | 1 (info) |
| [CON Price Calculation](../objects/interface-con-price-calculation.md) | How the price of an item is found. | interface |  | Contoso.Core.Pricing | 4 | 0 | 1 | 1 (info) |
| [CON Item Card](../objects/page-50000-con-item-card.md) | Shows and edits one item. | page | 50000 | Contoso.Core.Items | 14 | 1 | 0 |  |
| [CON Item](../objects/table-50000-con-item.md) | What Contoso sells, with its price and price group. | table | 50000 | Contoso.Core.Items | 17 | 1 | 4 |  |
| [CON Price Group](../objects/table-50001-con-price-group.md) | A discount that a group of items has in common. | table | 50001 | Contoso.Core.Items | 15 | 0 | 2 |  |

## Findings

- **info** `undocumented-public-api`: codeunit 50010 CON Standard Pricing: 1 public procedure(s) without a /// summary: UnitPrice
  - On: [CON Standard Pricing](../objects/codeunit-50010-con-standard-pricing.md)
  - Source: `core/Pricing.al:12`
- **info** `undocumented-public-api`: codeunit 50011 CON Pricing Mgt.: 1 public procedure(s) without a /// summary: Calculate
  - On: [CON Pricing Mgt.](../objects/codeunit-50011-con-pricing-mgt.md)
  - Source: `core/Pricing.al:26`
- **info** `undocumented-public-api`: interface CON Price Calculation: 1 public procedure(s) without a /// summary: UnitPrice
  - On: [CON Price Calculation](../objects/interface-con-price-calculation.md)
  - Source: `core/Pricing.al:7`

_Generated by BC Atlas from the AL source. Do not edit; run `bca docs` again._
