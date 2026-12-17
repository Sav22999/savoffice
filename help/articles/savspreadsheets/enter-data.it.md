---
title: Inserire i dati
summary: Scrivere testi, numeri e date nelle celle, modificarli, riempire una serie con il quadratino, copiare, incollare e svuotare.
category: create
order: 10
keywords: scrivere, inserire, modificare cella, date, numeri, riempimento, serie, trascinare, completamento automatico, suggerimenti, copia, incolla, incolla valori, svuota, annulla
---

## Scrivere in una cella

1. Scegli una cella e comincia a scrivere: quello che scrivi prende il posto del contenuto.
2. Premi [[key:Enter]] per confermare e scendere, [[key:Tab]] per andare a destra, [[key:Esc]] per lasciar perdere.
3. Per **modificare** il contenuto senza cancellarlo, fai doppio clic sulla cella, premi [[key:F2]], oppure premi la barra della formula in alto.

Un testo lungo si allunga sulle celle vuote a destra; per andare a capo dentro la cella premi [[key:Alt+Enter]], oppure usa **Testo a capo** (vedi [Formattare le celle](help:savspreadsheets/format-cells)).

## Testi già scritti

Mentre scrivi, sotto la cella compaiono i testi delle altre celle del foglio che iniziano allo stesso modo, prima quelli della stessa colonna.

- Premi [[key:Down]] per sceglierne uno, poi [[key:Enter]] o [[key:Tab]] per metterlo nella cella; oppure premilo con il mouse o con il dito.
- Se non scegli nulla, continua a scrivere: [[key:Enter]] conferma quello che hai scritto tu. [[key:Esc]] chiude l’elenco.

Per non vederli, spegni **Suggerisci i testi già scritti** nelle [impostazioni](help:savspreadsheets/settings), in **Scrittura nelle celle**.

## Numeri, date e testi

Quello che scrivi si legge sempre in inglese standard, qualunque sia la lingua del foglio:

| Scrivi | Diventa |
|---|---|
| `1234.5` | un numero (il punto è il separatore dei decimali) |
| `31/12/2026` | una data (giorno/mese/anno) |
| `25%` | 0,25, mostrato come percentuale |
| `€ 12.50`, `12.50 €`, `$1,200` | un importo, con il formato della valuta |
| `TRUE`, `FALSE` | vero o falso |
| `'0123` | il testo `0123` (l’apostrofo iniziale tiene il testo così com’è) |
| `=…` | una formula (vedi [Formule](help:savspreadsheets/formulas)) |

Come le celle *mostrano* numeri e date (`1.234,50`, `31 dicembre 2026`) dipende dalla lingua del foglio e dal formato: vedi [Formati dei numeri](help:savspreadsheets/number-formats).

> [!tip]
> [[key:Mod]] + **;** scrive la data di oggi, [[key:Mod+Shift]] + **;** l’ora attuale.

## Scrivere in molte celle insieme

- Scegli le celle, scrivi, poi premi [[key:Mod+Enter]]: lo stesso contenuto va in tutte. Una formula si sposta su ogni cella come quando la copi.
- [[key:Mod+D]] copia la prima riga della scelta nelle righe sotto; [[key:Mod+R]] la prima colonna in quelle a destra.

## Il quadratino di riempimento

![Il quadratino di riempimento](img:savspreadsheets/fill-handle "Una serie continuata trascinando il quadratino")

Il quadratino all’angolo in basso a destra della scelta continua una serie:

1. Scegli una o più celle di partenza (per esempio `1` e `2`, oppure `Gennaio`).
2. Trascina il quadratino in basso o a destra (anche in alto o a sinistra).

| Parti da | Ottieni |
|---|---|
| due o più numeri (`5`, `10`) | lo stesso passo: 15, 20, 25… |
| un numero solo | lo stesso numero ripetuto |
| una data | un giorno dopo l’altro |
| un testo con un numero in fondo (`Settimana 1`) | Settimana 2, Settimana 3… |
| nomi di mesi o di giorni | il mese o il giorno dopo |
| una formula | la formula, con i riferimenti spostati come quando la copi |
| altro | lo stesso contenuto ripetuto |

## Copiare, tagliare, incollare

- [[cut]] [[key:Mod+X]], [[copy]] [[key:Mod+C]], [[paste]] [[key:Mod+V]]: anche dal clic destro. Dopo **Taglia**, l’area resta segnata finché non incolli; [[key:Esc]] la toglie.
- **Incolla solo i valori** ([[key:Mod+Shift+V]]): i risultati, senza formule né formato.
- **Incolla solo il formato**: l’aspetto delle celle copiate, senza il contenuto.
- Puoi incollare da altri programmi (Excel, una pagina web): restano grassetto, colori e allineamento.

> [!note]
> Se il browser non permette di usare gli appunti dal menu, l’app ti dice di premere i tasti ([[key:Mod+V]]).

## Svuotare le celle

- [[key:Delete]] o [[key:Backspace]], o **Svuota il contenuto** dal clic destro: il contenuto va via, il formato resta.
- **Cancella la formattazione**: resta il contenuto, va via l’aspetto.

Hai sbagliato? [[undo]] ([[key:Mod+Z]]) torna indietro fino a 200 passi.

## Sul telefono

Tocca una cella per sceglierla; toccala di nuovo per scriverci. Il quadratino di riempimento si trascina anche con il dito. Copia e incolla sono nel menu della pressione lunga. Vedi [Telefono e tablet](help:savspreadsheets/phone-tablet).
