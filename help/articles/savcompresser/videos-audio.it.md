---
title: Video e audio
summary: Il motore scaricato la prima volta e condiviso con SavConverter, cosa fa ogni livello a un video o a un audio, i formati che cambiano, e il tempo e la memoria che servono ai file grandi.
category: features
order: 40
keywords: video, audio, comprimere video, ridurre video, mp4, mov, mkv, webm, avi, mp3, m4a, wav, flac, ogg, opus, bit rate, 1080p, 720p, ffmpeg, motore, video grande, musica, registrazione
---

Video, audio e GIF animate vengono compressi da **FFmpeg**, un motore libero che funziona nel browser: il file non lascia mai il dispositivo.

## Il motore di video e audio

La prima volta che comprimi un video, un audio o una GIF, il motore si scarica (32 MB): la riga del file dice, per esempio, **Download del motore… 12 MB di 32 MB**, poi **Avvio del motore…**. Dopo resta in questo browser, anche offline, e le volte successive parte subito.

![Il motore in download](img:savcompresser/engine-download "Un video nell’elenco con Download del motore… e la sua barra")

È lo stesso motore di SavConverter, conservato una volta per entrambe: se in questo browser hai già convertito un video con SavConverter, SavCompresser non lo scarica di nuovo ([SavCompresser e le altre app](help:savcompresser/other-apps)).

In [[menu:Impostazioni > Motore]] vedi se è già qui, puoi scaricarlo prima con **Scaricalo ora** o toglierlo con **Rimuovilo** ([Impostazioni di SavCompresser](help:savcompresser/settings)).

## I video

SavCompresser legge video MP4, M4V, MOV, MKV, WebM, AVI, WMV, FLV, 3GP, MPEG, MPEG-TS e Ogg.

| Livello | Cosa succede |
|---|---|
| **Qualità originale** | immagine e audio vengono copiati come sono: vanno via solo metadati, capitoli e sottotitoli |
| **Alta qualità** | riscritto in H.264, alla stessa dimensione; l’audio a 160 kbps |
| **Media qualità** | al massimo 1080p; l’audio a 128 kbps |
| **Bassa qualità** | al massimo 720p; l’audio a 96 kbps |

- MP4, MOV e MKV mantengono il loro formato; WebM resta WebM (riscritto in VP8, con l’audio in Opus). Gli altri (AVI, WMV, FLV, 3GP, MPEG, MPEG-TS, Ogg, M4V) diventano **MP4**: la riga dice **→ MP4**.
- Con **Alta qualità**, **Media qualità** e **Bassa qualità** resta solo la prima traccia audio.
- Un video del telefono, spesso in 4K, si riduce molto con **Media qualità**: diventa 1080p, ancora nitido sullo schermo di un computer.

Con **Qualità originale** un video ha spesso poco da cedere. Quando immagine e audio non si possono copiare nel nuovo formato, la riga dice **Originale mantenuto** ([I livelli di qualità](help:savcompresser/levels)).

## L’audio

SavCompresser legge MP3, M4A, AAC, Ogg, Opus, FLAC, WAV, AIFF, WMA, AMR, audio WebM e CAF.

| Livello | Cosa succede |
|---|---|
| **Qualità originale** | MP3, M4A, Ogg…: l’audio viene copiato com’è, senza tag e copertina. WAV, AIFF, FLAC e CAF diventano **FLAC**, senza perdere nulla |
| **Alta qualità** | 192 kbps (Opus 128 kbps) |
| **Media qualità** | 128 kbps (Opus 96 kbps), adatto alla musica da ascoltare sul telefono |
| **Bassa qualità** | 64 kbps (Opus 48 kbps), adatto alla voce: registrazioni, lezioni, note vocali |

Ai tre livelli più bassi MP3, M4A, AAC, Ogg e Opus mantengono il loro formato; WAV, AIFF, FLAC, WMA, AMR e CAF diventano **MP3**, e l’audio WebM diventa Opus.

> [!tip]
> Una registrazione WAV diventa molto più piccola come FLAC con **Qualità originale**, e non perdi nulla: provala prima di scegliere un livello più basso.

## Ascoltare e guardare prima di tenere

Quando un video MP4, WebM, MOV o MKV o un audio sono pronti, [[preview]] riproduce il risultato, con [[download]] nella stessa finestra ([Scaricare i risultati o salvarli in SavDrive](help:savcompresser/results)).

## Tempo e file grandi

La compressione usa il processore del dispositivo: un video lungo può richiedere molti minuti, di più su un telefono. Tieni la pagina aperta finché finisce, in primo piano sul telefono; [[icon:square|Ferma]] la interrompe.

- Il file non viene copiato nella memoria del motore, quindi ci stanno anche i video lunghi.
- Ogni video riscritto parte con un motore nuovo. Se il motore si ferma da solo, uno nuovo riprende lo stesso file un’altra volta, da solo.
- Se un video molto grande finisce ancora con **La compressione non è riuscita.**, premi **Riprova**, scegli **Bassa qualità**, oppure comprimilo da un computer, che ha più memoria di un telefono ([Problemi e domande](help:savcompresser/troubleshooting)).
