---
title: Videos and audio
summary: The engine downloaded the first time, a video into another format or only its sound, a GIF from a piece of video, the frames, the subtitles and an audio as a video.
category: create
order: 50
keywords: video, audio, mp4, mov, mkv, avi, webm, mp3, wav, flac, m4a, gif from video, animated gif, extract audio, frames, subtitles, waveform, ffmpeg, compress video
---

Videos and audio are converted by **FFmpeg**, a free engine that runs in the browser: the file never leaves the device.

## The engine for video and audio

The first time you convert a video or an audio, the engine is downloaded (32 MB): the row of the file says **Getting the engine ready…** with how much is left, then **Starting the engine…**. After that it stays on this device, offline too, and the next times it starts at once.

In [[menu:Settings > Engine]] you see whether it is already on the device, you can download it beforehand with **Download it now** or take it away with **Remove it from this device** ([SavConverter settings](help:savconverter/settings)).

## A video into another format

A video becomes MP4, WebM, MOV, MKV, AVI, WMV, FLV or MPEG. When the new format can hold the sound and the picture as they are, they are copied and the conversion is fast; otherwise they are encoded again.

In the [[options]]: **Video quality** (**Fast**, **Balanced**, **Smaller file**), **Size** (for a lighter file choose a lower height, for example 720p), **Most compatible** for a video that opens everywhere, and **Audio quality**.

## Only the sound

A video becomes MP3, M4A, WAV, FLAC, OGG, Opus, AAC, AIFF or WMA: **Only the audio**. If the video has no sound you read **There is no audio in this file.**

## A GIF from a video

1. Add the video and in the menu of the format choose **GIF animation** (or **WebP animation**), in the **Animations** group.
2. Press [[options]] and choose:
   - **From second**: where the animation starts in the video;
   - **How long (seconds)**: how long it lasts; `0` goes up to the end;
   - **Frames per second**: 8, 12, 15 or 24; more is smoother and weighs more;
   - **Size**: the height of the animation, or **Up to 640 px wide**.
3. Press **Apply**, then [[convert]].

The animation has no sound. If the starting second is after the end of the video you read **The video ends before that second.**

> [!tip]
> Long animations become heavy files: a few seconds, 12 frames per second and a small size are nearly always enough.

![The options of a GIF](img:savconverter/options-gif "Options: MP4 → GIF, with From second, How long, Frames per second and Size")

## The pictures of a video

**Pictures in JPG** and **Pictures in PNG**, in the **Pictures of the video** group. In the [[options]], **Which pictures**:

- **Every few seconds**: **One every** 1, 2, 5, 10, 30 seconds or 1 minute, in a ZIP. At most 500 pictures: with a long video the gap grows by itself.
- **Just one**: the picture **At second** you choose.

## The subtitles of a video

A video with subtitles written as text gives them in SRT, VTT or ASS: SavConverter takes **The first subtitles inside the video**. If they are pictures you read **The subtitles of this video are pictures, not text: they cannot be converted.**; if there are none, **No subtitles found.** To convert subtitle files see [Subtitles, contacts, calendars, drawings and tasks](help:savconverter/other-formats).

## An audio into another format

An audio (MP3, WAV, M4A, AAC, OGG, Opus, FLAC, AIFF, WMA, AMR, WebM audio, CAF) becomes MP3, M4A, WAV, FLAC, OGG, Opus, AAC, AIFF or WMA, with the **Audio quality** you choose. WAV, FLAC and AIFF keep all the sound.

## An audio as a video

An audio becomes an MP4, WebM or MOV video, for example to publish where only videos are uploaded. In the [[options]], **What is seen**:

- **Waveform**: the wave that moves with the sound;
- **Picture**: press **Choose a picture**, for example a cover;
- **Colour**: a plain colour.

With **Background colour** you choose the colour behind the wave or the picture, with **Size** the height of the video (480p, 720p or 1080p).

## Time and big files

The conversion uses the processor of the device: a long video can take minutes, more on a phone. The file is not copied into the memory of the engine and the result is written on the disk, in the storage of the site, so videos of several GB fit too: it only needs free space on the device, about as much as the video. Going from MOV to MP4 (or MKV) without changing the **Size** copies the streams as they are: even a 4–5 GB video is ready in about a minute. Keep the page open until it ends; [[icon:square|Stop]] stops it.

In the Android app, results of several GB are saved on the phone too: after you choose where, the app copies the file there, which takes a moment more for a big video and needs free space for one more copy while it does. Versions of the app before this one save results up to 250 MB only: update the app, or save them into SavDrive.
