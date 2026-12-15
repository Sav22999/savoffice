---
title: Sincronizzare i contatti su iPhone e iPad
summary: Passo per passo, aggiungere SavContacts come account CardDAV nelle Impostazioni di iPhone e iPad.
category: devices
order: 30
keywords: iphone, ipad, ios, apple, carddav, sincronizzare, account, contatti iphone
---

iPhone e iPad sanno sincronizzare i contatti con CardDAV da soli: non serve installare niente.

## Prima di cominciare

In SavContacts apri [[menu:Impostazioni > Telefono e altre app]] e crea una password per questo dispositivo (vedi [Sincronizzare i contatti con telefono e computer](help:savcontacts/sync-setup)). Tienila a portata di mano: si vede una volta sola.

## Aggiungere l’account

1. Sull’iPhone apri **Impostazioni** > **Contatti** > **Account**. Sulle versioni recenti di iOS, **Contatti** si trova dentro **Impostazioni** > **App**.
2. Premi **Aggiungi account** > **Altro** > **Aggiungi account CardDAV**.
3. Compila:
   - **Server**: il **Server** delle impostazioni di SavContacts **senza** `https://`, per esempio `www.savoffice.eu/savcontacts/dav/`;
   - **Nome utente**: l’email del tuo account;
   - **Password**: la password del dispositivo;
   - **Descrizione**: per esempio *SavContacts*.
4. Premi **Avanti**: l’iPhone controlla l’account.
5. Premi **Salva**.

![L’account CardDAV su iPhone](img:savcontacts/ios-carddav "Impostazioni dell’iPhone: Aggiungi account CardDAV con server, email e password del dispositivo")

Apri l’app **Contatti**: dopo poco trovi i contatti di SavContacts, anche nell’elenco degli account.

## I nuovi contatti

Perché i contatti che crei sull’iPhone finiscano in SavContacts, in **Impostazioni** > **Contatti** scegli l’account appena aggiunto come **Account di default**. Un contatto salvato in iCloud o in un altro account non arriva in SavContacts.

> [!note]
> L’app Contatti dell’iPhone non mostra i gruppi di SavContacts, ma non li cancella: un contatto modificato sull’iPhone resta nei suoi gruppi, e tra i preferiti se lo era.

Se l’iPhone dice che non riesce a verificare l’account, vedi [Problemi e domande](help:savcontacts/troubleshooting).
