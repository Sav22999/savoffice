---
title: The quality levels
summary: Original, High, Medium and Low quality: what each level does to PDFs, pictures, videos, audio and documents, and which one to choose.
category: features
order: 10
keywords: level, quality, original quality, lossless, high, medium, low, how much smaller, resolution, bit rate, jpeg quality, which level
---

SavCompresser has the same four levels for every kind of file, from the largest result to the smallest. You choose one for all the files with **Quality for all**, or one for each file from the menu next to it ([Compress many files at once](help:savcompresser/compress-files)).

![The levels](img:savcompresser/levels-bar "Quality for all above the list, with the line that explains the level, and the menu of the level of one file open")

## The four levels

- **Original quality**: largest file: nothing is lost, only what nobody sees goes (metadata, thumbnails, unused parts).
- **High quality**: larger file: written again at a high quality, the difference is hard to see.
- **Medium quality**: medium size: good for sharing and for email; large pictures and videos get smaller.
- **Low quality**: smallest file: the quality drops visibly, for when only the size counts.

New files start with **Medium quality**, then with the level you chose last for all the files. You can also set it in [[menu:Settings > Compression > Level of new files]].

## What each level does

| Kind | Original quality | High quality | Medium quality | Low quality |
|---|---|---|---|---|
| **PDF** | unused parts, page thumbnails and private data of programs removed, the rest packed tighter | + the pictures inside as JPEG at 80%, at most 3000 px | JPEG at 65%, at most 2000 px | JPEG at 45%, at most 1300 px |
| **JPEG, WebP, AVIF** | metadata, comments and thumbnails removed (colours and orientation stay); AVIF stays as it is | 82%, full size | 70%, at most 2560 px | 50%, at most 1600 px |
| **PNG** | text, dates and Exif removed, the pixels packed again | a palette of 256 colours, full size | 256 colours, at most 2560 px | 128 colours, at most 1600 px |
| **HEIC, BMP, TIFF** | BMP and TIFF become PNG; HEIC stays as it is | become JPEG, as above (PNG when transparent) | as above | as above |
| **GIF** | stays as it is | 256 colours | 128 colours, at most 720 px wide, 15 frames a second | 64 colours, 480 px, 10 frames a second |
| **Video** | picture and sound copied as they are, without metadata and subtitles | H.264, same size, sound at 160 kbps | at most 1080p, sound at 128 kbps | at most 720p, sound at 96 kbps |
| **Audio** | MP3, M4A, Ogg…: tags and cover removed; WAV, AIFF, FLAC, CAF become FLAC | 192 kbps (Opus 128) | 128 kbps (Opus 96) | 64 kbps (Opus 48) |
| **Word, Excel, PowerPoint, OpenDocument, EPUB** | the JPEG and PNG pictures inside without metadata, the file packed again | the pictures inside at the level of the pictures, above | as above | as above |

The sizes in pixels are the longest side of a picture; a picture or a video already smaller keeps its size. The details for each kind are in [PDFs](help:savcompresser/pdf), [Pictures and photos](help:savcompresser/pictures), [Videos and audio](help:savcompresser/videos-audio) and [Word, Excel, PowerPoint and other documents](help:savcompresser/documents).

## When the original is kept

A result is kept only when it is smaller than the file by at least 1%. Otherwise the row says **Original kept** and why:

- **The compressed file was not smaller (or by less than 1%): the original is kept as it is.** The file was already well compressed: try a lower level.
- **Nothing can be taken away from this file without losing quality: try a lower level.** At **Original quality**, for example, an AVIF, a HEIC photo or a GIF has nothing to give away.

The original is not downloaded or saved again: you already have it.

## Which level to choose

| To | Choose |
|---|---|
| keep everything exactly as it is, for example a contract or an archive of photos | **Original quality** |
| keep photos and videos looking the same, but lighter | **High quality** |
| send by email or chat, put on a website | **Medium quality** |
| fit a limit at all costs, for example a form that accepts only small files | **Low quality** |

> [!tip]
> Not sure? Start with **Medium quality**, look at the result with [[preview]], and if needed change the level and compress again.
