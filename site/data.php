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
];
ksort($apps); // alphabetical: the same order as the SavOffice button in the apps
$n = count($apps);
$words = ['it' => [9 => 'nove', 'dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove', 'venti', 'ventuno', 'ventidue', 'ventitré', 'ventiquattro'], 'en' => [9 => 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four']];
$nw = fn(string $l): string => $words[$l][$n] ?? (string)$n; // the number of the apps in words
// what each app is, for the small screens where the whole names do not fit (the same words as the SavOffice button)
$short = ['savdrive' => ['File e cartelle', 'Files and folders'], 'savdocuments' => ['Documenti', 'Documents'], 'savspreadsheets' => ['Fogli di calcolo', 'Spreadsheets'], 'savbooks' => ['Libri', 'Books'], 'savpresentations' => ['Presentazioni', 'Presentations'], 'savschedules' => ['Sondaggi e posti', 'Polls and slots'],
    'savcalendar' => ['Calendario', 'Calendar'], 'savtasks' => ['Attività', 'Tasks'], 'savforms' => ['Moduli', 'Forms'], 'savwhiteboard' => ['Lavagna', 'Whiteboard'], 'savdiagrams' => ['Diagrammi', 'Diagrams'], 'savscores' => ['Spartiti', 'Scores'],
    'savnotes' => ['Quaderni', 'Notebooks'], 'savnewsletters' => ['Newsletter', 'Newsletters'], 'savmail' => ['Posta', 'Email'], 'savphotos' => ['Foto e video', 'Photos and videos'],
    'savpodcasts' => ['Podcast', 'Podcasts'], 'savsplits' => ['Spese condivise', 'Shared expenses'], 'savcontacts' => ['Contatti', 'Contacts'], 'savreads' => ['Da leggere', 'Read later'], 'savpdfs' => ['PDF', 'PDFs'], 'savconverter' => ['Converti i file', 'Convert files'], 'savcompresser' => ['Comprimi i file', 'Compress files'], 'savauthenticator' => ['Codici di verifica', 'Verification codes'], 'savdiary' => ['Diario', 'Diary']];
// what each app reads and writes
$files = ['savdrive' => ['Ogni file', '.savdoc', '.savspr', '.savpre', '.savwhi', '.savnot', '.savdia', '.savsco', '.savrea'], 'savdocuments' => ['.savdoc', '.docx', 'PDF', 'EPUB', 'Markdown', 'HTML'], 'savspreadsheets' => ['.savspr', '.xlsx', '.xls', '.ods', 'CSV', 'PDF'], 'savbooks' => ['.savboo', '.savdoc', 'EPUB', 'PDF', '.docx', 'FB2'], 'savpresentations' => ['.pptx', '.odp', 'PDF'], 'savschedules' => ['.savsch', '.ics', 'CSV'],
    'savcalendar' => ['.savcal', '.ics', 'CSV'], 'savtasks' => ['.savtas', 'CSV', 'Markdown'], 'savforms' => ['.savfor', 'CSV'], 'savwhiteboard' => ['.savwhi', 'PNG', 'SVG', 'PDF'], 'savdiagrams' => ['.savdia', '.drawio', 'PNG', 'SVG', 'PDF'], 'savscores' => ['.savsco', 'MusicXML', 'PDF', 'MIDI', 'PNG', 'SVG'],
    'savnotes' => ['.savnot', 'PDF', 'PNG'], 'savnewsletters' => ['.savnew'], 'savmail' => ['EML', 'Allegati'], 'savphotos' => ['JPEG', 'PNG', 'HEIC', 'MP4', 'ZIP'],
    'savpodcasts' => ['RSS', 'OPML'], 'savsplits' => ['.savspl', 'CSV'], 'savcontacts' => ['.savcon', 'vCard', 'CSV'], 'savreads' => ['.savrea', 'RSS', 'OPML', 'Pocket', 'Instapaper'], 'savpdfs' => ['PDF', '.savpdf'], 'savconverter' => ['PDF', '.docx', '.xlsx', '.pptx', 'HEIC', 'MP4', 'GIF', 'SRT', 'vCard', '.ics', '.savdoc'], 'savcompresser' => ['PDF', 'JPEG', 'PNG', 'HEIC', 'MP4', 'MP3', '.docx', '.pptx', '.xlsx', 'EPUB'], 'savauthenticator' => ['otpauth://', 'QR', 'Google Authenticator', 'Aegis', '2FAS', 'Bitwarden', 'PDF', 'JSON'], 'savdiary' => ['Markdown', 'JSON', 'JPEG', 'HEIC']];
// what each app does with the others: [other app, it, en]
$works = [
    'savdrive' => [['savauthenticator', 'Il Vault del drive custodisce anche i codici di verifica di SavAuthenticator: stesso PIN, e nemmeno il server li legge.', 'The Vault of the drive also keeps the verification codes of SavAuthenticator: the same PIN, and not even the server reads them.'], ['savdocuments', 'Nuovi documenti creati nel drive, aperti in SavDocuments con un tocco.', 'New documents created in the drive, opened in SavDocuments with one press.'], ['savspreadsheets', 'Fogli di calcolo nuovi accanto ai file che contano.', 'New spreadsheets next to the files that matter.'], ['savpresentations', 'Le presentazioni nella stessa cartella delle immagini che usano.', 'Presentations in the same folder as the pictures they use.'], ['savpdfs', 'Un PDF si apre in SavPdfs, da leggere o da modificare con «Modifica».', 'A PDF opens in SavPdfs, to read or to change with «Edit».'], ['savphotos', 'Foto e video del drive in una galleria per giorno; gli album del Vault di SavPhotos sono cartelle del Vault del drive.', 'Photos and videos of the drive in a gallery by day; the Vault albums of SavPhotos are folders of the Vault of the drive.'], ['savbooks', 'Nuovi libri creati nel drive, aperti in SavBooks e risalvati qui.', 'New books created in the drive, opened in SavBooks and saved back here.'], ['savwhiteboard', 'Nuove lavagne create nel drive, aperte in SavWhiteboard e risalvate qui.', 'New boards created in the drive, opened in SavWhiteboard and saved back here.'], ['savnotes', 'Nuovi quaderni creati nel drive, aperti in SavNotebooks e risalvati qui.', 'New notebooks created in the drive, opened in SavNotebooks and saved back here.'], ['savdiagrams', 'Nuovi diagrammi creati nel drive, aperti in SavDiagrams e risalvati qui.', 'New diagrams created in the drive, opened in SavDiagrams and saved back here.'], ['savconverter', 'Dal menu di un file, o di più file insieme, «Converti con SavConverter»: un HEIC diventa JPG, un video una GIF, un Word un PDF.', 'From the menu of a file, or of several at once, «Convert with SavConverter»: a HEIC becomes JPG, a video a GIF, a Word file a PDF.'], ['savcompresser', 'Dal menu di un file, o di più file insieme, «Comprimi con SavCompresser»: PDF, foto, video e documenti più leggeri, che occupano meno spazio.', 'From the menu of a file, or of several at once, «Compress with SavCompresser»: lighter PDFs, photos, videos and documents, which take less space.'], ['savscores', 'Nuovi spartiti creati nel drive si aprono in SavScores, e i file MusicXML anche.', 'New scores created in the drive open in SavScores, and MusicXML files too.']],
    'savdocuments' => [['savbooks', 'Dal menu ⋮ il documento diventa un e-book, con le sue immagini.', 'From the ⋮ menu the document becomes an e-book, with its pictures.'], ['savdiagrams', 'Inserisci → Diagramma mette nel testo un diagramma di SavDiagrams.', 'Insert → Diagram puts a SavDiagrams diagram into the text.'], ['savpresentations', 'Lo stesso modo di lavorare in più persone, con commenti e versioni.', 'The same way of working together, with comments and versions.'], ['savnotes', 'Gli appunti a mano in SavNotebooks, il testo da consegnare qui.', 'Handwritten notes in SavNotebooks, the text to hand in here.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.', 'Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.'], ['savwhiteboard', 'Una lavagna di SavWhiteboard dalla finestra «Inserisci media»: resta collegata e si aggiorna.', 'A SavWhiteboard board from the Insert media window: it stays linked and updates.'], ['savspreadsheets', 'Celle come tabella o un grafico di SavSpreadsheets, dalla finestra «Inserisci media», che si aggiornano dal foglio.', 'Cells as a table or a SavSpreadsheets chart, from the Insert media window, refreshed from the sheet.'], ['savpdfs', 'Il PDF esportato si apre in SavPdfs, da firmare, unire o modificare.', 'The exported PDF opens in SavPdfs, to sign, merge or edit.'], ['savconverter', 'I documenti .savdoc, Word e OpenDocument diventano PDF, ePub o Markdown in SavConverter, con gli stessi convertitori di qui.', '.savdoc, Word and OpenDocument documents become PDF, ePub or Markdown in SavConverter, with the same converters as here.'], ['savscores', 'La prima pagina di uno spartito entra nel testo dalla finestra «Inserisci media», e si ridisegna se lo cambi.', 'The first page of a score goes into the text from the Insert media window, and redraws if you change it.']],
    'savspreadsheets' => [['savdocuments', 'I numeri qui, la relazione che li racconta in SavDocuments: lo stesso modo di condividere, commentare e tornare alle versioni.', 'The figures here, the report that tells them in SavDocuments: the same way of sharing, commenting and going back to versions.'], ['savpresentations', 'I grafici dei tuoi dati, poi le slide che li presentano.', 'The charts of your data, then the slides that present them.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.', 'Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.'], ['savdiagrams', 'Un diagramma di SavDiagrams dalla finestra «Inserisci media», che resta collegato.', 'A SavDiagrams diagram from the Insert media window, which stays linked.'], ['savwhiteboard', 'Una lavagna di SavWhiteboard dalla finestra «Inserisci media»: resta collegata e si aggiorna.', 'A SavWhiteboard board from the Insert media window: it stays linked and updates.'], ['savbooks', 'Celle come tabella o un grafico in un libro, che si aggiornano dal foglio.', 'Cells as a table or a chart in a book, refreshed from the sheet.'], ['savnotes', 'Un grafico entra in SavNotebooks come immagine, dalla finestra «Inserisci media».', 'A chart goes into SavNotebooks as a picture, from the Insert media window.'], ['savforms', 'Un grafico entra in SavForms come immagine, dalla finestra «Inserisci media».', 'A chart goes into SavForms as a picture, from the Insert media window.'], ['savnewsletters', 'Un grafico entra in SavNewsletters come immagine, dalla finestra «Inserisci media».', 'A chart goes into SavNewsletters as a picture, from the Insert media window.'], ['savpdfs', 'Un grafico entra in SavPdfs come immagine, dalla finestra «Inserisci media».', 'A chart goes into SavPdfs as a picture, from the Insert media window.'], ['savconverter', 'I fogli .savspr, Excel e CSV diventano JSON, ODS o altri formati in SavConverter, letti come qui.', '.savspr, Excel and CSV sheets become JSON, ODS or other formats in SavConverter, read as here.']],
    'savbooks' => [['savdocuments', 'Scrivi in SavDocuments, poi apri il documento qui: i titoli diventano capitoli, con le loro immagini e note.', 'Write in SavDocuments, then open the document here: headings become chapters, with their pictures and notes.'], ['savnotes', 'Gli appunti e la scaletta a mano, prima di scrivere il libro.', 'Handwritten notes and the outline, before writing the book.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.', 'Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.'], ['savdiagrams', 'Un diagramma di SavDiagrams dalla finestra «Inserisci media», che resta collegato.', 'A SavDiagrams diagram from the Insert media window, which stays linked.'], ['savwhiteboard', 'Una lavagna di SavWhiteboard dalla finestra «Inserisci media»: resta collegata e si aggiorna.', 'A SavWhiteboard board from the Insert media window: it stays linked and updates.'], ['savspreadsheets', 'Celle come tabella o un grafico di SavSpreadsheets, dalla finestra «Inserisci media», che si aggiornano dal foglio.', 'Cells as a table or a SavSpreadsheets chart, from the Insert media window, refreshed from the sheet.'], ['savpdfs', 'Il PDF esportato si apre in SavPdfs, da firmare, unire o modificare.', 'The exported PDF opens in SavPdfs, to sign, merge or edit.'], ['savconverter', 'Un libro .savboo diventa ePub, Word o PDF in SavConverter, e un ePub diventa un libro.', 'A .savboo book becomes ePub, Word or PDF in SavConverter, and an ePub becomes a book.'], ['savscores', 'Un esempio musicale nel libro: la prima pagina di uno spartito, sempre aggiornata.', 'A musical example in the book: the first page of a score, always up to date.']],
    'savpresentations' => [['savdocuments', 'Lo stesso modo di condividere e commentare; tabelle e grafici di SavSpreadsheets entrano in tutti e due.', 'The same way of sharing and commenting; SavSpreadsheets tables and charts go into both.'], ['savwhiteboard', 'L’idea abbozzata alla lavagna, poi messa in ordine nelle slide.', 'The idea sketched on the board, then put in order on the slides.'], ['savdiagrams', 'Un diagramma di SavDiagrams sulla slide, dalla finestra «Inserisci media»: resta collegato e si ridisegna se lo cambi.', 'A SavDiagrams diagram on the slide, from the Insert media window: it stays linked and redraws if you change it.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.', 'Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.'], ['savspreadsheets', 'Celle come tabella o un grafico di SavSpreadsheets, dalla finestra «Inserisci media», che si aggiornano dal foglio.', 'Cells as a table or a SavSpreadsheets chart, from the Insert media window, refreshed from the sheet.'], ['savpdfs', 'Il PDF esportato si apre in SavPdfs, da firmare, unire o modificare.', 'The exported PDF opens in SavPdfs, to sign, merge or edit.'], ['savconverter', 'Le presentazioni .savpre e PowerPoint diventano PDF, OpenDocument o immagini delle slide in SavConverter.', '.savpre and PowerPoint presentations become PDF, OpenDocument or pictures of the slides in SavConverter.'], ['savscores', 'Uno spartito in una slide, dalla finestra «Inserisci media»: resta collegato e si aggiorna.', 'A score on a slide, from the Insert media window: it stays linked and updates.']],
    'savschedules' => [['savcalendar', 'La data scelta e i posti prenotati entrano nel calendario; dal calendario nasce un sondaggio.', 'The chosen date and booked slots go into the calendar; a poll can start from the calendar.'], ['savtasks', 'I sondaggi ancora da decidere compaiono tra le cose da fare.', 'Polls still to decide show among the things to do.']],
    'savcalendar' => [['savschedules', 'Date scelte e posti prenotati compaiono da soli.', 'Chosen dates and booked slots show up by themselves.'], ['savtasks', 'Le attività con scadenza sono nel giorno giusto.', 'Tasks with a due day sit on the right day.'], ['savforms', 'Le scadenze dei moduli, che si chiudono da soli.', 'The deadlines of forms, which close by themselves.'], ['savnewsletters', 'Le newsletter programmate, nel giorno in cui partiranno.', 'Planned newsletters, on the day they will go out.'], ['savcontacts', 'I compleanni dei contatti, con gli anni che compiono.', 'The birthdays of your contacts, with the age they turn.'], ['savconverter', 'iCalendar, CSV e .savcal convertiti l’uno nell’altro in SavConverter, come li legge SavCalendar.', 'iCalendar, CSV and .savcal converted into each other in SavConverter, as SavCalendar reads them.']],
    'savtasks' => [['savcalendar', 'Le attività con scadenza compaiono nel calendario.', 'Tasks with a due day show in the calendar.'], ['savschedules', 'Un’attività può diventare un sondaggio; i sondaggi da decidere arrivano qui.', 'A task can become a poll; polls to decide arrive here.'], ['savspreadsheets', 'Il tempo tracciato, con ore e importi, si apre come foglio di calcolo.', 'The time tracked, with hours and amounts, opens as a spreadsheet.'], ['savconverter', 'Una lista .savtas diventa CSV, Markdown o testo in SavConverter, e un elenco puntato una lista.', 'A .savtas list becomes CSV, Markdown or text in SavConverter, and a bulleted list a list.']],
    'savforms' => [['savcalendar', 'La scadenza del modulo è nel calendario, e a quell’ora il modulo si chiude.', 'The deadline of the form is in the calendar, and at that time the form closes.'], ['savschedules', 'Per scegliere una data meglio un sondaggio di SavSchedules: stesso account.', 'To pick a date, a SavSchedules poll is better: same account.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media».', 'Pictures from your drive in the Insert media window.'], ['savdiagrams', 'Un diagramma di SavDiagrams dalla finestra «Inserisci media», come immagine.', 'A SavDiagrams diagram from the Insert media window, as a picture.'], ['savwhiteboard', 'Una lavagna di SavWhiteboard dalla finestra «Inserisci media», come immagine.', 'A SavWhiteboard board from the Insert media window, as a picture.'], ['savspreadsheets', 'Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media».', 'A SavSpreadsheets chart as a picture, from the Insert media window.']],
    'savwhiteboard' => [['savnotes', 'Stessi strumenti di scrittura a mano, ma su fogli di quaderno.', 'The same handwriting tools, but on notebook sheets.'], ['savpresentations', 'Dallo schizzo alla slide.', 'From the sketch to the slide.'], ['savdiagrams', 'Dallo schizzo al diagramma: il menu ⋮ trasforma la lavagna in un diagramma pulito.', 'From the sketch to the diagram: the ⋮ menu turns the board into a clean diagram.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.', 'Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.'], ['savspreadsheets', 'Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media».', 'A SavSpreadsheets chart as a picture, from the Insert media window.'], ['savdocuments', 'Una lavagna entra in SavDocuments dalla finestra «Inserisci media», e resta collegata.', 'A board goes into SavDocuments from the Insert media window, and stays linked.'], ['savbooks', 'Una lavagna entra in SavBooks dalla finestra «Inserisci media», e resta collegata.', 'A board goes into SavBooks from the Insert media window, and stays linked.'], ['savforms', 'Una lavagna entra in SavForms dalla finestra «Inserisci media», come immagine.', 'A board goes into SavForms from the Insert media window, as a picture.'], ['savnewsletters', 'Una lavagna entra in SavNewsletters dalla finestra «Inserisci media», come immagine.', 'A board goes into SavNewsletters from the Insert media window, as a picture.'], ['savpdfs', 'Una lavagna entra in SavPdfs dalla finestra «Inserisci media», come immagine.', 'A board goes into SavPdfs from the Insert media window, as a picture.'], ['savconverter', 'Una lavagna .savwhi diventa PNG, SVG, PDF o un diagramma in SavConverter.', 'A .savwhi board becomes PNG, SVG, PDF or a diagram in SavConverter.']],
    'savdiagrams' => [['savwhiteboard', 'Lo schizzo fatto alla lavagna diventa un diagramma, con le sue forme, i testi e le frecce.', 'The sketch made on the board becomes a diagram, with its shapes, texts and arrows.'], ['savdocuments', 'Inserisci un diagramma in un documento, come immagine nitida.', 'Insert a diagram into a document, as a sharp picture.'], ['savpresentations', 'Lo schema giusto sulla slide giusta.', 'The right scheme on the right slide.'], ['savspreadsheets', 'Un diagramma entra in SavSpreadsheets dalla finestra «Inserisci media», e resta collegato.', 'A diagram goes into SavSpreadsheets from the Insert media window, and stays linked.'], ['savbooks', 'Un diagramma entra in SavBooks dalla finestra «Inserisci media», e resta collegato.', 'A diagram goes into SavBooks from the Insert media window, and stays linked.'], ['savnotes', 'Un diagramma entra in SavNotebooks dalla finestra «Inserisci media», e resta collegato.', 'A diagram goes into SavNotebooks from the Insert media window, and stays linked.'], ['savforms', 'Un diagramma entra in SavForms dalla finestra «Inserisci media», come immagine.', 'A diagram goes into SavForms from the Insert media window, as a picture.'], ['savnewsletters', 'Un diagramma entra in SavNewsletters dalla finestra «Inserisci media», come immagine.', 'A diagram goes into SavNewsletters from the Insert media window, as a picture.'], ['savpdfs', 'Un diagramma entra in SavPdfs dalla finestra «Inserisci media», come immagine.', 'A diagram goes into SavPdfs from the Insert media window, as a picture.'], ['savdrive', 'Un diagramma del drive si apre qui e si risalva con un tocco.', 'A diagram of the drive opens here and is saved back with one press.'], ['savconverter', 'Un diagramma .savdia o un file draw.io diventa PNG, SVG o PDF in SavConverter.', 'A .savdia diagram or a draw.io file becomes PNG, SVG or PDF in SavConverter.']],
    'savnotes' => [['savwhiteboard', 'Quando un foglio non basta, una lavagna senza bordi.', 'When a sheet is not enough, a board without edges.'], ['savdocuments', 'Gli appunti a mano qui, il testo da scrivere in SavDocuments: lo stesso account.', 'Handwritten notes here, the text to write in SavDocuments: the same account.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.', 'Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.'], ['savdiagrams', 'Un diagramma di SavDiagrams dalla finestra «Inserisci media», che resta collegato.', 'A SavDiagrams diagram from the Insert media window, which stays linked.'], ['savspreadsheets', 'Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media».', 'A SavSpreadsheets chart as a picture, from the Insert media window.'], ['savconverter', 'Un quaderno .savnot diventa PDF o immagini in SavConverter, e un PDF diventa un quaderno.', 'A .savnot notebook becomes PDF or pictures in SavConverter, and a PDF becomes a notebook.'], ['savscores', 'Uno spartito su un foglio del quaderno, da annotare a mano.', 'A score on a sheet of the notebook, to mark up by hand.']],
    'savnewsletters' => [['savcalendar', 'Gli invii programmati compaiono nel calendario.', 'Planned sendings show in the calendar.'], ['savdrive', 'Le immagini del tuo drive dalla finestra «Inserisci media».', 'Pictures from your drive in the Insert media window.'], ['savdiagrams', 'Un diagramma di SavDiagrams dalla finestra «Inserisci media», come immagine.', 'A SavDiagrams diagram from the Insert media window, as a picture.'], ['savwhiteboard', 'Una lavagna di SavWhiteboard dalla finestra «Inserisci media», come immagine.', 'A SavWhiteboard board from the Insert media window, as a picture.'], ['savspreadsheets', 'Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media».', 'A SavSpreadsheets chart as a picture, from the Insert media window.']],
    'savmail' => [['savcalendar', 'Lo stesso account di calendario, attività e sondaggi: un accesso per tutti.', 'The same account as the calendar, tasks and polls: one sign-in for all.'], ['savcontacts', 'Mentre scrivi un indirizzo, i destinatari suggeriti dalla rubrica di SavContacts.', 'As you type an address, recipients suggested from the SavContacts address book.']],
    'savphotos' => [['savdrive', 'Le foto sono file del drive, nella cartella SavPhotos: stesso account, stesso spazio; gli album del Vault stanno nel Vault del drive.', 'The photos are files of the drive, in the SavPhotos folder: same account, same space; Vault albums live in the Vault of the drive.'], ['savcontacts', 'Ogni persona riconosciuta si collega a un contatto, e il nome resta lo stesso nelle due app.', 'Each person recognised is linked to a contact, and the name stays the same in both apps.'], ['savbooks', 'Le foto tra i capitoli dell’e-book.', 'Photos between the chapters of the e-book.'], ['savdocuments', 'Le foto nel documento.', 'Photos in the document.'], ['savforms', 'Una foto nel modulo, accanto alle domande.', 'A photo in the form, next to the questions.'], ['savnewsletters', 'Le foto nel testo della newsletter.', 'Photos in the text of the newsletter.'], ['savnotes', 'Le foto nelle pagine dei quaderni.', 'Photos in the pages of the notebooks.'], ['savpdfs', 'Una foto dentro le pagine del PDF.', 'A photo inside the pages of the PDF.'], ['savpresentations', 'Le foto migliori nelle slide.', 'The best photos in the slides.'], ['savspreadsheets', 'Una foto nel foglio, sopra le celle.', 'A photo in the sheet, over the cells.'], ['savwhiteboard', 'Le foto sulla lavagna, da spostare e annotare.', 'Photos on the whiteboard, to move and mark up.'], ['savconverter', 'Dal menu di una foto o di un video, «Converti con SavConverter»: in JPG, PNG, PDF o in una GIF animata.', 'From the menu of a photo or a video, «Convert with SavConverter»: into JPG, PNG, PDF or an animated GIF.'], ['savcompresser', 'Dal menu di una foto o di un video, o dalla barra di quelli scelti, «Comprimi con SavCompresser»: lo stesso scatto, più leggero.', 'From the menu of a photo or a video, or the bar of the chosen ones, «Compress with SavCompresser»: the same shot, lighter.']],
    'savpodcasts' => [['savreads', 'La stessa idea per gli articoli: i feed dei siti e quello che salvi da leggere dopo.', 'The same idea for articles: the feeds of sites and what you save to read later.']],
    'savcontacts' => [['savphotos', 'Le persone riconosciute in SavPhotos sono i tuoi contatti: il nome cambiato qui cambia anche lì.', 'The people recognised in SavPhotos are your contacts: a name changed here changes there too.'], ['savmail', 'Mentre scrivi a qualcuno, SavMail ti suggerisce i destinatari dalla rubrica.', 'As you write to someone, SavMail suggests the recipients from the address book.'], ['savcalendar', 'I compleanni dei contatti compaiono nel calendario, con gli anni che compiono.', 'The birthdays of the contacts show in the calendar, with the age they turn.'], ['savconverter', 'vCard, CSV di Google e Outlook e .savcon convertiti l’uno nell’altro in SavConverter, come li legge SavContacts.', 'vCard, Google and Outlook CSV and .savcon converted into each other in SavConverter, as SavContacts reads them.']],
    'savpdfs' => [['savdrive', 'Un PDF di SavDrive si apre qui con un tocco, e modificato torna al suo posto.', 'A PDF of SavDrive opens here with one press, and once edited goes back to its place.'], ['savdocuments', 'Il PDF di un documento, da rileggere, firmare o unire ad altri.', 'The PDF of a document, to read again, sign or merge with others.'], ['savnotes', 'Gli appunti su un PDF, scritti a mano in un quaderno.', 'Notes on a PDF, handwritten in a notebook.'], ['savdiagrams', 'Un diagramma di SavDiagrams dalla finestra «Inserisci media», come immagine.', 'A SavDiagrams diagram from the Insert media window, as a picture.'], ['savwhiteboard', 'Converti in SavWhiteboard: le pagine affiancate su una lavagna, da commentare.', 'Convert to SavWhiteboard: the pages side by side on a board, to comment them.'], ['savspreadsheets', 'Converti in SavSpreadsheets (sperimentale): le tabelle come foglio di calcolo.', 'Convert to SavSpreadsheets (experiment): the tables as a spreadsheet.'], ['savpresentations', 'Converti in SavPresentations: ogni pagina una slide, da presentare.', 'Convert to SavPresentations: each page a slide, to present it.'], ['savbooks', 'Converti in SavBooks: il testo come libro, i titoli come capitoli.', 'Convert to SavBooks: the text as a book, its titles as chapters.'], ['savconverter', 'Lo strumento «Converti con SavConverter» porta il PDF in Word, testo o immagini, o lo rende ricercabile.', 'The «Convert with SavConverter» tool turns the PDF into Word, text or pictures, or makes it searchable.'], ['savcompresser', 'Un PDF ridotto in SavCompresser, con quattro livelli di qualità, si apre qui con un tocco.', 'A PDF made smaller in SavCompresser, at one of four quality levels, opens here with one press.']],
    'savreads' => [['savpodcasts', 'La stessa idea, testo invece di audio: i feed, il punto in cui eri rimasto, lo stesso account.', 'The same idea, text instead of audio: the feeds, where you stopped, the same account.'], ['savnotes', 'Gli appunti su un articolo, con le sue evidenziazioni, in un quaderno.', 'Notes on an article, with its highlights, in a notebook.'], ['savtasks', 'Un articolo da leggere diventa un’attività.', 'An article to read becomes a task.']],
    'savsplits' => [['savcalendar', 'Lo stesso account del calendario: il viaggio è lì, le sue spese qui.', 'The same account as the calendar: the trip is there, its expenses here.']],
    'savconverter' => [['savdrive', 'Dal menu di un file di SavDrive, o di più file selezionati, «Converti con SavConverter»; i risultati si salvano nella cartella SavConverter.', 'From the menu of a SavDrive file, or of several selected files, «Convert with SavConverter»; the results are saved in the SavConverter folder.'], ['savphotos', 'Una foto o un video di SavPhotos diventa JPG, PNG, PDF, una GIF animata o un altro formato, dal menu del visualizzatore.', 'A SavPhotos photo or video becomes JPG, PNG, PDF, an animated GIF or another format, from the menu of the viewer.'], ['savpdfs', 'Dagli strumenti di SavPdfs un PDF arriva qui e diventa Word, testo, immagini o un PDF in cui cercare; un PDF fatto qui si apre in SavPdfs.', 'From the tools of SavPdfs a PDF comes here and becomes Word, text, pictures or a PDF you can search; a PDF made here opens in SavPdfs.'], ['savdocuments', 'Gli stessi convertitori di SavDocuments: Word, OpenDocument, RTF, Markdown, HTML ed ePub, da e verso .savdoc; il risultato si apre in SavDocuments.', 'The same converters as SavDocuments: Word, OpenDocument, RTF, Markdown, HTML and ePub, to and from .savdoc; the result opens in SavDocuments.'], ['savspreadsheets', 'Excel, OpenDocument, CSV, TSV e JSON letti e scritti come fa SavSpreadsheets, da e verso .savspr.', 'Excel, OpenDocument, CSV, TSV and JSON read and written as SavSpreadsheets does, to and from .savspr.'], ['savpresentations', 'PowerPoint e OpenDocument con gli importatori di SavPresentations, da e verso .savpre; le slide anche come PDF o immagini.', 'PowerPoint and OpenDocument with the importers of SavPresentations, to and from .savpre; the slides as PDF or pictures too.'], ['savbooks', 'Un documento o un ePub diventa un libro .savboo, e un libro diventa ePub, Word o PDF.', 'A document or an ePub becomes a .savboo book, and a book becomes ePub, Word or PDF.'], ['savwhiteboard', 'Una lavagna diventa PNG, SVG o PDF, oppure un diagramma di SavDiagrams.', 'A board becomes PNG, SVG or PDF, or a SavDiagrams diagram.'], ['savdiagrams', 'Un diagramma, o un file draw.io, diventa PNG, SVG o PDF; un file draw.io diventa un diagramma .savdia.', 'A diagram, or a draw.io file, becomes PNG, SVG or PDF; a draw.io file becomes a .savdia diagram.'], ['savnotes', 'Un quaderno diventa PDF o immagini delle pagine; un PDF diventa un quaderno su cui scrivere.', 'A notebook becomes PDF or pictures of its pages; a PDF becomes a notebook to write on.'], ['savtasks', 'Una lista diventa CSV, Markdown o testo, e un elenco puntato diventa una lista .savtas.', 'A list becomes CSV, Markdown or text, and a bulleted list becomes a .savtas list.'], ['savcontacts', 'vCard, CSV di Google e Outlook e .savcon, letti e scritti come fa SavContacts.', 'vCard, Google and Outlook CSV and .savcon, read and written as SavContacts does.'], ['savcalendar', 'iCalendar, CSV e .savcal, letti e scritti come fa SavCalendar.', 'iCalendar, CSV and .savcal, read and written as SavCalendar does.'], ['savcompresser', 'Lo stesso motore per video e audio, scaricato una volta per tutte e due: un file convertito qui si riduce poi in SavCompresser.', 'The same engine for videos and audio, downloaded once for both: a file converted here is then made smaller in SavCompresser.'], ['savscores', 'Uno spartito .savsco o MusicXML diventa PDF, MIDI o un’immagine per pagina.', 'A .savsco or MusicXML score becomes PDF, MIDI or a picture of each page.']],
    'savcompresser' => [['savdrive', 'Dal menu di un file di SavDrive, o di più file selezionati, «Comprimi con SavCompresser»; i risultati si salvano nella cartella SavCompresser.', 'From the menu of a SavDrive file, or of several selected files, «Compress with SavCompresser»; the results are saved in the SavCompresser folder.'], ['savphotos', 'Una foto o un video di SavPhotos diventa più leggero, dal menu del visualizzatore o dalla barra delle foto scelte.', 'A SavPhotos photo or video gets lighter, from the menu of the viewer or the bar of the chosen photos.'], ['savconverter', 'Lo stesso motore di SavConverter per video, audio e GIF, scaricato una volta per tutte e due le app.', 'The same engine as SavConverter for videos, audio and GIFs, downloaded once for both apps.'], ['savpdfs', 'Un PDF ridotto si apre in SavPdfs con un tocco, da leggere, firmare o modificare.', 'A smaller PDF opens in SavPdfs with one press, to read, sign or edit.'], ['savdocuments', 'Word e OpenDocument più leggeri, con le immagini ridotte; il risultato si apre in SavDocuments.', 'Lighter Word and OpenDocument files, with their pictures made smaller; the result opens in SavDocuments.'], ['savpresentations', 'PowerPoint e OpenDocument con le immagini ridotte, da aprire in SavPresentations.', 'PowerPoint and OpenDocument with their pictures made smaller, to open in SavPresentations.'], ['savspreadsheets', 'Excel e OpenDocument con le immagini ridotte, da aprire in SavSpreadsheets.', 'Excel and OpenDocument with their pictures made smaller, to open in SavSpreadsheets.'], ['savbooks', 'Un EPUB più leggero, con le immagini ridotte, si apre in SavBooks.', 'A lighter EPUB, with its pictures made smaller, opens in SavBooks.']],
    'savauthenticator' => [['savdrive', 'I codici sono cifrati con la chiave del Vault di SavDrive: lo stesso PIN e la stessa password di ripristino, e nemmeno il server li può leggere.', 'The codes are encrypted with the key of the SavDrive Vault: the same PIN and the same recovery password, and not even the server can read them.']],
    'savdiary' => [['savdrive', 'Le pagine e le foto sono cifrate con la chiave del Vault di SavDrive: lo stesso PIN e la stessa password di ripristino, e nemmeno il server le può leggere.', 'The pages and photos are encrypted with the key of the SavDrive Vault: the same PIN and the same recovery password, and not even the server can read them.']],
    'savscores' => [['savdocuments', 'La prima pagina di uno spartito entra in un documento e resta collegata: cambi lo spartito qui, il documento si aggiorna.', 'The first page of a score goes into a document and stays linked: change the score here and the document updates.'], ['savpresentations', 'Lo stesso spartito in una slide, per la lezione o il concerto.', 'The same score on a slide, for the lesson or the concert.'], ['savdrive', 'Gli spartiti come file nel drive, accanto alle registrazioni e ai PDF.', 'Scores as files in the drive, next to the recordings and the PDFs.'], ['savconverter', 'Uno spartito diventa PDF, MIDI o immagini anche in SavConverter, insieme ad altri file.', 'A score becomes PDF, MIDI or pictures in SavConverter too, with other files.']],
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
];
