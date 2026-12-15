---
title: Iscriversi a un altro calendario
summary: Mostra qui un calendario che tieni in Google, Outlook, iCloud o altrove con un link .ics, sempre aggiornato.
category: share
order: 40
keywords: iscriversi, iscrizione, ics, iCal, webcal, Google Calendar, Outlook, iCloud, festività, calendario pubblico, importare da URL
---

Un’**iscrizione** mostra qui un calendario tenuto altrove (Google, Outlook, iCloud, una scuola, una squadra, le
festività…) a partire dal suo link .ics. SavCalendar lo rilegge ogni qualche ora, così resta aggiornato. I suoi eventi
qui sono in sola lettura: si cambiano nel calendario da cui vengono.

> [!note]
> Vuoi invece una copia da modificare? Importa un file: [Importare e scaricare calendari](help:savcalendar/import-export).

## Iscriversi

1. Premi [[icon:plus|Aggiungi un calendario]] accanto a **I miei calendari**, poi [[icon:rss|Iscriviti tramite link]].
   (Anche da [[icon:refresh-cw|Sincronizza con altri calendari]], scheda **Porta qui gli altri**, **Iscriviti**.)
2. Incolla il **Link del calendario**: l’indirizzo segreto o pubblico in formato iCal. Può iniziare con `https://`,
   `http://` o `webcal://`.
3. Se vuoi, scrivi un **Nome** e scegli il **Colore**.
4. Premi **Iscriviti**. SavCalendar dice quanti eventi ha trovato (*Iscritto: 120 eventi*).

![Iscriviti tramite link](img:savcalendar/subscribe-dialog "Iscriviti tramite link: il link, un nome e un colore")

Il calendario compare in **Iscrizioni** nel pannello laterale, con l’ora dell’ultimo aggiornamento.

## Dove trovo il link?

La finestra ha gli stessi passaggi in **Dove trovo il link?**

**Google**
1. Apri calendar.google.com da computer e vai nelle Impostazioni.
2. In «Impostazioni dei miei calendari» scegli il calendario.
3. In «Integra calendario» copia l’«Indirizzo segreto in formato iCal».

**Outlook**
1. Apri Outlook sul web → Impostazioni → Calendario → Calendari condivisi.
2. In «Pubblica un calendario» scegli il calendario e «Può visualizzare tutti i dettagli», poi Pubblica.
3. Copia il link ICS.

**Apple iCloud**
1. Nell’app Calendario del Mac o su icloud.com condividi il calendario come «Calendario pubblico».
2. Copia il link (inizia con webcal://).

**Altro**: cerca «esporta», «pubblica», «iCal» o «link ICS» nelle sue impostazioni, e incolla qui il link che finisce con
.ics o inizia con webcal://.

## Aggiornarla, cambiarla, toglierla

Premi [[more]] accanto all’iscrizione:

- [[icon:refresh-cw|Aggiorna ora]]: la rilegge subito (altrimenti viene riletta ogni 3 ore, quando apri il calendario);
- [[icon:pencil|Nome e colore]];
- [[icon:eye|Mostra solo questo]];
- [[icon:link|Copia il link della fonte]];
- [[download]] una copia (.savcal o .ics);
- [[icon:trash|Annulla iscrizione]]: sparisce da qui; il calendario da cui viene resta com’è.

## Quando qualcosa non va

L’iscrizione mostra il motivo in rosso sotto il suo nome:

| Messaggio | Cosa fare |
|---|---|
| *Non è un link a un calendario che possiamo leggere…* | usa un link `https://`, `http://` o `webcal://` di un sito pubblico |
| *Non è stato possibile raggiungere il calendario.* | controlla il link e riprova più tardi |
| *Il calendario chiede una password* | usa il suo link segreto o pubblico, non l’indirizzo normale |
| *Il link non esiste più* | probabilmente è stato cambiato: iscriviti a quello nuovo |
| *Il link non porta a un calendario .ics.* | copia il link iCal/ICS, non l’indirizzo della pagina web |
| *Il calendario è troppo grande (oltre 6 MB).* | non si può seguire; chiedine uno più piccolo |
| *Sei già iscritto a questo link.* | è già in **Iscrizioni** |
| *È un link di SavCalendar stesso* | quel calendario è già qui |

Le iscrizioni non si sincronizzano con il telefono tramite CalDAV (vedi [Sincronizzare con telefono e computer](help:savcalendar/caldav-sync)).
