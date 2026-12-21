---
title: What each format becomes
summary: Every format SavConverter reads and the ones each can become: documents, PDFs, pictures, videos, audio, subtitles, contacts, calendars, scores and SavOffice files.
category: create
order: 20
keywords: formats, extensions, file types, docx, pdf, jpg, heic, mp4, mp3, gif, csv, vcf, ics, srt, epub, word, excel, powerpoint, musicxml, midi, default format
---

The menu next to a file has only the formats that file can become, in groups. Each format is written with its extension and, when it helps, its name: **DOCX · Word**, **JPG · JPEG**, **MP4**.

![The menu of the formats](img:savconverter/format-menu "The menu of the formats of a PDF, with the groups Documents, Text read from the pictures (OCR), Presentations and Pages as pictures")

## From one format to another

| The file | Can become |
|---|---|
| **Documents**: DOCX, DOC, ODT, RTF, Markdown, HTML, TXT, EPUB, FB2, `.savdoc`, `.savboo` | PDF, DOCX, ODT, DOC, `.savdoc`, EPUB, `.savboo`, Markdown, HTML, TXT; a TXT or Markdown file also a SavTasks list |
| **PDF** | the document formats (its text), **PDF with searchable text**, PPTX, ODP, `.savpre`, PNG, JPG, WebP, CBZ, `.savnot`, `.savwhi`; XLSX, ODS, CSV, `.savspr`, JSON (experimental) |
| **Presentations**: PPTX, PPT, ODP, `.savpre` | PDF, PPTX, ODP, `.savpre`; PNG, JPG, WebP (every slide) |
| **Spreadsheets**: XLSX, XLS, ODS, CSV, TSV, `.savspr` | XLSX, ODS, XLS, CSV, TSV, `.savspr`, JSON, HTML; PDF, DOCX, ODT (experimental); a CSV also contacts and calendars |
| **JSON** | XLSX, ODS, XLS, CSV, TSV, `.savspr`, HTML |
| **Pictures**: PNG, JPG, WebP, AVIF, GIF, BMP, TIFF, ICO, SVG, HEIC | PNG, JPG, WebP, AVIF, GIF, BMP, TIFF, ICO; PDF; DOCX, ODT, TXT, Markdown (the text, with the OCR); MP4, WebM |
| **ZIP** and **CBZ** of pictures | PDF |
| **Videos**: MP4, WebM, MOV, MKV, AVI, WMV, FLV, MPEG, 3GP, MPEG-TS, OGV | MP4, WebM, MOV, MKV, AVI, WMV, FLV, MPEG; animated GIF and WebP; JPG and PNG (frames); MP3, M4A, WAV, FLAC, OGG, Opus, AAC, AIFF, WMA; SRT, VTT, ASS |
| **Audio**: MP3, WAV, M4A, AAC, OGG, Opus, FLAC, AIFF, WMA, AMR, WebM audio, CAF | MP3, M4A, WAV, FLAC, OGG, Opus, AAC, AIFF, WMA; MP4, WebM, MOV (a video) |
| **Subtitles**: SRT, VTT, ASS/SSA, SBV | SRT, VTT, ASS, SBV, TXT |
| **Contacts**: vCard, `.savcon` | vCard, CSV, `.savcon` |
| **Calendars**: iCalendar, `.savcal` | iCalendar, CSV, `.savcal` |
| **SavWhiteboard** (`.savwhi`) | PNG, JPG, WebP, SVG, PDF; `.savdia` |
| **SavDiagrams** (`.savdia`) and **draw.io** | PNG, JPG, WebP, SVG, PDF; a draw.io file also `.savdia` |
| **SavNotebooks** (`.savnot`) | PDF; PNG, JPG, WebP (every sheet) |
| **SavTasks** (`.savtas`) | CSV, Markdown, TXT |
| **Scores**: SavScores (`.savsco`), MusicXML (`.musicxml`, `.mxl`) | PDF, MIDI, PNG, JPG, WebP, SVG; one into the other |

A file does not become its own format: for example an MP4 is not converted into MP4. The one exception is the **PDF with searchable text**, which adds the text read by the OCR to the same pages. MIDI is only written; which formats are only read is in [Limits and what it does not do](help:savconverter/limits).

## The format already chosen

A file comes into the list with the format usually needed: a PDF becomes DOCX, a document PDF, a HEIC photo JPG, a video MP4 (and an MP4 MP3), a sound MP3, an XLSX CSV. When you choose another format and convert, SavConverter remembers it: next time a file of the same kind comes already with that one. **Back to the defaults**, in the [settings](help:savconverter/settings), forgets it.

## The names in the menu

- **PDF with searchable text**: the same pages of the PDF, with text that can be searched and copied.
- **GIF animation**, **WebP animation**: a piece of a video as an animation, without sound.
- **Pictures in JPG**, **Pictures in PNG**: the frames of a video.
- **experimental**: the result may not be precise (see [Convert many files at once](help:savconverter/convert-files#experimental-conversions)).
- **not in this browser**: the browser you use cannot make that conversion (see [Browsers and what they can do](help:savconverter/browsers)).

## What the conversion keeps

Under the file a line says what is left of the file you started from. For example:

- **The text and its paragraphs; a scan is read with the OCR**: a PDF into a document.
- **Every page as a picture** or **Every page as a slide**: a PDF into pictures, a presentation or a notebook.
- **The tables found in the text**: a PDF into a spreadsheet.
- **An animation stays animated in GIF and WebP; the other formats keep its first frame**.

## In more detail

- [Documents and presentations](help:savconverter/documents-pdf)
- [Convert a PDF](help:savconverter/convert-pdf)
- [Spreadsheets, CSV and JSON](help:savconverter/spreadsheets-data)
- [Convert pictures](help:savconverter/pictures) and [Join several pictures into one file](help:savconverter/join-pictures)
- [Videos and audio](help:savconverter/videos-audio), [Make a GIF from a video](help:savconverter/video-to-gif), [Take pictures from a video](help:savconverter/video-frames), [Turn an audio into a video](help:savconverter/audio-to-video)
- [Scans and photos: read the text (OCR)](help:savconverter/scans-ocr)
- [Convert subtitles](help:savconverter/subtitles), [Contacts and calendars](help:savconverter/contacts-calendars)
- [Boards, diagrams, notebooks and tasks](help:savconverter/other-formats), [Scores: SavScores and MusicXML](help:savconverter/scores)
