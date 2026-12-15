---
title: Password per le app e accesso con Microsoft
summary: Perché Gmail, Yahoo e iCloud vogliono una password per le app, come crearla, e come collegare Outlook con l’accesso di Microsoft.
category: start
order: 30
keywords: password per le app, app password, password specifica, verifica in due passaggi, Gmail, Yahoo, iCloud, Outlook, Hotmail, Microsoft, OAuth
---

Alcuni provider non lasciano entrare le altre app di posta con la password solita. SavMail lo sa e te lo dice al passaggio **Accesso**, con un riquadro giallo e il link **Apri la pagina**, che porta alla pagina giusta del tuo account.

![Il riquadro della password per le app](img:savmail/app-password-notice "Il passaggio Accesso per Gmail, con il riquadro «Gmail vuole una password per le app»")

## Gmail

1. Nel tuo account Google attiva la **verifica in due passaggi** (senza, la password per le app non c’è).
2. Crea una **password per le app**: sono 16 lettere.
3. In SavMail incollala nel campo **Password per le app**, al posto della password solita, e premi **Verifica e continua**.

## Yahoo Mail

1. Nella sicurezza del tuo account Yahoo genera una password per le app.
2. Incollala in SavMail al posto della password solita.

## iCloud Mail

1. Nel tuo account Apple, sotto **Accesso e sicurezza**, crea una password specifica per le app.
2. Incollala in SavMail.

## Altri provider

Se SavMail riconosce un provider che vuole una password per le app, mostra lo stesso riquadro: creala nelle impostazioni del tuo account e incollala. Se la password solita viene rifiutata, prova comunque con una password per le app.

> [!note]
> La password per le app vale anche per sbloccare SavMail su un nuovo dispositivo: è quella che SavMail conosce. Vedi [Sicurezza e dispositivi](help:savmail/security-and-devices).

## Outlook, Hotmail e Live

Outlook, Hotmail e Live accettano solo il loro accesso:

1. Scegli **Outlook** al primo passaggio.
2. Scrivi l’indirizzo e premi **Continua con Microsoft**.
3. Entra su Microsoft e dai il permesso: torni in SavMail, che dice **Casella collegata con Microsoft**.

Se compare **Accesso con Microsoft annullato** o **L’accesso con Microsoft non è riuscito: riprova**, ricomincia dal passaggio 2. Se SavMail è bloccata su questo dispositivo, prima sbloccala.

Quando Outlook smette di funzionare (per esempio dopo un cambio di password presso Microsoft), apri **Indirizzi email**, premi [[edit]] sull’indirizzo e poi **Accedi di nuovo con Microsoft**.

Se Outlook dice **Non ancora disponibile**, l’accesso con Microsoft non è ancora configurato su questo server: per ora quell’indirizzo non si può collegare.

> [!tip]
> Un indirizzo Outlook non ha una password che SavMail conosca, quindi non può sbloccare SavMail su un nuovo dispositivo. Se hai solo indirizzi Outlook, crea un **codice di recupero**: [Sicurezza e dispositivi](help:savmail/security-and-devices).
