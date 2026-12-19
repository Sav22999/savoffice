---
title: Number formats
summary: Currency, percentage, decimals, dates and times, custom format codes, and the language of the numbers and dates of a spreadsheet.
category: create
order: 50
keywords: number format, currency, euro, percentage, decimals, date, time, duration, custom format, format code, decimal separator, language, workbook settings
---

The format decides how a cell *shows* its value: `1234.5` can appear as `1,234.50`, `€1,234.50`, `123450%` or a date. The real value does not change, and formulas use that.

## The buttons of the toolbar

[[bar:icon:euro,icon:percent,icon:decimals-arrow-left,icon:decimals-arrow-right,icon:hash]]

- [[icon:euro|Currency]]: the currency of the spreadsheet, with two decimals (the icon follows the currency: €, $ or £).
- [[icon:percent|Percentage]]: `0.25` becomes `25%`.
- [[icon:decimals-arrow-left|Fewer decimals]] and [[icon:decimals-arrow-right|More decimals]].
- [[icon:hash|Number format]] ▾: all the ready formats, each with an example.

![The Number format menu](img:savspreadsheets/number-format-menu "The ready formats, each with an example, and Custom format…")

## The ready formats

| Format | Example |
|---|---|
| **Automatic** | as you type it |
| **Number** | 1,234.57 |
| **Whole number** | 1,235 |
| **Percentage** | 12.35% or 12% |
| **Scientific** | 1.23E+03 |
| **Currency** / **Currency, rounded** | €1,234.57 / €1,235 |
| **Currency, red when negative** | negative amounts in red |
| **Date**, **Long date**, **Day and date**, **Month and year** | 31/12/2026, 31 December 2026… |
| **Time**, **Time with seconds**, **Date and time** | 14:30, 14:30:15… |
| **Duration** | 30:00:00 (also beyond 24 hours) |
| **Fraction** | 1 1/4 |
| **Plain text** | what you type stays text, even if it looks like a number |

## A custom format

1. In [[icon:hash|Number format]] ▾ choose **Custom format…** (or [[key:Mod+1]], **Number** tab).
2. Write the **Format code**, as in every spreadsheet: `#,##0.00` · `0%` · `dd/mm/yyyy` · `[Red]-0.0`. Below you see an **Example:** with the value of the cell.
3. Press **Apply**.

A few useful codes:

| Code | Shows |
|---|---|
| `0` / `0.00` | whole / two decimals |
| `#,##0` | with the thousands separator |
| `0.0%` | percentage with one decimal |
| `dd/mm/yyyy`, `d mmmm yyyy`, `dddd` | date, long date, name of the day |
| `hh:mm`, `[h]:mm` | time, total hours |
| `#,##0.00;[Red]-#,##0.00` | negatives in red |
| `"€ "#,##0.00` | a fixed text in front |

Codes are written in English (point for decimals, comma for thousands): the cell then shows them in the language of the spreadsheet.

## The language of the numbers and dates of a spreadsheet

Each spreadsheet has its own **Workbook settings**: [[menu:⋮ > Workbook settings]].

- **Numbers and dates shown in**: Italian (1.234,5), UK or US English (1,234.5), French, German, Spanish, Portuguese, Dutch. It changes the decimal separator and the names of months and days. An **Example:** shows how they will look.
- **Currency**: EUR, USD, GBP, CHF, JPY, CNY, INR, BRL, SEK, PLN.
- The starting **Typeface** and **Size** of the text.

![The Workbook settings window](img:savspreadsheets/workbook-settings "The language of numbers and dates with an example, the currency, typeface and size")

> [!note]
> What you type in the cells is always standard English: `1234.5`, `31/12/2026`, `TRUE`, `=SUM(A1:A9)`. These settings change only what the cells show.

For new spreadsheets, the starting language and currency are chosen in [[menu:Settings > New spreadsheets]] (see [Settings](help:savspreadsheets/settings)), or in the **New spreadsheet** window.
