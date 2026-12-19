---
title: Il Vault e la chiave del tuo ID
summary: Perché SavChats si apre con il PIN del Vault di SavOffice, come aprirlo e bloccarlo, e cosa succede se il Vault viene reimpostato.
category: start
order: 20
keywords: vault, pin, password di ripristino, blocca, sblocca, blocco automatico, chiave, chiave privata, cifratura, impronta, passkey, ricomincia, savdrive
---

Tutto ciò che SavChats conserva per te, cioè contatti, chat, messaggi, impostazioni e la **chiave privata del tuo ID**, viene cifrato nel tuo browser con chiavi che vengono dal **Vault di SavOffice**, lo stesso di SavDrive, SavPhotos e SavMail. Per questo SavChats si apre con il PIN del Vault, e su ogni dispositivo in cui entri trovi le stesse chat.

## La prima volta: crea il Vault

Se non hai ancora un Vault, al posto delle chat leggi **Prima, il tuo Vault di SavOffice**: crealo lì, scegliendo un PIN e conservando la **password di ripristino**, che vedi una sola volta. Come funziona il Vault è spiegato in [Il Vault di SavDrive](help:savdrive/vault).

## Aprire il Vault

La prima volta che apri una pagina di chat o di contatti, la finestra **Apri il Vault** chiede il PIN. Puoi anche:

- attivare **Ricorda per 30 minuti in tutte le app**, per non ridigitarlo nel frattempo qui e nelle altre app che usano il Vault;
- aprirlo con l’impronta, il volto o una passkey: premi **Configura** in [[menu:Impostazioni > Sicurezza > Impronta, volto e passkey]];
- premere **Ho dimenticato il PIN** e digitare la **Password di ripristino**; poi scegli un nuovo PIN in [[menu:Impostazioni > Sicurezza > PIN e password di ripristino]].

![Le chat chiuse nel Vault](img:savchats/vault-locked "Le chat chiuse nel Vault, con Sblocca")

Se chiudi la finestra, la pagina dice **Le tue chat sono chiuse nel Vault**: premi [[unlock]] quando vuoi.

> [!note]
> Mentre il Vault è bloccato non si legge nulla e non arriva nulla: i nuovi messaggi aspettano sul server, cifrati, e compaiono appena lo apri. Le notifiche arrivano solo con il Vault aperto.

## Bloccarlo

Il Vault si blocca:

- quando premi [[lock-vault]] accanto a **Vault aperto**, in basso nel menu laterale, o in [[menu:Impostazioni > Sicurezza]];
- con [[key:Alt+L]], che lo blocca o lo apre;
- da solo, quando non fai nulla nella pagina per un po’: scegli quanto in [[menu:Impostazioni > Sicurezza > Blocco automatico]] (5, 10, 15 o 30 minuti, 1 o 4 ore). Allora leggi **Il Vault si è bloccato da solo: per un po’ non è stato fatto nulla.**

## PIN e password di ripristino

Sono quelli del Vault di SavOffice: se li cambi in [[menu:Impostazioni > Sicurezza > PIN e password di ripristino]] (**Cambia il PIN**, **Nuova password**), cambiano in tutte le app, e le tue chat li seguono senza perdere nulla.

## Se il Vault è stato creato di nuovo o reimpostato

> [!warning]
> Se elimini il Vault in SavDrive, o lo reimposti perché hai perso sia il PIN sia la password di ripristino, la chiave con cui erano cifrate le tue chat se ne va con lui: nessuno può più aprirle, nemmeno gli amministratori. Anche i file .savcha che avevi esportato restano chiusi, perché sono cifrati con lo stesso Vault.

In quel caso SavChats dice **Le tue chat sono state create con un altro Vault**. Premi **Elimina e ricomincia** (o, dalle impostazioni, [[menu:Impostazioni > Sicurezza > Ricomincia SavChats da capo]]): ogni contatto, chat e messaggio viene eliminato per sempre. Il tuo **ID resta lo stesso**, con una chiave nuova: ai tuoi contatti verrà detto che è cambiata, e dovranno verificarti di nuovo ([Verificare i contatti](help:savchats/verify-contacts)).
