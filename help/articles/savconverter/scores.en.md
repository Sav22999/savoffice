---
title: Scores: SavScores and MusicXML
summary: A score of SavScores or a MusicXML file into a PDF to print, a MIDI to play, a picture of each page, or one into the other.
category: create
order: 86
keywords: score, sheet music, music, notes, savscores, savsco, musicxml, mxl, midi, mid, musescore, finale, sibelius, dorico, print score
---

SavConverter reads the scores of SavScores (`.savsco`) and MusicXML files (`.musicxml`, and compressed `.mxl`), the format MuseScore, Finale, Sibelius and Dorico exchange. It reads and draws them as SavScores does, in the browser.

## What a score becomes

| Format | Group in the menu | What you get |
|---|---|---|
| MusicXML (from a `.savsco`) | **Other apps of SavOffice** | **For MuseScore, Finale, Sibelius and Dorico** |
| `.savsco` (from a MusicXML) | **Other apps of SavOffice** | a score to open and change in SavScores |
| PDF | **Documents** | **The pages of the score, ready to print** |
| MIDI | **Audio** | **The notes, to play in other music programs** |
| PNG, JPG, WebP, SVG | **Pages as pictures** | **Every page, as a picture**; several pages come in a ZIP |

When you add a score, the format already chosen is the other one of the two: MusicXML for a `.savsco`, `.savsco` for a MusicXML (or the last one you chose for that format).

## Convert a score

1. Add the file: drop it onto the page, or [[new]] › **Choose from the device** or **Choose from SavDrive**.
2. In the menu next to the file choose the format.
3. Press [[convert]].

The conversions of scores have no [[options]]: the pages are laid out as in SavScores.

> [!note]
> A MIDI is not a recording: it holds the notes, which the program that opens it plays with its own instruments. To print or share the score choose PDF.

## Open the result

In the [[more]] of the result, **Open in SavScores** opens a `.savsco` or a MusicXML in SavScores; a PDF opens in SavPdfs ([Download the results or save them in SavDrive](help:savconverter/results)). To hear the score, open it in SavScores: see [Listen to the score](help:savscores/play) and [SavScores and the other apps](help:savscores/with-other-apps).

## If it does not work

- **This file is damaged or cannot be read.**: the file is not a valid score. Open it in the program that made it and export it again as MusicXML.
- **There is nothing drawn in this file.**: the score has no pages to turn into pictures.
