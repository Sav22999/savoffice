---
title: Il tuo spazio
summary: Uno spazio solo per tutta SavOffice: dove vedi quanto ne usi, come liberarne e come controllare che i file siano integri.
category: account
order: 10
keywords: spazio, quota, memoria, pieno, quasi pieno, liberare spazio, cestino, quanto occupa, GB, MB, verifica i file, file danneggiati
---

Ogni persona ha **un solo spazio per tutta SavOffice**: i file di SavDrive (anche quelli nel cestino) e ciò che conservi
in ogni altra app, documenti, presentazioni, immagini… All’inizio sono 500 MB, se gli amministratori non hanno scelto
un’altra misura.

## Dove lo vedi

- **Nel menu laterale**, sotto i posti: la barra **Spazio** con *X su Y usati* e, sotto, quanto occupa ogni app, dalla
  più grande. Sui telefoni la barra è in cima alla pagina.
- **In [[menu:Impostazioni > Spazio]]**: la stessa barra, con il cestino e la verifica dei file.
- **Nei dettagli di Il mio drive** ([[details]]): la riga **Spazio**.

![Lo spazio nel menu laterale](shot:savdrive/d1.jpg "Sotto i posti, la barra dello spazio e quanto occupa ogni app")

SavPhotos, SavPdfs, SavConverter e SavCompresser tengono i loro file in SavDrive, nella loro cartella di Il mio drive: compaiono rientrati sotto
SavDrive e sono **già contati** lì.

Se il tuo account non ha limiti, vedi solo *X usati · illimitato*.

### Quando sta per finire

La barra diventa gialla quando ne resta poco (il 5%, o meno di 50 MB) e compare *Il tuo spazio è quasi pieno.* Quando è
rossa lo spazio è finito: *Il tuo spazio è pieno: liberane un po’ (qui o nelle altre app di SavOffice) per salvare
altro.* Un file che non ci sta si ferma con **Spazio insufficiente: restano …**.

## Liberare spazio

1. Cerca i file più grandi: in [[sort]] scegli **Dimensione** ([Schede o elenco, e l’ordine dei file](help:savdrive/view-sort)).
2. Elimina quello che non ti serve con [[to-trash]].
3. Apri il **Cestino** e premi [[empty-trash]]: svuotare il cestino restituisce subito lo spazio. Finché un file è nel
   cestino, conta ancora ([Il cestino](help:savdrive/trash)).
4. Guarda anche le altre app che occupano molto (l’elenco sotto la barra): ciò che elimini lì libera lo stesso spazio.

> [!note]
> Quello che aggiungi in una cartella che qualcuno condivide con te appartiene a chi la possiede e conta nel **suo**
> spazio, non nel tuo. Il **Vault** usa il tuo spazio, ma può contenerne solo una parte
> ([Il Vault: file che solo tu puoi aprire](help:savdrive/vault)).

Ti serve di più? Chiedi a un amministratore: può dare più spazio al tuo account.

## Verificare i file

In [[menu:Impostazioni > Spazio > Verifica i file]] SavDrive controlla ogni file del tuo drive, anche quelli nel
cestino, e ti dice quali mancano o sono danneggiati sul server. Non viene modificato né eliminato nulla.

1. Premi **Verifica**.
2. Scegli **Come**:
   - **Rapida**: ogni file è presente, ha la sua dimensione e inizia come un file del suo tipo. Pochi secondi o qualche
     minuto.
   - **Approfondita**: legge anche ogni file per intero e ne confronta l’impronta con quella dell’ultima verifica
     approfondita. La prima volta prende solo le impronte; con molti file richiede tempo: tieni aperta la pagina.
3. Premi **Avvia la verifica**: vedi quanti file ha controllato e quanto manca.
4. Alla fine compare **Nessun problema trovato**, oppure l’elenco dei file con problemi.

Per ogni file con un problema puoi premere **Sostituisci con una copia da questo dispositivo** (il file mantiene nome,
cartella, link e persone) oppure spostarlo nel cestino. Sotto la riga delle impostazioni resta scritto quando hai
verificato l’ultima volta e cosa è venuto fuori.

## Buono a sapersi

- I file nascosti che il Finder del Mac scrive su SavDrive (`.DS_Store`, `._nome`) non contano nel tuo spazio
  ([SavDrive nel Finder, in Esplora file e su Linux](help:savdrive/webdav)).
- Una copia ([[duplicate]]) occupa spazio quanto l’originale.
