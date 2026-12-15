---
title: Immagini e foto
summary: JPEG, PNG, WebP, AVIF, HEIC, GIF, BMP e TIFF ridotti nel loro formato: cosa fa ogni livello, i PNG con una tavolozza, le GIF animate e le informazioni dentro le foto.
category: features
order: 30
keywords: immagini, foto, comprimere foto, comprimere immagine, ridurre foto, jpg, jpeg, png, webp, avif, heic, gif, bmp, tiff, ridimensionare, exif, posizione, metadati, screenshot
---

SavCompresser riduce le immagini JPEG, PNG, WebP, AVIF, HEIC, GIF, BMP e TIFF. Un’immagine mantiene il suo formato: un JPEG resta JPEG, un PNG resta PNG. Cambiano solo pochi formati, e la riga lo dice con una freccia (per esempio **→ JPG**).

## Le foto: JPEG, WebP e AVIF

| Livello | Cosa succede |
|---|---|
| **Qualità originale** | l’immagine resta esattamente com’è: vanno via solo metadati, commenti e miniature. I colori e l’orientamento restano |
| **Alta qualità** | riscritta all’82%, dimensione piena |
| **Media qualità** | 70%, al massimo 2560 px sul lato più lungo |
| **Bassa qualità** | 50%, al massimo 1600 px |

Un AVIF con **Qualità originale** non ha nulla da cedere: resta com’è. Dove il browser non sa scrivere AVIF, il risultato diventa WebP o JPEG.

> [!note]
> Nei browser che non sanno scrivere WebP da soli, come Safari, le immagini WebP le scrive il motore di video e audio, scaricato la prima volta (32 MB, vedi [Video e audio](help:savcompresser/videos-audio)).

## PNG: screenshot e disegni

Con **Qualità originale** un PNG perde i testi, le date e l’Exif, e i suoi pixel vengono impacchettati di nuovo: l’immagine è la stessa, pixel per pixel.

Agli altri livelli un PNG riceve una **tavolozza** di colori, come fa il programma pngquant: **256 colori** con **Alta qualità** e **Media qualità**, **128 colori** con **Bassa qualità**. Uno screenshot, un logo o un disegno diventano spesso molto più piccoli e sembrano uguali; la trasparenza resta. **Media qualità** lo porta anche al massimo a 2560 px, **Bassa qualità** a 1600 px.

## HEIC, BMP e TIFF

- **HEIC**, le foto dell’iPhone: con **Qualità originale** restano come sono; agli altri livelli diventano JPEG.
- **BMP** e **TIFF**: con **Qualità originale** diventano PNG, senza perdere nulla; agli altri livelli diventano JPEG.

Un’immagine trasparente diventa PNG con una tavolozza invece che JPEG, così la trasparenza resta.

## Le GIF animate

Le GIF le riduce il motore di video e audio, scaricato la prima volta (32 MB). L’animazione resta.

| Livello | Cosa succede |
|---|---|
| **Qualità originale** | la GIF resta com’è |
| **Alta qualità** | 256 colori |
| **Media qualità** | 128 colori, al massimo 720 px di larghezza, 15 fotogrammi al secondo |
| **Bassa qualità** | 64 colori, al massimo 480 px di larghezza, 10 fotogrammi al secondo |

## Guardare prima di tenere

![Prima e dopo](img:savcompresser/preview-pair "L’anteprima di una foto: l’originale e il risultato affiancati, ognuno con la sua dimensione")

Quando un’immagine è pronta, [[preview]] mostra l’originale e il risultato affiancati, ognuno con il suo livello e la sua dimensione, con [[download]] nella stessa finestra. Se vedi troppa differenza, scegli un livello più alto e comprimi di nuovo ([Comprimere più file insieme](help:savcompresser/compress-files)).

## Le informazioni dentro le foto

Per JPEG, PNG e WebP le informazioni dentro il file vanno via a ogni livello: il luogo dove è stata scattata la foto, la fotocamera, la data scritta dalla fotocamera e le parti in più che alcuni telefoni aggiungono dopo la foto. I colori e il verso della foto restano.

## Un’immagine che non si legge

Un’immagine danneggiata, o una variante di HEIC o TIFF che il browser non sa leggere, dà **Questo file non si può leggere.** Aprila nel programma che l’ha creata, salvala di nuovo e riprova ([Problemi e domande](help:savcompresser/troubleshooting)).
