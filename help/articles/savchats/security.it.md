---
title: Privacy e sicurezza, spiegate
summary: Cosa viene cifrato e come, cosa vede il server, cosa resta sul dispositivo, e cosa succede ai tuoi dati quando elimini l’account.
category: account
order: 10
keywords: sicurezza, privacy, cifratura, crittografia, end to end, server, chiave, AES, ECDH, metadati, cosa vede il server, eliminare account, scaricare i dati
---

SavChats è fatta perché nessuno, nemmeno SavOffice, possa leggere quello che scrivi. Ecco come, senza tecnicismi inutili.

## Cosa viene cifrato

- **Tra te e le persone a cui scrivi**: ogni messaggio, reazione, modifica, conferma di lettura e “sta scrivendo” viene cifrato nel tuo browser con una chiave che solo tu e quella persona potete ricavare (dalle vostre due chiavi, con ECDH e AES-256-GCM). In un gruppo, il messaggio viene cifrato una volta per ogni membro. Prima di partire ogni messaggio viene allungato a una misura fissa, così nemmeno la sua lunghezza si capisce bene.
- **I file**: ognuno con una chiave casuale tutta sua, in pezzi da 2 MB. La chiave viaggia solo dentro il messaggio cifrato.
- **Ciò che SavChats conserva per te**: contatti, chat, messaggi, impostazioni e la chiave privata del tuo ID sono cifrati con chiavi che vengono dal tuo [Vault](help:savchats/vault). Il server non vede né una parola né un nome.

## Cosa vede il server

Il server passa i messaggi senza poterli aprire. Per consegnarli deve sapere:

- il tuo ID SavChats e la tua chiave pubblica (quella che serve agli altri per scriverti);
- da quale ID a quale ID va ogni messaggio, quando e quanto è grande;
- quanto spazio occupano le tue chat e i tuoi file.

Non sa chi sei nella vita: l’ID non contiene il tuo nome, il numero di telefono o l’email, e nessuno ti trova dalla rubrica. I messaggi aspettano sul server finché un tuo dispositivo li prende, al massimo 30 giorni.

> [!tip]
> Il server dà la chiave di chi aggiungi dal suo ID. Per essere sicuro che sia davvero la sua, e che nessuno stia in mezzo, verificala di persona: vedi [Verificare i contatti](help:savchats/verify-contacts).

## Se qualcuno entra nel tuo account

Senza il PIN del Vault non legge nulla. Ogni modifica alle tue chat chiede anche la prova che il Vault è aperto, quindi una sessione rubata non basta per cambiarle o eliminarle. Proteggi comunque l’account con la [verifica in due passaggi](help:savoffice/two-step).

## Sul dispositivo

Per leggere le chat senza connessione, il browser conserva una copia **cifrata** di ciò che il server ti ha dato: senza il Vault aperto resta illeggibile. I messaggi in chiaro stanno solo nella memoria della pagina, mentre il Vault è aperto, e se ne vanno quando si blocca. Uscendo dall’account la copia viene cancellata.

## Quello che esce da SavChats

- **Le notifiche con il testo** mostrano il messaggio sullo schermo: sono spente all’inizio ([Privacy e notifiche](help:savchats/privacy-notifications)).
- **Salva in SavContacts** e **Collega un contatto** mettono il nome e l’ID di un contatto nella tua rubrica, che non è nel Vault. Il nome e la foto presi da lì restano in questo browser e non vanno a nessuno.
- **Salva in SavDrive** e **Apri in …** mettono un file in chiaro nel tuo drive o in un’altra app: da lì vale la sicurezza di quell’app.
- **L’invito per email** contiene solo il tuo ID e il link per aggiungerti.

## I tuoi dati e l’account

In [[menu:Impostazioni > I tuoi dati]]:

- [[download-data]] scarica ciò che SavChats conserva così come lo conserva: cifrato, quindi solo SavChats può aprirlo. Per un archivio da riportare usa il [file .savcha](help:savchats/export-savcha).
- [[delete-account]] elimina l’account in tutte le app di SavOffice. Spariscono anche il tuo ID SavChats, i contatti e ogni chat; le persone a cui hai scritto conservano la loro copia. Vedi [Eliminare l’account](help:savoffice/delete-account).

SavChats è open source, senza pubblicità né tracciamenti. L’informativa sulla privacy e i termini sono in fondo alla [pagina dell’app](app:savchats).
