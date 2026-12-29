/** The version of SavWhiteboard (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '1.7.3';

export const CHANGES = [
  {
    v: '1.7.3', date: '2026-12-29', items: [
      ['In the installed app the board is made for fingers: larger tools as wide as the phone, colours and sizes on two rows, an arrow to go back and the comments in a panel that leaves the board in sight', 'Nell’app installata la lavagna è fatta per le dita: strumenti più grandi, larghi quanto il telefono, colori e dimensioni su due righe, una freccia per tornare indietro e i commenti in un pannello che lascia vedere la lavagna'],
      ['A text stays on its line while you write it, instead of breaking letter by letter', 'Un testo resta sulla sua riga mentre lo scrivi, invece di andare a capo lettera per lettera'],
      ['A board never opens on an empty point: if nothing of it would be in sight, it is shown whole', 'Una lavagna non si apre più su un punto vuoto: se non se ne vedrebbe niente, viene mostrata tutta'],
      ['Adding pictures twice in a row no longer adds the first ones again', 'Aggiungere immagini due volte di seguito non aggiunge più anche le prime'],
    ],
  },
  {
    v: '1.7.2', date: '2026-12-29', items: [
      ['In the search of actions there are also what you can do with what is selected, each shape and the two erasers; who only looks finds only what they can use', 'Nella ricerca delle azioni ci sono anche ciò che si può fare con quello che è selezionato, ogni forma e le due gomme; chi guarda soltanto trova solo ciò che può usare'],
      ['The search of actions (⌘J or Ctrl+J) finds each section of the settings, also by the names of what is in it, and opens also while you write in a field; the actions of a menu carry the name of what they act on', 'La ricerca delle azioni (⌘J o Ctrl+J) trova ogni sezione delle impostazioni, anche dai nomi di ciò che contiene, e si apre anche mentre scrivi in un campo; le azioni di un menu portano il nome di ciò su cui agiscono'],
    ],
  },
  {
    v: '1.7.1', date: '2026-12-28', items: [
      ['The page you see before signing in is new: in the installed app it is a few screens to swipe, with «Sign in» and «Start for free» always at hand; on the web it is a page with pictures made for your screen, phone, tablet or computer', 'La pagina che vedi prima di accedere è nuova: nell’app installata sono poche schermate da scorrere, con «Accedi» e «Inizia gratis» sempre a portata di mano; sul web è una pagina con immagini fatte per il tuo schermo, telefono, tablet o computer'],
    ],
  },
  {
    v: '1.7.0', date: '2026-12-28', items: [
      ['«Insert media» can search the pictures of the whole web with a key of your own of Brave Search: Settings › Account › Picture and video search. One key works in every app; the guide shows how to get it, step by step', '«Inserisci media» può cercare le immagini di tutto il web con una chiave tua di Brave Search: Impostazioni › Account › Ricerca di immagini e video. Una chiave vale in tutte le app; la guida spiega come averla, passo per passo'],
    ],
  },
  {
    v: '1.6.2', date: '2026-12-28', items: [
      ['On a phone «New» is a round button at the bottom right, easy to reach with the thumb and always there while you scroll; on tablets and computers it stays where it was', 'Sul telefono «Nuovo» è un pulsante tondo in basso a destra, comodo da raggiungere con il pollice e sempre visibile mentre scorri; su tablet e computer resta dov’era'],
      ['On a phone the pages no longer end with a footer: the language, what’s new, the privacy notice and the terms are in the menu of your picture, at the top right', 'Sul telefono le pagine non finiscono più con un piè di pagina: la lingua, le novità, la privacy e i termini sono nel menu della tua immagine, in alto a destra'],
    ],
  },
  {
    v: '1.6.1', date: '2026-12-21', items: [
      ['The button of the email about a new comment opens the comments on the point of the board it is about, in the middle of the screen', 'Il pulsante dell’email di un nuovo commento apre i commenti su il punto della lavagna di cui si parla, al centro dello schermo'],
      ['A part whose threads are all resolved shows them, instead of «No comments here»', 'Una parte con solo discussioni risolte le mostra, invece di «Nessun commento qui»'],
    ],
  },
  {
    v: '1.6.0', date: '2026-12-21', items: [
      ['Comments: pinned to a point of the board or on the whole board, with replies, in a panel on the right; resolve, edit and delete them. Each point with open comments has a pin on the board, and new ones arrive by themselves', 'Commenti: appuntati su un punto della lavagna o su tutta la lavagna, con le risposte, in un pannello a destra; si risolvono, si modificano e si eliminano. Ogni punto con commenti aperti ha una puntina sulla lavagna, e i nuovi arrivano da soli'],
      ['The Comment tool (Alt+Shift+K, or the right click › Comment on a point): a press on the board starts a comment there', 'Lo strumento Commento (Alt+Shift+K, o il clic destro › Commenta un punto): una pressione sulla lavagna inizia un commento lì'],
      ['Share › People, anyone with the link and single-use links have the Comment permission too: look at the board and comment on it, without changing it', 'Condividi › Persone, chiunque abbia il link e i link usa e getta hanno anche il permesso Commento: guardare la lavagna e commentarla, senza modificarla'],
      ['An email for each new comment (it can be turned off in Settings)', 'Un’email per ogni nuovo commento (si può disattivare nelle Impostazioni)'],
    ],
  },
  {
    v: '1.5.2', date: '2026-12-21', items: [
      ['In English the stars are now called favourites: «Add to favourites», «Remove from favourites» and the «Favourites» list, as «Preferiti» in Italian', 'In inglese le stelle ora si chiamano favourites: «Add to favourites», «Remove from favourites» e l’elenco «Favourites», come «Preferiti» in italiano'],
    ],
  },
  {
    v: '1.5.1', date: '2026-12-21', items: [
      ['In Manage sharing, the name of a single-use link has its own line, so «For whom (optional)» is read in full', 'In Gestisci la condivisione, il nome di un link usa e getta ha una riga sua, così «Per chi (facoltativo)» si legge per intero'],
    ],
  },
  {
    v: '1.5.0', date: '2026-12-21', items: [
      ['The link of a board that anybody with the link may open shows its own picture in chats and on social networks: the title and the picture of the board. A private link keeps the picture of the app, without even the name; the address to copy is now ?…= instead of #/…/ (the old links still work)', 'Il link di una lavagna che chiunque con il link può aprire mostra un’immagine tutta sua nelle chat e sui social: il titolo e l’immagine della lavagna. Un link privato tiene l’immagine dell’app, senza nemmeno il nome; l’indirizzo da copiare ora è ?…= invece di #/…/ (i vecchi link funzionano ancora)'],
    ],
  },
  {
    v: '1.4.2', date: '2026-12-21', items: [
      ['While a screen loads you now see its shape in soft grey (the boards, the board you open, «My pictures») instead of a spinner', 'Mentre una schermata si carica ora vedi la sua forma in grigio chiaro (le lavagne, la lavagna che apri, «Le mie immagini») al posto della rotellina'],
    ],
  },
  {
    v: '1.4.1', date: '2026-12-21', items: [
      ['Terms and privacy: the account is the SavOffice account, and the common terms and privacy notice of SavOffice apply too; the email to the people you share a board with is now written in the privacy notice', 'Termini e privacy: l’account è quello di SavOffice e valgono anche i termini e l’informativa privacy comuni di SavOffice; l’email alle persone con cui condividi una lavagna ora è scritta nell’informativa'],
    ],
  },
  {
    v: '1.4.0', date: '2026-12-20', items: [
      ['Share by link: only the people added, or anyone with the link, who can look at the board or (with an account) edit it; single-use links, each with its permission, how long it lasts and who it is for', 'Condividi con un link: solo le persone aggiunte, oppure chiunque abbia il link, che può guardare la lavagna o (con un account) modificarla; link usa e getta, ognuno con il suo permesso, quanto dura e per chi è'],
      ['Two people changing the same item at the same time: if they changed different things (one moved it, the other changed its colour) both stay; if the same, the other version is shown and «Keep mine» puts yours back. Nothing is lost silently any more', 'Due persone che cambiano lo stesso elemento nello stesso momento: se hanno cambiato cose diverse (una lo sposta, l’altra ne cambia il colore) restano entrambe; se la stessa, è mostrata l’altra versione e «Tieni la mia» rimette la tua. Niente si perde più in silenzio'],
      ['Report a board that is not yours (⋮ → Report), also without an account; the administrators review it and can suspend it: then only its owner opens it, only to look, and reads why', 'Segnala una lavagna che non è tua (⋮ → Segnala), anche senza account; gli amministratori la esaminano e possono sospenderla: allora solo chi l’ha creata la apre, solo per guardarla, e legge perché'],
      ['Who only looks at a board no longer tries to save where they look at it', 'Chi guarda soltanto una lavagna non prova più a salvare dove la sta guardando'],
    ],
  },
  {
    v: '1.3.28', date: '2026-12-19', items: [
      ['Boards in short on phones; Done outline in Share; dates in British English; no focus ring when a window opens by click, one close button on phone menus', 'Lavagne in breve sul telefono; Fatto a contorno in Condividi; date inglesi in formato britannico; nessun riquadro di focus quando una finestra si apre con un clic, un solo pulsante di chiusura nei menu del telefono'],
    ],
  },
  {
    v: '1.3.27', date: '2026-12-19', items: [
      ['A Templates section with every paper; Share as a soft button, no longer also in ⋮; the ⋮ menu as in SavDocuments (Save a copy in SavDrive first, Download, Duplicate, Copy the link, Move to the trash); undo and redo by the title; zoom as fit − % +; the laser is red again; on phones every colour in sight and the colour buttons of Look shown', 'Una sezione Modelli con tutte le carte; Condividi come pulsante tenue, non più anche in ⋮; il menu ⋮ come in SavDocuments (Salva una copia in SavDrive per prima, Scarica, Duplica, Copia il link, Sposta nel cestino); annulla e ripeti accanto al titolo; zoom come adatta − % +; il laser torna rosso; sui telefoni tutti i colori in vista e i pulsanti dei colori di Aspetto visibili'],
    ],
  },
  {
    v: '1.3.26', date: '2026-12-19', items: [
      ['The arrow before the logo is gone: the logo takes you home (on phones the arrow stays, where the logo is hidden)', 'Niente più freccia prima del logo: ci porta il logo (sui telefoni la freccia resta, dove il logo non c\'è)'],
    ],
  },
  {
    v: '1.3.25', date: '2026-12-19', items: [
      ['Buttons and messages use the same words as the rest of SavOffice', 'Pulsanti e messaggi usano le stesse parole del resto di SavOffice («Ancora niente aperto»…)'],
    ],
  },
  {
    v: '1.3.24', date: '2026-12-19', items: [
      ['The file icon of the first page shows again; boards inserted in other apps show their pen icon there too; Delete a picture uses the same bin icon as the rest of SavOffice; the shared levels file is kept for offline use', 'Torna a vedersi l\'icona dei file nella prima pagina; le lavagne inserite nelle altre app mostrano anche lì la loro icona della penna; Elimina di un\'immagine usa lo stesso cestino del resto di SavOffice; il file condiviso dei livelli è tenuto per l\'uso offline'],
    ],
  },
  {
    v: '1.3.23', date: '2026-12-19', items: [
      ['Star / Unstar in the ⋮ menu of a board (and with a right click), also for the boards shared with you; the buttons of the tools have the size they were meant to have', 'Aggiungi ai preferiti / Togli dai preferiti nel menu ⋮ di una lavagna (e con il clic destro), anche per quelle condivise con te; i pulsanti degli strumenti hanno la dimensione prevista'],
    ],
  },
  {
    v: '1.3.22', date: '2026-12-19', items: [
      ['The bar of options no longer gets cut off on a computer: when it does not fit on one row it goes on two (with the Shapes tool the sizes, the fill and the dashed line; with a selection “Bring to front”, “Send to back” and “Delete” were hidden); the ⋮ menu of a board shows every item without scrolling; no separator at the start of the bar with a picture selected; in “Without an account” the three buttons stay on one row in Italian too', 'La barra delle opzioni non è più tagliata sul computer: quando non sta su una riga va su due (con lo strumento Forme erano nascosti dimensioni, riempimento e tratteggio; con una selezione «Porta avanti», «Porta dietro» ed «Elimina»); il menu ⋮ di una lavagna mostra tutte le voci senza scorrere; niente separatore all’inizio della barra con un’immagine selezionata; in «Senza account» i tre pulsanti restano su una riga anche in italiano'],
    ],
  },
  {
    v: '1.3.21', date: '2026-12-19', items: [
      ['In «Insert media», a SavScores tab: the first page of a score goes in as a picture and stays linked, drawn again when the score changes there', 'In «Inserisci media», una scheda SavScores: la prima pagina di uno spartito entra come immagine e resta collegata, ridisegnata quando lo spartito cambia lì'],
    ],
  },
  {
    v: '1.3.20', date: '2026-12-18', items: [
      ['SavOffice Admin shows the numbers of SavWhiteboard (Settings › SavWhiteboard: how many accounts used it and how much it keeps, never what) and the log of what the administrators did in it, kept 7 days', 'SavOffice Admin mostra i numeri di SavWhiteboard (Impostazioni › SavWhiteboard: quanti account l’hanno usata e quanto contiene, mai cosa) e il registro di cosa hanno fatto gli amministratori, tenuto 7 giorni'],
    ],
  },
  {
    v: '1.3.19', date: '2026-12-18', items: [
      ['A file of SavDrive opened again opens the same board instead of adding another one to the list; if the file changed in SavDrive meanwhile, its updated version opens and the board of before goes to the trash', 'Un file di SavDrive aperto di nuovo apre la lavagna di prima invece di aggiungerne un’altra all’elenco; se nel frattempo il file è cambiato in SavDrive, si apre la sua versione aggiornata e la lavagna di prima va nel cestino'],
      ['A board linked to SavDrive is no longer sent back there every 30 seconds when nothing changed', 'La lavagna collegata a SavDrive non viene più rimandata lì ogni 30 secondi quando non è cambiato niente'],
    ],
  },
  {
    v: '1.3.18', date: '2026-12-18', items: [
      ['Emails: the logo of SavOffice next to the one of SavWhiteboard, “SavOffice account”, and in the footer who sends them and whose project SavOffice is', 'Email: il logo di SavOffice accanto a quello di SavWhiteboard, «account SavOffice», e nel piè di pagina chi le invia e di chi è il progetto SavOffice'],
    ],
  },
  {
    v: '1.3.17', date: '2026-12-17', items: [
      ['The menu of a board in the list can also remove it from the list (until it is opened again) or always hide it, without deleting it; «Hidden», next to the title, shows what was taken out and puts it back', 'Il menu di una lavagna nell’elenco permette anche di rimuoverla dalla lista (finché non si riapre) o di nasconderla sempre, senza eliminarla; «Nascosti», accanto al titolo, mostra quello che è stato tolto e lo rimette'],
    ],
  },
  {
    v: '1.3.16', date: '2026-12-17', items: [
      ['Settings: any colour for the background of new boards', 'Impostazioni: qualsiasi colore per lo sfondo delle nuove lavagne'],
      ['Colours: after the suggested ones a rainbow square lets you choose any other colour; a code typed by hand is taken too', 'Colori: dopo quelli pronti, un quadratino arcobaleno fa scegliere qualsiasi altro colore; vale anche un codice scritto a mano'],
      ['⌘F (Ctrl+F on Windows and Linux) goes to the search of the app; pressed again, it opens the one of the browser', '⌘F (Ctrl+F su Windows e Linux) porta alla ricerca dell’app; premuto di nuovo apre quella del browser'],
    ],
  },
  {
    v: '1.3.15', date: '2026-12-16', items: [
      ['Two-step verification: in the settings, under Account, you can ask for a second confirmation when you sign in to SavOffice with email and password, with a passkey (fingerprint, face, security key) or the code of an authenticator app. It holds in every app, with recovery codes for when you lose your phone', 'Verifica in due passaggi: nelle impostazioni, in Account, puoi chiedere una seconda conferma quando entri in SavOffice con email e password, con una passkey (impronta, volto, chiave di sicurezza) o il codice di un’app. Vale in tutte le app, con codici di recupero se perdi il telefono'],
    ],
  },
  {
    v: '1.3.14', date: '2026-12-15', items: [
      ['Home: drag a file from your device (SAVWHI) and drop it anywhere on the page to open it; also without an account, for this visit only', 'Home: trascina un file dal dispositivo (SAVWHI) e rilascialo in qualsiasi punto della pagina per aprirlo; anche senza account, solo per questa visita'],
    ],
  },
  {
    v: '1.3.13', date: '2026-12-14', items: [
      ['Sharing window: the same in every app of SavOffice — «People», «Email address», the permission and «Share» with its icon, then the people with the owner first, and «Done»', 'Finestra di condivisione: uguale in tutte le app di SavOffice — «Persone», «Indirizzo email», il permesso e «Condividi» con la sua icona, poi le persone con il proprietario per primo, e «Fatto»'],
      ['«Scheduled» is always blue; when an access reaches its end the person stays in the list as «Expired» (in red) and can no longer open it: change the times to give it back, or remove them', '«Programmato» è sempre azzurro; quando un accesso arriva alla fine la persona resta nell’elenco come «Scaduto» (in rosso) e non può più aprirlo: cambia gli orari per ridarglielo, oppure toglila'],
      ['Sharing window: in a narrow window «From» and «Until» go one under the other, so the dates are no longer cut short', 'Finestra di condivisione: se la finestra è stretta, «Dal» e «Fino al» vanno uno sotto l’altro, così le date non sono più tagliate'],
    ],
  },
  {
    v: '1.3.12', date: '2026-12-13', items: [
      ['Sharing with a person: choose whether to send them an email, and schedule the access — from a day and time and/or until a day and time, on the half hour. Before the start it is not shared with them at all and the email, if chosen, leaves only when the access starts; at the end they lose it. The times can be changed under the name of each person', 'Condivisione con una persona: scegli se inviarle un’email e programma l’accesso, da un giorno e un’ora e/o fino a un giorno e un’ora, a scaglioni di mezz’ora. Prima dell’inizio non le è condiviso affatto e l’email, se scelta, parte solo quando l’accesso inizia; alla fine lo perde. Gli orari si cambiano sotto il nome di ogni persona'],
      ['Sharing a board: the person can now get an email that tells them, with a button that opens it', 'Condivisione di una lavagna: la persona ora può ricevere un’email che la avvisa, con un pulsante che la apre'],
    ],
  },
  {
    v: '1.3.11', date: '2026-12-12', items: [
      ['“Save a copy in SavDrive”: when a file with the same name is already in My drive, you are asked whether to replace it or keep both (before, a numbered copy was always made)', '«Salva una copia in SavDrive»: se in Il mio drive c’è già un file con lo stesso nome, ti viene chiesto se sostituirlo o mantenere entrambi (prima veniva sempre creata una copia numerata)'],
    ],
  },
  {
    v: '1.3.10', date: '2026-12-12', items: [
      ['Icons: the same drawing in every SavOffice app (some apps drew the account, the look, the trash and other common icons in another way)', 'Icone: lo stesso disegno in tutte le app di SavOffice (alcune app disegnavano l’account, l’aspetto, il cestino e altre icone comuni in un altro modo)'],
    ],
  },
  {
    v: '1.3.9', date: '2026-12-12', items: [
      ['Settings: «Ways to sign in» has the icon of signing in (the shield is the one of the admin area), Sharing the one of sharing, the new items the one of «New», «All options» the one of the custom options', 'Impostazioni: «Modi per entrare» ha l’icona dell’accesso (lo scudo è quella dell’area di amministrazione), Condivisione quella del condividere, i nuovi elementi quella di «Nuovo», «Tutte le opzioni» quella delle opzioni personalizzate'],
    ],
  },
  {
    v: '1.3.8', date: '2026-12-11', items: [
      ['Settings: the same icons, descriptions and back button as in the other SavOffice apps; the note on the account says it is the one of SavOffice', 'Impostazioni: le stesse icone, le stesse descrizioni e lo stesso pulsante per tornare indietro delle altre app di SavOffice; la nota sull’account dice che è quello di SavOffice'],
    ],
  },
  {
    v: '1.3.7', date: '2026-12-11', items: [
      ['Side menu: the right click (or a long press) on a section opens it, pins it or moves it to «More sections», or opens the window that customises the home; on «More sections» it expands or collapses it', 'Menu laterale: il clic destro (o una pressione prolungata) su una sezione la apre, la fissa o la sposta in «Altre sezioni», oppure apre la finestra che personalizza la home; su «Altre sezioni» la espande o la comprime'],
      ['Home: choose which sections are pinned in the side menu and in which order (Settings › Sections of the home); the others stay under «More sections». New section: Recent, the boards opened lately, yours and the ones shared with you (not pinned at first)', 'Home: scegli quali sezioni sono fissate nel menu laterale e in che ordine (Impostazioni › Sezioni della home); le altre restano in «Altre sezioni». Nuova sezione: Recenti, le lavagne aperte di recente, tue e condivise con te (non fissata all’inizio)'],
      ['Menus: a board of the home has «Open» in its ⋮ menu (and in its right click); on the board the right click also has «Edit the text» for a text or a sticky note, «Select all», «Insert a picture» and the keys of each action, and on a read-only board it offers only what does not change it. The same icon for the same action in every app (open, download, delete forever, select all, keyboard shortcuts…)', 'Menu: una lavagna della home ha «Apri» nel suo menu ⋮ (e nel clic destro); sulla lavagna il clic destro ha anche «Modifica il testo» per un testo o un foglietto, «Seleziona tutto», «Inserisci un’immagine» e i tasti di ogni azione, e su una lavagna in sola lettura offre solo ciò che non la modifica. La stessa icona per la stessa azione in tutte le app (apri, scarica, elimina per sempre, seleziona tutto, scorciatoie da tastiera…)'],
    ],
  },
  {
    v: '1.3.6', date: '2026-12-11', items: [
      ['The top bar has the button that searches a command (⌘), next to the SavOffice apps: it opens the same search as ⌘J / Ctrl+J, with a mouse or a finger too. On phones it is in the menu of the long press', 'La barra in alto ha il pulsante che cerca un comando (⌘), accanto alle app di SavOffice: apre la stessa ricerca di ⌘J / Ctrl+J, anche con il mouse o con un dito. Sui telefoni è nel menu della pressione prolungata'],
    ],
  },
  {
    v: '1.3.5', date: '2026-12-11', items: [
      ['Insert media has a SavPhotos tab: your photos, favourites and albums, with a search by file name; one press inserts a photo (or choose several where the app takes more), and HEIC and TIFF photos arrive as JPEG', 'Inserisci media ha una scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome del file; un tocco inserisce una foto (o se ne scelgono più d’una dove l’app ne accetta di più), e le foto HEIC e TIFF arrivano come JPEG'],
    ],
  },
  {
    v: '1.3.4', date: '2026-12-10', items: [
      ['When your SavOffice space is running out (5% left, at least 50 MB) or is full, a note at the bottom says so in every app, with the way to SavDrive to free some; closed, it comes back the next day', 'Quando il tuo spazio di SavOffice sta per finire (resta il 5%, almeno 50 MB) o è pieno, una nota in basso lo dice in tutte le app, con il modo per liberarne in SavDrive; chiusa, torna il giorno dopo'],
    ],
  },
  {
    v: '1.3.3', date: '2026-12-09', items: [
      ['The SavOffice apps can be put in your own order: the pencil next to “Find an app…” in the grid of the apps, then drag them (or Space and the arrows); “Alphabetical order” goes back. The order is kept with your account and is the same in every app and in SavOffice for Mac', 'Le app di SavOffice si possono mettere nell’ordine che vuoi: la matita accanto a «Cerca un’app…» nella griglia delle app, poi trascinale (o Spazio e le frecce); «Ordine alfabetico» torna indietro. L’ordine resta salvato nel tuo account ed è lo stesso in tutte le app e in SavOffice per Mac'],
    ],
  },
  {
    v: '1.3.2', date: '2026-12-09', items: [
      ['New colour: SavWhiteboard is now light grey — the icon, the buttons, the links and the light and dark themes — as part of the new colours of SavOffice, whose logo now has the colours of SavDocuments, SavSpreadsheets and SavPresentations', 'Nuovo colore: SavWhiteboard ora è grigio chiaro — l’icona, i pulsanti, i link e i temi chiaro e scuro — nei nuovi colori di SavOffice, il cui logo ora ha i colori di SavDocuments, SavSpreadsheets e SavPresentations'],
    ],
  },
  {
    v: '1.3.1', date: '2026-12-09', items: [
      ['Undo in the home: moving a board to the trash, restoring it, renaming it, duplicating it and its star say what was done with «Undo»; «Recent actions» (the clock button next to the view) lists what was done in this visit, each undoable on its own, and ⌘/Ctrl+Z undoes the last one while the list of boards is on screen (inside a board ⌘/Ctrl+Z stays the undo of the board). Deleting for ever and emptying the trash are listed but cannot be undone', 'Annulla nella home: spostare una lavagna nel cestino, ripristinarla, rinominarla, duplicarla e la sua stella dicono cosa è stato fatto con «Annulla»; «Azioni recenti» (il pulsante con l’orologio accanto alla vista) elenca ciò che è stato fatto in questa visita, ognuna annullabile da sola, e ⌘/Ctrl+Z annulla l’ultima mentre l’elenco delle lavagne è sullo schermo (dentro una lavagna ⌘/Ctrl+Z resta l’annulla della lavagna). Eliminare per sempre e svuotare il cestino sono elencati ma non si possono annullare'],
      ['Sharing: removing a person from a board asks first, with the same window as the other apps of SavOffice, and can then be undone (the person comes back with the same permission, without a new email). The share button says «Manage sharing» once the board is shared with someone', 'Condivisione: togliere una persona da una lavagna chiede prima conferma, con la stessa finestra delle altre app di SavOffice, e poi si può annullare (la persona torna con lo stesso permesso, senza una nuova email). Il pulsante di condivisione dice «Gestisci la condivisione» quando la lavagna è già condivisa con qualcuno'],
    ],
  },
  {
    v: '1.3.0', date: '2026-12-08', items: [
      ['Starred: press the star of a board in the home, yours or one shared with you, to find it in «Starred», in the side menu (on phones in the bar at the bottom), as in SavDocuments and SavPresentations. The star is only yours: the others do not see it', 'Preferiti: premi la stella di una lavagna nella home, tua o condivisa con te, per ritrovarla in «Preferiti», nel menu a lato (sui telefoni nella barra in basso), come in SavDocuments e SavPresentations. La stella è solo tua: gli altri non la vedono'],
    ],
  },
  {
    v: '1.2.5', date: '2026-12-02', items: [
      ['Use it without an account: «Use it without an account» on the first page starts a new board or opens a .savwhi file of the device. As a guest nothing is saved (no server, nothing kept in the browser): download the board (.savwhi, PNG, SVG or PDF) before closing the page. Pictures come only from the device and stay inside the board; sharing, the free portals and the other apps need an account. Creating the account or signing in from the bar brings the open board into the account', 'Usala senza account: «Usala senza account» nella prima pagina inizia una nuova lavagna o apre un file .savwhi del dispositivo. Come ospite niente viene salvato (niente server, niente conservato nel browser): scarica la lavagna (.savwhi, PNG, SVG o PDF) prima di chiudere la pagina. Le immagini arrivano solo dal dispositivo e restano dentro la lavagna; condivisione, portali liberi e le altre app richiedono un account. Creando l’account o accedendo dalla barra la lavagna aperta viene portata nell’account'],
      ['Bars: when the buttons do not all fit, «…» at the end shows the others (the bar can still be scrolled)', 'Barre: quando i pulsanti non entrano tutti, «…» in fondo mostra gli altri (la barra si può ancora scorrere)'],
      ['After «Save as PDF» a message offers «Open in SavPdfs»: the PDF opens there, to read it, sign it or edit its pages', 'Dopo «Salva come PDF» un messaggio propone «Apri in SavPdfs»: il PDF si apre lì, per leggerlo, firmarlo o modificarne le pagine'],
      ['«Open in SavDiagrams» (or SavWhiteboard, SavSpreadsheets) on a linked object: the original opens in its app, to change it there', '«Apri in SavDiagrams» (o SavWhiteboard, SavSpreadsheets) su un oggetto collegato: l’originale si apre nella sua app, per modificarlo lì'],
      ['«Detach from the original» on a picture linked to another app of SavOffice: it becomes an ordinary picture, that the original does not change any more', '«Scollega dall’originale» su un’immagine collegata a un’altra app di SavOffice: diventa un’immagine normale, che l’originale non cambia più'],
      ['«Refresh object» on a diagram, a board or a chart inserted from another app of SavOffice: it is drawn again from the original now (it also refreshes itself when the original changes). The button is there only while the original can be reached: if it was deleted or is not shared with you any more, the picture stays as it is', '«Aggiorna oggetto» su un diagramma, una lavagna o un grafico inseriti da un’altra app di SavOffice: viene ridisegnato adesso dall’originale (si aggiorna anche da solo quando l’originale cambia). Il pulsante c’è solo finché l’originale è raggiungibile: se è stato eliminato o non è più condiviso con te, l’immagine resta com’è'],
      ['«Insert media»: the spreadsheets of the SavSpreadsheets tab are shown with a preview of their first sheet, and diagrams and boards that had no small picture yet get one', '«Inserisci media»: i fogli di calcolo della scheda SavSpreadsheets si vedono con l’anteprima del primo foglio, e diagrammi e lavagne ancora senza miniatura ne hanno una'],
      ['Diagrams of SavDiagrams, boards of SavWhiteboard and charts of SavSpreadsheets stay linked to their source: when it changes there, they are drawn again here when the page opens or its window comes back. If the source cannot be reached (deleted, not shared, offline, a file opened elsewhere) the last picture stays. Print and PDF are static; the file of the app keeps both the link and the picture', 'Diagrammi di SavDiagrams, lavagne di SavWhiteboard e grafici di SavSpreadsheets restano collegati alla loro fonte: quando cambiano lì, vengono ridisegnati qui all’apertura della pagina o al ritorno sulla sua finestra. Se la fonte non è raggiungibile (eliminata, non più condivisa, offline, un file aperto altrove) resta l’ultima immagine. Stampa e PDF sono statici; il file dell’app conserva sia il collegamento sia l’immagine'],
      ['A board can be put in SavDocuments, SavBooks, SavPresentations, SavNotebooks and SavSpreadsheets and stays linked: what is changed here shows there too', 'Una lavagna può essere messa in SavDocuments, SavBooks, SavPresentations, SavNotebooks e SavSpreadsheets e resta collegata: ciò che si cambia qui si vede anche lì'],
      ['Right-click menu of the selected elements: «Cut» and «Paste», next to «Copy»', 'Menu del clic destro degli elementi selezionati: «Taglia» e «Incolla», accanto a «Copia»'],
      ['«Insert media»: one window, the same in every app of SavOffice, for pictures and videos, with an area where files are dropped and the tabs SavDrive, SavDiagrams and SavSpreadsheets; it opens on the tab of the command that was used', '«Inserisci media»: una sola finestra, uguale in tutte le app di SavOffice, per immagini e video, con un’area dove trascinare i file e le schede SavDrive, SavDiagrams e SavSpreadsheets; si apre sulla scheda del comando usato'],
      ['Fixed: a copy left in the browser from a session without network no longer replaces what was drawn afterwards from another device or by other people; only what was changed here is sent', 'Corretto: una copia rimasta nel browser da una sessione senza rete non sostituisce più ciò che è stato disegnato dopo da un altro dispositivo o da altre persone; viene inviato solo ciò che era stato cambiato qui'],
      ['Handwriting with a stylus no longer looks made of dots: the pressure is steady (points that come without one keep the pressure of the one before), the width is evened out along the line, and a line never gets thinner than the screen can draw', 'La scrittura con la penna non sembra più fatta di puntini: la pressione è regolare (i punti che arrivano senza pressione tengono quella del punto prima), lo spessore è uniformato lungo il tratto e una linea non diventa mai più sottile di quanto lo schermo sa disegnare'],
      ['The pencil is a softer, lighter line without its grain, whose holes broke thin lines and slowed everything down', 'La matita è una linea più morbida e chiara, senza la grana, i cui buchi spezzavano le linee sottili e rallentavano tutto'],
      ['Erasing on a full board is several times faster: the pieces of a cut stroke go straight to their place (every item of the board was put in order again at each frame), and the board is measured once per press instead of at every point', 'Cancellare su una lavagna piena è molte volte più veloce: i pezzi di un tratto tagliato vanno subito al loro posto (a ogni fotogramma veniva rimesso in ordine ogni elemento della lavagna) e la lavagna si misura una volta per pressione invece che a ogni punto'],
      ['«Save a copy in SavDrive» is in the ⋮ menu; the cloud button is there only for a board opened from SavDrive', '«Salva una copia in SavDrive» è nel menu ⋮; il pulsante con la nuvola c’è solo per una lavagna aperta da SavDrive'],
    ],
  },
  {
    v: '1.2.4', date: '2026-11-28', items: [
      ['“More” and the other action sheets are now the action sheet of SavComponents: drag its handle down to close it, the place shown marked with a tick', '«Altro» e gli altri fogli di azioni sono ora il foglio di azioni di SavComponents: trascina la maniglia in giù per chiuderlo, la sezione mostrata segnata con una spunta'],
    ],
  },
  {
    v: '1.2.3', date: '2026-11-28', items: [
      ['Fixed: the sheets that rise from the bottom on phones (menus, action sheets) reach the edges of the screen, without a strip along the sides', 'Corretto: i fogli che salgono dal basso sui telefoni (menu, fogli di azioni) arrivano ai bordi dello schermo, senza una striscia ai lati'],
    ],
  },
  {
    v: '1.2.2', date: '2026-11-28', items: [
      ['On phones and tablets the places are in the bar at the bottom, as in every app of SavOffice; when they do not all fit, “More” opens an action sheet with the others', 'Su telefoni e tablet le sezioni sono nella barra in basso, come in ogni app di SavOffice; quando non ci stanno tutte, «Altro» apre un foglio di azioni con le altre'],
    ],
  },
  {
    v: '1.2.1', date: '2026-11-28', items: [
      ['Faster on tablets: the stroke being drawn and the circle of the eraser are on a layer of their own, so the board is not painted again at every movement; the small preview waits until the pen is lifted, and the eraser does less work on touch screens', 'Più veloce sui tablet: il tratto che stai disegnando e il cerchio della gomma stanno su un livello a parte, così la lavagna non viene ridisegnata a ogni movimento; la piccola anteprima aspetta che il pennino si sollevi, e la gomma lavora meno sugli schermi touch'],
      ['Keyboard shortcuts: a letter is never a shortcut by itself any more, only with ⌥⇧ (Alt+Shift), so typing or a key pressed by mistake does nothing; the arrows, / and ? work as before', 'Scorciatoie da tastiera: una lettera da sola non è più mai una scorciatoia, solo con ⌥⇧ (Alt+Shift), così scrivere o premere un tasto per sbaglio non fa nulla; frecce, / e ? funzionano come prima'],
      ['Customise the bars: the preview scrolls when the bar is long and shows “Title” instead of the name of the file; on phones and tablets the list scrolls with a finger (the handle moves the rows)', 'Personalizza le barre: l’anteprima scorre quando la barra è lunga e mostra «Titolo» invece del nome del file; su telefoni e tablet l’elenco scorre con il dito (la maniglia sposta le righe)'],
    ],
  },
  {
    v: '1.2.0', date: '2026-11-28', items: [
      ['Faster writing and erasing, also with long strokes; the palm resting on the screen no longer stops the stylus or moves the board, and a stylus that lands after the palm writes at once', 'Scrittura e cancellazione più veloci, anche con tratti lunghi; il palmo appoggiato sullo schermo non ferma più il pennino né sposta la lavagna, e il pennino che si appoggia dopo il palmo scrive subito'],
      ['New boards to start from: corkboard, night grid, mint dots, cream lines and isometric slate', 'Nuove lavagne da cui partire: bacheca di sughero, quadretti notte, puntini menta, righe crema e ardesia isometrica'],
      ['Boards together: share a board with other people, who can draw and write on it at the same time as you (or only look at it); their changes appear by themselves, and you see who is there; the same goes for your own devices (write on a tablet, watch it on the computer)', 'Lavagne insieme: condividi una lavagna con altre persone, che possono disegnare e scrivere insieme a te nello stesso momento (o solo guardarla); le loro modifiche compaiono da sole, e vedi chi c’è; lo stesso vale per i tuoi dispositivi (scrivi dal tablet, guardi dal computer)'],
      ['A precise eraser: it cuts only the part of a stroke it passes over, even with thick lines and fast movements; its circle follows the pointer while erasing, and with a finger it also shows above it, so you see how big it is (and in the middle of the page when you choose a size)', 'Una gomma precisa: cancella solo la parte del tratto su cui passa, anche con linee spesse e movimenti veloci; il suo cerchio segue il puntatore mentre cancelli e, con il dito, compare anche sopra di esso, così ne vedi la grandezza (e al centro della pagina quando scegli una misura)'],
      ['Tablets and iPad: a long tap no longer selects the text of the page, the zoom no longer covers the tools, and the Pencil no longer writes into a text field left open', 'Tablet e iPad: un tocco lungo non seleziona più il testo della pagina, lo zoom non copre più gli strumenti e la Pencil non scrive più in un campo di testo rimasto aperto'],
      ['A smarter search of actions (⌘J): besides the commands it finds every option of the page (the items of its menus, its switches, the choices of its lists, its tabs) and what the thing chosen can do, as its right click', 'Una ricerca delle azioni più intelligente (⌘J): oltre ai comandi trova ogni opzione della pagina (le voci dei suoi menu, gli interruttori, le scelte degli elenchi, le schede) e cosa si può fare con ciò che è selezionato, come col clic destro'],
      ['Right click: the app’s own menu everywhere instead of the browser’s, with the actions of what is under the pointer (the ⋮ of a card or a row), of links, of the text and of the fields; Shift + right click still opens the browser’s menu. On phones and tablets a long press opens it; it never takes the focus from the text you are writing', 'Clic destro: il menu dell’app ovunque al posto di quello del browser, con le azioni di ciò che è sotto il puntatore (il ⋮ di una scheda o di una riga), dei collegamenti, del testo e dei campi; Maiusc + clic destro apre ancora il menu del browser. Su telefoni e tablet si apre con una pressione prolungata; non toglie mai il cursore dal testo che stai scrivendo'],
      ['Bars of your own (⋮ → Customise the bars): the title bar and the tools, with the buttons you choose, in your order and with the spaces you want, seeing a preview; it follows your account', 'Barre tutte tue (⋮ → Personalizza le barre): barra del titolo e strumenti con i pulsanti che scegli, nell’ordine e con gli spazi che vuoi, vedendone l’anteprima; segue il tuo account'],
    ],
  },
  {
    v: '1.1.0', date: '2026-11-26', items: [
      ['Pictures as in SavPresentations: up to 15 MB, your own pictures, and a search of free portals (Openverse, Wikimedia Commons…)', 'Immagini come in SavPresentations: fino a 15 MB, le tue immagini e la ricerca nei portali liberi (Openverse, Wikimedia Commons…)'],
      ['The source of a picture can be written under it, and it always is when the licence asks for it', 'La fonte di un’immagine si può scrivere sotto di essa, e c’è sempre quando la licenza lo chiede'],
    ],
  },
  {
    v: '1.0.0', date: '2026-11-26', items: [
      ['First version: a board without edges that grows in every direction, with pen, pencil, highlighter, eraser and laser pointer', 'Prima versione: una lavagna senza bordi che cresce in ogni direzione, con penna, matita, evidenziatore, gomma e puntatore laser'],
      ['Dots, squares, lines or isometric dots as a watermark, on any background colour (blackboard too)', 'Puntini, quadretti, righe o puntini isometrici come filigrana, su qualsiasi colore di sfondo (anche lavagna nera)'],
      ['Typed text, sticky notes, shapes, arrows and pictures, which can be selected, moved, resized and put in order', 'Testo digitato, foglietti, forme, frecce e immagini, che si selezionano, spostano, ridimensionano e mettono in ordine'],
      ['Pressure of the pen, two fingers to move and zoom; with a stylus, the finger only moves the board', 'Pressione della penna, due dita per spostare e ingrandire; con un pennino il dito sposta soltanto la lavagna'],
      ['.savwhi files (the format of SavWhiteboard), PNG, SVG and PDF; the same account as SavSchedules and SavCalendar', 'File .savwhi (il formato di SavWhiteboard), PNG, SVG e PDF; lo stesso account di SavSchedules e SavCalendar'],
    ],
  },
];
