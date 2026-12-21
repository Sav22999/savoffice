---
title: Problemi e domande
summary: Manca la vista Mappa, una città non si trova, la posizione, una traccia non si legge, la ricetta non si importa, un elemento troppo grande, i limiti, qualcosa di eliminato, un link che non si apre.
category: problems
order: 10
keywords: problemi, aiuto, errore, mappa, città non trovata, posizione, GPX non valido, traccia, import ricetta, troppo grande, foto, limite, pieno, elemento sparito, eliminato, cestino, backup non valido, link non trovato, sospeso
---

## Non vedo la vista Mappa (o Linea del tempo, o Progressi)

Le viste dipendono dai campi: la **Mappa** compare con un campo **Luoghi** o **Traccia GPS**, la **Linea del tempo** con
una data, un periodo o un registro, **Progressi** con **Stagioni ed episodi**. Aggiungi il campo nel pannello
[[icon:list|Campi]] ([I campi di un tracker](help:savtrackers/fields)).

## Un elemento non compare nella linea del tempo

Non ha una data: lo trovi in fondo, in **Senza data**. Se il tracker ha più date, scegli quale conta nel pannello
[[icon:palette|Aspetto]] → **Apertura** → **Data per l’ordine e la linea del tempo**.

## La città che cerco non c’è

I suggerimenti dei luoghi sono le città più grandi, che l’app ha già con sé (per funzionare senza internet). Per un paese
piccolo, un rifugio o un indirizzo usa **«…» sulla mappa…** o **Scegli sulla mappa** e premi sul punto; oppure incolla le
coordinate o il link di una mappa ([Luoghi, mappe e tracce GPS](help:savtrackers/places-and-tracks)).

## «Qui non si può leggere la posizione.»

**Dove sono** ha bisogno del permesso del browser per leggere la posizione: consentilo a SavTrackers nelle impostazioni del
browser (o del telefono, per il browser), poi riprova. Senza posizione, scegli il luogo sulla mappa.

## «Non è una traccia GPS (GPX, KML o GeoJSON).»

Il file non è una traccia, o è di un altro formato: esportalo di nuovo come GPX dall’app con cui l’hai registrato. Una
traccia può pesare al massimo 40 MB e deve avere dei punti.

## «Nessuna ricetta trovata in quella pagina.»

La pagina non descrive la ricetta nel modo standard che SavTrackers sa leggere. Scrivila a mano: incolla gli ingredienti
con **Incolla un elenco** e i passaggi allo stesso modo, una riga ciascuno. **La pagina non ha risposto: riprova.** vuol
dire che il sito non ha risposto in tempo.

## «Questo elemento è troppo grande per essere salvato (le tracce?)»

Di solito succede con molte tracce GPS lunghe nello stesso elemento: dividi il viaggio in più elementi, o togli qualche
traccia.

## Le foto

- **La foto supera i 12 MB.** o **Troppe foto per un elemento.**: usa foto più piccole, o meno foto.
- **Il tuo spazio di SavOffice è pieno**: lo spazio è uno per tutte le app, quello di SavDrive ([Lo spazio di archiviazione](help:savoffice/storage-space)).

## I limiti

| Cosa | Al massimo |
|---|---|
| Tracker in un account | 200 (**Hai raggiunto il massimo di tracker (200).**) |
| Elementi in un tracker | 5000 (**Questo tracker è pieno (5000 elementi).**) |
| Campi in un tracker | 40; una sezione conta come uno, con fino a 40 campi suoi |
| Righe di una sezione | 400 |
| Luoghi in un campo | 60 |
| Righe di un elenco (lista di spunta, ingredienti di un gruppo, passaggi, registro, etichette) | 400 |
| Foto | 12 MB l’una; 600 in un elemento |

I tracker e gli elementi nel cestino contano ancora: svuota il cestino (o **Elimina per sempre** quello che non ti serve più) per fare spazio ([Il cestino](help:savtrackers/trash)).

## Ho eliminato un elemento (o un tracker) per errore

Per 30 giorni è nel cestino: un elemento in **Cestino (n)** nella barra di stato del suo tracker, un tracker in **Cestino**
nella home. Premi [[restore]] ([Il cestino](help:savtrackers/trash)). Dopo 30 giorni, o dopo **Elimina per sempre**, non
torna più: se avevi un backup .savtra, aprilo, e diventa un nuovo tracker con gli elementi di allora
([Backup ed esportazione](help:savtrackers/backups)).

## Un campo eliminato, o un giorno eliminato

Un campo eliminato dal pannello Campi e una riga eliminata da una sezione non vanno nel cestino: quello che contenevano
non c’è più. Ce l’ha solo un backup .savtra fatto prima.

## Un elemento nuovo è sparito

Un elemento lasciato senza titolo e senza niente di scritto non viene tenuto. Scrivi almeno il titolo.

## «SavDrive non è attivo per questo account.»

**Salva una copia in SavDrive** ha bisogno di SavDrive: apri [SavDrive](app:savdrive) una volta, poi riprova; intanto
**Scarica (.savtra)** tiene il backup sul dispositivo.

## Un link condiviso dice «Non trovato.» o «Sospeso…»

- **Non trovato.**: il link è stato disattivato o rinnovato (**Nuovo link**), o il tracker o l’elemento è nel cestino. Chiedi il nuovo link a chi te l’ha mandato.
- **Sospeso dagli amministratori di SavOffice dopo una segnalazione.**: vedi [Aprire un tracker condiviso, e segnalarlo](help:savtrackers/shared-link).

## «Il file non è un backup di SavTrackers (.savtra).»

**Apri un file** apre solo i file .savtra fatti da SavTrackers. Una tabella CSV o un file JSON non si possono riaprire.
