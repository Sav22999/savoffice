---
title: Modificare un PDF
summary: Aprire la modifica, la sua barra degli strumenti, gli oggetti sulla pagina, annullare, salvare e finire.
category: create
order: 30
keywords: modifica, editor pdf, modificare pdf, strumenti, annulla, salva, fatto
---

La modifica lavora sullo stesso schermo del visualizzatore: sotto la barra compare la barra degli strumenti, e nel pannello laterale le pagine diventano quelle del documento da scegliere e spostare.

![La modifica](img:savpdfs/edit-mode "La barra degli strumenti della modifica, con le pagine a lato")

## Aprire la modifica

1. Apri il PDF.
2. Premi [[edit]] nella barra (sul telefono: [[more]] → [[edit]]).
3. Compare **Preparo la modifica…** e poi la barra degli strumenti.

Puoi anche partire dalla home con gli strumenti **Modifica PDF**, **Organizza pagine** o **Firma PDF**.

## La barra degli strumenti

[[bar:undo,redo,|,icon:layers|Pagine,icon:rotate-ccw|Ruota a sinistra,icon:rotate-cw|Ruota a destra,duplicate,delete,|,icon:mouse-pointer-2|Leggi e seleziona,text,insert-image,icon:pen-tool|Disegna,highlight,icon:square|Rettangolo,icon:signature|Firma,icon:text-cursor-input|Modifica testo,icon:form|Modulo,|,save,done]]

- [[undo]] e [[redo]].
- [[icon:layers|Pagine]], [[icon:rotate-ccw|Ruota a sinistra]], [[icon:rotate-cw|Ruota a destra]], [[duplicate]], [[delete]]: vedi [Organizzare le pagine](help:savpdfs/organise-pages).
- Gli strumenti per scrivere sulle pagine:
  - [[icon:mouse-pointer-2|Leggi e seleziona]]: nessuno strumento; un doppio clic su una riga del PDF la apre con **Modifica testo**.
  - [[text]] e [[icon:text-cursor-input|Modifica testo]]: vedi [Scrivere e correggere il testo](help:savpdfs/text-and-edit-text).
  - [[insert-image]], [[icon:pen-tool|Disegna]], [[highlight]], [[icon:square|Rettangolo]]: vedi [Immagini, disegni ed evidenziazioni](help:savpdfs/pictures-drawings).
  - [[icon:signature|Firma]]: vedi [Firmare un PDF](help:savpdfs/sign).
  - [[icon:form|Modulo]]: vedi [Creare i campi di un modulo](help:savpdfs/form-fields).
- [[save]] e [[done]], sempre in fondo.

Sotto la barra, una striscia mostra le opzioni dello strumento o dell’oggetto scelto (carattere, dimensione, colore, spessore) e un suggerimento su cosa fare.

Quali pulsanti stanno nella barra e in che ordine lo scegli con [[customise-bar]]: vedi [Impostazioni di SavPdfs](help:savpdfs/settings). **Salva** e **Fatto** si possono spostare, non togliere.

## Gli oggetti sulla pagina

Testo, immagini, firme, disegni, evidenziazioni e rettangoli restano **oggetti** finché la modifica è aperta:

- premi un oggetto per sceglierlo;
- trascinalo per spostarlo, dagli angoli per ridimensionarlo;
- con le frecce lo sposti di poco (con [[key:Shift]] di più);
- [[key:Delete]], [[key:Backspace]] o [[delete]] nella striscia lo eliminano;
- [[key:Esc]] lo lascia.

## Annullare

[[undo]] ([[key:Mod+Z]]) e [[redo]] ([[key:Mod+Shift+Z]]) vanno avanti e indietro tra le modifiche, pagine e oggetti compresi, finché il PDF resta aperto (fino a 40 passi).

## Salvare e finire

Premi [[save]] per:

- **Scarica il PDF** ([[key:Mod+S]]);
- **Scarica con i campi appiattiti**, se il PDF ha un modulo;
- **Salva in SavDrive** o **Salva una copia in SavDrive**.

Premi [[done]] per chiudere la modifica: gli oggetti diventano parte della pagina, come scritti su carta. Se il PDF è collegato a SavDrive, dopo **Fatto** le modifiche tornano nel file da sole.

> [!warning]
> Le modifiche restano finché non lasci il PDF: salvale per conservarle. Se esci prima, SavPdfs chiede **Uscire senza salvare?**.

## Trascinare file sulla pagina

Mentre la modifica è aperta, un PDF trascinato sulla pagina inserisce le sue pagine dopo quella che vedi (**Rilascia per inserire le sue pagine**); un’immagine diventa una nuova pagina.

## Il clic destro

Nella modifica il clic destro sulla pagina offre [[undo]], [[redo]], **Scarica il PDF**, il salvataggio in SavDrive, [[done]] e, su un oggetto, [[delete]].

## Sul telefono

La barra va a capo se non c’entra. Le pagine del documento sono nel pannello laterale: aprilo con [[panel]].
