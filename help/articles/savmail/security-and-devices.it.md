---
title: Sicurezza e dispositivi
summary: Come SavMail cifra le tue caselle, come la sblocchi su un nuovo dispositivo, il codice di recupero, i dispositivi e cosa fare se nessuna password la apre più.
category: account
order: 10
keywords: sicurezza, cifratura, sbloccare, nuovo dispositivo, codice di recupero, dispositivi, bloccare, ricomincia da capo, password dimenticata
---

## Come sono conservate le tue caselle

Server, nomi utente, password e firme delle tue caselle sono cifrati con una chiave che non viene mai scritta in chiaro da nessuna parte. Ognuno dei tuoi dispositivi ne tiene un pezzo in un cookie che gli script non possono leggere. Una copia del database, dei backup o dell’intero server non basta per leggerle. I messaggi non vengono mai conservati.

> [!note]
> Mentre usi SavMail il server deve usare la password per parlare con il tuo provider: vale per ogni webmail. Vedi [Privacy e dati](help:savmail/privacy).

## Sbloccare SavMail su un nuovo dispositivo

Su un browser dove non hai mai usato SavMail (o dopo averlo bloccato) compare **Sblocca SavMail su questo dispositivo**.

![Sbloccare SavMail](img:savmail/unlock "La pagina Sblocca SavMail su questo dispositivo")

1. In **Password di una casella** scrivi la password di una qualsiasi delle tue caselle, quella che usi in SavMail (per Gmail, Yahoo e iCloud: la password per le app). Puoi scrivere anche il tuo codice di recupero.
2. Lascia acceso **Ricorda questo dispositivo** se il dispositivo è tuo; spegnilo su un computer condiviso, così la chiave sparisce quando chiudi il browser.
3. Premi **Sblocca**.

## Il codice di recupero

Il codice di recupero apre SavMail su un nuovo dispositivo anche quando nessuna password funziona: utile se hai solo indirizzi Outlook (che non hanno una password in SavMail) o se cambi le password delle tue caselle.

1. Apri [[menu:Impostazioni > Sicurezza]].
2. Accanto a **Codice di recupero** premi **Crea un codice**.
3. Scrivilo o conservalo in un gestore di password ([[copy]] lo copia). Viene mostrato solo ora: SavMail non lo conserva.
4. Premi **L’ho salvato**.

**Un nuovo codice** ne crea un altro (quello vecchio smette di funzionare); **Rimuovi** lo cancella.

## I dispositivi

In [[menu:Impostazioni > Sicurezza]], sotto **Dispositivi dove SavMail è aperta**, c’è l’elenco dei browser che tengono la chiave, con l’ultima volta che sono stati usati. **Questo dispositivo** è quello che stai usando.

- **Rimuovi** su un altro dispositivo lo blocca: la prossima volta chiederà una password. Fallo se hai perso un telefono o usato un computer non tuo.
- **Blocca questo dispositivo** (anche nel menu della tua immagine): questo browser dimentica la chiave.

> [!tip]
> Bloccare un dispositivo non ti fa uscire dall’account di SavOffice: chiude solo le caselle. Per uscire usa [[sign-out]].

## Se nessuna password apre più SavMail

Se nessuna password delle tue caselle viene accettata (per esempio le hai cambiate tutte presso i provider) e non hai un codice di recupero, premi **Ricomincia da capo** nella pagina di sblocco (o in [[menu:Impostazioni > Sicurezza]]). SavMail dimentica tutte le caselle collegate, su ogni dispositivo, e le ricolleghi da capo. I tuoi messaggi restano presso i tuoi provider.

Per l’account di SavOffice e la sua password vedi [Il tuo account](help:savoffice/account) e [Privacy e sicurezza](help:savoffice/privacy-security).
