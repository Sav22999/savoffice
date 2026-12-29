/** The version of SavDrive (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '1.3.9';

export const CHANGES = [
  {
    v: '1.3.9', date: '2026-12-29', items: [
      ['In the installed app, on phones and tablets: hold a finger on a file to choose it, then tap the others; how many are chosen is at the top and what you can do with them is at the bottom, under the thumb', 'Nell’app installata, su telefoni e tablet: tieni il dito su un file per selezionarlo, poi tocca gli altri; in alto c’è quanti sono e in basso, sotto il pollice, che cosa puoi farne'],
      ['In the installed app a folder has its name with the way back, and going back finds the list where you left it', 'Nell’app installata una cartella ha il suo nome con la freccia per tornare indietro, e tornando ritrovi l’elenco dove l’avevi lasciato'],
      ['In the installed app sorting, the list or the cards and the rest are buttons on one row, and the button + no longer covers «New folder» in an empty drive', 'Nell’app installata ordine, elenco o schede e il resto sono pulsanti su una sola riga, e il pulsante + non copre più «Nuova cartella» in un drive vuoto'],
      ['When you rename something the name is already selected: what you type takes its place', 'Quando rinomini qualcosa il nome è già selezionato: ciò che scrivi prende il suo posto'],
    ],
  },
  {
    v: '1.3.8', date: '2026-12-29', items: [
      ['The address of a file in Recent or Favourites opens its preview, or the folder: links from outside, such as widgets, get straight to it.', 'L\'indirizzo di un file in Recenti o Preferiti apre la sua anteprima, o la cartella: i collegamenti da fuori, come i widget, ci arrivano subito.'],
    ],
  },
  {
    v: '1.3.7', date: '2026-12-29', items: [
      ['The keys typed in the search of actions no longer act on what is selected in the page behind', 'I tasti premuti nella ricerca delle azioni non agiscono più su ciò che è selezionato nella pagina dietro'],
    ],
  },
  {
    v: '1.3.6', date: '2026-12-29', items: [
      ['In the search of actions there are also select all, clear the selection, paste and refresh', 'Nella ricerca delle azioni ci sono anche seleziona tutto, annulla la selezione, incolla e aggiorna'],
      ['The search of actions (⌘J or Ctrl+J) finds each section of the settings, also by the names of what is in it, and opens also while you write in a field; the actions of a menu carry the name of what they act on', 'La ricerca delle azioni (⌘J o Ctrl+J) trova ogni sezione delle impostazioni, anche dai nomi di ciò che contiene, e si apre anche mentre scrivi in un campo; le azioni di un menu portano il nome di ciò su cui agiscono'],
    ],
  },
  {
    v: '1.3.5', date: '2026-12-28', items: [
      ['The page you see before signing in is new: in the installed app it is a few screens to swipe, with «Sign in» and «Start for free» always at hand; on the web it is a page with pictures made for your screen, phone, tablet or computer', 'La pagina che vedi prima di accedere è nuova: nell’app installata sono poche schermate da scorrere, con «Accedi» e «Inizia gratis» sempre a portata di mano; sul web è una pagina con immagini fatte per il tuo schermo, telefono, tablet o computer'],
    ],
  },
  {
    v: '1.3.4', date: '2026-12-28', items: [
      ['Settings › Account › Picture and video search: a key of your own of Brave Search or YouTube, to search the whole web from «Insert media» in the apps that take pictures and videos', 'Impostazioni › Account › Ricerca di immagini e video: una chiave tua di Brave Search o YouTube, per cercare in tutto il web da «Inserisci media» nelle app che accettano immagini e video'],
    ],
  },
  {
    v: '1.3.3', date: '2026-12-28', items: [
      ['On a phone «New» is a round button at the bottom right, easy to reach with the thumb and always there while you scroll; on tablets and computers it stays where it was', 'Sul telefono «Nuovo» è un pulsante tondo in basso a destra, comodo da raggiungere con il pollice e sempre visibile mentre scorri; su tablet e computer resta dov’era'],
      ['On a phone the pages no longer end with a footer: the language, what’s new, the privacy notice and the terms are in the menu of your picture, at the top right', 'Sul telefono le pagine non finiscono più con un piè di pagina: la lingua, le novità, la privacy e i termini sono nel menu della tua immagine, in alto a destra'],
    ],
  },
  {
    v: '1.3.2', date: '2026-12-21', items: [
      ['In English the stars are now called favourites: «Add to favourites», «Remove from favourites» and the «Favourites» list, as «Preferiti» in Italian', 'In inglese le stelle ora si chiamano favourites: «Add to favourites», «Remove from favourites» e l’elenco «Favourites», come «Preferiti» in italiano'],
    ],
  },
  {
    v: '1.3.1', date: '2026-12-21', items: [
      ['The ⋮ menu and the right-click menu of a file are as tall as the window allows: with a video they no longer scroll inside while there is room', 'Il menu ⋮ e il menu del clic destro di un file sono alti quanto lo permette la finestra: con un video non scorrono più al loro interno quando c’è spazio'],
    ],
  },
  {
    v: '1.3.0', date: '2026-12-21', items: [
      ['The link of a file or folder that anybody with the link may open shows its own picture in chats and on social networks: the name, the size and the picture (or what the folder holds). A private link keeps the picture of the app, without even the name; the address to copy is now ?…= instead of #/…/ (the old links still work)', 'Il link di un file o una cartella che chiunque con il link può aprire mostra un’immagine tutta sua nelle chat e sui social: il nome, la dimensione e l’immagine (o cosa contiene la cartella). Un link privato tiene l’immagine dell’app, senza nemmeno il nome; l’indirizzo da copiare ora è ?…= invece di #/…/ (i vecchi link funzionano ancora)'],
    ],
  },
  {
    v: '1.2.69', date: '2026-12-21', items: [
      ['While a screen loads you now see its shape in soft grey (your files and folders, the page of a shared link) instead of a spinner', 'Mentre una schermata si carica ora vedi la sua forma in grigio chiaro (i tuoi file e le cartelle, la pagina di un link condiviso) al posto della rotellina'],
    ],
  },
  {
    v: '1.2.68', date: '2026-12-21', items: [
      ['Nothing is written over a newer version: when somebody saved a file after you opened it (another person, or you on another device), saving your changes from an app of SavOffice or from the picture and video editors asks what to do: keep both, replace (what it had stays as a version) or discard yours. «Save as a copy» of a picture shared with you now goes into My drive (it failed before)', 'Niente viene scritto sopra una versione più recente: se qualcuno ha salvato un file dopo che l’hai aperto (un’altra persona, o tu da un altro dispositivo), salvando le tue modifiche da un’app di SavOffice o dagli editor di immagini e video ti viene chiesto cosa fare: mantenere entrambi, sostituire (il contenuto di prima resta come versione) o scartare le tue. «Salva una copia» di un’immagine condivisa con te ora va in Il mio drive (prima non riusciva)'],
    ],
  },
  {
    v: '1.2.67', date: '2026-12-20', items: [
      ['The time left of the uploads is rounded as in the menu bar of SavOffice for Mac: to 5 s, to 10 s, then to the minute, so it no longer jumps second by second', 'Il tempo rimasto dei caricamenti è arrotondato come nella barra dei menu di SavOffice per Mac: a 5 s, a 10 s, poi al minuto, così non salta più di secondo in secondo'],
    ],
  },
  {
    v: '1.2.66', date: '2026-12-20', items: [
      ['The time of the uploads in the same words as the menu bar of SavOffice for Mac: «Going for 3 min · about 2 min left»', 'Il tempo dei caricamenti con le stesse parole della barra dei menu di SavOffice per Mac: «In corso da 3 min · ancora circa 2 min»'],
    ],
  },
  {
    v: '1.2.65', date: '2026-12-20', items: [
      ['Vault in SavOffice for Mac: Touch ID turned on in one app now works in the others too, after typing the PIN once in each (it used to say It did not work)', "Vault in SavOffice per Mac: Touch ID attivato in un'app ora funziona anche nelle altre, dopo aver scritto il PIN una volta in ciascuna (prima diceva Non ha funzionato)"],
    ],
  },
  {
    v: '1.2.64', date: '2026-12-20', items: [
      ['Every file of SavOffice now has a preview: a .savpdf shows its PDF; forms, schedules, newsletters, invitations and classes are shown as a document; groups of expenses, trackers and SavReads libraries as a table; a SavChats archive says what it holds (its messages stay encrypted)', 'Ogni file di SavOffice ora ha l\'anteprima: un .savpdf mostra il suo PDF; moduli, sondaggi, newsletter, inviti e classi si vedono come un documento; gruppi di spese, tracker e librerie di SavReads come una tabella; un archivio di SavChats dice cosa contiene (i messaggi restano cifrati)'],
    ],
  },
  {
    v: '1.2.63', date: '2026-12-20', items: [
      ['The preview of .ppt files works again; Keynote, Pages and Numbers files show the picture of their first page, also on the cards (of a large file only that picture is downloaded)', 'L\'anteprima dei file .ppt funziona di nuovo; i file Keynote, Pages e Numbers mostrano l\'immagine della prima pagina, anche sulle schede (di un file grande si scarica solo quell\'immagine)'],
    ],
  },
  {
    v: '1.2.62', date: '2026-12-19', items: [
      ['Search results no longer mark My drive, and emptying the search goes back to the place; Shared / By link in short on phones; Done outline in Share; dates in British English; no focus ring when a window opens by click, one close button on phone menus', 'I risultati della ricerca non segnano più Il mio drive e svuotare la ricerca torna al posto; Condivisi / Con link in breve sul telefono; Fatto a contorno in Condividi; date inglesi in formato britannico; nessun riquadro di focus quando una finestra si apre con un clic, un solo pulsante di chiusura nei menu del telefono'],
    ],
  },
  {
    v: '1.2.61', date: '2026-12-19', items: [
      ['The menu of a file grouped as in the other apps (open, share, change, other apps, download, trash); the selection bar with a ⋮; covers to the edge of the cards; Starred everywhere; no duplicate buttons in the preview or on Temporary', 'Il menu di un file raggruppato come nelle altre app (apri, condividi, modifica, altre app, scarica, cestino); la barra della selezione con un ⋮; copertine fino al bordo delle schede; Preferiti ovunque; niente pulsanti doppi nell\'anteprima e in Temporanei'],
    ],
  },
  {
    v: '1.2.60', date: '2026-12-19', items: [
      ['No more Back to the home buttons: the logo takes you there', 'Niente più pulsanti Torna alla home: ci porta il logo'],
    ],
  },
  {
    v: '1.2.59', date: '2026-12-19', items: [
      ['Buttons and messages use the same words as the rest of SavOffice («Settings saved», «Added to Starred ({n})», «Removed from Starred ({n})»…)', 'Pulsanti e messaggi usano le stesse parole del resto di SavOffice («Impostazioni salvate», «Preferiti», «Aggiunti ai Preferiti ({n})»…)'],
    ],
  },
  {
    v: '1.2.58', date: '2026-12-19', items: [
      ['QR codes, covers, levels and the photo and video editors are kept for offline use', 'Codici QR, copertine, livelli e gli editor di foto e video sono tenuti per l\'uso offline'],
    ],
  },
  {
    v: '1.2.57', date: '2026-12-19', items: [
      ['A calendar of SavCalendar opened from a .ics file of the drive is remembered on your other devices too, as the files of the other apps', 'Un calendario di SavCalendar aperto da un file .ics del drive viene ricordato anche sugli altri tuoi dispositivi, come i file delle altre app'],
    ],
  },
  {
    v: '1.2.56', date: '2026-12-19', items: [
      ['On touch screens (tablets too) the circle to choose a file in the grid always shows, since there is no mouse to bring it up', 'Sugli schermi touch (anche sui tablet) il cerchio per scegliere un file nella griglia si vede sempre, perché non c’è il mouse per farlo comparire'],
    ],
  },
  {
    v: '1.2.55', date: '2026-12-19', items: [
      ['The files of SavForms, SavTasks, SavCalendar, SavSchedules and SavNewsletters are served with their true type (ZIP)', 'I file di SavForms, SavTasks, SavCalendar, SavSchedules e SavNewsletters sono serviti con il loro vero tipo (ZIP)'],
      ['«Delete forever» written as in the other apps; the app also starts without a connection the first time after an update', '«Delete forever» scritto come nelle altre app; l’app parte anche senza connessione la prima volta dopo un aggiornamento'],
    ],
  },
  {
    v: '1.2.54', date: '2026-12-19', items: [
      ['«Send in SavChats» on files (one or up to 30 chosen together, up to 100 MB each): they open in SavChats, in testing, where you choose the chat; they are encrypted on the device before they leave', '«Invia in SavChats» sui file (uno o fino a 30 scelti insieme, fino a 100 MB l’uno): si aprono in SavChats, in prova, dove scegli la chat; vengono cifrati sul dispositivo prima di partire'],
    ],
  },
  {
    v: '1.2.53', date: '2026-12-19', items: [
      ['.savcha files (a chat or the whole archive of SavChats, in testing, encrypted with the Vault) open in SavChats, where they are brought back', 'I file .savcha (una chat o tutto l’archivio di SavChats, in prova, cifrati con il Vault) si aprono in SavChats, dove vengono riportati'],
    ],
  },
  {
    v: '1.2.52', date: '2026-12-19', items: [
      ['New: a score of SavScores (.savsco), made here and opened there, with its first page as the picture of its card; MusicXML files (.musicxml, .mxl) open in SavScores too, and the scores have their folder in My drive', 'Novità: uno spartito di SavScores (.savsco), creato qui e aperto lì, con la prima pagina come immagine della scheda; anche i file MusicXML (.musicxml, .mxl) si aprono in SavScores, e gli spartiti hanno la loro cartella in Il mio drive'],
    ],
  },
  {
    v: '1.2.51', date: '2026-12-19', items: [
      ['.savtra files (backups of SavTrackers, with their photos) open in SavTrackers, where they become a new tracker', 'I file .savtra (backup di SavTrackers, con le foto) si aprono in SavTrackers, dove diventano un nuovo tracker'],
    ],
  },
  {
    v: '1.2.50', date: '2026-12-19', items: [
      ['.savcla files (classes of SavClasses) open in SavClasses, where they become a new class', 'I file .savcla (classi di SavClasses) si aprono in SavClasses, dove diventano una nuova classe'],
    ],
  },
  {
    v: '1.2.49', date: '2026-12-19', items: [
      ['.savinv files (invitations of SavInvites) open in SavInvites, where they become a new draft', 'I file .savinv (inviti di SavInvites) si aprono in SavInvites, dove diventano una nuova bozza'],
    ],
  },
  {
    v: '1.2.48', date: '2026-12-19', items: [
      ['The files attached and handed in in SavClasses (in testing) are files of the drive, in My drive › SavClasses › <class>: the folder is the one of the app, and its files count in the space as SavClasses', 'I file allegati e consegnati in SavClasses (in testing) sono file del drive, in Il mio drive › SavClasses › <classe>: la cartella è quella dell’app, e i suoi file contano nello spazio come SavClasses'],
    ],
  },
  {
    v: '1.2.47', date: '2026-12-18', items: [
      ['.ics files open in SavCalendar, and .md and .txt files have Open in SavTasks in their menu: the changes go back into the file in its format', 'I file .ics si aprono in SavCalendar, e i file .md e .txt hanno Apri in SavTasks nel menu: le modifiche tornano nel file, nel suo formato'],
    ],
  },
  {
    v: '1.2.46', date: '2026-12-18', items: [
      ['A folder too big for one ZIP (more than 4 GB or 65,000 files) can be downloaded: in Chrome, Edge and SavOffice for the computer it is saved as a folder, file by file, where you choose (Choose the folder, in the panel of the downloads; tried again, what is there already is skipped); in the other browsers it comes as several ZIPs of whole files, «Name (1 of 3).zip» and so on. The same for the folders of the links and the temporary links, where a download in parts counts once', 'Una cartella troppo grande per un solo ZIP (più di 4 GB o 65.000 file) ora si scarica: in Chrome, Edge e SavOffice per il computer si salva come cartella, file per file, dove scegli tu (Scegli la cartella, nel pannello dei download; riprovando, quello che c’è già viene saltato); negli altri browser arriva in più ZIP di file interi, «Nome (1 di 3).zip» e così via. Lo stesso per le cartelle dei link e i link temporanei, dove un download in più parti conta una volta sola'],
    ],
  },
  {
    v: '1.2.45', date: '2026-12-18', items: [
      ['«Open in …» opens files of other formats in their app too: .xlsx, .xls, .ods, .csv and .tsv in SavSpreadsheets, .docx, .odt, .doc and .rtf in SavDocuments, .pptx, .odp and .ppt in SavPresentations, .epub and .fb2 in SavBooks, .drawio in SavDiagrams; the changes go back into the file in its own format when the app can write it (help: Create and open SavOffice files)', '«Apri in …» apre nella loro app anche i file di altri formati: .xlsx, .xls, .ods, .csv e .tsv in SavSpreadsheets, .docx, .odt, .doc e .rtf in SavDocuments, .pptx, .odp e .ppt in SavPresentations, .epub e .fb2 in SavBooks, .drawio in SavDiagrams; le modifiche tornano nel file nel suo formato quando l’app sa scriverlo (guida: Creare e aprire file di SavOffice)'],
    ],
  },
  {
    v: '1.2.44', date: '2026-12-18', items: [
      ['The log of the administrators is one for every app and keeps 7 days (SavOffice Admin: Users › History, Settings › <app> › Log); what SavDrive and SavPhotos administrators do is written there, also each look at a reported file', 'Il registro degli amministratori è uno per tutte le app e tiene 7 giorni (SavOffice Admin: Utenti › Cronologia, Impostazioni › <app> › Registro); ci finisce cosa fanno gli amministratori di SavDrive e SavPhotos, anche ogni sguardo a un file segnalato'],
    ],
  },
  {
    v: '1.2.43', date: '2026-12-18', items: [
      ['A file moved to the trash, or back from it, does the same to the documents it became in the apps of SavOffice on every browser and device, and to its PDF in SavPdfs', 'Un file spostato nel cestino, o ripristinato, fa lo stesso con i documenti che è diventato nelle app di SavOffice su ogni browser e dispositivo, e con il suo PDF in SavPdfs'],
    ],
  },
  {
    v: '1.2.42', date: '2026-12-18', items: [
      ['A file opened in an app of SavOffice opens the same document again also from another browser or device: the account remembers which document each file became', 'Un file aperto in un’app di SavOffice riapre lo stesso documento anche da un altro browser o dispositivo: l’account ricorda quale documento è diventato ogni file'],
    ],
  },
  {
    v: '1.2.41', date: '2026-12-18', items: [
      ['The admin area has moved to SavOffice Admin: the shared settings in Settings, the reports of the links in Settings › SavDrive, the accounts in Users; the item of the menu opens it', 'L’area di amministrazione si è spostata in SavOffice Admin: le impostazioni condivise in Impostazioni, le segnalazioni dei link in Impostazioni › SavDrive, gli account in Utenti; la voce del menu la apre'],
    ],
  },
  {
    v: '1.2.40', date: '2026-12-18', items: [
      ['«Keep versions when a file is replaced» is one setting with SavPhotos: changed in either app, it holds in both', '«Tieni le versioni quando sostituisci un file» è un’unica impostazione con SavPhotos: cambiata in una delle due app, vale per entrambe'],
    ],
  },
  {
    v: '1.2.39', date: '2026-12-18', items: [
      ['SavOffice for Mac: the Vault opens with Touch ID too (Settings of the Vault › Touch ID): the key stays on that Mac, encrypted with its keychain; the PIN again every 30 days, and a new PIN turns it off', 'SavOffice per Mac: il Vault si apre anche con Touch ID (Impostazioni del Vault › Touch ID): la chiave resta su quel Mac, cifrata con il suo portachiavi; il PIN di nuovo ogni 30 giorni, e un nuovo PIN lo disattiva'],
    ],
  },
  {
    v: '1.2.38', date: '2026-12-18', items: [
      ['When you replace a file (an upload, a file found already there, an edit, the Vault) the switch «Keep what it had as a version» chooses whether the old content stays as a version or is deleted at once; an “i” tells what versions are. How it starts is in Settings › Drive', 'Quando sostituisci un file (un caricamento, un file già presente, una modifica, il Vault) l’interruttore «Tieni il contenuto di prima come versione» sceglie se il contenuto di prima resta come versione o viene eliminato subito; una «i» spiega che cos’è il versionamento. Come parte si sceglie in Impostazioni › Drive'],
      ['An edited picture or video saved as a copy from Recent or a search no longer gets the original as its first version', 'Un’immagine o un video modificati e salvati come copia da Recenti o da una ricerca non ricevono più l’originale come prima versione'],
    ],
  },
  {
    v: '1.2.37', date: '2026-12-18', items: [
      ['Versions in the Vault too: a file replaced by an upload with the same name keeps what it had as a version, encrypted as the file, to look at, download or restore in the browser, keep for ever or delete (30 days, at most 50; they count in the limit of the Vault)', 'Versioni anche nel Vault: un file sostituito da un caricamento con lo stesso nome tiene il contenuto di prima come versione, cifrata come il file, da guardare, scaricare o ripristinare nel browser, tenere per sempre o eliminare (30 giorni, al massimo 50; contano nel limite del Vault)'],
    ],
  },
  {
    v: '1.2.36', date: '2026-12-18', items: [
      ['Versions: when a file is replaced (an upload, an app saving it, Finder or Explorer) what it had stays as v1, v2, v3…, for 30 days (at most 50), to look at, download, restore, keep for ever or delete; saves close together make one version', 'Versioni: quando un file viene sostituito (un caricamento, un’app che lo salva, il Finder o Esplora file) il contenuto di prima resta come v1, v2, v3…, per 30 giorni (al massimo 50), da guardare, scaricare, ripristinare, tenere per sempre o eliminare; i salvataggi ravvicinati fanno una sola versione'],
    ],
  },
  {
    v: '1.2.35', date: '2026-12-18', items: [
      ['Folders copied in the Finder (or in Explorer) and pasted into the drive are now uploaded with all they hold, as when they are dragged, instead of giving “No connection”; a file that can’t be read says so', 'Le cartelle copiate nel Finder (o in Esplora file) e incollate nel drive ora vengono caricate con tutto il loro contenuto, come quando si trascinano, invece di dare «Nessuna connessione»; un file che non si può leggere lo dice'],
    ],
  },
  {
    v: '1.2.34', date: '2026-12-18', items: [
      ['Emails: the logo of SavOffice next to the one of SavDrive, “SavOffice account”, and in the footer who sends them and whose project SavOffice is', 'Email: il logo di SavOffice accanto a quello di SavDrive, «account SavOffice», e nel piè di pagina chi le invia e di chi è il progetto SavOffice'],
    ],
  },
  {
    v: '1.2.33', date: '2026-12-18', items: [
      ['Uploading folders: when the connection dropped for a moment, the folders gave “No connection” and the upload stopped; now they are asked again by themselves, never made twice', 'Caricamento di cartelle: quando la connessione cadeva per un attimo, le cartelle davano «Nessuna connessione» e il caricamento si fermava; ora vengono richieste di nuovo da sole, senza mai crearle due volte'],
    ],
  },
  {
    v: '1.2.32', date: '2026-12-18', items: [
      ['Extract to…: choose the folder, whether the files go into a folder named as the ZIP or straight in, and all the ZIP or only some of its files and folders', 'Estrai…: scegli la cartella, se i file vanno in una cartella con il nome dello ZIP o direttamente lì, e tutto lo ZIP o solo alcuni suoi file e cartelle'],
      ['«Extract here» says the folder it makes, and always makes it (before, a ZIP holding only one folder gave that folder, whatever its name)', '«Estrai qui» dice la cartella che crea, e la crea sempre (prima uno ZIP con una sola cartella dava quella cartella, qualunque fosse il suo nome)'],
    ],
  },
  {
    v: '1.2.31', date: '2026-12-18', items: [
      ['Extract here: a ZIP is extracted right in the drive by the server, into a folder next to it, without downloading it and uploading the files again', 'Estrai qui: uno ZIP si estrae direttamente nel drive dal server, in una cartella accanto, senza scaricarlo e ricaricare i file'],
    ],
  },
  {
    v: '1.2.30', date: '2026-12-17', items: [
      ['Downloads too follow the number of files at the same time chosen in Admin › Settings (before, always two). If the server asks to slow down, they wait and go on by themselves', 'Anche i download seguono il numero di file contemporanei scelto in Admin › Impostazioni (prima erano sempre due). Se il server chiede di rallentare, aspettano e riprendono da soli'],
    ],
  },
  {
    v: '1.2.29', date: '2026-12-17', items: [
      ['The number of files uploaded at the same time chosen in Admin › Settings is really followed: before, a limit on the requests left only one or two going on at a time. If the server asks to slow down, the pace comes down by itself. In the panel the files still waiting are dimmed', 'Il numero di file caricati contemporaneamente scelto in Admin › Impostazioni viene davvero rispettato: prima un limite sulle richieste ne lasciava andare solo una o due alla volta. Se il server chiede di rallentare, il ritmo scende da solo. Nel pannello i file ancora in attesa sono attenuati'],
    ],
  },
  {
    v: '1.2.28', date: '2026-12-17', items: [
      ['Folders: besides the suggested colours, any other one', 'Cartelle: oltre ai colori pronti, qualsiasi altro'],
      ['Picture editor: any colour for the pen, the highlighter and the text', 'Editor delle immagini: qualsiasi colore per penna, evidenziatore e testo'],
      ['Previews: the note under a document or a spreadsheet no longer touches the edge', 'Anteprime: la nota sotto un documento o un foglio di calcolo non tocca più il bordo'],
      ['⌘F (Ctrl+F on Windows and Linux) goes to the search of the app; pressed again, it opens the one of the browser', '⌘F (Ctrl+F su Windows e Linux) porta alla ricerca dell’app; premuto di nuovo apre quella del browser'],
    ],
  },
  {
    v: '1.2.27', date: '2026-12-17', items: [
      ['Fixed: with many folders or albums downloaded together the panel did not say how long was left until the last ones had started', 'Corretto: con più cartelle o album scaricati insieme il pannello non diceva il tempo rimasto finché non partivano gli ultimi'],
    ],
  },
  {
    v: '1.2.26', date: '2026-12-17', items: [
      ['Fixed: with many downloads and a browser that asks where to save each one, only the first was saved. Now they are saved one at a time: the next question comes when you have answered the one before', 'Corretto: con più download e un browser che chiede dove salvare ogni file, veniva salvato solo il primo. Ora si salvano uno alla volta: la domanda successiva arriva quando hai risposto a quella prima'],
      ['A panel for the downloads, like the one of the uploads: what each file has received, how long is left, Cancel for one or for all, Try again after an error (a file goes on from where it was) and Save again', 'Un pannello per i download, come quello dei caricamenti: quanto è arrivato di ogni file, il tempo rimasto, Annulla per uno o per tutti, Riprova dopo un errore (un file riprende da dove era) e Salva di nuovo'],
      ['The panel is there also for the Vault and for who opens a link to a file, a folder or temporary files', 'Il pannello c’è anche per il Vault e per chi apre il link di un file, di una cartella o di file temporanei'],
    ],
  },
  {
    v: '1.2.25', date: '2026-12-17', items: [
      ['Fixed: a file renamed from its preview kept the old name in the title of the window, and «Rename» started again from that one. The star and the other things changed from there show at once too', 'Corretto: un file rinominato dalla sua anteprima teneva il nome vecchio nel titolo della finestra, e «Rinomina» ripartiva da quello. Anche la stella e le altre cose cambiate da lì si vedono subito'],
    ],
  },
  {
    v: '1.2.24', date: '2026-12-17', items: [
      ['The preview also shows Word, Excel, PowerPoint, OpenDocument and RTF files, e-books, calendars, contacts, draw.io diagrams, and the boards, diagrams, notebooks and lists of SavOffice: in My drive, in the Vault and in the files and folders shared with a link. The small ones show their first page on the cards too', 'L’anteprima mostra anche file Word, Excel, PowerPoint, OpenDocument e RTF, e-book, calendari, contatti, diagrammi draw.io, e lavagne, diagrammi, quaderni ed elenchi di SavOffice: in Il mio drive, nel Vault e nei file e nelle cartelle condivisi con un link. Quelli piccoli mostrano la prima pagina anche sulle schede'],
      ['Documents and books in the preview have their real pages, whole; a workbook has all its sheets, to go through from the tabs at the bottom', 'Nell’anteprima documenti e libri hanno le loro vere pagine, per intero; una cartella di lavoro ha tutti i suoi fogli, da sfogliare con le schede in basso'],
      ['The Vault previews PDFs and the files of SavOffice too, decrypted in your browser', 'Il Vault mostra in anteprima anche i PDF e i file di SavOffice, decifrati nel tuo browser'],
      ['Fixed: with SavDrive installed as an app, a file just created opened inside a window of SavDrive; now it opens in its own app', 'Risolto: con SavDrive installata come app, un file appena creato si apriva dentro una finestra di SavDrive; ora si apre nella sua app'],
    ],
  },
  {
    v: '1.2.23', date: '2026-12-16', items: [
      ['Two-step verification: in the settings, under Account, you can ask for a second confirmation when you sign in to SavOffice with email and password, with a passkey (fingerprint, face, security key) or the code of an authenticator app. It holds in every app, with recovery codes for when you lose your phone', 'Verifica in due passaggi: nelle impostazioni, in Account, puoi chiedere una seconda conferma quando entri in SavOffice con email e password, con una passkey (impronta, volto, chiave di sicurezza) o il codice di un’app. Vale in tutte le app, con codici di recupero se perdi il telefono'],
      ['The Vault opens with a passkey instead of the PIN: the fingerprint or the face of your device (Touch ID, Face ID, Windows Hello), your password manager or a security key. Set it up once in the settings of the Vault: it holds in SavDrive, SavPhotos, SavMail and SavAuthenticator, and the PIN keeps working', 'Il Vault si apre con una passkey al posto del PIN: l’impronta o il volto del tuo dispositivo (Touch ID, Face ID, Windows Hello), il tuo gestore di password o una chiave di sicurezza. Attivala una volta in impostazioni del Vault: vale in SavDrive, SavPhotos, SavMail e SavAuthenticator, e il PIN continua a valere'],
      ['In the apps for Android, the fingerprint or the face opens the Vault (version 1.2.1 of the app)', 'Nelle app per Android il Vault si apre con l’impronta o il volto (versione 1.2.1 dell’app)'],
    ],
  },
  {
    v: '1.2.22', date: '2026-12-16', items: [
      ['The preview of a file is now shared with SavMail: the same window in both', 'L’anteprima di un file ora è condivisa con SavMail: la stessa finestra in entrambe'],
      ['Fixed: the arrows of the preview could not be seen over a white page, and a double click on a picture tinted it', 'Risolto: le frecce dell’anteprima non si vedevano sopra una pagina bianca, e un doppio clic su un’immagine la colorava'],
      ['Fixed: some buttons of the video and audio players had no icon', 'Risolto: alcuni pulsanti dei lettori video e audio erano senza icona'],
      ['Safer previews of SavOffice files: one made on purpose can no longer make the page ask anything of another site', 'Anteprime dei file di SavOffice più sicure: un file creato apposta non può più far contattare un altro sito alla pagina'],
    ],
  },
  {
    v: '1.2.21', date: '2026-12-16', items: [
      ['The Vault is now made and looked after from SavPhotos, SavAuthenticator and SavMail too; deleting or resetting it also says what happens to SavMail', 'Il Vault ora si crea e si gestisce anche da SavPhotos, SavAuthenticator e SavMail; eliminarlo o ripristinarlo dice anche cosa succede a SavMail'],
      ['Fixed: the window with the recovery password could be closed before confirming that you kept it', 'Risolto: la finestra con la password di ripristino si poteva chiudere prima di confermare di averla conservata'],
      ['Vault: «Remember for 30 minutes» now spares the PIN in every app that uses the Vault (SavDrive, SavPhotos, SavAuthenticator, SavMail), also after reloading the page. The PIN is never saved: the key is kept encrypted, half in your browser and half on the server, which deletes it when the time is over; Lock ends it everywhere at once', 'Vault: «Ricorda per 30 minuti» ora evita il PIN in tutte le app che usano il Vault (SavDrive, SavPhotos, SavAuthenticator, SavMail), anche dopo aver ricaricato la pagina. Il PIN non viene mai salvato: la chiave resta cifrata, metà nel tuo browser e metà sul server, che la elimina alla scadenza; Blocca la annulla subito ovunque'],
    ],
  },
  {
    v: '1.2.20', date: '2026-12-15', items: [
      ['Files dragged from your device show the same panel as in the other SavOffice apps, with the name of the folder they go into; over the card of a folder it says that folder, and over an open Vault or Temporary it says so', 'I file trascinati dal dispositivo mostrano lo stesso riquadro delle altre app di SavOffice, con il nome della cartella in cui vanno; sopra la scheda di una cartella dice quella cartella, e nel Vault aperto o in Temporanei dice dove finiscono'],
    ],
  },
  {
    v: '1.2.19', date: '2026-12-14', items: [
      ['Resetting the Vault says that the codes of SavAuthenticator, encrypted with the same Vault, can no longer be opened after it', 'Il ripristino del Vault dice che i codici di SavAuthenticator, cifrati con lo stesso Vault, dopo non si potranno più aprire'],
    ],
  },
  {
    v: '1.2.18', date: '2026-12-14', items: [
      ['«Compress with SavCompresser…» in the menu of a file, of several selected files and of the preview: SavCompresser opens with them, to make PDFs, photos, videos and documents lighter at the quality you choose', '«Comprimi con SavCompresser…» nel menu di un file, di più file selezionati e dell’anteprima: SavCompresser si apre con quei file, per rendere più leggeri PDF, foto, video e documenti con la qualità che scegli'],
      ['The folders SavConverter and SavCompresser in My drive, where those apps save their results, are app folders like the ones of SavPhotos and SavPdfs: with their icon among the apps, their name and place kept, «Open in…» the app, and their space shown under SavDrive', 'Le cartelle SavConverter e SavCompresser in Il mio drive, dove quelle app salvano i risultati, sono cartelle delle app come quelle di SavPhotos e SavPdfs: con la loro icona tra le app, nome e posto che restano, «Apri in…» l’app, e il loro spazio mostrato sotto SavDrive'],
    ],
  },
  {
    v: '1.2.17', date: '2026-12-14', items: [
      ['«Convert with SavConverter…» in the menu of a file, of several selected files and of the preview: SavConverter opens with them, to turn them into another format (a HEIC into JPG, a video into a GIF, a Word file into PDF…)', '«Converti con SavConverter…» nel menu di un file, di più file selezionati e dell’anteprima: SavConverter si apre con quei file, per trasformarli in un altro formato (un HEIC in JPG, un video in GIF, un Word in PDF…)'],
      ['Edit a picture from its preview or its menu, with the editor of SavPhotos: light and colours, filters, crop, rotate, straighten, drawing and words. Saved as a copy next to the file, or over it', 'Modifica un’immagine dalla sua anteprima o dal suo menu, con l’editor di SavPhotos: luce e colori, filtri, ritaglio, rotazione, raddrizzamento, disegno e testo. Salvata come copia accanto al file, oppure al suo posto'],
      ['Edit a video too: cut off the beginning and the end, change the volume or remove the sound, adjust the light. Everything happens in the browser: trimming is quick, changing the light takes longer', 'Modifica anche un video: taglia l’inizio e la fine, cambia il volume o togli l’audio, regola la luce. Tutto avviene nel browser: accorciare è veloce, cambiare la luce richiede più tempo'],
    ],
  },
  {
    v: '1.2.16', date: '2026-12-14', items: [
      ['Sharing window: the same in every app of SavOffice — «People», «Email address», the permission and «Share» with its icon, then the people with the owner first, and «Done»', 'Finestra di condivisione: uguale in tutte le app di SavOffice — «Persone», «Indirizzo email», il permesso e «Condividi» con la sua icona, poi le persone con il proprietario per primo, e «Fatto»'],
      ['«Scheduled» is always blue; when an access reaches its end the person stays in the list as «Expired» (in red) and can no longer open it: change the times to give it back, or remove them', '«Programmato» è sempre azzurro; quando un accesso arriva alla fine la persona resta nell’elenco come «Scaduto» (in rosso) e non può più aprirlo: cambia gli orari per ridarglielo, oppure toglila'],
      ['Sharing window: in a narrow window «From» and «Until» go one under the other, so the dates are no longer cut short', 'Finestra di condivisione: se la finestra è stretta, «Dal» e «Fino al» vanno uno sotto l’altro, così le date non sono più tagliate'],
    ],
  },
  {
    v: '1.2.15', date: '2026-12-13', items: [
      ['People and levels (a file or a folder shared with a person): choose whether to send them an email, and schedule the access — from a day and time and/or until a day and time, on the half hour. Before the start it is not shared with them at all and the email, if chosen, leaves only when the access starts; at the end they lose it. The times can be changed under the name of each person', 'Persone e livelli (un file o una cartella condivisi con una persona): scegli se inviarle un’email e programma l’accesso, da un giorno e un’ora e/o fino a un giorno e un’ora, a scaglioni di mezz’ora. Prima dell’inizio non le è condiviso affatto e l’email, se scelta, parte solo quando l’accesso inizia; alla fine lo perde. Gli orari si cambiano sotto il nome di ogni persona'],
    ],
  },
  {
    v: '1.2.14', date: '2026-12-13', items: [
      ['Upload panel: it never gets taller than the window, so its title and Close are always visible', 'Pannello dei caricamenti: non diventa mai più alto della finestra, così il titolo e Chiudi restano sempre visibili'],
    ],
  },
  {
    v: '1.2.13', date: '2026-12-12', items: [
      ['Vault: uploads follow the same steps as the drive: each folder created is shown in the panel, and files and folders already in the Vault are asked about once (put the files into them or create new folders; skip, keep both or replace). Before, a file uploaded again was simply added a second time', 'Vault: i caricamenti seguono gli stessi passaggi del drive: ogni cartella creata compare nel pannello, e per file e cartelle già nel Vault viene chiesto una volta sola cosa fare (metterci i file o creare nuove cartelle; saltare, mantenere entrambi o sostituire). Prima un file caricato di nuovo veniva semplicemente aggiunto una seconda volta'],
    ],
  },
  {
    v: '1.2.12', date: '2026-12-12', items: [
      ['Uploads: the panel opens as soon as you choose or drop the files, and shows each step: what is already here is looked at, then each folder is created («Folder created», «Already here») before its files travel', 'Caricamenti: il pannello si apre appena scegli o trascini i file e mostra ogni passaggio: prima il controllo di ciò che c’è già, poi la creazione di ogni cartella («Cartella creata», «Già presente») prima che partano i suoi file'],
      ['Before anything is uploaded, files and folders already here are asked about once: put the files into the folders there or create new ones next to them; skip, keep both or replace the files', 'Prima di caricare qualcosa, per file e cartelle già presenti viene chiesto una volta sola cosa fare: mettere i file nelle cartelle esistenti o crearne di nuove accanto; saltare, mantenere entrambi o sostituire i file'],
      ['Files added while others are uploading join the same panel at once, and the folders of a new upload are created without waiting for the files already travelling', 'I file aggiunti mentre altri si stanno caricando entrano subito nello stesso pannello, e le cartelle di un nuovo caricamento vengono create senza aspettare i file già in viaggio'],
      ['The list of the uploads no longer jumps back to the top while you scroll it, and a bar shows the progress of all the files', 'L’elenco dei caricamenti non torna più in cima mentre lo scorri, e una barra mostra l’avanzamento di tutti i file'],
      ['The time left is said in days, weeks or months when it is more than 48 hours', 'Il tempo rimanente è indicato in giorni, settimane o mesi quando supera le 48 ore'],
      ['The panel of the uploads is the same as in SavPhotos', 'Il pannello dei caricamenti è lo stesso di SavPhotos'],
      ['The bar of the page that stays on top while you scroll has rounded corners also at the top', 'La barra della pagina che resta in alto mentre scorri ha gli angoli arrotondati anche in alto'],
      ['Admin › Settings › Uploads: how many files are uploaded at the same time, in SavDrive and in the backup of SavPhotos (from 1 to 10, 2 at the start)', 'Admin › Impostazioni › Caricamenti: quanti file vengono caricati contemporaneamente, in SavDrive e nel backup di SavPhotos (da 1 a 10, 2 all’inizio)'],
    ],
  },
  {
    v: '1.2.11', date: '2026-12-12', items: [
      ['My drive without files of your own says so («No files yet», with Upload files and New folder) also when the folders of the apps of SavOffice, SavPhotos or SavPdfs are there; before, the page stayed empty below them', 'Il mio drive senza file tuoi lo dice («Ancora nessun file», con Carica file e Nuova cartella) anche quando ci sono le cartelle delle app di SavOffice, SavPhotos o SavPdfs; prima sotto di loro la pagina restava vuota'],
    ],
  },
  {
    v: '1.2.10', date: '2026-12-12', items: [
      ['The Vault has a limit of its own inside your space: a share of it chosen by the admins (a quarter at the start), or a limit they give to you. The Vault page shows how much of it is used, and an upload that does not fit says how much is left', 'Il Vault ha un limite suo dentro il tuo spazio: una parte scelta dagli admin (un quarto all’inizio), o un limite che danno a te. La pagina del Vault mostra quanto ne è usato, e un caricamento che non ci sta dice quanto resta'],
      ['Admin: in Settings the share of the space each Vault can keep; in Accounts › Space a Vault limit of its own for a person (a size, or as much as the whole space), and the Vault used on each account', 'Admin: in Impostazioni la parte dello spazio che ogni Vault può contenere; in Account › Spazio un limite del Vault proprio per una persona (una dimensione, o quanto tutto lo spazio), e il Vault usato su ogni account'],
    ],
  },
  {
    v: '1.2.9', date: '2026-12-12', items: [
      ['Settings › Space › Check the files: looks for files that are missing or damaged on the server (gone, cut half-way, not beginning as a file of their kind). «Thorough» also reads every file whole and finds those whose content changed by itself. For each one: show it in its folder, replace it with a copy from your device (it keeps name, folder, links and people) or move it to the trash. The files of the Vault are counted too', 'Impostazioni › Spazio › Verifica i file: cerca i file mancanti o danneggiati sul server (spariti, interrotti a metà, che non iniziano come un file del loro tipo). «Approfondita» legge anche ogni file per intero e trova quelli il cui contenuto è cambiato da solo. Per ciascuno: mostralo nella sua cartella, sostituiscilo con una copia dal tuo dispositivo (mantiene nome, cartella, link e persone) o spostalo nel cestino. Vengono contati anche i file del Vault'],
      ['Uploads: the time left is worked out from the speed of the last minute, so it follows a faster or slower connection', 'Caricamenti: il tempo rimanente viene calcolato dalla velocità dell’ultimo minuto, così segue una connessione che diventa più veloce o più lenta'],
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
      ['Admin area: the same name, sections and icons as in the other SavOffice apps', 'Area di amministrazione: lo stesso nome, le stesse sezioni e le stesse icone delle altre app di SavOffice'],
    ],
  },
  {
    v: '1.2.5', date: '2026-12-11', items: [
      ['Settings: the same sections, names and order as in the other SavOffice apps', 'Impostazioni: le stesse sezioni, gli stessi nomi e lo stesso ordine delle altre app di SavOffice'],
    ],
  },
  {
    v: '1.2.4', date: '2026-12-11', items: [
      ['Side menu: the right click (or a long press) on a section opens it, pins it or moves it to «More sections», or opens the window that customises the home; on «More sections» it expands or collapses it', 'Menu laterale: il clic destro (o una pressione prolungata) su una sezione la apre, la fissa o la sposta in «Altre sezioni», oppure apre la finestra che personalizza la home; su «Altre sezioni» la espande o la comprime'],
      ['The side menu starts with My drive, then Recent, Starred, Shared with me, Shared by link, Temporary, Vault and Trash. In Settings › Sections of the home you choose which sections are pinned and in which order (also in the bar at the bottom on phones); the others stay under «More sections», folded at the end of the menu', 'Il menu laterale comincia con Il mio drive, poi Recenti, Preferiti, Condivisi con me, Condivisi con link, Temporanei, Vault e Cestino. In Impostazioni › Sezioni della home scegli quali sezioni sono fissate e in che ordine (anche nella barra in basso sui telefoni); le altre restano in «Altre sezioni», chiuse in fondo al menu'],
      ['The right click (a long press on phones) offers more: on the cards of Temporary (open, copy the link, extend, revoke), on the files chosen (also Download), in the Vault (the files chosen, the view and the order, the preview) and on its side menu (pin the sections, as in the rest of the drive), and on the pages of a shared link (preview, download, add, report). The menu of a file follows the usual order: open, change, move and copy, share, download, the trash last. The same icon for the same action everywhere', 'Il clic destro (una pressione prolungata sui telefoni) offre di più: sulle schede dei Temporanei (apri, copia il link, prolunga, revoca), sui file scelti (anche Scarica), nel Vault (i file scelti, la vista e l’ordine, l’anteprima) e sul suo menu laterale (fissare le sezioni, come nel resto del drive), e sulle pagine di un link condiviso (anteprima, scarica, aggiungi, segnala). Il menu di un file segue l’ordine solito: apri, modifica, sposta e copia, condividi, scarica, il cestino in fondo. La stessa icona per la stessa azione ovunque'],
    ],
  },
  {
    v: '1.2.3', date: '2026-12-11', items: [
      ['The top bar has the button that searches a command (⌘), next to the SavOffice apps: it opens the same search as ⌘J / Ctrl+J, with a mouse or a finger too. On phones it is in the menu of the long press', 'La barra in alto ha il pulsante che cerca un comando (⌘), accanto alle app di SavOffice: apre la stessa ricerca di ⌘J / Ctrl+J, anche con il mouse o con un dito. Sui telefoni è nel menu della pressione prolungata'],
    ],
  },
  {
    v: '1.2.2', date: '2026-12-11', items: [
      ['SavDrive in Finder is ready in a moment: on macOS 15.4 and later the drive showed up only after about a minute and a half, because of how macOS treats the free space a WebDAV server tells it. Finder no longer gets it; the space stays in SavDrive, under Space', 'SavDrive nel Finder è pronto in un attimo: su macOS 15.4 e successivi il drive compariva solo dopo circa un minuto e mezzo, per come macOS tratta lo spazio libero indicato da un server WebDAV. Il Finder non lo riceve più; lo spazio resta in SavDrive, in Spazio'],
      ['In SavOffice for Mac, “Show in Finder” says what it is doing while it connects (checking the connection, the password of this Mac, contacting SavDrive, macOS connecting, opening Finder), with the seconds going by. If something goes wrong it says why and offers “Try again”, instead of waiting without end. The first time macOS may ask to confirm the server: click Connect', 'In SavOffice per Mac, «Mostra nel Finder» dice cosa sta facendo mentre si collega (controllo del collegamento, password di questo Mac, contatto con SavDrive, collegamento di macOS, apertura del Finder), con i secondi che passano. Se qualcosa va storto dice perché e propone «Riprova», invece di aspettare senza fine. La prima volta macOS può chiedere di confermare il server: fai clic su Connetti'],
      ['Once connected, Settings › Finder and other apps explains the name in the Finder sidebar: under Locations macOS shows a network drive with the name of its server (www.savoffice.eu); dragged into Favorites it is called SavDrive', 'Una volta collegato, Impostazioni › Finder e altre app spiega il nome nella barra laterale del Finder: in Posizioni macOS mostra un’unità di rete con il nome del suo server (www.savoffice.eu); trascinato in Preferiti si chiama SavDrive'],
    ],
  },
  {
    v: '1.2.1', date: '2026-12-10', items: [
      ['In SavOffice for Mac, Windows and Linux, the icon of SavOffice in the menu bar or tray shows when SavDrive is uploading files', 'In SavOffice per Mac, Windows e Linux, l’icona di SavOffice nella barra dei menu o nell’area di notifica mostra quando SavDrive sta caricando file'],
      ['SavDrive in Finder, Windows and other apps (WebDAV): Settings › Finder and other apps gives the address and a password for each device, which you can revoke; in SavOffice for Mac “Show in Finder” connects it by itself. Deleted files go to the trash of SavDrive.', 'SavDrive nel Finder, in Windows e in altre app (WebDAV): Impostazioni › Finder e altre app dà l’indirizzo e una password per ogni dispositivo, revocabile; in SavOffice per Mac «Mostra nel Finder» lo collega da solo. I file eliminati vanno nel cestino di SavDrive.'],
      ['HEIC photos (iPhone and many phones) and TIFF photos in every browser, not only Safari: their small picture on the cards and the whole photo in the preview; the size of a HEIC is now read by the server too', 'Foto HEIC (iPhone e molti telefoni) e TIFF in ogni browser, non solo Safari: l’anteprima sulle schede e la foto intera nell’anteprima; ora il server legge anche le dimensioni di una HEIC'],
      ['Videos show their cover on the cards (one of their frames, with the play mark): made at the upload from the file on your device, or the first time a video is opened; the video itself loads only when you open it. In Settings, “Pictures” is now “Pictures and videos”', 'I video mostrano la copertina nelle schede (uno dei loro fotogrammi, con il segno di riproduzione): creata al caricamento dal file sul tuo dispositivo, o la prima volta che un video viene aperto; il video vero e proprio si carica solo quando lo apri. Nelle Impostazioni «Immagini» ora è «Immagini e video»'],
      ['When your SavOffice space is running out (5% left, at least 50 MB) or is full, a note at the bottom says so in every app, with the way to SavDrive to free some; closed, it comes back the next day', 'Quando il tuo spazio di SavOffice sta per finire (resta il 5%, almeno 50 MB) o è pieno, una nota in basso lo dice in tutte le app, con il modo per liberarne in SavDrive; chiusa, torna il giorno dopo'],
      ['Fixed: the small picture of a very large photo could stop the server with an error; now it is made only when the server has the memory for it', 'Corretto: l’anteprima di una foto molto grande poteva bloccare il server con un errore; ora viene creata solo se il server ha la memoria per farlo'],
      ['Recent updates by itself: files opened or changed in another tab appear at once, those changed in other apps within a few seconds', 'Recenti si aggiorna da solo: i file aperti o modificati in un’altra scheda compaiono subito, quelli modificati in altre app entro pochi secondi'],
      ['Recent: the files you open (also in the preview, in SavPdfs or in an app of SavOffice), change, make or upload, the latest first, each with why it is there (“Opened 5 minutes ago”, “Changed yesterday”, “Added on Monday”)', 'Recenti: i file che apri (anche nell’anteprima, in SavPdfs o in un’app di SavOffice), modifichi, crei o carichi, gli ultimi per primi, ognuno con il perché («Aperto 5 minuti fa», «Modificato ieri», «Aggiunto lunedì»)'],
    ],
  },
  {
    v: '1.2.0', date: '2026-12-10', items: [
      ['Faster uploads of many files: a file that takes long (at the speed of your connection it would need more than 10 minutes, or it is still going after 10) goes on in a slot of its own, so the other files keep travelling two at a time instead of waiting behind it; its slot goes away when it arrives', 'Caricamenti di molti file più veloci: un file che ci mette tanto (alla velocità della tua connessione gli servirebbero più di 10 minuti, o dopo 10 è ancora in corso) prosegue in uno spazio tutto suo, così gli altri file continuano a viaggiare due alla volta invece di aspettarlo; quello spazio sparisce quando il file arriva'],
      ['Links of folders that let people add: in “Manage the link” of a folder turn on “Who has the link can also add files and folders”. Anyone with the link can upload files (also by dropping them on the page) and create folders, and can give their name — shown in the details of what they added — but never change, rename, move or delete anything; a name already there gets “(2)”', 'Link di cartelle a cui si può aggiungere: in «Gestisci il link» di una cartella attiva «Chi ha il link può anche aggiungere file e cartelle». Chiunque abbia il link può caricare file (anche trascinandoli sulla pagina) e creare cartelle, e può lasciare il suo nome — mostrato nei dettagli di ciò che ha aggiunto — ma non può mai modificare, rinominare, spostare o eliminare nulla; a un nome già presente si aggiunge «(2)»'],
      ['Space: under SavDrive you now see how much of it is taken by SavPhotos and SavPdfs, whose files are kept in their folders of your drive', 'Spazio: sotto SavDrive ora vedi quanto ne occupano SavPhotos e SavPdfs, i cui file sono nelle loro cartelle del tuo drive'],
      ['A new permission when you share a folder: Add only. Who has it can upload files and create folders, but never replace, rename, move or delete anything; a name already there gets “(2)”. Good for folders where others only bring things', 'Un nuovo permesso quando condividi una cartella: Solo aggiunta. Chi lo ha può caricare file e creare cartelle, ma non sostituire, rinominare, spostare né eliminare nulla; a un nome già presente si aggiunge «(2)». Utile per le cartelle in cui gli altri portano soltanto delle cose'],
      ['Files keep what they carry: the date they had on your device is kept when they are uploaded (and in the ZIP files you download), and the details of photos and videos are shown — camera, lens, exposure, the name of the place where they were taken (found on our server, without other services) with a link to the map of SavPhotos, the author — with “All the details” for every field written in the file. RAW files of cameras get their preview', 'I file conservano ciò che contengono: la data che avevano sul tuo dispositivo resta quando li carichi (e negli ZIP che scarichi), e i dettagli di foto e video vengono mostrati — fotocamera, obiettivo, esposizione, il nome del luogo dove sono stati scattati (trovato sul nostro server, senza altri servizi) con un link alla mappa di SavPhotos, l’autore — con «Tutti i dettagli» per ogni campo scritto nel file. I file RAW delle fotocamere hanno la loro anteprima'],
    ],
  },
  {
    v: '1.1.9', date: '2026-12-09', items: [
      ['Fixed: a file, a picture or a text pasted with ⌘/Ctrl+V inside a folder ended up in My drive; now it goes into the folder open', 'Corretto: un file, un’immagine o un testo incollati con ⌘/Ctrl+V dentro una cartella finivano in Il mio drive; ora vanno nella cartella aperta'],
    ],
  },
  {
    v: '1.1.8', date: '2026-12-09', items: [
      ['The SavOffice apps can be put in your own order: the pencil next to “Find an app…” in the grid of the apps, then drag them (or Space and the arrows); “Alphabetical order” goes back. The order is kept with your account and is the same in every app and in SavOffice for Mac', 'Le app di SavOffice si possono mettere nell’ordine che vuoi: la matita accanto a «Cerca un’app…» nella griglia delle app, poi trascinale (o Spazio e le frecce); «Ordine alfabetico» torna indietro. L’ordine resta salvato nel tuo account ed è lo stesso in tutte le app e in SavOffice per Mac'],
    ],
  },
  {
    v: '1.1.7', date: '2026-12-09', items: [
      ['Rename: for a file, the name and its extension are two fields, so writing the name no longer loses the extension; the extension can still be changed (or taken away) on purpose, and the window says what that does (the same in the Vault)', 'Rinomina: per un file il nome e la sua estensione sono due campi, così scrivendo il nome l’estensione non si perde più; l’estensione si può ancora cambiare (o togliere) apposta, e la finestra dice cosa comporta (lo stesso nel Vault)'],
    ],
  },
  {
    v: '1.1.6', date: '2026-12-09', items: [
      ['Fixed: Copy (or Cut) and Paste with the keys pasted what the clipboard of the system held before (a text or a picture) instead of the files put aside; now they are pasted in the folder open, and something copied afterwards elsewhere is pasted instead, as expected', 'Corretto: Copia (o Taglia) e Incolla con i tasti incollava ciò che gli appunti del sistema contenevano prima (un testo o un’immagine) invece dei file messi da parte; ora vengono incollati nella cartella aperta, e se dopo copi altro altrove si incolla quello, come ci si aspetta'],
      ['Fixed: «Create with SavOffice» folded no longer leaves a wide gap, and its × is level with its arrow; the level of each person shows whole («As above · Read only»)', 'Corretto: «Crea con SavOffice» ridotto non lascia più uno spazio largo, e la sua × è allineata alla freccia; il livello di ogni persona si legge intero («Come sopra · Sola lettura»)'],
      ['Undo (the same in the apps of SavOffice): what you just did (moved, renamed, trashed, restored, copied, pasted, starred, colour, levels of people, link turned on) can be taken back with «Undo» in its message or with ⌘/Ctrl+Z; «Recent actions» (the clock in the head of the page) lists the last ones, each to undo on its own', 'Annulla (lo stesso nelle app di SavOffice): ciò che hai appena fatto (spostato, rinominato, cestinato, ripristinato, copiato, incollato, preferiti, colore, livelli delle persone, link attivato) si annulla con «Annulla» nel suo messaggio o con ⌘/Ctrl+Z; «Azioni recenti» (l’orologio nella testata della pagina) elenca le ultime, ognuna da annullare per conto suo'],
      ['Share with people: «As above» is offered only where a folder above gives a level, and says which and from where; otherwise a person is taken off with «Remove access», which asks first. A row set here says what it replaces', 'Condividi con persone: «Come sopra» compare solo se una cartella sopra dà un livello, e dice quale e da dove; altrimenti una persona si toglie con «Togli l’accesso», che chiede conferma. Una riga impostata qui dice cosa sostituisce'],
      ['Something already shared says «Manage people and levels» and «Manage the link», also when people reach it from a folder above (the details say «Shared from a folder above»). Inside a shared folder of yours its name in the path carries the people icon with how many (dashed when they come from a folder above), which opens its people; in Recent, Starred and a search, what is shared from above has a lighter mark', 'Ciò che è già condiviso dice «Gestisci persone e livelli» e «Gestisci il link», anche quando le persone ci arrivano da una cartella sopra (i dettagli dicono «Condiviso da una cartella sopra»). Dentro una tua cartella condivisa il suo nome nel percorso porta l’icona delle persone con quante sono (tratteggiata se arrivano da una cartella sopra), che apre le sue persone; in Recenti, Preferiti e nella ricerca, ciò che è condiviso da sopra ha un segno più leggero'],
      ['While you scroll, the head of the page (and the selection bar) gets a light shadow, to show that the list passes under it; at the top, none', 'Mentre scorri, la testata della pagina (e la barra della selezione) ha una leggera ombra, per far vedere che l’elenco ci passa sotto; in cima, nessuna'],
      ['A folder can have a link to share too: anyone with it browses the folder and the folders inside it (read only), previews its files, downloads them one by one or the whole folder as a ZIP. Turning the link off stops it at once; the scheduled release and the end of availability work as for files; «Shared by link» lists folders too', 'Anche una cartella può avere un link da condividere: chi lo ha sfoglia la cartella e le cartelle che contiene (in sola lettura), vede l’anteprima dei file, li scarica uno per uno o scarica tutta la cartella in ZIP. Spegnendo il link smette subito di funzionare; il rilascio programmato e la fine della disponibilità funzionano come per i file; «Condivisi con link» elenca anche le cartelle'],
      ['The section «SavOffice apps» of My drive folds away with its arrow, and stays as you left it', 'La sezione «App di SavOffice» del Mio drive si riduce con la sua freccia, e resta come l’hai lasciata'],
      ['A PDF in the preview is drawn by SavPdfs (pages, zoom, page number), no longer by the viewer of the browser; the pages of share links too', 'Un PDF nell’anteprima è disegnato da SavPdfs (pagine, zoom, numero di pagina), non più dal visualizzatore del browser; anche nelle pagine dei link condivisi'],
      ['Share links: choosing «At a time» also shows the time and the countdown (untick it if you prefer); the settings are saved by themselves (no more «Apply» to remember); an end of availability can be brought forward with «Expire now»; an expired link has its own red icon in the drive, and its date is written out', 'Link condivisi: scegliendo «A un orario» vengono mostrati anche orario e conto alla rovescia (togli la spunta se preferisci); le impostazioni si salvano da sole (niente più «Applica» da ricordare); la fine della disponibilità si può anticipare con «Fai scadere ora»; un link scaduto ha la sua icona rossa nel drive, e la data è scritta per esteso'],
      ['The menu says «Share with people», «Share with a link» and «Temporary link», one after the other', 'Il menu dice «Condividi con persone», «Condividi con un link» e «Link temporaneo», uno dopo l’altro'],
      ['A folder or file you shared shows how, always in the corner of its picture: people and link, each a button that opens its window; under the name stays only your level on what is shared with you', 'Una cartella o un file che hai condiviso mostra come, sempre nell’angolo della sua anteprima: persone e link, ciascuno un pulsante che apre la sua finestra; sotto il nome resta solo il tuo livello su ciò che è condiviso con te'],
      ['Each permission says whether it lets the person download; «No access» and «As above» have their icon too', 'Ogni permesso dice se consente di scaricare; anche «Nessun accesso» e «Come sopra» hanno la loro icona'],
      ['«Create with SavOffice» folds away too, and stays as you left it; the head of the page (where you are, sort, view) stays at the top while you scroll', '«Crea con SavOffice» si può ridurre anch’essa, e resta come l’hai lasciata; la testata della pagina (dove sei, ordinamento, vista) resta in alto mentre scorri'],
    ],
  },
  {
    v: '1.1.5', date: '2026-12-02', items: [
      ['The folder SavPdfs in My drive is the folder of that app, as the one of SavPhotos: with its icon among the apps, its name and place kept (SavPdfs finds it so) and «Open in SavPdfs» in its menu', 'La cartella SavPdfs del Mio drive è la cartella di quell’app, come quella di SavPhotos: con la sua icona tra le app, nome e posto bloccati (così SavPdfs la ritrova) e «Apri in SavPdfs» nel suo menu'],
      ['A PDF opens in its preview, as every file; «View or edit in SavPdfs» (also in its menu and with the right click) opens it there, to read it and change it with «Edit»; .savpdf files belong to SavPdfs', 'Un PDF si apre nella sua anteprima, come ogni file; «Visualizza o modifica in SavPdfs» (anche nel suo menu e con il clic destro) lo apre lì, per leggerlo e cambiarlo con «Modifica»; i file .savpdf sono di SavPdfs'],
      ['The time of a scheduled share or of the end of a link says its time zone (the one of your device)', 'L’orario di una condivisione programmata o della fine di un link indica il suo fuso orario (quello del tuo dispositivo)'],
      ['Right-click menu of files and folders: «Copy», «Cut» and «Paste» (into a folder, or the folder that is open), next to «Move»; «Duplicate» makes the copy right there. Each one only on what allows it; ⌘/Ctrl+C, X and V do the same on the selection', 'Menu del clic destro di file e cartelle: «Copia», «Taglia» e «Incolla» (in una cartella, o nella cartella aperta), accanto a «Sposta»; «Duplica» crea la copia lì accanto. Ognuna solo su ciò che la permette; ⌘/Ctrl+C, X e V fanno lo stesso sulla selezione'],
      ['Your pictures, videos and spreadsheets can be chosen from the other apps of SavOffice («From SavDrive»)', 'Le tue immagini, i video e i fogli di calcolo si possono scegliere dalle altre app di SavOffice («Da SavDrive»)'],
      ['Temporary links: a download asked «from the second byte on» is counted like any other', 'Link temporanei: un download chiesto «dal secondo byte in poi» è contato come gli altri'],
      ['Sign-in: the failed attempts are no longer cleared by a successful one, and the links in the emails always lead to this site', 'Accesso: i tentativi falliti non vengono più azzerati da uno riuscito, e i link nelle email portano sempre a questo sito'],
    ],
  },
  {
    v: '1.1.4', date: '2026-11-28', items: [
      ['“More” and the other action sheets are now the action sheet of SavComponents: drag its handle down to close it, the place shown marked with a tick', '«Altro» e gli altri fogli di azioni sono ora il foglio di azioni di SavComponents: trascina la maniglia in giù per chiuderlo, la sezione mostrata segnata con una spunta'],
    ],
  },
  {
    v: '1.1.3', date: '2026-11-28', items: [
      ['Fixed: the sheets that rise from the bottom on phones (menus, action sheets) reach the edges of the screen, without a strip along the sides', 'Corretto: i fogli che salgono dal basso sui telefoni (menu, fogli di azioni) arrivano ai bordi dello schermo, senza una striscia ai lati'],
    ],
  },
  {
    v: '1.1.2', date: '2026-11-28', items: [
      ['On phones and tablets the places are in the bar at the bottom, as in every app of SavOffice; when they do not all fit, “More” opens an action sheet with the others', 'Su telefoni e tablet le sezioni sono nella barra in basso, come in ogni app di SavOffice; quando non ci stanno tutte, «Altro» apre un foglio di azioni con le altre'],
    ],
  },
  {
    v: '1.1.1', date: '2026-11-28', items: [
      ['Fixed: on phones and tablets every place (Trash, Temporary, Recent, Starred…) starts at the top of the page again, not halfway down', 'Corretto: su telefoni e tablet ogni sezione (Cestino, Temporanei, Recenti, Preferiti…) torna a cominciare in cima alla pagina, non a metà'],
    ],
  },
  {
    v: '1.1.0', date: '2026-11-28', items: [
      ['A smarter search of actions (⌘J): besides the commands it finds every option of the page (the items of its menus, its switches, the choices of its lists, its tabs) and what the thing chosen can do, as its right click', 'Una ricerca delle azioni più intelligente (⌘J): oltre ai comandi trova ogni opzione della pagina (le voci dei suoi menu, gli interruttori, le scelte degli elenchi, le schede) e cosa si può fare con ciò che è selezionato, come col clic destro'],
      ['Right click: the app’s own menu everywhere instead of the browser’s, with the actions of what is under the pointer (the ⋮ of a card or a row), of links, of the text and of the fields; Shift + right click still opens the browser’s menu. On phones and tablets a long press opens it; it never takes the focus from the text you are writing', 'Clic destro: il menu dell’app ovunque al posto di quello del browser, con le azioni di ciò che è sotto il puntatore (il ⋮ di una scheda o di una riga), dei collegamenti, del testo e dei campi; Maiusc + clic destro apre ancora il menu del browser. Su telefoni e tablet si apre con una pressione prolungata; non toglie mai il cursore dal testo che stai scrivendo'],
    ],
  },
  {
    v: '1.0.0', date: '2026-11-27', items: [
      ['Temporary files, as with WeTransfer: upload files only for a link, or make a link to files and folders of the drive; it expires (1 hour to 30 days, or a date), with an optional password, limit of downloads, email at each download and message. Who receives it downloads without an account (many files as a ZIP or one by one); the files uploaded for it are deleted when it ends. The place Temporary lists the links: time left, downloads, copy, extend, revoke', 'File temporanei, come con WeTransfer: carica file solo per un link, oppure crea un link a file e cartelle del drive; scade (da 1 ora a 30 giorni, o una data), con password, limite di download, email a ogni download e messaggio facoltativi. Chi lo riceve scarica senza account (più file in uno ZIP o uno per uno); i file caricati apposta vengono eliminati quando finisce. Il luogo Temporanei elenca i link: tempo rimasto, download, copia, prolunga, revoca'],
      ['First version: files and folders, uploads of any size (folders too, by dragging them in), previews of pictures, PDF, videos, music and text', 'Prima versione: file e cartelle, caricamenti di qualsiasi dimensione (anche intere cartelle, trascinandole), anteprime di immagini, PDF, video, musica e testo'],
      ['New documents, spreadsheets, presentations, books, whiteboards and notebooks of SavOffice, made in the drive and opened in their app', 'Nuovi documenti, fogli di calcolo, presentazioni, libri, lavagne e quaderni di SavOffice, creati nel drive e aperti nella loro app'],
      ['In each app the cloud next to the grid of the apps saves the file back into the drive, or a copy of any document', 'In ogni app la nuvola accanto alla griglia delle app salva il file nel drive, o una copia di qualsiasi documento'],
      ['500 MB for each person, one space for the whole of SavOffice (every app counts in it); the admins choose the space of everyone (also unlimited), and activate or deactivate accounts', '500 MB per ogni persona, un solo spazio per tutta SavOffice (ogni app conta); gli amministratori scelgono lo spazio di ciascuno (anche illimitato) e attivano o disattivano gli account'],
      ['Folders and files shared with people, with six levels (view, read, comment, write, move, delete), inherited by the folders inside and with exceptions lower down; comments; Shared with me', 'Cartelle e file condivisi con persone, con sei livelli (visione, lettura, commento, scrittura, spostare, eliminare), ereditati dalle cartelle interne e con eccezioni più in basso; commenti; Condivisi con me'],
      ['Previews in the cards (pictures, text and JSON, documents, spreadsheets and slides of SavOffice), off at first, turned on in Settings; every file opens its preview first, with Open in, Download and Delete', 'Anteprime nelle schede (immagini, testo e JSON, documenti, fogli e slide di SavOffice), spente all’inizio, si accendono nelle Impostazioni; ogni file apre prima la sua anteprima, con Apri in, Scarica ed Elimina'],
      ['A panel of details on the right (dates, place, author, size, the last change inside a folder, where and when a photo was taken); a file with the same name asks whether to replace it or keep both; files can be dropped anywhere on the page', 'Un pannello dei dettagli a destra (date, posizione, autore, dimensione, ultima modifica dentro una cartella, dove e quando è stata scattata una foto); un file con lo stesso nome chiede se sostituirlo o tenerli entrambi; i file si rilasciano ovunque nella pagina'],
      ['What is inside ZIP, TAR, TAR.GZ and RAR archives, shown as a tree in the preview and in the cards, without extracting anything', 'Il contenuto degli archivi ZIP, TAR, TAR.GZ e RAR, mostrato ad albero nell\'anteprima e nelle schede, senza estrarre nulla'],
      ['Starred, recent, trash for 30 days, links to share a file, coloured folders', 'Preferiti, recenti, cestino per 30 giorni, link per condividere un file, cartelle colorate'],
      ['Vault: a place in the side menu where files and their names are encrypted in your browser (end to end), opened with a PIN of 6 or 8 digits asked every time (or remembered for 30 minutes); a recovery password, made by the system and shown once, sets a new PIN; without both, a reset deletes the content after 30 days unless stopped; it counts in the space, has no previews on the server, no search and no sharing', 'Vault: un luogo nel menu laterale dove file e nomi sono cifrati nel tuo browser (end-to-end), aperto con un PIN di 6 o 8 cifre chiesto ogni volta (o ricordato per 30 minuti); una password di ripristino, generata dal sistema e mostrata una volta, imposta un nuovo PIN; senza entrambi, un ripristino elimina il contenuto dopo 30 giorni se non lo annulli; conta nello spazio, niente anteprime sul server, niente ricerca né condivisione'],
    ],
  },
];
