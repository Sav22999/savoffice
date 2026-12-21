---
title: Quali file si possono comprimere
summary: Tutti i formati che SavCompresser riduce, con le loro estensioni, il formato del risultato a ogni livello e i file che restano fuori.
category: features
order: 15
keywords: formati, estensioni, tipi di file, supportati, quali file, cosa diventa, jpg, png, heic, mp4, mov, mp3, wav, docx, pptx, xlsx, epub, odt, non supportato, formato non riconosciuto
---

SavCompresser riduce cinque tipi di file: PDF, immagini, video, audio e documenti. Riconosce un file dalla sua estensione e, se non basta, dal tipo che il dispositivo gli assegna.

## I formati

| Tipo | Formati (estensioni) |
|---|---|
| **PDF** | PDF (`.pdf`) |
| **Immagini** | JPEG (`.jpg`, `.jpeg`, `.jfif`, `.jpe`), PNG, WebP, AVIF, HEIC (`.heic`, `.heif`), GIF, BMP, TIFF (`.tif`, `.tiff`) |
| **Video** | MP4, M4V, MOV (`.mov`, `.qt`), MKV, WebM, AVI, WMV (`.wmv`, `.asf`), FLV, 3GP (`.3gp`, `.3g2`), MPEG (`.mpeg`, `.mpg`, `.vob`), MPEG-TS (`.ts`, `.mts`, `.m2ts`), Ogg video (`.ogv`) |
| **Audio** | MP3, M4A, AAC, Ogg Vorbis (`.ogg`, `.oga`), Opus, FLAC, WAV (`.wav`, `.wave`), AIFF (`.aif`, `.aiff`, `.aifc`), WMA, AMR, WebM audio (`.weba`), CAF |
| **Documenti** | Word (`.docx`, `.docm`), Excel (`.xlsx`, `.xlsm`), PowerPoint (`.pptx`, `.pptm`), OpenDocument (`.odt`, `.ods`, `.odp`), EPUB |

Le stesse cinque famiglie sono le sezioni della [cronologia](help:savcompresser/history): **PDF**, **Immagini**, **Video**, **Audio** e **Documenti**.

## Cosa diventa ogni file

Quasi ogni file resta nel suo formato. Quando cambia, la riga lo dice prima di comprimere con una freccia, per esempio **→ MP3**, e l’estensione del risultato cambia.

| Il file | Con **Qualità originale** | Con alta, media e bassa qualità |
|---|---|---|
| PDF, JPEG, PNG, WebP, GIF | resta nel suo formato | resta nel suo formato |
| AVIF | resta com’è | AVIF; WebP o JPEG dove il browser non sa scrivere AVIF |
| HEIC | resta com’è | JPEG (PNG se è trasparente) |
| BMP, TIFF | PNG, senza perdere nulla | JPEG (PNG se è trasparente) |
| MP4, MOV, MKV | resta nel suo formato | resta nel suo formato |
| WebM | WebM | WebM |
| M4V, AVI, WMV, FLV, 3GP, MPEG, MPEG-TS, Ogg video | MP4 | MP4 |
| MP3, M4A, AAC, Ogg, Opus | resta nel suo formato | resta nel suo formato |
| WAV, AIFF, FLAC, CAF | FLAC, senza perdere nulla | MP3 |
| WMA, AMR | resta nel suo formato | MP3 |
| WebM audio | resta nel suo formato | Opus |
| Word, Excel, PowerPoint, OpenDocument, EPUB | resta nel suo formato | resta nel suo formato |

Cosa succede dentro ogni tipo è in [I PDF](help:savcompresser/pdf), [Immagini e foto](help:savcompresser/pictures), [Video e audio](help:savcompresser/videos-audio) e [Word, Excel, PowerPoint e altri documenti](help:savcompresser/documents).

> [!tip]
> Un modulo accetta solo JPG? Una foto HEIC dell’iPhone diventa JPEG con **Alta qualità** o più bassa. Per cambiare formato senza ridurre, invece, c’è [SavConverter](app:savconverter).

## Cosa resta fuori

- **DOC**, **XLS** e **PPT**, i file delle vecchie versioni di Office: trasformali prima in DOCX, XLSX o PPTX con [SavConverter](app:savconverter).
- **SVG**, **ICO** e le foto **RAW** delle fotocamere.
- Gli archivi come **ZIP**, i file di testo e tutti gli altri tipi.

Un file di questi tipi resta nell’elenco con **formato non riconosciuto** sotto il nome e **Questo tipo di file non si può comprimere qui**; toglilo con [[remove]]. Da una cartella, invece, entrano solo i file che si possono ridurre. Vedi [Problemi e domande](help:savcompresser/troubleshooting).

## Da dove possono arrivare

Gli stessi formati entrano da ogni parte: dal dispositivo, da una cartella, trascinati sulla pagina, da SavDrive e SavPhotos con [[compress-savcompresser]] e, con l’app installata sul computer, con **Apri con** › SavCompresser ([Gli strumenti](help:savcompresser/tools), [SavCompresser e le altre app](help:savcompresser/other-apps)).
