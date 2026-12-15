---
title: Creare i campi di un modulo
summary: Aggiungere, spostare, cambiare ed eliminare i campi di un modulo PDF.
category: create
order: 90
keywords: creare modulo, campi, form, casella di spunta, menu a tendina, campo firma, obbligatorio
---

Con la modifica puoi trasformare un PDF in un modulo da compilare, o cambiare i campi di un modulo che c’è già.

## Aggiungere un campo

1. Apri il PDF e premi [[edit]].
2. Premi [[icon:form|Modulo]] nella barra degli strumenti e scegli il tipo di campo:
   - **Campo di testo**
   - **Testo su più righe**
   - **Casella di spunta**
   - **Pulsanti di opzione**
   - **Menu a tendina**
   - **Elenco**
   - **Campo firma**
3. Disegna il campo sulla pagina trascinando (o premi dove va).
4. Si apre la finestra **Nuovo campo**: compila le proprietà e conferma.

## Le proprietà di un campo

![Le proprietà di un campo](img:savpdfs/form-field-props "La finestra delle proprietà di un campo")

- **Nome**: unico nel documento; è il nome con cui vengono raccolti i dati del modulo.
- **Opzioni**: per pulsanti di opzione, menu a tendina ed elenchi, una per riga.
- **Valore** (o **Opzione scelta**, o **Spuntata**): quello che il campo contiene all’inizio.
- **Dimensione del testo**: 0 vuol dire che si adatta al campo.
- **Obbligatorio** e **Sola lettura**.

## Cambiare, spostare, eliminare

1. Premi [[icon:form|Modulo]] → **Scegli i campi**.
2. Premi un campo per sceglierlo: trascinalo per spostarlo, dagli angoli per ridimensionarlo.
3. Doppio clic (o [[key:Enter]], o **Proprietà** nella striscia) apre le proprietà.
4. [[delete]] nella striscia lo elimina. Se lo stesso campo è in più punti del documento, SavPdfs chiede conferma ed elimina tutti i punti.

> [!note]
> I pulsanti di un modulo si possono spostare, non modificare. Le opzioni dei pulsanti di opzione già sulla pagina non si possono cambiare.

Ogni cambiamento è un passo che puoi annullare con [[undo]]. Salva come al solito con [[save]] (vedi [Modificare un PDF](help:savpdfs/edit-mode)).

## Errori frequenti

- **Nel documento c’è già un campo con questo nome.**: scegli un altro nome.
- **Dai un nome al campo.**: il nome non può essere vuoto.
- **Scrivi almeno un’opzione.**: per pulsanti di opzione, menu a tendina ed elenchi.
- **Questo PDF ha solo un modulo XFA…**: i campi di un modulo XFA non si possono modificare qui.

Per compilare il modulo vedi [Compilare un modulo PDF](help:savpdfs/fill-forms).
