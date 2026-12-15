---
title: Browsers and what they can do
summary: Why a format is greyed with “not in this browser”, what each kind of conversion needs and which browser to use.
category: devices
order: 20
keywords: browser, not in this browser, greyed, chrome, edge, firefox, safari, compatibility, webassembly, avif, animated webp, update
---

SavConverter converts everything in the browser, so what it can do depends on the browser you use. When it opens it checks what this browser can do, and says so **before** starting: a conversion that cannot work never starts.

![Not in this browser](img:savconverter/not-in-browser "The menu of the formats with one format greyed and not in this browser")

## How you see it

- In the menu of the formats, what this browser cannot do is greyed, with **not in this browser**.
- Under the file a line says why and what to do.
- On the empty page, the card of a kind of file this browser cannot read has a warning.
- A file that cannot be converted into any format here stays in the list with **Not in this browser**; if every file you added is like that, **These files cannot be converted in this browser** shows up.
- If you press [[convert]] with some of these files, the **Not in this browser** window lists them: **These conversions do not work in this browser, so they will not start:**. **Convert the others** starts the rest.

## What each conversion needs

| For | If it is missing you read | What to do |
|---|---|---|
| videos and audio, GIF and TIFF | **This browser cannot run the engine of videos and audio…** | a recent Chrome, Edge, Firefox or Safari |
| the text of scans and photos (OCR) | **This browser cannot run the text recognition (OCR)…** | a recent Chrome, Edge, Firefox or Safari |
| HEIC photos | **This browser cannot run the decoder of HEIC photos…** | a recent Chrome, Edge, Firefox or Safari |
| DOCX, XLSX, PPTX, ePub, OpenDocument and SavOffice files | **This browser is too old to open or make DOCX, XLSX, PPTX…** | update the browser |
| PDFs | **This browser is too old to read PDFs here…** | Chrome or Edge 119, Firefox 121, Safari 17.4 or later |
| animated WebP | **This browser cannot read the frames of an animated WebP…** | a recent Chrome or Edge |
| reading AVIF | **This browser cannot read AVIF pictures…** | a recent Chrome, Edge, Firefox or Safari |
| writing AVIF or WebP | **This browser cannot write AVIF pictures: choose another format.** (or WebP) | another format, or another browser |

> [!note]
> Browsers that cannot write WebP by themselves, such as Safari, have the engine for video and audio write it: the first time it is downloaded (32 MB).

## If the engine does not start

The engine for video and audio and the one of the OCR use WebAssembly. Some extensions or security settings of the browser block it: then you read **The engine could not start in this browser.** Try a window without extensions, or another browser.

## Which browser to use

An up-to-date Chrome, Edge, Firefox or Safari does nearly everything. For the heaviest conversions, such as long videos, a computer is faster than a phone. On a computer there is also [SavOffice for the computer](help:savoffice/desktop-app).
