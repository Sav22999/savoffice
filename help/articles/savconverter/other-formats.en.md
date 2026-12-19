---
title: Subtitles, contacts, calendars, drawings and tasks
summary: SRT, WebVTT, ASS and SBV; vCard, iCalendar and the CSV files of Google and Outlook; the boards, diagrams, notebooks and lists of SavOffice into pictures, PDF and text.
category: create
order: 80
keywords: subtitles, captions, srt, vtt, webvtt, ass, ssa, sbv, youtube, vcard, vcf, contacts, google csv, outlook, ics, icalendar, calendar, whiteboard, diagram, draw.io, notebook, tasks, checklist
---

Besides documents, pictures and videos, SavConverter converts the smaller files that travel from one app to another.

![Subtitles, contacts and a calendar](img:savconverter/other-list "An SRT turned into WebVTT, a vCard and an iCalendar turned into CSV, each with its buttons")

## Subtitles

SRT (SubRip), WebVTT, ASS/SSA (Advanced SubStation) and SBV (YouTube) become one another, with their timings. In TXT there is **Only the words, line after line**, for example to read the dialogue.

The subtitles inside a video are taken by converting the video: see [Videos and audio](help:savconverter/videos-audio#the-subtitles-of-a-video).

## Contacts

vCard (`.vcf`) and SavContacts files (`.savcon`) become vCard, CSV or `.savcon`, read and written as SavContacts does.

- Into CSV, **CSV for** chooses the columns of **Google** or **Outlook**, the app that will open the file.
- From `.savcon` into vCard, **vCard version** chooses **vCard 3.0** (opens everywhere) or **vCard 4.0**.
- A CSV exported from Google or Outlook becomes vCard or `.savcon`: its menu has the **Contacts** group, next to the spreadsheets.

A file with no contacts says **No contact found in this file.**

## Calendars

iCalendar (`.ics`) and SavCalendar files (`.savcal`) become iCalendar, CSV or `.savcal`, as SavCalendar does. A CSV of events, as Google or Outlook export it, becomes iCalendar or `.savcal` (the **Calendars** group in its menu). A file with no events says **No event found in this file.**

## Drawings and notes

| The file | Becomes |
|---|---|
| A SavWhiteboard board (`.savwhi`) | PNG, JPG, WebP or SVG (**What is drawn, as a picture**); PDF (**One page as big as the drawing**); a `.savdia` diagram (**Shapes and arrows become a diagram**) |
| A SavDiagrams diagram (`.savdia`) | PNG, JPG, WebP, SVG or PDF |
| A draw.io file (`.drawio`) | a `.savdia` diagram, or PNG, JPG, WebP, SVG or PDF |
| A SavNotebooks notebook (`.savnot`) | PDF (**Every sheet a page, as it is drawn**); PNG, JPG or WebP (**Every sheet as a picture**) |

An empty board says **There is nothing drawn in this file.**; a board with no shapes, texts or arrows does not become a diagram.

## Tasks

- A SavTasks list (`.savtas`) becomes CSV, or Markdown or TXT: **A checklist with the dates and the subtasks**.
- A TXT or Markdown file becomes a `.savtas` list: **Each line a task (a Markdown checklist too)**.

A file with no tasks says **No task found in this file.**

## Open the result

**Open in…** opens the result in its app: SavContacts, SavCalendar, SavWhiteboard, SavDiagrams, SavNotebooks or SavTasks ([SavConverter and the other apps](help:savconverter/other-apps)).
