---
title: Dropdowns, checkboxes and validation
summary: Let people pick a value from a list, put boxes to tick, and limit what can be written in the cells.
category: create
order: 80
keywords: dropdown, drop-down list, pick list, checkbox, tick box, data validation, limits, rules
---

Everything starts from **Dropdowns and validation** ([[icon:list-checks]]) in the toolbar, or from the right click on the chosen cells.

## A dropdown list

![A dropdown open](img:savspreadsheets/dropdown "The arrow of the cell opens the list of values")

1. Choose the cells and press **Dropdown list…**.
2. In **Values** write the choices, one per line. If the cells already hold values, the list starts with those; **From the selected cells** fills it again.
3. Press **Save**.

The cells show an arrow: press it to choose a value (the one there now has the tick; **Clear contents** removes it). You can also type: with **Suggest the values while typing**, the choices that hold what you type appear.

In the same window:

- **Show the arrow in the cells**, and whether to **Show it only on hover** or **Show it only when the cell is selected**;
- **Refuse other values**: otherwise other values are accepted and marked with a red corner.

## Checkboxes

Choose the cells and press **Checkboxes**: each cell becomes a box, unticked (its value is `FALSE`; ticked, `TRUE`). Press a box to tick it, or choose the cells and press [[key:Space]].

With **Checkboxes with 3 states** a click goes FALSE → TRUE → indeterminate (empty cell) → FALSE.

> [!tip]
> Boxes can be counted with formulas: `=COUNTIF(B2:B20,TRUE)` says how many are ticked.

## Limit what is written

**Data validation…** opens the full window:

1. **Range**: the cells of the rule.
2. **Allow**: **A list of values**, **Checkboxes**, **Numbers**, **Whole numbers**, **Dates** or **Text length**.
3. For numbers, dates and texts: **Minimum** and **Maximum** (for texts, **Minimum length** and **Maximum length**).
4. **Refuse other values**: a value outside the rule does not go in (the app says **This value is not allowed in this cell.**); off, it goes in but the cell gets a red corner.
5. Press **Save**.

If the chosen cells are already in a rule, the window changes that rule (it tells you), and **Remove** takes it away.

## Take them away

From the right click: **Remove the checkboxes** (the cells go back to empty) or **Remove the dropdown list** (the value chosen stays). They act only on the chosen cells: the rest of the rule stays.

> [!note]
> Downloaded .xlsx files keep the dropdowns (the rules with a list). See [Download](help:savspreadsheets/download).
