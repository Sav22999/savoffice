# SavDrive

A drive for files and folders, part of SavOffice: 500 MB for each account (the master admins choose the space of everyone and
activate or deactivate accounts), uploads of any size in pieces, previews, share links, and new files of the apps of
SavOffice opened in their app. <https://www.savoffice.eu/savdrive/>

## Stack

- PHP 7.4+ and MySQL 5.7+ / MariaDB 10.3+ (PDO), tables prefixed `dr_`, created by the API at its first answer.
- Files on disk, outside the database: `<storage>/<user id>/<bkey>` (32 random hex digits, no extension).
- No build step and no libraries: ES modules in `assets/`. Controls: SavComponents from `../assets/sav/`.
- SavAccount sign-in: `../identity/`.
- **Accounts: the ones of the whole suite** (`../identity/suite.php`): an account made in any app of SavOffice (email and
  password, or SavAccount) is the account of every app, and one session (cookie `savoffice_auth`, on the path of every app)
  signs in and out everywhere. The tables of this app keep only what is its own, tied to the account (`users.id`).

| Path                         | What                                                                                  |
|------------------------------|---------------------------------------------------------------------------------------|
| `api/index.php`              | JSON API (the actions are listed at its top)                                          |
| `lib/bootstrap.php`          | Configuration, sessions, space (`user_quota`, `user_used`) and activation             |
| `lib/access.php`             | Who can do what: levels by folder, inherited below, with exceptions                    |
| `lib/space.php`              | One space for the whole of SavOffice: required by the API of every app                |
| `lib/files.php`              | Storage on disk, the tree of folders, names, trash, sending files with ranges        |
| `lib/photos.php`             | The API of SavPhotos (`api/?r=photos.*`, pages in `../savphotos/`): what is read from photos, albums, who can use it |
| `lib/archive.php`            | What is inside ZIP, TAR, TAR.GZ and RAR archives, read from their index (plain PHP)   |
| `lib/vault.php`              | The Vault: encrypted folders and files it cannot read (`api/?r=vault.*`)              |
| `lib/temp.php`               | Temporary links ("File temporaneo"): expiry, password, downloads, cleanup             |
| `lib/check.php`              | Checking the files of an account: missing, unreadable, another size, damaged, changed by itself (`drive.check`) |
| `dav/index.php`              | WebDAV (RFC 4918): My drive as a drive of the computer (Finder, File Explorer, Linux); a password per device (`dav_keys`), the clutter of the systems kept apart (`dav_junk`)|
| `assets/drive.js`            | The drive: side menu (a bottom bar on phones), folders, cards and rows, selection, uploads, moving, previews |
| `assets/temp.js`             | Temporary files: the dialog that makes a link, the place Temporary, the page `#/t/<token>` |
| `assets/check.js`            | Settings › Space › Check the files: the dialog of the check, with the time left and what to do with each file |
| `assets/vault.js`            | The Vault: PIN, keys and encryption in the browser (Web Crypto), its screen           |
| `assets/vaultcore.js`        | The core of the Vault (keys, encryption, listing, files), shared with the Vault albums of SavPhotos|
| `assets/vaultkeys.js`        | The Vault opened without the PIN: passkeys (WebAuthn, PRF) in the browsers, fingerprint or face in the apps for Android; shared by every app that uses the Vault |
| `assets/vaultui.js`          | The windows of the Vault shared by the apps: making it, its PIN, its recovery password, its passkeys |
| `assets/preview.js`          | What a file contains, drawn small (cards) or large (preview): text, JSON, SavOffice files, archives |
| `assets/office.js`           | Empty files of SavOffice (.savdoc, .savspr, .savpre, .savboo, .savwhi, .savnot)       |
| `assets/store.js`            | API and uploads in pieces                                                             |
| `assets/app.js`, `account.js`, `options.js` | Routes, accounts, settings                                             |

## Install

1. Nothing to configure: without its own `credentials.php` SavDrive uses `../savdocuments/credentials.php` (the same
   database, SavAccount service, master admins and email), always with its own tables `dr_`, as SavBooks does. To give it
   its own, copy `credentials-sample.php` to `credentials.php`.
2. SavAccount: add `https://www.savoffice.eu/api/?r=auth.sav.callback` to the redirect addresses of the service.
3. Files go to `savdrive/storage/` (its `.htaccess` refuses every request). Better: set `$storage_dir` in a
   `credentials.php` of SavDrive to a folder outside the web root. The web server must be able to write there.
4. PHP must accept pieces of 4 MB (`post_max_size` ≥ 8M, set to 16M by `.htaccess` under mod_php).
5. `cron/cleanup.php` already cleans this project every day (trash after 30 days, from the disk too; uploads left half-way;
   temporary links that are over, with the files uploaded for them). Hourly is better for the temporary links, though
   SavDrive also ends them by itself whenever they, or the list or space of their owner, are reached.

## How it works

- **One space for the whole of SavOffice**: a person (the same email) has one space, the one of SavDrive: the default one
  (meta `default_quota`, 500 MB at the start) or one of their own (`quotas`, by email, also for people without an account
  here; `PHP_INT_MAX` = unlimited, chosen in Users of SavOffice Admin, `../admin/users/`). It counts the files of SavDrive (the trash and the uploads under way too) and what the person keeps in every other
  app, even if their account of SavDrive is not activated or does not exist. `lib/space.php` is required by the API of
  every app: its `writer()` refuses (`quota`, 413) a write that would go beyond the space (deleting, trash, sign-in and admin
  always pass) and then reports what the app keeps for that person into `usage`; its `reader()` keeps that count fresh. The
  apps show this space instead of their old limits; SavDrive shows it app by app (sidebar, settings), and so does Users of SavOffice Admin.
  If SavDrive cannot be reached nothing is refused.
- **The apps of SavOffice in My drive**: the documents a person creates in the apps that make documents (documents,
  sheets, presentations, books, boards, notebooks, forms: `OFFICE_FOLDERS`) are listed in My drive, in a folder
  for each app that keeps something (an app with nothing shows no folder), with the folders of the app inside. Each app
  has `office_catalog($u)` in its API (its folders and items, with the address that opens them there) and sends it with
  `savspace_gate`/`savspace_touch` (`lib/space.php`) into the table `office`: at once after an action that changes what it
  keeps (new, renamed, moved, deleted…), otherwise at most once a minute, and when the app is opened. SavDrive reads it
  (`office.get`, `drive.list` → `office`; a search finds those items too): they open in their app, in a new tab, and are
  not moved, shared or deleted from SavDrive. An app opened for the first time after this change sends its list then.
- **People and levels** (`lib/access.php`): the owner gives people (by email, also without an account yet) a level on a
  file or folder: view (sees it exists, cannot open it), read, comment, write, move, delete; or none, an exception. A level
  on a folder holds for everything inside it until a nearer level for the same person changes it (`shares`). What people
  create in a folder of somebody else belongs to its owner and counts in the owner's space (`nodes.created_by` says who made
  it); what they delete goes to the owner's trash. Only the owner manages people, links, stars and the trash.
  "Shared with me" lists the highest things a person can reach. Comments (`comments`) from the level "comment" up.
- **Activation**: `users.activated`. New accounts are activated at once or wait, as the admins choose (meta
  `default_active`). Waiting accounts can sign in, see that they wait and delete themselves; an activated account gets an
  email. Deactivating signs the account out everywhere. Masters (`$master_emails`) are always activated.
- **Administration**: in SavOffice Admin, not in the app (`#/admin` goes there). Users (`../admin/users/`, `api/users.php`):
  the accounts (activate/deactivate one or all, space of its own and limit of its Vault, delete with its files). Settings
  (`../admin/settings/`): the shared settings (default space, share of it for the Vault, files sent at once, new accounts
  activated or not: `api/users.php?r=settings`), and for SavDrive its numbers and the reports of the links
  (`master.overview`, `master.reports`, `master.report.resolve`). Admins never see file names.
- **Uploads**: `upload.start` → `upload.chunk&id=&offset=` (the body is the piece, `application/octet-stream`) until the
  last piece makes the file. A wrong offset answers with what the server has, and the browser goes on from there.
- **Trash**: a folder goes there with everything inside (`trash_root` marks what was chosen); 30 days.
- **Share links**: `share_token` on a file; `#/s/<token>` and `api/?r=pub.get` work without an account.
- **Temporary files** (`lib/temp.php`, `assets/temp.js`), as with WeTransfer: a link (`temp_links`) that expires (1 hour,
  1 day, 7 days, 30 days or a date, at most a year), with an optional password (hash; the page sends it once to
  `tmp.unlock` and gets a key, an HMAC of the token with the hash, carried by the download addresses), limit of
  downloads, email to the owner at each download (at most one a minute) and message. Two ways: files uploaded only for
  the link (New → Temporary file: `temp.create` mode `upload`, then `upload.start` with `temp`, in pieces as every upload,
  then `temp.finish`; they are `temp_items` with a `bkey`, never nodes, and count in the space while the link lasts), or
  files and folders already in the drive (their menu, or many chosen: mode `drive`, `temp_items.node_id`; in the trash
  they are left out). Who receives it opens `#/t/<token>` without an account (`tmp.info`, `tmp.get` one item, a folder as
  a ZIP, `tmp.zip` everything). Each download counts (not the next pieces of a resumed one); the last one allowed ends the
  link once it is sent. A link that is over (expired, out of downloads, revoked, files never finished in 24 hours, nothing
  of the drive left) is ended by `temp_delete`: the uploaded files are deleted from the disk, the files of the drive stay.
  This happens when the link is reached, when the list (`temp.list`) or space of its owner is read, at random with the
  other clean-ups of the API, and in `cron/cleanup.php`. The place Temporary (`#/temp`) lists the links that work: time
  left, downloads, copy, extend (`temp.extend`), revoke (`temp.revoke`).
- **SavOffice files**: made empty in the browser (the same ZIP each app writes) and uploaded. "Open in …" opens
  `../<app>/?savdrive=<id>`: `../assets/savoffice/savoffice.js` (`SavOffice.fromDrive`) reads the file from
  `api/?r=file.get` (same site, the cookie of SavDrive) and gives it to the app as a file opened from the device. The app
  keeps it in its own account.
- **Saving back**: each editor (SavDocuments, SavSpreadsheets, SavPresentations, SavBooks, SavWhiteboard, SavNotebooks) tells
  `SavOffice.exporter({key, make})` which document is open and how to make its file. A cloud button next to the grid of the
  apps (and in ⌘J) saves it into SavDrive: over the file it was opened from (`upload.start` with `replace`: same id, name,
  folder, star and link; the space counts only the difference), or as a new file in My drive, which is then remembered
  (localStorage `savoffice-drive-links`, per browser). Documents whose owner forbade downloads cannot be saved there.
- **Previews and details**: `file.thumb` makes a small JPEG of an image with GD the first time (kept as `<bkey>.t.jpg`,
  deleted with the file); HEIC and other formats GD cannot read keep the icon. `node.info` gives the details of the side
  panel (EXIF date, camera and GPS of photos; size and last change inside folders). `upload.start` answers `name_taken`
  when a file with that name is already there (the app asks: replace, keep both with `conflict: rename`, or skip).
- **Archives**: `node.archive` lists what is inside a ZIP (ZIP64 too), TAR, TAR.GZ/TGZ, GZ or RAR (4 and 5) without
  extracting anything: only the index is read (the central directory of a ZIP, the headers of TAR and RAR; a TAR.GZ is
  decompressed in memory, at most 4 seconds). At most 5000 entries are listed (totals count up to 100 000); archives
  with a password show the names when they can; 7z is not readable (its index is compressed). The list is kept as
  `<bkey>.a.json`, deleted with the file. Who can read the file can read the list; in the trash only its owner.
- **Extracting a ZIP** (`lib/unzip.php`, `assets/drive.js` `unzipFiles`, `unzipDialog`): «Extract here into “Name”»
  (menu, selection, preview) has the server extract it into a new folder named as the ZIP, next to it (or in My drive when
  the person cannot add there; a ZIP that holds only a folder of that name gives its content, never a folder in a folder);
  «Extract to…» chooses the folder (`to`) and whether to make that folder or put the content straight in (`into: here`:
  folders with the same name are joined, files get " (2)") and, for one ZIP, only some of its paths (`only`, ticked in its
  list from `node.archive`; each comes without the folders above it): `unzip.start` reads the central directory (ZIP64 too) and checks space and number of files,
  `unzip.step` works ~4 s or 256 MB at a time until done (asked again by the page, so no time limit of the hosting is
  met), `unzip.cancel` stops (what is done stays). Stored and deflated entries, inflated 16 KB at a time, each checked
  against its CRC-32 and size; names cleaned piece by piece (no "..", no links); encrypted entries, other methods and
  folders too deep are left out and listed. Plain PHP and zlib. TAR, RAR and 7z are not extracted.
- **Never too many requests**: the hosting answers "429" to an address that asks a lot in a short time (as to an attack).
  Every request of the app goes through a pacer (`assets/store.js` `request`: at most 2 at once, 0.35 s apart, 100 a
  minute; with more files uploaded together, Settings of SavOffice Admin, as many at once and a pace that grows with them, which a 429 brings down), the API and the uploads before the previews. The previews of the cards are asked only when they come near
  the screen (`lazyImg`), and together: 40 small pictures in one request (`file.thumbs`, then kept in the browser's
  Cache Storage until sign-out), 20 texts, SavOffice files and archive indexes in one request (`file.heads`). Documents,
  books, spreadsheets and presentations are drawn by the code of their own apps (`../<app>/assets/thumbs.js`,
  `render.js`, the formula engine of SavSpreadsheets), inside a shadow root with that app's stylesheets. Which kinds
  of files show a preview is chosen in Settings → Drive (`prefs.previews`). A 429 that still comes is waited out and the
  request sent again.
- **Checking the files** (Settings › Space, `assets/check.js`, `lib/check.php`): `drive.check {from, deep}` looks at the
  files of the account (the trash too) from the id `from` on, for about 2.5 s (4 s or 512 MB when thorough), and answers
  `next` to go on from. A file is *missing* (not on the disk), *unreadable*, of another *size* than the one saved, or
  *damaged* (a photo, video, music, PDF, ZIP or Office file whose first bytes are of no known kind: a PNG called .jpg is
  fine). Thorough: each file is also hashed (SHA-256) and kept in `checks` with its size and its date on the disk; a later
  thorough check with the same size and date but another hash says it *changed* by itself. At the end, the files of the
  Vault are only counted (their names are encrypted). The dialog shows the time left (`../assets/savoffice/eta.js`) and,
  for each file: its folder, a copy from the device in its place (`upload.start` with `replace`), the trash. Nothing is
  changed by the check itself; `prefs.lastCheck` keeps when it was done and what it found.
- **Downloads** (`assets/down.js`, `../assets/savoffice/downloads.js`, shared with SavPhotos and SavMail): the page reads the
  files (as many at a time as the uploads, Settings of SavOffice Admin; two in SavMail; a 429 is waited out; shown in a panel as the uploads; a file goes on with `Range` when the connection falls) and gives
  them to the browser **one at a time**: the page losing the focus means that the browser is asking where to save, and the
  next file waits until it has it back. Big files are written meanwhile in the private storage of the site (OPFS); what is
  too big for a phone is left to the browser. SavConverter and SavCompresser use the same queue (`saveFile`).
- **Files sent**: only safe types are shown inline (pictures, PDF, video, audio, plain text); everything else is a
  download, always with `nosniff` and a CSP sandbox.

- **Vault** (`#/vault`, `assets/vault.js`, `lib/vault.php`, tables `vault_keys`, `vault_nodes`, `uploads.vault_id`):
  a place of the side menu where files **and names** are encrypted in the browser (Web Crypto, no library). A random
  master key is wrapped (AES-GCM) with a key derived from a **numeric PIN** of 6 or 8 digits (PBKDF2-SHA-256, 600 000
  rounds, salt) and with a **recovery password** made by the system at the start (20 random bytes shown once as 32
  characters, to copy or download as .txt; HKDF; it survives a change of PIN and opens the Vault to set a new PIN). From the master key (HKDF): the key of the names and a proof the server keeps only as SHA-256 and asks
  (`X-Vault-Proof`) for every change, so a stolen session cannot empty or lock the Vault. Each file has its own random key
  (inside its encrypted name, padded to 32 bytes) and is encrypted in pieces with AES-256-GCM: one piece per upload piece
  (`CHUNK_BYTES` − 16), nonce = number of the piece + a mark on the last one (no reordering, cutting or swapping). The
  pieces travel through `vault.upload` → `upload.chunk` (the last piece calls `vault_upload_done`: the file never becomes a
  node of the drive); `vault.get` gives the encrypted bytes back and the browser decrypts them as a stream (downloads,
  folder ZIPs made in the browser, previews of pictures, videos, music and text from memory). The PIN is asked every time
  the person comes into the Vault (OTP boxes, `sav-otp`); "Remember for 30 minutes" spares it meanwhile in every app that
  uses the Vault (SavDrive, SavPhotos, SavAuthenticator, SavMail), also after a reload. The PIN is never kept: the master key
  is encrypted with a random key that stays in the browser and cannot be exported (IndexedDB `savoffice-vault`), and the
  encrypted block is on the server (`vault_open`, one per session: `vault.remember`, `vault.recall`, `vault.unremember`),
  which deletes it after 30 minutes by its own clock; asking for it never makes the time longer. Lock ends it in every
  app and tab, sign-out, a new PIN or recovery password and deleting the Vault too. Changing the PIN, a new recovery password
  and deleting the Vault always ask the PIN. Not remembered, the Vault closes with a reload, Lock, sign-out or closing
  the page, or after 5–60 minutes without activity. The Vault has no trash, no previews or thumbnails on the server, no search, no links or people, and its files
  are not in My drive, Recent, the search or SavPhotos; they count in the space (`vault_bytes`, part `savdrive`).
  **Limit of the Vault**: inside the space, the Vault keeps at most a share of it (meta `vault_percent`, 25% at the start,
  1-100 in Settings of SavOffice Admin) or a limit of the person's own (`vault_quotas`, by email; `PHP_INT_MAX` = the whole space),
  never more than the space (`vault_quota()`, `vault_limit()`). `vault.upload` refuses beyond it (`vault_quota`, 413,
  uploads under way counted); lowering it deletes nothing. The Vault page shows the limit when it is smaller than the space.
  **PIN and recovery password both lost**: `vault.forget` (password of the account) starts a reset; the Vault is deleted
  after `VAULT_RESET_DAYS` (30) unless it is stopped (`vault.keep`, a button, or simply opening the Vault, which calls it).
  Emails at the start, `VAULT_REMIND_DAYS` (3) before and at the end (`vault_resets_due`, run on `vault.state` and with
  `purge_old`); `cron/cleanup.php` deletes due Vaults too, without traffic. `vault.reset` (delete at once) works only from
  an open Vault (proof + password): a stolen session can never destroy the Vault at once. Limits worth knowing: a
  PIN is short, so whoever holds the database can try all of them offline (8 digits take 100× longer than 6); the server
  sees how many items there are, their encrypted sizes, their folders and dates. No Argon2 (not in Web Crypto, and no
  library is vendored): `kdf` and `iterations` are stored, so it can change later.
- **SavPhotos** (`../savphotos/`, being tried): the photos and videos of the drive by day, backups, albums. Its routes are
  `photos.*` in `lib/photos.php`, its tables `photo_users`, `photo_meta`, `albums`, `album_items` (made there). It signs in
  here: `sessionStorage` `savdrive-next = ../savphotos/…` sends the person back after the sign-in (`assets/app.js`,
  `assets/account.js`). See `../savphotos/README.md`.
- **Editing pictures and videos**: `editMedia` in `assets/drive.js` (the preview and the menu of a file) opens the editors of SavOffice, the same in SavPhotos and SavDrive
  (`../assets/savoffice/photoedit.js` and `videoedit.js`, on `editkit.js` and `editicons.js`). A picture: light and
  colours, filters, crop, rotate, straighten, drawing and words, all on a canvas. A video: the beginning and the end cut
  off, the volume, the light, by FFmpeg in the browser (`../assets/savoffice/ffmpeg.js`, which loads the engine that
  **SavConverter** keeps in `../savconverter/vendor/ffmpeg/`, 32 MB, GPL-2.0-or-later, downloaded the first time and kept
  in Cache Storage). Trimming copies the streams (fast, nothing lost); the volume writes only the sound again; the light
  writes the whole video again (H.264, slow). Nothing is sent to a server to be worked on: the app only gives the file
  and takes the result (a copy next to the file, or over it; a video with its cover).
- **Convert with SavConverter**: in the menu of a file, of several chosen files (the right button and the bar of the
  selection) and of the preview, for what SavConverter reads (`SavOffice.convertible`). `SavOffice.convertDrive` opens
  `../savconverter/?savdrive=<id>` for one file or `?drive=<id>,<id>…` for several (at most 100): SavConverter reads them
  from `file.get` with the session of the suite, and saves its results back here (folder `SavConverter`) if asked.
- **Compress with SavCompresser**: in the same three menus, for what SavCompresser makes smaller
  (`SavOffice.compressible`). `SavOffice.compressDrive` opens `../savcompresser/?savdrive=<id>` or `?drive=<id>,<id>…`
  (at most 100), in the same way; the smaller files can be saved back here (folder `SavCompresser`).

## Versions

`assets/version.js` (`VERSION`, `CHANGES`); bump `CACHE` in `sw.js` when the list of files changes.
