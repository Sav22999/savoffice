---
title: Formule
summary: Scrivere una formula, usare riferimenti a celle, intervalli e altri fogli, i riferimenti fissi con F4, la somma automatica e i messaggi di errore.
category: create
order: 20
keywords: formula, calcolo, uguale, riferimento, intervallo, $A$1, assoluto, relativo, somma automatica, errore, #DIV/0!, #N/A, #REF!, #SPILL!
---

Una formula comincia con `=` e calcola un risultato: `=B2*C2`, `=SUM(B2:B10)`, `=IF(D2>0,"sì","no")`. Quando le celle che legge cambiano, il risultato si aggiorna da solo.

## Scrivere una formula

![Una formula con i riferimenti colorati](img:savspreadsheets/formula-references "Ogni riferimento ha il suo colore, nella formula e sulla griglia")

1. Scegli la cella del risultato e scrivi `=`.
2. Scrivi il calcolo. Per mettere un riferimento, **premi una cella** (o trascina su un intervallo): il suo indirizzo entra dove c’è il cursore. Funzionano anche le frecce.
3. Premi [[key:Enter]].

Mentre scrivi:

- ogni riferimento ha un colore, e la stessa cornice colorata compare sulla griglia;
- appena scrivi le prime lettere di una funzione compare l’elenco dei suggerimenti, con una breve spiegazione: scegli con [[key:Up]] [[key:Down]] e premi [[key:Enter]] o [[key:Tab]];
- dentro le parentesi di una funzione un riquadro mostra i suoi argomenti, con quello che stai scrivendo in evidenza;
- le parentesi lasciate aperte si chiudono da sole quando confermi.

> [!note]
> Le formule si scrivono in inglese, come in ogni foglio di calcolo: `SUM`, non `SOMMA`; la virgola separa gli argomenti e il punto i decimali (`=ROUND(A1, 2)`, `=A1*1.22`).

## Operatori

| Scrivi | Fa |
|---|---|
| `+ - * /` | somma, sottrazione, moltiplicazione, divisione |
| `^` | potenza (`=2^10`) |
| `%` | percentuale (`=B2*10%`) |
| `&` | unisce testi (`=A2&" "&B2`) |
| `= <> < > <= >=` | confronti, veri o falsi |
| `A1:B9` | un intervallo |
| `"testo"` | un testo, tra virgolette |

## Riferimenti relativi e fissi

Quando copi una formula (o la trascini con il quadratino), i riferimenti si spostano con lei: `=B2*C2` copiata sotto diventa `=B3*C3`. Per tenere fermo un riferimento metti `$`:

- `$A$1`: colonna e riga fisse;
- `A$1`: solo la riga fissa;
- `$A1`: solo la colonna fissa.

Mentre scrivi, [[key:F4]] cambia il riferimento dove sta il cursore: `$A$1` → `A$1` → `$A1` → `A1`.

## Altri fogli

Mentre scrivi una formula, passa a un altro foglio con le schede in basso e premi una cella: entra un riferimento come `'Spese'!B4`. Se rinomini il foglio, le formule che lo usano si aggiornano.

## Somma automatica

Il pulsante [[icon:sigma|Funzioni]] della barra degli strumenti ha **Somma** ([[key:Alt+=]]), **Media**, **Conta i numeri**, **Massimo**, **Minimo** e **Formula guidata…**:

- con una sola cella scelta, prepara la formula sui numeri subito sopra (o a sinistra): controlla e premi [[key:Enter]];
- con una colonna di numeri scelta, scrive il risultato sotto ogni colonna.

Senza scrivere niente, la barra in basso mostra la **Somma** (o media, conteggio, minimo, massimo) delle celle scelte.

## Risultati su più celle

Alcune funzioni danno una tabella di risultati (`FILTER`, `SORT`, `UNIQUE`, `SEQUENCE`, `TRANSPOSE`…): la scrivi in una cella e i risultati riempiono le celle sotto e a destra. Se lì c’è già qualcosa, compare `#SPILL!`: svuota quelle celle.

## Gli errori

| Errore | Cosa vuol dire |
|---|---|
| `#DIV/0!` | una divisione per zero (o per una cella vuota) |
| `#N/A` | un valore cercato non c’è (per esempio con `VLOOKUP` o `MATCH`) |
| `#NAME?` | una funzione o un nome che non esiste: controlla come l’hai scritto |
| `#VALUE!` | un tipo sbagliato, per esempio un testo dove serve un numero |
| `#REF!` | un riferimento che non esiste più, o una formula che legge se stessa (riferimento circolare) |
| `#NUM!` | un numero impossibile (per esempio `=SQRT(-1)`) |
| `#SPILL!` | i risultati non hanno spazio: qualcosa occupa le celle dove dovrebbero andare |
| `#CALC!` | un calcolo che non si può fare (per esempio un `FILTER` che non trova niente senza un valore per il caso vuoto) |

Per ogni errore puoi decidere cosa mostrare con `IFERROR` o `IFNA`. Vedi [Funzioni](help:savspreadsheets/functions).
