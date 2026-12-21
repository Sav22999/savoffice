---
title: Troubleshooting and questions
summary: What to do when a file is not smaller, cannot be read, the engine does not download or start, a very big video stops, or a format is left out.
category: problems
order: 10
keywords: problems, error, not smaller, original kept, cannot be read, damaged, password, engine, not downloaded, big video, memory, doc, xls, ppt, svg, raw, savdrive, space, target size, private window, confirm email, questions
---

## The file is not smaller

The row says **Original kept**: the result would not have been smaller than the file by at least 1%, so SavCompresser kept the original as it is ([The quality levels](help:savcompresser/levels)).

| Message | What to do |
|---|---|
| **The compressed file was not smaller (or by less than 1%): the original is kept as it is.** | the file was already well compressed: choose a lower level and press [[compress]] again |
| **Nothing can be taken away from this file without losing quality: try a lower level.** | at **Original quality** this file has nothing to give away (an AVIF, a HEIC photo, a GIF, some videos): choose **High quality** or lower |
| **This file could not be optimised: the original is kept.** | the inside of the file is not what its name says: try a lower level, or save it again in the program that made it |

A photo already sent through a chat app, or a video already made smaller, has often little left to give away even at **Low quality**.

## A file does not go in

| Message | What to do |
|---|---|
| **This kind of file cannot be compressed here** / **These files cannot be compressed here.** | SavCompresser does not know that format: see [What is left out](#what-is-left-out) below |
| **The list holds at most 300 files.** | compress these, then press **Clear the list** and add the others |
| **This file cannot be compressed.** | the format of the file is not known: check its extension |

## The compression does not succeed

| Message | What to do |
|---|---|
| **This file is damaged or cannot be read.** / **This file cannot be read.** | open it in its app or program to check it, then save it again |
| **This PDF is damaged or cannot be read.** | try **Repair PDF** in the [SavPdfs tools](help:savpdfs/pdf-tools) |
| **This PDF is protected by a password: remove it in SavPdfs first.** | open it in [SavPdfs](app:savpdfs), remove the password, then compress it here ([PDFs](help:savcompresser/pdf)) |
| **The PDF engine could not be loaded.** | check the connection and reload the page |
| **This file is damaged, or its format is not known.** | the video or audio cannot be read: try another file |
| **There is no video in this file.** / **There is no audio in this file.** | the file does not have that part: check that it is the right file |
| **This browser cannot write that format.** | try another browser: a recent Chrome, Edge, Firefox or Safari ([Browsers and what each kind of file needs](help:savcompresser/browsers)) |
| **The compression did not succeed.** | press **Try again**; if it happens again, try another level |

## The engine for videos and audio

| Message | What to do |
|---|---|
| **The engine could not be downloaded: check the connection and try again.** | the engine (32 MB) is downloaded the first time: it needs the connection. Download it beforehand in [[menu:Settings > Engine]] |
| **The engine could not start in this browser.** | the engine uses WebAssembly, which some extensions or security settings block: try a window without extensions, or another browser |

If the engine is downloaded again every time, perhaps you use a private window, or the browser clears the data of the site when you close it ([Browsers and what each kind of file needs](help:savcompresser/browsers)).

## Very big videos

A video is compressed by the processor of the device, in the browser: a long one can take many minutes, more on a phone. Keep the page open and in front until it ends.

If a very big video ends with **The compression did not succeed.**, SavCompresser has already tried it once more on a fresh engine by itself. Then:

1. Press **Try again**, with only that video in the list.
2. Choose **Low quality**: the video becomes at most 720p, and the engine needs less memory.
3. Compress it on a computer, which has more memory than a phone.

See [Videos and audio](help:savcompresser/videos-audio).

## SavDrive

| Message | What to do |
|---|---|
| **SavDrive cannot be reached now.** | open [SavDrive](app:savdrive), check that you are signed in, then press **Save in SavDrive** again |
| **There is not enough space in SavDrive** | free some space: it is one for every app ([Your SavOffice space](help:savoffice/storage-space)) |
| **This needs an account** | SavDrive works with an account: [Use SavCompresser without an account](help:savcompresser/without-account) |
| **2 files of SavDrive did not open: sign in to SavDrive and try again** | sign in to SavDrive, then choose the files again ([SavCompresser and the other apps](help:savcompresser/other-apps)) |

## What is left out

- **DOC, XLS and PPT**, the files of the old versions of Office: in the browser there is no way to write them again without losing something. Turn them into DOCX, XLSX or PPTX with [SavConverter](app:savconverter), then compress them ([Word, Excel, PowerPoint and other documents](help:savcompresser/documents)).
- **SVG**, **ICO** and the **RAW** photos of cameras.
- Inside PDFs, the pictures in CMYK colours, with a palette or in black and white, and the black and white scans (CCITT, JBIG2): they stay as they are ([PDFs](help:savcompresser/pdf)).
- Inside documents and presentations, the videos and sounds, and the pictures that are not JPEG or PNG.
- A **target size**, such as “under 2 MB”, cannot be asked for yet: choose a lower level and look at the result ([Make a file small enough for email or a size limit](help:savcompresser/email-size)).

## Signing in

| Message | What to do |
|---|---|
| **Confirm your email to go on** | open the link we sent you by email; if you do not see it, look in the spam or press **Send the link again** ([Sign in to SavOffice](help:savoffice/sign-in)) |
| **SavCompresser is not open yet** | for a while SavCompresser is open only to the SavOffice administrators, and it will come back to everyone when it is ready: press **Back to SavOffice** |

## Questions

**Are my files uploaded anywhere?** No: they are compressed in the browser. They leave the device only if you save the result in SavDrive ([Privacy](help:savcompresser/privacy)).

**Does the photo still say where it was taken?** At **Original quality** HEIC and AVIF photos stay as they are, and a result almost the same as the original leaves the original: see [Remove the location and hidden data from files](help:savcompresser/remove-metadata).

**Is the original changed?** No: SavCompresser always makes a new file, with **(compressed)** in its name. The original stays on your device or in SavDrive.

**Where is a file I compressed yesterday?** If you downloaded it, in the downloads folder of the device that downloaded it; if you saved it in SavDrive, in the **SavCompresser** folder. The [history](help:savcompresser/history) says where it went.

**Why is the first compression of a video slow?** The engine is downloaded the first time (32 MB); after that it stays in the browser, for SavConverter too ([Videos and audio](help:savcompresser/videos-audio)).

**Why did the total not change?** Only the files that came out smaller count, with an account and a connection. A file whose original was kept saved nothing ([The history and the total compressed](help:savcompresser/history)).

**The list is gone.** The list lives while the app is open: reloading the page starts it empty. The results already downloaded or saved in SavDrive stay.

Didn’t find the answer? See [Service status and support](help:status-and-support).
