---
title: Il Vault e il PIN
summary: Perché i codici si aprono con il PIN del Vault di SavDrive, come crearlo, aprirlo con il PIN o la password di ripristino, e quando si blocca da solo.
category: start
order: 20
keywords: vault, pin, password di ripristino, password di ripristino, cifratura, cifrato, end to end, bloccare, sbloccare, blocco automatico, savdrive, chiave
---

I tuoi codici vengono cifrati nel tuo browser, prima di arrivare al server, con una chiave che viene dal **Vault di SavDrive**. Il server conserva solo blocchi che non può leggere: mai il nome di un sito, una chiave o un codice. Per questo SavAuthenticator si apre con lo stesso PIN e la stessa password di ripristino del Vault (in SavDrive si chiama password di ripristino).

## La prima volta: crea il Vault

Se non hai ancora un Vault, la pagina Codici dice **Prima, il tuo Vault**.

1. Premi **Crea il Vault in SavDrive**: si apre il Vault di SavDrive.
2. Scegli un PIN di 6 o 8 cifre e conserva la password di ripristino, come spiega [Il Vault](help:savdrive/vault).
3. Torna in SavAuthenticator e premi [[icon:refresh-cw|Riprova]].

Se la pagina dice **SavDrive non è ancora attivo**, un amministratore non ha ancora attivato il tuo account in SavDrive: SavAuthenticator si apre quando lo sarà.

## Aprire il Vault

Quando apri l’app, la finestra **Apri il Vault** chiede il PIN, con le 6 o 8 cifre che hai scelto: l’ultima cifra lo apre, oppure premi [[unlock]].

![Apri il Vault](img:savauthenticator/vault-unlock "La finestra Apri il Vault, con il PIN e Ho dimenticato il PIN")

- Con un PIN sbagliato leggi **PIN sbagliato.**: riprova.
- Se chiudi la finestra, la pagina dice **I tuoi codici sono chiusi nel Vault**, con quanti codici ci sono: premi [[unlock]] quando vuoi.
- Se hai dimenticato il PIN, premi **Ho dimenticato il PIN** e scrivi la **Password di ripristino**: le 32 lettere e cifre mostrate quando hai creato il Vault. Un nuovo PIN si sceglie nel Vault di SavDrive ([PIN del Vault dimenticato](help:savdrive/vault-recovery)).

Anche per aggiungere un codice o fare un backup serve il Vault aperto: se è bloccato, SavAuthenticator chiede prima il PIN.

## Quando si blocca

Bloccato, il Vault toglie dalla pagina i codici e le loro chiavi: restano solo blocchi cifrati. Si blocca:

- quando premi [[lock-vault]]: in fondo al menu laterale, accanto a **Vault aperto**, e in alto a destra nella pagina; sul telefono è accanto a [[new]];
- con [[key:Alt+L]], che lo riapre anche;
- da solo, quando per qualche minuto non fai nulla nella pagina: leggi **Il Vault si è bloccato da solo: per un po’ non è stato fatto nulla.** I minuti li scegli in [[menu:Impostazioni > Sicurezza > Blocco automatico]]: 1, 5 (all’inizio), 10, 30 o 60;
- quando ricarichi o chiudi la pagina, e quando esci dall’account.

Ogni app apre il Vault per conto suo: sbloccarlo o bloccarlo in SavAuthenticator non cambia nulla in SavDrive o in SavPhotos.

## Cambiare il PIN o la password di ripristino

Si cambiano nel Vault di SavDrive: [[menu:Impostazioni > Sicurezza > PIN e password di ripristino]] › **Apri il Vault** lo apre in una nuova scheda. I codici seguono da soli: la volta dopo apri SavAuthenticator con il nuovo PIN.

## Se il Vault viene eliminato o reimpostato

> [!warning]
> Se in SavDrive elimini il Vault, o lo reimposti perché hai perso sia il PIN sia la password di ripristino, la chiave dei codici se ne va con lui: i codici conservati in SavAuthenticator non li può più aprire nessuno, nemmeno gli amministratori. Prima, fai un [backup cifrato](help:savauthenticator/backup) e tieni i codici di riserva dei siti.

Cosa fare se è già successo è in [Telefono perso, PIN dimenticato, Vault reimpostato](help:savauthenticator/lost-access).
