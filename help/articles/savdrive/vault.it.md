---
title: Il Vault: file che solo tu puoi aprire
summary: Crea il Vault, aprilo con il suo PIN, mettici dei file, bloccalo e cambia le sue impostazioni.
category: features
order: 40
keywords: vault, cifrato, cifratura, crittografia, privato, PIN, cassaforte, sicuro, end-to-end, passkey, impronta, touch id, face id, windows hello, biometria, bloccare, sbloccare, password, savauthenticator, codici di verifica
---

Il Vault è un posto di SavDrive in cui i file **e i loro nomi** vengono cifrati nel tuo browser prima di uscirne (AES-256): il server conserva solo dati che non può leggere, e né il server né i suoi amministratori possono aprirlo. Si apre con un PIN di 6 o 8 cifre che conosci solo tu.

> [!warning]
> Senza PIN né password di ripristino non si recupera nulla del Vault, nemmeno gli amministratori possono farlo. Tieni la password di ripristino in un posto sicuro. Vedi [PIN del Vault dimenticato](help:savdrive/vault-recovery).

## Creare il Vault

1. Tocca [[icon:lock|Vault]] nel menu laterale.
2. Scegli la **Lunghezza del PIN**: **6 cifre** o **8 cifre** (8 sono molto più difficili da indovinare).
3. Scrivi il PIN in **PIN del Vault** e di nuovo in **Ripeti il PIN**. Evita date e sequenze come 123456.
4. Spunta **Ho capito che senza PIN né password di ripristino il contenuto del Vault non si recupera**.
5. Tocca **Crea il Vault**.
6. La finestra **La tua password di ripristino** la mostra, solo questa volta: tocca [[copy]] o **Salva come file**, tienila lontana da questo dispositivo, spunta **Ho conservato la password di ripristino in un posto sicuro** e tocca [[done]].

![La creazione del Vault](img:savdrive/vault-setup "La creazione del Vault: il PIN e l’avviso")

## Aprirlo

Il PIN viene chiesto ogni volta che entri nel Vault, a meno che non sia ricordato.

1. Tocca [[icon:lock|Vault]].
2. Scrivi il PIN: l’ultima cifra lo apre (oppure tocca **Sblocca**).
3. Attiva **Ricorda per 30 minuti in tutte le app** per rientrare senza PIN per un po’, anche dopo aver ricaricato la pagina: la testata del Vault dice allora **Aperto fino alle …**. Vale anche in SavPhotos, SavAuthenticator e SavMail, nello stesso browser.

> [!note]
> Il PIN non viene mai salvato. La chiave del Vault resta cifrata, e ciò che la apre è diviso tra il tuo browser e il server, che elimina la sua metà dopo 30 minuti. **Blocca ora** annulla tutto subito, in ogni app e scheda, e così l’uscita dall’account. Non attivarlo su un computer che non è tuo.

Il Vault si chiude quando tocchi [[icon:lock|Blocca ora]], esci dall’account, ricarichi o chiudi la pagina, e dopo qualche minuto di inattività.

## Aprirlo con impronta, volto o passkey

Al posto del PIN puoi usare l’impronta o il volto del tuo dispositivo (Touch ID, Face ID, Windows Hello), il tuo gestore di password o una chiave di sicurezza. Il PIN resta sempre valido, ovunque.

1. Nelle **Impostazioni del Vault** scegli **Impronta, volto e passkey** (oppure, dove scrivi il PIN, **Apri senza digitare il PIN…**).
2. Scrivi il PIN e tocca **Continua**.
3. Tocca **Aggiungi una passkey** e segui la finestra del tuo dispositivo.

Da allora, quando serve aprire il Vault ti viene chiesta subito la passkey. Se la annulli puoi scrivere il PIN, o riprovare con **Usa impronta, volto o passkey**. La passkey vale in SavDrive, SavPhotos, SavMail e SavAuthenticator, e su ogni dispositivo in cui il tuo gestore di password la porta. Per toglierla, nella stessa finestra tocca **Rimuovi**: non apre più il Vault da nessuna parte.

**Nelle app per Android** si attiva allo stesso modo con **Apri con l’impronta o il volto**, una volta in ogni app: vale solo lì. Se aggiungi un’impronta o un volto al telefono, o esci dall’account, si disattiva e serve di nuovo il PIN.

**In SavOffice per Mac** (su un Mac con Touch ID) si attiva con **Apri con Touch ID**: vale per tutte le app di SavOffice su quel Mac. La chiave del Vault resta sul Mac, cifrata con il suo portachiavi, e SavOffice la usa solo dopo Touch ID. Ogni 30 giorni ti viene chiesto di nuovo il PIN, una volta; se cambi il PIN, Touch ID si disattiva e va riattivato.

> [!note]
> Serve un browser aggiornato che lo supporti: se dopo averla creata leggi che la passkey non può aprire il Vault, prova un altro browser o un altro posto in cui salvarla. In SavOffice per Windows e Linux, e su un Mac senza Touch ID, usa il PIN.

## Metterci dei file e usarli

- [[new]] nel Vault offre [[new-folder]], [[upload]] e [[upload-folder]]; puoi anche trascinare i file sulla pagina. Vengono cifrati prima di lasciare il dispositivo.
- Immagini, video, musica, testi, PDF e documenti (di SavOffice, Word, Excel, PowerPoint…) si aprono nell’anteprima, decifrati nel tuo browser (**Decifrato in questo browser**).
- Il menu [[more]] di un elemento ha: **Apri** o [[preview]], [[rename]], [[move]], [[download]] (una cartella: **Scarica (ZIP)**, creato nel browser, fino a 1,5 GB), per un file [[icon:file-clock|Versioni]] (vedi [Versioni di un file](help:savdrive/versions)) ed [[delete-forever]].

> [!note]
> Il Vault non ha un cestino: ciò che elimini lì sparisce subito.

## Cosa non fa il Vault

I file del Vault non compaiono in Il mio drive, Recenti, nella ricerca o in SavPhotos, non hanno miniature create dal server e non si possono condividere con persone né con link. Contano nel tuo spazio (un file cifrato occupa poco di più: 16 byte ogni 4 MB). Il Vault ha bisogno di una pagina sicura (https): un browser senza la sua cifratura mostra **Questo browser non può aprire il Vault**.

## Le impostazioni del Vault

Il pulsante [[settings]] nella testata del Vault aperto, **Impostazioni del Vault**, ha:

- **Cambia il PIN**: chiede il PIN attuale, poi quello nuovo due volte. I file restano come sono e la password di ripristino continua a funzionare.
- **Nuova password di ripristino**: ne crea una nuova, mostrata una volta; quella vecchia smette di funzionare.
- **Impronta, volto e passkey**: ciò che apre il Vault al posto del PIN, da aggiungere o rimuovere.
- **Se non ricordato, blocca dopo**: 5, 10, 30 o 60 minuti di inattività (10 all’inizio).
- **Come funziona il Vault**: cosa viene cifrato e cosa può vedere il server.
- **Elimina il Vault**: lo elimina subito con tutto ciò che contiene, dopo il PIN, la password del tuo account e una conferma. Poi puoi crearne uno nuovo. I codici di SavAuthenticator, cifrati con lui, non li può più aprire nessuno: vedi qui sotto.

## Il Vault nelle altre app

Lo stesso Vault, con lo stesso PIN e la stessa password di ripristino, custodisce anche gli [album nel Vault di SavPhotos](help:savphotos/vault) i codici della verifica in due passaggi di [SavAuthenticator](help:savauthenticator/vault-pin) il diario di [SavDiary](help:savdiary/vault-pin) e le chat di [SavChats](help:savchats/vault), cifrati con una chiave che viene dal Vault. Quando qui cambi il PIN o crei una nuova password di ripristino, seguono da soli. Lo stesso PIN apre anche le caselle di [SavMail](help:savmail/security-and-devices). Il Vault si crea, e se ne cambiano PIN e password di ripristino, da ognuna di queste app.

> [!warning]
> Se elimini il Vault, o lo ripristini, la chiave dei codici di SavAuthenticator se ne va con lui: quei codici non li può più aprire nessuno, nemmeno gli amministratori, e potresti restare chiuso fuori dai siti che proteggono. Prima crea un backup cifrato in SavAuthenticator ([Backup e ripristino](help:savauthenticator/backup)) e tieni i codici di riserva dei siti. Lo stesso vale per il diario di SavDiary: prima fai un suo [backup cifrato](help:savdiary/backup).
>
> Anche SavMail non si sblocca più: prima controlla che sia aperta su almeno un dispositivo, dove potrai collegare il nuovo Vault. I messaggi restano comunque presso i tuoi provider.

## Cosa può vedere il server

Quanti file e cartelle ci sono, le loro dimensioni cifrate, in quali cartelle si trovano e quando sono cambiati: mai nomi né contenuti. Un PIN è corto: chi possedesse il database del server potrebbe provare tutti i PIN offline, e 8 cifre richiedono cento volte più tempo di 6.
