---
title: Browsers and what each kind of file needs
summary: Why what SavCompresser can do depends on the browser, what videos, HEIC photos, WebP and AVIF need, private windows and which browser to use.
category: devices
order: 20
keywords: browser, chrome, edge, firefox, safari, compatibility, webassembly, private window, incognito, private browsing, webp, avif, heic, engine, cannot write, memory, update
---

SavCompresser compresses everything in the browser, on your device: that is why what it can do depends a little on the browser you use. With a recent version of Chrome, Edge, Firefox or Safari everything works.

## What each kind of file needs

| For | What it needs |
|---|---|
| PDFs, JPEG, PNG, documents | nothing special: the browser makes them smaller by itself |
| videos, audio and GIFs | the engine for videos and audio (FFmpeg, 32 MB), which runs with WebAssembly; it is downloaded the first time ([Videos and audio](help:savcompresser/videos-audio)) |
| HEIC and TIFF photos | a reader that loads the first time you open one of these photos |
| writing WebP | the browser itself; where it cannot, as in Safari, the engine for videos and audio does it |
| writing AVIF | the browser itself; where it cannot, the result becomes WebP or JPEG |

## The messages of the browser

| Message | What to do |
|---|---|
| **The engine could not start in this browser.** | the engine uses WebAssembly, which some extensions or security settings block: try a window without extensions, or another browser |
| **The engine could not be downloaded: check the connection and try again.** | the engine is downloaded with the connection: try again when there is one |
| **This browser cannot write that format.** | update the browser, or try another browser |
| **This file cannot be read.** | the browser cannot open that variant of picture: save it again in the program that made it ([Pictures and photos](help:savcompresser/pictures)) |

## Where the engine stays

The engine stays in the room the browser gives to the SavOffice site, together with SavConverter. You see it and remove it in [[menu:Settings > Engine]] ([SavCompresser settings](help:savcompresser/settings)).

- **In a private window** (incognito) the browser may not keep it, or forgets it when you close the window: it is downloaded again the next time.
- **If you clear the data of the site** in the settings of the browser, the engine and the copy of the app for offline use go.
- **Each browser has its own**: with two browsers on the same computer, the engine is downloaded in each.

## Phone or computer

- Compressing uses the processor and the memory of the device. A long video goes much faster on a computer, which also has more memory than a phone.
- On a phone keep SavCompresser open and in front: a browser in the background slows down, or stops, the page.
- With many results to download the browser may ask whether to allow multiple downloads: allow them for SavCompresser. If it asks where to save each file, the next file waits for your answer.

## Open files with SavCompresser

With the app installed from the browser on a computer, **Open with** › SavCompresser sends a file of the device into the list to compress. Browsers such as Chrome and Edge allow it ([SavCompresser on a phone, installed and offline](help:savcompresser/phone-offline)). On a computer there is also [SavOffice for the computer](help:savoffice/desktop-app).
