---
title: Compress many files at once
summary: Add files from the device, a folder or SavDrive, choose a level for all of them or for one file, compress them, follow the progress, stop and compress again.
category: create
order: 10
keywords: compress, many files, several files, folder, drag, list, quality for all, level, batch, bulk, stop, try again, compress again
---

On the [[compress]] page each file is a row: the file with its size, its quality level and, when it is done, the size it has now. The list holds up to 300 files, of different kinds too.

![The list while compressing](img:savcompresser/list-running "One file compressed, one compressing with its bar and one waiting")

## Add the files

- **Drag them** anywhere onto the page: **Drop the files to make them smaller** shows up. Folders work too: the files inside them go in.
- Press [[new]] › **Choose from the device**, **Choose a folder** or **Choose from SavDrive**, or [[key:Mod+O]].
- Press one of the **Tools** at the top: **PDF**, **Pictures**, **Videos**, **Audio** or **Documents** let you choose only files of that kind; **No quality lost**, **For email** and **As light as possible** any file, already at its level.
- With files already in the list, use **Open a file** at the top right, or [[new]] again.
- From SavDrive and SavPhotos, with [[compress-savcompresser]] ([SavCompresser and the other apps](help:savcompresser/other-apps)).

System files such as `.DS_Store` or `Thumbs.db` are left out by themselves. From a folder only what SavCompresser can make smaller goes in, and a message says how many files were left out.

## Choose the level

Each file comes with the level chosen last for all the files (**Medium quality** the first time). What each level does is in [The quality levels](help:savcompresser/levels).

- **Quality for all**, above the list, gives the same level to every file: **Original**, **High**, **Medium** or **Low**. The line under the buttons says what the level does. The level you choose here is also the one the next files get.
- The menu next to a file changes the level of that file only: **Original quality**, **High quality**, **Medium quality** or **Low quality**. So a big video can go at **Low quality** and the photos at **High quality** in the same list.

When the result changes format, an arrow under the level says so, for example **→ MP3** for a WAV or **→ JPG** for a HEIC photo.

## Compress

Press [[compress]] (with several files it says, for example, **Compress 12 files**) or [[key:Mod+Enter]]. The files are compressed one at a time, in the order of the list, and each row says how far it is:

| State | What it means |
|---|---|
| **Waiting** | it waits for its turn |
| **Reading…** | the file is being opened |
| **Compressing…** | it is compressing, with the percentage when it is known |
| **Downloading the engine…** | the engine for videos, audio and GIFs is downloading, the first time only ([Videos and audio](help:savcompresser/videos-audio)) |
| **Starting the engine…** | the engine is getting ready for the file |

Compressions go on while you move to the history or the settings. Each file done shows its two sizes and how much smaller it is: see [Download the results or save them in SavDrive](help:savcompresser/results).

With two or more files done, a line above the list adds them up, for example **From 120 MB to 31 MB: 74% smaller**. At the end a message says, for example, **12 files compressed, 74% smaller in all.** or **10 files compressed; did not succeed: 2.**

> [!note]
> The list stays while the app is open: if you reload the page it starts empty. If you close the page while something is running, the browser asks before leaving.

## Compress again at another level

Not happy with the result? Choose another level for that file (or another **Quality for all**) and press [[compress]] again: only the files whose level changed are compressed again. When everything in the list is already compressed you read **Everything in the list is already compressed: change a level to do it again.**

The result of before leaves the row when you change its level: download it or save it first if you want to keep it.

## Stop, try again, remove

- [[icon:square|Stop]] stops the compression that is running; on a waiting file [[icon:x|Stop]] takes it out of the queue. The row says **Cancelled**.
- A file stopped or not compressed has **Try again**; the reason is under it ([Troubleshooting and questions](help:savcompresser/troubleshooting)).
- [[remove]] takes a file out of the list; **Clear the list** takes out all those that are not running or waiting.

## What cannot be compressed

A file of a kind SavCompresser does not know stays in the list with **This kind of file cannot be compressed here**; if none of the files you added can be compressed you read **These files cannot be compressed here.** What is left out, and why, is in [Troubleshooting and questions](help:savcompresser/troubleshooting).
