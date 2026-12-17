---
title: Estrarre uno ZIP
summary: Estrai uno ZIP direttamente in SavDrive, senza scaricarlo e ricaricare i file.
category: organise
order: 25
keywords: zip, estrarre, decomprimere, unzip, archivio, scompattare, aprire zip, cartella
---

Un file ZIP che è già in SavDrive si può estrarre lì dov’è: non serve scaricarlo, decomprimerlo e ricaricare i file.

1. Apri il menu [[more]] dello ZIP (o fai clic destro), oppure apri la sua anteprima.
2. Premi [[icon:file-archive|Estrai qui]].

Con più ZIP scelti insieme, la barra offre **Estrai qui i N file ZIP**: si estraggono uno dopo l’altro.

## Dove finiscono i file

In una cartella nuova accanto allo ZIP, con il suo nome («Vacanze.zip» diventa la cartella «Vacanze»). Se tutto lo ZIP è
già dentro un’unica cartella, quella diventa la cartella nuova, senza una cartella dentro l’altra. Se il nome è già
preso, la cartella nuova diventa per esempio «Vacanze (2)». Lo ZIP resta dov’è.

Se lo ZIP è in una cartella condivisa con te dove non puoi aggiungere file, i file vanno nel tuo **Il mio drive**.

## Il pannello

Un pannello in basso a destra mostra quanto è stato estratto e quanto manca. Lì puoi:

- **Annullare** uno ZIP o tutti: ciò che è già stato estratto resta;
- alla fine, premere **Apri** per andare alla cartella.

Tieni aperta la pagina finché non ha finito: se la chiudi, l’estrazione si ferma e ciò che è già stato estratto resta.

## Spazio e limiti

- I file estratti occupano spazio come gli altri: se non c’è abbastanza spazio per tutto lo ZIP, non si comincia.
- Si estraggono solo gli **ZIP**. TAR, RAR e 7z si possono guardare nell’anteprima, ma non estrarre.
- Non si estraggono i file **protetti da password**, quelli compressi in modi poco comuni, i collegamenti e i file
  danneggiati: alla fine il pannello dice quanti sono e, con **Mostra quali**, i loro nomi.
- I file che macOS aggiunge da sé agli ZIP (`__MACOSX`, `.DS_Store`) vengono lasciati fuori.

Vedi anche [Guardare i file senza scaricarli](help:savdrive/preview).
