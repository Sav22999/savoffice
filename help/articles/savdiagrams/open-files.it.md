---
title: Aprire e inserire file
summary: Apri un file .savdia, diagrams.net (.drawio) o una lavagna .savwhi come nuovo diagramma, oppure inseriscilo in quello aperto.
category: files
order: 10
keywords: aprire, importare, inserire, file, savdia, drawio, draw.io, diagrams.net, xml, savwhi, savwhiteboard, trascinare
---

SavDiagrams legge tre tipi di file:

| File | Da dove viene |
|---|---|
| `.savdia` | un diagramma scaricato da SavDiagrams: torna esattamente com’era |
| `.drawio` o `.xml` | diagrams.net (draw.io) |
| `.savwhi` | una lavagna scaricata da SavWhiteboard |

Un file può diventare un **nuovo diagramma** oppure finire **dentro il diagramma aperto**.

## Aprire un file come nuovo diagramma

1. Nella home premi [[open-file]] (c’è anche nella pagina **Modelli**). Puoi anche trascinare il file dal dispositivo e rilasciarlo in qualsiasi punto della home.
2. Scegli il file.
3. Il diagramma si crea e si apre: *Diagramma aperto dal file*. Prende il titolo e l’aspetto del file.

![La home di SavDiagrams](shot:savdiagrams/d2.jpg "Nella home, Apri un file è in alto a destra, sopra i tuoi diagrammi")

Con l’app installata puoi anche aprire un file `.savdia` o `.drawio` dal tuo dispositivo (doppio clic, o **Apri con**):
diventa un nuovo diagramma. Per i file salvati in SavDrive vedi [SavDiagrams con le altre app](help:savdiagrams/with-other-apps).

## Inserire un file nel diagramma aperto

- Nel menu [[more]] dell’editor scegli [[icon:file-up|Inserisci da un file]] e scegli il file: le sue forme arrivano al
  centro di quello che vedi, già selezionate.
- Oppure **trascina** il file dal computer sul foglio: le forme arrivano dove lo lasci.

Le forme inserite sono nuove: puoi spostarle tutte insieme finché restano selezionate, e [[undo]] le toglie.

## Cosa arriva da diagrams.net

Della **prima pagina** del file arrivano: le forme con il loro testo e i loro colori, i connettori con il percorso, le
punte e le etichette, i gruppi e i contenitori. Arrivano come forme di SavDiagrams anche le forme delle librerie: classi
UML, linee di vita e messaggi, frame, componenti, pacchetti, eventi e gateway BPMN, corsie, apparati di rete, e le punte
di UML e del modello ER (zampe di gallina).

Quello che SavDiagrams non ha (immagini, tabelle, librerie personalizzate) diventa un rettangolo con il suo testo, così
non si perde niente senza che tu lo veda.

> [!note]
> Le altre pagine di un file di diagrams.net non vengono lette, e nemmeno il diagramma nascosto dentro un `.drawio.png`:
> salva prima ogni pagina come file `.drawio` a parte.

## Cosa arriva da una lavagna di SavWhiteboard

Le forme diventano rettangoli, ellissi o rombi, i testi scritti dentro una forma diventano il suo testo, i foglietti
diventano note, e frecce e linee diventano connettori attaccati alle forme che toccano. Anche i tratti a mano libera
vengono riconosciuti, se sono chiusi o vanno da una forma all’altra. Scarabocchi e immagini restano fuori.

Una lavagna del tuo account si può prendere anche senza file: vedi
[Da uno schizzo di SavWhiteboard a un diagramma](help:savdiagrams/from-whiteboard).

## Senza un account

Anche senza account puoi aprire un file e lavorarci per questa visita (niente viene salvato): poi scaricalo
([Scaricare un diagramma](help:savdiagrams/download-export)).

Se il file non si apre, vedi [Problemi e domande](help:savdiagrams/troubleshooting).
