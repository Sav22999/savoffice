---
title: I tuoi dati in SavTasks
summary: Cosa conserva SavTasks, come scaricare tutto in un file, fare una copia di sicurezza, riaprire una lista ed eliminare l’account.
category: account
order: 10
keywords: dati, scaricare i miei dati, backup, copia di sicurezza, esportare tutto, json, privacy, eliminare account, cancellare
---

Le tue liste e attività sono salvate nel tuo account, sul server di SavOffice: le ritrovi uguali su ogni dispositivo in
cui entri. Tutto ciò che riguarda i tuoi dati è in [[menu:Impostazioni > I tuoi dati]].

![I tuoi dati nelle impostazioni](img:savtasks/settings-data "Impostazioni › I tuoi dati")

## Cosa conserva SavTasks

- **Le liste**: nome, colore, icona, tipo (lista, bacheca, tabella, matrice, Gantt, abitudini), colonne, ordine, anche
  quelle archiviate.
- **Le attività**: titolo, note, sottoattività, etichette, date, ripetizione, promemoria, priorità, colonna, anche quelle
  fatte, e i giorni segnati delle abitudini.
- **Il tempo registrato**: le voci di tempo, con la loro lista e attività.
- **Le tue impostazioni**: fuso orario, vista all’apertura, promemoria, aspetto…

Gli eventi di SavCalendar e i sondaggi di SavSchedules legati alle attività restano nelle loro app.

## Scaricare tutto

1. Apri [[menu:Impostazioni > I tuoi dati]].
2. Premi [[download-data]].
3. Arriva il file `savtasks-data.json`: il tuo account (nome, email, data di creazione), le impostazioni, ogni lista con
   tutte le sue attività e il tempo registrato.

È un file JSON, leggibile da un programma o da chi sa programmare. Calendari e sondaggi si scaricano dalle loro app
([Scaricare i tuoi dati](help:savoffice/download-data)).

## Una copia di sicurezza da riaprire

Il file JSON serve a tenere i tuoi dati; per una copia che SavTasks sa **riaprire**, scarica le liste una per una come
`.savtas`: [[more]] della lista › **Scarica (.savtas)**. Con [[open-file]] (anche da
[[menu:Impostazioni > I tuoi dati > Apri un file]]) un `.savtas` torna una nuova lista, esattamente com’era. Vedi
[Importare ed esportare liste](help:savtasks/import-export).

> [!warning]
> Una lista spostata nel cestino resta lì 30 giorni con le sue attività, poi se ne va per sempre; lì **Elimina per sempre**
> la cancella subito. Se pensi che ti servirà ancora, **archiviala** invece, o scaricala prima ([Organizzare le liste](help:savtasks/manage-lists)).

## Sul dispositivo

Per lavorare senza connessione, SavTasks tiene nel browser le ultime liste che hai aperto e le modifiche che aspettano di
partire. Tutto viene cancellato quando premi [[sign-out]] ([Usare SavTasks sul telefono e offline](help:savtasks/phone-and-offline)).

## Eliminare l’account

[[delete-account]], in fondo alla sezione, elimina il tuo account di SavOffice in **tutte** le app, per sempre, con tutto
quello che contiene, anche per le persone con cui hai condiviso qualcosa. Se hai una password, te la chiede per
confermare. Prima scarica quello che vuoi tenere. Vedi [Eliminare l’account](help:savoffice/delete-account).

Per come SavOffice protegge i tuoi dati vedi [Privacy e sicurezza](help:savoffice/privacy-security).
