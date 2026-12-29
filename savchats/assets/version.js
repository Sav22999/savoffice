/** The version of SavChats (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '1.22.4';

export const CHANGES = [
  {
    v: '1.22.4', date: '2026-12-29', items: [
      ['In the app for iPhone and iPad the chat stays above the keyboard, with the name at the top still and the last message in sight', 'Nell’app per iPhone e iPad la chat resta sopra la tastiera, con il nome in alto fermo e l’ultimo messaggio in vista'],
      ['In the app installed on a tablet opening a chat no longer opens the keyboard, and the bar has a back arrow', 'Nell’app installata sul tablet aprire una chat non apre più la tastiera, e la barra ha la freccia per tornare indietro'],
      ['In the installed app «back» closes the details of the chat and the emojis before leaving the chat', 'Nell’app installata «indietro» chiude i dettagli della chat e gli emoji prima di uscire dalla chat'],
    ],
  },
  {
    v: '1.22.3', date: '2026-12-29', items: [
      ['With the Vault open, the search of actions (⌘J or Ctrl+J) opens a chat by its name; there are also the trash and the change of your last message', 'Con il Vault aperto, la ricerca delle azioni (⌘J o Ctrl+J) apre una chat dal suo nome; ci sono anche il cestino e la modifica del tuo ultimo messaggio'],
      ['The search of actions (⌘J or Ctrl+J) finds each section of the settings, also by the names of what is in it, and opens also while you write in a field; the actions of a menu carry the name of what they act on', 'La ricerca delle azioni (⌘J o Ctrl+J) trova ogni sezione delle impostazioni, anche dai nomi di ciò che contiene, e si apre anche mentre scrivi in un campo; le azioni di un menu portano il nome di ciò su cui agiscono'],
    ],
  },
  {
    v: '1.22.2', date: '2026-12-28', items: [
      ['The page you see before signing in is new: in the installed app it is a few screens to swipe, with «Sign in» and «Start for free» always at hand; on the web it is a page with pictures made for your screen, phone, tablet or computer', 'La pagina che vedi prima di accedere è nuova: nell’app installata sono poche schermate da scorrere, con «Accedi» e «Inizia gratis» sempre a portata di mano; sul web è una pagina con immagini fatte per il tuo schermo, telefono, tablet o computer'],
    ],
  },
  {
    v: '1.22.1', date: '2026-12-28', items: [
      ['Without a connection the app opens after the first visit too: before, the page stayed empty until it had been opened twice with the network', 'Senza connessione l’app si apre già dopo la prima visita: prima la pagina restava vuota finché non era stata aperta due volte con la rete'],
    ],
  },
  {
    v: '1.22.0', date: '2026-12-28', items: [
      ['«Insert media» can search the pictures of the whole web with a key of your own of Brave Search: Settings › Account › Picture and video search. One key works in every app; the guide shows how to get it, step by step', '«Inserisci media» può cercare le immagini di tutto il web con una chiave tua di Brave Search: Impostazioni › Account › Ricerca di immagini e video. Una chiave vale in tutte le app; la guida spiega come averla, passo per passo'],
    ],
  },
  {
    v: '1.21.5', date: '2026-12-28', items: [
      ['On a phone «New» is a round button at the bottom right, easy to reach with the thumb and always there while you scroll; on tablets and computers it stays where it was', 'Sul telefono «Nuovo» è un pulsante tondo in basso a destra, comodo da raggiungere con il pollice e sempre visibile mentre scorri; su tablet e computer resta dov’era'],
      ['On a phone the pages no longer end with a footer: the language, what’s new, the privacy notice and the terms are in the menu of your picture, at the top right', 'Sul telefono le pagine non finiscono più con un piè di pagina: la lingua, le novità, la privacy e i termini sono nel menu della tua immagine, in alto a destra'],
    ],
  },
  {
    v: '1.21.4', date: '2026-12-21', items: [
      ['In English the stars are now called favourites: «Add to favourites», «Remove from favourites» and the «Favourites» list, as «Preferiti» in Italian', 'In inglese le stelle ora si chiamano favourites: «Add to favourites», «Remove from favourites» e l’elenco «Favourites», come «Preferiti» in italiano'],
    ],
  },
  {
    v: '1.21.3', date: '2026-12-21', items: [
      ['Details of a chat: the buttons Save in SavContacts and Link a contact sit under their words, no longer over them', 'Dettagli di una chat: i pulsanti Salva in SavContacts e Collega un contatto stanno sotto le loro parole, non più sopra'],
    ],
  },
  {
    v: '1.21.2', date: '2026-12-21', items: [
      ['While SavChats loads you now see its shape in soft grey (the chats, the messages, the invitations) instead of a spinner', 'Mentre SavChats si carica ora vedi la sua forma in grigio chiaro (le chat, i messaggi, gli inviti) al posto della rotellina'],
    ],
  },
  {
    v: '1.21.1', date: '2026-12-21', items: [
      ['Terms and privacy: the account is the SavOffice account, the same in every app; the common Terms of use and Privacy notice of SavOffice apply too, always together with these; reporting a chat, franking and invitation links described', 'Termini e privacy: l’account è l’account di SavOffice, lo stesso in tutte le app; valgono anche i Termini d’uso e l’Informativa privacy comuni di SavOffice, sempre insieme a questi; descritte la segnalazione di una chat, il franking e i link di invito'],
    ],
  },
  {
    v: '1.21.0', date: '2026-12-21', items: [
      ['Report a person or a group (a message’s menu, the info of a chat, the contact): you tick the messages the administrators will read, opened in your browser; nothing else of the chat is sent, and you can block the person at the same time', 'Segnala una persona o un gruppo (menu di un messaggio, info della chat, contatto): spunti i messaggi che gli amministratori leggeranno, aperti nel tuo browser; nient’altro della chat viene inviato, e puoi bloccare la persona nello stesso momento'],
      ['Message franking: every message now carries a proof that only its receiver keeps, so a reported message can be shown to the administrators as exactly what its sender sent, while the server still reads nothing; messages sent before this version are marked not verifiable', 'Message franking: ogni messaggio ora porta una prova che solo chi lo riceve conserva, così un messaggio segnalato può essere mostrato agli amministratori come esattamente ciò che il mittente ha inviato, mentre il server continua a non leggere nulla; i messaggi inviati prima di questa versione sono segnati come non verificabili'],
      ['Invitation links (My ID): a link that starts a chat with you for 1, 7 or 30 days, for one person, ten or anybody, taken back at any moment; it carries the hash of your key, checked by who opens it', 'Link di invito (Il mio ID): un link che avvia una chat con te per 1, 7 o 30 giorni, per una persona, dieci o chiunque, revocabile in ogni momento; porta l’hash della tua chiave, controllato da chi lo apre'],
    ],
  },
  {
    v: '1.20.4', date: '2026-12-20', items: [
      ['Emoji panel: the recent emojis of one person or hand follow the skin tone chosen even when they were kept with another tone', 'Pannello emoji: le emoji recenti di una persona o di una mano seguono il tono della pelle scelto anche se erano salvate con un altro tono'],
    ],
  },
  {
    v: '1.20.3', date: '2026-12-20', items: [
      ['Reactions: 👍 and 🙏 follow the skin tone chosen in the emoji panel', 'Reazioni: 👍 e 🙏 seguono il tono della pelle scelto nel pannello emoji'],
    ],
  },
  {
    v: '1.20.2', date: '2026-12-20', items: [
      ['Emoji panel: the emojis of people show again instead of «{{skin_tone}}», and a choice of six skin tones at the top', 'Pannello emoji: le emoji delle persone si vedono di nuovo al posto di «{{skin_tone}}», e in alto una scelta tra sei toni della pelle'],
    ],
  },
  {
    v: '1.20.1', date: '2026-12-20', items: [
      ['Settings › Chats › Items of the + menu: a switch on each item hides it from the menu (with all hidden, the + goes away); Reset shows them all again', 'Impostazioni › Chat › Voci del menu +: un interruttore su ogni voce la nasconde dal menu (nascoste tutte, il + sparisce); Ripristina le mostra di nuovo tutte'],
    ],
  },
  {
    v: '1.20.0', date: '2026-12-20', items: [
      ['Settings › Chats › Order of the + menu: drag the items into the order you like (or move them with the keyboard); Reset puts the first order back', 'Impostazioni › Chat › Ordine del menu +: trascina le voci nell’ordine che preferisci (o spostale con la tastiera); Ripristina rimette l’ordine iniziale'],
    ],
  },
  {
    v: '1.19.1', date: '2026-12-20', items: [
      ['The + menu always has Voice message and Video message: the button next to the box is only a shortcut', 'Il menu + ha sempre Messaggio vocale e Messaggio video: il pulsante accanto alla casella è solo una scorciatoia'],
    ],
  },
  {
    v: '1.19.0', date: '2026-12-20', items: [
      ['Settings › Chats › Button next to the box: a voice message, a video message or none in the place of Send while nothing is written; the voice message is in the + menu when it is not there', 'Impostazioni › Chat › Pulsante accanto alla casella: un messaggio vocale, un messaggio video o niente al posto di Invia quando non hai scritto niente; il vocale è nel menu + quando non è lì'],
    ],
  },
  {
    v: '1.18.0', date: '2026-12-20', items: [
      ['SavContacts: link somebody of SavChats to a contact you already have (or save a new one), and they show with its name and picture; Unlink takes it away. A setting turns it off', 'SavContacts: collega qualcuno di SavChats a un contatto che hai già (o salvane uno nuovo) e compare con il suo nome e la sua foto; Scollega lo toglie. Un’impostazione lo spegne'],
      ['«Write in SavChats» of SavContacts opens the chat straight away when the person is already among your contacts', '«Scrivi in SavChats» di SavContacts apre subito la chat se la persona è già tra i tuoi contatti'],
      ['Contact in the + menu: a contact of SavContacts as a card in one step', 'Contatto nel menu +: un contatto di SavContacts come scheda in un passo'],
      ['When another app of SavOffice does not answer, the message says why; the invitations list no longer shows «null»', 'Quando un’altra app di SavOffice non risponde, il messaggio dice perché; l’elenco degli inviti non mostra più «null»'],
    ],
  },
  {
    v: '1.17.0', date: '2026-12-20', items: [
      ['Photos and files: the video messages in a section of their own (round, with their length), and the links written in the chat, with the title and the icon of the site when there is a preview', 'Foto e file: i messaggi video in una sezione a parte (rotondi, con la durata) e i link scritti nella chat, con il titolo e l’icona del sito quando c’è l’anteprima'],
    ],
  },
  {
    v: '1.16.5', date: '2026-12-20', items: [
      ['SavChats open in two places: messages deleted for you, chats emptied or deleted for good and contacts removed go at once from the other one too', 'SavChats aperto in due posti: i messaggi eliminati per te, le chat svuotate o eliminate per sempre e i contatti tolti spariscono subito anche dall’altro'],
    ],
  },
  {
    v: '1.16.4', date: '2026-12-20', items: [
      ['SavChats open in two places: reactions, edits, ticks, changes to chats and contacts and the settings show at once in the other one too', 'SavChats aperto in due posti: reazioni, modifiche, spunte, cambi a chat e contatti e le impostazioni compaiono subito anche nell’altro'],
    ],
  },
  {
    v: '1.16.3', date: '2026-12-20', items: [
      ['SavChats open in two places (two tabs, the phone and the computer): each one shows at once the messages the other received or sent, and the unread go when you read on either', 'SavChats aperto in due posti (due schede, il telefono e il computer): ognuno mostra subito i messaggi ricevuti o inviati dall’altro, e i non letti spariscono quando leggi su uno dei due'],
    ],
  },
  {
    v: '1.16.2', date: '2026-12-20', items: [
      ['More detailed maps: the map of OpenStreetMap shows again instead of «Access blocked»', 'Mappe più dettagliate: la mappa di OpenStreetMap si vede di nuovo al posto di «Access blocked»'],
    ],
  },
  {
    v: '1.16.1', date: '2026-12-20', items: [
      ['Link previews: the picture of the page is shown large on top of the card, and the icon of the site is next to its name', 'Anteprima dei link: l’immagine della pagina è grande in cima alla scheda, e l’icona del sito è accanto al suo nome'],
    ],
  },
  {
    v: '1.16.0', date: '2026-12-20', items: [
      ['Settings › Messages › More detailed maps with OpenStreetMap (off at first, as in SavPhotos): the map of a position shows streets and places', 'Impostazioni › Messaggi › Mappe più dettagliate con OpenStreetMap (spento all’inizio, come in SavPhotos): la mappa di una posizione mostra strade e luoghi'],
    ],
  },
  {
    v: '1.15.0', date: '2026-12-20', items: [
      ['Settings › Messages › Open the map with: OpenStreetMap, the maps of the device (Apple Maps on Apple devices, the app chosen on Android), Google Maps or Apple Maps', 'Impostazioni › Messaggi › Apri la mappa con: OpenStreetMap, le mappe del dispositivo (Mappe di Apple sui dispositivi Apple, l’app scelta su Android), Google Maps o Apple Maps'],
    ],
  },
  {
    v: '1.14.0', date: '2026-12-20', items: [
      ['Link previews: a card under a message with the title, the description and the picture of its first link, made while you write (× to send without) and sent encrypted with it: who gets it does not open the site; Settings › Messages › Link previews', 'Anteprima dei link: una scheda sotto il messaggio con titolo, descrizione e immagine del primo link, preparata mentre scrivi (× per inviarlo senza) e inviata cifrata con il messaggio: chi lo riceve non apre il sito; Impostazioni › Messaggi › Anteprima dei link'],
    ],
  },
  {
    v: '1.13.0', date: '2026-12-20', items: [
      ['Settings › Messages › Always show the date: each message shows its day next to its time, today’s too (off at first)', 'Impostazioni › Messaggi › Mostra sempre la data: ogni messaggio mostra il giorno accanto all’ora, anche quelli di oggi (spento all’inizio)'],
      ['The reactions under the messages are bigger', 'Le reazioni sotto i messaggi sono più grandi'],
      ['Emojis: Twemoji is the first choice (who chose another font keeps it)', 'Emoji: Twemoji è la scelta iniziale (chi ha scelto un altro font lo tiene)'],
    ],
  },
  {
    v: '1.12.1', date: '2026-12-20', items: [
      ['Settings › Messages: the wheel or the finger over the example scroll the page again', 'Impostazioni › Messaggi: la rotella o il dito sopra l’esempio fanno di nuovo scorrere la pagina'],
    ],
  },
  {
    v: '1.12.0', date: '2026-12-20', items: [
      ['An emoji picker next to the box to write: by category, the ones used last on top, a search by name in English and Italian; it stays open to pick more than one', 'Un selettore di emoji accanto al riquadro per scrivere: per categorie, quelle usate di recente in cima, una ricerca per nome in italiano e in inglese; resta aperto per sceglierne più di una'],
      ['React with any emoji: the face with the + at the end of the reactions', 'Reagisci con qualsiasi emoji: la faccina con il + in fondo alle reazioni'],
      ['Settings › Look › Emojis: SavEmojis Color (the first choice), those of the system, Twemoji or Noto Color Emoji', 'Impostazioni › Aspetto › Emoji: SavEmojis Color (la scelta iniziale), quelle del sistema, Twemoji o Noto Color Emoji'],
    ],
  },
  {
    v: '1.11.1', date: '2026-12-20', items: [
      ['A chat opens at the first message not read yet, or all the way down when everything was read', 'Una chat si apre al primo messaggio non letto, oppure fino in fondo se hai già letto tutto'],
      ['At the bottom, it stays there while a photo, a video or a card takes its height; a new message no longer moves the view of who reads higher up', 'In fondo ci resta mentre una foto, un video o una scheda prendono la loro altezza; un nuovo messaggio non sposta più la vista di chi legge più in alto'],
    ],
  },
  {
    v: '1.11.0', date: '2026-12-20', items: [
      ['Press the ticks of a message of yours: what they mean, and where the message is on a line of time (Sent, Delivered, Read, Listened / Watched, Spoiler opened), each with its time; in a group, how many of how many', 'Premi le spunte di un tuo messaggio: cosa significano, e a che punto è il messaggio su una linea del tempo (Inviato, Consegnato, Letto, Ascoltato / Visto, Spoiler aperto), ciascuno con la sua ora; in un gruppo, quanti su quanti'],
    ],
  },
  {
    v: '1.10.0', date: '2026-12-20', items: [
      ['Send a contact of SavContacts, an event of SavCalendar or an invitation of SavInvites as a card (From a SavOffice app)', 'Invia un contatto di SavContacts, un evento di SavCalendar o un invito di SavInvites come scheda (Da un’app di SavOffice)'],
      ['A card received: Add to contacts, Add to calendar, Open the invitation', 'Una scheda ricevuta: Aggiungi ai contatti, Aggiungi al calendario, Apri l’invito'],
      ['HEIC and TIFF photos from SavPhotos and SavDrive open again (the page did not allow their converter)', 'Le foto HEIC e TIFF da SavPhotos e SavDrive si aprono di nuovo (la pagina non permetteva il loro convertitore)'],
    ],
  },
  {
    v: '1.9.0', date: '2026-12-20', items: [
      ['Spoiler opened: when the others press a spoiler of yours (words or a photo), a small open eye shows by the time, and Message info says when; same rules as Read', 'Spoiler aperto: quando gli altri premono un tuo spoiler (parole o foto), accanto all’ora compare un piccolo occhio aperto, e le Info del messaggio dicono quando; stesse regole di Letto'],
    ],
  },
  {
    v: '1.8.3', date: '2026-12-20', items: [
      ['Bubbles «With a tail»: the tail of the icon of SavChats (a small wedge under the bubble, near its corner), only on the last bubble of a group', 'Fumetti «Con la coda»: la coda dell’icona di SavChats (un piccolo triangolo sotto il fumetto, vicino all’angolo), solo sull’ultimo fumetto di un gruppo'],
      ['The preview of Appearance groups the bubbles as a chat does', 'L’anteprima dell’Aspetto raggruppa i fumetti come una chat'],
      ['The notices inside the cards of Settings have room from the edges', 'Gli avvisi dentro le schede delle Impostazioni hanno spazio dai bordi'],
    ],
  },
  {
    v: '1.8.2', date: '2026-12-20', items: [
      ['From a SavOffice app › A copy: only the documents of that app (search, up to 10), each made into its file by the app itself; «Choose in SavDrive» takes files of SavDrive instead', 'Da un’app di SavOffice › Una copia: solo i documenti di quell’app (con ricerca, fino a 10), ognuno trasformato in file dall’app stessa; «Scegli in SavDrive» prende invece i file di SavDrive'],
      ['In the dark theme the colour chosen for the bubbles of the others becomes a dark shade of it, so the words stay readable', 'Nel tema scuro il colore scelto per i fumetti degli altri diventa una sua sfumatura scura, così le parole restano leggibili'],
    ],
  },
  {
    v: '1.8.1', date: '2026-12-20', items: [
      ['In the list of chats and in quotes, an icon of the app says what a message holds (voice message, photo, video, video message, audio, file, link, poll, position, spoiler), in place of an emoji; notifications say it in words', 'Nell’elenco delle chat e nelle citazioni, un’icona dell’app dice cosa contiene un messaggio (vocale, foto, video, messaggio video, audio, file, link, sondaggio, posizione, spoiler), al posto di un’emoji; le notifiche lo dicono a parole'],
      ['Several photos from SavPhotos: read one after the other; one that does not open no longer stops the others, and the message says how many did not', 'Più foto da SavPhotos: lette una dopo l’altra; una che non si apre non ferma più le altre, e l’avviso dice quante non si sono aperte'],
    ],
  },
  {
    v: '1.8.0', date: '2026-12-20', items: [
      ['What the others are doing, beside «is writing»: recording a voice message or a video message, choosing photos or videos, sending photos, a video, a voice message, an audio or a file', 'Cosa stanno facendo gli altri, oltre a «sta scrivendo»: registra un vocale o un messaggio video, sceglie foto o video, invia foto, un video, un vocale, un audio o un file'],
      ['Shown in the chat (with its icon before the dots) and in the list; same settings and group rules as «is writing»', 'Si vede nella chat (con la sua icona prima dei puntini) e nell’elenco; stesse impostazioni e regole dei gruppi di «sta scrivendo»'],
    ],
  },
  {
    v: '1.7.0', date: '2026-12-20', items: [
      ['Listened and Watched: a voice message, an audio, a video or a video message heard or watched (almost) to the end shows it on its ticks and in the message info; same rules as Read', 'Ascoltato e Visto: un vocale, un audio, un video o un messaggio video ascoltato o guardato (quasi) fino alla fine lo mostra sulle spunte e nelle info del messaggio; stesse regole di Letto'],
      ['Superscript and subscript (⌘/Ctrl+. and ⌘/Ctrl+,)', 'Apice e pedice (⌘/Ctrl+. e ⌘/Ctrl+,)'],
      ['The formats also in the right-click menu (a long press on phones) on the selected words, with their keys', 'I formati anche nel menu del tasto destro (tenendo premuto sul telefono) sulle parole selezionate, con i loro tasti'],
    ],
  },
  {
    v: '1.6.0', date: '2026-12-20', items: [
      ['The format of the words: bold, italic, underline, overline, strikethrough, spoiler, code (monospace), quotes and links with words', 'Il formato delle parole: grassetto, corsivo, sottolineato, linea sopra, barrato, spoiler, codice (monospazio), citazioni e link con parole'],
      ['A bar of formats over the box when words are selected, and keys (⌘/Ctrl+B, I, U, ⇧O, ⇧X, ⇧P, ⇧M, ⇧., K); pressed again, the format goes', 'Una barra di formati sopra il riquadro quando selezioni delle parole, e i tasti (⌘/Ctrl+B, I, U, ⇧O, ⇧X, ⇧P, ⇧M, ⇧., K); premuto di nuovo, il formato si toglie'],
      ['Spoiler text is a format (no longer in the + menu)', 'Il testo spoiler è un formato (non più nel menu +)'],
      ['In the list of chats, notifications and replies the words show without marks; spoilers stay covered', 'Nell’elenco delle chat, nelle notifiche e nelle risposte le parole compaiono senza segni; gli spoiler restano coperti'],
    ],
  },
  {
    v: '1.5.1', date: '2026-12-20', items: [
      ['Spoiler text is strongly blurred, so it shows at a glance that something is hidden', 'Il testo spoiler è molto sfocato, così si vede subito che qualcosa è nascosto'],
      ['Photos and videos from anywhere (the device, SavPhotos, SavDrive, dragged, pasted) go through «Send photos and videos», even a single one: «Hide as a spoiler» is chosen there', 'Foto e video da dove vuoi (il dispositivo, SavPhotos, SavDrive, trascinati, incollati) passano da «Invia foto e video», anche uno solo: «Nascondi come spoiler» si sceglie lì'],
    ],
  },
  {
    v: '1.5.0', date: '2026-12-20', items: [
      ['Video messages: + › Video message records the front camera in a circle, up to a minute, with or without sound; in the chat it plays in its circle', 'Messaggi video: + › Messaggio video registra la fotocamera frontale in un cerchio, fino a un minuto, con o senza audio; nella chat si guarda nel suo cerchio'],
      ['Spoiler text: ||words|| arrive covered and show when pressed (+ › Spoiler text puts the marks around the words selected); covered also in the list, notifications and replies', 'Testo spoiler: ||parole|| arrivano coperte e si mostrano premendole (+ › Testo spoiler mette i segni attorno alle parole selezionate); coperte anche nell’elenco, nelle notifiche e nelle risposte'],
      ['Spoiler photos and videos: blurred under a cover until pressed («Hide as a spoiler» when sending them)', 'Foto e video spoiler: sfocati sotto una copertura finché non li premi («Nascondi come spoiler» inviandoli)'],
      ['Settings is in the side menu and, on phones, in the bar at the bottom (also while in Settings)', 'Le Impostazioni sono nel menu laterale e, sul telefono, nella barra in basso (anche mentre sei nelle Impostazioni)'],
      ['Fixed: pointing at a chat of the list no longer leaves two strips of the card above and below it', 'Corretto: puntando una chat dell’elenco non restano più due strisce del riquadro sopra e sotto'],
    ],
  },
  {
    v: '1.4.0', date: '2026-12-20', items: [
      ['In a group, the people who are not your contacts show with the name they share (no longer only their ID), from the moment you join; it changes when they change it, and goes when they stop sharing it', 'In un gruppo, chi non è tra i tuoi contatti compare con il nome che condivide (non più solo con l’ID), da quando entri; cambia quando lo cambia, e sparisce se smette di condividerlo'],
    ],
  },
  {
    v: '1.3.0', date: '2026-12-20', items: [
      ['+ › From a SavOffice app: a copy of a file of any app (documents, spreadsheets, presentations, books, PDFs, diagrams, whiteboards, notes, scores, tasks, calendars, forms…), chosen in SavDrive', '+ › Da un’app di SavOffice: una copia di un file di qualsiasi app (documenti, fogli di calcolo, presentazioni, libri, PDF, diagrammi, lavagne, note, spartiti, attività, calendari, moduli…), scelta in SavDrive'],
      ['Or, for SavDocuments, SavSpreadsheets, SavPresentations and SavBooks, a link to take part: each person in the chat gets their own single-use link, to edit, comment or view the same document', 'Oppure, per SavDocuments, SavSpreadsheets, SavPresentations e SavBooks, un link per partecipare: ogni persona nella chat riceve il suo link monouso, per modificare, commentare o vedere lo stesso documento'],
      ['Group roles: the role names inside the lines of the chat are written in small letters', 'Ruoli dei gruppi: i nomi dei ruoli nelle righe della chat sono scritti in minuscolo'],
    ],
  },
  {
    v: '1.2.0', date: '2026-12-20', items: [
      ['Roles in groups: owner, admins, moderators and members, with a badge and an «i» that says what each can do', 'Ruoli nei gruppi: proprietario, amministratori, moderatori e membri, con un’etichetta e una «i» che dice cosa può fare ciascuno'],
      ['The owner makes admins and can hand the group over; when the owner leaves, the group goes to an admin, else a moderator, else another member', 'Il proprietario nomina gli amministratori e può cedere il gruppo; se esce, il gruppo passa a un amministratore, altrimenti a un moderatore, altrimenti a un altro membro'],
      ['Moderators delete and/or edit the others’ messages, as allowed; the chat says who did, and the versions before stay visible', 'I moderatori eliminano e/o modificano i messaggi degli altri, come gli è permesso; la chat dice chi l’ha fatto, e le versioni precedenti restano visibili'],
      ['The rules of a group change when every admin accepts (with fewer than two admins, half of the group)', 'Le regole di un gruppo cambiano quando le accettano tutti gli amministratori (con meno di due amministratori, metà del gruppo)'],
      ['Two more rules for groups: receipts and «is writing» for everybody, whatever their own settings', 'Due regole in più per i gruppi: conferme e «sta scrivendo» per tutti, qualunque siano le impostazioni di ciascuno'],
      ['A declined change of the rules can be proposed again by the same person after 24 hours; a different one at once', 'Una modifica delle regole rifiutata si può riproporre dalla stessa persona dopo 24 ore; una diversa subito'],
    ],
  },
  {
    v: '1.1.0', date: '2026-12-20', items: [
      ['Adding somebody keeps the chat in your list before the first message, and makes it appear for them too, with a line that says so', 'Aggiungere qualcuno tiene la chat nel tuo elenco prima del primo messaggio, e la fa comparire anche all’altra persona, con una riga che lo dice'],
      ['Share your name or not (Settings › Privacy): contacts see the name you share beside the one they give you', 'Condividi il tuo nome oppure no (Impostazioni › Privacy): i contatti vedono il nome che condividi accanto a quello che ti danno loro'],
      ['Your status for your contacts: online, busy or offline, or not available if you do not show it (then you do not see theirs either)', 'Il tuo stato per i contatti: online, occupato o offline, oppure non disponibile se non lo mostri (e allora non vedi nemmeno il loro)'],
      ['Ticks arrive almost at once while you are chatting; Read is two ticks in a coloured badge, not only a colour; Delivered and Read go both ways', 'Le spunte arrivano quasi subito mentre chatti; Letto sono due spunte in un bollino colorato, non solo un colore; Consegnato e Letto valgono nei due sensi'],
      ['What the ticks, the three dots of a contact and the statuses mean, by an «i» where they are shown', 'Cosa significano le spunte, i tre pallini di un contatto e gli stati, con una «i» dove compaiono'],
      ['Rules of the chat: deleting for everyone (within 10 minutes) and editing (within 30 minutes) can be turned off when the chat is made; later changes are proposals everybody must accept', 'Regole della chat: eliminare per tutti (entro 10 minuti) e modificare (entro 30 minuti) si possono spegnere creando la chat; le modifiche successive sono proposte che tutti devono accettare'],
      ['The previous versions of an edited message can always be seen: press «edited»', 'Le versioni precedenti di un messaggio modificato si vedono sempre: premi «modificato»'],
      ['New messages come in with a short animation, and the chat no longer redraws what did not change (a video playing goes on); «Unread messages» goes by itself', 'I nuovi messaggi entrano con una breve animazione, e la chat non ridisegna più ciò che non è cambiato (un video in riproduzione continua); «Messaggi non letti» sparisce da sola'],
      ['Polls in chats between two people too, and photos and videos from SavPhotos in the + menu', 'Sondaggi anche nelle chat a due, e foto e video da SavPhotos nel menu +'],
      ['The list of chats shows drafts and the status of each contact, and cuts long lines with «…»', 'L’elenco delle chat mostra le bozze e lo stato di ogni contatto, e taglia le righe lunghe con «…»'],
    ],
  },
  {
    v: '1.0.1', date: '2026-12-19', items: [
      ['Among the members of a group your picture shows your initials, no longer the Y of “You”', 'Tra i membri di un gruppo la tua immagine mostra le tue iniziali, non più la T di «Tu»'],
    ],
  },
  {
    v: '1.0.0', date: '2026-12-19', items: [
      ['SavChats is stable: no longer in testing', 'SavChats è stabile: non è più in prova'],
    ],
  },
  {
    v: '0.1.16', date: '2026-12-19', items: [
      ['Footer above the phone bar; dates in British English; no focus ring when a window opens by click, one close button on phone menus', 'Piè di pagina sopra la barra del telefono; date inglesi in formato britannico; nessun riquadro di focus quando una finestra si apre con un clic, un solo pulsante di chiusura nei menu del telefono'],
    ],
  },
  {
    v: '0.1.15', date: '2026-12-19', items: [
      ['Trash: a chat or a contact moved to the trash can be brought back with Undo or Restore and is deleted for good after 30 days, and a new message brings a chat back. The side panels are now called Details, Members, Media, Find and Look; no more Back to the home buttons', 'Cestino: una chat o un contatto spostati nel cestino si recuperano con Annulla o Ripristina e vengono eliminati per sempre dopo 30 giorni, e un nuovo messaggio riporta indietro una chat. I pannelli laterali ora si chiamano Dettagli, Membri, Media, Trova e Aspetto; niente più pulsanti per tornare alla home'],
    ],
  },
  {
    v: '0.1.14', date: '2026-12-19', items: [
      ['Your position, as it is now: «Position» in the menu of +, found by the device, shown before sending with the nearest large town, the coordinates and how precise; a name for the place if you like. It goes once (it does not follow where you go), encrypted as every message', 'La tua posizione, quella di adesso: «Posizione» nel menu di +, trovata dal dispositivo, mostrata prima di inviarla con la città grande più vicina, le coordinate e la precisione; un nome del luogo se vuoi. Parte una volta (non segue i tuoi spostamenti), cifrata come ogni messaggio'],
      ['A position shows on a small map drawn in the app, without services on the internet; «Open the map» opens OpenStreetMap there, «Copy» copies the coordinates', 'Una posizione si vede su una piccola mappa disegnata nell’app, senza servizi su internet; «Apri la mappa» apre OpenStreetMap in quel punto, «Copia» copia le coordinate'],
    ],
  },
  {
    v: '0.1.13', date: '2026-12-19', items: [
      ['The home, menus and first page match the rest of SavOffice: Open and Open in a new tab on chats and contacts, Open a file, Lock in the account menu, the trash icon for Delete, and the chat of the first page now plays', 'La home, i menu e la prima pagina sono come nel resto di SavOffice: Apri e Apri in una nuova scheda su chat e contatti, Apri un file, Blocca nel menu dell\'account, l\'icona del cestino per Elimina, e la chat della prima pagina ora si anima'],
    ],
  },
  {
    v: '0.1.12', date: '2026-12-19', items: [
      ['The button of the list of chats is lit while the list is open, as in the other apps', 'Il pulsante dell’elenco delle chat è acceso mentre l’elenco è aperto, come nelle altre app'],
    ],
  },
  {
    v: '0.1.11', date: '2026-12-19', items: [
      ['Polls in groups: «Poll» in the menu of +, a question with 2 to 12 answers, one or more to choose; encrypted as every message', 'Sondaggi nei gruppi: «Sondaggio» nel menu di +, una domanda con da 2 a 12 risposte, una o più da scegliere; cifrati come ogni messaggio'],
      ['A vote is pressed in the bubble (pressed again, taken back): each answer shows how many chose it with a bar, and «See who» tells who voted what', 'Si vota premendo nella bolla (premendo di nuovo si ritira il voto): ogni risposta mostra quanti l’hanno scelta con una barra, e «Vedi chi» dice chi ha votato cosa'],
      ['Who made a poll may close it from the menu of the message: nobody votes any more, the results stay', 'Chi ha fatto un sondaggio può chiuderlo dal menu del messaggio: nessuno vota più, i risultati restano'],
    ],
  },
  {
    v: '0.1.10', date: '2026-12-19', items: [
      ['Several photos and videos together: chosen, pasted or dropped at once, they go in one message (up to 20; more in more messages), after a window where you take some away, add others and write a caption', 'Più foto e video insieme: scelti, incollati o trascinati in una volta, partono in un solo messaggio (fino a 20; di più in più messaggi), dopo una finestra dove ne togli qualcuno, ne aggiungi altri e scrivi una didascalia'],
      ['An album shows as a grid in the chat (the fourth photo says how many more); the viewer goes from one to the next with the arrows, ← → or a swipe, and plays the videos too', 'Un album si vede come una griglia nella chat (la quarta foto dice quante altre ce ne sono); il visore passa dall’una all’altra con le frecce, ← → o scorrendo, e riproduce anche i video'],
      ['«Download all» and «Save all in SavDrive» in the menu of an album; every photo of an album in «Photos and files»', '«Scarica tutti» e «Salva tutti in SavDrive» nel menu di un album; ogni foto di un album in «Foto e file»'],
    ],
  },
  {
    v: '0.1.9', date: '2026-12-19', items: [
      ['Voice messages: the microphone beside the box (while nothing is written) records; delete it, listen to it first or send it at once. Encrypted end to end as every file, at most 15 minutes', 'Messaggi vocali: il microfono accanto al riquadro (quando non hai scritto niente) registra; eliminalo, ascoltalo prima o invialo subito. Cifrati end to end come ogni file, fino a 15 minuti'],
      ['A voice message plays in the chat with its bars filling as it goes: a click on the bars goes to that point, and the speed is 1×, 1.5× or 2×', 'Un messaggio vocale si ascolta nella chat con le sue barre che si riempiono: un clic sulle barre va a quel punto, e la velocità è 1×, 1,5× o 2×'],
      ['«is recording a voice message…» shown as «is writing…» (with the same setting), and the voice messages in a section of their own in «Photos and files»', '«sta registrando un vocale…» si vede come «sta scrivendo…» (con la stessa impostazione), e i messaggi vocali hanno una sezione loro in «Foto e file»'],
    ],
  },
  {
    v: '0.1.8', date: '2026-12-19', items: [
      ['A video sent has its preview (a frame near its start, encrypted in the message as the preview of a photo): in «Photos and files» and in the player before it starts', 'Un video inviato ha la sua anteprima (un fotogramma vicino all’inizio, cifrato nel messaggio come l’anteprima di una foto): in «Foto e file» e nel lettore prima che parta'],
      ['Fixed: in the Info panel «Disappearing messages» has its choice under the words, no longer squeezed beside them; a video sent before has its icon and its name in «Photos and files»', 'Corretto: nel pannello Info «Messaggi a scomparsa» ha la scelta sotto le parole, non più schiacciata accanto; un video inviato prima ha la sua icona e il suo nome in «Foto e file»'],
    ],
  },
  {
    v: '0.1.7', date: '2026-12-19', items: [
      ['Your own messages no longer leave an empty space under each bubble; in English, dates and times are written the British way (24 hours, 17 December)', 'I tuoi messaggi non lasciano più uno spazio vuoto sotto ogni fumetto; in inglese date e ore sono scritte all’inglese britannico (24 ore, 17 December)'],
    ],
  },
  {
    v: '0.1.6', date: '2026-12-19', items: [
      ['The label of the presentation page says In prova in Italian too', 'L’etichetta della pagina di presentazione dice In prova anche in italiano'],
    ],
  },
  {
    v: '0.1.5', date: '2026-12-19', items: [
      ['The help of «Say when you read» says what it does: when it is off, the others no longer see when you have read; the camera messages point to typing the ID', 'L’aiuto di «Fai sapere quando leggi» dice cosa fa: se è disattivato, gli altri non vedono più quando hai letto; i messaggi della fotocamera rimandano a scrivere l’ID'],
    ],
  },
  {
    v: '0.1.4', date: '2026-12-19', items: [
      ['Right click (or long press) on a chat or a message opens the menu of SavOffice where you click, with the same entries; the menu of a message opens once with a long press', 'Clic destro (o pressione lunga) su una chat o un messaggio apre il menu di SavOffice dove fai clic, con le stesse voci; con la pressione lunga il menu di un messaggio si apre una volta sola'],
      ['⌘J / Ctrl+J: New chat, New group, Add a contact, Invite by email, Search the chats, Lock or unlock the Vault; in a chat open, its actions (Info, Members, Photos and files, Search in this chat, Look, Attach, Pin, Mute, Archive, Export, Clear, Delete)', '⌘J / Ctrl+J: Nuova chat, Nuovo gruppo, Aggiungi un contatto, Invita per email, Cerca nelle chat, Blocca o sblocca il Vault; in una chat aperta, le sue azioni (Info, Membri, Foto e file, Cerca in questa chat, Aspetto, Allega, Fissa, Silenzia, Archivia, Esporta, Svuota, Elimina)'],
      ['⌘F / Ctrl+F: in a chat open it searches its messages; elsewhere it goes to the search of the chats', '⌘F / Ctrl+F: in una chat aperta cerca nei suoi messaggi; altrove porta alla ricerca delle chat'],
    ],
  },
  {
    v: '0.1.3', date: '2026-12-19', items: [
      ['The icon has a lighter upper half, so the two pieces of the S stand apart as in the other apps; the links of the privacy notice and the terms in dark mode are blue as the app, not pink', 'L’icona ha la metà alta più chiara, così i due pezzi della S si distinguono come nelle altre app; i link dell’informativa e dei termini in modalità scura sono blu come l’app, non rosa'],
    ],
  },
  {
    v: '0.1.2', date: '2026-12-19', items: [
      ['The screens follow the other apps of SavOffice: the home with the side menu and the list as the page, a contact in a window as in SavContacts, and a chat open as a document in SavDocuments, with the chats in a panel on the left that can be closed and the panels on the right: Info, Members, Photos and files, Search, Look', 'Le schermate seguono le altre app di SavOffice: la home con il menu laterale e l’elenco come pagina, un contatto in una finestra come in SavContacts, e una chat aperta come un documento in SavDocuments, con le chat in un pannello a sinistra che si può chiudere e i pannelli a destra: Info, Membri, Foto e file, Cerca, Aspetto'],
      ['New: the photos and files of a chat in one place, and the search of words in its messages', 'Novità: le foto e i file di una chat in un unico posto, e la ricerca di parole nei suoi messaggi'],
    ],
  },
  {
    v: '0.1.1', date: '2026-12-19', items: [
      ['«Send in SavChats» in the other apps: files of SavDrive and SavPhotos (up to 30 together), the PDF open in SavPdfs and the document open in any editor (⌘J) open here, where you choose the chat', '«Invia in SavChats» nelle altre app: i file di SavDrive e SavPhotos (fino a 30 insieme), il PDF aperto in SavPdfs e il documento aperto in qualsiasi editor (⌘J) si aprono qui, dove scegli la chat'],
      ['With SavContacts: a contact with their SavChats ID written in SavContacts is added at once from «Invite a contact», and a contact of SavChats can be saved in SavContacts (name and ID: SavContacts is not in the Vault)', 'Con SavContacts: un contatto con il suo ID SavChats scritto in SavContacts si aggiunge subito da «Invita un contatto», e un contatto di SavChats si può salvare in SavContacts (nome e ID: SavContacts non è nel Vault)'],
      ['Fixed: the name of the fingerprint of the key in the profile and in each contact; what you did yourself in a group is said with its own words («You created the group…»)', 'Corretto: il nome dell’impronta della chiave nel profilo e in ogni contatto; ciò che hai fatto tu in un gruppo si dice con parole sue («Hai creato il gruppo…», non «Tu ha creato…»)'],
    ],
  },
  {
    v: '0.1.0', date: '2026-12-19', items: [
      ['SavChats, in testing: messages encrypted end to end without a phone number. Every account has a SavChats ID of eight characters; contacts are added by ID, link or QR code, and verified in person (three levels)', 'SavChats, in prova: messaggi cifrati end to end senza numero di telefono. Ogni account ha un ID SavChats di otto caratteri; i contatti si aggiungono da ID, link o codice QR, e si verificano di persona (tre livelli)'],
      ['Everything in the Vault of SavOffice: contacts, chats, messages, settings and the private key of the ID are encrypted in the browser, the same on every device', 'Tutto nel Vault di SavOffice: contatti, chat, messaggi, impostazioni e la chiave privata dell’ID sono cifrati nel browser, uguali su ogni dispositivo'],
      ['Chats and groups of up to 64 people, replies, reactions, editing, deleting for everyone, disappearing messages, photos, videos and files up to 100 MB', 'Chat e gruppi fino a 64 persone, risposte, reazioni, modifica, eliminazione per tutti, messaggi a scomparsa, foto, video e file fino a 100 MB'],
      ['As you like it: the ticks of sent, delivered to the device and read each on or off, the time (24 or 12 hours, seconds), colours, shape and size of the bubbles, backgrounds, also chat by chat, with a preview', 'Come preferisci: le spunte di inviato, consegnato al dispositivo e letto attivabili una per una, l’orario (24 o 12 ore, secondi), colori, forma e dimensione delle bolle, sfondi, anche chat per chat, con un’anteprima'],
      ['Privacy chosen by you: read receipts, “is writing…” and delivery receipts can be turned off', 'Privacy scelta da te: conferme di lettura, “sta scrivendo…” e conferme di consegna si possono disattivare'],
      ['With the other apps: files from SavDrive sent in a chat and files of a chat kept in SavDrive, opened in the app that reads them, converted with SavConverter or made smaller with SavCompresser; invitations by email to people of SavContacts with SavMail', 'Con le altre app: file di SavDrive inviati in una chat e file di una chat salvati in SavDrive, aperti nell’app che li legge, convertiti con SavConverter o ridotti con SavCompresser; inviti per email alle persone di SavContacts con SavMail'],
      ['.savcha files: a chat or the whole archive exported, encrypted with the Vault, and brought back on any device', 'File .savcha: una chat o tutto l’archivio esportati, cifrati con il Vault, e riportati su qualsiasi dispositivo'],
    ],
  },
];
