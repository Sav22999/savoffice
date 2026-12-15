---
title: Slides from a text
summary: Write an outline with headings, lists and quotes: the slides lay themselves out, with the speaker notes.
category: create
order: 70
keywords: outline, text, markdown, automatic slides, from a text, import text, draft
---

Already know what you want to say? Write it as an outline: SavPresentations turns it into slides, with the layouts and the theme of the presentation.

![The Slides from a text window](img:savpresentations/text-dialog "Your text on the left, the preview of the slides on the right")

## Where it opens

- **On the home**: [[icon:sparkles|From a text]], above the list. A new presentation is made; its title is the first heading of the text.
- **In an open presentation**: [[menu:⋮ > Slides from a text]]. The new slides go after the one you are on.

## How to write it

1. Write in the **Your text** box. On the right you see the slides it will make, as you type.
2. Press **Create**.

| Write | Becomes |
|---|---|
| `# Title` (at the start) | the cover; the lines under it are the subtitle |
| `# Title` (later, alone) | a section slide |
| `## Title` with lines under it | a **Title and text** slide |
| `## Title` alone | a **Statement** slide |
| `- item` (or `*`, `1.`) | a list item |
| `> sentence — Author` | a **Quote** slide, with the author |
| `---` | starts a new slide |
| `Notes: …` | the [speaker notes](help:savpresentations/speaker-notes) of that slide |

A short line on its own, with no heading, becomes a big sentence (**Statement**). Lines that start and end with a vertical bar, as in Markdown tables, become a **Table** slide: each bar separates a cell.

> [!tip]
> The reminder of the syntax is under the box: `# cover or section, ## slide, - list, > quote, --- new slide, Notes: what to say`.

## An example

```
# Our year
Results and next steps

## What we did
- Three new products
- Twice as many customers
Notes: thank the team

> Less, but better. — Dieter Rams
```

This makes three slides: a cover, a title with a list (with the speaker note) and a quote.

## Afterwards

They are ordinary slides: change the layout, the text or the theme as you like. See [Layouts](help:savpresentations/layouts) and [Themes and backgrounds](help:savpresentations/themes-backgrounds). Not what you wanted? [[undo]].
