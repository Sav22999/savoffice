---
title: Find and replace
summary: Look for a text or a number in the sheet or in all sheets, in formulas too, and replace it.
category: features
order: 40
keywords: find, search, replace, replace all, match case, whole cell, formulas, all sheets
---

1. Press [[find]] ([[key:Mod+F]] or [[key:Mod+H]]), from the [[more]] menu or from the **Find** panel on the right.
2. Type in **Find**: the first matching cell lights up, and the grid goes to it.
3. [[next]] and [[previous]] (or [[key:Enter]] and [[key:Shift+Enter]]) go to the others.

## The options

![The Find panel](img:savspreadsheets/find-panel "Find, the options and Replace with")

- **Match case**: “Rome” does not find “rome”.
- **Whole cell**: finds only the cells that hold exactly that text.
- **Look in formulas**: looks in the text of the formulas (for example `SUM`) instead of their results.
- **All sheets**: looks in every sheet, going from one to the other.

The search looks at what the cells *show*: look for `1,234.50` as you see it.

## Replace

1. Write the new text in **Replace with**.
2. **Replace** changes the cell found now; **Replace all** changes them all and says how many.

Formulas are changed only with **Look in formulas** on. Made a mistake? [[undo]].

[[key:Esc]] closes the panel.
