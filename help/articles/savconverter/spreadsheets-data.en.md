---
title: Spreadsheets, CSV and JSON
summary: Excel, OpenDocument, CSV, TSV and SavSpreadsheets from one format to another, a sheet into JSON or PDF, and a JSON into a table.
category: create
order: 75
keywords: spreadsheet, excel, xlsx, xls, xlsm, ods, csv, tsv, json, jsonl, savspr, csv to excel, excel to csv, json to excel, excel to json, table, html, excel to pdf
---

Spreadsheets are read and written as SavSpreadsheets does, in the browser: the result is what the app would make.

## From one format to another

XLSX (`.xlsm` too), XLS, ODS, CSV, TSV and `.savspr` become one another, and also JSON and HTML (a web page with the tables).

1. Add the file, or press the **CSV to Excel** tool for a CSV or TSV ([Use the tools](help:savconverter/tools)).
2. Choose the format in the **Spreadsheets** group.
3. Press [[convert]].

At first an XLSX becomes CSV, the other sheets XLSX.

- **CSV and TSV** hold one sheet only, without formatting. A workbook with several sheets becomes a ZIP, with one file for each sheet; hidden sheets are left out.

## A sheet into JSON

A sheet becomes a list of objects: the first row gives the names of the fields; each row below becomes an object. Empty rows are left out. With several sheets the JSON has one list for each sheet, with the name of the sheet. If there is only the first row you read **There are no rows to write: the first row gives the names of the fields.**

## A JSON into a sheet

A `.json` file (or `.jsonl`, one object a line) becomes XLSX, ODS, XLS, CSV, TSV, `.savspr` or HTML: **A list of objects becomes rows; their fields become columns**. These work too:

- an object that holds the list, such as `{"data": [...]}`;
- a list of lists: each list is a row;
- an object of objects: the first column, **key**, has their names;
- a single object: two columns, **key** and **value**.

A value that holds other values goes into the cell as JSON text. If the file cannot be read you see **This is not valid JSON.**; if it has no rows, **There are no rows in this JSON.**

## A sheet into a PDF or a document

PDF, DOCX and ODT (experimental, the **Documents** group): **The sheets as tables**. The result keeps the text and the main layout, but it may look different from the sheet. The **Spreadsheets to PDF** tool takes XLSX, XLS and ODS.

## Contacts and events in a CSV

A CSV of contacts or events, as Google or Outlook export it, also has the **Contacts** and **Calendars** groups in its menu: see [Contacts and calendars](help:savconverter/contacts-calendars).

## Open the result

**Open in SavSpreadsheets**, in the [[more]] of the result, opens XLSX, XLS, ODS, CSV, TSV and `.savspr` in the app ([Download the results or save them in SavDrive](help:savconverter/results)). The tables of a PDF into a sheet are in [Convert a PDF](help:savconverter/convert-pdf#the-tables-into-a-spreadsheet).
