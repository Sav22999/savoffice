---
title: Problems and questions
summary: Answers to the most common questions: saving, formulas in English, numbers that stay text, cells that cannot be changed, Excel files, limits and messages.
category: problems
order: 10
keywords: problems, questions, FAQ, help, not working, error, saving, decimal comma, read only, limits
---

## Do I have to save?

No: every change is saved by itself, and under the title you read **Saved**. Without a connection you read **Offline: changes wait**: they are saved when it comes back (see [Offline and without an account](help:savspreadsheets/offline-guest)). If after a problem you see **Changes left in this browser have been recovered.**, what had not arrived has been put back.

## I type a function in my language and get #NAME?

Functions have English names, as in every spreadsheet: `=SUM(A1:A5)`, not `=SOMMA(A1:A5)`. See [Functions](help:savspreadsheets/functions) and the guided formula, which writes them for you.

## I type `1,5` and it stays a text (or becomes 15)

In the cells you always type standard English: the point is the decimal separator (`1.5`) and dates are day/month/year (`31/12/2026`). The cell then shows `1,5` if the spreadsheet is in Italian. See [Enter data](help:savspreadsheets/enter-data).

## Numbers show with a comma instead of a point (or the other way)

The spreadsheet shows numbers in another language: change it in [[menu:⋮ > Workbook settings > Numbers and dates shown in]]. See [Number formats](help:savspreadsheets/number-formats).

## A formula shows an error

Each error (`#DIV/0!`, `#N/A`, `#REF!`, `#SPILL!`…) is explained in [Formulas](help:savspreadsheets/formulas).

## I cannot change a cell

- Above the grid it says **Read only** or **You can comment**: you have that permission on the spreadsheet. Ask the owner for **Write**.
- At the bottom it says **View only**: you have that permission on this sheet only.
- **These cells are protected: only some people can change them.**: see [Protect sheets and cells](help:savspreadsheets/protect-sheets).
- The cell has a checkbox: press it (or [[key:Space]]) instead of typing.
- **This value is not allowed in this cell.**: the cell has a validation rule ([Dropdowns and validation](help:savspreadsheets/dropdowns-checkboxes)).

## I cannot copy, download or print

**The owner does not allow copying.**: who can only read cannot copy, download or print if the owner chose so in [sharing](help:savspreadsheets/share).

## My Excel file lost its charts

Charts and pictures of Excel and LibreOffice files are not read, and SavSpreadsheets charts stay only in .savspr files. See [Open files](help:savspreadsheets/open-files) and [Download](help:savspreadsheets/download).

## How big can a spreadsheet be?

Up to 200 sheets, each with 100,000 rows and 702 columns (up to ZZ), and 40 pictures per sheet. Files to open can be up to 60 MB.

## Messages you may see

| Message | What to do |
|---|---|
| **The spreadsheet was changed elsewhere and has been reloaded.** | nothing: it was changed somewhere else and now you see the latest version |
| **Your access to this spreadsheet has changed.** | the owner changed your permission; the spreadsheet reloads |
| **The session has expired: reload the page.** | reload the page |
| **Your space of SavOffice is full…** | free some space (it is the same as SavDrive’s) to save more |
| **This spreadsheet is in the trash: restore it to edit it.** | restore it from the [[trash]] ([Organise](help:savspreadsheets/organise)) |
| **This spreadsheet does not exist or you cannot open it.** | it was deleted, or it is not shared with you: ask the owner |
| **Too many people on this spreadsheet.** | try again later |

## What is new?

The **What’s new** page lists the versions of SavSpreadsheets: find it with [[commands]]. For a problem you do not find here: [Status and support](help:status-and-support).
