---
title: Scaricare i risultati o salvarli in SavDrive
summary: Dove vanno i file convertiti, la cartella SavConverter di SavDrive, l’anteprima, Apri in… e i nomi dei risultati.
category: files
order: 10
keywords: scaricare, download, salvare, savdrive, cartella savconverter, risultato, anteprima, apri in, zip, nome del file, sostituire
---

Quando una conversione finisce, il risultato va dove hai scelto. Puoi sempre scaricarlo di nuovo, salvarlo in SavDrive o aprirlo nella sua app dalla sua riga: [[download]] e il suo [[more]].

## Dove vanno i risultati

Sopra l’elenco, **Dove vanno i risultati** ha tre scelte:

- **Scarica**: il risultato si scarica sul dispositivo, nella cartella dei download del browser;
- **SavDrive**: va nella cartella **SavConverter** del tuo SavDrive, e lo ritrovi su ogni dispositivo;
- **Entrambi**: tutte e due le cose.

La scelta resta con il tuo account; la trovi anche in [[menu:Impostazioni > Conversioni]]. Senza account i risultati si scaricano soltanto ([Usare SavConverter senza account](help:savconverter/without-account)).

> [!tip]
> Con molti file da scaricare il browser può chiedere se consentire i download multipli: consentili per SavConverter. Se il browser chiede dove salvare ogni file, i risultati arrivano uno alla volta: il successivo solo dopo la tua risposta.

## I pulsanti di un file convertito

![Un file convertito](img:savconverter/result-row "Un file convertito con dimensione e tempo, Scarica e il suo ⋮ aperto con Salva in SavDrive e Apri in SavDocuments")

Accanto al risultato leggi la sua dimensione e quanto è durata la conversione. Poi [[download]] lo scarica di nuovo, e [[more]] ha il resto:

- [[preview]]: guardi un’immagine, un video o un audio prima di tenerlo, con [[download]] nella stessa finestra;
- [[icon:hard-drive|Salva in SavDrive]]: lo mette nella cartella SavConverter; una volta lì diventa [[icon:folder-open|Mostra in SavDrive]], che apre SavDrive su quella cartella;
- [[icon:external-link|Apri in SavDocuments]] (o in un’altra app): lo apre nell’app di SavOffice che lo legge.

## La cartella SavConverter

La prima volta SavConverter crea la cartella **SavConverter** in SavDrive. I file viaggiano nel pannello dei caricamenti, lo stesso di SavDrive, che dice da quanto è in corso e il tempo che manca (per esempio «In corso da 3 min · ancora circa 2 min»); alla fine un messaggio dice, per esempio, **3 salvati in SavDrive**.

Se nella cartella c’è già un file con lo stesso nome, una finestra chiede cosa fare prima di caricarlo:

- **Mantieni entrambi**: il nuovo riceve un numero, per esempio «relazione (2).pdf»;
- **Sostituisci**: il nuovo contenuto prende il posto del vecchio; nome, stella e link restano;
- **Saltali** (con un solo file **Non conservarlo in SavDrive**): resta fuori da SavDrive, e puoi comunque scaricarlo dall’elenco.

I risultati salvati contano nello spazio di SavOffice, uno solo per tutte le app ([Lo spazio di SavOffice](help:savoffice/storage-space)). Se è pieno leggi **Non c’è abbastanza spazio in SavDrive**.

## Aprire il risultato nella sua app

| Risultato | Si apre in |
|---|---|
| PDF | SavPdfs |
| DOCX, DOC, ODT, Markdown, HTML, TXT, `.savdoc` | SavDocuments |
| EPUB, `.savboo` | SavBooks |
| PPTX, ODP, `.savpre` | SavPresentations |
| XLSX, XLS, ODS, CSV, TSV, `.savspr` | SavSpreadsheets |
| `.savnot`, `.savwhi`, `.savdia`, `.savtas` | SavNotebooks, SavWhiteboard, SavDiagrams, SavTasks |
| vCard, `.savcon` · iCalendar, `.savcal` | SavContacts · SavCalendar |
| `.savsco`, MusicXML | SavScores |

Se il risultato è in SavDrive, l’app apre quel file; altrimenti riceve una copia del risultato.

## I nomi dei risultati

- Il risultato ha il nome del file con la nuova estensione: `relazione.docx` diventa `relazione.pdf`.
- Un **PDF con testo ricercabile** aggiunge **(OCR)** al nome.
- Più immagini unite prendono il nome della prima: **vacanze e altri 4.pdf**.
- Quando un file dà molte immagini (le pagine di un PDF, i fotogrammi di un video) arrivano in uno ZIP; la riga dice quanti file contiene.

Ciò che hai convertito resta anche nella [cronologia](help:savconverter/history), con il link al file se l’hai salvato in SavDrive.
