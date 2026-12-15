---
title: Non riesco a collegarmi
summary: Cosa vogliono dire i messaggi di errore quando colleghi una casella, quando una casella non risponde e quando un messaggio non parte.
category: problems
order: 10
keywords: errore, non funziona, password rifiutata, password per le app, server non risponde, porta, SSL, STARTTLS, IMAP, SMTP, non invia, problemi
---

Quando qualcosa non va, SavMail mostra un riquadro rosso con il problema, dove è successo (**Durante la lettura della posta (IMAP)** o **Durante la verifica dell’invio (SMTP)**) e, spesso, la risposta esatta del server di posta in caratteri piccoli. Quella risposta è utile se chiedi aiuto al tuo provider.

![Un errore di collegamento](img:savmail/connect-error "Il riquadro rosso al passaggio Accesso, con la risposta del server")

## Mentre colleghi una casella

| Messaggio | Cosa fare |
|---|---|
| **Il server di posta ha rifiutato il nome utente o la password.** | Controlla la password. Gmail, Yahoo e iCloud vogliono una **password per le app**, non quella solita ([Password per le app](help:savmail/app-passwords)). Controlla anche il **Nome utente** nelle impostazioni dei server. |
| **Il server di posta non risponde.** | Controlla nome e porta del server con le istruzioni del tuo provider, o riprova più tardi. |
| **La connessione cifrata al server di posta non è riuscita** | La **Sicurezza** non va d’accordo con la porta: di solito SSL/TLS va con 993 (IMAP) e 465 (SMTP), STARTTLS con 587 (SMTP). |
| **Questo server non si può usare** | Il nome è sbagliato, oppure il server accetta solo connessioni senza cifratura, che SavMail non usa. |
| **Controlla le impostazioni dei server.** | Manca un server: compila **Posta in arrivo (IMAP)** e **Posta in uscita (SMTP)**. |
| **Il server di posta ha risposto in un modo che SavMail non capisce.** | Di solito la porta è di un altro servizio: controlla di avere messo quella di IMAP o di SMTP. |
| **Questa casella è già collegata.** | L’indirizzo c’è già in **Indirizzi email**. |
| **Puoi collegare fino a 10 caselle.** | Rimuovi un indirizzo che non usi. |
| **Troppi tentativi: aspetta un po’.** | Dopo molti tentativi di fila SavMail si ferma per qualche minuto. |

Per Outlook vedi [Password per le app e accesso con Microsoft](help:savmail/app-passwords).

> [!tip]
> Alcuni provider vogliono che l’accesso IMAP sia attivato nelle impostazioni della casella, nella loro webmail. Se tutto sembra giusto e la password viene rifiutata, controlla lì.

## Una casella che funzionava non risponde più

Nel menu, accanto all’indirizzo, compare [[icon:circle-alert|Un indirizzo richiede attenzione]]; in **Indirizzi email** la sua scheda dice in rosso cosa non va. Le altre caselle continuano a funzionare.

- **Password rifiutata**: hai cambiato la password presso il provider? Apri **Indirizzi email**, premi [[edit]] e scrivila in **Nuova password**. Per Outlook premi **Accedi di nuovo con Microsoft**.
- **Il server non risponde**: spesso è un problema momentaneo del provider. Riprova più tardi con [[refresh]].

Vedi [Gestire i tuoi indirizzi](help:savmail/manage-addresses).

## Un messaggio non parte

| Messaggio | Cosa fare |
|---|---|
| **Aggiungi almeno un destinatario.** | Scrivi un indirizzo in **A**, **Cc** o **Ccn**. |
| **Uno degli indirizzi non sembra corretto.** | Controlla le etichette dei destinatari. |
| **Troppi destinatari (al massimo 100).** | Dividi l’invio in più messaggi. |
| **Allegati fino a 20 MB in tutto.** | Togli qualche allegato, o manda un link di [SavDrive](app:savdrive). |
| **Il server di posta ha rifiutato un destinatario.** | Il tuo provider non accetta quell’indirizzo: controllalo. |
| **Il messaggio è troppo grande per il server di posta.** | Il limite del tuo provider è più basso: togli allegati. |
| **Il server di posta ha detto di no.** | Leggi la risposta del server sotto il messaggio: spesso è un limite di invii del provider. |

Quello che hai scritto resta nella finestra: correggi e premi di nuovo [[send]].

## Altri messaggi

- **SavMail è bloccata su questo dispositivo**: sbloccala con la password di una casella ([Sicurezza e dispositivi](help:savmail/security-and-devices)).
- **Nessuna connessione.**: il dispositivo è offline ([SavMail sul telefono, installata e senza connessione](help:savmail/phone-and-offline)).
- **Questo messaggio è troppo grande per essere aperto qui.**: leggilo dalla webmail del provider.
- **Questa casella non ha una cartella spam.**: il provider non ha una cartella per lo spam che SavMail riconosca.

Se il problema resta, guarda lo [stato dei servizi e l’assistenza](help:status-and-support).
