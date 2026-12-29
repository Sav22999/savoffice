---
title: Versions of a file
summary: When a file is replaced, what it had stays as a version to look at, download, restore or keep for ever.
category: organise
order: 26
keywords: versions, earlier version, previous version, version history, restore, recover, replaced, overwritten, go back, v1, v2, save, edit
---

When the content of a file is replaced, what it had is not lost: it stays as a **version** of the file. The first is v1,
then v2, v3…; the file you see is always the latest.

This happens when:

- you upload a file with the same name and choose **Replace** (see [Upload files and folders](help:savdrive/upload-files));
- you save an edit with [[icon:save|Replace the original]] (see [Edit pictures and videos](help:savdrive/edit-media));
- an app of SavOffice saves again a file you opened from the drive;
- a program saves the file through Finder or Explorer (see [SavDrive in Finder, File Explorer and Linux](help:savdrive/webdav)).

If the file was saved by somebody else while you were changing it, the window **This file changed meanwhile** lets you
choose first: **Keep both**, **Replace with mine** or **Discard mine**
([SavDrive files in the apps](help:savoffice/savdrive-files)).

## Seeing the versions

Open the menu [[more]] of the file (or right-click it) and choose [[icon:file-clock|Versions]]. The same item is in the
menu of the [preview](help:savdrive/preview), and the [details panel](help:savdrive/details-panel) tells the version of
the file, with **See versions**.

At the top is the **Current** version; below, the earlier ones, newest first: for each, the date, who made it, its size
and when it goes. For each you can:

- press its icon to look at it in a **preview**;
- [[icon:rotate-ccw|Restore]]: the file gets that content back. What it had becomes a version too: nothing is lost;
- from the menu [[more]] of the version: **Download** (with its number in the name, for example “Report (v2).docx”),
  [[icon:pin|Keep for ever]] and **Delete this version**.

![The versions of a file](img:savdrive/versions "The versions of a file: the current one at the top, then the earlier ones with Restore and the ⋮ menu, one kept for ever")

## Replacing without keeping a version

When you choose to replace (**Replace** in an upload, a file found already there while uploading, **Replace the
original** after an edit, the [Vault](help:savdrive/vault)), under the choice there is the switch **Keep what it had as a
version**, with an [[icon:info|i]] that tells what versions are. On, what it had stays as a version; off, it is deleted
at once and its space freed.

How the switch starts is chosen in [Settings](help:savdrive/settings) › **Drive** › **Keep versions when a file is
replaced** (on at the start), or from the settings of SavPhotos: it is one setting and holds in both. You can still
change it each time. The saves of the apps of SavOffice and those from Finder
or Explorer always make a version.

## How long they stay

Each version stays **30 days** from when it was replaced, and a file keeps at most **50** of them: beyond that, the oldest
goes. The versions you **keep for ever** never go and do not count in the limit.

Saves close together make one version: if an app or a program saves the same file several times in a few minutes (for
example while you write), it counts as one change. A replacement you choose (**Replace**, **Replace the original**,
**Restore**) always makes a new version.

## Space

Earlier versions count in your [space](help:savdrive/space). Under SavDrive you see how much they take (**Earlier
versions**); in [Settings](help:savdrive/settings) › **Space** you can delete them all with **Delete versions**: only the
ones you keep for ever stay.

A file in the [trash](help:savdrive/trash) takes its versions with it: they can be looked at and downloaded, and they come
back with it if you restore it. When the file is deleted for ever, its versions go too. A copy of a file takes only the
current version.

## Who sees them

The versions are seen and used by who can change the file: you, if it is yours, and the people who have it shared with the
level **Write** or higher. Who can only view or comment does not see them.

## In the Vault

The files of the [Vault](help:savdrive/vault) have versions too: when you upload a file with the same name and choose
**Replace**, what it had stays as a version, encrypted as the file (its name too). You open them from the same menu
[[more]] › [[icon:file-clock|Versions]], with the Vault open: they are looked at, downloaded and restored decrypted in your
browser. The same rules hold (30 days, at most 50, the ones kept for ever), and they count in the limit of the Vault too.
There is no trash: a version deleted is gone at once. **Delete versions** in Settings does not touch the ones of the
Vault.
