/** The version of SavTasks (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '1.6.7';

export const CHANGES = [
  {
    v: '1.6.7', date: '2026-12-29', items: [
      ['In the installed app, on a phone: «Lists» is in the bar at the bottom, the menu at the top is gone and each list uses the whole screen', 'Nell’app installata, sul telefono: «Liste» è nella barra in basso, il menu in alto non c’è più e ogni lista usa tutto lo schermo'],
      ['Closing a new task, list or time entry by mistake asks first, so what you wrote is not lost', 'Se chiudi per sbaglio una nuova attività, una lista o un tempo l’app te lo chiede prima, così non perdi quello che hai scritto'],
      ['Matrix, on a phone: writing a new card no longer covers the square below; in the dark theme the names of the squares are easier to read', 'Matrice, sul telefono: scrivere una nuova scheda non copre più il riquadro sotto; nel tema scuro i nomi dei riquadri si leggono meglio'],
      ['The dates of the next days are no longer written twice', 'Le date dei prossimi giorni non sono più scritte due volte'],
    ],
  },
  {
    v: '1.6.6', date: '2026-12-29', items: [
      ['In the search of actions there are also the quick add, a new board, table, Gantt, matrix or habits, the archived lists and the labels in use', 'Nella ricerca delle azioni ci sono anche l’aggiunta veloce, una nuova bacheca, tabella, Gantt, matrice o abitudini, gli elenchi archiviati e le etichette in uso'],
      ['The search of actions (⌘J or Ctrl+J) finds each section of the settings, also by the names of what is in it, and opens also while you write in a field; the actions of a menu carry the name of what they act on', 'La ricerca delle azioni (⌘J o Ctrl+J) trova ogni sezione delle impostazioni, anche dai nomi di ciò che contiene, e si apre anche mentre scrivi in un campo; le azioni di un menu portano il nome di ciò su cui agiscono'],
      ['In the window Share, the row of the single-use links no longer goes beyond the edge and «For whom (optional)» is read in full', 'Nella finestra Condividi la riga dei link usa e getta non esce più dal bordo e «Per chi (facoltativo)» si legge per intero'],
    ],
  },
  {
    v: '1.6.5', date: '2026-12-28', items: [
      ['The page you see before signing in is new: in the installed app it is a few screens to swipe, with «Sign in» and «Start for free» always at hand; on the web it is a page with pictures made for your screen, phone, tablet or computer', 'La pagina che vedi prima di accedere è nuova: nell’app installata sono poche schermate da scorrere, con «Accedi» e «Inizia gratis» sempre a portata di mano; sul web è una pagina con immagini fatte per il tuo schermo, telefono, tablet o computer'],
    ],
  },
  {
    v: '1.6.4', date: '2026-12-28', items: [
      ['Board: the column of the done tasks counts them (it always said 0)', 'Bacheca: la colonna delle attività fatte le conta (diceva sempre 0)'],
    ],
  },
  {
    v: '1.6.3', date: '2026-12-28', items: [
      ['Settings › Account › Picture and video search: a key of your own of Brave Search or YouTube, to search the whole web from «Insert media» in the apps that take pictures and videos', 'Impostazioni › Account › Ricerca di immagini e video: una chiave tua di Brave Search o YouTube, per cercare in tutto il web da «Inserisci media» nelle app che accettano immagini e video'],
    ],
  },
  {
    v: '1.6.2', date: '2026-12-28', items: [
      ['On a phone a round button at the bottom right makes a new task, or adds to the list you are looking at; the last task stays clear of it', 'Sul telefono un pulsante tondo in basso a destra crea una nuova attività, o aggiunge alla lista che stai guardando; l’ultima attività resta libera'],
      ['On a phone the pages no longer end with a footer: the language, what’s new, the privacy notice and the terms are in the menu of your picture, at the top right', 'Sul telefono le pagine non finiscono più con un piè di pagina: la lingua, le novità, la privacy e i termini sono nel menu della tua immagine, in alto a destra'],
    ],
  },
  {
    v: '1.6.1', date: '2026-12-21', items: [
      ['The button of the email about a new comment opens the task down at its comments (or the comments of the whole list)', 'Il pulsante dell’email di un nuovo commento apre l’attività già sui suoi commenti (o i commenti di tutta la lista)'],
      ['A part whose threads are all resolved shows them, instead of «No comments here»', 'Una parte con solo discussioni risolte le mostra, invece di «Nessun commento qui»'],
    ],
  },
  {
    v: '1.6.0', date: '2026-12-21', items: [
      ['Comments on a shared list: on a task or on the whole list, with replies; resolve, edit and delete them. They are in the window of the task, under «Comments», and all together in the panel opened by «Comments» in the head of the list. A task with open comments shows how many in the list, on the board and in the table, and new ones arrive by themselves', 'Commenti su una lista condivisa: su un’attività o su tutta la lista, con le risposte; si risolvono, si modificano e si eliminano. Sono nella finestra dell’attività, in «Commenti», e tutti insieme nel pannello che si apre con «Commenti» nell’intestazione della lista. Un’attività con commenti aperti mostra quanti sono nella lista, nella bacheca e nella tabella, e i nuovi arrivano da soli'],
      ['Sharing has the Comment permission too (people, anyone with the link, single-use links): see the list and comment on its tasks, without changing them', 'La condivisione ha anche il permesso Commento (persone, chiunque abbia il link, link monouso): vedere la lista e commentarne le attività, senza modificarle'],
      ['An email for each new comment on your lists and in the threads you started (it can be turned off in Settings)', 'Un’email per ogni nuovo commento sulle tue liste e nelle discussioni che hai iniziato (si può disattivare nelle Impostazioni)'],
    ],
  },
  {
    v: '1.5.4', date: '2026-12-21', items: [
      ['In English the keyboard shortcuts say that «*» in the quick add puts the task in favourites', 'In inglese le scorciatoie da tastiera dicono che «*» nell’aggiunta rapida mette l’attività nei preferiti'],
    ],
  },
  {
    v: '1.5.3', date: '2026-12-21', items: [
      ['In English the stars are now called favourites: «Add to favourites», «Remove from favourites» and the «Favourites» list, as «Preferiti» in Italian', 'In inglese le stelle ora si chiamano favourites: «Add to favourites», «Remove from favourites» e l’elenco «Favourites», come «Preferiti» in italiano'],
    ],
  },
  {
    v: '1.5.2', date: '2026-12-21', items: [
      ['While a screen loads you now see its shape in soft grey (the list of tasks, the time tracked, the sharing window) instead of a spinner', 'Mentre una schermata si carica ora vedi la sua forma in grigio chiaro (l’elenco delle attività, il tempo tracciato, la finestra di condivisione) al posto della rotellina'],
    ],
  },
  {
    v: '1.5.1', date: '2026-12-21', items: [
      ['Terms and privacy: the account is the SavOffice account, the same in every app; the common terms and privacy notice of SavOffice always apply too, and the account’s data is described there', 'Termini e privacy: l’account è quello di SavOffice, lo stesso in tutte le app; valgono sempre anche i termini e l’informativa privacy comuni di SavOffice, che descrivono i dati dell’account'],
    ],
  },
  {
    v: '1.5.0', date: '2026-12-21', items: [
      ['Share a list: with people by email, each as a viewer or an editor, writing until a time or with access on a schedule; to anyone with the link (viewer or editor); or with single-use links. The inbox and the habits stay yours', 'Condividi una lista: con persone via email, ognuna come lettore o editor, con scrittura fino a un orario o accesso a orari; con chiunque abbia il link (lettore o editor); o con link monouso. In arrivo e le abitudini restano tue'],
      ['Shared with me: the lists others share with you are in the side bar, with their tasks in Today, Upcoming and the other views; leave one when you no longer need it', 'Condivise con me: le liste che altri condividono con te sono nella barra laterale, con le loro attività in Oggi, Prossimi e nelle altre viste; lasciane una quando non ti serve più'],
      ['Give a task to one person of a shared list: it is in their Today, Upcoming, Starred and reminders, not in everyone’s; time tracked, rates and settings stay private to each person', 'Assegna un’attività a una persona di una lista condivisa: è nel suo Oggi, nei Prossimi, negli Speciali e nei promemoria, non in quelli di tutti; tempo tracciato, tariffe e impostazioni restano private per ciascuno'],
      ['Work on a list together: changes by the others arrive by themselves, with their faces on the list and on the task they are looking at; two people changing the same task never lose anything (subtasks, labels and different fields are merged; when both changed the same text you choose: theirs, both or yours)', 'Lavora su una lista insieme: le modifiche degli altri arrivano da sole, con i loro volti sulla lista e sull’attività che stanno guardando; due persone che cambiano la stessa attività non perdono nulla (sottoattività, etichette e campi diversi si uniscono; se entrambi hanno cambiato lo stesso testo scegli tu: il loro, entrambi o il tuo)'],
      ['Viewers see the list read-only; editors add, change, tick and move tasks but cannot rename, archive or delete the list', 'I lettori vedono la lista in sola lettura; gli editor aggiungono, cambiano, spuntano e spostano attività ma non rinominano, archiviano né eliminano la lista'],
      ['Report a list shared with you; the administrators review it, and a suspended list opens only for its owner, who reads why', 'Segnala una lista condivisa con te; gli amministratori la esaminano, e una lista sospesa si apre solo per il suo proprietario, che ne legge il motivo'],
      ['Options: emails when someone shares a list with you can be switched off', 'Opzioni: le email quando qualcuno condivide una lista con te si possono disattivare'],
    ],
  },
  {
    v: '1.4.33', date: '2026-12-20', items: [
      ['A list opened from SavDrive no longer shows Today instead of the list now and then, nor loses its link to the file (and its .MD or .TXT button)', 'Una lista aperta da SavDrive non mostra più ogni tanto Oggi al posto della lista, né perde il collegamento al file (e il suo pulsante .MD o .TXT)'],
    ],
  },
  {
    v: '1.4.32', date: '2026-12-20', items: [
      ['A change made just before closing the page now reaches the file in SavDrive the next time it is opened', 'Una modifica fatta poco prima di chiudere la pagina ora arriva al file di SavDrive la volta dopo che lo apri'],
    ],
  },
  {
    v: '1.4.31', date: '2026-12-20', items: [
      ['A list made from an .md or .txt of SavDrive shows the format of the file right after its name: pressed, it says the file is not one of SavTasks, what that format keeps, and offers the conversion', 'Una lista nata da un .md o .txt di SavDrive mostra il formato del file subito dopo il suo nome: premuto, dice che il file non è di SavTasks, cosa conserva quel formato e propone la conversione'],
    ],
  },
  {
    v: '1.4.30', date: '2026-12-19', items: [
      ['Moving a task or list to the trash stops its timer; dates in British English; no focus ring when a window opens by click, one close button on phone menus', 'Spostare un\'attività o una lista nel cestino ferma il suo timer; date inglesi in formato britannico; nessun riquadro di focus quando una finestra si apre con un clic, un solo pulsante di chiusura nei menu del telefono'],
    ],
  },
  {
    v: '1.4.29', date: '2026-12-19', items: [
      ['Trash: tasks and lists go to the trash for 30 days (a list with its tasks), with Undo, Restore and Delete forever; no reminders or repeats there; the inbox is now in the SavTasks brown', 'Cestino: attività e liste restano nel cestino 30 giorni (una lista con le sue attività), con Annulla, Ripristina ed Elimina per sempre; lì niente promemoria né ripetizioni; la lista In arrivo ora è nel marrone di SavTasks'],
    ],
  },
  {
    v: '1.4.28', date: '2026-12-19', items: [
      ['The side menu no longer slides under the list when a list has a long name; Due and Time side by side in New; labels, buttons and habit chips as in the rest of SavOffice; 1 task instead of 1 tasks; no more Back to the home buttons: the logo takes you there', 'Il menu laterale non scivola più sotto la lista quando una lista ha un nome lungo; Scadenza e Ora affiancate in Nuovo; etichette, pulsanti e abitudini come nel resto di SavOffice; 1 elemento invece di 1 elementi; niente più pulsanti Torna alla home: ci porta il logo'],
    ],
  },
  {
    v: '1.4.27', date: '2026-12-19', items: [
      ['Buttons and messages use the same words as the rest of SavOffice («Unstar»…)', 'Pulsanti e messaggi usano le stesse parole del resto di SavOffice («Preferiti», «Aggiungi ai preferiti», «Togli dai preferiti»…)'],
    ],
  },
  {
    v: '1.4.26', date: '2026-12-19', items: [
      ['The Tomorrow chip of a task shows its sunrise icon again (it was blank)', 'Il pulsante Domani di un\'attività mostra di nuovo la sua icona dell\'alba (era vuota)'],
    ],
  },
  {
    v: '1.4.25', date: '2026-12-19', items: [
      ['A class of SavClasses without a colour of its own shows in green, the colour of SavClasses', 'Una classe di SavClasses senza un colore suo si vede in verde, il colore di SavClasses'],
    ],
  },
  {
    v: '1.4.24', date: '2026-12-19', items: [
      ['The Classes view (from SavClasses) has the new green of the app', 'La vista Classi (da SavClasses) ha il nuovo verde dell’app'],
    ],
  },
  {
    v: '1.4.23', date: '2026-12-19', items: [
      ['«Undo» shows again in the «Done!» message after a task is marked as done (and in «Done! The next one is…» of a repeating task), and «SavDrive» in the message about the files of the time tracked: they were never shown', '«Annulla» si vede di nuovo nel messaggio «Fatto!» dopo aver segnato un’attività come fatta (e in «Fatto! La prossima è…» di un’attività che si ripete), e «SavDrive» nel messaggio sui file del tempo tracciato: non comparivano mai'],
    ],
  },
  {
    v: '1.4.22', date: '2026-12-19', items: [
      ['«From SavClasses»: the assignments to hand in and the work to correct in your classes, in Today, Upcoming and their own section (it can be switched off in Settings)', '«Da SavClasses»: i compiti da consegnare e i lavori da correggere delle tue classi, in Oggi, Prossimi e in una sezione loro (si può spegnere nelle Impostazioni)'],
    ],
  },
  {
    v: '1.4.21', date: '2026-12-19', items: [
      ['After a CSV is downloaded, «Open in SavSpreadsheets» opens it there, to sort it, filter it or chart it (a list and the time tracked)', 'Dopo aver scaricato un CSV, «Apri in SavSpreadsheets» lo apre lì, per ordinarlo, filtrarlo o farne un grafico (una lista e il tempo registrato)'],
    ],
  },
  {
    v: '1.4.20', date: '2026-12-18', items: [
      ['A list opened from a .md or .txt of SavDrive goes back into that file, in the same format (each task with its days, labels and checklist; a .savtas too), and the days and labels written on a line are read back; what the file does not keep (notes, priority, reminders) is said in the panel of the task and by the .MD button. A file with headings SavTasks does not read is not written over. The tasks of a file just opened are there at once', 'Una lista aperta da un .md o un .txt di SavDrive torna in quel file, nello stesso formato (ogni compito con i suoi giorni, le etichette e la checklist; anche un .savtas), e i giorni e le etichette scritti sulla riga vengono riletti; ciò che il file non conserva (note, priorità, promemoria) lo dicono il pannello del compito e il pulsante .MD. Un file con titoli che SavTasks non legge non viene sovrascritto. I compiti di un file appena aperto ci sono subito'],
    ],
  },
  {
    v: '1.4.19', date: '2026-12-18', items: [
      ['SavOffice Admin shows the numbers of SavTasks (Settings › SavTasks: how many accounts used it and how much it keeps, never what) and the log of what the administrators did in it, kept 7 days', 'SavOffice Admin mostra i numeri di SavTasks (Impostazioni › SavTasks: quanti account l’hanno usata e quanto contiene, mai cosa) e il registro di cosa hanno fatto gli amministratori, tenuto 7 giorni'],
    ],
  },
  {
    v: '1.4.18', date: '2026-12-18', items: [
      ['A file of SavDrive opened again opens the list made from it the first time, instead of making another one; a file changed in SavDrive meanwhile is taken in again as a new list', 'Un file di SavDrive aperto di nuovo apre la lista creata la prima volta, invece di crearne un’altra; un file cambiato nel frattempo in SavDrive viene importato di nuovo come nuova lista'],
    ],
  },
  {
    v: '1.4.17', date: '2026-12-18', items: [
      ['Emails: the logo of SavOffice next to the one of SavTasks, “SavOffice account”, and in the footer who sends them and whose project SavOffice is', 'Email: il logo di SavOffice accanto a quello di SavTasks, «account SavOffice», e nel piè di pagina chi le invia e di chi è il progetto SavOffice'],
    ],
  },
  {
    v: '1.4.16', date: '2026-12-17', items: [
      ['Colours: after the suggested ones a rainbow square lets you choose any other colour; a code typed by hand is taken too', 'Colori: dopo quelli pronti, un quadratino arcobaleno fa scegliere qualsiasi altro colore; vale anche un codice scritto a mano'],
      ['New list: after choosing a template, the colour panel shows the colour of the template', 'Nuova lista: dopo aver scelto un modello, il pannello del colore mostra quello del modello'],
      ['⌘F (Ctrl+F on Windows and Linux) goes to the search of the app; pressed again, it opens the one of the browser', '⌘F (Ctrl+F su Windows e Linux) porta alla ricerca dell’app; premuto di nuovo apre quella del browser'],
    ],
  },
  {
    v: '1.4.15', date: '2026-12-16', items: [
      ['Two-step verification: in the settings, under Account, you can ask for a second confirmation when you sign in to SavOffice with email and password, with a passkey (fingerprint, face, security key) or the code of an authenticator app. It holds in every app, with recovery codes for when you lose your phone', 'Verifica in due passaggi: nelle impostazioni, in Account, puoi chiedere una seconda conferma quando entri in SavOffice con email e password, con una passkey (impronta, volto, chiave di sicurezza) o il codice di un’app. Vale in tutte le app, con codici di recupero se perdi il telefono'],
    ],
  },
  {
    v: '1.4.14', date: '2026-12-15', items: [
      ['Drag a file from your device (SAVTAS, MD, TXT) and drop it anywhere on the page: it becomes a new list', 'Trascina un file dal dispositivo (SAVTAS, MD, TXT) e rilascialo in qualsiasi punto della pagina: diventa una nuova lista'],
    ],
  },
  {
    v: '1.4.13', date: '2026-12-12', items: [
      ['Icons: the same drawing in every SavOffice app (some apps drew the account, the look, the trash and other common icons in another way)', 'Icone: lo stesso disegno in tutte le app di SavOffice (alcune app disegnavano l’account, l’aspetto, il cestino e altre icone comuni in un altro modo)'],
    ],
  },
  {
    v: '1.4.12', date: '2026-12-12', items: [
      ['Settings: «Ways to sign in» has the icon of signing in (the shield is the one of the admin area), Sharing the one of sharing, the new items the one of «New», «All options» the one of the custom options', 'Impostazioni: «Modi per entrare» ha l’icona dell’accesso (lo scudo è quella dell’area di amministrazione), Condivisione quella del condividere, i nuovi elementi quella di «Nuovo», «Tutte le opzioni» quella delle opzioni personalizzate'],
    ],
  },
  {
    v: '1.4.11', date: '2026-12-11', items: [
      ['Settings: the same icons, descriptions and back button as in the other SavOffice apps; the note on the account says it is the one of SavOffice', 'Impostazioni: le stesse icone, le stesse descrizioni e lo stesso pulsante per tornare indietro delle altre app di SavOffice; la nota sull’account dice che è quello di SavOffice'],
    ],
  },
  {
    v: '1.4.10', date: '2026-12-11', items: [
      ['Side menu: the right click (or a long press) on a section opens it, pins it or moves it to «More sections», or opens the window that customises the home; on «More sections» it expands or collapses it', 'Menu laterale: il clic destro (o una pressione prolungata) su una sezione la apre, la fissa o la sposta in «Altre sezioni», oppure apre la finestra che personalizza la home; su «Altre sezioni» la espande o la comprime'],
      ['Home: choose which sections are pinned in the side menu and in which order (Settings › Sections of the home); the others stay under «More sections»', 'Home: scegli quali sezioni sono fissate nel menu laterale e in che ordine (Impostazioni › Sezioni della home); le altre restano in «Altre sezioni»'],
      ['Right click (a long press on phones and tablets): a task has the same menu in every type of list — a row of a list, a card of a board (whose ⋮ now offers it too, with the columns to move it to), a row of the table, of the Gantt and of the habits; a list in the side menu opens or offers what its ⋮ has; the head of a column of a board has the menu of the column; a span of Time opens to be changed. The same icon for the same action as in the other SavOffice apps: open, duplicate, download (CSV, .md), open in SavSpreadsheets, delete the account', 'Clic destro (pressione prolungata su telefoni e tablet): un’attività ha lo stesso menu in ogni tipo di lista — una riga di una lista, una scheda di una bacheca (il cui ⋮ ora lo offre anche lui, con le colonne in cui spostarla), una riga della tabella, del Gantt e delle abitudini; una lista nel menu laterale si apre o offre ciò che ha il suo ⋮; l’intestazione di una colonna della bacheca ha il menu della colonna; un intervallo di Tempo si apre per modificarlo. La stessa icona per la stessa azione delle altre app di SavOffice: apri, duplica, scarica (CSV, .md), apri in SavSpreadsheets, elimina l’account'],
    ],
  },
  {
    v: '1.4.9', date: '2026-12-11', items: [
      ['The top bar has the button that searches a command (⌘), next to the SavOffice apps: it opens the same search as ⌘J / Ctrl+J, with a mouse or a finger too. On phones it is in the menu of the long press', 'La barra in alto ha il pulsante che cerca un comando (⌘), accanto alle app di SavOffice: apre la stessa ricerca di ⌘J / Ctrl+J, anche con il mouse o con un dito. Sui telefoni è nel menu della pressione prolungata'],
    ],
  },
  {
    v: '1.4.8', date: '2026-12-10', items: [
      ['When your SavOffice space is running out (5% left, at least 50 MB) or is full, a note at the bottom says so in every app, with the way to SavDrive to free some; closed, it comes back the next day', 'Quando il tuo spazio di SavOffice sta per finire (resta il 5%, almeno 50 MB) o è pieno, una nota in basso lo dice in tutte le app, con il modo per liberarne in SavDrive; chiusa, torna il giorno dopo'],
    ],
  },
  {
    v: '1.4.7', date: '2026-12-09', items: [
      ['The SavOffice apps can be put in your own order: the pencil next to “Find an app…” in the grid of the apps, then drag them (or Space and the arrows); “Alphabetical order” goes back. The order is kept with your account and is the same in every app and in SavOffice for Mac', 'Le app di SavOffice si possono mettere nell’ordine che vuoi: la matita accanto a «Cerca un’app…» nella griglia delle app, poi trascinale (o Spazio e le frecce); «Ordine alfabetico» torna indietro. L’ordine resta salvato nel tuo account ed è lo stesso in tutte le app e in SavOffice per Mac'],
    ],
  },
  {
    v: '1.4.6', date: '2026-12-09', items: [
      ['New colour: SavTasks is now brown — the icon, the buttons, the links and the light and dark themes — as part of the new colours of SavOffice, whose logo now has the colours of SavDocuments, SavSpreadsheets and SavPresentations', 'Nuovo colore: SavTasks ora è marrone — l’icona, i pulsanti, i link e i temi chiaro e scuro — nei nuovi colori di SavOffice, il cui logo ora ha i colori di SavDocuments, SavSpreadsheets e SavPresentations'],
    ],
  },
  {
    v: '1.4.5', date: '2026-12-02', items: [
      ['The times of tasks, reminders and tracked time say their time zone (CET, GMT-5…): yours, chosen in the settings', 'Gli orari di attività, promemoria e tempo registrato indicano il loro fuso orario (CET, GMT-5…): il tuo, scelto nelle impostazioni'],
    ],
  },
  {
    v: '1.4.4', date: '2026-11-28', items: [
      ['“More” and the other action sheets are now the action sheet of SavComponents: drag its handle down to close it, the place shown marked with a tick', '«Altro» e gli altri fogli di azioni sono ora il foglio di azioni di SavComponents: trascina la maniglia in giù per chiuderlo, la sezione mostrata segnata con una spunta'],
    ],
  },
  {
    v: '1.4.3', date: '2026-11-28', items: [
      ['Fixed: the sheets that rise from the bottom on phones (menus, action sheets) reach the edges of the screen, without a strip along the sides', 'Corretto: i fogli che salgono dal basso sui telefoni (menu, fogli di azioni) arrivano ai bordi dello schermo, senza una striscia ai lati'],
    ],
  },
  {
    v: '1.4.2', date: '2026-11-28', items: [
      ['On phones and tablets the places are in the bar at the bottom, as in every app of SavOffice; when they do not all fit, “More” opens an action sheet with the others', 'Su telefoni e tablet le sezioni sono nella barra in basso, come in ogni app di SavOffice; quando non ci stanno tutte, «Altro» apre un foglio di azioni con le altre'],
    ],
  },
  {
    v: '1.4.1', date: '2026-11-28', items: [
      ['Keyboard shortcuts: a letter is never a shortcut by itself any more, only with ⌥⇧ (Alt+Shift), so typing or a key pressed by mistake does nothing; the arrows, / and ? work as before', 'Scorciatoie da tastiera: una lettera da sola non è più mai una scorciatoia, solo con ⌥⇧ (Alt+Shift), così scrivere o premere un tasto per sbaglio non fa nulla; frecce, / e ? funzionano come prima'],
    ],
  },
  {
    v: '1.4.0', date: '2026-11-28', items: [
      ['New ready-made starts: party, job search, bug tracker, thesis and focus at work', 'Nuovi punti di partenza: festa, ricerca di lavoro, segnalazioni di errori, tesi e concentrazione al lavoro'],
      ['A smarter search of actions (⌘J): besides the commands it finds every option of the page (the items of its menus, its switches, the choices of its lists, its tabs) and what the thing chosen can do, as its right click', 'Una ricerca delle azioni più intelligente (⌘J): oltre ai comandi trova ogni opzione della pagina (le voci dei suoi menu, gli interruttori, le scelte degli elenchi, le schede) e cosa si può fare con ciò che è selezionato, come col clic destro'],
      ['Right click: the app’s own menu everywhere instead of the browser’s, with the actions of what is under the pointer (the ⋮ of a card or a row), of links, of the text and of the fields; Shift + right click still opens the browser’s menu — on a task: open, done, star, due today, tomorrow or in a week, duplicate, delete; on phones and tablets a long press opens it, and it never takes the focus from the text you are writing', 'Clic destro: il menu dell’app ovunque al posto di quello del browser, con le azioni di ciò che è sotto il puntatore (il ⋮ di una scheda o di una riga), dei collegamenti, del testo e dei campi; Maiusc + clic destro apre ancora il menu del browser — su un’attività: apri, completa, stella, scadenza oggi, domani o tra una settimana, duplica, elimina; su telefoni e tablet si apre con una pressione prolungata, e non toglie mai il cursore dal testo che stai scrivendo'],
    ],
  },
  {
    v: '1.3.0', date: '2026-11-27', items: [
      ['Time tracking: a timer on every task, one at a time, always in the bar while it runs and kept on every device', 'Tracciamento del tempo: un timer su ogni attività, uno alla volta, sempre nella barra mentre corre e lo stesso su ogni dispositivo'],
      ['Time entries by hand (from–to or a length, a note, billable or not); the time of a task in its detail', 'Voci di tempo a mano (dalle–alle o una durata, una nota, fatturabili o no); il tempo di un’attività nel suo dettaglio'],
      ['Lists as projects or clients with an hourly rate; reports by week, month or days, by project and by task, with hours and amounts', 'Liste come progetti o clienti con una tariffa oraria; report per settimana, mese o intervallo, per progetto e per attività, con ore e importi'],
      ['Reports as CSV or opened in SavSpreadsheets (saved in SavDrive)', 'Report in CSV o aperti in SavSpreadsheets (salvati in SavDrive)'],
    ],
  },
  {
    v: '1.2.0', date: '2026-11-27', items: [
      ['Table: a type of list like a sheet, sorted by any column, with status, due day and priority changed from the cell', 'Tabella: un tipo di lista come un foglio, ordinata per qualsiasi colonna, con stato, scadenza e priorità da cambiare nella cella'],
      ['Habits: things to do on some days, ticked day by day, with the streak; the ones of the day also in Today', 'Abitudini: cose da fare in certi giorni, spuntate giorno per giorno, con la serie; quelle del giorno anche in Oggi'],
      ['The type of a list stays as it was made in “New” (list, table, kanban, Gantt, matrix, habits): it is not converted into another', 'Il tipo di una lista resta quello scelto in «Nuovo» (lista, tabella, kanban, Gantt, matrice, abitudini): non si converte in un altro'],
      ['The details of a task in a dialog in the middle; “Add” opens the dialog of the section (a habit, a bar, an item)', 'I dettagli di un’attività in un dialogo al centro; «Aggiungi» apre il dialogo della sezione (un’abitudine, una barra, un elemento)'],
    ],
  },
  {
    v: '1.1.0', date: '2026-11-27', items: [
      ['Gantt: any list becomes a chart of bars from start to due day, dragged and stretched with the mouse or a finger', 'Gantt: ogni lista diventa un diagramma con barre dall’inizio alla scadenza, da trascinare e allungare con il mouse o il dito'],
      ['Tasks have a start day too (optional); with a due day only they are milestones', 'Le attività hanno anche un giorno di inizio (facoltativo); con la sola scadenza sono tappe'],
      ['In SavCalendar a task with a start day spans all its days', 'In SavCalendar un’attività con inizio occupa tutti i suoi giorni'],
      ['“New” opens a dialog in the middle: a task, a list, a kanban board, a Gantt chart or an Eisenhower matrix, with ready-made starts', '«Nuovo» apre un dialogo al centro: un’attività, una lista, una bacheca kanban, un diagramma di Gantt o una matrice di Eisenhower, con modelli pronti'],
    ],
  },
  {
    v: '1.0.0', date: '2026-11-26', items: [
      ['First version: to-dos, lists and boards (kanban) in one app, part of SavOffice', 'Prima versione: attività, liste e bacheche (kanban) in un’unica app, parte di SavOffice'],
      ['Today, upcoming, starred and done; due days with a time, repetitions, priorities, labels and subtasks', 'Oggi, prossimi, speciali e fatti; scadenze con orario, ripetizioni, priorità, etichette e sottoattività'],
      ['Quick add that understands “tomorrow 15:00 !high #work”, in Italian and English', 'Aggiunta rapida che capisce «domani 15:00 !alta #lavoro», in italiano e in inglese'],
      ['Reminders by email and in the browser', 'Promemoria via email e nel browser'],
      ['The same account as SavSchedules and SavCalendar: tasks in the calendar, events and polls made from a task, what SavSchedules asks of you', 'Lo stesso account di SavSchedules e SavCalendar: attività nel calendario, eventi e sondaggi creati da un’attività, quello che SavSchedules ti chiede'],
      ['.savtas files (the format of SavTasks), CSV and Markdown', 'File .savtas (il formato di SavTasks), CSV e Markdown'],
    ],
  },
];
