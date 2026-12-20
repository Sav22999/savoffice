<?php
/**
 * SavOffice — the data of the suite, in one place: read by the page of the suite (index.php, app.php) and by the first
 * page of every app for whoever is not signed in (landing.php, drawn by ../assets/savoffice/savoffice.js).
 * Needs $lang ('it' | 'en') and ../data/projects.php (which loads savdrive/lib/space.php, for the space of SavDrive). The words of each app (name, what it is, features) are in ../data/projects.php.
 */
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); return; } // data only, not a page

/** The colour of an app as the background of white text: the same hue, darkened just enough to reach 4.5:1 (WCAG AA). */
if (!function_exists('savoffice_solid')) {
    function savoffice_solid(string $hex): string
    {
        $rgb = array_map('hexdec', str_split(ltrim($hex, '#'), 2));
        $lum = function (array $c): float {
            $l = array_map(fn($v) => ($v /= 255) <= .04045 ? $v / 12.92 : (($v + .055) / 1.055) ** 2.4, $c);
            return .2126 * $l[0] + .7152 * $l[1] + .0722 * $l[2];
        };
        for ($k = 1.0; $k > .3 && 1.05 / ($lum(array_map(fn($v) => $v * $k, $rgb)) + .05) < 4.5; $k -= .01);
        return $k === 1.0 ? $hex : vsprintf('#%02x%02x%02x', array_map(fn($v) => (int)round($v * $k), $rgb));
    }
}
// slug => [colour, screenshot of a computer, of a phone, what sets it apart (it, en)]
$apps = [
    'savdrive' => ['#0a6fb0', 'd1.jpg', '1.jpg', 'Ogni account ha ' . savspace_size(savspace_default(), 'it') . ', e i documenti, i fogli di calcolo e le presentazioni di SavOffice nascono qui e si aprono nella loro app con un tocco. E per i file grandi, un link temporaneo che scade da solo, anche con password.', 'Every account has ' . savspace_size(savspace_default(), 'en') . ', and the documents, spreadsheets and presentations of SavOffice are born here and open in their app with one press. And for big files, a temporary link that expires by itself, with a password too.'],
    'savdocuments' => ['#4743d0', 'd1.jpg', '1.jpg', 'Si scrive anche senza connessione: le modifiche partono appena torna la rete. E apre e salva i file Word.', 'You can write with no connection: changes go out as soon as the network is back. And it opens and saves Word files.'],
    'savspreadsheets' => ['#007e74', 'd1.jpg', '1.jpg', 'Le formule si scrivono come in ogni foglio di calcolo, e i file di Excel e LibreOffice si aprono con le loro formule e il loro aspetto. Chi lavora con te vede su quale cella sei.', 'Formulas are written as in every spreadsheet, and Excel and LibreOffice files open with their formulas and their look. Whoever works with you sees which cell you are on.'],
    'savbooks' => ['#2d5084', 'd1.jpg', '1.jpg', 'Parte da un documento di SavDocuments o da un file .savdoc e lo trasforma in libro; la copertina si disegna da sola, e l’EPUB è pronto per i negozi.', 'Starts from a SavDocuments document or a .savdoc file and turns it into a book; the cover draws itself, and the EPUB is ready for the shops.'],
    'savpresentations' => ['#c51446', 'd1.jpg', '1.jpg', 'Più persone sulla stessa slide nello stesso momento, link usa e getta per chi deve solo guardare, e funziona anche offline.', 'Several people on the same slide at once, single-use links for those who only need to look, and it works offline too.'],
    'savschedules' => ['#c25000', 'd1.jpg', '1.jpg', 'Chi risponde non deve registrarsi; i posti presi non li può prendere nessun altro, e la data scelta finisce nel tuo calendario.', 'Whoever answers needs no account; a slot once taken cannot be taken by anyone else, and the chosen date lands in your calendar.'],
    'savcalendar' => ['#c93a2f', 'd1.jpg', '1.jpg', 'Inviti chiunque via email (sì, forse, no), condividi i calendari e li sincronizzi con telefono e computer (CalDAV); e ci trovi da soli sondaggi, posti prenotati, scadenze e newsletter.', 'Invite anyone by email (yes, maybe, no), share your calendars and sync them with your phone and computer (CalDAV); and polls, booked slots, due days and newsletters show up in it by themselves.'],
    'savtasks' => ['#6f4321', 'd1.jpg', '1.jpg', 'Scrivi «domani 15:00 !alta #lavoro» e capisce da solo scadenza, priorità ed etichetta. Ogni lista diventa una bacheca, e con il timer tracci il tempo e le ore da fatturare.', 'Type “tomorrow 3pm !high #work” and it understands the due time, priority and label. Any list becomes a board, and the timer tracks your time and billable hours.'],
    'savforms' => ['#86329e', 'd1.jpg', '1.jpg', 'Quattordici tipi di domande, un grafico per ognuna, e il modulo si chiude da solo alla scadenza, segnata in SavCalendar.', 'Fourteen kinds of questions, a chart for each, and the form closes by itself at its deadline, marked in SavCalendar.'],
    'savwhiteboard' => ['#707478', 'd1.jpg', '1.jpg', 'La penna sente la pressione e, con il pennino, il palmo non disegna: come scrivere su una lavagna vera, ma senza bordi.', 'The pen feels the pressure and, with a stylus, the palm does not draw: like writing on a real board, but without edges.'],
    'savdiagrams' => ['#3a3e45', 'd1.jpg', '1.jpg', 'I connettori restano attaccati quando sposti le forme, e organigrammi e mappe mentali si dispongono da soli; uno schizzo di SavWhiteboard diventa un diagramma pulito.', 'Connectors stay attached when you move the shapes, and org charts and mind maps lay themselves out; a sketch in SavWhiteboard becomes a clean diagram.'],
    'savscores' => ['#7a1f3d', 'd1.jpg', '1.jpg', 'Scrivi le note con la tastiera e le senti subito; il testo della canzone va sotto la melodia, sillaba per sillaba, e i nomi delle note possono stare sotto ogni nota, in Do Re Mi o C D E. Apre e salva MusicXML, il formato di MuseScore, Finale e Sibelius.', 'Type the notes on the keyboard and hear them at once; the words of the song go under the melody, syllable by syllable, and the names of the notes can sit under each note, as C D E or Do Re Mi. Opens and saves MusicXML, the format of MuseScore, Finale and Sibelius.'],
    'savnotes' => ['#8c6a3c', 'd1.jpg', '1.jpg', 'Fogli veri, di formato fisso: sullo stesso foglio scrivi a mano e digiti, e il testo continua sul foglio successivo. Dal telefono o dal tablet scansioni un foglio di carta e diventa una pagina del quaderno.', 'Real sheets of a fixed size: on the same sheet you write by hand and type, and the text carries on to the next sheet. From a phone or tablet you scan a sheet of paper and it becomes a page of the notebook.'],
    'savmail' => ['#27449c', 'd1.jpg', '1.jpg', 'Gmail, Outlook, Aruba o qualsiasi casella IMAP nella stessa posta in arrivo, e le password delle caselle restano cifrate sui tuoi dispositivi.', 'Gmail, Outlook, Aruba or any IMAP mailbox in the same inbox, and the passwords of the mailboxes stay encrypted on your devices.'],
    'savphotos' => ['#946c00', 'd1.jpg', '1.jpg', 'Il backup salta le foto che hai già e tiene la data di scatto; una cartella intera diventa un album con il suo nome.', 'The backup skips the photos you already have and keeps the date they were taken; a whole folder becomes an album with its name.'],
    'savpodcasts' => ['#3b4b63', 'd1.jpg', '1.jpg', 'I podcast arrivano dai loro feed e dai cataloghi aperti, mai dalle grandi piattaforme; il punto di ascolto ti segue su ogni dispositivo.', 'Podcasts come from their own feeds and open catalogues, never from the big platforms; where you stopped follows you on every device.'],
    'savpdfs' => ['#c12d00', 'd1.jpg', '1.jpg', 'Cerchi nel testo, evidenzi, commenti e leggi di notte; poi modifichi il testo dentro la pagina, compili e crei moduli, aggiungi, giri e sposti pagine, metti immagini e firme. Ogni PDF si salva da solo in SavDrive.', 'Search the text, highlight, comment and read at night; then edit the text right in the page, fill in and make forms, add, turn and move pages, put in pictures and signatures. Every PDF saves itself in SavDrive.'],
    'savconverter' => ['#0b7d47', 'd1.jpg', '1.jpg', 'Tutto avviene nel browser, senza caricare i file da nessuna parte: un PDF scansionato diventa un documento da modificare, un video una GIF animata, cento foto HEIC dei JPG.', 'Everything happens in the browser, without uploading the files anywhere: a scanned PDF becomes a document to edit, a video an animated GIF, a hundred HEIC photos JPGs.'],
    'savauthenticator' => ['#0e6f86', 'd1.jpg', '1.jpg', 'I codici di verifica di ogni sito, anche fuori da SavOffice, cifrati nel tuo browser con il PIN del Vault: il server non vede mai un codice. Li porti da Google Authenticator, Aegis, 2FAS o da un PDF in un minuto.', 'The verification codes of every site, outside SavOffice too, encrypted in your browser with the PIN of the Vault: the server never sees a code. Bring them from Google Authenticator, Aegis, 2FAS or a PDF in a minute.'],
    'savdiary' => ['#8a3f74', 'd1.jpg', '1.jpg', 'Ogni pagina è cifrata nel tuo browser con il PIN del Vault, foto comprese: il server non legge una parola, un umore o un giorno. E il calendario prende i colori che scegli per i tuoi giorni, mese dopo mese.', 'Every page is encrypted in your browser with the PIN of the Vault, photos included: the server cannot read a word, a mood or a day. And the calendar takes the colours you choose for your days, month after month.'],
    'savcompresser' => ['#5b34c9', 'd1.jpg', '1.jpg', 'Quattro livelli, gli stessi per ogni tipo di file, e per ognuno vedi quanto è diventato più piccolo; se un file non si riduce, resta l’originale. Tutto avviene nel browser, anche i video.', 'Four levels, the same for every kind of file, and for each one you see how much smaller it got; if a file does not shrink, the original stays. Everything happens in the browser, videos too.'],
    'savreads' => ['#0d42b4', 'd1.jpg', '1.jpg', 'Salvi un articolo e lo leggi pulito, senza pubblicità né tracker, con le tue evidenziazioni; la lista di Pocket entra con i suoi tag, e accanto ci sono i tuoi feed.', 'Save an article and read it clean, without ads or trackers, with your highlights; your Pocket list comes in with its tags, and your feeds sit next to it.'],
    'savsplits' => ['#377d00', 'd1.jpg', '1.jpg', 'Chi ha il link entra senza account; i saldi si pareggiano con il minor numero di pagamenti, anche per i millesimi di un condominio. E in «Le mie spese» la tua quota di ogni gruppo, con le spese personali e l’estratto conto della banca.', 'Whoever has the link joins without an account; balances are settled with the fewest payments, even by the thousandths of a condominium. And in “My spending”, your share of every group, with your personal expenses and your bank statement.'],
    'savcontacts' => ['#9c3d0a', 'd1.jpg', '1.jpg', 'Lo stesso contatto scritto due volte viene trovato e unito; vCard e CSV di Google e Outlook entrano ed escono senza perdere niente.', 'The same contact written twice is found and merged; vCard and CSV of Google and Outlook come in and go out without losing anything.'],
    'savnewsletters' => ['#c2307a', 'd1.jpg', '1.jpg', 'Ogni gruppo ha i suoi ruoli: qualcuno scrive, qualcun altro approva, e niente parte per sbaglio a centinaia di persone.', 'Each group has its roles: someone writes, someone else approves, and nothing goes out by mistake to hundreds of people.'],
    'savtrackers' => ['#a828a0', 'd1.jpg', '1.jpg', 'Un viaggio diventa una mappa con le tappe e le tracce GPS di ogni giorno, km e dislivello sommati da soli; una ricetta ricalcola le dosi per le porzioni e in cucina tiene lo schermo acceso, un passaggio alla volta con i suoi timer. E ogni tracker è tuo: i campi li scegli tu.', 'A trip becomes a map with the stops and GPS tracks of each day, km and elevation added up by themselves; a recipe works out the amounts for the servings and keeps the screen on in the kitchen, one step at a time with its timers. And every tracker is yours: you choose the fields.'],
    'savinvites' => ['#b4566a', 'd1.jpg', '1.jpg', 'Gli ospiti rispondono dal telefono senza account e prendono quello che manca da portare: niente due torte, e i regali restano una sorpresa. Quando i posti finiscono c’è la lista d’attesa, e chi aspetta entra da solo appena un posto si libera.', 'Guests answer from their phone without an account and take what is still missing to bring: no two cakes, and the gifts stay a surprise. When the places run out there is a waiting list, and whoever waits comes in by themselves as soon as a place frees up.'],
    'savclasses' => ['#2f7a4c', 'd1.jpg', '1.jpg', 'Un compito può aprirsi e chiudersi da solo e dare a ogni studente la sua copia di un documento; il punteggio di un quiz di SavForms diventa il voto con un tocco, e le scadenze arrivano da sole in SavCalendar e SavTasks.', 'An assignment can open and close by itself and give each student their own copy of a document; the score of a SavForms quiz becomes the grade with one press, and due dates arrive by themselves in SavCalendar and SavTasks.'],
    'savchats' => ['#24345a', 'd1.jpg', '1.jpg', 'Nessun numero di telefono: ti trovano solo con il tuo ID, e un contatto verificato di persona ha i suoi tre puntini. Le chat sono cifrate nel browser e conservate nel Vault, così le ritrovi uguali su ogni dispositivo senza che il server legga nulla.', 'No phone number: people find you only by your ID, and a contact verified in person gets its three dots. The chats are encrypted in the browser and kept in the Vault, so you find them the same on every device without the server reading anything.'],
];
ksort($apps); // alphabetical: the same order as the SavOffice button in the apps
$n = count($apps);
$words = ['it' => [9 => 'nove', 'dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove', 'venti', 'ventuno', 'ventidue', 'ventitré', 'ventiquattro', 'venticinque', 'ventisei', 'ventisette', 'ventotto', 'ventinove', 'trenta'], 'en' => [9 => 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four', 'twenty-five', 'twenty-six', 'twenty-seven', 'twenty-eight', 'twenty-nine', 'thirty']];
$nw = fn(string $l): string => $words[$l][$n] ?? (string)$n; // the number of the apps in words
// what each app is, for the small screens where the whole names do not fit (the same words as the SavOffice button)
$short = ['savdrive' => ['File e cartelle', 'Files and folders'], 'savdocuments' => ['Documenti', 'Documents'], 'savspreadsheets' => ['Fogli di calcolo', 'Spreadsheets'], 'savbooks' => ['Libri', 'Books'], 'savpresentations' => ['Presentazioni', 'Presentations'], 'savschedules' => ['Sondaggi e posti', 'Polls and slots'],
    'savcalendar' => ['Calendario', 'Calendar'], 'savtasks' => ['Attività', 'Tasks'], 'savforms' => ['Moduli', 'Forms'], 'savwhiteboard' => ['Lavagna', 'Whiteboard'], 'savdiagrams' => ['Diagrammi', 'Diagrams'], 'savscores' => ['Spartiti', 'Scores'],
    'savnotes' => ['Quaderni', 'Notebooks'], 'savnewsletters' => ['Newsletter', 'Newsletters'], 'savmail' => ['Posta', 'Email'], 'savphotos' => ['Foto e video', 'Photos and videos'],
    'savpodcasts' => ['Podcast', 'Podcasts'], 'savsplits' => ['Spese condivise', 'Shared expenses'], 'savcontacts' => ['Contatti', 'Contacts'], 'savreads' => ['Da leggere', 'Read later'], 'savpdfs' => ['PDF', 'PDFs'], 'savconverter' => ['Converti i file', 'Convert files'], 'savcompresser' => ['Comprimi i file', 'Compress files'], 'savauthenticator' => ['Codici di verifica', 'Verification codes'], 'savdiary' => ['Diario', 'Diary'],
    'savtrackers' => ['Viaggi, ricette e altro', 'Trips, recipes and more'], 'savinvites' => ['Inviti', 'Invitations'], 'savclasses' => ['Classi', 'Classes'], 'savchats' => ['Messaggi', 'Messages']];
// what each app reads and writes
$files = ['savdrive' => ['Ogni file', '.savdoc', '.savspr', '.savpre', '.savwhi', '.savnot', '.savdia', '.savsco', '.savrea', '.savinv', '.savcla'], 'savdocuments' => ['.savdoc', '.docx', 'PDF', 'EPUB', 'Markdown', 'HTML'], 'savspreadsheets' => ['.savspr', '.xlsx', '.xls', '.ods', 'CSV', 'PDF'], 'savbooks' => ['.savboo', '.savdoc', 'EPUB', 'PDF', '.docx', 'FB2'], 'savpresentations' => ['.pptx', '.odp', 'PDF'], 'savschedules' => ['.savsch', '.ics', 'CSV'],
    'savcalendar' => ['.savcal', '.ics', 'CSV'], 'savtasks' => ['.savtas', 'CSV', 'Markdown'], 'savforms' => ['.savfor', 'CSV'], 'savwhiteboard' => ['.savwhi', 'PNG', 'SVG', 'PDF'], 'savdiagrams' => ['.savdia', '.drawio', 'PNG', 'SVG', 'PDF'], 'savscores' => ['.savsco', 'MusicXML', 'PDF', 'MIDI', 'PNG', 'SVG'],
    'savnotes' => ['.savnot', 'PDF', 'PNG'], 'savnewsletters' => ['.savnew'], 'savmail' => ['EML', 'Allegati'], 'savphotos' => ['JPEG', 'PNG', 'HEIC', 'MP4', 'ZIP'],
    'savpodcasts' => ['RSS', 'OPML'], 'savsplits' => ['.savspl', 'CSV'], 'savcontacts' => ['.savcon', 'vCard', 'CSV'], 'savreads' => ['.savrea', 'RSS', 'OPML', 'Pocket', 'Instapaper'], 'savpdfs' => ['PDF', '.savpdf'], 'savconverter' => ['PDF', '.docx', '.xlsx', '.pptx', 'HEIC', 'MP4', 'GIF', 'SRT', 'vCard', '.ics', '.savdoc'], 'savcompresser' => ['PDF', 'JPEG', 'PNG', 'HEIC', 'MP4', 'MP3', '.docx', '.pptx', '.xlsx', 'EPUB'], 'savauthenticator' => ['otpauth://', 'QR', 'Google Authenticator', 'Aegis', '2FAS', 'Bitwarden', 'PDF', 'JSON'], 'savdiary' => ['Markdown', 'JSON', 'JPEG', 'HEIC'],
    'savtrackers' => ['.savtra', 'GPX', 'KML', 'GeoJSON', 'CSV', 'JSON', '.ics'], 'savinvites' => ['.savinv', '.ics', 'CSV', 'PDF'], 'savclasses' => ['.savcla', 'CSV'], 'savchats' => ['.savcha', 'JPEG', 'HEIC', 'MP4', 'PDF', 'Ogni file']];
// what each app does with the others: [other app, it, en]
$works = [
    'savdrive' => [['savauthenticator', 'Il Vault del drive custodisce anche i codici di verifica di SavAuthenticator: stesso PIN, e nemmeno il server li legge.', 'The Vault of the drive also keeps the verification codes of SavAuthenticator: the same PIN, and not even the server reads them.'], ['savdocuments', 'Nuovi documenti creati nel drive, aperti in SavDocuments con un tocco.', 'New documents created in the drive, opened in SavDocuments with one press.'], ['savspreadsheets', 'Fogli di calcolo nuovi accanto ai file che contano.', 'New spreadsheets next to the files that matter.'], ['savpresentations', 'Le presentazioni nella stessa cartella delle immagini che usano.', 'Presentations in the same folder as the pictures they use.'], ['savpdfs', 'Un PDF si apre in SavPdfs, da leggere o da modificare con «Modifica».', 'A PDF opens in SavPdfs, to read or to change with «Edit».'], ['savphotos', 'Foto e video del drive in una galleria per giorno; gli album del Vault di SavPhotos sono cartelle del Vault del drive.', 'Photos and videos of the drive in a gallery by day; the Vault albums of SavPhotos are folders of the Vault of the drive.'], ['savbooks', 'Nuovi libri creati nel drive, aperti in SavBooks e risalvati qui.', 'New books created in the drive, opened in SavBooks and saved back here.'], ['savwhiteboard', 'Nuove lavagne create nel drive, aperte in SavWhiteboard e risalvate qui.', 'New boards created in the drive, opened in SavWhiteboard and saved back here.'], ['savnotes', 'Nuovi quaderni creati nel drive, aperti in SavNotebooks e risalvati qui.', 'New notebooks created in the drive, opened in SavNotebooks and saved back here.'], ['savdiagrams', 'Nuovi diagrammi creati nel drive, aperti in SavDiagrams e risalvati qui.', 'New diagrams created in the drive, opened in SavDiagrams and saved back here.'], ['savconverter', 'Dal menu di un file, o di più file insieme, «Converti con SavConverter»: un HEIC diventa JPG, un video una GIF, un Word un PDF.', 'From the menu of a file, or of several at once, «Convert with SavConverter»: a HEIC becomes JPG, a video a GIF, a Word file a PDF.'], ['savcompresser', 'Dal menu di un file, o di più file insieme, «Comprimi con SavCompresser»: PDF, foto, video e documenti più leggeri, che occupano meno spazio.', 'From the menu of a file, or of several at once, «Compress with SavCompresser»: lighter PDFs, photos, videos and documents, which take less space.'], ['savscores', 'Nuovi spartiti creati nel drive si aprono in SavScores, e i file MusicXML anche.', 'New scores created in the drive open in SavScores, and MusicXML files too.'], ['savtrackers', 'I backup .savtra di SavTrackers si tengono nel drive e si aprono con un clic.', 'SavTrackers .savtra backups are kept in the drive and open with a click.'], ['savinvites', 'Un file .savinv si apre in SavInvites e diventa una nuova bozza.', 'A .savinv file opens in SavInvites and becomes a new draft.'], ['savclasses', 'I file delle classi in una cartella per classe; un file .savcla si apre in SavClasses.', 'The files of the classes in a folder for each class; a .savcla file opens in SavClasses.'], ['savchats', 'Dal menu di un file, «Invia in SavChats»: il file parte cifrato nella chat che scegli; un file ricevuto in chat si salva nel drive.', 'From the menu of a file, “Send in SavChats”: the file goes encrypted in the chat you choose; a file received in a chat is saved in the drive.']],
    'savdocuments' => [['savbooks', 'Dal menu ⋮ il documento diventa un e-book, con le sue immagini.', 'From the ⋮ menu the document becomes an e-book, with its pictures.'], ['savdiagrams', 'Inserisci → Diagramma mette nel testo un diagramma di SavDiagrams.', 'Insert → Diagram puts a SavDiagrams diagram into the text.'], ['savpresentations', 'Lo stesso modo di lavorare in più persone, con commenti e versioni.', 'The same way of working together, with comments and versions.'], ['savnotes', 'Gli appunti a mano in SavNotebooks, il testo da consegnare qui.', 'Handwritten notes in SavNotebooks, the text to hand in here.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.', 'Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.'], ['savwhiteboard', 'Una lavagna di SavWhiteboard dalla finestra «Inserisci media»: resta collegata e si aggiorna.', 'A SavWhiteboard board from the Insert media window: it stays linked and updates.'], ['savspreadsheets', 'Celle come tabella o un grafico di SavSpreadsheets, dalla finestra «Inserisci media», che si aggiornano dal foglio.', 'Cells as a table or a SavSpreadsheets chart, from the Insert media window, refreshed from the sheet.'], ['savpdfs', 'Il PDF esportato si apre in SavPdfs, da firmare, unire o modificare.', 'The exported PDF opens in SavPdfs, to sign, merge or edit.'], ['savconverter', 'I documenti .savdoc, Word e OpenDocument diventano PDF, ePub o Markdown in SavConverter, con gli stessi convertitori di qui.', '.savdoc, Word and OpenDocument documents become PDF, ePub or Markdown in SavConverter, with the same converters as here.'], ['savscores', 'La prima pagina di uno spartito entra nel testo dalla finestra «Inserisci media», e si ridisegna se lo cambi.', 'The first page of a score goes into the text from the Insert media window, and redraws if you change it.']],
    'savspreadsheets' => [['savdocuments', 'I numeri qui, la relazione che li racconta in SavDocuments: lo stesso modo di condividere, commentare e tornare alle versioni.', 'The figures here, the report that tells them in SavDocuments: the same way of sharing, commenting and going back to versions.'], ['savpresentations', 'I grafici dei tuoi dati, poi le slide che li presentano.', 'The charts of your data, then the slides that present them.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.', 'Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.'], ['savdiagrams', 'Un diagramma di SavDiagrams dalla finestra «Inserisci media», che resta collegato.', 'A SavDiagrams diagram from the Insert media window, which stays linked.'], ['savwhiteboard', 'Una lavagna di SavWhiteboard dalla finestra «Inserisci media»: resta collegata e si aggiorna.', 'A SavWhiteboard board from the Insert media window: it stays linked and updates.'], ['savbooks', 'Celle come tabella o un grafico in un libro, che si aggiornano dal foglio.', 'Cells as a table or a chart in a book, refreshed from the sheet.'], ['savnotes', 'Un grafico entra in SavNotebooks come immagine, dalla finestra «Inserisci media».', 'A chart goes into SavNotebooks as a picture, from the Insert media window.'], ['savforms', 'Un grafico entra in SavForms come immagine, dalla finestra «Inserisci media».', 'A chart goes into SavForms as a picture, from the Insert media window.'], ['savnewsletters', 'Un grafico entra in SavNewsletters come immagine, dalla finestra «Inserisci media».', 'A chart goes into SavNewsletters as a picture, from the Insert media window.'], ['savpdfs', 'Un grafico entra in SavPdfs come immagine, dalla finestra «Inserisci media».', 'A chart goes into SavPdfs as a picture, from the Insert media window.'], ['savconverter', 'I fogli .savspr, Excel e CSV diventano JSON, ODS o altri formati in SavConverter, letti come qui.', '.savspr, Excel and CSV sheets become JSON, ODS or other formats in SavConverter, read as here.']],
    'savbooks' => [['savdocuments', 'Scrivi in SavDocuments, poi apri il documento qui: i titoli diventano capitoli, con le loro immagini e note.', 'Write in SavDocuments, then open the document here: headings become chapters, with their pictures and notes.'], ['savnotes', 'Gli appunti e la scaletta a mano, prima di scrivere il libro.', 'Handwritten notes and the outline, before writing the book.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.', 'Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.'], ['savdiagrams', 'Un diagramma di SavDiagrams dalla finestra «Inserisci media», che resta collegato.', 'A SavDiagrams diagram from the Insert media window, which stays linked.'], ['savwhiteboard', 'Una lavagna di SavWhiteboard dalla finestra «Inserisci media»: resta collegata e si aggiorna.', 'A SavWhiteboard board from the Insert media window: it stays linked and updates.'], ['savspreadsheets', 'Celle come tabella o un grafico di SavSpreadsheets, dalla finestra «Inserisci media», che si aggiornano dal foglio.', 'Cells as a table or a SavSpreadsheets chart, from the Insert media window, refreshed from the sheet.'], ['savpdfs', 'Il PDF esportato si apre in SavPdfs, da firmare, unire o modificare.', 'The exported PDF opens in SavPdfs, to sign, merge or edit.'], ['savconverter', 'Un libro .savboo diventa ePub, Word o PDF in SavConverter, e un ePub diventa un libro.', 'A .savboo book becomes ePub, Word or PDF in SavConverter, and an ePub becomes a book.'], ['savscores', 'Un esempio musicale nel libro: la prima pagina di uno spartito, sempre aggiornata.', 'A musical example in the book: the first page of a score, always up to date.']],
    'savpresentations' => [['savdocuments', 'Lo stesso modo di condividere e commentare; tabelle e grafici di SavSpreadsheets entrano in tutti e due.', 'The same way of sharing and commenting; SavSpreadsheets tables and charts go into both.'], ['savwhiteboard', 'L’idea abbozzata alla lavagna, poi messa in ordine nelle slide.', 'The idea sketched on the board, then put in order on the slides.'], ['savdiagrams', 'Un diagramma di SavDiagrams sulla slide, dalla finestra «Inserisci media»: resta collegato e si ridisegna se lo cambi.', 'A SavDiagrams diagram on the slide, from the Insert media window: it stays linked and redraws if you change it.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.', 'Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.'], ['savspreadsheets', 'Celle come tabella o un grafico di SavSpreadsheets, dalla finestra «Inserisci media», che si aggiornano dal foglio.', 'Cells as a table or a SavSpreadsheets chart, from the Insert media window, refreshed from the sheet.'], ['savpdfs', 'Il PDF esportato si apre in SavPdfs, da firmare, unire o modificare.', 'The exported PDF opens in SavPdfs, to sign, merge or edit.'], ['savconverter', 'Le presentazioni .savpre e PowerPoint diventano PDF, OpenDocument o immagini delle slide in SavConverter.', '.savpre and PowerPoint presentations become PDF, OpenDocument or pictures of the slides in SavConverter.'], ['savscores', 'Uno spartito in una slide, dalla finestra «Inserisci media»: resta collegato e si aggiorna.', 'A score on a slide, from the Insert media window: it stays linked and updates.'], ['savchats', 'Con «Invia in SavChats» il file parte nella chat che scegli, nel suo formato.', 'With “Send in SavChats” the file goes to the chat you choose, in its own format.']],
    'savschedules' => [['savcalendar', 'La data scelta e i posti prenotati entrano nel calendario; dal calendario nasce un sondaggio.', 'The chosen date and booked slots go into the calendar; a poll can start from the calendar.'], ['savtasks', 'I sondaggi ancora da decidere compaiono tra le cose da fare.', 'Polls still to decide show among the things to do.'], ['savinvites', 'Accanto alla data scelta, «Crea un invito»: SavInvites si apre con titolo, data e luogo del sondaggio.', 'Next to the chosen date, “Make an invitation”: SavInvites opens with the title, date and place of the poll.'], ['savclasses', 'I colloqui con le famiglie nascono da una classe di SavClasses, già intitolati.', 'Parent-teacher interviews start from a SavClasses class, already titled.']],
    'savcalendar' => [['savschedules', 'Date scelte e posti prenotati compaiono da soli.', 'Chosen dates and booked slots show up by themselves.'], ['savtasks', 'Le attività con scadenza sono nel giorno giusto.', 'Tasks with a due day sit on the right day.'], ['savforms', 'Le scadenze dei moduli, che si chiudono da soli.', 'The deadlines of forms, which close by themselves.'], ['savnewsletters', 'Le newsletter programmate, nel giorno in cui partiranno.', 'Planned newsletters, on the day they will go out.'], ['savcontacts', 'I compleanni dei contatti, con gli anni che compiono.', 'The birthdays of your contacts, with the age they turn.'], ['savconverter', 'iCalendar, CSV e .savcal convertiti l’uno nell’altro in SavConverter, come li legge SavCalendar.', 'iCalendar, CSV and .savcal converted into each other in SavConverter, as SavCalendar reads them.'], ['savtrackers', 'I viaggi, le ricette e gli altri elementi con una data di SavTrackers, in un livello da accendere o spegnere.', 'The trips, recipes and other items with a date of SavTrackers, in a layer to turn on or off.'], ['savinvites', 'Gli inviti di SavInvites in un livello tutto loro; da un evento o da un compleanno, «Crea un invito in SavInvites».', 'SavInvites invitations in a layer of their own; from an event or a birthday, “Make an invitation in SavInvites”.'], ['savclasses', 'Le scadenze dei compiti delle tue classi, nel colore della classe, nel livello SavClasses.', 'The due dates of the assignments of your classes, in the colour of the class, in the SavClasses layer.']],
    'savtasks' => [['savcalendar', 'Le attività con scadenza compaiono nel calendario.', 'Tasks with a due day show in the calendar.'], ['savschedules', 'Un’attività può diventare un sondaggio; i sondaggi da decidere arrivano qui.', 'A task can become a poll; polls to decide arrive here.'], ['savspreadsheets', 'Il tempo tracciato, con ore e importi, si apre come foglio di calcolo.', 'The time tracked, with hours and amounts, opens as a spreadsheet.'], ['savconverter', 'Una lista .savtas diventa CSV, Markdown o testo in SavConverter, e un elenco puntato una lista.', 'A .savtas list becomes CSV, Markdown or text in SavConverter, and a bulleted list a list.'], ['savclasses', 'La sezione Da SavClasses: i compiti da consegnare e i lavori da correggere.', 'The From SavClasses section: the assignments to hand in and the work to correct.']],
    'savforms' => [['savcalendar', 'La scadenza del modulo è nel calendario, e a quell’ora il modulo si chiude.', 'The deadline of the form is in the calendar, and at that time the form closes.'], ['savschedules', 'Per scegliere una data meglio un sondaggio di SavSchedules: stesso account.', 'To pick a date, a SavSchedules poll is better: same account.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media».', 'Pictures from your drive in the Insert media window.'], ['savdiagrams', 'Un diagramma di SavDiagrams dalla finestra «Inserisci media», come immagine.', 'A SavDiagrams diagram from the Insert media window, as a picture.'], ['savwhiteboard', 'Una lavagna di SavWhiteboard dalla finestra «Inserisci media», come immagine.', 'A SavWhiteboard board from the Insert media window, as a picture.'], ['savspreadsheets', 'Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media».', 'A SavSpreadsheets chart as a picture, from the Insert media window.'], ['savclasses', 'Un quiz allegato a un compito di SavClasses: il punteggio diventa il voto.', 'A quiz attached to a SavClasses assignment: the score becomes the grade.']],
    'savwhiteboard' => [['savnotes', 'Stessi strumenti di scrittura a mano, ma su fogli di quaderno.', 'The same handwriting tools, but on notebook sheets.'], ['savpresentations', 'Dallo schizzo alla slide.', 'From the sketch to the slide.'], ['savdiagrams', 'Dallo schizzo al diagramma: il menu ⋮ trasforma la lavagna in un diagramma pulito.', 'From the sketch to the diagram: the ⋮ menu turns the board into a clean diagram.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.', 'Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.'], ['savspreadsheets', 'Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media».', 'A SavSpreadsheets chart as a picture, from the Insert media window.'], ['savdocuments', 'Una lavagna entra in SavDocuments dalla finestra «Inserisci media», e resta collegata.', 'A board goes into SavDocuments from the Insert media window, and stays linked.'], ['savbooks', 'Una lavagna entra in SavBooks dalla finestra «Inserisci media», e resta collegata.', 'A board goes into SavBooks from the Insert media window, and stays linked.'], ['savforms', 'Una lavagna entra in SavForms dalla finestra «Inserisci media», come immagine.', 'A board goes into SavForms from the Insert media window, as a picture.'], ['savnewsletters', 'Una lavagna entra in SavNewsletters dalla finestra «Inserisci media», come immagine.', 'A board goes into SavNewsletters from the Insert media window, as a picture.'], ['savpdfs', 'Una lavagna entra in SavPdfs dalla finestra «Inserisci media», come immagine.', 'A board goes into SavPdfs from the Insert media window, as a picture.'], ['savconverter', 'Una lavagna .savwhi diventa PNG, SVG, PDF o un diagramma in SavConverter.', 'A .savwhi board becomes PNG, SVG, PDF or a diagram in SavConverter.']],
    'savdiagrams' => [['savwhiteboard', 'Lo schizzo fatto alla lavagna diventa un diagramma, con le sue forme, i testi e le frecce.', 'The sketch made on the board becomes a diagram, with its shapes, texts and arrows.'], ['savdocuments', 'Inserisci un diagramma in un documento, come immagine nitida.', 'Insert a diagram into a document, as a sharp picture.'], ['savpresentations', 'Lo schema giusto sulla slide giusta.', 'The right scheme on the right slide.'], ['savspreadsheets', 'Un diagramma entra in SavSpreadsheets dalla finestra «Inserisci media», e resta collegato.', 'A diagram goes into SavSpreadsheets from the Insert media window, and stays linked.'], ['savbooks', 'Un diagramma entra in SavBooks dalla finestra «Inserisci media», e resta collegato.', 'A diagram goes into SavBooks from the Insert media window, and stays linked.'], ['savnotes', 'Un diagramma entra in SavNotebooks dalla finestra «Inserisci media», e resta collegato.', 'A diagram goes into SavNotebooks from the Insert media window, and stays linked.'], ['savforms', 'Un diagramma entra in SavForms dalla finestra «Inserisci media», come immagine.', 'A diagram goes into SavForms from the Insert media window, as a picture.'], ['savnewsletters', 'Un diagramma entra in SavNewsletters dalla finestra «Inserisci media», come immagine.', 'A diagram goes into SavNewsletters from the Insert media window, as a picture.'], ['savpdfs', 'Un diagramma entra in SavPdfs dalla finestra «Inserisci media», come immagine.', 'A diagram goes into SavPdfs from the Insert media window, as a picture.'], ['savdrive', 'Un diagramma del drive si apre qui e si risalva con un tocco.', 'A diagram of the drive opens here and is saved back with one press.'], ['savconverter', 'Un diagramma .savdia o un file draw.io diventa PNG, SVG o PDF in SavConverter.', 'A .savdia diagram or a draw.io file becomes PNG, SVG or PDF in SavConverter.']],
    'savnotes' => [['savwhiteboard', 'Quando un foglio non basta, una lavagna senza bordi.', 'When a sheet is not enough, a board without edges.'], ['savdocuments', 'Gli appunti a mano qui, il testo da scrivere in SavDocuments: lo stesso account.', 'Handwritten notes here, the text to write in SavDocuments: the same account.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.', 'Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.'], ['savdiagrams', 'Un diagramma di SavDiagrams dalla finestra «Inserisci media», che resta collegato.', 'A SavDiagrams diagram from the Insert media window, which stays linked.'], ['savspreadsheets', 'Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media».', 'A SavSpreadsheets chart as a picture, from the Insert media window.'], ['savconverter', 'Un quaderno .savnot diventa PDF o immagini in SavConverter, e un PDF diventa un quaderno.', 'A .savnot notebook becomes PDF or pictures in SavConverter, and a PDF becomes a notebook.'], ['savscores', 'Uno spartito su un foglio del quaderno, da annotare a mano.', 'A score on a sheet of the notebook, to mark up by hand.']],
    'savnewsletters' => [['savcalendar', 'Gli invii programmati compaiono nel calendario.', 'Planned sendings show in the calendar.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media».', 'Pictures from your drive in the Insert media window.'], ['savdiagrams', 'Un diagramma di SavDiagrams dalla finestra «Inserisci media», come immagine.', 'A SavDiagrams diagram from the Insert media window, as a picture.'], ['savwhiteboard', 'Una lavagna di SavWhiteboard dalla finestra «Inserisci media», come immagine.', 'A SavWhiteboard board from the Insert media window, as a picture.'], ['savspreadsheets', 'Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media».', 'A SavSpreadsheets chart as a picture, from the Insert media window.']],
    'savmail' => [['savcalendar', 'Lo stesso account di calendario, attività e sondaggi: un accesso per tutti.', 'The same account as the calendar, tasks and polls: one sign-in for all.'], ['savcontacts', 'Mentre scrivi un indirizzo, i destinatari suggeriti dalla rubrica di SavContacts.', 'As you type an address, recipients suggested from the SavContacts address book.']],
    'savphotos' => [['savdrive', 'Le foto sono file del drive, nella cartella SavPhotos: stesso account, stesso spazio; gli album del Vault stanno nel Vault del drive.', 'The photos are files of the drive, in the SavPhotos folder: same account, same space; Vault albums live in the Vault of the drive.'], ['savcontacts', 'Ogni persona riconosciuta si collega a un contatto, e il nome resta lo stesso nelle due app.', 'Each person recognised is linked to a contact, and the name stays the same in both apps.'], ['savbooks', 'Le foto tra i capitoli dell’e-book.', 'Photos between the chapters of the e-book.'], ['savdocuments', 'Le foto nel documento.', 'Photos in the document.'], ['savforms', 'Una foto nel modulo, accanto alle domande.', 'A photo in the form, next to the questions.'], ['savnewsletters', 'Le foto nel testo della newsletter.', 'Photos in the text of the newsletter.'], ['savnotes', 'Le foto nelle pagine dei quaderni.', 'Photos in the pages of the notebooks.'], ['savpdfs', 'Una foto dentro le pagine del PDF.', 'A photo inside the pages of the PDF.'], ['savpresentations', 'Le foto migliori nelle slide.', 'The best photos in the slides.'], ['savspreadsheets', 'Una foto nel foglio, sopra le celle.', 'A photo in the sheet, over the cells.'], ['savwhiteboard', 'Le foto sulla lavagna, da spostare e annotare.', 'Photos on the whiteboard, to move and mark up.'], ['savconverter', 'Dal menu di una foto o di un video, «Converti con SavConverter»: in JPG, PNG, PDF o in una GIF animata.', 'From the menu of a photo or a video, «Convert with SavConverter»: into JPG, PNG, PDF or an animated GIF.'], ['savcompresser', 'Dal menu di una foto o di un video, o dalla barra di quelli scelti, «Comprimi con SavCompresser»: lo stesso scatto, più leggero.', 'From the menu of a photo or a video, or the bar of the chosen ones, «Compress with SavCompresser»: the same shot, lighter.'], ['savchats', 'Una foto o un video si invia in una chat di SavChats, cifrato.', 'A photo or a video is sent in a SavChats chat, encrypted.']],
    'savpodcasts' => [['savreads', 'La stessa idea per gli articoli: i feed dei siti e quello che salvi da leggere dopo.', 'The same idea for articles: the feeds of sites and what you save to read later.']],
    'savcontacts' => [['savphotos', 'Le persone riconosciute in SavPhotos sono i tuoi contatti: il nome cambiato qui cambia anche lì.', 'The people recognised in SavPhotos are your contacts: a name changed here changes there too.'], ['savmail', 'Mentre scrivi a qualcuno, SavMail ti suggerisce i destinatari dalla rubrica.', 'As you write to someone, SavMail suggests the recipients from the address book.'], ['savcalendar', 'I compleanni dei contatti compaiono nel calendario, con gli anni che compiono.', 'The birthdays of the contacts show in the calendar, with the age they turn.'], ['savconverter', 'vCard, CSV di Google e Outlook e .savcon convertiti l’uno nell’altro in SavConverter, come li legge SavContacts.', 'vCard, Google and Outlook CSV and .savcon converted into each other in SavConverter, as SavContacts reads them.'], ['savinvites', 'Accanto al compleanno di un contatto, «Organizza una festa in SavInvites».', 'Next to the birthday of a contact, “Plan a party in SavInvites”.'], ['savchats', 'Un contatto può avere il suo ID SavChats, e da SavChats lo inviti per email.', 'A contact can have its SavChats ID, and from SavChats you invite them by email.']],
    'savpdfs' => [['savdrive', 'Un PDF di SavDrive si apre qui con un tocco, e modificato torna al suo posto.', 'A PDF of SavDrive opens here with one press, and once edited goes back to its place.'], ['savdocuments', 'Il PDF di un documento, da rileggere, firmare o unire ad altri.', 'The PDF of a document, to read again, sign or merge with others.'], ['savnotes', 'Gli appunti su un PDF, scritti a mano in un quaderno.', 'Notes on a PDF, handwritten in a notebook.'], ['savdiagrams', 'Un diagramma di SavDiagrams dalla finestra «Inserisci media», come immagine.', 'A SavDiagrams diagram from the Insert media window, as a picture.'], ['savwhiteboard', 'Converti in SavWhiteboard: le pagine affiancate su una lavagna, da commentare.', 'Convert to SavWhiteboard: the pages side by side on a board, to comment them.'], ['savspreadsheets', 'Converti in SavSpreadsheets (sperimentale): le tabelle come foglio di calcolo.', 'Convert to SavSpreadsheets (experiment): the tables as a spreadsheet.'], ['savpresentations', 'Converti in SavPresentations: ogni pagina una slide, da presentare.', 'Convert to SavPresentations: each page a slide, to present it.'], ['savbooks', 'Converti in SavBooks: il testo come libro, i titoli come capitoli.', 'Convert to SavBooks: the text as a book, its titles as chapters.'], ['savconverter', 'Lo strumento «Converti con SavConverter» porta il PDF in Word, testo o immagini, o lo rende ricercabile.', 'The «Convert with SavConverter» tool turns the PDF into Word, text or pictures, or makes it searchable.'], ['savcompresser', 'Un PDF ridotto in SavCompresser, con quattro livelli di qualità, si apre qui con un tocco.', 'A PDF made smaller in SavCompresser, at one of four quality levels, opens here with one press.'], ['savchats', 'Un PDF si invia in una chat di SavChats, e un PDF ricevuto in chat si apre qui.', 'A PDF is sent in a SavChats chat, and a PDF received in a chat opens here.']],
    'savreads' => [['savpodcasts', 'La stessa idea, testo invece di audio: i feed, il punto in cui eri rimasto, lo stesso account.', 'The same idea, text instead of audio: the feeds, where you stopped, the same account.'], ['savnotes', 'Gli appunti su un articolo, con le sue evidenziazioni, in un quaderno.', 'Notes on an article, with its highlights, in a notebook.'], ['savtasks', 'Un articolo da leggere diventa un’attività.', 'An article to read becomes a task.']],
    'savsplits' => [['savcalendar', 'Lo stesso account del calendario: il viaggio è lì, le sue spese qui.', 'The same account as the calendar: the trip is there, its expenses here.'], ['savtrackers', 'Un viaggio di SavTrackers apre il suo gruppo di spese, già con il nome e le persone.', 'A SavTrackers trip opens its own group of expenses, already with the name and the people.'], ['savinvites', 'Dagli ospiti di un invito di SavInvites nasce un gruppo con chi viene.', 'The guests of a SavInvites invitation become a group with who comes.']],
    'savconverter' => [['savdrive', 'Dal menu di un file di SavDrive, o di più file selezionati, «Converti con SavConverter»; i risultati si salvano nella cartella SavConverter.', 'From the menu of a SavDrive file, or of several selected files, «Convert with SavConverter»; the results are saved in the SavConverter folder.'], ['savphotos', 'Una foto o un video di SavPhotos diventa JPG, PNG, PDF, una GIF animata o un altro formato, dal menu del visualizzatore.', 'A SavPhotos photo or video becomes JPG, PNG, PDF, an animated GIF or another format, from the menu of the viewer.'], ['savpdfs', 'Dagli strumenti di SavPdfs un PDF arriva qui e diventa Word, testo, immagini o un PDF in cui cercare; un PDF fatto qui si apre in SavPdfs.', 'From the tools of SavPdfs a PDF comes here and becomes Word, text, pictures or a PDF you can search; a PDF made here opens in SavPdfs.'], ['savdocuments', 'Gli stessi convertitori di SavDocuments: Word, OpenDocument, RTF, Markdown, HTML ed ePub, da e verso .savdoc; il risultato si apre in SavDocuments.', 'The same converters as SavDocuments: Word, OpenDocument, RTF, Markdown, HTML and ePub, to and from .savdoc; the result opens in SavDocuments.'], ['savspreadsheets', 'Excel, OpenDocument, CSV, TSV e JSON letti e scritti come fa SavSpreadsheets, da e verso .savspr.', 'Excel, OpenDocument, CSV, TSV and JSON read and written as SavSpreadsheets does, to and from .savspr.'], ['savpresentations', 'PowerPoint e OpenDocument con gli importatori di SavPresentations, da e verso .savpre; le slide anche come PDF o immagini.', 'PowerPoint and OpenDocument with the importers of SavPresentations, to and from .savpre; the slides as PDF or pictures too.'], ['savbooks', 'Un documento o un ePub diventa un libro .savboo, e un libro diventa ePub, Word o PDF.', 'A document or an ePub becomes a .savboo book, and a book becomes ePub, Word or PDF.'], ['savwhiteboard', 'Una lavagna diventa PNG, SVG o PDF, oppure un diagramma di SavDiagrams.', 'A board becomes PNG, SVG or PDF, or a SavDiagrams diagram.'], ['savdiagrams', 'Un diagramma, o un file draw.io, diventa PNG, SVG o PDF; un file draw.io diventa un diagramma .savdia.', 'A diagram, or a draw.io file, becomes PNG, SVG or PDF; a draw.io file becomes a .savdia diagram.'], ['savnotes', 'Un quaderno diventa PDF o immagini delle pagine; un PDF diventa un quaderno su cui scrivere.', 'A notebook becomes PDF or pictures of its pages; a PDF becomes a notebook to write on.'], ['savtasks', 'Una lista diventa CSV, Markdown o testo, e un elenco puntato diventa una lista .savtas.', 'A list becomes CSV, Markdown or text, and a bulleted list becomes a .savtas list.'], ['savcontacts', 'vCard, CSV di Google e Outlook e .savcon, letti e scritti come fa SavContacts.', 'vCard, Google and Outlook CSV and .savcon, read and written as SavContacts does.'], ['savcalendar', 'iCalendar, CSV e .savcal, letti e scritti come fa SavCalendar.', 'iCalendar, CSV and .savcal, read and written as SavCalendar does.'], ['savcompresser', 'Lo stesso motore per video e audio, scaricato una volta per tutte e due: un file convertito qui si riduce poi in SavCompresser.', 'The same engine for videos and audio, downloaded once for both: a file converted here is then made smaller in SavCompresser.'], ['savscores', 'Uno spartito .savsco o MusicXML diventa PDF, MIDI o un’immagine per pagina.', 'A .savsco or MusicXML score becomes PDF, MIDI or a picture of each page.']],
    'savcompresser' => [['savdrive', 'Dal menu di un file di SavDrive, o di più file selezionati, «Comprimi con SavCompresser»; i risultati si salvano nella cartella SavCompresser.', 'From the menu of a SavDrive file, or of several selected files, «Compress with SavCompresser»; the results are saved in the SavCompresser folder.'], ['savphotos', 'Una foto o un video di SavPhotos diventa più leggero, dal menu del visualizzatore o dalla barra delle foto scelte.', 'A SavPhotos photo or video gets lighter, from the menu of the viewer or the bar of the chosen photos.'], ['savconverter', 'Lo stesso motore di SavConverter per video, audio e GIF, scaricato una volta per tutte e due le app.', 'The same engine as SavConverter for videos, audio and GIFs, downloaded once for both apps.'], ['savpdfs', 'Un PDF ridotto si apre in SavPdfs con un tocco, da leggere, firmare o modificare.', 'A smaller PDF opens in SavPdfs with one press, to read, sign or edit.'], ['savdocuments', 'Word e OpenDocument più leggeri, con le immagini ridotte; il risultato si apre in SavDocuments.', 'Lighter Word and OpenDocument files, with their pictures made smaller; the result opens in SavDocuments.'], ['savpresentations', 'PowerPoint e OpenDocument con le immagini ridotte, da aprire in SavPresentations.', 'PowerPoint and OpenDocument with their pictures made smaller, to open in SavPresentations.'], ['savspreadsheets', 'Excel e OpenDocument con le immagini ridotte, da aprire in SavSpreadsheets.', 'Excel and OpenDocument with their pictures made smaller, to open in SavSpreadsheets.'], ['savbooks', 'Un EPUB più leggero, con le immagini ridotte, si apre in SavBooks.', 'A lighter EPUB, with its pictures made smaller, opens in SavBooks.']],
    'savauthenticator' => [['savdrive', 'I codici sono cifrati con la chiave del Vault di SavDrive: lo stesso PIN e la stessa password di ripristino, e nemmeno il server li può leggere.', 'The codes are encrypted with the key of the SavDrive Vault: the same PIN and the same recovery password, and not even the server can read them.']],
    'savdiary' => [['savdrive', 'Le pagine e le foto sono cifrate con la chiave del Vault di SavDrive: lo stesso PIN e la stessa password di ripristino, e nemmeno il server le può leggere.', 'The pages and photos are encrypted with the key of the SavDrive Vault: the same PIN and the same recovery password, and not even the server can read them.']],
    'savscores' => [['savdocuments', 'La prima pagina di uno spartito entra in un documento e resta collegata: cambi lo spartito qui, il documento si aggiorna.', 'The first page of a score goes into a document and stays linked: change the score here and the document updates.'], ['savpresentations', 'Lo stesso spartito in una slide, per la lezione o il concerto.', 'The same score on a slide, for the lesson or the concert.'], ['savdrive', 'Gli spartiti come file nel drive, accanto alle registrazioni e ai PDF.', 'Scores as files in the drive, next to the recordings and the PDFs.'], ['savconverter', 'Uno spartito diventa PDF, MIDI o immagini anche in SavConverter, insieme ad altri file.', 'A score becomes PDF, MIDI or pictures in SavConverter too, with other files.']],
    'savtrackers' => [['savcalendar', 'Gli elementi con una data compaiono da soli in SavCalendar, in un livello tutto loro; e un viaggio diventa un evento di uno dei tuoi calendari.', 'Items with a date show up in SavCalendar by themselves, in a layer of their own; and a trip becomes an event in one of your calendars.'], ['savsplits', 'Le spese di un viaggio in un gruppo di SavSplits, con il nome e le persone del viaggio, collegato dal viaggio.', 'The expenses of a trip in a SavSplits group, with the name and the people of the trip, linked from the trip.'], ['savtasks', 'La lista della spesa delle ricette diventa una lista di SavTasks, da spuntare al supermercato.', 'The shopping list of the recipes becomes a SavTasks list, to tick off at the shop.'], ['savdrive', 'Backup .savtra e tabelle nel drive, e le foto scelte da SavDrive e SavPhotos con «Inserisci media».', '.savtra backups and tables in the drive, and photos chosen from SavDrive and SavPhotos with Insert media.'], ['savdocuments', 'Un elemento diventa un documento, con titoli, elenchi e la tabella dei giorni, da impaginare o stampare.', 'An item becomes a document, with headings, lists and the table of the days, to lay out or print.'], ['savinvites', 'Da una ricetta una cena, da un viaggio una festa: l’invito parte già compilato.', 'From a recipe a dinner, from a trip a party: the invitation starts already filled in.']],
    'savinvites' => [['savcalendar', 'Gli inviti che mandi e quelli a cui rispondi compaiono in SavCalendar, nel colore dell’invito; da un evento o da un compleanno del calendario nasce un invito già compilato.', 'The invitations you send and the ones you answer show in SavCalendar, in the colour of the invitation; an event or a birthday of the calendar becomes an invitation already filled in.'], ['savschedules', 'Nessuna data ancora? Un sondaggio di SavSchedules la trova con gli ospiti, e la data scelta diventa un invito.', 'No date yet? A SavSchedules poll finds it with the guests, and the chosen date becomes an invitation.'], ['savcontacts', 'Accanto al compleanno di un contatto, «Organizza una festa in SavInvites».', 'Next to the birthday of a contact, “Plan a party in SavInvites”.'], ['savsplits', 'Dagli ospiti un gruppo di SavSplits con il nome dell’evento e chi viene, per dividere le spese.', 'From the guests, a SavSplits group with the name of the event and who comes, to split the costs.'], ['savmail', 'Scrivi a un ospite in SavMail dal suo menu.', 'Write to a guest in SavMail from their menu.'], ['savdrive', 'Un file .savinv nel drive si apre qui e diventa una nuova bozza.', 'A .savinv file in the drive opens here and becomes a new draft.'], ['savclasses', 'Dal menu di una classe, «Crea un invito per la classe», per chi insegna.', 'From the menu of a class, “Make an invitation for the class”, for the teachers.'], ['savtrackers', 'Da un elemento nasce un invito: una cena da una ricetta, una festa da un viaggio.', 'An item becomes an invitation: a dinner from a recipe, a party from a trip.']],
    'savclasses' => [['savdrive', 'Ogni file allegato o consegnato va nel SavDrive di chi lo carica, in una cartella per classe; «Da SavDrive» allega i file che hai già.', 'Every file attached or handed in goes into the SavDrive of whoever uploads it, in a folder for each class; «From SavDrive» attaches the files you already have.'], ['savcalendar', 'Le scadenze dei compiti nel calendario, nel colore della classe, con una spunta quando sono consegnati.', 'The due dates of the assignments in the calendar, in the colour of the class, with a tick once handed in.'], ['savtasks', 'I compiti da consegnare e i lavori da correggere tra le cose da fare, anche in Oggi e In arrivo.', 'The assignments to hand in and the work to correct among the things to do, in Today and Upcoming too.'], ['savforms', 'Un modulo o un quiz di SavForms allegato a un compito: il punteggio di ogni studente diventa il voto con un tocco.', 'A SavForms form or quiz attached to an assignment: each student’s score becomes the grade with one press.'], ['savdocuments', 'Un documento, un foglio o una presentazione nuovi nascono dentro il compito, anche come copia per ogni studente.', 'A new document, sheet or presentation is born inside the assignment, also as a copy for each student.'], ['savmail', '«Scrivi alla classe» apre SavMail con gli studenti in copia nascosta.', '«Write to the class» opens SavMail with the students in blind copy.'], ['savcontacts', 'Le persone della classe in un gruppo della rubrica, con il nome della classe.', 'The people of the class in a group of the address book, named as the class.'], ['savspreadsheets', 'Il registro dei voti in CSV si apre in SavSpreadsheets appena scaricato.', 'The register of grades as CSV opens in SavSpreadsheets as soon as it is downloaded.'], ['savschedules', 'I colloqui con le famiglie: un foglio di posti già intitolato con la classe, da condividere.', 'Parent-teacher interviews: a sheet of slots already titled with the class, to share.'], ['savinvites', 'Un invito per la classe, già intitolato: per una riunione, una gita, una festa.', 'An invitation for the class, already titled: for a meeting, a trip, a party.']],
    'savchats' => [['savdrive', 'Un file di SavDrive si invia in una chat, e un file ricevuto si salva in SavDrive; i messaggi si aprono con lo stesso PIN del Vault.', 'A SavDrive file is sent in a chat, and a file received is saved in SavDrive; the messages open with the same PIN of the Vault.'], ['savcontacts', 'Inviti a SavChats chi è nella rubrica, e un contatto della chat si salva in SavContacts con il suo ID.', 'Invite to SavChats whoever is in the address book, and a chat contact is saved in SavContacts with its ID.'], ['savmail', 'L’invito con il tuo ID parte da SavMail, già scritto.', 'The invitation with your ID leaves from SavMail, already written.'], ['savpdfs', 'Un PDF ricevuto si apre in SavPdfs, e da SavPdfs un PDF si invia in una chat.', 'A PDF received opens in SavPdfs, and from SavPdfs a PDF is sent in a chat.'], ['savdocuments', 'Documenti, fogli di calcolo e presentazioni ricevuti si aprono nelle loro app, e dalle loro app si inviano in una chat.', 'Documents, spreadsheets and presentations received open in their apps, and from their apps they are sent in a chat.'], ['savphotos', 'Foto e video di SavPhotos inviati in una chat con «Invia in SavChats».', 'Photos and videos of SavPhotos sent in a chat with “Send in SavChats”.'], ['savconverter', 'Un file ricevuto si converte con SavConverter: un HEIC in JPG, un Word in PDF.', 'A file received is converted with SavConverter: a HEIC to JPG, a Word file to PDF.'], ['savcompresser', 'Un video o un PDF troppo grande si riduce con SavCompresser prima di inviarlo.', 'A video or a PDF that is too big is made smaller with SavCompresser before sending it.']],
];

// what makes each app its own, shown by name in "What you can do": [nome it, testo it, name en, text en]
$signature = [
    'savdrive' => [
        ['File temporanei', 'Un link che scade da solo — un’ora, una settimana, fino a un anno — con password, limite di download e un’email a ogni scaricamento.', 'Temporary files', 'A link that expires by itself — an hour, a week, up to a year — with a password, a download limit and an email at every download.'],
        ['Rilascio programmato', 'Un link condiviso che si apre solo all’ora che scegli: fino ad allora mostra soltanto il nome e il messaggio che decidi tu.', 'Scheduled release', 'A share link that opens only at the time you choose: until then it shows just the name and the message you set.'],
        ['Vault', 'Una cassaforte dove file e nomi sono cifrati nel tuo browser: si apre con un PIN, e nemmeno il server può leggerla.', 'Vault', 'A vault where files and names are encrypted in your browser: it opens with a PIN, and not even the server can read it.'],
        ['Foto e video, come SavPhotos', 'Le tue foto per giorno, in album, con un backup che salta quelle che hai già: SavPhotos vive dentro il drive.', 'Photos and videos, like SavPhotos', 'Your photos by day, in albums, with a backup that skips the ones you already have: SavPhotos lives inside the drive.'],
        ['I file di SavOffice nascono qui', 'Crei documenti, fogli, presentazioni e altro nel drive e li apri nella loro app con un tocco; il tasto a forma di nuvola li risalva qui.', 'SavOffice files are born here', 'Create documents, sheets, presentations and more in the drive and open them in their app with one press; the cloud button saves them back here.'],
        ['Guarda dentro gli archivi', 'Vedi cosa c’è in uno ZIP, TAR o RAR senza estrarlo: si legge solo l’indice.', 'Look inside archives', 'See what is in a ZIP, TAR or RAR without extracting it: only the index is read.'],
    ],
    'savdocuments' => [
        ['Prima la pagina', 'Gli strumenti compaiono solo quando servono: scrivi senza ingombri.', 'The page first', 'The tools appear only when you need them: write without the clutter.'],
        ['Anche offline', 'Scrivi senza connessione; le modifiche partono appena torna la rete.', 'Offline too', 'Write with no connection; the changes go out as soon as the network is back.'],
        ['Apre e salva i file Word', '.docx che entrano ed escono, insieme a PDF, EPUB, Markdown e pagina web.', 'Opens and saves Word files', '.docx in and out, together with PDF, EPUB, Markdown and web page.'],
        ['In più persone', 'Modifiche in contemporanea, commenti e versioni a cui tornare.', 'Together', 'Live editing, comments and versions to go back to.'],
        ['Tutto dentro il testo', 'Tabelle, immagini, grafici, schemi, forme, formule e codici QR.', 'Everything in the text', 'Tables, images, charts, diagrams, shapes, formulas and QR codes.'],
        ['43 modelli pronti', 'Pagine da A6 ad A3, margini trascinabili, intestazioni, note e sommario.', '43 ready templates', 'Pages from A6 to A3, draggable margins, headers, notes and a table of contents.'],
    ],
    'savspreadsheets' => [
        ['Calcola mentre scrivi', 'Si apre subito; più di 250 funzioni con suggerimenti mentre digiti.', 'Computes as you type', 'Opens at once; more than 250 functions with hints as you type.'],
        ['Apre Excel e LibreOffice', 'I file .xlsx, .xls e .ods con le loro formule e il loro aspetto.', 'Opens Excel and LibreOffice', '.xlsx, .xls and .ods files with their formulas and their look.'],
        ['Vedi dov’è chi lavora con te', 'Le modifiche in contemporanea, con la cella su cui è ciascuno.', 'See where your co-workers are', 'Live editing, with the cell each person is on.'],
        ['Dati in ordine', 'Righe e colonne bloccate, celle unite, filtri, ordinamento e riempimento a serie.', 'Data in order', 'Frozen rows and columns, merged cells, filters, sorting and series fill.'],
        ['Numeri che si capiscono', 'Formati, formattazione condizionale, convalida con elenchi e caselle, grafici.', 'Numbers that read well', 'Formats, conditional formatting, validation with lists and checkboxes, charts.'],
        ['Condivisione per foglio', '17 modelli, permessi per ogni foglio e celle protette.', 'Sharing per sheet', '17 templates, rules for each sheet and protected cells.'],
    ],
    'savbooks' => [
        ['Da un documento a un libro', 'Parti da SavDocuments, da un .savdoc o da un Word: diventa un libro da solo.', 'From a document to a book', 'Start from SavDocuments, a .savdoc or a Word file: it becomes a book by itself.'],
        ['La copertina si disegna', 'Sei grafiche pronte o una tua immagine a 1600 × 2560 pixel.', 'The cover draws itself', 'Six ready designs or a picture of your own at 1600 × 2560 pixels.'],
        ['Pronto per i negozi', 'EPUB 3 pronto da pubblicare, più PDF, .savboo e Word.', 'Ready for the shops', 'EPUB 3 ready to publish, plus PDF, .savboo and Word.'],
        ['Capitoli da trascinare', 'Un elenco con le parole di ognuno e l’etichetta «Capitolo uno».', 'Chapters you drag', 'A list with each one’s word count and a “Chapter One” label.'],
        ['Fatto dai dati del libro', 'Frontespizio, colophon, dedica, indice e note; anteprima su telefono, e-reader e tablet.', 'Made from the book’s data', 'Title page, colophon, dedication, contents and notes; preview on phone, e-reader and tablet.'],
    ],
    'savpresentations' => [
        ['Senza il peso', 'Si apre subito, con temi già belli: niente attesa.', 'Without the weight', 'Opens at once, with themes that already look good: no waiting.'],
        ['Più persone sulla stessa slide', 'Modifiche in contemporanea, commenti e note personali.', 'Several people on one slide', 'Live editing, comments and personal notes.'],
        ['Link usa e getta', 'Per chi deve solo guardare, senza dargli nient’altro.', 'Single-use links', 'For those who only need to look, and nothing more.'],
        ['Anche offline', 'Lavori anche senza connessione.', 'Offline too', 'Work even without a connection.'],
        ['Dentro la slide', 'Grafici, tabelle, icone e ricerca di immagini e video liberi.', 'Inside the slide', 'Charts, tables, icons and a search for free pictures and videos.'],
        ['Esce ovunque', 'PDF, PowerPoint e OpenDocument.', 'Exports anywhere', 'PDF, PowerPoint and OpenDocument.'],
    ],
    'savschedules' => [
        ['Trova la data', 'Sondaggi con sì, se serve e no, e la scelta della data finale.', 'Find the date', 'Polls with yes, if need be and no, and the choice of the final date.'],
        ['Distribuisci i posti', 'Posti unici o per più persone, con un limite a testa; un posto preso è tolto agli altri.', 'Hand out the slots', 'Unique slots or for several people, with a limit each; a taken slot is gone for the others.'],
        ['Rispondere senza account', 'Chi risponde non deve registrarsi; oppure solo chi ha fatto l’accesso.', 'Answer with no account', 'Whoever answers needs no account; or only signed-in people.'],
        ['Nel tuo calendario', 'La data scelta e i posti prenotati finiscono in SavCalendar.', 'In your calendar', 'The chosen date and booked slots land in SavCalendar.'],
        ['Chiaro e ordinato', 'Scadenza, risposte nascoste, codice QR, file .ics, CSV e .savsch.', 'Clear and tidy', 'Deadline, hidden answers, QR code, .ics, CSV and .savsch files.'],
    ],
    'savcalendar' => [
        ['Giorno, settimana, mese, agenda', 'Più calendari, ripetizioni con eccezioni e fusi orari.', 'Day, week, month, agenda', 'Several calendars, repetitions with exceptions and time zones.'],
        ['Eventi da disegnare', 'Trascini e allunghi gli eventi; la settimana come la vuoi tu.', 'Events you draw', 'Drag and stretch events; the week the way you want it.'],
        ['Sul telefono, nei due sensi', 'iPhone, Android, Mac e Thunderbird sincronizzati (CalDAV); un link privato per Google e Outlook.', 'On your phone, both ways', 'iPhone, Android, Mac and Thunderbird in sync (CalDAV); a private link for Google and Outlook.'],
        ['Tutto SavOffice si ritrova qui', 'Sondaggi, posti prenotati, scadenze dei moduli e newsletter programmate.', 'All of SavOffice shows up here', 'Polls, booked slots, form deadlines and planned newsletters.'],
        ['Anche offline', 'File .savcal, .ics e CSV; funziona senza connessione.', 'Offline too', '.savcal, .ics and CSV files; works with no connection.'],
    ],
    'savtasks' => [
        ['Scrivi e capisce', '«domani 15:00 !alta #lavoro» diventa scadenza, priorità ed etichetta.', 'Type and it understands', '“tomorrow 3pm !high #work” becomes due time, priority and label.'],
        ['Ogni lista è una bacheca', 'Colonne tue e schede da trascinare, anche col dito.', 'Every list is a board', 'Columns of your own and cards to drag, with a finger too.'],
        ['Tempo e ore da fatturare', 'Un timer su ogni attività, ore e importi per progetto o cliente.', 'Time and billable hours', 'A timer on every task, hours and amounts by project or client.'],
        ['Promemoria dove sei tu', 'Scadenze con orario, ripetizioni e avvisi via email e nel browser.', 'Reminders where you are', 'Due times, repetitions and alerts by email and in the browser.'],
        ['Dentro SavOffice', 'Le attività nel calendario; un’attività diventa evento o sondaggio.', 'Inside SavOffice', 'Tasks in the calendar; a task becomes an event or a poll.'],
    ],
    'savforms' => [
        ['Quattordici tipi di domande', 'Testi, scelte, scale, stelle, griglie, classifiche, numeri e date, su più pagine.', 'Fourteen kinds of question', 'Texts, choices, scales, stars, grids, rankings, numbers and dates, on several pages.'],
        ['Un grafico per ogni domanda', 'Le risposte una per una, oppure scaricate in CSV.', 'A chart for every question', 'The answers one by one, or downloaded as CSV.'],
        ['Rispondere senza account', 'Si condivide con un link; una risposta a persona, modificabile.', 'Answer with no account', 'Shared with a link; one answer per person, and it can be changed.'],
        ['Si chiude da solo', 'Apertura e scadenza; la scadenza è in SavCalendar.', 'Closes by itself', 'Opening and deadline; the deadline is in SavCalendar.'],
        ['Anche quiz', 'Quiz con punteggio, colori e caratteri a scelta; file .savfor.', 'Quizzes too', 'Quizzes with points, colours and fonts of your own; .savfor files.'],
    ],
    'savwhiteboard' => [
        ['Senza bordi', 'Una lavagna che cresce in ogni direzione mentre lavori.', 'Without edges', 'A board that grows in every direction as you work.'],
        ['La penna sente la pressione', 'Penna, matita, evidenziatore, gomma e puntatore laser.', 'The pen feels the pressure', 'Pen, pencil, highlighter, eraser and laser pointer.'],
        ['Il palmo non disegna', 'Con il pennino scrivi appoggiando la mano; due dita per spostare e ingrandire.', 'The palm doesn’t draw', 'With a stylus you rest your hand as you write; two fingers to move and zoom.'],
        ['Tutto da spostare', 'Testo digitato, foglietti, forme, frecce e immagini da ridimensionare.', 'Everything movable', 'Typed text, sticky notes, shapes, arrows and pictures to resize.'],
        ['Lo sfondo che vuoi', 'Puntini, quadretti o righe su qualsiasi colore, anche nero come a scuola.', 'The background you like', 'Dots, squares or lines on any colour, even black as at school.'],
    ],
    'savdiagrams' => [
        ['I connettori restano attaccati', 'Sposti una forma e le frecce la seguono.', 'Connectors stay attached', 'Move a shape and the arrows follow it.'],
        ['Si dispone da solo', 'Organigrammi e mappe mentali si ordinano da soli.', 'Lays itself out', 'Org charts and mind maps order themselves.'],
        ['Dallo schizzo al diagramma', 'Uno schizzo di SavWhiteboard diventa un diagramma pulito.', 'From sketch to diagram', 'A SavWhiteboard sketch becomes a clean diagram.'],
        ['Undici forme', 'Rettangoli, rombi, ellissi, cilindri, documenti, note, persone e nuvole, con testo e stili.', 'Eleven shapes', 'Rectangles, diamonds, ellipses, cylinders, documents, notes, people and clouds, with text and styles.'],
        ['Tutto allineato', 'Griglia, guide, allinea e distribuisci, gruppi e livelli.', 'All aligned', 'Grid, guides, align and distribute, groups and layers.'],
        ['Apre i .drawio', 'File .savdia, PNG, SVG e PDF; e i diagrammi di diagrams.net.', 'Opens .drawio', '.savdia, PNG, SVG and PDF files; and diagrams.net diagrams.'],
    ],
    'savscores' => [
        ['Note dalla tastiera', 'Scegli la durata con un numero, scrivi la nota con la sua lettera: va all’ottava più vicina.', 'Notes from the keyboard', 'Choose the duration with a number, type the note with its letter: it goes to the nearest octave.'],
        ['La senti mentre la scrivi', 'Ogni nota suona; lo spartito si riproduce con ritornelli, dinamiche e metronomo.', 'You hear it as you write it', 'Each note sounds; the score plays with repeats, dynamics and metronome.'],
        ['Testo e accordi', 'Le parole sotto la melodia, sillaba per sillaba e strofa per strofa; le sigle degli accordi sopra.', 'Lyrics and chords', 'The words under the melody, syllable by syllable and verse by verse; the chord symbols above.'],
        ['Do Re Mi o C D E', 'I nomi delle note in italiano, inglese, tedesco, francese o spagnolo, anche scritti sotto ogni nota.', 'C D E or Do Re Mi', 'The names of the notes in English, Italian, German, French or Spanish, even written under each note.'],
        ['MusicXML, PDF e MIDI', 'Apre e salva il formato di MuseScore, Finale e Sibelius; stampa, PDF, MIDI, PNG e SVG.', 'MusicXML, PDF and MIDI', 'Opens and saves the format of MuseScore, Finale and Sibelius; print, PDF, MIDI, PNG and SVG.'],
        ['Il Catalogo', 'Spartiti gratuiti di pubblico dominio da cercare, ascoltare e copiare, anche senza account; pubblica i tuoi.', 'The Catalogue', 'Free public-domain scores to search, play and copy, also without an account; publish yours.'],
    ],
    'savnotes' => [
        ['Fogli veri', 'Quaderni divisi in fogli di formato fisso: a quadretti, a righe, Cornell o puntini.', 'Real sheets', 'Notebooks made of fixed-size sheets: squares, lines, Cornell or dots.'],
        ['A mano e a tastiera', 'Sullo stesso foglio scrivi a mano e digiti.', 'By hand and by keyboard', 'On the same sheet you write by hand and type.'],
        ['Il testo continua', 'Titoli, elenchi e liste di controllo sulle righe; il testo passa al foglio dopo.', 'The text carries on', 'Titles, lists and checklists on the lines; the text moves to the next sheet.'],
        ['Un quaderno per materia', 'Con copertina; dentro, fogli da aggiungere, spostare e riordinare.', 'A notebook per subject', 'With a cover; inside, sheets to add, move and reorder.'],
        ['Scrittura libera', 'Penna sensibile alla pressione, matita, evidenziatore, gomma, forme e immagini.', 'Free writing', 'Pressure-sensitive pen, pencil, highlighter, eraser, shapes and pictures.'],
    ],
    'savmail' => [
        ['Tutta la posta insieme', 'Gmail, Outlook, Yahoo, iCloud, Aruba o qualsiasi IMAP in un’unica posta in arrivo.', 'All your mail together', 'Gmail, Outlook, Yahoo, iCloud, Aruba or any IMAP in one inbox.'],
        ['Fino a 10 indirizzi', 'Di qualsiasi provider, anche con l’accesso di Microsoft.', 'Up to 10 addresses', 'From any provider, Microsoft sign-in too.'],
        ['Chiusa con il tuo Vault', 'Le password delle caselle sono cifrate e le apre solo il PIN del tuo Vault di SavOffice.', 'Locked with your Vault', 'Mailbox passwords are encrypted, and only the PIN of your SavOffice Vault opens them.'],
        ['Rispondi e inoltra', 'Rispondi, rispondi a tutti e inoltra con gli allegati; le bozze restano nella casella.', 'Reply and forward', 'Reply, reply all and forward with attachments; drafts stay in the mailbox.'],
        ['Un nome e una firma per indirizzo', 'Le cartelle di ogni casella e le cartelle di tutte insieme.', 'A name and signature per address', 'Each mailbox’s folders and all of them together.'],
    ],
    'savphotos' => [
        ['Giorno per giorno', 'Le foto e i video in una galleria ordinata per data di scatto.', 'Day by day', 'Photos and videos in a gallery sorted by the date they were taken.'],
        ['Il backup salta i doppioni', 'Carichi da telefono o computer senza ricaricare ciò che c’è già, e tiene la data.', 'The backup skips duplicates', 'Upload from phone or computer without re-adding what’s there, keeping the date.'],
        ['Una cartella diventa un album', 'Anche intere cartelle, con copertina e link da condividere.', 'A folder becomes an album', 'Whole folders too, with a cover and a link to share.'],
        ['Visore a tutto schermo', 'Li mostra uno dopo l’altro; preferiti, video e ricerca.', 'Full-screen viewer', 'Shows them one after another; favourites, videos and search.'],
        ['Nello spazio di SavDrive', 'Stesso account e stesso spazio, senza registrarti di nuovo.', 'In SavDrive’s space', 'Same account and same space, with no new sign-up.'],
    ],
    'savpodcasts' => [
        ['Dai loro feed', 'I podcast arrivano dai feed RSS pubblici, mai dalle grandi piattaforme.', 'From their own feeds', 'Podcasts come from public RSS feeds, never from the big platforms.'],
        ['Trova o aggiungi', 'Cerca nei cataloghi aperti, o aggiungi un podcast con l’indirizzo del feed.', 'Find or add', 'Search open catalogues, or add a podcast by its feed address.'],
        ['Il punto d’ascolto ti segue', 'Riprendi su ogni dispositivo da dove eri rimasto.', 'Where you stopped follows you', 'Pick up on every device from where you left off.'],
        ['Nuovi, coda, preferiti, cronologia', 'I nuovi episodi insieme, una coda nel tuo ordine, i preferiti e la storia.', 'New, queue, favourites, history', 'The new episodes together, a queue in your order, favourites and the history.'],
        ['Come ascolti tu', 'Velocità, salti avanti e indietro, timer; abbonamenti in OPML.', 'The way you listen', 'Speed, skips back and forward, a timer; subscriptions in OPML.'],
    ],
    'savsplits' => [
        ['Senza far conti', 'Scrivi chi ha pagato e per chi; i saldi si pareggiano con il minor numero di pagamenti.', 'Settled without fuss', 'Write who paid and for whom; balances settle with the fewest payments.'],
        ['Entrano con un link', 'Gli altri aggiungono spese o guardano senza account.', 'Join with a link', 'The others add expenses or look, with no account.'],
        ['In ogni modo', 'In parti uguali, per quote, percentuali, importi o millesimi di un condominio.', 'Every which way', 'Equally, by shares, percentages, amounts or a condominium’s thousandths.'],
        ['«Le mie spese»', 'La tua quota di ogni gruppo, con le spese personali e l’estratto conto della banca.', '“My spending”', 'Your share of every group, with personal expenses and your bank statement.'],
        ['Ogni valuta', 'Cambi BCE, spese che si ripetono, file .savspl e CSV.', 'Any currency', 'ECB rates, repeated expenses, .savspl and CSV files.'],
    ],
    'savcontacts' => [
        ['Senza doppioni', 'Lo stesso contatto scritto due volte viene trovato e unito con un tocco.', 'Without copies', 'The same contact written twice is found and merged with one press.'],
        ['Entrano ed escono interi', 'vCard 3.0 e 4.0, CSV di Google e Outlook, senza perdere niente.', 'In and out, whole', 'vCard 3.0 and 4.0, Google and Outlook CSV, losing nothing.'],
        ['Tutto quello che serve', 'Email, telefoni, indirizzi e compleanni, con le loro etichette.', 'All you need', 'Emails, phones, addresses and birthdays, with their labels.'],
        ['In ordine', 'Gruppi, preferiti, ricerca veloce, ordine per nome o cognome.', 'In order', 'Groups, favourites, quick search, sorting by first or last name.'],
        ['Le altre app li trovano', 'SavMail suggerisce i destinatari, SavCalendar ricorda i compleanni.', 'The other apps find them', 'SavMail suggests recipients, SavCalendar remembers birthdays.'],
    ],
    'savreads' => [
        ['Leggi pulito', 'Salvi un articolo e lo leggi senza pubblicità né tracker.', 'Read it clean', 'Save an article and read it without ads or trackers.'],
        ['Come piace a te', 'Carattere, dimensione, interlinea, larghezza e pagina chiara, seppia o scura.', 'The way you like', 'Font, size, line spacing, width and a light, sepia or dark page.'],
        ['Salvi da ovunque', 'Da un link, da un bookmarklet o dal menu Condividi del telefono.', 'Save from anywhere', 'From a link, a bookmarklet or your phone’s share menu.'],
        ['Evidenzia e ritrova', 'Evidenziazioni con note, tag, archivio, ricerca nel testo e lettura offline.', 'Highlight and find', 'Highlights with notes, tags, archive, text search and offline reading.'],
        ['I feed accanto', 'RSS, Atom e JSON in cartelle, OPML, import da Pocket e Instapaper.', 'Your feeds alongside', 'RSS, Atom and JSON feeds in folders, OPML, import from Pocket and Instapaper.'],
    ],
    'savpdfs' => [
        ['Modifichi il testo dentro la pagina', 'Premi «Modifica» e cambi le parole del PDF dove sono, aggiungi testo, immagini, disegni e rettangoli, giri, copi, sposti e togli pagine.', 'Edit the text right in the page', 'Press Edit and change the words of the PDF where they are, add text, pictures, drawings and rectangles, turn, copy, move and remove pages.'],
        ['Moduli da compilare e da creare', 'Compili i campi di un modulo e lo firmi; oppure aggiungi tu caselle di testo, spunte, scelte ed elenchi, con nome, valore e obbligo.', 'Forms to fill in and to make', 'Fill in the fields of a form and sign it; or add text boxes, ticks, choices and lists yourself, with a name, a value and whether they are required.'],
        ['Evidenzi, commenti, prendi note', 'Evidenziazioni, commenti e note restano nel PDF e si ritrovano tutti nel pannello laterale, con la loro pagina.', 'Highlight, comment, take notes', 'Highlights, comments and notes stay in the PDF and are all found again in the side panel, with their page.'],
        ['Tutti gli strumenti PDF', 'Unisci, dividi, comprimi, giri, togli ed estrai pagine, converti in immagini e viceversa: dalla home o con il PDF aperto.', 'Every PDF tool', 'Merge, split, compress, turn, remove and extract pages, convert to pictures and back: from the home or with the PDF open.'],
        ['Ogni PDF si salva in SavDrive', 'Un PDF aperto dal dispositivo va da solo nella cartella SavPdfs del drive, e riapre alla pagina dove eri, su ogni dispositivo.', 'Every PDF saves itself in SavDrive', 'A PDF opened from the device goes by itself into the SavPdfs folder of the drive, and opens again at the page you got to, on every device.'],
    ],
    'savconverter' => [
        ['Nel tuo browser', 'I file non vengono caricati per essere convertiti: tutto succede sul dispositivo, anche i video e il riconoscimento del testo.', 'In your browser', 'The files are not uploaded to be converted: everything happens on the device, videos and text recognition too.'],
        ['Le scansioni diventano testo', 'Un PDF scansionato o una foto diventano un documento Word da modificare, o un PDF in cui cercare e copiare.', 'Scans become text', 'A scanned PDF or a photo becomes a Word document to edit, or a PDF you can search and copy.'],
        ['GIF da un video', 'Scegli da che secondo e per quanto: il video diventa una GIF o un WebP animato.', 'GIFs from a video', 'Choose from which second and for how long: the video becomes an animated GIF or WebP.'],
        ['Molti file, un clic', 'Una cartella intera o una selezione di SavDrive, ognuno nel suo formato; oppure le immagini unite in un PDF o in un video.', 'Many files, one click', 'A whole folder or a selection from SavDrive, each in its own format; or the pictures joined in one PDF or video.'],
        ['Anche senza account', 'Apri, converti e scarica: niente viene conservato.', 'Without an account too', 'Open, convert and download: nothing is kept.'],
    ],
    'savcompresser' => [
        ['Quattro livelli', 'Qualità originale, alta, media o bassa: gli stessi per PDF, foto, video, audio e documenti.', 'Four levels', 'Original, high, medium or low quality: the same for PDFs, photos, videos, audio and documents.'],
        ['Prima e dopo', 'Per ogni file la dimensione di prima e di dopo e quanto è più piccolo; se non si riduce, resta l’originale.', 'Before and after', 'For each file the size before and after and how much smaller it is; if it does not shrink, the original stays.'],
        ['Nel tuo browser', 'I file non vengono caricati per essere compressi: tutto succede sul dispositivo, anche i video.', 'In your browser', 'The files are not uploaded to be compressed: everything happens on the device, videos too.'],
        ['Molti file, un clic', 'Una cartella intera o una selezione di SavDrive; i risultati scaricati o salvati in SavDrive, e il totale di quanto hai compresso.', 'Many files, one click', 'A whole folder or a selection from SavDrive; the results downloaded or saved in SavDrive, and the total of what you have compressed.'],
        ['Anche senza account', 'Apri, comprimi e scarica: niente viene conservato.', 'Without an account too', 'Open, compress and download: nothing is kept.'],
    ],
    'savnewsletters' => [
        ['Ruoli per ogni gruppo', 'Chi scrive, chi approva e chi spedisce: compiti chiari, niente pasticci.', 'Roles for each group', 'Who writes, who approves and who sends: clear jobs, no mix-ups.'],
        ['Approvazione prima dell’invio', 'Un passaggio di controllo, così niente parte per sbaglio a centinaia di persone.', 'Approval before sending', 'A checking step, so nothing goes out to hundreds of people by mistake.'],
        ['Editor a trascinamento', 'Blocchi da trascinare, con modelli pronti o salvati dal gruppo.', 'Drag-and-drop editor', 'Blocks you drag, with ready templates or ones the group saved.'],
        ['Invio programmato', 'All’ora che scegli, e l’invio compare in SavCalendar.', 'Scheduled sending', 'At the time you choose, and the sending shows in SavCalendar.'],
        ['Iscritti in più lingue', 'Pagina di iscrizione e widget per qualsiasi sito; ogni gruppo dal suo indirizzo.', 'Subscribers in several languages', 'A subscription page and a widget for any site; each group from its own address.'],
    ],
    'savauthenticator' => [
        ['Cifrati con il Vault', 'Ogni codice è cifrato nel tuo browser con il PIN del Vault di SavDrive: il server non vede mai un codice, un nome o una chiave.', 'Encrypted with the Vault', 'Every code is encrypted in your browser with the PIN of the SavDrive Vault: the server never sees a code, a name or a key.'],
        ['Da ogni altra app', 'Google Authenticator, Aegis, 2FAS, Bitwarden, andOTP, i link otpauth:// e perfino i resoconti in PDF: i codici entrano in un minuto, senza doppioni.', 'From any other app', 'Google Authenticator, Aegis, 2FAS, Bitwarden, andOTP, otpauth:// links and even PDF reports: the codes come in within a minute, without duplicates.'],
        ['Un tocco e copiato', 'Il codice si copia premendolo; negli ultimi secondi c’è già il successivo, e l’orologio si corregge con quello del server.', 'One press, copied', 'Press a code to copy it; in the last seconds the next one is already there, and the clock is corrected with the server’s.'],
        ['In ordine come vuoi', 'Trascina i codici dove vuoi, o mettili per nome, per data o per uso: l’ordine ti segue su ogni dispositivo.', 'In the order you want', 'Drag the codes where you want, or sort them by name, by date or by use: the order follows you on every device.'],
        ['Anche offline', 'Una volta aperti, i codici funzionano senza connessione, e un backup cifrato con la tua password li porta ovunque.', 'Offline too', 'Once opened, the codes work without a connection, and a backup encrypted with your password takes them anywhere.'],
    ],
    'savdiary' => [
        ['Cifrato con il Vault', 'Ogni pagina e ogni foto sono cifrate nel tuo browser con il PIN del Vault di SavOffice: il server non legge una parola, un umore e nemmeno il giorno di una pagina.', 'Encrypted with the Vault', 'Every page and every photo is encrypted in your browser with the PIN of the SavOffice Vault: the server cannot read a word, a mood or even the day of a page.'],
        ['Come stai, in un tocco', 'Cinque facce per l’umore, emozioni in sei famiglie e il corpo da toccare dove le hai sentite.', 'How you are, in one touch', 'Five faces for the mood, emotions in six families and the body to touch where you felt them.'],
        ['Il colore della giornata', 'Se oggi fosse un colore, quale sarebbe? Il calendario si tinge dei colori dei tuoi giorni: con più pagine, tutti i loro colori.', 'The colour of the day', 'If today were a colour, which would it be? The calendar takes the colours of your days: with more pages, all their colours.'],
        ['Statistiche che spiegano', 'L’umore nel tempo, le emozioni che tornano, il sonno e l’energia accanto all’umore, le persone e i luoghi dei giorni migliori, l’anno in pixel.', 'Statistics that explain', 'Mood over time, the emotions that come back, sleep and energy next to mood, the people and places of the best days, the year in pixels.'],
        ['Foto, cifrate anche loro', 'Fino a otto foto per pagina, ridotte e cifrate prima di partire; e un backup cifrato con la tua password le porta con sé.', 'Photos, encrypted too', 'Up to eight photos a page, made smaller and encrypted before they leave; and a backup encrypted with your password takes them along.'],
    ],
    'savtrackers' => [
        ['A modo tuo', 'Undici modelli pronti, dai viaggi alle piante, o un tracker da zero: i campi li scegli tu, e si spostano e si cambiano quando vuoi.', 'Your way', 'Eleven ready templates, from trips to plants, or a tracker from scratch: you choose the fields, and move or change them whenever you like.'],
        ['Viaggi sulla mappa', 'I luoghi di ogni giorno su una mappa che funziona anche offline, le tracce GPS con km, dislivello e profilo, e i paesi visitati colorati.', 'Trips on the map', 'The places of each day on a map that works offline too, GPS tracks with km, elevation and profile, and the countries visited coloured in.'],
        ['Una cucina che aiuta', 'Le dosi seguono le porzioni, la modalità cucina tiene lo schermo acceso con più timer, e le ricette arrivano anche da un link.', 'A kitchen that helps', 'Amounts follow the servings, cooking mode keeps the screen on with several timers, and recipes come from a link too.'],
        ['Guardarsi indietro', 'Copertine, elenco, linea del tempo, mappa e statistiche: per anno, voti, km e ore, scelte e tag.', 'Looking back', 'Covers, list, timeline, map and statistics: by year, ratings, km and hours, choices and tags.'],
        ['Da mostrare con un link', 'Un tracker o un solo elemento in sola lettura, per chi non ha un account; le liste private restano tue.', 'To show with a link', 'A tracker or a single item, read-only, for people with no account; private checklists stay yours.'],
    ],
    'savinvites' => [
        ['Un aspetto tutto suo', 'Trenta occasioni, sedici stili pronti, la tua foto e una piccola festa quando si apre.', 'A look of its own', 'Thirty occasions, sixteen ready styles, your picture and a little celebration when it opens.'],
        ['Un link, nessun account', 'Gli ospiti rispondono da qualsiasi telefono; un link personale per cambiare idea.', 'One link, no account', 'Guests answer from any phone; a personal link to change their mind.'],
        ['Chi viene, e con chi', 'Adulti e bambini, le tue domande, un limite di posti con lista d’attesa.', 'Who comes, and with whom', 'Adults and children, your questions, a limit of places with a waiting list.'],
        ['Cosa portare, o i regali', 'Ognuno prende quello che manca: niente due torte, e i regali restano una sorpresa.', 'What to bring, or the gifts', 'Everyone takes what is missing: no two cakes, and the gifts stay a surprise.'],
        ['Novità per tutti', 'Una bacheca con le novità, anche per email, e i messaggi degli ospiti.', 'News for everyone', 'A board with the news, also by email, and the messages of the guests.'],
    ],
    'savclasses' => [
        ['Si entra con un codice', 'Gli studenti entrano con un codice di sette caratteri o un link; gli insegnanti hanno il loro, e si aggiungono anche per email.', 'Join with a code', 'Students join with a seven-character code or a link; teachers have their own, and can also be added by email.'],
        ['Compiti che si aprono da soli', 'Un compito compare agli studenti quando si apre e si chiude all’ora scelta; dopo, si legge soltanto o sparisce.', 'Assignments that open by themselves', 'An assignment shows to the students when it opens and closes at the time chosen; after that, it is read only or disappears.'],
        ['Una copia per ogni studente', 'Un documento, un foglio o una presentazione allegati come copia: ogni studente ha la sua, da modificare finché non consegna.', 'A copy for each student', 'A document, sheet or presentation attached as a copy: each student gets their own, to change until they hand it in.'],
        ['Il registro dei voti', 'Tutti i voti della classe in una tabella, con la media di ognuno, da scaricare in CSV e aprire in SavSpreadsheets.', 'The register of grades', 'Every grade of the class in one table, with each student’s average, to download as CSV and open in SavSpreadsheets.'],
        ['File .savcla', 'Una classe intera, con compiti, materiali e file, in un file: l’anno dopo la riapri e cambi solo le date.', '.savcla files', 'A whole class, with assignments, materials and files, in one file: the next year you open it again and change only the dates.'],
    ],
    'savchats' => [
        ['Un ID, non un numero', 'Ognuno ha un ID SavChats di otto caratteri, da dare con un link, un QR code o un’email: nessuno ti trova dal numero di telefono o dalla rubrica.', 'An ID, not a number', 'Everyone has a SavChats ID of eight characters, to give by link, QR code or email: nobody finds you from a phone number or an address book.'],
        ['Contatti verificati', 'Tre livelli in tre puntini: chi ti ha scritto, chi hai aggiunto con il suo ID, chi hai verificato di persona con il QR code; se la sua chiave cambia, la chat te lo dice.', 'Verified contacts', 'Three levels in three dots: who wrote to you, who you added by their ID, who you verified in person with the QR code; if their key changes, the chat tells you.'],
        ['Cifrato, e su ogni dispositivo', 'Messaggi e file sono cifrati end-to-end, e contatti, chat e impostazioni stanno nel Vault di SavOffice: con lo stesso PIN ritrovi tutto su un altro dispositivo.', 'Encrypted, and on every device', 'Messages and files are encrypted end to end, and contacts, chats and settings live in the SavOffice Vault: with the same PIN you find everything on another device.'],
        ['Gruppi che decidono', 'Fino a 64 persone, con amministratori, sondaggi a una o più risposte e la posizione da mandare su una piccola mappa.', 'Groups that decide', 'Up to 64 people, with admins, polls with one or more answers and your location sent on a small map.'],
        ['Come piace a te', 'Spunte, orario, colore e forma dei fumetti, sfondi e dimensione del testo; ogni chat può avere i suoi colori.', 'The way you like', 'Ticks, time, colour and shape of the bubbles, backgrounds and text size; each chat can have its own colours.'],
    ],
];

// every feature, grouped, for the accordion at the foot of the page: [gruppo it, group en, [[voce it, item en], …]]
$everything = [
    'savdrive' => [
        ['File e cartelle', 'Files and folders', [
            ['Carichi file di qualsiasi dimensione, a pezzi, e intere cartelle trascinandole dentro', 'Upload files of any size, in pieces, and whole folders by dragging them in'],
            ['Due upload in parallelo, ripresi da soli se la rete cade', 'Two uploads at once, resumed by themselves if the network drops'],
            ['Sposti, rinomini, copi il link, metti negli Speciali', 'Move, rename, copy the link, add to Starred'],
            ['Cartelle, Speciali, Recenti e ricerca', 'Folders, Starred, Recent and search'],
            ['Cestino di 30 giorni, con ripristino', 'A 30-day trash, with restore'],
            ['Se un file con quel nome c’è già: sostituisci, tieni entrambi o salta', 'If a file with that name is already there: replace, keep both or skip'],
        ]],
        ['Anteprime e dettagli', 'Previews and details', [
            ['Anteprime di immagini, PDF, video, musica e testo, senza scaricare', 'Previews of pictures, PDF, video, music and text, without downloading'],
            ['Tutti i media come SavPhotos: .mov, .m4v, HEIC e altro', 'Every medium like SavPhotos: .mov, .m4v, HEIC and more'],
            ['Miniature fatte sul server e tenute nella cache del browser', 'Thumbnails made on the server and kept in the browser cache'],
            ['Dettagli del file: data EXIF, fotocamera e GPS delle foto, peso delle cartelle', 'File details: EXIF date, camera and GPS of photos, the size of folders'],
            ['Scegli in Impostazioni quali tipi di file mostrano l’anteprima', 'Choose in Settings which kinds of file show a preview'],
        ]],
        ['Condivisione', 'Sharing', [
            ['Un link pubblico: chi apre non ha bisogno di un account', 'A public link: whoever opens it needs no account'],
            ['Livelli per persona: vedere, leggere, commentare, scrivere, spostare, eliminare', 'Levels per person: view, read, comment, write, move, delete'],
            ['Un livello su una cartella vale per tutto ciò che contiene, con eccezioni', 'A level on a folder holds for everything inside it, with exceptions'],
            ['Commenti dal livello «commenta» in su', 'Comments from the “comment” level up'],
            ['«Condivisi con me» raccoglie ciò che gli altri ti danno', '“Shared with me” gathers what others give you'],
        ]],
        ['File temporanei', 'Temporary files', [
            ['Un link che scade: un’ora, un giorno, 7 o 30 giorni, o una data (un anno al massimo)', 'A link that expires: an hour, a day, 7 or 30 days, or a date (a year at most)'],
            ['Password facoltativa, limite di download e un messaggio', 'An optional password, a download limit and a message'],
            ['Un’email al proprietario a ogni download', 'An email to the owner at every download'],
            ['Carichi file solo per il link, o condividi file già nel drive', 'Upload files just for the link, or share files already in the drive'],
            ['La pagina Temporanei: tempo che resta, estendi o revoca', 'The Temporary place: time left, extend or revoke'],
        ]],
        ['Rilascio programmato («embargo»)', 'Scheduled release (“embargo”)', [
            ['Il link si apre solo all’ora impostata, decisa dall’orologio del server', 'The link opens only at the set time, decided by the server clock'],
            ['Oppure lo rilasci tu a mano, quando vuoi', 'Or you release it by hand, whenever you want'],
            ['Prima del rilascio mostra solo il nome e il messaggio che scegli', 'Before release it shows only the name and the message you choose'],
        ]],
        ['Vault', 'Vault', [
            ['File e nomi cifrati nel browser con Web Crypto, mai in chiaro sul server', 'Files and names encrypted in the browser with Web Crypto, never in clear on the server'],
            ['Si apre con un PIN numerico di 6 o 8 cifre', 'Opens with a numeric PIN of 6 or 8 digits'],
            ['Una password di recupero creata una volta, da copiare o salvare', 'A recovery password made once, to copy or save'],
            ['«Ricorda per 30 minuti», solo nella memoria della pagina', '“Remember for 30 minutes”, only in the page’s memory'],
            ['Niente cestino, miniature, ricerca o link: una stanza a sé', 'No trash, thumbnails, search or links: a room of its own'],
        ]],
        ['Foto e video (SavPhotos)', 'Photos and videos (SavPhotos)', [
            ['Le foto del drive per giorno, con un backup che salta i doppioni', 'The drive’s photos by day, with a backup that skips duplicates'],
            ['Album, anche da un’intera cartella', 'Albums, even from a whole folder'],
            ['Tiene la data di scatto di ogni foto', 'Keeps the date each photo was taken'],
        ]],
        ['I file di SavOffice', 'The SavOffice files', [
            ['Nuovi .savdoc, .savspr, .savpre, .savboo, .savwhi, .savnot e .savdia, aperti nella loro app', 'New .savdoc, .savspr, .savpre, .savboo, .savwhi, .savnot and .savdia, opened in their app'],
            ['Il tasto a forma di nuvola risalva nel drive, sullo stesso file o come nuovo', 'The cloud button saves back to the drive, over the same file or as a new one'],
        ]],
        ['Spazio e account', 'Space and accounts', [
            ['500 MB per account, scelti dagli amministratori', '500 MB per account, chosen by the administrators'],
            ['Un solo spazio per tutte le app di SavOffice', 'One space for all the apps of SavOffice'],
            ['Gli amministratori attivano i nuovi account e assegnano spazi su misura', 'Administrators activate new accounts and grant custom space'],
            ['Account unico della suite: un accesso per ogni app', 'One suite account: one sign-in for every app'],
        ]],
    ],
    'savdocuments' => [
        ['La pagina', 'The page', [
            ['Pagine da A6 ad A3, con margini trascinabili', 'Pages from A6 to A3, with draggable margins'],
            ['Bordi, filigrana, intestazioni e piè di pagina', 'Borders, watermark, headers and footers'],
            ['Note a piè di pagina e sommario', 'Footnotes and a table of contents'],
            ['Gli strumenti compaiono solo quando servono', 'The tools appear only when you need them'],
        ]],
        ['Dentro il documento', 'In the document', [
            ['Tabelle, immagini e grafici', 'Tables, images and charts'],
            ['Schemi, forme e formule', 'Diagrams, shapes and formulas'],
            ['Codici QR', 'QR codes'],
            ['Un diagramma di SavDiagrams, da Inserisci → Diagramma', 'A SavDiagrams diagram, from Insert → Diagram'],
        ]],
        ['Insieme', 'Together', [
            ['Scrittura in contemporanea, anche in più persone', 'Writing together, with several people at once'],
            ['Commenti e versioni a cui tornare', 'Comments and versions to go back to'],
            ['43 modelli pronti', '43 ready templates'],
        ]],
        ['Offline e file', 'Offline and files', [
            ['Scrivi senza connessione; le modifiche partono appena torna la rete', 'Write with no connection; changes go out as soon as the network is back'],
            ['Apre e salva i file Word (.docx)', 'Opens and saves Word files (.docx)'],
            ['.savdoc, PDF, EPUB, Markdown, pagina web e testo', '.savdoc, PDF, EPUB, Markdown, web page and plain text'],
        ]],
    ],
    'savspreadsheets' => [
        ['Fogli e celle', 'Sheets and cells', [
            ['Più fogli per cartella', 'Several sheets per workbook'],
            ['Righe e colonne bloccate, celle unite', 'Frozen rows and columns, merged cells'],
            ['Filtri, ordinamento e riempimento a serie', 'Filters, sorting and series fill'],
        ]],
        ['Formule', 'Formulas', [
            ['Più di 250 funzioni, nell’inglese standard dei fogli di calcolo', 'More than 250 functions, in the standard English of spreadsheets'],
            ['Suggerimenti mentre scrivi', 'Hints as you type'],
        ]],
        ['Numeri e grafici', 'Numbers and charts', [
            ['Formati di numeri, valute e date', 'Number, currency and date formats'],
            ['Formattazione condizionale', 'Conditional formatting'],
            ['Convalida con elenchi e caselle', 'Validation with lists and checkboxes'],
            ['Grafici dei tuoi dati', 'Charts of your data'],
        ]],
        ['Insieme e file', 'Together and files', [
            ['Modifiche in contemporanea, con la cella su cui è ciascuno', 'Live editing, with the cell each person is on'],
            ['17 modelli, permessi per ogni foglio e celle protette', '17 templates, rules for each sheet and protected cells'],
            ['.xlsx, .xls, .ods, CSV, .savspr e PDF', '.xlsx, .xls, .ods, CSV, .savspr and PDF'],
        ]],
    ],
    'savbooks' => [
        ['Da dove parti', 'Where you start', [
            ['Da zero, da un documento di SavDocuments o da un .savdoc', 'From scratch, from a SavDocuments document or a .savdoc'],
            ['Da un file Word, OpenDocument, EPUB, FB2, Markdown o testo', 'From a Word, OpenDocument, EPUB, FB2, Markdown or text file'],
            ['Diventa un libro da solo', 'It becomes a book by itself'],
        ]],
        ['Capitoli', 'Chapters', [
            ['Un elenco da trascinare', 'A list you drag'],
            ['Le parole di ogni capitolo', 'The word count of each chapter'],
            ['L’etichetta «Capitolo uno»', 'A “Chapter One” label'],
        ]],
        ['Copertina e pagine', 'Cover and pages', [
            ['Copertina in sei grafiche o con una tua immagine, a 1600 × 2560 pixel', 'A cover in six designs or with a picture of your own, at 1600 × 2560 pixels'],
            ['Frontespizio, colophon, dedica, indice e note, fatti dai dati del libro', 'Title page, colophon, dedication, contents and notes, made from the book’s data'],
        ]],
        ['Anteprima ed esporta', 'Preview and export', [
            ['Anteprima su telefono, e-reader e tablet', 'Preview on phone, e-reader and tablet'],
            ['EPUB 3 pronto per i negozi', 'EPUB 3 ready for the shops'],
            ['PDF, .savboo e Word', 'PDF, .savboo and Word'],
        ]],
    ],
    'savpresentations' => [
        ['Le slide', 'The slides', [
            ['Temi e modelli, dai più puliti ai più colorati', 'Themes and templates, from plain to bold'],
            ['16:9, A4, A3 e altri formati', '16:9, A4, A3 and other formats'],
            ['Grafici, tabelle e icone', 'Charts, tables and icons'],
            ['Ricerca di immagini e video liberi', 'A search for free pictures and videos'],
        ]],
        ['Insieme', 'Together', [
            ['Più persone sulla stessa slide nello stesso momento', 'Several people on the same slide at once'],
            ['Commenti e note personali', 'Comments and personal notes'],
        ]],
        ['Condivisione', 'Sharing', [
            ['Permessi per ogni persona', 'Permissions for each person'],
            ['Link usa e getta per chi deve solo guardare', 'Single-use links for those who only need to look'],
            ['Le presentazioni restano private', 'Presentations stay private'],
        ]],
        ['Offline ed esporta', 'Offline and export', [
            ['Funziona anche senza connessione', 'Works even without a connection'],
            ['PDF, PowerPoint e OpenDocument', 'PDF, PowerPoint and OpenDocument'],
        ]],
    ],
    'savschedules' => [
        ['Sondaggi sulle date', 'Date polls', [
            ['Risposte con sì, se serve e no', 'Answers with yes, if need be and no'],
            ['La scelta della data finale', 'The choice of the final date'],
        ]],
        ['Posti', 'Slots', [
            ['Posti unici o per più persone', 'Unique slots or for several people'],
            ['Un limite di posti a testa', 'A limit of places per person'],
            ['Un posto preso è tolto agli altri', 'A taken slot is gone for the others'],
        ]],
        ['Chi risponde', 'Who answers', [
            ['Senza account, oppure solo chi ha fatto l’accesso', 'With no account, or only signed-in people'],
            ['Risposte nascoste', 'Hidden answers'],
        ]],
        ['Scadenza ed esporta', 'Deadline and export', [
            ['Scadenza e codice QR', 'Deadline and QR code'],
            ['La data scelta e i posti prenotati in SavCalendar', 'The chosen date and booked slots in SavCalendar'],
            ['File .ics, CSV e .savsch', '.ics, CSV and .savsch files'],
        ]],
    ],
    'savcalendar' => [
        ['Viste', 'Views', [
            ['Giorno, settimana, mese e agenda', 'Day, week, month and agenda'],
            ['Più calendari', 'Several calendars'],
            ['Settimana personalizzabile: primo giorno e giorni mostrati', 'A week of your own: first day and days shown'],
        ]],
        ['Eventi', 'Events', [
            ['Disegna, trascina e allunga gli eventi', 'Draw, drag and stretch events'],
            ['Ripetizioni con eccezioni', 'Repetitions with exceptions'],
            ['Fusi orari', 'Time zones'],
        ]],
        ['Fuori da qui', 'Beyond here', [
            ['Sincronizzazione nei due sensi con telefono, computer e Thunderbird (CalDAV)', 'Two-way sync with phone, computer and Thunderbird (CalDAV)'],
            ['Una password per ogni dispositivo, mai quella dell’account', 'A password for each device, never the one of the account'],
            ['Un link privato per Google Calendar, Outlook e Apple', 'A private link for Google Calendar, Outlook and Apple'],
            ['Iscrizioni a calendari .ics', 'Subscriptions to .ics calendars'],
        ]],
        ['Da SavOffice', 'From SavOffice', [
            ['Sondaggi e posti prenotati di SavSchedules', 'Polls and booked slots from SavSchedules'],
            ['Attività con scadenza di SavTasks', 'Tasks with a due day from SavTasks'],
            ['Scadenze dei moduli e newsletter programmate', 'Form deadlines and planned newsletters'],
            ['File .savcal, .ics e CSV; anche offline', '.savcal, .ics and CSV files; offline too'],
        ]],
    ],
    'savtasks' => [
        ['Attività', 'Tasks', [
            ['Oggi, prossimi e speciali', 'Today, upcoming and starred'],
            ['Scadenze con orario, ripetizioni e priorità', 'Due days with a time, repetitions and priorities'],
            ['Etichette e sottoattività', 'Labels and subtasks'],
        ]],
        ['Bacheche', 'Boards', [
            ['Ogni lista diventa una bacheca', 'Any list becomes a board'],
            ['Colonne tue e schede da trascinare, anche col dito', 'Columns of your own and cards to drag, with a finger too'],
        ]],
        ['Aggiunta rapida e promemoria', 'Quick add and reminders', [
            ['Scrivi «domani 15:00 !alta #lavoro» e capisce da solo', 'Type “tomorrow 3pm !high #work” and it understands'],
            ['Promemoria via email e nel browser', 'Reminders by email and in the browser'],
        ]],
        ['Tempo', 'Time', [
            ['Timer su ogni attività', 'A timer on every task'],
            ['Ore e importi per progetto o cliente', 'Hours and amounts by project or client'],
            ['Report in CSV o in SavSpreadsheets', 'Reports as CSV or in SavSpreadsheets'],
        ]],
    ],
    'savforms' => [
        ['Domande', 'Questions', [
            ['Quattordici tipi: testi, scelte, scale, stelle, griglie, classifiche, numeri e date', 'Fourteen kinds: texts, choices, scales, stars, grids, rankings, numbers and dates'],
            ['Su più pagine', 'On several pages'],
        ]],
        ['Risposte', 'Answers', [
            ['Una risposta a persona, modificabile', 'One answer per person, and it can be changed'],
            ['Un limite di risposte, apertura e scadenza', 'A limit of answers, opening and deadline'],
        ]],
        ['Risultati', 'Results', [
            ['Un grafico per ogni domanda', 'A chart for every question'],
            ['Le risposte una per una', 'The answers one by one'],
            ['CSV; quiz con punteggio', 'CSV; quizzes with points'],
        ]],
        ['Aspetto e file', 'Look and files', [
            ['Colori e caratteri a scelta', 'Colours and fonts of your own'],
            ['File .savfor; la scadenza in SavCalendar', '.savfor files; the deadline in SavCalendar'],
        ]],
    ],
    'savwhiteboard' => [
        ['Scrivere e disegnare', 'Write and draw', [
            ['Penna sensibile alla pressione', 'Pressure-sensitive pen'],
            ['Matita, evidenziatore e gomma', 'Pencil, highlighter and eraser'],
            ['Puntatore laser', 'Laser pointer'],
        ]],
        ['Sulla lavagna', 'On the board', [
            ['Testo digitato e foglietti', 'Typed text and sticky notes'],
            ['Forme, frecce e immagini da spostare e ridimensionare', 'Shapes, arrows and pictures to move and resize'],
            ['Cresce in ogni direzione mentre lavori', 'Grows in every direction as you work'],
        ]],
        ['Gesti', 'Gestures', [
            ['Due dita per spostare e ingrandire', 'Two fingers to move and zoom'],
            ['Con il pennino il palmo non disegna', 'With a stylus the palm does not draw'],
        ]],
        ['Sfondo e file', 'Background and files', [
            ['Puntini, quadretti o righe su qualsiasi colore, anche nero', 'Dots, squares or lines on any colour, even black'],
            ['File .savwhi, PNG, SVG e PDF', '.savwhi, PNG, SVG and PDF files'],
        ]],
    ],
    'savdiagrams' => [
        ['Forme', 'Shapes', [
            ['Undici forme: rettangoli, rombi, ellissi, cilindri, documenti, note, persone e nuvole', 'Eleven shapes: rectangles, diamonds, ellipses, cylinders, documents, notes, people and clouds'],
            ['Testo e stili su ogni forma', 'Text and styles on each shape'],
        ]],
        ['Connettori', 'Connectors', [
            ['Diritti, a gomito e curvi', 'Straight, elbow and curved'],
            ['Seguono le forme e restano attaccati', 'They follow the shapes and stay attached'],
            ['Punte ed etichette', 'Heads and labels'],
        ]],
        ['Ordine', 'Order', [
            ['Griglia e guide di allineamento', 'Grid and alignment guides'],
            ['Allinea e distribuisci, gruppi e livelli', 'Align and distribute, groups and layers'],
            ['Disposizione automatica degli alberi', 'Automatic layout of trees'],
        ]],
        ['Da e verso', 'From and to', [
            ['Uno schizzo di SavWhiteboard diventa un diagramma', 'A SavWhiteboard sketch becomes a diagram'],
            ['Un diagramma entra in SavDocuments e SavPresentations', 'A diagram goes into SavDocuments and SavPresentations'],
            ['File .savdia, PNG, SVG e PDF; apre i .drawio di diagrams.net', '.savdia, PNG, SVG and PDF files; opens diagrams.net .drawio'],
        ]],
    ],
    'savscores' => [
        ['Scrivere', 'Writing', [
            ['Note e pause dalla tastiera, con il mouse, con un dito o dalla tastiera del pianoforte sullo schermo', 'Notes and rests from the keyboard, with the mouse, with a finger or from the piano keyboard on screen'],
            ['Punti, legature, terzine, accordi e due voci per pentagramma', 'Dots, ties, triplets, chords and two voices per staff'],
            ['Chiavi, armature, tempi, dinamiche, articolazioni, abbellimenti, ritornelli, volte e salti', 'Clefs, key and time signatures, dynamics, articulations, ornaments, repeats, endings and jumps'],
            ['Le battute si riempiono di pause e le note lunghe si legano nella battuta dopo', 'Measures fill with rests and long notes tie into the next measure'],
        ]],
        ['Testo e nomi', 'Words and names', [
            ['Testo della canzone sotto la melodia, con più strofe', 'Lyrics under the melody, with several verses'],
            ['Sigle degli accordi, che possono anche suonare', 'Chord symbols, which can sound too'],
            ['Nomi delle note in cinque lingue, anche sotto ogni nota', 'Note names in five languages, even under each note'],
        ]],
        ['Strumenti e ascolto', 'Instruments and listening', [
            ['Una quarantina di strumenti e dodici modelli: pianoforte, coro, quartetto, gruppo jazz, orchestra…', 'About forty instruments and twelve templates: piano, choir, quartet, jazz band, orchestra…'],
            ['Riproduzione con velocità, metronomo e volume per strumento', 'Playback with speed, metronome and volume per instrument'],
            ['Trasporto, anche solo di una parte', 'Transposing, also of a part only'],
        ]],
        ['File', 'Files', [
            ['Apre e salva MusicXML (.musicxml, .mxl) e .savsco', 'Opens and saves MusicXML (.musicxml, .mxl) and .savsco'],
            ['PDF, MIDI, PNG e SVG; stampa su A4 o Letter', 'PDF, MIDI, PNG and SVG; prints on A4 or Letter'],
            ['Si usa anche senza account', 'It can be used without an account too'],
        ]],
        ['Il Catalogo', 'The Catalogue', [
            ['Spartiti gratuiti (CC0) da cercare per titolo, compositore, strumento, genere e difficoltà', 'Free scores (CC0) to search by title, composer, instrument, genre and level'],
            ['Si ascoltano, si scaricano e si copiano nei tuoi spartiti, anche senza account', 'Play them, download them and copy them into your scores, also without an account'],
            ['Pubblica i tuoi spartiti, mettine insieme altri in raccolte, metti Mi piace', 'Publish your scores, gather others in collections, like them'],
        ]],
    ],
    'savnotes' => [
        ['Quaderni e fogli', 'Notebooks and sheets', [
            ['Un quaderno per ogni materia, con copertina', 'One notebook for each subject, with a cover'],
            ['Fogli da aggiungere, spostare e riordinare', 'Sheets to add, move and reorder'],
            ['Formato fisso: a quadretti, a righe, con il margine, Cornell o puntini, su ogni colore', 'A fixed size: squares, lines, ruled with a margin, Cornell or dots, on any colour'],
        ]],
        ['A mano', 'By hand', [
            ['Penna sensibile alla pressione, matita, evidenziatore e gomma', 'Pressure-sensitive pen, pencil, highlighter and eraser'],
            ['Forme e immagini', 'Shapes and pictures'],
        ]],
        ['A tastiera', 'Typed', [
            ['Titoli, grassetto, colori, elenchi e liste di controllo', 'Titles, bold, colours, lists and checklists'],
            ['Si appoggiano sulle righe', 'They sit on the lines'],
            ['Il testo continua sul foglio successivo', 'The text goes on to the next sheet'],
        ]],
        ['File', 'Files', [
            ['File .savnot', '.savnot files'],
            ['Stampa e PDF, PNG di un foglio', 'Print and PDF, PNG of a sheet'],
        ]],
    ],
    'savmail' => [
        ['Le caselle', 'The mailboxes', [
            ['Fino a 10 indirizzi di qualsiasi provider', 'Up to 10 addresses from any provider'],
            ['Gmail, Outlook, Yahoo, iCloud, Aruba, Libero o qualsiasi casella IMAP', 'Gmail, Outlook, Yahoo, iCloud, Aruba, Libero or any IMAP mailbox'],
            ['Anche con l’accesso di Microsoft', 'Microsoft sign-in too'],
        ]],
        ['Posta in arrivo', 'Inbox', [
            ['La posta di tutti gli indirizzi insieme', 'The mail of every address together'],
            ['Ogni indirizzo con le sue cartelle', 'Each address with its own folders'],
            ['Bozze, inviata, archivio, spam e cestino', 'Drafts, sent, archive, spam and trash'],
        ]],
        ['Scrivere', 'Writing', [
            ['Rispondi, rispondi a tutti e inoltra, con gli allegati', 'Reply, reply all and forward, with attachments'],
            ['Un nome e una firma per ogni indirizzo', 'A name and a signature for each address'],
            ['Le bozze restano nella casella', 'Drafts stay in the mailbox'],
        ]],
        ['Sicurezza', 'Security', [
            ['Le password delle caselle sono cifrate sui tuoi dispositivi', 'The mailbox passwords are encrypted on your devices'],
            ['Si apre con il PIN del Vault', 'Opens with the PIN of the Vault'],
        ]],
    ],
    'savphotos' => [
        ['Backup', 'Backup', [
            ['Backup di foto e video dal telefono o dal computer', 'Backup of photos and videos from the phone or the computer'],
            ['Salta i doppioni e tiene la data di scatto', 'Skips the duplicates and keeps the date they were taken'],
            ['Intere cartelle che diventano album', 'Whole folders that become albums'],
        ]],
        ['Galleria', 'Gallery', [
            ['Galleria per giorno', 'Gallery by day'],
            ['Preferiti, video e ricerca', 'Favourites, videos and search'],
            ['Visore a tutto schermo, uno dopo l’altro', 'A full-screen viewer, one after another'],
        ]],
        ['Album', 'Albums', [
            ['Album con copertina', 'Albums with a cover'],
            ['Link da condividere e download in ZIP', 'A link to share and a ZIP download'],
        ]],
        ['Account e spazio', 'Account and space', [
            ['Nello spazio di SavDrive, senza un altro account', 'In the space of SavDrive, no other account'],
            ['Le foto sono file del drive, nella cartella SavPhotos', 'The photos are files of the drive, in the SavPhotos folder'],
        ]],
    ],
    'savpodcasts' => [
        ['Trovare', 'Finding', [
            ['Ricerca nei cataloghi aperti', 'Search in open catalogues'],
            ['Un podcast aggiunto con il suo feed RSS', 'A podcast added by its RSS feed'],
            ['Mai dalle grandi piattaforme', 'Never from the big platforms'],
        ]],
        ['Ascoltare', 'Listening', [
            ['Nuovi episodi, coda, preferiti e cronologia', 'New episodes, queue, favourites and history'],
            ['Il punto di ascolto si ritrova su ogni dispositivo', 'Where you stopped follows you on every device'],
        ]],
        ['Controlli', 'Controls', [
            ['Velocità, salti avanti e indietro', 'Speed, skips back and forward'],
            ['Timer per addormentarsi', 'A sleep timer'],
        ]],
        ['Abbonamenti', 'Subscriptions', [
            ['Esporta e importa gli abbonamenti in OPML', 'Export and import subscriptions in OPML'],
        ]],
    ],
    'savsplits' => [
        ['Dividere', 'Splitting', [
            ['In parti uguali, per quote, per percentuali', 'Equally, by shares, by percentages'],
            ['Per importi o per millesimi di un condominio', 'By amounts or by a condominium’s thousandths'],
        ]],
        ['Saldi', 'Balances', [
            ['Saldi e il minor numero di pagamenti per pareggiare', 'Balances and the fewest payments to settle up'],
            ['Segnati come fatti con un tocco', 'Marked as done with one press'],
        ]],
        ['Entrare', 'Joining', [
            ['Un link per guardare o per aggiungere spese, senza account', 'A link to look or to add expenses, no account'],
            ['Account facoltativo', 'An account is optional'],
        ]],
        ['Le mie spese e file', 'My spending and files', [
            ['La tua quota di ogni gruppo, con le spese personali e l’estratto conto della banca', 'Your share of every group, with personal expenses and your bank statement'],
            ['Ogni valuta con i cambi BCE, spese che si ripetono', 'Any currency with ECB rates, repeated expenses'],
            ['File .savspl e CSV', '.savspl and CSV files'],
        ]],
    ],
    'savcontacts' => [
        ['I contatti', 'The contacts', [
            ['Tutte le email, i telefoni e gli indirizzi che servono', 'As many emails, phones and addresses as needed'],
            ['Con le loro etichette', 'With their labels'],
            ['Compleanni', 'Birthdays'],
        ]],
        ['In ordine', 'In order', [
            ['Gruppi e preferiti', 'Groups and favourites'],
            ['Ricerca veloce, ordine per nome o cognome', 'Quick search, sorting by first or last name'],
        ]],
        ['Doppioni', 'Duplicates', [
            ['Trovati per nome, email o numero', 'Found by name, email or number'],
            ['Uniti con un tocco', 'Merged with one press'],
        ]],
        ['Importa ed esporta', 'Import and export', [
            ['vCard 3.0 e 4.0, CSV di Google e Outlook', 'vCard 3.0 and 4.0, Google and Outlook CSV'],
            ['File .savcon', '.savcon files'],
            ['SavMail suggerisce i destinatari, SavCalendar ricorda i compleanni', 'SavMail suggests recipients, SavCalendar remembers birthdays'],
        ]],
    ],
    'savreads' => [
        ['Salvare', 'Saving', [
            ['Da un link, da un bookmarklet o dal menu Condividi del telefono', 'From a link, a bookmarklet or your phone’s share menu'],
            ['Letti puliti, senza pubblicità né tracker', 'Read clean, without ads or trackers'],
        ]],
        ['Leggere', 'Reading', [
            ['Carattere, dimensione, interlinea e larghezza', 'Font, size, line spacing and width'],
            ['Pagina chiara, seppia o scura', 'A light, sepia or dark page'],
            ['Il punto di lettura su ogni dispositivo, anche offline', 'Where you stopped on every device, offline too'],
        ]],
        ['Organizzare', 'Organising', [
            ['Evidenziazioni con note', 'Highlights with notes'],
            ['Tag, preferiti, archivio e ricerca nel testo', 'Tags, favourites, archive and search in the text'],
        ]],
        ['Feed e import', 'Feeds and import', [
            ['Feed RSS, Atom e JSON in cartelle, OPML', 'RSS, Atom and JSON feeds in folders, OPML'],
            ['Import da Pocket e Instapaper, con i tag', 'Import from Pocket and Instapaper, with their tags'],
            ['File .savrea', '.savrea files'],
        ]],
    ],
    'savpdfs' => [
        ['Leggere', 'Reading', [
            ['Ricerca nel testo, zoom, la direzione delle pagine o una pagina alla volta, schermo intero', 'Search in the text, zoom, the direction of the pages or one page at a time, full screen'],
            ['Pagine scure e luce notturna, anche da sole all’ora che scegli', 'Dark pages and night light, by themselves too at the time you choose'],
            ['Indice, segnalibri e miniature delle pagine nel pannello laterale', 'Outline, bookmarks and page thumbnails in the side panel'],
            ['Riapre alla pagina dove eri, su ogni dispositivo', 'It opens again at the page you got to, on every device'],
        ]],
        ['Annotare', 'Annotating', [
            ['Evidenziazioni, commenti e note, elencati con la loro pagina', 'Highlights, comments and notes, listed with their page'],
            ['Immagini, disegni a mano, rettangoli ed evidenziazioni di un’area', 'Pictures, freehand drawings, rectangles and highlights of an area'],
            ['La firma disegnata a mano, e l’ultima usata pronta su questo dispositivo', 'A signature drawn by hand, and the last one used ready on this device'],
        ]],
        ['Modificare', 'Editing', [
            ['Il testo cambiato dentro la pagina, e testo nuovo dove vuoi', 'Text changed right in the page, and new text wherever you want'],
            ['Pagine girate, duplicate, spostate, tolte, estratte; pagine bianche o da un altro PDF', 'Pages turned, duplicated, moved, removed, extracted; blank pages or pages from another PDF'],
            ['Annulla e ripeti, finché il PDF è aperto', 'Undo and redo, while the PDF is open'],
        ]],
        ['Moduli', 'Forms', [
            ['Compilare e firmare, poi scaricare con i campi compilabili o appiattiti', 'Fill in and sign, then download with the fields still fillable or flattened'],
            ['Creare campi: testo, spunte, pulsanti di scelta, menu ed elenchi, con nome, opzioni, valore, obbligo e sola lettura', 'Make fields: text, ticks, radio buttons, menus and lists, with a name, options, value, required and read-only'],
        ]],
        ['Strumenti', 'Tools', [
            ['Unire, dividere, comprimere, girare, togliere ed estrarre pagine', 'Merge, split, compress, rotate, remove and extract pages'],
            ['Proteggere con password e permessi; da PDF a immagini e testo, da immagini a PDF; altri formati con SavConverter', 'Protect with a password and permissions; PDF to pictures and text, pictures to PDF; other formats with SavConverter'],
        ]],
        ['Salvare e condividere', 'Saving and sharing', [
            ['Salvataggio automatico in SavDrive, preferiti e cestino', 'Saved by itself in SavDrive, favourites and trash'],
            ['Download, stampa, file .savpdf con le annotazioni, condivisione dal menu del dispositivo', 'Download, print, .savpdf file with the annotations, sharing from the menu of the device'],
            ['Anche senza account, come ospite; offline per i PDF già aperti', 'Without an account too, as a guest; offline for the PDFs already opened'],
        ]],
    ],
    'savconverter' => [
        ['Documenti e PDF', 'Documents and PDFs', [
            ['Word, OpenDocument, RTF, Markdown, HTML, testo, ePub, FB2, .savdoc e .savboo', 'Word, OpenDocument, RTF, Markdown, HTML, text, ePub, FB2, .savdoc and .savboo'],
            ['Presentazioni PowerPoint, OpenDocument e .savpre; fogli Excel, OpenDocument, CSV, TSV, JSON e .savspr', 'PowerPoint, OpenDocument and .savpre presentations; Excel, OpenDocument, CSV, TSV, JSON and .savspr sheets'],
            ['PDF in documenti, presentazioni, immagini delle pagine, fumetti CBZ, quaderni e lavagne', 'PDF into documents, presentations, pictures of the pages, CBZ comic books, notebooks and boards'],
        ]],
        ['Immagini, video e audio', 'Pictures, videos and audio', [
            ['PNG, JPG, WebP, AVIF, GIF, BMP, TIFF, ICO, SVG e HEIC, con qualità, dimensione e sfondo', 'PNG, JPG, WebP, AVIF, GIF, BMP, TIFF, ICO, SVG and HEIC, with quality, size and background'],
            ['Video e audio in più di venti formati; solo l’audio di un video; un audio come video', 'Videos and audio in more than twenty formats; the sound of a video alone; a sound as a video'],
            ['GIF e WebP animati da un video, da che secondo e per quanto; fotogrammi e sottotitoli', 'Animated GIF and WebP from a video, from which second and for how long; frames and subtitles'],
            ['Più immagini unite in un PDF, in una presentazione di foto o in un’animazione', 'Several pictures joined in one PDF, a slideshow or an animation'],
        ]],
        ['Testo di scansioni e foto', 'Text of scans and photos', [
            ['PDF scansionati e foto in Word, OpenDocument, Markdown o testo', 'Scanned PDFs and photos into Word, OpenDocument, Markdown or text'],
            ['PDF con il testo che si può cercare e copiare', 'PDFs with text you can search and copy'],
            ['Italiano e inglese, sul dispositivo', 'Italian and English, on the device'],
        ]],
        ['Altri file', 'Other files', [
            ['Sottotitoli SRT, WebVTT, ASS e SBV', 'SRT, WebVTT, ASS and SBV subtitles'],
            ['Contatti vCard e CSV, calendari iCalendar e CSV', 'vCard and CSV contacts, iCalendar and CSV calendars'],
            ['Lavagne, diagrammi e file draw.io, quaderni e liste di SavOffice', 'SavOffice boards, diagrams and draw.io files, notebooks and lists'],
            ['ZIP e CBZ di immagini in PDF', 'ZIP and CBZ of pictures into PDF'],
        ]],
        ['Come lavora', 'How it works', [
            ['Molti file insieme, dal dispositivo, da una cartella o da SavDrive', 'Many files at once, from the device, a folder or SavDrive'],
            ['Risultati scaricati, salvati in SavDrive o aperti nell’app di SavOffice che li legge', 'Results downloaded, saved in SavDrive or opened in the SavOffice app that reads them'],
            ['La cronologia delle conversioni nell’account', 'The history of the conversions in the account'],
            ['Dice prima di partire cosa il browser non sa convertire', 'Says before starting what the browser cannot convert'],
            ['Senza account: solo da scaricare, niente conservato', 'Without an account: download only, nothing kept'],
        ]],
    ],
    'savcompresser' => [
        ['PDF', 'PDFs', [
            ['Le immagini all’interno riscritte più leggere, le parti inutilizzate e le miniature rimosse', 'The pictures inside written again lighter, the unused parts and the thumbnails removed'],
            ['Il testo, i link e i moduli restano come erano', 'The text, the links and the forms stay as they were'],
        ]],
        ['Immagini', 'Pictures', [
            ['JPEG, WebP e AVIF a una qualità più bassa, PNG con una tavolozza di colori', 'JPEG, WebP and AVIF at a lower quality, PNG with a palette of colours'],
            ['HEIC, BMP, TIFF e GIF; alla qualità originale vanno via solo i metadati', 'HEIC, BMP, TIFF and GIF; at the original quality only the metadata goes'],
            ['Ai livelli più bassi anche una dimensione più piccola', 'At the lower levels a smaller size too'],
        ]],
        ['Video e audio', 'Videos and audio', [
            ['MP4, MOV, MKV, WebM e altri formati, fino a 1080p o 720p ai livelli più bassi', 'MP4, MOV, MKV, WebM and other formats, down to 1080p or 720p at the lower levels'],
            ['MP3, AAC, Ogg, Opus; WAV, AIFF e FLAC senza perdite in FLAC, o in MP3', 'MP3, AAC, Ogg, Opus; WAV, AIFF and FLAC losslessly into FLAC, or into MP3'],
            ['Il motore di SavConverter, scaricato una volta per tutte e due le app', 'The engine of SavConverter, downloaded once for both apps'],
        ]],
        ['Documenti', 'Documents', [
            ['Word, Excel, PowerPoint, OpenDocument ed EPUB con le loro immagini ridotte', 'Word, Excel, PowerPoint, OpenDocument and EPUB with their pictures made smaller'],
        ]],
        ['Come lavora', 'How it works', [
            ['Molti file insieme, dal dispositivo, da una cartella o da SavDrive', 'Many files at once, from the device, a folder or SavDrive'],
            ['Per ogni file la dimensione prima e dopo; se non si riduce, resta l’originale', 'For each file the size before and after; if it does not shrink, the original stays'],
            ['Risultati scaricati, salvati in SavDrive o aperti nell’app di SavOffice che li legge', 'Results downloaded, saved in SavDrive or opened in the SavOffice app that reads them'],
            ['La cronologia delle compressioni e il totale compresso nell’account', 'The history of the compressions and the total compressed in the account'],
            ['Senza account: solo da scaricare, niente conservato', 'Without an account: download only, nothing kept'],
        ]],
    ],
    'savnewsletters' => [
        ['Scrittura', 'Writing', [
            ['Editor a trascinamento, a blocchi', 'A drag-and-drop editor, with blocks'],
            ['Modelli pronti o salvati dal gruppo', 'Ready templates or ones saved by the group'],
            ['Anteprima prima dell’invio', 'A preview before sending'],
        ]],
        ['Gruppi e ruoli', 'Groups and roles', [
            ['Ogni gruppo con i suoi ruoli: chi scrive, chi approva, chi spedisce', 'Each group with its roles: who writes, who approves, who sends'],
            ['Un passaggio di approvazione prima dell’invio', 'An approval step before sending'],
            ['Ogni gruppo spedisce dal proprio indirizzo email', 'Each group sends from its own email address'],
        ]],
        ['Invio', 'Sending', [
            ['Proposta, approvazione e invio all’ora scelta', 'Proposal, approval and sending at the chosen time'],
            ['Gli invii programmati compaiono in SavCalendar', 'Planned sendings show in SavCalendar'],
        ]],
        ['Iscritti e file', 'Subscribers and files', [
            ['Iscritti in più lingue', 'Subscribers in several languages'],
            ['Pagina di iscrizione e widget per qualsiasi sito', 'A subscription page and a widget for any website'],
            ['Un gruppo di SavContacts diventa una lista; file .savnew', 'A SavContacts group becomes a list; .savnew files'],
        ]],
    ],
    'savauthenticator' => [
        ['Codici', 'Codes', [
            ['TOTP a 6, 7 o 8 cifre con SHA-1, SHA-256 o SHA-512, HOTP a contatore e Steam Guard', 'TOTP of 6, 7 or 8 digits with SHA-1, SHA-256 or SHA-512, counter-based HOTP and Steam Guard'],
            ['Un tocco copia il codice; il cerchio dice i secondi che restano, e negli ultimi c’è già il successivo', 'One press copies the code; the ring shows the seconds left, and in the last ones the next code is there'],
            ['Codici nascosti finché non li premi, se vuoi', 'Codes hidden until you press them, if you want'],
            ['Preferiti, ricerca, cestino per 30 giorni', 'Favourites, search, a trash kept 30 days'],
            ['Ordine a mano trascinando, per nome A–Z e Z–A, per data o per uso, uguale su ogni dispositivo', 'Order by hand by dragging, by name A–Z and Z–A, by date or by use, the same on every device'],
        ]],
        ['Aggiungere', 'Adding', [
            ['Inquadrando il codice QR con la fotocamera, da un’immagine o da un PDF, o scrivendo la chiave', 'By scanning the QR code with the camera, from a picture or a PDF, or by typing the key'],
            ['Da Google Authenticator (i codici QR di «Trasferisci account»), Aegis, 2FAS, Bitwarden, andOTP e link otpauth://', 'From Google Authenticator (the QR codes of “Transfer accounts”), Aegis, 2FAS, Bitwarden, andOTP and otpauth:// links'],
            ['Dai resoconti in PDF di altre app, come quello di Step Two, o dalle stampe con i codici QR', 'From the PDF reports of other apps, such as Step Two’s, or from printouts with QR codes'],
            ['Un elenco da spuntare prima di aggiungere, con i codici che hai già segnati', 'A list to tick before adding, with the codes you already have marked'],
        ]],
        ['Sicurezza', 'Security', [
            ['Cifrati nel browser con la chiave del Vault di SavDrive: il server tiene solo dati che non può leggere', 'Encrypted in the browser with the key of the SavDrive Vault: the server keeps only data it cannot read'],
            ['Ogni modifica chiede la prova del Vault aperto: una sessione rubata non basta per cambiare o cancellare i codici', 'Every change needs the proof of the open Vault: a stolen session is not enough to change or delete the codes'],
            ['Il Vault si blocca da solo dopo i minuti che scegli', 'The Vault locks itself after the minutes you choose'],
        ]],
        ['Backup e passaggi', 'Backups and moves', [
            ['Un file di backup cifrato con una password tua, da riaprire qui', 'A backup file encrypted with a password of your own, to open here again'],
            ['Il codice QR di un codice, o i link otpauth://, per portarlo in un’altra app', 'The QR code of a code, or the otpauth:// links, to take it to another app'],
            ['Offline dopo la prima apertura, con l’orologio corretto con quello del server', 'Offline after the first opening, with the clock corrected with the server’s'],
        ]],
    ],
    'savdiary' => [
        ['Le pagine', 'Pages', [
            ['Una o più pagine per giorno, con titolo, testo e ora', 'One or more pages a day, with a title, text and time'],
            ['Umore in cinque facce, emozioni in sei famiglie, e le tue', 'Mood in five faces, emotions in six families, and your own'],
            ['Il corpo: tocchi le parti dove hai sentito qualcosa', 'The body: touch the parts where you felt something'],
            ['Colore della giornata, energia, ore e qualità del sonno, meteo', 'Colour of the day, energy, hours and quality of sleep, weather'],
            ['Luoghi, persone e tag, con i suggerimenti di quelli già usati; la posizione GPS, se vuoi', 'Places, people and tags, suggesting the ones already used; the GPS location, if you like'],
            ['Fino a 8 foto per pagina, anche HEIC, ridotte e cifrate', 'Up to 8 photos a page, HEIC too, made smaller and encrypted'],
            ['Salvataggio automatico, preferiti e cestino per 30 giorni', 'Saved by itself, favourites and a trash kept 30 days'],
            ['I campi che non usi si nascondono nelle impostazioni', 'The fields you do not use are hidden in the settings'],
        ]],
        ['Ritrovare e capire', 'Finding and understanding', [
            ['Ricerca nel testo, filtri per umore, emozioni, colore, corpo, persone, luoghi, tag, date e foto', 'Search in the text, filters by mood, emotions, colour, body, people, places, tags, dates and photos'],
            ['Calendario del mese nei colori scelti per le pagine, divisi a metà, in terzi… quando sono più d’una', 'Calendar of the month in the colours chosen for the pages, split in halves, thirds… when there are more'],
            ['Statistiche su 30 giorni, 3 mesi, un anno o tutto: umore nel tempo, emozioni, corpo, sonno ed energia, persone e luoghi', 'Statistics over 30 days, 3 months, a year or everything: mood over time, emotions, body, sleep and energy, people and places'],
            ['Giorni di fila, l’anno in pixel', 'Days in a row, the year in pixels'],
        ]],
        ['Sicurezza e backup', 'Security and backups', [
            ['Cifrato end-to-end con il Vault di SavOffice: stesso PIN di SavDrive, SavPhotos, SavAuthenticator e SavMail', 'End-to-end encrypted with the SavOffice Vault: the same PIN as SavDrive, SavPhotos, SavAuthenticator and SavMail'],
            ['Ogni modifica chiede la prova del Vault aperto: una sessione rubata non basta per cambiare o cancellare le pagine', 'Every change needs the proof of the open Vault: a stolen session is not enough to change or delete the pages'],
            ['Il Vault si blocca da solo dopo i minuti che scegli', 'The Vault locks itself after the minutes you choose'],
            ['Backup cifrato con una tua password, foto comprese; esportazione in Markdown e JSON', 'A backup encrypted with a password of your own, photos included; export to Markdown and JSON'],
            ['Si legge anche offline, dopo la prima apertura', 'It can be read offline too, after the first opening'],
        ]],
    ],
    'savtrackers' => [
        ['Tracker e campi', 'Trackers and fields', [
            ['Modelli per viaggi, ricette, film, serie TV, allenamenti, libri, giochi, vini, locali, piante e spettacoli', 'Templates for trips, recipes, films, TV series, workouts, books, games, wines, restaurants, plants and shows'],
            ['Testo, testo lungo, numeri con unità e totali, voti, date, periodi, durate, tag, link, foto, liste e scelte colorate', 'Text, long text, numbers with units and totals, ratings, dates, periods, durations, tags, links, photos, checklists and coloured choices'],
            ['Sezioni che si ripetono, come i giorni di un viaggio', 'Sections that repeat, like the days of a trip'],
            ['Nome, icona e colore di ogni tracker; preferiti e cestino per 30 giorni', 'Name, icon and colour of each tracker; favourites and a trash kept 30 days'],
        ]],
        ['Luoghi e tracce', 'Places and tracks', [
            ['Luoghi sulla mappa offline, da coordinate, da un link di una mappa o dal nome di una città', 'Places on the offline map, from coordinates, a map link or the name of a town'],
            ['Tracce GPX, KML e GeoJSON lette nel browser: km, dislivello, tempo e profilo', 'GPX, KML and GeoJSON tracks read in the browser: km, elevation, time and profile'],
            ['La mappa di tutto il tracker, con i paesi visitati colorati', 'The map of the whole tracker, with the countries visited coloured in'],
        ]],
        ['In cucina', 'In the kitchen', [
            ['Ingredienti a gruppi che seguono le porzioni', 'Ingredients in groups that follow the servings'],
            ['Passaggi con foto e timer; modalità cucina a schermo acceso, un passaggio alla volta', 'Steps with photos and timers; cooking mode with the screen on, one step at a time'],
            ['Ricette da un link (schema.org) e lista della spesa', 'Recipes from a link (schema.org) and a shopping list'],
            ['«L’ho fatta»: data, voto e nota ogni volta', '“I made it”: date, rating and note every time'],
        ]],
        ['Viste e condivisione', 'Views and sharing', [
            ['Copertine, elenco, linea del tempo, mappa, statistiche e avanzamento delle serie', 'Covers, list, timeline, map, statistics and progress of series'],
            ['Ricerca, filtri per preferiti, scelte, tag e voto, ordine a piacere', 'Search, filters by favourites, choices, tags and rating, any order'],
            ['Link in sola lettura di un tracker o di un elemento, da spegnere o rinnovare', 'Read-only links of a tracker or an item, to switch off or renew'],
            ['Backup .savtra con le foto; tabelle CSV e dati JSON', '.savtra backups with the photos; CSV tables and JSON data'],
        ]],
    ],
    'savinvites' => [
        ['L’invito', 'The invitation', [
            ['Titolo, chi invita, inizio e fine nel fuso dell’invito, luogo sulla mappa, messaggio', 'Title, who invites, start and end in the time zone of the invitation, place on the map, message'],
            ['I momenti della giornata: cerimonia, pranzo, festa, ognuno con ora e luogo', 'The moments of the day: ceremony, lunch, party, each with its time and place'],
            ['Conto alla rovescia, meteo del giorno e file .ics per ogni calendario', 'Countdown, the weather of the day and an .ics file for any calendar'],
        ]],
        ['Aspetto', 'Look', [
            ['Trenta occasioni in quattro gruppi, ognuna con quello con cui parte un invito nuovo', 'Thirty occasions in four groups, each with what a new invitation starts with'],
            ['Sedici stili pronti; colori, caratteri, motivi e cornici', 'Sixteen ready styles; colours, fonts, patterns and frames'],
            ['La tua foto in alto, anche nell’anteprima delle chat; una piccola festa quando si apre', 'Your picture on top, also in the preview of chats; a little celebration when it opens'],
        ]],
        ['Risposte', 'Answers', [
            ['Sì, forse o no senza account, con un link personale per cambiare idea', 'Yes, maybe or no without an account, with a personal link to change one’s mind'],
            ['Adulti e bambini, le tue domande, una nota, una scadenza per rispondere', 'Adults and children, your questions, a note, a deadline to answer'],
            ['Posti limitati con lista d’attesa: chi aspetta entra da solo e riceve un’email', 'Limited places with a waiting list: whoever waits comes in by themselves and gets an email'],
        ]],
        ['Ospiti e bacheca', 'Guests and board', [
            ['Le risposte una per una, risposte scritte a mano, un promemoria a chi ha detto forse, CSV', 'The answers one by one, answers written by hand, a reminder to who said maybe, CSV'],
            ['Cose da portare o lista regali segreta', 'Things to bring or a secret gift list'],
            ['Novità sulla bacheca, anche per email; i messaggi degli ospiti', 'News on the board, also by email; the messages of the guests'],
        ]],
        ['File e app', 'Files and apps', [
            ['File .savinv, con o senza gli ospiti; stampa o PDF', '.savinv files, with or without the guests; print or PDF'],
            ['Gli eventi in SavCalendar; inviti già compilati da SavSchedules, SavCalendar e SavContacts', 'The events in SavCalendar; invitations already filled in from SavSchedules, SavCalendar and SavContacts'],
        ]],
    ],
    'savclasses' => [
        ['Classi', 'Classes', [
            ['Nome, sezione, materia, aula, descrizione e colore; nove modelli', 'Name, section, subject, room, description and colour; nine templates'],
            ['Un codice per gli studenti e uno per gli insegnanti, link d’invito, aggiunta per email', 'A code for the students and one for the teachers, invite links, adding by email'],
            ['Più insegnanti; il proprietario può passare la classe a un altro', 'Several teachers; the owner can hand the class to another'],
            ['Stelle, recenti, archivio; le sezioni Insegni e Iscritto', 'Stars, recent, archive; the Teaching and Enrolled sections'],
        ]],
        ['Bacheca e lavori', 'Stream and classwork', [
            ['Annunci con allegati, fissati in alto, con i commenti', 'Announcements with attachments, pinned at the top, with comments'],
            ['Compiti, verifiche, esercizi, interrogazioni e progetti con scadenza e punti', 'Assignments, tests, exercises, oral tests and projects with a due date and points'],
            ['Materiali per argomento', 'Materials by topic'],
            ['Apertura e chiusura programmate, o a mano; una copia di un file per ogni studente', 'Scheduled opening and closing, or by hand; a copy of a file for each student'],
        ]],
        ['Consegne e voti', 'Hand-ins and grades', [
            ['File, link e un testo; consegna e ritiro', 'Files, links and a text; hand in and take back'],
            ['Voto, commento e restituzione, con un’email allo studente', 'Grade, comment and return, with an email to the student'],
            ['Commenti privati tra studente e insegnanti', 'Private comments between a student and the teachers'],
            ['Il registro con le medie, in CSV; Da fare di tutte le classi', 'The register with the averages, as CSV; To do across every class'],
            ['Promemoria a chi non ha consegnato, e il giorno prima della scadenza', 'Reminders to who has not handed in, and the day before the due date'],
        ]],
        ['File e app', 'Files and apps', [
            ['I file in SavDrive, in una cartella per classe', 'The files in SavDrive, in a folder for each class'],
            ['File .savcla per salvare e riusare una classe', '.savcla files to save and reuse a class'],
            ['Le scadenze in SavCalendar e SavTasks; i quiz di SavForms', 'Due dates in SavCalendar and SavTasks; SavForms quizzes'],
        ]],
    ],
    'savchats' => [
        ['Le chat', 'Chats', [
            ['Chat a due e gruppi fino a 64 persone, con amministratori', 'One-to-one chats and groups of up to 64 people, with admins'],
            ['Risposte, reazioni, messaggi modificati ed eliminati per te o per tutti', 'Replies, reactions, messages edited and deleted for you or for everyone'],
            ['Messaggi a tempo, da 30 secondi a 30 giorni', 'Disappearing messages, from 30 seconds to 30 days'],
            ['Bozze, chat fissate, silenziate e archiviate, messaggi non letti, «sta scrivendo…»', 'Drafts, pinned, muted and archived chats, unread counts, “is writing…”'],
            ['Sondaggi nei gruppi e la posizione di adesso su una piccola mappa', 'Polls in groups and your location of now on a small map'],
            ['Cerca nei messaggi, e il cestino tiene chat e contatti per 30 giorni', 'Search the messages, and the trash keeps chats and contacts for 30 days'],
        ]],
        ['Foto, vocali e file', 'Photos, voice and files', [
            ['Foto alleggerite con l’anteprima, video, audio e ogni file fino a 100 MB', 'Photos made lighter with a preview, videos, audio and any file up to 100 MB'],
            ['Album da 2 a 20 foto e video in un messaggio', 'Albums of 2 to 20 photos and videos in one message'],
            ['Messaggi vocali fino a 15 minuti, ascoltati a 1×, 1,5× o 2×', 'Voice messages of up to 15 minutes, played at 1×, 1.5× or 2×'],
            ['File da SavDrive, salvati in SavDrive, aperti nell’app della suite che li legge', 'Files from SavDrive, saved in SavDrive, opened in the app of the suite that reads them'],
        ]],
        ['Contatti e privacy', 'Contacts and privacy', [
            ['Un ID SavChats al posto del numero di telefono, con link e QR code', 'A SavChats ID instead of a phone number, with a link and a QR code'],
            ['Tre livelli di fiducia; verifica di persona con il QR code o le impronte', 'Three levels of trust; verification in person with the QR code or the fingerprints'],
            ['Inviti per email a chi è in SavContacts, con SavMail o la posta del dispositivo', 'Invitations by email to whoever is in SavContacts, with SavMail or the mail app of the device'],
            ['Conferme di consegna e di lettura e «sta scrivendo» da spegnere una per una; blocco dei contatti', 'Delivery and read receipts and “is writing” to turn off one by one; blocking contacts'],
            ['Notifiche con o senza il testo', 'Notifications with or without the text'],
        ]],
        ['Sicurezza e backup', 'Security and backups', [
            ['Cifrato end-to-end: chiavi ECDH P-256 e AES-256-GCM, tutto nel browser', 'End-to-end encrypted: ECDH P-256 keys and AES-256-GCM, all in the browser'],
            ['Contatti, chat e impostazioni nel Vault di SavOffice: stesso PIN di SavDrive, SavPhotos, SavAuthenticator, SavMail e SavDiary', 'Contacts, chats and settings in the SavOffice Vault: the same PIN as SavDrive, SavPhotos, SavAuthenticator, SavMail and SavDiary'],
            ['Ogni modifica chiede la prova del Vault aperto: una sessione rubata non basta per scrivere o cancellare', 'Every change needs the proof of the open Vault: a stolen session is not enough to write or delete'],
            ['Una chat o tutto l’archivio in un file .savcha cifrato, scaricato o in SavDrive', 'A chat or the whole archive in an encrypted .savcha file, downloaded or in SavDrive'],
            ['Si legge anche offline, dopo la prima apertura', 'It can be read offline too, after the first opening'],
        ]],
    ],
];

// what you can do with each connected app, shown when its row opens in "Works with": [voce it, item en] per feature
$workfeat = [
    'savdrive' => [
        'savauthenticator' => [
            ['Il Vault custodisce anche i codici di verifica di SavAuthenticator: stesso PIN, stessa password di ripristino', 'The Vault also keeps the verification codes of SavAuthenticator: the same PIN, the same recovery password'],
        ],
        'savconverter' => [
            ['«Converti con SavConverter» nel menu di un file, o di più file selezionati', '«Convert with SavConverter» in the menu of a file, or of several selected files'],
        ],
        'savcompresser' => [
            ['«Comprimi con SavCompresser» nel menu di un file, o di più file selezionati', '«Compress with SavCompresser» in the menu of a file, or of several selected files'],
        ],
        'savdocuments' => [
            ['Crei un nuovo documento dal drive e si apre in SavDocuments', 'Create a new document from the drive and it opens in SavDocuments'],
            ['Il tasto a forma di nuvola lo risalva qui, sullo stesso file', 'The cloud button saves it back here, over the same file'],
            ['I file .savdoc hanno l’anteprima, disegnata dal codice di SavDocuments', '.savdoc files show a preview, drawn by SavDocuments’ own code'],
        ],
        'savspreadsheets' => [
            ['Nuovi fogli di calcolo accanto ai file che contano', 'New spreadsheets next to the files that matter'],
            ['I file .savspr con l’anteprima del foglio, calcolata da SavSpreadsheets', '.savspr files with a preview of the sheet, computed by SavSpreadsheets'],
            ['Si risalvano nel drive con un tocco', 'Saved back to the drive with one press'],
        ],
        'savpresentations' => [
            ['Presentazioni create nel drive, nella cartella delle immagini che usano', 'Presentations created in the drive, in the folder of the pictures they use'],
            ['I file .savpre con l’anteprima della slide, disegnata da SavPresentations', '.savpre files with a preview of the slide, drawn by SavPresentations'],
            ['Aperte in SavPresentations e risalvate qui', 'Opened in SavPresentations and saved back here'],
        ],
        'savbooks' => [
            ['Nuovi libri creati nel drive, aperti in SavBooks e risalvati qui', 'New books created in the drive, opened in SavBooks and saved back here'],
        ],
        'savwhiteboard' => [
            ['Nuove lavagne create nel drive, aperte in SavWhiteboard e risalvate qui', 'New boards created in the drive, opened in SavWhiteboard and saved back here'],
        ],
        'savnotes' => [
            ['Nuovi quaderni creati nel drive, aperti in SavNotebooks e risalvati qui', 'New notebooks created in the drive, opened in SavNotebooks and saved back here'],
        ],
        'savdiagrams' => [
            ['Nuovi diagrammi creati nel drive, aperti in SavDiagrams e risalvati qui', 'New diagrams created in the drive, opened in SavDiagrams and saved back here'],
        ],
        'savscores' => [
            ['Nuovi spartiti creati nel drive, aperti in SavScores; anche i file MusicXML', 'New scores created in the drive, opened in SavScores; MusicXML files too'],
            ['I file .savsco con la prima pagina come anteprima', '.savsco files with their first page as the preview'],
        ],
        'savpdfs' => [
            ['Un PDF si apre in SavPdfs, da leggere o da modificare con «Modifica»', 'A PDF opens in SavPdfs, to read or to change with «Edit»'],
        ],
        'savphotos' => [
            ['Foto e video del drive in una galleria per giorno; gli album del Vault di SavPhotos sono cartelle del Vault del drive', 'Photos and videos of the drive in a gallery by day; the Vault albums of SavPhotos are folders of the Vault of the drive'],
        ],
    ],
    'savdocuments' => [
        'savconverter' => [
            ['I documenti .savdoc, Word e OpenDocument diventano PDF, ePub o Markdown in SavConverter, con gli stessi convertitori di qui', '.savdoc, Word and OpenDocument documents become PDF, ePub or Markdown in SavConverter, with the same converters as here'],
        ],
        'savbooks' => [
            ['Dal menu ⋮ il documento diventa un e-book, con le sue immagini', 'From the ⋮ menu the document becomes an e-book, with its pictures'],
            ['I titoli diventano capitoli; immagini e note vengono con loro', 'Headings become chapters; pictures and notes come along'],
        ],
        'savdiagrams' => [
            ['Inserisci → Diagramma mette un diagramma di SavDiagrams nel testo', 'Insert → Diagram puts a SavDiagrams diagram into the text'],
            ['Entra come immagine nitida, e si ridisegna se lo cambi', 'It comes in as a sharp picture, and redraws if you change it'],
        ],
        'savscores' => [
            ['«Inserisci media» › SavScores mette nel testo la prima pagina di uno spartito', '«Insert media» › SavScores puts the first page of a score into the text'],
            ['Resta collegata: si ridisegna se cambi lo spartito', 'It stays linked: it redraws if you change the score'],
        ],
        'savpresentations' => [
            ['Lo stesso modo di lavorare in più persone, con commenti e versioni', 'The same way of working together, with comments and versions'],
            ['La stessa condivisione: persone, accesso generale e link usa e getta', 'The same sharing: people, general access and single-use links'],
        ],
        'savnotes' => [
            ['Gli appunti a mano in SavNotebooks, il testo da consegnare qui', 'Handwritten notes in SavNotebooks, the text to hand in here'],
        ],
        'savdrive' => [
            ['Le immagini del tuo drive, dalla finestra «Inserisci media»', 'Pictures from your drive, from the Insert media window'],
            ['Un file del drive si apre qui, e il tasto a forma di nuvola lo risalva', 'A drive file opens here, and the cloud button saves it back'],
        ],
        'savwhiteboard' => [
            ['Una lavagna di SavWhiteboard dalla finestra «Inserisci media»: resta collegata e si aggiorna', 'A SavWhiteboard board from the Insert media window: it stays linked and updates'],
        ],
        'savspreadsheets' => [
            ['Celle come tabella o un grafico di SavSpreadsheets, dalla finestra «Inserisci media», che si aggiornano dal foglio', 'Cells as a table or a SavSpreadsheets chart, from the Insert media window, refreshed from the sheet'],
        ],
        'savpdfs' => [
            ['Il PDF esportato si apre in SavPdfs, da firmare, unire o modificare', 'The exported PDF opens in SavPdfs, to sign, merge or edit'],
        ],
    ],
    'savspreadsheets' => [
        'savconverter' => [
            ['I fogli .savspr, Excel e CSV diventano JSON, ODS o altri formati in SavConverter, letti come qui', '.savspr, Excel and CSV sheets become JSON, ODS or other formats in SavConverter, read as here'],
        ],
        'savdocuments' => [
            ['I numeri qui, la relazione che li racconta in SavDocuments', 'The figures here, the report that tells them in SavDocuments'],
            ['Lo stesso modo di condividere, commentare e tornare alle versioni', 'The same way of sharing, commenting and going back to versions'],
        ],
        'savpresentations' => [
            ['I grafici dei tuoi dati, poi le slide che li presentano', 'The charts of your data, then the slides that present them'],
            ['Le tabelle passano nella presentazione', 'The tables move into the presentation'],
        ],
        'savdrive' => [
            ['Le immagini del tuo drive, dalla finestra «Inserisci media»', 'Pictures from your drive, from the Insert media window'],
            ['Un file del drive si apre qui, e il tasto a forma di nuvola lo risalva', 'A drive file opens here, and the cloud button saves it back'],
        ],
        'savdiagrams' => [
            ['Un diagramma di SavDiagrams dalla finestra «Inserisci media», che resta collegato', 'A SavDiagrams diagram from the Insert media window, which stays linked'],
        ],
        'savwhiteboard' => [
            ['Una lavagna di SavWhiteboard dalla finestra «Inserisci media»: resta collegata e si aggiorna', 'A SavWhiteboard board from the Insert media window: it stays linked and updates'],
        ],
        'savbooks' => [
            ['Celle come tabella o un grafico in un libro, che si aggiornano dal foglio', 'Cells as a table or a chart in a book, refreshed from the sheet'],
        ],
        'savnotes' => [
            ['Un grafico entra in SavNotebooks come immagine, dalla finestra «Inserisci media»', 'A chart goes into SavNotebooks as a picture, from the Insert media window'],
        ],
        'savforms' => [
            ['Un grafico entra in SavForms come immagine, dalla finestra «Inserisci media»', 'A chart goes into SavForms as a picture, from the Insert media window'],
        ],
        'savnewsletters' => [
            ['Un grafico entra in SavNewsletters come immagine, dalla finestra «Inserisci media»', 'A chart goes into SavNewsletters as a picture, from the Insert media window'],
        ],
        'savpdfs' => [
            ['Un grafico entra in SavPdfs come immagine, dalla finestra «Inserisci media»', 'A chart goes into SavPdfs as a picture, from the Insert media window'],
        ],
    ],
    'savbooks' => [
        'savconverter' => [
            ['Un libro .savboo diventa ePub, Word o PDF in SavConverter, e un ePub diventa un libro', 'A .savboo book becomes ePub, Word or PDF in SavConverter, and an ePub becomes a book'],
        ],
        'savdocuments' => [
            ['Scrivi in SavDocuments, poi apri il documento qui', 'Write in SavDocuments, then open the document here'],
            ['I titoli diventano capitoli; immagini e note vengono con loro', 'Headings become chapters; pictures and notes come along'],
        ],
        'savnotes' => [
            ['Gli appunti e la scaletta a mano, prima di scrivere il libro', 'Handwritten notes and the outline, before writing the book'],
        ],
        'savdrive' => [
            ['Le immagini del tuo drive, dalla finestra «Inserisci media»', 'Pictures from your drive, from the Insert media window'],
            ['Un file del drive si apre qui, e il tasto a forma di nuvola lo risalva', 'A drive file opens here, and the cloud button saves it back'],
        ],
        'savdiagrams' => [
            ['Un diagramma di SavDiagrams dalla finestra «Inserisci media», che resta collegato', 'A SavDiagrams diagram from the Insert media window, which stays linked'],
        ],
        'savwhiteboard' => [
            ['Una lavagna di SavWhiteboard dalla finestra «Inserisci media»: resta collegata e si aggiorna', 'A SavWhiteboard board from the Insert media window: it stays linked and updates'],
        ],
        'savspreadsheets' => [
            ['Celle come tabella o un grafico di SavSpreadsheets, dalla finestra «Inserisci media», che si aggiornano dal foglio', 'Cells as a table or a SavSpreadsheets chart, from the Insert media window, refreshed from the sheet'],
        ],
        'savpdfs' => [
            ['Il PDF esportato si apre in SavPdfs, da firmare, unire o modificare', 'The exported PDF opens in SavPdfs, to sign, merge or edit'],
        ],
    ],
    'savpresentations' => [
        'savconverter' => [
            ['Le presentazioni .savpre e PowerPoint diventano PDF, OpenDocument o immagini delle slide in SavConverter', '.savpre and PowerPoint presentations become PDF, OpenDocument or pictures of the slides in SavConverter'],
        ],
        'savdocuments' => [
            ['Lo stesso modo di condividere e commentare; tabelle e grafici di SavSpreadsheets entrano in tutti e due', 'The same way of sharing and commenting; SavSpreadsheets tables and charts go into both'],
            ['La stessa condivisione: persone, accesso generale e link usa e getta', 'The same sharing: people, general access and single-use links'],
        ],
        'savwhiteboard' => [
            ['L’idea abbozzata alla lavagna, poi messa in ordine nelle slide', 'The idea sketched on the board, then put in order on the slides'],
            ['Una lavagna entra dalla finestra «Inserisci media»: resta collegata e si aggiorna', 'A board goes in from the Insert media window: it stays linked and updates'],
        ],
        'savdiagrams' => [
            ['Un diagramma di SavDiagrams sulla slide, dalla finestra «Inserisci media»', 'A SavDiagrams diagram on the slide, from the Insert media window'],
            ['Resta collegato e si ridisegna se lo cambi', 'It stays linked and redraws if you change it'],
        ],
        'savdrive' => [
            ['Le immagini del tuo drive, dalla finestra «Inserisci media»', 'Pictures from your drive, from the Insert media window'],
            ['Un file del drive si apre qui, e il tasto a forma di nuvola lo risalva', 'A drive file opens here, and the cloud button saves it back'],
        ],
        'savspreadsheets' => [
            ['Celle come tabella o un grafico di SavSpreadsheets, dalla finestra «Inserisci media», che si aggiornano dal foglio', 'Cells as a table or a SavSpreadsheets chart, from the Insert media window, refreshed from the sheet'],
        ],
        'savpdfs' => [
            ['Il PDF esportato si apre in SavPdfs, da firmare, unire o modificare', 'The exported PDF opens in SavPdfs, to sign, merge or edit'],
        ],
    ],
    'savschedules' => [
        'savcalendar' => [
            ['La data scelta e i posti prenotati entrano nel calendario', 'The chosen date and booked slots go into the calendar'],
            ['Dal calendario nasce un sondaggio', 'A poll can start from the calendar'],
        ],
        'savtasks' => [
            ['I sondaggi ancora da decidere compaiono tra le cose da fare', 'Polls still to decide show among the things to do'],
            ['Stesso account, un accesso solo', 'Same account, one sign-in'],
        ],
    ],
    'savcalendar' => [
        'savconverter' => [
            ['iCalendar, CSV e .savcal convertiti l’uno nell’altro in SavConverter, come li legge SavCalendar', 'iCalendar, CSV and .savcal converted into each other in SavConverter, as SavCalendar reads them'],
        ],
        'savschedules' => [
            ['Date scelte e posti prenotati compaiono da soli', 'Chosen dates and booked slots show up by themselves'],
            ['Dal calendario parte un sondaggio', 'A poll can start from the calendar'],
        ],
        'savtasks' => [
            ['Le attività con scadenza sono nel giorno giusto', 'Tasks with a due day sit on the right day'],
        ],
        'savforms' => [
            ['Le scadenze dei moduli, che si chiudono da soli', 'The deadlines of forms, which close by themselves'],
        ],
        'savnewsletters' => [
            ['Le newsletter programmate, nel giorno in cui partiranno', 'Planned newsletters, on the day they will go out'],
        ],
        'savcontacts' => [
            ['I compleanni dei contatti, con gli anni che compiono', 'The birthdays of your contacts, with the age they turn'],
        ],
    ],
    'savtasks' => [
        'savconverter' => [
            ['Una lista .savtas diventa CSV, Markdown o testo in SavConverter, e un elenco puntato una lista', 'A .savtas list becomes CSV, Markdown or text in SavConverter, and a bulleted list a list'],
        ],
        'savcalendar' => [
            ['Le attività con scadenza compaiono nel calendario', 'Tasks with a due day show in the calendar'],
        ],
        'savschedules' => [
            ['Un’attività può diventare un sondaggio; i sondaggi da decidere arrivano qui', 'A task can become a poll; polls to decide arrive here'],
        ],
        'savspreadsheets' => [
            ['Il tempo tracciato, con ore e importi, si apre come foglio di calcolo', 'The time tracked, with hours and amounts, opens as a spreadsheet'],
        ],
    ],
    'savforms' => [
        'savcalendar' => [
            ['La scadenza del modulo è nel calendario, e a quell’ora il modulo si chiude', 'The deadline of the form is in the calendar, and at that time the form closes'],
        ],
        'savschedules' => [
            ['Per scegliere una data meglio un sondaggio di SavSchedules: stesso account', 'To pick a date, a SavSchedules poll is better: same account'],
        ],
        'savdrive' => [
            ['Le immagini del tuo drive, dalla finestra «Inserisci media»', 'Pictures from your drive, from the Insert media window'],
        ],
        'savdiagrams' => [
            ['Un diagramma di SavDiagrams dalla finestra «Inserisci media», come immagine', 'A SavDiagrams diagram from the Insert media window, as a picture'],
        ],
        'savwhiteboard' => [
            ['Una lavagna di SavWhiteboard dalla finestra «Inserisci media», come immagine', 'A SavWhiteboard board from the Insert media window, as a picture'],
        ],
        'savspreadsheets' => [
            ['Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media»', 'A SavSpreadsheets chart as a picture, from the Insert media window'],
        ],
    ],
    'savwhiteboard' => [
        'savconverter' => [
            ['Una lavagna .savwhi diventa PNG, SVG, PDF o un diagramma in SavConverter', 'A .savwhi board becomes PNG, SVG, PDF or a diagram in SavConverter'],
        ],
        'savnotes' => [
            ['Stessi strumenti di scrittura a mano, ma su fogli di quaderno', 'The same handwriting tools, but on notebook sheets'],
            ['Una lavagna entra in SavNotebooks dalla finestra «Inserisci media», e resta collegata', 'A board goes into SavNotebooks from the Insert media window, and stays linked'],
        ],
        'savpresentations' => [
            ['Dallo schizzo alla slide', 'From the sketch to the slide'],
            ['Una lavagna entra sulla slide dalla finestra «Inserisci media», e resta collegata', 'A board goes onto the slide from the Insert media window, and stays linked'],
        ],
        'savdiagrams' => [
            ['Dal menu ⋮ la lavagna diventa un diagramma pulito', 'From the ⋮ menu the board becomes a clean diagram'],
            ['E un diagramma entra su una lavagna dalla finestra «Inserisci media», collegato', 'And a diagram goes onto a board from the Insert media window, linked'],
        ],
        'savdrive' => [
            ['Le immagini del tuo drive, dalla finestra «Inserisci media»', 'Pictures from your drive, from the Insert media window'],
            ['Un file del drive si apre qui, e il tasto a forma di nuvola lo risalva', 'A drive file opens here, and the cloud button saves it back'],
        ],
        'savspreadsheets' => [
            ['Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media»', 'A SavSpreadsheets chart as a picture, from the Insert media window'],
        ],
        'savdocuments' => [
            ['Una lavagna entra in SavDocuments dalla finestra «Inserisci media», e resta collegata', 'A board goes into SavDocuments from the Insert media window, and stays linked'],
        ],
        'savbooks' => [
            ['Una lavagna entra in SavBooks dalla finestra «Inserisci media», e resta collegata', 'A board goes into SavBooks from the Insert media window, and stays linked'],
        ],
        'savforms' => [
            ['Una lavagna entra in SavForms dalla finestra «Inserisci media», come immagine', 'A board goes into SavForms from the Insert media window, as a picture'],
        ],
        'savnewsletters' => [
            ['Una lavagna entra in SavNewsletters dalla finestra «Inserisci media», come immagine', 'A board goes into SavNewsletters from the Insert media window, as a picture'],
        ],
        'savpdfs' => [
            ['Una lavagna entra in SavPdfs dalla finestra «Inserisci media», come immagine', 'A board goes into SavPdfs from the Insert media window, as a picture'],
        ],
    ],
    'savdiagrams' => [
        'savconverter' => [
            ['Un diagramma .savdia o un file draw.io diventa PNG, SVG o PDF in SavConverter', 'A .savdia diagram or a draw.io file becomes PNG, SVG or PDF in SavConverter'],
        ],
        'savwhiteboard' => [
            ['Lo schizzo fatto alla lavagna diventa un diagramma, con forme, testi e frecce', 'The sketch made on the board becomes a diagram, with shapes, texts and arrows'],
        ],
        'savdocuments' => [
            ['Inserisci un diagramma in un documento, come immagine nitida', 'Insert a diagram into a document, as a sharp picture'],
            ['Resta collegato: se cambi il diagramma, si ridisegna nel documento', 'It stays linked: change the diagram and it redraws in the document'],
        ],
        'savpresentations' => [
            ['Lo schema giusto sulla slide giusta', 'The right scheme on the right slide'],
            ['Un diagramma entra sulla slide dalla finestra «Inserisci media», e resta collegato', 'A diagram goes onto the slide from the Insert media window, and stays linked'],
        ],
        'savspreadsheets' => [
            ['Un diagramma entra in SavSpreadsheets dalla finestra «Inserisci media», e resta collegato', 'A diagram goes into SavSpreadsheets from the Insert media window, and stays linked'],
        ],
        'savbooks' => [
            ['Un diagramma entra in SavBooks dalla finestra «Inserisci media», e resta collegato', 'A diagram goes into SavBooks from the Insert media window, and stays linked'],
        ],
        'savnotes' => [
            ['Un diagramma entra in SavNotebooks dalla finestra «Inserisci media», e resta collegato', 'A diagram goes into SavNotebooks from the Insert media window, and stays linked'],
        ],
        'savforms' => [
            ['Un diagramma entra in SavForms dalla finestra «Inserisci media», come immagine', 'A diagram goes into SavForms from the Insert media window, as a picture'],
        ],
        'savnewsletters' => [
            ['Un diagramma entra in SavNewsletters dalla finestra «Inserisci media», come immagine', 'A diagram goes into SavNewsletters from the Insert media window, as a picture'],
        ],
        'savpdfs' => [
            ['Un diagramma entra in SavPdfs dalla finestra «Inserisci media», come immagine', 'A diagram goes into SavPdfs from the Insert media window, as a picture'],
        ],
        'savdrive' => [
            ['Un diagramma del drive si apre qui e si risalva con un tocco', 'A diagram of the drive opens here and is saved back with one press'],
        ],
    ],
    'savnotes' => [
        'savconverter' => [
            ['Un quaderno .savnot diventa PDF o immagini in SavConverter, e un PDF diventa un quaderno', 'A .savnot notebook becomes PDF or pictures in SavConverter, and a PDF becomes a notebook'],
        ],
        'savwhiteboard' => [
            ['Quando un foglio non basta, una lavagna senza bordi', 'When a sheet is not enough, a board without edges'],
            ['Una lavagna entra dalla finestra «Inserisci media»: resta collegata e si aggiorna', 'A board goes in from the Insert media window: it stays linked and updates'],
        ],
        'savdocuments' => [
            ['Gli appunti a mano qui, il testo da scrivere in SavDocuments: lo stesso account', 'Handwritten notes here, the text to write in SavDocuments: the same account'],
        ],
        'savdrive' => [
            ['Le immagini del tuo drive, dalla finestra «Inserisci media»', 'Pictures from your drive, from the Insert media window'],
            ['Un file del drive si apre qui, e il tasto a forma di nuvola lo risalva', 'A drive file opens here, and the cloud button saves it back'],
        ],
        'savdiagrams' => [
            ['Un diagramma di SavDiagrams dalla finestra «Inserisci media», che resta collegato', 'A SavDiagrams diagram from the Insert media window, which stays linked'],
        ],
        'savspreadsheets' => [
            ['Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media»', 'A SavSpreadsheets chart as a picture, from the Insert media window'],
        ],
    ],
    'savnewsletters' => [
        'savcalendar' => [
            ['Gli invii programmati compaiono nel calendario', 'Planned sendings show in the calendar'],
        ],
        'savdrive' => [
            ['Le immagini del tuo drive, dalla finestra «Inserisci media»', 'Pictures from your drive, from the Insert media window'],
        ],
        'savdiagrams' => [
            ['Un diagramma di SavDiagrams dalla finestra «Inserisci media», come immagine', 'A SavDiagrams diagram from the Insert media window, as a picture'],
        ],
        'savwhiteboard' => [
            ['Una lavagna di SavWhiteboard dalla finestra «Inserisci media», come immagine', 'A SavWhiteboard board from the Insert media window, as a picture'],
        ],
        'savspreadsheets' => [
            ['Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media»', 'A SavSpreadsheets chart as a picture, from the Insert media window'],
        ],
    ],
    'savmail' => [
        'savcalendar' => [
            ['Lo stesso account di calendario, attività e sondaggi: un accesso per tutti', 'The same account as the calendar, tasks and polls: one sign-in for all'],
        ],
        'savcontacts' => [
            ['Mentre scrivi un indirizzo, i destinatari suggeriti dalla rubrica di SavContacts', 'As you type an address, recipients suggested from the SavContacts address book'],
        ],
    ],
    'savphotos' => [
        'savconverter' => [
            ['«Converti con SavConverter» nel menu del visualizzatore: JPG, PNG, PDF, GIF animata…', '«Convert with SavConverter» in the menu of the viewer: JPG, PNG, PDF, animated GIF…'],
        ],
        'savcompresser' => [
            ['«Comprimi con SavCompresser» nel menu del visualizzatore e nella barra delle foto scelte', '«Compress with SavCompresser» in the menu of the viewer and in the bar of the chosen photos'],
        ],
        'savdrive' => [
            ['Le foto sono file del drive, nella cartella SavPhotos: stesso account, stesso spazio', 'The photos are files of the drive, in the SavPhotos folder: same account, same space'],
            ['Gli album del Vault stanno nel Vault del drive, cifrati nel browser', 'Vault albums live in the Vault of the drive, encrypted in the browser'],
        ],
        'savcontacts' => [
            ['Una persona riconosciuta si collega a un contatto: il nome resta lo stesso nelle due app', 'A person recognised is linked to a contact: the name stays the same in both apps'],
            ['La foto di un contatto può essere uno dei suoi volti in SavPhotos', 'The picture of a contact can be one of their faces in SavPhotos'],
            ['I ricordi festeggiano i compleanni dei contatti', 'Memories mark your contacts’ birthdays'],
        ],
        'savbooks' => [
            ['Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome', 'In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name'],
            ['Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG', 'They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG'],
        ],
        'savdocuments' => [
            ['Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome', 'In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name'],
            ['Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG', 'They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG'],
        ],
        'savforms' => [
            ['Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome', 'In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name'],
            ['Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG', 'They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG'],
        ],
        'savnewsletters' => [
            ['Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome', 'In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name'],
            ['Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG', 'They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG'],
        ],
        'savnotes' => [
            ['Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome', 'In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name'],
            ['Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG', 'They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG'],
        ],
        'savpdfs' => [
            ['Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome', 'In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name'],
            ['Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG', 'They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG'],
        ],
        'savpresentations' => [
            ['Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome', 'In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name'],
            ['Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG', 'They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG'],
        ],
        'savspreadsheets' => [
            ['Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome', 'In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name'],
            ['Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG', 'They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG'],
        ],
        'savwhiteboard' => [
            ['Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome', 'In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name'],
            ['Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG', 'They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG'],
        ],
    ],
    'savpodcasts' => [
        'savreads' => [
            ['La stessa idea per gli articoli: i feed dei siti e quello che salvi da leggere dopo', 'The same idea for articles: the feeds of sites and what you save to read later'],
        ],
    ],
    'savcontacts' => [
        'savconverter' => [
            ['vCard, CSV di Google e Outlook e .savcon convertiti l’uno nell’altro in SavConverter, come li legge SavContacts', 'vCard, Google and Outlook CSV and .savcon converted into each other in SavConverter, as SavContacts reads them'],
        ],
        'savmail' => [
            ['Mentre scrivi a qualcuno, SavMail ti suggerisce i destinatari dalla rubrica', 'As you write to someone, SavMail suggests the recipients from the address book'],
        ],
        'savcalendar' => [
            ['I compleanni dei contatti compaiono nel calendario, con gli anni che compiono', 'The birthdays of the contacts show in the calendar, with the age they turn'],
        ],
        'savphotos' => [
            ['Le persone riconosciute in SavPhotos sono i tuoi contatti: il nome cambiato qui cambia anche lì', 'The people recognised in SavPhotos are your contacts: a name changed here changes there too'],
            ['Nella scheda del contatto, le sue foto in SavPhotos', 'In the contact’s card, their photos in SavPhotos'],
        ],
    ],
    'savreads' => [
        'savpodcasts' => [
            ['La stessa idea, testo invece di audio: i feed, il punto in cui eri rimasto, lo stesso account', 'The same idea, text instead of audio: the feeds, where you stopped, the same account'],
        ],
        'savnotes' => [
            ['Gli appunti su un articolo, con le sue evidenziazioni, in un quaderno', 'Notes on an article, with its highlights, in a notebook'],
        ],
        'savtasks' => [
            ['Un articolo da leggere diventa un’attività', 'An article to read becomes a task'],
        ],
    ],
    'savsplits' => [
        'savcalendar' => [
            ['Lo stesso account del calendario: il viaggio è lì, le sue spese qui', 'The same account as the calendar: the trip is there, its expenses here'],
        ],
    ],
    'savpdfs' => [
        'savconverter' => [
            ['Lo strumento «Converti con SavConverter»: Word, testo, immagini o PDF ricercabile', 'The «Convert with SavConverter» tool: Word, text, pictures or a searchable PDF'],
        ],
        'savcompresser' => [
            ['Un PDF ridotto in SavCompresser si apre qui con un tocco', 'A PDF made smaller in SavCompresser opens here with one press'],
        ],
        'savwhiteboard' => [
            ['Converti in SavWhiteboard: le pagine affiancate su una lavagna, da commentare', 'Convert to SavWhiteboard: the pages side by side on a board, to comment them'],
            ['E una lavagna entra nel PDF dalla finestra «Inserisci media», come immagine', 'And a board goes into the PDF from the Insert media window, as a picture'],
        ],
        'savspreadsheets' => [
            ['Converti in SavSpreadsheets (sperimentale): le tabelle come foglio di calcolo', 'Convert to SavSpreadsheets (experiment): the tables as a spreadsheet'],
            ['E un grafico entra nel PDF dalla finestra «Inserisci media», come immagine', 'And a chart goes into the PDF from the Insert media window, as a picture'],
        ],
        'savdocuments' => [
            ['Il PDF di un documento, da rileggere, firmare o unire ad altri', 'The PDF of a document, to read again, sign or merge with others'],
            ['Converti in SavDocuments: il testo del PDF come documento da modificare', 'Convert to SavDocuments: the text of the PDF as a document to edit'],
        ],
        'savdrive' => [
            ['Un PDF di SavDrive si apre qui con un tocco, e modificato torna al suo posto', 'A PDF of SavDrive opens here with one press, and once edited goes back to its place'],
        ],
        'savnotes' => [
            ['Gli appunti su un PDF, scritti a mano in un quaderno', 'Notes on a PDF, handwritten in a notebook'],
        ],
        'savdiagrams' => [
            ['Un diagramma di SavDiagrams dalla finestra «Inserisci media», come immagine', 'A SavDiagrams diagram from the Insert media window, as a picture'],
        ],
        'savpresentations' => [
            ['Converti in SavPresentations: ogni pagina una slide, da presentare', 'Convert to SavPresentations: each page a slide, to present it'],
        ],
        'savbooks' => [
            ['Converti in SavBooks: il testo come libro, i titoli come capitoli', 'Convert to SavBooks: the text as a book, its titles as chapters'],
        ],
    ],
    'savconverter' => [
        'savdrive' => [
            ['«Converti con SavConverter» nel menu di un file, o di più file selezionati, li apre qui', '«Convert with SavConverter» in the menu of a file, or of several selected files, opens them here'],
            ['I risultati salvati in SavDrive, nella cartella SavConverter', 'The results saved in SavDrive, in the SavConverter folder'],
        ],
        'savphotos' => [
            ['«Converti con SavConverter» nel menu di una foto o di un video', '«Convert with SavConverter» in the menu of a photo or a video'],
        ],
        'savpdfs' => [
            ['Lo strumento «Converti con SavConverter» manda qui il PDF aperto', 'The «Convert with SavConverter» tool sends the open PDF here'],
            ['Un PDF fatto qui si apre in SavPdfs', 'A PDF made here opens in SavPdfs'],
        ],
        'savdocuments' => [
            ['I convertitori di SavDocuments: Word, OpenDocument, RTF, Markdown, HTML, ePub e .savdoc', 'The converters of SavDocuments: Word, OpenDocument, RTF, Markdown, HTML, ePub and .savdoc'],
            ['Il risultato si apre in SavDocuments', 'The result opens in SavDocuments'],
        ],
        'savspreadsheets' => [
            ['Excel, OpenDocument, CSV, TSV, JSON e .savspr come li legge SavSpreadsheets', 'Excel, OpenDocument, CSV, TSV, JSON and .savspr as SavSpreadsheets reads them'],
        ],
        'savpresentations' => [
            ['PowerPoint, OpenDocument e .savpre con gli importatori di SavPresentations', 'PowerPoint, OpenDocument and .savpre with the importers of SavPresentations'],
        ],
        'savbooks' => [
            ['Libri .savboo da e verso ePub, Word e PDF', '.savboo books to and from ePub, Word and PDF'],
        ],
        'savwhiteboard' => [
            ['Una lavagna in PNG, SVG, PDF o diagramma', 'A board into PNG, SVG, PDF or a diagram'],
        ],
        'savdiagrams' => [
            ['Diagrammi e file draw.io in PNG, SVG e PDF; draw.io in .savdia', 'Diagrams and draw.io files into PNG, SVG and PDF; draw.io into .savdia'],
        ],
        'savnotes' => [
            ['Un quaderno in PDF o immagini; un PDF in quaderno', 'A notebook into PDF or pictures; a PDF into a notebook'],
        ],
        'savtasks' => [
            ['Una lista in CSV, Markdown o testo; un elenco puntato in lista', 'A list into CSV, Markdown or text; a bulleted list into a list'],
        ],
        'savcontacts' => [
            ['vCard, CSV di Google e Outlook e .savcon', 'vCard, Google and Outlook CSV and .savcon'],
        ],
        'savcalendar' => [
            ['iCalendar, CSV e .savcal', 'iCalendar, CSV and .savcal'],
        ],
        'savcompresser' => [
            ['Lo stesso motore per video e audio, scaricato una volta per tutte e due le app', 'The same engine for videos and audio, downloaded once for both apps'],
        ],
    ],
    'savcompresser' => [
        'savdrive' => [
            ['«Comprimi con SavCompresser» nel menu di un file, o di più file selezionati, li apre qui', '«Compress with SavCompresser» in the menu of a file, or of several selected files, opens them here'],
            ['I risultati salvati in SavDrive, nella cartella SavCompresser', 'The results saved in SavDrive, in the SavCompresser folder'],
        ],
        'savphotos' => [
            ['«Comprimi con SavCompresser» nel menu di una foto o di un video, o per quelli scelti', '«Compress with SavCompresser» in the menu of a photo or a video, or for the chosen ones'],
        ],
        'savconverter' => [
            ['Il motore di SavConverter per video, audio e GIF, scaricato una volta per tutte e due', 'The engine of SavConverter for videos, audio and GIFs, downloaded once for both'],
        ],
        'savpdfs' => [
            ['Un PDF ridotto si apre in SavPdfs', 'A smaller PDF opens in SavPdfs'],
        ],
        'savdocuments' => [
            ['Word e OpenDocument con le immagini ridotte; il risultato si apre in SavDocuments', 'Word and OpenDocument with their pictures made smaller; the result opens in SavDocuments'],
        ],
        'savpresentations' => [
            ['PowerPoint e OpenDocument con le immagini ridotte, da aprire in SavPresentations', 'PowerPoint and OpenDocument with their pictures made smaller, to open in SavPresentations'],
        ],
        'savspreadsheets' => [
            ['Excel e OpenDocument con le immagini ridotte, da aprire in SavSpreadsheets', 'Excel and OpenDocument with their pictures made smaller, to open in SavSpreadsheets'],
        ],
        'savbooks' => [
            ['Un EPUB con le immagini ridotte si apre in SavBooks', 'An EPUB with its pictures made smaller opens in SavBooks'],
        ],
    ],
    'savauthenticator' => [
        'savdrive' => [
            ['I codici si aprono con il PIN del Vault di SavDrive, o con la sua password di ripristino', 'The codes open with the PIN of the SavDrive Vault, or with its recovery password'],
            ['Il PIN si cambia nel Vault di SavDrive, e i codici seguono', 'The PIN is changed in the SavDrive Vault, and the codes follow'],
        ],
    ],
    'savdiary' => [
        'savdrive' => [
            ['Le pagine si aprono con il PIN del Vault di SavDrive, o con la sua password di ripristino', 'The pages open with the PIN of the SavDrive Vault, or with its recovery password'],
            ['Il PIN si cambia nel Vault di SavDrive, e il diario segue', 'The PIN is changed in the SavDrive Vault, and the diary follows'],
        ],
    ],
    'savscores' => [
        'savdocuments' => [
            ['La prima pagina dello spartito entra nel documento come immagine collegata', 'The first page of the score goes into the document as a linked picture'],
            ['Cambi lo spartito qui, il documento si aggiorna', 'Change the score here and the document updates'],
        ],
        'savpresentations' => [
            ['Lo spartito in una slide, dalla finestra «Inserisci media»', 'The score on a slide, from the Insert media window'],
        ],
        'savdrive' => [
            ['Nuovi spartiti creati nel drive; i file MusicXML del drive si aprono qui', 'New scores created in the drive; MusicXML files of the drive open here'],
        ],
        'savconverter' => [
            ['.savsco e MusicXML diventano PDF, MIDI o immagini, anche insieme ad altri file', '.savsco and MusicXML become PDF, MIDI or pictures, also together with other files'],
        ],
    ],
    'savtrackers' => [
        'savcalendar' => [
            ['Gli elementi con una data compaiono da soli in un livello di SavCalendar, da accendere o spegnere', 'Items with a date show up by themselves in a layer of SavCalendar, to turn on or off'],
            ['«Aggiungi a SavCalendar» scrive le date di un elemento come evento di un tuo calendario; o un file .ics', '“Add to SavCalendar” writes the dates of an item as an event in one of your calendars; or an .ics file'],
        ],
        'savsplits' => [
            ['«Spese in SavSplits» crea il gruppo del viaggio con il nome e le persone, e il link resta nel viaggio', '“Expenses in SavSplits” creates the group of the trip with its name and people, and the link stays in the trip'],
        ],
        'savtasks' => [
            ['La lista della spesa delle ricette diventa una nuova lista di SavTasks', 'The shopping list of the recipes becomes a new SavTasks list'],
        ],
        'savdrive' => [
            ['Backup .savtra e tabelle salvati nel drive; un .savtra si apre da lì con un clic', '.savtra backups and tables saved in the drive; a .savtra opens from there with a click'],
            ['Foto da SavDrive e SavPhotos, dalla finestra «Inserisci media»', 'Photos from SavDrive and SavPhotos, from the Insert media window'],
            ['Le foto contano nello spazio di SavOffice', 'Photos count in the SavOffice space'],
        ],
        'savdocuments' => [
            ['Un elemento si apre come nuovo documento: titoli, testi, elenchi, ingredienti, passaggi e la tabella dei giorni', 'An item opens as a new document: headings, texts, lists, ingredients, steps and the table of the days'],
        ],
        'savinvites' => [
            ['«Crea un invito» apre SavInvites già con il titolo, il primo giorno, il primo luogo e il link all’elemento', '“Make an invitation” opens SavInvites with the title, the first day, the first place and the link to the item'],
        ],
    ],
    'savinvites' => [
        'savcalendar' => [
            ['Gli inviti che mandi e quelli a cui rispondi con il tuo account, nel livello SavInvites, nel colore dell’invito', 'The invitations you send and the ones you answer with your account, in the SavInvites layer, in the colour of the invitation'],
            ['«Crea un invito in SavInvites» da un evento, «Organizza una festa in SavInvites» da un compleanno', '“Make an invitation in SavInvites” from an event, “Plan a party in SavInvites” from a birthday'],
        ],
        'savschedules' => [
            ['«Crea un invito» accanto alla data scelta di un sondaggio, con il suo titolo e il suo luogo', '“Make an invitation” next to the chosen date of a poll, with its title and place'],
            ['Senza data, «Trovala con i tuoi ospiti in SavSchedules» apre un sondaggio', 'With no date, “Find one with your guests in SavSchedules” opens a poll'],
        ],
        'savcontacts' => [
            ['«Organizza una festa in SavInvites» accanto al compleanno di un contatto', '“Plan a party in SavInvites” next to the birthday of a contact'],
        ],
        'savsplits' => [
            ['«Dividi le spese»: un gruppo con il nome dell’evento e chi viene', '“Split the costs”: a group with the name of the event and who comes'],
        ],
        'savmail' => [
            ['«Scrivi in SavMail» dal menu di un ospite con l’email', '“Write in SavMail” from the menu of a guest with an email'],
        ],
        'savdrive' => [
            ['Un file .savinv del drive si apre qui con un clic e diventa una nuova bozza', 'A .savinv file of the drive opens here with one click and becomes a new draft'],
        ],
        'savclasses' => [
            ['«Crea un invito per la classe», nel menu di una classe, per chi insegna', '“Make an invitation for the class”, in the menu of a class, for the teachers'],
        ],
        'savtrackers' => [
            ['«Crea un invito» da un elemento: una cena da una ricetta, una festa da un viaggio', '“Make an invitation” from an item: a dinner from a recipe, a party from a trip'],
        ],
    ],
    'savclasses' => [
        'savdrive' => [
            ['Ogni file allegato o consegnato va nel SavDrive di chi lo carica, in Il mio drive › SavClasses › classe', 'Every file attached or handed in goes into the SavDrive of whoever uploads it, in My drive › SavClasses › class'],
            ['«Da SavDrive» allega i file che hai già; la classe li mostra solo a chi può vederli', '«From SavDrive» attaches the files you already have; the class shows them only to who may see them'],
        ],
        'savcalendar' => [
            ['Le scadenze dei compiti nel livello SavClasses, nel colore della classe', 'The due dates of the assignments in the SavClasses layer, in the colour of the class'],
            ['Una spunta su quelli già consegnati; quelli non ancora aperti non compaiono', 'A tick on the ones already handed in; the ones not open yet do not show'],
        ],
        'savtasks' => [
            ['La sezione Da SavClasses: i compiti da consegnare e i lavori da correggere', 'The From SavClasses section: the assignments to hand in and the work to correct'],
            ['Anche in Oggi e In arrivo; ci arrivi da «Anche in SavTasks» in Da fare', 'In Today and Upcoming too; you get there from «Also in SavTasks» in To do'],
        ],
        'savforms' => [
            ['«Modulo di SavForms» allega un tuo modulo o quiz, da compilare dal suo link', '«Form of SavForms» attaches one of your forms or quizzes, to answer from its link'],
            ['Il punteggio di ogni studente compare nel suo lavoro, con «Usa come voto»', 'Each student’s score shows in their work, with «Use as the grade»'],
        ],
        'savdocuments' => [
            ['«Nuovo» negli allegati crea un documento, un foglio, una presentazione, una lavagna, un diagramma o un quaderno', '«New» in the attachments makes a document, sheet, presentation, whiteboard, diagram or notebook'],
            ['Come copia, ogni studente ha la sua, da modificare finché non consegna', 'As a copy, each student gets their own, to change until they hand it in'],
        ],
        'savmail' => [
            ['«Scrivi alla classe»: insegnanti in copia, studenti in copia nascosta', '«Write to the class»: teachers in copy, students in blind copy'],
            ['«Scrivi con SavMail» per una persona sola', '«Write with SavMail» for one person'],
        ],
        'savcontacts' => [
            ['«Aggiungi a SavContacts» mette le persone della classe in un gruppo con il suo nome', '«Add to SavContacts» puts the people of the class in a group named after it'],
        ],
        'savspreadsheets' => [
            ['Il registro dei voti in CSV si apre in SavSpreadsheets appena scaricato', 'The register of grades as CSV opens in SavSpreadsheets as soon as it is downloaded'],
        ],
        'savschedules' => [
            ['«Colloqui con i genitori in SavSchedules» apre un foglio di posti intitolato con la classe', '«Parent-teacher interviews in SavSchedules» opens a sheet of slots titled with the class'],
        ],
        'savinvites' => [
            ['«Crea un invito per la classe» apre SavInvites con un invito già intitolato', '«Make an invitation for the class» opens SavInvites with an invitation already titled'],
        ],
    ],
    'savchats' => [
        'savdrive' => [
            ['Allega un file di SavDrive dal menu di +', 'Attach a SavDrive file from the + menu'],
            ['Salva in SavDrive un file ricevuto, o un archivio .savcha', 'Save in SavDrive a file received, or a .savcha archive'],
            ['Le chat si aprono con il PIN del Vault di SavDrive, o con la sua password di ripristino', 'The chats open with the PIN of the SavDrive Vault, or with its recovery password'],
        ],
        'savcontacts' => [
            ['Cerca nella rubrica chi invitare a SavChats', 'Search the address book for whom to invite to SavChats'],
            ['Chi ha già un ID SavChats nella rubrica si aggiunge subito', 'Whoever already has a SavChats ID in the address book is added at once'],
            ['Salva un contatto della chat in SavContacts, con il suo ID', 'Save a chat contact in SavContacts, with its ID'],
        ],
        'savmail' => [
            ['L’invito con il link del tuo ID si apre in SavMail, pronto da inviare', 'The invitation with the link of your ID opens in SavMail, ready to send'],
        ],
        'savpdfs' => [
            ['Un PDF ricevuto si apre in SavPdfs', 'A PDF received opens in SavPdfs'],
            ['Da SavPdfs, «Invia in SavChats»', 'From SavPdfs, “Send in SavChats”'],
        ],
        'savdocuments' => [
            ['Documenti, fogli di calcolo e presentazioni ricevuti si aprono in SavDocuments, SavSpreadsheets e SavPresentations', 'Documents, spreadsheets and presentations received open in SavDocuments, SavSpreadsheets and SavPresentations'],
            ['Dagli editor, ⌘J › «Invia in SavChats», nel formato del file', 'From the editors, ⌘J › “Send in SavChats”, in the format of the file'],
        ],
        'savphotos' => [
            ['Foto e video inviati in una chat dal visualizzatore di SavPhotos', 'Photos and videos sent in a chat from the viewer of SavPhotos'],
        ],
        'savconverter' => [
            ['«Converti con SavConverter» sul file di un messaggio', '“Convert with SavConverter” on the file of a message'],
        ],
        'savcompresser' => [
            ['«Comprimi con SavCompresser» sul file di un messaggio', '“Make smaller with SavCompresser” on the file of a message'],
        ],
    ],
];
