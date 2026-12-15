---
title: Collegare un indirizzo email
summary: I tre passaggi per aggiungere una casella a SavMail: il provider, l’accesso con la verifica, e come appare in SavMail.
category: start
order: 20
keywords: aggiungere account, collegare casella, IMAP, SMTP, server di posta, porta, SSL, STARTTLS, configurazione, nuovo indirizzo
---

Puoi collegare fino a 10 indirizzi email, di qualsiasi provider. La prima volta il modulo compare da solo; per aggiungerne altri apri **Indirizzi email** nel menu a sinistra e premi [[icon:plus|Aggiungi un indirizzo]].

I passaggi sono indicati in alto: **Provider**, **Accesso**, **In SavMail**. Puoi tornare a un passaggio già fatto premendone il nome.

![Il primo passaggio](img:savmail/add-address-provider "«Dove si trova la tua casella?»: i provider e Altro provider")

## 1. Provider

Sotto **Dove si trova la tua casella?** scegli il tuo provider. Sotto ogni nome c’è quello che ti verrà chiesto:

| Provider | Cosa serve |
|---|---|
| Gmail, Yahoo Mail, iCloud Mail | **Con una password per le app** |
| Outlook (anche Hotmail e Live) | **Accesso con Microsoft** (oppure **Non ancora disponibile**, se il server non lo ha ancora configurato) |
| Aruba, Libero Mail | **Con la password della casella** |
| **Altro provider** | **Inserisci tu i dettagli dei server** |

## 2. Accesso

1. Scrivi l’**Indirizzo email** e la **Password della casella** (per Gmail, Yahoo e iCloud il campo si chiama **Password per le app**).
2. Premi **Verifica e continua**. SavMail entra nella casella (IMAP) e prova l’invio (SMTP), senza salvare nulla.
3. Se qualcosa non va, un riquadro rosso dice cosa e dove: durante la lettura della posta o durante la verifica dell’invio. Vedi [Non riesco a collegarmi](help:savmail/cannot-connect).

Per Outlook non serve la password: premi **Continua con Microsoft**, entra su Microsoft e torni qui. Vedi [Password per le app e accesso con Microsoft](help:savmail/app-passwords).

Per cambiare provider premi **Cambia**, accanto al suo nome.

### Un altro provider

Con **Altro provider**, appena scrivi l’indirizzo SavMail cerca da solo i server:

- se l’indirizzo è di un provider che conosce, dice **Questo indirizzo è su…** e compila i server;
- se li trova negli elenchi pubblici dei provider, dice **Impostazioni di … trovate**;
- se non li trova, dice **Impostazioni ipotizzate**: controllali con le istruzioni del tuo provider.

Sotto **Server di posta** ci sono due gruppi, **Posta in arrivo (IMAP)** e **Posta in uscita (SMTP)**, ognuno con **Server**, **Porta**, **Sicurezza** (SSL/TLS o STARTTLS) e **Nome utente** (di solito l’indirizzo stesso).

Per i provider dell’elenco i server sono già pronti, chiusi sotto **Impostazioni dei server**: cambiali solo se lo dice il tuo provider.

> [!note]
> SavMail usa solo connessioni cifrate (SSL/TLS o STARTTLS) e le porte della posta. Un server senza cifratura non si può collegare.

## 3. In SavMail

Quando la verifica riesce compare **… funziona**. Ora scegli come appare l’indirizzo:

- **Il tuo nome per questo indirizzo**: quello che vede chi riceve i tuoi messaggi;
- **Colore**: il pallino che distingue l’indirizzo nel menu e nella posta di tutti gli indirizzi;
- **Firma** (facoltativa): aggiunta in fondo ai tuoi messaggi ([Le firme](help:savmail/signatures));
- **Tieni una copia dei messaggi inviati in Inviata**: spento per Gmail e Outlook, che la tengono da soli;
- **Ricorda questo dispositivo** (solo per il primo indirizzo): questo browser resta sbloccato.

Premi **Aggiungi a SavMail**: l’indirizzo è collegato e le sue cartelle compaiono nel menu a sinistra.

> [!tip]
> La password viene verificata con il tuo provider, poi cifrata: il server non può leggerla senza il tuo browser. Vedi [Sicurezza e dispositivi](help:savmail/security-and-devices).

## Proton Mail

Proton Mail non si può collegare: raggiunge le altre app di posta solo tramite Proton Bridge, un programma sul computer che un’app web non può usare.
