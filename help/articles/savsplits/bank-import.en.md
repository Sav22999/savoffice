---
title: Import a bank statement (CSV)
summary: Bring the expenses of your bank statement into a group: columns, formats, preview, duplicates and categories from keywords.
category: features
order: 60
keywords: bank, bank statement, CSV, import, transactions, card, keywords, automatic categories
---

You can bring the money out of your bank statement into a group, usually your personal one. The file is read **here, in your browser**: only the rows you choose are saved.

## Import

1. Open **Import from the bank (CSV)**: from **My spending** (**Import CSV**), from the [[more]] menu of a group, or from the box of the personal group.
2. In **Into the group** choose where the expenses go (the personal group is offered first).
3. In a shared group choose **For whom**: **Only for me** or **Equally among everyone**. You paid them: in a shared group they change the balances.
4. Drop your bank’s CSV in the area shown, or click to choose it.
5. Check the **Columns** and formats (below) until the **Preview** is right.
6. Tick the rows you want (**All**, **None**) and change the categories if needed.
7. Press **Import 12** (the number of rows chosen).

![The bank import](img:savsplits/bank-import "The columns, the formats and the preview of the rows")

## Columns and formats

SavSplits guesses everything from the file; you can fix:

- **Columns**: **Date**, **Description** and **Amount**, or **Money out** and **Money in** if the bank uses two columns;
- **Amounts**: **One column, with sign** or **Two columns: out and in**; **Expenses are** negative or positive;
- **Separator** (semicolon, comma, tab, bar), **Decimal mark** (comma or dot), **Date format**;
- **The first row has the names of the columns** and **Rows to skip at the top**.

Next time, a file with the same columns is read the same way by itself.

## The preview

Above the rows you see how many will be imported and their total, and how many stay out:

- **money in, left out**: money in does not become expenses;
- **unreadable**: rows without a valid date or amount;
- **already in the group**: same day and same amount as an expense already there (**Already there**): left out unless you tick them.

## Keywords

Each row gets the category of the **keyword** its description contains. When you change a category by hand, SavSplits remembers the keyword for next time.

To see and change them: [[more]] › [[icon:tag|Keywords]] in **My spending**. Add, change the category, remove, then [[save]].

> [!note]
> The file is never sent: only the rows you import reach the server, as expenses paid by you. At most 1000 rows at a time.
