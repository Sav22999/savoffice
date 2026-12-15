---
title: Formulas
summary: Write a formula, use references to cells, ranges and other sheets, fixed references with F4, AutoSum and the error messages.
category: create
order: 20
keywords: formula, calculation, equals, reference, range, $A$1, absolute, relative, autosum, error, #DIV/0!, #N/A, #REF!, #SPILL!
---

A formula starts with `=` and computes a result: `=B2*C2`, `=SUM(B2:B10)`, `=IF(D2>0,"yes","no")`. When the cells it reads change, the result updates by itself.

## Write a formula

![A formula with coloured references](img:savspreadsheets/formula-references "Each reference has its colour, in the formula and on the grid")

1. Choose the cell of the result and type `=`.
2. Type the calculation. To put in a reference, **press a cell** (or drag over a range): its address goes where the caret is. The arrows work too.
3. Press [[key:Enter]].

While you type:

- each reference has a colour, and the same coloured frame shows on the grid;
- as soon as you type the first letters of a function, the list of suggestions appears, with a short explanation: choose with [[key:Up]] [[key:Down]] and press [[key:Enter]] or [[key:Tab]];
- inside the brackets of a function a box shows its arguments, with the one you are writing highlighted;
- brackets left open are closed by themselves when you confirm.

> [!note]
> Formulas are written in English, as in every spreadsheet: the comma separates the arguments and the point the decimals (`=ROUND(A1, 2)`, `=A1*1.22`), whatever the language of the spreadsheet.

## Operators

| Type | It does |
|---|---|
| `+ - * /` | add, subtract, multiply, divide |
| `^` | power (`=2^10`) |
| `%` | percentage (`=B2*10%`) |
| `&` | joins texts (`=A2&" "&B2`) |
| `= <> < > <= >=` | comparisons, true or false |
| `A1:B9` | a range |
| `"text"` | a text, in quotes |

## Relative and fixed references

When you copy a formula (or drag it with the fill handle), its references move with it: `=B2*C2` copied below becomes `=B3*C3`. To keep a reference still, put `$`:

- `$A$1`: column and row fixed;
- `A$1`: only the row fixed;
- `$A1`: only the column fixed.

While typing, [[key:F4]] changes the reference at the caret: `$A$1` → `A$1` → `$A1` → `A1`.

## Other sheets

While you write a formula, go to another sheet with the tabs at the bottom and press a cell: a reference such as `'Expenses'!B4` goes in. If you rename the sheet, the formulas that use it are updated.

## AutoSum

The [[icon:sigma|Functions]] button of the toolbar has **Sum** ([[key:Alt+=]]), **Average**, **Count numbers**, **Maximum**, **Minimum** and **Guided formula…**:

- with one cell chosen, it prepares the formula on the numbers right above (or on the left): check it and press [[key:Enter]];
- with a column of numbers chosen, it writes the result under each column.

Without typing anything, the bar at the bottom shows the **Sum** (or average, count, min, max) of the chosen cells.

## Results on several cells

Some functions give a table of results (`FILTER`, `SORT`, `UNIQUE`, `SEQUENCE`, `TRANSPOSE`…): you write it in one cell and the results fill the cells below and on the right. If something is already there, `#SPILL!` shows: clear those cells.

## Errors

| Error | What it means |
|---|---|
| `#DIV/0!` | a division by zero (or by an empty cell) |
| `#N/A` | a value looked for is not there (for example with `VLOOKUP` or `MATCH`) |
| `#NAME?` | a function or name that does not exist: check how you wrote it |
| `#VALUE!` | a wrong type, for example a text where a number is needed |
| `#REF!` | a reference that no longer exists, or a formula that reads itself (circular reference) |
| `#NUM!` | an impossible number (for example `=SQRT(-1)`) |
| `#SPILL!` | the results have no room: something takes the cells where they should go |
| `#CALC!` | a calculation that cannot be done (for example a `FILTER` that finds nothing, with no value for that case) |

For any error you can choose what to show with `IFERROR` or `IFNA`. See [Functions](help:savspreadsheets/functions).
