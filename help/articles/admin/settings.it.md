---
title: Le impostazioni
summary: La sezione Impostazioni dell’amministrazione: le impostazioni condivise da tutte le app, la manutenzione del sito e, app per app, numeri, contenuti e segnalazioni da controllare.
category: features
order: 15
keywords: impostazioni, amministrazione, admin, manutenzione, chiave della manutenzione, spazio predefinito, vault, caricamenti, nuovi account, attivazione, segnalazioni, moderazione, sospendere, savdrive, savphotos, savdocuments, savspreadsheets, savbooks, savpresentations, savschedules, savnewsletters, savscores, catalogo, savforms, savcalendar, savtasks
---

La sezione **Impostazioni** dell’[amministrazione](/admin/settings/) raccoglie tutto quello che un amministratore cambia o controlla nelle app di SavOffice. Le app non hanno più un’area di amministrazione propria: la voce [[admin]] del loro menu apre direttamente la loro parte qui.

> [!note]
> Questa sezione della guida la vedono solo gli amministratori collegati: gli altri non la trovano né nella guida né nella ricerca.

A sinistra c’è l’elenco delle sezioni: prima **Condivise** e **Manutenzione**, poi un’app alla volta. Su un telefono l’elenco diventa una riga che scorre sotto il titolo. Un numero rosso accanto a un’app dice quante segnalazioni aspettano; **attiva** accanto a Manutenzione dice che SavOffice è in manutenzione.

## Chi la può usare

La pagina la aprono gli amministratori di SavDrive (gli account in `master_emails` di SavDrive). Ogni app però risponde solo ai propri amministratori, cioè agli indirizzi in `master_emails` nel suo `credentials.php`: se apri un’app di cui non sei amministratore, la sua parte te lo dice e non mostra nulla.

## Condivise

Valgono per tutte le app, per ogni account senza una scelta sua:

- **Spazio predefinito**, con le scelte rapide da 500 MB a 100 GB: lo spazio di tutta la suite, uguale per file, documenti, foto… di ogni app;
- **Parte dello spazio per il Vault (%)**: 100% vuol dire tutto lo spazio;
- **File caricati o scaricati contemporaneamente**, da 1 a 10, in SavDrive e SavPhotos: di più può essere più veloce, ma chiede di più al server;
- **I nuovi account possono usare subito SavDrive e SavPhotos**: spento, aspettano che un amministratore li attivi in [Utenti](help:admin/users).

Sotto ci sono lo spazio assegnato in tutto, quanto è occupato ora e quanto resta libero sul disco. Premi [[save]] per applicarle.

![Le impostazioni condivise](img:admin/settings-shared "Impostazioni › Condivise: spazio predefinito, Vault, file contemporanei e nuovi account")

Più in basso, **Altrove nell’amministrazione** porta a [Utenti](help:admin/users) (lo spazio o il Vault di una persona, l’attivazione, il blocco, l’eliminazione), a [Backup](help:admin/backups) (i backup di ogni notte e i ripristini) e alla [Guida](help:admin/guide).

## Manutenzione

Mentre SavOffice è in manutenzione, la sua pagina e le sue app mostrano l’avviso di [manutenzione](help:savoffice/maintenance) invece di funzionare; il resto del sito resta aperto. L’amministrazione continua a funzionare, compreso l’accesso.

- **Metti SavOffice in manutenzione**: scegli quando finisce da sola (**Fino a**, ora di Roma; vuoto: finché non la togli tu) e, se vuoi, un messaggio per i visitatori.
- **Cambia orario o messaggio** la allunga, la accorcia (anche con +15 min, +30 min, +1 ora) o toglie la fine; **Esci dalla manutenzione** riapre tutto.

Quando è attiva, la pagina controlla come un visitatore che l’avviso si veda davvero: se i visitatori vedono ancora il sito, te lo dice. Durante un [ripristino](help:admin/backups) la manutenzione si toglie da sola alla fine; **Riapri SavOffice comunque** la toglie prima, ma è sconsigliato.

**La chiave della manutenzione** (`maintenance_key` in `cron/credentials.php`) fa vedere il sito come sempre a chi la usa: apri una volta una pagina del sito con `?maintenance=` seguito dalla chiave, e da quel browser vedi tutto per 7 giorni, con un piccolo badge in basso. In fondo ci sono le ultime volte che la manutenzione è stata attivata, cambiata o tolta.

## Le app

Ogni app ha in alto il suo nome, il pulsante [[icon:external-link|Apri l’app]] e le sue schede. La **Panoramica** mostra i suoi numeri. Gli account non si gestiscono qui: bloccarli, sbloccarli, eliminarli o cambiarne lo spazio si fa in [Utenti](help:admin/users), e vale per tutte le app. Accanto al proprietario di una segnalazione, **Proprietario in Utenti** apre subito il suo account.

![Un’app nelle impostazioni](img:admin/settings-app "La Panoramica di SavDrive, con le sue schede e i suoi numeri")

Gli amministratori vedono di chi è un contenuto e quanto è grande, mai cosa contiene: un contenuto segnalato si può guardare finché la segnalazione è aperta.

Ogni app ha anche il **Registro**: cosa hanno fatto gli amministratori in quell’app (guardato, sospeso, riattivato, deciso una segnalazione…), chi e quando. Tiene gli ultimi 7 giorni: le righe più vecchie si cancellano da sole. Blocchi e sblocchi degli account finiscono invece nella **Cronologia** di [Utenti](help:admin/users), anche loro per 7 giorni.

Nell’elenco ci sono tutte le app della suite. Quelle senza un’amministrazione propria (per esempio SavNotebooks, SavPdfs, SavMail) hanno solo la **Panoramica**, con quanti account le hanno usate e quante cose contengono, mai cosa, e il **Registro**.

### Le app in cui si condivide

SavCalendar, SavChats, SavClasses, SavDiagrams, SavForms, SavInvites, SavNewsletters, SavScores, SavSplits, SavTasks, SavTrackers e SavWhiteboard hanno anche la scheda **Segnalazioni**: scegli **Da decidere**, **Decise** o **Tutte**, guarda cosa è stato segnalato e premi **Decidi**.

- **Rimuovi** lo sospende: il proprietario lo conserva e legge il motivo, nessun altro può aprirlo. In SavChats impedisce all’account di scrivere a chi l’ha segnalato.
- **Archivia** chiude la segnalazione e il contenuto resta.

Una segnalazione decisa si può **Riattiva**re (toglie la sospensione) o **Riapri**re.

### SavDrive

- **Panoramica**: account, file, cartelle, spazio occupato, spazio libero sul disco e segnalazioni aperte. Se ci sono account in attesa, un avviso porta a Utenti già filtrato.
- **Segnalazioni**: i link pubblici e i link temporanei segnalati. Scegli **Da decidere**, **Decise** o **Tutte**. [[icon:eye|Guarda]] apre il file segnalato; per una cartella, **Apri il link** apre la sua pagina. **Decidi** chiede la decisione:
  - **Rimuovi**: disattiva il link e, se vuoi, sposta il file nel cestino del proprietario o blocca il proprietario in tutte le app;
  - **Archivia**: il contenuto resta.

  Scrivi il perché: con l’email configurata il proprietario riceve la decisione e il motivo.

### SavPhotos

- **Panoramica**: i numeri di SavPhotos e **Chi può usare SavPhotos** per gli account senza una scelta loro: nessuno finché un amministratore non lo attiva, oppure ogni account che può usare SavDrive. Premi [[save]].
- **Account**: cerca, filtra (**Tutti**, **Con SavPhotos**, **Senza SavPhotos**) e premi **Attiva** o **Spegni**; **Torna al predefinito** toglie la scelta fatta per quell’account. Con più account spenti, **Attiva per tutti** li accende insieme. Chi riceve SavPhotos viene avvisato via email.

### SavDocuments, SavSpreadsheets e SavBooks

- **Panoramica**: account, bloccati, documenti (o cartelle di lavoro, o libri), quelli modificati in 30 giorni, le immagini e le segnalazioni aperte.
- **Documenti**, **Cartelle di lavoro** o **Libri**: cerca e premi **Sospendi** (nessuno lo apre più) o **Riattiva**.
- **Segnalazioni**: come in SavDrive, scegli **Da decidere**, **Decise** o **Tutte**. **Esamina** apre il contenuto segnalato; **Decidi** chiede la decisione: **Rimuovi** sospende il documento (o la cartella di lavoro, o il libro) e, se vuoi, blocca il proprietario in tutte le app; **Archivia** chiude la segnalazione e il contenuto resta. Una segnalazione decisa si può **Riattiva**re (toglie la sospensione) o **Riapri**re.

### SavPresentations

- **Panoramica**: i numeri e il grafico degli ultimi 30 giorni.
- **Presentazioni**: cerca, filtra (**Tutte**, **Con link**, **Segnalate**, **Sospese**), **Guarda** (solo quelle con link o segnalate), **Sospendi** con una nota per il proprietario, **Riattiva**.
- **Segnalazioni**: come in SavDrive, scegli **Da decidere**, **Decise** o **Tutte**. [[icon:eye|Guarda]] apre il contenuto segnalato; **Decidi** chiede la decisione: **Rimuovi** sospende la presentazione (con una nota) e, se vuoi, blocca il proprietario in tutte le app; **Archivia** chiude la segnalazione e il contenuto resta. Una segnalazione decisa si può **Riattiva**re (toglie la sospensione) o **Riapri**re.
- **Registro**: chi ha fatto cosa, negli ultimi 7 giorni. Anche ogni sguardo a una presentazione finisce qui.

### SavSchedules

- **Panoramica**: account, pianificazioni, sondaggi, risposte, ospiti e segnalazioni aperte.
- **Pianificazioni**: cerca, **Guarda**, **Sospendi** o **Riattiva**.
- **Segnalazioni**: come in SavDrive, scegli **Da decidere**, **Decise** o **Tutte**. [[icon:eye|Guarda]] apre il contenuto segnalato; **Decidi** chiede la decisione: **Rimuovi** sospende la pianificazione e, se vuoi, blocca il proprietario in tutte le app; **Archivia** chiude la segnalazione e il contenuto resta. Una segnalazione decisa si può **Riattiva**re (toglie la sospensione) o **Riapri**re.

### SavScores

- **Panoramica**: i numeri degli spartiti e del Catalogo.
- **Catalogo**: gli spartiti pubblicati, con ricerca e filtro (**Tutti**, **Segnalati**, **Sospesi**). **Guarda** ne apre uno; **Sospendi**, con una nota per il proprietario, lo toglie dal Catalogo; **Riattiva** lo rimette. **La biblioteca di SavScores** pubblica o aggiorna gli spartiti di pubblico dominio trascritti per il Catalogo.
- **Segnalazioni**: come nelle altre app in cui si condivide.

### SavNewsletters

Tutti i gruppi della piattaforma, con chi li possiede, l’indirizzo da cui inviano, i membri, gli iscritti e le newsletter. Un clic su un gruppo apre i suoi dati, i membri, i motivi delle disiscrizioni, le newsletter (un clic ne apre l’anteprima) e gli iscritti. **Sospendi il gruppo** lo ferma: finché non lo riattivi non si può cambiare né inviare nulla e non si raccolgono iscritti. Le impostazioni di invio del gruppo (SMTP) qui non si vedono mai.
