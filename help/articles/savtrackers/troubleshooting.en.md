---
title: Problems and questions
summary: The Map view is missing, a town cannot be found, the position, a track cannot be read, the recipe does not import, an item too big, the limits, something deleted, a link that does not open.
category: problems
order: 10
keywords: problems, help, error, map, town not found, position, location, invalid GPX, track, recipe import, too big, photos, limit, full, item gone, deleted, trash, invalid backup, link not found, suspended
---

## I do not see the Map view (or Timeline, or Progress)

The views depend on the fields: **Map** appears with a **Places** or **GPS track** field, **Timeline** with a date, a
period or a log, **Progress** with **Seasons and episodes**. Add the field in the [[icon:list|Fields]] panel
([The fields of a tracker](help:savtrackers/fields)).

## An item does not show in the timeline

It has no date: you find it at the end, under **Without a date**. If the tracker has several dates, choose which one counts
in the [[icon:palette|Look]] panel → **Opening** → **Date for the order and the timeline**.

## The town I am looking for is not there

The suggestions for places are the larger towns, which the app carries with it (to work without internet). For a small
village, a mountain hut or an address use **“…” on the map…** or **Choose on the map** and press on the spot; or paste the
coordinates or the link of a map ([Places, maps and GPS tracks](help:savtrackers/places-and-tracks)).

## “The position cannot be read here.”

**Where I am** needs the permission of the browser to read the position: allow it for SavTrackers in the settings of the
browser (or of the phone, for the browser), then try again. Without a position, choose the place on the map.

## “That is not a GPS track (GPX, KML or GeoJSON).”

The file is not a track, or is in another format: export it again as GPX from the app you recorded it with. A track can
be at most 40 MB and must have points.

## “No recipe found on that page.”

The page does not describe the recipe in the standard way SavTrackers can read. Write it by hand: paste the ingredients
with **Paste a list** and the steps the same way, one line each. **The page did not answer: try again.** means the site
did not answer in time.

## “This item is too big to be saved (its tracks?)”

It usually happens with many long GPS tracks in the same item: split the trip into several items, or remove a few tracks.

## Photos

- **The photo is over 12 MB.** or **Too many photos for one item.**: use smaller photos, or fewer.
- **Your space of SavOffice is full**: the space is one for every app, the space of SavDrive ([Storage space](help:savoffice/storage-space)).

## The limits

| What | At most |
|---|---|
| Trackers in an account | 200 (**You reached the most trackers (200).**) |
| Items in a tracker | 5,000 (**This tracker is full (5000 items).**) |
| Fields in a tracker | 40; a section counts as one, with up to 40 of its own |
| Rows of a section | 400 |
| Places in a field | 60 |
| Lines of a list (checklist, ingredients of a group, steps, log, tags) | 400 |
| Photos | 12 MB each; 600 in an item |

Trackers and items in the trash still count: empty the trash (or **Delete forever** what you no longer need) to make room ([The trash](help:savtrackers/trash)).

## I deleted an item (or a tracker) by mistake

For 30 days it is in the trash: an item under **Trash (n)** in the status bar of its tracker, a tracker in **Trash** in the
home. Press [[restore]] ([The trash](help:savtrackers/trash)). After 30 days, or after **Delete forever**, it does not come
back: if you had a .savtra backup, open it, and it becomes a new tracker with the items of that time
([Backups and export](help:savtrackers/backups)).

## A deleted field, or a deleted day

A field deleted from the Fields panel and a row deleted from a section do not go to the trash: what they held is gone.
Only a .savtra backup made before has it.

## A new item has gone

An item left without a title and with nothing written is not kept. Write at least the title.

## “SavDrive is not on for this account.”

**Save a copy in SavDrive** needs SavDrive: open [SavDrive](app:savdrive) once, then try again; meanwhile **Download (.savtra)**
keeps the backup on the device.

## A shared link says “Not found.” or “Suspended…”

- **Not found.**: the link was switched off or renewed (**New link**), or the tracker or the item is in the trash. Ask whoever sent it for the new one.
- **Suspended by the administrators of SavOffice after a report.**: see [Open a shared tracker, and report it](help:savtrackers/shared-link).

## “The file is not a backup of SavTrackers (.savtra).”

**Open a file** opens only .savtra files made by SavTrackers. A CSV table or a JSON file cannot be opened again.
