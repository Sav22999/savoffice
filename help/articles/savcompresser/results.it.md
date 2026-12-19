---
title: Scaricare i risultati o salvarli in SavDrive
summary: Dove vanno i file ridotti, la cartella SavCompresser di SavDrive, l’anteprima, Apri in…, i nomi dei risultati e quando resta l’originale.
category: files
order: 10
keywords: scaricare, download, salvare, savdrive, cartella savcompresser, risultato, anteprima, apri in, nome del file, compresso, originale mantenuto, sostituire, prima e dopo
---

Quando un file è compresso, il risultato va dove hai scelto. Puoi sempre scaricarlo di nuovo, salvarlo in SavDrive o aprirlo nella sua app dalla sua riga: [[download]] e il suo [[more]].

## Dove vanno i risultati

Sopra l’elenco, **Dove vanno i risultati** ha tre scelte:

- **Scarica**: il risultato si scarica sul dispositivo, nella cartella dei download del browser;
- **SavDrive**: va nella cartella **SavCompresser** del tuo SavDrive, e lo ritrovi su ogni dispositivo;
- **Entrambi**: tutte e due le cose.

La scelta resta con il tuo account; la trovi anche in [[menu:Impostazioni > Compressione > Dove vanno i risultati]]. Senza account i risultati si scaricano soltanto ([Usare SavCompresser senza account](help:savcompresser/without-account)).

> [!tip]
> Con molti file da scaricare il browser può chiedere se consentire i download multipli: consentili per SavCompresser.

## Un file compresso

![Un file compresso](img:savcompresser/result-row "Una GIF con Originale mantenuto e, sotto, un PDF compresso con le due dimensioni, 86% in meno, Scarica e il suo ⋮ aperto")

La riga di un file finito mostra la dimensione prima e dopo, per esempio **24,6 MB → 3,1 MB**, di quanto si è ridotto (**87% in meno**) e quanto ci ha messo. Poi [[download]] lo scarica di nuovo, e [[more]] ha il resto:

- [[preview]]: per le immagini, l’originale e il risultato affiancati; per video e audio, il risultato da riprodurre. [[download]] è nella stessa finestra;
- [[icon:hard-drive|Salva in SavDrive]]: lo mette nella cartella SavCompresser; una volta lì diventa [[icon:folder-open|Mostra in SavDrive]], che apre SavDrive su quella cartella;
- [[icon:external-link|Apri in SavPdfs]] (o in un’altra app): lo apre nell’app di SavOffice che lo legge.

## Quando resta l’originale

Se il risultato non è più piccolo del file di almeno l’1%, SavCompresser tiene l’originale: la riga dice **Originale mantenuto**, con il motivo ([I livelli di qualità](help:savcompresser/levels)). Niente viene scaricato o salvato in SavDrive, perché quel file ce l’hai già. Per riprovare, scegli un livello più basso e premi [[compress]].

## La cartella SavCompresser

La prima volta SavCompresser crea la cartella **SavCompresser** in SavDrive. I file viaggiano nel pannello dei caricamenti, lo stesso di SavDrive, con il tempo che manca; alla fine un messaggio dice, per esempio, **3 salvati in SavDrive**.

Se nella cartella c’è già un file con lo stesso nome, una finestra chiede cosa fare prima di caricarlo:

- **Mantieni entrambi**: il nuovo riceve un numero, per esempio «relazione (2).pdf»;
- **Sostituisci**: il nuovo contenuto prende il posto del vecchio; nome, stella e link restano;
- **Saltali** (con un solo file **Non conservarlo in SavDrive**): resta fuori da SavDrive, e puoi comunque scaricarlo dall’elenco.

I risultati salvati contano nello spazio di SavOffice, uno solo per tutte le app ([Lo spazio di SavOffice](help:savoffice/storage-space)). Se è pieno leggi **Non c’è abbastanza spazio in SavDrive**.

## Aprire il risultato nella sua app

| Risultato | Si apre in |
|---|---|
| PDF | SavPdfs |
| DOCX, ODT | SavDocuments |
| EPUB | SavBooks |
| PPTX, ODP | SavPresentations |
| XLSX, ODS | SavSpreadsheets |

Se il risultato è in SavDrive, l’app apre quel file; altrimenti riceve una copia del risultato. Immagini, video e audio non hanno **Apri in…**: scaricali o conservali in SavDrive; un’immagine si guarda con [[preview]].

## I nomi dei risultati

- Il risultato ha il nome del file con l’aggiunta di **(compresso)**: `relazione.pdf` diventa `relazione (compresso).pdf`.
- Quando cambia il formato, cambia anche l’estensione: `intervista.wav` diventa `intervista (compresso).mp3`.
- Un file di cui è rimasto l’originale mantiene il suo nome.

Ciò che hai compresso resta anche nella [cronologia](help:savcompresser/history), con il link al file se l’hai salvato in SavDrive.
