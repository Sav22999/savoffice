---
title: Open Excel, LibreOffice and CSV files
summary: Open an .xlsx, .xls, .ods, .csv or .savspr file as a new spreadsheet, or add its sheets to the one open; what is kept of the file.
category: files
order: 10
keywords: open, import, Excel, xlsx, xls, xlsm, LibreOffice, ods, CSV, TSV, txt, savspr, Google Sheets, upload file
---

## Open a file as a new spreadsheet

1. On the home press [[open-file]]. You can also drag the file from your device and drop it anywhere on the home.
2. Choose the file from the device: **.xlsx**, **.xlsm**, **.xls** (Excel), **.ods** (LibreOffice, Collabora), **.csv**, **.tsv**, **.txt**, or **.savspr** (downloaded from SavSpreadsheets).
3. It opens as a new spreadsheet, with the name of the file. The original file does not change.

![A file dragged onto the home](img:savspreadsheets/drop-file "Drop the file to open it, with the kinds of file SavSpreadsheets opens")

You can also drag a file onto the grid of an open spreadsheet: it becomes a new spreadsheet. A file opened from SavDrive opens here the same way, and with the [installed app](help:savoffice/install-app) you can open spreadsheets from the files of the device.

A file of another program (.xlsx, .ods, .csv…) opened from SavDrive stays in its own format, and your changes go back into it. The format shows after the name (**.XLSX**): press it to see what it does not keep, or for **Convert to SavSpreadsheets** ([Files of other formats](help:savdrive/savoffice-files)).

The file is read in your browser; the limit is 60 MB.

## Add the sheets of a file to the one open

[[menu:⋮ > Add sheets from a file]]: choose a file, and its sheets come at the end, after the others. A sheet with a name already used gets a new name.

## What is kept of the file

| File | What is read |
|---|---|
| Excel .xlsx, .xlsm | values, formulas and their results, number formats, typefaces, colours, fills, borders, alignment, widths and heights, hidden rows and columns, merged cells, frozen rows and columns, tab colours, grid lines, filters, dropdown lists, the simplest conditional formatting |
| Excel 97–2003 .xls | values, formulas, number formats, typefaces, fills, borders, alignment, merged cells, widths and heights, frozen rows and columns, hidden sheets |
| OpenDocument .ods | values, formulas, the most common number formats, bold, italic, colours, fills, borders, alignment, widths and heights, hidden rows and columns, merged cells |
| CSV, TSV, text | the values: the separator (comma, semicolon, tab, vertical bar) is recognised by itself |
| .savspr | everything, charts too |

Charts and pictures of Excel and LibreOffice files are not read.

> [!note]
> In a CSV separated by semicolons, numbers with a decimal comma (`12,50`) are read as numbers. A text starting with `=` stays text.

## If it does not open

- **This file cannot be read: it is not a spreadsheet, or it is damaged.**: try saving it again from the program that made it, as .xlsx.
- **The file is too big.**: split it, or save it as CSV.
- **This file was made with a newer version of SavSpreadsheets.**: reload the page to get the latest version.
