---
title: Video e audio
summary: Il motore che si scarica la prima volta, un video in un altro formato o più leggero, solo l’audio di un video, un audio in un altro formato, e il tempo che serve ai file grandi.
category: create
order: 50
keywords: video, audio, mp4, mov, mkv, avi, webm, mp3, wav, flac, m4a, estrarre audio, audio da video, mov in mp4, ffmpeg, video più leggero, comprimere video, risoluzione, 720p
---

Video e audio vengono convertiti da **FFmpeg**, un motore libero che funziona nel browser: il file non lascia mai il dispositivo.

## Il motore di video e audio

La prima volta che converti un video o un audio, il motore si scarica (32 MB): la riga del file dice **Preparazione del motore…** con quanto manca, poi **Avvio del motore…**. Dopo resta su questo dispositivo, anche senza connessione, e le volte successive parte subito.

In [[menu:Impostazioni > Motore]] vedi se è già sul dispositivo, puoi scaricarlo prima con **Scaricalo ora** o toglierlo con **Rimuovilo da questo dispositivo** ([Impostazioni di SavConverter](help:savconverter/settings)).

## Un video in un altro formato

Un video (MP4, WebM, MOV, MKV, AVI, WMV, FLV, MPEG, 3GP, MPEG-TS, OGV) diventa MP4, WebM, MOV, MKV, AVI, WMV, FLV o MPEG. Quando il nuovo formato può tenere l’audio e il video così come sono, vengono copiati e la conversione è veloce; altrimenti vengono codificati di nuovo.

Nelle [[options]]:

- **Qualità del video**: **Veloce**, **Bilanciata** (all’inizio) o **File più leggero**;
- **Dimensione**: l’altezza del video, da **Come l’originale** a 360p; la larghezza si adegua;
- **Massima compatibilità**: lo codifica di nuovo in H.264 e AAC, che si aprono ovunque (più lento);
- **Qualità dell’audio**: da 128 a 320 kbps.

Lo strumento **Video in MP4** mette MOV, AVI, MKV e gli altri video nell’elenco già in MP4 ([Usare gli strumenti](help:savconverter/tools)).

### Un video più leggero

Scegli **File più leggero** e una **Dimensione** più bassa, per esempio 720p: il video pesa molto meno, e si vede ancora bene su un telefono. Un video non diventa il suo stesso formato: per alleggerire un MP4 restando in MP4 usa [SavCompresser](help:savcompresser/videos-audio).

## Solo l’audio

Un video diventa MP3, M4A, WAV, FLAC, OGG, Opus, AAC, AIFF o WMA: **Solo l’audio**. All’inizio un MP4 diventa proprio MP3; lo strumento **Audio di un video** fa lo stesso con ogni video. Se il video non ha audio leggi **In questo file non c’è audio.**

## Un audio in un altro formato

Un audio (MP3, WAV, M4A, AAC, OGG, Opus, FLAC, AIFF, WMA, AMR, WebM audio, CAF) diventa MP3, M4A, WAV, FLAC, OGG, Opus, AAC, AIFF o WMA, con la **Qualità dell’audio** che scegli: più alta suona meglio e pesa di più. WAV, FLAC e AIFF non ce l’hanno: tengono tutto il suono. Lo strumento **Audio in MP3** mette gli audio nell’elenco già in MP3.

## Altro che puoi fare

- [Fare una GIF da un video](help:savconverter/video-to-gif): un pezzo di video in una GIF o in un WebP animato.
- [Prendere le immagini da un video](help:savconverter/video-frames): un fotogramma ogni tot secondi, o uno solo.
- [Convertire i sottotitoli](help:savconverter/subtitles#i-sottotitoli-di-un-video): i sottotitoli contenuti in un video.
- [Trasformare un audio in un video](help:savconverter/audio-to-video): con l’onda sonora, un’immagine o un colore.

## Tempi e file grandi

La conversione usa il processore del dispositivo: un video lungo può richiedere minuti, di più su un telefono. Il file non viene copiato nella memoria del motore e il risultato si scrive sul disco, nello spazio del sito, così anche i video di diversi GB ci stanno: serve solo spazio libero sul dispositivo, circa quanto il video. Passare da MOV a MP4 (o a MKV) senza cambiare **Dimensione** copia i flussi così come sono: anche un video da 4–5 GB è pronto in un minuto circa. Tieni aperta la pagina finché finisce; [[icon:square|Interrompi]] la ferma.

I risultati tenuti sul disco se ne vanno quando escono dall’elenco o chiudi la pagina: scaricali o salvali in SavDrive prima.

Nell’app per Android anche i risultati di diversi GB si salvano sul telefono: dopo che hai scelto dove, l’app ci copia il file, il che per un video grande richiede un momento in più e, mentre lo fa, spazio libero per un’altra copia. Le versioni dell’app precedenti salvano solo risultati fino a 250 MB: aggiorna l’app, oppure salvali in SavDrive.
