---
title: Functions
summary: The functions SavSpreadsheets knows, by group, the guided formula that fills one in step by step, and the list of all the functions.
category: create
order: 30
keywords: functions, SUM, IF, VLOOKUP, XLOOKUP, COUNTIF, guided formula, function list, insert function, function wizard
---

SavSpreadsheets knows more than 200 functions, with the English names of every spreadsheet (those of Excel and Google Sheets): `SUM`, `IF`, `VLOOKUP`, `XLOOKUP`, `FILTER`, `UNIQUE`… They are written in a formula: `=SUM(B2:B10)`. See [Formulas](help:savspreadsheets/formulas).

## The guided formula

![The Formula panel](img:savspreadsheets/formula-panel "The guided formula: the fields of the function, the formula and the result")

If you do not remember how a function is written, have it filled in step by step:

1. Choose the cell of the result.
2. Press [[icon:square-function|Guided formula]] in the formula bar (or the **Formula** panel on the right).
3. Search the function by its name or by what it does, or choose a group (**Maths**, **Statistics**, **Logic**, **Lookup**, **Text**, **Dates**, **Information**, **Finance**), and press it.
4. Fill in the fields, one for each argument: under each one it says what goes there. [[icon:square-dashed-mouse-pointer|Use the selected cells]] puts in the range you chose on the grid (the panel stays open while you choose it).
5. Below you see the **Formula** and **Result here**, already computed. Press **Insert**.

- Texts are put in quotes by themselves; cells, ranges, numbers and formulas stay as you write them.
- **Example** shows a use of the function with its result; **Try the example** copies it into the fields.
- For functions that take more arguments (such as `SUM` or `IFS`), **Add another** adds a field.
- **All the functions** goes back to the list.

If you are already writing a formula, the function goes where the caret is.

## The main functions

| Group | Functions |
|---|---|
| Maths | `SUM`, `SUMIF`, `SUMIFS`, `SUMPRODUCT`, `PRODUCT`, `ROUND`, `ROUNDUP`, `ROUNDDOWN`, `MROUND`, `CEILING`, `FLOOR`, `INT`, `TRUNC`, `ABS`, `MOD`, `POWER`, `SQRT`, `RAND`, `RANDBETWEEN`, `SEQUENCE`, `SUBTOTAL`, `LOG`, `LN`, `EXP`, `PI` |
| Statistics | `AVERAGE`, `COUNT`, `COUNTA`, `COUNTBLANK`, `COUNTIF`, `COUNTIFS`, `AVERAGEIF`, `AVERAGEIFS`, `MAX`, `MIN`, `MAXIFS`, `MINIFS`, `MEDIAN`, `MODE`, `STDEV`, `STDEV.P`, `VAR`, `LARGE`, `SMALL`, `RANK`, `PERCENTILE`, `QUARTILE`, `CORREL`, `FORECAST`, `SLOPE`, `INTERCEPT` |
| Logic | `IF`, `IFS`, `IFERROR`, `IFNA`, `AND`, `OR`, `XOR`, `NOT`, `SWITCH` |
| Lookup | `VLOOKUP`, `HLOOKUP`, `XLOOKUP`, `LOOKUP`, `MATCH`, `XMATCH`, `INDEX`, `CHOOSE`, `OFFSET`, `INDIRECT`, `ROW`, `COLUMN`, `ROWS`, `COLUMNS`, `TRANSPOSE`, `FILTER`, `SORT`, `UNIQUE` |
| Text | `CONCAT`, `CONCATENATE`, `TEXTJOIN`, `LEFT`, `RIGHT`, `MID`, `LEN`, `LOWER`, `UPPER`, `PROPER`, `TRIM`, `SUBSTITUTE`, `REPLACE`, `FIND`, `SEARCH`, `TEXT`, `VALUE`, `REPT`, `EXACT`, `TEXTBEFORE`, `TEXTAFTER`, `TEXTSPLIT`, `HYPERLINK` |
| Dates | `TODAY`, `NOW`, `DATE`, `TIME`, `YEAR`, `MONTH`, `DAY`, `HOUR`, `MINUTE`, `WEEKDAY`, `WEEKNUM`, `EDATE`, `EOMONTH`, `DATEDIF`, `DAYS`, `NETWORKDAYS`, `WORKDAY` |
| Information | `ISBLANK`, `ISNUMBER`, `ISTEXT`, `ISERROR`, `ISNA` |
| Finance | `PMT`, `FV`, `PV`, `NPER`, `RATE`, `NPV`, `IRR`, `IPMT`, `PPMT` |

There are many more, in the **Other** group: trigonometry (`SIN`, `COS`, `TAN`…), `GCD`, `LCM`, `FACT`, `COMBIN`, `SUMSQ`, `GEOMEAN`, `NORM.DIST`, `SORTBY`, `HSTACK`, `VSTACK`, `RANDARRAY`, `ADDRESS`, `DATEVALUE`, `TIMEVALUE`, `YEARFRAC`, `ISOWEEKNUM`, `CHAR`, `CLEAN`, `FIXED`, `ISEVEN`, `ISODD` and others.

## A few examples

| Formula | Result |
|---|---|
| `=SUM(B2:B10)` | the sum of the cells from B2 to B10 |
| `=AVERAGE(C2:C30)` | the average |
| `=IF(D2>=18,"adult","minor")` | one text or the other, by the condition |
| `=COUNTIF(A2:A50,"Rome")` | how many cells hold “Rome” |
| `=SUMIF(B2:B50,">100",C2:C50)` | the sum of C where B is over 100 |
| `=VLOOKUP("pear",A2:B20,2,FALSE)` | the value of the second column in the row of “pear” |
| `=XLOOKUP(F2,A2:A20,C2:C20,"none")` | the same, simpler, with a text when nothing is found |
| `=TEXT(TODAY(),"dd/mm/yyyy")` | today’s date as a text |
| `=PMT(3%/12,20*12,-150000)` | the monthly payment of a loan |

## The list of all the functions

The **Functions** window shows all of them, with their arguments and what they do: open it with [[commands]] (search “Functions”). Search by name or choose a group; press a function to start writing it in the cell. Who can only read the spreadsheet opens this window with [[icon:square-function|Guided formula]].
