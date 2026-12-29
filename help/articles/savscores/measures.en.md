---
title: "Measures: add, remove, pickup and breaks"
summary: Add, insert and delete measures, change the time signature halfway, write a pickup measure and choose where the music breaks.
category: create
order: 25
keywords: measures, bars, add measure, insert measure, delete measure, pickup, upbeat, anacrusis, time signature change, meter, line break, system break, page break, layout, measure rest
---

## Measures fill by themselves

You need not count: in a measure what is missing is a rest, and a note longer than the room left goes on tied into the next measure. An empty measure shows a measure rest. If you write past the last measure, one is added.

## Add, insert, delete

| To | Do this |
|---|---|
| add a measure at the end | [[key:Mod+B]], **Add at the end** under the pages on the left, or [[icon:plus|Add measures at the end]] at the top |
| add four at the end | [[key:Mod+Shift+B]], or **Add 4 measures** in the **Layout** palette |
| insert one after the selected one | [[key:M]], **After** under the pages on the left, [[icon:m-after|After]] at the top, or right-click the measure |
| insert one before the selected one | [[key:Shift+M]] (or [[key:Insert]]), **Before** under the pages on the left, [[icon:m-before|Before]] at the top, or right-click the measure |
| delete the selected measures | [[key:Mod+Delete]], [[more]] › **Delete the measures**, or the right click |

When you add measures at the end, the final barline moves to the end. A score keeps at least one measure. Measures are added and removed in every instrument together.

The new measure is selected, so pressing [[key:M]] again adds another one after it. With several measures selected, the new one goes before the first or after the last of them; with nothing selected, at the beginning or at the end of the score. **Before** and **After** are also in [[more]] and, on a phone too, in the [[icon:sliders-horizontal|Format]] panel of the selected measure.

To empty a measure without deleting it, select it and press [[key:Delete]].

## Change the time signature halfway

Select the measure where it changes and choose the time signature in the **Time signatures** palette, or write **Beats** and **Beat unit** in the [[icon:sliders-horizontal|Format]] panel. The new time signature holds from there to the next change: the music of that stretch is poured into measures of the new length, with notes cut at the barline and tied, and measures are added if needed. One that is not in the palette: **Other time signature** (**…**).

## A pickup measure

If the piece starts before the first beat (an upbeat or anacrusis):

- choose the **Upbeat (pickup)** when you make the score ([Make a score: templates and examples](help:savscores/new-score)), or
- select the first measure and write **Upbeat (beats)** in the [[icon:sliders-horizontal|Format]] panel, for example 1 for a pickup of one beat.

The pickup measure has no number: numbering starts from the full measure after it.

## Where the lines break

SavScores lays out the pages itself: each line holds the measures that fit, given the paper and the staff size ([Instruments and page](help:savscores/instruments-page)). To choose yourself:

1. Select the measure after which you want the break.
2. In the **Layout** palette press **New system** or **New page**; or choose **Break after** in the [[icon:sliders-horizontal|Format]] panel.

Press the same button again to remove the break.

## Add music from a file

[[more]] › **Add music from a file**, or drag a .savsco or MusicXML file onto the page: its measures are added at the end of this score. The instruments are matched in their order; the extra ones of the file are left out.
