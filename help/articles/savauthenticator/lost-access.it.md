---
title: Telefono perso, PIN dimenticato, Vault reimpostato
summary: Cosa fare se perdi il telefono, dimentichi il PIN del Vault, perdi anche la password di ripristino, o se i codici sono stati cifrati con un Vault che non c’è più.
category: problems
order: 20
keywords: telefono perso, telefono rubato, pin dimenticato, password di ripristino, password di ripristino, vault reimpostato, ripristino del vault, reset del vault, codici illeggibili, un altro vault, recuperare i codici, codici di riserva
---

## Hai perso il telefono

I codici non erano solo sul telefono: sono nel tuo account.

1. Apri [SavAuthenticator](app:savauthenticator) su un altro dispositivo e accedi.
2. Digita il PIN del Vault: i codici ci sono tutti.

Chi trova il telefono non vede i codici senza il PIN del Vault, che si blocca da solo dopo pochi minuti e quando la pagina si chiude. Per stare tranquillo, cambia il PIN del Vault ([Il Vault e il PIN](help:savauthenticator/vault-pin)) e la password del tuo account ([Il tuo account](help:savoffice/account)).

## Hai dimenticato il PIN

1. Nella finestra **Apri il Vault** premi **Ho dimenticato il PIN**.
2. Scrivi la **Password di ripristino**, le 32 lettere e cifre mostrate quando hai creato il Vault, e premi [[unlock]].
3. Poi scegli un nuovo PIN: [[menu:Impostazioni > Sicurezza > PIN e password di ripristino]] › **Cambia il PIN** › **Ho dimenticato il PIN** ([Cambiare il PIN o la password di ripristino](help:savauthenticator/change-pin#se-non-ricordi-il-pin-di-adesso)).

![La password di ripristino](img:savauthenticator/recovery-password "La finestra Apri il Vault dopo Ho dimenticato il PIN: il campo Password di ripristino al posto del PIN")

## Hai perso PIN e password di ripristino

Senza nessuno dei due il Vault non si apre, e nemmeno i codici: nessuno può recuperarli, nemmeno gli amministratori. Rimane solo da reimpostare il Vault: in SavDrive si chiama **ripristino del Vault** e, dopo 30 giorni, elimina tutto ciò che il Vault contiene ([PIN del Vault dimenticato](help:savdrive/vault-recovery#senza-pin-ne-password-di-ripristino-ripristinare-il-vault)).

- Se durante quei 30 giorni ritrovi il PIN o la password di ripristino, aprire il Vault, anche in SavAuthenticator, ferma il ripristino.
- Dopo il ripristino i codici di SavAuthenticator restano illeggibili: segui la parte qui sotto.

## Il Vault è stato reimpostato

Se il Vault è stato reimpostato, eliminato o creato di nuovo in SavDrive, i codici cifrati con il vecchio non si aprono più. La pagina dice **Questi codici appartengono a un altro Vault**, oppure le schede dicono **Un codice che non si può leggere**.

1. Premi **Eliminali**: si apre [[menu:Impostazioni > Sicurezza]].
2. In **Elimina i codici che non si aprono** premi **Eliminali**, conferma **Eliminare tutti i codici?** e, se il tuo account ha una password, scrivila. Leggi **I codici sono stati eliminati.**
3. Apri il Vault nuovo con il suo PIN.
4. Se hai un [backup cifrato](help:savauthenticator/backup), importalo: i codici vengono cifrati con il Vault nuovo.

> [!warning]
> **Eliminali** elimina ogni codice conservato in SavAuthenticator, non solo quelli che non si aprono. Usalo solo quando nessun codice si apre più.

## Senza backup

Per ogni sito che aveva un codice:

1. Entra con uno dei **codici di riserva** che il sito ti ha dato quando hai attivato la verifica in due passaggi, oppure con il recupero dell’account del sito (spesso un’email o un SMS).
2. Disattiva e riattiva la verifica in due passaggi: il sito mostra un codice QR nuovo.
3. Aggiungilo in SavAuthenticator ([Aggiungere un codice](help:savauthenticator/add-code)).

> [!tip]
> Per non arrivarci: tieni i codici di riserva di ogni sito, fai un backup cifrato ogni tanto, e conserva la password di ripristino del Vault lontano dal telefono.
