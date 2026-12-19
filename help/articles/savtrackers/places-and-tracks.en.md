---
title: Places, maps and GPS tracks
summary: Put a place on the map (a town, coordinates, the link of a map, where you are), the map that works without internet, GPX tracks with km, elevation and profile.
category: features
order: 10
keywords: places, map, offline map, coordinates, location, where I am, OpenStreetMap, GPS, GPX, KML, GeoJSON, track, km, elevation, profile, countries visited
---

## The maps

The maps of SavTrackers are drawn **without asking any service on the internet**: the countries and the large towns are
already in the app, and the map opens even offline. Move it by dragging and zoom with two fingers, the wheel or
[[icon:plus|Zoom in]] and [[icon:minus|Zoom out]]; [[icon:maximize|Show everything]] goes back to seeing every point. On the
small maps inside an item the wheel zooms only while you hold [[key:Mod]], so the page still scrolls.

For a more detailed map turn on [[menu:Settings > Trackers > More detailed maps]]: the browser asks the servers of
OpenStreetMap for the pictures of the map.

## A place

In a **Places** field (in Edit):

![Put a place on the map](img:savtrackers/place-picker "A place: the name and the map to press on")

- Write in the box **A town, coordinates or the link of a map…**:
  - the name of a town: choose the right one among the suggestions;
  - coordinates (“45.4642, 9.19”) or the link of a map: **Coordinates** appears with the point to add;
  - another name (a mountain hut, a restaurant): **“…” on the map…** opens the map to mark where it is.
- **Choose on the map**: write the **Name of the place** and press on the map where it is, then [[save]].
- **Where I am**: the position of the device, if the browser can read it.

A field holds several places, in order: on the page of the item they show numbered, joined by a line, with the link to
OpenStreetMap. [[icon:pencil|Edit]] changes the name and the point, [[icon:x|Remove]] takes the place away. A place
without a point (**Not on the map**) stays as a name.

## A GPS track

In a **GPS track** field (in Edit) press **Import a GPX** and choose the file: GPX, KML or GeoJSON, as Strava, Komoot,
Garmin and the others export them.

![A GPS track](img:savtrackers/gpx-track "A track: km, elevation gain and loss, time, the map and the profile")

- The app reads the file in the browser and keeps only the line, simplified, and the numbers: **km**, metres of **elevation** gain and loss, **time** on the move, and the elevation profile. The whole file does not leave the device.
- If the item (or its day) has empty fields for distance, elevation gain or time, they fill in by themselves with the numbers of the track.
- On the map the start is green and the finish red.
- **Download the GPX** downloads the track again; **Another track** replaces it; [[icon:trash-2|Remove]] takes it away.

## The map of the tracker

The [[icon:map|Map]] view shows every place and track of every item, also those written in the days of a trip, and colours
the countries visited; under it you read how many and which. A dot opens its item. The countries also show in the
statistics ([Views, filters and statistics](help:savtrackers/views)).
