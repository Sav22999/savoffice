---
title: Creare e aprire file di SavOffice
summary: Crea nel drive un nuovo documento, foglio di calcolo, presentazione, libro, lavagna, quaderno, diagramma o spartito, aprilo nella sua app e risalvalo.
category: create
order: 30
keywords: savdoc, savspr, savpre, savboo, savwhi, savnot, savdia, savsco, xlsx, ods, csv, docx, odt, pptx, ppt, odp, epub, documento, foglio di calcolo, presentazione, Word, Excel, PowerPoint, PDF, SavPdfs, apri nell’app, salva nel drive
---

SavDrive crea i file delle altre app di SavOffice e li apre lì, in una nuova scheda: il drive resta dov’è.

| Tipo | Estensione | Si apre in |
|---|---|---|
| Documento | .savdoc | SavDocuments |
| Foglio di calcolo | .savspr | SavSpreadsheets |
| Presentazione | .savpre | SavPresentations |
| Libro | .savboo | SavBooks |
| Lavagna | .savwhi | SavWhiteboard |
| Quaderno | .savnot | SavNotebooks |
| Diagramma | .savdia | SavDiagrams |
| Spartito | .savsco | SavScores |

## Crearne uno

1. Apri la cartella in cui deve andare.
2. Tocca uno dei pulsanti di **Crea con SavOffice** in cima a Il mio drive, oppure tocca [[new]] e scegli il tipo sotto **SavOffice**.
3. Dagli un nome. Lascia acceso **Aprilo in …** per aprirlo subito nella sua app.
4. Tocca **Crea**.

![La riga Crea con SavOffice](shot:savdrive/t1.jpg "Crea con SavOffice, in cima a Il mio drive")

La riga **Crea con SavOffice** si riduce quando tocchi il suo titolo, e sparisce del tutto con [[close]]. Per farla tornare: [[menu:Impostazioni > Drive > Crea con SavOffice]].

## Aprirne uno

Tocca il file: la sua anteprima lo mostra. Tocca [[icon:external-link|Apri in …]] (nell’anteprima, o nel suo menu [[more]]) per aprirlo nella sua app e modificarlo.

Anche un PDF si apre nell’anteprima; [[icon:external-link|Visualizza o modifica in SavPdfs]] lo apre in SavPdfs per annotarlo o cambiarlo.

## Risalvarlo nel drive

Un documento aperto da SavDrive torna da solo nel suo file (stesso nome, cartella, stella e link). Nel suo editor un pulsante a forma di nuvola accanto alla griglia delle app lo dice, e premuto salva subito; la ricerca delle azioni ([[key:Mod+J]]) lo ha come **Salva in SavDrive**.

Qualsiasi altro documento ha **Salva una copia in SavDrive** nel menu [[more]] dell’editor e nella ricerca delle azioni: diventa un nuovo file in Il mio drive, e da lì in poi si salva lì. Funziona in SavDocuments, SavSpreadsheets, SavPresentations, SavBooks, SavWhiteboard, SavNotebooks, SavDiagrams, SavScores, SavForms, SavSchedules e SavSplits.

Se un’altra persona ha salvato lo stesso file nel frattempo, scegli tu cosa tenere: vedi [I file di SavDrive nelle app](help:savoffice/savdrive-files).

## File di altri formati: Excel, Word, PowerPoint…

Anche i file di altri programmi si aprono nell’app di SavOffice che li legge: [[icon:external-link|Apri in …]] c’è nel loro menu [[more]] e nella loro anteprima.

| File | Si apre in | Le modifiche tornano nel file come |
|---|---|---|
| .xlsx, .xlsm, .xls, .ods, .csv, .tsv | SavSpreadsheets | lo stesso formato (un .xlsm senza le sue macro) |
| .docx, .odt, .doc, .rtf | SavDocuments | lo stesso formato |
| .epub, .fb2 | SavBooks | lo stesso formato, scritto da SavBooks |
| .pptx, .ppt, .odp | SavPresentations | lo stesso formato |
| .pdf | SavPdfs | lo stesso formato |
| .ics | SavCalendar | lo stesso formato |
| .md, .txt | SavTasks | lo stesso formato |
| .drawio | SavDiagrams | lo stesso formato |
| .musicxml, .mxl | SavScores | lo stesso formato |

- **Si salva nel suo formato.** Un .xlsx resta un .xlsx: le modifiche tornano da sole nel file, come per i file di SavOffice, e non nasce nessun file dell’app (.savspr). Finché non cambi niente, il file resta com’era.
- **Il contenuto di prima resta tra le versioni** del file: la prima volta che l’app lo riscrive, il file com’era si trova in [[icon:file-clock|Versioni]].
- **Accanto al nome del file c’è il formato** (per esempio **.XLSX**): ricorda che non stai modificando un file di SavOffice ma uno di quel formato. Toccalo per vedere cosa quel formato non conserva: in un .xlsx, per esempio, grafici e immagini di SavSpreadsheets. Prima di usare una di quelle funzioni l’app te lo chiede: puoi annullare, usarla comunque (resta nell’app ma non arriva nel file) o convertire il documento.
- **Converti in …** crea nella stessa cartella un file dell’app (per esempio **Budget.savspr**) con tutte le sue funzioni: da quel momento il documento si salva lì, e il file originale resta com’è.
- **Calendari e liste.** Un .ics diventa un calendario di SavCalendar, un .md o un .txt una lista di SavTasks (per questi due **Apri in SavTasks** c’è solo nel menu [[more]]: un file di testo non è per forza una lista). Le modifiche tornano nel file: in SavCalendar poco dopo ogni modifica, in SavTasks mentre la lista è aperta. Nel pannello dell’evento o del compito un avviso dice cosa il file non conserva: in un .ics i colori e gli invitati, in un .md o .txt le note, la priorità e i promemoria. Un .ics aggiunto a un calendario che esisteva già viene solo importato, e il file resta com’è.
- **Un file con parti che l’app non legge** (per esempio un .xlsx con grafici, tabelle pivot o macro, un .pptx con tabelle o animazioni, un .ppt con grafici, animazioni o transizioni, un .doc di Word 97–2003, di cui non si legge la formattazione, un .ics con promemoria o invitati, un .drawio con più pagine, immagini o tabelle) non viene sovrascritto, perché le perderebbe. Il pulsante del formato lo dice e propone **Converti in …** oppure **Salva comunque in .…**.

## Ciò che conservano le app: la sezione App di SavOffice

In cima a Il mio drive, sotto **App di SavOffice**, c’è una cartella per ogni app di SavOffice che conserva qualcosa di tuo: i documenti di SavDocuments, i fogli di SavSpreadsheets e così via, con le loro cartelle dentro.

- Apri una cartella per sfogliarla; tocca un elemento per aprirlo nella sua app.
- Questi elementi sono conservati nella loro app: in SavDrive non si possono spostare, condividere, rinominare né eliminare. Il loro segno dice **Salvato nell’app**, e **Apri SavDocuments** (o l’app) apre l’app stessa.
- Anche la ricerca del drive li trova.

Le cartelle di **SavPhotos**, **SavPdfs**, **SavConverter** e **SavCompresser** sono diverse: sono vere cartelle del tuo drive, in cui quelle app tengono i loro file (SavConverter e SavCompresser, i risultati salvati in SavDrive). Stanno anche loro tra le app, con la loro icona, e il loro menu ha **Apri in…** l’app.
