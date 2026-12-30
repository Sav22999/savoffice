/*
 * SavOffice for Android — what is new, newest first, for Google Play and the GitHub releases (tools/android/play_upload.py
 * reads the first entry: the same notes for every app of the suite). Add an entry with every release.
 */
const RELEASES = [
  {
    version: '1.2.6',
    date: '2026-12-30',
    notes: {
      en: [
        'You stay signed in also when you close the app straight after signing in',
        'Signing in after signing out in another app of SavOffice is no longer undone: what you did last counts, in every app',
      ],
      it: [
        'Resti connesso anche se chiudi l’app subito dopo l’accesso',
        'Se esci in un’app di SavOffice e poi accedi in un’altra, l’accesso non viene più annullato: vale l’ultima cosa che hai fatto, in tutte le app',
      ],
    },
  },
  {
    version: '1.2.5',
    date: '2026-12-30',
    notes: {
      en: [
        'On phones and tablets the app has a new look: signing in fits on one screen and windows open from below',
        'The back gesture closes what is open, one step at a time',
        'After the first time the app opens also without a connection',
      ],
      it: [
        'Su telefoni e tablet l’app ha un aspetto nuovo: l’accesso sta in una schermata e le finestre si aprono dal basso',
        'Il gesto indietro chiude ciò che è aperto, un passo alla volta',
        'Dopo la prima volta l’app si apre anche senza connessione',
      ],
    },
  },
  {
    version: '1.2.4',
    date: '2026-12-28',
    notes: {
      en: [
        'After the first time the app opens also without a connection, instead of saying «No connection»',
        'If a part of the app does not arrive, it tries again by itself and then says so, with a button',
        'It opens with fewer requests to the network',
      ],
      it: [
        'Dopo la prima volta l’app si apre anche senza connessione, invece di dire «Nessuna connessione»',
        'Se una parte dell’app non arriva, riprova da sola e poi lo dice, con un pulsante',
        'Si apre con meno richieste alla rete',
      ],
    },
  },
  {
    version: '1.2.3',
    date: '2026-12-19',
    notes: {
      en: [
        'Files made in the apps are saved whatever their size, also videos of several GB converted with SavConverter',
        'If the device has no room for a file, the app says so',
        'Several files saved one after the other are asked about one at a time',
      ],
      it: [
        'I file creati nelle app si salvano qualunque sia la loro dimensione, anche i video di diversi GB convertiti con SavConverter',
        'Se sul dispositivo non c’è spazio per un file, l’app lo dice',
        'Più file salvati uno dopo l’altro vengono chiesti uno alla volta',
      ],
    },
  },
  {
    version: '1.2.2',
    date: '2026-12-18',
    notes: {
      en: [
        'New in the suite: SavDiary, a personal diary with mood, emotions, the body, the colour of the day and photos, encrypted end to end with the Vault; it opens with the fingerprint or the face too',
        'The SavOffice button lists SavDiary, and the sign-in is shared with it too',
        'SavDiary can add where you are to a page, only when you ask: Android asks for the position the first time',
      ],
      it: [
        'Nuova nella suite: SavDiary, un diario personale con umore, emozioni, il corpo, il colore del giorno e le foto, cifrato end to end con il Vault; si apre anche con l’impronta o il volto',
        'Il pulsante SavOffice elenca SavDiary, e l’accesso è condiviso anche con lei',
        'SavDiary può aggiungere a una pagina dove sei, solo quando lo chiedi: Android chiede la posizione la prima volta',
      ],
    },
  },
  {
    version: '1.2.1',
    date: '2026-12-16',
    notes: {
      en: [
        'The Vault opens with the fingerprint or the face instead of the PIN, in SavDrive, SavPhotos, SavMail and SavAuthenticator: set it up once in each app. The PIN keeps working',
      ],
      it: [
        'Il Vault si apre con l’impronta o il volto al posto del PIN, in SavDrive, SavPhotos, SavMail e SavAuthenticator: attivalo una volta in ogni app. Il PIN continua a valere',
      ],
    },
  },
  {
    version: '1.2.0',
    date: '2026-12-16',
    notes: {
      en: [
        'SavOffice has a home of its own: the apps now use www.savoffice.eu. Your account and your files are the same',
        'Because of the new address you may have to sign in once more',
      ],
      it: [
        'SavOffice ha una casa tutta sua: le app ora usano www.savoffice.eu. Il tuo account e i tuoi file sono gli stessi',
        'Per via del nuovo indirizzo può essere necessario accedere un’altra volta',
      ],
    },
  },
  {
    version: '1.1.3',
    date: '2026-12-14',
    notes: {
      en: [
        'New in the suite: SavAuthenticator, the two-step verification codes of any site, synced with your account and encrypted end to end with the SavDrive Vault',
        'SavAuthenticator scans QR codes with the camera: Android asks you the first time, and no other app of the suite uses it',
        'The SavOffice button lists SavAuthenticator, and the sign-in is shared with it too',
      ],
      it: [
        'Nuova nella suite: SavAuthenticator, i codici della verifica in due passaggi di qualsiasi sito, sincronizzati con il tuo account e cifrati end to end con il Vault di SavDrive',
        'SavAuthenticator legge i codici QR con la fotocamera: Android te lo chiede la prima volta, e nessun’altra app della suite la usa',
        'Il pulsante SavOffice elenca SavAuthenticator, e l’accesso è condiviso anche con lui',
      ],
    },
  },
  {
    version: '1.1.2',
    date: '2026-12-14',
    notes: {
      en: [
        'New in the suite: SavCompresser, to make PDFs, photos, videos, audio and documents smaller right on the device, at the quality you choose',
        'The SavOffice button lists SavCompresser, and the sign-in is shared with it too',
        '«Compress with SavCompresser» in SavDrive and SavPhotos',
      ],
      it: [
        'Nuova nella suite: SavCompresser, per ridurre PDF, foto, video, audio e documenti direttamente sul dispositivo, con la qualità che scegli',
        'Il pulsante SavOffice elenca SavCompresser, e l’accesso è condiviso anche con lui',
        '«Comprimi con SavCompresser» in SavDrive e SavPhotos',
      ],
    },
  },
  {
    version: '1.1.1',
    date: '2026-12-14',
    notes: {
      en: [
        'New in the suite: SavConverter, to convert documents, PDFs, pictures, videos and more right on the device',
        'The SavOffice button lists SavConverter, and the sign-in is shared with it too',
        '«Convert with SavConverter» in SavDrive, SavPhotos and SavPdfs',
      ],
      it: [
        'Nuova nella suite: SavConverter, per convertire documenti, PDF, immagini, video e altro direttamente sul dispositivo',
        'Il pulsante SavOffice elenca SavConverter, e l’accesso è condiviso anche con lui',
        '«Converti con SavConverter» in SavDrive, SavPhotos e SavPdfs',
      ],
    },
  },
  {
    version: '1.1.0',
    date: '2026-12-13',
    notes: {
      en: [
        'Every app of SavOffice is on Android, on phones and tablets',
        'The apps talk to each other: a link to another installed app opens it, and the SavOffice button lists them',
        'Sign in once: the other apps of the suite are signed in too',
        'Open your files with the app: .sav formats, Word, Excel, PowerPoint, PDF, calendars and contacts',
        'Save, print (also as PDF) and share from every app; works offline',
      ],
      it: [
        'Tutte le app di SavOffice sono su Android, su telefono e tablet',
        'Le app si parlano: un link a un’altra app installata la apre, e il pulsante SavOffice le elenca',
        'Accedi una volta sola: anche le altre app della suite sono dentro',
        'Apri i tuoi file con l’app: formati .sav, Word, Excel, PowerPoint, PDF, calendari e contatti',
        'Salva, stampa (anche in PDF) e condividi da ogni app; funziona anche offline',
      ],
    },
  },
];
