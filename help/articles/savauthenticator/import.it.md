---
title: Importare da un’altra app
summary: Portare in SavAuthenticator i codici di Google Authenticator, Aegis, 2FAS, Bitwarden, andOTP, Ente, Proton o un elenco di link otpauth://, tutti insieme.
category: files
order: 10
keywords: importare, trasferire, migrare, cambiare app, google authenticator, trasferisci account, aegis, 2fas, bitwarden, andotp, ente, proton, otpauth, export, json, file
---

Puoi portare qui tutti i codici dell’app che usi ora in una volta sola. Il file o il testo dell’altra app viene letto nel tuo browser, e ogni codice viene cifrato con il tuo Vault prima di uscirne.

Premi [[new]] › [[import-app]] (c’è anche in [[menu:Impostazioni > Backup]]). Nella finestra puoi:

- **trascinare** il file esportato nello spazio **Trascina qui il file (anche un PDF), o un’immagine del codice QR**, oppure premerlo per sceglierlo;
- **incollare** dei link `otpauth://` in **Oppure incolla dei link otpauth://** e premere **Leggi**;
- **incollare un’immagine** (per esempio uno screenshot di un codice QR) con [[key:Mod+V]] mentre la finestra è aperta.

**Da quali app**, in fondo alla finestra, ricorda dove ogni app tiene la sua esportazione. Puoi anche rilasciare il file o l’immagine direttamente sulla pagina dei codici, senza aprire la finestra.

![Importa da un’altra app](img:savauthenticator/import-dialog "La finestra Importa da un’altra app, con lo spazio per il file, i link da incollare e Da quali app aperto")

## Google Authenticator

Google Authenticator esporta i codici come uno o più codici QR.

1. In Google Authenticator: **Menu › Trasferisci account › Esporta**, e scegli gli account.
2. In SavAuthenticator, su un altro dispositivo (per esempio il computer): [[new]] › [[scan-qr-code]].
3. Inquadra i codici QR uno dopo l’altro: la finestra dice **2 di 3 letti: mostra il prossimo codice QR.** Quando li ha letti tutti, compare l’elenco dei codici trovati.

Se il telefono ti permette di fare screenshot dei codici QR, puoi anche sceglierli tutti insieme con [[from-picture]].

## Aegis

In Aegis: **Impostazioni › Importa ed esporta › Esporta**, senza cifratura (JSON). Poi trascina il file nella finestra. Preferiti e note di Aegis vengono con i codici.

## 2FAS

In 2FAS: **Impostazioni › Backup 2FAS › Esporta su file**, senza password. Poi trascina il file `.2fas` nella finestra.

## Bitwarden

In Bitwarden: **Strumenti › Esporta cassaforte**, come `.json` (non cifrato). SavAuthenticator prende solo gli accessi che hanno un codice di verifica, con il loro nome e nome utente.

## andOTP, Ente, Proton e le altre

Un file JSON o di testo con link `otpauth://`, uno per riga. Quasi tutte le app di autenticazione sanno esportare così. Se l’app ti dà solo il testo, incollalo nella finestra.

## Un backup di SavAuthenticator

Un [backup cifrato](help:savauthenticator/backup) (`savauthenticator-….json`) si importa nello stesso modo: SavAuthenticator chiede la password scelta quando l’hai creato.

## I codici trovati

Quando i codici sono più di uno si apre **Codici trovati**:

![Codici trovati](img:savauthenticator/import-review "Codici trovati: l’elenco con le caselle, un codice già presente e, per un PDF, l’avviso in cima")

- ogni codice ha la sua casella, già spuntata;
- quelli che hai già (con la stessa chiave) hanno **già presente** e non sono spuntati: non vengono aggiunti due volte;
- sopra l’elenco leggi quanti ne hai scelti, per esempio **12 di 14 scelti · 1 non leggibili**.

Togli la spunta a quelli che non vuoi e premi **Aggiungi i codici scelti**: leggi **12 codici aggiunti.** Se ne viene trovato uno solo, nuovo, si apre direttamente **Un nuovo codice** per controllarne il nome.

## Se un file non entra

| Messaggio | Cosa fare |
|---|---|
| **Questo backup è cifrato** | solo l’app che l’ha creato può aprirlo: esporta di nuovo i codici da lì senza password (come file in chiaro), importa qui quel file, poi eliminalo |
| **Nessun codice trovato.** | il file non contiene codici che SavAuthenticator riconosce: esporta come elenco di link `otpauth://` |
| **I codici trovati non si possono usare qui (un tipo sconosciuto, o MD5).** | quei codici usano un tipo o un algoritmo che SavAuthenticator non conosce |
| **Questo file è troppo grande per un elenco di codici.** | un elenco di codici sta sotto i 5 MB (un PDF sotto i 30 MB): controlla di aver scelto il file giusto |

## Dopo l’importazione

1. Prova qualche codice su un sito: deve essere accettato.
2. Elimina il file esportato in chiaro dal dispositivo, e svuota il cestino del computer: chi lo apre può generare tutti i tuoi codici.
3. Solo dopo, se vuoi, togli i codici dalla vecchia app.

Vedi anche [Importare da un PDF](help:savauthenticator/import-pdf) e [Passare a un nuovo telefono o a un’altra app](help:savauthenticator/new-phone).
