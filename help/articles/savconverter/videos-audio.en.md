---
title: Videos and audio
summary: The engine downloaded the first time, a video into another format or a lighter one, only the sound of a video, a sound into another format, and the time big files need.
category: create
order: 50
keywords: video, audio, mp4, mov, mkv, avi, webm, mp3, wav, flac, m4a, extract audio, audio from video, mov to mp4, ffmpeg, smaller video, compress video, resolution, 720p
---

Videos and audio are converted by **FFmpeg**, a free engine that runs in the browser: the file never leaves the device.

## The engine for video and audio

The first time you convert a video or an audio, the engine is downloaded (32 MB): the row of the file says **Getting the engine ready…** with how much is left, then **Starting the engine…**. After that it stays on this device, offline too, and the next times it starts at once.

In [[menu:Settings > Engine]] you see whether it is already on the device, you can download it beforehand with **Download it now** or take it away with **Remove it from this device** ([SavConverter settings](help:savconverter/settings)).

## A video into another format

A video (MP4, WebM, MOV, MKV, AVI, WMV, FLV, MPEG, 3GP, MPEG-TS, OGV) becomes MP4, WebM, MOV, MKV, AVI, WMV, FLV or MPEG. When the new format can hold the sound and the picture as they are, they are copied and the conversion is fast; otherwise they are encoded again.

In the [[options]]:

- **Video quality**: **Fast**, **Balanced** (at first) or **Smaller file**;
- **Size**: the height of the video, from **As the original** to 360p; the width follows;
- **Most compatible**: encodes it again in H.264 and AAC, which open everywhere (slower);
- **Audio quality**: from 128 to 320 kbps.

The **Video to MP4** tool puts MOV, AVI, MKV and the other videos into the list already as MP4 ([Use the tools](help:savconverter/tools)).

### A lighter video

Choose **Smaller file** and a lower **Size**, for example 720p: the video weighs much less, and still looks good on a phone. A video does not become its own format: to make an MP4 lighter and keep it MP4 use [SavCompresser](help:savcompresser/videos-audio).

## Only the sound

A video becomes MP3, M4A, WAV, FLAC, OGG, Opus, AAC, AIFF or WMA: **Only the audio**. At first an MP4 becomes MP3; the **Audio of a video** tool does the same with any video. If the video has no sound you read **There is no audio in this file.**

## An audio into another format

An audio (MP3, WAV, M4A, AAC, OGG, Opus, FLAC, AIFF, WMA, AMR, WebM audio, CAF) becomes MP3, M4A, WAV, FLAC, OGG, Opus, AAC, AIFF or WMA, with the **Audio quality** you choose: higher sounds better and weighs more. WAV, FLAC and AIFF do not have it: they keep all the sound. The **Audio to MP3** tool puts the sounds into the list already as MP3.

## What else you can do

- [Make a GIF from a video](help:savconverter/video-to-gif): a piece of a video into an animated GIF or WebP.
- [Take pictures from a video](help:savconverter/video-frames): one frame every few seconds, or just one.
- [Convert subtitles](help:savconverter/subtitles#the-subtitles-of-a-video): the subtitles inside a video.
- [Turn an audio into a video](help:savconverter/audio-to-video): with the waveform, a picture or a colour.

## Time and big files

The conversion uses the processor of the device: a long video can take minutes, more on a phone. The file is not copied into the memory of the engine and the result is written on the disk, in the storage of the site, so videos of several GB fit too: it only needs free space on the device, about as much as the video. Going from MOV to MP4 (or MKV) without changing the **Size** copies the streams as they are: even a 4–5 GB video is ready in about a minute. Keep the page open until it ends; [[icon:square|Stop]] stops it.

The results kept on the disk go when they leave the list or you close the page: download them or save them in SavDrive first.

In the Android app, results of several GB are saved on the phone too: after you choose where, the app copies the file there, which takes a moment more for a big video and needs free space for one more copy while it does. Versions of the app before this one save results up to 250 MB only: update the app, or save them into SavDrive.
