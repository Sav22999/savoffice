---
title: Sicurezza e dispositivi
summary: Come SavMail cifra le tue caselle, il Vault di SavOffice che la apre, i dispositivi e cosa fare se il Vault viene eliminato o non si apre più.
category: account
order: 10
keywords: vault, PIN, sicurezza, cifratura, sbloccare, nuovo dispositivo, password di ripristino, dispositivi, bloccare, ricomincia da capo, password dimenticata
---

## Come sono conservate le tue caselle

Server, nomi utente, password e firme delle tue caselle sono cifrati con una chiave che non viene mai scritta in chiaro da nessuna parte. La apre solo il tuo Vault di SavOffice; ognuno dei dispositivi dove SavMail resta aperta ne tiene un pezzo in un cookie che gli script non possono leggere. Una copia del database, dei backup o dell’intero server non basta per leggerle. I messaggi non vengono mai conservati.

> [!note]
> Mentre usi SavMail il server deve usare la password per parlare con il tuo provider: vale per ogni webmail. Vedi [Privacy e dati](help:savmail/privacy).

## Il Vault di SavOffice

SavMail si apre solo con il **Vault di SavOffice**: senza, non si possono aggiungere indirizzi. È un unico Vault per tutto SavOffice, con lo stesso PIN e la stessa password di ripristino: quello dei file in [SavDrive](help:savdrive/vault), degli [album nel Vault di SavPhotos](help:savphotos/vault) e dei codici di [SavAuthenticator](help:savauthenticator/vault-pin).

La prima volta SavMail te lo chiede prima del primo indirizzo:

- **Non hai ancora un Vault**: lo crei lì, senza uscire da SavMail. Scegli un PIN di 6 o 8 cifre, ripetilo, conferma e premi **Crea il Vault**. Poi vedi, una sola volta, la **password di ripristino**: copiala o salvala come file, e tienila lontana dal dispositivo.
- **Hai già un Vault**: digita il suo PIN e premi **Collega il Vault** (se è ricordato, basta premere).

Il PIN non lascia mai il tuo browser.

> [!note]
> Un PIN è corto: chi possedesse l’intero database del server potrebbe provarli tutti. 8 cifre sono molto più sicure di 6.

### Se usavi SavMail prima del Vault

SavMail ti chiede di collegare il Vault appena la apri: le tue caselle restano tutte. Se è bloccata, scrivi per l’ultima volta la password di una casella o il vecchio codice di recupero. Dopo, la password di una casella e il codice di recupero non aprono più SavMail.

## Cambiare il PIN o la password di ripristino

In [[menu:Impostazioni > Sicurezza > PIN e password di ripristino]] premi **Cambia il PIN** o **Nuova password**. Valgono per il Vault in tutte le app.

## Sbloccare SavMail su un nuovo dispositivo

Su un browser dove non hai mai usato SavMail (o dopo averlo bloccato) compare **Apri il Vault**, la stessa finestra delle altre app.

1. Digita il **PIN del Vault**. Se lo hai dimenticato, **Ho dimenticato il PIN** chiede la password di ripristino del Vault.
2. Premi **Sblocca**.

Da quel momento SavMail resta aperta su quel dispositivo.

**Ricorda per 30 minuti in tutte le app** evita il PIN nel frattempo, anche in SavDrive, SavPhotos e SavAuthenticator: basta premere **Sblocca**. **Blocca questo dispositivo** annulla tutto ([come funziona](help:savdrive/vault)).

Per aprirlo senza scrivere il PIN, con l’impronta, il volto o una passkey, premi **Configura** in [[menu:Impostazioni > Sicurezza > Impronta, volto e passkey]] ([come funziona](help:savdrive/vault)). In SavOffice per Mac è **Apri con Touch ID**, che chiede di nuovo il PIN ogni 30 giorni. Il PIN resta sempre valido.

## I dispositivi

In [[menu:Impostazioni > Sicurezza]], sotto **Dispositivi dove SavMail è aperta**, c’è l’elenco dei browser che tengono la chiave, con l’ultima volta che sono stati usati. **Questo dispositivo** è quello che stai usando.

- **Rimuovi** su un altro dispositivo lo blocca: la prossima volta chiederà il PIN del Vault. Fallo se hai perso un telefono o usato un computer non tuo.
- **Tieni SavMail aperta su questo dispositivo**: spegnilo su un computer condiviso, così la chiave sparisce quando chiudi il browser.
- **Blocca questo dispositivo** (anche nel menu della tua immagine): questo browser dimentica la chiave.

> [!tip]
> Bloccare un dispositivo non ti fa uscire dall’account di SavOffice: chiude solo le caselle. Per uscire usa [[sign-out]].

## Se hai eliminato o ricreato il Vault

Il nuovo Vault non apre le caselle chiuse con quello vecchio.

- **SavMail è ancora aperta su un dispositivo**: aprila lì. Se ne accorge da sola e ti fa collegare il Vault di adesso: non perdi nulla.
- **SavMail è bloccata ovunque**: nessuno può più aprirla. Premi **Ricomincia da capo** e ricollega le caselle.

> [!warning]
> Prima di eliminare o ripristinare il Vault, controlla che SavMail sia aperta su almeno un dispositivo.

## Se niente apre più SavMail

Se non hai né il PIN né la password di ripristino del Vault, premi **Ricomincia da capo** nella pagina di sblocco (o in [[menu:Impostazioni > Sicurezza]]). SavMail dimentica tutte le caselle collegate, su ogni dispositivo, e le ricolleghi da capo. I tuoi messaggi restano presso i tuoi provider.

Per l’account di SavOffice e la sua password vedi [Il tuo account](help:savoffice/account) e [Privacy e sicurezza](help:savoffice/privacy-security).
