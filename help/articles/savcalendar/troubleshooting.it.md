---
title: Problemi e domande
summary: Cosa fare quando un dispositivo non sincronizza, un evento non si vede o non si può modificare, o compare un errore.
category: problems
order: 10
keywords: problemi, errore, non funziona, non sincronizza, password, caldav, evento sparito, sola lettura, lucchetto, fuso orario, iscrizione non si aggiorna, spazio pieno
---

## Il telefono o il programma non riesce a entrare

Controlla le tre cose di [[menu:Impostazioni > Telefono e altre app]]:

1. **La password è quella del dispositivo**, non quella del tuo account. Se entri con SavAccount, il tuo account non ha
   proprio una password da usare qui: ti serve comunque una password del dispositivo.
2. **Il nome utente è l’email** del tuo account, scritta per intero.
3. **Il server è scritto giusto**: `https://www.savoffice.eu/savcalendar/dav/`. Su iPhone, iPad e nell’app Calendario del
   Mac scrivilo **senza** `https://`.

La password si vede una sola volta: se non l’hai più, eliminala con [[delete]] e creane una nuova
([Sincronizzare con telefono e computer](help:savcalendar/caldav-sync)).

![Telefono e altre app nelle impostazioni](img:savcalendar/settings-devices "Il server, il nome utente e le password dei dispositivi")

### Cosa dice «Prova la connessione»

| Messaggio | Cosa significa |
|---|---|
| *Funziona: questo server risponde come CalDAV.* | il server va: ricontrolla quello che hai scritto nel dispositivo |
| *Il server non riceve la password…* | un problema del server, non tuo: scrivi all’assistenza ([Stato e assistenza](help:status-and-support)) |
| *Il server rifiuta i metodi di WebDAV…* | anche questo dipende dal server: scrivi all’assistenza |

## Il dispositivo sincronizza, ma manca qualcosa

- **Un calendario nuovo**: aggiornalo nell’elenco dei calendari del dispositivo (in DAVx⁵: l’elenco della scheda
  **CalDAV**) e spuntalo.
- **Le iscrizioni e ciò che arriva dalle altre app** (SavSchedules, SavTasks, compleanni…) non si sincronizzano: per
  vederli altrove usa [Mostrare SavCalendar in altri calendari](help:savcalendar/show-elsewhere).
- **Gli eventi creati sul telefono** finiscono nel calendario predefinito del telefono: sceglilo tra quelli di
  SavCalendar ([iPhone e iPad](help:savcalendar/sync-iphone-ipad)).
- **Gli allegati** aggiunti da un dispositivo non vengono conservati.
- **Su Android** permetti a DAVx⁵ di ignorare l’ottimizzazione della batteria, altrimenti smette di sincronizzare in
  background ([Android](help:savcalendar/sync-android)).

## «Al massimo 20 dispositivi»

Puoi avere fino a 20 password dei dispositivi. Elimina quelle che non usi più: accanto a ognuna vedi quando ha
sincronizzato l’ultima volta.

## Non vedo un evento

- **Il calendario è nascosto**: spuntalo in **I miei calendari** nel pannello laterale.
- **Il giorno è nascosto**: in [[icon:calendar-range|La tua settimana]] puoi nascondere dei giorni (per esempio il fine
  settimana) dalle viste settimana e mese. Le viste giorno e agenda li mostrano sempre.
- **Viene da un’altra app** di SavOffice: controlla che sia accesa in [[menu:Impostazioni > Con SavOffice]].
- **È in un calendario condiviso con te** ancora da accettare: accetta l’invito in **Condivisi con me**.
- Usa **Cerca eventi**, nella barra in alto (sul computer o sul tablet).

## Non posso modificare un evento

Un evento con [[icon:lock]] è in sola lettura qui. Aprilo: SavCalendar dice perché e dove cambiarlo. Succede con:

- gli eventi di un **calendario a cui sei iscritto** (si cambiano nel calendario da cui vengono);
- un calendario **condiviso con te in sola lettura**;
- le date di **SavSchedules**, le attività di **SavTasks**, le scadenze di **SavForms**, i compleanni di **SavContacts**
  e le newsletter di **SavNewsletters**: si cambiano nella loro app
  ([Cosa mettono le altre app nel tuo calendario](help:savcalendar/from-savoffice)).

Senza connessione non puoi modificare un evento che si ripete
([Telefono, app installata e offline](help:savcalendar/phone-offline)).

## Gli orari sono sbagliati di qualche ora

Controlla il **Fuso orario** in [[menu:Impostazioni > Calendario]]: gli orari si vedono in quel fuso. Un evento può
avere anche un suo fuso, scelto nell’editor ([Creare un evento](help:savcalendar/create-event)).

## Un calendario a cui sono iscritto non si aggiorna

SavCalendar lo rilegge ogni 3 ore circa. Per rileggerlo subito usa [[icon:refresh-cw|Aggiorna ora]] nel suo menu
[[more]]. Se dice che non riesce a raggiungerlo, il link è cambiato o il sito non risponde
([Iscriversi a un altro calendario](help:savcalendar/subscribe-calendar)).

## Google o Outlook mostrano i miei eventi in ritardo

Con il link privato, ogni calendario lo rilegge coi suoi tempi: Apple e Thunderbird circa ogni ora, Outlook ogni qualche
ora, Google fino a una volta al giorno. Non si può accelerare da SavCalendar. Per vedere le modifiche subito, sincronizza
con CalDAV ([Sincronizzare con telefono e computer](help:savcalendar/caldav-sync)).

## Gli avvisi non suonano

SavCalendar sul web non fa suonare gli avvisi. Sincronizza il calendario con il telefono o con il computer: gli avvisi
impostati lì restano con l’evento e suonano sui dispositivi.

## Messaggi di errore

| Messaggio | Cosa fare |
|---|---|
| **Nessuna connessione.** | controlla la rete; gli eventi semplici si possono creare e modificare anche offline |
| **La sessione è scaduta: ricarica la pagina.** | ricarica la pagina |
| **Accedi di nuovo.** | entra di nuovo con il tuo account |
| **Il tuo spazio di SavOffice è pieno…** | libera spazio in SavDrive: è uno solo per tutte le app |
| **Troppi inviti per oggi: riprova domani.** | c’è un limite di inviti al giorno; riprova il giorno dopo |
| **Questo invito è già stato accettato con un altro account.** | chiedi a chi l’ha mandato di condividere di nuovo il calendario |

Non hai trovato la risposta? Vedi [Stato e assistenza](help:status-and-support).
