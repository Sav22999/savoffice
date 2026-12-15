---
title: Modificare, spostare ed eliminare un codice
summary: Cambiare il nome, la nota o le opzioni di un codice, mostrarne il codice QR, eliminarlo, e il cestino che lo tiene 30 giorni.
category: organise
order: 20
keywords: modificare, rinominare, nome, nota, chiave, codice qr, mostrare, spostare, eliminare, cestino, ripristinare, annullare, eliminare per sempre, svuotare
---

Ogni scheda ha il suo menu [[more]] (anche con il clic destro; sul telefono si apre dal basso).

![Il menu di un codice](img:savauthenticator/card-menu "Il menu di una scheda, con Copia il codice, Modifica, Aggiungi ai preferiti, Mostra il codice QR ed Elimina")

## Modificare un codice

1. Nel menu [[more]] scegli [[edit]]: si apre la finestra **Il codice**.
2. Cambia **Sito o servizio**, **Account**, la **Nota** o **Preferito**. In **Avanzate** ci sono tipo, algoritmo, cifre, periodo e contatore ([Aggiungere un codice](help:savauthenticator/add-code#avanzate)).
3. Premi [[save]]: leggi **«Northwind Mail» salvato**.

La **Chiave** resta nascosta da puntini: per rinominare un codice non serve. Se vuoi vederla, premi l’occhio nel campo. Cambiala solo se il sito te ne ha data una nuova.

Se nel frattempo lo stesso codice è stato cambiato su un altro dispositivo leggi **Questo codice è stato modificato nel frattempo su un altro dispositivo: è stato riletto, riprova.**: rifai la modifica sul codice com’è adesso.

## La nota

La **Nota** è solo per te, cifrata insieme al codice: per esempio dove tieni i codici di riserva del sito, o quale numero di telefono hai dato. Anche la ricerca la legge.

## Mostrare il codice QR

[[show-qr]] mostra il codice QR di quel codice, per spostarlo in un’altra app o su un altro dispositivo, con la chiave nascosta finché non premi l’occhio e **Copia il link** (il link `otpauth://`). Vedi [Passare a un nuovo telefono o a un’altra app](help:savauthenticator/new-phone#un-codice-alla-volta).

## Eliminare un codice

> [!warning]
> Prima di eliminare un codice, disattiva la verifica in due passaggi su quel sito, o assicurati di avere un altro modo per entrare: senza il codice potresti restare chiuso fuori.

1. Nel menu [[more]] scegli [[delete]].
2. Il codice va nel cestino: **Spostato nel cestino: resta lì 30 giorni.** Premi [[undo]] nel messaggio per riportarlo subito indietro.

## Il cestino

**Cestino** tiene i codici eliminati per 30 giorni, poi li elimina per sempre da solo. Ogni scheda dice da quando è lì (**Nel cestino dal 3 dic**), e i codici non si mostrano.

- [[more]] › [[restore]]: il codice torna in **Codici** (**Ripristinato.**).
- [[more]] › [[delete-forever]]: dopo una conferma (**Eliminare per sempre?**) il codice sparisce. Non si può annullare.
- [[empty-trash]], in alto: elimina per sempre tutti i codici del cestino, dopo una conferma.

Un account tiene fino a 1000 codici, cestino compreso.

## Un codice che non si può leggere

Una scheda **Un codice che non si può leggere** («È stato creato con un’altra chiave del Vault») non si apre con il tuo Vault di adesso. Nel suo menu c’è solo [[icon:trash-2|Elimina]]. Se lo sono tutti, vedi [Telefono perso, PIN dimenticato, Vault reimpostato](help:savauthenticator/lost-access#il-vault-e-stato-reimpostato).
