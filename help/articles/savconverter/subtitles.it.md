---
title: Convertire i sottotitoli
summary: SRT, WebVTT, ASS/SSA e SBV di YouTube da un formato all’altro o in testo semplice, e i sottotitoli contenuti in un video.
category: create
order: 82
keywords: sottotitoli, srt, vtt, webvtt, ass, ssa, sbv, youtube, didascalie, captions, subrip, estrarre sottotitoli, sottotitoli da video, trascrizione, dialoghi
---

SavConverter legge e scrive i sottotitoli nel browser, con i loro tempi: **SRT** (SubRip), **WebVTT**, **ASS** (Advanced SubStation, anche i vecchi `.ssa` in lettura) e **SBV** (YouTube).

## Da un formato all’altro

1. Aggiungi il file di sottotitoli.
2. Nel menu accanto al file scegli SRT, VTT, ASS o SBV (gruppo **Sottotitoli**), oppure TXT (gruppo **Documenti**).
3. Premi [[convert]].

Per il web serve spesso WebVTT: lo strumento **Sottotitoli in VTT** prende SRT, ASS e SBV e li mette nell’elenco già in VTT ([Usare gli strumenti](help:savconverter/tools)). Le conversioni di sottotitoli non hanno [[options]].

## Cosa resta

- I tempi di ogni battuta, al millesimo di secondo (ASS li tiene al centesimo).
- Il testo, con le righe come sono, e il corsivo, il grassetto e il sottolineato. In SBV e in TXT resta solo il testo.
- Non restano i colori, le posizioni, i caratteri e gli stili di un ASS: il nuovo ASS ha uno stile semplice, bianco con il bordo nero.

In **TXT** restano **Solo le parole, riga dopo riga**: una battuta per riga, senza tempi, per leggere o copiare i dialoghi.

## I sottotitoli di un video

Un video che contiene dei sottotitoli scritti come testo, come spesso un MKV o un MP4, li dà in SRT, VTT o ASS (gruppo **Sottotitoli** nel menu del video): SavConverter prende **I primi sottotitoli contenuti nel video, se ci sono**. Serve il motore di video e audio ([Video e audio](help:savconverter/videos-audio)).

- Se il video ha più lingue, arriva la prima.
- **I sottotitoli di questo video sono immagini, non testo: non si possono convertire.**: è il caso di quelli dei DVD e dei Blu-ray.
- **Nessun sottotitolo trovato.**: il video non ne ha.

## Se non funziona

- **Nessun sottotitolo trovato.**: il file è vuoto, o non è nel formato che dice la sua estensione.
- **Questo file è troppo grande per essere convertito qui.**: un file di sottotitoli può arrivare a 20 MB.
