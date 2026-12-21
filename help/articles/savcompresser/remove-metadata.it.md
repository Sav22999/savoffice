---
title: Togliere la posizione e i dati nascosti dai file
summary: Quali informazioni nascoste vanno via comprimendo foto, video, audio, PDF e documenti, a quale livello, e quando invece restano.
category: account
order: 30
keywords: metadati, exif, posizione, gps, luogo, dove è stata scattata, fotocamera, data, privacy, togliere metadati, rimuovere exif, tag, copertina, autore, dati nascosti, anonimo
---

Una foto o un video del telefono portano con sé informazioni che non si vedono: il luogo dove sono stati fatti, la data, il modello del telefono. Comprimendo, SavCompresser toglie gran parte di queste informazioni. Tutto avviene nel tuo browser: il file non viene inviato a nessuno ([Privacy: i file restano sul dispositivo](help:savcompresser/privacy)).

## Cosa va via, per tipo

| File | Con **Qualità originale** | Con alta, media e bassa qualità |
|---|---|---|
| **JPEG** | vanno via Exif (con il luogo, la fotocamera, la data), XMP, commenti, miniature e le immagini in più che alcuni telefoni aggiungono dopo la foto; restano i colori e il verso | l’immagine viene riscritta senza alcuna informazione |
| **PNG** | vanno via testi, date ed Exif | come a sinistra, e l’immagine viene riscritta |
| **WebP** | vanno via Exif e XMP; restano i colori | l’immagine viene riscritta senza alcuna informazione |
| **HEIC**, **AVIF** | **restano come sono, con tutte le informazioni** | riscritte senza alcuna informazione (l’HEIC diventa JPEG) |
| **BMP**, **TIFF** | diventano PNG, senza informazioni | diventano JPEG, senza informazioni |
| **Video** | vanno via i metadati (come la data e il luogo che il telefono scrive nel video), i capitoli e i sottotitoli | gli stessi, e il video viene riscritto |
| **Audio** | vanno via i tag (titolo, artista, album…) e la copertina | gli stessi |
| **PDF** | vanno via le miniature delle pagine e i dati privati dei programmi; **restano titolo, autore e le altre proprietà del documento** | gli stessi, e le immagini all’interno vengono riscritte quando così diventano più piccole |
| **Word, Excel, PowerPoint, OpenDocument, EPUB** | le immagini JPEG e PNG all’interno perdono le loro informazioni; **restano autore e proprietà del documento** | le immagini all’interno vengono riscritte quando così diventano più piccole |

> [!warning]
> Una canzone compressa perde titolo, artista e copertina, a ogni livello. Se ti servono, tieni anche l’originale.

## Togliere le informazioni senza perdere qualità

1. Premi lo strumento **Qualità intatta** e scegli le foto o i video: entrano con **Qualità originale** ([Gli strumenti](help:savcompresser/tools)).
2. Premi [[compress]].
3. Usa il risultato, con **(compresso)** nel nome, al posto dell’originale.

Per le foto **HEIC** e **AVIF** scegli invece **Alta qualità**: con **Qualità originale** restano come sono.

## Quando le informazioni restano

SavCompresser tiene un risultato solo se è più piccolo del file di almeno l’1%. Se una foto ha poche informazioni da togliere, il risultato può non bastare: la riga dice **Originale mantenuto**, e l’originale **resta con tutte le sue informazioni**. Allora scegli **Alta qualità** per quel file e premi di nuovo [[compress]]: la foto viene riscritta da capo, senza informazioni ([I livelli di qualità](help:savcompresser/levels)).

Restano sempre com’erano anche:

- il titolo, l’autore e le proprietà di PDF e documenti;
- le GIF con **Qualità originale**;
- i file che hai lasciato in SavDrive, in SavPhotos o sul dispositivo: SavCompresser crea un file nuovo e non cambia mai l’originale.

> [!tip]
> Prima di condividere una foto in pubblico, comprimila anche solo con **Alta qualità**: è più leggera e non dice più dove è stata scattata.
