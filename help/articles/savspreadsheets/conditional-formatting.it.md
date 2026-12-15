---
title: Formattazione condizionale
summary: Celle che cambiano colore da sole secondo il valore: maggiore di, tra, contiene, valori ripetuti, scale di colori, barre di dati e formule.
category: features
order: 20
keywords: formattazione condizionale, evidenzia, colore automatico, regola, scala di colori, barre di dati, valori duplicati, maggiore di, formula
---

Le celle cambiano aspetto da sole quando il valore rispetta una regola: i voti insufficienti in rosso, le spese più alte evidenziate, una scala dal rosso al verde.

![Una scala di colori sui voti](shot:savspreadsheets/1.jpg "La colonna della media colorata dal rosso al verde")

## Una regola veloce

1. Scegli le celle.
2. Premi **Formattazione condizionale** ▾ nella barra degli strumenti. Sotto **Evidenzia le celle**:
   - **Maggiore di…**, **Minore di…**, **Tra…**, **Contiene…**: si apre la regola per scrivere il valore;
   - **Valori ripetuti**, **Scala di colori**, **Barre di dati**: si applicano subito.
3. Premi **Salva**.

## Tutte le regole

![Le regole del foglio](img:savspreadsheets/cf-rules "La finestra Formattazione condizionale")

**Gestisci le regole…** (anche dal clic destro: **Formattazione condizionale…**) mostra le regole del foglio, ognuna con un’anteprima e le sue celle: [[edit]] per cambiarla, [[delete]] per toglierla, **Aggiungi una regola** per una nuova. Premi **Salva** per tenere le modifiche.

Una regola ha:

- **Intervallo**: le celle;
- **Regola**: **Maggiore di**, **Minore di**, **Almeno**, **Al massimo**, **Uguale a**, **Diverso da**, **Tra**, **Contiene**, **È vuota**, **Non è vuota**, **Valori ripetuti**, **Valori più alti** (**Quanti**), **La formula è vera**, **Scala di colori**, **Barre di dati**;
- il **Valore** (o i due valori di **Tra**);
- l’aspetto: **Colore di riempimento**, **Colore del testo**, **Grassetto**. Per **Scala di colori**: i colori di **Più basso**, **Centro** (facoltativo) e **Più alto**; per **Barre di dati**: il colore delle barre.

## Una regola con una formula

Con **La formula è vera** scrivi una formula (senza `=`) per la prima cella dell’intervallo: si sposta sulle altre come quando la copi. Per esempio, su A2:D20, `$C2<$D2` colora tutta la riga quando C è minore di D.

> [!note]
> Nei file .xlsx scaricati restano le regole più semplici.
