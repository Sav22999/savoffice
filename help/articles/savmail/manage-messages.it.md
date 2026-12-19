---
title: Gestire i messaggi
summary: Scegliere più messaggi, segnarli come letti o non letti, aggiungerli ai preferiti, archiviarli, eliminarli e recuperarli dal cestino.
category: organise
order: 20
keywords: selezionare, scegliere più messaggi, letto, non letto, stella, preferiti, archiviare, eliminare, cestino, svuota il cestino, recuperare, ripristinare
---

## Scegliere più messaggi

- Premi la casella che compare sull’immagine del mittente, in ogni riga.
- Oppure tieni premuto [[key:Shift]], [[key:Ctrl]] o ⌘ e premi i messaggi.
- La casella in cima all’elenco li sceglie tutti (anche [[select-all]], con il clic destro sull’elenco).

Quando hai scelto dei messaggi, il loro numero prende il posto del nome della cartella (**3 selezionati**) e in cima all’elenco compare la barra delle azioni:

[[bar:archive,icon:octagon-alert|Spam,to-trash,icon:mail-open|Segna come letto,icon:mail|Segna come non letto,star,move]]

[[key:Esc]] toglie la scelta. Le stesse azioni sono nel clic destro su uno dei messaggi scelti.

![Più messaggi scelti](img:savmail/selection "Tre messaggi scelti: «3 selezionati» e la barra delle azioni in cima all’elenco")

## Letti e non letti

Un messaggio diventa letto quando lo apri. Per cambiare:

- [[icon:mail-open|Segna come letto]] e [[icon:mail|Segna come non letto]], dalla barra o dal clic destro;
- dal messaggio aperto, [[icon:mail|Segna come non letto]] (o [[key:Alt+Shift+U]]) lo rimette tra i da leggere e lo chiude.

## La stella

Premi [[icon:star]] a destra di una riga, oppure [[star]] nel messaggio aperto: la stella diventa piena. Premila di nuovo per toglierla (**Togli dai preferiti**). Per vedere solo i messaggi preferiti usa il filtro **Preferiti** ([Cercare e filtrare](help:savmail/search-and-filter)).

La stella è quella della tua casella: in Gmail corrisponde ai messaggi «Speciali», in altri provider ai messaggi contrassegnati.

## Archiviare

[[archive]] (o [[key:Alt+Shift+E]]) sposta il messaggio in **Archivio**: esce dalla posta in arrivo ma resta conservato. Se la casella non ha un archivio, SavMail ne crea uno.

## Eliminare e recuperare

- [[to-trash]] (o [[key:Delete]]) sposta il messaggio nel **Cestino**. Compare **n spostati nel cestino**.
- Nel **Cestino** lo stesso pulsante diventa [[delete-forever]]: il messaggio sparisce dal server, senza ritorno.
- [[empty-trash]], nella barra in cima all’elenco del **Cestino**, elimina per sempre tutti i messaggi che contiene, dopo la conferma. Con **Tutti gli indirizzi** svuota il cestino di ogni casella.

Per recuperare un messaggio dal **Cestino**, aprilo (o sceglilo) e usa [[move]] per rimetterlo, per esempio, in **Posta in arrivo**.

> [!warning]
> In SavMail non c’è un «annulla» per l’eliminazione definitiva. Lo svuotamento automatico del cestino, se c’è, dipende dal tuo provider.

## Controllare la nuova posta

Mentre la posta è aperta davanti a te, SavMail controlla da sola se è arrivato qualcosa (all’inizio ogni minuto; si cambia in [[menu:Impostazioni > Posta > Controlla la nuova posta]]). Per controllare subito premi [[refresh]], in cima all’elenco: l’icona gira finché ha finito.

## Sui telefoni

Tieni premuto su un messaggio al posto del clic destro: si apre un menu dal basso con le stesse azioni.
