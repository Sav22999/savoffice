# SavPdfs

Free, open **PDF viewer and editor**, part of **SavOffice** (the web version of the Android app "Sav Pdf Viewer Pro").
Open a PDF from the device (button, drop zone, a PDF dragged anywhere on the page, the files of the system for the
installed app) or from SavDrive, and read it with search, outline, thumbnails, bookmarks, the text to select and copy,
a dark filter and a warm night light (with their hours), full screen and a bar that hides. Edit it: add, insert,
delete, duplicate, move and rotate pages, extract them or merge PDFs; write text, add pictures, draw, highlight, sign;
"edit text" covers a line with a box of the page colour and writes the new words over it. Undo and redo, then download
it or save it in SavDrive. The same account as **SavSchedules**, **SavDrive**, **SavReads** and the other apps of
SavOffice. <https://www.savoffice.eu/savpdfs/>

## Stack

- **PHP 8** (7.4+ compatible) and **MySQL/MariaDB**, the database and the accounts of SavSchedules
  (`../savschedules/credentials.php`, prefix `sch_`): `lib/bootstrap.php`, `lib/schema.php`, `lib/mail.php`,
  `api/index.php?r=<route>`. An optional `credentials.php` (see `credentials-sample.php`) only gives SavPdfs its own
  SavAccount service or mail settings.
- **No build**: ES modules in `assets/`, SavComponents (`../assets/sav/`) for every control, the shared script of the
  suite (`../assets/savoffice/savoffice.js`: apps grid, ⌘J, right click, bottom bar, SavDrive) and `../identity/`.
- **pdf.js 4.4.168** (Mozilla, Apache-2.0) in `vendor/pdf.min.mjs` + `vendor/pdf.worker.min.mjs` (licence:
  `vendor/LICENSE-pdfjs.txt`) reads and draws the PDFs, in a module worker.
- **pdf-lib 1.17.1** (MIT) in `vendor/pdf-lib.min.js` (UMD, global `PDFLib`) writes them in the edit mode. It is loaded
  only when the edit mode opens (`assets/engine.js` → `pdfLib()`); while the file is not on the server, the edit mode
  says "Editing will be available soon" and everything else works. A new blank PDF and a PDF from pictures need no
  engine: `assets/mini.js` writes them (empty pages, or one JPEG per page with `DCTDecode`).
- Icons: Lucide (ISC, `assets/LICENSE-lucide.txt`), from SavComponents.
- No other site: the CSP of `index.php` allows scripts of this site only (and savaccount.eu for the sign-in).

## How it works

- **The PDFs never reach the server.** They are read in the browser. A file opened is kept on that device in IndexedDB
  (`assets/offline.js`, DB `savpdfs`, store `files`: up to 200 MB a file, 500 MB in all by default, Settings › Recent
  files; the least recently opened make room) so a recent file opens again with a press, offline too. A recent file
  opened on another device asks for the file again ("not on this device"); one linked to SavDrive is read from there.
- **Which file it is**: `fkey` = the SHA-256 of its bytes cut to 40 hex characters, or `drive:<id>` for a file SavDrive
  opened in SavPdfs (`?savdrive=<id>`; `index.php` gives the id to the app in `data-drive`). The same file is the same
  recent file on every device, with its page, view, star and bookmarks.
- **Recent files** (`pdf.files`, `pdf.open`, `pdf.update`, `pdf.remove`, `pdf.clear`): sorted by the app (last opened,
  least recent, date added, A–Z, Z–A); they expire by themselves after the time of the settings (`recentsExpire` days,
  checked by the API); a favourite or a bookmarked file only leaves the list, any other is forgotten. Turned off
  (`recents: false`), a file is still remembered for its page and bookmarks but not listed. The picture of the first
  page is a small JPEG (`thumb`, a data: address up to 90 KB) served as an image by `pdf.thumb`.
- **The viewer** (`assets/viewer.js`): placeholders of the right size, only the pages in view (and their neighbours)
  drawn at the zoom and pixels of the screen (at most 16 Mpx a canvas, 12 drawn pages), the text layer of pdf.js on
  each (select, copy, find), links (an outside address asks first), the outline (`sav-tree`), thumbnails and bookmarks on
  the side. Scroll down/up/left-to-right/right-to-left (CSS `order`), one page at a time (swipe), zoom (−/+, pinch,
  Ctrl+wheel, fit width/page, auto = width up to 125%). Dark pages (`filter: invert(1) hue-rotate(180deg)`) and the night
  light (a warm veil, `mix-blend-mode: multiply`), each off/on/at its hours. Print draws the pages as pictures in a
  print-only block. Where the reading got to and the view of each PDF are kept in the account.
- **Protected PDFs** (`assets/crypt.js`, WebCrypto, with RC4 and MD5 of its own): the encryptions of PDF with a password are
  read and written, RC4 40/128 bit, AES-128, AES-256 (revisions 5 and 6); AES-GCM is read and kept, not offered for new
  ones; certificates are not supported. In the app the bytes are in clear and `V.lock` holds what protects them again:
  everything that leaves the viewer goes through `sealed()` (`assets/files.js`), with the same passwords and limits, and the
  same bytes in give the same file out. No picture of the first page goes to the server when a password is needed to open.
- **The edit mode** (`assets/edit.js`): each change is written by pdf-lib and shown again by pdf.js at the same page;
  undo/redo keep whole copies (30, within 400 MB). What is written becomes part of the page. Text uses the standard
  fonts of PDF (Helvetica, Times, Courier: Latin letters). Saving: download, or SavDrive through `SavOffice.exporter` /
  `driveItem()` / `saveToDrive()` (over the linked file of SavDrive, or a copy). After a save, the new version is the one
  kept on the device for that recent file.
- **No own file format**: PDFs are the format (`application/pdf`, `.pdf`).

## Tables (prefix of SavSchedules)

- `sch_pdf_profiles` (user_id, prefs JSON, created_at)
- `sch_pdf_files` (id, user_id, fkey, name, size, pages, page, view, source device|drive|new, drive_id, thumb,
  starred, in_recents, added_at, opened_at, updated_at; unique user_id+fkey)
- `sch_pdf_bookmarks` (id, user_id, file_id, page, label, created_at; unique file_id+page)
- version in `sch_meta` `pdf_schema_version` (`PDF_SCHEMA_VERSION` in `lib/bootstrap.php`); created by `lib/schema.php`
  the first time the API answers.

## Install

1. SavSchedules installed (its `credentials.php`): SavPdfs uses its database and accounts.
2. Optional `savpdfs/credentials.php` from `credentials-sample.php`.
3. Put `vendor/pdf-lib.min.js` (pdf-lib 1.17.1, UMD build) in `vendor/` to turn the edit mode on, then add it to
   `SHELL` in `sw.js` and bump `CACHE`.
4. Icons: `tools/make_icons.sh` draws the PNGs from `icons/favicon.svg`.
