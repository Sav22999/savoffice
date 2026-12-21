---
title: Documenti e presentazioni
summary: Word, OpenDocument, RTF, ePub, Markdown, HTML e i file di SavOffice da un formato all’altro e in PDF; le presentazioni PowerPoint e OpenDocument in PDF o in immagini.
category: create
order: 70
keywords: word, docx, doc, odt, rtf, epub, fb2, markdown, html, txt, word in pdf, documento in pdf, ebook, libro, powerpoint, pptx, ppt, odp, presentazione in pdf, slide in immagini
---

SavConverter converte documenti e presentazioni con gli stessi convertitori di SavDocuments, SavBooks e SavPresentations: il risultato è quello che farebbero quelle app.

## I documenti

DOCX, DOC, ODT, RTF, Markdown, HTML, TXT, EPUB, FB2, `.savdoc` e `.savboo` diventano PDF, DOCX, ODT, DOC, `.savdoc`, EPUB, `.savboo`, Markdown, HTML o TXT. RTF e FB2 si leggono soltanto.

![I formati di un documento](img:savconverter/docx-menu "Il menu dei formati di un DOCX, con il gruppo Documenti")

- All’inizio un documento diventa PDF; un RTF diventa DOCX, un FB2 o un `.savboo` EPUB.
- Il **PDF** è impaginato come lo fa SavDocuments. Lo strumento **Word in PDF** prende DOCX, DOC, ODT e RTF ([Usare gli strumenti](help:savconverter/tools)).
- **EPUB** e `.savboo` passano per SavBooks: un documento diventa un libro, un libro diventa EPUB, Word o PDF.
- Un TXT o un Markdown può diventare anche una lista di SavTasks ([Lavagne, diagrammi, quaderni e attività](help:savconverter/other-formats)).

Un documento non diventa una presentazione: l’impaginazione andrebbe persa.

> [!note]
> Se un documento usa un carattere di Bunny Fonts, il browser lo scarica per fare il PDF, come in SavDocuments ([Privacy](help:savconverter/privacy)).

## Le presentazioni

PPTX, PPT, ODP e `.savpre` diventano PDF, PPTX, ODP e `.savpre`, con gli importatori e gli esportatori di SavPresentations. PPT si legge soltanto. All’inizio una presentazione diventa PDF, un PPT diventa PPTX; lo strumento **Slide in PDF** prende PPTX, PPT e ODP.

In PNG, JPG o WebP fanno **Ogni diapositiva come immagine**: una diapositiva dà un’immagine, più diapositive uno ZIP. Nelle [[options]] scegli la **Dimensione delle immagini** (il lato più lungo, 1000, 2000 o 3000 px) e, per JPG e WebP, la **Qualità dell’immagine**.

## I PDF e i fogli di calcolo

- Un PDF in Word, in immagini, in slide o in un foglio di calcolo: [Convertire un PDF](help:savconverter/convert-pdf).
- Excel, OpenDocument, CSV, TSV e JSON: [Fogli di calcolo, CSV e JSON](help:savconverter/spreadsheets-data).

## Aprire il risultato

Accanto al risultato, **Apri in…** lo apre nella sua app: SavDocuments, SavBooks, SavPresentations o, per un PDF, SavPdfs. Vedi [Scaricare i risultati o salvarli in SavDrive](help:savconverter/results).
