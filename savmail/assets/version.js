/** The version of SavMail (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '1.0.26';

export const CHANGES = [
  {
    v: '1.0.26', date: '2026-12-29', items: [
      ['In the installed app an open message takes the whole screen of the phone, and the first screen fits without scrolling', 'Nell’app installata un messaggio aperto occupa tutto lo schermo del telefono, e la prima schermata si vede senza scorrere'],
      ['In a narrow list the number of the selected messages no longer goes under the buttons', 'In un elenco stretto il numero dei messaggi selezionati non finisce più sotto i pulsanti'],
      ['The tables inside a message are readable on a phone: words are no longer split letter by letter', 'Le tabelle dentro un messaggio si leggono anche sul telefono: le parole non sono più spezzate lettera per lettera'],
      ['Email addresses, on a phone: the buttons of each address are on one row', 'Indirizzi email, sul telefono: i pulsanti di ogni indirizzo stanno su una riga'],
    ],
  },
  {
    v: '1.0.25', date: '2026-12-29', items: [
      ['The search of actions (⌘J or Ctrl+J) answers, moves and archives the message open or the ones chosen, and has every button of the window where you write', 'La ricerca delle azioni (⌘J o Ctrl+J) risponde, sposta e archivia il messaggio aperto o quelli scelti, e ha tutti i pulsanti della finestra in cui scrivi'],
      ['The search of actions (⌘J or Ctrl+J) finds each section of the settings, also by the names of what is in it, and opens also while you write in a field; the actions of a menu carry the name of what they act on', 'La ricerca delle azioni (⌘J o Ctrl+J) trova ogni sezione delle impostazioni, anche dai nomi di ciò che contiene, e si apre anche mentre scrivi in un campo; le azioni di un menu portano il nome di ciò su cui agiscono'],
      ['The keys typed in the search of actions no longer act on what is selected in the page behind', 'I tasti premuti nella ricerca delle azioni non agiscono più su ciò che è selezionato nella pagina dietro'],
      ['Replying to or forwarding a message from the right click, without opening it first, quotes its text and keeps its attachments', 'Rispondendo o inoltrando un messaggio dal clic destro, senza prima aprirlo, ci sono il suo testo citato e i suoi allegati'],
    ],
  },
  {
    v: '1.0.24', date: '2026-12-29', items: [
      ['Improve, rephrase, expand or shorten the selected text with an open-source AI model that runs on your computer, with Ollama: right click on the selection, «Rewrite with local AI». The text does not leave the computer; you can switch it off in «Spelling and grammar»', 'Migliora, riformula, espandi o riduci il testo selezionato con un modello di AI open source che gira sul tuo computer, con Ollama: clic destro sulla selezione, «Riscrivi con l’AI locale». Il testo non esce dal computer; si spegne in «Ortografia e grammatica»'],
    ],
  },
  {
    v: '1.0.23', date: '2026-12-29', items: [
      ['Spelling and grammar are checked while you write: mistakes are underlined, each paragraph in its own language (Italian, English, French, German, Spanish, Portuguese, Dutch, Polish, Romanian), and a press on the word shows what to write instead. The text never leaves your device. In «Spelling and grammar» you choose what to mark, in which languages, or switch it off', 'Ortografia e grammatica si controllano mentre scrivi: gli errori sono sottolineati, ogni paragrafo nella sua lingua (italiano, inglese, francese, tedesco, spagnolo, portoghese, olandese, polacco, romeno), e premendo la parola vedi come correggerla. Il testo non esce dal tuo dispositivo. In «Ortografia e grammatica» scegli cosa segnare, in quali lingue, o lo spegni'],
    ],
  },
  {
    v: '1.0.22', date: '2026-12-28', items: [
      ['The page you see before signing in is new: in the installed app it is a few screens to swipe, with «Sign in» and «Start for free» always at hand; on the web it is a page with pictures made for your screen, phone, tablet or computer', 'La pagina che vedi prima di accedere è nuova: nell’app installata sono poche schermate da scorrere, con «Accedi» e «Inizia gratis» sempre a portata di mano; sul web è una pagina con immagini fatte per il tuo schermo, telefono, tablet o computer'],
    ],
  },
  {
    v: '1.0.21', date: '2026-12-28', items: [
      ['On a phone the address that received a message is written whole, on a line with the date', 'Sul telefono l’indirizzo che ha ricevuto un messaggio è scritto intero, su una riga con la data'],
      ['A message that starts from a link keeps its paragraphs, without large gaps between them', 'Un messaggio che parte da un link mantiene i suoi paragrafi, senza grandi vuoti tra uno e l’altro'],
    ],
  },
  {
    v: '1.0.20', date: '2026-12-28', items: [
      ['Settings › Account › Picture and video search: a key of your own of Brave Search or YouTube, to search the whole web from «Insert media» in the apps that take pictures and videos', 'Impostazioni › Account › Ricerca di immagini e video: una chiave tua di Brave Search o YouTube, per cercare in tutto il web da «Inserisci media» nelle app che accettano immagini e video'],
    ],
  },
  {
    v: '1.0.19', date: '2026-12-28', items: [
      ['The round button at the bottom right on a phone looks the same as in the other apps', 'Il pulsante tondo in basso a destra sul telefono ha lo stesso aspetto delle altre app'],
      ['On a phone the pages no longer end with a footer: the language, what’s new, the privacy notice and the terms are in the menu of your picture, at the top right', 'Sul telefono le pagine non finiscono più con un piè di pagina: la lingua, le novità, la privacy e i termini sono nel menu della tua immagine, in alto a destra'],
    ],
  },
  {
    v: '1.0.18', date: '2026-12-21', items: [
      ['In English the stars are now called favourites: «Add to favourites», «Remove from favourites» and the «Favourites» list, as «Preferiti» in Italian', 'In inglese le stelle ora si chiamano favourites: «Add to favourites», «Remove from favourites» e l’elenco «Favourites», come «Preferiti» in italiano'],
    ],
  },
  {
    v: '1.0.17', date: '2026-12-21', items: [
      ['While the mail loads you now see its shape in soft grey (the list of messages, the message) instead of a spinner', 'Mentre la posta si carica ora vedi la sua forma in grigio chiaro (l’elenco dei messaggi, il messaggio) al posto della rotellina'],
    ],
  },
  {
    v: '1.0.16', date: '2026-12-19', items: [
      ['Dates in British English; no focus ring when a window opens by click, one close button on phone menus', 'Date inglesi in formato britannico; nessun riquadro di focus quando una finestra si apre con un clic, un solo pulsante di chiusura nei menu del telefono'],
    ],
  },
  {
    v: '1.0.15', date: '2026-12-19', items: [
      ['Empty the trash and Delete all spam, in the bar of the Trash and of Spam, after a confirm', 'Svuota il cestino ed Elimina tutto lo spam, nella barra del Cestino e dello Spam, dopo una conferma'],
    ],
  },
  {
    v: '1.0.14', date: '2026-12-19', items: [
      ['The logo lines up with Write, times use the 24-hour clock, Move to the trash as in the other apps (Delete forever in the Trash), the number of chosen messages in the list bar, attachment icons show again, Settings open on Account, Start for free on the first page', 'Il logo è in linea con Scrivi, orari nel formato 24 ore, Sposta nel cestino come nelle altre app (Elimina per sempre nel Cestino), il numero di messaggi scelti nella barra dell\'elenco, tornano le icone degli allegati, le Impostazioni si aprono su Account, Inizia gratis nella prima pagina'],
    ],
  },
  {
    v: '1.0.13', date: '2026-12-19', items: [
      ['No more Back to the home buttons: the logo takes you there', 'Niente più pulsanti Torna alla home: ci porta il logo'],
    ],
  },
  {
    v: '1.0.12', date: '2026-12-19', items: [
      ['Buttons and messages use the same words as the rest of SavOffice («Unstar»…)', 'Pulsanti e messaggi usano le stesse parole del resto di SavOffice («Preferiti», «Aggiungi ai preferiti», «Togli dai preferiti»…)'],
    ],
  },
  {
    v: '1.0.11', date: '2026-12-19', items: [
      ['The icon of the passkeys button in the settings of the Vault shows again; the button to write and the stars have the size they were meant to have', 'L’icona del pulsante delle passkey nelle impostazioni del Vault si vede di nuovo; il pulsante per scrivere e le stelle hanno la dimensione prevista'],
    ],
  },
  {
    v: '1.0.10', date: '2026-12-19', items: [
      ['The link to write a new message also takes its text (body), so SavSplits can open it with who pays whom', 'Il link per scrivere un nuovo messaggio accetta anche il testo (body), così SavSplits può aprirlo con chi paga chi'],
    ],
  },
  {
    v: '1.0.9', date: '2026-12-19', items: [
      ['Other apps can open a new message with its recipients in cc and bcc and its subject already filled (SavClasses writes to a class with its students in bcc)', 'Le altre app possono aprire un nuovo messaggio con destinatari in cc e ccn e oggetto già compilati (SavClasses scrive a una classe con gli studenti in ccn)'],
    ],
  },
  {
    v: '1.0.8', date: '2026-12-18', items: [
      ['SavOffice Admin shows the numbers of SavMail (Settings › SavMail: how many accounts used it and how much it keeps, never what) and the log of what the administrators did in it, kept 7 days', 'SavOffice Admin mostra i numeri di SavMail (Impostazioni › SavMail: quanti account l’hanno usata e quanto contiene, mai cosa) e il registro di cosa hanno fatto gli amministratori, tenuto 7 giorni'],
    ],
  },
  {
    v: '1.0.7', date: '2026-12-18', items: [
      ['SavOffice for Mac: the mailboxes in the Vault open with Touch ID too; the PIN again every 30 days', 'SavOffice per Mac: le caselle nel Vault si aprono anche con Touch ID; il PIN di nuovo ogni 30 giorni'],
    ],
  },
  {
    v: '1.0.6', date: '2026-12-18', items: [
      ['Emails: the logo of SavOffice next to the one of SavMail, “SavOffice account”, and in the footer who sends them and whose project SavOffice is', 'Email: il logo di SavOffice accanto a quello di SavMail, «account SavOffice», e nel piè di pagina chi le invia e di chi è il progetto SavOffice'],
    ],
  },
  {
    v: '1.0.5', date: '2026-12-17', items: [
      ['Addresses: besides the suggested colours, any other one', 'Indirizzi: oltre ai colori pronti, qualsiasi altro'],
      ['Previews: the note under a document or a spreadsheet no longer touches the edge', 'Anteprime: la nota sotto un documento o un foglio di calcolo non tocca più il bordo'],
      ['⌘F (Ctrl+F on Windows and Linux) goes to the search of the app; pressed again, it opens the one of the browser. It works inside an open message too', '⌘F (Ctrl+F su Windows e Linux) porta alla ricerca dell’app; premuto di nuovo apre quella del browser. Vale anche dentro un messaggio aperto'],
    ],
  },
  {
    v: '1.0.4', date: '2026-12-17', items: [
      ['The attachments you download are in a panel, as in SavDrive, and are saved one at a time: a browser that asks where to save each one no longer loses the others', 'Gli allegati che scarichi compaiono in un pannello, come in SavDrive, e si salvano uno alla volta: un browser che chiede dove salvare ciascuno non perde più gli altri'],
    ],
  },
  {
    v: '1.0.3', date: '2026-12-17', items: [
      ['The preview also shows Word, Excel, PowerPoint, OpenDocument and RTF files, e-books, calendars, contacts, draw.io diagrams, and the boards, diagrams, notebooks and lists of SavOffice: attachments open without downloading them', 'L’anteprima mostra anche file Word, Excel, PowerPoint, OpenDocument e RTF, e-book, calendari, contatti, diagrammi draw.io, e lavagne, diagrammi, quaderni ed elenchi di SavOffice: gli allegati si aprono senza scaricarli'],
      ['Documents and books in the preview have their real pages, whole; a workbook has all its sheets, to go through from the tabs at the bottom', 'Nell’anteprima documenti e libri hanno le loro vere pagine, per intero; una cartella di lavoro ha tutti i suoi fogli, da sfogliare con le schede in basso'],
    ],
  },
  {
    v: '1.0.2', date: '2026-12-17', items: [
      ['A double click on a message opens it in a window of its own, larger, with the same buttons and the same keys. It is also in the right click: «Open in a window»', 'Un doppio clic su un messaggio lo apre in una finestra dedicata, più grande, con gli stessi pulsanti e le stesse scorciatoie. È anche nel clic destro: «Apri in una finestra»'],
      ['Outlook, Hotmail and Live addresses can be connected, with Microsoft’s own sign-in: SavMail never sees your password', 'Gli indirizzi Outlook, Hotmail e Live si possono collegare, con l’accesso di Microsoft: SavMail non vede mai la tua password'],
    ],
  },
  {
    v: '1.0.1', date: '2026-12-16', items: [
      ['Two-step verification: in the settings, under Account, you can ask for a second confirmation when you sign in to SavOffice with email and password, with a passkey (fingerprint, face, security key) or the code of an authenticator app. It holds in every app, with recovery codes for when you lose your phone', 'Verifica in due passaggi: nelle impostazioni, in Account, puoi chiedere una seconda conferma quando entri in SavOffice con email e password, con una passkey (impronta, volto, chiave di sicurezza) o il codice di un’app. Vale in tutte le app, con codici di recupero se perdi il telefono'],
      ['The Vault opens with a passkey instead of the PIN: the fingerprint or the face of your device (Touch ID, Face ID, Windows Hello), your password manager or a security key. Set it up once in Settings › Security: it holds in SavDrive, SavPhotos, SavMail and SavAuthenticator, and the PIN keeps working', 'Il Vault si apre con una passkey al posto del PIN: l’impronta o il volto del tuo dispositivo (Touch ID, Face ID, Windows Hello), il tuo gestore di password o una chiave di sicurezza. Attivala una volta in Impostazioni › Sicurezza: vale in SavDrive, SavPhotos, SavMail e SavAuthenticator, e il PIN continua a valere'],
      ['In the apps for Android, the fingerprint or the face opens the Vault (version 1.2.1 of the app)', 'Nelle app per Android il Vault si apre con l’impronta o il volto (versione 1.2.1 dell’app)'],
      ['The side menu no longer shows while SavMail is locked: it comes back once it is open', 'Il menu laterale non compare più mentre SavMail è bloccata: torna quando la apri'],
      ['The page that opens the Vault is the same as in the other apps, with one choice: remember it for 30 minutes. Whether SavMail stays open on this device is now in Settings › Security', 'La pagina che apre il Vault è uguale a quella delle altre app, con una sola scelta: ricordarlo per 30 minuti. Se SavMail resta aperta su questo dispositivo si decide ora in Impostazioni › Sicurezza'],
    ],
  },
  {
    v: '1.0.0', date: '2026-12-16', items: [
      ['SavMail 1.0: the tests are over', 'SavMail 1.0: la fase di prova è finita'],
      ['Your addresses from any provider in one place: one inbox for all of them, or each with its own folders', 'I tuoi indirizzi di qualsiasi provider in un solo posto: un’unica posta in arrivo per tutti, oppure ciascuno con le sue cartelle'],
      ['Closed by the SavOffice Vault, with senders that cannot see when you read and attachments previewed in the app', 'Chiusa dal Vault di SavOffice, con mittenti che non vedono quando leggi e allegati in anteprima nell’app'],
    ],
  },
  {
    v: '0.11.1', date: '2026-12-16', items: [
      ['The preview of an attachment is the same window as in SavDrive: PDF pages one under the other, players for video and audio, HEIC and TIFF pictures, the files of SavDocuments, SavSpreadsheets and SavPresentations, and what is inside a ZIP, 7z or TAR archive', 'L’anteprima di un allegato è la stessa finestra di SavDrive: pagine dei PDF una sotto l’altra, lettori per video e audio, immagini HEIC e TIFF, file di SavDocuments, SavSpreadsheets e SavPresentations, e il contenuto di un archivio ZIP, 7z o TAR'],
    ],
  },
  {
    v: '0.11.0', date: '2026-12-16', items: [
      ['The SavOffice Vault opens SavMail, and only it: the same PIN and recovery password as in SavDrive, SavPhotos and SavAuthenticator. It comes before the first address, and if you do not have one you create it right here', 'SavMail si apre con il Vault di SavOffice, e solo con quello: stesso PIN e stessa password di ripristino di SavDrive, SavPhotos e SavAuthenticator. Viene prima del primo indirizzo e, se non ne hai uno, lo crei direttamente qui'],
      ['If you already used SavMail, it asks you to connect the Vault once and keeps all your mailboxes; the password of a mailbox and the recovery code then stop opening it', 'Se usavi già SavMail, ti chiede una volta di collegare il Vault e tiene tutte le tue caselle; la password di una casella e il codice di recupero poi non la aprono più'],
      ['Settings › Security: change the PIN of the Vault or make a new recovery password, for every app', 'Impostazioni › Sicurezza: cambia il PIN del Vault o crea una nuova password di ripristino, per tutte le app'],
      ['The Vault can be remembered for 30 minutes: the PIN is not asked again meanwhile, here and in the other apps that use the Vault. The PIN is never saved, and locking SavMail ends it everywhere at once', 'Il Vault si può ricordare per 30 minuti: nel frattempo il PIN non viene richiesto, qui e nelle altre app che usano il Vault. Il PIN non viene mai salvato, e bloccare SavMail annulla tutto subito ovunque'],
      ['Press the picture of the sender to choose a message, on the phone too', 'Premi l’immagine del mittente per selezionare un messaggio, anche sul telefono'],
      ['The bar of an open message: Back stays still on the left, and what does not fit is under «…»', 'La barra di un messaggio aperto: Indietro resta fermo a sinistra, e ciò che non ci sta è sotto «…»'],
      ['The star of a message takes room in the list only when it is on; with the pointer over a message it shows in place of the date', 'La stella di un messaggio occupa spazio nell’elenco solo quando è attiva; passando il puntatore su un messaggio compare al posto della data'],
      ['Fixed: Escape in an open menu also closed the message', 'Risolto: Esc in un menu aperto chiudeva anche il messaggio'],
    ],
  },
  {
    v: '0.10.16', date: '2026-12-15', items: [
      ['While you write a message, drop the files anywhere on the page to attach them, with the same panel as in the other SavOffice apps', 'Mentre scrivi un messaggio, rilascia i file in qualsiasi punto della pagina per allegarli, con lo stesso riquadro delle altre app di SavOffice'],
    ],
  },
  {
    v: '0.10.15', date: '2026-12-12', items: [
      ['Icons: the same drawing in every SavOffice app (some apps drew the account, the look, the trash and other common icons in another way)', 'Icone: lo stesso disegno in tutte le app di SavOffice (alcune app disegnavano l’account, l’aspetto, il cestino e altre icone comuni in un altro modo)'],
    ],
  },
  {
    v: '0.10.14', date: '2026-12-12', items: [
      ['Settings: «Ways to sign in» has the icon of signing in (the shield is the one of the admin area), Sharing the one of sharing, the new items the one of «New», «All options» the one of the custom options', 'Impostazioni: «Modi per entrare» ha l’icona dell’accesso (lo scudo è quella dell’area di amministrazione), Condivisione quella del condividere, i nuovi elementi quella di «Nuovo», «Tutte le opzioni» quella delle opzioni personalizzate'],
    ],
  },
  {
    v: '0.10.13', date: '2026-12-11', items: [
      ['Settings: the same icons, descriptions and back button as in the other SavOffice apps; the note on the account says it is the one of SavOffice', 'Impostazioni: le stesse icone, le stesse descrizioni e lo stesso pulsante per tornare indietro delle altre app di SavOffice; la nota sull’account dice che è quello di SavOffice'],
    ],
  },
  {
    v: '0.10.12', date: '2026-12-11', items: [
      ['Settings: the same sections, names and order as in the other SavOffice apps', 'Impostazioni: le stesse sezioni, gli stessi nomi e lo stesso ordine delle altre app di SavOffice'],
    ],
  },
  {
    v: '0.10.11', date: '2026-12-11', items: [
      ['The right click (a long press on phones) on a message has “Open in a new tab” and “Move to…” too, and on the message open it shows what its bar does; in the Trash it says “Delete forever”, as it is, also on the bar of the message', 'Il clic destro (una pressione lunga sui telefoni) su un messaggio ha anche «Apri in una nuova scheda» e «Sposta in…», e sul messaggio aperto mostra quello che fa la sua barra; nel Cestino dice «Elimina per sempre», com’è davvero, anche nella barra del messaggio'],
      ['The right click on an attachment previews or downloads it; on a folder of the side menu it opens it, here or in a new tab; on an email address of the settings it opens its inbox, edits or removes it; on the list, outside the messages: write, check for new mail, select all', 'Il clic destro su un allegato lo mostra in anteprima o lo scarica; su una cartella del menu laterale la apre, qui o in una nuova scheda; su un indirizzo email delle impostazioni apre la sua posta in arrivo, lo modifica o lo rimuove; sull’elenco, fuori dai messaggi: scrivi, controlla nuova posta, seleziona tutto'],
      ['The same icon for the same thing in every app of SavOffice: open, move, edit, delete the account; the filter of the list, the arrows of the preview of the attachments and the “Look” tab of the settings had an empty icon, now they show it', 'La stessa icona per la stessa cosa in tutte le app di SavOffice: apri, sposta, modifica, elimina l’account; il filtro dell’elenco, le frecce dell’anteprima degli allegati e la scheda «Aspetto» delle impostazioni avevano un’icona vuota, ora la mostrano'],
    ],
  },
  {
    v: '0.10.10', date: '2026-12-11', items: [
      ['The top bar has the button that searches a command (⌘), next to the SavOffice apps: it opens the same search as ⌘J / Ctrl+J, with a mouse or a finger too. On phones it is in the menu of the long press', 'La barra in alto ha il pulsante che cerca un comando (⌘), accanto alle app di SavOffice: apre la stessa ricerca di ⌘J / Ctrl+J, anche con il mouse o con un dito. Sui telefoni è nel menu della pressione prolungata'],
    ],
  },
  {
    v: '0.10.9', date: '2026-12-10', items: [
      ['When your SavOffice space is running out (5% left, at least 50 MB) or is full, a note at the bottom says so in every app, with the way to SavDrive to free some; closed, it comes back the next day', 'Quando il tuo spazio di SavOffice sta per finire (resta il 5%, almeno 50 MB) o è pieno, una nota in basso lo dice in tutte le app, con il modo per liberarne in SavDrive; chiusa, torna il giorno dopo'],
    ],
  },
  {
    v: '0.10.8', date: '2026-12-09', items: [
      ['The SavOffice apps can be put in your own order: the pencil next to “Find an app…” in the grid of the apps, then drag them (or Space and the arrows); “Alphabetical order” goes back. The order is kept with your account and is the same in every app and in SavOffice for Mac', 'Le app di SavOffice si possono mettere nell’ordine che vuoi: la matita accanto a «Cerca un’app…» nella griglia delle app, poi trascinale (o Spazio e le frecce); «Ordine alfabetico» torna indietro. L’ordine resta salvato nel tuo account ed è lo stesso in tutte le app e in SavOffice per Mac'],
    ],
  },
  {
    v: '0.10.7', date: '2026-12-09', items: [
      ['New colour: SavMail is now dark blue — the icon, the buttons, the links and the light and dark themes — as part of the new colours of SavOffice, whose logo now has the colours of SavDocuments, SavSpreadsheets and SavPresentations', 'Nuovo colore: SavMail ora è blu scuro — l’icona, i pulsanti, i link e i temi chiaro e scuro — nei nuovi colori di SavOffice, il cui logo ora ha i colori di SavDocuments, SavSpreadsheets e SavPresentations'],
    ],
  },
  {
    v: '0.10.6', date: '2026-12-02', items: [
      ['Bars: when the buttons do not all fit, «…» at the end shows the others (the bar can still be scrolled)', 'Barre: quando i pulsanti non entrano tutti, «…» in fondo mostra gli altri (la barra si può ancora scorrere)'],
      ['Fixed: «Paste» from the right-click menu did nothing when the browser did not let the page read the clipboard (a permission refused once, or a browser that asks every time): it only said to use the keys. Now it pastes what was last copied or cut in SavOffice in that tab', 'Corretto: «Incolla» dal menu del clic destro non faceva nulla quando il browser non lasciava leggere gli appunti alla pagina (un permesso negato una volta, o un browser che lo chiede ogni volta): diceva solo di usare i tasti. Ora incolla ciò che è stato copiato o tagliato per ultimo in SavOffice in quella scheda'],
      ['Changing the password or the servers of a mailbox is counted like adding one: too many attempts in a short time are refused', 'Cambiare la password o i server di una casella è contato come aggiungerne una: troppi tentativi in poco tempo vengono rifiutati'],
      ['Right click in the message you are writing: «Copy without formatting» and «Paste without formatting»', 'Clic destro nel messaggio che stai scrivendo: «Copia senza formattazione» e «Incolla senza formattazione»'],
      ['Safer messages: the styles of a message can no longer leave their place in the page that shows it, and pictures hidden in image-set() are held back like the others', 'Messaggi più sicuri: gli stili di un messaggio non possono più uscire dal loro posto nella pagina che lo mostra, e le immagini nascoste in image-set() sono trattenute come le altre'],
    ],
  },
  {
    v: '0.10.5', date: '2026-11-28', items: [
      ['“More” and the other action sheets are now the action sheet of SavComponents: drag its handle down to close it, the place shown marked with a tick', '«Altro» e gli altri fogli di azioni sono ora il foglio di azioni di SavComponents: trascina la maniglia in giù per chiuderlo, la sezione mostrata segnata con una spunta'],
    ],
  },
  {
    v: '0.10.4', date: '2026-11-28', items: [
      ['Fixed: the sheets that rise from the bottom on phones (menus, action sheets) reach the edges of the screen, without a strip along the sides', 'Corretto: i fogli che salgono dal basso sui telefoni (menu, fogli di azioni) arrivano ai bordi dello schermo, senza una striscia ai lati'],
    ],
  },
  {
    v: '0.10.3', date: '2026-11-28', items: [
      ['Fixed: on phones the button with all the apps of SavOffice is back; the bar on top has the logo and the name on the left, the apps and the account on the right, and the search on a row of its own; the button to write floats above the bar at the bottom', 'Corretto: sui telefoni torna il pulsante con tutte le app di SavOffice; la barra in alto ha logo e nome a sinistra, le app e l’account a destra, e la ricerca su una riga a sé; il pulsante per scrivere sta sopra la barra in basso'],
    ],
  },
  {
    v: '0.10.2', date: '2026-11-28', items: [
      ['On phones and tablets the main folders are in the bar at the bottom, as in every app of SavOffice; “More” opens an action sheet with spam, trash, all the folders and the addresses', 'Su telefoni e tablet le cartelle principali sono nella barra in basso, come in ogni app di SavOffice; «Altro» apre un foglio di azioni con spam, cestino, tutte le cartelle e gli indirizzi'],
    ],
  },
  {
    v: '0.10.1', date: '2026-11-28', items: [
      ['Keyboard shortcuts: a letter is never a shortcut by itself any more, only with ⌥⇧ (Alt+Shift), so typing or a key pressed by mistake does nothing; the arrows, / and ? work as before', 'Scorciatoie da tastiera: una lettera da sola non è più mai una scorciatoia, solo con ⌥⇧ (Alt+Shift), così scrivere o premere un tasto per sbaglio non fa nulla; frecce, / e ? funzionano come prima'],
      ['Customise the bars: the preview scrolls when the bar is long and shows “Title” instead of the name of the file; on phones and tablets the list scrolls with a finger (the handle moves the rows)', 'Personalizza le barre: l’anteprima scorre quando la barra è lunga e mostra «Titolo» invece del nome del file; su telefoni e tablet l’elenco scorre con il dito (la maniglia sposta le righe)'],
    ],
  },
  {
    v: '0.10.0', date: '2026-11-28', items: [
      ['A smarter search of actions (⌘J): besides the commands it finds every option of the page (the items of its menus, its switches, the choices of its lists, its tabs) and what the thing chosen can do, as its right click', 'Una ricerca delle azioni più intelligente (⌘J): oltre ai comandi trova ogni opzione della pagina (le voci dei suoi menu, gli interruttori, le scelte degli elenchi, le schede) e cosa si può fare con ciò che è selezionato, come col clic destro'],
      ['Right click: the app’s own menu everywhere instead of the browser’s, with the actions of what is under the pointer (the ⋮ of a card or a row), of links, of the text and of the fields; Shift + right click still opens the browser’s menu — on a message: open, reply, forward, read or unread, star, archive, spam, delete (on all the ones chosen); on phones and tablets a long press opens it, and it never takes the focus from the text you are writing', 'Clic destro: il menu dell’app ovunque al posto di quello del browser, con le azioni di ciò che è sotto il puntatore (il ⋮ di una scheda o di una riga), dei collegamenti, del testo e dei campi; Maiusc + clic destro apre ancora il menu del browser — su un messaggio: apri, rispondi, inoltra, letto o non letto, stella, archivia, spam, elimina (su tutti quelli scelti); su telefoni e tablet si apre con una pressione prolungata, e non toglie mai il cursore dal testo che stai scrivendo'],
      ['The bar of a new message is yours (⋮ → Customise the bars): choose its buttons, their order and the spaces between them, seeing a preview, with more to pick from (strikethrough, alignment, indent, line, undo); it follows your account', 'La barra di un nuovo messaggio è tua (⋮ → Personalizza le barre): scegli i pulsanti, il loro ordine e gli spazi tra loro, con un’anteprima e altri tra cui scegliere (barrato, allineamento, rientro, linea, annulla); segue il tuo account'],
    ],
  },
  {
    v: '0.9.1', date: '2026-11-27', items: [
      ['The recipients suggested from SavContacts while you type a name or an address', 'I destinatari suggeriti da SavContacts mentre scrivi un nome o un indirizzo'],
    ],
  },
  {
    v: '0.9.0', date: '2026-11-27', items: [
      ['First version, for testing: your mailboxes of Gmail, Outlook, Yahoo, iCloud, Aruba, Libero or any IMAP provider in one place', 'Prima versione, in prova: le tue caselle di Gmail, Outlook, Yahoo, iCloud, Aruba, Libero o di qualsiasi provider IMAP in un solo posto'],
      ['Up to ten addresses: the folders of all of them together (one inbox for all), or each with its own', 'Fino a dieci indirizzi: le cartelle di tutti insieme (un’unica posta in arrivo), o ciascuno con le sue'],
      ['Read, reply, forward, write with attachments; drafts, archive, spam, trash and folders, the same as in every other mail app', 'Leggi, rispondi, inoltra, scrivi con allegati; bozze, archivio, spam, cestino e cartelle, gli stessi di ogni altra app di posta'],
      ['Encrypted: servers, passwords and signatures are locked with a key that only your devices hold; messages are never kept by SavMail', 'Cifrata: server, password e firme sono chiusi con una chiave che hanno solo i tuoi dispositivi; SavMail non conserva mai i messaggi'],
      ['Pictures from the internet held back until you ask (they tell the sender you read the message); no scripts in messages, ever', 'Le immagini da internet restano bloccate finché non le chiedi (dicono al mittente che hai letto il messaggio); mai script nei messaggi'],
    ],
  },
];
