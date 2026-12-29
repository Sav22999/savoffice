/** The version of SavPdfs (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '1.1.5';

export const CHANGES = [
  {
    v: '1.1.5', date: '2026-12-29', items: [
      ['In the app for phones and tablets the arrow at the top left goes back to the list of the PDFs, and the back of the device closes first what is open over the pages: a panel, a list, a window', 'Nell’app per telefoni e tablet la freccia in alto a sinistra torna all’elenco dei PDF, e l’indietro del dispositivo chiude prima ciò che è aperto sopra le pagine: un pannello, un elenco, una finestra'],
      ['In the app for phones and tablets the words of a PDF can be chosen by holding them, to copy or highlight them', 'Nell’app per telefoni e tablet le parole di un PDF si scelgono tenendole premute, per copiarle o evidenziarle'],
      ['In the app for phones «Save» and «Done» are always in sight at the top while you edit', 'Nell’app per telefoni «Salva» e «Fine» sono sempre in vista in alto mentre modifichi'],
      ['With a finger the pages are moved by their handle, so the list can be scrolled; while you draw or write on the page, two fingers move it', 'Con il dito le pagine si spostano dalla loro maniglia, così l’elenco si può scorrere; mentre disegni o scrivi sulla pagina, due dita la spostano'],
      ['If you go back with changes not saved and choose to stay, going back again asks once more instead of leaving the app', 'Se torni indietro con modifiche non salvate e scegli di restare, tornare ancora indietro lo chiede di nuovo invece di uscire dall’app'],
      ['The window of the zoom takes any number, no longer only the multiples of 5', 'La finestra dello zoom accetta qualsiasi numero, non più solo i multipli di 5'],
    ],
  },
  {
    v: '1.1.4', date: '2026-12-29', items: [
      ['In the search of actions there are also «Add to favourites»', 'Nella ricerca delle azioni ci sono anche «Aggiungi ai preferiti»'],
      ['The search of actions (⌘J or Ctrl+J) finds each section of the settings, also by the names of what is in it, and opens also while you write in a field; the actions of a menu carry the name of what they act on', 'La ricerca delle azioni (⌘J o Ctrl+J) trova ogni sezione delle impostazioni, anche dai nomi di ciò che contiene, e si apre anche mentre scrivi in un campo; le azioni di un menu portano il nome di ciò su cui agiscono'],
    ],
  },
  {
    v: '1.1.3', date: '2026-12-29', items: [
      ['PDFs protected by a password are encrypted by the browser itself; in SavOffice for iPhone, iPad and Mac, by the system', 'I PDF protetti da password sono cifrati dal browser stesso; in SavOffice per iPhone, iPad e Mac, dal sistema'],
    ],
  },
  {
    v: '1.1.2', date: '2026-12-28', items: [
      ['The page you see before signing in is new: in the installed app it is a few screens to swipe, with «Sign in» and «Start for free» always at hand; on the web it is a page with pictures made for your screen, phone, tablet or computer', 'La pagina che vedi prima di accedere è nuova: nell’app installata sono poche schermate da scorrere, con «Accedi» e «Inizia gratis» sempre a portata di mano; sul web è una pagina con immagini fatte per il tuo schermo, telefono, tablet o computer'],
    ],
  },
  {
    v: '1.1.1', date: '2026-12-28', items: [
      ['The space used reads the same in every app: 500 MB, no longer 524 MB here', 'Lo spazio usato è scritto allo stesso modo in tutte le app: 500 MB, non più 524 MB qui'],
    ],
  },
  {
    v: '1.1.0', date: '2026-12-28', items: [
      ['«Insert media» can search the pictures of the whole web with a key of your own of Brave Search: Settings › Account › Picture and video search. One key works in every app; the guide shows how to get it, step by step', '«Inserisci media» può cercare le immagini di tutto il web con una chiave tua di Brave Search: Impostazioni › Account › Ricerca di immagini e video. Una chiave vale in tutte le app; la guida spiega come averla, passo per passo'],
    ],
  },
  {
    v: '1.0.38', date: '2026-12-28', items: [
      ['A PDF kept in SavDrive opens on every device also after many saves: before, each save from another device wrapped the file once more, until it could not be opened. The PDFs already in that state open again', 'Un PDF tenuto in SavDrive si apre su ogni dispositivo anche dopo molti salvataggi: prima ogni salvataggio da un altro dispositivo avvolgeva il file un’altra volta, finché non si apriva più. I PDF già in quello stato si aprono di nuovo'],
      ['Opening «Pages and outline» no longer moves the page up under the top of the window', 'Aprire «Pagine e indice» non sposta più la pagina verso l’alto, sotto il bordo della finestra'],
      ['On a phone «New» is a round button at the bottom right, easy to reach with the thumb and always there while you scroll; on tablets and computers it stays where it was', 'Sul telefono «Nuovo» è un pulsante tondo in basso a destra, comodo da raggiungere con il pollice e sempre visibile mentre scorri; su tablet e computer resta dov’era'],
      ['On a phone the pages no longer end with a footer: the language, what’s new, the privacy notice and the terms are in the menu of your picture, at the top right', 'Sul telefono le pagine non finiscono più con un piè di pagina: la lingua, le novità, la privacy e i termini sono nel menu della tua immagine, in alto a destra'],
    ],
  },
  {
    v: '1.0.37', date: '2026-12-21', items: [
      ['In English the stars are now called favourites: «Add to favourites», «Remove from favourites» and the «Favourites» list, as «Preferiti» in Italian', 'In inglese le stelle ora si chiamano favourites: «Add to favourites», «Remove from favourites» e l’elenco «Favourites», come «Preferiti» in italiano'],
    ],
  },
  {
    v: '1.0.36', date: '2026-12-21', items: [
      ['While a screen loads you now see its shape in soft grey (your PDFs, the bookmarks, the PDF being opened) instead of a spinner', 'Mentre una schermata si carica ora vedi la sua forma in grigio chiaro (i tuoi PDF, i segnalibri, il PDF che si apre) al posto della rotellina'],
    ],
  },
  {
    v: '1.0.35', date: '2026-12-21', items: [
      ['Your changes to a PDF kept in SavDrive no longer write over a newer version saved meanwhile (by somebody you share it with, or by you on another device or window): you choose to keep both (the PDF goes on in its copy), replace (what it had stays as a version) or discard yours (the PDF opens as it is now)', 'Le tue modifiche a un PDF conservato in SavDrive non scrivono più sopra una versione più recente salvata nel frattempo (da chi lo condivide con te, o da te su un altro dispositivo o in un’altra finestra): scegli se mantenere entrambi (il PDF continua nella sua copia), sostituire (il contenuto di prima resta come versione) o scartare le tue (il PDF si apre com’è ora)'],
    ],
  },
  {
    v: '1.0.34', date: '2026-12-20', items: [
      ['The time left of the uploads is rounded as in the menu bar of SavOffice for Mac: to 5 s, to 10 s, then to the minute, so it no longer jumps second by second', 'Il tempo rimasto dei caricamenti è arrotondato come nella barra dei menu di SavOffice per Mac: a 5 s, a 10 s, poi al minuto, così non salta più di secondo in secondo'],
    ],
  },
  {
    v: '1.0.33', date: '2026-12-20', items: [
      ['The time of the uploads in the same words as the menu bar of SavOffice for Mac: «Going for 3 min · about 2 min left»', 'Il tempo dei caricamenti con le stesse parole della barra dei menu di SavOffice per Mac: «In corso da 3 min · ancora circa 2 min»'],
    ],
  },
  {
    v: '1.0.32', date: '2026-12-20', items: [
      ['A PDF of SavDrive shows .PDF after its name: pressed, it says it stays a PDF and what only a .savpdf keeps, and can convert it; a .savpdf opened from SavDrive now saves your changes back into it, and renaming keeps it a .savpdf', 'Un PDF di SavDrive mostra .PDF dopo il nome: premuto, spiega che resta un PDF e cosa tiene solo un .savpdf, e può convertirlo; un .savpdf aperto da SavDrive ora riceve le modifiche, e rinominandolo resta un .savpdf'],
    ],
  },
  {
    v: '1.0.31', date: '2026-12-19', items: [
      ['Night hours as 21:00 CET; dates in British English; no focus ring when a window opens by click, one close button on phone menus', 'Orari della notte come 21:00 CET; date inglesi in formato britannico; nessun riquadro di focus quando una finestra si apre con un clic, un solo pulsante di chiusura nei menu del telefono'],
    ],
  },
  {
    v: '1.0.30', date: '2026-12-19', items: [
      ['All tools in a window over the home; tools on one of your PDFs work again; Move to the trash in ⋮; soft Edit; the logo on tablets (the arrow only on phones); 24-hour times; Star wording', 'Tutti gli strumenti in una finestra sopra la home; gli strumenti su un tuo PDF funzionano di nuovo; Sposta nel cestino in ⋮; Modifica tenue; il logo sui tablet (la freccia solo sui telefoni); orari a 24 ore; dicitura Aggiungi ai preferiti'],
    ],
  },
  {
    v: '1.0.29', date: '2026-12-19', items: [
      ['The arrow before the logo is gone: the logo takes you home (on narrow screens the arrow stays, where the logo is hidden)', 'Niente più freccia prima del logo: ci porta il logo (sugli schermi stretti la freccia resta, dove il logo non c\'è)'],
    ],
  },
  {
    v: '1.0.28', date: '2026-12-19', items: [
      ['Buttons and messages use the same words as the rest of SavOffice («Unstar», «Starred», «Nothing starred yet»…)', 'Pulsanti e messaggi usano le stesse parole del resto di SavOffice («Ancora nessun preferito», «Nessun risultato», «Svuota il cestino»…)'],
    ],
  },
  {
    v: '1.0.27', date: '2026-12-19', items: [
      ['Properties: the size in KB or MB, with a comma in Italian; the sizes of Compress too', 'Proprietà: la dimensione in KB o MB, con la virgola in italiano; anche le dimensioni di Comprimi'],
    ],
  },
  {
    v: '1.0.26', date: '2026-12-19', items: [
      ['«Send in SavChats» in the File menu of a PDF: the PDF as it is now opens in SavChats, in testing, where you choose the chat', '«Invia in SavChats» nel menu File di un PDF: il PDF com’è adesso si apre in SavChats, in prova, dove scegli la chat'],
    ],
  },
  {
    v: '1.0.25', date: '2026-12-18', items: [
      ['SavOffice Admin shows the numbers of SavPdfs (Settings › SavPdfs: how many accounts used it and how much it keeps, never what) and the log of what the administrators did in it, kept 7 days', 'SavOffice Admin mostra i numeri di SavPdfs (Impostazioni › SavPdfs: quanti account l’hanno usata e quanto contiene, mai cosa) e il registro di cosa hanno fatto gli amministratori, tenuto 7 giorni'],
    ],
  },
  {
    v: '1.0.24', date: '2026-12-18', items: [
      ['A PDF whose file goes to the trash of SavDrive, from any device, goes to the trash of SavPdfs too, and comes back with it', 'Un PDF il cui file va nel cestino di SavDrive, da qualsiasi dispositivo, va anche nel cestino di SavPdfs e torna con lui'],
    ],
  },
  {
    v: '1.0.23', date: '2026-12-18', items: [
      ['A PDF of SavDrive opened again is the same PDF of the list, not a second one, also when it first came from the device or another browser; if it changed in SavDrive meanwhile, its updated version opens', 'Un PDF di SavDrive aperto di nuovo è lo stesso PDF dell’elenco, non un secondo, anche se la prima volta arrivava dal dispositivo o da un altro browser; se nel frattempo è cambiato in SavDrive, si apre la sua versione aggiornata'],
    ],
  },
  {
    v: '1.0.22', date: '2026-12-18', items: [
      ['Emails: the logo of SavOffice next to the one of SavPdfs, “SavOffice account”, and in the footer who sends them and whose project SavOffice is', 'Email: il logo di SavOffice accanto a quello di SavPdfs, «account SavOffice», e nel piè di pagina chi le invia e di chi è il progetto SavOffice'],
    ],
  },
  {
    v: '1.0.21', date: '2026-12-17', items: [
      ['The menu of a PDF in the list can also remove it from the list (until it is opened again) or always hide it, without deleting it; «Hidden», next to the title, shows what was taken out and puts it back', 'Il menu di un PDF nell’elenco permette anche di rimuoverlo dalla lista (finché non si riapre) o di nasconderlo sempre, senza eliminarlo; «Nascosti», accanto al titolo, mostra quello che è stato tolto e lo rimette'],
    ],
  },
  {
    v: '1.0.20', date: '2026-12-17', items: [
      ['The window of a comment or a note can be small, medium or large, with S, M and L next to its title: the last size chosen holds for all of them', 'La finestra di un commento o di una nota può essere piccola, media o grande, con S, M e L accanto al titolo: l’ultima dimensione scelta vale per tutte'],
    ],
  },
  {
    v: '1.0.19', date: '2026-12-17', items: [
      ['Highlights: besides the four colours, any other one; the last one you chose stays in the bar', 'Evidenziazioni: oltre ai quattro colori, qualsiasi altro; l’ultimo scelto resta nella barra'],
      ['⌘F (Ctrl+F on Windows and Linux) goes to the search of the app; pressed again, it opens the one of the browser', '⌘F (Ctrl+F su Windows e Linux) porta alla ricerca dell’app; premuto di nuovo apre quella del browser'],
    ],
  },
  {
    v: '1.0.18', date: '2026-12-17', items: [
      ['PDFs protected by a password can now be edited too, filled in and annotated, not only read: give the password once, and when you save them they stay protected with the same passwords and the same limits. All the encryptions with a password are opened, from RC4 40 bit to AES-256', 'I PDF protetti da password ora si possono anche modificare, compilare e annotare, non solo leggere: dai la password una volta e, quando li salvi, restano protetti con le stesse password e gli stessi limiti. Si aprono tutte le cifrature con password, da RC4 a 40 bit ad AES-256'],
      ['New tool «Protect PDF»: a password to open it and, if you want, what others can do with it (print, copy, change, add notes), with AES-256 or an older encryption', 'Nuovo strumento «Proteggi PDF»: una password per aprirlo e, se vuoi, che cosa gli altri possono farci (stampare, copiare, modificare, aggiungere note), con AES-256 o una cifratura più vecchia'],
      ['New tool «Remove password»: from a protected PDF, whose password you know, one that opens without it', 'Nuovo strumento «Rimuovi password»: da un PDF protetto, di cui conosci la password, uno che si apre senza'],
      ['Fixed: from a protected PDF the tools (merge, split and the others) made a PDF with blank pages', 'Corretto: da un PDF protetto gli strumenti (unisci, dividi e gli altri) creavano un PDF con le pagine bianche'],
    ],
  },
  {
    v: '1.0.17', date: '2026-12-16', items: [
      ['Two-step verification: in the settings, under Account, you can ask for a second confirmation when you sign in to SavOffice with email and password, with a passkey (fingerprint, face, security key) or the code of an authenticator app. It holds in every app, with recovery codes for when you lose your phone', 'Verifica in due passaggi: nelle impostazioni, in Account, puoi chiedere una seconda conferma quando entri in SavOffice con email e password, con una passkey (impronta, volto, chiave di sicurezza) o il codice di un’app. Vale in tutte le app, con codici di recupero se perdi il telefono'],
    ],
  },
  {
    v: '1.0.16', date: '2026-12-15', items: [
      ['A PDF dragged onto the page shows the same panel as in the other SavOffice apps, with the kinds of file you can drop', 'Un PDF trascinato nella pagina mostra lo stesso riquadro delle altre app di SavOffice, con i tipi di file che puoi rilasciare'],
    ],
  },
  {
    v: '1.0.15', date: '2026-12-14', items: [
      ['New tool «Convert with SavConverter»: the PDF opens in SavConverter, to turn it into Word, text, pictures or a PDF whose text you can search', 'Nuovo strumento «Converti con SavConverter»: il PDF si apre in SavConverter, per trasformarlo in Word, testo, immagini o in un PDF in cui cercare il testo'],
    ],
  },
  {
    v: '1.0.14', date: '2026-12-13', items: [
      ['Upload panel: it never gets taller than the window, so its title and Close are always visible', 'Pannello dei caricamenti: non diventa mai più alto della finestra, così il titolo e Chiudi restano sempre visibili'],
    ],
  },
  {
    v: '1.0.13', date: '2026-12-12', items: [
      ['SavOffice for Mac, Windows and Linux: the PDFs being uploaded to SavDrive show in the icon of the menu bar or tray, as the uploads of SavDrive and SavPhotos', 'SavOffice per Mac, Windows e Linux: i PDF in caricamento in SavDrive compaiono nell’icona della barra dei menu o dell’area di notifica, come i caricamenti di SavDrive e SavPhotos'],
    ],
  },
  {
    v: '1.0.12', date: '2026-12-12', items: [
      ['“Save a copy in SavDrive”: when a file with the same name is already in My drive, you are asked whether to replace it or keep both (before, a numbered copy was always made)', '«Salva una copia in SavDrive»: se in Il mio drive c’è già un file con lo stesso nome, ti viene chiesto se sostituirlo o mantenere entrambi (prima veniva sempre creata una copia numerata)'],
    ],
  },
  {
    v: '1.0.11', date: '2026-12-12', items: [
      ['Open many PDFs at once, or a whole folder of them (New › Open a folder of PDFs, or drag them onto the page): they go into SavDrive, in the folder SavPdfs with their folders, and into your PDFs, with a panel that shows each one travelling', 'Apri molti PDF insieme, o un’intera cartella (Nuovo › Apri una cartella di PDF, oppure trascinali sulla pagina): vanno in SavDrive, nella cartella SavPdfs con le loro cartelle, e tra i tuoi PDF, con un pannello che mostra ciascuno in caricamento'],
      ['Before they are uploaded, PDFs and folders already in SavDrive are asked about once: skip, keep both or replace (as in SavDrive)', 'Prima del caricamento, per PDF e cartelle già in SavDrive viene chiesto una volta sola cosa fare: saltare, mantenere entrambi o sostituire (come in SavDrive)'],
      ['A PDF opened from the device with the name of one already in SavDrive is no longer saved there as a copy without asking: you choose whether to replace it, keep both or not keep it in SavDrive. Its upload shows in the same panel', 'Un PDF aperto dal dispositivo con il nome di uno già in SavDrive non viene più salvato lì come copia senza chiedere: scegli se sostituirlo, mantenere entrambi o non conservarlo in SavDrive. Il suo caricamento compare nello stesso pannello'],
    ],
  },
  {
    v: '1.0.10', date: '2026-12-12', items: [
      ['Icons: the same drawing in every SavOffice app (some apps drew the account, the look, the trash and other common icons in another way)', 'Icone: lo stesso disegno in tutte le app di SavOffice (alcune app disegnavano l’account, l’aspetto, il cestino e altre icone comuni in un altro modo)'],
    ],
  },
  {
    v: '1.0.9', date: '2026-12-12', items: [
      ['Settings: «Ways to sign in» has the icon of signing in (the shield is the one of the admin area), Sharing the one of sharing, the new items the one of «New», «All options» the one of the custom options', 'Impostazioni: «Modi per entrare» ha l’icona dell’accesso (lo scudo è quella dell’area di amministrazione), Condivisione quella del condividere, i nuovi elementi quella di «Nuovo», «Tutte le opzioni» quella delle opzioni personalizzate'],
    ],
  },
  {
    v: '1.0.8', date: '2026-12-11', items: [
      ['Settings: the same icons, descriptions and back button as in the other SavOffice apps; the note on the account says it is the one of SavOffice', 'Impostazioni: le stesse icone, le stesse descrizioni e lo stesso pulsante per tornare indietro delle altre app di SavOffice; la nota sull’account dice che è quello di SavOffice'],
    ],
  },
  {
    v: '1.0.7', date: '2026-12-11', items: [
      ['Settings: the same sections, names and order as in the other SavOffice apps', 'Impostazioni: le stesse sezioni, gli stessi nomi e lo stesso ordine delle altre app di SavOffice'],
    ],
  },
  {
    v: '1.0.6', date: '2026-12-11', items: [
      ['Side menu: the right click (or a long press) on a section opens it, pins it or moves it to «More sections», or opens the window that customises the home; on «More sections» it expands or collapses it', 'Menu laterale: il clic destro (o una pressione prolungata) su una sezione la apre, la fissa o la sposta in «Altre sezioni», oppure apre la finestra che personalizza la home; su «Altre sezioni» la espande o la comprime'],
      ['Home: choose which sections are pinned in the side menu and in which order (Settings › Sections of the home); the others stay under «More sections». Recent is now one of the sections you can pin (not pinned at first)', 'Home: scegli quali sezioni sono fissate nel menu laterale e in che ordine (Impostazioni › Sezioni della home); le altre restano in «Altre sezioni». Recenti è ora una delle sezioni che puoi fissare (non fissata all’inizio)'],
      ['The right click (a long press on phones) offers more: on the pages of a PDF, Find, Bookmark the page, Text of the page, Edit, Share, Download, Print and Properties; in the edit mode, Undo, Redo, Save and Delete on the object chosen; on the pages of the side while editing, Duplicate, Rotate, Extract and Delete; on the bookmarks, of the side and of the page Bookmarks. The menu of a PDF of the home follows the usual order (open, change, download, the trash last) and Open has the same icon as in the other apps', 'Il clic destro (una pressione prolungata sui telefoni) offre di più: sulle pagine di un PDF, Trova, Segnalibro sulla pagina, Testo della pagina, Modifica, Condividi, Scarica, Stampa e Proprietà; nella modifica, Annulla, Ripeti, Salva ed Elimina sull’oggetto scelto; sulle pagine a lato durante la modifica, Duplica, Ruota, Estrai ed Elimina; sui segnalibri, a lato e nella pagina Segnalibri. Il menu di un PDF della home segue l’ordine solito (apri, modifica, scarica, il cestino in fondo) e Apri ha la stessa icona delle altre app'],
    ],
  },
  {
    v: '1.0.5', date: '2026-12-11', items: [
      ['The top bar has the button that searches a command (⌘), next to the SavOffice apps: it opens the same search as ⌘J / Ctrl+J, with a mouse or a finger too. On phones it is in the menu of the long press', 'La barra in alto ha il pulsante che cerca un comando (⌘), accanto alle app di SavOffice: apre la stessa ricerca di ⌘J / Ctrl+J, anche con il mouse o con un dito. Sui telefoni è nel menu della pressione prolungata'],
    ],
  },
  {
    v: '1.0.4', date: '2026-12-11', items: [
      ['Insert media has a SavPhotos tab: your photos, favourites and albums, with a search by file name; one press inserts a photo (or choose several where the app takes more), and HEIC and TIFF photos arrive as JPEG', 'Inserisci media ha una scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome del file; un tocco inserisce una foto (o se ne scelgono più d’una dove l’app ne accetta di più), e le foto HEIC e TIFF arrivano come JPEG'],
    ],
  },
  {
    v: '1.0.3', date: '2026-12-10', items: [
      ['When your SavOffice space is running out (5% left, at least 50 MB) or is full, a note at the bottom says so in every app, with the way to SavDrive to free some; closed, it comes back the next day', 'Quando il tuo spazio di SavOffice sta per finire (resta il 5%, almeno 50 MB) o è pieno, una nota in basso lo dice in tutte le app, con il modo per liberarne in SavDrive; chiusa, torna il giorno dopo'],
    ],
  },
  {
    v: '1.0.2', date: '2026-12-09', items: [
      ['The SavOffice apps can be put in your own order: the pencil next to “Find an app…” in the grid of the apps, then drag them (or Space and the arrows); “Alphabetical order” goes back. The order is kept with your account and is the same in every app and in SavOffice for Mac', 'Le app di SavOffice si possono mettere nell’ordine che vuoi: la matita accanto a «Cerca un’app…» nella griglia delle app, poi trascinale (o Spazio e le frecce); «Ordine alfabetico» torna indietro. L’ordine resta salvato nel tuo account ed è lo stesso in tutte le app e in SavOffice per Mac'],
    ],
  },
  {
    v: '1.0.1', date: '2026-12-09', items: [
      ['New colour: SavPdfs is now fire red — the icon, the buttons, the links and the light and dark themes — as part of the new colours of SavOffice, whose logo now has the colours of SavDocuments, SavSpreadsheets and SavPresentations', 'Nuovo colore: SavPdfs ora è rosso fuoco — l’icona, i pulsanti, i link e i temi chiaro e scuro — nei nuovi colori di SavOffice, il cui logo ora ha i colori di SavDocuments, SavSpreadsheets e SavPresentations'],
    ],
  },
  {
    v: '1.0.0', date: '2026-12-02', items: [
      ['Convert a PDF into the other apps: SavNotebooks (each page a sheet to write on), SavPresentations (each page a slide), SavBooks (the text, titles as chapters), SavWhiteboard (the pages on a board) and, as an experiment that may not be precise, SavSpreadsheets (the tables)', 'Converti un PDF nelle altre app: SavNotebooks (ogni pagina un foglio da annotare), SavPresentations (ogni pagina una slide), SavBooks (il testo, i titoli come capitoli), SavWhiteboard (le pagine su una lavagna) e, in via sperimentale e forse non precisa, SavSpreadsheets (le tabelle)'],
      ['«Scan to PDF»: paper pages photographed with the camera, straightened and cleaned, in a PDF of one page or many', '«Scansiona in PDF»: pagine di carta fotografate, raddrizzate e ripulite, in un PDF di una o più pagine'],
      ['Without an account: «Use it without an account» on the first page opens a PDF of the device (to read, fill, sign or edit its pages) or the PDF tools, which then take PDFs from the device; a PDF can also be dragged onto the page. As a guest nothing is saved by itself (the PDF lives only while the page is open: download it) and nothing is kept on the device; a discreet bar invites to create a free account, and what needs one (bookmarks, save in SavDrive…) says so. Signing in or creating the account from there brings the open PDF into the account', 'Senza account: «Usalo senza account» nella prima pagina apre un PDF del dispositivo (da leggere, compilare, firmare o modificarne le pagine) o gli strumenti PDF, che allora prendono i PDF dal dispositivo; si può anche trascinare un PDF sulla pagina. Come ospite niente viene salvato da solo (il PDF vive solo finché la pagina è aperta: scaricalo) e niente resta sul dispositivo; una barra discreta invita a creare un account gratuito, e ciò che ne ha bisogno (segnalibri, salvare in SavDrive…) lo dice. Accedendo o creando l’account da lì, il PDF aperto viene portato nell’account'],
      ['Bars: the classic view is shorter, the grouped one (File, Edit, Insert…) has more buttons; when they do not fit, «…» at the end shows the others. «Customise the bars» has the two views, each with its own buttons', 'Barre: la vista classica è più breve, quella raggruppata (File, Modifica, Inserisci…) ha più pulsanti; quando non entrano, «…» in fondo mostra gli altri. «Personalizza le barre» ha le due viste, ognuna con i suoi pulsanti'],
      ['«PDF tools» with a PDF open too: a tab of the grouped view, ⋮ → Tools and ⌘J, on that PDF', '«Strumenti PDF» anche con un PDF aperto: una scheda della vista raggruppata, ⋮ → Strumenti e ⌘J, su quel PDF'],
      ['New tools: organise, edit and sign, rotate, remove and extract pages, crop margins, page size, pages per sheet, flatten, repair, properties', 'Nuovi strumenti: organizza, modifica e firma, ruota, rimuovi ed estrai pagine, ritaglia margini, formato pagine, pagine per foglio, appiattisci, ripara, proprietà'],
      ['The home has «Tools» where the other apps show their templates: merge, compress, split, pictures to PDF, PDF to pictures, convert to SavDocuments, page numbers, watermark, extract the text', 'La home ha «Strumenti» dove le altre app mostrano i modelli: unisci, comprimi, dividi, immagini in PDF, PDF in immagini, converti in SavDocuments, numeri di pagina, filigrana, estrai il testo'],
      ['The search: its button opens it and, pressed again, closes it; its X is at the far right', 'La ricerca: il suo pulsante la apre e, premuto di nuovo, la chiude; la X sta tutta a destra'],
      ['No more cloud next to the apps: a PDF lives in SavDrive and saves itself, as «Saved» under its name says', 'Niente più nuvola accanto alle app: un PDF sta in SavDrive e si salva da solo, come dice «Salvato» sotto il nome'],
      ['Text and «Edit text»: «More typefaces…» opens the window of the typefaces of SavOffice, with about 2000 of Bunny Fonts and the ones of your device; they are written into the PDF with every letter they have (also accented, Cyrillic and Greek ones)', 'Testo e «Modifica testo»: «Altri caratteri…» apre la finestra dei caratteri di SavOffice, con circa 2000 caratteri di Bunny Fonts e quelli del tuo dispositivo; vengono scritti nel PDF con tutte le lettere che hanno (anche accentate, cirilliche e greche)'],
      ['A new home, as in the other apps of SavOffice: My PDFs, Recent, Favourites, Bookmarks and Trash, cards or a list, the search that filters as you type; the PDFs you open are kept in SavDrive, and renaming, trashing or restoring one does the same to its file there', 'Una nuova home, come nelle altre app di SavOffice: I miei PDF, Recenti, Preferiti, Segnalibri e Cestino, schede o elenco, la ricerca che filtra mentre scrivi; i PDF che apri vengono salvati in SavDrive, e rinominarne, cestinarne o ripristinarne uno fa lo stesso al suo file lì'],
      ['Rename a PDF by writing in its name at the top of the viewer, as in the other editors', 'Rinomina un PDF scrivendo nel suo nome in alto, come negli altri editor'],
      ['Saved in SavDrive on their own: a PDF opened from the device goes into the folder SavPdfs, and what changes (pages, text, highlights, notes, fields) goes back there a few seconds later; a PDF of SavDrive saves into its file (Settings → Recent files to turn it off)', 'Salvati in SavDrive da soli: un PDF aperto dal dispositivo va nella cartella SavPdfs, e ciò che cambia (pagine, testo, evidenziazioni, note, campi) ci torna pochi secondi dopo; un PDF di SavDrive si salva nel suo file (Impostazioni → File recenti per disattivarlo)'],
      ['Select the text of a PDF to highlight it (four colours), comment it or add a note: they are saved in the PDF as real annotations, listed in the side (Notes); press one to change its words or delete it', 'Seleziona il testo di un PDF per evidenziarlo (quattro colori), commentarlo o aggiungere una nota: vengono salvati nel PDF come vere annotazioni, elencati nel pannello laterale (Note); premine una per cambiarne il testo o eliminarla'],
      ['On a computer the bar of the viewer always stays; on phones it still hides while you read', 'Sul computer la barra del lettore resta sempre; sui telefoni si nasconde ancora mentre leggi'],
      ['The menus instead of the classic bars, as in every app of SavOffice (⋮ → Bars: grouped view): File · Edit · Tools · View · More; the tools of the edit mode are in Tools', 'I menu al posto delle barre classiche, come in tutte le app di SavOffice (⋮ → Barre: vista raggruppata): File · Modifica · Strumenti · Visualizza · Altro; gli strumenti della modifica sono in Strumenti'],
      ['Text typed right on the page: press with the Text tool and write (Enter for a new line); what you add (text, pictures, signatures, drawings, highlights, rectangles) stays an object until you save, to move, resize, restyle or delete, with undo and redo; double-click a text to write in it again', 'Testo scritto direttamente sulla pagina: premi con lo strumento Testo e scrivi (Invio per andare a capo); quello che aggiungi (testo, immagini, firme, disegni, evidenziature, rettangoli) resta un oggetto fino al salvataggio, da spostare, ridimensionare, cambiare o eliminare, con annulla e ripeti; doppio clic su un testo per scriverci di nuovo'],
      ['Double-click a line of the PDF to change it right there, at its size and place', 'Doppio clic su una riga del PDF per cambiarla lì, con la sua dimensione e nel suo punto'],
      ['Pictures from «Insert media», as in the other apps of SavOffice: from the device, SavDrive, SavDiagrams, SavWhiteboard or a chart of SavSpreadsheets', 'Immagini da «Inserisci media», come nelle altre app di SavOffice: dal dispositivo, da SavDrive, SavDiagrams, SavWhiteboard o un grafico di SavSpreadsheets'],
      ['PDF forms: fill in text fields, check boxes, radio buttons, menus and lists, then save them (still fillable, or flattened); in the edit mode add, move, resize, rename, change and delete fields', 'Moduli PDF: compila campi di testo, caselle, pulsanti di opzione, menu ed elenchi, poi salvali (ancora compilabili, o appiattiti); nella modifica aggiungi, sposta, ridimensiona, rinomina, cambia ed elimina i campi'],
      ['Customise the bars (⋮ → Customise the bars, or a right click on a bar), as in the other apps of SavOffice', 'Personalizza le barre (⋮ → Personalizza le barre, o clic destro su una barra), come nelle altre app di SavOffice'],
      ['PDFs made by the other apps of SavOffice open here with «Open in SavPdfs»', 'I PDF creati dalle altre app di SavOffice si aprono qui con «Apri in SavPdfs»'],
      ['.savpdf: the PDF with its bookmarks and the page where you were, to open again in SavPdfs on any device (Save as .savpdf, in the ⋮ menu); the installed app opens .pdf and .savpdf files', '.savpdf: il PDF con i suoi segnalibri e la pagina in cui eri, da riaprire in SavPdfs su ogni dispositivo («Salva come .savpdf», nel menu ⋮); l’app installata apre i file .pdf e .savpdf'],
      ['First version: open any PDF from your device, by dragging it onto the page or from SavDrive, and read it with search, outline, thumbnails, bookmarks and the text to select and copy', 'Prima versione: apri qualsiasi PDF dal dispositivo, trascinandolo sulla pagina o da SavDrive, e leggilo con ricerca, indice, miniature, segnalibri e il testo da selezionare e copiare'],
      ['Read your way: scroll down or up, left to right or right to left, one page at a time or all of them, zoom with a pinch or Ctrl and the wheel, fit the width or the page; it opens again where you left it, on every device', 'Leggi a modo tuo: scorri in giù o in su, da sinistra a destra o da destra a sinistra, una pagina alla volta o tutte, ingrandisci con due dita o con Ctrl e la rotellina, adatta alla larghezza o alla pagina; si riapre dove eri rimasto, su ogni dispositivo'],
      ['Night mode and a warm night light, by themselves at the hours you choose; full screen and a bar that hides while you read', 'Modalità notte e una luce notturna calda, da sole alle ore che scegli; schermo intero e una barra che si nasconde mentre leggi'],
      ['Recent files with their first page, favourites and bookmarks that follow your account; the PDFs stay on your device or in SavDrive', 'File recenti con la loro prima pagina, preferiti e segnalibri che seguono il tuo account; i PDF restano sul tuo dispositivo o in SavDrive'],
      ['Edit: add, insert, delete, duplicate, move and rotate pages, extract them or merge PDFs; write text, add pictures, draw, highlight, sign; change a line of text by covering it with new words; undo and redo, then download it or save it in SavDrive', 'Modifica: aggiungi, inserisci, elimina, duplica, sposta e ruota le pagine, estraile o unisci più PDF; scrivi testo, aggiungi immagini, disegna, evidenzia, firma; cambia una riga di testo coprendola con parole nuove; annulla e ripeti, poi scaricalo o salvalo in SavDrive'],
      ['A new blank PDF, or a PDF made from your pictures', 'Un nuovo PDF vuoto, o un PDF fatto con le tue immagini'],
    ],
  },
];
