/** The version of SavNewsletters (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '1.4.4';

export const CHANGES = [
  {
    v: '1.4.4', date: '2026-12-29', items: [
      ['In the installed app, on a phone: newsletters, subscribers, templates and settings of a group are in the bar at the bottom, and every page has its back arrow', 'Nell’app installata, sul telefono: newsletter, iscritti, modelli e impostazioni di un gruppo sono nella barra in basso, e ogni pagina ha la freccia per tornare indietro'],
      ['In the installed app the back of the phone goes from a panel of the editor to the page first', 'Nell’app installata il tasto indietro del telefono passa prima da un pannello dell’editor alla pagina'],
      ['Subscribers, on a phone: a list on two lines instead of a table to scroll sideways', 'Iscritti, sul telefono: un elenco su due righe al posto di una tabella da scorrere di lato'],
    ],
  },
  {
    v: '1.4.3', date: '2026-12-29', items: [
      ['The search of actions (⌘J or Ctrl+J) has every block, the format of the text, the settings of the group and the newsletters by subject', 'La ricerca delle azioni (⌘J o Ctrl+J) ha tutti i blocchi, il formato del testo, le impostazioni del gruppo e le newsletter per oggetto'],
      ['The keys typed in the search of actions no longer act on what is selected in the page behind', 'I tasti premuti nella ricerca delle azioni non agiscono più su ciò che è selezionato nella pagina dietro'],
    ],
  },
  {
    v: '1.4.2', date: '2026-12-29', items: [
      ['On the card of a group the labels «Owner» and «Set up the outgoing address» are no longer cut', 'Sulla scheda di un gruppo le etichette «Proprietario» e «Configura l’indirizzo di uscita» non sono più tagliate'],
    ],
  },
  {
    v: '1.4.1', date: '2026-12-29', items: [
      ['Improve, rephrase, expand or shorten the selected text with an open-source AI model that runs on your computer, with Ollama: right click on the selection, «Rewrite with local AI». The text does not leave the computer; you can switch it off in «Spelling and grammar»', 'Migliora, riformula, espandi o riduci il testo selezionato con un modello di AI open source che gira sul tuo computer, con Ollama: clic destro sulla selezione, «Riscrivi con l’AI locale». Il testo non esce dal computer; si spegne in «Ortografia e grammatica»'],
    ],
  },
  {
    v: '1.4.0', date: '2026-12-29', items: [
      ['Spelling and grammar are checked while you write: mistakes are underlined, each paragraph in its own language (Italian, English, French, German, Spanish, Portuguese, Dutch, Polish, Romanian), and a press on the word shows what to write instead. The text never leaves your device. In «Spelling and grammar» you choose what to mark, in which languages, or switch it off', 'Ortografia e grammatica si controllano mentre scrivi: gli errori sono sottolineati, ogni paragrafo nella sua lingua (italiano, inglese, francese, tedesco, spagnolo, portoghese, olandese, polacco, romeno), e premendo la parola vedi come correggerla. Il testo non esce dal tuo dispositivo. In «Ortografia e grammatica» scegli cosa segnare, in quali lingue, o lo spegni'],
    ],
  },
  {
    v: '1.3.3', date: '2026-12-28', items: [
      ['The page you see before signing in is new: in the installed app it is a few screens to swipe, with «Sign in» and «Start for free» always at hand; on the web it is a page with pictures made for your screen, phone, tablet or computer', 'La pagina che vedi prima di accedere è nuova: nell’app installata sono poche schermate da scorrere, con «Accedi» e «Inizia gratis» sempre a portata di mano; sul web è una pagina con immagini fatte per il tuo schermo, telefono, tablet o computer'],
    ],
  },
  {
    v: '1.3.2', date: '2026-12-28', items: [
      ['Without a connection the app opens after the first visit too: before, the page stayed empty until it had been opened twice with the network', 'Senza connessione l’app si apre già dopo la prima visita: prima la pagina restava vuota finché non era stata aperta due volte con la rete'],
    ],
  },
  {
    v: '1.3.1', date: '2026-12-28', items: [
      ['The long name of a group no longer runs out of the menu on the side: it is shortened, and whole when you point at it', 'Il nome lungo di un gruppo non esce più dal menu a lato: è accorciato, e intero quando ci passi sopra'],
      ['On a phone, in the grid, a long name takes two lines instead of being cut after a few letters', 'Sul telefono, nella griglia, un nome lungo sta su due righe invece di essere tagliato dopo poche lettere'],
    ],
  },
  {
    v: '1.3.0', date: '2026-12-28', items: [
      ['«Insert media» can search the pictures of the whole web with a key of your own of Brave Search: Settings › Account › Picture and video search. One key works in every app; the guide shows how to get it, step by step', '«Inserisci media» può cercare le immagini di tutto il web con una chiave tua di Brave Search: Impostazioni › Account › Ricerca di immagini e video. Una chiave vale in tutte le app; la guida spiega come averla, passo per passo'],
    ],
  },
  {
    v: '1.2.31', date: '2026-12-28', items: [
      ['On a phone «New» is a round button at the bottom right, easy to reach with the thumb and always there while you scroll; on tablets and computers it stays where it was', 'Sul telefono «Nuovo» è un pulsante tondo in basso a destra, comodo da raggiungere con il pollice e sempre visibile mentre scorri; su tablet e computer resta dov’era'],
      ['On a phone the pages no longer end with a footer: the language, what’s new, the privacy notice and the terms are in the menu of your picture, at the top right', 'Sul telefono le pagine non finiscono più con un piè di pagina: la lingua, le novità, la privacy e i termini sono nel menu della tua immagine, in alto a destra'],
    ],
  },
  {
    v: '1.2.30', date: '2026-12-21', items: [
      ['In English the stars are now called favourites: «Add to favourites», «Remove from favourites» and the «Favourites» list, as «Preferiti» in Italian', 'In inglese le stelle ora si chiamano favourites: «Add to favourites», «Remove from favourites» e l’elenco «Favourites», come «Preferiti» in italiano'],
    ],
  },
  {
    v: '1.2.29', date: '2026-12-21', items: [
      ['While a page loads you now see its shape in soft grey (the groups, the newsletters, the subscribers, the editor) instead of a spinner', 'Mentre una pagina si carica ora vedi la sua forma in grigio chiaro (i gruppi, le newsletter, gli iscritti, l’editor) al posto della rotellina'],
    ],
  },
  {
    v: '1.2.28', date: '2026-12-20', items: [
      ['Report: the subscription page and the unsubscription page of a newsletter have a link to report the group to the administrators (spam, phishing, illegal content…); they review it in Admin and can suspend the group', 'Segnala: la pagina di iscrizione e quella di disiscrizione di una newsletter hanno un link per segnalare il gruppo agli amministratori (spam, phishing, contenuti illeciti…); lo esaminano in Admin e possono sospendere il gruppo'],
    ],
  },
  {
    v: '1.2.27', date: '2026-12-19', items: [
      ['Dates in British English; no focus ring when a window opens by click, one close button on phone menus', 'Date inglesi in formato britannico; nessun riquadro di focus quando una finestra si apre con un clic, un solo pulsante di chiusura nei menu del telefono'],
    ],
  },
  {
    v: '1.2.26', date: '2026-12-19', items: [
      ['Groups as in SavSplits: Edit, Share (people and subscription links, as in SavDocuments), New newsletter and ⋮ above the title, numbers on top, four tabs; the editor has a rail of panels (Details, Elements, Format, Look) as in SavForms; star and ⋮ on template cards; Delete forever for what has no trash', 'Gruppi come in SavSplits: Modifica, Condividi (persone e link di iscrizione, come in SavDocuments), Nuova newsletter e ⋮ sopra il titolo, numeri in alto, quattro schede; l\'editor ha la barra dei pannelli (Dettagli, Elementi, Formato, Aspetto) come in SavForms; stella e ⋮ sulle schede dei modelli; Elimina per sempre per ciò che non ha cestino'],
    ],
  },
  {
    v: '1.2.25', date: '2026-12-19', items: [
      ['No more Back button in What\'s new: the logo takes you home', 'Niente più pulsante Indietro in Novità: alla home ci porta il logo'],
    ],
  },
  {
    v: '1.2.24', date: '2026-12-19', items: [
      ['The star of a template says Star and Unstar, as in the rest of SavOffice', 'La stella di un modello dice Aggiungi ai preferiti e Togli dai preferiti, come nel resto di SavOffice'],
    ],
  },
  {
    v: '1.2.23', date: '2026-12-19', items: [
      ['In Italian, templates are called «modelli» as in the rest of SavOffice', 'In italiano i template si chiamano «modelli», come nel resto di SavOffice'],
    ],
  },
  {
    v: '1.2.22', date: '2026-12-19', items: [
      ['The editor on a tablet held upright works as on a phone: one pane at a time (Page, Blocks, Settings) with the tabs at the bottom, and the blocks in compact tiles; on phones the tabs no longer end up under the bar of the browser', 'L’editor su un tablet in verticale funziona come sul telefono: un pannello alla volta (Pagina, Blocchi, Impostazioni) con le schede in basso, e i blocchi in caselle compatte; sui telefoni le schede non finiscono più sotto la barra del browser'],
    ],
  },
  {
    v: '1.2.21', date: '2026-12-18', items: [
      ['What the administrators do in SavNewsletters (look at, suspend, restore, decide a report) is written in the log of SavOffice Admin (Settings › SavNewsletters › Log), kept 7 days', 'Cosa fanno gli amministratori in SavNewsletters (guardare, sospendere, riattivare, decidere una segnalazione) finisce nel registro di SavOffice Admin (Impostazioni › SavNewsletters › Registro), tenuto 7 giorni'],
    ],
  },
  {
    v: '1.2.20', date: '2026-12-18', items: [
      ['A .savnew of SavDrive opened again opens the newsletter made from it the first time, instead of making another one', 'Un .savnew di SavDrive aperto di nuovo apre la newsletter creata la prima volta, invece di crearne un’altra'],
    ],
  },
  {
    v: '1.2.19', date: '2026-12-18', items: [
      ['The admin area of the platform has moved to SavOffice Admin (Settings › SavNewsletters): every group, its newsletters and subscribers, suspend and reactivate; the item of the menu opens it', 'L’area di amministrazione della piattaforma si è spostata in SavOffice Admin (Impostazioni › SavNewsletters): ogni gruppo, le sue newsletter e i suoi iscritti, sospendere e riattivare; la voce del menu la apre'],
    ],
  },
  {
    v: '1.2.18', date: '2026-12-18', items: [
      ['Emails: the logo of SavOffice next to the one of SavNewsletters, “SavOffice account”, and in the footer who sends them and whose project SavOffice is', 'Email: il logo di SavOffice accanto a quello di SavNewsletters, «account SavOffice», e nel piè di pagina chi le invia e di chi è il progetto SavOffice'],
    ],
  },
  {
    v: '1.2.17', date: '2026-12-17', items: [
      ['Colours: after the suggested ones a rainbow square lets you choose any other colour; a code typed by hand is taken too', 'Colori: dopo quelli pronti, un quadratino arcobaleno fa scegliere qualsiasi altro colore; vale anche un codice scritto a mano'],
      ['⌘F (Ctrl+F on Windows and Linux) goes to the search of the app; pressed again, it opens the one of the browser', '⌘F (Ctrl+F su Windows e Linux) porta alla ricerca dell’app; premuto di nuovo apre quella del browser'],
    ],
  },
  {
    v: '1.2.16', date: '2026-12-16', items: [
      ['Two-step verification: in the settings, under Account, you can ask for a second confirmation when you sign in to SavOffice with email and password, with a passkey (fingerprint, face, security key) or the code of an authenticator app. It holds in every app, with recovery codes for when you lose your phone', 'Verifica in due passaggi: nelle impostazioni, in Account, puoi chiedere una seconda conferma quando entri in SavOffice con email e password, con una passkey (impronta, volto, chiave di sicurezza) o il codice di un’app. Vale in tutte le app, con codici di recupero se perdi il telefono'],
    ],
  },
  {
    v: '1.2.15', date: '2026-12-15', items: [
      ['Home: drag a file from your device (SAVNEW) and drop it anywhere on the page to open it', 'Home: trascina un file dal dispositivo (SAVNEW) e rilascialo in qualsiasi punto della pagina per aprirlo'],
    ],
  },
  {
    v: '1.2.14', date: '2026-12-12', items: [
      ['Icons: the same drawing in every SavOffice app (some apps drew the account, the look, the trash and other common icons in another way)', 'Icone: lo stesso disegno in tutte le app di SavOffice (alcune app disegnavano l’account, l’aspetto, il cestino e altre icone comuni in un altro modo)'],
    ],
  },
  {
    v: '1.2.13', date: '2026-12-11', items: [
      ['Admin area: the same name, sections and icons as in the other SavOffice apps', 'Area di amministrazione: lo stesso nome, le stesse sezioni e le stesse icone delle altre app di SavOffice'],
    ],
  },
  {
    v: '1.2.12', date: '2026-12-11', items: [
      ['Account: the same names as in the other SavOffice apps (“Delete the account”, “Change the password”)', 'Account: gli stessi nomi delle altre app di SavOffice («Elimina l’account», «Cambia la password»)'],
    ],
  },
  {
    v: '1.2.11', date: '2026-12-11', items: [
      ['Right click (a long press on phones) on a group, a newsletter, a template, a subscriber, a member or a block of the editor: Open, Open in a new tab and what its buttons do (make a copy, edit, add to favourites, copy the address, move up or down, delete…)', 'Clic destro (una pressione lunga sui telefoni) su un gruppo, una newsletter, un template, un iscritto, un membro o un blocco dell’editor: Apri, Apri in una nuova scheda e quello che fanno i suoi pulsanti (duplica, modifica, aggiungi ai preferiti, copia l’indirizzo, sposta su o giù, elimina…)'],
      ['The ⋮ menu of a newsletter can make a copy of it too, as its page does', 'Il menu ⋮ di una newsletter può anche duplicarla, come fa la sua pagina'],
      ['The same icon for the same action as in the other SavOffice apps: opening or importing a file, editing a template, moving up and down, opening the page, deleting for good', 'La stessa icona per la stessa azione delle altre app di SavOffice: aprire o importare un file, modificare un template, spostare su e giù, aprire la pagina, eliminare per sempre'],
    ],
  },
  {
    v: '1.2.10', date: '2026-12-11', items: [
      ['The top bar has the button that searches a command (⌘), next to the SavOffice apps: it opens the same search as ⌘J / Ctrl+J, with a mouse or a finger too. On phones it is in the menu of the long press', 'La barra in alto ha il pulsante che cerca un comando (⌘), accanto alle app di SavOffice: apre la stessa ricerca di ⌘J / Ctrl+J, anche con il mouse o con un dito. Sui telefoni è nel menu della pressione prolungata'],
    ],
  },
  {
    v: '1.2.9', date: '2026-12-11', items: [
      ['Insert media has a SavPhotos tab: your photos, favourites and albums, with a search by file name; one press inserts a photo (or choose several where the app takes more), and HEIC and TIFF photos arrive as JPEG', 'Inserisci media ha una scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome del file; un tocco inserisce una foto (o se ne scelgono più d’una dove l’app ne accetta di più), e le foto HEIC e TIFF arrivano come JPEG'],
    ],
  },
  {
    v: '1.2.8', date: '2026-12-10', items: [
      ['When your SavOffice space is running out (5% left, at least 50 MB) or is full, a note at the bottom says so in every app, with the way to SavDrive to free some; closed, it comes back the next day', 'Quando il tuo spazio di SavOffice sta per finire (resta il 5%, almeno 50 MB) o è pieno, una nota in basso lo dice in tutte le app, con il modo per liberarne in SavDrive; chiusa, torna il giorno dopo'],
    ],
  },
  {
    v: '1.2.7', date: '2026-12-09', items: [
      ['The SavOffice apps can be put in your own order: the pencil next to “Find an app…” in the grid of the apps, then drag them (or Space and the arrows); “Alphabetical order” goes back. The order is kept with your account and is the same in every app and in SavOffice for Mac', 'Le app di SavOffice si possono mettere nell’ordine che vuoi: la matita accanto a «Cerca un’app…» nella griglia delle app, poi trascinale (o Spazio e le frecce); «Ordine alfabetico» torna indietro. L’ordine resta salvato nel tuo account ed è lo stesso in tutte le app e in SavOffice per Mac'],
    ],
  },
  {
    v: '1.2.6', date: '2026-12-02', items: [
      ['Bars: when the buttons do not all fit, «…» at the end shows the others (the bar can still be scrolled)', 'Barre: quando i pulsanti non entrano tutti, «…» in fondo mostra gli altri (la barra si può ancora scorrere)'],
      ['«Insert media»: one window, the same in every app of SavOffice, for pictures and videos, with an area where files are dropped and the tabs SavDrive, SavDiagrams and SavSpreadsheets; it opens on the tab of the command that was used', '«Inserisci media»: una sola finestra, uguale in tutte le app di SavOffice, per immagini e video, con un’area dove trascinare i file e le schede SavDrive, SavDiagrams e SavSpreadsheets; si apre sulla scheda del comando usato'],
      ['Sending is shared out among the newsletters being sent: a large one no longer keeps the others waiting', 'L’invio è diviso tra le newsletter in corso: una grande non fa più aspettare le altre'],
      ['Sign-in: the failed attempts are no longer cleared by a successful one, and the links in the emails always lead to this site', 'Accesso: i tentativi falliti non vengono più azzerati da uno riuscito, e i link nelle email portano sempre a questo sito'],
    ],
  },
  {
    v: '1.2.5', date: '2026-11-28', items: [
      ['“More” and the other action sheets are now the action sheet of SavComponents: drag its handle down to close it, the place shown marked with a tick', '«Altro» e gli altri fogli di azioni sono ora il foglio di azioni di SavComponents: trascina la maniglia in giù per chiuderlo, la sezione mostrata segnata con una spunta'],
    ],
  },
  {
    v: '1.2.4', date: '2026-11-28', items: [
      ['Fixed: the sheets that rise from the bottom on phones (menus, action sheets) reach the edges of the screen, without a strip along the sides', 'Corretto: i fogli che salgono dal basso sui telefoni (menu, fogli di azioni) arrivano ai bordi dello schermo, senza una striscia ai lati'],
    ],
  },
  {
    v: '1.2.3', date: '2026-11-28', items: [
      ['Fixed: on phones the bar on top has the logo and the name on the left, the apps and the account on the right, and the search on a row of its own', 'Corretto: sui telefoni la barra in alto ha logo e nome a sinistra, le app e l’account a destra, e la ricerca su una riga a sé'],
    ],
  },
  {
    v: '1.2.2', date: '2026-11-28', items: [
      ['On phones and tablets the places are in the bar at the bottom, as in every app of SavOffice, and so are the tabs of a group; when they do not all fit, “More” opens an action sheet with the others', 'Su telefoni e tablet le sezioni sono nella barra in basso, come in ogni app di SavOffice, e così le schede di un gruppo; quando non ci stanno tutte, «Altro» apre un foglio di azioni con le altre'],
    ],
  },
  {
    v: '1.2.1', date: '2026-11-28', items: [
      ['Customise the bars: the preview scrolls when the bar is long and shows “Title” instead of the name of the file; on phones and tablets the list scrolls with a finger (the handle moves the rows)', 'Personalizza le barre: l’anteprima scorre quando la barra è lunga e mostra «Titolo» invece del nome del file; su telefoni e tablet l’elenco scorre con il dito (la maniglia sposta le righe)'],
    ],
  },
    {
        v: '1.2.0', date: '2026-11-28', items: [
      ['New templates: product launch, thank you, we are hiring and recipe of the month', 'Nuovi modelli: lancio di un prodotto, grazie, cerchiamo persone e ricetta del mese'],
            ['A smarter search of actions (⌘J): besides the commands it finds every option of the page (the items of its menus, its switches, the choices of its lists, its tabs) and what the thing chosen can do, as its right click', 'Una ricerca delle azioni più intelligente (⌘J): oltre ai comandi trova ogni opzione della pagina (le voci dei suoi menu, gli interruttori, le scelte degli elenchi, le schede) e cosa si può fare con ciò che è selezionato, come col clic destro'],
            ['Right click: the app’s own menu everywhere instead of the browser’s, with the actions of what is under the pointer (the ⋮ of a card or a row), of links, of the text and of the fields; Shift + right click still opens the browser’s menu. On phones and tablets a long press opens it; it never takes the focus from the text you are writing', 'Clic destro: il menu dell’app ovunque al posto di quello del browser, con le azioni di ciò che è sotto il puntatore (il ⋮ di una scheda o di una riga), dei collegamenti, del testo e dei campi; Maiusc + clic destro apre ancora il menu del browser. Su telefoni e tablet si apre con una pressione prolungata; non toglie mai il cursore dal testo che stai scrivendo'],
            ['The bar of a text is yours (⋮ → Customise the bars): the buttons you choose, in your order and with the spaces you want, seeing a preview, with more to pick from (strikethrough, undo, redo); it follows your account', 'La barra di un testo è tua (⋮ → Personalizza le barre): i pulsanti che scegli, nell’ordine e con gli spazi che vuoi, vedendone l’anteprima, con altri tra cui scegliere (barrato, annulla, ripeti); segue il tuo account'],
        ],
    },
    {
        v: '1.1.0', date: '2026-11-26', items: [
            ['What’s new and the version in the footer, the SavOffice button on the first page too, installable as an app and an Android app, as in the other apps of SavOffice',
                'Novità e versione nel piè di pagina, il pulsante SavOffice anche nella prima pagina, installabile come app e un’app per Android, come nelle altre app di SavOffice'],
            ['Signing in with SavAccount goes through the service shared by the apps of SavOffice', 'L’accesso con SavAccount passa dal servizio condiviso dalle app di SavOffice'],
        ],
    },
    {
        v: '1.0.0', date: '2026-11-26', items: [
            ['OpenNewsletter becomes SavNewsletters and joins SavOffice: the same look as the other apps, the old address leads here', 'OpenNewsletter diventa SavNewsletters ed entra in SavOffice: lo stesso aspetto delle altre app, il vecchio indirizzo porta qui'],
            ['Groups with roles, proposals approved before sending, sending at the chosen time', 'Gruppi con ruoli, proposte approvate prima dell’invio, invio all’ora scelta'],
            ['Drag-and-drop editor, templates, subscribers in several languages, subscription page and widget, .savnew files', 'Editor a trascinamento, modelli, iscritti in più lingue, pagina di iscrizione e widget, file .savnew'],
            ['What is scheduled shows up in SavCalendar', 'Ciò che è programmato compare in SavCalendar'],
        ],
    },
];
