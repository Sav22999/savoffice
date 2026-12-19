---
title: Importare l’estratto conto (CSV)
summary: Portare in un gruppo le spese dell’estratto conto della banca: colonne, formati, anteprima, doppioni e categorie dalle parole chiave.
category: features
order: 60
keywords: banca, estratto conto, CSV, importare, movimenti, carta, parole chiave, categorie automatiche
---

Puoi portare le uscite dell’estratto conto della tua banca in un gruppo, di solito quello personale. Il file viene letto **qui, nel tuo browser**: si salvano solo le righe che scegli.

## Importare

1. Apri **Importa dalla banca (CSV)**: da **Le mie spese** (**Importa CSV**), dal menu [[more]] di un gruppo, o dal riquadro del gruppo personale.
2. In **Nel gruppo** scegli dove vanno le spese (il gruppo personale è proposto per primo).
3. In un gruppo condiviso scegli **Per chi**: **Solo per me** o **Tra tutti in parti uguali**. Le hai pagate tu: in un gruppo condiviso cambiano i saldi.
4. Trascina il CSV della banca nella zona indicata, o fai clic per sceglierlo.
5. Controlla le **Colonne** e i formati (qui sotto) finché l’**Anteprima** è giusta.
6. Spunta le righe che vuoi (**Tutte**, **Nessuna**) e cambia le categorie se serve.
7. Premi **Importa 12** (il numero delle righe scelte).

![L’import dalla banca](img:savsplits/bank-import "Le colonne, i formati e l’anteprima delle righe")

## Colonne e formati

SavSplits indovina tutto dal file; puoi correggere:

- **Colonne**: **Data**, **Descrizione** e **Importo**, oppure **Uscite** ed **Entrate** se la banca usa due colonne;
- **Importi**: **Una colonna, con segno** o **Due colonne: uscite ed entrate**; **Le spese sono** negative o positive;
- **Separatore** (punto e virgola, virgola, tabulazione, barra), **Separatore decimale** (virgola o punto), **Formato data**;
- **La prima riga ha i nomi delle colonne** e **Righe da saltare in cima**.

La volta dopo, un file con le stesse colonne si legge allo stesso modo da solo.

## L’anteprima

Sopra le righe vedi quante se ne importano e il totale, e quante restano fuori:

- **entrate, escluse**: le entrate non diventano spese;
- **non leggibili**: righe senza data o importo validi;
- **già nel gruppo**: stesso giorno e stesso importo di una spesa che c’è già (**Già presente**): restano fuori, a meno che tu non le spunti.

## Le parole chiave

Ogni riga riceve la categoria della **parola chiave** che la sua descrizione contiene. Quando cambi a mano una categoria, SavSplits ricorda la parola chiave per la prossima volta.

Per vederle e cambiarle: [[more]] › [[icon:tag|Parole chiave]] in **Le mie spese**. Aggiungi, cambia la categoria, togli, poi [[save]].

> [!note]
> Il file non viene mai inviato: al server arrivano solo le righe che importi, come spese pagate da te. Al massimo 1000 righe alla volta.
