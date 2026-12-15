---
title: Backup e ripristino
summary: Perché un backup serve anche se i codici sono già nell’account, come crearne uno cifrato con una tua password, esportare in chiaro e riportare i codici dentro.
category: files
order: 30
keywords: backup, copia di sicurezza, esportare, esporta in chiaro, ripristinare, importare backup, password del backup, file json, otpauth, salvare i codici
---

I tuoi codici sono già nel tuo account, su ogni dispositivo: perdere il telefono non li fa perdere. Un file di backup serve per altri due casi: il giorno in cui il Vault va perso (e con lui la chiave dei codici), o per passare a un’altra app. Tutto è in [[menu:Impostazioni > Backup]].

![Il backup](img:savauthenticator/settings-backup "Impostazioni › Backup, con Backup cifrato, Esporta in chiaro e Importa da un’altra app")

## Il backup cifrato (consigliato)

Un file protetto da una password che scegli tu: si apre in SavAuthenticator, anche senza il Vault con cui erano cifrati i codici.

1. In [[menu:Impostazioni > Backup > Backup cifrato]] premi **Crea il backup**. Se il Vault è bloccato, SavAuthenticator chiede prima il PIN.
2. Scrivi la **Password del backup** (almeno 8 caratteri; una frase lunga è meglio) e di nuovo in **Di nuovo la stessa password**.
3. Premi **Crea il backup**: si scarica il file `savauthenticator-2026-12-14.json` (con la data di oggi) e leggi **24 codici nel file.**

Nel file ci sono i codici di **Codici**, con nomi, note e preferiti; quelli del cestino no.

> [!warning]
> Senza la password del backup nessuno può aprire il file, nemmeno tu. Conserva il file e la password in due posti diversi: per esempio il file in una chiavetta o nel tuo SavDrive, la password in un gestore di password o su carta.

Rifai il backup quando aggiungi codici importanti: il file contiene solo quelli che c’erano quando l’hai creato.

## Riportare dentro un backup

1. Apri il Vault e premi [[new]] › [[import-app]] (o [[menu:Impostazioni > Backup > Importa da un’altra app]]).
2. Trascina il file `savauthenticator-….json` nella finestra.
3. **Un backup di SavAuthenticator** dice quanti codici ha e quando è stato salvato: digita la password scelta allora e premi **Apri**.
4. In **Codici trovati** quelli che hai già sono segnati **già presente**: premi **Aggiungi i codici scelti**.

Il backup si apre anche in un altro account di SavOffice, o dopo aver creato un nuovo Vault: i codici vengono cifrati di nuovo con il Vault di adesso. Con una password sbagliata leggi **Password sbagliata, oppure il file è danneggiato.**

## Esportare in chiaro

Per passare a un’altra app: i link `otpauth://` di ogni codice, uno per riga, che la maggior parte delle altre app importa (Aegis, 2FAS, Ente, Proton…).

1. In [[menu:Impostazioni > Backup > Esporta in chiaro]] premi **Esporta**.
2. Leggi l’avviso **Un file non cifrato?** e premi **Esporta**: si scarica `savauthenticator-2026-12-14-plain.txt`.
3. Importalo subito nell’altra app.

> [!warning]
> Chi apre il file in chiaro può generare tutti i tuoi codici. Importalo subito nell’altra app, poi eliminalo e svuota il cestino del computer. Non tenerlo come backup: per quello c’è il backup cifrato.

## E «Scarica i miei dati»?

[[download-data]], in [[menu:Impostazioni > I tuoi dati]], scarica le impostazioni e i codici come li conserva il server: cifrati con il tuo Vault. Non serve come backup per il giorno in cui il Vault va perso, né per un’altra app: per quello ci sono i due file qui sopra ([Privacy e sicurezza](help:savauthenticator/privacy)).
