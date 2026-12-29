---
title: Aprire file di Excel, LibreOffice e CSV
summary: Aprire un file .xlsx, .xls, .ods, .csv o .savspr come nuovo foglio di calcolo, o aggiungerne i fogli a quello aperto; cosa resta del file.
category: files
order: 10
keywords: apri, importa, Excel, xlsx, xls, xlsm, LibreOffice, ods, CSV, TSV, txt, savspr, Google Fogli, carica file
---

## Aprire un file come nuovo foglio di calcolo

1. Nella home premi [[open-file]]. Puoi anche trascinare il file dal dispositivo e rilasciarlo in qualsiasi punto della home.
2. Scegli il file dal dispositivo: **.xlsx**, **.xlsm**, **.xls** (Excel), **.ods** (LibreOffice, Collabora), **.csv**, **.tsv**, **.txt**, o **.savspr** (scaricato da SavSpreadsheets).
3. Si apre come un nuovo foglio di calcolo, con il nome del file. Il file originale non cambia.

![Un file trascinato sulla home](img:savspreadsheets/drop-file "Rilascia il file per aprirlo, con i tipi di file che SavSpreadsheets apre")

Puoi anche trascinare un file sulla griglia di un foglio di calcolo aperto: diventa un nuovo foglio di calcolo. Un file aperto da SavDrive si apre qui allo stesso modo, e con l’[app installata](help:savoffice/install-app) puoi aprire i fogli di calcolo dai file del dispositivo.

Un file di un altro programma (.xlsx, .ods, .csv…) aperto da SavDrive resta nel suo formato, e le tue modifiche ci tornano dentro. Il formato compare dopo il nome (**.XLSX**): premilo per vedere cosa non tiene, o per **Converti in SavSpreadsheets** ([File di altri formati](help:savdrive/savoffice-files)).

Il file viene letto nel tuo browser; il limite è 60 MB.

## Aggiungere i fogli di un file a quello aperto

[[menu:⋮ > Aggiungi fogli da un file]]: scegli un file, e i suoi fogli arrivano in fondo, dopo gli altri. Un foglio con un nome già usato prende un nome nuovo.

## Cosa resta del file

| File | Cosa si legge |
|---|---|
| Excel .xlsx, .xlsm | valori, formule e i loro risultati, formati dei numeri, caratteri, colori, sfondi, bordi, allineamento, larghezze e altezze, righe e colonne nascoste, celle unite, righe e colonne bloccate, colori delle schede, griglia, filtri, menu a tendina, la formattazione condizionale più semplice |
| Excel 97–2003 .xls | valori, formule, formati dei numeri, caratteri, sfondi, bordi, allineamento, celle unite, larghezze e altezze, righe e colonne bloccate, fogli nascosti |
| OpenDocument .ods | valori, formule, i formati dei numeri più comuni, grassetto, corsivo, colori, sfondi, bordi, allineamento, larghezze e altezze, righe e colonne nascoste, celle unite |
| CSV, TSV, testo | i valori: il separatore (virgola, punto e virgola, tabulazione, barra verticale) viene riconosciuto da solo |
| .savspr | tutto, anche i grafici |

Grafici e immagini dei file di Excel e LibreOffice non vengono letti.

> [!note]
> In un CSV separato da punto e virgola, i numeri con la virgola (`12,50`) si leggono come numeri. Un testo che inizia con `=` resta testo.

## Se non si apre

- **Questo file non si può leggere: non è un foglio di calcolo, oppure è rovinato.**: prova a salvarlo di nuovo dal programma che l’ha creato, come .xlsx.
- **Il file è troppo grande.**: dividilo, o salvalo come CSV.
- **Questo file è stato creato con una versione più recente di SavSpreadsheets.**: ricarica la pagina per avere l’ultima versione.
