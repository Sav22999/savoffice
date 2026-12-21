---
title: Cosa diventa ogni formato
summary: Tutti i formati che SavConverter legge e quelli in cui ognuno può diventare: documenti, PDF, immagini, video, audio, sottotitoli, contatti, calendari, spartiti e file di SavOffice.
category: create
order: 20
keywords: formati, estensioni, tipi di file, docx, pdf, jpg, heic, mp4, mp3, gif, csv, vcf, ics, srt, epub, word, excel, powerpoint, musicxml, midi, formato già scelto
---

Nel menu accanto a un file ci sono solo i formati che quel file può diventare, divisi in gruppi. Ogni formato è scritto con la sua estensione e, se serve, il suo nome: **DOCX · Word**, **JPG · JPEG**, **MP4**.

![Il menu dei formati](img:savconverter/format-menu "Il menu dei formati di un PDF, con i gruppi Documenti, Testo letto dalle immagini (OCR), Presentazioni e Pagine come immagini")

## Da un formato all’altro

| Il file | Può diventare |
|---|---|
| **Documenti**: DOCX, DOC, ODT, RTF, Markdown, HTML, TXT, EPUB, FB2, `.savdoc`, `.savboo` | PDF, DOCX, ODT, DOC, `.savdoc`, EPUB, `.savboo`, Markdown, HTML, TXT; un TXT o un Markdown anche una lista di SavTasks |
| **PDF** | i formati dei documenti (il testo), **PDF con testo ricercabile**, PPTX, ODP, `.savpre`, PNG, JPG, WebP, CBZ, `.savnot`, `.savwhi`; XLSX, ODS, CSV, `.savspr`, JSON (sperimentale) |
| **Presentazioni**: PPTX, PPT, ODP, `.savpre` | PDF, PPTX, ODP, `.savpre`; PNG, JPG, WebP (ogni diapositiva) |
| **Fogli di calcolo**: XLSX, XLS, ODS, CSV, TSV, `.savspr` | XLSX, ODS, XLS, CSV, TSV, `.savspr`, JSON, HTML; PDF, DOCX, ODT (sperimentale); un CSV anche contatti e calendari |
| **JSON** | XLSX, ODS, XLS, CSV, TSV, `.savspr`, HTML |
| **Immagini**: PNG, JPG, WebP, AVIF, GIF, BMP, TIFF, ICO, SVG, HEIC | PNG, JPG, WebP, AVIF, GIF, BMP, TIFF, ICO; PDF; DOCX, ODT, TXT, Markdown (il testo, con l’OCR); MP4, WebM |
| **ZIP** e **CBZ** di immagini | PDF |
| **Video**: MP4, WebM, MOV, MKV, AVI, WMV, FLV, MPEG, 3GP, MPEG-TS, OGV | MP4, WebM, MOV, MKV, AVI, WMV, FLV, MPEG; GIF e WebP animati; JPG e PNG (fotogrammi); MP3, M4A, WAV, FLAC, OGG, Opus, AAC, AIFF, WMA; SRT, VTT, ASS |
| **Audio**: MP3, WAV, M4A, AAC, OGG, Opus, FLAC, AIFF, WMA, AMR, WebM audio, CAF | MP3, M4A, WAV, FLAC, OGG, Opus, AAC, AIFF, WMA; MP4, WebM, MOV (un video) |
| **Sottotitoli**: SRT, VTT, ASS/SSA, SBV | SRT, VTT, ASS, SBV, TXT |
| **Contatti**: vCard, `.savcon` | vCard, CSV, `.savcon` |
| **Calendari**: iCalendar, `.savcal` | iCalendar, CSV, `.savcal` |
| **SavWhiteboard** (`.savwhi`) | PNG, JPG, WebP, SVG, PDF; `.savdia` |
| **SavDiagrams** (`.savdia`) e **draw.io** | PNG, JPG, WebP, SVG, PDF; un file draw.io anche `.savdia` |
| **SavNotebooks** (`.savnot`) | PDF; PNG, JPG, WebP (ogni foglio) |
| **SavTasks** (`.savtas`) | CSV, Markdown, TXT |
| **Spartiti**: SavScores (`.savsco`), MusicXML (`.musicxml`, `.mxl`) | PDF, MIDI, PNG, JPG, WebP, SVG; l’uno nell’altro |

Un file non diventa il suo stesso formato: per esempio un MP4 non si converte in MP4. L’unica eccezione è il **PDF con testo ricercabile**, che aggiunge il testo letto con l’OCR alle stesse pagine. Il MIDI si scrive soltanto; quali formati si leggono soltanto è in [Limiti e cose che non fa](help:savconverter/limits).

## Il formato già scelto

Un file entra nell’elenco con il formato che di solito serve: un PDF diventa DOCX, un documento PDF, una foto HEIC JPG, un video MP4 (e un MP4 MP3), un audio MP3, un XLSX CSV. Quando scegli un altro formato e converti, SavConverter lo ricorda: la volta dopo un file dello stesso tipo arriva già con quello. **Torna alle impostazioni iniziali**, nelle [impostazioni](help:savconverter/settings), lo dimentica.

## I nomi nel menu

- **PDF con testo ricercabile**: le stesse pagine del PDF, con il testo che si può cercare e copiare.
- **Animazione GIF**, **Animazione WebP**: un pezzo di video come animazione, senza audio.
- **Immagini in JPG**, **Immagini in PNG**: i fotogrammi di un video.
- **sperimentale**: il risultato può non essere preciso (vedi [Convertire più file insieme](help:savconverter/convert-files#conversioni-sperimentali)).
- **non in questo browser**: il browser che usi non sa fare quella conversione (vedi [I browser e cosa sanno fare](help:savconverter/browsers)).

## Cosa tiene la conversione

Sotto il file una riga dice cosa resta del file di partenza. Per esempio:

- **Il testo e i suoi paragrafi; se è una scansione, lo legge l’OCR**: un PDF in un documento.
- **Ogni pagina come immagine** o **Ogni pagina come diapositiva**: un PDF in immagini, in una presentazione o in un quaderno.
- **Le tabelle trovate nel testo**: un PDF in un foglio di calcolo.
- **Un’animazione resta animata in GIF e WebP; gli altri formati ne tengono il primo fotogramma**.

## Più nel dettaglio

- [Documenti e presentazioni](help:savconverter/documents-pdf)
- [Convertire un PDF](help:savconverter/convert-pdf)
- [Fogli di calcolo, CSV e JSON](help:savconverter/spreadsheets-data)
- [Convertire le immagini](help:savconverter/pictures) e [Unire più immagini in un solo file](help:savconverter/join-pictures)
- [Video e audio](help:savconverter/videos-audio), [Fare una GIF da un video](help:savconverter/video-to-gif), [Prendere le immagini da un video](help:savconverter/video-frames), [Trasformare un audio in un video](help:savconverter/audio-to-video)
- [Scansioni e foto: leggere il testo (OCR)](help:savconverter/scans-ocr)
- [Convertire i sottotitoli](help:savconverter/subtitles), [Contatti e calendari](help:savconverter/contacts-calendars)
- [Lavagne, diagrammi, quaderni e attività](help:savconverter/other-formats), [Spartiti: SavScores e MusicXML](help:savconverter/scores)
