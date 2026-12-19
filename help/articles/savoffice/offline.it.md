---
title: Usare le app senza connessione
summary: Cosa fa ogni app di SavOffice offline: chi modifica tutto, chi tiene le modifiche finché torna la rete e chi mostra in sola lettura l’ultima visita.
category: devices
order: 30
keywords: offline, senza connessione, senza internet, sincronizzazione, aereo, rete, modifiche in attesa
---

Le app di SavOffice ricordano quello che hai visto l’ultima volta e si aprono anche senza connessione, nel browser e ancora meglio [installate](help:savoffice/install-app). Quanto puoi fare dipende dall’app.

## Cosa fa ogni app

| Senza connessione | App |
|---|---|
| **Si crea e si modifica tutto** | SavDocuments, SavSpreadsheets, SavPresentations, SavBooks |
| **Le modifiche aspettano la rete** | SavCalendar, SavTasks, SavNotebooks, SavDiagrams, SavWhiteboard, SavScores, SavSplits |
| **Si legge quello già aperto** | SavDrive, SavPhotos, SavPdfs, SavContacts, SavForms, SavSchedules, SavNewsletters, SavReads, SavPodcasts, SavDiary, SavTrackers, SavInvites, SavClasses, SavChats |
| **I codici funzionano, le modifiche aspettano la rete** | SavAuthenticator: i codici di verifica si generano sul dispositivo anche offline; si aggiungono e si modificano solo con la rete |
| **Si converte e si comprime nel browser** | SavConverter e SavCompresser: i file si convertono e si comprimono anche offline, una volta scaricati i motori di video, audio e OCR; SavDrive aspetta la rete |
| **Solo online** | SavMail: la posta non viene mai salvata sui dispositivi |

## Il messaggio in basso

Quando la rete manca, in basso compare:

- **Sei offline: vedi i dati dell’ultima visita, in sola lettura.**, oppure
- **Sei offline: vedi i dati dell’ultima visita, e le modifiche partiranno al ritorno della rete.**

Quando la rete torna compare **Di nuovo online.** con [[refresh]], che ricarica quello che è cambiato nel frattempo. Le modifiche in attesa partono da sole. Gli editor (documenti, fogli, presentazioni, libri) hanno messaggi loro.

![Il messaggio offline](img:savoffice/offline-note "Il messaggio Sei offline in fondo alla pagina")

## Perché funzioni

- Apri l’app almeno una volta con la connessione: vedrai offline quello che avevi aperto.
- Non uscire dall’account prima di andare offline: quando esci, le copie per l’uso offline e le modifiche non ancora inviate vengono cancellate.
- Una pagina chiusa o ricaricata offline non perde niente: le modifiche restano nel browser e partono alla prossima apertura.

> [!tip]
> [SavOffice per il computer](help:savoffice/desktop-app) installa le app con tutti i loro file sul computer: si aprono offline anche se non le hai aperte di recente.
