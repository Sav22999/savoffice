---
title: I livelli di qualità
summary: Qualità originale, alta, media e bassa: cosa fa ogni livello a PDF, immagini, video, audio e documenti, e quale scegliere.
category: features
order: 10
keywords: livello, qualità, qualità originale, senza perdita, lossless, alta, media, bassa, quanto più piccolo, risoluzione, bit rate, qualità jpeg, quale livello
---

SavCompresser ha gli stessi quattro livelli per ogni tipo di file, dal risultato più grande al più piccolo. Ne scegli uno per tutti i file con **Qualità per tutti**, oppure uno per ogni file dal menu accanto a lui ([Comprimere più file insieme](help:savcompresser/compress-files)).

![I livelli](img:savcompresser/levels-bar "Qualità per tutti sopra l’elenco, con la riga che spiega il livello, e il menu del livello di un file aperto")

## I quattro livelli

- **Qualità originale**: file più grande: non si perde nulla, va via solo ciò che nessuno vede (metadati, miniature, parti inutilizzate).
- **Alta qualità**: file più grande: riscritto ad alta qualità, la differenza si nota appena.
- **Media qualità**: dimensione media: adatta per condividere e per l’email; immagini e video grandi vengono rimpiccioliti.
- **Bassa qualità**: file più piccolo: la qualità cala in modo visibile, per quando conta solo il peso.

I nuovi file partono con **Media qualità**, poi con il livello che hai scelto per ultimo per tutti i file. Puoi sceglierlo anche in [[menu:Impostazioni > Compressione > Livello dei nuovi file]].

## Cosa fa ogni livello

| Tipo | Qualità originale | Alta qualità | Media qualità | Bassa qualità |
|---|---|---|---|---|
| **PDF** | tolte le parti inutilizzate, le miniature delle pagine e i dati privati dei programmi, il resto impacchettato meglio | + le immagini all’interno in JPEG all’80%, al massimo 3000 px | JPEG al 65%, al massimo 2000 px | JPEG al 45%, al massimo 1300 px |
| **JPEG, WebP, AVIF** | tolti metadati, commenti e miniature (colori e orientamento restano); l’AVIF resta com’è | 82%, dimensione piena | 70%, al massimo 2560 px | 50%, al massimo 1600 px |
| **PNG** | tolti testi, date ed Exif, i pixel impacchettati di nuovo | una tavolozza di 256 colori, dimensione piena | 256 colori, al massimo 2560 px | 128 colori, al massimo 1600 px |
| **HEIC, BMP, TIFF** | BMP e TIFF diventano PNG; l’HEIC resta com’è | diventano JPEG, come sopra (PNG se trasparenti) | come sopra | come sopra |
| **GIF** | resta com’è | 256 colori | 128 colori, al massimo 720 px di larghezza, 15 fotogrammi al secondo | 64 colori, 480 px, 10 fotogrammi al secondo |
| **Video** | immagine e audio copiati come sono, senza metadati e sottotitoli | H.264, stessa dimensione, audio a 160 kbps | al massimo 1080p, audio a 128 kbps | al massimo 720p, audio a 96 kbps |
| **Audio** | MP3, M4A, Ogg…: tolti tag e copertina; WAV, AIFF, FLAC, CAF diventano FLAC | 192 kbps (Opus 128) | 128 kbps (Opus 96) | 64 kbps (Opus 48) |
| **Word, Excel, PowerPoint, OpenDocument, EPUB** | le immagini JPEG e PNG all’interno senza metadati, il file impacchettato di nuovo | le immagini all’interno al livello delle immagini, qui sopra | come sopra | come sopra |

Le misure in pixel sono il lato più lungo dell’immagine; un’immagine o un video già più piccoli mantengono la loro dimensione. I dettagli di ogni tipo sono in [I PDF](help:savcompresser/pdf), [Immagini e foto](help:savcompresser/pictures), [Video e audio](help:savcompresser/videos-audio) e [Word, Excel, PowerPoint e altri documenti](help:savcompresser/documents).

## Quando resta l’originale

Un risultato si tiene solo se è più piccolo del file di almeno l’1%. Altrimenti la riga dice **Originale mantenuto** e perché:

- **Il file compresso non era più piccolo (o lo era di meno dell’1%): l’originale resta com’è.** Il file era già ben compresso: prova un livello più basso.
- **Da questo file non si può togliere nulla senza perdere qualità: prova un livello più basso.** Con **Qualità originale**, per esempio, un AVIF, una foto HEIC o una GIF non hanno nulla da cedere.

L’originale non viene scaricato né salvato di nuovo: ce l’hai già.

## Quale livello scegliere

| Per | Scegli |
|---|---|
| tenere tutto esattamente com’è, per esempio un contratto o un archivio di foto | **Qualità originale** |
| foto e video uguali alla vista, ma più leggeri | **Alta qualità** |
| mandare per email o in chat, mettere su un sito | **Media qualità** |
| stare a ogni costo sotto un limite, per esempio un modulo che accetta solo file piccoli | **Bassa qualità** |

> [!tip]
> Non sei sicuro? Parti da **Media qualità**, guarda il risultato con [[preview]] e, se serve, cambia il livello e comprimi di nuovo.
