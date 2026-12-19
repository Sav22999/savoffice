---
title: Aggiungere attività con una riga
summary: L’aggiunta rapida capisce giorni, orari, priorità, etichette, liste, ripetizioni e la stella scritti nel titolo.
category: create
order: 30
keywords: aggiunta rapida, linguaggio naturale, scrivere, domani, priorità, etichetta, ripetizione
---

Nelle viste **Oggi**, **Prossimi**, **In arrivo**, **Preferiti** e nelle etichette, in alto c’è il riquadro **Aggiungi un’attività…**. Scrivi l’attività come la diresti: SavTasks toglie dal titolo quello che riconosce e lo mette al posto giusto.

![L’aggiunta rapida mentre scrivi](img:savtasks/quick-add-hints "Sotto il riquadro, «Ho capito:» mostra quello che è stato riconosciuto")

1. Premi il riquadro (oppure [[key:Alt+Shift+N]]).
2. Scrivi, per esempio, «Chiamare Anna domani 15:00 !alta #lavoro @Casa».
3. Controlla **Ho capito:** sotto il riquadro: giorno, ripetizione, priorità, etichette, lista e stella.
4. Premi [[key:Enter]] per aggiungerla, [[key:Esc]] per cancellare la riga.

## Cosa capisce

Funziona in italiano e in inglese.

| Scrivi | Diventa |
|---|---|
| `oggi`, `domani`, `dopodomani`, `stasera` (alle 20:00) | la scadenza |
| `lunedì`, `venerdì`… | il prossimo giorno con quel nome |
| `prossima settimana` | lunedì prossimo |
| `tra 3 giorni`, `tra 2 settimane` | tanti giorni da oggi |
| `25/12`, `25/12/2027`, `2027-12-25` | quella data |
| `15:00`, `9.30`, `alle 9`, `3pm` | l’ora (senza giorno: oggi) |
| `!`, `!!`, `!!!` oppure `!bassa`, `!media`, `!alta` | la priorità |
| `#parola` | un’etichetta |
| `@nome` | la lista che si chiama così (basta l’inizio del nome) |
| `*` da solo | la stella |
| `ogni giorno`, `ogni settimana`, `ogni mese`, `ogni anno` | una ripetizione |
| `ogni lunedì`, `giorni feriali` | ogni settimana quel giorno, o dal lunedì al venerdì |

## Dove finisce

- Nella lista scritta con `@`; altrimenti nella lista scelta in [[settings]] per le nuove attività (all’inizio **In arrivo**).
- In **Oggi** riceve la scadenza di oggi, in **Preferiti** la stella, nella vista di un’etichetta quell’etichetta.
- Se ha una scadenza riceve anche il promemoria automatico, se è attivo (vedi [Scadenze, orari e promemoria](help:savtasks/due-dates-reminders)).

Se l’attività finisce in una lista che non vedi, un messaggio dice **Aggiunta a …**.

> [!tip]
> Un’etichetta in fondo alla riga sparisce dal titolo; una nel mezzo della frase («comprare #pane e latte») resta come parola e diventa anche etichetta.

Per la ripetizione e il promemoria nei dettagli vedi [Attività che si ripetono](help:savtasks/repeat-tasks).
