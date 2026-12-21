---
title: Il Vault e il PIN
summary: Perché il diario si apre con il PIN del Vault di SavOffice, come crearlo, aprirlo con il PIN o la password di ripristino, e quando si blocca da solo.
category: start
order: 20
keywords: vault, pin, password di ripristino, cifratura, cifrato, end to end, blocca, sblocca, blocco automatico, savdrive, chiave
---

Le tue pagine sono cifrate nel tuo browser, prima di arrivare al server, con una chiave che viene dal **Vault di SavOffice**, lo stesso di SavDrive, SavPhotos, SavAuthenticator e SavMail. Il server conserva solo blocchi che non può leggere: né il testo, né l’umore, né le foto. Per questo SavDiary si apre con lo stesso PIN e la stessa password di ripristino del Vault.

## La prima volta: crea il Vault

Se non hai ancora un Vault, il diario dice **Prima, il tuo Vault di SavOffice** e ti fa crearlo lì.

1. Scegli un PIN di 6 o 8 cifre e ripetilo.
2. Spunta la conferma e premi **Crea il Vault**.
3. Conserva la **password di ripristino**: la vedi una sola volta. Copiala o salvala come file, poi premi **Fatto**.

![Crea il Vault](img:savdiary/vault-create "La pagina Prima, il tuo Vault di SavOffice: la lunghezza del PIN, il PIN ripetuto, la conferma e Crea il Vault")

Se la pagina dice **SavDrive non è ancora attivo**, un amministratore non ha ancora attivato il tuo account in SavDrive, dove il Vault è custodito: SavDiary si apre appena lo fa.

## Aprire il Vault

Quando apri l’app, la finestra **Apri il Vault** chiede il PIN: l’ultima cifra lo apre, oppure premi [[unlock]].

![Apri il Vault](img:savdiary/vault-unlock "La finestra Apri il Vault, con il PIN, Ricorda per 30 minuti, Apri senza digitare il PIN… e Ho dimenticato il PIN")

- Attiva **Ricorda per 30 minuti in tutte le app** per non doverlo ridigitare nel frattempo, qui e nelle altre app che usano il Vault, anche dopo aver ricaricato la pagina. Il PIN non viene mai salvato ([come funziona](help:savdrive/vault)).
- Per aprirlo senza digitare il PIN (con una passkey, con l’impronta o il volto nell’app per Android, con Touch ID in SavOffice per Mac) premi **Apri senza digitare il PIN…**, o **Configura** in [[menu:Impostazioni > Sicurezza > Impronta, volto e passkey]]. Vedi [Aprire il diario con impronta, volto o Touch ID](help:savdiary/unlock-without-pin).
- Se hai dimenticato il PIN, premi **Ho dimenticato il PIN** e digita la **Password di ripristino**. Poi scegli un nuovo PIN in [[menu:Impostazioni > Sicurezza > PIN e password di ripristino]] ([come](help:savdiary/change-pin)).
- Se chiudi la finestra, la pagina dice **Il tuo diario è chiuso nel Vault**: premi [[unlock]] quando vuoi.

## Quando si blocca

Bloccato, il Vault toglie dalla pagina le pagine del diario e le foto: restano solo blocchi cifrati. Si blocca:

- quando premi [[lock-vault]]: accanto al titolo di Diario, Calendario, Statistiche, Preferiti e Cestino, nel menu laterale accanto a **Vault aperto**, o con [[key:Alt+L]];
- da solo, quando non fai nulla nella pagina per qualche minuto: scegli quanti in [[menu:Impostazioni > Sicurezza > Blocco automatico]] (5, 10, 15, 30 o 60; all’inizio 15). Leggi **Il Vault si è bloccato da solo: per un po’ non è stato fatto nulla.**
- quando ricarichi o chiudi la pagina, e quando esci dall’account.

Una pagina che stavi scrivendo viene salvata prima che il Vault si blocchi.

## Se il Vault viene eliminato o reimpostato

> [!warning]
> Se elimini il Vault in SavDrive, o lo reimposti perché hai perso sia il PIN sia la password di ripristino, la chiave del diario se ne va con lui: nessuno può più aprire le pagine, nemmeno gli amministratori. Prima fai un [backup cifrato](help:savdiary/backup), che si apre con una password tua anche senza il Vault.

Se è già successo, vedi [Problemi e domande](help:savdiary/troubleshooting).
