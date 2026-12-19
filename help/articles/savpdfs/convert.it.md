---
title: Convertire un PDF
summary: Trasformare un PDF in immagini, in testo o in un file di SavDocuments, SavNotebooks, SavPresentations, SavBooks, SavWhiteboard e SavSpreadsheets.
category: files
order: 20
keywords: convertire, pdf in word, pdf in immagini, pdf in jpg, pdf in png, estrarre testo, pdf in excel, esportare, savconverter, ocr, pdf ricercabile
---

Questi strumenti sono con gli altri [strumenti PDF](help:savpdfs/pdf-tools): nella home (**Tutti gli strumenti**) o, con un PDF aperto, in [[more]] → **Strumenti…**.

## PDF in immagini

1. Premi **PDF in immagini** e scegli il PDF.
2. Scegli il **Formato** (PNG o JPEG) e la **Qualità**: **Per lo schermo (96 dpi)**, **Buona (150 dpi)** o **Per la stampa (300 dpi)**.
3. Premi **Crea**.

![La finestra PDF in immagini](img:savpdfs/pdf-to-pictures "La finestra PDF in immagini, con il Formato e la Qualità")

Una pagina sola viene scaricata come immagine; più pagine arrivano in un file ZIP.

## Estrarre il testo

**Estrai il testo** scarica tutto il testo del PDF in un file `.txt`.

## Nelle altre app di SavOffice

Ogni strumento crea un nuovo file e lo apre nell’altra app:

- **Converti in SavDocuments**: il testo del PDF come documento da modificare.
- **Converti in SavNotebooks**: ogni pagina un foglio del quaderno, da annotare a mano.
- **Converti in SavPresentations**: ogni pagina una slide, da presentare.
- **Converti in SavBooks**: il testo come libro, i titoli come capitoli.
- **Converti in SavWhiteboard**: le pagine affiancate su una lavagna, da commentare.
- **Converti in SavSpreadsheets (sperimentale)**: le tabelle come foglio di calcolo.

> [!warning]
> **Converti in SavSpreadsheets** è una funzione sperimentale: righe e colonne vengono ricostruite dalla posizione del testo sulla pagina. Le tabelle semplici vengono bene; celle unite, testo su più righe in una cella o tabelle che sono immagini possono uscire sbagliate. Premi **Converti comunque** e poi controlla il foglio di calcolo.

## Se il PDF non ha testo

Gli strumenti che prendono il testo dicono **Questo PDF non ha testo da prendere (forse è una scansione).** quando le pagine sono immagini. In quel caso usa **PDF in immagini**, oppure **Converti in SavNotebooks**, **Converti in SavPresentations** o **Converti in SavWhiteboard**, che usano le pagine come immagini. Per avere il testo di una scansione usa [[convert-savconverter]] (qui sotto): SavConverter lo legge con l’OCR.

## Altri formati con SavConverter

Negli strumenti c’è anche [[convert-savconverter]]: il PDF si apre in SavConverter, che lo trasforma in Word, OpenDocument, EPUB, Markdown o testo (anche una scansione, leggendo il testo con l’OCR), in un **PDF con testo ricercabile**, in immagini delle pagine, in un fumetto CBZ o, in via sperimentale, in un foglio di calcolo. Vedi [Documenti, PDF, presentazioni e fogli di calcolo](help:savconverter/documents-pdf) e [Scansioni e foto: leggere il testo (OCR)](help:savconverter/scans-ocr).

Per salvare il PDF così com’è vedi [Salvare, scaricare e stampare](help:savpdfs/save-and-print).
