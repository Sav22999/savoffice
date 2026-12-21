---
title: Unire più immagini in un solo file
summary: Foto e scansioni in un solo PDF, in una sequenza di foto MP4 o WebM, in una GIF o in un WebP animati, o in un solo documento con il loro testo.
category: create
order: 45
keywords: unire immagini, unisci, combinare foto, più immagini in un pdf, jpg in pdf, scansioni in pdf, sequenza di foto, slideshow, presentazione di foto, gif da immagini, documento da foto
---

Più immagini possono diventare **un solo file**, nell’ordine dell’elenco: un PDF con una pagina per immagine, un video, un’animazione o un documento con il testo di tutte. Serve almeno due immagini che diventano lo stesso formato.

![Unire le immagini](img:savconverter/join-pictures "Cinque foto in PDF con Unisci le immagini in un solo file acceso")

## Unire le immagini

1. Aggiungi le immagini nell’ordine che vuoi: si uniscono nell’ordine dell’elenco. Per cambiarlo, togli un’immagine con [[remove]] e aggiungila di nuovo: va in fondo.
2. Dai a tutte lo stesso formato, per esempio con **Tutti in…** › **PDF**.
3. Accendi **Unisci le immagini in un solo file**, sopra l’elenco. L’interruttore compare solo quando almeno due immagini diventano lo stesso PDF, MP4, WebM, GIF, WebP o documento di testo.
4. Se serve, premi [[options]] su una delle immagini (vedi sotto).
5. Premi [[convert]].

Le immagini diventano una sola riga, con il nome della prima: per esempio **vacanze e altri 4.pdf**.

> [!tip]
> Lo strumento **Immagini in PDF** fa tutto questo da solo: scegli le immagini, e l’interruttore è già acceso ([Usare gli strumenti](help:savconverter/tools)).

## Cosa diventano

| Formato | Cosa ottieni | Nelle [[options]] |
|---|---|---|
| PDF | una pagina per ogni immagine | **Formato della pagina** (**A4**, **Letter** o **Come l’immagine**) e **Testo ricercabile (OCR)**, con la **Lingua del testo** |
| MP4, WebM | una sequenza di foto | **Secondi per ogni immagine** (da 1 a 10; all’inizio 3), **Dimensione** (480p, 720p o 1080p) e **Colore intorno** |
| GIF, WebP | un’animazione delle immagini | le stesse del video |
| DOCX, ODT, TXT, Markdown | un solo documento con il testo letto da tutte le immagini | **Lingua del testo** |

**Colore intorno** è il colore dove un’immagine non riempie il riquadro, per esempio ai lati di una foto in verticale. Un documento con il testo usa l’OCR: vedi [Scansioni e foto: leggere il testo (OCR)](help:savconverter/scans-ocr).

Le scelte valgono per il file unito: le prende dalla prima immagine. Con **Lo stesso per ogni file dell’elenco con questa conversione** le dai a tutte insieme.

## Senza unirle

Con l’interruttore spento ogni immagine diventa il suo file: un PDF per immagine, un video di qualche secondo per immagine, un documento per immagine.

## Quando non si uniscono

- Gli ZIP e i CBZ non si uniscono ad altre immagini: ognuno diventa già un PDF con tutte le sue immagini ([Convertire le immagini](help:savconverter/pictures)).
- Se questo browser non sa fare il file unito (per esempio una GIF senza il motore di video e audio), le immagini si convertono una per una ([I browser e cosa sanno fare](help:savconverter/browsers)).
