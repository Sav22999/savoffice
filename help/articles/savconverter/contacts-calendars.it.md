---
title: Contatti e calendari
summary: vCard, i file di SavContacts e i CSV di Google e Outlook; iCalendar, i file di SavCalendar e i CSV degli eventi, da un formato all’altro.
category: create
order: 84
keywords: contatti, rubrica, vcard, vcf, savcon, csv google, csv outlook, esportare contatti, importare contatti, calendario, ics, icalendar, savcal, eventi, csv eventi, google calendar
---

SavConverter legge e scrive contatti e calendari nel browser, come fanno SavContacts e SavCalendar: un file passato da qui si apre in quelle app, e in Google, Outlook o Apple, come se l’avessero fatto loro.

![Contatti e un calendario convertiti](img:savconverter/other-list "Un SRT diventato WebVTT, una vCard e un iCalendar diventati CSV, ognuno con i suoi pulsanti")

## I contatti

| Il file | Può diventare |
|---|---|
| vCard (`.vcf`), versioni 2.1, 3.0 e 4.0, un contatto o tanti | CSV, `.savcon` |
| SavContacts (`.savcon`) | vCard, CSV |
| Un CSV di contatti, come lo esportano Google o Outlook (anche in italiano) | vCard, `.savcon` (gruppo **Contatti** nel suo menu) |

1. Aggiungi il file e scegli il formato nel menu accanto.
2. Se serve, premi [[options]]:
   - **CSV per**: **Google** o **Outlook**, le colonne dell’app che aprirà il file;
   - **Versione vCard**: **vCard 3.0** si apre ovunque, **vCard 4.0** è più recente.
3. Premi [[convert]].

Restano nomi, aziende, email, telefoni, indirizzi, siti, compleanni, note e foto. Le categorie diventano gruppi, e i gruppi di nuovo categorie, come quando importi ed esporti in SavContacts. Quello che SavContacts non mostra resta nel file com’era.

Lo strumento **Contatti in CSV** mette una vCard nell’elenco già in CSV ([Usare gli strumenti](help:savconverter/tools)).

## I calendari

| Il file | Può diventare |
|---|---|
| iCalendar (`.ics`), da Google, Outlook, Apple, Thunderbird… | CSV, `.savcal` |
| SavCalendar (`.savcal`) | iCalendar, CSV |
| Un CSV di eventi, come lo esportano Google o Outlook | iCalendar, `.savcal` (gruppo **Calendari** nel suo menu) |

Restano titolo, luogo, descrizione, orari con il fuso orario, eventi di tutto il giorno e ripetizioni. Non restano gli avvisi e gli invitati di un `.ics`. Il CSV ha le colonne dell’esportazione di SavCalendar; le date di un CSV, che non dicono il fuso orario, sono nel fuso di questo dispositivo.

Lo strumento **Calendario in CSV** mette un `.ics` nell’elenco già in CSV.

## Aprire il risultato

Nel [[more]] del risultato, **Apri in SavContacts** o **Apri in SavCalendar** lo apre nella sua app ([SavConverter e le altre app](help:savconverter/other-apps)).

## Se non funziona

| Messaggio | Cosa fare |
|---|---|
| **In questo file non c’è nessun contatto.** | il file non contiene contatti: controlla di aver scelto il file giusto |
| **In questo file non c’è nessun evento.** | il file non contiene eventi |
| **Questo file è danneggiato o non si può leggere.** | il file non è di quel tipo; un CSV deve avere le colonne di Google o di Outlook |
| **Questo file è troppo grande per essere convertito qui.** | contatti e calendari possono arrivare a 20 MB |
