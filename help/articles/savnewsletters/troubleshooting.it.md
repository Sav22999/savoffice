---
title: Problemi e domande
summary: Cosa fare quando una newsletter non parte, non si può modificare, gli iscritti non arrivano, un’importazione non va o compare un errore.
category: problems
order: 10
keywords: problemi, errore, newsletter non parte, smtp, indirizzo di uscita, spam, non si modifica, iscritti, conferma, importazione csv, ruolo, gruppo sospeso
---

## La newsletter non parte

- **Prima configura l’indirizzo di uscita del gruppo.** Senza indirizzo di uscita non si manda niente: un amministratore lo
  imposta nella scheda [[settings]] ([Configurare l'indirizzo di uscita](help:savnewsletters/outgoing-address)).
- **Il server SMTP ha rifiutato il messaggio: controlla le impostazioni.** Ricontrolla server, porta, sicurezza, utente e
  password, poi prova con **Verifica funzionamento**.
- **Aspetta l’approvazione**: nessuna newsletter parte prima che un editore l’abbia approvata. Se l’orario passa senza
  approvazione, torna all’autore come **Orario mancato** ([Proporre, approvare e programmare](help:savnewsletters/approval-and-scheduling)).
- **Parte un po’ alla volta**: le email escono secondo il limite di email all’ora del gruppo; con tanti iscritti l’invio
  richiede tempo ([Invio e numeri](help:savnewsletters/sending-and-statistics)).

## Le email finiscono nello spam o non arrivano

- Manda prima un’email di prova a te stesso e guarda anche nello spam ([Anteprima e email di prova](help:savnewsletters/preview-and-test)).
- Usa un mittente del tuo dominio, con il server SMTP di quel dominio: è più facile che le email vengano accettate.
- Nei numeri della newsletter vedi quante email sono partite e quante sono fallite: un indirizzo rifiutato per sempre
  conta come fallito, gli altri proseguono.

## Non riesco a proporre o a modificare una newsletter

| Messaggio | Cosa fare |
|---|---|
| **Prima scrivi l’oggetto.** / **La newsletter è vuota.** | per proporla servono un oggetto e almeno un blocco |
| **Nel suo stato attuale non si può modificare.** | mentre aspetta l’approvazione o è programmata non si cambia: premi **Ritira la proposta** o **Torna bozza** |
| **Qualcun altro ha salvato nel frattempo: ricarica.** | un altro membro l’ha cambiata: ricarica la pagina e rifai la modifica |
| **La newsletter è troppo lunga.** | togli qualche blocco, o dividila in due newsletter |
| **Scegli una data e un orario alla mezz’ora.** / **Quell’orario è già passato…** | gli orari vanno di mezz’ora in mezz’ora, nel futuro |
| **Il tuo ruolo non lo consente.** | chiedi a un amministratore un ruolo più alto ([Membri e ruoli](help:savnewsletters/members-and-roles)) |

## Le immagini non si caricano

**Questo file non è un’immagine utilizzabile (JPEG, PNG, GIF o WebP).** o **L’immagine è troppo grande (max 1,5 MB).**:
usa un’immagine in uno di questi formati, più leggera ([I blocchi della newsletter](help:savnewsletters/blocks)).

## Gli iscritti non arrivano

- Chi si iscrive deve **confermare** con l’email che riceve: fino ad allora è **Da confermare**. Le iscrizioni non
  confermate entro 7 giorni si cancellano da sole ([Gli iscritti](help:savnewsletters/subscribers)).
- *Le iscrizioni a questa newsletter non sono ancora aperte*: la pagina di iscrizione dice così finché il gruppo non ha un indirizzo di uscita.
- Controlla il link della pagina o il codice del widget: se hai cambiato l’**Indirizzo delle pagine**, i link vecchi non
  funzionano più ([Pagina di iscrizione e widget](help:savnewsletters/subscription-page-and-widget)).

## L’importazione CSV non va

| Messaggio | Cosa fare |
|---|---|
| **Scegli un file CSV con almeno un indirizzo.** | il file è vuoto, o non ha celle con la chiocciola |
| **Il file è troppo grande: importa al massimo 5.000 indirizzi alla volta.** | dividi il file |
| **Conferma che queste persone hanno accettato di ricevere la newsletter.** | spunta la casella del consenso |

Chi si era disiscritto non viene riaggiunto, e gli indirizzi non validi vengono saltati. Vedi
[Importare ed esportare](help:savnewsletters/import-export).

## Un file .savnew non si apre

**Questo non è un file .savnew, oppure è danneggiato.**: scaricalo di nuovo da SavNewsletters. Per aprirlo serve un
gruppo in cui puoi scrivere newsletter.

## Il gruppo

| Messaggio | Cosa significa |
|---|---|
| **Questo gruppo è sospeso.** | gli amministratori della piattaforma l’hanno sospeso: non si cambia né si manda niente ([Creare e gestire un gruppo](help:savnewsletters/create-group)) |
| **Questo indirizzo è già usato da un altro gruppo.** | scegli un altro indirizzo delle pagine |
| **Il proprietario non può uscire: prima cedi il gruppo.** | passa il gruppo a un altro membro, poi esci |
| **Il gruppo ha già 100 template.** | elimina i template che non usi ([I template](help:savnewsletters/templates)) |

## Altri messaggi

| Messaggio | Cosa fare |
|---|---|
| **Nessuna connessione. Controlla la rete e riprova.** | controlla la rete |
| **La sessione è cambiata: ricarica la pagina.** | ricarica la pagina |
| **Accedi di nuovo.** | entra di nuovo con il tuo account |
| **Il tuo spazio di SavOffice è pieno…** | libera spazio in SavDrive: è uno solo per tutte le app |

Non hai trovato la risposta? Vedi [Stato e assistenza](help:status-and-support).
