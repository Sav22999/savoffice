---
title: Which files can be compressed
summary: Every format SavCompresser makes smaller, with its extensions, the format of the result at each level and the files that stay out.
category: features
order: 15
keywords: formats, extensions, file types, supported, which files, what it becomes, jpg, png, heic, mp4, mov, mp3, wav, docx, pptx, xlsx, epub, odt, not supported, format not known
---

SavCompresser makes five kinds of file smaller: PDFs, pictures, videos, audio and documents. It recognises a file by its extension and, when that is not enough, by the type the device gives it.

## The formats

| Kind | Formats (extensions) |
|---|---|
| **PDFs** | PDF (`.pdf`) |
| **Pictures** | JPEG (`.jpg`, `.jpeg`, `.jfif`, `.jpe`), PNG, WebP, AVIF, HEIC (`.heic`, `.heif`), GIF, BMP, TIFF (`.tif`, `.tiff`) |
| **Videos** | MP4, M4V, MOV (`.mov`, `.qt`), MKV, WebM, AVI, WMV (`.wmv`, `.asf`), FLV, 3GP (`.3gp`, `.3g2`), MPEG (`.mpeg`, `.mpg`, `.vob`), MPEG-TS (`.ts`, `.mts`, `.m2ts`), Ogg video (`.ogv`) |
| **Audio** | MP3, M4A, AAC, Ogg Vorbis (`.ogg`, `.oga`), Opus, FLAC, WAV (`.wav`, `.wave`), AIFF (`.aif`, `.aiff`, `.aifc`), WMA, AMR, WebM audio (`.weba`), CAF |
| **Documents** | Word (`.docx`, `.docm`), Excel (`.xlsx`, `.xlsm`), PowerPoint (`.pptx`, `.pptm`), OpenDocument (`.odt`, `.ods`, `.odp`), EPUB |

The same five families are the sections of the [history](help:savcompresser/history): **PDFs**, **Pictures**, **Videos**, **Audio** and **Documents**.

## What each file becomes

Almost every file stays in its format. When it changes, the row says so before compressing with an arrow, for example **→ MP3**, and the extension of the result changes.

| The file | At **Original quality** | At high, medium and low quality |
|---|---|---|
| PDF, JPEG, PNG, WebP, GIF | stays in its format | stays in its format |
| AVIF | stays as it is | AVIF; WebP or JPEG where the browser cannot write AVIF |
| HEIC | stays as it is | JPEG (PNG when it is transparent) |
| BMP, TIFF | PNG, without losing anything | JPEG (PNG when it is transparent) |
| MP4, MOV, MKV | stays in its format | stays in its format |
| WebM | WebM | WebM |
| M4V, AVI, WMV, FLV, 3GP, MPEG, MPEG-TS, Ogg video | MP4 | MP4 |
| MP3, M4A, AAC, Ogg, Opus | stays in its format | stays in its format |
| WAV, AIFF, FLAC, CAF | FLAC, without losing anything | MP3 |
| WMA, AMR | stays in its format | MP3 |
| WebM audio | stays in its format | Opus |
| Word, Excel, PowerPoint, OpenDocument, EPUB | stays in its format | stays in its format |

What happens inside each kind is in [PDFs](help:savcompresser/pdf), [Pictures and photos](help:savcompresser/pictures), [Videos and audio](help:savcompresser/videos-audio) and [Word, Excel, PowerPoint and other documents](help:savcompresser/documents).

> [!tip]
> A form takes only JPG? An iPhone HEIC photo becomes JPEG at **High quality** or lower. To change the format without making the file smaller, there is [SavConverter](app:savconverter).

## What stays out

- **DOC**, **XLS** and **PPT**, the files of the old versions of Office: turn them into DOCX, XLSX or PPTX with [SavConverter](app:savconverter) first.
- **SVG**, **ICO** and camera **RAW** photos.
- Archives such as **ZIP**, text files and every other kind.

A file of these kinds stays in the list with **format not known** under its name and **This kind of file cannot be compressed here**; take it away with [[remove]]. From a folder, instead, only the files that can be made smaller go in. See [Problems and questions](help:savcompresser/troubleshooting).

## Where they can come from

The same formats come in from everywhere: from the device, from a folder, dropped onto the page, from SavDrive and SavPhotos with [[compress-savcompresser]] and, with the app installed on a computer, with **Open with** › SavCompresser ([The tools](help:savcompresser/tools), [SavCompresser and the other apps](help:savcompresser/other-apps)).
