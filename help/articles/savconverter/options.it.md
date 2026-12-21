---
title: Le opzioni di una conversione
summary: Qualità, dimensione, da che secondo, lingua del testo e le altre scelte di ogni conversione, per un file, per tutti quelli uguali o per le prossime volte.
category: create
order: 30
keywords: opzioni, qualità, dimensione, risoluzione, compressione, kbps, fps, sfondo, formato pagina, a4, lingua, impostazioni conversione
---

Ogni conversione parte con le scelte delle [impostazioni](help:savconverter/settings). Per cambiarle per un file, premi [[options]] accanto al suo formato: si apre la finestra **Opzioni**, con il nome della conversione (per esempio **Opzioni: MP4 → GIF**). Il pulsante c’è solo quando la conversione ha qualcosa da scegliere.

![La finestra delle opzioni](img:savconverter/options-dialog "La finestra Opzioni di una conversione di immagini in PDF, con Formato della pagina e Testo ricercabile (OCR)")

Scegli, poi premi **Applica**. In fondo alla finestra:

- **Lo stesso per ogni file dell’elenco con questa conversione**: le scelte valgono per tutti i file che fanno la stessa conversione (per esempio tutti i MOV in MP4).
- **Usa queste scelte anche per le prossime conversioni**: diventano le scelte iniziali delle [impostazioni](help:savconverter/settings), su ogni dispositivo. Non c’è senza account.

## Video

Quando il risultato è un video:

- **Qualità del video**: **Veloce**, **Bilanciata** o **File più leggero**.
- **Dimensione**: l’altezza del video, da **Come l’originale** a 360p; la larghezza si adegua.
- **Massima compatibilità**: lo codifica di nuovo in H.264 e AAC, che si aprono ovunque (più lento).
- **Qualità dell’audio**: da 128 a 320 kbps.

Per le animazioni, i fotogrammi e un audio che diventa video ci sono **Dal secondo**, **Durata (secondi)**, **Fotogrammi al secondo**, **Quali immagini**, **Cosa si vede** e le altre: vedi [Fare una GIF da un video](help:savconverter/video-to-gif), [Prendere le immagini da un video](help:savconverter/video-frames) e [Trasformare un audio in un video](help:savconverter/audio-to-video).

## Audio

- **Qualità dell’audio**: da 128 a 320 kbps; più alta suona meglio e pesa di più. WAV, FLAC e AIFF non ce l’hanno: tengono tutto il suono.

## Immagini

- **Qualità dell’immagine**, per JPG, WebP e AVIF: da 30% a 100%; più bassa rende il file più leggero.
- **Lato più lungo dell’immagine**: le immagini più grandi vengono ridotte (da 4096 a 512 px), oppure **Come l’originale**.
- **Sfondo**, per JPG e BMP: il colore dove l’immagine è trasparente.
- **Dimensioni dell’icona**, per ICO: le dimensioni contenute nel file `.ico`, da 16 a 256.

Per un’immagine che diventa un video, o più immagini unite in un video o in un’animazione: **Secondi per ogni immagine**, **Dimensione** e **Colore intorno**, dove un’immagine non riempie il riquadro ([Unire più immagini in un solo file](help:savconverter/join-pictures)).

## Pagine come immagini

Un PDF, una presentazione o un quaderno di SavNotebooks in PNG, JPG o WebP, e un PDF in CBZ:

- **Dimensione delle immagini**: il lato più lungo di ogni pagina, 1000, 2000 o 3000 px;
- **Qualità dell’immagine**, per JPG e WebP.

Lo stesso vale per una lavagna o un diagramma in PNG, JPG o WebP, con **Qualità dell’immagine** e **Lato più lungo dell’immagine**.

## PDF fatti di immagini

Immagini, ZIP o CBZ che diventano un PDF:

- **Formato della pagina**: **A4**, **Letter** o **Come l’immagine**.
- **Testo ricercabile (OCR)** (solo per le immagini): legge il testo e lo aggiunge al PDF, invisibile, così si può cercare e copiare. Accesa, compare anche **Lingua del testo**.

## Testo e OCR

- Un PDF che diventa un documento ha **Pagine scansionate (OCR)**: **Quando non c’è testo**, **Sempre** o **Mai**, e **Lingua del testo**.
- Un PDF che diventa **PDF con testo ricercabile**, e un’immagine che diventa un documento, hanno **Lingua del testo**: **Italiano e inglese**, **Italiano** o **Inglese**.

Vedi [Scansioni e foto: leggere il testo (OCR)](help:savconverter/scans-ocr).

## Contatti

- **CSV per**: **Google** o **Outlook**, le colonne dell’app che aprirà il file.
- **Versione vCard**: **vCard 3.0** si apre ovunque; **vCard 4.0** è più recente.

Vedi [Contatti e calendari](help:savconverter/contacts-calendars).

## Le conversioni senza opzioni

Non hanno [[options]] i documenti e le presentazioni da un formato all’altro, i fogli di calcolo e i JSON, i sottotitoli, i calendari, le liste di attività, gli spartiti, un PDF in slide, in tabelle, in un quaderno o in una lavagna, e un’animazione che diventa video: si convertono come li farebbe la loro app.
