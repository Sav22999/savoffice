---
title: Remove the location and hidden data from files
summary: Which hidden information goes away when you compress photos, videos, audio, PDFs and documents, at which level, and when it stays instead.
category: account
order: 30
keywords: metadata, exif, location, gps, place, where it was taken, camera, date, privacy, remove metadata, strip exif, tags, cover, author, hidden data, anonymous
---

A photo or a video from the phone carries information you cannot see: the place where it was made, the date, the model of the phone. When it compresses, SavCompresser takes away most of this information. Everything happens in your browser: the file is not sent to anyone ([Privacy: the files stay on the device](help:savcompresser/privacy)).

## What goes away, by kind

| File | At **Original quality** | At high, medium and low quality |
|---|---|---|
| **JPEG** | Exif (with the place, the camera, the date), XMP, comments, thumbnails and the extra pictures some phones add after the photo go; the colours and the way up stay | the picture is written again without any information |
| **PNG** | texts, dates and Exif go | as on the left, and the picture is written again |
| **WebP** | Exif and XMP go; the colours stay | the picture is written again without any information |
| **HEIC**, **AVIF** | **they stay as they are, with all their information** | written again without any information (HEIC becomes JPEG) |
| **BMP**, **TIFF** | they become PNG, without information | they become JPEG, without information |
| **Videos** | the metadata (such as the date and the place the phone writes in the video), chapters and subtitles go | the same, and the video is written again |
| **Audio** | the tags (title, artist, album…) and the cover go | the same |
| **PDFs** | the thumbnails of the pages and the private data of programs go; **the title, the author and the other properties of the document stay** | the same, and the pictures inside are written again when that makes them smaller |
| **Word, Excel, PowerPoint, OpenDocument, EPUB** | the JPEG and PNG pictures inside lose their information; **the author and the properties of the document stay** | the pictures inside are written again when that makes them smaller |

> [!warning]
> A compressed song loses its title, artist and cover, at every level. If you need them, keep the original too.

## Remove the information without losing quality

1. Press the **No quality lost** tool and choose the photos or videos: they come in at **Original quality** ([The tools](help:savcompresser/tools)).
2. Press [[compress]].
3. Use the result, with **(compressed)** in its name, in place of the original.

For **HEIC** and **AVIF** photos choose **High quality** instead: at **Original quality** they stay as they are.

## When the information stays

SavCompresser keeps a result only if it is smaller than the file by at least 1%. If a photo has little information to take away, the result may not be enough: the row says **Original kept**, and the original **stays with all its information**. Then choose **High quality** for that file and press [[compress]] again: the photo is written again from scratch, without information ([The quality levels](help:savcompresser/levels)).

These always stay as they were too:

- the title, the author and the properties of PDFs and documents;
- GIFs at **Original quality**;
- the files you left in SavDrive, in SavPhotos or on the device: SavCompresser makes a new file and never changes the original.

> [!tip]
> Before sharing a photo in public, compress it even just at **High quality**: it is lighter and no longer says where it was taken.
