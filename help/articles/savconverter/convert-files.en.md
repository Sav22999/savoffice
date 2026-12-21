---
title: Convert many files at once
summary: Add files from the device, a folder or SavDrive, choose the format of each one, convert them all and follow the progress.
category: create
order: 10
keywords: convert, many files, several files, folder, drag, list, all to, format, batch, bulk, stop, try again
---

On the [[convert]] page each file is a row: the file, an arrow and the format it becomes. The list holds up to 300 files, of different kinds too.

![The list while converting](img:savconverter/list-running "One file converted, one converting with its bar and one waiting")

## Add the files

- **Drag them** anywhere onto the page: **Drop the files to convert them** shows up. Folders work too: the files inside them go in.
- Press [[new]] › **Choose from the device**, **Choose a folder** or **Choose from SavDrive**, or [[key:Mod+O]].
- Press one of the **Tools** at the top (**HEIC to JPG**, **Word to PDF**, **Video to GIF**…): only the files it takes can be chosen, and they go into the list already with that format ([Use the tools](help:savconverter/tools)).
- With files already in the list, use **Open a file** at the top right, or [[new]] again.
- From SavDrive, SavPhotos and SavPdfs, with [[convert-savconverter]] ([SavConverter and the other apps](help:savconverter/other-apps)).

System files such as `.DS_Store` or `Thumbs.db` are left out by themselves. From a folder only what SavConverter can convert goes in, and a message says how many files were left out.

## Choose the format

Each file comes with a format already chosen: the most common one for that kind of file, or the last one you chose for that format. To change it, open the menu next to the file: the formats are in groups, such as **Documents**, **Pictures**, **Animations** or **Text read from the pictures (OCR)**. What each kind of file becomes is in [What each format becomes](help:savconverter/formats).

Under the file a line says what the conversion keeps, for example **Every page as a picture** or **Only the audio**.

- With two or more files, **All to…** gives the same format to all of them. It offers only the formats every file of the list can become.
- [[options]], next to the format, opens the choices of that conversion: quality, size, from which second… See [The options of a conversion](help:savconverter/options).
- With several pictures, **Join the pictures into one file** puts them into one PDF, video or animation ([Join several pictures into one file](help:savconverter/join-pictures)).

## Convert

Press [[convert]] (with several files it says, for example, **Convert 12 files**) or [[key:Mod+Enter]]. The files are converted one at a time, in the order of the list, and each row says how far it is:

| State | What it means |
|---|---|
| **Waiting** | it waits for its turn |
| **Reading…** | the file is being opened |
| **Converting…** | it is converting, with the percentage when it is known |
| **Getting the engine ready…** | the engine for video and audio is downloading, the first time only ([Videos and audio](help:savconverter/videos-audio)) |
| **Reading the text…** | the OCR reads the text of the pages ([Scans and photos](help:savconverter/scans-ocr)) |

Conversions go on while you move to the history or the settings. At the end a message says, for example, **12 files converted** or **10 converted, 2 not**. Each converted file shows its size, the time it took and its buttons: see [Download the results or save them in SavDrive](help:savconverter/results).

> [!note]
> The list stays while the app is open: if you reload the page it starts empty. If you close the page while something is running, the browser asks before leaving.

## Stop, try again, remove

- [[icon:square|Stop]] stops the conversion that is running; on a waiting file [[icon:x|Stop]] takes it out of the queue.
- A file stopped or not converted has **Try again**; the reason is under it ([Troubleshooting and questions](help:savconverter/troubleshooting)).
- [[remove]] takes a file out of the list; **Clear the list** takes out all those that are not running or waiting.

## Experimental conversions

Some conversions say **experimental** in the menu and under the file: the tables of a PDF into a spreadsheet, a spreadsheet into PDF, Word or OpenDocument. Before starting, the **Some conversions are experimental** window warns that the result keeps the text and the main layout, but may look different from the original. Press **Convert anyway** to go on.

## What cannot be converted

- A file of a kind SavConverter does not know stays in the list with **This kind of file cannot be converted**.
- A conversion this browser cannot do is greyed in the menu, with **not in this browser**, and does not start: see [Browsers and what they can do](help:savconverter/browsers).
