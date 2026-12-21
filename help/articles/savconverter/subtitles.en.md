---
title: Convert subtitles
summary: SRT, WebVTT, ASS/SSA and YouTube SBV from one format to another or into plain text, and the subtitles inside a video.
category: create
order: 82
keywords: subtitles, captions, srt, vtt, webvtt, ass, ssa, sbv, youtube, subrip, extract subtitles, subtitles from video, transcript, dialogue
---

SavConverter reads and writes subtitles in the browser, with their timings: **SRT** (SubRip), **WebVTT**, **ASS** (Advanced SubStation, also the older `.ssa` when reading) and **SBV** (YouTube).

## From one format to another

1. Add the subtitle file.
2. In the menu next to the file choose SRT, VTT, ASS or SBV (the **Subtitles** group), or TXT (the **Documents** group).
3. Press [[convert]].

The web often needs WebVTT: the **Subtitles to VTT** tool takes SRT, ASS and SBV and puts them into the list already as VTT ([Use the tools](help:savconverter/tools)). The conversions of subtitles have no [[options]].

## What is kept

- The timing of every line, to the thousandth of a second (ASS keeps it to the hundredth).
- The text, with its lines as they are, and italic, bold and underline. In SBV and TXT only the text stays.
- The colours, positions, typefaces and styles of an ASS are not kept: the new ASS has a plain style, white with a black border.

In **TXT** there is **Only the words, line after line**: one subtitle a line, without timings, to read or copy the dialogue.

## The subtitles of a video

A video that holds subtitles written as text, as an MKV or MP4 often does, gives them as SRT, VTT or ASS (the **Subtitles** group in the menu of the video): SavConverter takes **The first subtitles inside the video, if it has them**. It needs the engine for video and audio ([Videos and audio](help:savconverter/videos-audio)).

- If the video has several languages, the first one comes.
- **The subtitles of this video are pictures, not text: they cannot be converted.**: this is the case of those of DVDs and Blu-rays.
- **No subtitles found.**: the video has none.

## If it does not work

- **No subtitles found.**: the file is empty, or not in the format its extension says.
- **This file is too big to be converted here.**: a subtitle file can be up to 20 MB.
