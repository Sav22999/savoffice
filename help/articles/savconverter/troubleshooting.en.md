---
title: Troubleshooting and questions
summary: What to do when a file does not convert, the engine does not start, a format is greyed, the result does not go to SavDrive or an error shows up.
category: problems
order: 10
keywords: problems, error, does not convert, damaged, password, engine, too big, greyed, not in this browser, savdrive, space, ocr, questions
---

## A file does not go in or cannot be converted

| Message | What to do |
|---|---|
| **This kind of file cannot be converted** | SavConverter does not know that format: see [What each format becomes](help:savconverter/formats) |
| **Not in this browser** / **not in this browser** | the browser cannot make that conversion: see [Browsers and what they can do](help:savconverter/browsers) |
| **The list holds at most 300 files** | convert these, then press **Clear the list** and add the others |
| **This file cannot become that format.** | choose another format in the menu of the file |
| **This file is too big to be converted here.** | split the file, or convert a part at a time: the limits are in [Limits and what it does not do](help:savconverter/limits) |

## The conversion does not succeed

| Message | What to do |
|---|---|
| **This file is damaged or cannot be read.** / **This file cannot be read.** | open it in its app to check it, then save it again |
| **This PDF is damaged or cannot be read.** | try **Repair PDF** in the [SavPdfs tools](help:savpdfs/pdf-tools) |
| **This PDF is protected by a password: open it in SavPdfs first.** | the PDF asks for its password: open it in SavPdfs |
| **There is no text in this PDF…** | it is a scan: in the [[options]] choose **Scanned pages (OCR)** › **When there is no text** or **Always** ([Scans and photos](help:savconverter/scans-ocr)) |
| **This file is damaged, or its format is not known.** | the video or audio cannot be read: try another file |
| **There is no video in this file.** / **There is no audio in this file.** | the file does not have that part: choose another format |
| **This browser cannot write that format.** | choose another format |
| **The conversion did not succeed.** | press **Try again**; if it happens again, try another format or other [options](help:savconverter/options) |

More messages are in the articles of each kind of file: [Convert subtitles](help:savconverter/subtitles), [Contacts and calendars](help:savconverter/contacts-calendars), [Spreadsheets, CSV and JSON](help:savconverter/spreadsheets-data), [Boards, diagrams, notebooks and tasks](help:savconverter/other-formats), [Scores](help:savconverter/scores), [Make a GIF from a video](help:savconverter/video-to-gif).

## The engine for video and audio

| Message | What to do |
|---|---|
| **The engine could not be downloaded: check the connection and try again.** | the engine (32 MB) is downloaded the first time: it needs the connection |
| **The engine could not start in this browser.** | try without extensions or with another browser ([Browsers and what they can do](help:savconverter/browsers)) |
| **The engine stopped unexpectedly: try again.** | press **Try again**; with a very big video try a lower **Size** |
| **There is not enough free space on this device for the result: free some space and try again.** | the result is written on the disk: it needs about as much free space as the video |
| **The result is too big for the memory of this browser: try with Chrome, Edge, Firefox or SavOffice for the computer, or choose a lower resolution.** | this browser cannot write the result on the disk (a private window, for example): use one of those or a lower **Size** |

## SavDrive

| Message | What to do |
|---|---|
| **SavDrive cannot be reached now: sign in to SavDrive and try again.** | open [SavDrive](app:savdrive), check that you are signed in, then press **Save in SavDrive** again |
| **There is not enough space in SavDrive** | free some space: it is one for every app ([Your SavOffice space](help:savoffice/storage-space)) |
| **This needs an account** | SavDrive works with an account: [Use SavConverter without an account](help:savconverter/without-account) |
| **2 files of SavDrive did not open: sign in to SavDrive and try again** | the files sent from SavDrive did not arrive: check you are signed in to SavDrive, then press [[convert-savconverter]] again |

## Questions

**Are my files uploaded anywhere?** No: they are converted in the browser. They leave the device only if you save the result in SavDrive ([Privacy](help:savconverter/privacy)).

**Where is a file I converted yesterday?** If you downloaded it, in the downloads folder of the device that downloaded it; if you saved it in SavDrive, in the **SavConverter** folder. The [history](help:savconverter/history) says where it went.

**Why is the first conversion of a video slow?** The engine is downloaded the first time (32 MB); after that it stays on the device ([Videos and audio](help:savconverter/videos-audio)).

**The PDF converted into Word does not look like the original.** From a PDF the text is taken with its paragraphs, not the exact layout. To keep the pages as they are, choose a format of **Pages as pictures**, or **PDF with searchable text** if you only need to search the text ([Convert a PDF](help:savconverter/convert-pdf)).

**Can I convert an MP4 into MP4, or a PDF into PDF?** No: a file does not become its own format, except the **PDF with searchable text**. For a lighter file in the same format there is SavCompresser ([Limits and what it does not do](help:savconverter/limits)).

**The list is gone.** The list lives while the app is open: reloading the page starts it empty. The results already downloaded or saved in SavDrive stay.

Didn’t find the answer? See [Service status and support](help:status-and-support).
