---
title: Luoghi, mappe e tracce GPS
summary: Mettere un luogo sulla mappa (una città, coordinate, il link di una mappa, dove sei), la mappa che funziona senza internet, le tracce GPX con km, dislivello e profilo.
category: features
order: 10
keywords: luoghi, mappa, mappa offline, coordinate, posizione, dove sono, OpenStreetMap, GPS, GPX, KML, GeoJSON, traccia, km, dislivello, altimetria, paesi visitati
---

## Le mappe

Le mappe di SavTrackers si disegnano **senza chiedere niente a nessun servizio su internet**: i paesi e le grandi città
sono già nell’app, e la mappa si apre anche senza connessione. Si sposta trascinandola e si ingrandisce con due dita, con la
rotella o con [[icon:plus|Avvicina]] e [[icon:minus|Allontana]]; [[icon:maximize|Mostra tutto]] torna a vedere ogni punto.
Sulle mappe piccole, dentro un elemento, la rotella ingrandisce solo tenendo premuto [[key:Mod]], così la pagina scorre.

Per una mappa più dettagliata accendi [[menu:Impostazioni > Tracker > Mappe più dettagliate]]: il browser chiede le
immagini della mappa ai server di OpenStreetMap.

## Un luogo

In un campo **Luoghi** (in Modifica):

![Mettere un luogo sulla mappa](img:savtrackers/place-picker "Un luogo: il nome e la mappa dove premere")

- Scrivi nella casella **Una città, coordinate o il link di una mappa…**:
  - il nome di una città: scegli quella giusta tra i suggerimenti;
  - delle coordinate («45.4642, 9.19») o il link di una mappa: compare **Coordinate** con il punto da aggiungere;
  - un altro nome (un rifugio, un ristorante): **«…» sulla mappa…** apre la mappa per segnare dove si trova.
- **Scegli sulla mappa**: scrivi il **Nome del luogo** e premi sulla mappa dove si trova, poi [[save]].
- **Dove sono**: la posizione del dispositivo, se il browser la può leggere.

Un campo tiene più luoghi, in ordine: nella pagina dell’elemento compaiono numerati, uniti da una linea, con il link a
OpenStreetMap. [[icon:pencil|Modifica]] cambia nome e punto, [[icon:x|Rimuovi]] toglie il luogo. Un luogo senza punto
(**Non sulla mappa**) resta come nome.

## Una traccia GPS

In un campo **Traccia GPS** (in Modifica) premi **Importa un GPX** e scegli il file: GPX, KML o GeoJSON, come lo
esportano Strava, Komoot, Garmin e gli altri.

![Una traccia GPS](img:savtrackers/gpx-track "Una traccia: km, dislivello in salita e in discesa, tempo, la mappa e il profilo")

- L’app legge il file nel browser e tiene solo la linea, semplificata, e i numeri: **km**, metri di **dislivello** in salita e in discesa, **tempo** in movimento, e il profilo dell’altimetria. Il file intero non lascia il dispositivo.
- Se l’elemento (o il suo giorno) ha campi vuoti per distanza, dislivello o tempo, si riempiono da soli con i numeri della traccia.
- Sulla mappa la partenza è verde e l’arrivo rosso.
- **Scarica il GPX** riscarica la traccia; **Un’altra traccia** la sostituisce; [[icon:trash-2|Rimuovi]] la toglie.

## La mappa del tracker

La vista [[icon:map|Mappa]] mostra tutti i luoghi e le tracce di tutti gli elementi, anche quelli scritti nei giorni di
un viaggio, e colora i paesi visitati; sotto leggi quanti e quali. Un punto apre il suo elemento. I paesi compaiono anche
nelle statistiche ([Viste, filtri e statistiche](help:savtrackers/views)).
