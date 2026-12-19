---
title: Convert a PDF
summary: Turn a PDF into pictures, text or a file of SavDocuments, SavNotebooks, SavPresentations, SavBooks, SavWhiteboard and SavSpreadsheets.
category: files
order: 20
keywords: convert, pdf to word, pdf to images, pdf to jpg, pdf to png, extract text, pdf to excel, export, savconverter, ocr, searchable pdf
---

These tools are with the other [PDF tools](help:savpdfs/pdf-tools): in the home (**All tools**) or, with a PDF open, in [[more]] → **Tools…**.

## PDF to pictures

1. Press **PDF to pictures** and choose the PDF.
2. Choose the **Format** (PNG or JPEG) and the **Quality**: **For the screen (96 dpi)**, **Good (150 dpi)** or **For printing (300 dpi)**.
3. Press **Make**.

![The PDF to pictures window](img:savpdfs/pdf-to-pictures "The PDF to pictures window, with the Format and the Quality")

A single page is downloaded as a picture; several pages come in a ZIP file.

## Extract the text

**Extract the text** downloads all the text of the PDF in a `.txt` file.

## Into the other apps of SavOffice

Each tool makes a new file and opens it in the other app:

- **Convert to SavDocuments**: the text of the PDF as a document to edit.
- **Convert to SavNotebooks**: each page a sheet of a notebook, to write on by hand.
- **Convert to SavPresentations**: each page a slide, to present it.
- **Convert to SavBooks**: the text as a book, its titles as chapters.
- **Convert to SavWhiteboard**: the pages side by side on a board, to comment them.
- **Convert to SavSpreadsheets (experiment)**: the tables as a spreadsheet.

> [!warning]
> **Convert to SavSpreadsheets** is an experiment: rows and columns are guessed from where the text is on the page. Simple tables come out well; merged cells, text on several lines in a cell or tables that are pictures may come out wrong. Press **Convert anyway** and then check the spreadsheet.

## If the PDF has no text

The tools that take the text say **This PDF has no text to take (maybe it is a scan).** when the pages are pictures. Then use **PDF to pictures**, or **Convert to SavNotebooks**, **Convert to SavPresentations** or **Convert to SavWhiteboard**, which use the pages as pictures. To get the text of a scan use [[convert-savconverter]] (below): SavConverter reads it with the OCR.

## Other formats with SavConverter

The tools also have [[convert-savconverter]]: the PDF opens in SavConverter, which turns it into Word, OpenDocument, EPUB, Markdown or text (a scan too, reading the text with the OCR), a **PDF with searchable text**, pictures of the pages, a CBZ comic book or, as an experiment, a spreadsheet. See [Documents, PDFs, presentations and spreadsheets](help:savconverter/documents-pdf) and [Scans and photos: read the text (OCR)](help:savconverter/scans-ocr).

To save the PDF as it is see [Save, download and print](help:savpdfs/save-and-print).
