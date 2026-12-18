---
title: Backup
summary: La sezione Backup dell’amministrazione: i backup cifrati di ogni notte, un backup adesso, verificarli, ripristinare un database o i file; la manutenzione è in Impostazioni.
category: features
order: 20
keywords: backup, copia di sicurezza, ripristino, ripristinare, restore, verifica, manutenzione, database, file, incrementale, copia completa, cron
---

La sezione **Backup** dell’[amministrazione](/admin/) mostra i backup di tutti i database e di tutti i file di SavOffice. La aprono gli amministratori (gli account in `master_emails` di SavDrive) e funziona anche quando SavOffice è in manutenzione: così un ripristino si può sempre fare.

> [!note]
> Ogni backup è cifrato con la chiave dei backup (`backup_password`). Senza quella chiave non si può né verificare né ripristinare: tienine una copia fuori dal server.

## Come si fanno

Ogni notte, all’orario delle impostazioni, parte un backup da solo:

- **i database**: tutti, ogni giorno; si tengono gli ultimi (di solito 7);
- **i file**: una **copia completa** ogni tot giorni e, negli altri giorni, una **incrementale** con solo i file nuovi o cambiati. Si tengono le ultime copie complete con le loro incrementali.

Appena un backup è completo viene verificato da solo.

In alto quattro numeri dicono quando sono stati salvati l’ultima volta **Database** e **File**, quando parte il **Prossimo backup** e quanto occupa lo **Spazio dei backup**, con lo spazio libero sul disco.

## Un backup adesso

1. Premi **Fai un backup adesso**.
2. Spunta **con una copia completa dei file** se vuoi una copia completa invece di una incrementale; il testo sotto il pulsante spiega cosa verrà salvato.
3. Puoi chiudere la pagina: il backup continua da solo sul server.

Mentre lavora, la scheda **Backup in corso** mostra a che punto è e quanto manca, con [[pause]] e **Interrompi**. Un backup in pausa resta fermo finché non premi **Riprendi**; all’ora del backup successivo viene scartato e ne parte uno nuovo. **Interrompi** elimina ciò che non ha finito: ciò che ha salvato per intero resta e si può usare.

## L’elenco dei backup

I backup sono raggruppati per data. In testa a ogni data ci sono l’ora di inizio e di fine, cosa contiene e come sono andate le verifiche (**tutti verificati**, **da verificare**, **1 danneggiato**…), più l’etichetta **copia completa** o **incrementale**.

Aperta una data, ogni database e i file hanno:

- [[icon:file-search|Verifica]]: legge il backup fino in fondo per vedere che si può ripristinare;
- [[icon:rotate-ccw|Ripristina]] (o **Ripristina i file**).

Un backup interrotto resta nell’elenco con l’etichetta **interrotto**, **scartato** o **abbandonato**: le parti salvate per intero si possono usare, le altre sono in grigio.

## Verificare

**Verifica** non ripristina e non cambia nulla: SavOffice resta aperto. Apre il backup con la chiave, controlla che il file sia ancora quello scritto (la sua impronta SHA-256) e lo legge fino in fondo: per un database l’SQL deve arrivare all’ultima riga, per i file l’archivio deve contenere ogni file del suo elenco. **Verificali tutti** fa lo stesso con ogni backup della lista.

Un backup grande richiede qualche minuto. Chiudendo la pagina la verifica si mette in pausa, riaprendola riprende. Il risultato resta accanto al backup.

## Ripristinare

> [!warning]
> Un ripristino riporta i dati com’erano quel giorno: ciò che è cambiato dopo va perso. Durante il ripristino SavOffice è in manutenzione e si riapre da solo alla fine.

**Un database**

1. Apri la data e premi [[icon:rotate-ccw|Ripristina]] accanto al database.
2. Lascia spuntato **Prima fai un backup del database com’è adesso (consigliato)**: è la strada per tornare indietro.
3. Spunta **Ho capito** e premi **Ripristina**.

Se il database contiene gli account, alla fine potresti dover accedere di nuovo: il ripristino va avanti comunque.

**I file**

1. Premi **Ripristina i file** sulla data che vuoi: verranno letti la sua copia completa e le incrementali successive.
2. Scegli **Solo quelli mancanti o diversi (consigliato)**, oppure **Tutti** per riscriverli tutti.
3. Spunta **Ho capito** e premi **Ripristina**.

I file che ci sono adesso ma allora non c’erano restano dove sono. Tieni aperta la pagina: il lavoro va avanti finché è aperta. Se c’è un backup in corso, il ripristino chiede di interromperlo.

## Manutenzione

La manutenzione del sito si attiva, si cambia e si toglie in [Impostazioni › Manutenzione](help:admin/settings). Quando è attiva, in cima a questa pagina un avviso dice fino a quando e porta lì. Un ripristino la attiva da solo e la toglie alla fine.

## Impostazioni e cronologia

**Impostazioni** mostra l’orario dei backup, la velocità massima, quanti database e copie dei file si tengono e la cartella: si cambiano in `cron/credentials.php`. Le copie stanno sullo stesso server: scaricale regolarmente altrove.

**Cronologia** elenca backup, verifiche, ripristini e manutenzioni, con chi li ha fatti o se sono partiti da soli.
