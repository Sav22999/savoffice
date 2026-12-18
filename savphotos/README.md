# SavPhotos

The photos and videos of SavDrive, day by day: the backup of a phone or a computer, a viewer on the whole screen, albums
and links to share them. Part of SavOffice, inside SavDrive. <https://www.savoffice.eu/savphotos/>

**Open to everybody, for now:** since 1.2.2 every account of SavOffice can use SavPhotos (SavOffice Admin › Settings ›
SavPhotos › **Every account that can use SavDrive**). An administrator can still turn it off for one account in its
Accounts there. To limit it again, see
[Limiting it again](#limiting-it-again).

## How it is made

SavPhotos has no accounts, files, space or database of its own: they are the ones of SavDrive.

- **Pages**: this folder (`index.php`, `assets/`). No build step: ES modules. The one library is face-api
  (`../vendor/face-api/`, MIT, with its models, about 12 MB, loaded only when faces are read). Controls: SavComponents from
  `../assets/sav/`. The grid of the apps and ⌘J: `../assets/savoffice/savoffice.js`.
- **API**: the one of SavDrive, `../savdrive/api/?r=photos.*`, written in `../savdrive/lib/photos.php` (the list of the
  routes is at the top of `photos_route`). Uploads, stars, trash, downloads and file details are the routes of SavDrive
  (`upload.*`, `node.star`, `node.trash`, `file.get`). The session is the cookie of SavDrive (same site, path
  `/savdrive/`): every request goes to `../savdrive/api/`, so it travels with it.
- **Signing in** happens in SavDrive: SavPhotos sends the person to `../savdrive/#/signin` with `sessionStorage`
  `savdrive-next = ../savphotos/…`, and SavDrive sends them back after the sign-in (also with SavAccount). Nothing to add to
  SavAccount.
- **Tables** (prefix of SavDrive, created by `photos_schema()` the first time: meta `photos_schema`): `photo_users` (who can
  use it, settings, last visit), `photo_meta` (what was read from each file: date taken, size, length, place and its name,
  camera, lens, exposure, author, keywords, the SHA-256 and the dHash of the picture), `albums`, `album_items`,
  `photo_people` (the people: name, SavContacts contact, hidden), `photo_faces` (each face: box, small picture, 128
  numbers, person) and `photo_notdup` (copies the person said are not duplicates). All of them go with the account (foreign keys), and a file
  deleted for ever takes its rows with it.

| Path                  | What                                                                                          |
|-----------------------|-----------------------------------------------------------------------------------------------|
| `assets/app.js`       | Start and addresses (`#/`, `#/favorites`, `#/videos`, `#/search/<q>`, `#/albums`, `#/album/<id>`, `#/pick/<id>`, `#/a/<token>`, `#/people`, `#/person/<id>`, `#/places`, `#/place/<cc>/<place>`, `#/area/<s,w,n,e>`, `#/duplicates`, `#/settings`, `#/admin`) |
| `assets/account.js`   | The account of SavDrive, settings, the frame (the one of SavDrive: header with the search, side menu with New and the space), the pages of who cannot use it yet |
| `assets/library.js`   | The photos by day, a page at a time: jump to a month, sizes, choosing many, actions, drop to upload |
| `assets/grid.js`      | The grid of a day and the choosing (circle, Ctrl/⌘, Shift, long press, a whole day)             |
| `assets/band.js`      | The rectangle that chooses many (photos and albums), as in SavDrive                           |
| `assets/viewer.js`    | The viewer (the preview of SavDrive, a dialog): arrows, keys, swipes, zoom, details, actions; Back closes it |
| `assets/albums.js`    | Albums, adding to one, the link, the page of an album shared with a link                      |
| `assets/upload.js`    | The backup: what is already there, date taken, small pictures made in the browser, the panel  |
| `assets/memories.js`  | Memories: the strip, the page, hiding one; “Make a video” of each                              |
| `assets/movie.js`     | The video of a memory: the one ready at once (`tasteOf`), “Customize”, the preview with its sound, download, share, save, link |
| `assets/moviemaker.js`| How that video is made: the plan (what, when, which movement), the drawing (the same in the preview and in the file), the sound, the MP4: WebCodecs, or FFmpeg (`../assets/savoffice/ffmpeg.js`) where the browser has no H.264 or AAC encoder. Music: `../assets/savoffice/tunes.js`, written by us and played by the browser |
| `assets/vault.js`     | The Vault section (`#/vault`) and its albums: folders of the Vault of SavDrive (`../savdrive/assets/vaultcore.js`), opened with its PIN; no previews on the server, no faces or other analysis|
| `assets/details.js`   | The details of a photo (viewer, side panel, “All the details”) and of many chosen at once      |
| `assets/map.js`       | The maps, drawn in the page: the small one of a photo and the world of Places (pan, zoom)      |
| `assets/places.js`    | Places: the map with the photos, countries and towns                                          |
| `assets/faces.js`     | Reading the faces in the browser (face-api), a few photos at a time                           |
| `assets/match.js`     | Who each face is, decided in the browser: the rules of matching, re-checks, copies that follow |
| `assets/people.js`    | People: naming, merging, hiding, SavContacts                                                  |
| `assets/dupes.js`     | Duplicates: groups, which copy to keep, merging with Undo                                     |
| `assets/options.js`   | Settings                                                                                      |

## How it works

- **Look**: the one of SavDrive, on purpose: the same header with the search (by name), the side menu with **New**
  (upload photos and videos, a folder, a new album) and the space, the header of a folder (what is chosen takes its place),
  the cards (albums), the preview (the viewer), the panel of the uploads and the settings; on phones the same rows of
  SavDrive. Only the primary colour (amber) and the grid of the photos by day are its own.

- **Which photos**: by default only those inside My drive › SavPhotos (and its subfolders); or, as a setting, every file
  of SavDrive of the account whose type is `image/*` (not SVG), a RAW of a camera or `video/*`, not in the trash. Faces and
  duplicates follow the same choice. Shared folders of other people are not shown.
- **Date taken**: the first time a photo is listed, the server reads it (`photos_scan`, a few seconds at a time; the app
  shows "Reading the date taken…" and asks again): EXIF of pictures (date with seconds, size turned as EXIF says, camera,
  GPS), the `mvhd`/`tkhd` boxes of MP4/MOV (date of the recording, length, size). When it uploads, the browser also reads
  EXIF of JPEG and the boxes of MP4/MOV, otherwise the date of the file on the device. Order: EXIF › read by the browser ›
  recording of the video › date of the file › when it arrived in SavDrive. A file whose content changes is read again.
- **Backup**: files go into My drive › SavPhotos › `<year taken>` (made when missing), two at a time, in pieces (the
  uploads of SavDrive). Before sending, `photos.check` says which are already there: the same SHA-256 (files up to 64 MB:
  the browser reads them whole) or a photo or video with the same name and size anywhere in the drive. So choosing the whole
  camera roll again sends only what is new. The panel says how long it has been going and about how long it still needs.
- **How long it still needs**: the backup, People, Animals, Kinds, the dates being read and Duplicates being prepared say
  about how long is left, from the pace of the last minutes (`../assets/savoffice/eta.js`, shared with SavDrive; for the
  recognitions `share.js` `pace`/`leftText`: each photo finished counts, so the share of the device among faces, animals
  and kinds is in it). A pause, the page in the background or a recognition that stops looking start the pace again.
- **A folder becomes an album**: New › A folder (computers) or a folder dropped on the page: its photos and videos (also
  those in its subfolders and those already in the drive, which `photos.check` names) go into an album with the name of
  the folder (`photos.album.create` with `reuse`: uploading the folder again fills the same album). Every other file is
  skipped; the panel and the message at the end say how many, and which. Files dropped on an album go into that album. The screen stays on (Wake Lock) and leaving the page asks first. A web page
  cannot back up by itself in the background: the person opens SavPhotos and chooses the photos.
- **Small pictures**: `<bkey>.t.jpg` next to the file, as the cards of SavDrive. The browser makes one for each upload
  (480 px, also for HEIC in Safari and for videos) and sends it to `photos.thumbset` (a JPEG, checked and drawn again by GD);
  otherwise GD makes it the first time it is asked (`thumb_path` of SavDrive). A video without one gets it the first time it
  is opened in the viewer.
- **Choosing many**, as in SavDrive: press and drag with the mouse (also starting on a photo) draws a rectangle that
  chooses what it touches (Ctrl/⌘ or Shift adds; the page scrolls near the edges); also the circle of a photo, Ctrl/⌘,
  Shift, a whole day, a long press or Select on phones.
- **Managing albums**: ⋮ and the right click on a card, and ⋮ on the page of an album: add photos, the link, rename,
  delete (the photos stay). Albums are chosen many at a time like the photos (the box of a card, Ctrl/⌘, Shift, the
  rectangle, Ctrl/⌘+A): the bar then renames or shares one, or deletes all those chosen.
- **Never too many requests** (the hosting answers "429" to an address that asks a lot in a short time, as to an attack):
  every request goes through a pacer (`assets/store.js`: at most 2 at once, 0.35 s apart, 100 a minute; `MAX`, `GAP`,
  `PER_MINUTE`; with more files uploaded together the pace grows with them, and a 429 brings it down), the API and the uploads before the small pictures. A photo up to `oneShot` bytes (`photos.me`: what PHP
  takes, at most 15 MB) travels in **one** request (`photos.upload`: file, data and small picture); bigger ones in pieces.
  The small pictures of the grid come 40 at a time (`photos.thumbs`) and stay in the browser (Cache Storage
  `savphotos-thumbs`, emptied at sign-out). A 429 that still comes stops everything for a while and goes on by itself
  (the panel of the backup counts the seconds).
- **Kind of file**: a label on each photo (JPEG, PNG, GIF, HEIC, WEBP, RAW, JPEG+RAW, video…); the settings choose which
  are shown (all at the start) and the filter of the page shows only some. A RAW next to a JPEG of the same name is shown
  once, as JPEG+RAW.
- **Details and places**: files keep all they carry (EXIF, IPTC). The server reads date, time zone, camera, lens,
  exposure, author, keywords and the GPS position, and names the place from GeoNames kept in `../savdrive/lib/geo/`
  (no other site is asked). The search finds photos by place, camera, person, keyword and file name. Maps are SVG drawn
  in the page from Natural Earth (`world-50m.json`) and GeoNames towns: no tiles from other sites, unless the person turns
  on **More detailed maps with OpenStreetMap** (`prefs.osm`, off at the start): then `map.js` lays the tiles of
  `tile.openstreetmap.org` under the photos (the CSP of `index.php` allows them as images) with its credit.
- **Duplicates** (setting, on at the start): the same SHA-256 or a close dHash (bands of a LSH, then the distance). The
  page groups them; a rule chooses the copy to keep (biggest file, most pixels, oldest, newest) or the person presses
  one; the others go to the trash of SavDrive, with Undo. After an upload that finds some, a window says so.
  **Don't report again** keeps every pair of the group in `photo_notdup` (Undo: `photos.dupes.unignore`): the group comes
  back only with a new copy, marked New; the rule then keeps one of the old photos, those said apart from it stay, and
  only the new copy goes. The settings count the pairs and can report them all again.
  A group can hold any number of copies. In a group of three or more, **Not a copy of the others** on one photo takes it
  out (`photos.dupes.ignore` with `one`). Groups are chosen like albums (the box of a group, the rectangle of the mouse,
  Ctrl/⌘+A): the bar then merges them or does not report them again (`groups`); ⋮ also offers it for all of them.
- **Faces** (setting, on at the start): the browser reads the photos not read yet (`photos.faces.todo`), finds the faces
  (SSD MobileNet, landmarks, 128 numbers) and decides who each one is (`assets/match.js`, with the people of
  `photos.faces.model`): the faces of a batch of photos together, a new person for each group of faces of nobody known.
  The server only keeps what was decided (`photos.faces.set`, `photos.faces.decide`); the checks again (precision,
  look-alikes, older questions, copies of a face named by hand) are made in the browser too (`photos.faces.list`).
  Settings › Where faces are recognised (prefs `recog`): `server` sends each photo's faces undecided and the server decides
  (`faces_store_server` and the rest, as up to 1.2.10; the same rules as `match.js`: change both together). Naming a person can create (or link) a contact in SavContacts through its API, with the session of
  SavOffice. One person can be marked **This is me** (`photos.person.me`, column `me`): shown first, called “Me” until it
  has a name, and the words “me”/“io” in the search find its photos. Turning faces off deletes every face and person
  (`photos.faces.reset`).
- **Favourites** are the stars of SavDrive; **the trash** is the one of SavDrive (30 days, then for ever).
- **Albums**: a photo can be in many; deleting an album leaves its photos where they are. **The link of an album**
  (`#/a/<token>`, `photos.pub.*`) shows its photos to anyone, without an account, while the owner can use SavDrive and
  SavPhotos; turning SavPhotos off for the owner turns the link off too.
- **Who can use it**: the master admins always; the others as the admins choose in SavOffice Admin
  (`../admin/settings/#/savphotos`: on, off, or as the default, and the default, meta `photos_default`, **off** at the
  start; the app has no admin area of its own, `#/admin` goes there). The account must also be
  activated in SavDrive. An account that gets SavPhotos is told by email (when the email of SavDrive is set up).
- **Space**: photos are files of SavDrive and count in the one space of SavOffice.
- **Editing pictures and videos**: `assets/edit.js` opens the editors of SavOffice, the same in SavPhotos and SavDrive
  (`../assets/savoffice/photoedit.js` and `videoedit.js`, on `editkit.js` and `editicons.js`). A picture: light and
  colours, filters, crop, rotate, straighten, drawing and words, all on a canvas. A video: the beginning and the end cut
  off, the volume, the light, by FFmpeg in the browser (`../assets/savoffice/ffmpeg.js`, which loads the engine that
  **SavConverter** keeps in `../savconverter/vendor/ffmpeg/`, 32 MB, GPL-2.0-or-later, downloaded the first time and kept
  in Cache Storage). Trimming copies the streams (fast, nothing lost); the volume writes only the sound again; the light
  writes the whole video again (H.264, slow). Nothing is sent to a server to be worked on: the app only gives the file
  and takes the result (a copy next to the original, or over it, with its date, size and small picture).
- **Convert with SavConverter, Compress with SavCompresser**: in the menu of the viewer and in the bar of the chosen
  photos, for what each app reads (`SavOffice.convertible`, `SavOffice.compressible`); `SavOffice.convertDrive` and
  `compressDrive` open the other app in a new tab with the ids of SavDrive (`?savdrive=<id>`, or `?drive=<id>,<id>…`).

## Limiting it again

1. In SavOffice Admin › Settings › SavPhotos choose off by default, then turn on the accounts one by one in its Accounts.
2. Set `'invite' => true` again on SavPhotos in `../data/projects.php`: the pages of SavOffice and the portal show "By
   invitation" with the address to ask for it, and the Toolbox of SavOffice for the computer shows it from its next
   version (`desktop/tools/catalog.php` copies it into `desktop/src/catalog.json`).

Still to do now that it is open: in SavDrive, "Open in SavPhotos" for pictures in the menu of a file.

## Versions

`assets/version.js` (`VERSION`, `CHANGES`); bump `CACHE` in `sw.js` when the list of files changes. Icons: `icons/favicon.svg`,
then `tools/make_icons.sh` (Chrome) draws the PNG.
