---
title: Sincronizzare i contatti con telefono e computer
summary: Collegare telefono, tablet, Mac o Thunderbird a SavContacts con CardDAV, con una password per ogni dispositivo.
category: devices
order: 10
keywords: sincronizzare, sincronizzazione, carddav, telefono, android, iphone, thunderbird, mac, password del dispositivo, sync
---

Il telefono, il computer e Thunderbird possono tenere i contatti in sincronia con SavContacts: una modifica da una parte compare dall’altra. SavContacts usa **CardDAV**, il sistema aperto che iPhone, iPad, Mac, Android (con DAVx⁵) e Thunderbird conoscono già.

## Cosa ti serve

Tutto è in [[menu:Impostazioni > Telefono e altre app]] ([apri](app:savcontacts#/settings/devices)):

- **Server**: l’indirizzo da scrivere nell’app che sincronizza. Su savoffice.eu è `https://www.savoffice.eu/savcontacts/dav/`. Premi [[copy]] per copiarlo.
- **Nome utente**: l’email del tuo account.
- **Password dei dispositivi**: una per ogni dispositivo, creata qui. **Mai la password del tuo account**: chi entra con SavAccount non ce l’ha nemmeno.

![Le impostazioni Telefono e altre app](img:savcontacts/settings-devices "Server, nome utente e le password dei dispositivi")

## Creare la password di un dispositivo

1. Apri [[menu:Impostazioni > Telefono e altre app]].
2. Premi [[icon:plus|Nuova password per un dispositivo]].
3. In **Dispositivo** scrivi un nome per riconoscerla dopo (per esempio *Il mio iPhone*) e premi [[create]].
4. Compare **La password del dispositivo**: scrivila subito nel dispositivo, o premi [[copy]]. **Si vede solo questa volta.**
5. Se vuoi, premi [[icon:refresh-cw|Prova la connessione]]: deve dire **Funziona: questo server risponde come CardDAV.**
6. Premi **Fatto**.

![La password del dispositivo](img:savcontacts/device-password "La password, mostrata una volta sola, con server, nome utente e Prova la connessione")

La password è fatta di quattro gruppi di lettere e numeri separati da trattini. Maiuscole e spazi non contano, i trattini sì.

## Poi, sul dispositivo

- [Android (con DAVx⁵)](help:savcontacts/sync-android)
- [iPhone e iPad](help:savcontacts/sync-iphone)
- [Thunderbird e Mac](help:savcontacts/sync-computer)

## Cosa viene sincronizzato

- Nomi, soprannome, azienda e ruolo, email, telefoni, indirizzi, siti, compleanno, note e foto, nei due sensi.
- I gruppi viaggiano come **categorie** del contatto. Se un telefono non le conosce e le toglie, il contatto in SavContacts tiene i suoi gruppi; lo stesso vale per i preferiti.
- I campi in più che un telefono salva e SavContacts non mostra vengono tenuti e rimandati indietro.
- Un contatto eliminato sul dispositivo va nel [Cestino](help:savcontacts/trash) di SavContacts (30 giorni); uno nel Cestino sparisce dai dispositivi.
- SavContacts aperto nel browser mostra da solo le modifiche arrivate dagli altri dispositivi, entro mezzo minuto.

Sul dispositivo compare **una sola rubrica**, chiamata **SavContacts**, con tutti i tuoi contatti.

## Staccare un dispositivo

In [[menu:Impostazioni > Telefono e altre app]] ogni password mostra **Ultima sincronizzazione** (o **Non ancora usata**). Premi [[delete]] accanto a quella del dispositivo e conferma: quel dispositivo smette di sincronizzare; i contatti che ha già restano lì.

Fallo subito se perdi un telefono: il resto dei tuoi dispositivi continua a funzionare.

> [!note]
> Puoi avere al massimo 20 password di dispositivi. Se la sincronizzazione non parte, vedi [Problemi e domande](help:savcontacts/troubleshooting).
