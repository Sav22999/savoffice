---
title: Usare e copiare i codici
summary: La scheda di un codice, copiarlo con un tocco, l’anello dei secondi, il codice successivo, i codici nascosti, i codici a contatore e quelli di Steam.
category: features
order: 10
keywords: copiare, codice, usare, scheda, anello, secondi, scade, codice successivo, nascondere, puntini, hotp, contatore, steam, appunti, incollare
---

Ogni codice è una scheda: a sinistra la lettera del sito su un colore tutto suo, poi il nome del sito e l’account, il codice di oggi e l’anello che dice quanti secondi gli restano.

![Una scheda](img:savauthenticator/code-card "La scheda di un codice appena premuta negli ultimi secondi: l’anello rosso e Copiato al posto del codice")

## Copiare un codice

1. Premi la scheda (con la tastiera: [[key:Enter]] o [[key:Space]]).
2. Il codice va negli appunti: per un attimo, al posto del codice, compare **Copiato**, la scheda si illumina lungo i bordi e un messaggio dice **Codice di Northwind Mail copiato**.
3. Incollalo sul sito.

Lo trovi anche nel menu [[more]] della scheda › [[copy-code]]. Se il browser non lascia copiare, il codice compare in un messaggio: scrivilo a mano.

## L’anello dei secondi

Un codice a tempo dura di solito 30 secondi. L’anello si svuota e mostra i secondi rimasti; negli ultimi 10 diventa arancione, negli ultimi 5 rosso. Quando arriva a zero compare il codice nuovo.

Con [[menu:Impostazioni > Codici > Mostra il codice successivo]] (attivo all’inizio), negli ultimi secondi sotto il codice compare quello che segue, per esempio **poi 482 913**: così non digiti un codice che sta per cambiare.

## Nascondere i codici

Con [[menu:Impostazioni > Codici > Nascondi i codici]] le schede mostrano puntini al posto delle cifre. Premendo una scheda il codice si copia e resta visibile per 15 secondi: nessuno lo legge alle tue spalle.

## Codici a contatore (HOTP)

Alcuni siti e chiavette usano un contatore invece del tempo: il codice cambia solo quando lo chiedi. Al posto dell’anello la scheda ha [[next-code]]: premilo per avere il codice successivo (**Ecco il codice successivo.**). Il contatore viene salvato nell’account, uguale su ogni dispositivo. Come usarlo, e cosa fare se il sito rifiuta il codice: [Codici a tempo, a contatore e di Steam](help:savauthenticator/code-types#a-contatore-hotp).

## Codici di Steam

I codici di Steam Guard sono di cinque caratteri, lettere e cifre, e cambiano ogni 30 secondi come gli altri. Come portarli qui: [Codici a tempo, a contatore e di Steam](help:savauthenticator/code-types#steam-guard).

## L’orologio

I codici a tempo dipendono dall’ora. SavAuthenticator confronta l’orologio del dispositivo con quello del server e corregge da solo la differenza: se è di qualche secondo o più, sopra le schede leggi per esempio **L’orologio di questo dispositivo è avanti di 42 s: i codici sono giusti lo stesso.** Lo stato dell’orologio è anche in [[menu:Impostazioni > Sicurezza > Orologio]].

Se un sito rifiuta i codici, vedi [Problemi e domande](help:savauthenticator/troubleshooting#un-sito-rifiuta-il-codice).

## Il menu di una scheda

Il menu [[more]] (o il clic destro sulla scheda, che lo apre dove fai clic; sul telefono una pressione prolungata, e si apre dal basso) ha [[copy-code]], per un codice a contatore [[next-code]], poi [[edit]], [[favourite]], [[show-qr]] e [[to-trash]]. Vedi [Modificare, spostare ed eliminare un codice](help:savauthenticator/edit-delete).
