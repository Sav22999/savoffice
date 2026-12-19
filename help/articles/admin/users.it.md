---
title: Gestire gli utenti
summary: La sezione Utenti dell’amministrazione: cercare un account, vederne spazio e attività, cambiarne lo spazio e il Vault, confermarlo, bloccarlo o eliminarlo.
category: features
order: 10
keywords: utenti, account, amministratore, admin, spazio, quota, vault, bloccare, sbloccare, eliminare, confermare email, disconnettere, sessioni, attivare tutti, in attesa
---

La sezione **Utenti** dell’[amministrazione](/admin/users/) raccoglie tutti gli account di SavOffice: uno per persona, valido in tutte le app. La aprono solo gli amministratori, cioè gli account elencati in `master_emails` di SavDrive, e funziona anche quando SavOffice è in manutenzione.

> [!note]
> Questa sezione della guida la vedono solo gli amministratori collegati: gli altri non la trovano né nella guida né nella ricerca.

## La pagina

In alto quattro numeri: **Account** (con quanti hanno l’indirizzo confermato), **Nuovi in 30 giorni**, **Attivi in 30 giorni** (con quanti sono online adesso) e **Bloccati** (con quanti aspettano di poter usare SavDrive).

Sotto ci sono la ricerca e l’elenco:

- [[icon:search|Cerca nome o email]] trova un account mentre scrivi;
- **Mostra** filtra: tutti, nuovi in 30 giorni, indirizzo non confermato, bloccati, in attesa di SavDrive, amministratori;
- **Ordine**: più recenti, ultima attività, nome o spazio usato.

Ogni riga mostra il nome, l’indirizzo, le etichette (**Tu**, **Amministratore**, **Non confermato**, **Bloccato**, **In attesa di SavDrive**), lo spazio usato con la sua barra e l’ultima attività. Un clic sulla riga apre l’account; [[icon:ellipsis|Azioni]] in fondo alla riga ha le azioni più veloci.

![L’elenco degli utenti](img:admin/users-list "La sezione Utenti, ordinata per spazio usato, con le etichette e le barre dello spazio")

Con **Mostra** su **In attesa di SavDrive**, se gli account in attesa sono più di uno, sopra l’elenco compare **Attiva tutti**: li attiva tutti insieme e ognuno riceve un’email.

In fondo alla pagina c’è la **Cronologia**: chi ha fatto cosa agli account, e quando, in tutte le app. Tiene gli ultimi 7 giorni, poi si cancella da sola. Le impostazioni che valgono per tutti gli account (spazio predefinito, Vault, nuovi account) sono in [Impostazioni](help:admin/settings).

## La finestra di un account

Mostra quando è stato creato, l’ultimo accesso, l’ultima attività, le sessioni aperte, come accede (password, SavAccount, Google) e la lingua. Poi:

### Spazio

Lo spazio è uno solo per tutta la suite: la barra lo mostra, e sotto c’è quanto occupa ogni app. In **Spazio dell’account** scegli:

- **Quello predefinito**: lo spazio di tutti, delle impostazioni;
- **Uno suo**: un numero con la sua unità (MB, GB, TB);
- **Illimitato**.

Per dare più spazio:

1. Apri l’account.
2. Premi un pulsante come **+5 GB**: aggiunge allo spazio nel campo e sceglie da solo **Uno suo**. Puoi premerne più di uno.
3. Premi [[save]].

![La finestra di un account](img:admin/user-dialog "La finestra di un account: i suoi dati e lo spazio, con i pulsanti come «+5 GB»")

### Vault

Il Vault è cifrato nel browser: la barra mostra quanto contiene e quanto può contenere. In **Massimo nel Vault** scegli **La parte di tutti** (la percentuale delle impostazioni), **Un limite suo** (con i pulsanti da **+500 MB** a **+50 GB**) o **Quanto tutto lo spazio**, poi [[save]]. Il Vault conta anche nello spazio e non va mai oltre lo spazio dell’account.

### SavDrive e SavPhotos

**Può usare SavDrive e SavPhotos** li apre o li chiude per quell’account. Quando lo attivi, la persona riceve un’email; quando lo spegni, viene disconnessa ovunque. Un amministratore può sempre usarli.

### Azioni

- [[icon:log-out|Disconnetti ovunque]]: chiude tutte le sue sessioni, in ogni app e su ogni dispositivo.
- [[icon:send|Invia di nuovo l’email di conferma]]: un nuovo link per confermare l’indirizzo, valido 48 ore; quello vecchio smette di funzionare. Al massimo uno ogni 2 minuti.
- **Segna l’indirizzo come confermato**: se sai che l’indirizzo è giusto ma il link non arriva.
- [[icon:lock-open|Disattiva la verifica in due passaggi]]: compare se la persona l’ha attivata. Usalo solo per chi ha perso telefono, passkey e codici di recupero, e solo dopo esserti accertato di chi te lo chiede: da quel momento bastano email e password. Non vale per gli amministratori.
- [[icon:ban|Blocca]]: scegli il motivo e, se vuoi, una nota per gli altri amministratori. L’account viene disconnesso e non può più usare nessuna app; ciò che ha resta dov’è. [[icon:lock-open|Sblocca]] lo riapre.
- [[icon:trash|Elimina l’account]]: elimina per sempre l’account e tutto ciò che ha nelle app. Per confermare devi scrivere il suo indirizzo.

> [!warning]
> L’eliminazione non si può annullare. Se vuoi solo fermare un account, bloccalo.

Un amministratore, e il tuo stesso account, non si possono bloccare né eliminare da qui: prima va tolto da `master_emails`.

In fondo alla finestra, **Cosa hanno fatto gli amministratori** elenca le azioni fatte su quell’account.
