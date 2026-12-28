---
title: Privacy e sicurezza
summary: Niente pubblicità né tracciamento, server nell’Unione europea, password mai in chiaro, e cosa resta sul tuo dispositivo.
category: account
order: 50
keywords: privacy, sicurezza, gdpr, cookie, tracciamento, pubblicità, dati, europa, password, informativa
---

In SavOffice i tuoi dati restano tuoi. Non è uno slogan: sono regole scritte nel codice, che chiunque può controllare su [GitHub](https://github.com/Sav22999/savoffice).

## Le regole

- **Niente pubblicità**: nessun banner, nessuna profilazione.
- **Niente tracciamento**: nessuna statistica di terzi; solo un cookie tecnico per tenerti dentro, valido solo per le app di SavOffice.
- **Server nell’UE**: tutto è ospitato nell’Unione europea, sotto il GDPR.
- **Password mai in chiaro**: salviamo solo una loro impronta; oppure accedi con [SavAccount](help:savoffice/savaccount).
- **Scarica o cancella**: dalle impostazioni [scarichi i tuoi dati](help:savoffice/download-data) o [elimini l’account](help:savoffice/delete-account), quando vuoi.
- **Rispondi senza account**: a chi risponde a un sondaggio o a un modulo non chiediamo di registrarsi.

## Il tuo account

- Puoi attivare la [verifica in due passaggi](help:savoffice/two-step): chi scopre la tua password non entra senza la tua passkey o un codice.
- Se aggiungi una chiave per [cercare immagini e video sul web](help:savoffice/web-search-key), è salvata cifrata: la usano solo le tue ricerche e non viene più mostrata per intero.
- Un indirizzo che ha già un account non viene mai unito a un altro accesso in silenzio: serve la password, l’altro modo di entrare o un codice via email.
- Troppi tentativi sbagliati bloccano l’accesso per qualche minuto.
- La prima conferma di un indirizzo chiude le sessioni aperte prima.
- L’accesso dura 30 giorni per dispositivo; [[sign-out]] lo chiude su quel dispositivo, in tutte le app.

## Sul tuo dispositivo

Per funzionare [senza connessione](help:savoffice/offline) le app tengono nel browser una copia di quello che hai visto e le modifiche non ancora inviate. Quando esci dall’account, tutto questo viene cancellato.

- SavMail non salva mai la posta sui dispositivi, e le password delle caselle restano cifrate.
- SavDocuments, SavSpreadsheets, SavPresentations e SavBooks tengono le loro copie per lavorare offline.
- SavAuthenticator tiene i codici della verifica in due passaggi solo cifrati, sul dispositivo come sul server: si aprono nel browser con il PIN del Vault di SavDrive ([Privacy e sicurezza in SavAuthenticator](help:savauthenticator/privacy)).
- SavDiary cifra ogni pagina e ogni foto nel browser con il PIN del Vault: sul dispositivo e sul server restano solo blocchi che nessuno può leggere ([Privacy e sicurezza in SavDiary](help:savdiary/privacy)).
- SavChats cifra end-to-end nel browser ogni messaggio e ogni file, e tiene contatti e chat nel Vault: il server passa solo blocchi che non può leggere, e nessuno ti trova dal numero di telefono ([Privacy e sicurezza, spiegate](help:savchats/security)).

> [!tip]
> Su un computer condiviso, ricordati di premere [[sign-out]] quando hai finito.

Ogni app ha la sua **informativa sulla privacy** e i suoi **termini**, linkati nella pagina di accesso.
