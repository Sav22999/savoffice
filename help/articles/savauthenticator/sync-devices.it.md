---
title: Gli stessi codici su ogni dispositivo
summary: Come i codici, l’ordine e le impostazioni ti seguono su telefono, computer e tablet, cosa resta in un solo browser e quando una modifica compare sugli altri.
category: devices
order: 30
keywords: sincronizzare, sincronizzazione, più dispositivi, telefono e computer, tablet, sync, aggiornare, non compare, codice mancante, conflitto, modificato su un altro dispositivo
---

I codici di SavAuthenticator vivono nel tuo account di SavOffice, non in un dispositivo. Ovunque accedi con lo stesso account e apri il Vault, trovi gli stessi codici: sul telefono, sul computer, sul tablet, nel browser o nelle app installate.

## Su un altro dispositivo

1. Apri [SavAuthenticator](app:savauthenticator) e accedi con lo stesso account di SavOffice.
2. Apri il Vault con il suo PIN (o con [impronta, volto o passkey](help:savauthenticator/unlock-fingerprint)).

Su ogni dispositivo il Vault si apre per conto suo. **Ricorda per 30 minuti in tutte le app** vale solo nel browser in cui lo attivi.

## Cosa segue il tuo account

- i codici, con il loro nome, l’account, la nota e la stella dei preferiti;
- il contatore dei codici HOTP: **Codice successivo** su un dispositivo vale anche sugli altri ([Codici a tempo, a contatore e di Steam](help:savauthenticator/code-types));
- il cestino;
- l’ordine scelto e l’ordine **A mano**;
- le impostazioni: **Nascondi i codici**, **Mostra il codice successivo**, **Blocco automatico** e il tema.

## Cosa resta in questo browser

- il conto dei codici più copiati, per l’ordine **Più usati**: ogni dispositivo ha il suo, e non viene mai inviato;
- la differenza tra l’orologio del dispositivo e quello del server ([Usare e copiare i codici](help:savauthenticator/use-codes#l-orologio));
- la copia dei codici per lavorare offline, cifrata come sul server;
- Touch ID e l’impronta nell’app per Android: si attivano su ogni dispositivo.

## Quando una modifica compare sugli altri

Sul dispositivo in cui la fai, subito. Sugli altri, quando ci torni: SavAuthenticator rilegge i codici quando torni sulla sua pagina (da un’altra scheda o da un’altra app), se dall’ultima volta sono passati almeno 20 secondi, e ogni volta che la apri o la ricarichi. Se un codice aggiunto sul telefono non compare sul computer, ricarica la pagina.

Senza connessione le modifiche non si possono fare, e quelle degli altri dispositivi arrivano quando torna ([SavAuthenticator sul telefono, installata e offline](help:savauthenticator/phone-offline#senza-connessione)).

## Lo stesso codice cambiato su due dispositivi

Se cambi un codice su un dispositivo mentre l’altro mostra ancora la versione vecchia, il secondo salvataggio non sovrascrive il primo. Leggi **Questo codice è stato modificato nel frattempo su un altro dispositivo: è stato riletto, riprova.**: la scheda mostra il codice com’è adesso, e puoi rifare la tua modifica.

## Un dispositivo che non usi più

Su un dispositivo che dai via o che non è tuo, esci con [[sign-out]] (menu della tua immagine): i codici restano nel tuo account. Vedi anche [Passare a un nuovo telefono o a un’altra app](help:savauthenticator/new-phone).
