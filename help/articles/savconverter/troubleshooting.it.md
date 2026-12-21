---
title: Problemi e domande
summary: Cosa fare quando un file non si converte, il motore non parte, un formato è in grigio, il risultato non va in SavDrive o compare un errore.
category: problems
order: 10
keywords: problemi, errore, non si converte, danneggiato, password, motore, troppo grande, in grigio, non in questo browser, savdrive, spazio, ocr, domande
---

## Un file non entra o non si può convertire

| Messaggio | Cosa fare |
|---|---|
| **Questo tipo di file non si può convertire** | SavConverter non conosce quel formato: vedi [Cosa diventa ogni formato](help:savconverter/formats) |
| **Non in questo browser** / **non in questo browser** | il browser non sa fare quella conversione: vedi [I browser e cosa sanno fare](help:savconverter/browsers) |
| **L’elenco contiene al massimo 300 file** | converti questi, poi premi **Svuota l’elenco** e aggiungi gli altri |
| **Questo file non può diventare quel formato.** | scegli un altro formato nel menu del file |
| **Questo file è troppo grande per essere convertito qui.** | dividi il file, o convertine una parte alla volta: i limiti sono in [Limiti e cose che non fa](help:savconverter/limits) |

## La conversione non riesce

| Messaggio | Cosa fare |
|---|---|
| **Questo file è danneggiato o non si può leggere.** / **Questo file non si può leggere.** | aprilo nella sua app per controllarlo, poi salvalo di nuovo |
| **Questo PDF è danneggiato o non si può leggere.** | prova **Ripara PDF** negli [strumenti di SavPdfs](help:savpdfs/pdf-tools) |
| **Questo PDF è protetto da password: aprilo prima in SavPdfs.** | il PDF chiede la sua password: aprilo in SavPdfs |
| **In questo PDF non c’è testo…** | è una scansione: nelle [[options]] scegli **Pagine scansionate (OCR)** › **Quando non c’è testo** o **Sempre** ([Scansioni e foto](help:savconverter/scans-ocr)) |
| **Questo file è danneggiato, oppure il suo formato non è riconosciuto.** | il video o l’audio non si legge: prova con un altro file |
| **In questo file non c’è video.** / **In questo file non c’è audio.** | il file non ha quella parte: scegli un altro formato |
| **Questo browser non sa scrivere quel formato.** | scegli un altro formato |
| **La conversione non è riuscita.** | premi **Riprova**; se succede ancora, prova un altro formato o altre [opzioni](help:savconverter/options) |

Altri messaggi sono negli articoli di ogni tipo di file: [Convertire i sottotitoli](help:savconverter/subtitles), [Contatti e calendari](help:savconverter/contacts-calendars), [Fogli di calcolo, CSV e JSON](help:savconverter/spreadsheets-data), [Lavagne, diagrammi, quaderni e attività](help:savconverter/other-formats), [Spartiti](help:savconverter/scores), [Fare una GIF da un video](help:savconverter/video-to-gif).

## Il motore di video e audio

| Messaggio | Cosa fare |
|---|---|
| **Il motore non si è potuto scaricare: controlla la connessione e riprova.** | il motore (32 MB) si scarica la prima volta: serve la connessione |
| **Il motore non si è potuto avviare in questo browser.** | prova senza estensioni o con un altro browser ([I browser e cosa sanno fare](help:savconverter/browsers)) |
| **Il motore si è fermato all’improvviso: riprova.** | premi **Riprova**; con un video molto grande prova una **Dimensione** più bassa |
| **Non c’è abbastanza spazio libero su questo dispositivo per il risultato: libera un po’ di spazio e riprova.** | il risultato si scrive sul disco: serve spazio libero quanto il video, più o meno |
| **Il risultato è troppo grande per la memoria di questo browser: prova con Chrome, Edge, Firefox o SavOffice per il computer, oppure scegli una risoluzione più bassa.** | questo browser non può scrivere il risultato sul disco (per esempio una finestra privata): usa uno di quelli o una **Dimensione** più bassa |

## SavDrive

| Messaggio | Cosa fare |
|---|---|
| **SavDrive ora non è raggiungibile: accedi a SavDrive e riprova.** | apri [SavDrive](app:savdrive), controlla di essere dentro, poi premi di nuovo **Salva in SavDrive** |
| **Non c’è abbastanza spazio in SavDrive** | libera spazio: è uno solo per tutte le app ([Lo spazio di SavOffice](help:savoffice/storage-space)) |
| **Per questo serve un account** | SavDrive funziona con un account: [Usare SavConverter senza account](help:savconverter/without-account) |
| **2 file di SavDrive non si sono aperti: accedi a SavDrive e riprova** | i file mandati da SavDrive non sono arrivati: controlla di essere dentro SavDrive, poi premi di nuovo [[convert-savconverter]] |

## Domande

**I miei file vengono caricati da qualche parte?** No: si convertono nel browser. Escono dal dispositivo solo se salvi il risultato in SavDrive ([Privacy](help:savconverter/privacy)).

**Dove trovo un file convertito ieri?** Se l’hai scaricato, nella cartella dei download del dispositivo che l’ha scaricato; se l’hai salvato in SavDrive, nella cartella **SavConverter**. La [cronologia](help:savconverter/history) dice dov’è andato.

**Perché la prima conversione di un video è lenta?** Il motore si scarica la prima volta (32 MB); dopo resta sul dispositivo ([Video e audio](help:savconverter/videos-audio)).

**Il PDF convertito in Word non è uguale all’originale.** Da un PDF si prende il testo con i paragrafi, non l’impaginazione esatta. Per tenere le pagine come sono, scegli un formato di **Pagine come immagini**, o **PDF con testo ricercabile** se ti serve solo cercare il testo ([Convertire un PDF](help:savconverter/convert-pdf)).

**Posso convertire un MP4 in MP4, o un PDF in PDF?** No: un file non diventa il suo stesso formato, tranne il **PDF con testo ricercabile**. Per un file più leggero nello stesso formato c’è SavCompresser ([Limiti e cose che non fa](help:savconverter/limits)).

**L’elenco è sparito.** L’elenco vive finché l’app è aperta: ricaricando la pagina riparte vuoto. I risultati già scaricati o salvati in SavDrive restano.

Non hai trovato la risposta? Vedi [Stato dei servizi e assistenza](help:status-and-support).
