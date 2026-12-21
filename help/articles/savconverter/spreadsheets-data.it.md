---
title: Fogli di calcolo, CSV e JSON
summary: Excel, OpenDocument, CSV, TSV e SavSpreadsheets da un formato all’altro, un foglio in JSON o in PDF, e un JSON in una tabella.
category: create
order: 75
keywords: foglio di calcolo, excel, xlsx, xls, xlsm, ods, csv, tsv, json, jsonl, savspr, csv in excel, excel in csv, json in excel, excel in json, tabella, html, excel in pdf
---

I fogli di calcolo si leggono e si scrivono come fa SavSpreadsheets, nel browser: il risultato è quello che farebbe l’app.

## Da un formato all’altro

XLSX (anche `.xlsm`), XLS, ODS, CSV, TSV e `.savspr` diventano l’uno l’altro, e anche JSON e HTML (una pagina web con le tabelle).

1. Aggiungi il file, oppure premi lo strumento **CSV in Excel** per un CSV o un TSV ([Usare gli strumenti](help:savconverter/tools)).
2. Scegli il formato nel gruppo **Fogli di calcolo**.
3. Premi [[convert]].

All’inizio un XLSX diventa CSV, gli altri fogli XLSX.

- **CSV e TSV** tengono un foglio solo, senza formattazione. Un file con più fogli diventa uno ZIP, con un file per foglio; i fogli nascosti restano fuori.

## Un foglio in JSON

Un foglio diventa una lista di oggetti: la prima riga dà i nomi dei campi; ogni riga sotto diventa un oggetto. Le righe vuote restano fuori. Con più fogli il JSON ha un elenco per foglio, con il nome del foglio. Se c’è solo la prima riga leggi **Non ci sono righe da scrivere: la prima riga dà i nomi dei campi.**

## Un JSON in un foglio

Un file `.json` (o `.jsonl`, un oggetto per riga) diventa XLSX, ODS, XLS, CSV, TSV, `.savspr` o HTML: **Una lista di oggetti diventa righe; i loro campi diventano colonne**. Va bene anche:

- un oggetto che contiene la lista, come `{"data": [...]}`;
- una lista di liste: ogni lista è una riga;
- un oggetto di oggetti: la prima colonna, **key**, ha i loro nomi;
- un oggetto solo: due colonne, **key** e **value**.

Un valore che contiene altri valori finisce nella cella come testo JSON. Se il file non si legge compare **Questo non è un JSON valido.**; se non ha righe, **In questo JSON non ci sono righe.**

## Un foglio in PDF o in un documento

PDF, DOCX e ODT (sperimentale, gruppo **Documenti**): **I fogli come tabelle**. Il risultato tiene il testo e l’impaginazione principale, ma può apparire diverso dal foglio. Lo strumento **Fogli di calcolo in PDF** prende XLSX, XLS e ODS.

## Contatti ed eventi in un CSV

Un CSV di contatti o di eventi, come lo esportano Google o Outlook, nel suo menu ha anche i gruppi **Contatti** e **Calendari**: vedi [Contatti e calendari](help:savconverter/contacts-calendars).

## Aprire il risultato

**Apri in SavSpreadsheets**, nel [[more]] del risultato, apre XLSX, XLS, ODS, CSV, TSV e `.savspr` nell’app ([Scaricare i risultati o salvarli in SavDrive](help:savconverter/results)). Le tabelle di un PDF in un foglio sono in [Convertire un PDF](help:savconverter/convert-pdf#le-tabelle-in-un-foglio-di-calcolo).
