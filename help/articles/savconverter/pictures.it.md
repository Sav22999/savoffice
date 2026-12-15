---
title: Convertire le immagini
summary: Da un formato all’altro (anche HEIC e TIFF), in un PDF, in un video o in un’animazione, e più immagini unite in un solo file.
category: create
order: 40
keywords: immagini, foto, heic, jpg, png, webp, avif, tiff, gif, ico, svg, unire, pdf da immagini, sequenza di foto, slideshow, fumetto, cbz, zip
---

SavConverter legge PNG, JPG, WebP, AVIF, GIF, BMP, TIFF, ICO, SVG e le foto HEIC degli iPhone. Le converte nel browser, una per una oppure unite in un solo file.

## Da un formato all’altro

Un’immagine diventa PNG, JPG, WebP, AVIF, GIF, BMP, TIFF o ICO. Con [[options]] scegli la **Qualità dell’immagine**, il **Lato più lungo dell’immagine**, lo **Sfondo** dove l’immagine è trasparente (per JPG e BMP) e le **Dimensioni dell’icona** di un ICO ([Le opzioni di una conversione](help:savconverter/options)).

- **HEIC**: le foto degli iPhone arrivano nell’elenco già pronte per diventare JPG; puoi scegliere anche PNG o un altro formato. Per cento foto insieme usa **Tutti in…**.
- **SVG**: un disegno vettoriale diventa un’immagine come le altre.
- **AVIF**: si scrive solo dove il browser lo sa fare; altrove il formato è in grigio, con **non in questo browser** ([I browser e cosa sanno fare](help:savconverter/browsers)).

> [!note]
> GIF e TIFF vengono scritti dal motore di video e audio, che si scarica la prima volta (32 MB, vedi [Video e audio](help:savconverter/videos-audio)). Lo stesso vale per i WebP nei browser che non li scrivono da soli, come Safari.

## Le animazioni

Una GIF o un WebP animati restano animati se diventano GIF o WebP; gli altri formati ne tengono il primo fotogramma. In MP4 o WebM diventano un video (**L’animazione come video**).

Per leggere i fotogrammi di un WebP animato serve un browser che lo sappia fare, come una versione recente di Chrome o Edge.

## Unire più immagini in un solo file

Quando nell’elenco almeno due immagini diventano lo stesso PDF, MP4, WebM, GIF, WebP o documento di testo, sopra l’elenco compare **Unisci le immagini in un solo file**.

![Unire le immagini](img:savconverter/join-pictures "Cinque foto in PDF con Unisci le immagini in un solo file acceso")

1. Aggiungi le immagini nell’ordine che vuoi: si uniscono nell’ordine dell’elenco.
2. Dai a tutte lo stesso formato, per esempio con **Tutti in…** › **PDF**.
3. Accendi **Unisci le immagini in un solo file**.
4. Premi [[convert]].

Le immagini diventano una sola riga, con un nome come **vacanze e altri 4.pdf**. Secondo il formato ottieni:

| Formato | Cosa diventa |
|---|---|
| PDF | una pagina per ogni immagine, in **A4**, **Letter** o **Come l’immagine**; con **Testo ricercabile (OCR)** il testo si può cercare |
| MP4, WebM | una sequenza di foto, con i **Secondi per ogni immagine** che scegli |
| GIF, WebP | un’animazione delle immagini |
| DOCX, ODT, TXT, Markdown | un solo documento con il testo letto da tutte le immagini ([OCR](help:savconverter/scans-ocr)) |

Con l’interruttore spento ogni immagine diventa il suo file: un PDF per immagine, oppure un video di qualche secondo.

## Immagini in un PDF

Un’immagine in PDF fa **Una pagina per ogni immagine**. Nelle [[options]] scegli il **Formato della pagina** e se aggiungere il **Testo ricercabile (OCR)**, utile per le foto di documenti.

## ZIP e fumetti (CBZ)

Uno ZIP o un CBZ pieno di immagini diventa un PDF: **Le immagini contenute, una per pagina, nell’ordine dei nomi**. Il contrario, un PDF in CBZ, è in [Documenti, PDF, presentazioni e fogli di calcolo](help:savconverter/documents-pdf).

## Il testo di un’immagine

Una foto di un foglio, uno screenshot o una scansione diventano un documento DOCX, ODT, TXT o Markdown con il loro testo: vedi [Scansioni e foto: leggere il testo (OCR)](help:savconverter/scans-ocr).
