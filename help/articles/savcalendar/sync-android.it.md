---
title: Sincronizzare con Android (DAVx⁵)
summary: Passo per passo, come vedere e modificare i calendari di SavCalendar nel calendario di un telefono Android con DAVx⁵.
category: devices
order: 20
keywords: Android, DAVx5, DAVx⁵, CalDAV, F-Droid, Google Play, telefono, sincronizzare, Samsung, app Google Calendar, Etar, Fossify
---

Android non ha un CalDAV suo: una piccola app gratuita, **DAVx⁵**, porta i calendari di SavCalendar nel calendario del
telefono, nei due sensi. DAVx⁵ è libera e open source. Su **F-Droid** è gratuita; c’è anche su **Google Play** (lì
può costare qualcosa).

## Prima di iniziare

In SavCalendar crea una password per questo telefono:
[[menu:Impostazioni > Telefono e altre app > Nuova password per un dispositivo]], dalle un nome (per esempio *Il mio
Android*), premi **Crea** e tieni aperta la finestra: la password si vede una sola volta. Vedi
[Sincronizzare con telefono e computer](help:savcalendar/caldav-sync).

![La password del dispositivo](img:savcalendar/device-password "Tieni aperta questa finestra mentre configuri il telefono")

## Configurare DAVx⁵

1. Installa DAVx⁵ da F-Droid o da Google Play e aprila. Quando lo chiede, permettile di leggere e modificare i calendari.
2. Premi **+** per aggiungere un account e scegli **Accedi con URL e nome utente**.
3. Compila:
   - **URL di base**: `https://www.savoffice.eu/savcalendar/dav/` (il **Server** delle impostazioni);
   - **Nome utente**: l’email del tuo account;
   - **Password**: la password del dispositivo.
4. Premi **Accedi**. Come nome dell’account lascia il tuo indirizzo email, poi crea l’account.
5. Nel nuovo account apri la scheda **CalDAV** e spunta i calendari che vuoi sul telefono.
6. Aspetta la prima sincronizzazione, oppure avviala dall’account.

![DAVx⁵: accesso con URL e nome utente](img:savcalendar/davx5-login "DAVx⁵ con il server, l’email e la password del dispositivo")

Ora apri l’app calendario del telefono (quella che c’era già, o una libera come Fossify Calendar o Etar): i calendari di
SavCalendar sono lì, con i loro colori. Se non li vedi, accendili nell’elenco dei calendari di quell’app.

## Da sapere

- Un evento che aggiungi o cambi sul telefono arriva in SavCalendar alla prossima sincronizzazione di DAVx⁵, e
  viceversa. Ogni quanto sincronizza si sceglie nelle impostazioni dell’account in DAVx⁵.
- Se DAVx⁵ chiede di essere esclusa dall’ottimizzazione della batteria, permettilo: altrimenti Android può fermarla
  mentre sincronizza in background.
- Un calendario che crei dopo in SavCalendar compare nella scheda **CalDAV** di DAVx⁵ dopo aver aggiornato l’elenco:
  spuntalo.
- I promemoria impostati sul telefono restano con l’evento e arrivano agli altri dispositivi sincronizzati.
- I calendari condivisi con te in sola lettura non si possono cambiare dal telefono.
- Le iscrizioni e gli elementi delle altre app di SavOffice non si sincronizzano.

Se DAVx⁵ non riesce ad accedere, vedi [Problemi e domande](help:savcalendar/troubleshooting).
