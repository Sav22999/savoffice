---
title: Problemi e domande
summary: Cosa fare quando un sito rifiuta il codice, la fotocamera non parte, un codice QR o un file non si leggono, il Vault non si apre o i codici non si possono modificare.
category: problems
order: 10
keywords: problemi, errore, codice sbagliato, codice non valido, rifiutato, orologio, ora, fotocamera, codice qr, non si legge, vault, pin, offline, non si modifica, domande
---

## Un sito rifiuta il codice

1. **Copia il codice appena cambiato**: se l’anello è rosso, aspetta il codice nuovo. Con [[menu:Impostazioni > Codici > Mostra il codice successivo]] vedi anche quello che segue.
2. **Controlla l’orologio**: in [[menu:Impostazioni > Sicurezza > Orologio]] SavAuthenticator dice se l’orologio del dispositivo è giusto. Una differenza di secondi o minuti viene corretta da sola quando sei online; una differenza di più di un giorno no. Imposta data, ora e fuso orario in automatico nelle impostazioni del dispositivo, poi riapri SavAuthenticator con la connessione.
3. **Controlla le opzioni del codice**: in [[more]] › [[edit]] › **Avanzate** il tipo, le cifre, il periodo e l’algoritmo devono essere quelli che dice il sito. Se l’hai aggiunto a mano, ricontrolla anche la chiave.
4. **Codici a contatore (HOTP)**: se hai premuto [[next-code]] più volte senza usare il codice, o il sito è avanti, premi [[next-code]] ancora qualche volta ([Codici a tempo, a contatore e di Steam](help:savauthenticator/code-types#a-contatore-hotp)).
5. **Codici di Steam**: il tipo deve essere **Steam Guard** (cinque caratteri).

Se nulla funziona, entra nel sito con un codice di riserva, disattiva e riattiva la verifica in due passaggi e aggiungi il codice nuovo ([Aggiungere un codice](help:savauthenticator/add-code)).

## La fotocamera

| Messaggio | Cosa fare |
|---|---|
| **La fotocamera non è stata consentita: consentila nelle impostazioni del browser, oppure usa «Da un’immagine o PDF».** | consenti la fotocamera a SavAuthenticator nelle impostazioni del sito (il lucchetto accanto all’indirizzo) o del telefono, poi riprova; oppure fai uno screenshot e usa [[from-picture]] |
| **Nessuna fotocamera qui: usa «Da un’immagine o PDF» o «Inserisci la chiave».** | il dispositivo non ha una fotocamera, o un’altra app la sta usando |
| **Il lettore di codici QR non si è potuto caricare.** | controlla la connessione e ricarica la pagina |

Se la fotocamera parte ma il codice QR non viene letto, avvicinati, tieni fermo il telefono e riduci i riflessi; con un codice QR molto piccolo, ingrandisci la pagina del sito.

## Un’immagine o un file non si leggono

| Messaggio | Cosa fare |
|---|---|
| **Nessun codice QR trovato nell’immagine.** | prova con uno screenshot più nitido, con tutto il codice QR dentro |
| **Questa immagine non si può leggere.** | salvala di nuovo come PNG o JPG |
| **Questo codice QR non contiene un codice di verifica in due passaggi.** | è un codice QR d’altro tipo (un link, un Wi-Fi…): cerca quello della verifica in due passaggi |
| **Questo backup è cifrato** | esporta di nuovo dall’altra app senza password ([Importare da un’altra app](help:savauthenticator/import)) |
| **Questo backup non si può leggere.** / **Password sbagliata, oppure il file è danneggiato.** | controlla la password del backup, lettera per lettera ([Backup e ripristino](help:savauthenticator/backup)) |

Per i PDF vedi [Importare da un PDF](help:savauthenticator/import-pdf).

## Il Vault

| Messaggio | Cosa fare |
|---|---|
| **Prima, il tuo Vault** | crea il Vault in SavDrive, poi premi [[icon:refresh-cw|Riprova]] ([Il Vault e il PIN](help:savauthenticator/vault-pin)) |
| **SavDrive non è ancora attivo** | un amministratore deve attivare il tuo account in SavDrive |
| **PIN sbagliato.** | riprova, oppure usa **Ho dimenticato il PIN** con la password di ripristino |
| **Il Vault non è mai stato aperto su questo dispositivo…** | la prima volta su un dispositivo serve la connessione |
| **Il Vault non è raggiungibile** | SavDrive non risponde ora: premi [[icon:refresh-cw|Riprova]] tra poco ([Stato del servizio e assistenza](help:status-and-support)) |
| **Questo browser non sa cifrare** | apri SavAuthenticator in un browser aggiornato, su un indirizzo sicuro (https) |
| **Apri di nuovo il Vault: queste modifiche hanno bisogno della sua chiave.** | il Vault si è bloccato nel frattempo: aprilo e rifai la modifica |
| **Questi codici appartengono a un altro Vault** | vedi [Telefono perso, PIN dimenticato, Vault reimpostato](help:savauthenticator/lost-access#il-vault-e-stato-reimpostato) |

## Non si può modificare

| Messaggio | Cosa fare |
|---|---|
| **Nessuna connessione: i codici funzionano, ma non si possono modificare finché non torna.** | aggiungi, modifica o elimina quando torna la connessione ([SavAuthenticator sul telefono, installata e offline](help:savauthenticator/phone-offline)) |
| **Questo codice è stato modificato nel frattempo su un altro dispositivo: è stato riletto, riprova.** | rifai la modifica sul codice com’è adesso |
| **Hai raggiunto il numero massimo di codici per un account.** | un account tiene fino a 1000 codici, cestino compreso: svuota il cestino |
| **Questo codice è già tra i tuoi.** | c’è già un codice con la stessa chiave |

## Domande

**Il server può leggere i miei codici?** No: sono cifrati nel tuo browser con il tuo Vault, e il server conserva solo blocchi che non può leggere ([Privacy e sicurezza](help:savauthenticator/privacy)).

**Cosa succede se perdo il telefono?** Nulla ai codici: sono nel tuo account. Accedi da un altro dispositivo ([Telefono perso, PIN dimenticato, Vault reimpostato](help:savauthenticator/lost-access)).

**Posso usare lo stesso codice in due app?** Sì: con la stessa chiave due app danno gli stessi codici ([Passare a un nuovo telefono o a un’altra app](help:savauthenticator/new-phone)).

**Perché non posso usarla senza account?** I codici vivono nell’account, cifrati con il Vault di SavOffice, che ha bisogno di un account.

**Un codice che ho eliminato?** Resta nel **Cestino** per 30 giorni ([Il cestino](help:savauthenticator/trash)).

**Ho aggiunto un codice sul telefono, ma sul computer non c’è.** Ricarica la pagina sul computer: i codici vengono riletti anche quando torni sulla pagina ([Gli stessi codici su ogni dispositivo](help:savauthenticator/sync-devices)).

**Posso aprire i codici senza digitare il PIN?** Sì, con l’impronta, il volto, una passkey o Touch ID ([Aprire il Vault con impronta, volto, Touch ID o passkey](help:savauthenticator/unlock-fingerprint)).

**Posso tenere qui il codice per entrare in SavOffice?** Sì, ma tieni anche un altro modo per entrare fuori da SavOffice ([Il codice per entrare in SavOffice o in SavAccount](help:savauthenticator/savoffice-code)).

Non hai trovato la risposta? Vedi [Stato del servizio e assistenza](help:status-and-support).
