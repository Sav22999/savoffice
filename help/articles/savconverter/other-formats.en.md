---
title: Boards, diagrams, notebooks and tasks
summary: SavWhiteboard boards, SavDiagrams and draw.io diagrams and SavNotebooks notebooks into pictures, SVG and PDF; SavTasks lists into CSV and text, and lines of text into a list.
category: create
order: 80
keywords: whiteboard, board, savwhiteboard, diagram, savdiagrams, draw.io, drawio, notebook, savnotebooks, notes, tasks, savtasks, checklist, list, svg, png from board, diagram to pdf
---

Besides documents, pictures and videos, SavConverter converts the files of the SavOffice apps that draw and organise. It reads and draws them with the modules of those apps, so the result is as they would make it.

## Boards, diagrams and notebooks

| The file | Becomes |
|---|---|
| A SavWhiteboard board (`.savwhi`) | PNG, JPG, WebP or SVG (**What is drawn, as a picture**); PDF (**One page as big as the drawing**); a `.savdia` diagram (**Shapes and arrows become a diagram**) |
| A SavDiagrams diagram (`.savdia`) | PNG, JPG, WebP, SVG or PDF |
| A draw.io file (`.drawio`) | a `.savdia` diagram, or PNG, JPG, WebP, SVG or PDF |
| A SavNotebooks notebook (`.savnot`) | PDF (**Every sheet a page, as it is drawn**); PNG, JPG or WebP (**Every sheet as a picture**), several sheets in a ZIP |

At first a board and a diagram become PNG, a draw.io file becomes `.savdia`, a notebook PDF.

In the [[options]]:

- boards and diagrams into PNG, JPG or WebP: **Picture quality** (for JPG and WebP) and **Longest side of the picture**;
- notebooks into pictures: **Size of the pictures**, the longest side of each sheet, and **Picture quality**.

SVG stays a vector drawing: it grows without losing sharpness. An empty board says **There is nothing drawn in this file.**; a board with no shapes, texts or arrows does not become a diagram: **No shapes, texts or arrows on this board to turn into a diagram.**

The other way round, a PDF into a notebook or a board, is in [Convert a PDF](help:savconverter/convert-pdf).

## Tasks

- A SavTasks list (`.savtas`) becomes CSV (at first), or Markdown or TXT: **A checklist with the dates and the subtasks**.
- A TXT or Markdown file becomes a `.savtas` list (the **Other apps of SavOffice** group): **Each line a task (a Markdown checklist too)**. A line with `[x]` is already done; a line indented under another becomes one of its subtasks; a `#` heading at the top names the list.

A file with no tasks says **No task found in this file.** A list can be up to 6 MB.

## Open the result

**Open in…** opens the result in its app: SavWhiteboard, SavDiagrams, SavNotebooks or SavTasks ([SavConverter and the other apps](help:savconverter/other-apps)).

## The other small files

- [Convert subtitles](help:savconverter/subtitles): SRT, WebVTT, ASS and SBV.
- [Contacts and calendars](help:savconverter/contacts-calendars): vCard, iCalendar, the CSV files of Google and Outlook, SavContacts and SavCalendar.
- [Scores: SavScores and MusicXML](help:savconverter/scores): into PDF, MIDI and pictures.
