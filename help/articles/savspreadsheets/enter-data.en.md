---
title: Enter data
summary: Type texts, numbers and dates in the cells, edit them, fill a series with the handle, copy, paste and clear.
category: create
order: 10
keywords: type, enter, edit cell, dates, numbers, fill handle, series, drag, autocomplete, suggestions, copy, paste, paste values, clear, undo
---

## Write in a cell

1. Choose a cell and start typing: what you type takes the place of what it held.
2. Press [[key:Enter]] to confirm and go down, [[key:Tab]] to go right, [[key:Esc]] to let it go.
3. To **edit** what a cell holds without clearing it, double-click it, press [[key:F2]], or press the formula bar at the top.

A long text runs over the empty cells on its right; for a new line inside the cell press [[key:Alt+Enter]], or use **Wrap text** (see [Format cells](help:savspreadsheets/format-cells)).

## Texts already written

While you type, the texts of the other cells of the sheet that begin the same way show below the cell, those of the same column first.

- Press [[key:Down]] to choose one, then [[key:Enter]] or [[key:Tab]] to put it in the cell; or press it with the mouse or a finger.
- If you choose none, go on typing: [[key:Enter]] confirms what you wrote. [[key:Esc]] closes the list.

To do without them, turn off **Suggest texts already written** in the [settings](help:savspreadsheets/settings), under **Writing in cells**.

## Numbers, dates and texts

What you type is always read as standard English, whatever the language of the spreadsheet:

| Type | It becomes |
|---|---|
| `1234.5` | a number (the point is the decimal separator) |
| `31/12/2026` | a date (day/month/year) |
| `25%` | 0.25, shown as a percentage |
| `€ 12.50`, `12.50 €`, `$1,200` | an amount, with the currency format |
| `TRUE`, `FALSE` | true or false |
| `'0123` | the text `0123` (the leading apostrophe keeps the text as it is) |
| `=…` | a formula (see [Formulas](help:savspreadsheets/formulas)) |

How the cells *show* numbers and dates (`1,234.50`, `31 December 2026`) depends on the language of the spreadsheet and on the format: see [Number formats](help:savspreadsheets/number-formats).

> [!tip]
> [[key:Mod]] + **;** writes today’s date, [[key:Mod+Shift]] + **;** the time now.

## Write in many cells at once

- Choose the cells, type, then press [[key:Mod+Enter]]: the same thing goes into all of them. A formula moves to each cell as when you copy it.
- [[key:Mod+D]] copies the first row of the choice into the rows below; [[key:Mod+R]] the first column into those on the right.

## The fill handle

![The fill handle](img:savspreadsheets/fill-handle "A series carried on by dragging the handle")

The small square at the bottom right corner of the selection carries on a series:

1. Choose one or more starting cells (for example `1` and `2`, or `January`).
2. Drag the handle down or right (up or left work too).

| Start from | You get |
|---|---|
| two or more numbers (`5`, `10`) | the same step: 15, 20, 25… |
| one number alone | the same number repeated |
| a date | one day after the other |
| a text ending with a number (`Week 1`) | Week 2, Week 3… |
| names of months or days | the next month or day |
| a formula | the formula, with its references moved as when you copy it |
| anything else | the same thing repeated |

## Copy, cut, paste

- [[cut]] [[key:Mod+X]], [[copy]] [[key:Mod+C]], [[paste]] [[key:Mod+V]]: also from the right click. After **Cut**, the area stays marked until you paste; [[key:Esc]] clears it.
- **Paste values only** ([[key:Mod+Shift+V]]): the results, with no formulas or format.
- **Paste format only**: the look of the copied cells, without what they hold.
- You can paste from other programs (Excel, a web page): bold, colours and alignment stay.

> [!note]
> If the browser does not allow the clipboard from the menu, the app tells you to press the keys ([[key:Mod+V]]).

## Clear cells

- [[key:Delete]] or [[key:Backspace]], or **Clear contents** from the right click: what the cells hold goes, the format stays.
- **Clear formatting**: what they hold stays, the look goes.

Made a mistake? [[undo]] ([[key:Mod+Z]]) goes back up to 200 steps.

## On a phone

Tap a cell to choose it; tap it again to write in it. The fill handle can be dragged with a finger too. Copy and paste are in the menu of the long press. See [Phone and tablet](help:savspreadsheets/phone-tablet).
