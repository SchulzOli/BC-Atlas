# Contoso Core

Every other app of Contoso builds on this one, so a change here reaches all
of them.

## Why prices are calculated here

A quote, an order, and an export must not calculate a price in three ways.
**CON Pricing Mgt.** is the one place that does.

- To **change** a price, subscribe to `OnAfterCalculate`.
- To **replace** the calculation, implement `CON Price Calculation`.
