---
title: Videos and audio
summary: The engine downloaded the first time and shared with SavConverter, what each level does to a video or a sound, the formats that change, and the time and memory big files need.
category: features
order: 40
keywords: video, audio, compress video, reduce video, mp4, mov, mkv, webm, avi, mp3, m4a, wav, flac, ogg, opus, bit rate, 1080p, 720p, ffmpeg, engine, big video, music, recording
---

Videos, audio and animated GIFs are compressed by **FFmpeg**, a free engine that runs in the browser: the file never leaves the device.

## The engine for videos and audio

The first time you compress a video, an audio or a GIF, the engine is downloaded (32 MB): the row of the file says, for example, **Downloading the engine… 12 MB of 32 MB**, then **Starting the engine…**. After that it stays in this browser, offline too, and the next times it starts at once.

![The engine downloading](img:savcompresser/engine-download "A video in the list with Downloading the engine… and its bar")

It is the same engine as SavConverter, kept once for both: if you have already converted a video with SavConverter in this browser, SavCompresser does not download it again ([SavCompresser and the other apps](help:savcompresser/other-apps)).

In [[menu:Settings > Engine]] you see whether it is already here, you can download it beforehand with **Download it now** or take it away with **Remove it** ([SavCompresser settings](help:savcompresser/settings)).

## Videos

SavCompresser reads MP4, M4V, MOV, MKV, WebM, AVI, WMV, FLV, 3GP, MPEG, MPEG-TS and Ogg videos.

| Level | What happens |
|---|---|
| **Original quality** | the picture and the sound are copied as they are: only metadata, chapters and subtitles go |
| **High quality** | written again in H.264, at the same size; the sound at 160 kbps |
| **Medium quality** | at most 1080p; the sound at 128 kbps |
| **Low quality** | at most 720p; the sound at 96 kbps |

- MP4, MOV and MKV keep their format; WebM stays WebM (written again in VP8, with the sound in Opus). The others (AVI, WMV, FLV, 3GP, MPEG, MPEG-TS, Ogg, M4V) become **MP4**: the row says **→ MP4**.
- At **High quality**, **Medium quality** and **Low quality** only the first sound track stays.
- A video from a phone, often 4K, gets much smaller at **Medium quality**: it becomes 1080p, which is still sharp on a computer screen.

At **Original quality** a video often has little to give away. When its picture and sound cannot be copied into the new format, the row says **Original kept** ([The quality levels](help:savcompresser/levels)).

## Audio

SavCompresser reads MP3, M4A, AAC, Ogg, Opus, FLAC, WAV, AIFF, WMA, AMR, WebM audio and CAF.

| Level | What happens |
|---|---|
| **Original quality** | MP3, M4A, Ogg…: the sound is copied as it is, without tags and cover. WAV, AIFF, FLAC and CAF become **FLAC**, without losing anything |
| **High quality** | 192 kbps (Opus 128 kbps) |
| **Medium quality** | 128 kbps (Opus 96 kbps), good for music to listen to on the phone |
| **Low quality** | 64 kbps (Opus 48 kbps), good for voice: recordings, lessons, voice notes |

At the three lower levels MP3, M4A, AAC, Ogg and Opus keep their format; WAV, AIFF, FLAC, WMA, AMR and CAF become **MP3**, and WebM audio becomes Opus.

> [!tip]
> A WAV recording becomes many times smaller as FLAC at **Original quality**, and you lose nothing: try it before choosing a lower level.

## Listen and watch before keeping

When an MP4, WebM, MOV or MKV video or an audio is done, [[preview]] plays the result, with [[download]] in the same window ([Download the results or save them in SavDrive](help:savcompresser/results)).

## Time and big files

The compression uses the processor of the device: a long video can take many minutes, more on a phone. Keep the page open until it ends, in front on a phone; [[icon:square|Stop]] stops it.

- The file is not copied into the memory of the engine, so long videos fit too.
- Every video written again starts on a fresh engine. If the engine stops on its own, a fresh one takes the same file once more, by itself.
- If a very big video still ends with **The compression did not succeed.**, press **Try again**, choose **Low quality**, or compress it on a computer, which has more memory than a phone ([Troubleshooting and questions](help:savcompresser/troubleshooting)).
