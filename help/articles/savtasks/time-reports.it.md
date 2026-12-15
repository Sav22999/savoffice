---
title: Resoconti del tempo e tariffe
summary: La vista Tempo con le ore per progetto, cliente e attività, le tariffe orarie, la valuta e l’esportazione in CSV o in SavSpreadsheets.
category: features
order: 70
keywords: resoconto, report, ore, tariffa, importo, fattura, valuta, CSV, SavSpreadsheets, foglio di calcolo
---

La vista [[icon:timer|Tempo]], nel menu laterale, raccoglie tutto il tempo tracciato con il timer o a mano.

![La vista Tempo](img:savtasks/time-view "La vista Tempo: totali, per progetto o cliente, per attività, le voci")

## Scegliere il periodo

1. In alto scegli **Settimana**, **Mese** o **Intervallo**.
2. Con **Settimana** e **Mese** usa [[previous]] e [[next]]; **Questa settimana** o **Questo mese** ti riporta al periodo attuale.
3. Con **Intervallo** scegli i giorni **Dalle** e **Alle**.

Accanto puoi filtrare per progetto (**Tutti i progetti**, una lista, **Nessun progetto**) e per **Tutte le voci**, **Solo fatturabili** o **Non fatturabili**.

## Cosa mostra

- In alto i totali: **Ore**, **Ore fatturabili** e **Importo**.
- **Per progetto o cliente**: ore, ore fatturabili, tariffa e importo di ogni lista, con il totale.
- **Per attività**: ore e importo di ogni attività.
- **Voci**: ogni voce, giorno per giorno. Premine una per cambiarla.

## Le tariffe orarie

Ogni lista può avere una tariffa oraria: il suo tempo fatturabile viene moltiplicato per la tariffa.

1. Premi [[icon:coins|Tariffe e valuta]] in alto nella vista **Tempo**.
2. Scegli la **Valuta** (EUR, USD, GBP, CHF, JPY, CNY, INR, BRL, SEK, PLN).
3. Scrivi la tariffa accanto alle liste che ti servono; lascia vuoto per nessuna tariffa.
4. Premi **Salva**.

Puoi anche darla a una lista sola: [[more]] della lista › **Nome, colore e icona** › **Tariffa oraria**.

## Esportare

Premi [[export]] in alto:

- **Scarica CSV**: un file con una riga per voce (giorno, dalle, alle, ore, progetto, attività, nota, fatturabile, tariffa, importo), poi i totali.
- **Apri in SavSpreadsheets**: crea un foglio di calcolo con due fogli, **Voci** (ore, tariffa e importo come formule) e **Riepilogo** (i totali per progetto e per attività), lo salva in SavDrive e lo apre in SavSpreadsheets. Se non hai fatto l’accesso a SavDrive, il file `.savspr` viene scaricato.

Il file contiene le voci del periodo e dei filtri scelti.
