---
title: Collegare le forme con i connettori
summary: Disegnare connettori tra le forme, dai puntini o con lo strumento Connettore, spostarne le estremità e scriverci un’etichetta.
category: create
order: 30
keywords: connettore, freccia, linea, collegare, collegamento, etichetta, punta
---

I connettori sono le linee e le frecce tra le forme. Restano attaccati: quando sposti una forma, i suoi connettori la seguono.

## Dai puntini di una forma

È il modo più veloce.

1. Passa il puntatore su una forma (su telefono e tablet: selezionala). Compaiono quattro puntini, uno per lato.
2. Trascina un puntino:
   - **su un’altra forma**: le collega. Se lasci vicino al centro di un lato, il connettore si attacca a quel lato; altrove si attacca al lato più vicino, e lo cambia da solo quando sposti le forme;
   - **su uno spazio vuoto**: nasce una copia della forma lì, già collegata, pronta per scriverci.

![I quattro puntini di una forma](img:savdiagrams/connector-dots "Il puntatore su una forma: un puntino per lato, da trascinare per collegarla")

> [!tip]
> Così costruisci un diagramma di flusso in pochi gesti: forma, trascina il puntino in basso, scrivi, di nuovo.

## Con lo strumento Connettore

1. Premi [[icon:connector|Connettore]] nella barra degli strumenti ([[key:Alt+Shift+C]]). Compare l’aiuto *Trascina da una forma a un’altra*.
2. Trascina da una forma all’altra. La forma di arrivo si illumina quando il connettore si può attaccare.
3. Se parti o arrivi su uno spazio vuoto, quella estremità resta libera, in un punto del foglio.

Dopo il connettore lo strumento torna a **Seleziona**, a meno che non abbia attivato [[menu:Impostazioni > Diagrammi > Tieni lo strumento]].

## Spostare un’estremità

1. Fai clic sul connettore per selezionarlo: alle due estremità compaiono due cerchi (pieni se sono attaccati a una forma).
2. Trascina un cerchio su un’altra forma, su un altro lato della stessa forma, o su uno spazio vuoto per lasciarlo libero.

Su una **linea di vita** (Sequenza UML) i messaggi si attaccano all’altezza che scegli, e la tengono quando sposti la linea.

## Scrivere un’etichetta

1. Fai doppio clic sul connettore (oppure selezionalo e premi [[key:Enter]]).
2. Scrivi l’etichetta, per esempio *sì* o *no*.
3. Premi [[key:Esc]] o fai clic altrove.

La dimensione dell’etichetta si cambia nel pannello del connettore, in [[icon:line-style|Linea]] → **Dimensione dell’etichetta**.

## Che aspetto hanno

Un connettore nuovo è **A gomito**, con una freccia alla fine, oppure prende lo stile che hai usato per ultimo. Per cambiare percorso, punte, colore e linea vedi [Lo stile dei connettori](help:savdiagrams/connector-style).

## Eliminare un connettore

Selezionalo e premi [[delete]] nel pannello o [[key:Delete]]. Quando elimini una forma, se ne vanno anche i connettori attaccati a lei.
