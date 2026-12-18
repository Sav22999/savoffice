---
title: Modificare un video
summary: Accorciare un video togliendo l’inizio e la fine, alzare o togliere l’audio, regolare la luce; salvare una copia o sostituire l’originale.
category: create
order: 30
keywords: video, modificare, editor, accorciare, tagliare, trim, inizio, fine, durata, volume, audio, muto, togliere l’audio, luminosità, contrasto, saturazione, luce, MP4
---

Il video viene lavorato nel tuo browser, sul tuo dispositivo, e inviato solo quando salvi. È un editor per i ritocchi di base: accorciare, sistemare l’audio, regolare la luce. È lo stesso di SavDrive (vedi [Modificare immagini e video](help:savdrive/edit-media)).

## Aprire l’editor

1. Apri il video (vedi [Guardare foto e video](help:savphotos/viewer)).
2. Premi [[icon:sliders-horizontal|Modifica]] nella barra sotto il video, oppure fai clic destro › **Modifica**.

Si apre la finestra **Modifica il video**, con il video da riprodurre e tre schede: [[icon:so-e-trim|Accorcia]], [[icon:volume-2|Audio]] e [[icon:sun|Luce]]. Puoi usarle insieme: per esempio accorciare il video e alzarne il volume in una volta sola.

![L’editor dei video](img:savphotos/editor-video "Modifica il video, scheda Accorcia")

> [!note]
> Si possono modificare i video che il browser riesce a riprodurre, fino a 2 GB su un computer e a 700 MB su un telefono. I video degli album del [Vault](help:savphotos/vault) non si modificano.

## Accorciare

Nella scheda **Accorcia** la barra sotto il video rappresenta tutta la sua durata; la parte colorata è quella che resta.

- Trascina le due maniglie ai lati della barra: quella di sinistra sceglie l’inizio, quella di destra la fine.
- Oppure riproduci il video, fermati dove vuoi e premi [[icon:arrow-left-to-line|Inizia da qui]] o [[icon:arrow-right-to-line|Finisci qui]].
- Con la tastiera: seleziona una maniglia e usa [[key:Left]] e [[key:Right]] (un decimo di secondo per volta; con [[key:Shift]] un secondo).

Sotto la barra leggi **Inizio**, **Fine** e **Durata** di ciò che resta.

> [!tip]
> Accorciare è veloce e non toglie qualità, perché il video non viene riscritto. Per questo l’inizio può cadere poco prima del punto scelto: sul fotogramma intero più vicino. Se cambi anche la luce, il taglio è preciso.

## L’audio

Nella scheda **Audio**:

- **Volume**: da 0 a 300 %. 100 % è il volume di partenza; oltre, il video diventa più forte. Riproducilo per sentire come viene.
- [[icon:volume-x|Togli l’audio]]: il video viene salvato senza suono.

## La luce

Nella scheda **Luce** sposta [[icon:sun|Luminosità]], [[icon:contrast|Contrasto]] e [[icon:droplet|Saturazione]]: vedi subito il risultato sul video.

> [!warning]
> Cambiare la luce riscrive tutto il video: richiede molto più tempo dell’accorciarlo (minuti per un video lungo, di più su un telefono) e il video viene salvato al massimo a 1080p (720p sui telefoni).

Per tornare al video di partenza premi [[icon:rotate-ccw|Ricomincia]].

## Salvare

- [[icon:copy-plus|Salva una copia]] (la scelta di base): il video modificato viene salvato accanto all’originale, con *(modificato)* nel nome. L’originale resta com’è.
- [[icon:save|Sostituisci l’originale]]: il video modificato prende il posto di quello di prima, con lo stesso nome, gli stessi album e la stessa stella. SavPhotos te lo chiede prima: con **Tieni il contenuto di prima come versione** acceso il video com’era resta tra le sue [versioni](help:savphotos/versions) per 30 giorni, spento viene eliminato.

Mentre lavora, la finestra dice a che punto è (**Accorcio il video…**, **Modifico l’audio…**, **Riscrivo il video: questa è la parte lenta…**, **Salvo…**). Tienila aperta finché non ha finito; **Annulla** lo interrompe. La prima volta scarica il motore video (32 MB), poi lo tiene sul dispositivo.

Il video resta nel suo formato. Fa eccezione un video in un formato che non si può riscrivere (per esempio WebM o AVI) a cui cambi la luce: viene salvato come copia in MP4 e l’originale resta com’è.

## Se non funziona

- **Questo video è troppo grande per essere modificato in questo browser**: supera il limite del dispositivo. Prova da un computer.
- **La parte scelta è troppo grande per essere creata in questo browser**: scegli una parte più breve.
- **Questo video non si può modificare qui: il browser non riesce a riprodurlo**: il suo formato non è tra quelli che il browser legge.
- **Non è stato possibile caricare il motore video**: controlla la connessione e riprova.
