---
title: Saving and working offline
summary: How a board saves itself, what the state next to the title says and what happens when the connection drops.
category: devices
order: 20
keywords: save, autosave, offline, no connection, not saved, connection, sync
---

A board saves itself, about a second after each change. There is no button to save; [[key:Mod+S]] saves at once, if you like.

## The state next to the title

| State | What it means |
|---|---|
| [[synced]] | Everything is saved in your account |
| [[icon:cloud-upload|Saving…]] | The latest changes are on their way |
| [[icon:cloud-off|Not saved: trying again]] | The server did not answer: the app tries again by itself |
| [[icon:cloud-off|Offline: it will be saved when the connection is back]] | You are offline |

On phones only the icon shows.

![A board offline](img:savwhiteboard/offline-state "Next to the title, the state of a board changed without a connection")

## Without a connection

If the network drops while you draw, carry on: the changes stay in this browser, even if you close the page. When the connection is back and you open the board again, **The changes made without a network are being saved now.** shows.

If meanwhile someone else (or you from another device) changed the board, only what was changed here is sent: what the others did stays.

See also [Work offline](help:savoffice/offline).

## Two windows on the same board

If the board changes in another window or on another device, it updates by itself. Sometimes **The board was changed in another window: it has been brought up to date.** shows.

> [!warning]
> Before closing the page with the **Offline** state, wait if you can for [[synced]] to come back. The changes stay only in this browser until they leave.
