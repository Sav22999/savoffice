---
title: Percorsi: domande diverse secondo la risposta
summary: Manda chi risponde a un’altra pagina, o alla fine, secondo una scelta o dopo una pagina.
category: create
order: 50
keywords: percorsi, logica, salta, vai a sezione, condizionale, ramificazione, diramazione
---

Un modulo di più pagine può saltarne alcune: secondo la risposta a una scelta, o sempre dopo una pagina. Il modello
**Sondaggio con percorsi** ne mostra un esempio.

Prima dividi il modulo in pagine con [[icon:rows-3|Nuova pagina]]
([Pagine, testi e immagini](help:savforms/pages-text-pictures)).

## Secondo la risposta a una scelta

1. Apri una domanda **Scelta singola** o **Elenco a discesa**.
2. Premi [[more]] nel suo piede → [[icon:git-branch|Vai a una sezione in base alla risposta]].
3. Accanto a ogni opzione, scegli dove porta:
   - **Continua alla sezione successiva**;
   - **Vai a «…»**, una delle pagine più avanti;
   - **Invia il modulo**: il modulo finisce lì, e **Avanti** diventa **Invia**.

![Opzioni che portano a pagine diverse](img:savforms/branching-options "Ogni opzione con la pagina a cui porta")

La domanda mostra allora l’etichetta [[icon:git-branch|Va a una sezione in base alla risposta]]. Premi di nuovo la
stessa voce in [[more]] per disattivarla.

## Dopo una pagina

Ogni **Nuova pagina** ha **Dopo questa sezione** nel suo piede: **Continua alla sezione successiva**, **Vai a «…»**
oppure **Invia il modulo**. È dove porta la pagina quando nessuna scelta della pagina manda altrove.

## Buono a sapersi

- Una pagina può portare solo a pagine **più avanti**, mai indietro: i percorsi non possono girare in tondo.
- Se una pagina ha più di una domanda con percorsi, decide la prima a cui si è risposto.
- **Indietro** riporta chi risponde alla pagina da cui è davvero arrivato.
- Le risposte delle pagine saltate non vengono chieste, anche se quelle domande sono obbligatorie.

Provalo con [[preview]] prima di mandare il link.
