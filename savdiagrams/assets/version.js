/** The version of SavDiagrams (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '1.5.7';

export const CHANGES = [
  {
    v: '1.5.7', date: '2026-12-29', items: [
      ['In the installed app the editor is made for fingers: larger tools as wide as the phone, the zoom at the top where it covers nothing, an arrow to go back and the comments in a panel that leaves the diagram in sight', 'Nell’app installata l’editor è fatto per le dita: strumenti più grandi, larghi quanto il telefono, lo zoom in alto dove non copre niente, una freccia per tornare indietro e i commenti in un pannello che lascia vedere il diagramma'],
      ['A diagram never opens on an empty point of the page: if nothing of it would be in sight, it is shown whole', 'Un diagramma non si apre più su un punto vuoto della pagina: se non se ne vedrebbe niente, viene mostrato tutto'],
      ['When you rename something the name is already selected: what you type takes its place', 'Quando rinomini qualcosa il nome è già selezionato: ciò che scrivi prende il suo posto'],
    ],
  },
  {
    v: '1.5.6', date: '2026-12-29', items: [
      ['In the search of actions there are also what you can do with the shapes selected: copy, lock, add a sibling, order, align', 'Nella ricerca delle azioni ci sono anche ciò che si può fare con le forme selezionate: copia, blocca, aggiungi un fratello, ordina, allinea'],
      ['The search of actions (⌘J or Ctrl+J) finds each section of the settings, also by the names of what is in it, and opens also while you write in a field; the actions of a menu carry the name of what they act on', 'La ricerca delle azioni (⌘J o Ctrl+J) trova ogni sezione delle impostazioni, anche dai nomi di ciò che contiene, e si apre anche mentre scrivi in un campo; le azioni di un menu portano il nome di ciò su cui agiscono'],
      ['In the window Share, the row of the single-use links no longer goes beyond the edge and «For whom (optional)» is read in full', 'Nella finestra Condividi la riga dei link usa e getta non esce più dal bordo e «Per chi (facoltativo)» si legge per intero'],
    ],
  },
  {
    v: '1.5.5', date: '2026-12-28', items: [
      ['The page you see before signing in is new: in the installed app it is a few screens to swipe, with «Sign in» and «Start for free» always at hand; on the web it is a page with pictures made for your screen, phone, tablet or computer', 'La pagina che vedi prima di accedere è nuova: nell’app installata sono poche schermate da scorrere, con «Accedi» e «Inizia gratis» sempre a portata di mano; sul web è una pagina con immagini fatte per il tuo schermo, telefono, tablet o computer'],
    ],
  },
  {
    v: '1.5.4', date: '2026-12-28', items: [
      ['Template «Network diagram»: the connectors from the switch bend on one line, no longer on two lines a few pixels apart', 'Modello «Diagramma di rete»: i connettori dallo switch piegano su una sola linea, non più su due a pochi pixel di distanza'],
      ['On a phone, in the grid, a long name takes two lines instead of being cut after a few letters', 'Sul telefono, nella griglia, un nome lungo sta su due righe invece di essere tagliato dopo poche lettere'],
    ],
  },
  {
    v: '1.5.3', date: '2026-12-28', items: [
      ['Settings › Account › Picture and video search: a key of your own of Brave Search or YouTube, to search the whole web from «Insert media» in the apps that take pictures and videos', 'Impostazioni › Account › Ricerca di immagini e video: una chiave tua di Brave Search o YouTube, per cercare in tutto il web da «Inserisci media» nelle app che accettano immagini e video'],
    ],
  },
  {
    v: '1.5.2', date: '2026-12-28', items: [
      ['On a phone «New» is a round button at the bottom right, easy to reach with the thumb and always there while you scroll; on tablets and computers it stays where it was', 'Sul telefono «Nuovo» è un pulsante tondo in basso a destra, comodo da raggiungere con il pollice e sempre visibile mentre scorri; su tablet e computer resta dov’era'],
      ['On a phone the pages no longer end with a footer: the language, what’s new, the privacy notice and the terms are in the menu of your picture, at the top right', 'Sul telefono le pagine non finiscono più con un piè di pagina: la lingua, le novità, la privacy e i termini sono nel menu della tua immagine, in alto a destra'],
    ],
  },
  {
    v: '1.5.1', date: '2026-12-21', items: [
      ['The button of the email about a new comment opens the comments on the shape or connector it is about', 'Il pulsante dell’email di un nuovo commento apre i commenti su la forma o il connettore di cui si parla'],
      ['A part whose threads are all resolved shows them, instead of «No comments here»', 'Una parte con solo discussioni risolte le mostra, invece di «Nessun commento qui»'],
    ],
  },
  {
    v: '1.5.0', date: '2026-12-21', items: [
      ['Comments: on a shape, on a connector or on the whole diagram, with replies, in a panel on the right; resolve, edit and delete them. A small mark beside each shape with open comments leads to them, the button in the top bar shows how many are open, and new ones arrive by themselves', 'Commenti: su una forma, su un connettore o su tutto il diagramma, con le risposte, in un pannello a destra; si risolvono, si modificano e si eliminano. Un piccolo segno accanto a ogni forma con commenti aperti porta a loro, il pulsante nella barra in alto mostra quanti sono aperti, e i nuovi arrivano da soli'],
      ['Share has the Comment permission too (people, anyone with the link, single-use links): look at the diagram and comment on it, without changing it', 'Condividi ha anche il permesso Commento (persone, chiunque abbia il link, link usa e getta): guardare il diagramma e commentarlo, senza modificarlo'],
      ['An email for each new comment (it can be turned off in Settings)', 'Un’email per ogni nuovo commento (si può disattivare nelle Impostazioni)'],
    ],
  },
  {
    v: '1.4.1', date: '2026-12-21', items: [
      ['In English the stars are now called favourites: «Add to favourites», «Remove from favourites» and the «Favourites» list, as «Preferiti» in Italian', 'In inglese le stelle ora si chiamano favourites: «Add to favourites», «Remove from favourites» e l’elenco «Favourites», come «Preferiti» in italiano'],
    ],
  },
  {
    v: '1.4.0', date: '2026-12-21', items: [
      ['The link of a diagram that anybody with the link may open shows its own picture in chats and on social networks: the title and the picture of the diagram. A private link keeps the picture of the app, without even the name; the address to copy is now ?…= instead of #/…/ (the old links still work)', 'Il link di un diagramma che chiunque con il link può aprire mostra un’immagine tutta sua nelle chat e sui social: il titolo e l’immagine del diagramma. Un link privato tiene l’immagine dell’app, senza nemmeno il nome; l’indirizzo da copiare ora è ?…= invece di #/…/ (i vecchi link funzionano ancora)'],
    ],
  },
  {
    v: '1.3.2', date: '2026-12-21', items: [
      ['While a screen loads you now see its shape in soft grey (the diagrams, the diagram you open, the boards to pick, the sharing window) instead of a spinner', 'Mentre una schermata si carica ora vedi la sua forma in grigio chiaro (i diagrammi, il diagramma che apri, le lavagne da scegliere, la finestra di condivisione) al posto della rotellina'],
    ],
  },
  {
    v: '1.3.1', date: '2026-12-21', items: [
      ['The privacy notice and the terms speak of the SavOffice account, the same in every app, and link the common ones of SavOffice, which always apply too; the notice in a card of the settings keeps its room from the edges', 'L’informativa privacy e i termini parlano dell’account di SavOffice, lo stesso in tutte le app, e rimandano a quelli comuni di SavOffice, che valgono sempre anche loro; l’avviso in una scheda delle impostazioni ritrova lo spazio dai bordi'],
    ],
  },
  {
    v: '1.3.0', date: '2026-12-21', items: [
      ['Share a diagram as in SavDocuments: people by email who can look at it or edit it (editing until a date, or access only at some times), anyone with the link as viewer or editor (editing needs an account), and single-use invite links; shared diagrams are in «Shared with me»', 'Condividi un diagramma come in SavDocuments: persone per email che possono guardarlo o modificarlo (modifica fino a una data, o accesso solo in certi orari), chiunque abbia il link come lettore o editor (per modificare serve un account) e link d’invito monouso; i diagrammi condivisi sono in «Condivisi con me»'],
      ['Several people can edit the same diagram at once: each shape and connector has its own version, so nobody loses another person’s changes (changes to different properties of the same shape are merged); faces and outlines show who is there and what they selected', 'Più persone possono modificare lo stesso diagramma insieme: ogni forma e connettore ha la sua versione, così nessuno perde le modifiche degli altri (le modifiche a proprietà diverse della stessa forma si uniscono); volti e contorni mostrano chi c’è e cosa ha selezionato'],
      ['Report a diagram that is not yours from the ⋮ menu; reports are reviewed in Admin, and a suspended diagram opens only for its owner, who reads why', 'Segnala dal menu ⋮ un diagramma non tuo; le segnalazioni si esaminano in Admin, e un diagramma sospeso si apre solo per chi lo possiede, che ne legge il motivo'],
    ],
  },
  {
    v: '1.2.26', date: '2026-12-20', items: [
      ['A change made just before closing the page now reaches the file in SavDrive the next time it is opened', 'Una modifica fatta poco prima di chiudere la pagina ora arriva al file di SavDrive la volta dopo che lo apri'],
    ],
  },
  {
    v: '1.2.25', date: '2026-12-20', items: [
      ['The .xml of draw.io opened from SavDrive is saved back in its format as the .drawio is; the format of the file (.DRAWIO) is shown right after its name: pressed, it says the file is not one of SavDiagrams, what that format keeps, and offers the conversion', 'L’.xml di draw.io aperto da SavDrive si risalva nel suo formato come il .drawio; il formato del file (.DRAWIO) si vede subito dopo il suo nome: premuto, dice che il file non è di SavDiagrams, cosa conserva quel formato e propone la conversione'],
    ],
  },
  {
    v: '1.2.24', date: '2026-12-19', items: [
      ['Dates in British English; no focus ring when a window opens by click, one close button on phone menus', 'Date inglesi in formato britannico; nessun riquadro di focus quando una finestra si apre con un clic, un solo pulsante di chiusura nei menu del telefono'],
    ],
  },
  {
    v: '1.2.23', date: '2026-12-19', items: [
      ['Recent actions and Undo on the home; the ⋮ menu as in SavDocuments (Save a copy in SavDrive first, Download, Duplicate, Copy the link, Move to the trash); undo and redo by the title; zoom as fit − % +; labels, templates and cards like the rest of the suite', 'Azioni recenti e Annulla nella home; il menu ⋮ come in SavDocuments (Salva una copia in SavDrive per prima, Scarica, Duplica, Copia il link, Sposta nel cestino); annulla e ripeti accanto al titolo; zoom come adatta − % +; etichette, modelli e schede come nel resto della suite'],
    ],
  },
  {
    v: '1.2.22', date: '2026-12-19', items: [
      ['The arrow before the logo is gone: the logo takes you home (on phones the arrow stays, where the logo is hidden)', 'Niente più freccia prima del logo: ci porta il logo (sui telefoni la freccia resta, dove il logo non c\'è)'],
    ],
  },
  {
    v: '1.2.21', date: '2026-12-19', items: [
      ['The file icon of the first page shows again (it was blank)', 'Torna a vedersi l\'icona dei file nella prima pagina (era vuota)'],
    ],
  },
  {
    v: '1.2.20', date: '2026-12-19', items: [
      ['Buttons and messages use the same words as the rest of SavOffice', 'Pulsanti e messaggi usano le stesse parole del resto di SavOffice («Ancora niente aperto»…)'],
    ],
  },
  {
    v: '1.2.19', date: '2026-12-19', items: [
      ['Choosing a shape or the Connector shows its hint again (“Click on the page to place it…”, “Drag from a shape to another one.”); the Arrow heads window shows every head, on two rows; long menus, like the right click on a selection, show every item when there is room; in “From a SavWhiteboard sketch” a tall board no longer pushes its title out of the card', 'Scegliendo una forma o il Connettore torna il suo suggerimento («Fai clic sulla pagina per posarla…», «Trascina da una forma a un’altra.»); la finestra Punte mostra tutte le punte, su due righe; i menu lunghi, come il clic destro su una selezione, mostrano tutte le voci quando c’è spazio; in «Da uno schizzo di SavWhiteboard» una lavagna alta non spinge più fuori il suo titolo'],
    ],
  },
  {
    v: '1.2.18', date: '2026-12-19', items: [
      ['Star / Unstar in the ⋮ menu of a diagram (and with a right click), as in the other apps; the buttons of the tools have the size they were meant to have', 'Aggiungi ai preferiti / Togli dai preferiti nel menu ⋮ di un diagramma (e con il clic destro), come nelle altre app; i pulsanti degli strumenti hanno la dimensione prevista'],
    ],
  },
  {
    v: '1.2.17', date: '2026-12-18', items: [
      ['A .drawio opened from SavDrive goes back into that file as a .drawio, written by SavDiagrams (every kind of shape, connector, group and container; draw.io reads it, and SavDiagrams reads it back as it was); a .drawio with more pages, pictures, tables or layers is not written over. Reading a .drawio: the name of the file is the title, and components, cubes, folders, dotted lines, the background and the grid are read right', 'Un .drawio aperto da SavDrive torna in quel file come .drawio, scritto da SavDiagrams (ogni tipo di forma, connettore, gruppo e contenitore; draw.io lo legge, e SavDiagrams lo rilegge com’era); un .drawio con più pagine, immagini, tabelle o livelli non viene sovrascritto. Nella lettura di un .drawio il titolo è il nome del file, e componenti, cubi, cartelle, linee punteggiate, sfondo e griglia vengono letti bene'],
    ],
  },
  {
    v: '1.2.16', date: '2026-12-18', items: [
      ['SavOffice Admin shows the numbers of SavDiagrams (Settings › SavDiagrams: how many accounts used it and how much it keeps, never what) and the log of what the administrators did in it, kept 7 days', 'SavOffice Admin mostra i numeri di SavDiagrams (Impostazioni › SavDiagrams: quanti account l’hanno usata e quanto contiene, mai cosa) e il registro di cosa hanno fatto gli amministratori, tenuto 7 giorni'],
    ],
  },
  {
    v: '1.2.15', date: '2026-12-18', items: [
      ['A file of SavDrive opened again opens the same diagram instead of adding another one to the list; if the file changed in SavDrive meanwhile, its updated version opens and the diagram of before goes to the trash', 'Un file di SavDrive aperto di nuovo apre il diagramma di prima invece di aggiungerne un altro all’elenco; se nel frattempo il file è cambiato in SavDrive, si apre la sua versione aggiornata e il diagramma di prima va nel cestino'],
      ['A diagram linked to SavDrive is no longer sent back there every 30 seconds when nothing changed', 'Il diagramma collegato a SavDrive non viene più rimandato lì ogni 30 secondi quando non è cambiato niente'],
    ],
  },
  {
    v: '1.2.14', date: '2026-12-18', items: [
      ['Emails: the logo of SavOffice next to the one of SavDiagrams, “SavOffice account”, and in the footer who sends them and whose project SavOffice is', 'Email: il logo di SavOffice accanto a quello di SavDiagrams, «account SavOffice», e nel piè di pagina chi le invia e di chi è il progetto SavOffice'],
    ],
  },
  {
    v: '1.2.13', date: '2026-12-17', items: [
      ['The menu of a diagram in the list can also remove it from the list (until it is opened again) or always hide it, without deleting it; «Hidden», next to the title, shows what was taken out and puts it back', 'Il menu di un diagramma nell’elenco permette anche di rimuoverlo dalla lista (finché non si riapre) o di nasconderlo sempre, senza eliminarlo; «Nascosti», accanto al titolo, mostra quello che è stato tolto e lo rimette'],
    ],
  },
  {
    v: '1.2.12', date: '2026-12-17', items: [
      ['Settings: any colour for the background of new diagrams', 'Impostazioni: qualsiasi colore per lo sfondo dei nuovi diagrammi'],
      ['Colours: after the suggested ones a rainbow square lets you choose any other colour; a code typed by hand is taken too', 'Colori: dopo quelli pronti, un quadratino arcobaleno fa scegliere qualsiasi altro colore; vale anche un codice scritto a mano'],
      ['⌘F (Ctrl+F on Windows and Linux) goes to the search of the app; pressed again, it opens the one of the browser', '⌘F (Ctrl+F su Windows e Linux) porta alla ricerca dell’app; premuto di nuovo apre quella del browser'],
    ],
  },
  {
    v: '1.2.11', date: '2026-12-16', items: [
      ['Two-step verification: in the settings, under Account, you can ask for a second confirmation when you sign in to SavOffice with email and password, with a passkey (fingerprint, face, security key) or the code of an authenticator app. It holds in every app, with recovery codes for when you lose your phone', 'Verifica in due passaggi: nelle impostazioni, in Account, puoi chiedere una seconda conferma quando entri in SavOffice con email e password, con una passkey (impronta, volto, chiave di sicurezza) o il codice di un’app. Vale in tutte le app, con codici di recupero se perdi il telefono'],
    ],
  },
  {
    v: '1.2.10', date: '2026-12-15', items: [
      ['Home: drag a file from your device (SAVDIA, DRAWIO, SAVWHI) and drop it anywhere on the page to open it; also without an account, for this visit only', 'Home: trascina un file dal dispositivo (SAVDIA, DRAWIO, SAVWHI) e rilascialo in qualsiasi punto della pagina per aprirlo; anche senza account, solo per questa visita'],
    ],
  },
  {
    v: '1.2.9', date: '2026-12-12', items: [
      ['“Save a copy in SavDrive”: when a file with the same name is already in My drive, you are asked whether to replace it or keep both (before, a numbered copy was always made)', '«Salva una copia in SavDrive»: se in Il mio drive c’è già un file con lo stesso nome, ti viene chiesto se sostituirlo o mantenere entrambi (prima veniva sempre creata una copia numerata)'],
    ],
  },
  {
    v: '1.2.8', date: '2026-12-12', items: [
      ['Icons: the same drawing in every SavOffice app (some apps drew the account, the look, the trash and other common icons in another way)', 'Icone: lo stesso disegno in tutte le app di SavOffice (alcune app disegnavano l’account, l’aspetto, il cestino e altre icone comuni in un altro modo)'],
    ],
  },
  {
    v: '1.2.7', date: '2026-12-12', items: [
      ['Settings: «Ways to sign in» has the icon of signing in (the shield is the one of the admin area), Sharing the one of sharing, the new items the one of «New», «All options» the one of the custom options', 'Impostazioni: «Modi per entrare» ha l’icona dell’accesso (lo scudo è quella dell’area di amministrazione), Condivisione quella del condividere, i nuovi elementi quella di «Nuovo», «Tutte le opzioni» quella delle opzioni personalizzate'],
    ],
  },
  {
    v: '1.2.6', date: '2026-12-11', items: [
      ['Settings: the same icons, descriptions and back button as in the other SavOffice apps; the note on the account says it is the one of SavOffice', 'Impostazioni: le stesse icone, le stesse descrizioni e lo stesso pulsante per tornare indietro delle altre app di SavOffice; la nota sull’account dice che è quello di SavOffice'],
    ],
  },
  {
    v: '1.2.5', date: '2026-12-11', items: [
      ['Side menu: the right click (or a long press) on a section opens it, pins it or moves it to «More sections», or opens the window that customises the home; on «More sections» it expands or collapses it', 'Menu laterale: il clic destro (o una pressione prolungata) su una sezione la apre, la fissa o la sposta in «Altre sezioni», oppure apre la finestra che personalizza la home; su «Altre sezioni» la espande o la comprime'],
      ['Home: choose which sections are pinned in the side menu and in which order (Settings › Sections of the home); the others stay under «More sections», and in the bar at the bottom of phones and tablets under «More». New section: Recent, the diagrams opened lately (not pinned at first)', 'Home: scegli quali sezioni sono fissate nel menu laterale e in che ordine (Impostazioni › Sezioni della home); le altre restano in «Altre sezioni», e nella barra in basso di telefoni e tablet in «Altro». Nuova sezione: Recenti, i diagrammi aperti di recente (non fissata all’inizio)'],
      ['Menus: a diagram of the home has «Open» in its ⋮ menu (and in its right click); the right click on an empty spot of the diagram also opens «Look of the diagram», as in SavWhiteboard, and no longer starts with a line when several things are selected. The same icon for the same action in every app (open, download, delete forever, select all, keyboard shortcuts…)', 'Menu: un diagramma della home ha «Apri» nel suo menu ⋮ (e nel clic destro); il clic destro su un punto vuoto del diagramma apre anche «Aspetto del diagramma», come in SavWhiteboard, e non comincia più con una linea quando sono selezionate più cose. La stessa icona per la stessa azione in tutte le app (apri, scarica, elimina per sempre, seleziona tutto, scorciatoie da tastiera…)'],
    ],
  },
  {
    v: '1.2.4', date: '2026-12-11', items: [
      ['The top bar has the button that searches a command (⌘), next to the SavOffice apps: it opens the same search as ⌘J / Ctrl+J, with a mouse or a finger too. On phones it is in the menu of the long press', 'La barra in alto ha il pulsante che cerca un comando (⌘), accanto alle app di SavOffice: apre la stessa ricerca di ⌘J / Ctrl+J, anche con il mouse o con un dito. Sui telefoni è nel menu della pressione prolungata'],
    ],
  },
  {
    v: '1.2.3', date: '2026-12-10', items: [
      ['When your SavOffice space is running out (5% left, at least 50 MB) or is full, a note at the bottom says so in every app, with the way to SavDrive to free some; closed, it comes back the next day', 'Quando il tuo spazio di SavOffice sta per finire (resta il 5%, almeno 50 MB) o è pieno, una nota in basso lo dice in tutte le app, con il modo per liberarne in SavDrive; chiusa, torna il giorno dopo'],
    ],
  },
  {
    v: '1.2.2', date: '2026-12-09', items: [
      ['The SavOffice apps can be put in your own order: the pencil next to “Find an app…” in the grid of the apps, then drag them (or Space and the arrows); “Alphabetical order” goes back. The order is kept with your account and is the same in every app and in SavOffice for Mac', 'Le app di SavOffice si possono mettere nell’ordine che vuoi: la matita accanto a «Cerca un’app…» nella griglia delle app, poi trascinale (o Spazio e le frecce); «Ordine alfabetico» torna indietro. L’ordine resta salvato nel tuo account ed è lo stesso in tutte le app e in SavOffice per Mac'],
    ],
  },
  {
    v: '1.2.1', date: '2026-12-09', items: [
      ['New colour: SavDiagrams is now charcoal grey — the icon, the buttons, the links and the light and dark themes — as part of the new colours of SavOffice, whose logo now has the colours of SavDocuments, SavSpreadsheets and SavPresentations', 'Nuovo colore: SavDiagrams ora è grigio antracite — l’icona, i pulsanti, i link e i temi chiaro e scuro — nei nuovi colori di SavOffice, il cui logo ora ha i colori di SavDocuments, SavSpreadsheets e SavPresentations'],
    ],
  },
  {
    v: '1.2.0', date: '2026-12-08', items: [
      ['Starred: press the star of a diagram in the home to find it in «Starred», in the side menu (on phones in the bar at the bottom), as in SavDocuments and SavPresentations. The star is yours: the diagram does not change', 'Preferiti: premi la stella di un diagramma nella home per ritrovarlo in «Preferiti», nel menu a lato (sui telefoni nella barra in basso), come in SavDocuments e SavPresentations. La stella è tua: il diagramma non cambia'],
    ],
  },
  {
    v: '1.1.4', date: '2026-12-02', items: [
      ['SavDiagrams without an account: «Use it without an account» on the first page opens a new diagram (from a template too) or a file of your device (.savdia, .drawio, .savwhi). Nothing is saved (not on the server, not in the browser): download it before closing the page. A discreet bar invites to create a free account, and signing in or signing up from there brings the open diagram into the account', 'SavDiagrams senza account: «Usalo senza account» nella prima pagina apre un nuovo diagramma (anche da un modello) o un file del dispositivo (.savdia, .drawio, .savwhi). Niente viene salvato (né sul server né nel browser): scaricalo prima di chiudere la pagina. Una barra discreta invita a creare un account gratuito, e accedendo o registrandosi da lì il diagramma aperto viene portato nell’account'],
      ['Bars: when the buttons do not all fit, «…» at the end shows the others (the bar can still be scrolled)', 'Barre: quando i pulsanti non entrano tutti, «…» in fondo mostra gli altri (la barra si può ancora scorrere)'],
      ['After «Save as PDF» a message offers «Open in SavPdfs»: the PDF opens there, to read it, sign it or edit its pages', 'Dopo «Salva come PDF» un messaggio propone «Apri in SavPdfs»: il PDF si apre lì, per leggerlo, firmarlo o modificarne le pagine'],
      ['In «Insert media» of the other apps a diagram never opened in the editor gets its preview too', 'In «Inserisci media» delle altre app anche un diagramma mai aperto nell’editor ha la sua anteprima'],
      ['A diagram can be put in SavDocuments, SavBooks, SavPresentations, SavWhiteboard, SavNotebooks and SavSpreadsheets and stays linked: what is changed here shows there too', 'Un diagramma può essere messo in SavDocuments, SavBooks, SavPresentations, SavWhiteboard, SavNotebooks e SavSpreadsheets e resta collegato: ciò che si cambia qui si vede anche lì'],
      ['Right-click menu of the selected elements: «Cut» and «Paste», next to «Copy»', 'Menu del clic destro degli elementi selezionati: «Taglia» e «Incolla», accanto a «Copia»'],
      ['Fixed: a copy left in the browser from a session without network no longer replaces what was drawn afterwards from another device; only what was changed here is sent', 'Corretto: una copia rimasta nel browser da una sessione senza rete non sostituisce più ciò che è stato disegnato dopo da un altro dispositivo; viene inviato solo ciò che era stato cambiato qui'],
      ['Sign-in: the failed attempts are no longer cleared by a successful one, and the links in the emails always lead to this site', 'Accesso: i tentativi falliti non vengono più azzerati da uno riuscito, e i link nelle email portano sempre a questo sito'],
    ],
  },
  {
    v: '1.1.3', date: '2026-11-28', items: [
      ['“More” and the other action sheets are now the action sheet of SavComponents: drag its handle down to close it, the place shown marked with a tick', '«Altro» e gli altri fogli di azioni sono ora il foglio di azioni di SavComponents: trascina la maniglia in giù per chiuderlo, la sezione mostrata segnata con una spunta'],
    ],
  },
  {
    v: '1.1.2', date: '2026-11-28', items: [
      ['Fixed: the sheets that rise from the bottom on phones (menus, action sheets) reach the edges of the screen, without a strip along the sides', 'Corretto: i fogli che salgono dal basso sui telefoni (menu, fogli di azioni) arrivano ai bordi dello schermo, senza una striscia ai lati'],
    ],
  },
  {
    v: '1.1.1', date: '2026-11-28', items: [
      ['Keyboard shortcuts: a letter is never a shortcut by itself any more, only with ⌥⇧ (Alt+Shift), so typing or a key pressed by mistake does nothing; the arrows, / and ? work as before', 'Scorciatoie da tastiera: una lettera da sola non è più mai una scorciatoia, solo con ⌥⇧ (Alt+Shift), così scrivere o premere un tasto per sbaglio non fa nulla; frecce, / e ? funzionano come prima'],
      ['Customise the bars: the preview scrolls when the bar is long and shows “Title” instead of the name of the file; on phones and tablets the list scrolls with a finger (the handle moves the rows)', 'Personalizza le barre: l’anteprima scorre quando la barra è lunga e mostra «Titolo» invece del nome del file; su telefoni e tablet l’elenco scorre con il dito (la maniglia sposta le righe)'],
    ],
  },
  {
    v: '1.1.0', date: '2026-11-28', items: [
      ['New templates: SWOT analysis, timeline, database tables and decision tree', 'Nuovi modelli: analisi SWOT, linea del tempo, tabelle di un database e albero delle decisioni'],
      ['A smarter search of actions (⌘J): besides the commands it finds every option of the page (the items of its menus, its switches, the choices of its lists, its tabs) and what the thing chosen can do, as its right click', 'Una ricerca delle azioni più intelligente (⌘J): oltre ai comandi trova ogni opzione della pagina (le voci dei suoi menu, gli interruttori, le scelte degli elenchi, le schede) e cosa si può fare con ciò che è selezionato, come col clic destro'],
      ['Right click: the app’s own menu everywhere instead of the browser’s, with the actions of what is under the pointer (the ⋮ of a card or a row), of links, of the text and of the fields; Shift + right click still opens the browser’s menu. On phones and tablets a long press opens it; it never takes the focus from the text you are writing', 'Clic destro: il menu dell’app ovunque al posto di quello del browser, con le azioni di ciò che è sotto il puntatore (il ⋮ di una scheda o di una riga), dei collegamenti, del testo e dei campi; Maiusc + clic destro apre ancora il menu del browser. Su telefoni e tablet si apre con una pressione prolungata; non toglie mai il cursore dal testo che stai scrivendo'],
      ['Bars of your own (⋮ → Customise the bars): the title bar and the tools, with the buttons you choose, in your order and with the spaces you want, seeing a preview; every shape of the library can have its own button; it follows your account', 'Barre tutte tue (⋮ → Personalizza le barre): barra del titolo e strumenti con i pulsanti che scegli, nell’ordine e con gli spazi che vuoi, vedendone l’anteprima; ogni forma della libreria può avere il suo pulsante; segue il tuo account'],
    ],
  },
  {
    v: '1.0.0', date: '2026-11-27', items: [
      ['First version: flowcharts, org charts, mind maps and simple schemes on a page without edges, with grid, snap and alignment guides', 'Prima versione: diagrammi di flusso, organigrammi, mappe mentali e schemi semplici su una pagina senza bordi, con griglia, aggancio e guide di allineamento'],
      ['Eleven shapes with their text and styles; straight, elbow and curved connectors that stay attached, with heads and labels', 'Undici forme con il loro testo e i loro stili; connettori diritti, a gomito e curvi che restano attaccati, con punte ed etichette'],
      ['Groups, order, locking, align and distribute; automatic layout of trees (org chart, tree, mind map); a map of the whole diagram', 'Gruppi, ordine, blocco, allinea e distribuisci; disposizione automatica degli alberi (organigramma, albero, mappa mentale); una mappa di tutto il diagramma'],
      ['.savdia files (the format of SavDiagrams, also in SavDrive), PNG, SVG and PDF; diagrams.net (.drawio) files open too', 'File .savdia (il formato di SavDiagrams, anche in SavDrive), PNG, SVG e PDF; si aprono anche i file di diagrams.net (.drawio)'],
      ['From the sketch to the diagram: a board of SavWhiteboard becomes a diagram; diagrams go into SavDocuments and SavPresentations', 'Dallo schizzo al diagramma: una lavagna di SavWhiteboard diventa un diagramma; i diagrammi entrano in SavDocuments e SavPresentations'],
    ],
  },
];
