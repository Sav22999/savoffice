---
title: Classi, tabelle, schede e contenitori
summary: Le forme che fanno qualcosa in più: classi UML e tabelle ER in parti, schede dell’organigramma con la foto, linee di vita, contenitori e icone.
category: create
order: 70
keywords: classe UML, tabella, ER, chiave primaria, PK, FK, organigramma, foto, linea di vita, corsia, pool, contenitore, swimlane
---

Alcune forme delle librerie (vedi [La libreria delle forme](help:savdiagrams/shape-library)) hanno un comportamento tutto loro.

## Classi UML

**Classe**, **Interfaccia** ed **Enumerazione** sono divise in parti: il nome, gli attributi, i metodi.

1. Posa una **Classe** dalla sezione **Classi UML**.
2. Scrivi il testo: separa le parti con una riga che contiene solo `--`. Per esempio:

   ```
   Ordine
   --
   + numero: int
   + data: Date
   --
   + totale(): float
   ```

3. Finisci di scrivere: la forma cresce da sola, alta quanto le sue parti e larga quanto la riga più lunga.

Se hai cambiato l’altezza a mano, [[icon:fit|Adatta al testo]] nel pannello la riporta a quella del testo.

## Tabelle di database (ER)

La **Tabella** della sezione **Database (ER)** ha il nome su una fascia in alto e sotto una colonna per riga. Scrivi `PK` o `FK` davanti alle chiavi:

```
cliente
PK id
nome
FK citta_id
```

Anche la tabella cresce con il suo testo, e ha [[icon:fit|Adatta al testo]]. Per collegare le tabelle usa i connettori **Uno a uno**, **Uno a molti**, **Uno a zero o molti**, **Uno a zero o uno** (a zampa di gallina).

## Schede dell’organigramma

La **Scheda persona** mostra il nome in grassetto (la prima riga del testo), sotto il ruolo (la seconda riga), e a sinistra le iniziali o una foto.

1. Seleziona una sola scheda.
2. Nel pannello premi [[icon:image|Aggiungi una foto]] e scegli un’immagine.
3. La foto viene tagliata quadrata e rimpicciolita, per restare leggera dentro il diagramma.

Per toglierla premi [[icon:image-off|Togli la foto]]. Per disporre le schede come un organigramma vedi [Organigrammi e mappe mentali](help:savdiagrams/trees-and-mind-maps).

![Un organigramma con le schede persona](shot:savdiagrams/d1.jpg "Un organigramma: schede persona con le iniziali, disposte verso il basso")

## Linee di vita

Nella **Sequenza UML**, i messaggi si attaccano a una **Linea di vita** all’altezza in cui li lasci, a sinistra o a destra, e restano a quell’altezza quando sposti la linea.

## Contenitori

Corsie, pool, zone di rete, confini del sistema, frammenti, pacchetti, nodi, linee di vita, finestre del browser, schermi del telefono, stanze e reti private sono **contenitori**:

- quando sposti un contenitore, si porta dietro tutto ciò che sta interamente dentro di lui;
- un contenitore nuovo va dietro le forme che copre, così non le nasconde.

> [!tip]
> Vuoi spostare solo il contenitore, senza il contenuto? Prima sposta fuori le forme, oppure bloccale (vedi [Allineare, ordinare, raggruppare e bloccare](help:savdiagrams/arrange)): le forme bloccate non si muovono.

## Icone con il nome sotto

Le icone (dispositivi di rete, persona, attore, eventi e gateway BPMN, traguardi…) hanno il nome sotto il disegno. Un connettore che parte dal basso parte sotto il nome, non lo attraversa.

## Altri casi

- **Linea del tempo**: l’**Asse del tempo** mette un’etichetta per ogni riga del suo testo; più corsie una sopra l’altra sullo stesso asse fanno una linea del tempo parallela.
- **Planimetria**: la **Porta** apre il **Muro** che le sta sotto.
- **Elettrico ed elettronico**: i fili si attaccano al centro del lato sinistro e destro dei componenti, dove sono i loro piedini.
