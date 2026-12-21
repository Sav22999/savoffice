---
title: Convertire un PDF
summary: Un PDF in Word e negli altri documenti, in slide, in immagini o in un fumetto CBZ, in un quaderno o in una lavagna, e le sue tabelle in un foglio di calcolo.
category: create
order: 72
keywords: pdf, pdf in word, pdf in docx, pdf in testo, pdf in jpg, pdf in png, pdf in immagini, pdf in powerpoint, pdf in excel, tabelle pdf, pdf in cbz, fumetto, pdf modificabile
---

Un PDF diventa quasi tutto: il suo **testo** in un documento, le sue **pagine** in immagini o slide, le sue **tabelle** in un foglio di calcolo. Lo legge lo stesso motore di SavPdfs, nel browser.

![Il menu dei formati di un PDF](img:savconverter/format-menu "Il menu dei formati di un PDF, con i gruppi Documenti, Testo letto dalle immagini (OCR), Presentazioni e Pagine come immagini")

## Cosa diventa

| Gruppo nel menu | Formati | Cosa ottieni |
|---|---|---|
| **Documenti** | DOCX, ODT, DOC, `.savdoc`, EPUB, `.savboo`, Markdown, HTML, TXT | **Il testo e i suoi paragrafi; se è una scansione, lo legge l’OCR** |
| **Testo letto dalle immagini (OCR)** | **PDF con testo ricercabile** | le stesse pagine, con il testo che si può cercare e copiare |
| **Presentazioni** | PPTX, ODP, `.savpre` | **Ogni pagina come diapositiva** |
| **Pagine come immagini** | PNG, JPG, WebP | **Ogni pagina come immagine**, più pagine in uno ZIP |
| **Pagine come immagini** | CBZ | **Un fumetto: ogni pagina un’immagine** |
| **Altre app di SavOffice** | `.savnot`, `.savwhi` | un quaderno di SavNotebooks o una lavagna di SavWhiteboard |
| **Fogli di calcolo** | XLSX, ODS, CSV, `.savspr`, JSON | **Le tabelle trovate nel testo** (sperimentale) |

All’inizio un PDF diventa DOCX. Per le scansioni vedi [Scansioni e foto: leggere il testo (OCR)](help:savconverter/scans-ocr).

## In un documento (PDF in Word)

1. Aggiungi il PDF, oppure premi lo strumento **PDF in Word** ([Usare gli strumenti](help:savconverter/tools)).
2. Scegli il formato nel gruppo **Documenti**.
3. Premi [[convert]].

SavConverter prende il testo della pagina e ne ricostruisce i paragrafi e i titoli (dove le lettere sono più grandi). Le intestazioni e i piè di pagina che si ripetono su molte pagine, e i numeri di pagina, restano fuori. Non tiene l’impaginazione esatta: colonne, immagini e caselle di testo diventano testo che scorre.

> [!tip]
> Ti serve il PDF com’è, solo con il testo da cercare e copiare? Scegli **PDF con testo ricercabile**. Ti servono le pagine identiche? Scegli un formato di **Pagine come immagini**.

## In immagini o in un fumetto

PNG, JPG o WebP fanno un’immagine per pagina: una pagina sola dà un’immagine, più pagine uno ZIP. CBZ mette tutte le pagine in un fumetto, che le app per leggere i fumetti sfogliano come un libro. Nelle [[options]]:

- **Dimensione delle immagini**: il lato più lungo di ogni pagina, 1000, 2000 (all’inizio) o 3000 px;
- **Qualità dell’immagine**, per JPG e WebP.

Lo strumento **PDF in immagini** fa ogni pagina in JPG.

## In slide, in un quaderno o in una lavagna

- **Presentazioni**: ogni pagina diventa una diapositiva, come immagine. Utile per proiettare un PDF in SavPresentations; il testo non si modifica.
- **SavNotebooks** (`.savnot`): ogni pagina diventa un foglio del quaderno, su cui scrivere a mano.
- **SavWhiteboard** (`.savwhi`): le pagine stanno una accanto all’altra su una lavagna, quattro per riga, da commentare insieme.

## Le tabelle in un foglio di calcolo

Le tabelle sono un esperimento: righe e colonne vengono indovinate da dove sta il testo nella pagina. Le tabelle semplici vengono bene; celle unite, testo su più righe o tabelle che sono immagini possono uscire sbagliate. Prima di partire la finestra **Alcune conversioni sono sperimentali** lo ricorda. Se il PDF non ha testo leggi **In questo PDF non c’è testo…**: le tabelle di una scansione non si leggono.

## Se non funziona

- **Questo PDF è protetto da password: aprilo prima in SavPdfs.**: in SavPdfs usa **Rimuovi password** negli [strumenti](help:savpdfs/pdf-tools#password), con la password del PDF, poi converti la copia.
- **Questo PDF è danneggiato o non si può leggere.**: prova **Ripara PDF** negli [strumenti di SavPdfs](help:savpdfs/pdf-tools).
- Altri casi in [Problemi e domande](help:savconverter/troubleshooting).
