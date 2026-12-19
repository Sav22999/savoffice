/* Written by tools/catalog.php from the data of the site: do not edit by hand. */
window.SAVOFFICE_DETAILS = {
    "savauthenticator": {
        "page": "https://www.savoffice.eu/apps/savauthenticator/",
        "url": "https://www.savoffice.eu/savauthenticator/",
        "privacy": "https://www.savoffice.eu/savauthenticator/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savauthenticator",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savauthenticator",
        "level": 3,
        "files": [
            "otpauth://",
            "QR",
            "Google Authenticator",
            "Aegis",
            "2FAS",
            "Bitwarden",
            "PDF",
            "JSON"
        ],
        "it": {
            "lead": "I codici della verifica in due passaggi di ogni sito, anche fuori da SavOffice, sincronizzati con il tuo account e cifrati nel browser con il PIN del Vault di SavDrive: il server non vede mai un codice. Li aggiungi inquadrando il codice QR o li porti da un’altra app, anche da un PDF.",
            "feat": [
                [
                    "Cifrati con il Vault",
                    "Ogni codice è cifrato nel tuo browser con il PIN del Vault di SavDrive: il server non vede mai un codice, un nome o una chiave."
                ],
                [
                    "Da ogni altra app",
                    "Google Authenticator, Aegis, 2FAS, Bitwarden, andOTP, i link otpauth:// e perfino i resoconti in PDF: i codici entrano in un minuto, senza doppioni."
                ],
                [
                    "Un tocco e copiato",
                    "Il codice si copia premendolo; negli ultimi secondi c’è già il successivo, e l’orologio si corregge con quello del server."
                ],
                [
                    "In ordine come vuoi",
                    "Trascina i codici dove vuoi, o mettili per nome, per data o per uso: l’ordine ti segue su ogni dispositivo."
                ],
                [
                    "Anche offline",
                    "Una volta aperti, i codici funzionano senza connessione, e un backup cifrato con la tua password li porta ovunque."
                ]
            ],
            "extra": "I codici di verifica di ogni sito, anche fuori da SavOffice, cifrati nel tuo browser con il PIN del Vault: il server non vede mai un codice. Li porti da Google Authenticator, Aegis, 2FAS o da un PDF in un minuto.",
            "works": [
                [
                    "savdrive",
                    "I codici sono cifrati con la chiave del Vault di SavDrive: lo stesso PIN e la stessa password di ripristino, e nemmeno il server li può leggere.",
                    [
                        "I codici si aprono con il PIN del Vault di SavDrive, o con la sua password di ripristino",
                        "Il PIN si cambia nel Vault di SavDrive, e i codici seguono"
                    ]
                ]
            ],
            "all": [
                [
                    "Codici",
                    [
                        "TOTP a 6, 7 o 8 cifre con SHA-1, SHA-256 o SHA-512, HOTP a contatore e Steam Guard",
                        "Un tocco copia il codice; il cerchio dice i secondi che restano, e negli ultimi c’è già il successivo",
                        "Codici nascosti finché non li premi, se vuoi",
                        "Preferiti, ricerca, cestino per 30 giorni",
                        "Ordine a mano trascinando, per nome A–Z e Z–A, per data o per uso, uguale su ogni dispositivo"
                    ]
                ],
                [
                    "Aggiungere",
                    [
                        "Inquadrando il codice QR con la fotocamera, da un’immagine o da un PDF, o scrivendo la chiave",
                        "Da Google Authenticator (i codici QR di «Trasferisci account»), Aegis, 2FAS, Bitwarden, andOTP e link otpauth://",
                        "Dai resoconti in PDF di altre app, come quello di Step Two, o dalle stampe con i codici QR",
                        "Un elenco da spuntare prima di aggiungere, con i codici che hai già segnati"
                    ]
                ],
                [
                    "Sicurezza",
                    [
                        "Cifrati nel browser con la chiave del Vault di SavDrive: il server tiene solo dati che non può leggere",
                        "Ogni modifica chiede la prova del Vault aperto: una sessione rubata non basta per cambiare o cancellare i codici",
                        "Il Vault si blocca da solo dopo i minuti che scegli"
                    ]
                ],
                [
                    "Backup e passaggi",
                    [
                        "Un file di backup cifrato con una password tua, da riaprire qui",
                        "Il codice QR di un codice, o i link otpauth://, per portarlo in un’altra app",
                        "Offline dopo la prima apertura, con l’orologio corretto con quello del server"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "The two-step verification codes of every site, outside SavOffice too, synced with your account and encrypted in the browser with the PIN of the SavDrive Vault: the server never sees a code. Add them by scanning the QR code or bring them from another app, even from a PDF.",
            "feat": [
                [
                    "Encrypted with the Vault",
                    "Every code is encrypted in your browser with the PIN of the SavDrive Vault: the server never sees a code, a name or a key."
                ],
                [
                    "From any other app",
                    "Google Authenticator, Aegis, 2FAS, Bitwarden, andOTP, otpauth:// links and even PDF reports: the codes come in within a minute, without duplicates."
                ],
                [
                    "One press, copied",
                    "Press a code to copy it; in the last seconds the next one is already there, and the clock is corrected with the server’s."
                ],
                [
                    "In the order you want",
                    "Drag the codes where you want, or sort them by name, by date or by use: the order follows you on every device."
                ],
                [
                    "Offline too",
                    "Once opened, the codes work without a connection, and a backup encrypted with your password takes them anywhere."
                ]
            ],
            "extra": "The verification codes of every site, outside SavOffice too, encrypted in your browser with the PIN of the Vault: the server never sees a code. Bring them from Google Authenticator, Aegis, 2FAS or a PDF in a minute.",
            "works": [
                [
                    "savdrive",
                    "The codes are encrypted with the key of the SavDrive Vault: the same PIN and the same recovery password, and not even the server can read them.",
                    [
                        "The codes open with the PIN of the SavDrive Vault, or with its recovery password",
                        "The PIN is changed in the SavDrive Vault, and the codes follow"
                    ]
                ]
            ],
            "all": [
                [
                    "Codes",
                    [
                        "TOTP of 6, 7 or 8 digits with SHA-1, SHA-256 or SHA-512, counter-based HOTP and Steam Guard",
                        "One press copies the code; the ring shows the seconds left, and in the last ones the next code is there",
                        "Codes hidden until you press them, if you want",
                        "Favourites, search, a trash kept 30 days",
                        "Order by hand by dragging, by name A–Z and Z–A, by date or by use, the same on every device"
                    ]
                ],
                [
                    "Adding",
                    [
                        "By scanning the QR code with the camera, from a picture or a PDF, or by typing the key",
                        "From Google Authenticator (the QR codes of “Transfer accounts”), Aegis, 2FAS, Bitwarden, andOTP and otpauth:// links",
                        "From the PDF reports of other apps, such as Step Two’s, or from printouts with QR codes",
                        "A list to tick before adding, with the codes you already have marked"
                    ]
                ],
                [
                    "Security",
                    [
                        "Encrypted in the browser with the key of the SavDrive Vault: the server keeps only data it cannot read",
                        "Every change needs the proof of the open Vault: a stolen session is not enough to change or delete the codes",
                        "The Vault locks itself after the minutes you choose"
                    ]
                ],
                [
                    "Backups and moves",
                    [
                        "A backup file encrypted with a password of your own, to open here again",
                        "The QR code of a code, or the otpauth:// links, to take it to another app",
                        "Offline after the first opening, with the clock corrected with the server’s"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savbooks": {
        "page": "https://www.savoffice.eu/apps/savbooks/",
        "url": "https://www.savoffice.eu/savbooks/",
        "privacy": "https://www.savoffice.eu/savbooks/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savbooks",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savbooks",
        "level": 3,
        "files": [
            ".savboo",
            ".savdoc",
            "EPUB",
            "PDF",
            ".docx",
            "FB2"
        ],
        "it": {
            "lead": "Scrivi il tuo libro capitolo per capitolo, disegna la copertina, guardalo come lo mostra un e-reader e pubblicalo in EPUB. Puoi partire da zero, da un documento di SavDocuments (anche da un file .savdoc) o da un file Word, OpenDocument, EPUB, FB2, Markdown o di testo: diventa un libro da solo.",
            "feat": [
                [
                    "Da un documento a un libro",
                    "Parti da SavDocuments, da un .savdoc o da un Word: diventa un libro da solo."
                ],
                [
                    "La copertina si disegna",
                    "Sei grafiche pronte o una tua immagine a 1600 × 2560 pixel."
                ],
                [
                    "Pronto per i negozi",
                    "EPUB 3 pronto da pubblicare, più PDF, .savboo e Word."
                ],
                [
                    "Capitoli da trascinare",
                    "Un elenco con le parole di ognuno e l’etichetta «Capitolo uno»."
                ],
                [
                    "Fatto dai dati del libro",
                    "Frontespizio, colophon, dedica, indice e note; anteprima su telefono, e-reader e tablet."
                ]
            ],
            "extra": "Parte da un documento di SavDocuments o da un file .savdoc e lo trasforma in libro; la copertina si disegna da sola, e l’EPUB è pronto per i negozi.",
            "works": [
                [
                    "savdocuments",
                    "Scrivi in SavDocuments, poi apri il documento qui: i titoli diventano capitoli, con le loro immagini e note.",
                    [
                        "Scrivi in SavDocuments, poi apri il documento qui",
                        "I titoli diventano capitoli; immagini e note vengono con loro"
                    ]
                ],
                [
                    "savnotes",
                    "Gli appunti e la scaletta a mano, prima di scrivere il libro.",
                    [
                        "Gli appunti e la scaletta a mano, prima di scrivere il libro"
                    ]
                ],
                [
                    "savdrive",
                    "Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.",
                    [
                        "Le immagini del tuo drive, dalla finestra «Inserisci media»",
                        "Un file del drive si apre qui, e il tasto a forma di nuvola lo risalva"
                    ]
                ],
                [
                    "savdiagrams",
                    "Un diagramma di SavDiagrams dalla finestra «Inserisci media», che resta collegato.",
                    [
                        "Un diagramma di SavDiagrams dalla finestra «Inserisci media», che resta collegato"
                    ]
                ],
                [
                    "savwhiteboard",
                    "Una lavagna di SavWhiteboard dalla finestra «Inserisci media»: resta collegata e si aggiorna.",
                    [
                        "Una lavagna di SavWhiteboard dalla finestra «Inserisci media»: resta collegata e si aggiorna"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Celle come tabella o un grafico di SavSpreadsheets, dalla finestra «Inserisci media», che si aggiornano dal foglio.",
                    [
                        "Celle come tabella o un grafico di SavSpreadsheets, dalla finestra «Inserisci media», che si aggiornano dal foglio"
                    ]
                ],
                [
                    "savpdfs",
                    "Il PDF esportato si apre in SavPdfs, da firmare, unire o modificare.",
                    [
                        "Il PDF esportato si apre in SavPdfs, da firmare, unire o modificare"
                    ]
                ],
                [
                    "savconverter",
                    "Un libro .savboo diventa ePub, Word o PDF in SavConverter, e un ePub diventa un libro.",
                    [
                        "Un libro .savboo diventa ePub, Word o PDF in SavConverter, e un ePub diventa un libro"
                    ]
                ],
                [
                    "savscores",
                    "Un esempio musicale nel libro: la prima pagina di uno spartito, sempre aggiornata.",
                    []
                ]
            ],
            "all": [
                [
                    "Da dove parti",
                    [
                        "Da zero, da un documento di SavDocuments o da un .savdoc",
                        "Da un file Word, OpenDocument, EPUB, FB2, Markdown o testo",
                        "Diventa un libro da solo"
                    ]
                ],
                [
                    "Capitoli",
                    [
                        "Un elenco da trascinare",
                        "Le parole di ogni capitolo",
                        "L’etichetta «Capitolo uno»"
                    ]
                ],
                [
                    "Copertina e pagine",
                    [
                        "Copertina in sei grafiche o con una tua immagine, a 1600 × 2560 pixel",
                        "Frontespizio, colophon, dedica, indice e note, fatti dai dati del libro"
                    ]
                ],
                [
                    "Anteprima ed esporta",
                    [
                        "Anteprima su telefono, e-reader e tablet",
                        "EPUB 3 pronto per i negozi",
                        "PDF, .savboo e Word"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "Write your book chapter by chapter, design its cover, see it as an e-reader shows it and publish it as EPUB. Start from scratch, from a SavDocuments document (or a .savdoc file) or from a Word, OpenDocument, EPUB, FB2, Markdown or text file: it becomes a book by itself.",
            "feat": [
                [
                    "From a document to a book",
                    "Start from SavDocuments, a .savdoc or a Word file: it becomes a book by itself."
                ],
                [
                    "The cover draws itself",
                    "Six ready designs or a picture of your own at 1600 × 2560 pixels."
                ],
                [
                    "Ready for the shops",
                    "EPUB 3 ready to publish, plus PDF, .savboo and Word."
                ],
                [
                    "Chapters you drag",
                    "A list with each one’s word count and a “Chapter One” label."
                ],
                [
                    "Made from the book’s data",
                    "Title page, colophon, dedication, contents and notes; preview on phone, e-reader and tablet."
                ]
            ],
            "extra": "Starts from a SavDocuments document or a .savdoc file and turns it into a book; the cover draws itself, and the EPUB is ready for the shops.",
            "works": [
                [
                    "savdocuments",
                    "Write in SavDocuments, then open the document here: headings become chapters, with their pictures and notes.",
                    [
                        "Write in SavDocuments, then open the document here",
                        "Headings become chapters; pictures and notes come along"
                    ]
                ],
                [
                    "savnotes",
                    "Handwritten notes and the outline, before writing the book.",
                    [
                        "Handwritten notes and the outline, before writing the book"
                    ]
                ],
                [
                    "savdrive",
                    "Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.",
                    [
                        "Pictures from your drive, from the Insert media window",
                        "A drive file opens here, and the cloud button saves it back"
                    ]
                ],
                [
                    "savdiagrams",
                    "A SavDiagrams diagram from the Insert media window, which stays linked.",
                    [
                        "A SavDiagrams diagram from the Insert media window, which stays linked"
                    ]
                ],
                [
                    "savwhiteboard",
                    "A SavWhiteboard board from the Insert media window: it stays linked and updates.",
                    [
                        "A SavWhiteboard board from the Insert media window: it stays linked and updates"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Cells as a table or a SavSpreadsheets chart, from the Insert media window, refreshed from the sheet.",
                    [
                        "Cells as a table or a SavSpreadsheets chart, from the Insert media window, refreshed from the sheet"
                    ]
                ],
                [
                    "savpdfs",
                    "The exported PDF opens in SavPdfs, to sign, merge or edit.",
                    [
                        "The exported PDF opens in SavPdfs, to sign, merge or edit"
                    ]
                ],
                [
                    "savconverter",
                    "A .savboo book becomes ePub, Word or PDF in SavConverter, and an ePub becomes a book.",
                    [
                        "A .savboo book becomes ePub, Word or PDF in SavConverter, and an ePub becomes a book"
                    ]
                ],
                [
                    "savscores",
                    "A musical example in the book: the first page of a score, always up to date.",
                    []
                ]
            ],
            "all": [
                [
                    "Where you start",
                    [
                        "From scratch, from a SavDocuments document or a .savdoc",
                        "From a Word, OpenDocument, EPUB, FB2, Markdown or text file",
                        "It becomes a book by itself"
                    ]
                ],
                [
                    "Chapters",
                    [
                        "A list you drag",
                        "The word count of each chapter",
                        "A “Chapter One” label"
                    ]
                ],
                [
                    "Cover and pages",
                    [
                        "A cover in six designs or with a picture of your own, at 1600 × 2560 pixels",
                        "Title page, colophon, dedication, contents and notes, made from the book’s data"
                    ]
                ],
                [
                    "Preview and export",
                    [
                        "Preview on phone, e-reader and tablet",
                        "EPUB 3 ready for the shops",
                        "PDF, .savboo and Word"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savcalendar": {
        "page": "https://www.savoffice.eu/apps/savcalendar/",
        "url": "https://www.savoffice.eu/savcalendar/",
        "privacy": "https://www.savoffice.eu/savcalendar/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savcalendar",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savcalendar",
        "level": 3,
        "files": [
            ".savcal",
            ".ics",
            "CSV"
        ],
        "it": {
            "lead": "Un calendario libero con giorno, settimana, mese e agenda, più calendari, ripetizioni e fusi orari. Ha lo stesso account di SavSchedules: le date scelte e i posti prenotati compaiono da soli, e dal calendario nasce un sondaggio.",
            "feat": [
                [
                    "Giorno, settimana, mese, agenda",
                    "Più calendari, ripetizioni con eccezioni e fusi orari."
                ],
                [
                    "Eventi da disegnare",
                    "Trascini e allunghi gli eventi; la settimana come la vuoi tu."
                ],
                [
                    "Sul telefono, nei due sensi",
                    "iPhone, Android, Mac e Thunderbird sincronizzati (CalDAV); un link privato per Google e Outlook."
                ],
                [
                    "Tutto SavOffice si ritrova qui",
                    "Sondaggi, posti prenotati, scadenze dei moduli e newsletter programmate."
                ],
                [
                    "Anche offline",
                    "File .savcal, .ics e CSV; funziona senza connessione."
                ]
            ],
            "extra": "Inviti chiunque via email (sì, forse, no), condividi i calendari e li sincronizzi con telefono e computer (CalDAV); e ci trovi da soli sondaggi, posti prenotati, scadenze e newsletter.",
            "works": [
                [
                    "savschedules",
                    "Date scelte e posti prenotati compaiono da soli.",
                    [
                        "Date scelte e posti prenotati compaiono da soli",
                        "Dal calendario parte un sondaggio"
                    ]
                ],
                [
                    "savtasks",
                    "Le attività con scadenza sono nel giorno giusto.",
                    [
                        "Le attività con scadenza sono nel giorno giusto"
                    ]
                ],
                [
                    "savforms",
                    "Le scadenze dei moduli, che si chiudono da soli.",
                    [
                        "Le scadenze dei moduli, che si chiudono da soli"
                    ]
                ],
                [
                    "savnewsletters",
                    "Le newsletter programmate, nel giorno in cui partiranno.",
                    [
                        "Le newsletter programmate, nel giorno in cui partiranno"
                    ]
                ],
                [
                    "savcontacts",
                    "I compleanni dei contatti, con gli anni che compiono.",
                    [
                        "I compleanni dei contatti, con gli anni che compiono"
                    ]
                ],
                [
                    "savconverter",
                    "iCalendar, CSV e .savcal convertiti l’uno nell’altro in SavConverter, come li legge SavCalendar.",
                    [
                        "iCalendar, CSV e .savcal convertiti l’uno nell’altro in SavConverter, come li legge SavCalendar"
                    ]
                ]
            ],
            "all": [
                [
                    "Viste",
                    [
                        "Giorno, settimana, mese e agenda",
                        "Più calendari",
                        "Settimana personalizzabile: primo giorno e giorni mostrati"
                    ]
                ],
                [
                    "Eventi",
                    [
                        "Disegna, trascina e allunga gli eventi",
                        "Ripetizioni con eccezioni",
                        "Fusi orari"
                    ]
                ],
                [
                    "Fuori da qui",
                    [
                        "Sincronizzazione nei due sensi con telefono, computer e Thunderbird (CalDAV)",
                        "Una password per ogni dispositivo, mai quella dell’account",
                        "Un link privato per Google Calendar, Outlook e Apple",
                        "Iscrizioni a calendari .ics"
                    ]
                ],
                [
                    "Da SavOffice",
                    [
                        "Sondaggi e posti prenotati di SavSchedules",
                        "Attività con scadenza di SavTasks",
                        "Scadenze dei moduli e newsletter programmate",
                        "File .savcal, .ics e CSV; anche offline"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "A free calendar with day, week, month and agenda, several calendars, repetitions and time zones. It shares the account with SavSchedules: dates chosen and places booked show up by themselves, and a poll can start from the calendar.",
            "feat": [
                [
                    "Day, week, month, agenda",
                    "Several calendars, repetitions with exceptions and time zones."
                ],
                [
                    "Events you draw",
                    "Drag and stretch events; the week the way you want it."
                ],
                [
                    "On your phone, both ways",
                    "iPhone, Android, Mac and Thunderbird in sync (CalDAV); a private link for Google and Outlook."
                ],
                [
                    "All of SavOffice shows up here",
                    "Polls, booked slots, form deadlines and planned newsletters."
                ],
                [
                    "Offline too",
                    ".savcal, .ics and CSV files; works with no connection."
                ]
            ],
            "extra": "Invite anyone by email (yes, maybe, no), share your calendars and sync them with your phone and computer (CalDAV); and polls, booked slots, due days and newsletters show up in it by themselves.",
            "works": [
                [
                    "savschedules",
                    "Chosen dates and booked slots show up by themselves.",
                    [
                        "Chosen dates and booked slots show up by themselves",
                        "A poll can start from the calendar"
                    ]
                ],
                [
                    "savtasks",
                    "Tasks with a due day sit on the right day.",
                    [
                        "Tasks with a due day sit on the right day"
                    ]
                ],
                [
                    "savforms",
                    "The deadlines of forms, which close by themselves.",
                    [
                        "The deadlines of forms, which close by themselves"
                    ]
                ],
                [
                    "savnewsletters",
                    "Planned newsletters, on the day they will go out.",
                    [
                        "Planned newsletters, on the day they will go out"
                    ]
                ],
                [
                    "savcontacts",
                    "The birthdays of your contacts, with the age they turn.",
                    [
                        "The birthdays of your contacts, with the age they turn"
                    ]
                ],
                [
                    "savconverter",
                    "iCalendar, CSV and .savcal converted into each other in SavConverter, as SavCalendar reads them.",
                    [
                        "iCalendar, CSV and .savcal converted into each other in SavConverter, as SavCalendar reads them"
                    ]
                ]
            ],
            "all": [
                [
                    "Views",
                    [
                        "Day, week, month and agenda",
                        "Several calendars",
                        "A week of your own: first day and days shown"
                    ]
                ],
                [
                    "Events",
                    [
                        "Draw, drag and stretch events",
                        "Repetitions with exceptions",
                        "Time zones"
                    ]
                ],
                [
                    "Beyond here",
                    [
                        "Two-way sync with phone, computer and Thunderbird (CalDAV)",
                        "A password for each device, never the one of the account",
                        "A private link for Google Calendar, Outlook and Apple",
                        "Subscriptions to .ics calendars"
                    ]
                ],
                [
                    "From SavOffice",
                    [
                        "Polls and booked slots from SavSchedules",
                        "Tasks with a due day from SavTasks",
                        "Form deadlines and planned newsletters",
                        ".savcal, .ics and CSV files; offline too"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savcompresser": {
        "page": "https://www.savoffice.eu/apps/savcompresser/",
        "url": "https://www.savoffice.eu/savcompresser/",
        "privacy": "https://www.savoffice.eu/savcompresser/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savcompresser",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savcompresser",
        "level": 3,
        "files": [
            "PDF",
            "JPEG",
            "PNG",
            "HEIC",
            "MP4",
            "MP3",
            ".docx",
            ".pptx",
            ".xlsx",
            "EPUB"
        ],
        "it": {
            "lead": "Riduci PDF, foto, video, audio e documenti Office con la qualità che scegli, direttamente nel browser: i file non vengono caricati da nessuna parte. Per ogni file vedi quanto è diventato più piccolo, e se non si riduce resta l’originale. Si usa anche senza account.",
            "feat": [
                [
                    "Quattro livelli",
                    "Qualità originale, alta, media o bassa: gli stessi per PDF, foto, video, audio e documenti."
                ],
                [
                    "Prima e dopo",
                    "Per ogni file la dimensione di prima e di dopo e quanto è più piccolo; se non si riduce, resta l’originale."
                ],
                [
                    "Nel tuo browser",
                    "I file non vengono caricati per essere compressi: tutto succede sul dispositivo, anche i video."
                ],
                [
                    "Molti file, un clic",
                    "Una cartella intera o una selezione di SavDrive; i risultati scaricati o salvati in SavDrive, e il totale di quanto hai compresso."
                ],
                [
                    "Anche senza account",
                    "Apri, comprimi e scarica: niente viene conservato."
                ]
            ],
            "extra": "Quattro livelli, gli stessi per ogni tipo di file, e per ognuno vedi quanto è diventato più piccolo; se un file non si riduce, resta l’originale. Tutto avviene nel browser, anche i video.",
            "works": [
                [
                    "savdrive",
                    "Dal menu di un file di SavDrive, o di più file selezionati, «Comprimi con SavCompresser»; i risultati si salvano nella cartella SavCompresser.",
                    [
                        "«Comprimi con SavCompresser» nel menu di un file, o di più file selezionati, li apre qui",
                        "I risultati salvati in SavDrive, nella cartella SavCompresser"
                    ]
                ],
                [
                    "savphotos",
                    "Una foto o un video di SavPhotos diventa più leggero, dal menu del visualizzatore o dalla barra delle foto scelte.",
                    [
                        "«Comprimi con SavCompresser» nel menu di una foto o di un video, o per quelli scelti"
                    ]
                ],
                [
                    "savconverter",
                    "Lo stesso motore di SavConverter per video, audio e GIF, scaricato una volta per tutte e due le app.",
                    [
                        "Il motore di SavConverter per video, audio e GIF, scaricato una volta per tutte e due"
                    ]
                ],
                [
                    "savpdfs",
                    "Un PDF ridotto si apre in SavPdfs con un tocco, da leggere, firmare o modificare.",
                    [
                        "Un PDF ridotto si apre in SavPdfs"
                    ]
                ],
                [
                    "savdocuments",
                    "Word e OpenDocument più leggeri, con le immagini ridotte; il risultato si apre in SavDocuments.",
                    [
                        "Word e OpenDocument con le immagini ridotte; il risultato si apre in SavDocuments"
                    ]
                ],
                [
                    "savpresentations",
                    "PowerPoint e OpenDocument con le immagini ridotte, da aprire in SavPresentations.",
                    [
                        "PowerPoint e OpenDocument con le immagini ridotte, da aprire in SavPresentations"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Excel e OpenDocument con le immagini ridotte, da aprire in SavSpreadsheets.",
                    [
                        "Excel e OpenDocument con le immagini ridotte, da aprire in SavSpreadsheets"
                    ]
                ],
                [
                    "savbooks",
                    "Un EPUB più leggero, con le immagini ridotte, si apre in SavBooks.",
                    [
                        "Un EPUB con le immagini ridotte si apre in SavBooks"
                    ]
                ]
            ],
            "all": [
                [
                    "PDF",
                    [
                        "Le immagini all’interno riscritte più leggere, le parti inutilizzate e le miniature rimosse",
                        "Il testo, i link e i moduli restano come erano"
                    ]
                ],
                [
                    "Immagini",
                    [
                        "JPEG, WebP e AVIF a una qualità più bassa, PNG con una tavolozza di colori",
                        "HEIC, BMP, TIFF e GIF; alla qualità originale vanno via solo i metadati",
                        "Ai livelli più bassi anche una dimensione più piccola"
                    ]
                ],
                [
                    "Video e audio",
                    [
                        "MP4, MOV, MKV, WebM e altri formati, fino a 1080p o 720p ai livelli più bassi",
                        "MP3, AAC, Ogg, Opus; WAV, AIFF e FLAC senza perdite in FLAC, o in MP3",
                        "Il motore di SavConverter, scaricato una volta per tutte e due le app"
                    ]
                ],
                [
                    "Documenti",
                    [
                        "Word, Excel, PowerPoint, OpenDocument ed EPUB con le loro immagini ridotte"
                    ]
                ],
                [
                    "Come lavora",
                    [
                        "Molti file insieme, dal dispositivo, da una cartella o da SavDrive",
                        "Per ogni file la dimensione prima e dopo; se non si riduce, resta l’originale",
                        "Risultati scaricati, salvati in SavDrive o aperti nell’app di SavOffice che li legge",
                        "La cronologia delle compressioni e il totale compresso nell’account",
                        "Senza account: solo da scaricare, niente conservato"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Facoltativo",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "Make PDFs, photos, videos, audio and Office documents smaller at the quality you choose, right in the browser: the files are not uploaded anywhere. For each file you see how much smaller it got, and if it does not shrink the original stays. It works without an account too.",
            "feat": [
                [
                    "Four levels",
                    "Original, high, medium or low quality: the same for PDFs, photos, videos, audio and documents."
                ],
                [
                    "Before and after",
                    "For each file the size before and after and how much smaller it is; if it does not shrink, the original stays."
                ],
                [
                    "In your browser",
                    "The files are not uploaded to be compressed: everything happens on the device, videos too."
                ],
                [
                    "Many files, one click",
                    "A whole folder or a selection from SavDrive; the results downloaded or saved in SavDrive, and the total of what you have compressed."
                ],
                [
                    "Without an account too",
                    "Open, compress and download: nothing is kept."
                ]
            ],
            "extra": "Four levels, the same for every kind of file, and for each one you see how much smaller it got; if a file does not shrink, the original stays. Everything happens in the browser, videos too.",
            "works": [
                [
                    "savdrive",
                    "From the menu of a SavDrive file, or of several selected files, «Compress with SavCompresser»; the results are saved in the SavCompresser folder.",
                    [
                        "«Compress with SavCompresser» in the menu of a file, or of several selected files, opens them here",
                        "The results saved in SavDrive, in the SavCompresser folder"
                    ]
                ],
                [
                    "savphotos",
                    "A SavPhotos photo or video gets lighter, from the menu of the viewer or the bar of the chosen photos.",
                    [
                        "«Compress with SavCompresser» in the menu of a photo or a video, or for the chosen ones"
                    ]
                ],
                [
                    "savconverter",
                    "The same engine as SavConverter for videos, audio and GIFs, downloaded once for both apps.",
                    [
                        "The engine of SavConverter for videos, audio and GIFs, downloaded once for both"
                    ]
                ],
                [
                    "savpdfs",
                    "A smaller PDF opens in SavPdfs with one press, to read, sign or edit.",
                    [
                        "A smaller PDF opens in SavPdfs"
                    ]
                ],
                [
                    "savdocuments",
                    "Lighter Word and OpenDocument files, with their pictures made smaller; the result opens in SavDocuments.",
                    [
                        "Word and OpenDocument with their pictures made smaller; the result opens in SavDocuments"
                    ]
                ],
                [
                    "savpresentations",
                    "PowerPoint and OpenDocument with their pictures made smaller, to open in SavPresentations.",
                    [
                        "PowerPoint and OpenDocument with their pictures made smaller, to open in SavPresentations"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Excel and OpenDocument with their pictures made smaller, to open in SavSpreadsheets.",
                    [
                        "Excel and OpenDocument with their pictures made smaller, to open in SavSpreadsheets"
                    ]
                ],
                [
                    "savbooks",
                    "A lighter EPUB, with its pictures made smaller, opens in SavBooks.",
                    [
                        "An EPUB with its pictures made smaller opens in SavBooks"
                    ]
                ]
            ],
            "all": [
                [
                    "PDFs",
                    [
                        "The pictures inside written again lighter, the unused parts and the thumbnails removed",
                        "The text, the links and the forms stay as they were"
                    ]
                ],
                [
                    "Pictures",
                    [
                        "JPEG, WebP and AVIF at a lower quality, PNG with a palette of colours",
                        "HEIC, BMP, TIFF and GIF; at the original quality only the metadata goes",
                        "At the lower levels a smaller size too"
                    ]
                ],
                [
                    "Videos and audio",
                    [
                        "MP4, MOV, MKV, WebM and other formats, down to 1080p or 720p at the lower levels",
                        "MP3, AAC, Ogg, Opus; WAV, AIFF and FLAC losslessly into FLAC, or into MP3",
                        "The engine of SavConverter, downloaded once for both apps"
                    ]
                ],
                [
                    "Documents",
                    [
                        "Word, Excel, PowerPoint, OpenDocument and EPUB with their pictures made smaller"
                    ]
                ],
                [
                    "How it works",
                    [
                        "Many files at once, from the device, a folder or SavDrive",
                        "For each file the size before and after; if it does not shrink, the original stays",
                        "Results downloaded, saved in SavDrive or opened in the SavOffice app that reads them",
                        "The history of the compressions and the total compressed in the account",
                        "Without an account: download only, nothing kept"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Optional",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savcontacts": {
        "page": "https://www.savoffice.eu/apps/savcontacts/",
        "url": "https://www.savoffice.eu/savcontacts/",
        "privacy": "https://www.savoffice.eu/savcontacts/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savcontacts",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savcontacts",
        "level": 3,
        "files": [
            ".savcon",
            "vCard",
            "CSV"
        ],
        "it": {
            "lead": "Email, telefoni, indirizzi e compleanni delle persone che conosci, in gruppi e senza doppioni. Entrano ed escono come vCard e CSV di Google e Outlook, e le altre app di SavOffice li trovano: SavMail suggerisce i destinatari, SavCalendar ricorda i compleanni. Ha lo stesso account delle altre app di SavOffice.",
            "feat": [
                [
                    "Senza doppioni",
                    "Lo stesso contatto scritto due volte viene trovato e unito con un tocco."
                ],
                [
                    "Entrano ed escono interi",
                    "vCard 3.0 e 4.0, CSV di Google e Outlook, senza perdere niente."
                ],
                [
                    "Tutto quello che serve",
                    "Email, telefoni, indirizzi e compleanni, con le loro etichette."
                ],
                [
                    "In ordine",
                    "Gruppi, preferiti, ricerca veloce, ordine per nome o cognome."
                ],
                [
                    "Le altre app li trovano",
                    "SavMail suggerisce i destinatari, SavCalendar ricorda i compleanni."
                ]
            ],
            "extra": "Lo stesso contatto scritto due volte viene trovato e unito; vCard e CSV di Google e Outlook entrano ed escono senza perdere niente.",
            "works": [
                [
                    "savphotos",
                    "Le persone riconosciute in SavPhotos sono i tuoi contatti: il nome cambiato qui cambia anche lì.",
                    [
                        "Le persone riconosciute in SavPhotos sono i tuoi contatti: il nome cambiato qui cambia anche lì",
                        "Nella scheda del contatto, le sue foto in SavPhotos"
                    ]
                ],
                [
                    "savmail",
                    "Mentre scrivi a qualcuno, SavMail ti suggerisce i destinatari dalla rubrica.",
                    [
                        "Mentre scrivi a qualcuno, SavMail ti suggerisce i destinatari dalla rubrica"
                    ]
                ],
                [
                    "savcalendar",
                    "I compleanni dei contatti compaiono nel calendario, con gli anni che compiono.",
                    [
                        "I compleanni dei contatti compaiono nel calendario, con gli anni che compiono"
                    ]
                ],
                [
                    "savconverter",
                    "vCard, CSV di Google e Outlook e .savcon convertiti l’uno nell’altro in SavConverter, come li legge SavContacts.",
                    [
                        "vCard, CSV di Google e Outlook e .savcon convertiti l’uno nell’altro in SavConverter, come li legge SavContacts"
                    ]
                ]
            ],
            "all": [
                [
                    "I contatti",
                    [
                        "Tutte le email, i telefoni e gli indirizzi che servono",
                        "Con le loro etichette",
                        "Compleanni"
                    ]
                ],
                [
                    "In ordine",
                    [
                        "Gruppi e preferiti",
                        "Ricerca veloce, ordine per nome o cognome"
                    ]
                ],
                [
                    "Doppioni",
                    [
                        "Trovati per nome, email o numero",
                        "Uniti con un tocco"
                    ]
                ],
                [
                    "Importa ed esporta",
                    [
                        "vCard 3.0 e 4.0, CSV di Google e Outlook",
                        "File .savcon",
                        "SavMail suggerisce i destinatari, SavCalendar ricorda i compleanni"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "Emails, phones, addresses and birthdays of the people you know, in groups and without copies. They come in and out as vCard and as CSV of Google and Outlook, and the other apps of SavOffice find them: SavMail suggests recipients, SavCalendar remembers birthdays. It shares the account with the other apps of SavOffice.",
            "feat": [
                [
                    "Without copies",
                    "The same contact written twice is found and merged with one press."
                ],
                [
                    "In and out, whole",
                    "vCard 3.0 and 4.0, Google and Outlook CSV, losing nothing."
                ],
                [
                    "All you need",
                    "Emails, phones, addresses and birthdays, with their labels."
                ],
                [
                    "In order",
                    "Groups, favourites, quick search, sorting by first or last name."
                ],
                [
                    "The other apps find them",
                    "SavMail suggests recipients, SavCalendar remembers birthdays."
                ]
            ],
            "extra": "The same contact written twice is found and merged; vCard and CSV of Google and Outlook come in and go out without losing anything.",
            "works": [
                [
                    "savphotos",
                    "The people recognised in SavPhotos are your contacts: a name changed here changes there too.",
                    [
                        "The people recognised in SavPhotos are your contacts: a name changed here changes there too",
                        "In the contact’s card, their photos in SavPhotos"
                    ]
                ],
                [
                    "savmail",
                    "As you write to someone, SavMail suggests the recipients from the address book.",
                    [
                        "As you write to someone, SavMail suggests the recipients from the address book"
                    ]
                ],
                [
                    "savcalendar",
                    "The birthdays of the contacts show in the calendar, with the age they turn.",
                    [
                        "The birthdays of the contacts show in the calendar, with the age they turn"
                    ]
                ],
                [
                    "savconverter",
                    "vCard, Google and Outlook CSV and .savcon converted into each other in SavConverter, as SavContacts reads them.",
                    [
                        "vCard, Google and Outlook CSV and .savcon converted into each other in SavConverter, as SavContacts reads them"
                    ]
                ]
            ],
            "all": [
                [
                    "The contacts",
                    [
                        "As many emails, phones and addresses as needed",
                        "With their labels",
                        "Birthdays"
                    ]
                ],
                [
                    "In order",
                    [
                        "Groups and favourites",
                        "Quick search, sorting by first or last name"
                    ]
                ],
                [
                    "Duplicates",
                    [
                        "Found by name, email or number",
                        "Merged with one press"
                    ]
                ],
                [
                    "Import and export",
                    [
                        "vCard 3.0 and 4.0, Google and Outlook CSV",
                        ".savcon files",
                        "SavMail suggests recipients, SavCalendar remembers birthdays"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savconverter": {
        "page": "https://www.savoffice.eu/apps/savconverter/",
        "url": "https://www.savoffice.eu/savconverter/",
        "privacy": "https://www.savoffice.eu/savconverter/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savconverter",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savconverter",
        "level": 3,
        "files": [
            "PDF",
            ".docx",
            ".xlsx",
            ".pptx",
            "HEIC",
            "MP4",
            "GIF",
            "SRT",
            "vCard",
            ".ics",
            ".savdoc"
        ],
        "it": {
            "lead": "Converti documenti, PDF, presentazioni, fogli di calcolo, immagini, video, audio, sottotitoli, contatti e calendari da un formato all’altro, direttamente nel browser: i file non vengono caricati da nessuna parte. Legge anche il testo di scansioni e foto, trasforma i video in GIF animate e si usa anche senza account.",
            "feat": [
                [
                    "Nel tuo browser",
                    "I file non vengono caricati per essere convertiti: tutto succede sul dispositivo, anche i video e il riconoscimento del testo."
                ],
                [
                    "Le scansioni diventano testo",
                    "Un PDF scansionato o una foto diventano un documento Word da modificare, o un PDF in cui cercare e copiare."
                ],
                [
                    "GIF da un video",
                    "Scegli da che secondo e per quanto: il video diventa una GIF o un WebP animato."
                ],
                [
                    "Molti file, un clic",
                    "Una cartella intera o una selezione di SavDrive, ognuno nel suo formato; oppure le immagini unite in un PDF o in un video."
                ],
                [
                    "Anche senza account",
                    "Apri, converti e scarica: niente viene conservato."
                ]
            ],
            "extra": "Tutto avviene nel browser, senza caricare i file da nessuna parte: un PDF scansionato diventa un documento da modificare, un video una GIF animata, cento foto HEIC dei JPG.",
            "works": [
                [
                    "savdrive",
                    "Dal menu di un file di SavDrive, o di più file selezionati, «Converti con SavConverter»; i risultati si salvano nella cartella SavConverter.",
                    [
                        "«Converti con SavConverter» nel menu di un file, o di più file selezionati, li apre qui",
                        "I risultati salvati in SavDrive, nella cartella SavConverter"
                    ]
                ],
                [
                    "savphotos",
                    "Una foto o un video di SavPhotos diventa JPG, PNG, PDF, una GIF animata o un altro formato, dal menu del visualizzatore.",
                    [
                        "«Converti con SavConverter» nel menu di una foto o di un video"
                    ]
                ],
                [
                    "savpdfs",
                    "Dagli strumenti di SavPdfs un PDF arriva qui e diventa Word, testo, immagini o un PDF in cui cercare; un PDF fatto qui si apre in SavPdfs.",
                    [
                        "Lo strumento «Converti con SavConverter» manda qui il PDF aperto",
                        "Un PDF fatto qui si apre in SavPdfs"
                    ]
                ],
                [
                    "savdocuments",
                    "Gli stessi convertitori di SavDocuments: Word, OpenDocument, RTF, Markdown, HTML ed ePub, da e verso .savdoc; il risultato si apre in SavDocuments.",
                    [
                        "I convertitori di SavDocuments: Word, OpenDocument, RTF, Markdown, HTML, ePub e .savdoc",
                        "Il risultato si apre in SavDocuments"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Excel, OpenDocument, CSV, TSV e JSON letti e scritti come fa SavSpreadsheets, da e verso .savspr.",
                    [
                        "Excel, OpenDocument, CSV, TSV, JSON e .savspr come li legge SavSpreadsheets"
                    ]
                ],
                [
                    "savpresentations",
                    "PowerPoint e OpenDocument con gli importatori di SavPresentations, da e verso .savpre; le slide anche come PDF o immagini.",
                    [
                        "PowerPoint, OpenDocument e .savpre con gli importatori di SavPresentations"
                    ]
                ],
                [
                    "savbooks",
                    "Un documento o un ePub diventa un libro .savboo, e un libro diventa ePub, Word o PDF.",
                    [
                        "Libri .savboo da e verso ePub, Word e PDF"
                    ]
                ],
                [
                    "savwhiteboard",
                    "Una lavagna diventa PNG, SVG o PDF, oppure un diagramma di SavDiagrams.",
                    [
                        "Una lavagna in PNG, SVG, PDF o diagramma"
                    ]
                ],
                [
                    "savdiagrams",
                    "Un diagramma, o un file draw.io, diventa PNG, SVG o PDF; un file draw.io diventa un diagramma .savdia.",
                    [
                        "Diagrammi e file draw.io in PNG, SVG e PDF; draw.io in .savdia"
                    ]
                ],
                [
                    "savnotes",
                    "Un quaderno diventa PDF o immagini delle pagine; un PDF diventa un quaderno su cui scrivere.",
                    [
                        "Un quaderno in PDF o immagini; un PDF in quaderno"
                    ]
                ],
                [
                    "savtasks",
                    "Una lista diventa CSV, Markdown o testo, e un elenco puntato diventa una lista .savtas.",
                    [
                        "Una lista in CSV, Markdown o testo; un elenco puntato in lista"
                    ]
                ],
                [
                    "savcontacts",
                    "vCard, CSV di Google e Outlook e .savcon, letti e scritti come fa SavContacts.",
                    [
                        "vCard, CSV di Google e Outlook e .savcon"
                    ]
                ],
                [
                    "savcalendar",
                    "iCalendar, CSV e .savcal, letti e scritti come fa SavCalendar.",
                    [
                        "iCalendar, CSV e .savcal"
                    ]
                ],
                [
                    "savcompresser",
                    "Lo stesso motore per video e audio, scaricato una volta per tutte e due: un file convertito qui si riduce poi in SavCompresser.",
                    [
                        "Lo stesso motore per video e audio, scaricato una volta per tutte e due le app"
                    ]
                ],
                [
                    "savscores",
                    "Uno spartito .savsco o MusicXML diventa PDF, MIDI o un’immagine per pagina.",
                    []
                ]
            ],
            "all": [
                [
                    "Documenti e PDF",
                    [
                        "Word, OpenDocument, RTF, Markdown, HTML, testo, ePub, FB2, .savdoc e .savboo",
                        "Presentazioni PowerPoint, OpenDocument e .savpre; fogli Excel, OpenDocument, CSV, TSV, JSON e .savspr",
                        "PDF in documenti, presentazioni, immagini delle pagine, fumetti CBZ, quaderni e lavagne"
                    ]
                ],
                [
                    "Immagini, video e audio",
                    [
                        "PNG, JPG, WebP, AVIF, GIF, BMP, TIFF, ICO, SVG e HEIC, con qualità, dimensione e sfondo",
                        "Video e audio in più di venti formati; solo l’audio di un video; un audio come video",
                        "GIF e WebP animati da un video, da che secondo e per quanto; fotogrammi e sottotitoli",
                        "Più immagini unite in un PDF, in una presentazione di foto o in un’animazione"
                    ]
                ],
                [
                    "Testo di scansioni e foto",
                    [
                        "PDF scansionati e foto in Word, OpenDocument, Markdown o testo",
                        "PDF con il testo che si può cercare e copiare",
                        "Italiano e inglese, sul dispositivo"
                    ]
                ],
                [
                    "Altri file",
                    [
                        "Sottotitoli SRT, WebVTT, ASS e SBV",
                        "Contatti vCard e CSV, calendari iCalendar e CSV",
                        "Lavagne, diagrammi e file draw.io, quaderni e liste di SavOffice",
                        "ZIP e CBZ di immagini in PDF"
                    ]
                ],
                [
                    "Come lavora",
                    [
                        "Molti file insieme, dal dispositivo, da una cartella o da SavDrive",
                        "Risultati scaricati, salvati in SavDrive o aperti nell’app di SavOffice che li legge",
                        "La cronologia delle conversioni nell’account",
                        "Dice prima di partire cosa il browser non sa convertire",
                        "Senza account: solo da scaricare, niente conservato"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Facoltativo",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "Convert documents, PDFs, presentations, spreadsheets, pictures, videos, audio, subtitles, contacts and calendars from one format to another, right in the browser: the files are not uploaded anywhere. It also reads the text of scans and photos, turns videos into animated GIFs and works without an account too.",
            "feat": [
                [
                    "In your browser",
                    "The files are not uploaded to be converted: everything happens on the device, videos and text recognition too."
                ],
                [
                    "Scans become text",
                    "A scanned PDF or a photo becomes a Word document to edit, or a PDF you can search and copy."
                ],
                [
                    "GIFs from a video",
                    "Choose from which second and for how long: the video becomes an animated GIF or WebP."
                ],
                [
                    "Many files, one click",
                    "A whole folder or a selection from SavDrive, each in its own format; or the pictures joined in one PDF or video."
                ],
                [
                    "Without an account too",
                    "Open, convert and download: nothing is kept."
                ]
            ],
            "extra": "Everything happens in the browser, without uploading the files anywhere: a scanned PDF becomes a document to edit, a video an animated GIF, a hundred HEIC photos JPGs.",
            "works": [
                [
                    "savdrive",
                    "From the menu of a SavDrive file, or of several selected files, «Convert with SavConverter»; the results are saved in the SavConverter folder.",
                    [
                        "«Convert with SavConverter» in the menu of a file, or of several selected files, opens them here",
                        "The results saved in SavDrive, in the SavConverter folder"
                    ]
                ],
                [
                    "savphotos",
                    "A SavPhotos photo or video becomes JPG, PNG, PDF, an animated GIF or another format, from the menu of the viewer.",
                    [
                        "«Convert with SavConverter» in the menu of a photo or a video"
                    ]
                ],
                [
                    "savpdfs",
                    "From the tools of SavPdfs a PDF comes here and becomes Word, text, pictures or a PDF you can search; a PDF made here opens in SavPdfs.",
                    [
                        "The «Convert with SavConverter» tool sends the open PDF here",
                        "A PDF made here opens in SavPdfs"
                    ]
                ],
                [
                    "savdocuments",
                    "The same converters as SavDocuments: Word, OpenDocument, RTF, Markdown, HTML and ePub, to and from .savdoc; the result opens in SavDocuments.",
                    [
                        "The converters of SavDocuments: Word, OpenDocument, RTF, Markdown, HTML, ePub and .savdoc",
                        "The result opens in SavDocuments"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Excel, OpenDocument, CSV, TSV and JSON read and written as SavSpreadsheets does, to and from .savspr.",
                    [
                        "Excel, OpenDocument, CSV, TSV, JSON and .savspr as SavSpreadsheets reads them"
                    ]
                ],
                [
                    "savpresentations",
                    "PowerPoint and OpenDocument with the importers of SavPresentations, to and from .savpre; the slides as PDF or pictures too.",
                    [
                        "PowerPoint, OpenDocument and .savpre with the importers of SavPresentations"
                    ]
                ],
                [
                    "savbooks",
                    "A document or an ePub becomes a .savboo book, and a book becomes ePub, Word or PDF.",
                    [
                        ".savboo books to and from ePub, Word and PDF"
                    ]
                ],
                [
                    "savwhiteboard",
                    "A board becomes PNG, SVG or PDF, or a SavDiagrams diagram.",
                    [
                        "A board into PNG, SVG, PDF or a diagram"
                    ]
                ],
                [
                    "savdiagrams",
                    "A diagram, or a draw.io file, becomes PNG, SVG or PDF; a draw.io file becomes a .savdia diagram.",
                    [
                        "Diagrams and draw.io files into PNG, SVG and PDF; draw.io into .savdia"
                    ]
                ],
                [
                    "savnotes",
                    "A notebook becomes PDF or pictures of its pages; a PDF becomes a notebook to write on.",
                    [
                        "A notebook into PDF or pictures; a PDF into a notebook"
                    ]
                ],
                [
                    "savtasks",
                    "A list becomes CSV, Markdown or text, and a bulleted list becomes a .savtas list.",
                    [
                        "A list into CSV, Markdown or text; a bulleted list into a list"
                    ]
                ],
                [
                    "savcontacts",
                    "vCard, Google and Outlook CSV and .savcon, read and written as SavContacts does.",
                    [
                        "vCard, Google and Outlook CSV and .savcon"
                    ]
                ],
                [
                    "savcalendar",
                    "iCalendar, CSV and .savcal, read and written as SavCalendar does.",
                    [
                        "iCalendar, CSV and .savcal"
                    ]
                ],
                [
                    "savcompresser",
                    "The same engine for videos and audio, downloaded once for both: a file converted here is then made smaller in SavCompresser.",
                    [
                        "The same engine for videos and audio, downloaded once for both apps"
                    ]
                ],
                [
                    "savscores",
                    "A .savsco or MusicXML score becomes PDF, MIDI or a picture of each page.",
                    []
                ]
            ],
            "all": [
                [
                    "Documents and PDFs",
                    [
                        "Word, OpenDocument, RTF, Markdown, HTML, text, ePub, FB2, .savdoc and .savboo",
                        "PowerPoint, OpenDocument and .savpre presentations; Excel, OpenDocument, CSV, TSV, JSON and .savspr sheets",
                        "PDF into documents, presentations, pictures of the pages, CBZ comic books, notebooks and boards"
                    ]
                ],
                [
                    "Pictures, videos and audio",
                    [
                        "PNG, JPG, WebP, AVIF, GIF, BMP, TIFF, ICO, SVG and HEIC, with quality, size and background",
                        "Videos and audio in more than twenty formats; the sound of a video alone; a sound as a video",
                        "Animated GIF and WebP from a video, from which second and for how long; frames and subtitles",
                        "Several pictures joined in one PDF, a slideshow or an animation"
                    ]
                ],
                [
                    "Text of scans and photos",
                    [
                        "Scanned PDFs and photos into Word, OpenDocument, Markdown or text",
                        "PDFs with text you can search and copy",
                        "Italian and English, on the device"
                    ]
                ],
                [
                    "Other files",
                    [
                        "SRT, WebVTT, ASS and SBV subtitles",
                        "vCard and CSV contacts, iCalendar and CSV calendars",
                        "SavOffice boards, diagrams and draw.io files, notebooks and lists",
                        "ZIP and CBZ of pictures into PDF"
                    ]
                ],
                [
                    "How it works",
                    [
                        "Many files at once, from the device, a folder or SavDrive",
                        "Results downloaded, saved in SavDrive or opened in the SavOffice app that reads them",
                        "The history of the conversions in the account",
                        "Says before starting what the browser cannot convert",
                        "Without an account: download only, nothing kept"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Optional",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savdiagrams": {
        "page": "https://www.savoffice.eu/apps/savdiagrams/",
        "url": "https://www.savoffice.eu/savdiagrams/",
        "privacy": "https://www.savoffice.eu/savdiagrams/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savdiagrams",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savdiagrams",
        "level": 3,
        "files": [
            ".savdia",
            ".drawio",
            "PNG",
            "SVG",
            "PDF"
        ],
        "it": {
            "lead": "Diagrammi di flusso, organigrammi, mappe mentali e schemi semplici, liberi e aperti: un’alternativa a diagrams.net, Lucidchart e Visio. Le forme si allineano alla griglia e alle altre forme, i connettori restano attaccati quando le sposti, e organigrammi e mappe mentali si dispongono da soli. Uno schizzo di SavWhiteboard diventa un diagramma, e un diagramma entra in SavDocuments e SavPresentations. Ha lo stesso account di SavSchedules, SavCalendar e SavWhiteboard.",
            "feat": [
                [
                    "I connettori restano attaccati",
                    "Sposti una forma e le frecce la seguono."
                ],
                [
                    "Si dispone da solo",
                    "Organigrammi e mappe mentali si ordinano da soli."
                ],
                [
                    "Dallo schizzo al diagramma",
                    "Uno schizzo di SavWhiteboard diventa un diagramma pulito."
                ],
                [
                    "Undici forme",
                    "Rettangoli, rombi, ellissi, cilindri, documenti, note, persone e nuvole, con testo e stili."
                ],
                [
                    "Tutto allineato",
                    "Griglia, guide, allinea e distribuisci, gruppi e livelli."
                ],
                [
                    "Apre i .drawio",
                    "File .savdia, PNG, SVG e PDF; e i diagrammi di diagrams.net."
                ]
            ],
            "extra": "I connettori restano attaccati quando sposti le forme, e organigrammi e mappe mentali si dispongono da soli; uno schizzo di SavWhiteboard diventa un diagramma pulito.",
            "works": [
                [
                    "savwhiteboard",
                    "Lo schizzo fatto alla lavagna diventa un diagramma, con le sue forme, i testi e le frecce.",
                    [
                        "Lo schizzo fatto alla lavagna diventa un diagramma, con forme, testi e frecce"
                    ]
                ],
                [
                    "savdocuments",
                    "Inserisci un diagramma in un documento, come immagine nitida.",
                    [
                        "Inserisci un diagramma in un documento, come immagine nitida",
                        "Resta collegato: se cambi il diagramma, si ridisegna nel documento"
                    ]
                ],
                [
                    "savpresentations",
                    "Lo schema giusto sulla slide giusta.",
                    [
                        "Lo schema giusto sulla slide giusta",
                        "Un diagramma entra sulla slide dalla finestra «Inserisci media», e resta collegato"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Un diagramma entra in SavSpreadsheets dalla finestra «Inserisci media», e resta collegato.",
                    [
                        "Un diagramma entra in SavSpreadsheets dalla finestra «Inserisci media», e resta collegato"
                    ]
                ],
                [
                    "savbooks",
                    "Un diagramma entra in SavBooks dalla finestra «Inserisci media», e resta collegato.",
                    [
                        "Un diagramma entra in SavBooks dalla finestra «Inserisci media», e resta collegato"
                    ]
                ],
                [
                    "savnotes",
                    "Un diagramma entra in SavNotebooks dalla finestra «Inserisci media», e resta collegato.",
                    [
                        "Un diagramma entra in SavNotebooks dalla finestra «Inserisci media», e resta collegato"
                    ]
                ],
                [
                    "savforms",
                    "Un diagramma entra in SavForms dalla finestra «Inserisci media», come immagine.",
                    [
                        "Un diagramma entra in SavForms dalla finestra «Inserisci media», come immagine"
                    ]
                ],
                [
                    "savnewsletters",
                    "Un diagramma entra in SavNewsletters dalla finestra «Inserisci media», come immagine.",
                    [
                        "Un diagramma entra in SavNewsletters dalla finestra «Inserisci media», come immagine"
                    ]
                ],
                [
                    "savpdfs",
                    "Un diagramma entra in SavPdfs dalla finestra «Inserisci media», come immagine.",
                    [
                        "Un diagramma entra in SavPdfs dalla finestra «Inserisci media», come immagine"
                    ]
                ],
                [
                    "savdrive",
                    "Un diagramma del drive si apre qui e si risalva con un tocco.",
                    [
                        "Un diagramma del drive si apre qui e si risalva con un tocco"
                    ]
                ],
                [
                    "savconverter",
                    "Un diagramma .savdia o un file draw.io diventa PNG, SVG o PDF in SavConverter.",
                    [
                        "Un diagramma .savdia o un file draw.io diventa PNG, SVG o PDF in SavConverter"
                    ]
                ]
            ],
            "all": [
                [
                    "Forme",
                    [
                        "Undici forme: rettangoli, rombi, ellissi, cilindri, documenti, note, persone e nuvole",
                        "Testo e stili su ogni forma"
                    ]
                ],
                [
                    "Connettori",
                    [
                        "Diritti, a gomito e curvi",
                        "Seguono le forme e restano attaccati",
                        "Punte ed etichette"
                    ]
                ],
                [
                    "Ordine",
                    [
                        "Griglia e guide di allineamento",
                        "Allinea e distribuisci, gruppi e livelli",
                        "Disposizione automatica degli alberi"
                    ]
                ],
                [
                    "Da e verso",
                    [
                        "Uno schizzo di SavWhiteboard diventa un diagramma",
                        "Un diagramma entra in SavDocuments e SavPresentations",
                        "File .savdia, PNG, SVG e PDF; apre i .drawio di diagrams.net"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "Free, open flowcharts, org charts, mind maps and simple schemes: an alternative to diagrams.net, Lucidchart and Visio. Shapes snap to the grid and to each other, connectors stay attached when you move them, and org charts and mind maps lay themselves out. A sketch in SavWhiteboard becomes a diagram, and a diagram goes into SavDocuments and SavPresentations. It shares the account with SavSchedules, SavCalendar and SavWhiteboard.",
            "feat": [
                [
                    "Connectors stay attached",
                    "Move a shape and the arrows follow it."
                ],
                [
                    "Lays itself out",
                    "Org charts and mind maps order themselves."
                ],
                [
                    "From sketch to diagram",
                    "A SavWhiteboard sketch becomes a clean diagram."
                ],
                [
                    "Eleven shapes",
                    "Rectangles, diamonds, ellipses, cylinders, documents, notes, people and clouds, with text and styles."
                ],
                [
                    "All aligned",
                    "Grid, guides, align and distribute, groups and layers."
                ],
                [
                    "Opens .drawio",
                    ".savdia, PNG, SVG and PDF files; and diagrams.net diagrams."
                ]
            ],
            "extra": "Connectors stay attached when you move the shapes, and org charts and mind maps lay themselves out; a sketch in SavWhiteboard becomes a clean diagram.",
            "works": [
                [
                    "savwhiteboard",
                    "The sketch made on the board becomes a diagram, with its shapes, texts and arrows.",
                    [
                        "The sketch made on the board becomes a diagram, with shapes, texts and arrows"
                    ]
                ],
                [
                    "savdocuments",
                    "Insert a diagram into a document, as a sharp picture.",
                    [
                        "Insert a diagram into a document, as a sharp picture",
                        "It stays linked: change the diagram and it redraws in the document"
                    ]
                ],
                [
                    "savpresentations",
                    "The right scheme on the right slide.",
                    [
                        "The right scheme on the right slide",
                        "A diagram goes onto the slide from the Insert media window, and stays linked"
                    ]
                ],
                [
                    "savspreadsheets",
                    "A diagram goes into SavSpreadsheets from the Insert media window, and stays linked.",
                    [
                        "A diagram goes into SavSpreadsheets from the Insert media window, and stays linked"
                    ]
                ],
                [
                    "savbooks",
                    "A diagram goes into SavBooks from the Insert media window, and stays linked.",
                    [
                        "A diagram goes into SavBooks from the Insert media window, and stays linked"
                    ]
                ],
                [
                    "savnotes",
                    "A diagram goes into SavNotebooks from the Insert media window, and stays linked.",
                    [
                        "A diagram goes into SavNotebooks from the Insert media window, and stays linked"
                    ]
                ],
                [
                    "savforms",
                    "A diagram goes into SavForms from the Insert media window, as a picture.",
                    [
                        "A diagram goes into SavForms from the Insert media window, as a picture"
                    ]
                ],
                [
                    "savnewsletters",
                    "A diagram goes into SavNewsletters from the Insert media window, as a picture.",
                    [
                        "A diagram goes into SavNewsletters from the Insert media window, as a picture"
                    ]
                ],
                [
                    "savpdfs",
                    "A diagram goes into SavPdfs from the Insert media window, as a picture.",
                    [
                        "A diagram goes into SavPdfs from the Insert media window, as a picture"
                    ]
                ],
                [
                    "savdrive",
                    "A diagram of the drive opens here and is saved back with one press.",
                    [
                        "A diagram of the drive opens here and is saved back with one press"
                    ]
                ],
                [
                    "savconverter",
                    "A .savdia diagram or a draw.io file becomes PNG, SVG or PDF in SavConverter.",
                    [
                        "A .savdia diagram or a draw.io file becomes PNG, SVG or PDF in SavConverter"
                    ]
                ]
            ],
            "all": [
                [
                    "Shapes",
                    [
                        "Eleven shapes: rectangles, diamonds, ellipses, cylinders, documents, notes, people and clouds",
                        "Text and styles on each shape"
                    ]
                ],
                [
                    "Connectors",
                    [
                        "Straight, elbow and curved",
                        "They follow the shapes and stay attached",
                        "Heads and labels"
                    ]
                ],
                [
                    "Order",
                    [
                        "Grid and alignment guides",
                        "Align and distribute, groups and layers",
                        "Automatic layout of trees"
                    ]
                ],
                [
                    "From and to",
                    [
                        "A SavWhiteboard sketch becomes a diagram",
                        "A diagram goes into SavDocuments and SavPresentations",
                        ".savdia, PNG, SVG and PDF files; opens diagrams.net .drawio"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savdiary": {
        "page": "https://www.savoffice.eu/apps/savdiary/",
        "url": "https://www.savoffice.eu/savdiary/",
        "privacy": "https://www.savoffice.eu/savdiary/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savdiary",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savdiary",
        "level": 3,
        "files": [
            "Markdown",
            "JSON",
            "JPEG",
            "HEIC"
        ],
        "it": {
            "lead": "Un diario personale: ogni giorno una pagina con quello che è successo, come stavi, le emozioni, dove le hai sentite nel corpo, il colore della giornata, il sonno, le persone e le foto. Tutto è cifrato nel browser con il PIN del Vault di SavOffice: il server non legge una parola. Un calendario e le statistiche ti mostrano come cambia l’umore nel tempo.",
            "feat": [
                [
                    "Cifrato con il Vault",
                    "Ogni pagina e ogni foto sono cifrate nel tuo browser con il PIN del Vault di SavOffice: il server non legge una parola, un umore e nemmeno il giorno di una pagina."
                ],
                [
                    "Come stai, in un tocco",
                    "Cinque facce per l’umore, emozioni in sei famiglie e il corpo da toccare dove le hai sentite."
                ],
                [
                    "Il colore della giornata",
                    "Se oggi fosse un colore, quale sarebbe? Il calendario si tinge dei colori dei tuoi giorni: con più pagine, tutti i loro colori."
                ],
                [
                    "Statistiche che spiegano",
                    "L’umore nel tempo, le emozioni che tornano, il sonno e l’energia accanto all’umore, le persone e i luoghi dei giorni migliori, l’anno in pixel."
                ],
                [
                    "Foto, cifrate anche loro",
                    "Fino a otto foto per pagina, ridotte e cifrate prima di partire; e un backup cifrato con la tua password le porta con sé."
                ]
            ],
            "extra": "Ogni pagina è cifrata nel tuo browser con il PIN del Vault, foto comprese: il server non legge una parola, un umore o un giorno. E il calendario prende i colori che scegli per i tuoi giorni, mese dopo mese.",
            "works": [
                [
                    "savdrive",
                    "Le pagine e le foto sono cifrate con la chiave del Vault di SavDrive: lo stesso PIN e la stessa password di ripristino, e nemmeno il server le può leggere.",
                    [
                        "Le pagine si aprono con il PIN del Vault di SavDrive, o con la sua password di ripristino",
                        "Il PIN si cambia nel Vault di SavDrive, e il diario segue"
                    ]
                ]
            ],
            "all": [
                [
                    "Le pagine",
                    [
                        "Una o più pagine per giorno, con titolo, testo e ora",
                        "Umore in cinque facce, emozioni in sei famiglie, e le tue",
                        "Il corpo: tocchi le parti dove hai sentito qualcosa",
                        "Colore della giornata, energia, ore e qualità del sonno, meteo",
                        "Luoghi, persone e tag, con i suggerimenti di quelli già usati; la posizione GPS, se vuoi",
                        "Fino a 8 foto per pagina, anche HEIC, ridotte e cifrate",
                        "Salvataggio automatico, preferiti e cestino per 30 giorni",
                        "I campi che non usi si nascondono nelle impostazioni"
                    ]
                ],
                [
                    "Ritrovare e capire",
                    [
                        "Ricerca nel testo, filtri per umore, emozioni, colore, corpo, persone, luoghi, tag, date e foto",
                        "Calendario del mese nei colori scelti per le pagine, divisi a metà, in terzi… quando sono più d’una",
                        "Statistiche su 30 giorni, 3 mesi, un anno o tutto: umore nel tempo, emozioni, corpo, sonno ed energia, persone e luoghi",
                        "Giorni di fila, l’anno in pixel"
                    ]
                ],
                [
                    "Sicurezza e backup",
                    [
                        "Cifrato end-to-end con il Vault di SavOffice: stesso PIN di SavDrive, SavPhotos, SavAuthenticator e SavMail",
                        "Ogni modifica chiede la prova del Vault aperto: una sessione rubata non basta per cambiare o cancellare le pagine",
                        "Il Vault si blocca da solo dopo i minuti che scegli",
                        "Backup cifrato con una tua password, foto comprese; esportazione in Markdown e JSON",
                        "Si legge anche offline, dopo la prima apertura"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "A personal diary: every day a page with what happened, how you felt, the emotions, where you felt them in the body, the colour of the day, sleep, people and photos. Everything is encrypted in the browser with the PIN of the SavOffice Vault: the server cannot read a word. A calendar and the statistics show how your mood changes over time.",
            "feat": [
                [
                    "Encrypted with the Vault",
                    "Every page and every photo is encrypted in your browser with the PIN of the SavOffice Vault: the server cannot read a word, a mood or even the day of a page."
                ],
                [
                    "How you are, in one touch",
                    "Five faces for the mood, emotions in six families and the body to touch where you felt them."
                ],
                [
                    "The colour of the day",
                    "If today were a colour, which would it be? The calendar takes the colours of your days: with more pages, all their colours."
                ],
                [
                    "Statistics that explain",
                    "Mood over time, the emotions that come back, sleep and energy next to mood, the people and places of the best days, the year in pixels."
                ],
                [
                    "Photos, encrypted too",
                    "Up to eight photos a page, made smaller and encrypted before they leave; and a backup encrypted with your password takes them along."
                ]
            ],
            "extra": "Every page is encrypted in your browser with the PIN of the Vault, photos included: the server cannot read a word, a mood or a day. And the calendar takes the colours you choose for your days, month after month.",
            "works": [
                [
                    "savdrive",
                    "The pages and photos are encrypted with the key of the SavDrive Vault: the same PIN and the same recovery password, and not even the server can read them.",
                    [
                        "The pages open with the PIN of the SavDrive Vault, or with its recovery password",
                        "The PIN is changed in the SavDrive Vault, and the diary follows"
                    ]
                ]
            ],
            "all": [
                [
                    "Pages",
                    [
                        "One or more pages a day, with a title, text and time",
                        "Mood in five faces, emotions in six families, and your own",
                        "The body: touch the parts where you felt something",
                        "Colour of the day, energy, hours and quality of sleep, weather",
                        "Places, people and tags, suggesting the ones already used; the GPS location, if you like",
                        "Up to 8 photos a page, HEIC too, made smaller and encrypted",
                        "Saved by itself, favourites and a trash kept 30 days",
                        "The fields you do not use are hidden in the settings"
                    ]
                ],
                [
                    "Finding and understanding",
                    [
                        "Search in the text, filters by mood, emotions, colour, body, people, places, tags, dates and photos",
                        "Calendar of the month in the colours chosen for the pages, split in halves, thirds… when there are more",
                        "Statistics over 30 days, 3 months, a year or everything: mood over time, emotions, body, sleep and energy, people and places",
                        "Days in a row, the year in pixels"
                    ]
                ],
                [
                    "Security and backups",
                    [
                        "End-to-end encrypted with the SavOffice Vault: the same PIN as SavDrive, SavPhotos, SavAuthenticator and SavMail",
                        "Every change needs the proof of the open Vault: a stolen session is not enough to change or delete the pages",
                        "The Vault locks itself after the minutes you choose",
                        "A backup encrypted with a password of your own, photos included; export to Markdown and JSON",
                        "It can be read offline too, after the first opening"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savdocuments": {
        "page": "https://www.savoffice.eu/apps/savdocuments/",
        "url": "https://www.savoffice.eu/savdocuments/",
        "privacy": "https://www.savoffice.eu/savdocuments/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savdocuments",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savdocuments",
        "level": 3,
        "files": [
            ".savdoc",
            ".docx",
            "PDF",
            "EPUB",
            "Markdown",
            "HTML"
        ],
        "it": {
            "lead": "Un editor di documenti in cui prima viene la pagina e gli strumenti compaiono solo quando servono. Con il tuo account scrivi da qualsiasi dispositivo, anche senza connessione, da solo o in più persone nello stesso momento. Apre e salva i file Word.",
            "feat": [
                [
                    "Prima la pagina",
                    "Gli strumenti compaiono solo quando servono: scrivi senza ingombri."
                ],
                [
                    "Anche offline",
                    "Scrivi senza connessione; le modifiche partono appena torna la rete."
                ],
                [
                    "Apre e salva i file Word",
                    ".docx che entrano ed escono, insieme a PDF, EPUB, Markdown e pagina web."
                ],
                [
                    "In più persone",
                    "Modifiche in contemporanea, commenti e versioni a cui tornare."
                ],
                [
                    "Tutto dentro il testo",
                    "Tabelle, immagini, grafici, schemi, forme, formule e codici QR."
                ],
                [
                    "43 modelli pronti",
                    "Pagine da A6 ad A3, margini trascinabili, intestazioni, note e sommario."
                ]
            ],
            "extra": "Si scrive anche senza connessione: le modifiche partono appena torna la rete. E apre e salva i file Word.",
            "works": [
                [
                    "savbooks",
                    "Dal menu ⋮ il documento diventa un e-book, con le sue immagini.",
                    [
                        "Dal menu ⋮ il documento diventa un e-book, con le sue immagini",
                        "I titoli diventano capitoli; immagini e note vengono con loro"
                    ]
                ],
                [
                    "savdiagrams",
                    "Inserisci → Diagramma mette nel testo un diagramma di SavDiagrams.",
                    [
                        "Inserisci → Diagramma mette un diagramma di SavDiagrams nel testo",
                        "Entra come immagine nitida, e si ridisegna se lo cambi"
                    ]
                ],
                [
                    "savpresentations",
                    "Lo stesso modo di lavorare in più persone, con commenti e versioni.",
                    [
                        "Lo stesso modo di lavorare in più persone, con commenti e versioni",
                        "La stessa condivisione: persone, accesso generale e link usa e getta"
                    ]
                ],
                [
                    "savnotes",
                    "Gli appunti a mano in SavNotebooks, il testo da consegnare qui.",
                    [
                        "Gli appunti a mano in SavNotebooks, il testo da consegnare qui"
                    ]
                ],
                [
                    "savdrive",
                    "Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.",
                    [
                        "Le immagini del tuo drive, dalla finestra «Inserisci media»",
                        "Un file del drive si apre qui, e il tasto a forma di nuvola lo risalva"
                    ]
                ],
                [
                    "savwhiteboard",
                    "Una lavagna di SavWhiteboard dalla finestra «Inserisci media»: resta collegata e si aggiorna.",
                    [
                        "Una lavagna di SavWhiteboard dalla finestra «Inserisci media»: resta collegata e si aggiorna"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Celle come tabella o un grafico di SavSpreadsheets, dalla finestra «Inserisci media», che si aggiornano dal foglio.",
                    [
                        "Celle come tabella o un grafico di SavSpreadsheets, dalla finestra «Inserisci media», che si aggiornano dal foglio"
                    ]
                ],
                [
                    "savpdfs",
                    "Il PDF esportato si apre in SavPdfs, da firmare, unire o modificare.",
                    [
                        "Il PDF esportato si apre in SavPdfs, da firmare, unire o modificare"
                    ]
                ],
                [
                    "savconverter",
                    "I documenti .savdoc, Word e OpenDocument diventano PDF, ePub o Markdown in SavConverter, con gli stessi convertitori di qui.",
                    [
                        "I documenti .savdoc, Word e OpenDocument diventano PDF, ePub o Markdown in SavConverter, con gli stessi convertitori di qui"
                    ]
                ],
                [
                    "savscores",
                    "La prima pagina di uno spartito entra nel testo dalla finestra «Inserisci media», e si ridisegna se lo cambi.",
                    [
                        "«Inserisci media» › SavScores mette nel testo la prima pagina di uno spartito",
                        "Resta collegata: si ridisegna se cambi lo spartito"
                    ]
                ]
            ],
            "all": [
                [
                    "La pagina",
                    [
                        "Pagine da A6 ad A3, con margini trascinabili",
                        "Bordi, filigrana, intestazioni e piè di pagina",
                        "Note a piè di pagina e sommario",
                        "Gli strumenti compaiono solo quando servono"
                    ]
                ],
                [
                    "Dentro il documento",
                    [
                        "Tabelle, immagini e grafici",
                        "Schemi, forme e formule",
                        "Codici QR",
                        "Un diagramma di SavDiagrams, da Inserisci → Diagramma"
                    ]
                ],
                [
                    "Insieme",
                    [
                        "Scrittura in contemporanea, anche in più persone",
                        "Commenti e versioni a cui tornare",
                        "43 modelli pronti"
                    ]
                ],
                [
                    "Offline e file",
                    [
                        "Scrivi senza connessione; le modifiche partono appena torna la rete",
                        "Apre e salva i file Word (.docx)",
                        ".savdoc, PDF, EPUB, Markdown, pagina web e testo"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "A word processor where the page comes first and the tools appear only when you need them. With your account you write from any device, even without a connection, alone or together with other people at the same time. It opens and saves Word files.",
            "feat": [
                [
                    "The page first",
                    "The tools appear only when you need them: write without the clutter."
                ],
                [
                    "Offline too",
                    "Write with no connection; the changes go out as soon as the network is back."
                ],
                [
                    "Opens and saves Word files",
                    ".docx in and out, together with PDF, EPUB, Markdown and web page."
                ],
                [
                    "Together",
                    "Live editing, comments and versions to go back to."
                ],
                [
                    "Everything in the text",
                    "Tables, images, charts, diagrams, shapes, formulas and QR codes."
                ],
                [
                    "43 ready templates",
                    "Pages from A6 to A3, draggable margins, headers, notes and a table of contents."
                ]
            ],
            "extra": "You can write with no connection: changes go out as soon as the network is back. And it opens and saves Word files.",
            "works": [
                [
                    "savbooks",
                    "From the ⋮ menu the document becomes an e-book, with its pictures.",
                    [
                        "From the ⋮ menu the document becomes an e-book, with its pictures",
                        "Headings become chapters; pictures and notes come along"
                    ]
                ],
                [
                    "savdiagrams",
                    "Insert → Diagram puts a SavDiagrams diagram into the text.",
                    [
                        "Insert → Diagram puts a SavDiagrams diagram into the text",
                        "It comes in as a sharp picture, and redraws if you change it"
                    ]
                ],
                [
                    "savpresentations",
                    "The same way of working together, with comments and versions.",
                    [
                        "The same way of working together, with comments and versions",
                        "The same sharing: people, general access and single-use links"
                    ]
                ],
                [
                    "savnotes",
                    "Handwritten notes in SavNotebooks, the text to hand in here.",
                    [
                        "Handwritten notes in SavNotebooks, the text to hand in here"
                    ]
                ],
                [
                    "savdrive",
                    "Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.",
                    [
                        "Pictures from your drive, from the Insert media window",
                        "A drive file opens here, and the cloud button saves it back"
                    ]
                ],
                [
                    "savwhiteboard",
                    "A SavWhiteboard board from the Insert media window: it stays linked and updates.",
                    [
                        "A SavWhiteboard board from the Insert media window: it stays linked and updates"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Cells as a table or a SavSpreadsheets chart, from the Insert media window, refreshed from the sheet.",
                    [
                        "Cells as a table or a SavSpreadsheets chart, from the Insert media window, refreshed from the sheet"
                    ]
                ],
                [
                    "savpdfs",
                    "The exported PDF opens in SavPdfs, to sign, merge or edit.",
                    [
                        "The exported PDF opens in SavPdfs, to sign, merge or edit"
                    ]
                ],
                [
                    "savconverter",
                    ".savdoc, Word and OpenDocument documents become PDF, ePub or Markdown in SavConverter, with the same converters as here.",
                    [
                        ".savdoc, Word and OpenDocument documents become PDF, ePub or Markdown in SavConverter, with the same converters as here"
                    ]
                ],
                [
                    "savscores",
                    "The first page of a score goes into the text from the Insert media window, and redraws if you change it.",
                    [
                        "«Insert media» › SavScores puts the first page of a score into the text",
                        "It stays linked: it redraws if you change the score"
                    ]
                ]
            ],
            "all": [
                [
                    "The page",
                    [
                        "Pages from A6 to A3, with draggable margins",
                        "Borders, watermark, headers and footers",
                        "Footnotes and a table of contents",
                        "The tools appear only when you need them"
                    ]
                ],
                [
                    "In the document",
                    [
                        "Tables, images and charts",
                        "Diagrams, shapes and formulas",
                        "QR codes",
                        "A SavDiagrams diagram, from Insert → Diagram"
                    ]
                ],
                [
                    "Together",
                    [
                        "Writing together, with several people at once",
                        "Comments and versions to go back to",
                        "43 ready templates"
                    ]
                ],
                [
                    "Offline and files",
                    [
                        "Write with no connection; changes go out as soon as the network is back",
                        "Opens and saves Word files (.docx)",
                        ".savdoc, PDF, EPUB, Markdown, web page and plain text"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savdrive": {
        "page": "https://www.savoffice.eu/apps/savdrive/",
        "url": "https://www.savoffice.eu/savdrive/",
        "privacy": "https://www.savoffice.eu/savdrive/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savdrive",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savdrive",
        "level": 3,
        "files": [
            "Ogni file",
            ".savdoc",
            ".savspr",
            ".savpre",
            ".savwhi",
            ".savnot",
            ".savdia",
            ".savsco",
            ".savrea"
        ],
        "it": {
            "lead": "Un posto per foto, documenti e cartelle, da ritrovare su qualsiasi dispositivo: carichi file di ogni dimensione, anche intere cartelle trascinandole, li guardi senza scaricarli e li condividi con un link. Il Vault cifra nel browser i file più privati, e il drive si apre anche come un’unità del computer, nel Finder, in Esplora file e su Linux (WebDAV). Ogni account ha 500 MB gratis.",
            "feat": [
                [
                    "File temporanei",
                    "Un link che scade da solo — un’ora, una settimana, fino a un anno — con password, limite di download e un’email a ogni scaricamento."
                ],
                [
                    "Rilascio programmato",
                    "Un link condiviso che si apre solo all’ora che scegli: fino ad allora mostra soltanto il nome e il messaggio che decidi tu."
                ],
                [
                    "Vault",
                    "Una cassaforte dove file e nomi sono cifrati nel tuo browser: si apre con un PIN, e nemmeno il server può leggerla."
                ],
                [
                    "Foto e video, come SavPhotos",
                    "Le tue foto per giorno, in album, con un backup che salta quelle che hai già: SavPhotos vive dentro il drive."
                ],
                [
                    "I file di SavOffice nascono qui",
                    "Crei documenti, fogli, presentazioni e altro nel drive e li apri nella loro app con un tocco; il tasto a forma di nuvola li risalva qui."
                ],
                [
                    "Guarda dentro gli archivi",
                    "Vedi cosa c’è in uno ZIP, TAR o RAR senza estrarlo: si legge solo l’indice."
                ]
            ],
            "extra": "Ogni account ha 500 MB, e i documenti, i fogli di calcolo e le presentazioni di SavOffice nascono qui e si aprono nella loro app con un tocco. E per i file grandi, un link temporaneo che scade da solo, anche con password.",
            "works": [
                [
                    "savauthenticator",
                    "Il Vault del drive custodisce anche i codici di verifica di SavAuthenticator: stesso PIN, e nemmeno il server li legge.",
                    [
                        "Il Vault custodisce anche i codici di verifica di SavAuthenticator: stesso PIN, stessa password di ripristino"
                    ]
                ],
                [
                    "savdocuments",
                    "Nuovi documenti creati nel drive, aperti in SavDocuments con un tocco.",
                    [
                        "Crei un nuovo documento dal drive e si apre in SavDocuments",
                        "Il tasto a forma di nuvola lo risalva qui, sullo stesso file",
                        "I file .savdoc hanno l’anteprima, disegnata dal codice di SavDocuments"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Fogli di calcolo nuovi accanto ai file che contano.",
                    [
                        "Nuovi fogli di calcolo accanto ai file che contano",
                        "I file .savspr con l’anteprima del foglio, calcolata da SavSpreadsheets",
                        "Si risalvano nel drive con un tocco"
                    ]
                ],
                [
                    "savpresentations",
                    "Le presentazioni nella stessa cartella delle immagini che usano.",
                    [
                        "Presentazioni create nel drive, nella cartella delle immagini che usano",
                        "I file .savpre con l’anteprima della slide, disegnata da SavPresentations",
                        "Aperte in SavPresentations e risalvate qui"
                    ]
                ],
                [
                    "savpdfs",
                    "Un PDF si apre in SavPdfs, da leggere o da modificare con «Modifica».",
                    [
                        "Un PDF si apre in SavPdfs, da leggere o da modificare con «Modifica»"
                    ]
                ],
                [
                    "savphotos",
                    "Foto e video del drive in una galleria per giorno; gli album del Vault di SavPhotos sono cartelle del Vault del drive.",
                    [
                        "Foto e video del drive in una galleria per giorno; gli album del Vault di SavPhotos sono cartelle del Vault del drive"
                    ]
                ],
                [
                    "savbooks",
                    "Nuovi libri creati nel drive, aperti in SavBooks e risalvati qui.",
                    [
                        "Nuovi libri creati nel drive, aperti in SavBooks e risalvati qui"
                    ]
                ],
                [
                    "savwhiteboard",
                    "Nuove lavagne create nel drive, aperte in SavWhiteboard e risalvate qui.",
                    [
                        "Nuove lavagne create nel drive, aperte in SavWhiteboard e risalvate qui"
                    ]
                ],
                [
                    "savnotes",
                    "Nuovi quaderni creati nel drive, aperti in SavNotebooks e risalvati qui.",
                    [
                        "Nuovi quaderni creati nel drive, aperti in SavNotebooks e risalvati qui"
                    ]
                ],
                [
                    "savdiagrams",
                    "Nuovi diagrammi creati nel drive, aperti in SavDiagrams e risalvati qui.",
                    [
                        "Nuovi diagrammi creati nel drive, aperti in SavDiagrams e risalvati qui"
                    ]
                ],
                [
                    "savconverter",
                    "Dal menu di un file, o di più file insieme, «Converti con SavConverter»: un HEIC diventa JPG, un video una GIF, un Word un PDF.",
                    [
                        "«Converti con SavConverter» nel menu di un file, o di più file selezionati"
                    ]
                ],
                [
                    "savcompresser",
                    "Dal menu di un file, o di più file insieme, «Comprimi con SavCompresser»: PDF, foto, video e documenti più leggeri, che occupano meno spazio.",
                    [
                        "«Comprimi con SavCompresser» nel menu di un file, o di più file selezionati"
                    ]
                ],
                [
                    "savscores",
                    "Nuovi spartiti creati nel drive si aprono in SavScores, e i file MusicXML anche.",
                    [
                        "Nuovi spartiti creati nel drive, aperti in SavScores; anche i file MusicXML",
                        "I file .savsco con la prima pagina come anteprima"
                    ]
                ]
            ],
            "all": [
                [
                    "File e cartelle",
                    [
                        "Carichi file di qualsiasi dimensione, a pezzi, e intere cartelle trascinandole dentro",
                        "Due upload in parallelo, ripresi da soli se la rete cade",
                        "Sposti, rinomini, copi il link, metti negli Speciali",
                        "Cartelle, Speciali, Recenti e ricerca",
                        "Cestino di 30 giorni, con ripristino",
                        "Se un file con quel nome c’è già: sostituisci, tieni entrambi o salta"
                    ]
                ],
                [
                    "Anteprime e dettagli",
                    [
                        "Anteprime di immagini, PDF, video, musica e testo, senza scaricare",
                        "Tutti i media come SavPhotos: .mov, .m4v, HEIC e altro",
                        "Miniature fatte sul server e tenute nella cache del browser",
                        "Dettagli del file: data EXIF, fotocamera e GPS delle foto, peso delle cartelle",
                        "Scegli in Impostazioni quali tipi di file mostrano l’anteprima"
                    ]
                ],
                [
                    "Condivisione",
                    [
                        "Un link pubblico: chi apre non ha bisogno di un account",
                        "Livelli per persona: vedere, leggere, commentare, scrivere, spostare, eliminare",
                        "Un livello su una cartella vale per tutto ciò che contiene, con eccezioni",
                        "Commenti dal livello «commenta» in su",
                        "«Condivisi con me» raccoglie ciò che gli altri ti danno"
                    ]
                ],
                [
                    "File temporanei",
                    [
                        "Un link che scade: un’ora, un giorno, 7 o 30 giorni, o una data (un anno al massimo)",
                        "Password facoltativa, limite di download e un messaggio",
                        "Un’email al proprietario a ogni download",
                        "Carichi file solo per il link, o condividi file già nel drive",
                        "La pagina Temporanei: tempo che resta, estendi o revoca"
                    ]
                ],
                [
                    "Rilascio programmato («embargo»)",
                    [
                        "Il link si apre solo all’ora impostata, decisa dall’orologio del server",
                        "Oppure lo rilasci tu a mano, quando vuoi",
                        "Prima del rilascio mostra solo il nome e il messaggio che scegli"
                    ]
                ],
                [
                    "Vault",
                    [
                        "File e nomi cifrati nel browser con Web Crypto, mai in chiaro sul server",
                        "Si apre con un PIN numerico di 6 o 8 cifre",
                        "Una password di recupero creata una volta, da copiare o salvare",
                        "«Ricorda per 30 minuti», solo nella memoria della pagina",
                        "Niente cestino, miniature, ricerca o link: una stanza a sé"
                    ]
                ],
                [
                    "Foto e video (SavPhotos)",
                    [
                        "Le foto del drive per giorno, con un backup che salta i doppioni",
                        "Album, anche da un’intera cartella",
                        "Tiene la data di scatto di ogni foto"
                    ]
                ],
                [
                    "I file di SavOffice",
                    [
                        "Nuovi .savdoc, .savspr, .savpre, .savboo, .savwhi, .savnot e .savdia, aperti nella loro app",
                        "Il tasto a forma di nuvola risalva nel drive, sullo stesso file o come nuovo"
                    ]
                ],
                [
                    "Spazio e account",
                    [
                        "500 MB per account, scelti dagli amministratori",
                        "Un solo spazio per tutte le app di SavOffice",
                        "Gli amministratori attivano i nuovi account e assegnano spazi su misura",
                        "Account unico della suite: un accesso per ogni app"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "No",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "A place for photos, documents and folders, to reach from any device: upload files of any size, whole folders too by dragging them in, look at them without downloading and share them with a link. The Vault encrypts the most private files in the browser, and the drive also opens as a drive of the computer, in Finder, File Explorer and on Linux (WebDAV). Every account has 500 MB free.",
            "feat": [
                [
                    "Temporary files",
                    "A link that expires by itself — an hour, a week, up to a year — with a password, a download limit and an email at every download."
                ],
                [
                    "Scheduled release",
                    "A share link that opens only at the time you choose: until then it shows just the name and the message you set."
                ],
                [
                    "Vault",
                    "A vault where files and names are encrypted in your browser: it opens with a PIN, and not even the server can read it."
                ],
                [
                    "Photos and videos, like SavPhotos",
                    "Your photos by day, in albums, with a backup that skips the ones you already have: SavPhotos lives inside the drive."
                ],
                [
                    "SavOffice files are born here",
                    "Create documents, sheets, presentations and more in the drive and open them in their app with one press; the cloud button saves them back here."
                ],
                [
                    "Look inside archives",
                    "See what is in a ZIP, TAR or RAR without extracting it: only the index is read."
                ]
            ],
            "extra": "Every account has 500 MB, and the documents, spreadsheets and presentations of SavOffice are born here and open in their app with one press. And for big files, a temporary link that expires by itself, with a password too.",
            "works": [
                [
                    "savauthenticator",
                    "The Vault of the drive also keeps the verification codes of SavAuthenticator: the same PIN, and not even the server reads them.",
                    [
                        "The Vault also keeps the verification codes of SavAuthenticator: the same PIN, the same recovery password"
                    ]
                ],
                [
                    "savdocuments",
                    "New documents created in the drive, opened in SavDocuments with one press.",
                    [
                        "Create a new document from the drive and it opens in SavDocuments",
                        "The cloud button saves it back here, over the same file",
                        ".savdoc files show a preview, drawn by SavDocuments’ own code"
                    ]
                ],
                [
                    "savspreadsheets",
                    "New spreadsheets next to the files that matter.",
                    [
                        "New spreadsheets next to the files that matter",
                        ".savspr files with a preview of the sheet, computed by SavSpreadsheets",
                        "Saved back to the drive with one press"
                    ]
                ],
                [
                    "savpresentations",
                    "Presentations in the same folder as the pictures they use.",
                    [
                        "Presentations created in the drive, in the folder of the pictures they use",
                        ".savpre files with a preview of the slide, drawn by SavPresentations",
                        "Opened in SavPresentations and saved back here"
                    ]
                ],
                [
                    "savpdfs",
                    "A PDF opens in SavPdfs, to read or to change with «Edit».",
                    [
                        "A PDF opens in SavPdfs, to read or to change with «Edit»"
                    ]
                ],
                [
                    "savphotos",
                    "Photos and videos of the drive in a gallery by day; the Vault albums of SavPhotos are folders of the Vault of the drive.",
                    [
                        "Photos and videos of the drive in a gallery by day; the Vault albums of SavPhotos are folders of the Vault of the drive"
                    ]
                ],
                [
                    "savbooks",
                    "New books created in the drive, opened in SavBooks and saved back here.",
                    [
                        "New books created in the drive, opened in SavBooks and saved back here"
                    ]
                ],
                [
                    "savwhiteboard",
                    "New boards created in the drive, opened in SavWhiteboard and saved back here.",
                    [
                        "New boards created in the drive, opened in SavWhiteboard and saved back here"
                    ]
                ],
                [
                    "savnotes",
                    "New notebooks created in the drive, opened in SavNotebooks and saved back here.",
                    [
                        "New notebooks created in the drive, opened in SavNotebooks and saved back here"
                    ]
                ],
                [
                    "savdiagrams",
                    "New diagrams created in the drive, opened in SavDiagrams and saved back here.",
                    [
                        "New diagrams created in the drive, opened in SavDiagrams and saved back here"
                    ]
                ],
                [
                    "savconverter",
                    "From the menu of a file, or of several at once, «Convert with SavConverter»: a HEIC becomes JPG, a video a GIF, a Word file a PDF.",
                    [
                        "«Convert with SavConverter» in the menu of a file, or of several selected files"
                    ]
                ],
                [
                    "savcompresser",
                    "From the menu of a file, or of several at once, «Compress with SavCompresser»: lighter PDFs, photos, videos and documents, which take less space.",
                    [
                        "«Compress with SavCompresser» in the menu of a file, or of several selected files"
                    ]
                ],
                [
                    "savscores",
                    "New scores created in the drive open in SavScores, and MusicXML files too.",
                    [
                        "New scores created in the drive, opened in SavScores; MusicXML files too",
                        ".savsco files with their first page as the preview"
                    ]
                ]
            ],
            "all": [
                [
                    "Files and folders",
                    [
                        "Upload files of any size, in pieces, and whole folders by dragging them in",
                        "Two uploads at once, resumed by themselves if the network drops",
                        "Move, rename, copy the link, add to Starred",
                        "Folders, Starred, Recent and search",
                        "A 30-day trash, with restore",
                        "If a file with that name is already there: replace, keep both or skip"
                    ]
                ],
                [
                    "Previews and details",
                    [
                        "Previews of pictures, PDF, video, music and text, without downloading",
                        "Every medium like SavPhotos: .mov, .m4v, HEIC and more",
                        "Thumbnails made on the server and kept in the browser cache",
                        "File details: EXIF date, camera and GPS of photos, the size of folders",
                        "Choose in Settings which kinds of file show a preview"
                    ]
                ],
                [
                    "Sharing",
                    [
                        "A public link: whoever opens it needs no account",
                        "Levels per person: view, read, comment, write, move, delete",
                        "A level on a folder holds for everything inside it, with exceptions",
                        "Comments from the “comment” level up",
                        "“Shared with me” gathers what others give you"
                    ]
                ],
                [
                    "Temporary files",
                    [
                        "A link that expires: an hour, a day, 7 or 30 days, or a date (a year at most)",
                        "An optional password, a download limit and a message",
                        "An email to the owner at every download",
                        "Upload files just for the link, or share files already in the drive",
                        "The Temporary place: time left, extend or revoke"
                    ]
                ],
                [
                    "Scheduled release (“embargo”)",
                    [
                        "The link opens only at the set time, decided by the server clock",
                        "Or you release it by hand, whenever you want",
                        "Before release it shows only the name and the message you choose"
                    ]
                ],
                [
                    "Vault",
                    [
                        "Files and names encrypted in the browser with Web Crypto, never in clear on the server",
                        "Opens with a numeric PIN of 6 or 8 digits",
                        "A recovery password made once, to copy or save",
                        "“Remember for 30 minutes”, only in the page’s memory",
                        "No trash, thumbnails, search or links: a room of its own"
                    ]
                ],
                [
                    "Photos and videos (SavPhotos)",
                    [
                        "The drive’s photos by day, with a backup that skips duplicates",
                        "Albums, even from a whole folder",
                        "Keeps the date each photo was taken"
                    ]
                ],
                [
                    "The SavOffice files",
                    [
                        "New .savdoc, .savspr, .savpre, .savboo, .savwhi, .savnot and .savdia, opened in their app",
                        "The cloud button saves back to the drive, over the same file or as a new one"
                    ]
                ],
                [
                    "Space and accounts",
                    [
                        "500 MB per account, chosen by the administrators",
                        "One space for all the apps of SavOffice",
                        "Administrators activate new accounts and grant custom space",
                        "One suite account: one sign-in for every app"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "No",
            "langs": "English, Italian"
        }
    },
    "savforms": {
        "page": "https://www.savoffice.eu/apps/savforms/",
        "url": "https://www.savoffice.eu/savforms/",
        "privacy": "https://www.savoffice.eu/savforms/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savforms",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savforms",
        "level": 3,
        "files": [
            ".savfor",
            "CSV"
        ],
        "it": {
            "lead": "Moduli, sondaggi e quiz liberi e aperti, un’alternativa a Google Moduli, Microsoft Forms e LimeSurvey. Si condividono con un link e per rispondere non serve un account; ogni domanda ha il suo grafico, le risposte si leggono una per una o si scaricano in CSV. Se un modulo ha una scadenza, compare in SavCalendar e il modulo si chiude da solo. Ha lo stesso account di SavSchedules, SavCalendar e SavTasks.",
            "feat": [
                [
                    "Quattordici tipi di domande",
                    "Testi, scelte, scale, stelle, griglie, classifiche, numeri e date, su più pagine."
                ],
                [
                    "Un grafico per ogni domanda",
                    "Le risposte una per una, oppure scaricate in CSV."
                ],
                [
                    "Rispondere senza account",
                    "Si condivide con un link; una risposta a persona, modificabile."
                ],
                [
                    "Si chiude da solo",
                    "Apertura e scadenza; la scadenza è in SavCalendar."
                ],
                [
                    "Anche quiz",
                    "Quiz con punteggio, colori e caratteri a scelta; file .savfor."
                ]
            ],
            "extra": "Quattordici tipi di domande, un grafico per ognuna, e il modulo si chiude da solo alla scadenza, segnata in SavCalendar.",
            "works": [
                [
                    "savcalendar",
                    "La scadenza del modulo è nel calendario, e a quell’ora il modulo si chiude.",
                    [
                        "La scadenza del modulo è nel calendario, e a quell’ora il modulo si chiude"
                    ]
                ],
                [
                    "savschedules",
                    "Per scegliere una data meglio un sondaggio di SavSchedules: stesso account.",
                    [
                        "Per scegliere una data meglio un sondaggio di SavSchedules: stesso account"
                    ]
                ],
                [
                    "savdrive",
                    "Le immagini del tuo drive dalla finestra «Inserisci media».",
                    [
                        "Le immagini del tuo drive, dalla finestra «Inserisci media»"
                    ]
                ],
                [
                    "savdiagrams",
                    "Un diagramma di SavDiagrams dalla finestra «Inserisci media», come immagine.",
                    [
                        "Un diagramma di SavDiagrams dalla finestra «Inserisci media», come immagine"
                    ]
                ],
                [
                    "savwhiteboard",
                    "Una lavagna di SavWhiteboard dalla finestra «Inserisci media», come immagine.",
                    [
                        "Una lavagna di SavWhiteboard dalla finestra «Inserisci media», come immagine"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media».",
                    [
                        "Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media»"
                    ]
                ]
            ],
            "all": [
                [
                    "Domande",
                    [
                        "Quattordici tipi: testi, scelte, scale, stelle, griglie, classifiche, numeri e date",
                        "Su più pagine"
                    ]
                ],
                [
                    "Risposte",
                    [
                        "Una risposta a persona, modificabile",
                        "Un limite di risposte, apertura e scadenza"
                    ]
                ],
                [
                    "Risultati",
                    [
                        "Un grafico per ogni domanda",
                        "Le risposte una per una",
                        "CSV; quiz con punteggio"
                    ]
                ],
                [
                    "Aspetto e file",
                    [
                        "Colori e caratteri a scelta",
                        "File .savfor; la scadenza in SavCalendar"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "No",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "Free, open forms, surveys and quizzes, an alternative to Google Forms, Microsoft Forms and LimeSurvey. They are shared with a link and answering needs no account; every question has its chart, and answers can be read one by one or downloaded as CSV. When a form has a deadline it shows in SavCalendar and the form closes by itself. It shares the account with SavSchedules, SavCalendar and SavTasks.",
            "feat": [
                [
                    "Fourteen kinds of question",
                    "Texts, choices, scales, stars, grids, rankings, numbers and dates, on several pages."
                ],
                [
                    "A chart for every question",
                    "The answers one by one, or downloaded as CSV."
                ],
                [
                    "Answer with no account",
                    "Shared with a link; one answer per person, and it can be changed."
                ],
                [
                    "Closes by itself",
                    "Opening and deadline; the deadline is in SavCalendar."
                ],
                [
                    "Quizzes too",
                    "Quizzes with points, colours and fonts of your own; .savfor files."
                ]
            ],
            "extra": "Fourteen kinds of questions, a chart for each, and the form closes by itself at its deadline, marked in SavCalendar.",
            "works": [
                [
                    "savcalendar",
                    "The deadline of the form is in the calendar, and at that time the form closes.",
                    [
                        "The deadline of the form is in the calendar, and at that time the form closes"
                    ]
                ],
                [
                    "savschedules",
                    "To pick a date, a SavSchedules poll is better: same account.",
                    [
                        "To pick a date, a SavSchedules poll is better: same account"
                    ]
                ],
                [
                    "savdrive",
                    "Pictures from your drive in the Insert media window.",
                    [
                        "Pictures from your drive, from the Insert media window"
                    ]
                ],
                [
                    "savdiagrams",
                    "A SavDiagrams diagram from the Insert media window, as a picture.",
                    [
                        "A SavDiagrams diagram from the Insert media window, as a picture"
                    ]
                ],
                [
                    "savwhiteboard",
                    "A SavWhiteboard board from the Insert media window, as a picture.",
                    [
                        "A SavWhiteboard board from the Insert media window, as a picture"
                    ]
                ],
                [
                    "savspreadsheets",
                    "A SavSpreadsheets chart as a picture, from the Insert media window.",
                    [
                        "A SavSpreadsheets chart as a picture, from the Insert media window"
                    ]
                ]
            ],
            "all": [
                [
                    "Questions",
                    [
                        "Fourteen kinds: texts, choices, scales, stars, grids, rankings, numbers and dates",
                        "On several pages"
                    ]
                ],
                [
                    "Answers",
                    [
                        "One answer per person, and it can be changed",
                        "A limit of answers, opening and deadline"
                    ]
                ],
                [
                    "Results",
                    [
                        "A chart for every question",
                        "The answers one by one",
                        "CSV; quizzes with points"
                    ]
                ],
                [
                    "Look and files",
                    [
                        "Colours and fonts of your own",
                        ".savfor files; the deadline in SavCalendar"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "No",
            "langs": "English, Italian"
        }
    },
    "savmail": {
        "page": "https://www.savoffice.eu/apps/savmail/",
        "url": "https://www.savoffice.eu/savmail/",
        "privacy": "https://www.savoffice.eu/savmail/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savmail",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savmail",
        "level": 3,
        "files": [
            "EML",
            "Allegati"
        ],
        "it": {
            "lead": "Gli indirizzi email di qualsiasi provider, Gmail, Outlook, Yahoo, iCloud, Aruba, Libero o qualsiasi casella IMAP, in un’unica app: ogni indirizzo con le sue cartelle, e le cartelle di tutti insieme. Leggi, rispondi e inoltri con gli allegati; le bozze restano nella casella stessa. Le password delle caselle sono cifrate e si aprono solo con il tuo Vault. Ha lo stesso account delle altre app di SavOffice.",
            "feat": [
                [
                    "Tutta la posta insieme",
                    "Gmail, Outlook, Yahoo, iCloud, Aruba o qualsiasi IMAP in un’unica posta in arrivo."
                ],
                [
                    "Fino a 10 indirizzi",
                    "Di qualsiasi provider, anche con l’accesso di Microsoft."
                ],
                [
                    "Chiusa con il tuo Vault",
                    "Le password delle caselle sono cifrate e le apre solo il PIN del tuo Vault di SavOffice."
                ],
                [
                    "Rispondi e inoltra",
                    "Rispondi, rispondi a tutti e inoltra con gli allegati; le bozze restano nella casella."
                ],
                [
                    "Un nome e una firma per indirizzo",
                    "Le cartelle di ogni casella e le cartelle di tutte insieme."
                ]
            ],
            "extra": "Gmail, Outlook, Aruba o qualsiasi casella IMAP nella stessa posta in arrivo, e le password delle caselle restano cifrate sui tuoi dispositivi.",
            "works": [
                [
                    "savcalendar",
                    "Lo stesso account di calendario, attività e sondaggi: un accesso per tutti.",
                    [
                        "Lo stesso account di calendario, attività e sondaggi: un accesso per tutti"
                    ]
                ],
                [
                    "savcontacts",
                    "Mentre scrivi un indirizzo, i destinatari suggeriti dalla rubrica di SavContacts.",
                    [
                        "Mentre scrivi un indirizzo, i destinatari suggeriti dalla rubrica di SavContacts"
                    ]
                ]
            ],
            "all": [
                [
                    "Le caselle",
                    [
                        "Fino a 10 indirizzi di qualsiasi provider",
                        "Gmail, Outlook, Yahoo, iCloud, Aruba, Libero o qualsiasi casella IMAP",
                        "Anche con l’accesso di Microsoft"
                    ]
                ],
                [
                    "Posta in arrivo",
                    [
                        "La posta di tutti gli indirizzi insieme",
                        "Ogni indirizzo con le sue cartelle",
                        "Bozze, inviata, archivio, spam e cestino"
                    ]
                ],
                [
                    "Scrivere",
                    [
                        "Rispondi, rispondi a tutti e inoltra, con gli allegati",
                        "Un nome e una firma per ogni indirizzo",
                        "Le bozze restano nella casella"
                    ]
                ],
                [
                    "Sicurezza",
                    [
                        "Le password delle caselle sono cifrate sui tuoi dispositivi",
                        "Si apre con il PIN del Vault"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "No",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "The email addresses of any provider, Gmail, Outlook, Yahoo, iCloud, Aruba, Libero or any IMAP mailbox, in one app: each address with its own folders, and the folders of all of them together. Read, reply and forward with attachments; drafts stay in the mailbox itself. The passwords of the mailboxes are encrypted and open only with your Vault. It shares the account with the other apps of SavOffice.",
            "feat": [
                [
                    "All your mail together",
                    "Gmail, Outlook, Yahoo, iCloud, Aruba or any IMAP in one inbox."
                ],
                [
                    "Up to 10 addresses",
                    "From any provider, Microsoft sign-in too."
                ],
                [
                    "Locked with your Vault",
                    "Mailbox passwords are encrypted, and only the PIN of your SavOffice Vault opens them."
                ],
                [
                    "Reply and forward",
                    "Reply, reply all and forward with attachments; drafts stay in the mailbox."
                ],
                [
                    "A name and signature per address",
                    "Each mailbox’s folders and all of them together."
                ]
            ],
            "extra": "Gmail, Outlook, Aruba or any IMAP mailbox in the same inbox, and the passwords of the mailboxes stay encrypted on your devices.",
            "works": [
                [
                    "savcalendar",
                    "The same account as the calendar, tasks and polls: one sign-in for all.",
                    [
                        "The same account as the calendar, tasks and polls: one sign-in for all"
                    ]
                ],
                [
                    "savcontacts",
                    "As you type an address, recipients suggested from the SavContacts address book.",
                    [
                        "As you type an address, recipients suggested from the SavContacts address book"
                    ]
                ]
            ],
            "all": [
                [
                    "The mailboxes",
                    [
                        "Up to 10 addresses from any provider",
                        "Gmail, Outlook, Yahoo, iCloud, Aruba, Libero or any IMAP mailbox",
                        "Microsoft sign-in too"
                    ]
                ],
                [
                    "Inbox",
                    [
                        "The mail of every address together",
                        "Each address with its own folders",
                        "Drafts, sent, archive, spam and trash"
                    ]
                ],
                [
                    "Writing",
                    [
                        "Reply, reply all and forward, with attachments",
                        "A name and a signature for each address",
                        "Drafts stay in the mailbox"
                    ]
                ],
                [
                    "Security",
                    [
                        "The mailbox passwords are encrypted on your devices",
                        "Opens with the PIN of the Vault"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "No",
            "langs": "English, Italian"
        }
    },
    "savnewsletters": {
        "page": "https://www.savoffice.eu/apps/savnewsletters/",
        "url": "https://www.savoffice.eu/savnewsletters/",
        "privacy": "https://www.savoffice.eu/savnewsletters/terms.php",
        "status": "https://www.savoffice.eu/status/?lang=%s#savnewsletters",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savnewsletters",
        "level": 3,
        "files": [
            ".savnew"
        ],
        "it": {
            "lead": "Chi gestisce la newsletter di un’associazione raramente è una persona sola: qualcuno scrive, qualcun altro controlla, e nessuno vuole mandare per sbaglio un messaggio a centinaia di persone. SavNewsletters dà a ogni gruppo i suoi ruoli e un passaggio di approvazione prima dell’invio.",
            "feat": [
                [
                    "Ruoli per ogni gruppo",
                    "Chi scrive, chi approva e chi spedisce: compiti chiari, niente pasticci."
                ],
                [
                    "Approvazione prima dell’invio",
                    "Un passaggio di controllo, così niente parte per sbaglio a centinaia di persone."
                ],
                [
                    "Editor a trascinamento",
                    "Blocchi da trascinare, con modelli pronti o salvati dal gruppo."
                ],
                [
                    "Invio programmato",
                    "All’ora che scegli, e l’invio compare in SavCalendar."
                ],
                [
                    "Iscritti in più lingue",
                    "Pagina di iscrizione e widget per qualsiasi sito; ogni gruppo dal suo indirizzo."
                ]
            ],
            "extra": "Ogni gruppo ha i suoi ruoli: qualcuno scrive, qualcun altro approva, e niente parte per sbaglio a centinaia di persone.",
            "works": [
                [
                    "savcalendar",
                    "Gli invii programmati compaiono nel calendario.",
                    [
                        "Gli invii programmati compaiono nel calendario"
                    ]
                ],
                [
                    "savdrive",
                    "Le immagini del tuo drive dalla finestra «Inserisci media».",
                    [
                        "Le immagini del tuo drive, dalla finestra «Inserisci media»"
                    ]
                ],
                [
                    "savdiagrams",
                    "Un diagramma di SavDiagrams dalla finestra «Inserisci media», come immagine.",
                    [
                        "Un diagramma di SavDiagrams dalla finestra «Inserisci media», come immagine"
                    ]
                ],
                [
                    "savwhiteboard",
                    "Una lavagna di SavWhiteboard dalla finestra «Inserisci media», come immagine.",
                    [
                        "Una lavagna di SavWhiteboard dalla finestra «Inserisci media», come immagine"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media».",
                    [
                        "Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media»"
                    ]
                ]
            ],
            "all": [
                [
                    "Scrittura",
                    [
                        "Editor a trascinamento, a blocchi",
                        "Modelli pronti o salvati dal gruppo",
                        "Anteprima prima dell’invio"
                    ]
                ],
                [
                    "Gruppi e ruoli",
                    [
                        "Ogni gruppo con i suoi ruoli: chi scrive, chi approva, chi spedisce",
                        "Un passaggio di approvazione prima dell’invio",
                        "Ogni gruppo spedisce dal proprio indirizzo email"
                    ]
                ],
                [
                    "Invio",
                    [
                        "Proposta, approvazione e invio all’ora scelta",
                        "Gli invii programmati compaiono in SavCalendar"
                    ]
                ],
                [
                    "Iscritti e file",
                    [
                        "Iscritti in più lingue",
                        "Pagina di iscrizione e widget per qualsiasi sito",
                        "Un gruppo di SavContacts diventa una lista; file .savnew"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "No",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "The newsletter of a club is rarely the work of one person: someone writes, someone else checks, and nobody wants a message to reach hundreds of people by mistake. SavNewsletters gives each group its own roles and an approval step before anything is sent.",
            "feat": [
                [
                    "Roles for each group",
                    "Who writes, who approves and who sends: clear jobs, no mix-ups."
                ],
                [
                    "Approval before sending",
                    "A checking step, so nothing goes out to hundreds of people by mistake."
                ],
                [
                    "Drag-and-drop editor",
                    "Blocks you drag, with ready templates or ones the group saved."
                ],
                [
                    "Scheduled sending",
                    "At the time you choose, and the sending shows in SavCalendar."
                ],
                [
                    "Subscribers in several languages",
                    "A subscription page and a widget for any site; each group from its own address."
                ]
            ],
            "extra": "Each group has its roles: someone writes, someone else approves, and nothing goes out by mistake to hundreds of people.",
            "works": [
                [
                    "savcalendar",
                    "Planned sendings show in the calendar.",
                    [
                        "Planned sendings show in the calendar"
                    ]
                ],
                [
                    "savdrive",
                    "Pictures from your drive in the Insert media window.",
                    [
                        "Pictures from your drive, from the Insert media window"
                    ]
                ],
                [
                    "savdiagrams",
                    "A SavDiagrams diagram from the Insert media window, as a picture.",
                    [
                        "A SavDiagrams diagram from the Insert media window, as a picture"
                    ]
                ],
                [
                    "savwhiteboard",
                    "A SavWhiteboard board from the Insert media window, as a picture.",
                    [
                        "A SavWhiteboard board from the Insert media window, as a picture"
                    ]
                ],
                [
                    "savspreadsheets",
                    "A SavSpreadsheets chart as a picture, from the Insert media window.",
                    [
                        "A SavSpreadsheets chart as a picture, from the Insert media window"
                    ]
                ]
            ],
            "all": [
                [
                    "Writing",
                    [
                        "A drag-and-drop editor, with blocks",
                        "Ready templates or ones saved by the group",
                        "A preview before sending"
                    ]
                ],
                [
                    "Groups and roles",
                    [
                        "Each group with its roles: who writes, who approves, who sends",
                        "An approval step before sending",
                        "Each group sends from its own email address"
                    ]
                ],
                [
                    "Sending",
                    [
                        "Proposal, approval and sending at the chosen time",
                        "Planned sendings show in SavCalendar"
                    ]
                ],
                [
                    "Subscribers and files",
                    [
                        "Subscribers in several languages",
                        "A subscription page and a widget for any website",
                        "A SavContacts group becomes a list; .savnew files"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "No",
            "langs": "English, Italian"
        }
    },
    "savnotes": {
        "page": "https://www.savoffice.eu/apps/savnotes/",
        "url": "https://www.savoffice.eu/savnotes/",
        "privacy": "https://www.savoffice.eu/savnotes/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savnotes",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savnotes",
        "level": 3,
        "files": [
            ".savnot",
            "PDF",
            "PNG"
        ],
        "it": {
            "lead": "Quaderni digitali divisi in fogli veri, di formato fisso: a quadretti, a righe, con il margine, appunti Cornell o puntini, del colore che preferisci. Scrivi a mano con penna, matita, evidenziatore, forme e immagini, oppure digita come in un documento, con titoli, elenchi e liste di controllo che si appoggiano sulle righe. Ha lo stesso account di SavSchedules e SavCalendar.",
            "feat": [
                [
                    "Fogli veri",
                    "Quaderni divisi in fogli di formato fisso: a quadretti, a righe, Cornell o puntini."
                ],
                [
                    "A mano e a tastiera",
                    "Sullo stesso foglio scrivi a mano e digiti."
                ],
                [
                    "Il testo continua",
                    "Titoli, elenchi e liste di controllo sulle righe; il testo passa al foglio dopo."
                ],
                [
                    "Un quaderno per materia",
                    "Con copertina; dentro, fogli da aggiungere, spostare e riordinare."
                ],
                [
                    "Scrittura libera",
                    "Penna sensibile alla pressione, matita, evidenziatore, gomma, forme e immagini."
                ]
            ],
            "extra": "Fogli veri, di formato fisso: sullo stesso foglio scrivi a mano e digiti, e il testo continua sul foglio successivo. Dal telefono o dal tablet scansioni un foglio di carta e diventa una pagina del quaderno.",
            "works": [
                [
                    "savwhiteboard",
                    "Quando un foglio non basta, una lavagna senza bordi.",
                    [
                        "Quando un foglio non basta, una lavagna senza bordi",
                        "Una lavagna entra dalla finestra «Inserisci media»: resta collegata e si aggiorna"
                    ]
                ],
                [
                    "savdocuments",
                    "Gli appunti a mano qui, il testo da scrivere in SavDocuments: lo stesso account.",
                    [
                        "Gli appunti a mano qui, il testo da scrivere in SavDocuments: lo stesso account"
                    ]
                ],
                [
                    "savdrive",
                    "Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.",
                    [
                        "Le immagini del tuo drive, dalla finestra «Inserisci media»",
                        "Un file del drive si apre qui, e il tasto a forma di nuvola lo risalva"
                    ]
                ],
                [
                    "savdiagrams",
                    "Un diagramma di SavDiagrams dalla finestra «Inserisci media», che resta collegato.",
                    [
                        "Un diagramma di SavDiagrams dalla finestra «Inserisci media», che resta collegato"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media».",
                    [
                        "Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media»"
                    ]
                ],
                [
                    "savconverter",
                    "Un quaderno .savnot diventa PDF o immagini in SavConverter, e un PDF diventa un quaderno.",
                    [
                        "Un quaderno .savnot diventa PDF o immagini in SavConverter, e un PDF diventa un quaderno"
                    ]
                ],
                [
                    "savscores",
                    "Uno spartito su un foglio del quaderno, da annotare a mano.",
                    []
                ]
            ],
            "all": [
                [
                    "Quaderni e fogli",
                    [
                        "Un quaderno per ogni materia, con copertina",
                        "Fogli da aggiungere, spostare e riordinare",
                        "Formato fisso: a quadretti, a righe, con il margine, Cornell o puntini, su ogni colore"
                    ]
                ],
                [
                    "A mano",
                    [
                        "Penna sensibile alla pressione, matita, evidenziatore e gomma",
                        "Forme e immagini"
                    ]
                ],
                [
                    "A tastiera",
                    [
                        "Titoli, grassetto, colori, elenchi e liste di controllo",
                        "Si appoggiano sulle righe",
                        "Il testo continua sul foglio successivo"
                    ]
                ],
                [
                    "File",
                    [
                        "File .savnot",
                        "Stampa e PDF, PNG di un foglio"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "Digital notebooks made of real sheets of a fixed size: squares, lines, ruled with a margin, Cornell notes or dots, on the colour you like. Write by hand with pen, pencil, highlighter, shapes and pictures, or type as in a document, with titles, lists and checklists that sit on the lines. It shares the account with SavSchedules and SavCalendar.",
            "feat": [
                [
                    "Real sheets",
                    "Notebooks made of fixed-size sheets: squares, lines, Cornell or dots."
                ],
                [
                    "By hand and by keyboard",
                    "On the same sheet you write by hand and type."
                ],
                [
                    "The text carries on",
                    "Titles, lists and checklists on the lines; the text moves to the next sheet."
                ],
                [
                    "A notebook per subject",
                    "With a cover; inside, sheets to add, move and reorder."
                ],
                [
                    "Free writing",
                    "Pressure-sensitive pen, pencil, highlighter, eraser, shapes and pictures."
                ]
            ],
            "extra": "Real sheets of a fixed size: on the same sheet you write by hand and type, and the text carries on to the next sheet. From a phone or tablet you scan a sheet of paper and it becomes a page of the notebook.",
            "works": [
                [
                    "savwhiteboard",
                    "When a sheet is not enough, a board without edges.",
                    [
                        "When a sheet is not enough, a board without edges",
                        "A board goes in from the Insert media window: it stays linked and updates"
                    ]
                ],
                [
                    "savdocuments",
                    "Handwritten notes here, the text to write in SavDocuments: the same account.",
                    [
                        "Handwritten notes here, the text to write in SavDocuments: the same account"
                    ]
                ],
                [
                    "savdrive",
                    "Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.",
                    [
                        "Pictures from your drive, from the Insert media window",
                        "A drive file opens here, and the cloud button saves it back"
                    ]
                ],
                [
                    "savdiagrams",
                    "A SavDiagrams diagram from the Insert media window, which stays linked.",
                    [
                        "A SavDiagrams diagram from the Insert media window, which stays linked"
                    ]
                ],
                [
                    "savspreadsheets",
                    "A SavSpreadsheets chart as a picture, from the Insert media window.",
                    [
                        "A SavSpreadsheets chart as a picture, from the Insert media window"
                    ]
                ],
                [
                    "savconverter",
                    "A .savnot notebook becomes PDF or pictures in SavConverter, and a PDF becomes a notebook.",
                    [
                        "A .savnot notebook becomes PDF or pictures in SavConverter, and a PDF becomes a notebook"
                    ]
                ],
                [
                    "savscores",
                    "A score on a sheet of the notebook, to mark up by hand.",
                    []
                ]
            ],
            "all": [
                [
                    "Notebooks and sheets",
                    [
                        "One notebook for each subject, with a cover",
                        "Sheets to add, move and reorder",
                        "A fixed size: squares, lines, ruled with a margin, Cornell or dots, on any colour"
                    ]
                ],
                [
                    "By hand",
                    [
                        "Pressure-sensitive pen, pencil, highlighter and eraser",
                        "Shapes and pictures"
                    ]
                ],
                [
                    "Typed",
                    [
                        "Titles, bold, colours, lists and checklists",
                        "They sit on the lines",
                        "The text goes on to the next sheet"
                    ]
                ],
                [
                    "Files",
                    [
                        ".savnot files",
                        "Print and PDF, PNG of a sheet"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savpdfs": {
        "page": "https://www.savoffice.eu/apps/savpdfs/",
        "url": "https://www.savoffice.eu/savpdfs/",
        "privacy": "https://www.savoffice.eu/savpdfs/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savpdfs",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savpdfs",
        "level": 3,
        "files": [
            "PDF",
            ".savpdf"
        ],
        "it": {
            "lead": "Un lettore di PDF che diventa un editor quando serve: cerchi nel testo, segui l’indice, evidenzi e commenti, leggi con il filtro scuro; poi correggi il testo direttamente nella pagina, compili o crei moduli, aggiungi, giri, sposti ed elimini pagine, metti immagini e firme. Ogni PDF aperto si salva da solo in SavDrive.",
            "feat": [
                [
                    "",
                    "Ricerca, indice, miniature, segnalibri e preferiti; lettura notturna e a schermo intero"
                ],
                [
                    "",
                    "Evidenziazioni, commenti e note sul testo selezionato, salvati nel PDF"
                ],
                [
                    "",
                    "Modifica: testo nella pagina, immagini, firme, disegni e rettangoli; pagine da aggiungere, ruotare, spostare, unire ad altri PDF o estrarre"
                ],
                [
                    "",
                    "Moduli da compilare, con campi da aggiungere e modificare; file .pdf e .savpdf, anche dall’app desktop"
                ]
            ],
            "extra": "Cerchi nel testo, evidenzi, commenti e leggi di notte; poi modifichi il testo dentro la pagina, compili e crei moduli, aggiungi, giri e sposti pagine, metti immagini e firme. Ogni PDF si salva da solo in SavDrive.",
            "works": [
                [
                    "savdrive",
                    "Un PDF di SavDrive si apre qui con un tocco, e modificato torna al suo posto.",
                    [
                        "Un PDF di SavDrive si apre qui con un tocco, e modificato torna al suo posto"
                    ]
                ],
                [
                    "savdocuments",
                    "Il PDF di un documento, da rileggere, firmare o unire ad altri.",
                    [
                        "Il PDF di un documento, da rileggere, firmare o unire ad altri",
                        "Converti in SavDocuments: il testo del PDF come documento da modificare"
                    ]
                ],
                [
                    "savnotes",
                    "Gli appunti su un PDF, scritti a mano in un quaderno.",
                    [
                        "Gli appunti su un PDF, scritti a mano in un quaderno"
                    ]
                ],
                [
                    "savdiagrams",
                    "Un diagramma di SavDiagrams dalla finestra «Inserisci media», come immagine.",
                    [
                        "Un diagramma di SavDiagrams dalla finestra «Inserisci media», come immagine"
                    ]
                ],
                [
                    "savwhiteboard",
                    "Converti in SavWhiteboard: le pagine affiancate su una lavagna, da commentare.",
                    [
                        "Converti in SavWhiteboard: le pagine affiancate su una lavagna, da commentare",
                        "E una lavagna entra nel PDF dalla finestra «Inserisci media», come immagine"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Converti in SavSpreadsheets (sperimentale): le tabelle come foglio di calcolo.",
                    [
                        "Converti in SavSpreadsheets (sperimentale): le tabelle come foglio di calcolo",
                        "E un grafico entra nel PDF dalla finestra «Inserisci media», come immagine"
                    ]
                ],
                [
                    "savpresentations",
                    "Converti in SavPresentations: ogni pagina una slide, da presentare.",
                    [
                        "Converti in SavPresentations: ogni pagina una slide, da presentare"
                    ]
                ],
                [
                    "savbooks",
                    "Converti in SavBooks: il testo come libro, i titoli come capitoli.",
                    [
                        "Converti in SavBooks: il testo come libro, i titoli come capitoli"
                    ]
                ],
                [
                    "savconverter",
                    "Lo strumento «Converti con SavConverter» porta il PDF in Word, testo o immagini, o lo rende ricercabile.",
                    [
                        "Lo strumento «Converti con SavConverter»: Word, testo, immagini o PDF ricercabile"
                    ]
                ],
                [
                    "savcompresser",
                    "Un PDF ridotto in SavCompresser, con quattro livelli di qualità, si apre qui con un tocco.",
                    [
                        "Un PDF ridotto in SavCompresser si apre qui con un tocco"
                    ]
                ]
            ],
            "all": [],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "A PDF reader that becomes an editor when you need it: search the text, follow the outline, highlight and comment, read with the dark filter; then fix the text right in the page, fill in or make forms, add, turn, move and delete pages, put in pictures and signatures. Every PDF you open saves itself in SavDrive.",
            "feat": [
                [
                    "",
                    "Search, outline, thumbnails, bookmarks and favourites; night and full-screen reading"
                ],
                [
                    "",
                    "Highlights, comments and notes on the selected text, saved in the PDF"
                ],
                [
                    "",
                    "Editing: text in the page, pictures, signatures, drawings and rectangles; pages to add, turn, move, merge with other PDFs or extract"
                ],
                [
                    "",
                    "Forms to fill in, with fields to add and change; .pdf and .savpdf files, also from the desktop app"
                ]
            ],
            "extra": "Search the text, highlight, comment and read at night; then edit the text right in the page, fill in and make forms, add, turn and move pages, put in pictures and signatures. Every PDF saves itself in SavDrive.",
            "works": [
                [
                    "savdrive",
                    "A PDF of SavDrive opens here with one press, and once edited goes back to its place.",
                    [
                        "A PDF of SavDrive opens here with one press, and once edited goes back to its place"
                    ]
                ],
                [
                    "savdocuments",
                    "The PDF of a document, to read again, sign or merge with others.",
                    [
                        "The PDF of a document, to read again, sign or merge with others",
                        "Convert to SavDocuments: the text of the PDF as a document to edit"
                    ]
                ],
                [
                    "savnotes",
                    "Notes on a PDF, handwritten in a notebook.",
                    [
                        "Notes on a PDF, handwritten in a notebook"
                    ]
                ],
                [
                    "savdiagrams",
                    "A SavDiagrams diagram from the Insert media window, as a picture.",
                    [
                        "A SavDiagrams diagram from the Insert media window, as a picture"
                    ]
                ],
                [
                    "savwhiteboard",
                    "Convert to SavWhiteboard: the pages side by side on a board, to comment them.",
                    [
                        "Convert to SavWhiteboard: the pages side by side on a board, to comment them",
                        "And a board goes into the PDF from the Insert media window, as a picture"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Convert to SavSpreadsheets (experiment): the tables as a spreadsheet.",
                    [
                        "Convert to SavSpreadsheets (experiment): the tables as a spreadsheet",
                        "And a chart goes into the PDF from the Insert media window, as a picture"
                    ]
                ],
                [
                    "savpresentations",
                    "Convert to SavPresentations: each page a slide, to present it.",
                    [
                        "Convert to SavPresentations: each page a slide, to present it"
                    ]
                ],
                [
                    "savbooks",
                    "Convert to SavBooks: the text as a book, its titles as chapters.",
                    [
                        "Convert to SavBooks: the text as a book, its titles as chapters"
                    ]
                ],
                [
                    "savconverter",
                    "The «Convert with SavConverter» tool turns the PDF into Word, text or pictures, or makes it searchable.",
                    [
                        "The «Convert with SavConverter» tool: Word, text, pictures or a searchable PDF"
                    ]
                ],
                [
                    "savcompresser",
                    "A PDF made smaller in SavCompresser, at one of four quality levels, opens here with one press.",
                    [
                        "A PDF made smaller in SavCompresser opens here with one press"
                    ]
                ]
            ],
            "all": [],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savphotos": {
        "page": "https://www.savoffice.eu/apps/savphotos/",
        "url": "https://www.savoffice.eu/savphotos/",
        "privacy": "https://www.savoffice.eu/savphotos/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savphotos",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savphotos",
        "level": 3,
        "files": [
            "JPEG",
            "PNG",
            "HEIC",
            "MP4",
            "ZIP"
        ],
        "it": {
            "lead": "Le foto e i video di SavDrive in una galleria ordinata per giorno: il backup del telefono o del computer salta i doppioni e tiene la data di scatto, un visore a tutto schermo li mostra uno dopo l’altro, e gli album si condividono con un link. Riconosce i volti e le persone nel tuo browser, mostra i luoghi su una mappa, crea i ricordi e ha gli album del Vault, cifrati. Usa l’account e lo spazio di SavDrive.",
            "feat": [
                [
                    "Giorno per giorno",
                    "Le foto e i video in una galleria ordinata per data di scatto."
                ],
                [
                    "Il backup salta i doppioni",
                    "Carichi da telefono o computer senza ricaricare ciò che c’è già, e tiene la data."
                ],
                [
                    "Una cartella diventa un album",
                    "Anche intere cartelle, con copertina e link da condividere."
                ],
                [
                    "Visore a tutto schermo",
                    "Li mostra uno dopo l’altro; preferiti, video e ricerca."
                ],
                [
                    "Nello spazio di SavDrive",
                    "Stesso account e stesso spazio, senza registrarti di nuovo."
                ]
            ],
            "extra": "Il backup salta le foto che hai già e tiene la data di scatto; una cartella intera diventa un album con il suo nome.",
            "works": [
                [
                    "savdrive",
                    "Le foto sono file del drive, nella cartella SavPhotos: stesso account, stesso spazio; gli album del Vault stanno nel Vault del drive.",
                    [
                        "Le foto sono file del drive, nella cartella SavPhotos: stesso account, stesso spazio",
                        "Gli album del Vault stanno nel Vault del drive, cifrati nel browser"
                    ]
                ],
                [
                    "savcontacts",
                    "Ogni persona riconosciuta si collega a un contatto, e il nome resta lo stesso nelle due app.",
                    [
                        "Una persona riconosciuta si collega a un contatto: il nome resta lo stesso nelle due app",
                        "La foto di un contatto può essere uno dei suoi volti in SavPhotos",
                        "I ricordi festeggiano i compleanni dei contatti"
                    ]
                ],
                [
                    "savbooks",
                    "Le foto tra i capitoli dell’e-book.",
                    [
                        "Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome",
                        "Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG"
                    ]
                ],
                [
                    "savdocuments",
                    "Le foto nel documento.",
                    [
                        "Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome",
                        "Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG"
                    ]
                ],
                [
                    "savforms",
                    "Una foto nel modulo, accanto alle domande.",
                    [
                        "Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome",
                        "Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG"
                    ]
                ],
                [
                    "savnewsletters",
                    "Le foto nel testo della newsletter.",
                    [
                        "Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome",
                        "Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG"
                    ]
                ],
                [
                    "savnotes",
                    "Le foto nelle pagine dei quaderni.",
                    [
                        "Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome",
                        "Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG"
                    ]
                ],
                [
                    "savpdfs",
                    "Una foto dentro le pagine del PDF.",
                    [
                        "Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome",
                        "Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG"
                    ]
                ],
                [
                    "savpresentations",
                    "Le foto migliori nelle slide.",
                    [
                        "Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome",
                        "Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Una foto nel foglio, sopra le celle.",
                    [
                        "Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome",
                        "Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG"
                    ]
                ],
                [
                    "savwhiteboard",
                    "Le foto sulla lavagna, da spostare e annotare.",
                    [
                        "Nella finestra «Inserisci media», scheda SavPhotos: le tue foto, i preferiti e gli album, con la ricerca per nome",
                        "Entrano come copia: la foto resta in SavPhotos; HEIC e TIFF arrivano come JPEG"
                    ]
                ],
                [
                    "savconverter",
                    "Dal menu di una foto o di un video, «Converti con SavConverter»: in JPG, PNG, PDF o in una GIF animata.",
                    [
                        "«Converti con SavConverter» nel menu del visualizzatore: JPG, PNG, PDF, GIF animata…"
                    ]
                ],
                [
                    "savcompresser",
                    "Dal menu di una foto o di un video, o dalla barra di quelli scelti, «Comprimi con SavCompresser»: lo stesso scatto, più leggero.",
                    [
                        "«Comprimi con SavCompresser» nel menu del visualizzatore e nella barra delle foto scelte"
                    ]
                ]
            ],
            "all": [
                [
                    "Backup",
                    [
                        "Backup di foto e video dal telefono o dal computer",
                        "Salta i doppioni e tiene la data di scatto",
                        "Intere cartelle che diventano album"
                    ]
                ],
                [
                    "Galleria",
                    [
                        "Galleria per giorno",
                        "Preferiti, video e ricerca",
                        "Visore a tutto schermo, uno dopo l’altro"
                    ]
                ],
                [
                    "Album",
                    [
                        "Album con copertina",
                        "Link da condividere e download in ZIP"
                    ]
                ],
                [
                    "Account e spazio",
                    [
                        "Nello spazio di SavDrive, senza un altro account",
                        "Le foto sono file del drive, nella cartella SavPhotos"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "No",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "The photos and videos of SavDrive in a gallery sorted by day: the backup of a phone or a computer skips the duplicates and keeps the date they were taken, a full-screen viewer shows them one after another, and albums are shared with a link. It recognises faces and people in your browser, shows places on a map, makes memories and has Vault albums, encrypted. It uses the account and the space of SavDrive.",
            "feat": [
                [
                    "Day by day",
                    "Photos and videos in a gallery sorted by the date they were taken."
                ],
                [
                    "The backup skips duplicates",
                    "Upload from phone or computer without re-adding what’s there, keeping the date."
                ],
                [
                    "A folder becomes an album",
                    "Whole folders too, with a cover and a link to share."
                ],
                [
                    "Full-screen viewer",
                    "Shows them one after another; favourites, videos and search."
                ],
                [
                    "In SavDrive’s space",
                    "Same account and same space, with no new sign-up."
                ]
            ],
            "extra": "The backup skips the photos you already have and keeps the date they were taken; a whole folder becomes an album with its name.",
            "works": [
                [
                    "savdrive",
                    "The photos are files of the drive, in the SavPhotos folder: same account, same space; Vault albums live in the Vault of the drive.",
                    [
                        "The photos are files of the drive, in the SavPhotos folder: same account, same space",
                        "Vault albums live in the Vault of the drive, encrypted in the browser"
                    ]
                ],
                [
                    "savcontacts",
                    "Each person recognised is linked to a contact, and the name stays the same in both apps.",
                    [
                        "A person recognised is linked to a contact: the name stays the same in both apps",
                        "The picture of a contact can be one of their faces in SavPhotos",
                        "Memories mark your contacts’ birthdays"
                    ]
                ],
                [
                    "savbooks",
                    "Photos between the chapters of the e-book.",
                    [
                        "In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name",
                        "They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG"
                    ]
                ],
                [
                    "savdocuments",
                    "Photos in the document.",
                    [
                        "In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name",
                        "They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG"
                    ]
                ],
                [
                    "savforms",
                    "A photo in the form, next to the questions.",
                    [
                        "In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name",
                        "They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG"
                    ]
                ],
                [
                    "savnewsletters",
                    "Photos in the text of the newsletter.",
                    [
                        "In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name",
                        "They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG"
                    ]
                ],
                [
                    "savnotes",
                    "Photos in the pages of the notebooks.",
                    [
                        "In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name",
                        "They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG"
                    ]
                ],
                [
                    "savpdfs",
                    "A photo inside the pages of the PDF.",
                    [
                        "In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name",
                        "They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG"
                    ]
                ],
                [
                    "savpresentations",
                    "The best photos in the slides.",
                    [
                        "In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name",
                        "They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG"
                    ]
                ],
                [
                    "savspreadsheets",
                    "A photo in the sheet, over the cells.",
                    [
                        "In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name",
                        "They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG"
                    ]
                ],
                [
                    "savwhiteboard",
                    "Photos on the whiteboard, to move and mark up.",
                    [
                        "In the Insert media window, SavPhotos tab: your photos, favourites and albums, with a search by name",
                        "They go in as a copy: the photo stays in SavPhotos; HEIC and TIFF arrive as JPEG"
                    ]
                ],
                [
                    "savconverter",
                    "From the menu of a photo or a video, «Convert with SavConverter»: into JPG, PNG, PDF or an animated GIF.",
                    [
                        "«Convert with SavConverter» in the menu of the viewer: JPG, PNG, PDF, animated GIF…"
                    ]
                ],
                [
                    "savcompresser",
                    "From the menu of a photo or a video, or the bar of the chosen ones, «Compress with SavCompresser»: the same shot, lighter.",
                    [
                        "«Compress with SavCompresser» in the menu of the viewer and in the bar of the chosen photos"
                    ]
                ]
            ],
            "all": [
                [
                    "Backup",
                    [
                        "Backup of photos and videos from the phone or the computer",
                        "Skips the duplicates and keeps the date they were taken",
                        "Whole folders that become albums"
                    ]
                ],
                [
                    "Gallery",
                    [
                        "Gallery by day",
                        "Favourites, videos and search",
                        "A full-screen viewer, one after another"
                    ]
                ],
                [
                    "Albums",
                    [
                        "Albums with a cover",
                        "A link to share and a ZIP download"
                    ]
                ],
                [
                    "Account and space",
                    [
                        "In the space of SavDrive, no other account",
                        "The photos are files of the drive, in the SavPhotos folder"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "No",
            "langs": "English, Italian"
        }
    },
    "savpodcasts": {
        "page": "https://www.savoffice.eu/apps/savpodcasts/",
        "url": "https://www.savoffice.eu/savpodcasts/",
        "privacy": "https://www.savoffice.eu/savpodcasts/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savpodcasts",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savpodcasts",
        "level": 3,
        "files": [
            "RSS",
            "OPML"
        ],
        "it": {
            "lead": "Un lettore di podcast libero: i podcast arrivano dai loro feed RSS pubblici, trovati in cataloghi aperti o aggiunti con l’indirizzo del feed, mai dalle grandi piattaforme. I nuovi episodi in un’unica lista, una coda nel tuo ordine, gli episodi preferiti e la cronologia; il punto di ascolto ti segue su ogni dispositivo. Ha lo stesso account delle altre app di SavOffice.",
            "feat": [
                [
                    "Dai loro feed",
                    "I podcast arrivano dai feed RSS pubblici, mai dalle grandi piattaforme."
                ],
                [
                    "Trova o aggiungi",
                    "Cerca nei cataloghi aperti, o aggiungi un podcast con l’indirizzo del feed."
                ],
                [
                    "Il punto d’ascolto ti segue",
                    "Riprendi su ogni dispositivo da dove eri rimasto."
                ],
                [
                    "Nuovi, coda, preferiti, cronologia",
                    "I nuovi episodi insieme, una coda nel tuo ordine, i preferiti e la storia."
                ],
                [
                    "Come ascolti tu",
                    "Velocità, salti avanti e indietro, timer; abbonamenti in OPML."
                ]
            ],
            "extra": "I podcast arrivano dai loro feed e dai cataloghi aperti, mai dalle grandi piattaforme; il punto di ascolto ti segue su ogni dispositivo.",
            "works": [
                [
                    "savreads",
                    "La stessa idea per gli articoli: i feed dei siti e quello che salvi da leggere dopo.",
                    [
                        "La stessa idea per gli articoli: i feed dei siti e quello che salvi da leggere dopo"
                    ]
                ]
            ],
            "all": [
                [
                    "Trovare",
                    [
                        "Ricerca nei cataloghi aperti",
                        "Un podcast aggiunto con il suo feed RSS",
                        "Mai dalle grandi piattaforme"
                    ]
                ],
                [
                    "Ascoltare",
                    [
                        "Nuovi episodi, coda, preferiti e cronologia",
                        "Il punto di ascolto si ritrova su ogni dispositivo"
                    ]
                ],
                [
                    "Controlli",
                    [
                        "Velocità, salti avanti e indietro",
                        "Timer per addormentarsi"
                    ]
                ],
                [
                    "Abbonamenti",
                    [
                        "Esporta e importa gli abbonamenti in OPML"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "No",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "A free podcast player: podcasts come from their public RSS feeds, found in open catalogues or added by the address of the feed, never from the big platforms. The new episodes in one list, a queue in your order, starred episodes and the history; where you stopped follows you on every device. It shares the account with the other apps of SavOffice.",
            "feat": [
                [
                    "From their own feeds",
                    "Podcasts come from public RSS feeds, never from the big platforms."
                ],
                [
                    "Find or add",
                    "Search open catalogues, or add a podcast by its feed address."
                ],
                [
                    "Where you stopped follows you",
                    "Pick up on every device from where you left off."
                ],
                [
                    "New, queue, favourites, history",
                    "The new episodes together, a queue in your order, favourites and the history."
                ],
                [
                    "The way you listen",
                    "Speed, skips back and forward, a timer; subscriptions in OPML."
                ]
            ],
            "extra": "Podcasts come from their own feeds and open catalogues, never from the big platforms; where you stopped follows you on every device.",
            "works": [
                [
                    "savreads",
                    "The same idea for articles: the feeds of sites and what you save to read later.",
                    [
                        "The same idea for articles: the feeds of sites and what you save to read later"
                    ]
                ]
            ],
            "all": [
                [
                    "Finding",
                    [
                        "Search in open catalogues",
                        "A podcast added by its RSS feed",
                        "Never from the big platforms"
                    ]
                ],
                [
                    "Listening",
                    [
                        "New episodes, queue, favourites and history",
                        "Where you stopped follows you on every device"
                    ]
                ],
                [
                    "Controls",
                    [
                        "Speed, skips back and forward",
                        "A sleep timer"
                    ]
                ],
                [
                    "Subscriptions",
                    [
                        "Export and import subscriptions in OPML"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "No",
            "langs": "English, Italian"
        }
    },
    "savpresentations": {
        "page": "https://www.savoffice.eu/apps/savpresentations/",
        "url": "https://www.savoffice.eu/savpresentations/",
        "privacy": "https://www.savoffice.eu/savpresentations/privacy.php",
        "status": "https://www.savoffice.eu/status/?lang=%s#savpresentations",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savpresentations",
        "level": 3,
        "files": [
            ".pptx",
            ".odp",
            "PDF"
        ],
        "it": {
            "lead": "Un’alternativa aperta a Google Slides e PowerPoint Online: si apre subito, ha temi già belli e si lavora in più persone sulla stessa slide. Le presentazioni restano private, con link o con chi scegli tu, e si scaricano in PDF, PowerPoint e OpenDocument.",
            "feat": [
                [
                    "Senza il peso",
                    "Si apre subito, con temi già belli: niente attesa."
                ],
                [
                    "Più persone sulla stessa slide",
                    "Modifiche in contemporanea, commenti e note personali."
                ],
                [
                    "Link usa e getta",
                    "Per chi deve solo guardare, senza dargli nient’altro."
                ],
                [
                    "Anche offline",
                    "Lavori anche senza connessione."
                ],
                [
                    "Dentro la slide",
                    "Grafici, tabelle, icone e ricerca di immagini e video liberi."
                ],
                [
                    "Esce ovunque",
                    "PDF, PowerPoint e OpenDocument."
                ]
            ],
            "extra": "Più persone sulla stessa slide nello stesso momento, link usa e getta per chi deve solo guardare, e funziona anche offline.",
            "works": [
                [
                    "savdocuments",
                    "Lo stesso modo di condividere e commentare; tabelle e grafici di SavSpreadsheets entrano in tutti e due.",
                    [
                        "Lo stesso modo di condividere e commentare; tabelle e grafici di SavSpreadsheets entrano in tutti e due",
                        "La stessa condivisione: persone, accesso generale e link usa e getta"
                    ]
                ],
                [
                    "savwhiteboard",
                    "L’idea abbozzata alla lavagna, poi messa in ordine nelle slide.",
                    [
                        "L’idea abbozzata alla lavagna, poi messa in ordine nelle slide",
                        "Una lavagna entra dalla finestra «Inserisci media»: resta collegata e si aggiorna"
                    ]
                ],
                [
                    "savdiagrams",
                    "Un diagramma di SavDiagrams sulla slide, dalla finestra «Inserisci media»: resta collegato e si ridisegna se lo cambi.",
                    [
                        "Un diagramma di SavDiagrams sulla slide, dalla finestra «Inserisci media»",
                        "Resta collegato e si ridisegna se lo cambi"
                    ]
                ],
                [
                    "savdrive",
                    "Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.",
                    [
                        "Le immagini del tuo drive, dalla finestra «Inserisci media»",
                        "Un file del drive si apre qui, e il tasto a forma di nuvola lo risalva"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Celle come tabella o un grafico di SavSpreadsheets, dalla finestra «Inserisci media», che si aggiornano dal foglio.",
                    [
                        "Celle come tabella o un grafico di SavSpreadsheets, dalla finestra «Inserisci media», che si aggiornano dal foglio"
                    ]
                ],
                [
                    "savpdfs",
                    "Il PDF esportato si apre in SavPdfs, da firmare, unire o modificare.",
                    [
                        "Il PDF esportato si apre in SavPdfs, da firmare, unire o modificare"
                    ]
                ],
                [
                    "savconverter",
                    "Le presentazioni .savpre e PowerPoint diventano PDF, OpenDocument o immagini delle slide in SavConverter.",
                    [
                        "Le presentazioni .savpre e PowerPoint diventano PDF, OpenDocument o immagini delle slide in SavConverter"
                    ]
                ],
                [
                    "savscores",
                    "Uno spartito in una slide, dalla finestra «Inserisci media»: resta collegato e si aggiorna.",
                    []
                ]
            ],
            "all": [
                [
                    "Le slide",
                    [
                        "Temi e modelli, dai più puliti ai più colorati",
                        "16:9, A4, A3 e altri formati",
                        "Grafici, tabelle e icone",
                        "Ricerca di immagini e video liberi"
                    ]
                ],
                [
                    "Insieme",
                    [
                        "Più persone sulla stessa slide nello stesso momento",
                        "Commenti e note personali"
                    ]
                ],
                [
                    "Condivisione",
                    [
                        "Permessi per ogni persona",
                        "Link usa e getta per chi deve solo guardare",
                        "Le presentazioni restano private"
                    ]
                ],
                [
                    "Offline ed esporta",
                    [
                        "Funziona anche senza connessione",
                        "PDF, PowerPoint e OpenDocument"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "An open alternative to Google Slides and PowerPoint Online: it opens at once, its themes already look good, and several people can work on the same slide. Presentations stay private, by link or with the people you choose, and download as PDF, PowerPoint and OpenDocument.",
            "feat": [
                [
                    "Without the weight",
                    "Opens at once, with themes that already look good: no waiting."
                ],
                [
                    "Several people on one slide",
                    "Live editing, comments and personal notes."
                ],
                [
                    "Single-use links",
                    "For those who only need to look, and nothing more."
                ],
                [
                    "Offline too",
                    "Work even without a connection."
                ],
                [
                    "Inside the slide",
                    "Charts, tables, icons and a search for free pictures and videos."
                ],
                [
                    "Exports anywhere",
                    "PDF, PowerPoint and OpenDocument."
                ]
            ],
            "extra": "Several people on the same slide at once, single-use links for those who only need to look, and it works offline too.",
            "works": [
                [
                    "savdocuments",
                    "The same way of sharing and commenting; SavSpreadsheets tables and charts go into both.",
                    [
                        "The same way of sharing and commenting; SavSpreadsheets tables and charts go into both",
                        "The same sharing: people, general access and single-use links"
                    ]
                ],
                [
                    "savwhiteboard",
                    "The idea sketched on the board, then put in order on the slides.",
                    [
                        "The idea sketched on the board, then put in order on the slides",
                        "A board goes in from the Insert media window: it stays linked and updates"
                    ]
                ],
                [
                    "savdiagrams",
                    "A SavDiagrams diagram on the slide, from the Insert media window: it stays linked and redraws if you change it.",
                    [
                        "A SavDiagrams diagram on the slide, from the Insert media window",
                        "It stays linked and redraws if you change it"
                    ]
                ],
                [
                    "savdrive",
                    "Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.",
                    [
                        "Pictures from your drive, from the Insert media window",
                        "A drive file opens here, and the cloud button saves it back"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Cells as a table or a SavSpreadsheets chart, from the Insert media window, refreshed from the sheet.",
                    [
                        "Cells as a table or a SavSpreadsheets chart, from the Insert media window, refreshed from the sheet"
                    ]
                ],
                [
                    "savpdfs",
                    "The exported PDF opens in SavPdfs, to sign, merge or edit.",
                    [
                        "The exported PDF opens in SavPdfs, to sign, merge or edit"
                    ]
                ],
                [
                    "savconverter",
                    ".savpre and PowerPoint presentations become PDF, OpenDocument or pictures of the slides in SavConverter.",
                    [
                        ".savpre and PowerPoint presentations become PDF, OpenDocument or pictures of the slides in SavConverter"
                    ]
                ],
                [
                    "savscores",
                    "A score on a slide, from the Insert media window: it stays linked and updates.",
                    []
                ]
            ],
            "all": [
                [
                    "The slides",
                    [
                        "Themes and templates, from plain to bold",
                        "16:9, A4, A3 and other formats",
                        "Charts, tables and icons",
                        "A search for free pictures and videos"
                    ]
                ],
                [
                    "Together",
                    [
                        "Several people on the same slide at once",
                        "Comments and personal notes"
                    ]
                ],
                [
                    "Sharing",
                    [
                        "Permissions for each person",
                        "Single-use links for those who only need to look",
                        "Presentations stay private"
                    ]
                ],
                [
                    "Offline and export",
                    [
                        "Works even without a connection",
                        "PDF, PowerPoint and OpenDocument"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savreads": {
        "page": "https://www.savoffice.eu/apps/savreads/",
        "url": "https://www.savoffice.eu/savreads/",
        "privacy": "https://www.savoffice.eu/savreads/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savreads",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savreads",
        "level": 3,
        "files": [
            ".savrea",
            "RSS",
            "OPML",
            "Pocket",
            "Instapaper"
        ],
        "it": {
            "lead": "Un’alternativa libera a Pocket e Instapaper, con un lettore di feed: salvi un articolo dal suo indirizzo, da un bookmarklet o dal menu Condividi del telefono, e lo leggi pulito, senza pubblicità né tracker, con il carattere, la dimensione e i colori che preferisci. Evidenziazioni con note, tag, preferiti, archivio e ricerca nel testo; il punto di lettura ti segue su ogni dispositivo, anche offline. La lista di Pocket (chiuso nel 2025) e di Instapaper entra con i suoi tag. Ha lo stesso account delle altre app di SavOffice.",
            "feat": [
                [
                    "Leggi pulito",
                    "Salvi un articolo e lo leggi senza pubblicità né tracker."
                ],
                [
                    "Come piace a te",
                    "Carattere, dimensione, interlinea, larghezza e pagina chiara, seppia o scura."
                ],
                [
                    "Salvi da ovunque",
                    "Da un link, da un bookmarklet o dal menu Condividi del telefono."
                ],
                [
                    "Evidenzia e ritrova",
                    "Evidenziazioni con note, tag, archivio, ricerca nel testo e lettura offline."
                ],
                [
                    "I feed accanto",
                    "RSS, Atom e JSON in cartelle, OPML, import da Pocket e Instapaper."
                ]
            ],
            "extra": "Salvi un articolo e lo leggi pulito, senza pubblicità né tracker, con le tue evidenziazioni; la lista di Pocket entra con i suoi tag, e accanto ci sono i tuoi feed.",
            "works": [
                [
                    "savpodcasts",
                    "La stessa idea, testo invece di audio: i feed, il punto in cui eri rimasto, lo stesso account.",
                    [
                        "La stessa idea, testo invece di audio: i feed, il punto in cui eri rimasto, lo stesso account"
                    ]
                ],
                [
                    "savnotes",
                    "Gli appunti su un articolo, con le sue evidenziazioni, in un quaderno.",
                    [
                        "Gli appunti su un articolo, con le sue evidenziazioni, in un quaderno"
                    ]
                ],
                [
                    "savtasks",
                    "Un articolo da leggere diventa un’attività.",
                    [
                        "Un articolo da leggere diventa un’attività"
                    ]
                ]
            ],
            "all": [
                [
                    "Salvare",
                    [
                        "Da un link, da un bookmarklet o dal menu Condividi del telefono",
                        "Letti puliti, senza pubblicità né tracker"
                    ]
                ],
                [
                    "Leggere",
                    [
                        "Carattere, dimensione, interlinea e larghezza",
                        "Pagina chiara, seppia o scura",
                        "Il punto di lettura su ogni dispositivo, anche offline"
                    ]
                ],
                [
                    "Organizzare",
                    [
                        "Evidenziazioni con note",
                        "Tag, preferiti, archivio e ricerca nel testo"
                    ]
                ],
                [
                    "Feed e import",
                    [
                        "Feed RSS, Atom e JSON in cartelle, OPML",
                        "Import da Pocket e Instapaper, con i tag",
                        "File .savrea"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "A free alternative to Pocket and Instapaper, with a feed reader: save an article from its address, a bookmarklet or the share menu of your phone, and read it clean, without ads or trackers, in the font, size and colours you like. Highlights with notes, tags, favourites, archive and search in the text; where you stopped follows you on every device, offline too. Your list from Pocket (closed in 2025) and Instapaper comes in with its tags. It shares the account with the other apps of SavOffice.",
            "feat": [
                [
                    "Read it clean",
                    "Save an article and read it without ads or trackers."
                ],
                [
                    "The way you like",
                    "Font, size, line spacing, width and a light, sepia or dark page."
                ],
                [
                    "Save from anywhere",
                    "From a link, a bookmarklet or your phone’s share menu."
                ],
                [
                    "Highlight and find",
                    "Highlights with notes, tags, archive, text search and offline reading."
                ],
                [
                    "Your feeds alongside",
                    "RSS, Atom and JSON feeds in folders, OPML, import from Pocket and Instapaper."
                ]
            ],
            "extra": "Save an article and read it clean, without ads or trackers, with your highlights; your Pocket list comes in with its tags, and your feeds sit next to it.",
            "works": [
                [
                    "savpodcasts",
                    "The same idea, text instead of audio: the feeds, where you stopped, the same account.",
                    [
                        "The same idea, text instead of audio: the feeds, where you stopped, the same account"
                    ]
                ],
                [
                    "savnotes",
                    "Notes on an article, with its highlights, in a notebook.",
                    [
                        "Notes on an article, with its highlights, in a notebook"
                    ]
                ],
                [
                    "savtasks",
                    "An article to read becomes a task.",
                    [
                        "An article to read becomes a task"
                    ]
                ]
            ],
            "all": [
                [
                    "Saving",
                    [
                        "From a link, a bookmarklet or your phone’s share menu",
                        "Read clean, without ads or trackers"
                    ]
                ],
                [
                    "Reading",
                    [
                        "Font, size, line spacing and width",
                        "A light, sepia or dark page",
                        "Where you stopped on every device, offline too"
                    ]
                ],
                [
                    "Organising",
                    [
                        "Highlights with notes",
                        "Tags, favourites, archive and search in the text"
                    ]
                ],
                [
                    "Feeds and import",
                    [
                        "RSS, Atom and JSON feeds in folders, OPML",
                        "Import from Pocket and Instapaper, with their tags",
                        ".savrea files"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savschedules": {
        "page": "https://www.savoffice.eu/apps/savschedules/",
        "url": "https://www.savoffice.eu/savschedules/",
        "privacy": "https://www.savoffice.eu/savschedules/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savschedules",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savschedules",
        "level": 3,
        "files": [
            ".savsch",
            ".ics",
            "CSV"
        ],
        "it": {
            "lead": "Sondaggi sulle date e prenotazioni di posti in una sola app. Chiedi a un gruppo quali giorni vanno bene, oppure offri orari che, una volta presi, nessun altro può prendere: colloqui, ricevimenti, turni. Chi risponde non ha bisogno di un account.",
            "feat": [
                [
                    "Trova la data",
                    "Sondaggi con sì, se serve e no, e la scelta della data finale."
                ],
                [
                    "Distribuisci i posti",
                    "Posti unici o per più persone, con un limite a testa; un posto preso è tolto agli altri."
                ],
                [
                    "Rispondere senza account",
                    "Chi risponde non deve registrarsi; oppure solo chi ha fatto l’accesso."
                ],
                [
                    "Nel tuo calendario",
                    "La data scelta e i posti prenotati finiscono in SavCalendar."
                ],
                [
                    "Chiaro e ordinato",
                    "Scadenza, risposte nascoste, codice QR, file .ics, CSV e .savsch."
                ]
            ],
            "extra": "Chi risponde non deve registrarsi; i posti presi non li può prendere nessun altro, e la data scelta finisce nel tuo calendario.",
            "works": [
                [
                    "savcalendar",
                    "La data scelta e i posti prenotati entrano nel calendario; dal calendario nasce un sondaggio.",
                    [
                        "La data scelta e i posti prenotati entrano nel calendario",
                        "Dal calendario nasce un sondaggio"
                    ]
                ],
                [
                    "savtasks",
                    "I sondaggi ancora da decidere compaiono tra le cose da fare.",
                    [
                        "I sondaggi ancora da decidere compaiono tra le cose da fare",
                        "Stesso account, un accesso solo"
                    ]
                ]
            ],
            "all": [
                [
                    "Sondaggi sulle date",
                    [
                        "Risposte con sì, se serve e no",
                        "La scelta della data finale"
                    ]
                ],
                [
                    "Posti",
                    [
                        "Posti unici o per più persone",
                        "Un limite di posti a testa",
                        "Un posto preso è tolto agli altri"
                    ]
                ],
                [
                    "Chi risponde",
                    [
                        "Senza account, oppure solo chi ha fatto l’accesso",
                        "Risposte nascoste"
                    ]
                ],
                [
                    "Scadenza ed esporta",
                    [
                        "Scadenza e codice QR",
                        "La data scelta e i posti prenotati in SavCalendar",
                        "File .ics, CSV e .savsch"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "No",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "Date polls and slot booking in one app. Ask a group which days suit them, or offer times that nobody else can take once they are booked: interviews, office hours, shifts. Whoever answers needs no account.",
            "feat": [
                [
                    "Find the date",
                    "Polls with yes, if need be and no, and the choice of the final date."
                ],
                [
                    "Hand out the slots",
                    "Unique slots or for several people, with a limit each; a taken slot is gone for the others."
                ],
                [
                    "Answer with no account",
                    "Whoever answers needs no account; or only signed-in people."
                ],
                [
                    "In your calendar",
                    "The chosen date and booked slots land in SavCalendar."
                ],
                [
                    "Clear and tidy",
                    "Deadline, hidden answers, QR code, .ics, CSV and .savsch files."
                ]
            ],
            "extra": "Whoever answers needs no account; a slot once taken cannot be taken by anyone else, and the chosen date lands in your calendar.",
            "works": [
                [
                    "savcalendar",
                    "The chosen date and booked slots go into the calendar; a poll can start from the calendar.",
                    [
                        "The chosen date and booked slots go into the calendar",
                        "A poll can start from the calendar"
                    ]
                ],
                [
                    "savtasks",
                    "Polls still to decide show among the things to do.",
                    [
                        "Polls still to decide show among the things to do",
                        "Same account, one sign-in"
                    ]
                ]
            ],
            "all": [
                [
                    "Date polls",
                    [
                        "Answers with yes, if need be and no",
                        "The choice of the final date"
                    ]
                ],
                [
                    "Slots",
                    [
                        "Unique slots or for several people",
                        "A limit of places per person",
                        "A taken slot is gone for the others"
                    ]
                ],
                [
                    "Who answers",
                    [
                        "With no account, or only signed-in people",
                        "Hidden answers"
                    ]
                ],
                [
                    "Deadline and export",
                    [
                        "Deadline and QR code",
                        "The chosen date and booked slots in SavCalendar",
                        ".ics, CSV and .savsch files"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "No",
            "langs": "English, Italian"
        }
    },
    "savscores": {
        "page": "https://www.savoffice.eu/apps/savscores/",
        "url": "https://www.savoffice.eu/savscores/",
        "privacy": "https://www.savoffice.eu/savscores/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savscores",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savscores",
        "level": 3,
        "files": [
            ".savsco",
            "MusicXML",
            "PDF",
            "MIDI",
            "PNG",
            "SVG"
        ],
        "it": {
            "lead": "Spartiti liberi e aperti per pianoforte, voce, coro, quartetto d’archi, banda o orchestra: un’alternativa a MuseScore, Flat e Noteflight che si apre nel browser. Note e pause, chiavi, tonalità e tempi, ritornelli e volte, testo della canzone sillaba per sillaba, sigle degli accordi, dinamiche e articolazioni; lo spartito suona con gli strumenti di ogni parte, e i nomi delle note sono in italiano (Do Re Mi), inglese (C D E) o in altre lingue. La prima pagina entra in SavDocuments, SavPresentations, SavBooks e SavNotebooks. Ha lo stesso account di tutte le app di SavOffice e ne fa parte.",
            "feat": [
                [
                    "Note dalla tastiera",
                    "Scegli la durata con un numero, scrivi la nota con la sua lettera: va all’ottava più vicina."
                ],
                [
                    "La senti mentre la scrivi",
                    "Ogni nota suona; lo spartito si riproduce con ritornelli, dinamiche e metronomo."
                ],
                [
                    "Testo e accordi",
                    "Le parole sotto la melodia, sillaba per sillaba e strofa per strofa; le sigle degli accordi sopra."
                ],
                [
                    "Do Re Mi o C D E",
                    "I nomi delle note in italiano, inglese, tedesco, francese o spagnolo, anche scritti sotto ogni nota."
                ],
                [
                    "MusicXML, PDF e MIDI",
                    "Apre e salva il formato di MuseScore, Finale e Sibelius; stampa, PDF, MIDI, PNG e SVG."
                ]
            ],
            "extra": "Scrivi le note con la tastiera e le senti subito; il testo della canzone va sotto la melodia, sillaba per sillaba, e i nomi delle note possono stare sotto ogni nota, in Do Re Mi o C D E. Apre e salva MusicXML, il formato di MuseScore, Finale e Sibelius.",
            "works": [
                [
                    "savdocuments",
                    "La prima pagina di uno spartito entra in un documento e resta collegata: cambi lo spartito qui, il documento si aggiorna.",
                    [
                        "La prima pagina dello spartito entra nel documento come immagine collegata",
                        "Cambi lo spartito qui, il documento si aggiorna"
                    ]
                ],
                [
                    "savpresentations",
                    "Lo stesso spartito in una slide, per la lezione o il concerto.",
                    [
                        "Lo spartito in una slide, dalla finestra «Inserisci media»"
                    ]
                ],
                [
                    "savdrive",
                    "Gli spartiti come file nel drive, accanto alle registrazioni e ai PDF.",
                    [
                        "Nuovi spartiti creati nel drive; i file MusicXML del drive si aprono qui"
                    ]
                ],
                [
                    "savconverter",
                    "Uno spartito diventa PDF, MIDI o immagini anche in SavConverter, insieme ad altri file.",
                    [
                        ".savsco e MusicXML diventano PDF, MIDI o immagini, anche insieme ad altri file"
                    ]
                ]
            ],
            "all": [
                [
                    "Scrivere",
                    [
                        "Note e pause dalla tastiera, con il mouse, con un dito o dalla tastiera del pianoforte sullo schermo",
                        "Punti, legature, terzine, accordi e due voci per pentagramma",
                        "Chiavi, armature, tempi, dinamiche, articolazioni, abbellimenti, ritornelli, volte e salti",
                        "Le battute si riempiono di pause e le note lunghe si legano nella battuta dopo"
                    ]
                ],
                [
                    "Testo e nomi",
                    [
                        "Testo della canzone sotto la melodia, con più strofe",
                        "Sigle degli accordi, che possono anche suonare",
                        "Nomi delle note in cinque lingue, anche sotto ogni nota"
                    ]
                ],
                [
                    "Strumenti e ascolto",
                    [
                        "Una quarantina di strumenti e dodici modelli: pianoforte, coro, quartetto, gruppo jazz, orchestra…",
                        "Riproduzione con velocità, metronomo e volume per strumento",
                        "Trasporto, anche solo di una parte"
                    ]
                ],
                [
                    "File",
                    [
                        "Apre e salva MusicXML (.musicxml, .mxl) e .savsco",
                        "PDF, MIDI, PNG e SVG; stampa su A4 o Letter",
                        "Si usa anche senza account"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "Free, open music notation for piano, voice, choir, string quartet, band or orchestra: an alternative to MuseScore, Flat and Noteflight that opens in the browser. Notes and rests, clefs, keys and time signatures, repeats and endings, song lyrics syllable by syllable, chord symbols, dynamics and articulations; the score plays with the instrument of each part, and the notes are named in English (C D E), Italian (Do Re Mi) or other languages. Its first page goes into SavDocuments, SavPresentations, SavBooks and SavNotebooks. It shares the account with every app of SavOffice and is part of it.",
            "feat": [
                [
                    "Notes from the keyboard",
                    "Choose the duration with a number, type the note with its letter: it goes to the nearest octave."
                ],
                [
                    "You hear it as you write it",
                    "Each note sounds; the score plays with repeats, dynamics and metronome."
                ],
                [
                    "Lyrics and chords",
                    "The words under the melody, syllable by syllable and verse by verse; the chord symbols above."
                ],
                [
                    "C D E or Do Re Mi",
                    "The names of the notes in English, Italian, German, French or Spanish, even written under each note."
                ],
                [
                    "MusicXML, PDF and MIDI",
                    "Opens and saves the format of MuseScore, Finale and Sibelius; print, PDF, MIDI, PNG and SVG."
                ]
            ],
            "extra": "Type the notes on the keyboard and hear them at once; the words of the song go under the melody, syllable by syllable, and the names of the notes can sit under each note, as C D E or Do Re Mi. Opens and saves MusicXML, the format of MuseScore, Finale and Sibelius.",
            "works": [
                [
                    "savdocuments",
                    "The first page of a score goes into a document and stays linked: change the score here and the document updates.",
                    [
                        "The first page of the score goes into the document as a linked picture",
                        "Change the score here and the document updates"
                    ]
                ],
                [
                    "savpresentations",
                    "The same score on a slide, for the lesson or the concert.",
                    [
                        "The score on a slide, from the Insert media window"
                    ]
                ],
                [
                    "savdrive",
                    "Scores as files in the drive, next to the recordings and the PDFs.",
                    [
                        "New scores created in the drive; MusicXML files of the drive open here"
                    ]
                ],
                [
                    "savconverter",
                    "A score becomes PDF, MIDI or pictures in SavConverter too, with other files.",
                    [
                        ".savsco and MusicXML become PDF, MIDI or pictures, also together with other files"
                    ]
                ]
            ],
            "all": [
                [
                    "Writing",
                    [
                        "Notes and rests from the keyboard, with the mouse, with a finger or from the piano keyboard on screen",
                        "Dots, ties, triplets, chords and two voices per staff",
                        "Clefs, key and time signatures, dynamics, articulations, ornaments, repeats, endings and jumps",
                        "Measures fill with rests and long notes tie into the next measure"
                    ]
                ],
                [
                    "Words and names",
                    [
                        "Lyrics under the melody, with several verses",
                        "Chord symbols, which can sound too",
                        "Note names in five languages, even under each note"
                    ]
                ],
                [
                    "Instruments and listening",
                    [
                        "About forty instruments and twelve templates: piano, choir, quartet, jazz band, orchestra…",
                        "Playback with speed, metronome and volume per instrument",
                        "Transposing, also of a part only"
                    ]
                ],
                [
                    "Files",
                    [
                        "Opens and saves MusicXML (.musicxml, .mxl) and .savsco",
                        "PDF, MIDI, PNG and SVG; prints on A4 or Letter",
                        "It can be used without an account too"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savsplits": {
        "page": "https://www.savoffice.eu/apps/savsplits/",
        "url": "https://www.savoffice.eu/savsplits/",
        "privacy": "https://www.savoffice.eu/savsplits/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savsplits",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savsplits",
        "level": 3,
        "files": [
            ".savspl",
            "CSV"
        ],
        "it": {
            "lead": "Viaggi, coinquilini, coppie, associazioni e condomini: scrivi chi ha pagato e per chi, SavSplits calcola i saldi e il minor numero di pagamenti per pareggiare. Gli altri entrano con un link, senza account. Ha lo stesso account delle altre app di SavOffice.",
            "feat": [
                [
                    "Senza far conti",
                    "Scrivi chi ha pagato e per chi; i saldi si pareggiano con il minor numero di pagamenti."
                ],
                [
                    "Entrano con un link",
                    "Gli altri aggiungono spese o guardano senza account."
                ],
                [
                    "In ogni modo",
                    "In parti uguali, per quote, percentuali, importi o millesimi di un condominio."
                ],
                [
                    "«Le mie spese»",
                    "La tua quota di ogni gruppo, con le spese personali e l’estratto conto della banca."
                ],
                [
                    "Ogni valuta",
                    "Cambi BCE, spese che si ripetono, file .savspl e CSV."
                ]
            ],
            "extra": "Chi ha il link entra senza account; i saldi si pareggiano con il minor numero di pagamenti, anche per i millesimi di un condominio. E in «Le mie spese» la tua quota di ogni gruppo, con le spese personali e l’estratto conto della banca.",
            "works": [
                [
                    "savcalendar",
                    "Lo stesso account del calendario: il viaggio è lì, le sue spese qui.",
                    [
                        "Lo stesso account del calendario: il viaggio è lì, le sue spese qui"
                    ]
                ]
            ],
            "all": [
                [
                    "Dividere",
                    [
                        "In parti uguali, per quote, per percentuali",
                        "Per importi o per millesimi di un condominio"
                    ]
                ],
                [
                    "Saldi",
                    [
                        "Saldi e il minor numero di pagamenti per pareggiare",
                        "Segnati come fatti con un tocco"
                    ]
                ],
                [
                    "Entrare",
                    [
                        "Un link per guardare o per aggiungere spese, senza account",
                        "Account facoltativo"
                    ]
                ],
                [
                    "Le mie spese e file",
                    [
                        "La tua quota di ogni gruppo, con le spese personali e l’estratto conto della banca",
                        "Ogni valuta con i cambi BCE, spese che si ripetono",
                        "File .savspl e CSV"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Facoltativo",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "Trips, flatmates, couples, clubs and condominiums: write who paid and for whom, SavSplits works out the balances and the fewest payments to settle up. The others join with a link, no account needed. It shares the account with the other apps of SavOffice.",
            "feat": [
                [
                    "Settled without fuss",
                    "Write who paid and for whom; balances settle with the fewest payments."
                ],
                [
                    "Join with a link",
                    "The others add expenses or look, with no account."
                ],
                [
                    "Every which way",
                    "Equally, by shares, percentages, amounts or a condominium’s thousandths."
                ],
                [
                    "“My spending”",
                    "Your share of every group, with personal expenses and your bank statement."
                ],
                [
                    "Any currency",
                    "ECB rates, repeated expenses, .savspl and CSV files."
                ]
            ],
            "extra": "Whoever has the link joins without an account; balances are settled with the fewest payments, even by the thousandths of a condominium. And in “My spending”, your share of every group, with your personal expenses and your bank statement.",
            "works": [
                [
                    "savcalendar",
                    "The same account as the calendar: the trip is there, its expenses here.",
                    [
                        "The same account as the calendar: the trip is there, its expenses here"
                    ]
                ]
            ],
            "all": [
                [
                    "Splitting",
                    [
                        "Equally, by shares, by percentages",
                        "By amounts or by a condominium’s thousandths"
                    ]
                ],
                [
                    "Balances",
                    [
                        "Balances and the fewest payments to settle up",
                        "Marked as done with one press"
                    ]
                ],
                [
                    "Joining",
                    [
                        "A link to look or to add expenses, no account",
                        "An account is optional"
                    ]
                ],
                [
                    "My spending and files",
                    [
                        "Your share of every group, with personal expenses and your bank statement",
                        "Any currency with ECB rates, repeated expenses",
                        ".savspl and CSV files"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Optional",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savspreadsheets": {
        "page": "https://www.savoffice.eu/apps/savspreadsheets/",
        "url": "https://www.savoffice.eu/savspreadsheets/",
        "privacy": "https://www.savoffice.eu/savspreadsheets/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savspreadsheets",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savspreadsheets",
        "level": 3,
        "files": [
            ".savspr",
            ".xlsx",
            ".xls",
            ".ods",
            "CSV",
            "PDF"
        ],
        "it": {
            "lead": "Un foglio di calcolo che si apre subito e calcola mentre scrivi: budget, elenchi, fatture, registri, piani. Con il tuo account lavori da qualsiasi dispositivo, anche senza connessione, da solo o con altre persone nello stesso momento. Apre e salva i file di Excel e di LibreOffice.",
            "feat": [
                [
                    "Calcola mentre scrivi",
                    "Si apre subito; più di 250 funzioni con suggerimenti mentre digiti."
                ],
                [
                    "Apre Excel e LibreOffice",
                    "I file .xlsx, .xls e .ods con le loro formule e il loro aspetto."
                ],
                [
                    "Vedi dov’è chi lavora con te",
                    "Le modifiche in contemporanea, con la cella su cui è ciascuno."
                ],
                [
                    "Dati in ordine",
                    "Righe e colonne bloccate, celle unite, filtri, ordinamento e riempimento a serie."
                ],
                [
                    "Numeri che si capiscono",
                    "Formati, formattazione condizionale, convalida con elenchi e caselle, grafici."
                ],
                [
                    "Condivisione per foglio",
                    "17 modelli, permessi per ogni foglio e celle protette."
                ]
            ],
            "extra": "Le formule si scrivono come in ogni foglio di calcolo, e i file di Excel e LibreOffice si aprono con le loro formule e il loro aspetto. Chi lavora con te vede su quale cella sei.",
            "works": [
                [
                    "savdocuments",
                    "I numeri qui, la relazione che li racconta in SavDocuments: lo stesso modo di condividere, commentare e tornare alle versioni.",
                    [
                        "I numeri qui, la relazione che li racconta in SavDocuments",
                        "Lo stesso modo di condividere, commentare e tornare alle versioni"
                    ]
                ],
                [
                    "savpresentations",
                    "I grafici dei tuoi dati, poi le slide che li presentano.",
                    [
                        "I grafici dei tuoi dati, poi le slide che li presentano",
                        "Le tabelle passano nella presentazione"
                    ]
                ],
                [
                    "savdrive",
                    "Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.",
                    [
                        "Le immagini del tuo drive, dalla finestra «Inserisci media»",
                        "Un file del drive si apre qui, e il tasto a forma di nuvola lo risalva"
                    ]
                ],
                [
                    "savdiagrams",
                    "Un diagramma di SavDiagrams dalla finestra «Inserisci media», che resta collegato.",
                    [
                        "Un diagramma di SavDiagrams dalla finestra «Inserisci media», che resta collegato"
                    ]
                ],
                [
                    "savwhiteboard",
                    "Una lavagna di SavWhiteboard dalla finestra «Inserisci media»: resta collegata e si aggiorna.",
                    [
                        "Una lavagna di SavWhiteboard dalla finestra «Inserisci media»: resta collegata e si aggiorna"
                    ]
                ],
                [
                    "savbooks",
                    "Celle come tabella o un grafico in un libro, che si aggiornano dal foglio.",
                    [
                        "Celle come tabella o un grafico in un libro, che si aggiornano dal foglio"
                    ]
                ],
                [
                    "savnotes",
                    "Un grafico entra in SavNotebooks come immagine, dalla finestra «Inserisci media».",
                    [
                        "Un grafico entra in SavNotebooks come immagine, dalla finestra «Inserisci media»"
                    ]
                ],
                [
                    "savforms",
                    "Un grafico entra in SavForms come immagine, dalla finestra «Inserisci media».",
                    [
                        "Un grafico entra in SavForms come immagine, dalla finestra «Inserisci media»"
                    ]
                ],
                [
                    "savnewsletters",
                    "Un grafico entra in SavNewsletters come immagine, dalla finestra «Inserisci media».",
                    [
                        "Un grafico entra in SavNewsletters come immagine, dalla finestra «Inserisci media»"
                    ]
                ],
                [
                    "savpdfs",
                    "Un grafico entra in SavPdfs come immagine, dalla finestra «Inserisci media».",
                    [
                        "Un grafico entra in SavPdfs come immagine, dalla finestra «Inserisci media»"
                    ]
                ],
                [
                    "savconverter",
                    "I fogli .savspr, Excel e CSV diventano JSON, ODS o altri formati in SavConverter, letti come qui.",
                    [
                        "I fogli .savspr, Excel e CSV diventano JSON, ODS o altri formati in SavConverter, letti come qui"
                    ]
                ]
            ],
            "all": [
                [
                    "Fogli e celle",
                    [
                        "Più fogli per cartella",
                        "Righe e colonne bloccate, celle unite",
                        "Filtri, ordinamento e riempimento a serie"
                    ]
                ],
                [
                    "Formule",
                    [
                        "Più di 250 funzioni, nell’inglese standard dei fogli di calcolo",
                        "Suggerimenti mentre scrivi"
                    ]
                ],
                [
                    "Numeri e grafici",
                    [
                        "Formati di numeri, valute e date",
                        "Formattazione condizionale",
                        "Convalida con elenchi e caselle",
                        "Grafici dei tuoi dati"
                    ]
                ],
                [
                    "Insieme e file",
                    [
                        "Modifiche in contemporanea, con la cella su cui è ciascuno",
                        "17 modelli, permessi per ogni foglio e celle protette",
                        ".xlsx, .xls, .ods, CSV, .savspr e PDF"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "A spreadsheet that opens at once and computes as you type: budgets, lists, invoices, registers, plans. With your account you work from any device, even without a connection, alone or with other people at the same time. It opens and saves Excel and LibreOffice files.",
            "feat": [
                [
                    "Computes as you type",
                    "Opens at once; more than 250 functions with hints as you type."
                ],
                [
                    "Opens Excel and LibreOffice",
                    ".xlsx, .xls and .ods files with their formulas and their look."
                ],
                [
                    "See where your co-workers are",
                    "Live editing, with the cell each person is on."
                ],
                [
                    "Data in order",
                    "Frozen rows and columns, merged cells, filters, sorting and series fill."
                ],
                [
                    "Numbers that read well",
                    "Formats, conditional formatting, validation with lists and checkboxes, charts."
                ],
                [
                    "Sharing per sheet",
                    "17 templates, rules for each sheet and protected cells."
                ]
            ],
            "extra": "Formulas are written as in every spreadsheet, and Excel and LibreOffice files open with their formulas and their look. Whoever works with you sees which cell you are on.",
            "works": [
                [
                    "savdocuments",
                    "The figures here, the report that tells them in SavDocuments: the same way of sharing, commenting and going back to versions.",
                    [
                        "The figures here, the report that tells them in SavDocuments",
                        "The same way of sharing, commenting and going back to versions"
                    ]
                ],
                [
                    "savpresentations",
                    "The charts of your data, then the slides that present them.",
                    [
                        "The charts of your data, then the slides that present them",
                        "The tables move into the presentation"
                    ]
                ],
                [
                    "savdrive",
                    "Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.",
                    [
                        "Pictures from your drive, from the Insert media window",
                        "A drive file opens here, and the cloud button saves it back"
                    ]
                ],
                [
                    "savdiagrams",
                    "A SavDiagrams diagram from the Insert media window, which stays linked.",
                    [
                        "A SavDiagrams diagram from the Insert media window, which stays linked"
                    ]
                ],
                [
                    "savwhiteboard",
                    "A SavWhiteboard board from the Insert media window: it stays linked and updates.",
                    [
                        "A SavWhiteboard board from the Insert media window: it stays linked and updates"
                    ]
                ],
                [
                    "savbooks",
                    "Cells as a table or a chart in a book, refreshed from the sheet.",
                    [
                        "Cells as a table or a chart in a book, refreshed from the sheet"
                    ]
                ],
                [
                    "savnotes",
                    "A chart goes into SavNotebooks as a picture, from the Insert media window.",
                    [
                        "A chart goes into SavNotebooks as a picture, from the Insert media window"
                    ]
                ],
                [
                    "savforms",
                    "A chart goes into SavForms as a picture, from the Insert media window.",
                    [
                        "A chart goes into SavForms as a picture, from the Insert media window"
                    ]
                ],
                [
                    "savnewsletters",
                    "A chart goes into SavNewsletters as a picture, from the Insert media window.",
                    [
                        "A chart goes into SavNewsletters as a picture, from the Insert media window"
                    ]
                ],
                [
                    "savpdfs",
                    "A chart goes into SavPdfs as a picture, from the Insert media window.",
                    [
                        "A chart goes into SavPdfs as a picture, from the Insert media window"
                    ]
                ],
                [
                    "savconverter",
                    ".savspr, Excel and CSV sheets become JSON, ODS or other formats in SavConverter, read as here.",
                    [
                        ".savspr, Excel and CSV sheets become JSON, ODS or other formats in SavConverter, read as here"
                    ]
                ]
            ],
            "all": [
                [
                    "Sheets and cells",
                    [
                        "Several sheets per workbook",
                        "Frozen rows and columns, merged cells",
                        "Filters, sorting and series fill"
                    ]
                ],
                [
                    "Formulas",
                    [
                        "More than 250 functions, in the standard English of spreadsheets",
                        "Hints as you type"
                    ]
                ],
                [
                    "Numbers and charts",
                    [
                        "Number, currency and date formats",
                        "Conditional formatting",
                        "Validation with lists and checkboxes",
                        "Charts of your data"
                    ]
                ],
                [
                    "Together and files",
                    [
                        "Live editing, with the cell each person is on",
                        "17 templates, rules for each sheet and protected cells",
                        ".xlsx, .xls, .ods, CSV, .savspr and PDF"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savtasks": {
        "page": "https://www.savoffice.eu/apps/savtasks/",
        "url": "https://www.savoffice.eu/savtasks/",
        "privacy": "https://www.savoffice.eu/savtasks/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savtasks",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savtasks",
        "level": 3,
        "files": [
            ".savtas",
            "CSV",
            "Markdown"
        ],
        "it": {
            "lead": "Attività, liste e bacheche kanban in un’unica app, con scadenze, promemoria e ripetizioni. Ha lo stesso account di SavSchedules e SavCalendar: le attività con scadenza compaiono nel calendario, un’attività può diventare un evento o un sondaggio, e i sondaggi da decidere arrivano qui.",
            "feat": [
                [
                    "Scrivi e capisce",
                    "«domani 15:00 !alta #lavoro» diventa scadenza, priorità ed etichetta."
                ],
                [
                    "Ogni lista è una bacheca",
                    "Colonne tue e schede da trascinare, anche col dito."
                ],
                [
                    "Tempo e ore da fatturare",
                    "Un timer su ogni attività, ore e importi per progetto o cliente."
                ],
                [
                    "Promemoria dove sei tu",
                    "Scadenze con orario, ripetizioni e avvisi via email e nel browser."
                ],
                [
                    "Dentro SavOffice",
                    "Le attività nel calendario; un’attività diventa evento o sondaggio."
                ]
            ],
            "extra": "Scrivi «domani 15:00 !alta #lavoro» e capisce da solo scadenza, priorità ed etichetta. Ogni lista diventa una bacheca, e con il timer tracci il tempo e le ore da fatturare.",
            "works": [
                [
                    "savcalendar",
                    "Le attività con scadenza compaiono nel calendario.",
                    [
                        "Le attività con scadenza compaiono nel calendario"
                    ]
                ],
                [
                    "savschedules",
                    "Un’attività può diventare un sondaggio; i sondaggi da decidere arrivano qui.",
                    [
                        "Un’attività può diventare un sondaggio; i sondaggi da decidere arrivano qui"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Il tempo tracciato, con ore e importi, si apre come foglio di calcolo.",
                    [
                        "Il tempo tracciato, con ore e importi, si apre come foglio di calcolo"
                    ]
                ],
                [
                    "savconverter",
                    "Una lista .savtas diventa CSV, Markdown o testo in SavConverter, e un elenco puntato una lista.",
                    [
                        "Una lista .savtas diventa CSV, Markdown o testo in SavConverter, e un elenco puntato una lista"
                    ]
                ]
            ],
            "all": [
                [
                    "Attività",
                    [
                        "Oggi, prossimi e speciali",
                        "Scadenze con orario, ripetizioni e priorità",
                        "Etichette e sottoattività"
                    ]
                ],
                [
                    "Bacheche",
                    [
                        "Ogni lista diventa una bacheca",
                        "Colonne tue e schede da trascinare, anche col dito"
                    ]
                ],
                [
                    "Aggiunta rapida e promemoria",
                    [
                        "Scrivi «domani 15:00 !alta #lavoro» e capisce da solo",
                        "Promemoria via email e nel browser"
                    ]
                ],
                [
                    "Tempo",
                    [
                        "Timer su ogni attività",
                        "Ore e importi per progetto o cliente",
                        "Report in CSV o in SavSpreadsheets"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "To-dos, lists and kanban boards in one app, with due days, reminders and repetitions. It shares the account with SavSchedules and SavCalendar: tasks with a due day show in the calendar, a task can become an event or a poll, and polls waiting for a decision come here.",
            "feat": [
                [
                    "Type and it understands",
                    "“tomorrow 3pm !high #work” becomes due time, priority and label."
                ],
                [
                    "Every list is a board",
                    "Columns of your own and cards to drag, with a finger too."
                ],
                [
                    "Time and billable hours",
                    "A timer on every task, hours and amounts by project or client."
                ],
                [
                    "Reminders where you are",
                    "Due times, repetitions and alerts by email and in the browser."
                ],
                [
                    "Inside SavOffice",
                    "Tasks in the calendar; a task becomes an event or a poll."
                ]
            ],
            "extra": "Type “tomorrow 3pm !high #work” and it understands the due time, priority and label. Any list becomes a board, and the timer tracks your time and billable hours.",
            "works": [
                [
                    "savcalendar",
                    "Tasks with a due day show in the calendar.",
                    [
                        "Tasks with a due day show in the calendar"
                    ]
                ],
                [
                    "savschedules",
                    "A task can become a poll; polls to decide arrive here.",
                    [
                        "A task can become a poll; polls to decide arrive here"
                    ]
                ],
                [
                    "savspreadsheets",
                    "The time tracked, with hours and amounts, opens as a spreadsheet.",
                    [
                        "The time tracked, with hours and amounts, opens as a spreadsheet"
                    ]
                ],
                [
                    "savconverter",
                    "A .savtas list becomes CSV, Markdown or text in SavConverter, and a bulleted list a list.",
                    [
                        "A .savtas list becomes CSV, Markdown or text in SavConverter, and a bulleted list a list"
                    ]
                ]
            ],
            "all": [
                [
                    "Tasks",
                    [
                        "Today, upcoming and starred",
                        "Due days with a time, repetitions and priorities",
                        "Labels and subtasks"
                    ]
                ],
                [
                    "Boards",
                    [
                        "Any list becomes a board",
                        "Columns of your own and cards to drag, with a finger too"
                    ]
                ],
                [
                    "Quick add and reminders",
                    [
                        "Type “tomorrow 3pm !high #work” and it understands",
                        "Reminders by email and in the browser"
                    ]
                ],
                [
                    "Time",
                    [
                        "A timer on every task",
                        "Hours and amounts by project or client",
                        "Reports as CSV or in SavSpreadsheets"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    },
    "savwhiteboard": {
        "page": "https://www.savoffice.eu/apps/savwhiteboard/",
        "url": "https://www.savoffice.eu/savwhiteboard/",
        "privacy": "https://www.savoffice.eu/savwhiteboard/privacy.html",
        "status": "https://www.savoffice.eu/status/?lang=%s#savwhiteboard",
        "source": "https://github.com/Sav22999/savoffice/tree/main/savwhiteboard",
        "level": 3,
        "files": [
            ".savwhi",
            "PNG",
            "SVG",
            "PDF"
        ],
        "it": {
            "lead": "Una lavagna libera che cresce in ogni direzione mentre lavori: scrivi a mano o digita, disegna, attacca foglietti e immagini. Sotto, una filigrana di puntini, quadretti o righe su qualsiasi colore, anche nera come una lavagna di scuola. Ha lo stesso account di SavSchedules e SavCalendar.",
            "feat": [
                [
                    "Senza bordi",
                    "Una lavagna che cresce in ogni direzione mentre lavori."
                ],
                [
                    "La penna sente la pressione",
                    "Penna, matita, evidenziatore, gomma e puntatore laser."
                ],
                [
                    "Il palmo non disegna",
                    "Con il pennino scrivi appoggiando la mano; due dita per spostare e ingrandire."
                ],
                [
                    "Tutto da spostare",
                    "Testo digitato, foglietti, forme, frecce e immagini da ridimensionare."
                ],
                [
                    "Lo sfondo che vuoi",
                    "Puntini, quadretti o righe su qualsiasi colore, anche nero come a scuola."
                ]
            ],
            "extra": "La penna sente la pressione e, con il pennino, il palmo non disegna: come scrivere su una lavagna vera, ma senza bordi.",
            "works": [
                [
                    "savnotes",
                    "Stessi strumenti di scrittura a mano, ma su fogli di quaderno.",
                    [
                        "Stessi strumenti di scrittura a mano, ma su fogli di quaderno",
                        "Una lavagna entra in SavNotebooks dalla finestra «Inserisci media», e resta collegata"
                    ]
                ],
                [
                    "savpresentations",
                    "Dallo schizzo alla slide.",
                    [
                        "Dallo schizzo alla slide",
                        "Una lavagna entra sulla slide dalla finestra «Inserisci media», e resta collegata"
                    ]
                ],
                [
                    "savdiagrams",
                    "Dallo schizzo al diagramma: il menu ⋮ trasforma la lavagna in un diagramma pulito.",
                    [
                        "Dal menu ⋮ la lavagna diventa un diagramma pulito",
                        "E un diagramma entra su una lavagna dalla finestra «Inserisci media», collegato"
                    ]
                ],
                [
                    "savdrive",
                    "Le immagini del tuo drive dalla finestra «Inserisci media»; un file del drive si apre qui e si risalva con un tocco.",
                    [
                        "Le immagini del tuo drive, dalla finestra «Inserisci media»",
                        "Un file del drive si apre qui, e il tasto a forma di nuvola lo risalva"
                    ]
                ],
                [
                    "savspreadsheets",
                    "Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media».",
                    [
                        "Un grafico di SavSpreadsheets come immagine, dalla finestra «Inserisci media»"
                    ]
                ],
                [
                    "savdocuments",
                    "Una lavagna entra in SavDocuments dalla finestra «Inserisci media», e resta collegata.",
                    [
                        "Una lavagna entra in SavDocuments dalla finestra «Inserisci media», e resta collegata"
                    ]
                ],
                [
                    "savbooks",
                    "Una lavagna entra in SavBooks dalla finestra «Inserisci media», e resta collegata.",
                    [
                        "Una lavagna entra in SavBooks dalla finestra «Inserisci media», e resta collegata"
                    ]
                ],
                [
                    "savforms",
                    "Una lavagna entra in SavForms dalla finestra «Inserisci media», come immagine.",
                    [
                        "Una lavagna entra in SavForms dalla finestra «Inserisci media», come immagine"
                    ]
                ],
                [
                    "savnewsletters",
                    "Una lavagna entra in SavNewsletters dalla finestra «Inserisci media», come immagine.",
                    [
                        "Una lavagna entra in SavNewsletters dalla finestra «Inserisci media», come immagine"
                    ]
                ],
                [
                    "savpdfs",
                    "Una lavagna entra in SavPdfs dalla finestra «Inserisci media», come immagine.",
                    [
                        "Una lavagna entra in SavPdfs dalla finestra «Inserisci media», come immagine"
                    ]
                ],
                [
                    "savconverter",
                    "Una lavagna .savwhi diventa PNG, SVG, PDF o un diagramma in SavConverter.",
                    [
                        "Una lavagna .savwhi diventa PNG, SVG, PDF o un diagramma in SavConverter"
                    ]
                ]
            ],
            "all": [
                [
                    "Scrivere e disegnare",
                    [
                        "Penna sensibile alla pressione",
                        "Matita, evidenziatore e gomma",
                        "Puntatore laser"
                    ]
                ],
                [
                    "Sulla lavagna",
                    [
                        "Testo digitato e foglietti",
                        "Forme, frecce e immagini da spostare e ridimensionare",
                        "Cresce in ogni direzione mentre lavori"
                    ]
                ],
                [
                    "Gesti",
                    [
                        "Due dita per spostare e ingrandire",
                        "Con il pennino il palmo non disegna"
                    ]
                ],
                [
                    "Sfondo e file",
                    [
                        "Puntini, quadretti o righe su qualsiasi colore, anche nero",
                        "File .savwhi, PNG, SVG e PDF"
                    ]
                ]
            ],
            "level": "Stabile",
            "level_t": "Fa quello che promette e cambia poco.",
            "account": "Serve per usarla",
            "offline": "Sì, dopo la prima visita",
            "langs": "Inglese, italiano"
        },
        "en": {
            "lead": "A free whiteboard that grows in every direction as you work: write by hand or type, draw, stick notes and pictures. Below, a watermark of dots, squares or lines on any colour, even black as a school blackboard. It shares the account with SavSchedules and SavCalendar.",
            "feat": [
                [
                    "Without edges",
                    "A board that grows in every direction as you work."
                ],
                [
                    "The pen feels the pressure",
                    "Pen, pencil, highlighter, eraser and laser pointer."
                ],
                [
                    "The palm doesn’t draw",
                    "With a stylus you rest your hand as you write; two fingers to move and zoom."
                ],
                [
                    "Everything movable",
                    "Typed text, sticky notes, shapes, arrows and pictures to resize."
                ],
                [
                    "The background you like",
                    "Dots, squares or lines on any colour, even black as at school."
                ]
            ],
            "extra": "The pen feels the pressure and, with a stylus, the palm does not draw: like writing on a real board, but without edges.",
            "works": [
                [
                    "savnotes",
                    "The same handwriting tools, but on notebook sheets.",
                    [
                        "The same handwriting tools, but on notebook sheets",
                        "A board goes into SavNotebooks from the Insert media window, and stays linked"
                    ]
                ],
                [
                    "savpresentations",
                    "From the sketch to the slide.",
                    [
                        "From the sketch to the slide",
                        "A board goes onto the slide from the Insert media window, and stays linked"
                    ]
                ],
                [
                    "savdiagrams",
                    "From the sketch to the diagram: the ⋮ menu turns the board into a clean diagram.",
                    [
                        "From the ⋮ menu the board becomes a clean diagram",
                        "And a diagram goes onto a board from the Insert media window, linked"
                    ]
                ],
                [
                    "savdrive",
                    "Pictures from your drive in the Insert media window; a drive file opens here and is saved back with one press.",
                    [
                        "Pictures from your drive, from the Insert media window",
                        "A drive file opens here, and the cloud button saves it back"
                    ]
                ],
                [
                    "savspreadsheets",
                    "A SavSpreadsheets chart as a picture, from the Insert media window.",
                    [
                        "A SavSpreadsheets chart as a picture, from the Insert media window"
                    ]
                ],
                [
                    "savdocuments",
                    "A board goes into SavDocuments from the Insert media window, and stays linked.",
                    [
                        "A board goes into SavDocuments from the Insert media window, and stays linked"
                    ]
                ],
                [
                    "savbooks",
                    "A board goes into SavBooks from the Insert media window, and stays linked.",
                    [
                        "A board goes into SavBooks from the Insert media window, and stays linked"
                    ]
                ],
                [
                    "savforms",
                    "A board goes into SavForms from the Insert media window, as a picture.",
                    [
                        "A board goes into SavForms from the Insert media window, as a picture"
                    ]
                ],
                [
                    "savnewsletters",
                    "A board goes into SavNewsletters from the Insert media window, as a picture.",
                    [
                        "A board goes into SavNewsletters from the Insert media window, as a picture"
                    ]
                ],
                [
                    "savpdfs",
                    "A board goes into SavPdfs from the Insert media window, as a picture.",
                    [
                        "A board goes into SavPdfs from the Insert media window, as a picture"
                    ]
                ],
                [
                    "savconverter",
                    "A .savwhi board becomes PNG, SVG, PDF or a diagram in SavConverter.",
                    [
                        "A .savwhi board becomes PNG, SVG, PDF or a diagram in SavConverter"
                    ]
                ]
            ],
            "all": [
                [
                    "Write and draw",
                    [
                        "Pressure-sensitive pen",
                        "Pencil, highlighter and eraser",
                        "Laser pointer"
                    ]
                ],
                [
                    "On the board",
                    [
                        "Typed text and sticky notes",
                        "Shapes, arrows and pictures to move and resize",
                        "Grows in every direction as you work"
                    ]
                ],
                [
                    "Gestures",
                    [
                        "Two fingers to move and zoom",
                        "With a stylus the palm does not draw"
                    ]
                ],
                [
                    "Background and files",
                    [
                        "Dots, squares or lines on any colour, even black",
                        ".savwhi, PNG, SVG and PDF files"
                    ]
                ]
            ],
            "level": "Stable",
            "level_t": "It does what it promises and changes little.",
            "account": "Needed to use it",
            "offline": "Yes, after the first visit",
            "langs": "English, Italian"
        }
    }
};
