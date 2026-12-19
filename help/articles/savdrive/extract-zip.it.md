---
title: Estrarre uno ZIP
summary: Estrai uno ZIP direttamente in SavDrive, senza scaricarlo e ricaricare i file.
category: organise
order: 25
keywords: zip, estrarre, decomprimere, unzip, archivio, scompattare, aprire zip, cartella
---

Un file ZIP che è già in SavDrive si può estrarre lì dov’è: non serve scaricarlo, decomprimerlo e ricaricare i file.

Apri il menu [[more]] dello ZIP (o fai clic destro), oppure apri la sua anteprima, e scegli:

- [[icon:file-archive|Estrai qui in «Vacanze»]]: i file vanno in una **cartella nuova** accanto allo ZIP, con il suo nome
  («Vacanze.zip» diventa la cartella «Vacanze»), anche se sono pochi. Se lo ZIP contiene solo una cartella con quello
  stesso nome, la cartella nuova ha direttamente il suo contenuto, senza una cartella dentro l’altra. Se il nome è già
  preso, la cartella nuova diventa per esempio «Vacanze (2)».
- [[icon:folder-output|Estrai…]]: si apre una finestra in cui scegli **dove** (qualsiasi tua cartella, o Il mio drive) e
  **come**:
  - **In una cartella «Vacanze»**, come sopra (è la scelta iniziale);
  - **Direttamente nella cartella scelta**, senza una cartella in più: le cartelle con lo stesso nome si uniscono, e se
    un file con lo stesso nome c’è già restano entrambi, il nuovo con «(2)». Nessun file viene sostituito.

## Solo alcuni file o cartelle

In **Estrai…**, sotto **Cosa**, scegli **Solo i file e le cartelle che scelgo**: compare l’elenco del contenuto dello ZIP
(le cartelle si aprono con la freccia). Spunta ciò che ti serve: una cartella spuntata porta con sé tutto ciò che contiene.
Ogni elemento arriva così com’è, senza le cartelle che lo contengono nello ZIP: spuntando «Foto/2024/mare.jpg» arriva solo
«mare.jpg». Funziona con uno ZIP alla volta.

![La finestra Estrai](img:savdrive/extract-to "Estrai…, con Solo i file e le cartelle che scelgo, alcuni elementi spuntati, Dove e Come")

Con più ZIP scelti insieme, la barra offre **Estrai qui, ognuno nella sua cartella** ed **Estrai…**: si estraggono uno
dopo l’altro. Lo ZIP resta sempre dov’è.

Se lo ZIP è in una cartella condivisa con te dove non puoi aggiungere file, **Estrai qui** mette i file nel tuo **Il mio
drive**.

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
