---
title: Lo stile dei connettori
summary: Percorso diritto, a gomito o curvo, punte alle due estremità, tipi di connettore UML, ER e BPMN, colore, spessore e tratteggio.
category: create
order: 40
keywords: connettore, freccia, punta, percorso, gomito, curvo, tratteggiato, colore linea, ereditarietà, cardinalità, zampa di gallina
---

Selezioni un connettore e, sopra la barra degli strumenti, compare il suo pannello:

[[bar:*icon:route-elbow,icon:route-straight,icon:route-curve,|,icon:head-arrow,icon:palette,icon:line-style,|,icon:layers,duplicate,delete]]

Se selezioni più connettori insieme, le modifiche valgono per tutti.

## Il percorso

Il primo gruppo di pulsanti è **Percorso**:

- [[icon:route-straight|Diritto]]: una linea dritta tra le due forme;
- [[icon:route-elbow|A gomito]]: tratti orizzontali e verticali, come negli organigrammi e nei diagrammi di flusso;
- [[icon:route-curve|Curvo]]: una curva morbida, come nelle mappe mentali.

## Le punte

Premi [[icon:head-arrow|Punte]] (l’icona mostra la punta finale del connettore). Nella finestra:

1. **Tipo di connettore**: scegli una relazione già pronta (Associazione, Ereditarietà, Composizione, Flusso di sequenza, Uno a molti…). Punte, linea e percorso cambiano insieme. **Personalizzato** vuol dire che le hai scelte tu.
2. **All’inizio** e **Alla fine**: la punta di ogni estremità: **Nessuna**, **Freccia**, **Freccia aperta**, **Rombo**, **Punto**, **Barra**, **Triangolo vuoto (ereditarietà)**, **Rombo vuoto (aggregazione)**, **Cerchio vuoto**, e le cardinalità ER **Esattamente uno**, **Zero o uno**, **Uno o molti**, **Zero o molti**.
3. [[icon:arrow-left-right|Inverti la direzione]]: scambia le due estremità con le loro punte.

![La finestra Punte](img:savdiagrams/heads-panel "Tipo di connettore, le punte all’inizio e alla fine e Inverti la direzione")

> [!tip]
> Puoi anche scegliere il tipo prima di disegnare: premilo nella libreria [[shapes]] e trascina da una forma all’altra (vedi [La libreria delle forme](help:savdiagrams/shape-library)).

## Colore, spessore e linea

- [[icon:palette|Colore]]: il colore della linea e delle punte.
- [[icon:line-style|Linea]]: **Spessore** (1, 2, 3, 5 o 8), **Linea** **Continua**, **Tratteggiata** o **Punteggiata**, e **Dimensione dell’etichetta**.

## Lo stile resta

Lo stile che scegli diventa quello dei prossimi connettori che disegni, in tutti i tuoi diagrammi. Così un diagramma resta uniforme senza ripetere le scelte.

## Il resto del pannello

[[icon:layers|Disponi]] (ordine, gruppi, blocco: vedi [Allineare, ordinare, raggruppare e bloccare](help:savdiagrams/arrange)), [[duplicate]] e [[delete]].
