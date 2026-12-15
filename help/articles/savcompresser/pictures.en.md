---
title: Pictures and photos
summary: JPEG, PNG, WebP, AVIF, HEIC, GIF, BMP and TIFF made smaller in their own format: what each level does, PNG with a palette, animated GIFs and the information inside photos.
category: features
order: 30
keywords: pictures, photos, images, compress photo, compress image, jpg, jpeg, png, webp, avif, heic, gif, bmp, tiff, resize, exif, location, metadata, screenshot
---

SavCompresser makes smaller JPEG, PNG, WebP, AVIF, HEIC, GIF, BMP and TIFF pictures. A picture keeps its own format: a JPEG stays a JPEG, a PNG stays a PNG. Only a few formats change, and the row says so with an arrow (for example **→ JPG**).

## Photos: JPEG, WebP and AVIF

| Level | What happens |
|---|---|
| **Original quality** | the picture stays exactly as it is: only metadata, comments and thumbnails go. The colours and the orientation stay |
| **High quality** | written again at 82%, full size |
| **Medium quality** | 70%, at most 2560 px on the longest side |
| **Low quality** | 50%, at most 1600 px |

An AVIF has nothing to give away at **Original quality**: it stays as it is. Where the browser cannot write AVIF, the result becomes WebP or JPEG.

> [!note]
> In the browsers that cannot write WebP by themselves, such as Safari, WebP pictures are written by the engine for videos and audio, downloaded the first time (32 MB, see [Videos and audio](help:savcompresser/videos-audio)).

## PNG: screenshots and drawings

At **Original quality** a PNG loses its texts, dates and Exif, and its pixels are packed again: the picture is the same, pixel by pixel.

At the other levels a PNG gets a **palette** of colours, as the program pngquant does: **256 colours** at **High quality** and **Medium quality**, **128 colours** at **Low quality**. A screenshot, a logo or a drawing often gets several times smaller and looks the same; transparency stays. **Medium quality** also brings it to at most 2560 px, **Low quality** to 1600 px.

## HEIC, BMP and TIFF

- **HEIC**, the photos of iPhones: they stay as they are at **Original quality**; at the other levels they become JPEG.
- **BMP** and **TIFF**: at **Original quality** they become PNG, without losing anything; at the other levels they become JPEG.

A transparent picture becomes PNG with a palette instead of JPEG, so the transparency stays.

## Animated GIFs

GIFs are made smaller by the engine for videos and audio, downloaded the first time (32 MB). The animation stays.

| Level | What happens |
|---|---|
| **Original quality** | the GIF stays as it is |
| **High quality** | 256 colours |
| **Medium quality** | 128 colours, at most 720 px wide, 15 frames a second |
| **Low quality** | 64 colours, at most 480 px wide, 10 frames a second |

## Look before keeping

![Before and after](img:savcompresser/preview-pair "The preview of a photo: the original and the result side by side, each with its size")

When a picture is done, [[preview]] shows the original and the result side by side, each with its level and its size, with [[download]] in the same window. If you see too much difference, choose a higher level and compress again ([Compress many files at once](help:savcompresser/compress-files)).

## The information inside photos

For JPEG, PNG and WebP the information inside the file goes at every level: the place where the photo was taken, the camera, the date written by the camera, and the extra parts some phones add after the photo. The colours and the way the photo is turned stay.

## A picture that cannot be read

A damaged picture, or a variant of HEIC or TIFF the browser cannot read, gives **This file cannot be read.** Open it in the program that made it, save it again and try once more ([Troubleshooting and questions](help:savcompresser/troubleshooting)).
