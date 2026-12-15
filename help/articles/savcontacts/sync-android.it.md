---
title: Sincronizzare i contatti su Android (DAVx⁵)
summary: Passo per passo, collegare un telefono o tablet Android a SavContacts con l’app libera DAVx⁵.
category: devices
order: 20
keywords: android, davx5, davx, carddav, sincronizzare, telefono, f-droid, samsung, rubrica del telefono
---

Android non sa parlare CardDAV da solo: serve un’app che faccia da ponte. Consigliamo **DAVx⁵**, libera e open source.

## Prima di cominciare

1. Installa **DAVx⁵**: è gratuita su [F-Droid](https://f-droid.org/packages/at.bitfire.davdroid/); c’è anche su Google Play.
2. In SavContacts apri [[menu:Impostazioni > Telefono e altre app]] e crea una password per questo telefono (vedi [Sincronizzare i contatti con telefono e computer](help:savcontacts/sync-setup)). Tieni a portata di mano il **Server**, il **Nome utente** e la password.

## Aggiungere l’account in DAVx⁵

1. Apri DAVx⁵ e premi il pulsante **+** per aggiungere un account.
2. Scegli **Accedi con URL e nome utente**.
3. Compila:
   - **URL di base**: il **Server** delle impostazioni di SavContacts (per esempio `https://www.savoffice.eu/savcontacts/dav/`);
   - **Nome utente**: l’email del tuo account;
   - **Password**: la password del dispositivo.
4. Prosegui: DAVx⁵ controlla i dati e trova la rubrica.
5. Come nome dell’account lascia la tua email. Per il **metodo dei gruppi di contatti** scegli quello in cui **i gruppi sono categorie dei contatti**: così i gruppi di SavContacts arrivano sul telefono.
6. Crea l’account e, quando te lo chiede, permetti a DAVx⁵ di accedere ai contatti.
7. Apri l’account appena creato e, nella scheda **CardDAV**, attiva la rubrica **SavContacts**.
8. Avvia la sincronizzazione: dopo poco i contatti compaiono nell’app Contatti del telefono.

![L’accesso in DAVx⁵](img:savcontacts/davx5-login "DAVx⁵: Accedi con URL e nome utente, con server, email e password del dispositivo")

## Dopo

- I contatti di SavContacts stanno nell’app Contatti del telefono, sotto l’account di DAVx⁵ (la tua email).
- Quando crei un contatto sul telefono, salvalo in quell’account: se lo salvi nel telefono o in Google, non arriva in SavContacts.
- Nelle impostazioni dell’account di DAVx⁵ scegli ogni quanto sincronizzare.

> [!tip]
> Se la sincronizzazione si ferma quando non usi il telefono, consenti a DAVx⁵ di lavorare in background: l’app stessa ti propone di escluderla dal risparmio della batteria.

Se DAVx⁵ dice che il nome utente o la password sono sbagliati, vedi [Problemi e domande](help:savcontacts/troubleshooting).
