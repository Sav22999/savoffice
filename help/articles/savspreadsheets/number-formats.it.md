---
title: Formati dei numeri
summary: Valuta, percentuale, decimali, date e ore, i codici di formato personalizzati, e la lingua di numeri e date di un foglio di calcolo.
category: create
order: 50
keywords: formato numero, valuta, euro, percentuale, decimali, data, ora, durata, formato personalizzato, codice formato, separatore decimale, lingua, impostazioni della cartella
---

Il formato decide come una cella *mostra* il suo valore: `1234,5` può apparire come `1.234,50`, `1.234,50 €`, `123.450%` o una data. Il valore vero non cambia, e le formule usano quello.

## I pulsanti della barra

[[bar:icon:euro,icon:percent,icon:decimals-arrow-left,icon:decimals-arrow-right,icon:hash]]

- [[icon:euro|Valuta]]: la valuta del foglio, con due decimali (l’icona segue la valuta: €, $ o £).
- [[icon:percent|Percentuale]]: `0,25` diventa `25%`.
- [[icon:decimals-arrow-left|Meno decimali]] e [[icon:decimals-arrow-right|Più decimali]].
- [[icon:hash|Formato numero]] ▾: tutti i formati pronti, ognuno con un esempio.

![Il menu Formato numero](img:savspreadsheets/number-format-menu "I formati pronti, ognuno con un esempio, e Formato personalizzato…")

## I formati pronti

| Formato | Esempio |
|---|---|
| **Automatico** | come lo scrivi |
| **Numero** | 1.234,57 |
| **Numero intero** | 1.235 |
| **Percentuale** | 12,35% o 12% |
| **Scientifico** | 1,23E+03 |
| **Valuta** / **Valuta, arrotondata** | 1.234,57 € / 1.235 € |
| **Valuta, rossa se negativa** | gli importi negativi in rosso |
| **Data**, **Data estesa**, **Giorno e data**, **Mese e anno** | 31/12/2026, 31 dicembre 2026… |
| **Ora**, **Ora con secondi**, **Data e ora** | 14:30, 14:30:15… |
| **Durata** | 30:00:00 (anche oltre le 24 ore) |
| **Frazione** | 1 1/4 |
| **Testo semplice** | quello che scrivi resta testo, anche se sembra un numero |

## Un formato personalizzato

1. In [[icon:hash|Formato numero]] ▾ scegli **Formato personalizzato…** (oppure [[key:Mod+1]], scheda **Numero**).
2. Scrivi il **Codice del formato**, come in ogni foglio di calcolo: `#,##0.00` · `0%` · `dd/mm/yyyy` · `[Red]-0.0`. Sotto vedi un **Esempio** con il valore della cella.
3. Premi **Applica**.

Alcuni codici utili:

| Codice | Mostra |
|---|---|
| `0` / `0.00` | intero / due decimali |
| `#,##0` | con il separatore delle migliaia |
| `0.0%` | percentuale con un decimale |
| `dd/mm/yyyy`, `d mmmm yyyy`, `dddd` | data, data estesa, nome del giorno |
| `hh:mm`, `[h]:mm` | ora, ore totali |
| `#,##0.00;[Red]-#,##0.00` | negativi in rosso |
| `"€ "#,##0.00` | un testo fisso davanti |

I codici si scrivono in inglese (punto per i decimali, virgola per le migliaia): la cella poi li mostra nella lingua del foglio.

## La lingua di numeri e date di un foglio

Ogni foglio di calcolo ha le sue **Impostazioni della cartella**: [[menu:⋮ > Impostazioni della cartella]].

- **Numeri e date mostrati in**: italiano (1.234,5), inglese britannico o americano (1,234.5), francese, tedesco, spagnolo, portoghese, olandese. Cambia il separatore dei decimali e i nomi di mesi e giorni. Un **Esempio** mostra come appariranno.
- **Valuta**: EUR, USD, GBP, CHF, JPY, CNY, INR, BRL, SEK, PLN.
- **Carattere** e **Dimensione** di partenza del testo.

![La finestra Impostazioni della cartella](img:savspreadsheets/workbook-settings "La lingua di numeri e date con un esempio, la valuta, carattere e dimensione")

> [!note]
> Quello che scrivi nelle celle resta sempre inglese standard: `1234.5`, `31/12/2026`, `TRUE`, `=SUM(A1:A9)`. Le impostazioni cambiano solo quello che le celle mostrano.

Per i nuovi fogli di calcolo, lingua e valuta di partenza si scelgono in [[menu:Impostazioni > Nuovi fogli di calcolo]] (vedi [Le impostazioni](help:savspreadsheets/settings)), oppure nella finestra **Nuovo foglio di calcolo**.
