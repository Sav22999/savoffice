---
title: Sincronizzare con iPhone e iPad
summary: Passo passo, aggiungi SavCalendar come account CalDAV nelle Impostazioni di iPhone e iPad.
category: devices
order: 30
keywords: iphone, ipad, ios, apple, caldav, sincronizzare, account, calendario iphone, account caldav
---

iPhone e iPad sanno sincronizzare i calendari con CalDAV da soli: non c’è niente da installare. I tuoi calendari di
SavCalendar compaiono nell’app **Calendario**, nei due sensi.

## Prima di iniziare

In SavCalendar apri [[menu:Impostazioni > Telefono e altre app]], premi **Nuova password per un dispositivo**, chiamala
per esempio *Il mio iPhone* e premi **Crea**. Tieni aperta la finestra: la password si vede una sola volta. Vedi
[Sincronizzare con telefono e computer](help:savcalendar/caldav-sync).

![La password del dispositivo](img:savcalendar/device-password "Tieni aperta questa finestra mentre configuri l’iPhone")

## Aggiungere l’account

1. Sull’iPhone apri **Impostazioni** > **Calendario** > **Account**. Nelle versioni recenti di iOS, **Calendario** è
   dentro **Impostazioni** > **App**.
2. Premi **Aggiungi account** > **Altro** > **Aggiungi account CalDAV**.
3. Compila:
   - **Server**: il **Server** delle impostazioni di SavCalendar **senza** `https://`, cioè
     `www.savoffice.eu/savcalendar/dav/`;
   - **Nome utente**: l’email del tuo account;
   - **Password**: la password del dispositivo;
   - **Descrizione**: per esempio *SavCalendar*.
4. Premi **Avanti**: l’iPhone controlla l’account.
5. Lascia acceso **Calendari** e premi **Salva**.

![L’account CalDAV su iPhone](img:savcalendar/ios-caldav "Impostazioni dell’iPhone: Aggiungi account CalDAV con il server, la tua email e la password del dispositivo")

Apri l’app **Calendario** e premi **Calendari** in basso: dopo poco trovi quelli di SavCalendar, nei loro colori. Spunta
quelli che vuoi vedere.

## I nuovi eventi

Perché gli eventi che crei sull’iPhone finiscano in SavCalendar, scegli un calendario di SavCalendar in **Impostazioni** >
**Calendario** > **Calendario predefinito**. Un evento salvato in iCloud o in un altro account non arriva a SavCalendar.

## Buono a sapersi

- L’iPhone chiede le novità al server ogni tanto. Se vuoi vederle prima, apri **Calendario**, premi **Calendari** e
  trascina l’elenco verso il basso per aggiornarlo. Quanto spesso controllare si sceglie in **Impostazioni** >
  **Calendario** > **Account** > **Scarica nuovi dati**.
- Gli avvisi impostati sull’iPhone restano con l’evento e arrivano anche agli altri dispositivi sincronizzati.
- I calendari condivisi con te in **Sola lettura** non si possono cambiare dall’iPhone.
- Le iscrizioni e ciò che arriva dalle altre app di SavOffice non si sincronizzano: per vederli sull’iPhone usa il link
  privato di [Mostrare SavCalendar in altri calendari](help:savcalendar/show-elsewhere).
- Sul **Mac** l’account si aggiunge allo stesso modo: vedi [Sincronizzare con un computer](help:savcalendar/sync-computer).

Se l’iPhone dice che non riesce a verificare l’account, vedi [Problemi e domande](help:savcalendar/troubleshooting).
