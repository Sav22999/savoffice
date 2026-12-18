# SavConverter

Free, open **file converter**, part of **SavOffice**. Choose files from the device, a folder or
SavDrive (or drop them anywhere on the page), pick the format each one becomes, then download the results or save them
in SavDrive (folder `SavConverter`). Everything is converted **in the browser**: the files never reach the server.
<https://www.savoffice.eu/savconverter/>

## In the suite

- One of the apps of SavOffice: in `SUITE_APPS` (`identity/suite.php`), so on the page of SavOffice (group «Files and
  media»), in the apps grid, the Help, the Logos, the desktop app and the Android builds; its tables are backed up with
  the database of SavSchedules. `data/projects.php` and `data/services.php` list it for the portal and the status page.
- **Without an account** (`SavOffice.guest`, as SavPdfs and SavDocuments): «Use it without an account» on the first page,
  or files opened from the device, start a guest visit — the converter alone, results downloaded, no history, nothing
  sent to SavDrive (`SavOffice.guest.need` explains why). A guest never calls the API.
- **Convert with SavConverter** in the other apps (`SavOffice.convertible`, `convertDrive`, `convertFile` in
  `assets/savoffice/savoffice.js`): SavDrive (the menu of a file and of a selection), SavPhotos (the viewer) and SavPdfs
  (its tools). One file of SavDrive arrives as `?savdrive=<id>` (`SavOffice.fromDrive`), several as `?drive=<id>,<id>…`
  (`assets/files.js` → `fromDriveIds`, at most 100), a file the app holds through `SavOffice.handTo`.
- `EXPERIMENT_MASTERS_ONLY` in `lib/bootstrap.php` (false) can close it again to all but the master administrators
  (`is_master()`): `api/index.php` then answers `not_admin` (403) and the app shows a card that sends them back to
  SavOffice (`assets/account.js` → `adminOnly`); the guest visit opens only where an admin used the app.

## Stack

- **PHP 8** and **MySQL/MariaDB**, the database and the accounts of SavSchedules: `lib/bootstrap.php`,
  `lib/schema.php` (`cv_profiles`, `cv_jobs`), `lib/mail.php`, `api/index.php?r=<route>`. An optional `credentials.php`
  (see `credentials-sample.php`) only gives SavConverter its own SavAccount service or mail settings.
- **No build**: ES modules in `assets/`, SavComponents (`../assets/sav/`, Soft style as the SavOffice pages) for every
  control, the shared script of the suite (`../assets/savoffice/`: apps grid, SavDrive picker, uploads panel, clash
  question, bottom bar) and `../identity/`.
- Icons: Lucide (ISC, `assets/LICENSE-lucide.txt`), from SavComponents (`assets/icons.js`).

## How it converts

`assets/formats.js` lists every format (kind, extensions, MIME type, whether it can be read and written) and
`targets(from)` what each one can become. `assets/engines/run.js` picks the engine:

| From | To | Engine |
| --- | --- | --- |
| Documents (DOCX, DOC, ODT, RTF, MD, HTML, TXT, EPUB, FB2, SAVDOC, SAVBOO) | each other, PDF | `render/doc.html`: the readers and writers of **SavDocuments** and **SavBooks**, PDF by the headless editor of SavDocuments |
| PDF | documents (text), presentations, SAVNOT, SAVWHI, pictures of the pages, spreadsheets (tables, experimental) | `assets/engines/pdf.js` (pdf.js of SavPdfs) + the writers above |
| Presentations (PPTX, PPT, ODP, SAVPRE) | each other, PDF, pictures | `render/slides.html`: importers and exporters of **SavPresentations** |
| Spreadsheets (XLSX, XLS, ODS, CSV, TSV, SAVSPR) | each other; PDF, DOCX, ODT (experimental) | `render/doc.html` with the files of **SavSpreadsheets** |
| Pictures (JPG, PNG, WebP, AVIF, GIF, BMP, ICO, SVG, HEIC, TIFF) | each other, PDF (one or many in one) | `assets/engines/image.js` (canvas; HEIC/TIFF by `../assets/savoffice/decode.js`; BMP and ICO written here) |
| Pictures | video (still, or a slideshow when joined), animated GIF/WebP (joined), PDF with searchable text, documents of their text (OCR) | `media.js` → `slideshow`; `ocr.js` |
| Animated GIF / WebP | video, animated WebP / GIF | `media.js` (GIF read by ffmpeg; WebP frames read by the browser's `ImageDecoder`, then `animatedToVideo`) |
| Videos (MP4, MOV, MKV, AVI, WebM, WMV, FLV, MPEG, 3GP, TS, OGV) | each other, animated GIF/WebP (start, length), pictures (one, or one every N s in a ZIP), audio, subtitles (SRT, VTT, ASS) | `assets/engines/media.js` (ffmpeg.wasm) |
| Audio (MP3, WAV, FLAC, M4A, AAC, OGG, Opus, AIFF, WMA, AMR, CAF…) | each other, video (waveform, picture or colour) | `assets/engines/media.js` (ffmpeg.wasm) |
| Scanned PDF | documents (OCR when it has no text), PDF with searchable text | `assets/engines/ocr.js` (Tesseract.js) + `pdf-lib` of SavPdfs for the text layer |
| Subtitles (SRT, VTT, ASS/SSA, SBV) | each other, plain text | `assets/engines/subs.js` |
| Contacts (VCF, SAVCON; CSV of Google/Outlook) | each other, CSV | `assets/engines/contacts.js` (a port of `savcontacts/lib/vcard.php`) |
| Calendars (ICS, SAVCAL; CSV of Google/Outlook) | each other, CSV | `assets/engines/calendar.js` (a port of `savcalendar/lib/ics.php`) |
| SAVWHI, SAVDIA, DRAWIO, SAVNOT | PNG, JPEG, WebP, SVG, PDF; SAVWHI and DRAWIO also SAVDIA | `assets/engines/apps.js` with the modules of **SavWhiteboard**, **SavDiagrams**, **SavNotebooks** |
| SAVTAS · TXT/MD | CSV, MD, TXT · SAVTAS | `assets/engines/apps.js` (as SavTasks writes and reads them) |
| JSON · spreadsheets | spreadsheets · JSON | `assets/engines/data.js` + SavSpreadsheets (`render/doc.js` → `writeSheet('json')`) |
| ZIP, CBZ of pictures · PDF | PDF · CBZ | `data.js` → `archivePictures`; `pdf.js` → `pdfPages(…, {cbz})` |

- Documents and presentations are converted in **hidden frames of this origin** (`render/*.html`, `<base href>` of the
  sibling app), so the modules, styles and typefaces of SavDocuments and SavPresentations work as they are; the page
  calls `frame.contentWindow.cv`.
- **ffmpeg.wasm 0.12** in `vendor/ffmpeg/`: `@ffmpeg/ffmpeg` 0.12.15 (MIT, `LICENSE-ffmpeg-wasm.txt`) and the
  single-thread `@ffmpeg/core` 0.12.10 (FFmpeg built with x264 and others: **GPL-2.0-or-later**,
  `LICENSE-ffmpeg-core.txt`). The 32 MB `ffmpeg-core.wasm` is downloaded the first time a video or an audio is
  converted and kept in the Cache Storage `savconverter-ffmpeg-<version>` (not by the service worker); Settings › Engine
  downloads or removes it. The input file is mounted (WORKERFS), not copied into the memory of the engine. Streams are
  copied when the container allows it (fast); otherwise H.264/AAC, VP8/Vorbis, MPEG-4, etc. The result of a video or
  an audio is written straight into the Origin Private File System (folder `savconverter-results`): `vendor/ffmpeg/worker.js`
  has one addition, a mount of type `OPFS` whose files are FileSystemSyncAccessHandles, so results of several GB never
  sit in memory (the memory of the engine tops out around 4 GB). Each page holds a Web Lock on the results it keeps; the
  others are deleted at the next conversion. Without OPFS in the worker the result stays in memory, and a stream copy
  bigger than 1.5 GB is refused at once (`too_big_memory`); too little free space gives `no_space`. Above 1 GB an MP4 or
  MOV keeps its index at the end (no `+faststart`, which would read and write the whole file again). In the Android app
  a result above 250 MB is not handed to the app (it takes files in one piece, in memory): it can go to SavDrive.
- **Tesseract.js 7** in `vendor/tesseract/` (Apache-2.0, see `vendor/tesseract/README.txt`): the worker, the core with
  and without WebAssembly SIMD and the Italian and English models (tessdata_best, integer). Loaded only when the OCR is
  used; the models are kept by Tesseract.js in IndexedDB (Settings › Engine shows and removes them). Pages are drawn and
  read one at a time. A PDF made searchable keeps its pages: the invisible text page Tesseract writes for each one is
  laid over it with pdf-lib (`textLayer`).
- **Joined pictures** (the switch «Join the pictures into one file»): the pictures of the list that become the same PDF,
  MP4, WebM, GIF, WebP or document of text become one job (`runner.js` → `start`, `run.js` → `mergeImages`).
- **What this browser can do** (`assets/support.js`), checked once at start: WebAssembly allowed by the page and module
  workers (ffmpeg.wasm), a worker (OCR), the ZIP streams (`deflate-raw`), `Promise.withResolvers` (pdf.js 4),
  `ImageDecoder` (animated WebP), and which of AVIF and WebP the browser reads and writes. Each conversion lists what it
  needs (`needsOf`): what this browser lacks is greyed in the menu of the formats («not in this browser»), the file says
  why, the card of its kind warns, «Convert» leaves it out (with a window listing them) and `runner.js` → `start` never
  runs it. A PDF without text where the OCR cannot run ends with that reason. WebP is written by ffmpeg where the canvas
  cannot (Safari), PDF pages too.
- The CSP of `index.php` allows WebAssembly (`'wasm-unsafe-eval'`), workers and frames of this site, `blob:` media.

## The server

- `cv.init`, `cv.prefs`: the profile and the settings (defaults of the conversions, where the results go).
- `cv.jobs` (`kind` filter), `cv.job.add`, `cv.job.remove`, `cv.jobs.clear`: the history — names, formats, sizes, time,
  destination and the SavDrive id of each conversion, never the files; the last `MAX_JOBS` (500) are kept.
- The results saved in SavDrive go through the API of SavDrive (`assets/upload.js`, chunked, the same clash question as
  SavDrive and SavPdfs).

## Licences

SavConverter: the licence of the repository. Lucide icons: ISC. ffmpeg.wasm: MIT. FFmpeg core: GPL-2.0-or-later.
Tesseract.js, its core and the Tesseract models: Apache-2.0.
