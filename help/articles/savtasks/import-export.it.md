---
title: Importare ed esportare liste
summary: Scaricare una lista in .savtas, CSV o Markdown, aprire un file come nuova lista e aggiungere attività da un testo.
category: files
order: 10
keywords: esportare, importare, scaricare, file, savtas, csv, markdown, txt, checklist, backup, Excel
---

## Scaricare una lista

1. Apri la lista e premi [[more]] in alto a destra.
2. In **File** scegli:
   - **Scarica (.savtas)**: la lista intera (nome, colore, icona, tipo, colonne, ogni attività con sottoattività, etichette, scadenza, ripetizione, promemoria, anche quelle fatte e i giorni delle abitudini). È il formato di SavTasks: riaprendolo ritrovi la lista com’era.
   - **Scarica per fogli di calcolo (.csv)**: una riga per attività (titolo, note, inizio, scadenza, ora, priorità, stella, etichette, sottoattività, ripetizione, colonna, completata, lista), da aprire in SavSpreadsheets o in un altro foglio di calcolo. Dopo il download un messaggio propone **Apri in SavSpreadsheets**.
   - **Scarica come checklist (.md)**: un elenco Markdown con `- [ ]` e `- [x]`; nelle bacheche, una sezione per colonna.

![Il menu File di una lista](img:savtasks/list-menu "Il menu ⋮ di una lista, con la sezione File")

## Aprire un file come nuova lista

1. Nel menu laterale premi [[add]] accanto a **Le mie liste** e scegli [[open-file]] (oppure [[menu:Impostazioni > I tuoi dati > Apri un file]]). Puoi anche trascinare il file dal dispositivo e rilasciarlo in qualsiasi punto della pagina.
2. Scegli un file `.savtas`, `.md` o `.txt`.
3. Diventa una nuova lista, che si apre: il messaggio dice **«…» aperta: n attività**.

Un `.savtas` torna esattamente com’era; un testo diventa una lista con un’attività per riga, che prende il nome del file.

Con SavTasks installata come app puoi anche aprire un `.savtas` dai file del dispositivo, e da SavDrive.

## Aggiungere attività da un testo

Per aggiungere molte attività a una lista che hai già:

1. [[more]] della lista › [[icon:clipboard-paste|Aggiungi da testo]].
2. Incolla o scrivi in **Un’attività per riga**.
3. Premi **Aggiungi**. Il messaggio dice **n attività aggiunte**.

Le regole:

- ogni riga diventa un’attività; le righe vuote e quelle che iniziano con `#` sono saltate;
- `-`, `*`, `•` e `1.` all’inizio vengono tolti;
- `[ ]` e `[x]` vanno bene: `[x]` la segna come fatta;
- una riga rientrata (due spazi o un tab) diventa una sottoattività di quella sopra.

```
Comprare il pane
- [ ] Chiamare Anna
  - [ ] una sottoattività (rientrata)
```

> [!note]
> Un file può essere grande al massimo 6 MB. Un file che non è una lista `.savtas` né un testo dà **Il file non è una lista .savtas o un elenco di testo.**

## Tutti i tuoi dati

Per scaricare insieme tutte le liste e le attività vedi [I tuoi dati in SavTasks](help:savtasks/your-data). Per il tempo tracciato, l’esportazione è nella vista **Tempo** ([Resoconti del tempo e tariffe](help:savtasks/time-reports)).
