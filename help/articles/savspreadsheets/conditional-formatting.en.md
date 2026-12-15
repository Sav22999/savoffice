---
title: Conditional formatting
summary: Cells that change colour by themselves with their value: greater than, between, contains, repeated values, colour scales, data bars and formulas.
category: features
order: 20
keywords: conditional formatting, highlight, automatic colour, rule, colour scale, data bars, duplicates, greater than, formula
---

Cells change their look by themselves when their value meets a rule: failing marks in red, the highest expenses highlighted, a scale from red to green.

![A colour scale on marks](shot:savspreadsheets/1.jpg "The average column coloured from red to green")

## A quick rule

1. Choose the cells.
2. Press **Conditional formatting** ▾ in the toolbar. Under **Highlight cells**:
   - **Greater than…**, **Less than…**, **Between…**, **Contains…**: the rule opens so you can write the value;
   - **Repeated values**, **Colour scale**, **Data bars**: they apply at once.
3. Press **Save**.

## All the rules

![The rules of the sheet](img:savspreadsheets/cf-rules "The Conditional formatting window")

**Manage rules…** (also from the right click: **Conditional formatting…**) shows the rules of the sheet, each with a preview and its cells: [[edit]] to change it, [[delete]] to take it away, **Add a rule** for a new one. Press **Save** to keep the changes.

A rule has:

- **Range**: the cells;
- **Rule**: **Greater than**, **Less than**, **At least**, **At most**, **Equal to**, **Not equal to**, **Between**, **Contains**, **Is empty**, **Is not empty**, **Repeated values**, **Top values** (**How many**), **Formula is true**, **Colour scale**, **Data bars**;
- the **Value** (or the two values of **Between**);
- the look: **Fill colour**, **Text colour**, **Bold**. For **Colour scale**: the colours of **Lowest**, **Middle** (optional) and **Highest**; for **Data bars**: the colour of the bars.

## A rule with a formula

With **Formula is true** you write a formula (without `=`) for the first cell of the range: it moves to the others as when copied. For example, on A2:D20, `$C2<$D2` colours the whole row when C is less than D.

> [!note]
> Downloaded .xlsx files keep the simplest rules.
