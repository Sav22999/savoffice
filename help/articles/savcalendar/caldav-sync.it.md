---
title: Sincronizzare con telefono e computer
summary: Tieni i tuoi calendari in sincronia nei due sensi con il calendario del telefono, del Mac o con Thunderbird (CalDAV).
category: devices
order: 10
keywords: CalDAV, sincronizzare, sincronizzazione, telefono, Android, iPhone, iPad, Mac, Thunderbird, DAVx5, due sensi, password del dispositivo, password per app, indirizzo del server
---

Il telefono, il computer e Thunderbird possono tenere i tuoi calendari in sincronia con SavCalendar nei due sensi: un
evento aggiunto o cambiato da una parte compare dall’altra. Funziona con **CalDAV**, lo standard che usano telefoni e
programmi di posta.

Ti servono tre cose, tutte in [[menu:Impostazioni > Telefono e altre app]]:

| Cosa | Dove la trovi |
|---|---|
| **Server** | l’indirizzo da scrivere nell’app che sincronizza: `https://www.savoffice.eu/savcalendar/dav/` (copialo con [[copy]]) |
| **Nome utente** | l’email del tuo account |
| **Password** | una **password per il dispositivo**, fatta apposta: mai la password del tuo account |

![Telefono e altre app nelle impostazioni](img:savcalendar/settings-devices "Impostazioni > Telefono e altre app: server, nome utente e password dei dispositivi")

> [!tip]
> Dal calendario: [[icon:refresh-cw|Sincronizza con altri calendari]], scheda [[icon:smartphone|Telefono e computer]],
> **Configura un dispositivo**: apre la stessa pagina.

## Creare una password per il dispositivo

1. Apri [Impostazioni > Telefono e altre app](app:savcalendar#/settings/devices).
2. Premi [[icon:plus|Nuova password per un dispositivo]].
3. Dalle il nome del dispositivo (per esempio *Il mio iPhone*), per riconoscerla dopo, e premi **Crea**.
4. Compare la password (quattro gruppi di lettere e numeri, come `abcd-ef23-…`). **Scrivila ora nel dispositivo: si vede
   solo questa volta.** [[copy]] la copia.
5. Se vuoi, premi [[icon:refresh-cw|Prova la connessione]]: *Funziona: questo server risponde come CalDAV.*
6. Premi **Fatto**.

![La password del dispositivo](img:savcalendar/device-password "La password si vede una sola volta, con il server e il nome utente")

Poi configura il dispositivo:

- Android: [Sincronizzare con Android (DAVx⁵)](help:savcalendar/sync-android)
- iPhone e iPad: [Sincronizzare con iPhone e iPad](help:savcalendar/sync-iphone-ipad)
- Mac e Thunderbird: [Sincronizzare con un computer](help:savcalendar/sync-computer)

## Cosa si sincronizza

- **I tuoi calendari**: nei due sensi. Eventi, ripetizioni con le loro eccezioni, invitati.
- **I calendari condivisi con te**: col nome *Nome (Proprietario)*. Nei due sensi con permesso di **Scrittura**; con
  **Sola lettura** o **Commento** il dispositivo non può cambiarli (i [commenti](help:savcalendar/comments) restano nell’app).
- **Non si sincronizzano**: le iscrizioni e ciò che arriva dalle altre app di SavOffice (SavSchedules, SavTasks…).
  Restano qui; il link privato di [[icon:refresh-cw|Sincronizza con altri calendari]] può mostrarli altrove
  ([Mostrare SavCalendar in altri calendari](help:savcalendar/show-elsewhere)).
- **I nuovi calendari** si creano in SavCalendar, non sul dispositivo. Un dispositivo può rinominare un calendario e
  cambiarne il colore, ma non crearne o eliminarne uno.
- **I promemoria** (avvisi) impostati su un dispositivo restano con l’evento, così arrivano anche agli altri dispositivi
  sincronizzati. SavCalendar sul web non li fa suonare.
- **Gli invitati** aggiunti da un dispositivo diventano invitati dell’evento e ricevono l’invito per email, come quando
  li aggiungi qui ([Invitare persone a un evento](help:savcalendar/invite-guests)).
- Gli allegati aggiunti da un dispositivo non vengono conservati.

## Le password dei dispositivi

In **Password dei dispositivi** ogni dispositivo mostra quando ha sincronizzato l’ultima volta (*Ultima sincronizzazione
5 minuti fa*) o *Non ancora usata*. Hai perso un telefono, o non usi più un’app? Premi [[delete]] accanto: quel
dispositivo smette di sincronizzare (gli eventi che ha già restano lì). Puoi averne fino a 20.

Se non funziona, vedi [Problemi e domande](help:savcalendar/troubleshooting).
