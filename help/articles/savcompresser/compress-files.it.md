---
title: Comprimere più file insieme
summary: Aggiungere file dal dispositivo, da una cartella o da SavDrive, scegliere un livello per tutti o per un solo file, comprimerli, seguire l’avanzamento, fermare e comprimere di nuovo.
category: create
order: 10
keywords: comprimere, più file, tanti file, cartella, trascinare, elenco, qualità per tutti, livello, in blocco, batch, interrompere, fermare, riprovare, comprimere di nuovo
---

Nella pagina [[compress]] ogni file è una riga: il file con la sua dimensione, il suo livello di qualità e, quando ha finito, la dimensione che ha ora. L’elenco tiene fino a 300 file, anche di tipi diversi.

![L’elenco durante la compressione](img:savcompresser/list-running "Un file compresso, uno in compressione con la sua barra e uno in attesa")

## Aggiungere i file

- **Trascinali** in qualsiasi punto della pagina: compare **Rilascia i file per ridurli**. Vale anche per le cartelle: entrano i file che contengono.
- Premi [[new]] › **Scegli dal dispositivo**, **Scegli una cartella** o **Scegli da SavDrive**, oppure [[key:Mod+O]].
- Premi uno degli **Strumenti** in alto: **PDF**, **Immagini**, **Video**, **Audio** o **Documenti** fanno scegliere solo i file di quel tipo; **Qualità intatta**, **Per l’email** e **Il più leggero possibile** qualsiasi file, già con il suo livello.
- Con l’elenco già pieno, usa **Apri un file** in alto a destra, oppure di nuovo [[new]].
- Da SavDrive e SavPhotos, con [[compress-savcompresser]] ([SavCompresser e le altre app](help:savcompresser/other-apps)).

I file di sistema come `.DS_Store` o `Thumbs.db` restano fuori da soli. Da una cartella entra solo ciò che SavCompresser sa ridurre, e un messaggio dice quanti file sono stati esclusi.

## Scegliere il livello

Ogni file arriva con il livello scelto per ultimo per tutti i file (**Media qualità** la prima volta). Cosa fa ogni livello è in [I livelli di qualità](help:savcompresser/levels).

- **Qualità per tutti**, sopra l’elenco, dà lo stesso livello a ogni file: **Originale**, **Alta**, **Media** o **Bassa**. La riga sotto i pulsanti dice cosa fa quel livello. Il livello che scegli qui è anche quello che ricevono i file successivi.
- Il menu accanto a un file cambia il livello solo di quel file: **Qualità originale**, **Alta qualità**, **Media qualità** o **Bassa qualità**. Così, nello stesso elenco, un video grande può andare a **Bassa qualità** e le foto ad **Alta qualità**.

Quando il risultato cambia formato, una freccia sotto il livello lo dice, per esempio **→ MP3** per un WAV o **→ JPG** per una foto HEIC.

## Comprimere

Premi [[compress]] (con più file dice, per esempio, **Comprimi 12 file**) oppure [[key:Mod+Enter]]. I file si comprimono uno alla volta, nell’ordine dell’elenco, e ogni riga dice a che punto è:

| Stato | Cosa significa |
|---|---|
| **In attesa** | aspetta il suo turno |
| **Lettura…** | il file viene aperto |
| **Compressione…** | sta comprimendo, con la percentuale quando si conosce |
| **Download del motore…** | il motore di video, audio e GIF si scarica, solo la prima volta ([Video e audio](help:savcompresser/videos-audio)) |
| **Avvio del motore…** | il motore si prepara per il file |

Le compressioni vanno avanti anche se passi alla cronologia o alle impostazioni. Ogni file finito mostra le due dimensioni e di quanto si è ridotto: vedi [Scaricare i risultati o salvarli in SavDrive](help:savcompresser/results).

Con due o più file finiti, una riga sopra l’elenco li somma, per esempio **Da 120 MB a 31 MB: 74% in meno**. Alla fine un messaggio dice, per esempio, **12 file compressi, 74% in meno in tutto.** oppure **10 file compressi; non riusciti: 2.**

> [!note]
> L’elenco resta finché l’app è aperta: se ricarichi la pagina riparte vuoto. Se chiudi la pagina mentre qualcosa è in corso, il browser chiede prima di uscire.

## Comprimere di nuovo con un altro livello

Il risultato non ti convince? Scegli un altro livello per quel file (o un’altra **Qualità per tutti**) e premi di nuovo [[compress]]: si comprimono di nuovo solo i file di cui hai cambiato il livello. Quando tutto l’elenco è già compresso leggi **Tutto l’elenco è già compresso: cambia un livello per rifarlo.**

Quando cambi il livello, il risultato di prima lascia la riga: scaricalo o salvalo prima, se vuoi tenerlo.

## Fermare, riprovare, togliere

- [[icon:square|Interrompi]] ferma la compressione in corso; su un file in attesa [[icon:x|Interrompi]] lo toglie dalla coda. La riga dice **Annullato**.
- Un file fermato o non riuscito ha **Riprova**; sotto c’è il motivo ([Problemi e domande](help:savcompresser/troubleshooting)).
- [[remove]] toglie un file dall’elenco; **Svuota l’elenco** toglie tutti quelli che non sono in corso o in attesa.

## Quello che non si può comprimere

Un file di un tipo che SavCompresser non conosce resta nell’elenco con **Questo tipo di file non si può comprimere qui**; se nessuno dei file che hai aggiunto si può comprimere leggi **Questi file non si possono comprimere qui.** Cosa resta fuori, e perché, è in [Problemi e domande](help:savcompresser/troubleshooting).
