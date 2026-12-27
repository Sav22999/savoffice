# SavScores

Free, open sheet music in the browser: notes and rests, clefs, key and time signatures, dynamics, repeats, lyrics and
chord symbols, played back and printed. Part of [SavOffice](../), at `/savscores/`. Italian and English.

- **Writing** — note input from the keyboard (duration with a number, the note with its letter, at the nearest octave),
  with the mouse or a finger on the staff, or from a piano keyboard on screen. Dots, ties, triplets and other tuplets,
  chords, two voices per staff, rests. A measure is always full: what is missing becomes rests, and what goes past the
  barline continues tied in the next measure. Copy, cut, paste, repeat, transpose (the whole score or a selection),
  undo/redo.
- **Symbols** — the palettes of the side panel: clefs (treble, bass, alto, tenor, octave clefs, percussion), key
  signatures, time signatures (common and cut too), accidentals, articulations and ornaments, dynamics, lines (slur,
  hairpins, 8va/8vb, pedal, trill), barlines, repeats and endings, jumps (segno, coda, Fine, D.C., D.S.), tempo marks,
  staff text, rehearsal marks, noteheads, beams and stems, line and page breaks. The Properties tab edits what is
  selected.
- **Lyrics and chords** — lyrics in several verses (Space to the next note, `-` between syllables, `_` to hold the last
  one), chord symbols over the staff, which can sound too.
- **Note names** — English, Italian, German, French and Spanish/Portuguese, in the app (Settings) and, per score,
  written under every note (Page setup).
- **Instruments** — about forty instruments in six families, transposing ones written at their pitch, up to four
  staves each; twelve templates (piano, melody, voice and piano, choir SATB, choir and piano, string quartet, lead
  sheet, guitar, jazz band, wind quintet, orchestra, drums) and a few examples.
- **Playback** — notes recorded on real instruments (`sounds/`, free libraries), or a digital sound computed on the
  device (Settings › Scores), in a small room, with Web Audio: repeats, endings and jumps, dynamics, ties, staccato, ottava
  lines; speed from 25% to 200%, metronome, volume and mute per instrument, the sound of each note while writing.
- **Pages** — engraved with the Emmentaler font (`fonts/`, `assets/glyphs.js`) on A4 or Letter, upright or landscape,
  with the size of the staff to choose.
- **Files** — `.savsco` (a ZIP with `mimetype` and `score.json`) and MusicXML 4.0 (`.musicxml`, `.xml`, compressed
  `.mxl`) open and save; PDF (vector), MIDI, PNG and SVG are written; printing uses the same pages.
- **Without an account** — a guest writes a score in the page and downloads it; it is not saved.
- **The Catalogue** — scores everybody can find, play, download and copy, free under CC0 (see below).

## The Catalogue

Published scores with addresses of their own, so search engines find them and links can be shared:
`?catalog` (search, instrument, genre, level, sort; `&composer=` the page of a composer), `?catalog=collections`,
`?catalog=composers`, `?c=<id>` a score, `?collection=<id>` a collection. `index.php` writes the title, the
description, the picture, structured data (`MusicComposition`) and plain links of these pages before the app draws them
(`catalog_page()` in `lib/catalog.php`); `sitemap.php` lists them (named in `../robots.txt`, which lets crawlers read the
pictures, `api/?r=pub.thumb`).

- **Publishing** — ⋮ › Publish to the Catalogue in the editor (`publishDialog` in `assets/catalog.js`): the score is
  saved, then copied (`sc_pubs`: its settings, items and picture, frozen until it is published again) with the composer,
  period, genre, level, description, the name to show and what it is (own work, or a public-domain work written out);
  the person confirms they have the right to publish it under CC0 (`terms.html#catalog`). At most 20 new ones a day,
  500 in all. Taking it out deletes the copy, its likes, its places in collections and its reports.
- **Using** — a score of the Catalogue is drawn with the engraver of the app and plays with the marker on the notes
  (with the speed); it downloads in every format, is copied among the scores of the account (`sc_scores.origin`: shown
  as «Based on» when the copy is published in its turn) or, without an account, opened as a guest score. Likes,
  collections (private or public, ordered with `sav-sortable`), share, report.
- **In the home** — Catalogue (the list) and My Catalogue (`#/published`: what the account published, its
  collections, what it likes).
- **The SavScores library** — whole works in the public domain for the Catalogue (CC0): short ones written out by hand
  in `tools/library.mjs` (in a few letters), longer ones read from public-domain MusicXML editions with the app's own
  import (or, for LilyPond sources, turned into MusicXML first by `tools/lilypond.mjs`: `node tools/lilypond.mjs piece.ly > piece.musicxml`)
  and kept in `tools/library-src/<key>.json`, their explanations and parts named in `tools/library.mjs`. It checks
  that every voice of every measure is full and writes each piece to `lib/library/<key>.json`, their keys and hashes to
  `lib/library.json`, and a `.savsco` of each piece in `library/` (to open in SavScores or share as they are); a master
  publishes them from SavOffice Admin › SavScores › Catalogue (`master.library`,
  `lib/library.php`), as «SavScores», of the kind `sys` (users cannot choose it: the Catalogue marks it as coming from
  the system), in the account of that master. Each piece keeps its address, so publishing again updates them (plays,
  copies and likes stay) and adds the new ones. Nobody has to: the list of the Catalogue publishes them by itself
  (`library_ensure`, in the account of the first master) when one is missing or changed (its hash), one piece at a time (a whole quartet is more than a megabyte).
- **The description of a piece** — `settings.desc` (up to 4000 letters, model.js and clean_settings), written in
  Page › Title and credits (never printed); publishing a score starts its description in the Catalogue (`sc_pubs.about`,
  a TEXT since schema 3) from it, and the page of a score shows it under «About the piece». Each piece of the library has
  one (`desc` in tools/library.mjs, then what the transcription holds).
- **For search engines and AI assistants** — `sitemap.php` (named in robots.txt), the title, description, JSON-LD and
  `hreflang` alternates (`&lang=it|en`, which the app honours) of every page of the Catalogue (index.php, catalog_page),
  and `llms.php` at `/savscores/llms.txt` (.htaccess): every published score with its composer and description, linked
  from the `llms.txt` of SavOffice.
- **Link previews** — every page of the Catalogue, the external scores (`?x=`) too, has its own picture (og:image,
  1200×630): `og.php?c=|x=|collection=|catalog[&composer=]&lang=it|en` draws with GD, on the picture of the app without its
  words (`og/base-<lang>.png`, and `og/base-<lang>-icon.png` with the icon where the score would go; both drawn by
  `tools/og-base.sh` from `tools/og-base.php`, the template of `../tools/og.php` of SavOffice), the title, the composer, the
  stroke, the details as pills and the top of the first page (the thumbnail of the publication; for the library the one in
  `tools/library-src/thumbs/<key>.txt`, made with `thumbnail()` of assets/files.js), turned, with a blurred shadow. The words
  go to GD as numeric entities (`&#252;`: not every GD reads UTF-8); Lora and Inter in `fonts/og/` (OFL). Each picture is
  made once and kept in the temporary folder until the score changes; without FreeType, the picture of the app.
- **External sources** — the Catalogue also searches the two collections of OpenScore (CC0 MusicXML on GitHub: Lieder
  and String Quartets), in a section of their own marked «External». `tools/openscore.mjs` writes their index
  (`lib/openscore.json`: titles, composers, paths, pinned to a commit; only composers who died more than 70 years ago);
  `lib/external.php` searches it (`ext.search`, `ext.composers`, `ext.get`) and reads a file from GitHub at that commit
  when it is opened (`ext.file`, cached). The page of an external score (`?x=<id>`, never indexed) imports it with the
  MusicXML import of the app and warns that a part may be lost; play, download (the original .mxl too), copy into my
  scores.
- **Moderation** — anybody can report a score or a public collection with the Report window of every app
  (`../assets/savoffice/report.js`, `report.add` of the shared moderation `../identity/moderation.php`). SavOffice Admin ›
  SavScores has the Catalogue (search, reported, suspended) and the Reports tab of every app: a suspended score or
  collection leaves the Catalogue (its `status`, with a note its owner reads). Actions go to the log of the
  administrators (`admin_log`).

## With the other apps

- **Insert media** (`../assets/savoffice/media.js`) — a SavScores tab in SavDocuments, SavPresentations, SavBooks,
  SavNotebooks, SavWhiteboard and SavSpreadsheets. It imports `assets/embed.js`, which lists the scores of the account
  and draws the first page of the chosen one as a PNG (cut under its last staff) with the same engraver. The picture
  stays linked (`../assets/savoffice/links.js`, `{a: 'savscores', id, v}`) and is drawn again when the score changes.
- **SavDrive** — `.savsco` files are created in the drive ("New: Score") and open here (`?savdrive=<id>`); MusicXML
  files open here too, and a `.musicxml` goes back into its file (`SavOffice.exporter`). The scores are listed in My
  drive (folder of the app) with their small picture.
- **SavConverter** (`../savconverter/assets/engines/apps.js`, `scoreOut`) — `.savsco` and MusicXML become PDF, MIDI,
  PNG/JPG/WebP/SVG (one a page) or each other, with the modules of this app.
- **Previews** (`../assets/savoffice/foreign.js`) — the first page of a `.savsco` or MusicXML file in SavDrive and in the
  other apps that show files.
- **SavClasses** — a new empty score among the documents added to a post or an assignment.

## How it is made

Same structure as SavDiagrams, whose account, session, saving and offline model it follows.

| | |
|---|---|
| `index.php` | the page (CSP, SavComponents, the SavOffice button, SavAccount) |
| `api/index.php` | JSON API: the accounts of SavSchedules (`auth.*`) and `sc.init`, `sc.prefs`, `sc.get`, `sc.create`, `sc.save`, `sc.duplicate`, `sc.star`, `sc.trash`, `sc.restore`, `sc.delete`, `sc.empty_trash`; the Catalogue `pub.*` and `col.*`; `master.overview`, `master.pubs`, `master.pub`, `master.reports`, `master.report` for SavOffice Admin |
| `lib/bootstrap.php` | database, session (cookie shared with SavSchedules, SavCalendar, SavWhiteboard…), helpers |
| `lib/scores.php` | what a score may contain (the same rules as `assets/model.js`), saving by changes |
| `lib/schema.php` | tables `sch_sc_profiles`, `sch_sc_scores`, `sch_sc_stars` and, for the Catalogue, `sch_sc_pubs`, `sch_sc_likes`, `sch_sc_cols`, `sch_sc_col_items`, `sch_sc_reports`, created by the API the first time |
| `lib/library.php`, `lib/library.json`, `lib/library/`, `tools/library.mjs`, `tools/library-src/` | the library of SavOffice: the scores in the public domain written out for the Catalogue |
| `lib/catalog.php`, `assets/catalog.js`, `sitemap.php` | the Catalogue: its rules and lists, its pages in the app, its pages for search engines |
| `assets/editor.js`, `assets/edit.js`, `assets/panels.js` | the editor, the changes to the music, the palettes and windows |
| `assets/model.js` | measures, events, instruments, templates, cleaning |
| `assets/engrave.js`, `assets/render.js`, `assets/glyphs.js` | layout in staff spaces, SVG, the Emmentaler glyphs |
| `assets/play.js`, `assets/midi.js`, `assets/musicxml.js`, `assets/pdf.js` | playback, MIDI, MusicXML, vector PDF |
| `assets/sounds.js`, `sounds/1/`, `sounds/CREDITS.txt`, `tools/sounds/` | the recorded notes: fetching, decoding, loops; their files and authors, how they were made |
| `assets/modelled.js`, `assets/timbres.js` | the digital sound, computed in workers from measured spectra |
| `assets/files.js` | `.savsco`, pictures, PDF, printing, thumbnails |
| `assets/embed.js` | what the other apps import (Insert media, linked objects) |

A score is `{title, settings, items}`. `settings`: `sub`, `composer`, `lyricist`, `copy`, `parts` (`id`, `ins`, `name`,
`abbr`, `staves` with their clefs, `tr`, `vol`, `mute`), `page` (`size`, `sp`, `land`), `nl` and `nshow` (note names).
`items` are measures (`t: 'm'`: `ts`, `key`, `clef`, `tempo`, barline, repeats, volta, jumps, breaks, pickup and `s`:
for every staff `<part>.<n>` up to two voices of events) and lines (slurs, hairpins, ottavas, pedal, trills). An event
is `{id, d, dt, r, n: [{s, a, ti, ac, h}], tp, st, bm, art, dyn, lyr, ch, tx}`: `s` is the step (C4 = 28), a quarter is
480 ticks. Saving sends only what changed (`put`, `del`, `order`).

No database of its own: it uses the one of SavSchedules (`../savschedules/credentials.php`, or the path in
`SAVOFFICE_CREDENTIALS`). An optional `credentials.php` (see `credentials-sample.php`) can give it its own SavAccount
service. The trash is emptied after 30 days by `../cron/cleanup.php`. The icons come from `icons/favicon.svg`
(`tools/make_icons.sh`); `tools/glyphs.py` extracts the glyphs from the font.

## Next steps

- The Android app (`../mobile/android/savscores`, `com.saverio.savscores`) is generated and builds, but stays on hold in
  `versions.json` until its upload key and its Google Play listing exist (`tools/android/savoffice-keys.sh … savscores`).
- MIDI import; grace notes, more than two voices per staff, figured bass and tablature (also from MusicXML).
- Parts extracted from the full score, and sharing a score with other accounts (to change it together).
- The Catalogue: comments, and a page for each person who publishes.
