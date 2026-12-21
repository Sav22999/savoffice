---
title: Backup ed esportazione
summary: Un backup cifrato con una password tua, foto comprese, da ripristinare anche senza il Vault; esportare il diario in Markdown o JSON.
category: files
order: 10
keywords: backup, copia di sicurezza, ripristinare, ripristino, esportare, markdown, json, scaricare, password, foto, file
---

Il diario è già nel tuo account, su ogni dispositivo. Un file serve per il giorno in cui il Vault va perso, per portare il diario in un altro account, o per leggerlo altrove. Tutto è in [[menu:Impostazioni > Backup]]; se il Vault è bloccato, prima ti viene chiesto il PIN.

Nei file vanno le pagine del diario, non quelle nel [cestino](help:savdiary/favourites-trash).

![Il backup](img:savdiary/settings-backup "Impostazioni › Backup, con Backup cifrato, Markdown, JSON e Ripristina un backup")

## Backup cifrato

1. Premi **Crea il backup** accanto a **Backup cifrato**.
2. Scegli una password per il file, almeno 8 caratteri (una frase lunga è meglio), e ripetila.
3. Lascia attivo **Anche le foto (un file più grande)** se vuoi le foto nel file.
4. Premi **Crea il backup**. Con le foto, SavDiary le apre una per una (**Apro 12 foto per il backup…**): aspetta che finisca.
5. Viene scaricato il file `savdiary-<data>-backup.json`, e leggi quante pagine contiene.

Il file è cifrato con la tua password, non con il Vault: si apre anche se il Vault viene eliminato o reimpostato. Senza la password, però, nessuno può aprirlo, nemmeno tu. Conserva il file e la password in due posti diversi.

## Ripristinare un backup

1. Premi **Ripristina un backup** e scegli il file `…-backup.json`.
2. La finestra **Un backup di SavDiary** dice quante pagine contiene e di che giorno è: digita la password scelta quando è stato creato e premi **Apri**.
3. Le pagine del file che non ci sono ancora vengono cifrate con il tuo Vault e aggiunte, con le loro foto (**Ripristino 40 pagine…**). Le pagine già presenti restano come sono: un ripristino non sovrascrive mai niente.

Puoi ripristinare un backup anche in un altro account, con un altro Vault: è il modo per portarci il diario. Le foto ripristinate contano nel limite di 1 GB.

## Markdown e JSON

Premi **Esporta** accanto al formato che vuoi, poi conferma nella finestra **Un file non cifrato?**.

- **Markdown, da leggere** (`savdiary-<data>.md`): ogni pagina come testo, dalla più vecchia, con il giorno, l’ora, il titolo, umore, emozioni e gli altri campi; si apre con qualsiasi editor di testo e si stampa.
- **JSON, per altri programmi** (`savdiary-<data>-plain.json`): ogni pagina come dati.

Questi file non si possono ripristinare in SavDiary: per quello serve il backup cifrato.

> [!warning]
> I file Markdown e JSON non sono cifrati e non contengono le foto: chi li apre legge tutto il tuo diario. Tienili in un posto sicuro ed eliminali quando non ti servono più.
