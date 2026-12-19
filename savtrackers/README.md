# SavTrackers

Free, open trackers of your own: each tracker has a name, an icon, a colour and the fields it needs, and its items are
written with them. Part of [SavOffice](../), at `/savtrackers/`. Italian and English. Ready templates for **Trips**,
**Recipes**, **Films**, **TV series**, **Workouts**, **Books**, **Games**, **Wines and drinks**, **Restaurants and
places**, **Plants** and **Concerts and shows**, or a tracker built from scratch.

## Fields

- Base: text, long text, number (with unit, decimals, totals), rating (5 or 10; stars, flames, hearts, dots), date, period,
  duration, tags, links, photos, checklist (can be private: never shown by a link), choice (one or more, with colours).
- Special: **places** (on the offline map of `../assets/savoffice/geo/`, coordinates or a map link; towns found in
  `cities.json`), **GPS track** (GPX, KML, GeoJSON read in the browser: km, elevation gain and loss, time, profile),
  **ingredients** (groups, quantity, unit, note; they scale with the servings; to the shopping list), **steps** (photos and
  timers; cooking mode with Wake Lock, one step at a time, several timers), **seasons and episodes** (progress), **log**
  (“I made it”: date, rating, note), and **sections** that repeat (the days of a trip), one level deep.

## Views

Covers, list, timeline (on the date of the tracker), map (every place and track; the countries visited coloured),
statistics (by year, ratings, totals of numbers and durations, km and metres of the days, choices, tags, countries) and
progress (series). Search, filters (favourites, choices, tags, minimum rating), order, favourites.

## Trash

A tracker or an item moved to the trash can be restored for 30 days (Undo right away); then it is deleted with its
photos, its links stop working and its events leave SavCalendar.

## Sharing, backups

- A read-only link for a tracker (`#/s/<code>`) or a single item (`#/si/<code>`), switched off or renewed at any time.
- Backup `.savtra`: one JSON file with the tracker, its items and their photos (base64); opened again as a new tracker.
  Tables as CSV, data as JSON; both can be kept in SavDrive.

## Together with the other apps

Photos from SavDrive and SavPhotos (the “Insert media” window of the suite), the dates of an item into SavCalendar
(`trk.cal.create`, written on the server as SavTasks does), a SavSplits group for the expenses of a trip (linked from the
item), the shopping list into a new SavTasks list, backups and tables into SavDrive, an invitation in SavInvites.

## Recipes from a link

`trk.import` reads a page on the server (`lib/import.php`): schema.org `Recipe` in JSON-LD, else microdata. The fetch goes
through `../savpodcasts/lib/net.php`, which refuses private and reserved addresses (also after redirects). The picture of
the page is fetched the same way (`trk.photo.fetch`) and kept as a photo of the item.

## Files

- `index.php` the page; `api/index.php` the API (accounts as in the other apps, `trk.*` routes).
- `lib/` bootstrap, schema (`sch_tracker_profiles`, `sch_tracker_trackers`, `sch_tracker_items`, `sch_tracker_photos`),
  trackers (field types, cleaning of values, photos), import, apps (SavCalendar), mail.
- `assets/` the app, ES modules with no build step, on SavComponents (`sav-*`).
- Photos are kept in the storage of SavDrive, `<storage>/apps/savtrackers` (or `$trackers_storage_dir`), re-encoded at
  2000 px without metadata; space counted with `../savdrive/lib/space.php`.

## Left for later

Online geocoding of any address (only towns of `cities.json` and coordinates now), a catalogue of films and series to
fill them in, writing while offline (the last answers are kept, changes are not queued), a meal plan and nutrition
values, editing a tracker with other people.
