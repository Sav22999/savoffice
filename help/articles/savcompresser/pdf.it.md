---
title: I PDF
summary: Come si riduce un PDF: cosa va via a ogni livello, le immagini all’interno riscritte, cosa resta com’è e i PDF protetti da password.
category: features
order: 20
keywords: pdf, comprimere pdf, ridurre pdf, pdf più piccolo, dimensione pdf, scansione, pdf scansionato, immagini nel pdf, allegato email, password, pdf protetto
---

Un PDF viene ridotto nel browser, senza trasformare le pagine in immagini: **il testo resta testo**, e i link, i moduli, i caratteri e i disegni restano come sono. Si alleggerisce ciò che nessuno vede e, ai livelli più bassi, le immagini all’interno.

## A ogni livello

Anche con **Qualità originale**, dove non cambia nulla di visibile:

- vanno via le parti a cui niente rimanda più, come le vecchie versioni di pagine tolte o cambiate;
- vanno via le piccole anteprime delle pagine e i dati privati che il programma che ha creato il PDF lascia al suo interno;
- ciò che era salvato senza compressione viene compresso, e i pezzi interni del file vengono impacchettati insieme.

Un PDF salvato molte volte, o creato da certi programmi, può perdere così una buona parte del suo peso.

## Le immagini all’interno

Con **Alta qualità**, **Media qualità** e **Bassa qualità** ogni foto e immagine del PDF viene riscritta in JPEG:

| Livello | Lato più lungo di un’immagine | Qualità JPEG |
|---|---|---|
| **Alta qualità** | al massimo 3000 px | 80% |
| **Media qualità** | al massimo 2000 px | 65% |
| **Bassa qualità** | al massimo 1300 px | 45% |

Un’immagine cambia solo se la nuova è chiaramente più piccola. Anche le pagine di una scansione sono immagini: un PDF scansionato è quello che si riduce di più.

![PDF compressi](img:savcompresser/pdf-done "Tre PDF a Media qualità: una scansione e una guida piena di foto diventano molto più leggere, un PDF di solo testo poco")

> [!tip]
> Per un PDF da mandare per email, **Media qualità** basta quasi sempre. Per un PDF da stampare, scegli **Alta qualità**.

## Cosa resta com’è

- Il testo, i caratteri, i disegni vettoriali, i link e i moduli.
- Alcune immagini: le maschere di trasparenza, le immagini a colori CMYK (frequenti nei PDF fatti per la stampa), quelle con una tavolozza di colori e quelle solo in bianco e nero. Restano come sono anche le scansioni in bianco e nero (CCITT o JBIG2).

Un PDF fatto solo di testo o di queste immagini può avere poco da cedere: se il risultato non è più piccolo leggi **Originale mantenuto** ([I livelli di qualità](help:savcompresser/levels)).

## I PDF con password

Un PDF protetto da password non si può comprimere: leggi **Questo PDF è protetto da password: toglila prima in SavPdfs.** Aprilo in [SavPdfs](app:savpdfs), togli la password, poi comprimilo qui.

Un PDF danneggiato dà **Questo PDF è danneggiato o non si può leggere.**: prova **Ripara PDF** tra gli [strumenti di SavPdfs](help:savpdfs/pdf-tools).

## Anche SavPdfs ha uno strumento per comprimere

Tra gli [strumenti di SavPdfs](help:savpdfs/pdf-tools) c’è **Comprimi PDF**, che può anche trasformare ogni pagina in un’immagine. SavCompresser non lo fa mai: il testo del PDF si può ancora selezionare e cercare.

Il risultato si apre in SavPdfs con **Apri in SavPdfs**, accanto a lui ([Scaricare i risultati o salvarli in SavDrive](help:savcompresser/results)).
