---
title: Spartiti: SavScores e MusicXML
summary: Uno spartito di SavScores o un file MusicXML in PDF da stampare, in MIDI da suonare, in un’immagine per pagina, o l’uno nell’altro.
category: create
order: 86
keywords: spartito, partitura, musica, note, savscores, savsco, musicxml, mxl, midi, mid, musescore, finale, sibelius, dorico, stampare spartito
---

SavConverter legge gli spartiti di SavScores (`.savsco`) e i file MusicXML (`.musicxml`, e `.mxl` compressi), il formato che si scambiano MuseScore, Finale, Sibelius e Dorico. Li legge e li disegna come fa SavScores, nel browser.

## Cosa diventa uno spartito

| Formato | Gruppo nel menu | Cosa ottieni |
|---|---|---|
| MusicXML (da un `.savsco`) | **Altre app di SavOffice** | **Per MuseScore, Finale, Sibelius e Dorico** |
| `.savsco` (da un MusicXML) | **Altre app di SavOffice** | uno spartito da aprire e modificare in SavScores |
| PDF | **Documenti** | **Le pagine dello spartito, pronte da stampare** |
| MIDI | **Audio** | **Le note, da suonare in altri programmi di musica** |
| PNG, JPG, WebP, SVG | **Pagine come immagini** | **Ogni pagina, come immagine**; più pagine arrivano in uno ZIP |

Quando aggiungi uno spartito, il formato già scelto è l’altro dei due: MusicXML per un `.savsco`, `.savsco` per un MusicXML (oppure l’ultimo che hai scelto per quel formato).

## Convertire uno spartito

1. Aggiungi il file: trascinalo sulla pagina, oppure [[new]] › **Scegli dal dispositivo** o **Scegli da SavDrive**.
2. Nel menu accanto al file scegli il formato.
3. Premi [[convert]].

Le conversioni degli spartiti non hanno [[options]]: le pagine sono impaginate come in SavScores.

> [!note]
> Un MIDI non è una registrazione: contiene le note, che il programma che lo apre suona con i suoi strumenti. Per stampare o condividere lo spartito scegli PDF.

## Aprire il risultato

Nel [[more]] del risultato, **Apri in SavScores** apre un `.savsco` o un MusicXML in SavScores; un PDF si apre in SavPdfs ([Scaricare i risultati o salvarli in SavDrive](help:savconverter/results)). Per sentire lo spartito, aprilo in SavScores: vedi [Ascoltare lo spartito](help:savscores/play) e [SavScores e le altre app](help:savscores/with-other-apps).

## Se non funziona

- **Questo file è danneggiato o non si può leggere.**: il file non è uno spartito valido. Aprilo nel programma che l’ha fatto ed esportalo di nuovo in MusicXML.
- **In questo file non c’è niente di disegnato.**: lo spartito non ha pagine da trasformare in immagini.
