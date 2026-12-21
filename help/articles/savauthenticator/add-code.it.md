---
title: Aggiungere un codice
summary: Inquadrare il codice QR di un sito con la fotocamera, leggerlo da uno screenshot, o inserire a mano la chiave, con le opzioni avanzate.
category: create
order: 10
keywords: aggiungere, nuovo codice, codice qr, inquadrare, fotocamera, screenshot, immagine, chiave, chiave segreta, inserire a mano, totp, hotp, steam guard, cifre, algoritmo, sha-256
---

Per aggiungere un codice, attiva la verifica in due passaggi sul sito: ti mostrerà un codice QR, e di solito anche una chiave da scrivere a mano. Poi in SavAuthenticator premi [[new]] (oppure [[key:Alt+N]]) e scegli uno dei quattro modi. Su un account ancora vuoto gli stessi quattro modi sono anche al centro della pagina.

![Il menu Nuovo](img:savauthenticator/new-menu "Il menu Nuovo, con Inquadra un codice QR, Da un’immagine o PDF, Inserisci la chiave e Importa da un’altra app")

Prima di tutto serve il Vault aperto: se è bloccato, SavAuthenticator chiede il PIN ([Il Vault e il PIN](help:savauthenticator/vault-pin)).

## Inquadrare un codice QR

1. Premi [[new]] › [[scan-qr-code]]. La prima volta il browser chiede di usare la fotocamera: consentilo.
2. Inquadra il codice QR sullo schermo del sito: **Inquadra il codice QR: viene letto da solo.**
3. Si apre **Un nuovo codice** con quello che il codice QR contiene: controlla i nomi e premi [[add]].

![Inquadra un codice QR](img:savauthenticator/scan-camera "La finestra Inquadra un codice QR, con la fotocamera e il riquadro di mira")

Se il codice QR non è della verifica in due passaggi leggi **Questo codice QR non contiene un codice di verifica in due passaggi.** Sul telefono si usa la fotocamera posteriore.

## Da un’immagine o un PDF

Quando il codice QR è sullo schermo del dispositivo che stai usando, fai uno screenshot.

1. Premi [[new]] › [[from-picture]].
2. Scegli l’immagine (anche più di una) o un PDF.
3. Controlla il codice trovato e premi [[add]].

Se l’immagine non ha un codice QR leggibile leggi **Nessun codice QR trovato nell’immagine.**: prova con uno screenshot più nitido. Come si leggono i PDF è spiegato in [Importare da un PDF](help:savauthenticator/import-pdf).

> [!tip]
> Elimina lo screenshot quando il codice è aggiunto e funziona: chi lo vede può generare i tuoi codici.

## Inserire la chiave

I siti danno la chiave sotto voci come «Non riesci a inquadrare il codice?» o «Inseriscila a mano».

1. Premi [[new]] › [[type-key]].
2. Compila **Sito o servizio** (per esempio *Northwind Mail*) e **Account** (per esempio *anna.rossi@example.test*): basta uno dei due.
3. Incolla o scrivi la **Chiave**: lettere A–Z e cifre 2–7, gli spazi non contano.
4. Premi [[add]].

![Un nuovo codice](img:savauthenticator/code-editor "La finestra Un nuovo codice, con Avanzate aperto")

### Avanzate

La maggior parte dei siti usa le scelte di partenza: **Tempo (TOTP), il più comune**, 6 cifre, ogni 30 secondi, SHA-1. Cambiale solo se il sito lo dice.

| Campo | Scelte |
|---|---|
| **Tipo** | **Tempo (TOTP), il più comune**; **Contatore (HOTP)**: il codice cambia solo quando lo chiedi; **Steam Guard**: i codici di cinque caratteri di Steam |
| **Algoritmo** | SHA-1, SHA-256, SHA-512 |
| **Cifre** | 6, 7 o 8 |
| **Ogni** | 30, 60 o 15 secondi |
| **Contatore** | solo per HOTP: il numero da cui parte |

Più in basso ci sono la **Nota**, solo per te e cifrata con il codice (per esempio dove tieni i codici di riserva), e **Preferiti**.

> [!note]
> I codici di Steam Guard arrivano di solito da un’altra app che li conosce già (Aegis, 2FAS…): importandoli il tipo è già giusto. A cosa serve ogni tipo: [Codici a tempo, a contatore e di Steam](help:savauthenticator/code-types).

## Il codice di SavAccount o di SavOffice

> [!warning]
> Se tieni qui il codice che ti fa entrare in SavOffice (quello di SavAccount, o della [verifica in due passaggi di SavOffice](help:savoffice/two-step)), puoi chiuderti fuori: per aprire SavAuthenticator ti servirebbe un codice che sta lì dentro. Quando lo aggiungi compare l’avviso **Attenzione: questo codice potrebbe chiuderti fuori**. Puoi tenerlo qui, ma conserva fuori da SavOffice anche un altro modo per entrare: i **codici di recupero**, una passkey, o lo stesso codice in un’altra app. Vedi [Il codice per entrare in SavOffice o in SavAccount](help:savauthenticator/savoffice-code).

## Quando qualcosa non va

| Messaggio | Cosa fare |
|---|---|
| **Questa chiave non è valida: è fatta delle lettere A–Z e delle cifre 2–7 (gli spazi non contano).** | ricopia la chiave dal sito: una 0 o una 1 non ci sono mai, sono le lettere O e I |
| **Scrivi il nome del sito o dell’account.** | compila almeno uno dei due campi |
| **Questo codice è già tra i tuoi.** | c’è già un codice con la stessa chiave: cercalo in **Codici** con la ricerca |
| **La fotocamera non è stata consentita…** | consentila nelle impostazioni del browser, oppure usa [[from-picture]] |
| **Nessuna fotocamera qui…** | usa [[from-picture]] o [[type-key]] |
| **Hai raggiunto il numero massimo di codici per un account.** | un account tiene fino a 1000 codici, cestino compreso: svuota il cestino |

Dopo aver aggiunto il codice, il sito ti chiede quasi sempre di scriverne uno per confermare: copialo dalla sua scheda ([Usare e copiare i codici](help:savauthenticator/use-codes)).
