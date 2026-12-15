---
title: Open and insert files
summary: Open a .savdia file, a diagrams.net file (.drawio) or a .savwhi board as a new diagram, or insert it into the open one.
category: files
order: 10
keywords: open, import, insert, file, savdia, drawio, draw.io, diagrams.net, xml, savwhi, savwhiteboard, drag
---

SavDiagrams reads three kinds of files:

| File | Where it comes from |
|---|---|
| `.savdia` | a diagram downloaded from SavDiagrams: it comes back exactly as it was |
| `.drawio` or `.xml` | diagrams.net (draw.io) |
| `.savwhi` | a board downloaded from SavWhiteboard |

A file can become a **new diagram** or go **into the open diagram**.

## Open a file as a new diagram

1. On the home press [[open-file]] (it is also on the **Templates** page). You can also drag the file from your device and drop it anywhere on the home.
2. Choose the file.
3. The diagram is made and opens: *Diagram opened from the file*. It takes the title and the look of the file.

![The home of SavDiagrams](shot:savdiagrams/d2.jpg "On the home, Open a file is at the top right, above your diagrams")

With the app installed you can also open a `.savdia` or `.drawio` file from your device (double click, or **Open with**):
it becomes a new diagram. For files saved in SavDrive see [SavDiagrams with the other apps](help:savdiagrams/with-other-apps).

## Insert a file into the open diagram

- In the [[more]] menu of the editor choose [[icon:file-up|Insert from a file]] and pick the file: its shapes arrive in
  the middle of what you see, already selected.
- Or **drag** the file from your computer onto the sheet: the shapes arrive where you drop it.

The inserted shapes are new: you can move them all together while they stay selected, and [[undo]] takes them away.

## What comes from diagrams.net

From the **first page** of the file come: shapes with their text and colours, connectors with their route, heads and
labels, groups and containers. The shapes of the libraries come in as SavDiagrams shapes too: UML classes, lifelines and
messages, frames, components, packages, BPMN events and gateways, swimlanes, network devices, and the heads of UML and of
the ER model (crow's feet).

What SavDiagrams does not have (images, tables, custom stencils) becomes a rectangle with its text, so nothing is lost
without you seeing it.

> [!note]
> The other pages of a diagrams.net file are not read, nor is the diagram hidden inside a `.drawio.png`: save each page
> as a separate `.drawio` file first.

## What comes from a SavWhiteboard board

Shapes become rectangles, ellipses or diamonds, texts written inside a shape become its text, sticky notes become notes,
and arrows and lines become connectors attached to the shapes they touch. Strokes drawn by hand are recognised too, when
they are closed or go from one shape to another. Scribbles and pictures stay out.

A board of your account can be taken without a file too: see
[From a SavWhiteboard sketch to a diagram](help:savdiagrams/from-whiteboard).

## Without an account

Even without an account you can open a file and work on it for this visit (nothing is saved): then download it
([Download a diagram](help:savdiagrams/download-export)).

If the file does not open, see [Problems and questions](help:savdiagrams/troubleshooting).
