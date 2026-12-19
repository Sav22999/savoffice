---
title: Backup ed esportazione
summary: Un backup cifrato con una password tua, foto comprese, da ripristinare anche senza il Vault; esportare il diario in Markdown o JSON.
category: files
order: 10
keywords: backup, copia di sicurezza, ripristinare, ripristino, esportare, markdown, json, scaricare, password, foto, file
---

Il diario è già nel tuo account, su ogni dispositivo. Un file serve per il giorno in cui il Vault va perso, o per leggerlo altrove. Tutto è in [[menu:Impostazioni > Backup]].

![Il backup](img:savdiary/settings-backup "Impostazioni › Backup, con Backup cifrato, Markdown, JSON e Ripristina un backup")

## Backup cifrato

1. Premi **Crea il backup** accanto a **Backup cifrato**.
2. Scegli una password per il file, almeno 8 caratteri (una frase lunga è meglio), e ripetila.
3. Lascia attivo **Anche le foto (un file più grande)** se vuoi le foto nel file.
4. Viene scaricato il file `savdiary-<data>-backup.json`.

Il file è cifrato con la tua password, non con il Vault: si apre anche se il Vault viene eliminato o reimpostato. Senza la password, però, nessuno può aprirlo, nemmeno tu. Conserva il file e la password in due posti diversi.

## Ripristinare un backup

1. Apri il Vault, poi premi **Ripristina un backup** e scegli il file.
2. Digita la password scelta quando è stato creato.
3. Le pagine del file che non ci sono ancora vengono cifrate con il tuo Vault e aggiunte, con le loro foto. Le pagine già presenti restano come sono.

## Markdown e JSON

- **Markdown, da leggere**: ogni pagina come testo, dalla più vecchia, con umore, emozioni e gli altri campi; si apre con qualsiasi editor di testo e si stampa.
- **JSON, per altri programmi**: ogni pagina come dati.

> [!warning]
> I file Markdown e JSON non sono cifrati e non contengono le foto: chi li apre legge tutto il tuo diario. Tienili in un posto sicuro ed eliminali quando non ti servono più.
