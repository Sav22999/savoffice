/** The version of SavScores (in the footer) and what changed in each one (the page #/changelog). Newest first. */
export const VERSION = '1.16.1';

export const CHANGES = [
  {
    v: '1.16.1', date: '2026-12-29', items: [
      ['On a touch screen, scrolling the score with a finger no longer writes or selects notes', 'Su uno schermo a tocco, scorrere lo spartito con il dito non scrive e non seleziona più note'],
      ['In the installed app a score opens as wide as the screen and two fingers enlarge it, without changing the size it has on your computer', 'Nell’app installata uno spartito si apre largo quanto lo schermo e due dita lo ingrandiscono, senza cambiare la dimensione che ha sul computer'],
      ['In the installed app Format has buttons to move a note by a semitone or an octave, and with the phone on its side the score has more room', 'Nell’app installata Formato ha i pulsanti per spostare una nota di un semitono o di un’ottava, e con il telefono in orizzontale lo spartito ha più spazio'],
      ['On phones and tablets the panels of the editor are as wide as the screen; in the panel Format the name of a note is always read in full', 'Su telefoni e tablet i pannelli dell’editor sono larghi quanto lo schermo; nel pannello Formato il nome di una nota si legge sempre per intero'],
      ['In the installed app the Catalogue is shorter to scroll, and on the page of a score the music comes before its details', 'Nell’app installata il Catalogo è più corto da scorrere, e nella pagina di uno spartito la musica viene prima dei dettagli'],
    ],
  },
  {
    v: '1.16.0', date: '2026-12-29', items: [
      ['Catalogue: «Block the author» on the page of a score or of a collection: you no longer see what they publish. The list is in Settings › Scores.', 'Catalogo: «Blocca l’autore» nella pagina di uno spartito o di una raccolta: non vedi più ciò che pubblica. L’elenco è in Impostazioni › Spartiti.'],
    ],
  },
  {
    v: '1.15.0', date: '2026-12-29', items: [
      ['What you change in the instruments while the score plays is heard at once, without a pause: turning one off or on, another instrument, its volume while you drag it, silence, transposition, the speed, the metronome and the chords', 'Quello che cambi negli strumenti mentre lo spartito suona si sente subito, senza pausa: disattivarne o riattivarne uno, un altro strumento, il suo volume mentre lo trascini, il silenzio, la trasposizione, la velocità, il metronomo e gli accordi'],
      ['In the search of actions there are also every note value, dynamic and symbol, each instrument to turn off or silence, the metronome and the kind of sound', 'Nella ricerca delle azioni ci sono anche ogni durata, dinamica e simbolo, ogni strumento da disattivare o silenziare, il metronomo e il tipo di suono'],
      ['The search of actions (⌘J or Ctrl+J) finds each section of the settings, also by the names of what is in it, and opens also while you write in a field; the actions of a menu carry the name of what they act on', 'La ricerca delle azioni (⌘J o Ctrl+J) trova ogni sezione delle impostazioni, anche dai nomi di ciò che contiene, e si apre anche mentre scrivi in un campo; le azioni di un menu portano il nome di ciò su cui agiscono'],
      ['In the window Share, the row of the single-use links no longer goes beyond the edge and «For whom (optional)» is read in full', 'Nella finestra Condividi la riga dei link usa e getta non esce più dal bordo e «Per chi (facoltativo)» si legge per intero'],
    ],
  },
  {
    v: '1.14.0', date: '2026-12-29', items: [
      ['Instruments can be turned off for now, with the eye on their card in the Instruments panel: an instrument that is off is not on the page, in the playback or in the print, and its notes are kept until you turn it on again', 'Gli strumenti si possono disattivare per un po’, con l’occhio nella loro scheda nel pannello Strumenti: uno strumento disattivato non è nella pagina, nell’ascolto e nella stampa, e le sue note restano finché non lo riattivi'],
    ],
  },
  {
    v: '1.13.0', date: '2026-12-29', items: [
      ['A new measure right after the selected one (M) or right before it (Shift+M): also with the buttons «Before» and «After» under the pages, in the title bar, in the Format panel, in ⋮ and in the menu of the right click', 'Una nuova battuta subito dopo quella selezionata (M) o subito prima (Maiusc+M): anche con i pulsanti «Prima» e «Dopo» sotto le pagine, nella barra del titolo, nel pannello Formato, in ⋮ e nel menu del tasto destro'],
      ['A measure inserted before the first one keeps the time signature, the key and the tempo at the beginning of the score', 'Una battuta inserita prima della prima lascia tempo, tonalità e andamento all’inizio dello spartito'],
    ],
  },
  {
    v: '1.12.6', date: '2026-12-29', items: [
      ['In the Format panel the buttons «Instruments», «Page» and «Transpose» are back inside it: some of them were beyond its right edge', 'Nel pannello Formato i pulsanti «Strumenti», «Pagina» e «Trasporta» sono di nuovo al loro posto: alcuni finivano oltre il bordo destro'],
    ],
  },
  {
    v: '1.12.5', date: '2026-12-28', items: [
      ['The page you see before signing in is new: in the installed app it is a few screens to swipe, with «Sign in» and «Start for free» always at hand; on the web it is a page with pictures made for your screen, phone, tablet or computer', 'La pagina che vedi prima di accedere è nuova: nell’app installata sono poche schermate da scorrere, con «Accedi» e «Inizia gratis» sempre a portata di mano; sul web è una pagina con immagini fatte per il tuo schermo, telefono, tablet o computer'],
    ],
  },
  {
    v: '1.12.4', date: '2026-12-28', items: [
      ['On a phone the names in the bar at the bottom are no longer cut', 'Sul telefono i nomi nella barra in basso non sono più tagliati'],
      ['On a phone, in the grid, a long name takes two lines instead of being cut after a few letters', 'Sul telefono, nella griglia, un nome lungo sta su due righe invece di essere tagliato dopo poche lettere'],
    ],
  },
  {
    v: '1.12.3', date: '2026-12-28', items: [
      ['Settings › Account › Picture and video search: a key of your own of Brave Search or YouTube, to search the whole web from «Insert media» in the apps that take pictures and videos', 'Impostazioni › Account › Ricerca di immagini e video: una chiave tua di Brave Search o YouTube, per cercare in tutto il web da «Inserisci media» nelle app che accettano immagini e video'],
    ],
  },
  {
    v: '1.12.2', date: '2026-12-28', items: [
      ['On a phone «New» is a round button at the bottom right, easy to reach with the thumb and always there while you scroll; on tablets and computers it stays where it was', 'Sul telefono «Nuovo» è un pulsante tondo in basso a destra, comodo da raggiungere con il pollice e sempre visibile mentre scorri; su tablet e computer resta dov’era'],
      ['On a phone the pages no longer end with a footer: the language, what’s new, the privacy notice and the terms are in the menu of your picture, at the top right', 'Sul telefono le pagine non finiscono più con un piè di pagina: la lingua, le novità, la privacy e i termini sono nel menu della tua immagine, in alto a destra'],
    ],
  },
  {
    v: '1.12.1', date: '2026-12-27', items: [
      ['A note selected with the mouse or a finger sounds, as with the arrow keys (Sound while writing turns it off)', 'Una nota selezionata con il mouse o con il dito suona, come con le frecce (Suono mentre scrivi lo disattiva)'],
    ],
  },
  {
    v: '1.12.0', date: '2026-12-27', items: [
      ['The instruments sound real: Play uses notes recorded on a concert piano, a violin, a cello, winds, brass, guitars, an organ, a drum set…, in a small room, each part in its place from left to right. The notes of an instrument are downloaded the first time it plays, then they stay on the device', 'Gli strumenti suonano veri: Riproduci usa note registrate su un pianoforte da concerto, un violino, un violoncello, fiati, ottoni, chitarre, un organo, una batteria…, in una piccola sala, ogni parte al suo posto da sinistra a destra. Le note di uno strumento si scaricano la prima volta che suona, poi restano sul dispositivo'],
      ['The menu ▾ next to Play, the Sound panel and Settings › Scores: Sound of the instruments, Recorded or Digital. The digital sound is new too, computed from the timbre of the real instruments, with nothing to download', 'Menu ▾ accanto a Riproduci, pannello Suono e Impostazioni › Spartiti: Suono degli strumenti, Registrato o Digitale. Anche il suono digitale è nuovo, calcolato dal timbro degli strumenti veri, senza niente da scaricare'],
      ['Soft notes are darker and not only quieter, and Stop no longer clicks', 'Le note piano sono più scure e non solo meno forti, e Ferma non fa più un clic'],
    ],
  },
  {
    v: '1.11.3', date: '2026-12-27', items: [
      ['On phones the title bar of a score fits the screen again: the ⋮ menu was partly or wholly out of it. On a small phone Comments is in the bar at the bottom and Share in ⋮', 'Sui telefoni la barra del titolo di uno spartito sta di nuovo nello schermo: il menu ⋮ ne usciva in parte o del tutto. Su un telefono piccolo Commenti è nella barra in basso e Condividi in ⋮'],
    ],
  },
  {
    v: '1.11.2', date: '2026-12-21', items: [
      ['The button of the email about a new comment opens the comments on the measure it is about', 'Il pulsante dell’email di un nuovo commento apre i commenti su la battuta di cui si parla'],
      ['A part whose threads are all resolved shows them, instead of «No comments here»', 'Una parte con solo discussioni risolte le mostra, invece di «Nessun commento qui»'],
    ],
  },
  {
    v: '1.11.1', date: '2026-12-21', items: [
      ['Comments: a new comment from somebody else no longer takes away the box you are writing in, and a comment is edited in a window with all its text (up to 2000 characters)', 'Commenti: un nuovo commento di un’altra persona non toglie più il riquadro in cui stai scrivendo, e un commento si modifica in una finestra con tutto il suo testo (fino a 2000 caratteri)'],
    ],
  },
  {
    v: '1.11.0', date: '2026-12-21', items: [
      ['Comments: on a measure or on the whole score, with replies; resolve, edit and delete them. A yellow mark shows the measures with open comments, and new ones arrive by themselves', 'Commenti: su una battuta o su tutto lo spartito, con le risposte; si risolvono, si modificano e si eliminano. Un segno giallo indica le battute con commenti aperti, e i nuovi arrivano da soli'],
      ['Share › People has the Comment permission too: look at the score and comment on it, without changing it', 'Condividi › Persone ha anche il permesso Commento: guardare lo spartito e commentarlo, senza modificarlo'],
      ['The people with Read only now open the score in the editor without the tools, where they also read the comments', 'Le persone con Sola lettura ora aprono lo spartito nell’editor senza gli strumenti, dove leggono anche i commenti'],
      ['An email for each new comment (it can be turned off in Settings)', 'Un’email per ogni nuovo commento (si può disattivare nelle Impostazioni)'],
    ],
  },
  {
    v: '1.10.1', date: '2026-12-21', items: [
      ['Who else is in the score shows once, also with the score open in two windows', 'Chi altro è nello spartito compare una volta sola, anche con lo spartito aperto in due finestre'],
    ],
  },
  {
    v: '1.10.0', date: '2026-12-21', items: [
      ['Write a score together: Share › People, with the email address and Write or Read only, as in the other apps of SavOffice (an email to the person, access on a schedule, writing until a time, single-use links)', 'Scrivi uno spartito insieme: Condividi › Persone, con l’indirizzo email e Scrittura o Sola lettura, come nelle altre app di SavOffice (un’email alla persona, accesso programmato, scrittura fino a un’ora, link usa e getta)'],
      ['The changes of the others arrive by themselves within a few seconds; their initials show in the title bar and the measure where each one is gets framed in their colour', 'Le modifiche degli altri arrivano da sole dopo pochi secondi; le loro iniziali compaiono nella barra del titolo e la battuta dove si trova ognuno è contornata del suo colore'],
      ['Shared with me in the home: the scores other people share with you; who has Read only opens the page of the score, to look at it, play it, download it and copy it', 'Condivisi con me nella pagina iniziale: gli spartiti che altre persone condividono con te; chi ha Sola lettura apre la pagina dello spartito, per guardarlo, ascoltarlo, scaricarlo e copiarlo'],
      ['Settings: the email when somebody shares a score with you can be turned off', 'Impostazioni: l’email quando qualcuno condivide uno spartito con te si può disattivare'],
    ],
  },
  {
    v: '1.9.1', date: '2026-12-21', items: [
      ['Shared, in the more sections of the home: the scores that anybody with the link can open', 'Condivisi, nelle altre sezioni della pagina iniziale: gli spartiti che chiunque abbia il link può aprire'],
    ],
  },
  {
    v: '1.9.0', date: '2026-12-21', items: [
      ['Share a score with a link: Share (in the title bar, in ⋮ and on the cards of the home) and «Anyone with the link». Who opens it looks at the score, plays it, downloads it and copies it into their scores, also without an account; only you change it, and back to «Only you» the link stops working', 'Condividi uno spartito con un link: Condividi (nella barra del titolo, in ⋮ e sulle schede della pagina iniziale) e «Chiunque abbia il link». Chi lo apre guarda lo spartito, lo ascolta, lo scarica e lo copia nei suoi spartiti, anche senza account; solo tu lo modifichi, e tornando a «Solo tu» il link smette di funzionare'],
      ['The link of a shared score has its own picture in messages and social networks (title, composer, the top of the first page); a private one says nothing of the score', 'Il link di uno spartito condiviso ha una sua immagine nei messaggi e nei social (titolo, compositore, l’inizio della prima pagina); uno privato non dice nulla dello spartito'],
      ['A shared score has a globe on its card; it can be reported, and the administrators can suspend its link', 'Uno spartito condiviso ha un globo sulla sua scheda; si può segnalare, e gli amministratori possono sospenderne il link'],
    ],
  },
  {
    v: '1.8.0', date: '2026-12-21', items: [
      ['Rest works like a duration: press it (it stays on) and click on the staff where each rest goes, with the rest shown under the mouse; 0 still writes one at once at the cursor, and Rest again or a letter goes back to notes. With nothing selected it turns on Note input with Rest on', 'Pausa funziona come una durata: premila (resta accesa) e fai clic sul pentagramma dove va ogni pausa, con la pausa che segue il mouse; 0 la scrive ancora subito al cursore, e di nuovo Pausa o una lettera tornano alle note. Senza nulla di selezionato accende Inserimento note con Pausa attiva'],
      ['A rest written in an empty measure, or in voice 2, stays as written instead of disappearing into the whole-measure rest, also when the score is opened again', 'Una pausa scritta in una battuta vuota, o nella voce 2, resta com’è scritta invece di sparire nella pausa di battuta intera, anche quando riapri lo spartito'],
      ['In 6/8, 9/8 and 12/8 the rests around what you write follow the beats (eighth, eighth, eighth, then a dotted quarter rest)', 'In 6/8, 9/8 e 12/8 le pause attorno a quello che scrivi seguono i movimenti (croma, croma, croma, poi una pausa di semiminima puntata)'],
      ['MusicXML: hidden rests are saved hidden and opened hidden, and the rests of a file are opened as the edition writes them', 'MusicXML: le pause nascoste si salvano e si aprono nascoste, e le pause di un file si aprono come le scrive l’edizione'],
    ],
  },
  {
    v: '1.7.1', date: '2026-12-21', items: [
      ['In English the stars are now called favourites: «Add to favourites», «Remove from favourites» and the «Favourites» list, as «Preferiti» in Italian', 'In inglese le stelle ora si chiamano favourites: «Add to favourites», «Remove from favourites» e l’elenco «Favourites», come «Preferiti» in italiano'],
    ],
  },
  {
    v: '1.7.0', date: '2026-12-21', items: [
      ['Links to the Catalogue have their own picture, like the one of the app: the title of the piece, the composer and the details, with the top of its first page (a score of an external source, a collection and the Catalogue too)', 'I link al Catalogo hanno un’immagine tutta loro, come quella dell’app: il titolo del brano, il compositore e i dettagli, con l’inizio della sua prima pagina (anche uno spartito di una fonte esterna, una raccolta e il Catalogo)'],
      ['The pieces of the SavScores library have the picture of their first page in the Catalogue, at once', 'I brani della libreria di SavScores hanno subito l’immagine della prima pagina nel Catalogo'],
    ],
  },
  {
    v: '1.6.4', date: '2026-12-21', items: [
      ['Note input is easier to see: its name is written on the button (on phones the pencil, outlined), the button is solid while it is on and a line runs under the bar of the notes; typing a note or playing the piano keyboard with it off and nothing selected says how to write, and so does the line at the bottom', 'Inserimento note si vede meglio: il nome è scritto sul pulsante (sui telefoni la matita, con il bordo), il pulsante è pieno quando è attivo e una linea corre sotto la barra delle note; scrivere una nota o suonare la tastiera quando è spento e non c’è niente di selezionato dice come scrivere, e lo dice anche la riga in basso'],
      ['The buttons of the bar at the top that phones do not show are hidden again also when the window becomes narrow', 'I pulsanti della barra in alto che i telefoni non mostrano si nascondono di nuovo anche quando la finestra diventa stretta'],
    ],
  },
  {
    v: '1.6.3', date: '2026-12-21', items: [
      ['In English, the template Lead sheet has a name that fits its card in the New score window', 'In inglese il modello Lead sheet ha un nome che sta nella sua scheda della finestra Nuovo spartito'],
    ],
  },
  {
    v: '1.6.2', date: '2026-12-21', items: [
      ['Rest, with nothing selected and note input off, says how to write a rest instead of doing nothing; a rest of each duration, from the whole rest to the 64th, can go in the bar of the notes (⋮ → Customise the bars)', 'Pausa, senza niente di selezionato e con l’inserimento note spento, dice come scrivere una pausa invece di non fare niente; una pausa per ogni durata, dalla semibreve alla semibiscroma, può andare nella barra delle note (⋮ → Personalizza le barre)'],
    ],
  },
  {
    v: '1.6.1', date: '2026-12-21', items: [
      ['Customise the bars (⋮ → Customise the bars, or a right click on a bar): choose the buttons of the bar of the notes and of the bar at the top and their order, as in the other apps of SavOffice; the bar of the notes can also hold the 64th note, double flat and sharp, octave up and down, staccato, tenuto, accent, marcato, fermata, slur, crescendo and diminuendo. Kept with your account', 'Personalizza le barre (⋮ → Personalizza le barre, o clic destro su una barra): scegli i pulsanti della barra delle note e della barra in alto e il loro ordine, come nelle altre app di SavOffice; la barra delle note può avere anche la semibiscroma, doppio bemolle e doppio diesis, un’ottava sopra e sotto, staccato, tenuto, accento, marcato, corona, legatura di portamento, crescendo e diminuendo. Resta salvato nel tuo account'],
      ['The music icons are drawn the same everywhere (in the window of the bars the stems were thick)', 'Le icone musicali sono disegnate uguali ovunque (nella finestra delle barre i gambi erano spessi)'],
    ],
  },
  {
    v: '1.6.0', date: '2026-12-21', items: [
      ['Five more whole works in the library, each explained: Beethoven’s Für Elise, Satie’s first Gymnopédie, Grieg’s In the Hall of the Mountain King, Mozart’s Eine kleine Nachtmusik (all four movements) and the first movement of Beethoven’s Fifth Symphony for piano, from public-domain editions and checked page by page', 'Cinque opere complete in più nella libreria, ciascuna spiegata: Per Elisa di Beethoven, la prima Gymnopédie di Satie, Nell’antro del re della montagna di Grieg, Eine kleine Nachtmusik di Mozart (tutti e quattro i movimenti) e il primo movimento della Quinta sinfonia di Beethoven per pianoforte, da edizioni di pubblico dominio e controllate pagina per pagina'],
      ['MusicXML: a measure marked shorter than its time (a first ending, a pickup in the middle of the piece) stays short instead of being filled with rests', 'MusicXML: una battuta segnata più corta del suo tempo (una prima volta, un’anacrusi a metà brano) resta corta invece di essere riempita di pause'],
    ],
  },
  {
    v: '1.5.2', date: '2026-12-21', items: [
      ['Ties are drawn between their two notes again: since 1.5.1 some of them started from the beginning of the line', 'Le legature di valore tornano a unire le loro due note: dalla 1.5.1 alcune partivano dall’inizio del rigo'],
    ],
  },
  {
    v: '1.5.1', date: '2026-12-21', items: [
      ['The mark of the note being played covers its whole column, also the very high and very low notes on ledger lines', 'Il segno della nota che suona copre tutta la sua colonna, anche le note molto alte e molto basse sui tagli addizionali'],
    ],
  },
  {
    v: '1.5.0', date: '2026-12-21', items: [
      ['The page of a score of the Catalogue plays as the editor does: click a note to play from there (double-click: at once), Shift+click chooses measures; Pause goes on from where it stopped, Stop goes back; the menu beside Play plays from the beginning, from the choice, its line, its section or the measures chosen, also in a loop', 'La pagina di uno spartito del Catalogo riproduce come l’editor: fai clic su una nota per riprodurre da lì (doppio clic: subito), Maiusc+clic sceglie le battute; Pausa riprende da dove si era fermata, Stop torna all’inizio; il menu accanto a Riproduci riproduce dall’inizio, dalla scelta, la riga, la sezione o le battute scelte, anche a ciclo'],
      ['While a page loads, its shape in soft grey at once, on every page of the app: the home, a score in the editor, the settings, signing in, the Catalogue and its scores (also while an external score is converted)', 'Mentre una pagina si carica, subito la sua forma in grigio chiaro, in tutte le pagine dell’app: la home, uno spartito nell’editor, le impostazioni, l’accesso, il Catalogo e i suoi spartiti (anche mentre uno spartito esterno si converte)'],
      ['The scores of external sources can be added to your favourites too: they come in My Catalogue, with the others you like', 'Anche gli spartiti delle fonti esterne si possono mettere tra i preferiti: arrivano in Il mio Catalogo, con gli altri che ti piacciono'],
    ],
  },
  {
    v: '1.4.0', date: '2026-12-21', items: [
      ['The SavScores library has fifteen new pieces, all complete: Schubert’s Erlkönig, Die Forelle, Heidenröslein, An die Musik, Gretchen am Spinnrade, Ständchen, Ave Maria, Der Lindenbaum and Auf dem Wasser zu singen; Brahms’s Lullaby; Beethoven’s Die Ehre Gottes aus der Natur; Fauré’s Après un rêve; and three whole string quartets: Haydn’s «Emperor», Mozart’s «Dissonance», Schubert’s «Death and the Maiden». Each explains its story and meaning', 'La biblioteca di SavScores ha quindici nuovi brani, tutti completi: di Schubert Erlkönig, Die Forelle, Heidenröslein, An die Musik, Gretchen am Spinnrade, Ständchen, Ave Maria, Der Lindenbaum e Auf dem Wasser zu singen; la Ninna nanna di Brahms; Die Ehre Gottes aus der Natur di Beethoven; Après un rêve di Fauré; e tre quartetti d’archi interi: «L’Imperatore» di Haydn, «Delle dissonanze» di Mozart, «La morte e la fanciulla» di Schubert. Ognuno ne spiega la storia e il significato'],
      ['The library no longer has openings of longer works: only whole pieces', 'La biblioteca non ha più gli inizi di opere più lunghe: solo brani interi'],
      ['Playing many parts together no longer crackles: the synthesizer uses far fewer sounds at once, and a limiter keeps the sum under the top', 'Suonare molte parti insieme non gracchia più: il sintetizzatore usa molti meno suoni alla volta, e un limitatore tiene la somma sotto il massimo'],
      ['MusicXML files are read better: the notes of a third or fourth voice on a staff are kept (in a chord, or in the second voice), and the instrument of a part is recognised also from German and French names', 'I file MusicXML si leggono meglio: le note di una terza o quarta voce su un rigo restano (in un accordo, o nella seconda voce), e lo strumento di una parte si riconosce anche dai nomi in tedesco e in francese'],
    ],
  },
  {
    v: '1.3.1', date: '2026-12-21', items: [
      ['«Open in SavScores» on every score of the Catalogue: with an account a copy goes into your scores, without one the score opens at once in the editor; and without an account the Catalogue says what a free SavOffice account gives', '«Apri in SavScores» su ogni spartito del Catalogo: con un account una copia va nei tuoi spartiti, senza si apre subito nell’editor; e senza account il Catalogo dice che cosa dà un account SavOffice gratuito'],
      ['The level on the cards of the Catalogue is easier to read', 'Il livello sulle schede del Catalogo si legge meglio'],
      ['While the Catalogue loads, the shape of the page instead of a list of plain links', 'Mentre il Catalogo si carica, la forma della pagina invece di un elenco di link senza stile'],
      ['The Catalogue for search engines and AI assistants: each page in Italian and English (hreflang), and a list of every score at savoffice.eu/savscores/llms.txt', 'Il Catalogo per i motori di ricerca e gli assistenti AI: ogni pagina in italiano e in inglese (hreflang), e l’elenco di tutti gli spartiti in savoffice.eu/savscores/llms.txt'],
    ],
  },
  {
    v: '1.3.0', date: '2026-12-21', items: [
      ['Every score can have a description of the piece (its story, what it means, how to play it): in Page › Title and credits; when the score is published, the Catalogue shows it on its page, under «About the piece»', 'Ogni spartito può avere una descrizione del brano (la sua storia, che cosa significa, come suonarlo): in Pagina › Titolo e crediti; quando lo spartito è pubblicato, il Catalogo la mostra nella sua pagina, sotto «Il brano»'],
      ['The SavScores library has four new pieces (the opening of Beethoven’s Fifth Symphony and of Mozart’s Eine kleine Nachtmusik, Greensleeves, Satie’s first Gymnopédie), and every piece of it now explains its story and meaning', 'La biblioteca di SavScores ha quattro nuovi brani (l’inizio della Quinta sinfonia di Beethoven e di Eine kleine Nachtmusik di Mozart, Greensleeves, la prima Gymnopédie di Satie), e ogni suo brano ora ne spiega la storia e il significato'],
    ],
  },
  {
    v: '1.2.1', date: '2026-12-21', items: [
      ['The scores of the SavScores library are in the Catalogue from the start, without waiting for an administrator to publish them', 'Gli spartiti della biblioteca di SavScores sono nel Catalogo da subito, senza aspettare che un amministratore li pubblichi'],
      ['On the first page of the Catalogue all the scores of the external sources can be browsed, the best known first («Show more»)', 'Nella prima pagina del Catalogo si possono sfogliare tutti gli spartiti delle fonti esterne, prima i più noti («Mostra altri»)'],
    ],
  },
  {
    v: '1.2.0', date: '2026-12-21', items: [
      ['The Catalogue also searches external sources: the Lieder and string quartets of OpenScore (CC0), more than 1,600 scores, in a section of their own marked «External». They are converted from MusicXML when opened, so a part may differ from the original: their page says so and links to it', 'Il Catalogo cerca anche in fonti esterne: i Lieder e i quartetti d’archi di OpenScore (CC0), più di 1.600 spartiti, in una sezione a parte segnata «Esterno». Si convertono dal MusicXML quando li apri, quindi qualche parte potrebbe essere diversa dall’originale: la loro pagina lo dice e porta all’originale'],
      ['The scores of the library are marked «SavScores»: they come from the system itself, not from a user', 'Gli spartiti della biblioteca sono segnati «SavScores»: vengono dal sistema stesso, non da un utente'],
    ],
  },
  {
    v: '1.1.2', date: '2026-12-21', items: [
      ['The Catalogue is no longer among the sections of the home, as if it were one of them: it has a door of its own under the menu, and from the Catalogue another door leads back to your scores', 'Il Catalogo non è più tra le sezioni della home, come se fosse una di loro: ha un suo ingresso sotto il menu, e dal Catalogo un altro ingresso riporta ai tuoi spartiti'],
    ],
  },
  {
    v: '1.1.1', date: '2026-12-21', items: [
      ['The SavOffice library in the Catalogue: scores of great composers in the public domain, written out for SavScores (Bach’s Prelude in C, Für Elise, the Ode to Joy, the Minuet in G, Pachelbel’s Canon…)', 'La biblioteca di SavOffice nel Catalogo: spartiti dei grandi compositori, di pubblico dominio, trascritti per SavScores (il Preludio in Do di Bach, Per Elisa, l’Inno alla gioia, il Minuetto in Sol, il Canone di Pachelbel…)'],
    ],
  },
  {
    v: '1.1.0', date: '2026-12-20', items: [
      ['The Catalogue: scores everybody can find, play, download and copy, free under CC0. Search by title, composer, instrument, genre and level; the page of each composer; the most popular', 'Il Catalogo: spartiti che tutti possono trovare, ascoltare, scaricare e copiare, liberi con licenza CC0. Si cerca per titolo, compositore, strumento, genere e difficoltà; la pagina di ogni compositore; i più popolari'],
      ['Publish a score from the editor (⋮ › Publish to the Catalogue): a copy of it as it is now, with the composer, the period, the genre, the level and the name to show; publish it again to update it, or take it out', 'Pubblica uno spartito dall’editor (⋮ › Pubblica nel Catalogo): ne va una copia com’è adesso, con il compositore, l’epoca, il genere, la difficoltà e il nome da mostrare; ripubblicalo per aggiornarlo, o toglilo'],
      ['Copy a score of the Catalogue among yours to change it (it remembers where it comes from), like it, gather scores in collections, private or public, and report what breaks the rules', 'Copia uno spartito del Catalogo tra i tuoi per modificarlo (ricorda da dove viene), mettigli «Mi piace», raccogli gli spartiti in raccolte, private o pubbliche, e segnala ciò che viola le regole'],
      ['Catalogue and My Catalogue in the home: every published score, and what you published, your collections, what you like', 'Catalogo e Il mio Catalogo nella home: tutti gli spartiti pubblicati, e quello che hai pubblicato, le tue raccolte, quello che ti piace'],
    ],
  },
  {
    v: '1.0.17', date: '2026-12-20', items: [
      ['A change made just before closing the page now reaches the file in SavDrive the next time it is opened', 'Una modifica fatta poco prima di chiudere la pagina ora arriva al file di SavDrive la volta dopo che lo apri'],
      ['A .musicxml or .mxl open from SavDrive is no longer written again on another day when nothing changed', 'Un .musicxml o .mxl aperto da SavDrive non viene più riscritto in un altro giorno quando non è cambiato nulla'],
    ],
  },
  {
    v: '1.0.16', date: '2026-12-20', items: [
      ['An .mxl (compressed MusicXML) opened from SavDrive is saved back as an .mxl (before, its changes stayed in SavScores); one holding more than its score is written over only after «Save as .mxl anyway»', 'Un .mxl (MusicXML compresso) aperto da SavDrive si risalva come .mxl (prima le modifiche restavano in SavScores); uno che contiene più della sua partitura si sovrascrive solo dopo «Salva comunque in .mxl»'],
      ['The format of a MusicXML file is shown right after its name: pressed, it says the file is not one of SavScores, what that format keeps, and offers the conversion', 'Il formato di un file MusicXML si vede subito dopo il suo nome: premuto, dice che il file non è di SavScores, cosa conserva quel formato e propone la conversione'],
    ],
  },
  {
    v: '1.0.15', date: '2026-12-19', items: [
      ['While playing, the marker stays on the note being played: it no longer starts in the middle of the measure (on the rest of another staff) and then goes back', 'Durante la riproduzione l\'indicatore resta sulla nota che suona: non parte più da metà battuta (sulla pausa di un altro rigo) per poi tornare indietro'],
    ],
  },
  {
    v: '1.0.14', date: '2026-12-19', items: [
      ['Dates in British English; no focus ring when a window opens by click, one close button on phone menus', 'Date inglesi in formato britannico; nessun riquadro di focus quando una finestra si apre con un clic, un solo pulsante di chiusura nei menu del telefono'],
    ],
  },
  {
    v: '1.0.13', date: '2026-12-19', items: [
      ['Playback fixed (repeats without a start, open ties, notes played together when the page is busy, Pause that started again from the top) and new ways to play: from the beginning, this line, this section, the selection, in a loop; undo and Recent actions in the home, Star in the menu of a score', 'Riproduzione corretta (ritornelli senza inizio, legature aperte, note suonate insieme con la pagina occupata, Pausa che ripartiva dall\'inizio) e nuovi modi di riprodurre: dall\'inizio, questa riga, questa sezione, la selezione, a ciclo; annulla e Azioni recenti nella home, Preferiti nel menu di uno spartito'],
    ],
  },
  {
    v: '1.0.12', date: '2026-12-19', items: [
      ['The scores on the first page are shown whole and larger, no longer cut at the sides', 'Gli spartiti nella prima pagina si vedono interi e più grandi, non più tagliati ai lati'],
    ],
  },
  {
    v: '1.0.11', date: '2026-12-19', items: [
      ['Side panels: Format instead of Properties, new icons for Palettes and Page', 'Pannelli laterali: Formato al posto di Proprietà, nuove icone per Tavolozze e Pagina'],
    ],
  },
  {
    v: '1.0.10', date: '2026-12-19', items: [
      ['Buttons and messages use the same words as the rest of SavOffice', 'Pulsanti e messaggi usano le stesse parole del resto di SavOffice («Ancora niente aperto»…)'],
    ],
  },
  {
    v: '1.0.9', date: '2026-12-19', items: [
      ['Started for the first time without a connection, the app also has the pieces it shares with the other apps (the links to their files, the window to insert media)', 'Aperta la prima volta senza connessione, l’app ha anche i pezzi che condivide con le altre app (i collegamenti ai loro file, la finestra per inserire media)'],
    ],
  },
  {
    v: '1.0.8', date: '2026-12-19', items: [
      ['Nothing overlaps over the staff: rehearsal marks and tempos stay at their measure, words and D.C., D.S., Fine go after them or one row higher, voltas go above all of them, and the measure number at the start of a line is left free', 'Sopra il pentagramma niente si sovrappone più: lettere di chiamata e andamenti restano alla loro battuta, testi e D.C., D.S., Fine vanno dopo o una riga più su, le volte stanno sopra tutto, e il numero di battuta a inizio riga resta libero'],
      ['Nothing overlaps under the staff: the pedal has a row of its own under the dynamics, a hairpin starts and ends next to a dynamic, the 8vb line stays above the dynamics and the lyrics', 'Sotto il pentagramma niente si sovrappone più: il pedale ha una riga sua sotto le dinamiche, una forcella inizia e finisce accanto a una dinamica, la linea 8vb resta sopra dinamiche e testo'],
      ['Staff texts and dynamics on notes close together get the room they need, like lyrics and chord symbols; the number of a triplet no longer touches the chord symbols', 'Testi sul pentagramma e dinamiche su note vicine hanno lo spazio che serve, come il testo e le sigle degli accordi; il numero di una terzina non tocca più le sigle'],
    ],
  },
  {
    v: '1.0.7', date: '2026-12-19', items: [
      ['The staff text has a row of its own, above the notes and the chord symbols: it no longer covers the tempo, the rehearsal mark or the words of the measure, which move up above it', 'Il testo sul pentagramma ha una riga sua, sopra le note e le sigle degli accordi: non copre più l’andamento, la lettera di chiamata o il testo sopra la battuta, che salgono sopra di lui'],
    ],
  },
  {
    v: '1.0.6', date: '2026-12-19', items: [
      ['In Properties the time signature of a measure changes as soon as you change the beats or the beat unit, with no Apply button', 'In Proprietà il tempo di una battuta cambia appena modifichi i battiti o l’unità, senza il pulsante Applica'],
    ],
  },
  {
    v: '1.0.5', date: '2026-12-19', items: [
      ['With the pages on the left hidden, the score takes all the room again: it was squeezed against the left edge, with an empty band next to the panel', 'Con le pagine a sinistra nascoste lo spartito torna a prendere tutto lo spazio: restava schiacciato contro il bordo sinistro, con una fascia vuota accanto al pannello'],
    ],
  },
  {
    v: '1.0.4', date: '2026-12-19', items: [
      ['The buttons of the voices (1 and 2) in the bar of the notes have the height they were meant to have', 'I pulsanti delle voci (1 e 2) nella barra delle note hanno l’altezza giusta'],
    ],
  },
  {
    v: '1.0.3', date: '2026-12-19', items: [
      ['The line at the bottom of the editor names the instrument of the selected note even when it has no name of its own', 'La riga in basso nell’editor dice lo strumento della nota selezionata anche quando non ha un nome suo'],
      ['In dark mode the bars have the same neutral grey as the rest of the app', 'In modalità scura le barre hanno lo stesso grigio neutro del resto dell’app'],
    ],
  },
  {
    v: '1.0.2', date: '2026-12-19', items: [
      ['The panels on the right look right: the number fields no longer overlap or go past the edge, the fields in a row line up, the crescendo and diminuendo signs are visible, the jump marks (D.C. al Fine…) fit on one line', 'I pannelli a destra si vedono bene: i campi numerici non si sovrappongono più e non escono dal bordo, i campi sulla stessa riga sono allineati, i segni di crescendo e diminuendo si vedono, i salti (D.C. al Fine…) stanno su una riga'],
      ['On phones the bar of the panels stays visible while a panel is open, so you go from one to another directly', 'Sul telefono la barra dei pannelli resta visibile mentre un pannello è aperto, così passi dall’uno all’altro direttamente'],
    ],
  },
  {
    v: '1.0.1', date: '2026-12-19', items: [
      ['The editor looks like the other editors of SavOffice: the pages on the left, the panels on the right (Palettes, Properties, Instruments, Page, Sound), Play as the main button at the top; on phones the panels are in the bar at the bottom', 'L’editor è come gli altri editor di SavOffice: le pagine a sinistra, i pannelli a destra (Tavolozze, Proprietà, Strumenti, Pagina, Suono), Riproduci come pulsante principale in alto; sul telefono i pannelli sono nella barra in basso'],
      ['Instruments, page, title and credits and sound are changed in their panel, and every change goes into the score at once', 'Strumenti, pagina, titolo e crediti e suono si cambiano nel loro pannello, e ogni modifica entra subito nello spartito'],
      ['In English the cello and the double bass are called Cello and Double bass', 'In inglese violoncello e contrabbasso si chiamano Cello e Double bass'],
    ],
  },
  {
    v: '1.0.0', date: '2026-12-19', items: [
      ['SavScores is here: write scores for piano, voice, choir, string quartet, band or orchestra, from a template or a blank page, with the key, the time signature, the tempo and an upbeat chosen at the start', 'Arriva SavScores: scrivi spartiti per pianoforte, voce, coro, quartetto d’archi, banda o orchestra, da un modello o da una pagina bianca, con tonalità, tempo, andamento e anacrusi scelti all’inizio'],
      ['Notes and rests from the whole to the 64th, dots, ties, triplets and other tuplets, chords, two voices on a staff, accidentals; clefs, key and time signatures, barlines, repeats, 1st and 2nd endings, D.C., D.S., Coda and Fine, tempo marks, rehearsal marks', 'Note e pause dalla semibreve alla semibiscroma, punti, legature, terzine e altri gruppi irregolari, accordi, due voci su un pentagramma, alterazioni; chiavi, armature, tempi, stanghette, ritornelli, prima e seconda volta, D.C., D.S., Coda e Fine, indicazioni di andamento, lettere di prova'],
      ['Written with the keyboard (N, a duration from 1 to 7, a letter) or with the mouse on the staff, or with a piano keyboard on the screen; the measures fill and split by themselves', 'Si scrive con la tastiera (N, una durata da 1 a 7, una lettera), con il mouse sul pentagramma o con una tastiera di pianoforte sullo schermo; le battute si riempiono e si dividono da sole'],
      ['Lyrics syllable by syllable in more verses, chord symbols, dynamics and hairpins, slurs, articulations and ornaments, octave lines, pedal', 'Testo sillaba per sillaba in più strofe, sigle degli accordi, dinamiche e forcelle, legature di portamento, articolazioni e abbellimenti, linee d’ottava, pedale'],
      ['The names of the notes in English (C D E), Italian (Do Re Mi), German, French or Spanish: in the app and, if you like, written under the notes', 'I nomi delle note in inglese (C D E), italiano (Do Re Mi), tedesco, francese o spagnolo: nell’app e, se vuoi, scritti sotto le note'],
      ['Listen to the score with the sound of each instrument, its tempo, dynamics and repeats, a metronome and the chords; every note sounds as you write it', 'Ascolta lo spartito con il suono di ogni strumento, il suo andamento, le dinamiche e i ritornelli, un metronomo e gli accordi; ogni nota suona mentre la scrivi'],
      ['PDF, printing, MusicXML (to and from MuseScore, Finale, Sibelius, Dorico), MIDI, PNG and SVG; transposing, transposing instruments, page setup', 'PDF, stampa, MusicXML (da e verso MuseScore, Finale, Sibelius, Dorico), MIDI, PNG e SVG; trasposizione, strumenti traspositori, impostazione della pagina'],
    ],
  },
];
