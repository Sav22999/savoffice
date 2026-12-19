---
title: Saving and undo
summary: How SavNotebooks saves by itself, what the status next to the title says, what happens without a network and how to undo.
category: features
order: 20
keywords: save, autosave, undo, redo, history, offline, no connection, error
---

## It saves by itself

There is no button to save: about a second after your last change, SavNotebooks sends only what changed to your account. Next to the title you read the status:

| Status | What it means |
|---|---|
| [[icon:cloud-check]] **Saved** | Everything is in your account |
| [[icon:cloud-upload]] **Saving…** | The changes are on their way |
| [[icon:cloud-off]] **Offline: it will be saved when the connection is back** | There is no network: the changes wait |
| [[icon:cloud-off]] **Not saved: trying again** | The server did not answer: SavNotebooks tries again by itself |

[[key:Mod+S]] sends the changes now, without waiting.

![The status and Undo](img:savnotes/save-status "The title bar: Saved next to the title, Undo and Redo on the right")

## Without a network

If the network goes while you write, the changes stay **in this browser**, even if you close the page. When you open the notebook again with a network, you see **The changes made without a network are being saved now** and they go by themselves. See also [Use SavOffice offline](help:savoffice/offline).

## The same notebook in two windows

If the notebook was changed in another window or on another device, SavNotebooks reads it again and tells you: **The notebook was changed in another window: it has been brought up to date.**

## Undo and redo

- [[undo]] ([[key:Mod+Z]]) and [[redo]] ([[key:Mod+Shift+Z]] or [[key:Mod+Y]]) are at the top, in the title bar.
- **By hand** you can undo up to **300 steps**: every line, shape, move or change of colour; a pass of the eraser counts as one step.
- **Typed**, undo is the browser’s own and covers the text.

In the home, the actions on notebooks (trash, rename, copy, starred, tags) are undone with **Undo** in the message, with [[key:Mod+Z]] or with [[icon:history|Recent actions]]: see [Undo recent actions](help:savoffice/undo-recent).

> [!note]
> As a guest nothing is saved: see [Use SavNotebooks without an account](help:savnotes/guest-mode).
