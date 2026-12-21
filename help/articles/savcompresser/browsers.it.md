---
title: I browser e cosa serve a ogni tipo di file
summary: Perché ciò che SavCompresser sa fare dipende dal browser, cosa serve a video, foto HEIC, WebP e AVIF, le finestre private e quale browser usare.
category: devices
order: 20
keywords: browser, chrome, edge, firefox, safari, compatibilità, webassembly, finestra privata, incognito, navigazione in incognito, webp, avif, heic, motore, non sa scrivere, memoria, aggiornare
---

SavCompresser comprime tutto nel browser, sul tuo dispositivo: per questo ciò che può fare dipende un po’ dal browser che usi. Con una versione recente di Chrome, Edge, Firefox o Safari funziona tutto.

## Cosa serve a ogni tipo di file

| Per | Cosa serve |
|---|---|
| PDF, JPEG, PNG, documenti | niente di speciale: il browser li riduce da solo |
| video, audio e GIF | il motore di video e audio (FFmpeg, 32 MB), che funziona con WebAssembly; si scarica la prima volta ([Video e audio](help:savcompresser/videos-audio)) |
| foto HEIC e TIFF | un lettore che si carica la prima volta che apri una di queste foto |
| scrivere WebP | il browser stesso; dove non lo sa fare, come Safari, lo fa il motore di video e audio |
| scrivere AVIF | il browser stesso; dove non lo sa fare, il risultato diventa WebP o JPEG |

## I messaggi del browser

| Messaggio | Cosa fare |
|---|---|
| **Il motore non si è potuto avviare in questo browser.** | il motore usa WebAssembly, che alcune estensioni o impostazioni di sicurezza bloccano: prova una finestra senza estensioni, o un altro browser |
| **Il motore non si è potuto scaricare: controlla la connessione e riprova.** | il motore si scarica con la connessione: riprova quando c’è |
| **Questo browser non sa scrivere quel formato.** | aggiorna il browser, o prova un altro browser |
| **Questo file non si può leggere.** | il browser non sa aprire quella variante di immagine: salvala di nuovo nel programma che l’ha creata ([Immagini e foto](help:savcompresser/pictures)) |

## Dove resta il motore

Il motore resta nello spazio che il browser dà al sito di SavOffice, insieme a SavConverter. Lo vedi e lo togli in [[menu:Impostazioni > Motore]] ([Impostazioni di SavCompresser](help:savcompresser/settings)).

- **In una finestra privata** (in incognito) il browser può non conservarlo, o lo dimentica quando chiudi la finestra: si scarica di nuovo la volta dopo.
- **Se cancelli i dati del sito** dalle impostazioni del browser, vanno via il motore e la copia dell’app per l’uso offline.
- **Ogni browser ha il suo**: con due browser sullo stesso computer, il motore si scarica in ognuno.

## Telefono o computer

- La compressione usa il processore e la memoria del dispositivo. Un video lungo va molto più veloce su un computer, che ha anche più memoria di un telefono.
- Sul telefono tieni SavCompresser aperto e in primo piano: un browser in secondo piano rallenta, o ferma, la pagina.
- Con molti risultati da scaricare il browser può chiedere se consentire i download multipli: consentili per SavCompresser. Se chiede dove salvare ogni file, il file successivo aspetta la tua risposta.

## Aprire i file con SavCompresser

Con l’app installata dal browser sul computer, **Apri con** › SavCompresser manda un file del dispositivo nell’elenco da comprimere. Lo permettono i browser come Chrome ed Edge ([SavCompresser sul telefono, installato e offline](help:savcompresser/phone-offline)). Sul computer c’è anche [SavOffice per il computer](help:savoffice/desktop-app).
