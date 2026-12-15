---
title: Invio e numeri
summary: Come parte una newsletter programmata, il limite di email all'ora, le consegne riuscite e non riuscite, e i numeri del gruppo e degli iscritti.
category: features
order: 30
keywords: invio, statistiche, consegnate, numeri, limite orario, iscritti, grafico, lingue, risultati
---

## Come parte una newsletter

1. All'orario programmato la newsletter passa a **In invio**. Da quel momento i destinatari sono fissati: gli iscritti attivi del gruppo (o solo quelli della lingua scelta in **Chi la riceve**).
2. L'invio avanza da solo ogni 30 minuti, al massimo con le **Email all'ora** impostate nell'[indirizzo di uscita](help:savnewsletters/outgoing-address). Una lista grande viene distribuita nelle ore successive.
3. Ogni iscritto riceve l'email con il piè di pagina nella sua lingua e il suo link di disiscrizione.
4. Quando non resta nessuno, la newsletter diventa **Inviata** e l'autore riceve un'email, con il numero di consegne non riuscite se ce ne sono.

Mentre è **In invio**, la sua pagina lo dice: «In invio: al massimo … email all'ora, poi prosegue da sola ogni 30 minuti».

## Consegne riuscite e non riuscite

Nella pagina di una newsletter in invio o inviata trovi:

- **Consegnate**: quante email sono partite su quante, e quante non sono riuscite;
- una barra che mostra l'avanzamento.

![I numeri di una newsletter inviata](shot:savnewsletters/t1.jpg "Consegnate: 60 su 60, con la barra dell'avanzamento")

- Se il server di posta dice «riprova più tardi» o la connessione cade, l'email resta in coda e viene ritentata ai giri successivi.
- Se il server rifiuta un indirizzo in modo definitivo, quella consegna conta come non riuscita; le altre continuano.
- Chi si disiscrive mentre l'invio è in corso viene tolto dalla coda.
- Se l'indirizzo di uscita viene rimosso durante l'invio, le email ancora in coda non partono. Un gruppo sospeso resta in attesa.
- Se nessuna email è partita, la newsletter diventa **Non riuscita**.

Nell'elenco del gruppo, accanto alle newsletter in invio o inviate, c'è il numero di consegne su quello dei destinatari.

## I numeri del gruppo

In cima alla scheda **Newsletter**:

- **Iscritti**: gli iscritti attivi;
- **Da confermare**: chi si è iscritto ma non ha ancora confermato via email;
- **Programmate**: le newsletter programmate o in invio;
- **Inviate**.

In cima alla scheda **Iscritti** (publisher e oltre): **Iscritti**, **Da confermare**, **Disiscritti** e, se il gruppo ha più lingue, un grafico con gli iscritti per lingua. Vedi [Gli iscritti](help:savnewsletters/subscribers).

## Cosa non viene misurato

SavNewsletters non traccia chi apre le email né chi fa clic sui link: niente pixel, niente link modificati. I numeri riguardano solo consegne e iscrizioni.
