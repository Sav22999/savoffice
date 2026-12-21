---
title: Primi passi con SavAuthenticator
summary: A cosa serve SavAuthenticator, cosa ti serve per cominciare e come aggiungere il primo codice della verifica in due passaggi.
category: start
order: 10
keywords: autenticatore, authenticator, 2fa, verifica in due passaggi, autenticazione a due fattori, codice a sei cifre, otp, totp, codice di verifica, google authenticator, iniziare, primo codice
---

SavAuthenticator conserva i codici della **verifica in due passaggi** (2FA) di qualsiasi sito: i codici a sei cifre che cambiano ogni 30 secondi e che un sito ti chiede dopo la password. Fa lo stesso lavoro di Google Authenticator o di Aegis, ma i codici stanno nel tuo account di SavOffice: li trovi uguali sul telefono, sul computer e sul tablet, e un telefono nuovo non li perde.

![Il primo codice](img:savauthenticator/first-code "La pagina Codici di un account nuovo, con i quattro modi per aggiungere un codice")

## Cosa ti serve

- **Un account di SavOffice**: SavAuthenticator non si usa come ospite, perché i codici vivono nell’account ([Accedere a SavOffice](help:savoffice/sign-in)).
- **Il Vault di SavOffice**: ogni codice viene cifrato nel tuo browser con una chiave che viene dal Vault, e si apre con il suo PIN. Se non hai ancora un Vault, lo crei una volta, direttamente qui. Vedi [Il Vault e il PIN](help:savauthenticator/vault-pin).


## Aggiungere il primo codice

1. Sul sito che vuoi proteggere, apri le impostazioni di sicurezza e attiva la verifica in due passaggi con un’app di autenticazione. Il sito mostra un codice QR.
2. Apri [SavAuthenticator](app:savauthenticator) e digita il PIN del Vault.
3. Premi [[new]] › [[scan-qr-code]] e inquadra il codice QR con la fotocamera: viene letto da solo.
4. Nella finestra **Un nuovo codice** controlla **Sito o servizio** e **Account**, poi premi [[add]].
5. Il sito ti chiede un codice per confermare: premi la scheda del codice per copiarlo e incollalo sul sito.

Se il codice QR è sullo schermo del telefono stesso, fai uno screenshot e usa [[from-picture]]. Se il sito ti dà una chiave di lettere e cifre, usa [[type-key]]. Vedi [Aggiungere un codice](help:savauthenticator/add-code).

> [!tip]
> Quando attivi la verifica in due passaggi, molti siti ti danno anche dei **codici di riserva** (backup codes). Conservali fuori da SavAuthenticator: sono la tua via d’uscita se un giorno un codice non si apre più.

## Hai già un’altra app?

I codici di Google Authenticator, Aegis, 2FAS, Bitwarden, andOTP e altre app entrano tutti insieme: vedi [Importare da un’altra app](help:savauthenticator/import). Anche un resoconto in PDF, come quello di Step Two, si legge: vedi [Importare da un PDF](help:savauthenticator/import-pdf).

## Le parti dell’app

- **Codici**: tutti i tuoi codici, ognuno sulla sua scheda. Vedi [Usare e copiare i codici](help:savauthenticator/use-codes).
- **Preferiti**: quelli che usi di più. Vedi [Ordine e preferiti](help:savauthenticator/order-favourites).
- **Cestino**: i codici eliminati, per 30 giorni. Vedi [Il cestino](help:savauthenticator/trash).
- **Impostazioni**: come si mostrano i codici, il blocco del Vault, il backup. Vedi [Impostazioni di SavAuthenticator](help:savauthenticator/settings).

## Da leggere dopo

- [Backup e ripristino](help:savauthenticator/backup)
- [Passare a un nuovo telefono o a un’altra app](help:savauthenticator/new-phone)
- [Aprire il Vault con impronta, volto, Touch ID o passkey](help:savauthenticator/unlock-fingerprint)
- [Gli stessi codici su ogni dispositivo](help:savauthenticator/sync-devices)
- [Privacy e sicurezza](help:savauthenticator/privacy)
