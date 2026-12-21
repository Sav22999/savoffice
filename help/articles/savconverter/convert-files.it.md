---
title: Convertire più file insieme
summary: Aggiungere file dal dispositivo, da una cartella o da SavDrive, scegliere il formato di ognuno, convertirli tutti e seguire l’avanzamento.
category: create
order: 10
keywords: convertire, più file, tanti file, cartella, trascinare, elenco, tutti in, formato, in blocco, batch, interrompere, riprovare
---

Nella pagina [[convert]] ogni file è una riga: il file, una freccia e il formato in cui diventa. L’elenco tiene fino a 300 file, anche di tipi diversi.

![L’elenco durante la conversione](img:savconverter/list-running "Un file convertito, uno in conversione con la sua barra e uno in attesa")

## Aggiungere i file

- **Trascinali** in qualsiasi punto della pagina: compare **Rilascia i file per convertirli**. Vale anche per le cartelle: entrano i file che contengono.
- Premi [[new]] › **Scegli dal dispositivo**, **Scegli una cartella** o **Scegli da SavDrive**, oppure [[key:Mod+O]].
- Premi uno degli **Strumenti** in alto (**HEIC in JPG**, **Word in PDF**, **Video in GIF**…): si scelgono solo i file che fanno al caso suo, ed entrano nell’elenco già con quel formato ([Usare gli strumenti](help:savconverter/tools)).
- Con l’elenco già pieno, usa **Apri un file** in alto a destra, oppure di nuovo [[new]].
- Da SavDrive, SavPhotos e SavPdfs, con [[convert-savconverter]] ([SavConverter e le altre app](help:savconverter/other-apps)).

I file di sistema come `.DS_Store` o `Thumbs.db` restano fuori da soli. Da una cartella entra solo ciò che SavConverter sa convertire, e un messaggio dice quanti file sono stati esclusi.

## Scegliere il formato

Ogni file arriva con un formato già scelto: il più comune per quel tipo di file, oppure l’ultimo che hai scelto per quel formato. Per cambiarlo apri il menu accanto al file: i formati sono divisi in gruppi, come **Documenti**, **Immagini**, **Animazioni** o **Testo letto dalle immagini (OCR)**. Cosa diventa ogni tipo di file è in [Cosa diventa ogni formato](help:savconverter/formats).

Sotto il file una riga dice cosa tiene la conversione, per esempio **Ogni pagina come immagine** o **Solo l’audio**.

- Con due o più file, **Tutti in…** dà lo stesso formato a tutti. Propone solo i formati che ogni file dell’elenco può diventare.
- [[options]], accanto al formato, apre le scelte di quella conversione: qualità, dimensione, da che secondo… Vedi [Le opzioni di una conversione](help:savconverter/options).
- Con più immagini, **Unisci le immagini in un solo file** le mette in un solo PDF, video o animazione ([Unire più immagini in un solo file](help:savconverter/join-pictures)).

## Convertire

Premi [[convert]] (con più file dice, per esempio, **Converti 12 file**) oppure [[key:Mod+Enter]]. I file si convertono uno alla volta, nell’ordine dell’elenco, e ogni riga dice a che punto è:

| Stato | Cosa significa |
|---|---|
| **In attesa** | aspetta il suo turno |
| **Lettura…** | il file viene aperto |
| **Conversione…** | sta convertendo, con la percentuale quando si conosce |
| **Preparazione del motore…** | il motore di video e audio si scarica, solo la prima volta ([Video e audio](help:savconverter/videos-audio)) |
| **Lettura del testo…** | l’OCR legge il testo delle pagine ([Scansioni e foto](help:savconverter/scans-ocr)) |

Le conversioni vanno avanti anche se passi alla cronologia o alle impostazioni. Alla fine un messaggio dice, per esempio, **12 file convertiti** oppure **10 convertiti, 2 no**. Ogni file convertito mostra la dimensione, il tempo impiegato e i suoi pulsanti: vedi [Scaricare i risultati o salvarli in SavDrive](help:savconverter/results).

> [!note]
> L’elenco resta finché l’app è aperta: se ricarichi la pagina riparte vuoto. Se chiudi la pagina mentre qualcosa è in corso, il browser chiede prima di uscire.

## Fermare, riprovare, togliere

- [[icon:square|Interrompi]] ferma la conversione in corso; su un file in attesa [[icon:x|Interrompi]] lo toglie dalla coda.
- Un file fermato o non riuscito ha **Riprova**; sotto c’è il motivo ([Problemi e domande](help:savconverter/troubleshooting)).
- [[remove]] toglie un file dall’elenco; **Svuota l’elenco** toglie tutti quelli che non sono in corso o in attesa.

## Conversioni sperimentali

Alcune conversioni hanno **sperimentale** nel menu e sotto il file: le tabelle di un PDF in un foglio di calcolo, un foglio di calcolo in PDF, Word o OpenDocument. Prima di partire la finestra **Alcune conversioni sono sperimentali** avvisa che il risultato mantiene il testo e l’impaginazione principale, ma può apparire diverso dall’originale. Premi **Converti comunque** per andare avanti.

## Quello che non si può convertire

- Un file di un tipo che SavConverter non conosce resta nell’elenco con **Questo tipo di file non si può convertire**.
- Una conversione che questo browser non sa fare è in grigio nel menu, con **non in questo browser**, e non parte: vedi [I browser e cosa sanno fare](help:savconverter/browsers).
