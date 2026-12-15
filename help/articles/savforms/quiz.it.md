---
title: Creare un quiz
summary: Risposte giuste e punti: chi risponde vede subito il punteggio, e le risposte giuste se vuoi.
category: create
order: 60
keywords: quiz, test, verifica, esame, punteggio, punti, risposta giusta, risposta corretta, voto
---

Un quiz è un modulo in cui alcune domande hanno una risposta giusta e dei punti. Parti dal modello **Quiz**, oppure
trasforma un modulo qualsiasi.

## Trasformare un modulo in un quiz

1. Apri la scheda [[icon:settings|Impostazioni]].
2. Sotto **Quiz**, attiva **È un quiz**.
3. Scegli se chi risponde vede il risultato subito dopo l’invio:
   - **Mostra il punteggio**;
   - **Mostra le risposte giuste**, insieme al punteggio.

## Segnare le risposte giuste

Torna in **Domande** e apri una domanda:

- **Scelta singola** ed **Elenco a discesa**: premi il cerchio accanto all’opzione giusta
  ([[icon:circle|Segna come giusta]]); diventa [[icon:circle-check|Risposta giusta]].
- **Caselle di controllo**: segna tutte le opzioni giuste. I punti arrivano solo se chi risponde spunta esattamente
  quelle.
- **Risposta breve**: scrivi le **Risposte giuste**, separate da `|` (per esempio `Roma | Rome`). Maiuscole e spazi
  non contano.

Nel piede della domanda, [[icon:trophy|punti]] stabilisce quanti punti vale (da 0 a 100, all’inizio 1).

![Una domanda di un quiz](img:savforms/quiz-question "L’opzione giusta segnata, e i punti nel piede")

> [!note]
> Le domande degli altri tipi non hanno una risposta giusta: si chiedono come in un modulo qualsiasi e non danno punti.

## Cosa vede chi risponde

Dopo **Invia**, con **Mostra il punteggio**: il punteggio (per esempio 7/10) e, per ogni domanda con punti, se era
giusta. Con **Mostra le risposte giuste**, la risposta giusta accanto a quelle sbagliate.

## I punteggi nelle risposte

Nella scheda **Risposte**, un quiz aggiunge **Punteggio medio** e un grafico **Punteggi**; una per una, ogni risposta
mostra il suo punteggio e un segno [[icon:circle-check|giusta]] o [[icon:circle-x|sbagliata]] accanto a ogni domanda.
Il CSV ha una colonna **Punteggio**. Vedi [Leggere le risposte](help:savforms/answers-summary).

Nella home, i quiz hanno un’etichetta [[icon:trophy|Quiz]].
