/** The version of SavCalendar (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '1.8.7';

export const CHANGES = [
  {
    v: '1.8.7', date: '2026-12-29', items: [
      ['In the installed app, on a phone: the calendars are in the bar at the bottom, the grid goes from edge to edge, the texts are bigger, and a finger moves to the next day, week or month', 'Nell’app installata, sul telefono: i calendari sono nella barra in basso, la griglia arriva ai bordi, i testi sono più grandi e con un dito passi al giorno, alla settimana o al mese dopo'],
      ['In the installed app a tap on a day of the month opens that day', 'Nell’app installata un tocco su un giorno del mese apre quel giorno'],
      ['Find a date: the days and times you chose stay when you move to another week or another view', 'Trova una data: i giorni e gli orari scelti restano quando passi a un’altra settimana o a un’altra vista'],
      ['Closing an event you are writing by mistake asks first, so what you wrote is not lost', 'Se chiudi per sbaglio un evento che stai scrivendo l’app te lo chiede prima, così non perdi quello che hai scritto'],
      ['The hours stay where you left them when you change day or week, and on a touch screen scrolling from an event no longer opens it', 'Le ore restano dove le avevi lasciate quando cambi giorno o settimana, e sugli schermi touch scorrere partendo da un evento non lo apre più'],
    ],
  },
  {
    v: '1.8.6', date: '2026-12-29', items: [
      ['The search of actions (⌘J or Ctrl+J) finds each section of the settings, also by the names of what is in it, and opens also while you write in a field; the actions of a menu carry the name of what they act on', 'La ricerca delle azioni (⌘J o Ctrl+J) trova ogni sezione delle impostazioni, anche dai nomi di ciò che contiene, e si apre anche mentre scrivi in un campo; le azioni di un menu portano il nome di ciò su cui agiscono'],
      ['In the window Share, the row of the single-use links no longer goes beyond the edge and «For whom (optional)» is read in full', 'Nella finestra Condividi la riga dei link usa e getta non esce più dal bordo e «Per chi (facoltativo)» si legge per intero'],
    ],
  },
  {
    v: '1.8.5', date: '2026-12-28', items: [
      ['The page you see before signing in is new: in the installed app it is a few screens to swipe, with «Sign in» and «Start for free» always at hand; on the web it is a page with pictures made for your screen, phone, tablet or computer', 'La pagina che vedi prima di accedere è nuova: nell’app installata sono poche schermate da scorrere, con «Accedi» e «Inizia gratis» sempre a portata di mano; sul web è una pagina con immagini fatte per il tuo schermo, telefono, tablet o computer'],
    ],
  },
  {
    v: '1.8.4', date: '2026-12-28', items: [
      ['Day and week: in a short event the time and the icons no longer cover each other, and the place appears only where there is room', 'Giorno e settimana: in un evento breve l’ora e le icone non si coprono più, e il luogo appare solo dove c’è spazio'],
      ['On a phone the month writes «2 more» on one line, the week shows the name of short events, and the agenda reads «Monday 28 December»', 'Sul telefono il mese scrive «altri 2» su una riga, la settimana mostra il nome degli eventi brevi e l’agenda dice «Lunedì 28 dicembre»'],
    ],
  },
  {
    v: '1.8.3', date: '2026-12-28', items: [
      ['Settings › Account › Picture and video search: a key of your own of Brave Search or YouTube, to search the whole web from «Insert media» in the apps that take pictures and videos', 'Impostazioni › Account › Ricerca di immagini e video: una chiave tua di Brave Search o YouTube, per cercare in tutto il web da «Inserisci media» nelle app che accettano immagini e video'],
    ],
  },
  {
    v: '1.8.2', date: '2026-12-28', items: [
      ['On a phone a round button at the bottom right makes a new event', 'Sul telefono un pulsante tondo in basso a destra crea un nuovo evento'],
      ['On a phone the pages no longer end with a footer: the language, what’s new, the privacy notice and the terms are in the menu of your picture, at the top right', 'Sul telefono le pagine non finiscono più con un piè di pagina: la lingua, le novità, la privacy e i termini sono nel menu della tua immagine, in alto a destra'],
    ],
  },
  {
    v: '1.8.1', date: '2026-12-21', items: [
      ['A part whose threads are all resolved shows them, instead of «No comments here»', 'Una parte con solo discussioni risolte le mostra, invece di «Nessun commento qui»'],
    ],
  },
  {
    v: '1.8.0', date: '2026-12-21', items: [
      ['Comments on the events of a shared calendar: in the window of an event, with replies; resolve, edit and delete them. The events with open comments show a small speech bubble with how many, and new ones arrive by themselves', 'Commenti sugli eventi di un calendario condiviso: nella finestra di un evento, con le risposte; si risolvono, si modificano e si eliminano. Gli eventi con commenti aperti mostrano un piccolo fumetto con quanti sono, e i nuovi arrivano da soli'],
      ['Share › People and single-use links have the Comment permission too: see the calendar and comment on its events, without changing them (on phones and in other calendars it is Read only)', 'Condividi › Persone e i link usa e getta hanno anche il permesso Commento: vedere il calendario e commentarne gli eventi, senza modificarli (sui telefoni e negli altri calendari è Sola lettura)'],
      ['An email to the owner of the calendar and to whoever started the thread for each new comment, with a button that opens the event (it can be turned off in Settings)', 'Un’email al proprietario del calendario e a chi ha iniziato la discussione per ogni nuovo commento, con un pulsante che apre l’evento (si può disattivare nelle Impostazioni)'],
    ],
  },
  {
    v: '1.7.1', date: '2026-12-21', items: [
      ['In English the stars are now called favourites: «Add to favourites», «Remove from favourites» and the «Favourites» list, as «Preferiti» in Italian', 'In inglese le stelle ora si chiamano favourites: «Add to favourites», «Remove from favourites» e l’elenco «Favourites», come «Preferiti» in italiano'],
    ],
  },
  {
    v: '1.7.0', date: '2026-12-21', items: [
      ['The link of a calendar that anybody with the link may open shows its own picture in chats and on social networks: the name and the next events. A private link keeps the picture of the app, without even the name; the address to copy is now ?…= instead of #/…/ (the old links still work)', 'Il link di un calendario che chiunque con il link può aprire mostra un’immagine tutta sua nelle chat e sui social: il nome e i prossimi eventi. Un link privato tiene l’immagine dell’app, senza nemmeno il nome; l’indirizzo da copiare ora è ?…= invece di #/…/ (i vecchi link funzionano ancora)'],
    ],
  },
  {
    v: '1.6.2', date: '2026-12-21', items: [
      ['While a screen loads you now see its shape in soft grey (the calendar, the agenda, the page of a shared calendar) instead of a spinner', 'Mentre una schermata si carica ora vedi la sua forma in grigio chiaro (il calendario, l’agenda, la pagina di un calendario condiviso) al posto della rotellina'],
    ],
  },
  {
    v: '1.6.1', date: '2026-12-21', items: [
      ['Terms and privacy: the account is the SavOffice account, the common terms and privacy notice of SavOffice always apply too; sharing by link, single-use links, who changed an event and reports described', 'Termini e privacy: l’account è quello di SavOffice, valgono sempre anche i termini e l’informativa comuni di SavOffice; descritti la condivisione con link, i link usa e getta, chi ha modificato un evento e le segnalazioni'],
      ['The notice in a card of the settings keeps its room from the edges again', 'L’avviso in una scheda delle impostazioni ha di nuovo spazio dai bordi'],
    ],
  },
  {
    v: '1.6.0', date: '2026-12-21', items: [
      ['Share a calendar by its link: only the people added, or anyone with the link, who sees it on a page and can subscribe from other calendars; signed in, they add it to their calendars as Read only, Add only or Write', 'Condividi un calendario con il suo link: solo le persone aggiunte, oppure chiunque abbia il link, che lo vede in una pagina e può iscriversi da altri calendari; con l’accesso lo aggiunge ai suoi calendari in Sola lettura, Solo aggiunta o Scrittura'],
      ['Single-use links (1 hour to 30 days, with a name), the new Add only permission (new events, and changes only to one’s own) and writing until a time, as in SavDocuments', 'Link usa e getta (da 1 ora a 30 giorni, con un nome), il nuovo permesso Solo aggiunta (eventi nuovi, e modifiche solo ai propri) e la scrittura a tempo, come in SavDocuments'],
      ['Working together without losing changes: every event has a version, so a change made over an older one is not saved and the window says who changed it and what it says now (keep theirs or put yours over it); moves, deletions, changes made offline and devices that sync (CalDAV, If-Match) follow the same rule', 'Lavorare insieme senza perdere modifiche: ogni evento ha una versione, così una modifica fatta su una più vecchia non viene salvata e la finestra dice chi l’ha cambiato e cosa dice ora (tieni la sua o metti la tua sopra); spostamenti, eliminazioni, modifiche fatte offline e dispositivi sincronizzati (CalDAV, If-Match) seguono la stessa regola'],
      ['The changes of the others appear without reloading, quicker while somebody else has the calendar open; their faces next to the calendar, and «Last changed by» in each event', 'Le modifiche degli altri compaiono senza ricaricare, più in fretta mentre qualcun altro ha il calendario aperto; i loro volti accanto al calendario, e «Modificato l’ultima volta da» in ogni evento'],
      ['Report a calendar or an event shared with you or by link, and an invitation from its page; the administrators review the reports in SavOffice Admin and can suspend it (only its owner sees it, with why; its link, feed and emails stop)', 'Segnala un calendario o un evento condiviso con te o per link, e un invito dalla sua pagina; gli amministratori esaminano le segnalazioni in SavOffice Admin e possono sospenderlo (lo vede solo chi lo possiede, con il motivo; link, feed ed email si fermano)'],
    ],
  },
  {
    v: '1.5.38', date: '2026-12-20', items: [
      ['A calendar made from an .ics of SavDrive shows .ICS after its name: pressed, it says what that format keeps, and can convert it to SavCalendar', 'Un calendario nato da un .ics di SavDrive mostra .ICS dopo il nome: premuto, spiega cosa tiene quel formato, e può convertirlo in SavCalendar'],
    ],
  },
  {
    v: '1.5.37', date: '2026-12-20', items: [
      ['A change made just before closing the page now reaches the file in SavDrive the next time it is opened', 'Una modifica fatta poco prima di chiudere la pagina ora arriva al file di SavDrive la volta dopo che lo apri'],
      ['A .ics opened from SavDrive shows its calendar and events at once, without reloading the page', 'Un .ics aperto da SavDrive mostra subito il suo calendario e gli eventi, senza ricaricare la pagina'],
    ],
  },
  {
    v: '1.5.36', date: '2026-12-20', items: [
      ['Darker event and calendar colours: the white text on them is easy to read, also on colours imported or chosen earlier; replies and the guest card readable in the dark theme', 'Colori di eventi e calendari più scuri: il testo bianco sopra si legge bene, anche sui colori importati o scelti prima; risposte e scheda ospite leggibili nel tema scuro'],
    ],
  },
  {
    v: '1.5.35', date: '2026-12-19', items: [
      ['Two-digit 24-hour times with CET in the pickers; Done/Close outline in Share, Feed and Sync; dates in British English; no focus ring when a window opens by click, one close button on phone menus', 'Orari a due cifre e CET nei selettori; Fatto/Chiudi a contorno in Condividi, Feed e Sincronizza; date inglesi in formato britannico; nessun riquadro di focus quando una finestra si apre con un clic, un solo pulsante di chiusura nei menu del telefono'],
    ],
  },
  {
    v: '1.5.34', date: '2026-12-19', items: [
      ['Forms and tasks in the SavForms and SavTasks trash are left out of the calendar', 'I moduli e le attività nel cestino di SavForms e SavTasks non compaiono più nel calendario'],
    ],
  },
  {
    v: '1.5.33', date: '2026-12-19', items: [
      ['Toolbar title no longer cut off, times always shown as 09:00, Your week and the repeat days use standard chips, the menu of a new calendar no longer shows in capitals, Share and Copy the link named as in the rest of SavOffice', 'Titolo della barra non più tagliato, orari sempre come 09:00, La tua settimana e i giorni di ripetizione usano i chip standard, il menu per un nuovo calendario non è più in maiuscolo, Condividi e Copia il link chiamati come nel resto di SavOffice'],
    ],
  },
  {
    v: '1.5.32', date: '2026-12-19', items: [
      ['No more Back to the home buttons: the logo takes you there', 'Niente più pulsanti Torna alla home: ci porta il logo'],
    ],
  },
  {
    v: '1.5.31', date: '2026-12-19', items: [
      ['Trackers and items in the trash of SavTrackers are left out of the calendar', 'I tracker e gli elementi nel cestino di SavTrackers non compaiono nel calendario'],
    ],
  },
  {
    v: '1.5.30', date: '2026-12-19', items: [
      ['Buttons and messages use the same words as the rest of SavOffice («Unstar»…)', 'Pulsanti e messaggi usano le stesse parole del resto di SavOffice («Preferiti», «Aggiungi ai preferiti», «Togli dai preferiti»…)'],
    ],
  },
  {
    v: '1.5.29', date: '2026-12-19', items: [
      ['The shared levels file is kept for offline use, so a first start without connection opens', 'Il file condiviso dei livelli è tenuto per l\'uso offline, così un primo avvio senza connessione si apre'],
    ],
  },
  {
    v: '1.5.28', date: '2026-12-19', items: [
      ['A class of SavClasses without a colour of its own shows in green, the colour of SavClasses', 'Una classe di SavClasses senza un colore suo si vede in verde, il colore di SavClasses'],
    ],
  },
  {
    v: '1.5.27', date: '2026-12-19', items: [
      ['Texts left over from an older version removed from the translations (nothing changes on screen)', 'Testi rimasti da una versione precedente tolti dalle traduzioni (sullo schermo non cambia nulla)'],
    ],
  },
  {
    v: '1.5.26', date: '2026-12-19', items: [
      ['The layers of SavClasses and SavTrackers have the new colours of the two apps (green and plum)', 'I livelli di SavClasses e SavTrackers hanno i nuovi colori delle due app (verde e prugna)'],
    ],
  },
  {
    v: '1.5.25', date: '2026-12-19', items: [
      ['«Write to the guests with SavMail» in an event you organize: a new message to the guests (not the ones who said no), its title as the subject', '«Scrivi agli invitati con SavMail» in un evento che organizzi: un nuovo messaggio agli invitati (non a chi ha detto no), con il titolo come oggetto'],
    ],
  },
  {
    v: '1.5.24', date: '2026-12-19', items: [
      ['The items of SavTrackers (in testing) on their date: a trip over its days, a workout, a concert…, in the colour of the tracker; a layer of its own, shown only to who has trackers with a date and hidden like the others', 'Gli elementi di SavTrackers (in prova) nella loro data: un viaggio su tutti i suoi giorni, un allenamento, un concerto…, nel colore del tracker; un livello a sé, mostrato solo a chi ha tracker con una data e nascondibile come gli altri'],
    ],
  },
  {
    v: '1.5.23', date: '2026-12-19', items: [
      ['After a CSV is downloaded, «Open in SavSpreadsheets» opens it there, to sort it, filter it or chart it (the CSV of a calendar)', 'Dopo aver scaricato un CSV, «Apri in SavSpreadsheets» lo apre lì, per ordinarlo, filtrarlo o farne un grafico (il CSV di un calendario)'],
    ],
  },
  {
    v: '1.5.22', date: '2026-12-19', items: [
      ['An event of your calendars becomes an invitation of SavInvites with its date, place and text (“Make an invitation”), and a birthday a party to plan', 'Un evento dei tuoi calendari diventa un invito di SavInvites con data, luogo e testo («Crea un invito»), e un compleanno una festa da organizzare'],
      ['A student no longer sees in the calendar an assignment of SavClasses that is not open yet, nor one closed and hidden by the teachers', 'Uno studente non vede più nel calendario un compito di SavClasses non ancora aperto, né uno chiuso e nascosto dagli insegnanti'],
      ['The written tests, exercises, oral tests and projects of SavClasses show with their name before the title', 'Le verifiche scritte, le esercitazioni, le interrogazioni e i progetti di SavClasses compaiono con il loro nome davanti al titolo'],
    ],
  },
  {
    v: '1.5.21', date: '2026-12-19', items: [
      ['The events of SavInvites (in testing): the ones you invite to and the ones you said you would come to while signed in, in the colour of the invitation, with who is coming; the layer can be hidden like the others', 'Gli eventi di SavInvites (in prova): quelli a cui inviti e quelli a cui hai detto che verrai con l’account, nel colore dell’invito, con chi viene; il livello si nasconde come gli altri'],
    ],
  },
  {
    v: '1.5.20', date: '2026-12-19', items: [
      ['Who is in a class of SavClasses (an experiment) sees when its assignments are due, in the colour of the class, with a tick once handed in; the layer can be hidden like the others', 'Chi è in una classe di SavClasses (un esperimento) vede quando scadono i suoi compiti, nel colore della classe, con la spunta una volta consegnati; il livello si nasconde come gli altri'],
    ],
  },
  {
    v: '1.5.19', date: '2026-12-18', items: [
      ['A calendar made from an .ics or .savcal of SavDrive goes back into that file, in its format, a moment after each change; what an .ics does not keep (colours, guests) is said in the editor of the event. An .ics with reminders, guests, tasks or attachments is not written over, and one added to a calendar that already existed is only taken in', 'Un calendario creato da un .ics o un .savcal di SavDrive torna in quel file, nel suo formato, poco dopo ogni modifica; ciò che un .ics non conserva (colori, invitati) lo dice l’editor dell’evento. Un .ics con promemoria, invitati, attività o allegati non viene sovrascritto, e uno aggiunto a un calendario che esisteva già viene solo importato'],
    ],
  },
  {
    v: '1.5.18', date: '2026-12-18', items: [
      ['SavOffice Admin shows the numbers of SavCalendar (Settings › SavCalendar: how many accounts used it and how much it keeps, never what) and the log of what the administrators did in it, kept 7 days', 'SavOffice Admin mostra i numeri di SavCalendar (Impostazioni › SavCalendar: quanti account l’hanno usata e quanto contiene, mai cosa) e il registro di cosa hanno fatto gli amministratori, tenuto 7 giorni'],
    ],
  },
  {
    v: '1.5.17', date: '2026-12-18', items: [
      ['A calendar file of SavDrive opened again goes into the calendar made from it the first time: no new calendar, and its events are updated (unchanged, it simply opens the calendar)', 'Un file di calendario di SavDrive aperto di nuovo va nel calendario creato la prima volta: nessun nuovo calendario, e i suoi eventi vengono aggiornati (se non è cambiato, apre semplicemente il calendario)'],
    ],
  },
  {
    v: '1.5.16', date: '2026-12-18', items: [
      ['Emails: the logo of SavOffice next to the one of SavCalendar, “SavOffice account”, and in the footer who sends them and whose project SavOffice is', 'Email: il logo di SavOffice accanto a quello di SavCalendar, «account SavOffice», e nel piè di pagina chi le invia e di chi è il progetto SavOffice'],
    ],
  },
  {
    v: '1.5.15', date: '2026-12-17', items: [
      ['⌘F (Ctrl+F on Windows and Linux) goes to the search of the app; pressed again, it opens the one of the browser', '⌘F (Ctrl+F su Windows e Linux) porta alla ricerca dell’app; premuto di nuovo apre quella del browser'],
      ['In a narrow window, where the bar has no search field, the search opens in a window of its own (⌘F, Ctrl+F or /)', 'In una finestra stretta, dove la barra non ha il campo di ricerca, la ricerca si apre in una sua finestra (⌘F, Ctrl+F oppure /)'],
      ['Colours: after the suggested ones a rainbow square lets you choose any other colour; a code typed by hand is taken too', 'Colori: dopo quelli pronti, un quadratino arcobaleno fa scegliere qualsiasi altro colore; vale anche un codice scritto a mano'],
    ],
  },
  {
    v: '1.5.14', date: '2026-12-16', items: [
      ['Two-step verification: in the settings, under Account, you can ask for a second confirmation when you sign in to SavOffice with email and password, with a passkey (fingerprint, face, security key) or the code of an authenticator app. It holds in every app, with recovery codes for when you lose your phone', 'Verifica in due passaggi: nelle impostazioni, in Account, puoi chiedere una seconda conferma quando entri in SavOffice con email e password, con una passkey (impronta, volto, chiave di sicurezza) o il codice di un’app. Vale in tutte le app, con codici di recupero se perdi il telefono'],
    ],
  },
  {
    v: '1.5.13', date: '2026-12-15', items: [
      ['Drag a file from your device (SAVCAL, ICS) and drop it anywhere on the page to import it: you choose into which calendar', 'Trascina un file dal dispositivo (SAVCAL, ICS) e rilascialo in qualsiasi punto della pagina per importarlo: scegli tu in quale calendario'],
    ],
  },
  {
    v: '1.5.12', date: '2026-12-14', items: [
      ['Sharing window: the same in every app of SavOffice — «People», «Email address», the permission and «Share» with its icon, then the people with the owner first, and «Done»', 'Finestra di condivisione: uguale in tutte le app di SavOffice — «Persone», «Indirizzo email», il permesso e «Condividi» con la sua icona, poi le persone con il proprietario per primo, e «Fatto»'],
      ['«Scheduled» is always blue; when an access reaches its end the person stays in the list as «Expired» (in red) and can no longer open it: change the times to give it back, or remove them', '«Programmato» è sempre azzurro; quando un accesso arriva alla fine la persona resta nell’elenco come «Scaduto» (in rosso) e non può più aprirlo: cambia gli orari per ridarglielo, oppure toglila'],
      ['Sharing window: in a narrow window «From» and «Until» go one under the other, so the dates are no longer cut short', 'Finestra di condivisione: se la finestra è stretta, «Dal» e «Fino al» vanno uno sotto l’altro, così le date non sono più tagliate'],
    ],
  },
  {
    v: '1.5.11', date: '2026-12-13', items: [
      ['Sharing with a person: choose whether to send them an email, and schedule the access — from a day and time and/or until a day and time, on the half hour. Before the start it is not shared with them at all and the email, if chosen, leaves only when the access starts; at the end they lose it. The times can be changed under the name of each person', 'Condivisione con una persona: scegli se inviarle un’email e programma l’accesso, da un giorno e un’ora e/o fino a un giorno e un’ora, a scaglioni di mezz’ora. Prima dell’inizio non le è condiviso affatto e l’email, se scelta, parte solo quando l’accesso inizia; alla fine lo perde. Gli orari si cambiano sotto il nome di ogni persona'],
      ['Sharing a calendar: the email of the invitation can be left out (the invitation then waits in their SavCalendar); a calendar shared until a time also stops its subscription link at the end', 'Condivisione di un calendario: l’email dell’invito si può non inviare (l’invito aspetta allora nel loro SavCalendar); un calendario condiviso fino a un momento ferma alla fine anche il link di iscrizione'],
    ],
  },
  {
    v: '1.5.10', date: '2026-12-12', items: [
      ['Icons: the same drawing in every SavOffice app (some apps drew the account, the look, the trash and other common icons in another way)', 'Icone: lo stesso disegno in tutte le app di SavOffice (alcune app disegnavano l’account, l’aspetto, il cestino e altre icone comuni in un altro modo)'],
    ],
  },
  {
    v: '1.5.9', date: '2026-12-12', items: [
      ['Settings: «Ways to sign in» has the icon of signing in (the shield is the one of the admin area), Sharing the one of sharing, the new items the one of «New», «All options» the one of the custom options', 'Impostazioni: «Modi per entrare» ha l’icona dell’accesso (lo scudo è quella dell’area di amministrazione), Condivisione quella del condividere, i nuovi elementi quella di «Nuovo», «Tutte le opzioni» quella delle opzioni personalizzate'],
    ],
  },
  {
    v: '1.5.8', date: '2026-12-11', items: [
      ['Settings: the same icons, descriptions and back button as in the other SavOffice apps; the note on the account says it is the one of SavOffice', 'Impostazioni: le stesse icone, le stesse descrizioni e lo stesso pulsante per tornare indietro delle altre app di SavOffice; la nota sull’account dice che è quello di SavOffice'],
    ],
  },
  {
    v: '1.5.7', date: '2026-12-11', items: [
      ['Settings: the same sections, names and order as in the other SavOffice apps (“With SavOffice”, before “Phone and other apps”)', 'Impostazioni: le stesse sezioni, gli stessi nomi e lo stesso ordine delle altre app di SavOffice («Con SavOffice», prima di «Telefono e altre app»)'],
    ],
  },
  {
    v: '1.5.6', date: '2026-12-11', items: [
      ['The right click (a long press) does more: on an empty day or hour “New event” there and “Open the day”; on a calendar of the side the actions of its ⋮; on SavSchedules, SavTasks, SavForms and SavContacts in the side, the way to open them; on a result of the search, its day', 'Il clic destro (una pressione lunga) fa di più: su un giorno o un’ora vuoti «Nuovo evento» lì e «Apri il giorno»; su un calendario a lato le azioni del suo ⋮; su SavSchedules, SavTasks, SavForms e SavContacts a lato, il modo di aprirli; su un risultato della ricerca, il suo giorno'],
      ['On an event, “Duplicate” from the right click keeps its title and its time (it started empty, at this moment); what comes from another app has “Open in …” there, a task “Mark as done” and a subscription “Update now”', 'Su un evento, «Duplica» dal clic destro tiene il titolo e l’ora (partiva vuoto, da adesso); quello che viene da un’altra app ha lì «Apri in …», un’attività «Segna come fatta» e un abbonamento «Aggiorna ora»'],
      ['The same icon for the same action as in the other SavOffice apps: open, duplicate, share with people, import a file, download, delete the account', 'La stessa icona per la stessa azione delle altre app di SavOffice: apri, duplica, condividi con persone, importa un file, scarica, elimina l’account'],
    ],
  },
  {
    v: '1.5.5', date: '2026-12-11', items: [
      ['The top bar has the button that searches a command (⌘), next to the SavOffice apps: it opens the same search as ⌘J / Ctrl+J, with a mouse or a finger too. On phones it is in the menu of the long press', 'La barra in alto ha il pulsante che cerca un comando (⌘), accanto alle app di SavOffice: apre la stessa ricerca di ⌘J / Ctrl+J, anche con il mouse o con un dito. Sui telefoni è nel menu della pressione prolungata'],
    ],
  },
  {
    v: '1.5.4', date: '2026-12-10', items: [
      ['When your SavOffice space is running out (5% left, at least 50 MB) or is full, a note at the bottom says so in every app, with the way to SavDrive to free some; closed, it comes back the next day', 'Quando il tuo spazio di SavOffice sta per finire (resta il 5%, almeno 50 MB) o è pieno, una nota in basso lo dice in tutte le app, con il modo per liberarne in SavDrive; chiusa, torna il giorno dopo'],
    ],
  },
  {
    v: '1.5.3', date: '2026-12-09', items: [
      ['The SavOffice apps can be put in your own order: the pencil next to “Find an app…” in the grid of the apps, then drag them (or Space and the arrows); “Alphabetical order” goes back. The order is kept with your account and is the same in every app and in SavOffice for Mac', 'Le app di SavOffice si possono mettere nell’ordine che vuoi: la matita accanto a «Cerca un’app…» nella griglia delle app, poi trascinale (o Spazio e le frecce); «Ordine alfabetico» torna indietro. L’ordine resta salvato nel tuo account ed è lo stesso in tutte le app e in SavOffice per Mac'],
    ],
  },
  {
    v: '1.5.2', date: '2026-12-09', items: [
      ['Sharing a calendar: stopping the sharing with a person asks first, with the same window as the other apps of SavOffice; in the ⋮ menu of a calendar already shared, «Share with people» becomes «Manage people»', 'Condivisione di un calendario: smettere di condividere con una persona chiede prima conferma, con la stessa finestra delle altre app di SavOffice; nel menu ⋮ di un calendario già condiviso, «Condividi con persone» diventa «Gestisci persone»'],
    ],
  },
  {
    v: '1.5.1', date: '2026-12-05', items: [
      ['Fixed: in the agenda the month and the day of the week line up for every day, with one digit or two', 'Corretto: nell’agenda il mese e il giorno della settimana sono allineati per ogni giorno, con una cifra o due'],
      ['Fixed: “Your week” opens whole inside the window already the first time', 'Corretto: «La tua settimana» si apre intera dentro la finestra già la prima volta'],
    ],
  },
  {
    v: '1.5.0', date: '2026-12-04', items: [
      ['Guests: invite anyone to an event by email, with or without an account; the invitation opens in their own calendar (Gmail, Outlook, Apple…) and on a page where they answer yes, maybe or no, with a note. You see the answers in the event, and they are told when it changes or is cancelled', 'Invitati: invita chiunque a un evento via email, con o senza account; l’invito si apre nel loro calendario (Gmail, Outlook, Apple…) e in una pagina dove rispondono sì, forse o no, con una nota. Vedi le risposte nell’evento, e vengono avvisati quando cambia o viene annullato'],
      ['Share a calendar with a person by email, to see it or also to change its events (⋮ → Share with people); the calendars shared with you are under “Shared with me”, also on your phone through CalDAV', 'Condividi un calendario con una persona via email, per vederlo o anche per cambiarne gli eventi (⋮ → Condividi con persone); i calendari condivisi con te sono in «Condivisi con me», anche sul telefono tramite CalDAV'],
      ['The guests a phone or computer adds to an event through CalDAV get the invitation too', 'Anche gli invitati che un telefono o un computer aggiunge a un evento tramite CalDAV ricevono l’invito'],
    ],
  },
  {
    v: '1.4.0', date: '2026-12-04', items: [
      ['Your calendars sync both ways with your phone, your computer and Thunderbird (CalDAV): Settings → Phone and other apps, with a password for each device', 'I tuoi calendari si sincronizzano nei due sensi con il telefono, il computer e Thunderbird (CalDAV): Impostazioni → Telefono e altre app, con una password per ogni dispositivo'],
      ['“Sync with other calendars” has a third tab, Phone and computer', '«Sincronizza con altri calendari» ha una terza scheda, Telefono e computer'],
    ],
  },
  {
    v: '1.3.5', date: '2026-12-02', items: [
      ['The times of an event say their time zone (CET, GMT-5…), the one chosen under them; by default your own', 'Gli orari di un evento indicano il loro fuso orario (CET, GMT-5…), quello scelto sotto; di base il tuo'],
    ],
  },
  {
    v: '1.3.4', date: '2026-11-28', items: [
      ['“More” and the other action sheets are now the action sheet of SavComponents: drag its handle down to close it, the place shown marked with a tick', '«Altro» e gli altri fogli di azioni sono ora il foglio di azioni di SavComponents: trascina la maniglia in giù per chiuderlo, la sezione mostrata segnata con una spunta'],
    ],
  },
  {
    v: '1.3.3', date: '2026-11-28', items: [
      ['Fixed: the sheets that rise from the bottom on phones (menus, action sheets) reach the edges of the screen, without a strip along the sides', 'Corretto: i fogli che salgono dal basso sui telefoni (menu, fogli di azioni) arrivano ai bordi dello schermo, senza una striscia ai lati'],
    ],
  },
  {
    v: '1.3.2', date: '2026-11-28', items: [
      ['On phones and tablets the views (day, week, month, agenda) are in the bar at the bottom, as in every app of SavOffice', 'Su telefoni e tablet le viste (giorno, settimana, mese, agenda) sono nella barra in basso, come in ogni app di SavOffice'],
    ],
  },
  {
    v: '1.3.1', date: '2026-11-28', items: [
      ['Keyboard shortcuts: a letter is never a shortcut by itself any more, only with ⌥⇧ (Alt+Shift), so typing or a key pressed by mistake does nothing; the arrows, / and ? work as before', 'Scorciatoie da tastiera: una lettera da sola non è più mai una scorciatoia, solo con ⌥⇧ (Alt+Shift), così scrivere o premere un tasto per sbaglio non fa nulla; frecce, / e ? funzionano come prima'],
      ['Customise the bars: the preview scrolls when the bar is long and shows “Title” instead of the name of the file; on phones and tablets the list scrolls with a finger (the handle moves the rows)', 'Personalizza le barre: l’anteprima scorre quando la barra è lunga e mostra «Titolo» invece del nome del file; su telefoni e tablet l’elenco scorre con il dito (la maniglia sposta le righe)'],
    ],
  },
  {
    v: '1.3.0', date: '2026-11-28', items: [
      ['A smarter search of actions (⌘J): besides the commands it finds every option of the page (the items of its menus, its switches, the choices of its lists, its tabs) and what the thing chosen can do, as its right click', 'Una ricerca delle azioni più intelligente (⌘J): oltre ai comandi trova ogni opzione della pagina (le voci dei suoi menu, gli interruttori, le scelte degli elenchi, le schede) e cosa si può fare con ciò che è selezionato, come col clic destro'],
      ['Right click: the app’s own menu everywhere instead of the browser’s, with the actions of what is under the pointer (the ⋮ of a card or a row), of links, of the text and of the fields; Shift + right click still opens the browser’s menu — on an event: open, edit, duplicate, move to the next day, delete; on phones and tablets a long press opens it, and it never takes the focus from the text you are writing', 'Clic destro: il menu dell’app ovunque al posto di quello del browser, con le azioni di ciò che è sotto il puntatore (il ⋮ di una scheda o di una riga), dei collegamenti, del testo e dei campi; Maiusc + clic destro apre ancora il menu del browser — su un evento: apri, modifica, duplica, sposta al giorno dopo, elimina; su telefoni e tablet si apre con una pressione prolungata, e non toglie mai il cursore dal testo che stai scrivendo'],
      ['Bars of your own (⋮ → Customise the bars): the title bar with the buttons you choose (today, back and forth, search, view, week days, new event), in your order and with the spaces you want, seeing a preview; it follows your account. The title bar now has its ⋮ menu', 'Barre tutte tue (⋮ → Personalizza le barre): la barra del titolo con i pulsanti che scegli (oggi, avanti e indietro, ricerca, vista, giorni della settimana, nuovo evento), nell’ordine e con gli spazi che vuoi, vedendone l’anteprima; segue il tuo account. La barra del titolo ora ha il suo menu ⋮'],
    ],
  },
  {
    v: '1.2.0', date: '2026-11-27', items: [
      ['The birthdays of your contacts of SavContacts in the calendar, with the age they turn (they can be hidden, as the other apps of SavOffice)', 'I compleanni dei tuoi contatti di SavContacts nel calendario, con gli anni che compiono (si possono nascondere, come le altre app di SavOffice)'],
    ],
  },
  {
    v: '1.1.0', date: '2026-11-26', items: [
      ['Your week: any first day, and the days shown by the week and month views, in one panel that stays open', 'La tua settimana: qualsiasi primo giorno e i giorni mostrati dalle viste settimana e mese, in un pannello che resta aperto'],
      ['.savcal files (the format of SavCalendar), .ics and .csv downloads', 'File .savcal (il formato di SavCalendar), download in .ics e .csv'],
      ['The planned newsletters of SavNewsletters in the calendar; the SavOffice button in every app', 'Le newsletter programmate di SavNewsletters nel calendario; il pulsante SavOffice in ogni app'],
      ['What’s new and the version in the footer, as in the other Sav apps; an Android app', 'Novità e versione nel piè di pagina, come nelle altre app Sav; un’app per Android'],
    ],
  },
  {
    v: '1.0.0', date: '2026-11-26', items: [
      ['First version: day, week, month and agenda, several calendars, repetitions and time zones', 'Prima versione: giorno, settimana, mese e agenda, più calendari, ripetizioni e fusi orari'],
      ['The same account and session as SavSchedules: dates chosen and places booked in the calendar, polls made from the calendar', 'Lo stesso account e la stessa sessione di SavSchedules: date scelte e posti prenotati nel calendario, sondaggi creati dal calendario'],
      ['A private link for Google, Outlook and Apple; subscriptions to .ics calendars and import of files', 'Un link privato per Google, Outlook e Apple; iscrizioni a calendari .ics e importazione di file'],
      ['Read-only events say why, and where they can be changed', 'Gli eventi in sola lettura dicono perché, e dove si possono modificare'],
    ],
  },
];
