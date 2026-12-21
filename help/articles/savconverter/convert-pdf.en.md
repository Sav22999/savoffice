---
title: Convert a PDF
summary: A PDF into Word and the other documents, into slides, pictures or a CBZ comic book, into a notebook or a board, and its tables into a spreadsheet.
category: create
order: 72
keywords: pdf, pdf to word, pdf to docx, pdf to text, pdf to jpg, pdf to png, pdf to images, pdf to powerpoint, pdf to excel, pdf tables, pdf to cbz, comic book, editable pdf
---

A PDF becomes almost anything: its **text** into a document, its **pages** into pictures or slides, its **tables** into a spreadsheet. The same engine as SavPdfs reads it, in the browser.

![The menu of the formats of a PDF](img:savconverter/format-menu "The menu of the formats of a PDF, with the groups Documents, Text read from the pictures (OCR), Presentations and Pages as pictures")

## What it becomes

| Group in the menu | Formats | What you get |
|---|---|---|
| **Documents** | DOCX, ODT, DOC, `.savdoc`, EPUB, `.savboo`, Markdown, HTML, TXT | **The text and its paragraphs; a scan is read with the OCR** |
| **Text read from the pictures (OCR)** | **PDF with searchable text** | the same pages, with text that can be searched and copied |
| **Presentations** | PPTX, ODP, `.savpre` | **Every page as a slide** |
| **Pages as pictures** | PNG, JPG, WebP | **Every page as a picture**, several pages in a ZIP |
| **Pages as pictures** | CBZ | **A comic book: every page a picture** |
| **Other apps of SavOffice** | `.savnot`, `.savwhi` | a SavNotebooks notebook or a SavWhiteboard board |
| **Spreadsheets** | XLSX, ODS, CSV, `.savspr`, JSON | **The tables found in the text** (experimental) |

At first a PDF becomes DOCX. For scans see [Scans and photos: read the text (OCR)](help:savconverter/scans-ocr).

## Into a document (PDF to Word)

1. Add the PDF, or press the **PDF to Word** tool ([Use the tools](help:savconverter/tools)).
2. Choose the format in the **Documents** group.
3. Press [[convert]].

SavConverter takes the text of the page and rebuilds its paragraphs and headings (where the letters are larger). Headers and footers repeated on many pages, and page numbers, are left out. It does not keep the exact layout: columns, pictures and text boxes become flowing text.

> [!tip]
> Do you need the PDF as it is, only with text to search and copy? Choose **PDF with searchable text**. Do you need the pages exactly the same? Choose a format of **Pages as pictures**.

## Into pictures or a comic book

PNG, JPG or WebP make one picture for each page: a single page gives a picture, several pages a ZIP. CBZ puts all the pages into a comic book, which comic reader apps leaf through like a book. In the [[options]]:

- **Size of the pictures**: the longest side of each page, 1000, 2000 (at first) or 3000 px;
- **Picture quality**, for JPG and WebP.

The **PDF to pictures** tool makes every page a JPG.

## Into slides, a notebook or a board

- **Presentations**: each page becomes a slide, as a picture. Handy to show a PDF in SavPresentations; the text cannot be changed.
- **SavNotebooks** (`.savnot`): each page becomes a sheet of the notebook, to write on by hand.
- **SavWhiteboard** (`.savwhi`): the pages sit side by side on a board, four in a row, to comment on them together.

## The tables into a spreadsheet

The tables are an experiment: rows and columns are guessed from where the text is on the page. Simple tables come out well; merged cells, text on several lines or tables that are pictures may come out wrong. Before starting, the **Some conversions are experimental** window reminds you. If the PDF has no text you read **There is no text in this PDF…**: the tables of a scan are not read.

## If it does not work

- **This PDF is protected by a password: open it in SavPdfs first.**: in SavPdfs use **Remove password** in the [tools](help:savpdfs/pdf-tools#passwords), with the password of the PDF, then convert the copy.
- **This PDF is damaged or cannot be read.**: try **Repair PDF** in the [SavPdfs tools](help:savpdfs/pdf-tools).
- Other cases in [Troubleshooting and questions](help:savconverter/troubleshooting).
