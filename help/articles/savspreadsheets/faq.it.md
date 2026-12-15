---
title: Problemi e domande
summary: Le risposte alle domande più comuni: salvataggio, formule in inglese, numeri che restano testo, celle che non si modificano, file di Excel, limiti e messaggi.
category: problems
order: 10
keywords: problemi, domande, FAQ, aiuto, non funziona, errore, salvataggio, SOMMA, virgola, sola lettura, limiti
---

## Devo salvare?

No: ogni modifica si salva da sola, e sotto il titolo leggi **Salvato**. Senza connessione leggi **Offline: le modifiche aspettano**: si salvano quando torna (vedi [Offline e senza account](help:savspreadsheets/offline-guest)). Se dopo un problema compare **Sono state recuperate le modifiche rimaste in questo browser**, quello che non era arrivato è stato rimesso a posto.

## Scrivo `=SOMMA(A1:A5)` e compare #NAME?

Le funzioni hanno i nomi inglesi, come in ogni foglio di calcolo: `=SUM(A1:A5)`. Vedi [Funzioni](help:savspreadsheets/functions) e la [formula guidata](help:savspreadsheets/functions), che le scrive per te.

## Scrivo `1,5` e resta un testo (o diventa 15)

Nelle celle si scrive sempre in inglese standard: il punto è il separatore dei decimali (`1.5`) e le date sono giorno/mese/anno (`31/12/2026`). La cella poi mostra `1,5` se il foglio è in italiano. Vedi [Inserire i dati](help:savspreadsheets/enter-data).

## I numeri si vedono con il punto invece della virgola

Il foglio di calcolo mostra i numeri in un’altra lingua: cambiala in [[menu:⋮ > Impostazioni della cartella > Numeri e date mostrati in]]. Vedi [Formati dei numeri](help:savspreadsheets/number-formats).

## Una formula mostra un errore

Ogni errore (`#DIV/0!`, `#N/A`, `#REF!`, `#SPILL!`…) è spiegato in [Formule](help:savspreadsheets/formulas).

## Non riesco a modificare una cella

- Sopra la griglia c’è **Sola lettura** o **Puoi commentare**: hai quel permesso sul foglio di calcolo. Chiedi al proprietario il permesso **Scrittura**.
- In basso c’è **Sola lettura**: hai quel permesso solo su questo foglio.
- **Queste celle sono protette: solo alcune persone possono modificarle.**: vedi [Proteggere fogli e celle](help:savspreadsheets/protect-sheets).
- La cella ha una casella di controllo: premila (o [[key:Space]]) invece di scriverci.
- **Questo valore non è ammesso in questa cella.**: la cella ha una regola di convalida ([Menu a tendina e convalida](help:savspreadsheets/dropdowns-checkboxes)).

## Non riesco a copiare, scaricare o stampare

**Il proprietario non permette di copiare.**: chi può solo leggere non può copiare, scaricare o stampare se il proprietario l’ha deciso nella [condivisione](help:savspreadsheets/share).

## Il mio file di Excel ha perso i grafici

I grafici e le immagini dei file di Excel e LibreOffice non vengono letti, e i grafici di SavSpreadsheets restano solo nei file .savspr. Vedi [Aprire file](help:savspreadsheets/open-files) e [Scaricare](help:savspreadsheets/download).

## Quanto può essere grande un foglio di calcolo?

Fino a 200 fogli, ognuno di 100.000 righe e 702 colonne (fino a ZZ), e 40 immagini per foglio. I file da aprire arrivano a 60 MB.

## Messaggi che puoi vedere

| Messaggio | Cosa fare |
|---|---|
| **Il foglio di calcolo è cambiato altrove ed è stato ricaricato.** | niente: è stato modificato da un’altra parte e ora vedi l’ultima versione |
| **Il tuo accesso a questo foglio di calcolo è cambiato.** | il proprietario ha cambiato il tuo permesso; il foglio si ricarica |
| **La sessione è scaduta: ricarica la pagina.** | ricarica la pagina |
| **Il tuo spazio di SavOffice è pieno…** | libera spazio (è lo stesso di SavDrive) per salvare altro |
| **Questo foglio di calcolo è nel cestino: ripristinalo per modificarlo.** | ripristinalo dal [[trash]] ([Organizzare](help:savspreadsheets/organise)) |
| **Questo foglio di calcolo non esiste o non puoi aprirlo.** | è stato eliminato, o non è condiviso con te: chiedi al proprietario |
| **Troppe persone su questo foglio di calcolo.** | riprova più tardi |

## Cosa c’è di nuovo?

La pagina **Novità** elenca le versioni di SavSpreadsheets: cercala con [[commands]]. Per un problema che non trovi qui: [Stato e assistenza](help:status-and-support).
