---
title: Versioni di un file
summary: Quando un file viene sostituito, il contenuto di prima resta come versione da guardare, scaricare, ripristinare o tenere per sempre.
category: organise
order: 26
keywords: versioni, versione precedente, cronologia delle versioni, ripristinare, recuperare, sostituito, sovrascritto, tornare indietro, v1, v2, salvataggio, modifica
---

Quando il contenuto di un file viene sostituito, quello di prima non si perde: resta come **versione** del file. La prima
è la v1, poi la v2, la v3…; il file che vedi è sempre la più recente.

Succede quando:

- carichi un file con lo stesso nome e scegli **Sostituisci** (vedi [Caricare file e cartelle](help:savdrive/upload-files));
- salvi una modifica con [[icon:save|Sostituisci l’originale]] (vedi [Modificare immagini e video](help:savdrive/edit-media));
- un’app di SavOffice salva di nuovo un file che hai aperto dal drive;
- un programma salva il file attraverso il Finder o Esplora file (vedi [SavDrive nel Finder, in Esplora file e su Linux](help:savdrive/webdav)).

Se un’altra persona ha salvato il file mentre lo modificavi, la finestra **Il file è cambiato nel frattempo** ti fa
scegliere prima: **Mantieni entrambi**, **Sostituisci con la mia** o **Scarta la mia**
([I file di SavDrive nelle app](help:savoffice/savdrive-files)).

## Vedere le versioni

Apri il menu [[more]] del file (o fai clic destro) e scegli [[icon:file-clock|Versioni]]. La stessa voce c’è nel menu
dell’[anteprima](help:savdrive/preview), e il pannello dei [dettagli](help:savdrive/details-panel) dice la versione del
file, con **Vedi le versioni**.

In cima c’è la versione **Attuale**; sotto, le precedenti, dalla più recente: per ognuna la data, chi l’ha fatta, la
dimensione e quando scade. Per ognuna puoi:

- premere la sua icona per guardarla in **anteprima**;
- [[icon:rotate-ccw|Ripristina]]: il file riprende quel contenuto. Quello che aveva diventa a sua volta una versione: non
  si perde niente;
- dal menu [[more]] della versione: **Scarica** (con il numero nel nome, per esempio «Relazione (v2).docx»),
  [[icon:pin|Tieni per sempre]] ed **Elimina questa versione**.

![Le versioni di un file](img:savdrive/versions "Le versioni di un file: l’attuale in cima, poi le precedenti con Ripristina e il menu ⋮, una tenuta per sempre")

## Sostituire senza tenere la versione

Quando sei tu a scegliere di sostituire (**Sostituisci** in un caricamento, un file già presente durante il caricamento,
**Sostituisci l’originale** dopo una modifica, il [Vault](help:savdrive/vault)), sotto la scelta c’è l’interruttore
**Tieni il contenuto di prima come versione**, con la [[icon:info|i]] che spiega che cosa sono le versioni. Acceso, il
contenuto di prima resta come versione; spento, viene eliminato subito e il suo spazio si libera.

Come parte l’interruttore si sceglie in [Impostazioni](help:savdrive/settings) › **Drive** › **Tieni le versioni quando
sostituisci un file** (acceso di base), oppure dalle impostazioni di SavPhotos: è un’unica impostazione e vale per
entrambe. Puoi comunque cambiarlo ogni volta. I salvataggi delle app di SavOffice e quelli
dal Finder o da Esplora file fanno sempre una versione.

## Quanto restano

Ogni versione resta **30 giorni** da quando è stata sostituita, e un file ne tiene al massimo **50**: oltre, se ne va la
più vecchia. Le versioni che **tieni per sempre** non scadono e non contano nel limite.

I salvataggi ravvicinati fanno una sola versione: se un’app o un programma salva lo stesso file più volte in pochi minuti
(per esempio mentre scrivi), conta come un’unica modifica. Una sostituzione che scegli tu (**Sostituisci**,
**Sostituisci l’originale**, **Ripristina**) fa sempre una versione nuova.

## Lo spazio

Le versioni precedenti contano nel tuo [spazio](help:savdrive/space). Sotto SavDrive vedi quanto occupano (**Versioni
precedenti**); in [Impostazioni](help:savdrive/settings) › **Spazio** puoi eliminarle tutte con **Elimina le versioni**:
restano solo quelle che tieni per sempre.

Un file nel [cestino](help:savdrive/trash) porta con sé le sue versioni: si possono guardare e scaricare, e tornano con
lui se lo ripristini. Quando il file viene eliminato per sempre, se ne vanno anche le sue versioni. Una copia di un file
prende solo la versione attuale.

## Chi le vede

Le versioni le vede e le usa chi può modificare il file: tu, se è tuo, e chi lo ha in condivisione con il livello
**Scrittura** o più alto. Chi può solo vedere o commentare non le vede.

## Nel Vault

Anche i file del [Vault](help:savdrive/vault) hanno versioni: quando carichi un file con lo stesso nome e scegli
**Sostituisci**, il contenuto di prima resta come versione, cifrato come il file (anche il suo nome). Le apri dallo stesso
menu [[more]] › [[icon:file-clock|Versioni]], con il Vault aperto: si guardano, si scaricano e si ripristinano decifrate
nel tuo browser. Valgono le stesse regole (30 giorni, al massimo 50, quelle tenute per sempre), e contano anche nel limite
del Vault. Non c’è un cestino: una versione eliminata sparisce subito. **Elimina le versioni** in Impostazioni non tocca
quelle del Vault.
