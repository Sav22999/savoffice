---
title: Privacy e sicurezza
summary: I codici sono cifrati end to end con il tuo Vault, il server non li può leggere; cosa conserva SavAuthenticator, cosa resta nel browser e come proteggerti meglio.
category: account
order: 20
keywords: privacy, sicurezza, cifratura, end to end, cifrato, server, dati, gdpr, vault, pin, fotocamera, cosa vede il server, informativa
---

SavAuthenticator è fatta perché nessuno tranne te possa leggere i tuoi codici: né il server, né gli amministratori di SavOffice.

## Cifrati end to end

- Ogni codice (il nome del sito, l’account, la chiave, la nota) viene cifrato **nel tuo browser**, prima di partire, con una chiave che viene dal tuo [Vault di SavDrive](help:savauthenticator/vault-pin) e che si apre solo con il PIN o con la password di ripristino del Vault.
- Il server conserva solo blocchi cifrati che non può leggere, e quanti sono. Il PIN e la chiave non arrivano mai al server.
- Ogni modifica (aggiungere, cambiare, eliminare un codice) deve portare una prova che solo il Vault aperto sa produrre: chi non ha aperto il Vault non può cambiare i tuoi codici, nemmeno con la tua sessione.
- I codici a sei cifre vengono generati sul tuo dispositivo.
- Quando il Vault si blocca, i codici e le chiavi spariscono dalla memoria della pagina.

## Cosa resta fuori dal server

- Le immagini, i PDF e i file che usi per importare (un codice QR, l’export di un’altra app) vengono letti nel tuo browser e non vengono mai inviati.
- La fotocamera si usa solo mentre inquadri un codice QR, e solo se lo consenti.
- Nel browser restano solo quante volte hai copiato ogni codice (per l’ordine **Più usati**) e la differenza tra il tuo orologio e quello del server: non vengono mai inviati.
- Per funzionare offline il browser tiene una copia dei codici, cifrati come sul server.

## Cosa conserva SavAuthenticator

Con il tuo account conserva soltanto i codici cifrati (con quando sono stati creati, modificati o messi nel cestino), l’impronta della prova del Vault e le impostazioni: l’ordine, se nascondere i codici, dopo quanto si blocca il Vault, l’aspetto. I codici nel cestino vengono eliminati dopo 30 giorni.

Gli amministratori di SavOffice vedono solo dei numeri, come quanti account usano SavAuthenticator e quanto conserva in tutto: mai i nomi, le chiavi o i codici.

Niente pubblicità, niente profilazione, niente statistiche di terze parti.

## Come proteggerti meglio

- Scegli un PIN di **8 cifre** per il Vault, e tieni la password di ripristino lontana dal telefono ([Il Vault](help:savdrive/vault)).
- Scegli un **blocco automatico** breve in [[menu:Impostazioni > Sicurezza > Blocco automatico]], e premi [[lock-vault]] ([[key:Alt+L]]) quando ti allontani.
- Accendi **Nascondi i codici** se usi SavAuthenticator in pubblico ([Usare e copiare i codici](help:savauthenticator/use-codes#nascondere-i-codici)).
- Tieni i **codici di riserva** di ogni sito e un [backup cifrato](help:savauthenticator/backup) fuori da SavAuthenticator.
- Elimina gli export in chiaro, gli screenshot dei codici QR e i PDF dopo averli importati.
- Su un computer condiviso, esci con [[sign-out]] quando hai finito.

## I tuoi dati

- [[download-data]] in [[menu:Impostazioni > I tuoi dati]]: le impostazioni e i codici come li conserva il server, cifrati.
- [[delete-account]] elimina l’account in tutte le app di SavOffice, codici compresi ([Eliminare l’account](help:savoffice/delete-account)).

Tutti i dettagli sono nell’[informativa sulla privacy di SavAuthenticator](https://www.savoffice.eu/savauthenticator/privacy.html). Vedi anche [Privacy e sicurezza in SavOffice](help:savoffice/privacy-security).
