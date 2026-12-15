---
title: Sincronizzare i contatti con Thunderbird e Mac
summary: Passo per passo, aggiungere SavContacts come rubrica CardDAV in Thunderbird (Windows, Mac, Linux) e nell’app Contatti del Mac.
category: devices
order: 40
keywords: thunderbird, mac, macos, contatti mac, computer, windows, linux, carddav, rubrica, sincronizzare
---

Sul computer puoi avere i contatti di SavContacts dentro **Thunderbird**, che funziona su Windows, Mac e Linux, o dentro l’app **Contatti** del Mac. Le modifiche viaggiano nei due sensi.

Prima di cominciare, in SavContacts apri [[menu:Impostazioni > Telefono e altre app]] e crea una password per questo computer (vedi [Sincronizzare i contatti con telefono e computer](help:savcontacts/sync-setup)).

## Thunderbird

1. In Thunderbird apri la **Rubrica**.
2. Premi la freccia accanto a **Nuova rubrica** e scegli **Aggiungi rubrica CardDAV**.
3. Compila:
   - **Nome utente**: l’email del tuo account;
   - **Posizione**: il **Server** delle impostazioni di SavContacts, per esempio `https://www.savoffice.eu/savcontacts/dav/`.
4. Premi **Continua**. Quando Thunderbird chiede la password, scrivi la password del dispositivo (puoi lasciargliela ricordare).
5. Nell’elenco delle rubriche trovate spunta **SavContacts** e premi **Continua**.

![La rubrica CardDAV in Thunderbird](img:savcontacts/thunderbird-carddav "Thunderbird: Aggiungi rubrica CardDAV con la tua email e il server")

La rubrica **SavContacts** compare nella colonna di sinistra della Rubrica, e Thunderbird suggerisce quegli indirizzi mentre scrivi un messaggio.

## L’app Contatti del Mac

1. Apri **Contatti** e, nel menu in alto, scegli **Contatti** > **Aggiungi account…**.
2. Scegli **Altro account Contatti…** e premi **Continua**.
3. Scegli **Account CardDAV** e, come tipo di account, **Manuale**.
4. Compila:
   - **Nome utente**: l’email del tuo account;
   - **Password**: la password del dispositivo;
   - **Indirizzo server**: il **Server** delle impostazioni di SavContacts **senza** `https://`, per esempio `www.savoffice.eu/savcontacts/dav/`.
5. Premi **Accedi**.

I contatti compaiono in **Contatti**, sotto il nuovo account. Se usi anche iCloud, scegli quale account riceve i contatti nuovi nelle impostazioni di Contatti (**Account di default**).

## Altri programmi

Ogni programma che conosce CardDAV funziona allo stesso modo: il server, la tua email come nome utente e una password del dispositivo creata apposta.

Se il programma non riesce a collegarsi, vedi [Problemi e domande](help:savcontacts/troubleshooting).
