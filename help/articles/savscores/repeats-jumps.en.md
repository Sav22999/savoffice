---
title: Repeats, endings and jumps
summary: Repeat signs, first and second endings, D.C., D.S., segno, coda and Fine, the barlines, and how they play.
category: create
order: 27
keywords: repeat, repeat sign, volta, ending, first ending, second ending, da capo, D.C., dal segno, D.S., segno, coda, to coda, Fine, barline, double barline
---

Everything you need is in the [[icon:shapes|Palettes]] panel, in the **Barlines and repeats** and **Jumps** palettes, and in the [[icon:sliders-horizontal|Format]] panel of the selected measure. Each sign goes on the selected measure. **Start repeat** and **End repeat** are taken away by pressing them again; endings and jumps with **No ending** and **None**.

## A repeat

1. Select the first measure to repeat and press **Start repeat**. If it repeats from the start of the piece, there is no need.
2. Select the last measure to repeat and press **End repeat**: at the end of that measure the music goes back.

To play it more than twice, write the number in **Times played** in the [[icon:sliders-horizontal|Format]] panel of the measure with the end repeat.

## First and second endings

1. Put the repeat as above: the **End repeat** goes on the last measure of the first ending.
2. Select the measures of the first ending and press **1st ending**.
3. Select the measures of the second ending and press **2nd ending**.

**No ending** takes the ending away from the selected measures. In the **Ending (volta)** field of the Format panel you can write another number, such as «3.» or «1., 2.».

## D.C., D.S., segno, coda and Fine

| Sign | What it does |
|---|---|
| **Segno**, **Coda** | the places jumped to |
| **D.C.**, **D.C. al Fine** | back to the beginning; with al Fine it stops at **Fine** |
| **D.S.**, **D.S. al Fine**, **D.S. al Coda** | back to the **Segno**; then it stops at **Fine**, or jumps to the **Coda** |
| **To Coda** | from here, after the jump back, go to the **Coda** |
| **Fine** | where the piece ends after a D.C. or a D.S. |

For a D.S. al Coda: **Segno** on the measure to go back to, **To Coda** on the measure to jump from, **Coda** on the first measure of the coda, **D.S. al Coda** on the measure at whose end the music goes back. **None** takes the jump off the measure. Each measure has one jump at a time, also chosen in **Jump** in the Format panel.

## Barlines

**Single**, **Double**, **Final**, **Dashed** or **None**: from the palette or from **Barline** in the Format panel. With several measures selected, the barline goes on all of them. A double barline also marks the start of a section for [[icon:bookmark|Play this section]].

## How they play

Repeats, endings and jumps play as written, in the MIDI file too:

- after a D.C. or a D.S. the repeats are not taken again, and of the endings only the last one is played;
- an end repeat with no start goes back to the beginning of the piece, or to just after the previous repeat.

See [Listen to the score](help:savscores/play).
