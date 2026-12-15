---
title: Problems and questions
summary: What to do when a diagram is not saved, a file does not open, a shape does not move or an error appears.
category: problems
order: 10
keywords: problems, error, not saved, file does not open, drawio, locked shape, does not move, grid, mouse wheel, diagram missing, too big
---

## The diagram is not saved

Look at the status in the title bar:

| Status | What it means |
|---|---|
| [[synced]] | everything is saved |
| **Saving…** | it is saving: wait a moment before closing |
| **Not saved: trying again** | something went wrong: SavDiagrams tries again by itself |
| **Offline: it will be saved when the connection is back** | the changes stay in the browser and leave when the network is back ([SavDiagrams on phones and tablets](help:savdiagrams/phone-tablet)) |

If it says *The diagram is too big to be saved: split it in two*, move part of the shapes to a new diagram (cut and
paste: [Copy, paste, duplicate and undo](help:savdiagrams/copy-paste-undo)).

If it says *Your space of SavOffice is full…*, free some space: there is one for every app, the space of SavDrive.

## A file does not open

| Message | What to do |
|---|---|
| **This is not a .savdia, .drawio or .savwhi file.** | SavDiagrams reads only these kinds (and the `.xml` of diagrams.net) |
| **There is nothing in this file to make a diagram.** | the file is empty, or its first page is |
| **The file is too big.** | the limit is 40 MB |

Of a diagrams.net file only the **first page** is read; what SavDiagrams does not have becomes a rectangle with its text.
See [Open and insert files](help:savdiagrams/open-files).

## The SavWhiteboard sketch does not come

- *No shapes, texts or arrows on this board to turn into a diagram*: scribbles and pictures do not become shapes.
- *The board of SavWhiteboard could not be read: sign in there and try again*: open SavWhiteboard, sign in, then try
  again.

See [From a SavWhiteboard sketch to a diagram](help:savdiagrams/from-whiteboard).

## A shape does not move or cannot be selected

- **It is locked**: right-click it (on phones and tablets: long press) and choose **Unlock**
  ([Align, order, group and lock](help:savdiagrams/arrange)).
- **It is in a group**: the whole group moves; to move just one, first [[ungroup]].
- **On phones and tablets** one finger on empty space moves the sheet: tap the shape first to select it.
- **It moves in jumps**: that is snapping to the grid. Hold [[key:Alt]], or switch it off in
  [[icon:palette|Look of the diagram]] ([The look of the diagram](help:savdiagrams/diagram-look)).

## The wheel zooms (or moves) when I do not want it to

Choose what it does in [[menu:Settings > Diagrams > Mouse wheel]]: **Moves the diagram** or **Zooms**. With [[key:Mod]]
it always zooms ([The settings of SavDiagrams](help:savdiagrams/settings)).

## I lost the diagram (or part of it)

- What you just removed comes back with [[undo]] ([[key:Mod+Z]]).
- A deleted diagram is in the **Trash** of the home: press [[restore]] in its menu
  ([Manage your diagrams](help:savdiagrams/manage-diagrams)).
- Cannot find where the shapes are? Press [[icon:scan|Show everything]] to see the whole diagram
  ([Move around the diagram](help:savdiagrams/move-and-zoom)).

## “You have reached the most diagrams (2000)”

Diagrams in the trash count too: empty it, or delete for ever the ones you do not need.

## Other messages

| Message | What to do |
|---|---|
| **No connection.** | check the network |
| **The session expired: reload the page.** | reload the page; unsaved changes stay in the browser |
| **Sign in again.** | sign in again with your account |
| **This diagram does not exist, or it is not yours.** | the link is wrong or the diagram was deleted for ever |
| **The diagram is empty: there is nothing to download.** | add something before downloading |

Did not find the answer? See [Status and support](help:status-and-support).
