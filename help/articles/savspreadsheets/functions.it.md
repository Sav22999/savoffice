---
title: Funzioni
summary: Le funzioni che SavSpreadsheets conosce, per gruppo, la formula guidata che ne compila una passo per passo, e l’elenco di tutte le funzioni.
category: create
order: 30
keywords: funzioni, SUM, SOMMA, IF, SE, VLOOKUP, CERCA.VERT, XLOOKUP, COUNTIF, formula guidata, elenco funzioni, inserisci funzione
---

SavSpreadsheets conosce più di 200 funzioni, con i nomi inglesi di ogni foglio di calcolo (quelli di Excel e Google Fogli in inglese): `SUM`, `IF`, `VLOOKUP`, `XLOOKUP`, `FILTER`, `UNIQUE`… Si scrivono in una formula: `=SUM(B2:B10)`. Vedi [Formule](help:savspreadsheets/formulas).

## La formula guidata

![Il pannello Formula](img:savspreadsheets/formula-panel "La formula guidata: i campi della funzione, la formula e il risultato")

Se non ricordi come si scrive una funzione, falla compilare passo per passo:

1. Scegli la cella del risultato.
2. Premi [[icon:square-function|Formula guidata]] nella barra della formula (o il pannello **Formula** a destra).
3. Cerca la funzione per nome o per quello che fa, oppure scegli un gruppo (**Matematica**, **Statistica**, **Logica**, **Ricerca**, **Testo**, **Date**, **Informazioni**, **Finanza**), e premila.
4. Compila i campi, uno per argomento: sotto ognuno c’è cosa ci va. [[icon:square-dashed-mouse-pointer|Usa le celle selezionate]] mette l’intervallo che hai scelto sulla griglia (il pannello resta aperto mentre lo scegli).
5. Sotto vedi la **Formula** e il **Risultato qui**, già calcolato. Premi **Inserisci**.

- I testi vanno tra virgolette da soli; celle, intervalli, numeri e formule restano come li scrivi.
- **Esempio** mostra un uso della funzione con il suo risultato; **Prova l’esempio** lo copia nei campi.
- Per le funzioni che accettano altri argomenti (come `SUM` o `IFS`), **Aggiungi un altro** aggiunge un campo.
- **Tutte le funzioni** torna all’elenco.

Se stai già scrivendo una formula, la funzione va dove sta il cursore.

## Le funzioni principali

| Gruppo | Funzioni |
|---|---|
| Matematica | `SUM`, `SUMIF`, `SUMIFS`, `SUMPRODUCT`, `PRODUCT`, `ROUND`, `ROUNDUP`, `ROUNDDOWN`, `MROUND`, `CEILING`, `FLOOR`, `INT`, `TRUNC`, `ABS`, `MOD`, `POWER`, `SQRT`, `RAND`, `RANDBETWEEN`, `SEQUENCE`, `SUBTOTAL`, `LOG`, `LN`, `EXP`, `PI` |
| Statistica | `AVERAGE`, `COUNT`, `COUNTA`, `COUNTBLANK`, `COUNTIF`, `COUNTIFS`, `AVERAGEIF`, `AVERAGEIFS`, `MAX`, `MIN`, `MAXIFS`, `MINIFS`, `MEDIAN`, `MODE`, `STDEV`, `STDEV.P`, `VAR`, `LARGE`, `SMALL`, `RANK`, `PERCENTILE`, `QUARTILE`, `CORREL`, `FORECAST`, `SLOPE`, `INTERCEPT` |
| Logica | `IF`, `IFS`, `IFERROR`, `IFNA`, `AND`, `OR`, `XOR`, `NOT`, `SWITCH` |
| Ricerca | `VLOOKUP`, `HLOOKUP`, `XLOOKUP`, `LOOKUP`, `MATCH`, `XMATCH`, `INDEX`, `CHOOSE`, `OFFSET`, `INDIRECT`, `ROW`, `COLUMN`, `ROWS`, `COLUMNS`, `TRANSPOSE`, `FILTER`, `SORT`, `UNIQUE` |
| Testo | `CONCAT`, `CONCATENATE`, `TEXTJOIN`, `LEFT`, `RIGHT`, `MID`, `LEN`, `LOWER`, `UPPER`, `PROPER`, `TRIM`, `SUBSTITUTE`, `REPLACE`, `FIND`, `SEARCH`, `TEXT`, `VALUE`, `REPT`, `EXACT`, `TEXTBEFORE`, `TEXTAFTER`, `TEXTSPLIT`, `HYPERLINK` |
| Date | `TODAY`, `NOW`, `DATE`, `TIME`, `YEAR`, `MONTH`, `DAY`, `HOUR`, `MINUTE`, `WEEKDAY`, `WEEKNUM`, `EDATE`, `EOMONTH`, `DATEDIF`, `DAYS`, `NETWORKDAYS`, `WORKDAY` |
| Informazioni | `ISBLANK`, `ISNUMBER`, `ISTEXT`, `ISERROR`, `ISNA` |
| Finanza | `PMT`, `FV`, `PV`, `NPER`, `RATE`, `NPV`, `IRR`, `IPMT`, `PPMT` |

Ci sono anche molte altre funzioni, nel gruppo **Altre**: trigonometria (`SIN`, `COS`, `TAN`…), `GCD`, `LCM`, `FACT`, `COMBIN`, `SUMSQ`, `GEOMEAN`, `NORM.DIST`, `SORTBY`, `HSTACK`, `VSTACK`, `RANDARRAY`, `ADDRESS`, `DATEVALUE`, `TIMEVALUE`, `YEARFRAC`, `ISOWEEKNUM`, `CHAR`, `CLEAN`, `FIXED`, `ISEVEN`, `ISODD` e altre.

## Alcuni esempi

| Formula | Risultato |
|---|---|
| `=SUM(B2:B10)` | la somma delle celle da B2 a B10 |
| `=AVERAGE(C2:C30)` | la media |
| `=IF(D2>=18,"adulto","minore")` | un testo o l’altro, secondo la condizione |
| `=COUNTIF(A2:A50,"Roma")` | quante celle contengono “Roma” |
| `=SUMIF(B2:B50,">100",C2:C50)` | la somma di C dove B supera 100 |
| `=VLOOKUP("pera",A2:B20,2,FALSE)` | il valore della seconda colonna nella riga di “pera” |
| `=XLOOKUP(F2,A2:A20,C2:C20,"nessuno")` | lo stesso, più semplice, con un testo se non trova niente |
| `=TEXT(TODAY(),"dd/mm/yyyy")` | la data di oggi come testo |
| `=PMT(3%/12,20*12,-150000)` | la rata mensile di un mutuo |

## L’elenco di tutte le funzioni

La finestra **Funzioni** le mostra tutte, con i loro argomenti e cosa fanno: aprila con [[commands]] (cerca «Funzioni»). Cerca per nome o scegli un gruppo; premi una funzione per iniziare a scriverla nella cella. Chi può solo leggere il foglio, con [[icon:square-function|Formula guidata]], apre questa finestra.
