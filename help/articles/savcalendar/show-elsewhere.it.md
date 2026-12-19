---
title: Mostrare SavCalendar in altri calendari
summary: Un link privato che mostra i tuoi calendari in Google Calendar, Outlook, Calendario Apple o in qualsiasi calendario che legge i link .ics.
category: share
order: 30
keywords: feed, ics, iCal, webcal, iscrizione, link privato, Google Calendar, Outlook, Calendario Apple, esportare, pubblicare
---

Ogni tuo calendario può avere un **link privato** (un feed .ics). Google Calendar, Outlook, Calendario Apple, Thunderbird
e molti altri si iscrivono e lo rileggono da soli, così mostrano sempre i tuoi eventi. Lì sono in sola lettura: gli
eventi si cambiano in SavCalendar.

> [!tip]
> Per cambiare gli eventi anche dal telefono o dal computer (nei due sensi), usa invece CalDAV:
> [Sincronizzare con telefono e computer](help:savcalendar/caldav-sync).

## Creare il link

1. In fondo al pannello laterale premi [[icon:refresh-cw|Sincronizza con altri calendari]], scheda
   [[icon:rss|Mostra SavCalendar altrove]].
2. Scegli:
   - **Tutto insieme**: tutti i tuoi calendari, con le date scelte e i posti prenotati in SavSchedules;
   - **Un calendario alla volta**: premi **Crea il link** (o **Gestisci**) accanto a un calendario. La stessa finestra si
     apre dal menu [[more]] del calendario, [[icon:rss|Mostra in altri calendari]].
3. Premi **Crea il link**. Compare il link, come `https://www.savoffice.eu/savcalendar/feed/….ics`.

![Mostra SavCalendar altrove](img:savcalendar/sync-show-elsewhere "Il link privato, con i pulsanti per aggiungerlo")

## Aggiungerlo all’altro calendario

Sotto il link:

- [[copy-link]] lo copia;
- [[icon:calendar-plus|Aggiungi a questo dispositivo]] lo apre nell’app calendario di questo dispositivo (su iPhone, iPad
  o Mac: Calendario di Apple);
- [[icon:external-link|Google Calendar]] e [[icon:external-link|Outlook]] aprono quei calendari pronti ad aggiungerlo.

Oppure a mano (anche in **Come aggiungerlo** nella finestra):

**Google Calendar**
1. Apri calendar.google.com da computer.
2. Accanto ad «Altri calendari» premi + e scegli «Da URL».
3. Incolla il link e premi «Aggiungi calendario».

**Outlook**
1. Apri Outlook sul web (outlook.live.com o Microsoft 365).
2. Calendario → Aggiungi calendario → Sottoscrivi dal Web.
3. Incolla il link, dagli un nome e importalo.

**Apple**
- iPhone: Impostazioni → Calendario → Account → Aggiungi account → Altro → Aggiungi calendario sottoscritto.
- Mac: Calendario → Archivio → Nuova iscrizione calendario, poi incolla il link.

**Altri**: cerca «iscriviti», «aggiungi da URL» o «calendario Internet» e incolla il link (https:// o webcal://).

Ogni calendario rilegge il link coi suoi tempi: Apple e Thunderbird circa ogni ora, Outlook ogni qualche ora, Google fino
a una volta al giorno. Una modifica fatta in SavCalendar può quindi metterci un po’ a comparire lì.

## Tenerlo privato

Chi ha il link vede questi eventi. Se è finito in giro:

- [[icon:rotate-ccw|Nuovo link]]: il vecchio link smette subito di funzionare; i calendari che lo usano dovranno avere quello
  nuovo;
- [[icon:x|Smetti di mostrare]]: il link smette di funzionare e gli altri calendari non mostrano più questi eventi.

Un calendario col link acceso dice *mostrato altrove* nel pannello laterale.
