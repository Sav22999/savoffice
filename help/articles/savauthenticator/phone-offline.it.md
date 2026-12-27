---
title: SavAuthenticator sul telefono, installata e offline
summary: Cosa cambia su un telefono o un tablet, come installare l’app, l’app per Android e SavOffice per il computer, e perché i codici funzionano anche senza connessione.
category: devices
order: 10
keywords: telefono, smartphone, tablet, iphone, android, app per android, savoffice per mac, windows, linux, installare, app, pwa, offline, senza connessione, senza internet, aereo, estero, barra in basso
---

SavAuthenticator funziona nel browser di un telefono o di un tablet, con lo stesso account e gli stessi codici del computer.

![SavAuthenticator sul telefono](img:savauthenticator/phone "SavAuthenticator su un telefono, con le schede dei codici e la barra in basso")

## Sul telefono o sul tablet

- Le sezioni **Codici**, **Preferiti** e **Cestino** sono nella barra in basso.
- [[new]] è il pulsante tondo in basso a destra; [[lock-vault]] è nel menu della tua immagine, in alto a destra.
- Il menu di [[new]] e quello [[more]] di un codice si aprono dal basso; anche una pressione prolungata sulla scheda apre il suo menu, dove il telefono lo permette.
- Un tocco sulla scheda copia il codice: poi tieni premuto nel campo del sito e scegli Incolla.
- [[scan-qr-code]] usa la fotocamera posteriore. Se il codice QR è sullo schermo del telefono stesso, fai uno screenshot e usa [[from-picture]].

## Installare l’app

Puoi installare SavAuthenticator dal browser: si apre nella sua finestra, come un’app ([Installare un’app sul telefono o sul computer](help:savoffice/install-app)). Sul computer c’è anche [SavOffice per il computer](help:savoffice/desktop-app).

Una pressione prolungata sull’icona (o il clic destro) porta dritto a **Codici** o **Preferiti**, le scorciatoie dell’app.

## L’app per Android e SavOffice per il computer

- **Nell’app per Android** SavAuthenticator funziona come nel browser, con lo stesso account e gli stessi codici. La prima volta che inquadri un codice QR, Android chiede di consentire la fotocamera. L’impronta o il volto possono aprire il Vault al posto del PIN.
- **In SavOffice per Mac** il Vault si può aprire con Touch ID. **In SavOffice per Windows e Linux** le passkey non funzionano: apri il Vault con il PIN.

Vedi [Aprire il Vault con impronta, volto, Touch ID o passkey](help:savauthenticator/unlock-fingerprint).

## Senza connessione

I codici vengono generati sul dispositivo: in aereo o all’estero continuano a funzionare.

- La prima volta serve la connessione: per accedere e per aprire il Vault su quel dispositivo. Senza, la pagina dice **Il Vault non è mai stato aperto su questo dispositivo: la prima volta serve la connessione. Dopo, i codici funzionano anche offline.**
- Dopo, SavAuthenticator si apre anche offline: digiti il PIN e vedi i codici della tua ultima visita.
- Offline i codici non si possono aggiungere né modificare: in cima leggi **Nessuna connessione: i codici funzionano, ma non si possono modificare finché non torna.**
- L’ultima differenza tra l’orologio del dispositivo e quello del server viene ricordata, e corretta anche offline.
- Un codice aggiunto su un altro dispositivo compare qui quando torna la connessione: tornando sulla pagina, i codici vengono riletti ([Gli stessi codici su ogni dispositivo](help:savauthenticator/sync-devices)).

Non uscire dall’account prima di andare offline: dopo, per rientrare serve la connessione. Vedi anche [Usare le app senza connessione](help:savoffice/offline).
