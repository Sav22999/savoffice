---
title: Verifica in due passaggi
summary: Chiedi una seconda conferma quando entri in SavOffice con email e password: passkey, impronta o volto, codici dell’app, codici di recupero.
category: account
order: 12
keywords: verifica in due passaggi, 2fa, due fattori, passkey, impronta, face id, touch id, windows hello, otp, totp, codice, codici di recupero, sicurezza, telefono perso
---

Con la verifica in due passaggi, la password da sola non basta: dopo averla scritta confermi con la tua **passkey** o con un **codice**. Vale per l’accesso a SavOffice con email e password, in tutte le app. È diversa dal PIN del [Vault](help:savdrive/vault), che continua a servire per aprirlo.

## Attivarla

1. Apri [[settings]] in qualsiasi app e vai in [[account]].
2. Accanto a **Verifica in due passaggi** premi **Configura** e scrivi la tua password.
3. Scegli come confermare. Puoi attivare anche entrambi i modi:
   - **App per i codici**: premi **Aggiungi**, inquadra il codice QR con la tua app (o copia la chiave), poi scrivi il codice di 6 cifre che l’app mostra;
   - **Passkey**: premi **Aggiungi** e conferma con l’impronta, il volto, il PIN del dispositivo o una chiave di sicurezza. Puoi aggiungerne fino a 10.
4. Conserva i 10 **codici di recupero** che compaiono: li vedi solo in quel momento.

![Verifica in due passaggi](img:savoffice/two-step "La finestra Verifica in due passaggi, con App per i codici e Passkey, ognuna con Aggiungi")

> [!tip]
> Attiva anche l’app per i codici se usi le app per Android o per computer: lì le passkey non funzionano e serve un codice.

## Entrare

Scrivi email e password come sempre. Se hai una passkey, il dispositivo la chiede da solo; se la annulli, puoi riprovare o scegliere **Usa il codice dell’app** o **Usa un codice di recupero**. La conferma serve anche quando scegli una nuova password dal link che ricevi via email.

Se entri con [SavAccount](help:savoffice/savaccount) questa verifica non viene chiesta: vale quella di SavAccount.

## I codici di recupero

Ognuno ti fa entrare **una volta sola**, se non hai più il telefono o la passkey. Conservali fuori da SavOffice, per esempio su carta o in un gestore di password. Con **Creane di nuovi** quelli vecchi smettono di funzionare.

> [!warning]
> Se tieni il codice solo in [SavAuthenticator](help:savauthenticator/add-code), per aprirla ti servirebbe il codice che sta lì dentro. Aggiungilo anche a un’altra app, o tieni a portata di mano i codici di recupero.

## Cambiarla o disattivarla

Torna in **Configura**: dopo la password ti viene chiesta la seconda conferma, poi puoi aggiungere o rimuovere passkey e app. **Disattiva la verifica** la spegne del tutto. Ricevi un’email quando viene attivata o disattivata.

## Se non riesci a entrare

| Messaggio | Cosa fare |
|---|---|
| **Codice non corretto, o già usato** | Ogni codice vale una volta: aspetta il prossimo. Controlla che l’ora del telefono sia automatica. |
| **Troppi codici sbagliati** | Dopo 10 codici sbagliati aspetta un’ora, oppure usa una passkey o un codice di recupero. |
| **Il tempo è scaduto** | Ricomincia da email e password. |
| Hai perso tutto | Se hai collegato SavAccount, entra con quello. Altrimenti scrivi tramite [Stato e assistenza](help:status-and-support). |

Vedi anche [Il tuo account](help:savoffice/account) e [Privacy e sicurezza](help:savoffice/privacy-security).
