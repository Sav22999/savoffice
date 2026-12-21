---
title: Scansioni e foto: leggere il testo (OCR)
summary: Un PDF scansionato o una foto diventano un documento da modificare, o un PDF in cui cercare e copiare il testo, in italiano e in inglese.
category: create
order: 60
keywords: ocr, scansione, pdf scansionato, testo da immagine, riconoscimento del testo, pdf ricercabile, foto di un documento, tesseract, estrarre testo
---

L’**OCR** (riconoscimento del testo) legge le parole dentro le immagini: le pagine di una scansione, la foto di un foglio, uno screenshot. In SavConverter lo fa **Tesseract** nel browser, e anche il testo riconosciuto resta sul dispositivo.

## La prima volta

I modelli per l’italiano e l’inglese si scaricano la prima volta che servono (circa 8 MB) e restano sul dispositivo. In [[menu:Impostazioni > Motore]] vedi quali sono conservati e puoi toglierli con **Rimuovilo da questo dispositivo** ([Impostazioni di SavConverter](help:savconverter/settings)).

Mentre legge, la riga del file dice **Lettura del testo…** con la percentuale. Le pagine si leggono una alla volta: un PDF lungo richiede un po’ di tempo.

## Un PDF scansionato in un documento

1. Aggiungi il PDF e scegli un formato del gruppo **Documenti**: DOCX, ODT, DOC, `.savdoc`, EPUB, `.savboo`, Markdown, HTML o TXT.
2. Se serve, premi [[options]] e scegli **Pagine scansionate (OCR)**:
   - **Quando non c’è testo** (all’inizio): se il PDF non ha testo, lo legge l’OCR;
   - **Sempre**: legge con l’OCR tutte le pagine, anche se il PDF ha già del testo;
   - **Mai**: prende solo il testo che il PDF ha già.
3. Premi [[convert]].

![Le opzioni dell’OCR](img:savconverter/ocr-options "La finestra Opzioni di un PDF in DOCX, con Pagine scansionate (OCR) e Lingua del testo")

Il documento ha il testo e i paragrafi, non l’impaginazione esatta della pagina. Con **Mai** e un PDF fatto solo di immagini leggi **In questo PDF non c’è testo: potrebbe essere fatto solo di immagini scansionate (scegli l’OCR nelle opzioni).**

## Un PDF in cui cercare il testo

Nel menu di un PDF, **PDF con testo ricercabile** (gruppo **Testo letto dalle immagini (OCR)**) fa le stesse pagine, con il testo letto dall’OCR aggiunto sopra, invisibile: ora puoi cercarlo e copiarlo, per esempio in [SavPdfs](help:savpdfs/find-and-copy). Il risultato ha lo stesso nome con **(OCR)**.

## Le foto in un documento

Un’immagine diventa DOCX, ODT, TXT o Markdown con il suo testo (gruppo **Testo letto dalle immagini (OCR)**). Con più immagini e **Unisci le immagini in un solo file** acceso, il testo di tutte finisce in un solo documento, nell’ordine dell’elenco ([Unire più immagini in un solo file](help:savconverter/join-pictures)). Lo strumento **Testo da una foto** mette JPG, PNG, HEIC e WebP nell’elenco già in DOCX ([Usare gli strumenti](help:savconverter/tools)).

## Le foto in un PDF ricercabile

Immagini che diventano PDF: nelle [[options]] accendi **Testo ricercabile (OCR)**. Ogni immagine è una pagina, e il testo si può cercare e copiare.

## La lingua del testo

Nelle [[options]], **Lingua del testo**: **Italiano e inglese** (all’inizio), **Italiano** o **Inglese**. Quella giusta legge meglio. La scelta iniziale è in [[menu:Impostazioni > Conversioni]].

## Per leggere meglio

- Pagine dritte, a fuoco e ben illuminate, con il testo scuro su fondo chiaro.
- Una risoluzione buona: una foto piccola o sfocata perde le lettere.
- Il testo stampato si legge bene; la scrittura a mano di solito no.
- Rileggi sempre il risultato: l’OCR può sbagliare qualche lettera.

## Se non funziona

| Messaggio | Cosa fare |
|---|---|
| **In queste immagini non è stato riconosciuto nessun testo.** | controlla che le immagini contengano testo leggibile, e la lingua |
| **Non è stato possibile leggere il testo.** | riprova; se succede ancora, ricarica la pagina |
| **Questo PDF non ha testo, e questo browser non può avviare il riconoscimento del testo (OCR) per leggerlo.** | usa un browser recente: vedi [I browser e cosa sanno fare](help:savconverter/browsers) |
