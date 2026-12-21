---
title: Limits and what it does not do
summary: How many files go into the list, how big they can be, how much the history keeps, the languages of the OCR and the conversions SavConverter does not make.
category: problems
order: 20
keywords: limits, maximum, maximum size, too big, how many files, 300 files, 500, ocr languages, does not convert, unsupported format, read only
---

SavConverter converts in the browser, so some limits depend on the device (the free space, the memory) and others are fixed. Here are all the fixed ones.

## How many files

| What | Limit |
|---|---|
| Files in the [[convert]] list | 300 at a time: past that you read **The list holds at most 300 files** |
| Files sent from SavDrive or SavPhotos with [[convert-savconverter]] | 100 at a time |
| Pictures taken from a video | 500 for each video ([Take pictures from a video](help:savconverter/video-frames)) |
| Pictures in a ZIP or CBZ | 5000 |
| Conversions in the [history](help:savconverter/history) | the last 500; in **Recent** the last 30 |

## How big

Videos and sounds have no fixed limit: the result is written on the disk, and it needs about as much free space as the video ([Videos and audio](help:savconverter/videos-audio#time-and-big-files)). The other files:

| File | Up to |
|---|---|
| Subtitles, contacts, calendars | 20 MB |
| JSON | 60 MB |
| SavTasks lists, and a TXT or Markdown file that becomes a list | 6 MB |
| ZIP and CBZ files of pictures | 1 GB |

Past that you read **This file is too big to be converted here.** Documents, PDFs, presentations and pictures stop where the memory of the browser stops: with a very big file, a computer does better than a phone.

> [!note]
> In a browser that cannot write on the disk, such as a private window, the result of a video must fit in memory: if it does not you read **The result is too big for the memory of this browser…** In older versions of the Android app, results are saved on the phone up to 250 MB.

## What it does not do

- **A file does not become its own format**: an MP4 does not become MP4, a JPG does not become JPG. The exception is the **PDF with searchable text**. To make a file lighter in the same format there is [SavCompresser](help:savcompresser/getting-started).
- **Some formats are only read**: RTF, FB2, PPT, HEIC, draw.io; the 3GP, MPEG-TS and OGV videos; the AMR, WebM audio and CAF sounds. They can become something else, but nothing becomes them.
- **A document does not become a presentation**: the layout would be lost. A PDF does, a page for each slide ([Convert a PDF](help:savconverter/convert-pdf)).
- **The OCR reads Italian and English**, printed text better than handwriting ([Scans and photos](help:savconverter/scans-ocr)).
- **A PDF protected by a password** is not converted: take the password away in SavPdfs first.
- **Subtitles that are pictures**, such as those of DVDs, do not become text ([Convert subtitles](help:savconverter/subtitles)).
- **It does not edit files**: it does not trim a video, retouch a photo or change the text. The apps of SavOffice are there for that, such as SavPhotos, SavPdfs and SavDocuments.
- **Conversions go one at a time**, in the order of the list, and only while the page is open.

What your browser can do is in [Browsers and what they can do](help:savconverter/browsers).
