---
title: Gli strumenti PDF
summary: Unire, dividere, comprimere, ruotare, togliere ed estrarre pagine, numeri di pagina, filigrana, password, scansione e altro.
category: features
order: 50
keywords: strumenti, unire pdf, dividere pdf, comprimere pdf, ridurre dimensione, filigrana, numeri di pagina, scansione, ritagliare, riparare, appiattire, proteggere pdf, password, rimuovi password, togliere password, cifratura, permessi
---

Gli strumenti lavorano su un tuo PDF o su uno del dispositivo, tutto in questo browser. Quello che creano è un **nuovo PDF**, che si apre in SavPdfs e va in SavDrive: l’originale resta com’è.

![Tutti gli strumenti](img:savpdfs/tools "La finestra Tutti gli strumenti, con ogni strumento")

## Dove sono

- Nella home, in **I miei PDF**: il riquadro **Strumenti** con i più usati, e **Tutti gli strumenti**, che apre ogni strumento, con quello che fa, in una finestra sopra la home: premine uno per avviarlo.
- Con un PDF aperto: [[more]] → **Strumenti…**. Ogni strumento lavora sul PDF aperto.
- Con [[key:Mod+J]], cercando il nome dello strumento.

## Usare uno strumento

1. Premi lo strumento.
2. Scegli il PDF tra i tuoi, oppure premi **Dal dispositivo**. Per **Unisci PDF** spunta i PDF nell’ordine in cui li vuoi.
3. Premi **Continua**.
4. Scegli le opzioni dello strumento e confermalo.
5. Il nuovo PDF si apre, di solito con il nome dell’originale e una parola in più, per esempio «Contratto (compresso)».

> [!tip]
> Dove si chiedono le pagine, scrivile così: `1-3, 5, 8-` (dalla 1 alla 3, la 5, dalla 8 alla fine).

## Pagine

- **Unisci PDF**: più PDF in uno, nell’ordine che scegli (almeno due).
- **Dividi PDF**: **Un file per ogni pagina** oppure **Le pagine che scelgo** (un file per ogni gruppo). I file arrivano in un unico file ZIP da scaricare.
- **Ruota PDF**: **Un quarto a destra**, **Capovolte** o **Un quarto a sinistra**, su **Tutte le pagine** o su quelle che scegli.
- **Rimuovi pagine**: scrivi le **Pagine da togliere**. Almeno una pagina deve restare.
- **Estrai pagine**: scrivi le **Pagine da tenere**: diventano un nuovo PDF.
- **Organizza pagine**, **Modifica PDF**, **Firma PDF**: aprono il PDF nella modifica (vedi [Organizzare le pagine](help:savpdfs/organise-pages), [Modificare un PDF](help:savpdfs/edit-mode), [Firmare un PDF](help:savpdfs/sign)).

## Dimensione e aspetto

- **Comprimi PDF**: scegli **Quanto**:
  - **Poco**: il file riscritto, il testo resta com’è;
  - **Medio**: le pagine come immagini (buona qualità);
  - **Molto**: le pagine come immagini (qualità più bassa).
  
  Alla fine vedi quanto è diminuito (per esempio **Da 8,2 MB a 2,1 MB (74% in meno)**) e scegli [[download]] o **Apri in SavPdfs**. Con **Medio** e **Molto** il testo non si può più selezionare né cercare: vanno bene per scansioni e foto.
- **Ritaglia margini**: quanti millimetri tagliare da ogni lato (lo stesso sui quattro lati), su tutte le pagine o su alcune.
- **Formato pagine**: ogni pagina portata ad A4, Letter, A5 o A3; le pagine mantengono le proporzioni, centrate nel nuovo formato.
- **Pagine per foglio**: **2 pagine (A4 orizzontale)** o **4 pagine (A4)** su ogni foglio, per stampare meno.

## Aggiungere sulle pagine

- **Numeri di pagina**: scegli **Dove** (**In basso, al centro**, **In basso a destra**, **In alto a destra**), il **Formato** (`1, 2, 3`, `1 / 10` o **Pagina 1 di 10**) e **Dalla pagina**.
- **Filigrana**: una scritta su ogni pagina (all’inizio **BOZZA**), **In diagonale** o **Dritta**, con **Intensità** **Leggera**, **Media** o **Forte**.

## Password

- **Proteggi PDF**: scrivi la **Password per aprire il PDF** e ripetila. Se vuoi, togli la spunta a quello che gli altri non devono poter fare (**Stampare**, **Copiare testo e immagini**, **Modificare le pagine**, **Aggiungere note e compilare moduli**): in questo caso serve anche la **Password dei permessi**, diversa dalla prima, che apre il PDF senza limiti. Come **Cifratura** lascia **AES-256 (consigliata)**; le altre servono solo per lettori vecchi.
- **Rimuovi password**: da un PDF protetto crea una copia che si apre senza password e senza limiti. Serve la password del PDF: senza, non si può togliere.

Alla fine scegli [[download]] o **Apri in SavPdfs**. L’originale resta com’è.

> [!warning]
> Conserva la password in un posto sicuro: se la dimentichi nessuno può più aprire il PDF, nemmeno SavPdfs. I limiti, invece, sono una richiesta ai programmi: non tutti li rispettano. Per tenere riservato un PDF usa la password per aprirlo.

Puoi usare anche gli altri strumenti su un PDF protetto: ti viene chiesta la sua password, e il nuovo PDF **non** è protetto.

## Sistemare un PDF

- **Appiattisci PDF**: quello che è scritto nei campi del modulo, le note e le evidenziazioni diventano parte delle pagine: nessuno potrà più cambiarli.
- **Ripara PDF**: un PDF danneggiato riscritto da capo.
- **Proprietà**: cambia **Titolo**, **Autore**, **Argomento** e **Parole chiave (separate da virgole)** del PDF.

## Creare un PDF

- **Scansiona in PDF**: fotografa le pagine di carta con la fotocamera; vengono raddrizzate e ripulite, poi premi **Crea il PDF**.
- **Immagini in PDF**: foto e immagini come pagine di un PDF (come [[new]] → **PDF da immagini**, vedi [Aprire un PDF o crearne uno nuovo](help:savpdfs/open-and-new)).

Gli strumenti che trasformano il PDF in immagini, testo o file delle altre app sono in [Convertire un PDF](help:savpdfs/convert); per gli altri formati, e per il testo delle scansioni, c’è [[convert-savconverter]].

> [!note]
> Senza account gli strumenti lavorano sui PDF del dispositivo e quello che creano si apre qui: scaricalo, niente viene salvato.
