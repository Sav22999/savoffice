---
title: Word, Excel, PowerPoint and other documents
summary: DOCX, XLSX, PPTX, OpenDocument and EPUB made smaller through the pictures inside them, with the text and the layout left as they are.
category: features
order: 50
keywords: word, docx, excel, xlsx, powerpoint, pptx, presentation, odt, ods, odp, opendocument, epub, ebook, compress document, reduce presentation, pictures in document
---

What makes a document, a presentation or a book heavy is almost always the pictures inside: photos pasted in a report, the backgrounds of the slides, the illustrations of a book. SavCompresser makes those pictures smaller and leaves **everything else as it was**: the text, the styles, the tables, the formulas and the layout.

## Which documents

| Kind | Formats |
|---|---|
| Word | DOCX (DOCM too, with macros) |
| Excel | XLSX (XLSM too) |
| PowerPoint | PPTX (PPTM too) |
| OpenDocument | ODT, ODS, ODP |
| Books | EPUB |

The result keeps the format and the extension of the file.

## What each level does

- **Original quality**: the JPEG and PNG pictures inside lose their metadata, and the file is packed again. Nothing visible changes.
- **High quality**, **Medium quality**, **Low quality**: the JPEG and PNG pictures inside are written again as a picture of that level ([Pictures and photos](help:savcompresser/pictures)): a JPEG at 82% full size, at 70% with at most 2560 px, or at 50% with at most 1600 px; a PNG with a palette of colours.

Each picture keeps its name and its format, so the document finds it in the same place, at the same size on the page.

![Compressed documents](img:savcompresser/documents-done "A DOCX, a PPTX and an ODT compressed at Medium quality, each with its two sizes and its buttons")

> [!tip]
> A presentation full of photos, to send by email: **Medium quality**. The photos stay sharp on a screen, and the file often becomes a fraction of what it was.

## What stays as it is

- The text, the styles, the tables, the charts and everything that is not a picture.
- The pictures in other formats (EMF, WMF, SVG, GIF, TIFF).
- The videos and sounds inside a presentation.

A document with few or no pictures may have little to give away: then the row says **Original kept** ([The quality levels](help:savcompresser/levels)).

## The old formats

DOC, XLS and PPT, the files of the old versions of Office, cannot be compressed: in the browser there is no way to write them again without losing something. Turn them into DOCX, XLSX or PPTX with [SavConverter](app:savconverter), then compress the result here.

## Open the result

Next to the result, **Open in…** opens it in its SavOffice app: a DOCX or ODT in SavDocuments, an XLSX or ODS in SavSpreadsheets, a PPTX or ODP in SavPresentations, an EPUB in SavBooks ([Download the results or save them in SavDrive](help:savcompresser/results)).

A damaged file gives **This file is damaged or cannot be read.**
