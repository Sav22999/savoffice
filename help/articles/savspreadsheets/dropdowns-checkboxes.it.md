---
title: Menu a tendina, caselle di controllo e convalida
summary: Far scegliere un valore da un elenco, mettere caselle da spuntare, e limitare cosa si può scrivere nelle celle.
category: create
order: 80
keywords: menu a tendina, elenco a discesa, dropdown, casella di controllo, checkbox, spunta, convalida dati, validazione, limiti, regole
---

Tutto parte da **Menu a tendina e convalida** ([[icon:list-checks]]) nella barra degli strumenti, o dal clic destro sulle celle scelte.

## Un menu a tendina

![Un menu a tendina aperto](img:savspreadsheets/dropdown "La freccia della cella apre l’elenco dei valori")

1. Scegli le celle e premi **Menu a tendina…**.
2. In **Valori** scrivi le scelte, una per riga. Se le celle hanno già dei valori, l’elenco parte da quelli; **Dalle celle selezionate** lo riempie di nuovo.
3. Premi **Salva**.

Le celle mostrano una freccia: premila per scegliere un valore (quello di adesso ha la spunta; **Svuota il contenuto** lo toglie). Puoi anche scrivere: con **Suggerisci i valori mentre scrivi** compaiono le scelte che contengono quello che scrivi.

Nella stessa finestra:

- **Mostra la freccia nelle celle**, e se mostrarla **solo al passaggio del mouse** o **solo se la cella è selezionata**;
- **Rifiuta gli altri valori**: altrimenti gli altri valori sono accettati e segnati con un angolo rosso.

## Caselle di controllo

Scegli le celle e premi **Caselle di controllo**: ogni cella diventa una casella, non spuntata (il suo valore è `FALSE`; spuntata, `TRUE`). Premi una casella per spuntarla, oppure scegli le celle e premi [[key:Space]].

Con **Caselle di controllo a 3 stati** un clic passa da FALSO → VERO → indeterminato (cella vuota) → FALSO.

> [!tip]
> Le caselle si contano con le formule: `=COUNTIF(B2:B20,TRUE)` dice quante sono spuntate.

## Limitare cosa si scrive

**Convalida dati…** apre la finestra completa:

1. **Intervallo**: le celle della regola.
2. **Consenti**: **Un elenco di valori**, **Caselle di controllo**, **Numeri**, **Numeri interi**, **Date** o **Lunghezza del testo**.
3. Per numeri, date e testi: **Minimo** e **Massimo** (per i testi, **Lunghezza minima** e **Lunghezza massima**).
4. **Rifiuta gli altri valori**: un valore fuori regola non entra (l’app dice **Questo valore non è ammesso in questa cella**); spento, entra ma la cella ha un angolo rosso.
5. Premi **Salva**.

Se le celle scelte sono già in una regola, la finestra cambia quella regola (te lo dice), e **Rimuovi** la toglie.

## Togliere

Dal clic destro: **Rimuovi le caselle di controllo** (le celle tornano vuote) o **Rimuovi il menu a tendina** (resta il valore scelto). Valgono solo per le celle scelte: il resto della regola rimane.

> [!note]
> Nei file .xlsx scaricati restano i menu a tendina (le regole con un elenco). Vedi [Scaricare](help:savspreadsheets/download).
