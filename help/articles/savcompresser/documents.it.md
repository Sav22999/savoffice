---
title: Word, Excel, PowerPoint e altri documenti
summary: DOCX, XLSX, PPTX, OpenDocument ed EPUB ridotti grazie alle immagini che contengono, con il testo e l’impaginazione lasciati come sono.
category: features
order: 50
keywords: word, docx, excel, xlsx, powerpoint, pptx, presentazione, odt, ods, odp, opendocument, epub, ebook, comprimere documento, ridurre presentazione, immagini nel documento
---

Ciò che rende pesante un documento, una presentazione o un libro sono quasi sempre le immagini all’interno: le foto incollate in una relazione, gli sfondi delle diapositive, le illustrazioni di un libro. SavCompresser riduce quelle immagini e lascia **tutto il resto com’era**: il testo, gli stili, le tabelle, le formule e l’impaginazione.

## Quali documenti

| Tipo | Formati |
|---|---|
| Word | DOCX (anche DOCM, con le macro) |
| Excel | XLSX (anche XLSM) |
| PowerPoint | PPTX (anche PPTM) |
| OpenDocument | ODT, ODS, ODP |
| Libri | EPUB |

Il risultato mantiene il formato e l’estensione del file.

## Cosa fa ogni livello

- **Qualità originale**: le immagini JPEG e PNG all’interno perdono i loro metadati, e il file viene impacchettato di nuovo. Non cambia nulla di visibile.
- **Alta qualità**, **Media qualità**, **Bassa qualità**: le immagini JPEG e PNG all’interno vengono riscritte come un’immagine di quel livello ([Immagini e foto](help:savcompresser/pictures)): un JPEG all’82% a dimensione piena, al 70% con al massimo 2560 px, o al 50% con al massimo 1600 px; un PNG con una tavolozza di colori.

Ogni immagine mantiene il suo nome e il suo formato, così il documento la trova allo stesso posto, con la stessa dimensione sulla pagina.

![Documenti compressi](img:savcompresser/documents-done "Un DOCX, un PPTX e un ODT compressi a Media qualità, ognuno con le due dimensioni e i suoi pulsanti")

> [!tip]
> Una presentazione piena di foto, da mandare per email: **Media qualità**. Le foto restano nitide sullo schermo, e il file diventa spesso una piccola parte di quello che era.

## Cosa resta com’è

- Il testo, gli stili, le tabelle, i grafici e tutto ciò che non è un’immagine.
- Le immagini in altri formati (EMF, WMF, SVG, GIF, TIFF).
- I video e gli audio dentro una presentazione.

Un documento con poche immagini, o nessuna, può avere poco da cedere: allora la riga dice **Originale mantenuto** ([I livelli di qualità](help:savcompresser/levels)).

## I formati vecchi

DOC, XLS e PPT, i file delle vecchie versioni di Office, non si possono comprimere: nel browser non c’è modo di riscriverli senza perdere qualcosa. Trasformali in DOCX, XLSX o PPTX con [SavConverter](app:savconverter), poi comprimi qui il risultato.

## Aprire il risultato

Accanto al risultato, **Apri in…** lo apre nella sua app di SavOffice: un DOCX o un ODT in SavDocuments, un XLSX o un ODS in SavSpreadsheets, un PPTX o un ODP in SavPresentations, un EPUB in SavBooks ([Scaricare i risultati o salvarli in SavDrive](help:savcompresser/results)).

Un file danneggiato dà **Questo file è danneggiato o non si può leggere.**
