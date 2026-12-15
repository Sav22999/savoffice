---
title: Problemi e domande
summary: Cosa fare quando un dispositivo non sincronizza, un file non si importa, un contatto sparisce o compare un errore.
category: problems
order: 10
keywords: problemi, errore, non sincronizza, carddav, password, importazione, vcf, csv, contatto sparito, doppioni, compleanno, foto, limite
---

## Il telefono o il programma non riesce a entrare

Controlla le tre cose di [[menu:Impostazioni > Telefono e altre app]]:

1. **La password è quella del dispositivo**, non quella del tuo account. Se entri con SavAccount, il tuo account non ha
   una password da usare qui: ti serve comunque una password del dispositivo.
2. **Il nome utente è l’email** del tuo account, scritta per intero.
3. **Il server è scritto giusto**: `https://www.savoffice.eu/savcontacts/dav/`. Su iPhone, iPad e nell’app Contatti del
   Mac scrivilo **senza** `https://`.

La password è fatta di quattro gruppi di lettere e numeri separati da trattini: maiuscole e spazi non contano, i trattini
sì. Si vede una sola volta: se non l’hai più, eliminala con [[delete]] e creane una nuova
([Sincronizzare i contatti con telefono e computer](help:savcontacts/sync-setup)).

![Telefono e altre app nelle impostazioni](img:savcontacts/settings-devices "Il server, il nome utente e le password dei dispositivi")

### Cosa dice «Prova la connessione»

| Messaggio | Cosa significa |
|---|---|
| *Funziona: questo server risponde come CardDAV.* | il server va: ricontrolla quello che hai scritto nel dispositivo |
| *Il server non riceve la password…* | un problema del server, non tuo: scrivi all’assistenza ([Stato e assistenza](help:status-and-support)) |
| *Il server rifiuta i metodi di WebDAV…* | anche questo dipende dal server: scrivi all’assistenza |

## Il dispositivo sincronizza, ma qualcosa non torna

- **I contatti creati sul telefono non arrivano**: sul telefono scegli l’account di SavContacts come account predefinito
  per i nuovi contatti ([iPhone e iPad](help:savcontacts/sync-iphone)). Un contatto salvato in iCloud o Google non arriva.
- **Il telefono non mostra i gruppi**: i gruppi viaggiano come *categorie*, che non tutti i telefoni mostrano. In
  SavContacts il contatto resta nei suoi gruppi, e tra i preferiti.
- **Su Android** permetti a DAVx⁵ di ignorare l’ottimizzazione della batteria, altrimenti smette di sincronizzare in
  background ([Android](help:savcontacts/sync-android)).
- **Le modifiche arrivano in ritardo**: il telefono sincronizza coi suoi tempi. SavContacts aperto nel browser mostra le
  modifiche degli altri dispositivi entro mezzo minuto.

**Al massimo 20 dispositivi**: elimina le password che non usi più; accanto a ognuna vedi l’ultima sincronizzazione.

## Un file non si importa

| Messaggio | Cosa fare |
|---|---|
| **Nessun contatto in questo file…** | SavContacts legge vCard (.vcf), CSV di Google o Outlook e .savcon: esporta di nuovo in uno di questi formati |
| **Il file è troppo grande (oltre 8 MB).** | dividilo, oppure esporta senza foto dal programma di prima |

Alla fine dell’importazione vedi quanti contatti sono stati **aggiunti**, **aggiornati** e **lasciati fuori**: restano
fuori quelli senza nome né dati. Vedi [Importare i contatti](help:savcontacts/import-contacts).

## Dopo un’importazione ho dei doppioni

Apri [[icon:merge|Duplicati]]: SavContacts mostra i contatti che si somigliano e li unisce in uno
([Trovare e unire i doppioni](help:savcontacts/duplicates)). Si uniscono da 2 a 20 contatti alla volta.

## Un contatto è sparito

- Guarda nel **Cestino**: i contatti eliminati, anche da un telefono sincronizzato, restano lì 30 giorni
  ([Eliminare e ripristinare i contatti](help:savcontacts/trash)).
- Controlla di non avere un gruppo scelto nel menu laterale, o una ricerca ancora scritta
  ([Cercare e ordinare i contatti](help:savcontacts/search-sort)).

## Non vedo i compleanni

- Il contatto deve avere la **data di nascita** compilata.
- Controlla **Compleanno di oggi** e **Compleanni a breve** in [[menu:Impostazioni > Contatti]]
  ([Le impostazioni di SavContacts](help:savcontacts/settings)).
- Compaiono anche in SavCalendar, come un calendario a parte
  ([Compleanni](help:savcontacts/birthdays), [SavContacts e le altre app di SavOffice](help:savcontacts/other-apps)).

## Altri messaggi

| Messaggio | Cosa fare |
|---|---|
| **Non è una foto (JPEG, PNG, WebP o GIF).** | scegli una foto in uno di questi formati |
| **Hai raggiunto il massimo di contatti (20.000).** | elimina i contatti che non servono e svuota il cestino |
| **Al massimo 200 gruppi.** / **C’è già un gruppo con questo nome.** | usa un gruppo che c’è già, o un altro nome |
| **Il tuo spazio di SavOffice è pieno…** | libera spazio in SavDrive: è uno solo per tutte le app |
| **Nessuna connessione.** | controlla la rete |
| **La sessione è scaduta: ricarica la pagina.** | ricarica la pagina |

Non hai trovato la risposta? Vedi [Stato e assistenza](help:status-and-support).
