---
title: Documents, PDFs, presentations and spreadsheets
summary: Word, OpenDocument, ePub, Markdown and SavOffice files with the converters of the apps; a PDF into text, slides, pictures or tables; presentations and spreadsheets from one format to another.
category: create
order: 70
keywords: word, docx, doc, odt, rtf, epub, markdown, pdf, pdf to word, word to pdf, powerpoint, pptx, excel, xlsx, csv, json, cbz, comic book, presentation to pdf
---

SavConverter converts documents, presentations and spreadsheets with the same converters as SavDocuments, SavBooks, SavPresentations and SavSpreadsheets: the result is what those apps would make.

## Documents

DOCX, DOC, ODT, RTF, Markdown, HTML, TXT, EPUB, FB2, `.savdoc` and `.savboo` become one another and PDF. RTF and FB2 are only read.

- The **PDF** is laid out as SavDocuments does it.
- **EPUB** and `.savboo` go through SavBooks: a document becomes a book, a book becomes EPUB, Word or PDF.
- A TXT or Markdown file can also become a SavTasks list ([Subtitles, contacts, calendars, drawings and tasks](help:savconverter/other-formats)).

![The formats of a document](img:savconverter/docx-menu "The menu of the formats of a DOCX, with the Documents group")

A document does not become a presentation: the layout would be lost.

> [!note]
> When a document uses a Bunny Fonts typeface, the browser downloads it to make the PDF, as in SavDocuments ([Privacy](help:savconverter/privacy)).

## PDFs

In the menu of a PDF:

| Group | What it becomes |
|---|---|
| **Documents** | **The text and its paragraphs; a scan is read with the OCR** ([Scans and photos](help:savconverter/scans-ocr)) |
| **Text read from the pictures (OCR)** | **PDF with searchable text**: the same pages, with text that can be searched and copied |
| **Presentations** | PPTX, ODP, `.savpre`: **Every page as a slide** |
| **Pages as pictures** | PNG, JPG, WebP: **Every page as a picture**, several pages in a ZIP; CBZ: **A comic book: every page a picture** |
| **Other apps of SavOffice** | a SavNotebooks notebook to write on, or a SavWhiteboard board: every page as a picture |
| **Spreadsheets** | XLSX, ODS, CSV, `.savspr`, JSON: **The tables found in the text** (experimental) |

The tables are an experiment: rows and columns are guessed from where the text is on the page. Simple tables come out well; merged cells, text on several lines or tables that are pictures may come out wrong.

A PDF protected by a password says **This PDF is protected by a password: open it in SavPdfs first.**

## Presentations

PPTX, PPT, ODP and `.savpre` become PDF, PPTX, ODP and `.savpre`, with the importers and exporters of SavPresentations. Into PNG, JPG or WebP they make **Every slide as a picture**, several slides in a ZIP. PPT is only read.

## Spreadsheets

XLSX, XLS, ODS, CSV, TSV and `.savspr` become one another, JSON and HTML, read and written as SavSpreadsheets does.

- **PDF, DOCX, ODT** (experimental): **The sheets as tables**.
- **JSON into a sheet**: **A list of objects becomes rows; their fields become columns**.
- **A sheet into JSON**: the first row gives the names of the fields; each row below becomes an object.
- A CSV of contacts or events, as Google or Outlook export it, also becomes vCard or iCalendar ([Subtitles, contacts, calendars, drawings and tasks](help:savconverter/other-formats)).

## Open the result

Next to the result, **Open in…** opens it in its app: SavDocuments, SavBooks, SavPresentations, SavSpreadsheets or, for a PDF, SavPdfs. See [Download the results or save them in SavDrive](help:savconverter/results).
