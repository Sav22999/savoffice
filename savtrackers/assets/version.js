/** The version of SavTrackers (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '1.2.4';

export const CHANGES = [
  {
    v: '1.2.4', date: '2026-12-29', items: [
      ['Writing in an item no longer makes the page scroll away and stay empty', 'Scrivere in un elemento non fa più scorrere via la pagina lasciandola vuota'],
      ['In the installed app trackers and items have a back arrow, and «back» closes the open panel or the cooking mode first', 'Nell’app installata tracker ed elementi hanno la freccia per tornare indietro, e «indietro» chiude prima il pannello aperto o la modalità cucina'],
      ['On a phone the + button no longer covers the open panel, and a tap beside the list of the trackers closes it', 'Sul telefono il pulsante + non copre più il pannello aperto, e un tocco accanto all’elenco dei tracker lo chiude'],
      ['What’s new has its cards again, as in the other apps', 'Le novità hanno di nuovo i loro riquadri, come nelle altre app'],
    ],
  },
  {
    v: '1.2.3', date: '2026-12-29', items: [
      ['In the search of actions there are also the search inside a tracker and «Save now» in an item', 'Nella ricerca delle azioni ci sono anche la ricerca dentro un tracker e «Salva subito» in un elemento'],
      ['The search of actions (⌘J or Ctrl+J) finds each section of the settings, also by the names of what is in it, and opens also while you write in a field; the actions of a menu carry the name of what they act on', 'La ricerca delle azioni (⌘J o Ctrl+J) trova ogni sezione delle impostazioni, anche dai nomi di ciò che contiene, e si apre anche mentre scrivi in un campo; le azioni di un menu portano il nome di ciò su cui agiscono'],
    ],
  },
  {
    v: '1.2.2', date: '2026-12-28', items: [
      ['The page you see before signing in is new: in the installed app it is a few screens to swipe, with «Sign in» and «Start for free» always at hand; on the web it is a page with pictures made for your screen, phone, tablet or computer', 'La pagina che vedi prima di accedere è nuova: nell’app installata sono poche schermate da scorrere, con «Accedi» e «Inizia gratis» sempre a portata di mano; sul web è una pagina con immagini fatte per il tuo schermo, telefono, tablet o computer'],
    ],
  },
  {
    v: '1.2.1', date: '2026-12-28', items: [
      ['On a phone the names in the bar at the bottom are no longer cut', 'Sul telefono i nomi nella barra in basso non sono più tagliati'],
      ['On a phone, in the grid, a long name takes two lines instead of being cut after a few letters', 'Sul telefono, nella griglia, un nome lungo sta su due righe invece di essere tagliato dopo poche lettere'],
    ],
  },
  {
    v: '1.2.0', date: '2026-12-28', items: [
      ['«Insert media» can search the pictures of the whole web with a key of your own of Brave Search: Settings › Account › Picture and video search. One key works in every app; the guide shows how to get it, step by step', '«Inserisci media» può cercare le immagini di tutto il web con una chiave tua di Brave Search: Impostazioni › Account › Ricerca di immagini e video. Una chiave vale in tutte le app; la guida spiega come averla, passo per passo'],
    ],
  },
  {
    v: '1.1.2', date: '2026-12-28', items: [
      ['On a phone «New» is a round button at the bottom right, easy to reach with the thumb and always there while you scroll; on tablets and computers it stays where it was', 'Sul telefono «Nuovo» è un pulsante tondo in basso a destra, comodo da raggiungere con il pollice e sempre visibile mentre scorri; su tablet e computer resta dov’era'],
      ['Inside a tracker too the button for a new item is the round one at the bottom right', 'Anche dentro un tracker il pulsante per un nuovo elemento è quello tondo in basso a destra'],
      ['On a phone the pages no longer end with a footer: the language, what’s new, the privacy notice and the terms are in the menu of your picture, at the top right', 'Sul telefono le pagine non finiscono più con un piè di pagina: la lingua, le novità, la privacy e i termini sono nel menu della tua immagine, in alto a destra'],
    ],
  },
  {
    v: '1.1.1', date: '2026-12-21', items: [
      ['In English the stars are now called favourites: «Add to favourites», «Remove from favourites» and the «Favourites» list, as «Preferiti» in Italian', 'In inglese le stelle ora si chiamano favourites: «Add to favourites», «Remove from favourites» e l’elenco «Favourites», come «Preferiti» in italiano'],
    ],
  },
  {
    v: '1.1.0', date: '2026-12-21', items: [
      ['The link of a tracker or item that anybody with the link may open shows its own picture in chats and on social networks: the name and the first items (or the photo). A private link keeps the picture of the app, without even the name; the address to copy is now ?…= instead of #/…/ (the old links still work)', 'Il link di una raccolta o un elemento che chiunque con il link può aprire mostra un’immagine tutta sua nelle chat e sui social: il nome e i primi elementi (o la foto). Un link privato tiene l’immagine dell’app, senza nemmeno il nome; l’indirizzo da copiare ora è ?…= invece di #/…/ (i vecchi link funzionano ancora)'],
    ],
  },
  {
    v: '1.0.3', date: '2026-12-21', items: [
      ['The button that adds a row to a section reads «Add exercise», «Add day», no longer «Add a exercise»', 'Il pulsante che aggiunge una riga a una sezione dice «Add exercise», «Add day» in inglese, non più «Add a exercise»'],
    ],
  },
  {
    v: '1.0.2', date: '2026-12-21', items: [
      ['While a screen loads you now see its shape in soft grey (the cards of the trackers, a tracker, an item) instead of a spinner', 'Mentre una schermata si carica ora vedi la sua forma in grigio chiaro (le schede dei tracker, un tracker, un elemento) al posto della rotellina'],
    ],
  },
  {
    v: '1.0.1', date: '2026-12-20', items: [
      ['Report: who opens a read-only link (a tracker or an item) can report it to the administrators; what they suspend no longer opens with its link, and the owner reads why', 'Segnala: chi apre un link in sola lettura (un tracker o un elemento) può segnalarlo agli amministratori; ciò che sospendono non si apre più con il suo link, e il proprietario legge il motivo'],
    ],
  },
  {
    v: '1.0.0', date: '2026-12-19', items: [
      ['SavTrackers is stable: no longer in testing', 'SavTrackers è stabile: non è più in prova'],
      ['Years are written with no thousands separator (2024, not 2,024)', 'Gli anni sono scritti senza separatore delle migliaia (2024, non 2.024)'],
    ],
  },
  {
    v: '0.1.18', date: '2026-12-19', items: [
      ['Dates in British English; no focus ring when a window opens by click, one close button on phone menus', 'Date inglesi in formato britannico; nessun riquadro di focus quando una finestra si apre con un clic, un solo pulsante di chiusura nei menu del telefono'],
    ],
  },
  {
    v: '0.1.17', date: '2026-12-19', items: [
      ['After adding photos the drop zone no longer keeps the list of the chosen files', 'Dopo aver aggiunto le foto la zona di trascinamento non tiene più l\'elenco dei file scelti'],
    ],
  },
  {
    v: '0.1.16', date: '2026-12-19', items: [
      ['Every star has the same yellow, in the bar, on the cards and in the lists', 'Tutte le stelle hanno lo stesso giallo, nella barra, sulle schede e negli elenchi'],
    ],
  },
  {
    v: '0.1.15', date: '2026-12-19', items: [
      ['The side panels no longer have a New button (New is at the top right, and in ⋮ on an item). The panels on the right are Details, Fields, Look and Shopping; Share opens in a window, Download is in the title bar with all the formats, the opening view is in Look; an item has only Details (its button in the status bar) with With SavOffice at the bottom', 'I pannelli laterali non hanno più il pulsante Nuovo (Nuovo è in alto a destra, e nel menu ⋮ di un elemento). I pannelli a destra sono Dettagli, Campi, Aspetto e Spesa; Condividi si apre in una finestra, Scarica è nella barra del titolo con tutti i formati, la vista di apertura è in Aspetto; un elemento ha solo Dettagli (il suo pulsante nella barra di stato) con Con SavOffice in fondo'],
    ],
  },
  {
    v: '0.1.14', date: '2026-12-19', items: [
      ['Trash: trackers and items moved to the trash can be restored for 30 days (Undo right away), then they are deleted with their photos; their links stop working and they leave SavCalendar. The item editor, the Fields panel (drag to reorder, one ⋮ menu), the empty views and the status bar look like the other apps; the item page has a way back to its tracker; no more Back to the home buttons', 'Cestino: i tracker e gli elementi spostati nel cestino si possono ripristinare per 30 giorni (Annulla subito), poi vengono eliminati con le foto; i loro link smettono di funzionare ed escono da SavCalendar. L\'editor degli elementi, il pannello Campi (trascina per riordinare, un solo menu ⋮), le viste vuote e la barra di stato sono come nelle altre app; la pagina di un elemento ha un modo per tornare al suo tracker; niente più pulsanti per tornare alla home'],
    ],
  },
  {
    v: '0.1.13', date: '2026-12-19', items: [
      ['The button of the left panel is lit while the panel is open, as in the other apps', 'Il pulsante del pannello a sinistra è acceso mentre il pannello è aperto, come nelle altre app'],
    ],
  },
  {
    v: '0.1.12', date: '2026-12-19', items: [
      ['The shared media file is kept for offline use', 'Il file condiviso dei media è tenuto per l\'uso offline'],
    ],
  },
  {
    v: '0.1.11', date: '2026-12-19', items: [
      ['Countries and towns in Italian in the Italian app: on the map, in the statistics and when you look for a place (Milano, Roma, Monaco di Baviera…)', 'Paesi e città in italiano nell’app in italiano: sulla mappa, nelle statistiche e quando cerchi un luogo (Milano, Roma, Monaco di Baviera…)'],
      ['The icons of the templates in New all the same size; the rows of a section in the Fields panel no longer cut at the edge; the names of the views in their bar while there is room', 'Le icone dei modelli in Nuovo tutte della stessa misura; le righe di una sezione nel pannello Campi non più tagliate sul bordo; i nomi delle viste nella loro barra finché c’è spazio'],
    ],
  },
  {
    v: '0.1.10', date: '2026-12-19', items: [
      ['The icon of «Long text» shows again among the field types; «1 country» in the singular in the map and the statistics', 'L’icona di «Testo lungo» si vede di nuovo tra i tipi di campo; «1 paese» al singolare nella mappa e nelle statistiche'],
    ],
  },
  {
    v: '0.1.9', date: '2026-12-19', items: [
      ['The label of the presentation page says In prova in Italian too', 'L’etichetta della pagina di presentazione dice In prova anche in italiano'],
    ],
  },
  {
    v: '0.1.8', date: '2026-12-19', items: [
      ['Duplicate has the same icon as in the other apps', 'Duplica ha la stessa icona delle altre app'],
    ],
  },
  {
    v: '0.1.7', date: '2026-12-19', items: [
      ['New colour: plum instead of pink, so SavTrackers no longer looks like SavPresentations, SavNewsletters and SavScores (icon, the colours of the app in light and dark mode, emails, privacy notice and terms)', 'Nuovo colore: prugna invece del rosa, così SavTrackers non si confonde più con SavPresentations, SavNewsletters e SavScores (icona, colori dell’app in modalità chiara e scura, email, informativa e termini)'],
      ['The colours chosen for each tracker do not change', 'I colori scelti per ogni tracker non cambiano'],
    ],
  },
  {
    v: '0.1.6', date: '2026-12-19', items: [
      ['A tracker as the editors of SavOffice: its name in the title bar, the bar of its views with search, filters, order and New, your trackers on the left, the status bar under the items', 'Un tracker come gli editor di SavOffice: il nome nella barra del titolo, la barra delle viste con ricerca, filtri, ordine e Nuovo, i tuoi tracker a sinistra, la barra di stato sotto gli elementi'],
      ['Its panels on the right: Details, Fields, Look, Opening, Share, the shopping list of the recipes and Backup; Fields and settings is no longer a page of its own', 'I suoi pannelli a destra: Dettagli, Campi, Aspetto, Apertura, Condividi, la lista della spesa delle ricette e Backup; Campi e impostazioni non è più una pagina a sé'],
    ],
  },
  {
    v: '0.1.5', date: '2026-12-19', items: [
      ['An item as a document of SavDocuments or a presentation of SavPresentations: the title in the bar (it can be changed while reading), saved or not, Read and Edit, Share, ⋮', 'Un elemento come un documento di SavDocuments o una presentazione di SavPresentations: il titolo nella barra (si cambia anche mentre leggi), salvato o no, Leggi e Modifica, Condividi, ⋮'],
      ['On the left the items of the tracker, with search and New; under the item the status bar with the previous and the next one ([ and ]) and the fields filled in', 'A sinistra gli elementi del tracker, con ricerca e Nuovo; sotto l’elemento la barra di stato con il precedente e il successivo ([ e ]) e i campi compilati'],
      ['On the right the panels with their bar: Details (dates, totals), Share (the link of the item), Other apps (SavCalendar, SavSplits, SavInvites, SavDocuments, cooking mode, .ics); on phones at the bottom', 'A destra i pannelli con la loro barra: Dettagli (date, totali), Condividi (il link dell’elemento), Altre app (SavCalendar, SavSplits, SavInvites, SavDocuments, modalità cucina, .ics); sul telefono in basso'],
    ],
  },
  {
    v: '0.1.4', date: '2026-12-19', items: [
      ['Settings as in the other apps of SavOffice: a Trackers section (the template New starts from, the maps), With SavOffice (SavCalendar, what an item sends to the other apps, SavDrive), the sections of the home in Look', 'Impostazioni come nelle altre app di SavOffice: una sezione Tracker (il modello da cui parte Nuovo, le mappe), Con SavOffice (SavCalendar, cosa manda un elemento alle altre app, SavDrive), le sezioni della home in Aspetto'],
      ['Fields and settings of a tracker as the settings: Fields, Look and Opening as sections on the side', 'Campi e impostazioni di un tracker come le impostazioni: Campi, Aspetto e Apertura come sezioni di lato'],
    ],
  },
  {
    v: '0.1.3', date: '2026-12-19', items: [
      ['The home as in the other apps of SavOffice: New and the sections on the side (All, Recent, Favourites) with two numbers, the box to start from a template, the cards with the favourite star, grid or list, sort, hidden trackers, the bar at the bottom on phones', 'La home come nelle altre app di SavOffice: Nuovo e le sezioni di lato (Tutti, Recenti, Preferiti) con due numeri, il riquadro per partire da un modello, le schede con la stella dei preferiti, griglia o elenco, ordine, tracker nascosti, la barra in basso sul telefono'],
      ['A tracker as the page of a group in SavSplits: the bar with Fields, Share and New, the title with its template, four numbers, the views as tabs with search, filters and order; on phones the views in the bar at the bottom and New as a round button', 'Un tracker come la pagina di un gruppo in SavSplits: la barra con Campi, Condividi e Nuovo, il titolo con il suo modello, quattro numeri, le viste come schede con ricerca, filtri e ordine; sul telefono le viste nella barra in basso e Nuovo come pulsante tondo'],
      ['New from Alt+Shift+N, as in the other apps; a filled star for the favourites and the ratings', 'Nuovo con Alt+Shift+N, come nelle altre app; stella piena per i preferiti e i voti'],
    ],
  },
  {
    v: '0.1.2', date: '2026-12-19', items: [
      ['The items with a date show in SavCalendar by themselves (a layer of their own there), and an item opens in SavDocuments as a document, with its lists and the table of its days', 'Gli elementi con una data compaiono da soli in SavCalendar (lì hanno un livello tutto loro), e un elemento si apre in SavDocuments come documento, con i suoi elenchi e la tabella dei giorni'],
    ],
  },
  {
    v: '0.1.1', date: '2026-12-19', items: [
      ['A .savtra backup kept in SavDrive opens in SavTrackers with a press, and becomes a new tracker with its photos', 'Un backup .savtra salvato in SavDrive si apre in SavTrackers con un tocco e diventa un nuovo tracker con le sue foto'],
    ],
  },
  {
    v: '0.1.0', date: '2026-12-19', items: [
      ['SavTrackers, in testing: trackers of your own, each with the fields it needs (text, numbers, ratings, dates, periods, durations, tags, links, photos, checklists, choices) and smart ones: places on a map without services on the internet, GPS tracks with km and elevation, ingredients that scale with the servings, steps with timers, seasons and episodes, an “I made it” log, and sections that repeat (the days of a trip)', 'SavTrackers, in prova: tracker tutti tuoi, ognuno con i campi che servono (testo, numeri, voti, date, periodi, durate, etichette, link, foto, liste di spunta, scelte) e campi intelligenti: luoghi su una mappa senza servizi su internet, tracce GPS con km e dislivello, ingredienti che si ricalcolano con le porzioni, passaggi con timer, stagioni ed episodi, il registro «L’ho fatta» e sezioni che si ripetono (i giorni di un viaggio)'],
      ['Ready templates: Trips (day by day with places, effort, km, elevation, weather, lodging, transport, GPX), Recipes (with cooking mode, shopping list and import from a link), Films, TV series, Workouts (time, km, elevation, effort, heart rate, calories, GPS tracks, exercises), Books, Games, Wines and drinks, Restaurants and places, Plants, Concerts and shows', 'Modelli pronti: Viaggi (giorno per giorno con luoghi, fatica, km, dislivello, meteo, alloggio, mezzi, GPX), Ricette (con modalità cucina, lista della spesa e import da un link), Film, Serie TV, Allenamenti (tempo, km, dislivello, fatica, frequenza cardiaca, calorie, tracce GPS, esercizi), Libri, Giochi, Vini e bevande, Locali e ristoranti, Piante, Concerti e spettacoli'],
      ['Views: covers, list, timeline, map with the countries visited, statistics and progress; search, filters, favourites, read-only links for a tracker or a single item, backups with photos, CSV and JSON', 'Viste: copertine, elenco, linea del tempo, mappa con i paesi visitati, statistiche e progressi; ricerca, filtri, preferiti, link in sola lettura per un tracker o un singolo elemento, backup con le foto, CSV e JSON'],
      ['Together with the other apps: photos from SavDrive and SavPhotos, dates into SavCalendar, a SavSplits group for the expenses of a trip, the shopping list into SavTasks, backups and tables into SavDrive, invitations with SavInvites', 'Insieme alle altre app: foto da SavDrive e SavPhotos, date in SavCalendar, un gruppo di SavSplits per le spese di un viaggio, la lista della spesa in SavTasks, backup e tabelle in SavDrive, inviti con SavInvites'],
    ],
  },
];
