---
title: Importare da un PDF
summary: Leggere i codici da un resoconto in PDF, come «Data in iCloud» di Step Two, o da una stampa con le chiavi o i codici QR, e cosa fare del PDF dopo.
category: files
order: 20
keywords: pdf, step two, data in icloud, resoconto, report, stampa, stampato, codici qr, chiavi, importare, esportazione pdf
---

Alcune app esportano i codici in un PDF: per esempio il resoconto **Data in iCloud** di Step Two, con un blocco per ogni account (nome, email, chiave, algoritmo, periodo, cifre). Anche una stampa dei codici, con le loro chiavi o i loro codici QR, va bene. SavAuthenticator legge il PDF nel tuo browser: non viene mai inviato.

## Leggere il PDF

1. Premi [[new]] › [[import-app]] e trascina il PDF nella finestra; oppure premi [[new]] › [[from-picture]] e scegli il PDF.
2. Mentre lo legge, un messaggio dice **Leggo il PDF…**.
3. Si apre **Codici trovati**, con in cima l’avviso **Il PDF contiene le tue chiavi in chiaro**. Scegli i codici e premi **Aggiungi i codici scelti** ([Importare da un’altra app](help:savauthenticator/import#i-codici-trovati)).

![Codici trovati da un PDF](img:savauthenticator/import-review "Codici trovati da un PDF: l’avviso in cima e l’elenco con le caselle")

## Come viene letto

- Prima il **testo** delle pagine: i link `otpauth://` e i blocchi come «Account Name: …», «Secret Key: …», «Digits: …», anche in italiano («Nome dell’account», «Chiave segreta»…). Una chiave lunga che va a capo viene riunita.
- Se il testo non ha codici, SavAuthenticator guarda le **pagine come immagini** e legge i codici QR che ci sono (fino a 40 pagine).

> [!warning]
> Il PDF contiene le tue chiavi in chiaro: chiunque lo apra può generare i tuoi codici. Quando i codici sono qui e funzionano, elimina il PDF, svuota il cestino del dispositivo e toglilo da dove l’avevi salvato (una cartella condivisa, un’email, iCloud…).

## Se non trova nulla

| Messaggio | Cosa fare |
|---|---|
| **Nessun codice trovato in questo PDF: né chiavi né codici QR.** | il PDF non ha né il testo né i codici QR dei codici: esporta di nuovo dall’altra app, se possibile come file JSON o di testo |
| **Questo PDF è protetto da una password: aprilo, salvane una copia senza password e riprova.** | aprilo con la sua password (anche in [SavPdfs](app:savpdfs)), salvane una copia senza password e importa quella |
| **Questo PDF non si riesce a leggere: forse è danneggiato.** | esportalo di nuovo dall’altra app |
| **Questo file è troppo grande per un elenco di codici.** | il PDF supera i 30 MB: esporta solo i codici |

Se alcune chiavi sono state lette male, il codice compare tra i **non leggibili**: aggiungilo a mano con [[type-key]] ([Aggiungere un codice](help:savauthenticator/add-code)).
