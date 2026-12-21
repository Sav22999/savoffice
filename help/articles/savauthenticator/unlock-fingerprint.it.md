---
title: Aprire il Vault con impronta, volto, Touch ID o passkey
summary: Aprire i codici senza digitare il PIN: una passkey nel browser, l’impronta o il volto nell’app per Android, Touch ID in SavOffice per Mac.
category: start
order: 30
keywords: impronta, impronta digitale, volto, touch id, face id, windows hello, passkey, biometria, senza pin, sbloccare, chiave di sicurezza, gestore di password, android, mac
---

Il PIN del Vault apre sempre i tuoi codici. Se non vuoi digitarlo ogni volta, puoi aprire il Vault con l’impronta, il volto, una passkey o Touch ID. Cosa puoi usare dipende da dove apri SavAuthenticator:

| Dove | Cosa apre il Vault | Dove vale |
|---|---|---|
| nel browser (computer, telefono, tablet) | una **passkey**: l’impronta o il volto del dispositivo (Touch ID, Face ID, Windows Hello), il tuo gestore di password o una chiave di sicurezza | in tutte le app che usano il Vault, su ogni dispositivo in cui la passkey arriva |
| nell’app per Android | l’**impronta o il volto** del telefono | solo in quell’app, su quel telefono |
| in SavOffice per Mac | **Touch ID** | nelle app di SavOffice su quel Mac |

Nessuno di questi prende il posto del PIN: il PIN resta valido ovunque.

## Attivarlo

1. Apri [[menu:Impostazioni > Sicurezza]].
2. Accanto a **Impronta, volto e passkey** premi **Configura**.
3. Digita il PIN del Vault (**Prima, il PIN del Vault.**) e premi **Continua**.
4. Poi, secondo dove sei:
   - nel browser premi **Aggiungi una passkey** e segui la finestra del dispositivo: leggi **Da ora anche questa passkey apre il Vault**;
   - nell’app per Android accendi **Apri con l’impronta o il volto**;
   - in SavOffice per Mac accendi **Apri con Touch ID**.
5. Premi [[done]].

Puoi partire anche dalla finestra **Apri il Vault**: se il dispositivo lo permette, sotto il PIN c’è **Apri senza digitare il PIN…**.

![Impronta, volto e passkey](img:savauthenticator/vault-keys "La finestra Impronta, volto e passkey nel browser, con una passkey e Aggiungi una passkey")

## Aprire il Vault

Quando SavAuthenticator deve aprire il Vault, il dispositivo ti chiede subito l’impronta, il volto o la passkey. Se la annulli, compare la finestra **Apri il Vault**: digita il PIN, oppure premi **Usa impronta, volto o passkey** per riprovare (nell’app per Android **Usa impronta o volto**, sul Mac **Usa Touch ID**).

Una passkey vale in SavDrive, SavPhotos, SavMail, SavDiary e nelle altre app che usano il Vault, e su ogni dispositivo in cui il tuo gestore di password la porta. Vedi anche [Il Vault](help:savdrive/vault).

## Touch ID in SavOffice per Mac

- Attivato una volta, vale per le app di SavOffice su quel Mac. In un’altra app la prima volta leggi **Touch ID: scrivi il PIN una volta in questa app, poi funziona anche qui.**
- Ogni 30 giorni ti viene chiesto di nuovo il PIN, una volta: **Touch ID: sono passati 30 giorni. Scrivi il PIN una volta e torna a funzionare.**
- Se cambi il PIN del Vault, Touch ID si spegne: digita il nuovo PIN e riattivalo ([Cambiare il PIN o la password di ripristino](help:savauthenticator/change-pin)).
- La chiave del Vault resta su quel Mac, cifrata con il suo portachiavi, e SavOffice la usa solo dopo Touch ID.

## Nell’app per Android

Vale solo in quell’app e su quel telefono: nelle altre app per Android si attiva di nuovo. Se aggiungi un’impronta o un volto al telefono, si spegne da solo e leggi **Le impronte o i volti di questo dispositivo sono cambiati: digita il PIN, poi attivala di nuovo.**

## Toglierlo

- Una passkey: in **Configura** premi **Rimuovi** accanto al suo nome. Leggi **Quella passkey non apre più il Vault**: da nessuna parte, in nessuna app.
- Nell’app per Android e sul Mac: in **Configura** spegni l’interruttore. Leggi **Qui il Vault si apre solo con il PIN**.

> [!warning]
> Chi ha l’impronta o il volto registrati su quel dispositivo, o ne conosce il codice di sblocco, potrebbe aprire lì il tuo Vault, e quindi i tuoi codici. Attivalo solo su dispositivi tuoi.

## Se non funziona

| Messaggio | Cosa fare |
|---|---|
| **Questo dispositivo o questo browser non può aprire il Vault con impronta, volto o passkey…** | in SavOffice per Windows e Linux, e su un Mac senza Touch ID, usa il PIN, oppure apri SavAuthenticator nel browser |
| **Questa passkey non può aprire il Vault: il browser o il gestore di password non lo supporta (estensione PRF)…** | prova un browser aggiornato o un altro posto in cui salvare la passkey |
| **Questo dispositivo ha già una passkey del Vault.** | c’è già: usala |
| **Ci sono già 20 passkey: prima rimuovine una.** | rimuovi una passkey che non usi più |
| **Non ha funzionato: usa il PIN, o riprova.** | digita il PIN, o riprova con **Usa impronta, volto o passkey** |
