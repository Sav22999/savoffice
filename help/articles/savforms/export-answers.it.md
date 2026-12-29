---
title: Scaricare le risposte
summary: Scarica le risposte in CSV per un foglio di calcolo, o come file .savfor insieme al modulo.
category: files
order: 10
keywords: CSV, Excel, foglio di calcolo, esporta, scarica risposte, risultati, SavSpreadsheets, copia di sicurezza
---

Le risposte possono uscire da SavForms quando vuoi, dalla scheda [[icon:chart-column|Risposte]].

## CSV, per i fogli di calcolo

1. Apri il modulo → [[icon:chart-column|Risposte]].
2. Premi [[download]] tra gli strumenti → **Tabella (.csv)**.

![Gli strumenti delle risposte](img:savforms/answers-tools "La scheda Risposte: i numeri in alto e, tra gli strumenti, Scarica")

Il file ha il nome del modulo e si apre in SavSpreadsheets, Excel, LibreOffice e altri (UTF-8, quindi gli accenti
restano):

- una riga per ogni risposta, dalla prima;
- la prima colonna è il momento della risposta (**Data e ora**), sull’orologio del modulo;
- **Nome** ed **Email** quando il modulo li raccoglie, **Punteggio** in un quiz;
- poi una colonna per ogni domanda; una griglia ha una colonna per ogni riga («Domanda [Riga]»); più scelte sono
  separate da `;` o `,`.

Dopo il download un messaggio propone **Apri in SavSpreadsheets**: le risposte si aprono lì come nuovo foglio di calcolo.

> [!note]
> Una cella che inizia come una formula (`=`, `+`, `-`, `@`) viene scritta come testo, così il foglio di calcolo non
> la esegue.

## .savfor, con il modulo

[[download]] → **Modulo e risposte (.savfor)** tra gli stessi strumenti scarica tutto il modulo **con le sue risposte**: puoi riaprirlo in
SavForms più tardi, o in un altro account ([File .savfor](help:savforms/savfor-files)).

Per tutto il tuo account in una volta, vedi [[download-data]] in
[I tuoi dati e la privacy](help:savforms/data-and-privacy).
