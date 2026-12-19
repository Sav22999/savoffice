---
title: Documenti, PDF, presentazioni e fogli di calcolo
summary: Word, OpenDocument, ePub, Markdown e i file di SavOffice con i convertitori delle app; un PDF in testo, slide, immagini o tabelle; presentazioni e fogli di calcolo da un formato all’altro.
category: create
order: 70
keywords: word, docx, doc, odt, rtf, epub, markdown, pdf, pdf in word, word in pdf, powerpoint, pptx, excel, xlsx, csv, json, cbz, fumetto, presentazione in pdf
---

SavConverter converte documenti, presentazioni e fogli di calcolo con gli stessi convertitori di SavDocuments, SavBooks, SavPresentations e SavSpreadsheets: il risultato è quello che farebbero quelle app.

## I documenti

DOCX, DOC, ODT, RTF, Markdown, HTML, TXT, EPUB, FB2, `.savdoc` e `.savboo` diventano l’uno l’altro e PDF. RTF e FB2 si leggono soltanto.

- Il **PDF** è impaginato come lo fa SavDocuments.
- **EPUB** e `.savboo` passano per SavBooks: un documento diventa un libro, un libro diventa EPUB, Word o PDF.
- Un TXT o un Markdown può diventare anche una lista di SavTasks ([Sottotitoli, contatti, calendari, disegni e attività](help:savconverter/other-formats)).

![I formati di un documento](img:savconverter/docx-menu "Il menu dei formati di un DOCX, con il gruppo Documenti")

Un documento non diventa una presentazione: l’impaginazione andrebbe persa.

> [!note]
> Se un documento usa un carattere di Bunny Fonts, il browser lo scarica per fare il PDF, come in SavDocuments ([Privacy](help:savconverter/privacy)).

## I PDF

Nel menu di un PDF:

| Gruppo | Cosa diventa |
|---|---|
| **Documenti** | **Il testo e i suoi paragrafi; se è una scansione, lo legge l’OCR** ([Scansioni e foto](help:savconverter/scans-ocr)) |
| **Testo letto dalle immagini (OCR)** | **PDF con testo ricercabile**: le stesse pagine, con il testo che si può cercare e copiare |
| **Presentazioni** | PPTX, ODP, `.savpre`: **Ogni pagina come diapositiva** |
| **Pagine come immagini** | PNG, JPG, WebP: **Ogni pagina come immagine**, più pagine in uno ZIP; CBZ: **Un fumetto: ogni pagina un’immagine** |
| **Altre app di SavOffice** | un quaderno di SavNotebooks su cui scrivere, o una lavagna di SavWhiteboard: ogni pagina come immagine |
| **Fogli di calcolo** | XLSX, ODS, CSV, `.savspr`, JSON: **Le tabelle trovate nel testo** (sperimentale) |

Le tabelle sono un esperimento: righe e colonne vengono indovinate da dove sta il testo nella pagina. Le tabelle semplici vengono bene; celle unite, testo su più righe o tabelle che sono immagini possono uscire sbagliate.

Un PDF protetto da password dice **Questo PDF è protetto da password: aprilo prima in SavPdfs.**

## Le presentazioni

PPTX, PPT, ODP e `.savpre` diventano PDF, PPTX, ODP e `.savpre`, con gli importatori e gli esportatori di SavPresentations. In PNG, JPG o WebP fanno **Ogni diapositiva come immagine**, più diapositive in uno ZIP. PPT si legge soltanto.

## I fogli di calcolo

XLSX, XLS, ODS, CSV, TSV e `.savspr` diventano l’uno l’altro, JSON e HTML, letti e scritti come fa SavSpreadsheets.

- **PDF, DOCX, ODT** (sperimentale): **I fogli come tabelle**.
- **JSON in un foglio**: **Una lista di oggetti diventa righe; i loro campi diventano colonne**.
- **Un foglio in JSON**: la prima riga dà i nomi dei campi; ogni riga sotto diventa un oggetto.
- Un CSV di contatti o di eventi, come lo esportano Google o Outlook, diventa anche vCard o iCalendar ([Sottotitoli, contatti, calendari, disegni e attività](help:savconverter/other-formats)).

## Aprire il risultato

Accanto al risultato, **Apri in…** lo apre nella sua app: SavDocuments, SavBooks, SavPresentations, SavSpreadsheets o, per un PDF, SavPdfs. Vedi [Scaricare i risultati o salvarli in SavDrive](help:savconverter/results).
