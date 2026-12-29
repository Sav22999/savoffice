---
title: Import and export lists
summary: Download a list as .savtas, CSV or Markdown, open a file as a new list, and add tasks from text.
category: files
order: 10
keywords: export, import, download, file, savtas, csv, markdown, txt, checklist, backup, Excel
---

## Download a list

1. Open the list and press [[more]] at the top right.
2. Under **Files** choose:
   - **Download (.savtas)**: the whole list (name, colour, icon, type, columns, every task with its subtasks, labels, due day, repetition, reminder, the done ones too and the days of the habits). It is the format of SavTasks: opening it again gives you the list as it was.
   - **Download for spreadsheets (.csv)**: one row per task (title, notes, start, due date, time, priority, starred, labels, checklist, repeat, column, completed, list), to open in SavSpreadsheets or another spreadsheet. After the download a message offers **Open in SavSpreadsheets**.
   - **Download as a checklist (.md)**: a Markdown list with `- [ ]` and `- [x]`; for boards, one section per column.

![The Files menu of a list](img:savtasks/list-menu "The ⋮ menu of a list, with the Files section")

## Open a file as a new list

1. In the side menu press [[add]] next to **My lists** and choose [[open-file]] (or [[menu:Settings > Your data > Open a file]]). You can also drag the file from your device and drop it anywhere on the page.
2. Choose a `.savtas`, `.md` or `.txt` file.
3. It becomes a new list, which opens: the message says **“…” opened: n tasks**.

A `.savtas` comes back exactly as it was; a text becomes a list with one task per line, named after the file.

With SavTasks installed as an app you can also open a `.savtas` from the files of your device, and from SavDrive.

## Add tasks from text

To add many tasks to a list you already have:

1. [[more]] of the list › [[icon:clipboard-paste|Add from text]].
2. Paste or write in **One task per line**.
3. Press **Add**. The message says **n tasks added**.

The rules:

- every line becomes a task; empty lines and lines starting with `#` are skipped;
- `-`, `*`, `•` and `1.` at the start are taken away;
- `[ ]` and `[x]` are fine: `[x]` marks it as done;
- an indented line (two spaces or a tab) becomes a subtask of the one above.

```
Buy bread
- [ ] Call Anna
  - [ ] a subtask (indented)
```

> [!note]
> A file can be up to 6 MB. A file that is neither a `.savtas` list nor text gives **The file is not a .savtas list or a list of text.**

## All your data

To download all the lists and tasks together see [Your data in SavTasks](help:savtasks/your-data). For the time tracked, the export is in the **Time** view ([Time reports and rates](help:savtasks/time-reports)).
