---
title: Video e audio
summary: Il motore che si scarica la prima volta, un video in un altro formato o solo l’audio, una GIF da un pezzo di video, i fotogrammi, i sottotitoli e un audio come video.
category: create
order: 50
keywords: video, audio, mp4, mov, mkv, avi, webm, mp3, wav, flac, m4a, gif da video, gif animata, estrarre audio, fotogrammi, sottotitoli, onda sonora, ffmpeg, comprimere video
---

Video e audio vengono convertiti da **FFmpeg**, un motore libero che funziona nel browser: il file non lascia mai il dispositivo.

## Il motore di video e audio

La prima volta che converti un video o un audio, il motore si scarica (32 MB): la riga del file dice **Preparazione del motore…** con quanto manca, poi **Avvio del motore…**. Dopo resta su questo dispositivo, anche senza connessione, e le volte successive parte subito.

In [[menu:Impostazioni > Motore]] vedi se è già sul dispositivo, puoi scaricarlo prima con **Scaricalo ora** o toglierlo con **Rimuovilo da questo dispositivo** ([Impostazioni di SavConverter](help:savconverter/settings)).

## Un video in un altro formato

Un video diventa MP4, WebM, MOV, MKV, AVI, WMV, FLV o MPEG. Quando il nuovo formato può tenere l’audio e il video così come sono, vengono copiati e la conversione è veloce; altrimenti vengono codificati di nuovo.

Nelle [[options]]: **Qualità del video** (**Veloce**, **Bilanciata**, **File più leggero**), **Dimensione** (per un file più leggero scegli un’altezza più bassa, per esempio 720p), **Massima compatibilità** per un video che si apre ovunque, e **Qualità dell’audio**.

## Solo l’audio

Un video diventa MP3, M4A, WAV, FLAC, OGG, Opus, AAC, AIFF o WMA: **Solo l’audio**. Se il video non ha audio leggi **In questo file non c’è audio.**

## Una GIF da un video

1. Aggiungi il video e nel menu del formato scegli **Animazione GIF** (o **Animazione WebP**), nel gruppo **Animazioni**.
2. Premi [[options]] e scegli:
   - **Dal secondo**: dove inizia l’animazione nel video;
   - **Durata (secondi)**: quanto dura; `0` arriva fino alla fine;
   - **Fotogrammi al secondo**: 8, 12, 15 o 24; di più è più fluido e pesa di più;
   - **Dimensione**: l’altezza dell’animazione, oppure **Fino a 640 px di larghezza**.
3. Premi **Applica**, poi [[convert]].

L’animazione è senza audio. Se il secondo d’inizio è dopo la fine del video compare **Il video finisce prima di quel secondo.**

> [!tip]
> Le animazioni lunghe diventano file pesanti: pochi secondi, 12 fotogrammi al secondo e una dimensione piccola bastano quasi sempre.

![Le opzioni di una GIF](img:savconverter/options-gif "Opzioni: MP4 → GIF, con Dal secondo, Durata, Fotogrammi al secondo e Dimensione")

## Le immagini di un video

**Immagini in JPG** e **Immagini in PNG**, nel gruppo **Fotogrammi del video**. Nelle [[options]], **Quali immagini**:

- **Ogni tot secondi**: **Una ogni** 1, 2, 5, 10, 30 secondi o 1 minuto, in uno ZIP. Al massimo 500 immagini: con un video lungo l’intervallo cresce da solo.
- **Una sola**: l’immagine **Al secondo** che scegli.

## I sottotitoli di un video

Un video che contiene dei sottotitoli scritti come testo li dà in SRT, VTT o ASS: SavConverter prende **I primi sottotitoli contenuti nel video**. Se sono immagini compare **I sottotitoli di questo video sono immagini, non testo: non si possono convertire.**; se non ce ne sono, **Nessun sottotitolo trovato.** Per convertire file di sottotitoli vedi [Sottotitoli, contatti, calendari, disegni e attività](help:savconverter/other-formats).

## Un audio in un altro formato

Un audio (MP3, WAV, M4A, AAC, OGG, Opus, FLAC, AIFF, WMA, AMR, WebM audio, CAF) diventa MP3, M4A, WAV, FLAC, OGG, Opus, AAC, AIFF o WMA, con la **Qualità dell’audio** che scegli. WAV, FLAC e AIFF tengono tutto il suono.

## Un audio come video

Un audio diventa un video MP4, WebM o MOV, per esempio da pubblicare dove si caricano solo video. Nelle [[options]], **Cosa si vede**:

- **Onda sonora**: l’onda che si muove con il suono;
- **Immagine**: premi **Scegli un’immagine**, per esempio una copertina;
- **Colore**: un colore pieno.

Con **Colore di sfondo** scegli il colore dietro l’onda o l’immagine, con **Dimensione** l’altezza del video (480p, 720p o 1080p).

## Tempi e file grandi

La conversione usa il processore del dispositivo: un video lungo può richiedere minuti, di più su un telefono. Il file non viene copiato nella memoria del motore e il risultato si scrive sul disco, nello spazio del sito, così anche i video di diversi GB ci stanno: serve solo spazio libero sul dispositivo, circa quanto il video. Passare da MOV a MP4 (o a MKV) senza cambiare **Dimensione** copia i flussi così come sono: anche un video da 4–5 GB è pronto in un minuto circa. Tieni aperta la pagina finché finisce; [[icon:square|Interrompi]] la ferma.

Nell’app per Android anche i risultati di diversi GB si salvano sul telefono: dopo che hai scelto dove, l’app ci copia il file, il che per un video grande richiede un momento in più e, mentre lo fa, spazio libero per un’altra copia. Le versioni dell’app precedenti salvano solo risultati fino a 250 MB: aggiorna l’app, oppure salvali in SavDrive.
