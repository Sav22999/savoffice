---
title: Problemi e domande
summary: Il PIN dimenticato, il Vault reimpostato e le pagine che non si aprono più, una pagina non salvata o sparita, le foto, la posizione, i backup e i messaggi del Vault.
category: problems
order: 10
keywords: problemi, errore, pin dimenticato, vault reimpostato, pagine non si aprono, altro vault, non salvata, conflitto, foto, spazio, posizione, gps, backup, password sbagliata, browser, cifrare, non raggiungibile, pagina sparita
---

## Ho dimenticato il PIN

Nella finestra **Apri il Vault** premi **Ho dimenticato il PIN** e digita la password di ripristino; poi scegli un nuovo PIN in [[menu:Impostazioni > Sicurezza > PIN e password di ripristino]]. Se hai perso anche la password di ripristino, il Vault si può solo reimpostare in SavDrive ([come](help:savdrive/vault-recovery)), e le pagine scritte con il vecchio Vault non si potranno più aprire.

## «Queste pagine appartengono a un altro Vault»

Il Vault è stato creato di nuovo o reimpostato: le pagine erano cifrate con la chiave del vecchio, e nessuno può più aprirle. Hai due strade:

- se hai un [backup cifrato](help:savdiary/backup), apri il Vault nuovo, vai in [[menu:Impostazioni > Sicurezza]] e premi **Elimina le pagine che non si aprono**, poi **Ripristina un backup**;
- se non hai un backup, **Elimina le pagine che non si aprono** ti fa ricominciare da capo con il Vault nuovo.

## La pagina dice «Non salvata»

Di solito manca la connessione, o il Vault si è bloccato. Controlla la rete, apri il Vault se serve e premi [[key:Mod+S]]. Se la pagina è stata cambiata nel frattempo su un altro dispositivo, scegli **Tieni questa** o **Apri l’altra**.

## Una foto non si carica

- **Questo file non è un’immagine che SavDiary sa leggere**: prova con JPEG, PNG, WebP, HEIC o TIFF.
- **Una pagina può avere fino a 8 foto.**
- **Non c’è più spazio per le foto nel tuo diario (1 GB)**: togli qualche foto o svuota il cestino.

## «SavDrive non è ancora attivo»

Il Vault è custodito nel tuo spazio di SavDrive: chiedi a un amministratore di attivarlo, poi riapri SavDiary.

## «Questa pagina non c’è»

La pagina è stata eliminata, o è nel [cestino](help:savdiary/favourites-trash): guarda lì e ripristinala. Succede anche aprendo il link di una pagina eliminata per sempre.

## «Hai raggiunto il numero massimo di pagine per un account»

Un account tiene fino a 20.000 pagine, comprese quelle nel cestino: svuota il cestino per fare spazio.

## La posizione non arriva

- **La posizione non è permessa**: consentila a SavDiary nelle impostazioni del browser o del dispositivo (sul telefono, anche la posizione del sistema deve essere accesa).
- **Non è stato possibile trovare la posizione**: riprova all’aperto o tra un momento.
- **Questo browser non sa dare la posizione**: prova un altro browser.

## Il backup non si apre

- **Password sbagliata, oppure il file è danneggiato**: digita la password scelta quando hai creato il backup, con le stesse maiuscole.
- **Questo backup non si può leggere**: il file non è un backup cifrato di SavDiary. Le copie in Markdown e JSON non si possono ripristinare.
- **Ogni pagina di questo backup è già qui**: non c’è niente da aggiungere.

Vedi [Backup ed esportazione](help:savdiary/backup).

## «Questo browser non sa cifrare»

SavDiary cifra il diario nel browser, e serve un browser aggiornato su un indirizzo sicuro (https). Aggiorna il browser, o aprilo da un altro.

## «Il Vault non è raggiungibile» o «Nessuna connessione»

SavDiary non riesce a parlare con il Vault. Controlla la connessione e premi **Riprova**. Se il Vault non è mai stato aperto su questo dispositivo, la prima volta serve la rete: vedi [Telefono, installazione e offline](help:savdiary/phone-offline).

Per altre domande vedi [Domande frequenti](help:savdiary/faq).
