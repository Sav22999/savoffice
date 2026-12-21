---
title: Il codice per entrare in SavOffice o in SavAccount
summary: Perché tenere qui solo il codice della verifica in due passaggi di SavOffice o di SavAccount può chiuderti fuori, quando compare l’avviso e cosa tenere fuori da SavOffice.
category: account
order: 30
keywords: savaccount, savoffice, verifica in due passaggi di savoffice, chiuso fuori, bloccato fuori, codici di recupero, avviso, attenzione, 2fa savoffice, accesso
---

Puoi tenere in SavAuthenticator anche il codice che ti serve per entrare in SavOffice: quello della [verifica in due passaggi di SavOffice](help:savoffice/two-step), o quello di [SavAccount](help:savoffice/savaccount). Ma c’è un rischio: per aprire SavAuthenticator devi prima entrare in SavOffice, e per entrare in SavOffice ti servirebbe proprio quel codice, che sta qui dentro.

Finché resti dentro, sul tuo dispositivo, va tutto bene. Il problema arriva quando esci dall’account, o accedi da un telefono nuovo: il codice è chiuso dietro la porta che deve aprire.

## L’avviso

Quando aggiungi uno di questi codici, la finestra **Un nuovo codice** (o **Codici trovati**, in un’importazione) mostra **Attenzione: questo codice potrebbe chiuderti fuori**, con quello che conviene fare. SavAuthenticator lo riconosce dal nome del sito o dell’account (SavOffice, SavAccount, SavAuthenticator), e lo mostra solo quando il rischio c’è davvero:

| Come entri | Quando compare |
|---|---|
| con SavAccount, collegato al tuo account | se aggiungi il codice di SavAccount; se hai anche una password di SavOffice, ti ricorda che puoi entrare con quella |
| con email e password, senza SavAccount collegato | se aggiungi il codice di SavOffice e la tua verifica in due passaggi non ha una passkey |

È solo un avviso: puoi aggiungere il codice lo stesso.

![L’avviso](img:savauthenticator/loop-warning "La finestra Un nuovo codice con il nome SavOffice e l’avviso Attenzione: questo codice potrebbe chiuderti fuori")

## Cosa tenere fuori da SavOffice

Basta uno di questi modi per entrare, conservato altrove:

- i **codici di recupero** che hai ricevuto quando hai attivato la verifica in due passaggi (di SavOffice o di SavAccount), su carta o in un gestore di password;
- una **passkey** per la verifica in due passaggi di SavOffice ([Verifica in due passaggi](help:savoffice/two-step));
- **lo stesso codice anche in un’altra app** di autenticazione: aggiungilo lì dallo stesso codice QR, o con [[show-qr]] ([Passare a un nuovo telefono o a un’altra app](help:savauthenticator/new-phone#un-codice-alla-volta));
- se il tuo account è collegato a SavAccount e ha anche una password, la **password del tuo account di SavOffice**: ricordala.

> [!tip]
> Un [backup cifrato](help:savauthenticator/backup) non basta da solo: per importarlo devi già essere dentro SavAuthenticator.

Se sei già rimasto fuori, vedi [Verifica in due passaggi](help:savoffice/two-step) e [Stato del servizio e assistenza](help:status-and-support).
