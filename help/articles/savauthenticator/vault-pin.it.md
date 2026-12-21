---
title: Il Vault e il PIN
summary: Perché i codici si aprono con il PIN del Vault di SavOffice, come crearlo, aprirlo con il PIN o la password di ripristino, e quando si blocca da solo.
category: start
order: 20
keywords: vault, pin, password di ripristino, password di ripristino, cifratura, cifrato, end to end, bloccare, sbloccare, blocco automatico, savdrive, chiave
---

I tuoi codici vengono cifrati nel tuo browser, prima di arrivare al server, con una chiave che viene dal **Vault di SavOffice**, lo stesso di SavDrive, SavPhotos e SavMail. Il server conserva solo blocchi che non può leggere: mai il nome di un sito, una chiave o un codice. Per questo SavAuthenticator si apre con lo stesso PIN e la stessa password di ripristino del Vault.

## La prima volta: crea il Vault

Se non hai ancora un Vault, la pagina Codici dice **Prima, il tuo Vault di SavOffice** e te lo fa creare lì.

1. Scegli un PIN di 6 o 8 cifre e ripetilo.
2. Spunta la conferma e premi **Crea il Vault**.
3. Conserva la **password di ripristino**: la vedi una sola volta. Copiala o salvala come file, poi premi **Fatto**.

Se la pagina dice **SavDrive non è ancora attivo**, un amministratore non ha ancora attivato il tuo account in SavDrive, dove il Vault è custodito: SavAuthenticator si apre quando lo sarà.

## Aprire il Vault

Quando apri l’app, la finestra **Apri il Vault** chiede il PIN, con le 6 o 8 cifre che hai scelto: l’ultima cifra lo apre, oppure premi [[unlock]].

![Apri il Vault](img:savauthenticator/vault-unlock "La finestra Apri il Vault, con il PIN e Ho dimenticato il PIN")

- Attiva **Ricorda per 30 minuti in tutte le app** perché nel frattempo non venga richiesto, qui e nelle altre app che usano il Vault, anche dopo aver ricaricato la pagina. Il PIN non viene mai salvato; [[lock-vault]] annulla tutto ovunque ([come funziona](help:savdrive/vault)).
- Per aprirlo senza scrivere il PIN, con l’impronta, il volto, una passkey o Touch ID, premi **Configura** in [[menu:Impostazioni > Sicurezza > Impronta, volto e passkey]]. Il PIN resta sempre valido. Vedi [Aprire il Vault con impronta, volto, Touch ID o passkey](help:savauthenticator/unlock-fingerprint).
- Con un PIN sbagliato leggi **PIN sbagliato.**: riprova.
- Se chiudi la finestra, la pagina dice **I tuoi codici sono chiusi nel Vault**, con quanti codici ci sono: premi [[unlock]] quando vuoi.
- Se hai dimenticato il PIN, premi **Ho dimenticato il PIN** e scrivi la **Password di ripristino**: le 32 lettere e cifre mostrate quando hai creato il Vault. Poi scegli un nuovo PIN in [[menu:Impostazioni > Sicurezza > PIN e password di ripristino]] › **Cambia il PIN** › **Ho dimenticato il PIN**.

Anche per aggiungere un codice o fare un backup serve il Vault aperto: se è bloccato, SavAuthenticator chiede prima il PIN.

## Quando si blocca

Bloccato, il Vault toglie dalla pagina i codici e le loro chiavi: restano solo blocchi cifrati. Si blocca:

- quando premi [[lock-vault]]: in fondo al menu laterale, accanto a **Vault aperto**, e nel menu della tua immagine in alto a destra (sul telefono, solo lì);
- con [[key:Alt+L]], che lo riapre anche;
- da solo, quando per qualche minuto non fai nulla nella pagina: leggi **Il Vault si è bloccato da solo: per un po’ non è stato fatto nulla.** I minuti li scegli in [[menu:Impostazioni > Sicurezza > Blocco automatico]]: 1, 5 (all’inizio), 10, 30 o 60;
- quando ricarichi o chiudi la pagina, e quando esci dall’account.

Se il Vault è ricordato resta aperto per i 30 minuti anche senza fare nulla, e ricaricando la pagina si riapre da solo; premere [[lock-vault]] lo blocca in tutte le app. Se non è ricordato, ogni app lo apre per conto suo.

## Cambiare il PIN o la password di ripristino

In [[menu:Impostazioni > Sicurezza > PIN e password di ripristino]] premi **Cambia il PIN** o **Nuova password**. Valgono per il Vault in tutte le app, e i codici seguono da soli: la volta dopo apri SavAuthenticator con il nuovo PIN. I passi sono in [Cambiare il PIN o la password di ripristino](help:savauthenticator/change-pin).

## Se il Vault viene eliminato o reimpostato

> [!warning]
> Se in SavDrive elimini il Vault, o lo reimposti perché hai perso sia il PIN sia la password di ripristino, la chiave dei codici se ne va con lui: i codici conservati in SavAuthenticator non li può più aprire nessuno, nemmeno gli amministratori. Prima, fai un [backup cifrato](help:savauthenticator/backup) e tieni i codici di riserva dei siti.

Cosa fare se è già successo è in [Telefono perso, PIN dimenticato, Vault reimpostato](help:savauthenticator/lost-access).
