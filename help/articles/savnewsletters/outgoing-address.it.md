---
title: Configurare l'indirizzo di uscita
summary: Il server SMTP da cui partono le newsletter del gruppo e le email di conferma degli iscritti, il limite orario e la prova.
category: start
order: 30
keywords: SMTP, mittente, server di posta, porta, SSL, STARTTLS, invio, email all'ora, limite
---

Ogni gruppo spedisce dal proprio indirizzo email, attraverso un server SMTP: quello del tuo provider di posta o del sito della tua associazione. Finché l'indirizzo di uscita non è configurato, non si può inviare nulla e la pagina di iscrizione dice che le iscrizioni non sono aperte.

Serve il ruolo di **Amministratore** o di **Proprietario**.

## Configurarlo

1. Apri il gruppo e la scheda [[settings]] (oppure premi **Apri le impostazioni** nell'avviso in cima al gruppo).
2. Nel riquadro **Indirizzo di uscita** compila:
   - **Indirizzo mittente** e **Nome mittente**: chi vedono gli iscritti come mittente;
   - **Le risposte vanno a** (facoltativo): dove arrivano le risposte, se diverso dal mittente;
   - **Server SMTP**, **Sicurezza** e **Porta**: li trovi nelle istruzioni del tuo provider. **SSL/TLS (465)** e **STARTTLS (587)** propongono la porta da sole; **Nessuna (sconsigliato)** solo se non c'è altro modo;
   - **Nome utente** e **Password** dell'account di posta.
3. Imposta **Email all'ora** (vedi sotto).
4. Premi [[save]].

![Il riquadro Indirizzo di uscita](img:savnewsletters/outgoing-address "Mittente, server SMTP, sicurezza, porta, credenziali ed email all'ora")

Quando è tutto a posto, in cima al riquadro compare «Le newsletter partono da …» con la data dell'ultima prova.

## Verificare che funzioni

1. Premi **Verifica funzionamento**.
2. In **Invia la prova a** lascia il tuo indirizzo o scrivine un altro.
3. Premi **Invia la prova**.

Se il server la accetta, la finestra lo dice; se non arriva entro pochi minuti, guarda nello spam. Se la prova non parte, la finestra mostra **La prova non è partita** con il messaggio del server: controlla i dati e riprova.

## Email all'ora

Molti provider bloccano gli account che inviano troppo in una volta. In **Email all'ora** imposta il limite del tuo (da 10 a 5.000; se non lo sai, 200 è un buon inizio). Le liste grandi vengono distribuite nelle ore successive: vedi [Invio e numeri](help:savnewsletters/sending-and-statistics).

## Privacy della password

- La password viene conservata cifrata e non viene più mostrata: per cambiarla scrivine una nuova; lasciando vuoto il campo resta quella salvata.
- Solo gli amministratori del gruppo possono modificare queste impostazioni. Gli amministratori della piattaforma vedono solo l'indirizzo mittente.

## Rimuovere l'indirizzo di uscita

Premi **Rimuovi** e conferma. Non si potrà inviare nulla e la pagina di iscrizione si chiude finché non configuri un nuovo indirizzo.

> [!note]
> Il server SMTP deve avere un nome pubblico: indirizzi di reti interne non si possono usare.
