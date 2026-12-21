---
title: Impostazioni di SavAuthenticator
summary: L’account, come si mostrano i codici, il Vault e il suo blocco automatico, l’orologio, il backup, l’aspetto e i tuoi dati.
category: customise
order: 10
keywords: impostazioni, preferenze, ordine, nascondi i codici, codice successivo, più usati, sicurezza, blocco automatico, orologio, backup, tema, lingua, scarica i miei dati
---

Apri le impostazioni dal menu della tua immagine › [[settings]]. Le sezioni sono a sinistra (in alto sul telefono). Valgono per il tuo account su ogni dispositivo; il logo, in alto a sinistra, ti riporta ai codici.

![Le impostazioni](img:savauthenticator/settings-security "Impostazioni › Sicurezza, con il blocco automatico, lo stato del Vault, l’orologio e i codici che non si aprono")

## Account

Il tuo nome, la password, i modi per entrare, la **Verifica in due passaggi** per entrare in SavOffice ([Verifica in due passaggi](help:savoffice/two-step)) ed [[sign-out]]. L’account è lo stesso in tutte le app di SavOffice ([Il tuo account](help:savoffice/account)).

## Codici

Come vengono mostrati i codici, su ogni dispositivo.

- **Ordine**: **A mano**, **Nome, A–Z**, **Nome, Z–A**, **Più recenti prima**, **Meno recenti prima** o **Più usati** ([Ordine e preferiti](help:savauthenticator/order-favourites)).
- **Nascondi i codici**: puntini finché non premi un codice, che resta visibile per 15 secondi.
- **Mostra il codice successivo**: negli ultimi secondi di un codice, quello che segue (attivo all’inizio).
- **Dimentica i più usati** › **Ripristina**: azzera il conto dell’ordine **Più usati**, che è tenuto solo in questo browser.
- **Torna alle impostazioni iniziali** › **Ripristina**: ordine per nome A–Z, codici visibili, codice successivo mostrato, blocco dopo 5 minuti.

## Sicurezza

Il Vault che custodisce i tuoi codici, e cosa fare se va perso ([Il Vault e il PIN](help:savauthenticator/vault-pin)).

- **Blocco automatico**: dopo quanto tempo senza fare nulla nella pagina il Vault si blocca: 1, 5, 10, 30 o 60 minuti.
- **Vault aperto** con [[lock-vault]], o **Vault bloccato** con [[unlock]].
- **PIN e password di ripristino**: **Cambia il PIN** e **Nuova password** valgono per il Vault di SavOffice, in tutte le app ([Cambiare il PIN o la password di ripristino](help:savauthenticator/change-pin)).
- **Impronta, volto e passkey**: **Configura** ciò che apre il Vault al posto del PIN ([Aprire il Vault con impronta, volto, Touch ID o passkey](help:savauthenticator/unlock-fingerprint)).
- **Orologio**: **L’orologio di questo dispositivo è giusto.**, oppure di quanti secondi è avanti o indietro (i codici sono giusti lo stesso).
- **Elimina i codici che non si aprono** › **Eliminali**: solo se il Vault è stato creato di nuovo o reimpostato in SavDrive. Vedi l’avviso qui sotto.

> [!warning]
> **Eliminali** elimina per sempre **ogni** codice conservato in SavAuthenticator, insieme alla chiave dei codici, dopo una conferma (**Eliminare tutti i codici?**) e la password del tuo account, se ne hai una. Serve quando i codici sono stati cifrati con un Vault che non c’è più. Vedi [Telefono perso, PIN dimenticato, Vault reimpostato](help:savauthenticator/lost-access#il-vault-e-stato-reimpostato).

## Backup

**Backup cifrato**, **Esporta in chiaro** e **Importa da un’altra app**: vedi [Backup e ripristino](help:savauthenticator/backup).

## Aspetto

**Tema** (chiaro, scuro o automatico), **Lingua** e le sezioni della home: quali restano fisse nel menu laterale e nella barra in basso ([Le sezioni della home](help:savoffice/home-sections), [Tema e lingua](help:savoffice/theme-language)).

## I tuoi dati

- [[download-data]]: le impostazioni e i tuoi codici come li conserva il server, cifrati, in `savauthenticator-data.json` ([Scaricare i tuoi dati](help:savoffice/download-data)).
- [[delete-account]]: l’account sparisce in tutte le app di SavOffice, con tutto quello che contiene, codici compresi ([Eliminare l’account](help:savoffice/delete-account)).

> [!warning]
> Prima di eliminare l’account, disattiva la verifica in due passaggi sui tuoi siti o sposta i codici altrove ([[menu:Impostazioni > Backup]]): senza potresti restare chiuso fuori dai tuoi account.
