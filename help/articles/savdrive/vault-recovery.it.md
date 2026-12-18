---
title: PIN del Vault dimenticato
summary: Apri il Vault con la password di ripristino e scegli un nuovo PIN, oppure ripristinalo quando li hai persi entrambi.
category: features
order: 50
keywords: vault, PIN dimenticato, PIN perso, password di ripristino, ripristino, eliminare vault, savauthenticator
---

## Con la password di ripristino

La password di ripristino è quella mostrata quando hai creato il Vault (32 caratteri, a gruppi di quattro).

1. Tocca [[icon:lock|Vault]] nel menu laterale.
2. Tocca **Ho dimenticato il PIN**.
3. Scrivi la password di ripristino in **Password di ripristino**.
4. Scegli la lunghezza del nuovo PIN, poi scrivilo in **Nuovo PIN** e **Ripeti il PIN**.
5. Tocca **Sblocca**: il Vault si apre con il nuovo PIN.

Se dice **Questa password di ripristino non apre il Vault.**, controllala lettera per lettera.

## Senza PIN né password di ripristino: ripristinare il Vault

Nessuno può aprire il Vault senza di loro, quindi il suo contenuto può solo essere eliminato. Per proteggerti non avviene subito: succede dopo 30 giorni, se non lo annulli.

> [!warning]
> Il ripristino rende illeggibili per sempre anche i codici di SavAuthenticator: sono cifrati con il Vault. Prima che finisca, controlla di avere un backup cifrato dei codici, o i codici di riserva dei siti ([Telefono perso, PIN dimenticato, Vault reimpostato](help:savauthenticator/lost-access)). Lo stesso vale per le pagine di SavDiary: tieni un loro [backup cifrato](help:savdiary/backup).

1. In **Ho dimenticato il PIN** tocca **Non ricordo né il PIN né la password di ripristino**.
2. Leggi la finestra **Ripristina il Vault**, scrivi la password del tuo account (se ne hai una), spunta la casella con la data e tocca **Avvia il ripristino**.
3. Ricevi un’email ora e un’altra qualche giorno prima della fine.

![Ripristinare il Vault](img:savdrive/vault-reset "La finestra che avvia il ripristino")

Fino a quella data il Vault mostra **Ripristino in corso**. Per fermarlo tocca **Annulla il ripristino**, oppure apri semplicemente il Vault con il PIN o la password di ripristino se te li ricordi, qui o in SavAuthenticator. Dopo la data, tutto il contenuto del Vault viene eliminato per sempre e potrai creare un nuovo Vault.

> [!tip]
> Finché il Vault è aperto puoi creare una nuova password di ripristino in qualsiasi momento: [[settings]] **Impostazioni del Vault › Nuova password di ripristino**. Vedi [Il Vault](help:savdrive/vault).
