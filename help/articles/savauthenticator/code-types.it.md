---
title: Codici a tempo, a contatore e di Steam
summary: Le differenze tra i codici TOTP, HOTP e Steam Guard, come si usa Codice successivo, e quando cambiare cifre, periodo o algoritmo.
category: features
order: 20
keywords: totp, hotp, contatore, a tempo, steam, steam guard, codice successivo, cifre, 8 cifre, periodo, 60 secondi, algoritmo, sha-1, sha-256, sha-512, md5, tipo di codice
---

SavAuthenticator conosce tre tipi di codici. Quasi tutti i siti usano il primo; il tipo giusto lo porta già il codice QR, o il file che importi. Lo vedi, e lo cambi, in [[more]] › [[edit]] › **Avanzate** ([Aggiungere un codice](help:savauthenticator/add-code#avanzate)).

![Tre tipi di codici](shot:savauthenticator/d1.jpg "La pagina Codici: codici a tempo con il loro anello (uno di 8 cifre), un codice di Steam di cinque caratteri e, in basso a destra, un codice a contatore con Codice successivo")

## A tempo (TOTP)

**Tempo (TOTP), il più comune**: il codice cambia da solo a intervalli fissi, di solito ogni 30 secondi. L’anello sulla scheda mostra i secondi che restano ([Usare e copiare i codici](help:savauthenticator/use-codes)).

- **Cifre**: 6 nella maggior parte dei siti; alcuni ne usano 7 o 8. Un codice di 8 cifre si legge in due gruppi, per esempio **1351 2890**.
- **Ogni**: 30 secondi di solito; anche 60 o 15. Un periodo diverso arrivato con un’importazione (per esempio 45 secondi) resta com’è e compare nella stessa scelta.
- **Algoritmo**: SHA-1 quasi sempre; SHA-256 o SHA-512 solo se il sito lo dice.

Se un sito rifiuta i codici e li hai aggiunti a mano, controlla queste tre scelte con quello che il sito indica.

## A contatore (HOTP)

**Contatore (HOTP)**: il codice non cambia con il tempo, ma solo quando lo chiedi. Lo usano alcune chiavette, VPN e servizi aziendali.

- Al posto dell’anello la scheda ha [[next-code]]; c’è anche nel suo menu [[more]].
- Ogni codice vale una volta. Dopo averlo usato, la volta dopo premi [[next-code]] prima di copiarlo: leggi **Ecco il codice successivo.**
- Il contatore viene salvato nel tuo account: su ogni dispositivo trovi lo stesso codice. Per questo [[next-code]] ha bisogno della connessione e del Vault aperto.

Se il sito rifiuta il codice, di solito il suo contatore è avanti: premi [[next-code]] ancora qualche volta. Se il sito ti dice il numero da cui ripartire, scrivilo in [[edit]] › **Avanzate** › **Contatore**.

## Steam Guard

**Steam Guard**: i codici di Steam sono di cinque caratteri, lettere e cifre (per esempio **2MK8Y**), e cambiano ogni 30 secondi. Cifre e algoritmo non si scelgono: sono sempre gli stessi.

Steam non mostra un codice QR per le app di autenticazione come fanno gli altri siti. Il codice arriva di solito da un’app che lo conosce già:

- importa il file di Aegis, 2FAS o andOTP ([Importare da un’altra app](help:savauthenticator/import)): il tipo **Steam Guard** è già giusto;
- un link `steam://…` o un link `otpauth://` con `encoder=steam` viene riconosciuto da solo come Steam;
- se hai solo la chiave, usa [[type-key]] e in **Avanzate** scegli **Tipo** › **Steam Guard**.

## Cosa non si può usare

Alcuni codici non funzionano in SavAuthenticator: quelli con l’algoritmo MD5, quelli con meno di 6 o più di 8 cifre, e i tipi che non sono tra questi tre. In un’importazione leggi **I codici trovati non si possono usare qui (un tipo sconosciuto, o MD5).**, oppure il conto dei **non leggibili** in **Codici trovati**.
