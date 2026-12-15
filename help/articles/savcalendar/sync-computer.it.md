---
title: Sincronizzare con un computer
summary: Passo passo, aggiungi SavCalendar come calendario CalDAV in Thunderbird (Windows, Mac, Linux) e nell’app Calendario del Mac.
category: devices
order: 40
keywords: thunderbird, mac, macos, calendario mac, computer, windows, linux, caldav, calendario di rete, sincronizzare, outlook
---

Sul computer puoi avere i tuoi calendari di SavCalendar dentro **Thunderbird**, che funziona su Windows, Mac e Linux,
oppure nell’app **Calendario** del Mac. Le modifiche viaggiano nei due sensi.

Prima di iniziare, in SavCalendar apri [[menu:Impostazioni > Telefono e altre app]] e crea una password per questo
computer con **Nuova password per un dispositivo** (vedi
[Sincronizzare con telefono e computer](help:savcalendar/caldav-sync)). Si vede una sola volta: tienila aperta.

## Thunderbird

1. In Thunderbird apri **Calendario**.
2. Premi **Nuovo calendario** e scegli **Sulla rete**, poi **Avanti**.
3. Compila:
   - **Nome utente**: l’email del tuo account;
   - **Indirizzo**: il **Server** delle impostazioni di SavCalendar, cioè `https://www.savoffice.eu/savcalendar/dav/`.
4. Premi **Trova calendari**. Quando Thunderbird chiede la password, scrivi la password del dispositivo (puoi fargliela
   ricordare).
5. Nell’elenco dei calendari trovati spunta quelli che vuoi e premi **Iscriviti**.

![Il calendario di rete in Thunderbird](img:savcalendar/thunderbird-caldav "Thunderbird: Nuovo calendario > Sulla rete, con la tua email e il server")

I calendari compaiono a sinistra nella vista **Calendario** di Thunderbird, nei loro colori.

## L’app Calendario del Mac

1. Apri **Calendario** e, nel menu in alto, scegli **Calendario** > **Aggiungi account…**.
2. Scegli **Altro account CalDAV…** e premi **Continua**.
3. Come tipo di account scegli **Manuale**.
4. Compila:
   - **Nome utente**: l’email del tuo account;
   - **Password**: la password del dispositivo;
   - **Indirizzo server**: il **Server** delle impostazioni di SavCalendar **senza** `https://`, cioè
     `www.savoffice.eu/savcalendar/dav/`.
5. Premi **Accedi**.

I calendari compaiono nella colonna di sinistra di **Calendario**, sotto il nuovo account. Se usi anche iCloud, scegli
quale calendario riceve i nuovi eventi in **Calendario** > **Impostazioni** > **Generali** > **Calendario predefinito**.

## Altri programmi

Ogni programma che conosce CalDAV funziona allo stesso modo: il server, la tua email come nome utente e una password del
dispositivo fatta apposta.

Outlook e l’app Calendario di Windows non usano CalDAV: lì puoi **vedere** i tuoi eventi con il link privato di
[Mostrare SavCalendar in altri calendari](help:savcalendar/show-elsewhere), in sola lettura.

> [!note]
> Come per i telefoni, si sincronizzano i tuoi calendari e quelli condivisi con te; le iscrizioni e gli elementi delle
> altre app di SavOffice restano in SavCalendar.

Se il programma non riesce a collegarsi, vedi [Problemi e domande](help:savcalendar/troubleshooting).
