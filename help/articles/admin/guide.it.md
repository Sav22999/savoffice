---
title: Gestire la guida
summary: La sezione Guida dell’amministrazione: modificare gli articoli, scriverne di nuovi, aggiungere le immagini e leggere voti e commenti dei lettori.
category: features
order: 30
keywords: guida, help, articoli, modificare articolo, nuovo articolo, markdown, immagini, screenshot, commenti, voti, stelle, bozza, nascosto
---

La sezione **Guida** dell’[amministrazione](/admin/help/) è il posto dove si cura questa guida. La aprono gli amministratori della guida, cioè gli account in `master_emails` di SavSchedules.

Gli articoli nascono come file del sito (`help/articles/`). Quello che cambi qui resta nel database e vale al posto del file, finché non ripristini l’originale. Le regole per scriverli sono nel file `help/README.md`.

> [!tip]
> Mentre leggi un articolo della guida da amministratore, accanto a **Condividi** compare [[edit]]: apre subito quell’articolo qui.

## Articoli

In alto quattro numeri: quanti **Articoli** ci sono, quanti sono **Modificati o scritti qui**, il **Voto medio** e i **Commenti nuovi**.

Sotto, cerca per titolo o indirizzo, scegli un’app e un filtro: modificati qui, scritti qui, bozze e nascosti, in una sola lingua, votati sotto 3,5, con commenti nuovi.

Gli articoli sono raggruppati per app. Accanto a ognuno ci sono il voto e due etichette, **IT** ed **EN**: dicono se quella lingua viene **Dal file**, è **Modificato** o **Scritto qui**. Se una lingua manca, l’etichetta dice **Manca: scrivilo**.

## Modificare un articolo

1. Apri l’articolo dall’elenco (o con [[edit]] dalla guida).
2. Cambia i campi: **Titolo**, **Riassunto** (una frase per elenchi e ricerca), **Argomento**, **Posizione** dentro l’argomento (10, 20, 30…), **Altre parole per trovarlo** e **Stato** (**Pubblicato**, **Bozza** o **Nascosto**).
3. Scrivi nel **Testo (Markdown)**: l’**Anteprima** accanto si aggiorna mentre scrivi.
4. Premi [[save]]: la guida lo mostra già.

La barra sopra il testo inserisce titoli, grassetto, elenchi, passi, collegamenti ad altri articoli, riquadri (**Consiglio**, **Nota**, **Attenzione**), tasti, percorsi nei menu, l’icona di una funzione, immagini e tabelle. Sotto l’anteprima, gli avvisi dicono se ci sono icone sconosciute o immagini ancora da aggiungere.

![L’editor di un articolo](img:admin/guide-editor "L’editor: i campi, il testo in Markdown con l’anteprima accanto, i voti dei lettori")

- **Cronologia** conserva le versioni precedenti: **Mettila nell’editor** ne riprende una, poi salvi.
- **Ripristina l’originale** toglie la modifica e torna al file del sito (la modifica resta nella cronologia).
- [[delete]] c’è solo per un articolo scritto qui, senza file.
- **Vedi nella guida** apre l’articolo come lo vedono i lettori.

Se una lingua manca, l’altra compare accanto per tradurla; **Parti dall’altra lingua** la copia nel testo.

## Un articolo nuovo

1. Premi **Nuovo articolo** (o [[icon:plus|Nuovo articolo]] accanto a un’app).
2. Scegli l’**App**, la **Lingua** e l’**Indirizzo**: parole minuscole con trattini, uguale nelle due lingue. Dopo non si può cambiare.
3. Compila i campi come sopra e premi [[save]]. Poi scrivilo anche nell’altra lingua.

## Commenti

Sotto ogni articolo i lettori lo votano da 1 a 5 stelle e possono lasciare un commento, che leggono solo gli amministratori. **Commenti** li elenca: **Da leggere**, **Tutti i commenti** o **Tutti i voti**, anche per una sola app. Spunta **Fatto** quando un commento è sistemato; il titolo porta all’articolo.

## Immagini

- **Chieste dagli articoli, ancora mancanti**: le immagini che un articolo chiede (`img:`) e che non ci sono ancora, con cosa mostrare. Finché mancano, i lettori non le vedono. **Carica** aggiunge quella giusta.
- **Immagini**: quelle che ci sono, dove sono usate, **Copia il Markdown** per metterle in un articolo e [[delete]].

Le immagini possono essere PNG, JPEG, WebP o GIF, fino a 8 MB. Ognuna va fatta due volte, con l’app in italiano e in inglese.
