---
title: Chords, tuplets and two voices
summary: Several notes together on one stem, triplets and other tuplets, and two independent voices on the same staff.
category: create
order: 12
keywords: chord, chords, double stop, interval, triplet, duplet, quintuplet, sextuplet, tuplet, voice, two voices, second voice, polyphony, hidden rest
---

## Chords

A chord is made of notes that sound together, on the same stem. Write the first note, then add the others:

- [[key:Shift]] + the letter ([[key:Shift+A]] … [[key:Shift+G]]): adds that note above the highest one of the chord;
- [[key:Alt+2]] … [[key:Alt+9]]: adds the interval above the selected note (a second, a third… up to a ninth), in the key;
- with note input on, [[key:Shift]]+click the staff at the height of the note;
- on the [[icon:piano|Piano keyboard]], [[key:Shift]]+click a key.

To move from one note of the chord to another use [[key:Alt+Up]] [[key:Alt+Down]]; [[key:Delete]] takes the selected note away. In the [[icon:sliders-horizontal|Format]] panel each note of the chord has its own row, with accidental, tie and [[remove]].

## Triplets and other tuplets

With note input on:

1. Choose the duration of **the whole group**: for a triplet of eighth notes, the quarter note.
2. Write the first note.
3. Press [[key:Mod+3]], or **Triplet** in the bar of the notes: the cursor goes back to the start of the group, with the right duration already chosen.
4. Write the three notes.

In the same way [[key:Mod+2]] makes a duplet, [[key:Mod+5]] a quintuplet, [[key:Mod+6]] a sextuplet, up to [[key:Mod+9]]. On a note already written the group is made without note input too: the note becomes the first of the group and the others are rests, to replace.

If the group does not fit, SavScores says **A tuplet does not fit here**: choose a longer or shorter duration.

## Two voices on the same staff

Two voices are needed when one staff carries two lines with different rhythms, for example soprano and alto, or a melody over an accompaniment.

1. Write the first voice.
2. Leave note input ([[key:Esc]]) and click an empty spot of the measure where the second voice starts.
3. Press [[key:N]], then **2** in the bar of the notes, or [[key:Mod+Alt+2]].
4. Write the second voice: when there are two voices, the stems of the first go up and those of the second down.
5. Go back to the first with **1** or [[key:Mod+Alt+1]].

Where the second voice is silent, rests remain. To leave one undrawn, select it and turn on **Hidden rest** in the [[icon:sliders-horizontal|Format]] panel.

> [!note]
> A staff holds two voices. From a MusicXML file with more voices, the first two are read.
