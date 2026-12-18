---
title: Privacy e sicurezza
summary: Cosa vede il server di SavDiary, come sono cifrate pagine e foto, cosa succede se qualcuno entra nel tuo account e cosa resta quando elimini l’account.
category: account
order: 10
keywords: privacy, sicurezza, cifratura, end to end, server, dati sanitari, salute, chi può leggere, eliminare account, aes
---

Un diario è la cosa più personale che si possa scrivere. Per questo SavDiary lo cifra **end-to-end**: solo tu, con il PIN del tuo Vault, puoi leggerlo.

## Cosa è cifrato

Nel tuo browser, prima di partire, vengono cifrati con AES-256-GCM e una chiave che viene dal [Vault di SavOffice](help:savdiary/vault-pin):

- il giorno, l’ora, il titolo e il testo di ogni pagina;
- umore, emozioni, corpo, colore, energia, sonno, meteo, luoghi, persone e tag;
- le foto e le loro miniature.

Le pagine cifrate hanno tutte una lunghezza arrotondata, così nemmeno la lunghezza di un testo si capisce bene.

## Cosa vede il server

Solo blocchi cifrati, quante pagine e foto hai, quanto spazio occupano e quando sono state salvate. Non vede di che giorno parla una pagina, cosa c’è scritto, come stavi o chi c’era. Nemmeno gli amministratori di SavOffice possono leggerlo.

## Se qualcuno entra nel tuo account

Senza il PIN del Vault non legge niente. E ogni modifica chiede la prova che il Vault è aperto: una sessione rubata non basta per cambiare o cancellare le tue pagine. Proteggi comunque l’account con la [verifica in due passaggi](help:savoffice/two-step).

## Sul dispositivo

Per leggere il diario offline, il browser tiene una copia delle pagine **cifrate**: senza il Vault aperto restano illeggibili. Le pagine decifrate restano solo nella memoria della pagina, finché il Vault è aperto.

## Quando elimini l’account

Il diario se ne va con l’account, ogni pagina e ogni foto. Se vuoi conservarlo, prima fai un [backup cifrato](help:savdiary/backup).

> [!note]
> Ciò che scrivi può riguardare la tua salute o i tuoi sentimenti. SavDiary non è un servizio medico né di supporto psicologico: se stai male, parlane con una persona di fiducia o con un professionista. L’informativa sulla privacy di SavDiary è nella [pagina dell’app](app:savdiary).
