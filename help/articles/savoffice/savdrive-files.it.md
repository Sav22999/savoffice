---
title: I file di SavDrive nelle app
summary: Apri un file di SavDrive nella sua app, lavora su un documento che si salva da solo nel drive, salvane una copia in SavDrive e passa un PDF a SavPdfs.
category: features
order: 20
keywords: savdrive, salva in savdrive, cloud, collegato, salvataggio automatico, apri da savdrive, pdf, savpdfs, savconverter, convertire, savcompresser, comprimere, conflitto, cambiato nel frattempo, mantieni entrambi, savchats, csv, savspreadsheets
---

SavDrive tiene i tuoi file, e le altre app ci lavorano sopra direttamente: non serve scaricare e ricaricare niente.

## Aprire un file di SavDrive

In SavDrive premi due volte un file (o scegli [[open]] nel suo menu): un `.docx` si apre in SavDocuments, un `.xlsx` in SavSpreadsheets, un PDF in SavPdfs, e così via. Il documento è **collegato** al file di SavDrive.

## Un documento collegato

Accanto alla [griglia delle app](help:savoffice/apps-grid) compare il pulsante [[icon:cloud|Collegato a SavDrive (si salva da solo)]], con il nome del file. Le modifiche tornano da sole nel file di SavDrive:

- ogni 30 secondi mentre lavori, solo se qualcosa è cambiato;
- quando lasci la scheda o la finestra;
- quando chiudi il documento.

Premi il pulsante per salvare subito. Riaprendo lo stesso file da SavDrive ritrovi lo stesso documento, a meno che il file non sia cambiato nel frattempo in SavDrive.

![Il pulsante di SavDrive](img:savoffice/drive-linked "Il pulsante Collegato a SavDrive accanto alla griglia delle app")

Se il file è di un altro programma (un `.xlsx`, un `.docx`, un `.ics`…), il suo formato compare dopo il nome, per esempio **.XLSX**: le modifiche tornano nel file in quel formato. Premilo per vedere cosa quel formato non tiene, o per convertire il file ([File di altri formati](help:savdrive/savoffice-files)).

## Se il file è cambiato nel frattempo

Quando un’altra persona, o tu da un altro dispositivo, ha salvato lo stesso file mentre lo modificavi, non viene sovrascritto nulla. La finestra **Il file è cambiato nel frattempo** chiede cosa fare delle tue modifiche:

- **Mantieni entrambi**: la nuova versione resta com’è; la tua viene salvata come copia accanto;
- **Sostituisci con la mia**: la tua versione prende il suo posto. Con l’interruttore acceso, quello che il file aveva resta tra le sue [versioni](help:savdrive/versions);
- **Scarta la mia**: il file resta com’è ora.

Premi **Continua**, oppure **Decidi dopo** per lasciare tutto com’è per ora.

## Salvare una copia in SavDrive

Un documento che non viene da SavDrive (aperto dal dispositivo, per esempio) si salva così:

1. Apri il menu [[more]] dell’editor, oppure premi [[key:Mod+J]].
2. Scegli **Salva una copia in SavDrive**.

Il file va in **Il mio drive**; l’app dice **Salvato in SavDrive** e da lì in poi le modifiche ci tornano da sole. Se lo spazio non basta, l’app dice **Non c’è abbastanza spazio in SavDrive** ([Lo spazio di SavOffice](help:savoffice/storage-space)).

## Convertire un file di SavDrive

Nel menu di un file di SavDrive, o di più file scelti, [[convert-savconverter]] apre SavConverter con quei file: diventano un altro formato (un DOCX in PDF, una foto HEIC in JPG, un video in GIF…) e i risultati possono tornare in SavDrive, nella cartella **SavConverter** ([SavConverter e le altre app](help:savconverter/other-apps)).

## Comprimere un file di SavDrive

Negli stessi menu, [[compress-savcompresser]] apre SavCompresser con quei file: diventano più leggeri con la qualità che scegli (un PDF scansionato, le foto di un viaggio, un video del telefono…) e i risultati possono tornare in SavDrive, nella cartella **SavCompresser**. Gli originali restano come sono ([SavCompresser e le altre app](help:savcompresser/other-apps)).

## Un PDF in SavPdfs

Quando un’app fa un PDF (**Esporta come PDF**, **Salva come PDF**), dopo il download compare **PDF pronto. Aprilo in SavPdfs per leggerlo, firmarlo o modificarne le pagine.** con **Apri in SavPdfs**.

## Una tabella in SavSpreadsheets

Quando un’app scarica un CSV (le risposte di un modulo, le spese di un gruppo, le attività di una lista…), un messaggio propone **Apri in SavSpreadsheets**: il file si apre lì come nuovo foglio di calcolo.

## Mandare un file in una chat

**Invia in SavChats** apre SavChats, dove scegli la chat; il file viene cifrato sul tuo dispositivo prima di partire. Lo trovi:

- nel menu dei file di SavDrive e delle foto e dei video di SavPhotos (fino a 30 insieme, fino a 100 MB ciascuno);
- nel menu [[more]] di un PDF in SavPdfs;
- nella [ricerca delle azioni](help:savoffice/command-search) ([[key:Mod+J]]) degli editor, per il documento aperto.

> [!note]
> Le app i cui documenti stanno sempre in SavDrive (come SavPdfs) lo dicono da sole sotto il nome, e non hanno il pulsante.
