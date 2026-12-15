---
title: Passare a un nuovo telefono o a un’altra app
summary: Su un telefono nuovo i codici ci sono già; come spostare un codice in un’altra app con il suo codice QR, o tutti i codici con l’esportazione in chiaro.
category: devices
order: 20
keywords: nuovo telefono, cambiare telefono, telefono nuovo, trasferire, spostare, codice qr, altra app, esportare, migrare, lasciare
---

## Un telefono nuovo

Con SavAuthenticator non c’è nulla da trasferire: i codici sono nel tuo account.

1. Sul telefono nuovo apri [SavAuthenticator](app:savauthenticator) nel browser e accedi con il tuo account di SavOffice.
2. Digita il PIN del Vault: i codici ci sono tutti, con l’ordine e i preferiti.
3. Se vuoi, installala come app ([Installare un’app sul telefono o sul computer](help:savoffice/install-app)).

Il vecchio telefono può restare com’è o essere cancellato: i codici restano nell’account. Se lo dai via, prima esci dall’account con [[sign-out]].

> [!tip]
> Se il telefono vecchio aveva un’altra app di autenticazione, porta i suoi codici qui **prima** di cancellarlo: vedi [Importare da un’altra app](help:savauthenticator/import).

## Un codice alla volta

Per spostare un solo codice in un’altra app, o su un dispositivo che non usa SavAuthenticator:

1. Nel menu [[more]] del codice scegli [[show-qr]].
2. Leggi l’avviso: **Chi vede questo codice QR o la chiave può generare i tuoi codici**.
3. Inquadra il codice QR con l’altra app. Se l’altra app chiede la chiave, premi l’occhio nel campo **Chiave** per vederla; **Copia il link** copia il link `otpauth://`.
4. Premi [[close]].

![Il codice QR di un codice](img:savauthenticator/show-qr "La finestra del codice QR: l’avviso, il codice QR e la chiave nascosta")

Mostralo solo all’app in cui stai spostando il codice, e chiudi la finestra subito dopo. Lo stesso codice continua a funzionare anche in SavAuthenticator: due app con la stessa chiave danno gli stessi codici.

## Tutti i codici in un’altra app

[[menu:Impostazioni > Backup > Esporta in chiaro]] scarica un file di testo con i link `otpauth://` di ogni codice, che quasi tutte le app importano. Importalo subito ed eliminalo: vedi [Backup e ripristino](help:savauthenticator/backup#esportare-in-chiaro).

## Lasciare SavAuthenticator

1. Sposta i codici nell’altra app e prova qualche codice su un sito.
2. Solo dopo, elimina i codici in SavAuthenticator ([Modificare, spostare ed eliminare un codice](help:savauthenticator/edit-delete)).

> [!warning]
> Eliminare l’account di SavOffice elimina anche tutti i codici. Prima di farlo, disattiva la verifica in due passaggi su quei siti o sposta i codici altrove: senza potresti restare chiuso fuori dai tuoi account ([Eliminare l’account](help:savoffice/delete-account)).
