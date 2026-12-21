---
title: Problemi e domande
summary: Cosa fare quando un file non diventa più piccolo, non si legge, il motore non si scarica o non parte, un video molto grande si ferma, o un formato resta fuori.
category: problems
order: 10
keywords: problemi, errore, non più piccolo, originale mantenuto, non si legge, danneggiato, password, motore, non scaricato, video grande, memoria, doc, xls, ppt, svg, raw, savdrive, spazio, dimensione obiettivo, finestra privata, conferma email, domande
---

## Il file non è più piccolo

La riga dice **Originale mantenuto**: il risultato non sarebbe stato più piccolo del file di almeno l’1%, quindi SavCompresser ha tenuto l’originale com’è ([I livelli di qualità](help:savcompresser/levels)).

| Messaggio | Cosa fare |
|---|---|
| **Il file compresso non era più piccolo (o lo era di meno dell’1%): l’originale resta com’è.** | il file era già ben compresso: scegli un livello più basso e premi di nuovo [[compress]] |
| **Da questo file non si può togliere nulla senza perdere qualità: prova un livello più basso.** | con **Qualità originale** questo file non ha nulla da cedere (un AVIF, una foto HEIC, una GIF, alcuni video): scegli **Alta qualità** o più bassa |
| **Questo file non si è potuto ottimizzare: resta l’originale.** | l’interno del file non è ciò che dice il suo nome: prova un livello più basso, o salvalo di nuovo nel programma che l’ha creato |

Una foto già passata da un’app di chat, o un video già ridotto, ha spesso poco da cedere anche con **Bassa qualità**.

## Un file non entra

| Messaggio | Cosa fare |
|---|---|
| **Questo tipo di file non si può comprimere qui** / **Questi file non si possono comprimere qui.** | SavCompresser non conosce quel formato: vedi [Cosa resta fuori](#cosa-resta-fuori) qui sotto |
| **L’elenco contiene al massimo 300 file.** | comprimi questi, poi premi **Svuota l’elenco** e aggiungi gli altri |
| **Questo file non si può comprimere.** | il formato del file non è riconosciuto: controlla la sua estensione |

## La compressione non riesce

| Messaggio | Cosa fare |
|---|---|
| **Questo file è danneggiato o non si può leggere.** / **Questo file non si può leggere.** | aprilo nella sua app o nel suo programma per controllarlo, poi salvalo di nuovo |
| **Questo PDF è danneggiato o non si può leggere.** | prova **Ripara PDF** negli [strumenti di SavPdfs](help:savpdfs/pdf-tools) |
| **Questo PDF è protetto da password: toglila prima in SavPdfs.** | aprilo in [SavPdfs](app:savpdfs), togli la password, poi comprimilo qui ([I PDF](help:savcompresser/pdf)) |
| **Il motore dei PDF non si è potuto caricare.** | controlla la connessione e ricarica la pagina |
| **Questo file è danneggiato, oppure il suo formato non è riconosciuto.** | il video o l’audio non si legge: prova con un altro file |
| **In questo file non c’è video.** / **In questo file non c’è audio.** | il file non ha quella parte: controlla che sia il file giusto |
| **Questo browser non sa scrivere quel formato.** | prova un altro browser: un Chrome, Edge, Firefox o Safari recente ([I browser e cosa serve a ogni tipo di file](help:savcompresser/browsers)) |
| **La compressione non è riuscita.** | premi **Riprova**; se succede ancora, prova un altro livello |

## Il motore di video e audio

| Messaggio | Cosa fare |
|---|---|
| **Il motore non si è potuto scaricare: controlla la connessione e riprova.** | il motore (32 MB) si scarica la prima volta: serve la connessione. Scaricalo prima in [[menu:Impostazioni > Motore]] |
| **Il motore non si è potuto avviare in questo browser.** | il motore usa WebAssembly, che alcune estensioni o impostazioni di sicurezza bloccano: prova una finestra senza estensioni, o un altro browser |

Se il motore si scarica di nuovo ogni volta, forse usi una finestra privata, o il browser cancella i dati del sito quando lo chiudi ([I browser e cosa serve a ogni tipo di file](help:savcompresser/browsers)).

## I video molto grandi

Un video viene compresso dal processore del dispositivo, nel browser: uno lungo può richiedere molti minuti, di più su un telefono. Tieni la pagina aperta e in primo piano finché finisce.

Se un video molto grande finisce con **La compressione non è riuscita.**, SavCompresser l’ha già riprovato da solo un’altra volta con un motore nuovo. Allora:

1. Premi **Riprova**, con solo quel video nell’elenco.
2. Scegli **Bassa qualità**: il video diventa al massimo 720p, e al motore serve meno memoria.
3. Comprimilo da un computer, che ha più memoria di un telefono.

Vedi [Video e audio](help:savcompresser/videos-audio).

## SavDrive

| Messaggio | Cosa fare |
|---|---|
| **SavDrive non è raggiungibile ora.** | apri [SavDrive](app:savdrive), controlla di essere dentro, poi premi di nuovo **Salva in SavDrive** |
| **Non c’è abbastanza spazio in SavDrive** | libera spazio: è uno solo per tutte le app ([Lo spazio di SavOffice](help:savoffice/storage-space)) |
| **Per questo serve un account** | SavDrive funziona con un account: [Usare SavCompresser senza account](help:savcompresser/without-account) |
| **2 file di SavDrive non si sono aperti: accedi a SavDrive e riprova** | accedi a SavDrive, poi scegli di nuovo i file ([SavCompresser e le altre app](help:savcompresser/other-apps)) |

## Cosa resta fuori

- **DOC, XLS e PPT**, i file delle vecchie versioni di Office: nel browser non c’è modo di riscriverli senza perdere qualcosa. Trasformali in DOCX, XLSX o PPTX con [SavConverter](app:savconverter), poi comprimili ([Word, Excel, PowerPoint e altri documenti](help:savcompresser/documents)).
- **SVG**, **ICO** e le foto **RAW** delle fotocamere.
- Dentro i PDF, le immagini a colori CMYK, con una tavolozza o in bianco e nero, e le scansioni in bianco e nero (CCITT, JBIG2): restano come sono ([I PDF](help:savcompresser/pdf)).
- Dentro documenti e presentazioni, i video e gli audio, e le immagini che non sono JPEG o PNG.
- Una **dimensione obiettivo**, come «sotto i 2 MB», non si può ancora chiedere: scegli un livello più basso e guarda il risultato ([Ridurre un file per l’email o sotto un limite](help:savcompresser/email-size)).

## Entrare

| Messaggio | Cosa fare |
|---|---|
| **Conferma la tua email per continuare** | apri il link che ti abbiamo mandato per email; se non lo vedi, guarda nello spam o premi **Invia di nuovo il link** ([Accedere a SavOffice](help:savoffice/sign-in)) |
| **SavCompresser non è ancora aperta** | per un po’ SavCompresser è aperta solo agli amministratori di SavOffice, e tornerà a tutti quando sarà pronta: premi **Torna a SavOffice** |

## Domande

**I miei file vengono caricati da qualche parte?** No: si comprimono nel browser. Escono dal dispositivo solo se salvi il risultato in SavDrive ([Privacy](help:savcompresser/privacy)).

**La foto dice ancora dove è stata scattata?** Con **Qualità originale** le foto HEIC e AVIF restano come sono, e un risultato quasi uguale all’originale lascia l’originale: vedi [Togliere la posizione e i dati nascosti dai file](help:savcompresser/remove-metadata).

**L’originale viene cambiato?** No: SavCompresser crea sempre un file nuovo, con **(compresso)** nel nome. L’originale resta sul tuo dispositivo o in SavDrive.

**Dove trovo un file compresso ieri?** Se l’hai scaricato, nella cartella dei download del dispositivo che l’ha scaricato; se l’hai salvato in SavDrive, nella cartella **SavCompresser**. La [cronologia](help:savcompresser/history) dice dov’è andato.

**Perché la prima compressione di un video è lenta?** Il motore si scarica la prima volta (32 MB); dopo resta nel browser, anche per SavConverter ([Video e audio](help:savcompresser/videos-audio)).

**Perché il totale non è cambiato?** Contano solo i file diventati più piccoli, con un account e la connessione. Un file di cui è rimasto l’originale non ha risparmiato nulla ([La cronologia e il totale compresso](help:savcompresser/history)).

**L’elenco è sparito.** L’elenco vive finché l’app è aperta: ricaricando la pagina riparte vuoto. I risultati già scaricati o salvati in SavDrive restano.

Non hai trovato la risposta? Vedi [Stato dei servizi e assistenza](help:status-and-support).
