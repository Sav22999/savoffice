# SavCompresser

Free, open **file compressor**, one of the apps of **SavOffice**. Choose files from the device, a folder or
SavDrive (or drop them anywhere on the page), pick a quality level, then download the smaller files or save them in
SavDrive (folder `SavCompresser`). Everything is compressed **in the browser**: the files never reach the server.
<https://www.savoffice.eu/savcompresser/>

## In the suite

- One of `SUITE_APPS` (`identity/suite.php`): on the page of SavOffice (Files and media), in the apps grid, the Help
  (`help/articles/savcompresser/`), the desktop app (`desktop/`) and the Android apps
  (`mobile/android/savcompresser/`, `com.saverio.savcompresser`), the projects of the portal
  (`data/projects.php`) and the status page (`data/services.php`).
- Open to every account; `EXPERIMENT_MASTERS_ONLY` in `lib/bootstrap.php` can close it again to the master
  administrators (`$master_emails`, `is_master()`): the API then answers `not_admin` and the app shows `adminOnly`.
- **Without an account** (`SavOffice.guest`, as SavConverter): «Use it without an account» on the first page, or files
  opened from the device, start a guest visit (`assets/account.js` → `guestStart`): the compressor alone, the results
  only downloaded, nothing remembered (not even in the total) and nothing sent to SavDrive.
- **From the other apps**: `SavOffice.compressible(name)`, `SavOffice.compressDrive(ids)` and
  `SavOffice.compressFile(blob, name)` (`assets/savoffice/savoffice.js`). SavDrive (the menu of a file, of several chosen
  files and of the preview) and SavPhotos (the viewer and the chosen photos) open `?savdrive=<id>` for one file
  (`SavOffice.fromDrive`) or `?drive=<id>,<id>…` for several, at most 100 (`assets/files.js` → `fromDriveIds`, which
  reads each one from `../savdrive/api/?r=file.get` with the session of the suite).

## Quality levels

The same four levels for every kind of file, from the largest result to the smallest. When the result is **not smaller**
than the file (or a level has nothing to do for a format), the original is kept and the row says so
(`assets/runner.js`); for every result the page shows the size before and after and how much smaller it is.

| Kind | Original quality (lossless) | High quality | Medium quality | Low quality |
| --- | --- | --- | --- | --- |
| PDF (`engines/pdf.js`, pdf-lib) | unused objects, page thumbnails and `PieceInfo` removed, uncompressed streams deflated, object streams | + pictures (RGB/grey, 8 bit, JPEG or deflated) as JPEG 80%, ≤ 3000 px | JPEG 65%, ≤ 2000 px | JPEG 45%, ≤ 1300 px |
| JPEG, WebP, AVIF (`engines/image.js`) | JPEG/WebP: metadata, comments, thumbnails and trailers removed (ICC and orientation kept); AVIF: kept | 82%, full size | 70%, ≤ 2560 px | 50%, ≤ 1600 px |
| PNG (`engines/png.js`) | text/time/Exif chunks removed, image data deflated again | palette of 256 colours (median cut, dithered) | 256 colours, ≤ 2560 px | 128 colours, ≤ 1600 px |
| HEIC, BMP, TIFF | BMP/TIFF → PNG; HEIC kept | → JPEG (PNG with a palette when transparent), as above | | |
| GIF (ffmpeg) | kept | 256 colours | 128 colours, ≤ 720 px, ≤ 15 fps | 64 colours, ≤ 480 px, ≤ 10 fps |
| Video (`engines/media.js`, ffmpeg) | streams copied without metadata, subtitles and extra tracks: MP4, MOV, MKV and WebM stay in their container, the others go into MP4 (when the streams cannot be copied, the original is kept) | H.264 CRF 23, AAC 160 kbps | CRF 28, ≤ 1080p, AAC 128 kbps | CRF 33, ≤ 720p, AAC 96 kbps |
| Audio (ffmpeg) | lossy: stream copied without tags and cover; WAV/AIFF/FLAC/CAF → FLAC level 12 | 192 kbps (Opus 128) | 128 kbps (Opus 96) | 64 kbps (Opus 48) |
| DOCX, XLSX, PPTX, ODT, ODS, ODP, EPUB (`engines/office.js`) | JPEG/PNG inside without metadata, the archive written again | the JPEG/PNG inside at that level of pictures, same names and format | | |

- Pictures keep their format; AVIF becomes WebP or JPEG where the browser cannot write AVIF; WebP is written by ffmpeg
  where the canvas cannot (Safari). Videos: MP4, MOV, MKV keep their container, WebM stays WebM (VP8 + Opus), the
  others become MP4. Sounds keep their format (MP3, M4A/AAC, Ogg, Opus); WAV, AIFF, FLAC, WMA, AMR, CAF become MP3 at
  the lossy levels.
- Left out: the old binary Office files (DOC, XLS, PPT: no lossless way in the browser), SVG, ICO, RAW photos, scanned
  PDFs in CCITT/JBIG2 and CMYK or indexed pictures inside PDFs (they stay as they are), videos and sounds inside Office
  files. No target size yet.
- HEIC and TIFF are read by the decoders of SavOffice (`../assets/savoffice/decode.js`). Should one of them give a
  blank picture for a variant it does not know, SavCompresser refuses a picture that comes out as one flat colour
  (`engines/image.js` → `flat`), so such a file ends with “cannot be read” instead of a blank result.
- ffmpeg.wasm keeps its memory once grown: a video encoded again always starts on a fresh engine, and when the engine
  breaks (an error without a code) a fresh one takes the same file once more (`engines/media.js` → `compressMedia`).

## Stack

- **PHP 8** and **MySQL/MariaDB**, the database and the accounts of SavSchedules: `lib/bootstrap.php`,
  `lib/schema.php` (`cp_profiles`, `cp_jobs`), `lib/mail.php`, `api/index.php?r=<route>`. An optional `credentials.php`
  (see `credentials-sample.php`) only gives SavCompresser its own SavAccount service or mail settings.
- **No build**: ES modules in `assets/`, SavComponents (`../assets/sav/`, Soft style as the SavOffice pages) for every
  control, the shared script of the suite (`../assets/savoffice/`) and `../identity/`. Copied from SavConverter and
  kept in step with it: accounts, frame, history, settings, uploads into SavDrive.
- **Shared code, not copied**: pdf-lib and the ZIP reader/writer of SavPdfs (`../savpdfs/assets/engine.js`,
  `../savpdfs/assets/zip.js`), the HEIC/TIFF decoders of SavOffice (`../assets/savoffice/decode.js`) and the
  **ffmpeg.wasm of SavConverter** (`../savconverter/vendor/ffmpeg/`: `@ffmpeg/ffmpeg` 0.12.15, MIT, and the
  single-thread `@ffmpeg/core` 0.12.10, GPL-2.0-or-later, with their licences there). Its 32 MB `ffmpeg-core.wasm` is
  kept in the Cache Storage `savconverter-ffmpeg-<version>`, the same of SavConverter, so it is downloaded once for both;
  Settings › Engine downloads or removes it. If SavConverter moves or drops its `vendor/ffmpeg/`, move it to a shared
  place (for example `../assets/ffmpeg/`) and point both apps there.
- Icons: Lucide (ISC, `assets/LICENSE-lucide.txt`), from SavComponents (`assets/icons.js`). `tools/make_icons.sh` draws
  the PNG icons from `icons/favicon.svg`.

## The server

- `cp.init`, `cp.prefs`: the profile and the settings (the level of new files, where the results go).
- `cp.jobs` (`kind` filter: pdf, image, video, audio, document), `cp.job.add`, `cp.job.remove`, `cp.jobs.clear`: the
  history — names, formats, sizes, level, whether the original was kept, time, destination and the SavDrive id of each
  compression, never the files; the last `MAX_JOBS` (500) are kept.
- `cp.totals.reset`: the running total of the account back to zero. The total (`totals`: files, bytes before and after,
  since when) is in the answers of `cp.init`, `cp.jobs` and `cp.job.add` and in the export; `cp.job.add` adds the files
  that came out smaller. Three numbers in `cp_profiles`, shown only to the account at the top of the history: emptying
  the history leaves them.

## Licences

SavCompresser: the licence of the repository. Lucide icons: ISC. pdf-lib: MIT. ffmpeg.wasm: MIT. FFmpeg core:
GPL-2.0-or-later.
