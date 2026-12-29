/** The version of SavDocuments (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '1.6.3';

export const CHANGES = [
  {
    v: '1.6.3', date: '2026-12-29', items: [
      ['In the app for phones and tablets the arrow at the top left goes back to the list of the documents, and the back of the device closes first what is open over the page: a panel, a list, a window', 'Nell’app per telefoni e tablet la freccia in alto a sinistra torna all’elenco dei documenti, e l’indietro del dispositivo chiude prima ciò che è aperto sopra la pagina: un pannello, un elenco, una finestra'],
      ['In the app for phones the tools used most come first in the bar, an element put in the page closes its panel, and a phone held on its side leaves more room to write', 'Nell’app per telefoni gli strumenti più usati vengono per primi nella barra, un elemento messo nella pagina chiude il suo pannello, e il telefono girato di lato lascia più spazio per scrivere'],
      ['With a finger: words held are chosen with the handles of the device and «More» has «Comment on the selection»; «Copy format» works on the words you choose next; the focus mode has a button to leave it', 'Con il dito: le parole tenute premute si scelgono con le maniglie del dispositivo e «Altro» ha «Commenta la selezione»; «Copia formato» vale per le parole che scegli dopo; la modalità concentrazione ha un pulsante per uscirne'],
      ['In the focus mode the page stays in the middle, also when the outline was open', 'Nella modalità concentrazione la pagina resta al centro, anche se la struttura era aperta'],
      ['On tablets the star of the favourites is always visible on the cards: before, it appeared only under a mouse', 'Sui tablet la stella dei preferiti si vede sempre sulle schede: prima compariva solo sotto un mouse'],
    ],
  },
  {
    v: '1.6.2', date: '2026-12-29', items: [
      ['In the search of actions there are also the format of the text, the comments, what you can do with a table or an object, the view and the zoom', 'Nella ricerca delle azioni ci sono anche il formato del testo, i commenti, ciò che si può fare con una tabella o un oggetto, la vista e lo zoom'],
      ['The search of actions (⌘J or Ctrl+J) finds each section of the settings, also by the names of what is in it, and opens also while you write in a field; the actions of a menu carry the name of what they act on', 'La ricerca delle azioni (⌘J o Ctrl+J) trova ogni sezione delle impostazioni, anche dai nomi di ciò che contiene, e si apre anche mentre scrivi in un campo; le azioni di un menu portano il nome di ciò su cui agiscono'],
      ['In the window Share, the row of the single-use links no longer goes beyond the edge and «For whom (optional)» is read in full', 'Nella finestra Condividi la riga dei link usa e getta non esce più dal bordo e «Per chi (facoltativo)» si legge per intero'],
    ],
  },
  {
    v: '1.6.1', date: '2026-12-29', items: [
      ['Improve, rephrase, expand or shorten the selected text with an open-source AI model that runs on your computer, with Ollama: right click on the selection, «Rewrite with local AI». The text does not leave the computer; you can switch it off in «Spelling and grammar»', 'Migliora, riformula, espandi o riduci il testo selezionato con un modello di AI open source che gira sul tuo computer, con Ollama: clic destro sulla selezione, «Riscrivi con l’AI locale». Il testo non esce dal computer; si spegne in «Ortografia e grammatica»'],
    ],
  },
  {
    v: '1.6.0', date: '2026-12-29', items: [
      ['Spelling and grammar are checked while you write: mistakes are underlined, each paragraph in its own language (Italian, English, French, German, Spanish, Portuguese, Dutch, Polish, Romanian), and a press on the word shows what to write instead. The text never leaves your device. In «Spelling and grammar» you choose what to mark, in which languages, or switch it off', 'Ortografia e grammatica si controllano mentre scrivi: gli errori sono sottolineati, ogni paragrafo nella sua lingua (italiano, inglese, francese, tedesco, spagnolo, portoghese, olandese, polacco, romeno), e premendo la parola vedi come correggerla. Il testo non esce dal tuo dispositivo. In «Ortografia e grammatica» scegli cosa segnare, in quali lingue, o lo spegni'],
      ['The bar at the bottom counts the mistakes found: a press goes to the next one', 'La barra in basso conta gli errori trovati: premendola vai al prossimo'],
    ],
  },
  {
    v: '1.5.2', date: '2026-12-28', items: [
      ['The page you see before signing in is new: in the installed app it is a few screens to swipe, with «Sign in» and «Start for free» always at hand; on the web it is a page with pictures made for your screen, phone, tablet or computer', 'La pagina che vedi prima di accedere è nuova: nell’app installata sono poche schermate da scorrere, con «Accedi» e «Inizia gratis» sempre a portata di mano; sul web è una pagina con immagini fatte per il tuo schermo, telefono, tablet o computer'],
    ],
  },
  {
    v: '1.5.1', date: '2026-12-28', items: [
      ['The words are counted the same way in the page of the document and in the home', 'Le parole si contano allo stesso modo nella pagina del documento e nella home'],
      ['The space used reads the same in every app: 500 MB, no longer 524 MB here', 'Lo spazio usato è scritto allo stesso modo in tutte le app: 500 MB, non più 524 MB qui'],
      ['On tablets and small computers the title at the top has room for its whole name', 'Su tablet e computer piccoli il titolo in alto ha spazio per il nome intero'],
      ['On a phone, in the grid, a long name takes two lines instead of being cut after a few letters', 'Sul telefono, nella griglia, un nome lungo sta su due righe invece di essere tagliato dopo poche lettere'],
    ],
  },
  {
    v: '1.5.0', date: '2026-12-28', items: [
      ['«Insert media» can search the pictures of the whole web with a key of your own of Brave Search: Settings › Account › Picture and video search. One key works in every app; the guide shows how to get it, step by step', '«Inserisci media» può cercare le immagini di tutto il web con una chiave tua di Brave Search: Impostazioni › Account › Ricerca di immagini e video. Una chiave vale in tutte le app; la guida spiega come averla, passo per passo'],
    ],
  },
  {
    v: '1.4.2', date: '2026-12-28', items: [
      ['On a phone «New» is a round button at the bottom right, easy to reach with the thumb and always there while you scroll; on tablets and computers it stays where it was', 'Sul telefono «Nuovo» è un pulsante tondo in basso a destra, comodo da raggiungere con il pollice e sempre visibile mentre scorri; su tablet e computer resta dov’era'],
      ['On a phone the pages no longer end with a footer: the language, what’s new, the privacy notice and the terms are in the menu of your picture, at the top right', 'Sul telefono le pagine non finiscono più con un piè di pagina: la lingua, le novità, la privacy e i termini sono nel menu della tua immagine, in alto a destra'],
    ],
  },
  {
    v: '1.4.1', date: '2026-12-22', items: [
      ['The email of a new comment shows the comment in a box and says which words of the text it is on', 'L’email di un nuovo commento mostra il commento in un riquadro e dice su quali parole del testo è'],
    ],
  },
  {
    v: '1.4.0', date: '2026-12-21', items: [
      ['A new comment sends an email to the owner and to who started the thread, with a button that opens the comments panel at that thread and shows the commented words in the text. Personal notes never send one. It can be turned off in Settings › Sharing: «Email me about new comments»', 'Un nuovo commento manda un’email al proprietario e a chi ha iniziato la discussione, con un pulsante che apre il pannello dei commenti su quella discussione e mostra nel testo le parole commentate. Le note personali non ne mandano mai. Si può disattivare in Impostazioni › Condivisione: «Avvisami via email dei nuovi commenti»'],
    ],
  },
  {
    v: '1.3.1', date: '2026-12-21', items: [
      ['In English the stars are now called favourites: «Add to favourites», «Remove from favourites» and the «Favourites» list, as «Preferiti» in Italian', 'In inglese le stelle ora si chiamano favourites: «Add to favourites», «Remove from favourites» e l’elenco «Favourites», come «Preferiti» in italiano'],
    ],
  },
  {
    v: '1.3.0', date: '2026-12-21', items: [
      ['The link of a document that anybody with the link may open shows its own picture in chats and on social networks: the title and the first lines. A private link keeps the picture of the app, without even the name; the address to copy is now ?…= instead of #/…/ (the old links still work)', 'Il link di un documento che chiunque con il link può aprire mostra un’immagine tutta sua nelle chat e sui social: il titolo e le prime righe. Un link privato tiene l’immagine dell’app, senza nemmeno il nome; l’indirizzo da copiare ora è ?…= invece di #/…/ (i vecchi link funzionano ancora)'],
    ],
  },
  {
    v: '1.2.40', date: '2026-12-21', items: [
      ['While a screen loads you now see its shape in soft grey (your documents, the page being opened) instead of a spinner', 'Mentre una schermata si carica ora vedi la sua forma in grigio chiaro (i tuoi documenti, la pagina che si apre) al posto della rotellina'],
    ],
  },
  {
    v: '1.2.39', date: '2026-12-20', items: [
      ['A change made just before closing the page now reaches the file in SavDrive the next time it is opened', 'Una modifica fatta poco prima di chiudere la pagina ora arriva al file di SavDrive la volta dopo che lo apri'],
    ],
  },
  {
    v: '1.2.38', date: '2026-12-20', items: [
      ['A .doc or an .rtf opened from SavDrive is saved back in its own format, never as a .savdoc: an .rtf keeps headings, lists, tables, pictures, footnotes, links, colours, header and footer, and is now read with all of them; a Word 97–2003 .doc, whose formatting is not read, is written over only after «Save as .doc anyway»', 'Un .doc o un .rtf aperto da SavDrive si risalva nel suo formato, mai come .savdoc: un .rtf conserva titoli, elenchi, tabelle, immagini, note, link, colori, intestazione e piè di pagina, e ora si legge con tutto questo; un .doc di Word 97–2003, di cui non si legge la formattazione, si sovrascrive solo dopo «Salva comunque in .doc»'],
      ['The format of a file of another program (.DOCX, .ODT, .RTF…) is shown right after its name: pressed, it says the file is not one of SavDocuments, what that format keeps, and offers the conversion', 'Il formato di un file di un altro programma (.DOCX, .ODT, .RTF…) si vede subito dopo il suo nome: premuto, dice che il file non è di SavDocuments, cosa conserva quel formato e propone la conversione'],
      ['Download: Rich Text Format (.rtf)', 'Scarica: Rich Text Format (.rtf)'],
    ],
  },
  {
    v: '1.2.37', date: '2026-12-19', items: [
      ['Phone bar with short names (Documents, Shared); ⌘ after ⋮ as in the whole suite; Done in the Share window is outline; Starred and Shared with me say what fills them; dates in British English; no focus ring when a window opens by click, one close button on phone menus', 'Barra del telefono con nomi brevi (Documenti, Condivisi); ⌘ dopo ⋮ come in tutta la suite; Fatto nella finestra Condividi è a contorno; Preferiti e Condivisi con me dicono cosa li riempie; date inglesi in formato britannico; nessun riquadro di focus quando una finestra si apre con un clic, un solo pulsante di chiusura nei menu del telefono'],
    ],
  },
  {
    v: '1.2.36', date: '2026-12-19', items: [
      ['All templates opens the New document window; standard field labels in the side panels, with colour swatches in one row; credits of free pictures as a switch; Copy the link next to Duplicate in ⋮; the style list shows Title in full; Grid instead of Previews', 'Tutti i modelli apre la finestra Nuovo documento; etichette standard nei pannelli laterali, con i campioni di colore in fila; i crediti delle immagini libere con un interruttore; Copia il link accanto a Duplica nel ⋮; l\'elenco degli stili mostra Titolo del documento per intero; Griglia al posto di Anteprime'],
    ],
  },
  {
    v: '1.2.35', date: '2026-12-19', items: [
      ['The Style panel is now Look; the rail says Notes, the panel keeps My notes; the rail keeps its width on tablets; no more Back to the home buttons: the logo takes you there', 'Il pannello Stile ora si chiama Aspetto; nella barra Note, il pannello resta Le mie note; la barra mantiene la sua larghezza sui tablet; niente più pulsanti Torna alla home: ci porta il logo'],
    ],
  },
  {
    v: '1.2.34', date: '2026-12-19', items: [
      ['The Outline button has the icon of the left panel and is lit while the panel is open, as in the other apps', 'Il pulsante Struttura ha l’icona del pannello a sinistra ed è acceso mentre il pannello è aperto, come nelle altre app'],
    ],
  },
  {
    v: '1.2.33', date: '2026-12-19', items: [
      ['Buttons and messages use the same words as the rest of SavOffice («Duplicate», «Move to the trash», «Empty the trash»…)', 'Pulsanti e messaggi usano le stesse parole del resto di SavOffice («e l’», «informativa sulla privacy», «Invia il link»…)'],
    ],
  },
  {
    v: '1.2.32', date: '2026-12-19', items: [
      ['In justified text the lines after a line break no longer start with a space; the title and the subtitle are no longer justified (wide gaps on two lines); the first page says how many templates there really are', 'Nel testo giustificato le righe dopo un a capo non cominciano più con uno spazio; titolo e sottotitolo non sono più giustificati (spazi larghi su due righe); la prima pagina dice quanti modelli ci sono davvero'],
    ],
  },
  {
    v: '1.2.31', date: '2026-12-19', items: [
      ['In «Insert media», a SavScores tab: the first page of a score goes in as a picture and stays linked, drawn again when the score changes there', 'In «Inserisci media», una scheda SavScores: la prima pagina di uno spartito entra come immagine e resta collegata, ridisegnata quando lo spartito cambia lì'],
    ],
  },
  {
    v: '1.2.30', date: '2026-12-18', items: [
      ['A .docx or .odt opened from SavDrive is saved back in its own format, only once something changed, and what it had stays among its versions; the button of the format next to the cloud says what it does not keep (objects become pictures, asked before one is inserted) and converts the document to SavDocuments. A file with comments, charts or embedded objects, a .doc or an .rtf is never written over', 'Un .docx o .odt aperto da SavDrive si risalva nel suo formato, solo quando qualcosa è cambiato, e quello che aveva resta tra le sue versioni; il pulsante del formato accanto alla nuvola dice cosa non conserva (gli oggetti diventano immagini, chiesto prima di inserirne uno) e converte il documento in SavDocuments. Un file con commenti, grafici o oggetti incorporati, un .doc o un .rtf non viene mai sovrascritto'],
    ],
  },
  {
    v: '1.2.29', date: '2026-12-18', items: [
      ['What the administrators do in SavDocuments (look at, suspend, restore, decide a report) is written in the log of SavOffice Admin (Settings › SavDocuments › Log), kept 7 days', 'Cosa fanno gli amministratori in SavDocuments (guardare, sospendere, riattivare, decidere una segnalazione) finisce nel registro di SavOffice Admin (Impostazioni › SavDocuments › Registro), tenuto 7 giorni'],
    ],
  },
  {
    v: '1.2.28', date: '2026-12-18', items: [
      ['The admin area has moved to SavOffice Admin (Settings › SavDocuments): numbers, documents and reports; the accounts are blocked in Users, for every app; the item of the menu opens it', 'L’area di amministrazione si è spostata in SavOffice Admin (Impostazioni › SavDocuments): numeri, documenti e segnalazioni; gli account si bloccano in Utenti, per tutte le app; la voce del menu la apre'],
    ],
  },
  {
    v: '1.2.27', date: '2026-12-18', items: [
      ['A file of SavDrive opened again opens the same document instead of adding another one to the list; if the file changed in SavDrive meanwhile, its updated version opens and the document of before goes to the trash', 'Un file di SavDrive aperto di nuovo apre il documento di prima invece di aggiungerne un altro all’elenco; se nel frattempo il file è cambiato in SavDrive, si apre la sua versione aggiornata e il documento di prima va nel cestino'],
    ],
  },
  {
    v: '1.2.26', date: '2026-12-18', items: [
      ['Emails: the logo of SavOffice next to the one of SavDocuments, “SavOffice account”, and in the footer who sends them and whose project SavOffice is', 'Email: il logo di SavOffice accanto a quello di SavDocuments, «account SavOffice», e nel piè di pagina chi le invia e di chi è il progetto SavOffice'],
    ],
  },
  {
    v: '1.2.25', date: '2026-12-17', items: [
      ['The menu of a document in the list can also remove it from the list (until it is opened again) or always hide it, without deleting it; «Hidden», next to the title, shows what was taken out and puts it back', 'Il menu di un documento nell’elenco permette anche di rimuoverlo dalla lista (finché non si riapre) o di nasconderlo sempre, senza eliminarlo; «Nascosti», accanto al titolo, mostra quello che è stato tolto e lo rimette'],
    ],
  },
  {
    v: '1.2.24', date: '2026-12-17', items: [
      ['Colours: after the suggested ones a rainbow square lets you choose any other colour; a code typed by hand is taken too', 'Colori: dopo quelli pronti, un quadratino arcobaleno fa scegliere qualsiasi altro colore; vale anche un codice scritto a mano'],
      ['⌘F (Ctrl+F on Windows and Linux) goes to the search of the app; pressed again, it opens the one of the browser', '⌘F (Ctrl+F su Windows e Linux) porta alla ricerca dell’app; premuto di nuovo apre quella del browser'],
    ],
  },
  {
    v: '1.2.23', date: '2026-12-16', items: [
      ['Two-step verification: in the settings, under Account, you can ask for a second confirmation when you sign in to SavOffice with email and password, with a passkey (fingerprint, face, security key) or the code of an authenticator app. It holds in every app, with recovery codes for when you lose your phone', 'Verifica in due passaggi: nelle impostazioni, in Account, puoi chiedere una seconda conferma quando entri in SavOffice con email e password, con una passkey (impronta, volto, chiave di sicurezza) o il codice di un’app. Vale in tutte le app, con codici di recupero se perdi il telefono'],
    ],
  },
  {
    v: '1.2.22', date: '2026-12-16', items: [
      ['Markdown files (.md): the tables are read as tables, with the side of each column, and written back the same way; the characters written after a backslash come without it, and code is kept as it is', 'File Markdown (.md): le tabelle si leggono come tabelle, con l’allineamento di ogni colonna, e si riscrivono allo stesso modo; i caratteri scritti dopo una barra rovesciata arrivano senza, e il codice resta com’è'],
    ],
  },
  {
    v: '1.2.21', date: '2026-12-15', items: [
      ['Home: drag a file from your device (SAVDOC, DOCX, ODT, RTF, HTML, MD…) and drop it anywhere on the page to open it, in the folder you are in; also without an account, for this visit only', 'Home: trascina un file dal dispositivo (SAVDOC, DOCX, ODT, RTF, HTML, MD…) e rilascialo in qualsiasi punto della pagina per aprirlo, nella cartella in cui ti trovi; anche senza account, solo per questa visita'],
    ],
  },
  {
    v: '1.2.20', date: '2026-12-14', items: [
      ['Sharing window: the same in every app of SavOffice — «People», «Email address», the permission and «Share» with its icon, then the people with the owner first, and «Done»', 'Finestra di condivisione: uguale in tutte le app di SavOffice — «Persone», «Indirizzo email», il permesso e «Condividi» con la sua icona, poi le persone con il proprietario per primo, e «Fatto»'],
      ['«Scheduled» is always blue; when an access reaches its end the person stays in the list as «Expired» (in red) and can no longer open it: change the times to give it back, or remove them', '«Programmato» è sempre azzurro; quando un accesso arriva alla fine la persona resta nell’elenco come «Scaduto» (in rosso) e non può più aprirlo: cambia gli orari per ridarglielo, oppure toglila'],
      ['Sharing window: in a narrow window «From» and «Until» go one under the other, so the dates are no longer cut short', 'Finestra di condivisione: se la finestra è stretta, «Dal» e «Fino al» vanno uno sotto l’altro, così le date non sono più tagliate'],
    ],
  },
  {
    v: '1.2.19', date: '2026-12-13', items: [
      ['Sharing with a person: choose whether to send them an email, and schedule the access — from a day and time and/or until a day and time, on the half hour. Before the start it is not shared with them at all and the email, if chosen, leaves only when the access starts; at the end they lose it. The times can be changed under the name of each person', 'Condivisione con una persona: scegli se inviarle un’email e programma l’accesso, da un giorno e un’ora e/o fino a un giorno e un’ora, a scaglioni di mezz’ora. Prima dell’inizio non le è condiviso affatto e l’email, se scelta, parte solo quando l’accesso inizia; alla fine lo perde. Gli orari si cambiano sotto il nome di ogni persona'],
    ],
  },
  {
    v: '1.2.18', date: '2026-12-12', items: [
      ['“Save a copy in SavDrive”: when a file with the same name is already in My drive, you are asked whether to replace it or keep both (before, a numbered copy was always made)', '«Salva una copia in SavDrive»: se in Il mio drive c’è già un file con lo stesso nome, ti viene chiesto se sostituirlo o mantenere entrambi (prima veniva sempre creata una copia numerata)'],
    ],
  },
  {
    v: '1.2.17', date: '2026-12-12', items: [
      ['Icons: the same drawing in every SavOffice app (some apps drew the account, the look, the trash and other common icons in another way)', 'Icone: lo stesso disegno in tutte le app di SavOffice (alcune app disegnavano l’account, l’aspetto, il cestino e altre icone comuni in un altro modo)'],
    ],
  },
  {
    v: '1.2.16', date: '2026-12-12', items: [
      ['Settings: «Ways to sign in» has the icon of signing in (the shield is the one of the admin area), Sharing the one of sharing, the new items the one of «New», «All options» the one of the custom options', 'Impostazioni: «Modi per entrare» ha l’icona dell’accesso (lo scudo è quella dell’area di amministrazione), Condivisione quella del condividere, i nuovi elementi quella di «Nuovo», «Tutte le opzioni» quella delle opzioni personalizzate'],
    ],
  },
  {
    v: '1.2.15', date: '2026-12-11', items: [
      ['Settings: the same icons, descriptions and back button as in the other SavOffice apps; the note on the account says it is the one of SavOffice', 'Impostazioni: le stesse icone, le stesse descrizioni e lo stesso pulsante per tornare indietro delle altre app di SavOffice; la nota sull’account dice che è quello di SavOffice'],
      ['Admin area: the same name, sections and icons as in the other SavOffice apps', 'Area di amministrazione: lo stesso nome, le stesse sezioni e le stesse icone delle altre app di SavOffice'],
    ],
  },
  {
    v: '1.2.14', date: '2026-12-11', items: [
      ['Settings: the same sections, names and order as in the other SavOffice apps', 'Impostazioni: le stesse sezioni, gli stessi nomi e lo stesso ordine delle altre app di SavOffice'],
    ],
  },
  {
    v: '1.2.13', date: '2026-12-11', items: [
      ['Side menu: the right click (or a long press) on a section opens it, pins it or moves it to «More sections», or opens the window that customises the home; on «More sections» it expands or collapses it', 'Menu laterale: il clic destro (o una pressione prolungata) su una sezione la apre, la fissa o la sposta in «Altre sezioni», oppure apre la finestra che personalizza la home; su «Altre sezioni» la espande o la comprime'],
      ['Right click (a long press on phones and tablets): the menu of a document can also add it to Starred; a folder in the side menu has its own (Open, Rename, Delete); in the text, a picture or another object can be cut and copied, and a table cell also offers its format, the header row and equal columns («Split cells» only on merged cells); comments (show in the text, resolve, delete) and versions (preview, restore) have their own menu', 'Clic destro (pressione prolungata su telefoni e tablet): il menu di un documento può anche aggiungerlo ai Preferiti; una cartella nel menu laterale ha il suo (Apri, Rinomina, Elimina); nel testo un’immagine o un altro oggetto si può tagliare e copiare, e una cella di tabella offre anche il formato, la riga di intestazione e le colonne uguali («Dividi celle» solo sulle celle unite); commenti (mostra nel testo, risolvi, elimina) e versioni (anteprima, ripristina) hanno il loro menu'],
      ['The same icon for the same action as in the other SavOffice apps: Open, Share, Make a copy, Move to…, Restore, Delete forever, Find and replace, Paste without formatting, Comments', 'La stessa icona per la stessa azione come nelle altre app di SavOffice: Apri, Condividi, Crea una copia, Sposta in…, Ripristina, Elimina per sempre, Trova e sostituisci, Incolla senza formattazione, Commenti'],
      ['Home: choose which sections are pinned in the side menu and in which order (Settings › Sections of the home); the others stay under «More sections». New section: Recent, the documents opened lately (not pinned at first)', 'Home: scegli quali sezioni sono fissate nel menu laterale e in che ordine (Impostazioni › Sezioni della home); le altre restano in «Altre sezioni». Nuova sezione: Recenti, i documenti aperti di recente (non fissata all’inizio)'],
    ],
  },
  {
    v: '1.2.12', date: '2026-12-11', items: [
      ['The list of documents and every other page have the button that searches a command (⌘) next to the SavOffice apps, as the editor already had in its title bar; in the editor, when the title bar has no room for it (narrower windows), it is next to the apps', 'L’elenco dei documenti e tutte le altre pagine hanno il pulsante che cerca un comando (⌘) accanto alle app di SavOffice, come l’editor aveva già nella barra del titolo; nell’editor, quando la barra del titolo non ha posto per lui (finestre più strette), è accanto alle app'],
      ['The «Thesis» template is new: a title page laid out with dynamic spaces (university at the top, title in the middle, supervisor and candidate lower down, academic year at the bottom), a dedication, the abstract with keywords, contents and list of figures, chapters that each start on a new page with their sections, discussion, bibliography and acknowledgements; the pages before the chapters have unnumbered titles, left out of the contents', 'Il modello «Tesi di laurea» è nuovo: un frontespizio impaginato con gli spazi dinamici (università in alto, titolo al centro, relatore e candidato più in basso, anno accademico in fondo), la dedica, il sommario con le parole chiave, indice ed elenco delle figure, capitoli che cominciano ognuno su una pagina nuova con i loro paragrafi, discussione, bibliografia e ringraziamenti; le pagine prima dei capitoli hanno titoli senza numero, fuori dall’indice'],
      ['«Page break» has its own icon, a sheet cut by a dashed line: it no longer looks like a divider', '«Interruzione di pagina» ha una sua icona, un foglio tagliato da una linea tratteggiata: non sembra più un separatore'],
      ['New «Dynamic space» (Insert › Index and references, or ⌘/Ctrl+Shift+Enter): at least one line high, it grows by itself so that what follows it ends at the bottom of the page, up to the next page break. Several on the same page share the room; when what follows does not fit on the page, it stays one line high. Word and ODT files get one empty line', 'Nuovo «Spazio dinamico» (Inserisci › Indici e riferimenti, oppure ⌘/Ctrl+Maiusc+Invio): alto almeno una riga, cresce da solo perché quello che lo segue finisca in fondo alla pagina, fino alla prossima interruzione di pagina. Se ce ne sono più di uno sulla stessa pagina si dividono lo spazio; se quello che segue non ci sta nella pagina, resta alto una riga. Nei file Word e ODT diventa una riga vuota'],
      ['The «Class test» template is now a complete test: name, class, date and mark at the top, the instructions, then multiple-choice questions with boxes to tick, a true-or-false table, sentences to complete, items to match, open questions with lines to write on, and a table for the points', 'Il modello «Verifica» ora è una verifica completa: nome, classe, data e voto in cima, le istruzioni, poi domande a risposta multipla con le caselle da segnare, una tabella vero o falso, frasi da completare, elementi da collegare, domande aperte con le righe per scrivere e una tabella per il punteggio'],
    ],
  },
  {
    v: '1.2.11', date: '2026-12-11', items: [
      ['Insert media has a SavPhotos tab: your photos, favourites and albums, with a search by file name; one press inserts a photo (or choose several where the app takes more), and HEIC and TIFF photos arrive as JPEG', 'Inserisci media ha una scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome del file; un tocco inserisce una foto (o se ne scelgono più d’una dove l’app ne accetta di più), e le foto HEIC e TIFF arrivano come JPEG'],
    ],
  },
  {
    v: '1.2.10', date: '2026-12-10', items: [
      ['When your SavOffice space is running out (5% left, at least 50 MB) or is full, a note at the bottom says so in every app, with the way to SavDrive to free some; closed, it comes back the next day', 'Quando il tuo spazio di SavOffice sta per finire (resta il 5%, almeno 50 MB) o è pieno, una nota in basso lo dice in tutte le app, con il modo per liberarne in SavDrive; chiusa, torna il giorno dopo'],
    ],
  },
  {
    v: '1.2.9', date: '2026-12-09', items: [
      ['The SavOffice apps can be put in your own order: the pencil next to “Find an app…” in the grid of the apps, then drag them (or Space and the arrows); “Alphabetical order” goes back. The order is kept with your account and is the same in every app and in SavOffice for Mac', 'Le app di SavOffice si possono mettere nell’ordine che vuoi: la matita accanto a «Cerca un’app…» nella griglia delle app, poi trascinale (o Spazio e le frecce); «Ordine alfabetico» torna indietro. L’ordine resta salvato nel tuo account ed è lo stesso in tutte le app e in SavOffice per Mac'],
    ],
  },
  {
    v: '1.2.8', date: '2026-12-09', items: [
      ['New colour: SavDocuments is now blue-violet — the icon, the buttons, the links and the light and dark themes — as part of the new colours of SavOffice, whose logo now has the colours of SavDocuments, SavSpreadsheets and SavPresentations', 'Nuovo colore: SavDocuments ora è blu-viola — l’icona, i pulsanti, i link e i temi chiaro e scuro — nei nuovi colori di SavOffice, il cui logo ora ha i colori di SavDocuments, SavSpreadsheets e SavPresentations'],
    ],
  },
  {
    v: '1.2.7', date: '2026-12-09', items: [
      ['Undo on the list of documents: moving to the trash, restoring, renaming, moving to a folder, starring, making a copy, using as a template, creating, renaming or deleting a folder can be taken back with «Undo» in the message or with ⌘/Ctrl+Z. «Recent actions» (the clock at the top of the list) shows what was done in this visit, each with its own «Undo»; what is deleted forever is listed too, but cannot be undone', 'Annulla nell’elenco dei documenti: spostare nel cestino, ripristinare, rinominare, spostare in una cartella, mettere tra i preferiti, creare una copia, usare come modello, creare, rinominare o eliminare una cartella si possono annullare con «Annulla» nel messaggio o con ⌘/Ctrl+Z. «Azioni recenti» (l’orologio in cima all’elenco) mostra cosa hai fatto in questa visita, ognuna con il suo «Annulla»; anche ciò che è eliminato per sempre è elencato, ma non si può annullare'],
      ['Sharing: removing a person or a single-use link asks first; a person removed can be put back with «Undo», with the same permission and without a new email. A document already shared says «Manage sharing» in its menu and in the title of the window', 'Condivisione: togliere una persona o un link monouso chiede prima conferma; una persona tolta si può rimettere con «Annulla», con lo stesso permesso e senza una nuova email. Un documento già condiviso dice «Gestisci la condivisione» nel suo menu e nel titolo della finestra'],
    ],
  },
  {
    v: '1.2.6', date: '2026-12-02', items: [
      ['Bars: the classic view is shorter, the grouped one (File, Edit, Insert…) has more buttons; when they do not fit, «…» at the end shows the others. «Customise the bars» has the two views, each with its own buttons', 'Barre: la vista classica è più breve, quella raggruppata (File, Modifica, Inserisci…) ha più pulsanti; quando non entrano, «…» in fondo mostra gli altri. «Personalizza le barre» ha le due viste, ognuna con i suoi pulsanti'],
      ['A PDF converted with «Convert to SavDocuments» in SavPdfs opens here as a new document, with its titles and paragraphs', 'Un PDF convertito con «Converti in SavDocuments» di SavPdfs si apre qui come nuovo documento, con titoli e paragrafi'],
      ['«More typefaces…» opens the window shared by every app of SavOffice: the same included typefaces, Bunny Fonts and typefaces from file, looking and working the same everywhere', '«Altri caratteri…» apre la finestra comune a tutte le app di SavOffice: gli stessi caratteri inclusi, Bunny Fonts e caratteri da file, con lo stesso aspetto e funzionamento ovunque'],
      ['After «Save as PDF» a message offers «Open in SavPdfs»: the PDF opens there, to read it, sign it or edit its pages', 'Dopo «Salva come PDF» un messaggio propone «Apri in SavPdfs»: il PDF si apre lì, per leggerlo, firmarlo o modificarne le pagine'],
      ['Three or more - , _ or = alone on a line, then Enter: a separator (thin, thick or double; *** dotted and ~~~ dashed too), as in Word', 'Tre o più - , _ o = da soli su una riga, poi Invio: un separatore (sottile, spesso o doppio; anche *** a puntini e ~~~ tratteggiato), come in Word'],
      ['The schemes of the document (process, cycle, pyramid…) have an icon of their own, not that of SavDiagrams any more; their menu in the bar ends with «Diagram (SavDiagrams)», which puts a diagram of SavDiagrams as a linked object', 'Gli schemi del documento (processo, ciclo, piramide…) hanno un’icona loro, non più quella di SavDiagrams; il loro menu nella barra finisce con «Diagramma (SavDiagrams)», che inserisce un diagramma di SavDiagrams come oggetto collegato'],
      ['A linked object shows that it is one: a chip with its app on it (SavDiagrams, SavWhiteboard, SavSpreadsheets), and the Format panel says «Diagram of SavDiagrams» instead of «Picture». «Open in SavDiagrams» (also a double click) opens the original, to change it there. Fixed: in that panel the buttons overlapped', 'Un oggetto collegato si riconosce: un’etichetta con la sua app (SavDiagrams, SavWhiteboard, SavSpreadsheets), e il pannello Formato dice «Diagramma di SavDiagrams» invece di «Immagine». «Apri in SavDiagrams» (anche con un doppio clic) apre l’originale, per modificarlo lì. Corretto: in quel pannello i pulsanti si sovrapponevano'],
      ['What comes from another app of SavOffice is an object linked to it, not something to change here: a table of SavSpreadsheets is chosen whole and its cells are not written in, a chart taken from it does not show its data to change, a diagram or a board cannot be cropped. «Detach from the original» (bar of the object, right click, Format panel) makes it an ordinary table, chart or picture of the document', 'Ciò che arriva da un’altra app di SavOffice è un oggetto collegato, non qualcosa da modificare qui: una tabella di SavSpreadsheets si seleziona tutta e nelle sue celle non si scrive, un grafico preso da lì non mostra i dati da modificare, un diagramma o una lavagna non si ritagliano. «Scollega dall’originale» (barra dell’oggetto, clic destro, pannello Formato) lo trasforma in una tabella, un grafico o un’immagine normali del documento'],
      ['«Refresh object» on a diagram, a board or a chart inserted from another app of SavOffice: it is drawn again from the original now (it also refreshes itself when the original changes). The button is there only while the original can be reached: if it was deleted or is not shared with you any more, the picture stays as it is', '«Aggiorna oggetto» su un diagramma, una lavagna o un grafico inseriti da un’altra app di SavOffice: viene ridisegnato adesso dall’originale (si aggiorna anche da solo quando l’originale cambia). Il pulsante c’è solo finché l’originale è raggiungibile: se è stato eliminato o non è più condiviso con te, l’immagine resta com’è'],
      ['«Insert media»: the spreadsheets of the SavSpreadsheets tab are shown with a preview of their first sheet, and diagrams and boards that had no small picture yet get one', '«Inserisci media»: i fogli di calcolo della scheda SavSpreadsheets si vedono con l’anteprima del primo foglio, e diagrammi e lavagne ancora senza miniatura ne hanno una'],
      ['Fixed, in Firefox: «Paste» of the right-click menu with only the cursor in the text (nothing selected) pasted the words without their format', 'Corretto, in Firefox: «Incolla» del menu del clic destro con il solo cursore nel testo (nulla selezionato) incollava le parole senza il loro formato'],
      ['Fixed, in Firefox: «Paste» of the right-click menu went over the text selected before (often the one just copied), not where you clicked, because Firefox does not move the cursor at a right click. Now a right click outside the selection puts the cursor there (on a Mac it takes the word, as Chrome and Safari do)', 'Corretto, in Firefox: «Incolla» del menu del clic destro finiva sopra il testo selezionato prima (spesso quello appena copiato), non dove avevi cliccato, perché Firefox non sposta il cursore con il clic destro. Ora un clic destro fuori dalla selezione porta lì il cursore (su Mac prende la parola, come fanno Chrome e Safari)'],
      ['Fixed: pasting lost the overline, the small capitals and the letter spacing; a text copied in SavDocuments or SavBooks keeps its font and size too', 'Corretto: incollando si perdevano sopralineato, maiuscoletto e spaziatura delle lettere; un testo copiato in SavDocuments o SavBooks mantiene anche carattere e dimensione'],
      ['«Paste» of the right-click menu no longer asks the browser to read the clipboard when the last copy was made in the page and its window has not been left since: it pastes that copy, with its format, in every browser (no permission, no «Paste» bubble)', '«Incolla» del menu del clic destro non chiede più al browser di leggere gli appunti quando l’ultima copia è stata fatta nella pagina e la sua finestra non è stata lasciata da allora: incolla quella copia, con il suo formato, in ogni browser (nessun permesso, nessun fumetto «Incolla»)'],
      ['Diagrams of SavDiagrams, boards of SavWhiteboard and charts of SavSpreadsheets stay linked to their source: when it changes there, they are drawn again here when the page opens or its window comes back. If the source cannot be reached (deleted, not shared, offline, a file opened elsewhere) the last picture stays. Print and PDF are static; the file of the app keeps both the link and the picture', 'Diagrammi di SavDiagrams, lavagne di SavWhiteboard e grafici di SavSpreadsheets restano collegati alla loro fonte: quando cambiano lì, vengono ridisegnati qui all’apertura della pagina o al ritorno sulla sua finestra. Se la fonte non è raggiungibile (eliminata, non più condivisa, offline, un file aperto altrove) resta l’ultima immagine. Stampa e PDF sono statici; il file dell’app conserva sia il collegamento sia l’immagine'],
      ['Tables and charts taken from SavSpreadsheets are refreshed on their own too (the «Refresh» button stays)', 'Anche tabelle e grafici presi da SavSpreadsheets si aggiornano da soli (il pulsante «Aggiorna» resta)'],
      ['«Insert media»: a SavWhiteboard tab, to put a board in a document, a slide or a sheet', '«Inserisci media»: una scheda SavWhiteboard, per mettere una lavagna in un documento, una diapositiva o un foglio'],
      ['Fixed: «Paste» of the right-click menu pasted without format: the browser gives the clipboard back rebuilt («sanitized»), and the format of the copy was lost. Now the HTML is read as it was written, and what was copied in SavOffice is pasted exactly as the keys would', 'Corretto: «Incolla» del menu del clic destro incollava senza formato: il browser restituisce gli appunti ricostruiti («sanificati») e il formato della copia andava perso. Ora l’HTML viene letto com’era stato scritto, e ciò che è stato copiato in SavOffice viene incollato esattamente come con i tasti'],
      ['Fixed: «Copy» lost the format of a text taken inside a formatted part (a word in bold, in a colour, in a link): the words were copied, their look was not. It happened with the keys too', 'Corretto: «Copia» perdeva il formato di un testo preso dentro una parte formattata (una parola in grassetto, colorata, in un link): venivano copiate le parole ma non il loro aspetto. Succedeva anche con i tasti'],
      ['«Paste» of the right-click menu works wherever «Paste without formatting» does: when the browser refuses the clipboard with its formats, the words are pasted (with the look kept by the page, when they were copied in SavOffice)', '«Incolla» del menu del clic destro funziona ovunque funzioni «Incolla senza formattazione»: quando il browser rifiuta gli appunti con il loro formato, vengono incollate le parole (con l’aspetto ricordato dalla pagina, se erano state copiate in SavOffice)'],
      ['Fixed: «Paste» from the right-click menu did nothing when the browser did not let the page read the clipboard (a permission refused once, or a browser that asks every time): it only said to use the keys. Now it pastes what was last copied or cut in SavOffice in that tab', 'Corretto: «Incolla» dal menu del clic destro non faceva nulla quando il browser non lasciava leggere gli appunti alla pagina (un permesso negato una volta, o un browser che lo chiede ogni volta): diceva solo di usare i tasti. Ora incolla ciò che è stato copiato o tagliato per ultimo in SavOffice in quella scheda'],
      ['«Insert media»: one window, the same in every app of SavOffice, for pictures and videos, with an area where files are dropped and the tabs SavDrive, SavDiagrams and SavSpreadsheets; it opens on the tab of the command that was used', '«Inserisci media»: una sola finestra, uguale in tutte le app di SavOffice, per immagini e video, con un’area dove trascinare i file e le schede SavDrive, SavDiagrams e SavSpreadsheets; si apre sulla scheda del comando usato'],
      ['Insert → «Spreadsheet (SavSpreadsheets)»: cells of one of your spreadsheets as a table, or one of its charts; «Refresh from the spreadsheet» brings in the values of now', 'Inserisci → «Foglio di calcolo (SavSpreadsheets)»: celle di un tuo foglio di calcolo come tabella, oppure un suo grafico; «Aggiorna dal foglio di calcolo» porta dentro i valori di adesso'],
      ['New charts: funnel and world map (the labels name the countries)', 'Nuovi grafici: imbuto e mappa del mondo (le etichette indicano i paesi)'],
      ['A second way of seeing the bars, in the ⋮ menu: grouped under File · Edit · Insert · Format · View · More (the classic view stays the usual one)', 'Un secondo modo di vedere le barre, nel menu ⋮: raggruppate in File · Modifica · Inserisci · Formato · Visualizza · Altro (la vista classica resta quella di sempre)'],
      ['Fixed: «No pictures yet» in «My pictures» was laid out in three columns', 'Corretto: «Ancora nessuna immagine» in «Le mie immagini» era disposto su tre colonne'],
      ['Insert key: overwrite mode, where what you type replaces the text after the cursor (INS / OVR in the status bar; a click there does the same on keyboards without the key)', 'Tasto Ins: modalità sovrascrittura, in cui ciò che scrivi sostituisce il testo dopo il cursore (INS / SSC nella barra di stato; un clic lì fa lo stesso sulle tastiere senza il tasto)'],
      ['Right click: «Copy without formatting», «Paste» and «Paste without formatting»', 'Clic destro: «Copia senza formattazione», «Incolla» e «Incolla senza formattazione»'],
      ['Fixed: cut, copy and paste from the right-click menu did nothing when the text had lost its selection (always on tablets and phones); only the keys worked', 'Corretto: taglia, copia e incolla dal menu del clic destro non facevano nulla quando il testo aveva perso la selezione (sempre su tablet e telefoni); funzionavano solo i tasti'],
      ['New table: choose whether it has a header and a footer, and how many rows each (the tinted rows); «Footer row» in the Format panel too', 'Nuova tabella: scegli se ha intestazione e piè di tabella, e di quante righe (le righe colorate); «Riga di fondo» anche nel pannello Formato'],
      ['Overlined text, in «More formatting»', 'Testo sopralineato, in «Altra formattazione»'],
      ['Fixed: the line under the name of a signature was cut off; long names end with an ellipsis instead of running out', 'Corretto: la riga sotto il nome di una firma veniva tagliata; i nomi lunghi finiscono con i puntini invece di uscire dal riquadro'],
      ['The cloud button is there only for a document opened from SavDrive (it is linked and saves itself there); for any other document «Save a copy in SavDrive» is in the ⋮ menu', 'Il pulsante con la nuvola c’è solo per un documento aperto da SavDrive (è collegato e si salva lì da solo); per gli altri «Salva una copia in SavDrive» è nel menu ⋮'],
    ],
  },
  {
    v: '1.2.5', date: '2026-11-28', items: [
      ['“More” and the other action sheets are now the action sheet of SavComponents: drag its handle down to close it, the place shown marked with a tick', '«Altro» e gli altri fogli di azioni sono ora il foglio di azioni di SavComponents: trascina la maniglia in giù per chiuderlo, la sezione mostrata segnata con una spunta'],
    ],
  },
  {
    v: '1.2.4', date: '2026-11-28', items: [
      ['Phones: undo, redo and the copy in SavDrive are in ⋮ (the title bar has no room for them); the bar of the panels at the bottom shares its width among its buttons', 'Telefoni: annulla, ripeti e la copia in SavDrive sono in ⋮ (la barra del titolo non ha spazio per loro); la barra dei pannelli in basso divide la sua larghezza tra i pulsanti'],
      ['Fixed: the sheets that rise from the bottom on phones (menus, action sheets) reach the edges of the screen, without a strip along the sides', 'Corretto: i fogli che salgono dal basso sui telefoni (menu, fogli di azioni) arrivano ai bordi dello schermo, senza una striscia ai lati'],
    ],
  },
  {
    v: '1.2.3', date: '2026-11-28', items: [
      ['On phones and tablets the bar of the panels at the bottom no longer scrolls: it shows four, and “More” opens an action sheet with the others', 'Su telefoni e tablet la barra dei pannelli in basso non scorre più: ne mostra quattro, e «Altro» apre un foglio di azioni con gli altri'],
    ],
  },
  {
    v: '1.2.2', date: '2026-11-28', items: [
      ['On phones and tablets the places are in the bar at the bottom, as in every app of SavOffice; when they do not all fit, “More” opens an action sheet with the others', 'Su telefoni e tablet le sezioni sono nella barra in basso, come in ogni app di SavOffice; quando non ci stanno tutte, «Altro» apre un foglio di azioni con le altre'],
    ],
  },
  {
    v: '1.2.1', date: '2026-11-28', items: [
      ['Customise the bars: the preview scrolls when the bar is long and shows “Title” instead of the name of the file; on phones and tablets the list scrolls with a finger (the handle moves the rows)', 'Personalizza le barre: l’anteprima scorre quando la barra è lunga e mostra «Titolo» invece del nome del file; su telefoni e tablet l’elenco scorre con il dito (la maniglia sposta le righe)'],
    ],
  },
  {
    v: '1.2.0', date: '2026-11-28', items: [
      ['A smarter search of actions (⌘J): besides the commands it finds every option of the page (the items of its menus, its switches, the choices of its lists, its tabs) and what the thing chosen can do, as its right click', 'Una ricerca delle azioni più intelligente (⌘J): oltre ai comandi trova ogni opzione della pagina (le voci dei suoi menu, gli interruttori, le scelte degli elenchi, le schede) e cosa si può fare con ciò che è selezionato, come col clic destro'],
      ['Right click: the app’s own menu everywhere instead of the browser’s, with the actions of what is under the pointer (the ⋮ of a card or a row), of links, of the text and of the fields; Shift + right click still opens the browser’s menu. On phones and tablets a long press opens it; it never takes the focus from the text you are writing', 'Clic destro: il menu dell’app ovunque al posto di quello del browser, con le azioni di ciò che è sotto il puntatore (il ⋮ di una scheda o di una riga), dei collegamenti, del testo e dei campi; Maiusc + clic destro apre ancora il menu del browser. Su telefoni e tablet si apre con una pressione prolungata; non toglie mai il cursore dal testo che stai scrivendo'],
      ['Bars of your own (⋮ → Customise the bars): the title bar, the Insert bar, the toolbar and the status bar, with the buttons you choose, in your order and with the spaces you want, seeing a preview; it follows your account', 'Barre tutte tue (⋮ → Personalizza le barre): barra del titolo, barra Inserisci, barra degli strumenti e barra di stato con i pulsanti che scegli, nell’ordine e con gli spazi che vuoi, vedendone l’anteprima; segue il tuo account'],
    ],
  },
  {
    v: '1.1.0', date: '2026-11-26', items: [
      ['Real footnotes: each note at the bottom of the page of its reference, on screen, in print and in PDF', 'Vere note a piè di pagina: ogni nota in fondo alla pagina del suo richiamo, a schermo, in stampa e in PDF'],
      ['Save as PDF writes the file at once, without the print window: same pages, selectable text, links and bookmarks', 'Salva come PDF crea subito il file, senza la finestra di stampa: stesse pagine, testo selezionabile, link e segnalibri'],
      ['Header and footer: a double click on the top or bottom margin of a page writes them; they are also among the things to insert', 'Intestazione e piè di pagina: un doppio clic sul margine alto o basso della pagina li scrive; sono anche tra gli inserimenti'],
      ['Page break: the caret goes to the new page at once, and the empty space after it is no longer a place to write', 'Interruzione di pagina: il cursore va subito alla pagina nuova, e lo spazio vuoto che lascia non è più un posto dove scrivere'],
      ['The picture button opens a window to search free pictures, use your pictures again or choose one from the device', 'Il pulsante Immagine apre una finestra per cercare immagini libere, riusare le tue immagini o sceglierne una dal dispositivo'],
      ['The Format panel opens by itself when a picture, chart or table is chosen', 'Il pannello Formato si apre da solo quando scegli un’immagine, un grafico o una tabella'],
      ['Downloads in one window of cards, as in SavPresentations', 'Download in un’unica finestra a schede, come in SavPresentations'],
      ['Settings in sections, the name of the page in the browser tab, the same icons as the other Sav apps', 'Impostazioni a sezioni, il nome della pagina nella scheda del browser, le stesse icone delle altre app Sav'],
      ['First page on phones: no animations on touch, a tidier top bar and list of features', 'Prima pagina sui telefoni: niente animazioni al tocco, barra in alto ed elenco delle funzioni più ordinati'],
    ],
  },
  {
    v: '1.0.0', date: '2026-11-25', items: [
      ['First version: real pages, rulers and margins, 43 templates, tables, charts, diagrams, shapes, formulas and QR codes', 'Prima versione: pagine vere, righelli e margini, 43 modelli, tabelle, grafici, schemi, forme, formule e codici QR'],
      ['Writing together, comments, personal notes, versions and sharing with roles and single-use links', 'Scrittura insieme, commenti, note personali, versioni e condivisione con ruoli e link usa e getta'],
      ['Word, .savdoc, HTML, EPUB, Markdown and text files; recent documents also offline', 'File Word, .savdoc, HTML, EPUB, Markdown e testo; i documenti recenti anche offline'],
    ],
  },
];
