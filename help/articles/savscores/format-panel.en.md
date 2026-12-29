---
title: The Format panel
summary: Everything you can change about a selected note, rest or measure, from the Format panel on the right.
category: interface
order: 30
keywords: format, properties, note, rest, measure, duration, accidental, stem, beam, barline, repeat, volta, ending, tempo, time signature, clef, key, pickup, break
---

The [[icon:sliders-horizontal|Format]] panel, on the right, shows what you selected and lets you change it. Every change goes into the score at once; [[undo]] takes it back. With nothing selected it says **Nothing selected**.

![The Format panel](shot:savscores/t1.jpg "A note selected: duration, pitch, lyrics, chord symbol, dynamic, stem and beam; below, its measure")

## A note or a chord

- **The duration**: from the whole note to the 32nd note, dot and double dot. If the note is in a tuplet, it says so (for example 3:2).
- **One row for each note** of the chord: its name, its accidental (𝄫 ♭ ♮ ♯ 𝄪), the **Tie** switch and [[remove]] to take that note out. Press the name to select only that note. The arrows [[key:Up]] [[key:Down]] change the pitch, [[key:Mod+Up]] [[key:Mod+Down]] the octave.
- **Verse 1**, **Verse 2**…: the syllable of the note in each verse (up to six).
- **Chord symbol**, **Staff text**.
- **Dynamic**: none, or from *ppp* to *fff*, *sf*, *sfz*, *fp*…
- **Stem**: automatic, up or down. **Beam**: automatic, **Break** (break the beam here) or **Join** (to the previous one).
- The articulations of the note, as tags: the × takes one away.

On a drum set, the piece is shown instead of the name of the note: bass drum, snare, closed hi-hat…

## A rest

The duration, the chord symbol, the staff text and the dynamic. In the second voice there is also **Hidden rest**: the rest is not drawn, useful when the second voice comes in only for a few notes.

## The measure

Under the note (or alone, if you selected a measure) is the **Measure** with its number:

| Field | What it changes |
|---|---|
| **Beats** and **Beat unit** | the time signature from this measure on (for example 7 and 8 for 7/8) |
| **Key** | the key signature from here on |
| **Clef** | the clef of the selected staff from here on |
| **Barline** | single, double, final, dashed or none |
| **Start repeat**, **Times played** | the start and the end of a repeat, and how many times it is played ([Repeats, endings and jumps](help:savscores/repeats-jumps)) |
| **Ending (volta)** | the number of the ending, such as «1.» or «2.» |
| **Beats per minute**, **Words (Allegro, Andante…)** | the tempo that starts here |
| **Rehearsal mark**, **Jump** | a rehearsal letter, and segno, coda, D.C., D.S., Fine… |
| **Break after** | **New system** or **New page** after this measure |
| **Upbeat (beats)** | only in the first measure: how many beats the pickup has |

**Before** and **After**, under these fields, add an empty measure next to it ([Measures](help:savscores/measures)).

With several measures selected, the barline, the ending and the break go on all of them.

## The score

At the bottom, three buttons open **Instruments**, **Page** and **Transpose**.
