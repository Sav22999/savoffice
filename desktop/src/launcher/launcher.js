/*
 * SavOffice for Mac — the window of the Toolbox: the apps to install, open, update and remove, and the settings.
 * Everything it does is asked to main.js through window.savoffice (preload.js); the state comes back at every change.
 * Controls are SavComponents (sav/sav.js, a copy of ../../../assets/sav/ made by tools/prepare.js).
 */

const api = window.savoffice;

/* ------------------------------------------------------------------ words */

const WORDS = {
  it: {
    search: 'Cerca un’app', all: 'Tutte le app', installed: 'Installate', updates: 'Aggiornamenti', settings: 'Impostazioni', places: 'Luoghi',
    all_h: 'Le app di SavOffice', all_p: 'Installa quelle che usi: si aprono in una finestra loro, funzionano anche senza connessione e, quando torna la rete, sincronizzano tutto.',
    inst_h: 'Installate su questo Mac', inst_p: 'Si aprono anche offline. Quello che fai senza connessione resta sul Mac e parte appena torna la rete.',
    upd_h: 'Aggiornamenti', upd_auto: 'L’aggiornamento automatico è attivo: le app chiuse si aggiornano da sole, quelle aperte aspettano che le chiudi, così non perdi il lavoro.',
    upd_manual: 'L’aggiornamento automatico è spento: premi Aggiorna quando vuoi. Si può accendere nelle impostazioni.',
    none_inst: 'Nessuna app installata', none_inst_t: 'Scegli le app da installare tra tutte quelle di SavOffice.', see_all: 'Vedi tutte le app',
    uptodate: 'Tutto aggiornato', uptodate_t: 'Le app installate hanno la versione più recente.', none_found: 'Nessuna app trovata',
    install: 'Installa', open: 'Apri', update: 'Aggiorna', update_all: 'Aggiorna tutte', more: 'Altro', remove: 'Rimuovi', reinstall: 'Reinstalla', browser: 'Apri nel browser',
    installing: 'Installazione…', downloading: 'Download dell’aggiornamento…', removing: 'Rimozione…',
    is_open: 'Aperta', version: 'Versione {v}', build: 'build {n}', latest: 'aggiornata', new_v: 'Nuova versione: {v}', new_any: 'C’è una versione nuova',
    on_close: 'Pronta: si aggiorna quando chiudi l’app', ready: 'Aggiornamento scaricato', err: 'Non è riuscito: {e}',
    off_edit: 'Offline: modifichi tutto', off_queue: 'Offline: le modifiche aspettano la rete', off_read: 'Offline: in sola lettura', off_online: 'Solo online',
    off_edit_t: 'Senza connessione crei e modifichi come sempre; le modifiche partono appena torna la rete.',
    off_queue_t: 'Senza connessione vedi tutto e fai modifiche, che partono appena torna la rete.',
    off_read_t: 'Senza connessione vedi quello che avevi già aperto; per le modifiche serve la rete.',
    off_online_t: 'La posta non viene mai salvata sui dispositivi: serve la connessione.',
    invite: 'Su invito',
    offline: 'Offline', offline_note: 'Sei senza connessione: le app installate funzionano lo stesso. Gli aggiornamenti e le installazioni aspettano la rete.',
    need_net: 'Serve la connessione per installare', need_acc: 'Accedi per scaricare e aprire le app', acc_need: 'Per scaricare e aprire le app serve l’accesso.',
    check: 'Controlla aggiornamenti', checking: 'Controllo…', last: 'Ultimo controllo: {t}', never: 'mai',
    space: 'Sul Mac', space_t: '{s} per {n} app', space_none: 'Ancora nessuna app installata', space_more: 'Le app installate funzionano anche senza connessione.',
    tray: 'Icona nella barra dei menu', tray_w: 'Icona nell’area di notifica', tray_t: 'Apre le app con un clic e mostra quando SavDrive, SavPhotos o SavPdfs stanno caricando file.',
    s_tray: 'Barra dei menu', s_tray_w: 'Area di notifica', s_tray_p: 'L’icona di SavOffice in alto e il pannello che si apre con un clic.',
    tlook: 'Colore dell’icona', tlook_t: 'A colori come il logo, oppure in un solo colore: automatico segue la barra chiara o scura.', tl_color: 'A colori', tl_auto: 'Un colore, automatico', tl_black: 'Nero', tl_white: 'Bianco',
    nodock: 'Nascondi dal Dock', nodock_t: 'Con l’icona nella barra dei menu, SavOffice non compare nel Dock né in ⌘Tab: lo apri dall’icona in alto.',
    tp_search: 'Ricerca', tp_search_t: 'Il campo per cercare un’app, sopra le app.', tp_apps: 'Le app', tp_apps_t: 'Le app installate, nell’ordine che hai scelto.',
    tp_cloud: 'Spazio di SavDrive, sempre', tp_cloud_t: 'Quanto spazio usi in SavDrive. Spento, compare solo quando sta per finire.',
    tp_uploads: 'Caricamenti in corso', tp_uploads_t: 'I file che SavDrive, SavPhotos e SavPdfs stanno caricando, con l’avanzamento.', tp_updates: 'Aggiornamenti pronti', tp_updates_t: 'Quante app hanno un aggiornamento: un clic apre Aggiornamenti.',
    cloud: 'Su SavDrive', cloud_t: '{u} di {q} usati', cloud_unl: '{u} usati', cloud_full: 'Spazio quasi esaurito', cloud_open: 'Gestisci lo spazio', by: 'Sviluppato da Saverio Morelli',
    give_h: 'SavOffice è open source, europeo e gratuito', give_t: 'Senza pubblicità e senza tracciamento, grazie a chi dona. Se ti è utile, anche un piccolo contributo aiuta.', give_yes: 'Dona', give_later: 'Non ora', give_done: 'Ho già donato',
    remove_q: 'Rimuovere {app}?', remove_t: 'Si toglie la copia di {app} installata su questo Mac ({s}). Quello che hai nel tuo account resta dov’è, come le copie per l’uso offline e le modifiche non ancora inviate: partono alla prossima apertura, anche dal browser.',
    open_q: '{app} è aperta', open_t: 'Per aggiornarla bisogna ricaricare la finestra, e quello che non è ancora salvato potrebbe andare perso. Puoi aggiornarla quando la chiudi.',
    when_close: 'Quando la chiudo', now: 'Aggiorna e ricarica', cancel: 'Annulla',
    done_install: '{app} è installata', done_update: '{app} è aggiornata', done_close: '{app} si aggiornerà quando la chiudi', done_remove: '{app} è stata rimossa',
    s_upd: 'Aggiornamenti', s_upd_p: 'Le app si aggiornano dal sito di SavOffice: niente da scaricare a mano.',
    auto: 'Aggiornamento automatico', auto_t: 'Le app chiuse si aggiornano da sole. Quelle aperte aspettano che tu le chiuda, così non perdi il lavoro.',
    every: 'Controlla ogni', every_t: 'E ogni volta che torna la connessione.', h1: 'ora', h6: '6 ore', h24: 'giorno', h168: 'settimana', check_now: 'Controlla ora',
    s_mac: 'Su questo Mac', icons: 'Icone in Applicazioni', icons_t: 'Ogni app installata ha la sua icona in Applicazioni › SavOffice: la trovi con Spotlight e in Launchpad, e puoi tenerla nel Dock.', show_finder: 'Mostra nel Finder',
    look: 'Stile', look_t: 'L’aspetto dei pulsanti, delle schede e dei menu, nel Toolbox e nelle app installate su questo Mac. Il sito non cambia.', st_soft: 'Soft', st_tilt: 'Tilt', st_glass: 'Glass',
    tabs: 'Più file in schede', tabs_t: 'Ogni file che apri va in una nuova scheda della finestra dell’app, così ne tieni aperti più insieme (due PDF, tre documenti…). ⌘T apre una nuova scheda. Spento: ogni app ha una finestra sola. Vale per le finestre che apri da ora.',
    tabs_look: 'Aspetto delle schede', tabs_look_t: 'La barra delle schede di SavOffice, nello stile scelto qui sopra, o quelle del Mac, come nel Finder e in Safari.', tabs_native: 'Del Mac', tabs_custom: 'SavOffice',
    separate: 'Ogni app è un’app a sé', separate_t: 'Ognuna con la sua icona nel Dock, in ⌘Tab e nella barra dei menu; le trovi anche in Applicazioni › SavOffice, con Spotlight e in Launchpad. Spento: le app si aprono come finestre di SavOffice.',
    lang: 'Lingua', lang_t: 'Del Toolbox. Le app usano la lingua scelta nel loro account, o quella del Mac.', lang_auto: 'Come il Mac',
    s_off: 'Offline e sincronizzazione', s_off_p: 'Cosa fa ogni app senza connessione. Quando la rete torna, tutto quello che hai fatto parte da solo.',
    off_l_edit: 'Si crea e si modifica tutto', off_l_queue: 'Le modifiche aspettano la rete', off_l_read: 'Si legge quello già aperto', off_l_online: 'Solo online',
    signin: 'Accedi', signup: 'Crea un account', signout: 'Esci', account: 'Account',
    sav_browser: 'Accedi con SavAccount', with_email: 'Accedi con email', sav_browser_t: 'Si apre il browser: lì funzionano anche le passkey e Touch ID. Poi torni qui da solo.',
    hand_wait: 'Continua nel browser', hand_wait_t: 'Accedi con SavAccount nella pagina che si è aperta: SavOffice si connette da solo quando hai finito.', hand_again: 'Riapri la pagina', hand_cancel: 'Annulla',
    hand_expired: 'La richiesta è scaduta: premi di nuovo «Accedi con SavAccount».', hand_failed: 'L’accesso non è riuscito: riprova.',
    acc_h: 'Un account per tutte le app', acc_p: 'Accedi una volta sola, con email e password o con SavAccount: sei dentro in tutte le app di SavOffice, anche in quelle che installerai dopo.',
    acc_in: 'Hai fatto l’accesso come {name}', acc_in_t: '{email} · lo stesso account in tutte le app di SavOffice.',
    acc_out: 'Non hai fatto l’accesso', acc_out_t: 'Un solo account per tutte le app: accedi qui, o in una qualsiasi app, e vale per tutte.',
    out_q: 'Uscire da SavOffice?', out_t: 'Esci da tutte le app di SavOffice su questo Mac. Le copie per l’uso senza connessione e le modifiche non ancora inviate vengono cancellate, come quando esci dal sito.',
    done_out: 'Sei uscito da tutte le app',
    order: 'Riordina', order_l: 'Ordine delle app', order_az: 'Ordine alfabetico', order_done: 'Fatto',
    order_t: 'Trascina le app nell’ordine che vuoi, o usa Spazio e le frecce. È lo stesso ordine nella griglia di tutte le app di SavOffice, anche sul web, e resta salvato nel tuo account; le app non installate qui restano al loro posto.',
    su_avail: 'È uscita SavOffice {v}', su_avail_t: 'L’aggiornamento automatico è spento: scaricala quando vuoi.', su_get: 'Scarica e aggiorna',
    su_down: 'Scarico SavOffice {v}…', su_ready: 'SavOffice {v} è pronta', su_ready_t: 'Si installa da sola quando chiudi SavOffice, oppure adesso: SavOffice e le app aperte si chiudono e si riaprono.', su_ready_manual: 'Premi Aggiorna e riavvia: SavOffice e le app aperte si chiudono e si riaprono.',
    hist_h: 'Ultimi aggiornamenti', hist_p: 'Cosa si è aggiornato su questo Mac, e quando.', hist_more: 'Mostra tutti ({n})', hist_less: 'Mostra meno', today: 'Oggi', yesterday: 'Ieri',
    details: 'Dettagli', d_feat: 'Cosa puoi fare', d_extra: 'In più', d_works: 'Funziona con', d_see: 'Vedi {app}', d_facts: 'In breve',
    d_status: 'Stato', d_account: 'Account', d_offline: 'Senza connessione', d_langs: 'Lingue', d_files: 'File', d_privacy: 'Privacy', d_privacy_l: 'Informativa dell’app',
    d_services: 'Servizi', d_services_l: 'Vedi lo stato', d_code: 'Codice', d_free: 'Gratis', d_all: 'Tutte le funzionalità', d_all_t: 'Tutto ciò che offre {app}, per gruppi.',
    d_site: 'Sul sito', d_site_t: 'La pagina di {app} su savoffice.eu, con le schermate su telefono, tablet e computer.', d_site_l: 'Apri la pagina', d_prev: 'Precedente', d_next: 'Successiva',
    su_news: 'Novità', su_news_n: '{n} novità', su_news_1: '1 novità', news_vers: 'in {r} versioni',
    su_now: 'Aggiorna e riavvia', su_err: 'L’aggiornamento di SavOffice non è riuscito: {e}', su_err_nw: 'SavOffice.app non si può sostituire (appartiene a un altro utente del Mac): scarica il DMG dal sito.',
    su_current: 'aggiornata', su_checking: 'controllo…', su_new: 'nuova versione {v}',
    s_about: 'Informazioni', about_v: 'SavOffice per Mac {v}', about_t: 'Le app sono quelle di savoffice.eu: lo stesso account, gli stessi documenti, sempre sincronizzati.', site: 'SavOffice sul web', source: 'Codice sorgente',
  },
  en: {
    search: 'Search an app', all: 'All apps', installed: 'Installed', updates: 'Updates', settings: 'Settings', places: 'Places',
    all_h: 'The apps of SavOffice', all_p: 'Install the ones you use: each opens in its own window, works without a connection too and syncs everything when the network is back.',
    inst_h: 'Installed on this Mac', inst_p: 'They open offline too. What you do without a connection stays on the Mac and goes out as soon as the network is back.',
    upd_h: 'Updates', upd_auto: 'Automatic updates are on: closed apps update by themselves, open ones wait until you close them, so you never lose work.',
    upd_manual: 'Automatic updates are off: press Update whenever you like. You can turn them on in the settings.',
    none_inst: 'No app installed', none_inst_t: 'Choose the apps to install among all the apps of SavOffice.', see_all: 'See all apps',
    uptodate: 'All up to date', uptodate_t: 'The installed apps have the latest version.', none_found: 'No app found',
    install: 'Install', open: 'Open', update: 'Update', update_all: 'Update all', more: 'More', remove: 'Remove', reinstall: 'Reinstall', browser: 'Open in the browser',
    installing: 'Installing…', downloading: 'Downloading the update…', removing: 'Removing…',
    is_open: 'Open', version: 'Version {v}', build: 'build {n}', latest: 'up to date', new_v: 'New version: {v}', new_any: 'A new version is out',
    on_close: 'Ready: it updates when you close the app', ready: 'Update downloaded', err: 'It did not work: {e}',
    off_edit: 'Offline: full editing', off_queue: 'Offline: changes wait for the network', off_read: 'Offline: read only', off_online: 'Online only',
    off_edit_t: 'Without a connection you create and edit as always; the changes go out as soon as the network is back.',
    off_queue_t: 'Without a connection you see everything and make changes, which go out as soon as the network is back.',
    off_read_t: 'Without a connection you see what you had already opened; changes need the network.',
    off_online_t: 'Mail is never written on devices: it needs the connection.',
    invite: 'By invitation',
    offline: 'Offline', offline_note: 'You are offline: the installed apps work all the same. Updates and installs wait for the network.',
    need_net: 'Installing needs the connection', need_acc: 'Sign in to download and open the apps', acc_need: 'Downloading and opening the apps needs an account.',
    check: 'Check for updates', checking: 'Checking…', last: 'Last check: {t}', never: 'never',
    space: 'On the Mac', space_t: '{s} for {n} apps', space_none: 'No app installed yet', space_more: 'Installed apps work without a connection too.',
    tray: 'Icon in the menu bar', tray_w: 'Icon in the system tray', tray_t: 'Opens the apps with a click and shows when SavDrive, SavPhotos or SavPdfs are uploading files.',
    s_tray: 'Menu bar', s_tray_w: 'System tray', s_tray_p: 'The SavOffice icon at the top and the panel that opens with a click.',
    tlook: 'Icon colour', tlook_t: 'In colour like the logo, or in one colour: automatic follows a light or dark bar.', tl_color: 'Colour', tl_auto: 'One colour, automatic', tl_black: 'Black', tl_white: 'White',
    nodock: 'Hide from the Dock', nodock_t: 'With the icon in the menu bar, SavOffice is not in the Dock or in ⌘Tab: open it from the icon at the top.',
    tp_search: 'Search', tp_search_t: 'The field to find an app, above the apps.', tp_apps: 'The apps', tp_apps_t: 'The installed apps, in the order you chose.',
    tp_cloud: 'SavDrive space, always', tp_cloud_t: 'How much space you use in SavDrive. Off, it shows only when it is running out.',
    tp_uploads: 'Uploads in progress', tp_uploads_t: 'The files SavDrive, SavPhotos and SavPdfs are uploading, with their progress.', tp_updates: 'Updates ready', tp_updates_t: 'How many apps have an update: a click opens Updates.',
    cloud: 'On SavDrive', cloud_t: '{u} of {q} used', cloud_unl: '{u} used', cloud_full: 'Almost out of space', cloud_open: 'Manage space', by: 'Developed by Saverio Morelli',
    give_h: 'SavOffice is open-source, EU-based and free', give_t: 'No ads and no tracking, thanks to those who donate. If it is useful to you, even a small contribution helps.', give_yes: 'Donate', give_later: 'Not now', give_done: 'I already donated',
    remove_q: 'Remove {app}?', remove_t: 'The copy of {app} installed on this Mac goes ({s}). What is in your account stays where it is, and so do the offline copies and the changes not sent yet: they go out the next time it opens, from the browser too.',
    open_q: '{app} is open', open_t: 'To update it the window has to reload, and what is not saved yet could be lost. You can update it when you close it.',
    when_close: 'When I close it', now: 'Update and reload', cancel: 'Cancel',
    done_install: '{app} is installed', done_update: '{app} is up to date', done_close: '{app} will update when you close it', done_remove: '{app} was removed',
    s_upd: 'Updates', s_upd_p: 'The apps update from the SavOffice site: nothing to download by hand.',
    auto: 'Automatic updates', auto_t: 'Closed apps update by themselves. Open ones wait until you close them, so you never lose work.',
    every: 'Check every', every_t: 'And every time the connection comes back.', h1: 'hour', h6: '6 hours', h24: 'day', h168: 'week', check_now: 'Check now',
    s_mac: 'On this Mac', icons: 'Icons in Applications', icons_t: 'Every installed app has its own icon in Applications › SavOffice: Spotlight and Launchpad find it, and you can keep it in the Dock.', show_finder: 'Show in Finder',
    look: 'Style', look_t: 'The look of the buttons, cards and menus, in the Toolbox and in the apps installed on this Mac. The site stays as it is.', st_soft: 'Soft', st_tilt: 'Tilt', st_glass: 'Glass',
    tabs: 'Several files in tabs', tabs_t: 'Every file you open goes into a new tab of the app’s window, so you can keep several open together (two PDFs, three documents…). ⌘T opens a new tab. Off: each app has a single window. It applies to the windows you open from now on.',
    tabs_look: 'Tabs look', tabs_look_t: 'The tab bar of SavOffice, in the style chosen above, or the ones of the Mac, as in Finder and Safari.', tabs_native: 'The Mac’s', tabs_custom: 'SavOffice',
    separate: 'Every app is an app of its own', separate_t: 'Each with its own icon in the Dock, in ⌘Tab and in the menu bar; you also find them in Applications › SavOffice, with Spotlight and in Launchpad. Off: the apps open as windows of SavOffice.',
    lang: 'Language', lang_t: 'Of the Toolbox. The apps use the language chosen in their account, or the one of the Mac.', lang_auto: 'As the Mac',
    s_off: 'Offline and sync', s_off_p: 'What each app does without a connection. When the network is back, everything you did goes out by itself.',
    off_l_edit: 'Create and edit everything', off_l_queue: 'Changes wait for the network', off_l_read: 'Read what was already open', off_l_online: 'Online only',
    signin: 'Sign in', signup: 'Create an account', signout: 'Sign out', account: 'Account',
    sav_browser: 'Sign in with SavAccount', with_email: 'Sign in with email', sav_browser_t: 'The browser opens: passkeys and Touch ID work there too. Then you come back here by yourself.',
    hand_wait: 'Go on in the browser', hand_wait_t: 'Sign in with SavAccount on the page that opened: SavOffice signs in by itself when you are done.', hand_again: 'Open the page again', hand_cancel: 'Cancel',
    hand_expired: 'The request expired: press “Sign in with SavAccount” again.', hand_failed: 'Signing in did not work: try again.',
    acc_h: 'One account for all the apps', acc_p: 'Sign in once, with email and password or with SavAccount: you are in every app of SavOffice, also the ones you install later.',
    acc_in: 'Signed in as {name}', acc_in_t: '{email} · the same account in every app of SavOffice.',
    acc_out: 'You are not signed in', acc_out_t: 'One account for all the apps: sign in here, or in any app, and it works for all of them.',
    out_q: 'Sign out of SavOffice?', out_t: 'You sign out of every app of SavOffice on this Mac. The copies for working without a connection and the changes not sent yet are deleted, as when you sign out on the site.',
    done_out: 'You signed out of every app',
    order: 'Reorder', order_l: 'Order of the apps', order_az: 'Alphabetical order', order_done: 'Done',
    order_t: 'Drag the apps into the order you like, or use Space and the arrows. It is the same order in the grid of every SavOffice app, on the web too, and it is kept with your account; the apps not installed here keep their places.',
    su_avail: 'SavOffice {v} is out', su_avail_t: 'Automatic updates are off: download it whenever you like.', su_get: 'Download and update',
    su_down: 'Downloading SavOffice {v}…', su_ready: 'SavOffice {v} is ready', su_ready_t: 'It installs by itself when you quit SavOffice, or now: SavOffice and the open apps close and open again.', su_ready_manual: 'Press Update and restart: SavOffice and the open apps close and open again.',
    hist_h: 'Recent updates', hist_p: 'What was updated on this Mac, and when.', hist_more: 'Show all ({n})', hist_less: 'Show less', today: 'Today', yesterday: 'Yesterday',
    details: 'Details', d_feat: 'What you can do', d_extra: 'The extra', d_works: 'Works with', d_see: 'See {app}', d_facts: 'In short',
    d_status: 'Status', d_account: 'Account', d_offline: 'Without a connection', d_langs: 'Languages', d_files: 'Files', d_privacy: 'Privacy', d_privacy_l: 'Privacy notice of the app',
    d_services: 'Services', d_services_l: 'See the status', d_code: 'Code', d_free: 'Free', d_all: 'Everything it does', d_all_t: 'All that {app} offers, by group.',
    d_site: 'On the site', d_site_t: 'The page of {app} on savoffice.eu, with its screenshots on a phone, a tablet and a computer.', d_site_l: 'Open the page', d_prev: 'Previous', d_next: 'Next',
    su_news: 'What’s new', su_news_n: '{n} changes', su_news_1: '1 change', news_vers: 'in {r} versions',
    su_now: 'Update and restart', su_err: 'Updating SavOffice did not work: {e}', su_err_nw: 'SavOffice.app cannot be replaced (it belongs to another user of this Mac): download the DMG from the site.',
    su_current: 'up to date', su_checking: 'checking…', su_new: 'new version {v}',
    s_about: 'About', about_v: 'SavOffice for Mac {v}', about_t: 'The apps are the ones of savoffice.eu: the same account, the same documents, always in sync.', site: 'SavOffice on the web', source: 'Source code',
  },
};
let S = null; // the last state from main.js
const L = () => (S?.lang === 'it' ? 'it' : 'en');
// the system: macOS, Windows or Linux (preload.js). The words about the Mac become the ones of the computer, and a few say
// where the apps are on that system
const OS = api.platform || 'darwin';
// the tabs on Windows and Linux: Ctrl+T, and always the tab bar of SavOffice
const TABS_T = {
  it: 'Ogni file che apri va in una nuova scheda della finestra dell’app, così ne tieni aperti più insieme (due PDF, tre documenti…). Ctrl+T apre una nuova scheda, Ctrl+Tab passa alla successiva. Spento: ogni app ha una finestra sola. Vale per le finestre che apri da ora.',
  en: 'Every file you open goes into a new tab of the app’s window, so you can keep several open together (two PDFs, three documents…). Ctrl+T opens a new tab, Ctrl+Tab goes to the next one. Off: each app has a single window. It applies to the windows you open from now on.',
};
const OS_WORDS = {
  win32: {
    it: { separate_t: 'Ognuna con la sua icona nella barra delle applicazioni e nel menu Start › SavOffice.', show_finder: 'Apri la cartella', su_get_manual: 'Scarica il pacchetto', tabs_t: TABS_T.it,
      nodock: 'Nascondi dalla barra delle applicazioni', nodock_t: 'Con l’icona nell’area di notifica, la finestra di SavOffice non compare nella barra delle applicazioni: la apri dall’icona.' },
    en: { separate_t: 'Each with its own icon in the taskbar and in Start › SavOffice.', show_finder: 'Open the folder', su_get_manual: 'Download the package', tabs_t: TABS_T.en,
      nodock: 'Hide from the taskbar', nodock_t: 'With the icon in the system tray, the SavOffice window is not in the taskbar: open it from the icon.' },
  },
  linux: {
    it: { separate_t: 'Ognuna con la sua icona nel dock e tra le applicazioni, e apre i suoi file («Apri con»).', show_finder: 'Apri la cartella', su_get_manual: 'Scarica il pacchetto', tabs_t: TABS_T.it,
      su_avail_t: 'Scarica il pacchetto e installalo come al solito: SavOffice e le app restano come sono.',
      nodock: 'Nascondi dalla barra delle applicazioni', nodock_t: 'Con l’icona nell’area di notifica, la finestra di SavOffice non compare nella barra delle applicazioni o nel dock: la apri dall’icona.' },
    en: { separate_t: 'Each with its own icon in the dock and among the applications, and it opens its files (“Open With”).', show_finder: 'Open the folder', su_get_manual: 'Download the package', tabs_t: TABS_T.en,
      su_avail_t: 'Download the package and install it as usual: SavOffice and the apps stay as they are.',
      nodock: 'Hide from the taskbar', nodock_t: 'With the icon in the system tray, the SavOffice window is not in the taskbar or the dock: open it from the icon.' },
  },
};
const forOS = (text) => (OS === 'darwin' ? text : String(text).replace(/questo Mac/g, 'questo computer').replace(/sul Mac/g, 'sul computer').replace(/Sul Mac/g, 'Sul computer')
  .replace(/this Mac/g, 'this computer').replace(/on the Mac/g, 'on the computer').replace(/On the Mac/g, 'On the computer'));
const t = (k, vars = {}) => forOS(OS_WORDS[OS]?.[L()]?.[k] ?? WORDS[L()][k] ?? k).replace(/\{(\w+)\}/g, (m, v) => vars[v] ?? m);
document.documentElement.classList.add('os-' + OS);

/* ------------------------------------------------------------------ helpers (as ../../../savdrive/assets/ui.js) */

function h(sel, ...kids) {
  const [tag, ...cls] = sel.split('.');
  const n = document.createElement(tag || 'div');
  if (cls.length) n.className = cls.join(' ');
  if (kids[0] && typeof kids[0] === 'object' && !(kids[0] instanceof Node) && !Array.isArray(kids[0])) {
    for (const [k, v] of Object.entries(kids.shift())) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else if (k === 'class') n.className += ' ' + v;
      else n.setAttribute(k, v === true ? '' : v);
    }
  }
  n.append(...kids.flat(5).filter((x) => x !== null && x !== undefined && x !== false));
  return n;
}
const put = (box, ...kids) => { box.replaceChildren(...kids.flat(5).filter((x) => x !== null && x !== undefined && x !== false)); return box; };
const icon = (name, attrs = {}) => h('sav-icon', { name, ...attrs });
// not among the icons built into SavComponents, and the Toolbox may not fetch the others (connect-src 'none'): Lucide, here
window.Sav?.registerIcon?.('pencil', '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>');
window.Sav?.registerIcon?.('arrow-down-a-z', '<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="M20 8h-5"/><path d="M15 10V6.5a2.5 2.5 0 0 1 5 0V10"/><path d="M15 14h5l-5 6h5"/>');
const toast = (msg, variant = 'primary') => window.Sav?.toast?.(msg, { variant, placement: 'bottom-end', duration: 3500 });
const fail = (e) => toast(t('err', { e: String(e?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '') }), 'danger');

function btn(label, o = {}) {
  const { onclick, variant = 'neutral', appearance = 'outline', size = 'sm', ...rest } = o;
  const b = h('sav-button', { variant, appearance, size, ...rest }, label);
  if (onclick) b.addEventListener('click', async (e) => { if (b.loading) return; const r = onclick(e, b); if (r?.then) { b.loading = true; try { await r; } catch (x) { fail(x); } finally { b.loading = false; } } });
  return b;
}
function iconBtn(name, label, onclick, o = {}) {
  const b = h('sav-button', { icon: name, label, appearance: 'ghost', variant: 'neutral', square: true, size: 'sm', ...o });
  if (onclick) b.addEventListener('click', () => { const r = onclick(b); if (r?.catch) r.catch(fail); });
  return h('sav-tooltip', { content: label, placement: 'bottom', delay: 350 }, b);
}
/** A menu of a button: items [icon, label, run, {danger}] | '-' */
function drop(trigger, items, label) {
  trigger.slot = 'trigger';
  const list = items.filter(Boolean);
  const d = h('sav-dropdown', { placement: 'bottom-end', label }, trigger);
  list.forEach((i, n) => d.append(i === '-' ? h('sav-divider') : h('sav-menu-item', { value: String(n), variant: i[3]?.danger ? 'danger' : null }, icon(i[0], { slot: 'prefix' }), i[1])));
  d.addEventListener('sav-select', (e) => { const i = list[+e.detail.value]; if (i?.[2]) setTimeout(() => { const r = i[2](); if (r?.catch) r.catch(fail); }, 20); });
  return d;
}
/** dialog({title, body, actions: [{label, primary, danger, run}]}) */
function dialog({ title, body, actions = [], onclose }) {
  const d = h('sav-dialog', { label: title, style: '--width:min(30rem, calc(100vw - 2rem))', 'sheet-on-mobile': true });
  d.append(...[body].flat().filter(Boolean));
  for (const a of actions) {
    const b = h('sav-button', { slot: 'footer', variant: a.danger ? 'danger' : a.primary ? 'primary' : 'neutral', appearance: a.primary || a.danger ? 'solid' : 'outline' }, a.label);
    b.addEventListener('click', async () => { if (b.loading) return; b.loading = true; try { if ((await a.run?.()) !== false) d.hide(); } catch (e) { fail(e); } finally { b.loading = false; } });
    d.append(b);
  }
  document.body.append(d);
  d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; d.remove(); onclose?.(); });
  customElements.whenDefined('sav-dialog').then(() => d.show());
  return d;
}
function select(label, options, value, onchange) {
  const s = h('sav-select', { 'aria-label': label, value: String(value), size: 'sm' }, options.map(([v, l]) => h('option', { value: String(v) }, l)));
  s.addEventListener('change', () => onchange(s.value));
  return s;
}
function toggle(label, checked, onchange) {
  const s = h('sav-switch', { checked: !!checked, 'aria-label': label });
  s.addEventListener('change', () => onchange(s.checked));
  return s;
}
function bytes(n) {
  const u = ['B', 'KB', 'MB', 'GB'];
  let i = 0, v = +n || 0;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${v.toLocaleString(L(), { maximumFractionDigits: v < 10 && i ? 1 : 0 })} ${u[i]}`;
}
function ago(ms) {
  if (!ms) return t('never');
  const rtf = new Intl.RelativeTimeFormat(L(), { numeric: 'auto' });
  const s = Math.round((ms - Date.now()) / 1000);
  for (const [u, n] of [['day', 86400], ['hour', 3600], ['minute', 60]]) if (Math.abs(s) >= n) return rtf.format(Math.round(s / n), u);
  return rtf.format(0, 'second');
}
const info = (slug) => S.catalog.find((a) => a.slug === slug);
const words = (a) => a[L()];
const ver = (v) => (v ? (v.version ? t('version', { v: v.version }) + (v.cache ? ` (${String(v.cache).split('-').pop()})` : '') : t('build', { n: String(v.cache || '').split('-').pop() || '?' })) : '');
const OFF_ICON = { edit: 'edit', queue: 'clock', read: 'eye', online: 'globe' };

/* ------------------------------------------------------------------ actions */

const act = {
  async install(slug) {
    await api.install(slug);
    toast(t('done_install', { app: info(slug).name }), 'success');
  },
  open: (slug) => api.open(slug),
  async update(slug) {
    const r = await api.update(slug);
    if (r?.open) {
      const name = info(slug).name;
      dialog({ title: t('open_q', { app: name }), body: h('p', t('open_t')),
        actions: [{ label: t('cancel') }, { label: t('now'), run: async () => { await api.update(slug, 'now'); toast(t('done_update', { app: name }), 'success'); } },
          { label: t('when_close'), primary: true, run: async () => { await api.update(slug, 'close'); toast(t('done_close', { app: name })); } }] });
      return;
    }
    toast(t('done_update', { app: info(slug).name }), 'success');
  },
  remove(slug) {
    const a = S.apps.find((x) => x.slug === slug);
    const name = info(slug).name;
    dialog({ title: t('remove_q', { app: name }), body: h('p', t('remove_t', { app: name, s: bytes(a.size) })),
      actions: [{ label: t('cancel') }, { label: t('remove'), danger: true, run: async () => { await api.remove(slug); toast(t('done_remove', { app: name })); } }] });
  },
  reinstall: (slug) => api.reinstall(slug),
  signinBrowser: () => api.signinBrowser(),
  signin: () => api.signin('signin'),
  signup: () => api.signin('signup'),
  signout() {
    dialog({ title: t('out_q'), body: h('p', t('out_t')),
      actions: [{ label: t('cancel') }, { label: t('signout'), danger: true, run: async () => { await api.signout(); toast(t('done_out')); } }] });
  },
  browser: (slug) => api.browser(slug),
};

/** The ways to sign in: SavAccount in the browser (passkeys work there), email in a window of the Toolbox, a new account. */
function signinButtons(o = {}) {
  return [
    btn(t('sav_browser'), { variant: 'primary', appearance: 'solid', icon: 'key', disabled: !S.online, title: t('sav_browser_t'), onclick: () => act.signinBrowser() }),
    btn(t('with_email'), { icon: 'mail', disabled: !S.online, onclick: () => act.signin() }),
    o.signup === false ? null : btn(t('signup'), { icon: 'user-plus', disabled: !S.online, onclick: () => act.signup() }),
  ];
}

/** " · up to date" / " · new version 1.3.0" after the version of SavOffice, when it is known. */
function selfStatus() {
  const u = S.selfUpdate;
  if (!u?.enabled) return '';
  const w = { current: t('su_current'), checking: t('su_checking'), available: t('su_new', { v: u.version }), downloading: t('su_new', { v: u.version }), ready: t('su_new', { v: u.version }) }[u.status];
  return w ? ' · ' + w : '';
}

/**
 * The notes of a release are the message of its commit: "SavOffice 1.3.10: the title", an empty line, then the points,
 * each starting with "- " and wrapped on indented lines. → { title, items }. Older notes, one paragraph with no points,
 * become one point for each sentence.
 */
function parseNotes(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n').filter((l) => !/^\s*(co-authored-by|signed-off-by):/i.test(l));
  while (lines.length && !lines[0].trim()) lines.shift();
  let title = '';
  const head = (lines[0] || '').trim();
  const prefixed = /^SavOffice\s+v?[\d.]+\s*[:–—-]\s*/i;
  if (head && !/^[-*•]\s/.test(head) && (prefixed.test(head) || lines.slice(1).some((l) => l.trim()))) {
    title = head.replace(prefixed, '');
    lines.shift();
  }
  const items = [];
  let open = false; // a point still going on the next line
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { open = false; continue; }
    const m = line.match(/^[-*•]\s+(.*)$/);
    if (m) { items.push(m[1]); open = true; } else if (open) items[items.length - 1] += ' ' + line;
    else { items.push(line); open = true; }
  }
  // one paragraph and nothing else (the notes of the first releases): its sentences
  if (!title && items.length === 1 && !/^[-*•]\s/.test(head)) {
    const parts = items[0].split(/(?<=[.!?])\s+(?=[A-ZÀ-ÝÈÉ«"“(])/).map((x) => x.trim()).filter(Boolean);
    if (parts.length > 1) return { title, items: parts };
  }
  return { title, items };
}

/** "What's new": closed until it is opened, the title of the release and its points as a list. */
function newsBox(text) {
  const { title, items } = parseNotes(text);
  if (!title && !items.length) return null;
  if (!items.length) return h('p.sunews-one', title);
  const count = items.length === 1 ? t('su_news_1') : t('su_news_n', { n: items.length });
  return h('sav-details.sunews', { appearance: 'plain' },
    h('span.sunews-sum', { slot: 'summary' }, h('span.sunews-l', t('su_news')), title ? h('span.sunews-t', title) : h('span.sunews-t', count)),
    h('ul.sunews-list', items.map((x) => h('li', x))));
}

/**
 * What's new in an app: the releases of its assets/version.js between the version installed and the new one (store.js,
 * changes.js), newest first, as "What's new" of SavOffice: closed until it is opened; with more releases, each under its
 * number and date.
 */
function changesBox(releases) {
  const k = L() === 'it' ? 1 : 0, loc = L() === 'it' ? 'it-IT' : 'en-GB';
  const rel = (releases || []).map((r) => ({ v: r.v, date: r.date, items: (r.items || []).map((x) => x[k] || x[0]).filter(Boolean) })).filter((r) => r.items.length);
  if (!rel.length) return null;
  const n = rel.reduce((s, r) => s + r.items.length, 0);
  const count = (n === 1 ? t('su_news_1') : t('su_news_n', { n })) + (rel.length > 1 ? ' ' + t('news_vers', { r: rel.length }) : '');
  const day = (d) => { const x = new Date(d + 'T12:00:00'); return isNaN(x) ? '' : x.toLocaleDateString(loc, { day: 'numeric', month: 'short', year: x.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
  const items = (list) => h('ul.sunews-list', list.map((x) => h('li', x)));
  return h('sav-details.sunews', { appearance: 'plain' },
    h('span.sunews-sum', { slot: 'summary' }, h('span.sunews-l', t('su_news')), h('span.sunews-t', count)),
    rel.length === 1 ? items(rel[0].items)
      : h('div.sunews-rels', rel.map((r) => h('div.sunews-rel', h('p.sunews-v', h('b', r.v), r.date && day(r.date) ? h('span', ' · ' + day(r.date)) : null), items(r.items)))));
}

/** The update of SavOffice in a note: its heading, what happens, what's new (closed), the button. */
function selfBox(variant, iconName, heading, text, notes, button) {
  return h('sav-alert.offnote.selfnote', { variant, icon: iconName },
    h('div.selfin', h('b.selfh', heading), text ? h('p.selft', text) : null, notes ? newsBox(notes) : null, button ? h('div.accbtns', button) : null));
}

/** SavOffice itself: a new version out, downloading, ready to install, or what went wrong (updater.js). */
function selfNote() {
  const u = S.selfUpdate;
  if (!u?.enabled) return null;
  const notes = u.notes ? (L() === 'it' ? u.notes.it : u.notes.en) || u.notes.it || '' : '';
  if (u.status === 'available' && (u.manual || !S.settings.autoUpdate)) {
    return selfBox('primary', 'download', t('su_avail', { v: u.version }), t('su_avail_t'), notes,
      btn(t(u.manual ? 'su_get_manual' : 'su_get'), { variant: 'primary', appearance: 'solid', icon: 'download', onclick: () => api.selfDownload() }));
  }
  if (u.status === 'downloading') {
    return h('sav-alert.offnote.selfnote', { variant: 'primary', icon: 'download' }, h('div.selfin', h('b.selfh', t('su_down', { v: u.version })),
      h('sav-progress-bar', { value: Math.round((u.progress || 0) * 100), max: 100, size: 'sm', 'aria-label': t('su_down', { v: u.version }) })));
  }
  if (u.status === 'ready') {
    return selfBox('success', 'check-circle', t('su_ready', { v: u.version }), t(S.settings.autoUpdate ? 'su_ready_t' : 'su_ready_manual'), notes,
      btn(t('su_now'), { variant: 'primary', appearance: 'solid', icon: 'refresh', onclick: () => api.selfInstall() }));
  }
  if (u.status === 'error' && u.error && !/^list|^download: 404/.test(u.error)) {
    return h('sav-alert.offnote', { variant: 'warning', icon: 'alert-circle' }, u.error === 'not_writable' ? t('su_err_nw') : t('su_err', { e: u.error }));
  }
  return null;
}

/** Signing in in the browser: waiting for it, or what went wrong. */
function handoffNote() {
  if (!S.handoff) return null;
  if (S.handoff === 'waiting') {
    return h('sav-alert.offnote', { variant: 'primary', icon: 'external' }, h('b', t('hand_wait')), h('p', t('hand_wait_t')),
      h('div.accbtns', btn(t('hand_again'), { icon: 'refresh', onclick: () => act.signinBrowser() }), btn(t('hand_cancel'), { appearance: 'ghost', onclick: () => api.signinBrowserCancel() })));
  }
  return h('sav-alert.offnote', { variant: 'danger', icon: 'alert-circle' }, t(S.handoff === 'expired' ? 'hand_expired' : 'hand_failed'));
}

/* ------------------------------------------------------------------ the screen */

const root = document.getElementById('root');
let view = 'all';
let query = '';
const cards = new Map(); // slug → { el, sig }
let ui = null; // the parts drawn once: { nav, bnav, main, quota, offb, checkBtn, newb }

/** What can be done with an app now, the same on its card and on its page: its state, the main buttons, the ⋮ menu. */
function controls(a, size = 'sm') {
  const state = [];
  if (a.busy) {
    state.push(h('sav-progress-bar', { value: Math.round((a.progress || 0) * 100), max: 100, size: 'sm', 'aria-label': t(a.busy) }), h('small.muted', `${t(a.busy)} ${Math.round((a.progress || 0) * 100)}%`));
  } else if (a.error) {
    state.push(h('small.err', t('err', { e: a.error })));
  } else if (a.installed && a.update) {
    const waiting = a.staged && a.open && (S.settings.autoUpdate || a.applyOnClose);
    const v = a.staged || a.remote;
    state.push(h('div.upd' + (waiting ? '.wait' : ''), icon(waiting ? 'clock' : 'arrow-up'), waiting ? t('on_close') : v?.version ? t('new_v', { v: v.version + (v.cache ? ` (${String(v.cache).split('-').pop()})` : '') }) : t('new_any')));
    // what the new version brings (as the notes of a new SavOffice)
    if (a.news?.length) state.push(changesBox(a.news));
  }
  const main = [];
  if (!a.installed) {
    main.push(btn(t('install'), { variant: 'primary', appearance: 'solid', size, icon: 'download', disabled: !S.online || !!a.busy || !S.account, title: !S.account ? t('need_acc') : S.online ? null : t('need_net'), onclick: () => act.install(a.slug) }));
  } else {
    main.push(btn(t('open'), { variant: 'primary', appearance: 'solid', size, disabled: !!a.busy || !S.account, title: S.account ? null : t('need_acc'), onclick: () => act.open(a.slug) }));
    if (a.update && !(a.staged && a.open && (S.settings.autoUpdate || a.applyOnClose))) main.push(btn(t('update'), { icon: 'refresh', size, disabled: !!a.busy || (!S.online && !a.staged) || !S.account, onclick: () => act.update(a.slug) }));
  }
  const menu = [
    ['external', t('browser'), () => act.browser(a.slug)],
    a.installed && S.online && ['refresh', t('reinstall'), () => act.reinstall(a.slug)],
    a.installed && '-',
    a.installed && ['trash', t('remove'), () => act.remove(a.slug), { danger: true }],
  ];
  return { state, main, menu };
}
const moreBtn = (items, size = 'sm') => drop(h('sav-button', { icon: 'more-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size }), items, t('more'));
const offBadge = (c) => h('sav-tooltip', { content: t('off_' + c.offline + '_t'), placement: 'top', delay: 300 },
  h('sav-badge', { appearance: 'soft', variant: c.offline === 'edit' ? 'success' : c.offline === 'online' ? 'neutral' : 'primary', pill: true }, icon(OFF_ICON[c.offline]), ' ', t('off_' + c.offline)));

function card(a) {
  const c = info(a.slug), w = words(c);
  const { state, main, menu } = controls(a);
  return h('sav-card.acard', { appearance: 'outlined', style: `--c:${c.color}` }, h('div.ain',
    // the icon and the name open the page of the app
    h('button.ahead.alink', { type: 'button', onclick: () => openApp(a.slug) }, h('img.aicon', { src: `icons/${c.slug}.svg`, alt: '' }), h('div.aname', h('b', c.name), h('small', w.short))),
    h('p.atag', w.tag),
    h('div.ameta', offBadge(c), c.invite ? h('sav-badge', { appearance: 'soft', variant: 'warning', pill: true }, t('invite')) : null,
      a.installed ? h('span.ver', ver(a.installed) + (a.update ? '' : ' · ' + t('latest'))) : null,
      a.open ? h('span', h('i.dot'), ' ', t('is_open')) : null),
    state.length ? h('div.astate', state) : null,
    h('div.aact', main, h('div.grow'), iconBtn('info', t('details'), () => openApp(a.slug)), moreBtn(menu))));
}

/* ------------------------------------------------------------------ the page of one app */

let detail = null; // the slug of the app whose page is open (view 'app')
let from = 'all'; // the place the page was opened from: where "back" goes, and the one lit in the side
let fromScroll = 0;

function openApp(slug) {
  if (view !== 'app') { from = view === 'settings' ? 'all' : view; fromScroll = window.scrollY; }
  detail = slug;
  go('app');
}
function closeApp() {
  const y = fromScroll;
  go(from);
  window.scrollTo(0, y);
}
const extLink = (label, url) => h('a.dlink', { href: '#', onclick: (e) => { e.preventDefault(); api.external(url); } }, label);
const backBar = () => h('div.dback', btn(t(from), { icon: 'arrow-left', appearance: 'ghost', variant: 'neutral', onclick: closeApp }));

/** What changes with the state (installing, updating, open): drawn again on its own, so the open sections stay open. */
function detailLive(a) {
  const { state, main, menu } = controls(a, 'md');
  return [
    h('div.dact', main, btn(t('browser'), { icon: 'external', size: 'md', onclick: () => act.browser(a.slug) }), a.installed ? moreBtn(menu.slice(1), 'md') : null),
    state.length ? h('div.dstate', state) : null,
    a.installed || a.open ? h('div.ameta', a.installed ? h('span.ver', ver(a.installed) + (a.update ? '' : ' · ' + t('latest'))) : null, a.open ? h('span', h('i.dot'), ' ', t('is_open')) : null) : null,
  ];
}

/**
 * The page of an app: the same as its page on the site (../../../site/app.php), from src/launcher/details.js, but the
 * screenshots, which stay on the site (the Toolbox loads nothing from outside): what it is, what it can do, the extra, the
 * apps it works with, the facts, every feature by group, and the previous and next app.
 */
function detailView(a, c) {
  const w = words(c), D = window.SAVOFFICE_DETAILS?.[c.slug], d = D?.[L()];
  const list = byOrder(S.apps), i = list.findIndex((x) => x.slug === c.slug);
  const prev = info(list[(i + list.length - 1) % list.length].slug), next = info(list[(i + 1) % list.length].slug);
  const appIcon = (x, size) => h('img', { src: `icons/${x.slug}.svg`, alt: '', width: size, height: size });
  const head = h('section.dhero',
    h('div.dname', h('img.aicon.big', { src: `icons/${c.slug}.svg`, alt: '' }), h('div', h('h1', c.name), h('small', w.tag))),
    h('p.dlead', d?.lead || w.more),
    h('div.dlive'),
    h('ul.dpills', d ? h('li', d.level) : null, h('li', t('d_free')), h('li', 'Open source'), h('li.dpoff', offBadge(c)),
      c.invite ? h('li.dpoff', h('sav-badge', { appearance: 'soft', variant: 'warning', pill: true }, t('invite'))) : null));
  if (!d) return h('div.det', { style: `--c:${c.color}` }, backBar(), head);

  const feats = h('section.dsec', h('h2', t('d_feat')),
    h('ul.dfeat' + (d.feat[0]?.[0] ? '.sig' : ''), d.feat.map(([ti, tx]) => h('li', ti ? h('b', ti) : null, h('span', tx)))),
    d.extra ? h('p.dedge', icon('sparkles'), h('span', h('b', t('d_extra')), h('span', d.extra))) : null);

  const known = d.works.filter(([o]) => info(o));
  const works = known.length ? h('section.dsec', h('h2', t('d_works')), h('sav-accordion.dworks', known.map(([o, text, fs]) => {
    const oc = info(o);
    return h('sav-details', { appearance: 'plain' }, h('span.dwic', { slot: 'prefix' }, appIcon(oc, 30)),
      h('span.dwsum', { slot: 'summary' }, h('b', oc.name), h('span', text)),
      fs.length ? h('ul.dlist', fs.map((f) => h('li', f))) : null,
      h('div.dwsee', btn(t('d_see', { app: oc.name }), { appearance: 'ghost', variant: 'primary', size: 'sm', 'icon-end': 'arrow-right', onclick: () => openApp(o) })));
  }))) : null;

  const fact = (label, ...value) => h('div', h('dt', label), h('dd', value));
  const facts = h('aside.dfacts', h('sav-card', { appearance: 'outlined' }, h('h2', t('d_facts')), h('dl',
    fact(t('d_status'), d.level, h('small', d.level_t)),
    fact(t('d_account'), d.account),
    fact(t('d_offline'), t('off_' + c.offline), h('small', t('off_' + c.offline + '_t'))),
    fact(t('d_langs'), d.langs),
    D.files.length ? fact(t('d_files'), h('div.dfmt', D.files.map((f) => h('sav-tag', { size: 'sm', variant: f.startsWith('.sav') ? 'primary' : null }, f)))) : null,
    fact(t('d_privacy'), extLink(t('d_privacy_l'), D.privacy)),
    fact(t('d_services'), extLink(t('d_services_l'), D.status.replace('%s', L()))),
    fact(t('d_code'), D.source ? extLink('Open source', D.source) : 'Open source'),
    fact(t('d_site'), extLink(t('d_site_l'), D.page + (L() === 'en' ? '?lang=en' : '')), h('small', t('d_site_t', { app: c.name }))))));

  const all = d.all.length ? h('section.dsec.dall', h('h2', t('d_all')), h('p.dsub', t('d_all_t', { app: c.name })),
    h('sav-accordion', d.all.map(([g, items]) => h('sav-details', h('span.dgsum', { slot: 'summary' }, g, h('span.dcount', String(items.length))), h('ul.dlist', items.map((x) => h('li', x))))))) : null;

  const pager = list.length > 1 ? h('nav.dpager', { 'aria-label': t('all') },
    h('button', { type: 'button', onclick: () => openApp(prev.slug) }, h('span', '← ' + t('d_prev')), h('b', appIcon(prev, 28), prev.name)),
    h('button.next', { type: 'button', onclick: () => openApp(next.slug) }, h('span', t('d_next') + ' →'), h('b', appIcon(next, 28), next.name))) : null;

  return h('div.det', { style: `--c:${c.color}` }, backBar(), head, h('div.dcols', h('div.dmain', feats, works), facts), all, pager);
}

function drawDetail() {
  const a = S.apps.find((x) => x.slug === detail), c = a && info(detail);
  if (!c) { go(from); return; }
  const key = 'app|' + detail + '|' + L();
  if (ui.main.dataset.view !== key) { put(ui.main, detailView(a, c)); ui.main.dataset.view = key; }
  const live = ui.main.querySelector('.dlive'), sig = JSON.stringify([a, S.online, !!S.account, S.settings.autoUpdate]);
  if (live.dataset.sig !== sig) { live.dataset.sig = sig; put(live, detailLive(a)); }
}

/** the apps in the order chosen by the account (alphabetical by default): the same as the grid of every app */
const byOrder = (list) => { const rank = new Map((S.order || []).map((s, i) => [s, i])); return [...list].sort((a, b) => (rank.get(a.slug) ?? 1e3) - (rank.get(b.slug) ?? 1e3)); };
let editing = false; // reordering the installed apps (the pencil of the Installed view)

/** Reordering: the installed apps as tiles moved like icons (sav-sortable); the new order goes to the account at every move. */
function orderView() {
  const inst = byOrder(S.apps.filter((a) => a.installed));
  const sort = h('sav-sortable.otiles', { direction: 'grid', 'aria-label': t('order_l') }, inst.map((a) => {
    const c = info(a.slug);
    return h('div.otile', { 'data-id': a.slug, 'aria-label': c.name, style: `--c:${c.color}` }, h('img.aicon', { src: `icons/${c.slug}.svg`, alt: '', draggable: 'false' }), h('b', c.name));
  }));
  sort.addEventListener('sav-sort', (e) => { api.order(e.detail.order).catch(fail); });
  return h('div.oedit', h('p.ohint', t('order_t')), sort, h('div.obar',
    btn(t('order_az'), { icon: 'arrow-down-a-z', appearance: 'ghost', onclick: () => api.order([]) }),
    btn(t('order_done'), { variant: 'primary', appearance: 'solid', onclick: () => { editing = false; drawMain(); } })));
}

function visible() {
  const q = query.trim().toLowerCase();
  return byOrder(S.apps).filter((a) => {
    if (view === 'installed' && !a.installed) return false;
    if (view === 'updates' && !(a.installed && a.update)) return false;
    if (!q) return true;
    const c = info(a.slug), w = words(c);
    return [c.name, w.short, w.tag, c.slug].join(' ').toLowerCase().includes(q);
  });
}

/* ------------------------------------------------------------------ Updates › Recent updates */

let histAll = false; // the whole history, not only the last ones
const HIST_SHORT = 6;

/** "today, 07:41" · "yesterday, 18:02" · "3 Dec, 10:15" (with the year when it is not this one) */
function when(ms) {
  const d = new Date(ms), now = new Date(), loc = L() === 'it' ? 'it-IT' : 'en-GB';
  const time = d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 864e5);
  if (diff === 0) return `${t('today')}, ${time}`;
  if (diff === 1) return `${t('yesterday')}, ${time}`;
  return `${d.toLocaleDateString(loc, { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' })}, ${time}`;
}

/** "1.4.0 → 1.5.0"; with the number of the build when only that changed. */
function fromTo(a, b) {
  const num = (v) => String(v?.cache || '').split('-').pop();
  const one = (v, withBuild) => (v?.version ? v.version + (withBuild && v.cache ? ` (${num(v)})` : '') : v?.cache ? t('build', { n: num(v) }) : '?');
  const same = a?.version && a.version === b?.version;
  return `${one(a, same)} → ${one(b, same)}`;
}

/** The last updates made on this Mac (store.js history.json): the apps and SavOffice itself, newest first. */
function historyBox() {
  const list = (S.history || []).filter((e) => e.slug === 'savoffice' || info(e.slug));
  if (!list.length) return null;
  const shown = histAll ? list : list.slice(0, HIST_SHORT);
  const rows = shown.map((e) => {
    const c = e.slug === 'savoffice' ? { slug: 'savoffice', name: 'SavOffice', color: '#6a3fe0' } : info(e.slug);
    const notes = e.notes ? (L() === 'it' ? e.notes.it : e.notes.en) || e.notes.it || '' : '';
    return h('li.hrow', { style: `--c:${c.color}` },
      h('img.hicon', { src: `icons/${c.slug}.svg`, alt: '' }),
      h('div.hmid', h('div.hline',
        e.slug === 'savoffice' ? h('b', c.name) : h('button.hname', { type: 'button', onclick: () => openApp(e.slug) }, c.name),
        h('span.hver', fromTo(e.from, e.to))), e.changes?.length ? changesBox(e.changes) : notes ? newsBox(notes) : null),
      h('time.hwhen', { datetime: new Date(e.at).toISOString(), title: new Date(e.at).toLocaleString(L() === 'it' ? 'it-IT' : 'en-GB') }, when(e.at)));
  });
  return h('section.hist', h('div.hhead', h('h2', t('hist_h')), h('p', t('hist_p'))),
    h('sav-card.hcard', { appearance: 'outlined' }, h('ul.hlist', rows)),
    list.length > HIST_SHORT ? h('div.hmore', btn(histAll ? t('hist_less') : t('hist_more', { n: list.length }), { appearance: 'ghost', icon: histAll ? 'chevron-up' : 'chevron-down', onclick: () => { histAll = !histAll; ui.main.dataset.view = ''; drawMain(); } })) : null);
}

/** the updates that can be made now: "Update all" (the open apps wait for their own Update, the busy ones are downloading) */
const readyToUpdate = () => S.apps.filter((a) => a.installed && a.update && !a.open && !a.busy);

function drawMain() {
  if (!ui) return;
  if (view === 'settings') { put(ui.main, settingsView()); return; }
  if (view === 'app') { drawDetail(); return; }
  const head = { all: [t('all_h'), t('all_p')], installed: [t('inst_h'), t('inst_p')], updates: [t('upd_h'), S.settings.autoUpdate ? t('upd_auto') : t('upd_manual')] }[view];
  const list = visible();
  if (editing && (view !== 'installed' || query || list.length < 2)) editing = false;
  let body;
  if (editing) {
    body = orderView();
  } else if (!list.length) {
    body = query ? h('sav-empty-state', { icon: 'search', heading: t('none_found') })
      : view === 'installed' ? h('sav-empty-state', { icon: 'download', heading: t('none_inst'), text: t('none_inst_t') }, btn(t('see_all'), { onclick: () => go('all') }))
        : h('sav-empty-state', { icon: 'check-circle', heading: t('uptodate'), text: t('uptodate_t') });
  } else {
    body = h('div.grid', list.map((a) => {
      const sig = JSON.stringify([a, S.online, S.lang, S.settings.autoUpdate]);
      let k = cards.get(a.slug);
      if (!k || k.sig !== sig) { k = { el: card(a), sig }; cards.set(a.slug, k); }
      return k.el;
    }));
  }
  const grid = ui.main.querySelector('.grid');
  // only the cards change while something downloads: the open menus of the others stay open
  const key = view + '|' + editing + '|' + query + '|' + readyToUpdate().length + '|' + S.online + '|' + !!S.account + '|' + S.accountKnown + '|' + S.handoff + '|' + JSON.stringify(S.selfUpdate || null) + '|' + (view === 'updates' ? JSON.stringify(S.history || []) + histAll : '');
  if (grid && body.classList?.contains('grid') && ui.main.dataset.view === key) put(grid, [...body.children]);
  else put(ui.main, h('div.dhead', h('div.dtitle', h('h1', head[0]), view === 'installed' && !editing && !query && list.length > 1 ? btn(t('order'), { icon: 'pencil', appearance: 'ghost', onclick: () => { editing = true; drawMain(); } }) : null,
    view === 'updates' && readyToUpdate().length ? btn(`${t('update_all')} (${readyToUpdate().length})`, { variant: 'primary', appearance: 'solid', icon: 'refresh', disabled: !S.account || (!S.online && !readyToUpdate().every((a) => a.staged)), onclick: () => api.updateAll() }) : null), h('p', head[1])), S.online ? null : h('sav-alert.offnote', { variant: 'warning', icon: 'cloud' }, t('offline_note')),
    selfNote(),
    !S.account && handoffNote(),
    !S.account && !S.handoff && (S.accountKnown || !S.online) ? h('sav-alert.offnote.accnote', { variant: 'primary', icon: 'user' }, h('b', t('acc_h')), h('p', t('acc_need') + ' ' + t('acc_p')),
      h('div.accbtns', signinButtons())) : null,
    body,
    view === 'updates' && !editing ? historyBox() : null);
  ui.main.dataset.view = key;
}

function settingsView() {
  const st = S.settings;
  const row = (label, help, ...control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), control.length ? h('div.orow-c', control) : null);
  const section = (title, text, ...rows) => h('div.osec', h('h2', title), text ? h('p', text) : null, h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', rows.filter(Boolean))));
  const set = (patch) => api.settings(patch).catch(fail);
  const byLevel = (lv) => S.catalog.filter((c) => c.offline === lv).map((c) => c.name).join(', ');
  return [
    h('div.dhead', h('h1', t('settings'))),
    section(t('account'), null, S.account
      ? h('div.orow', h('sav-avatar', { label: S.account.name, image: S.account.picture || null, style: '--sav-avatar-size:44px;flex:none' }), h('div.orow-t', h('b', t('acc_in', { name: S.account.name })), h('small', t('acc_in_t', { email: S.account.email }))), h('div.orow-c', btn(t('signout'), { icon: 'log-out', onclick: () => act.signout() })))
      : row(t('acc_out'), t('acc_out_t') + ' ' + t('sav_browser_t'), ...signinButtons())),
    section(t('s_upd'), t('s_upd_p'),
      row(t('auto'), t('auto_t'), toggle(t('auto'), st.autoUpdate, (v) => set({ autoUpdate: v }))),
      row(t('every'), t('every_t'), select(t('every'), [[1, t('h1')], [6, t('h6')], [24, t('h24')], [168, t('h168')]], st.checkHours, (v) => set({ checkHours: +v }))),
      row(S.checking ? t('checking') : t('last', { t: ago(S.lastCheck) }), null, btn(t('check_now'), { icon: 'refresh', disabled: !S.online || S.checking, onclick: () => api.check() }))),
    section(t('s_mac'), null,
      row(t('look'), t('look_t'), select(t('look'), [['soft', t('st_soft')], ['tilt', t('st_tilt')], ['glass', t('st_glass')]], st.style || 'soft', (v) => set({ style: v }))),
      row(t('tabs'), t('tabs_t'), toggle(t('tabs'), st.tabs !== false, (v) => set({ tabs: v }))),
      // on the Mac: the tab bar of SavOffice (the default) or the tabs of macOS; elsewhere always the former
      OS === 'darwin' && st.tabs !== false
        ? row(t('tabs_look'), t('tabs_look_t'), select(t('tabs_look'), [['custom', t('tabs_custom')], ['native', t('tabs_native')]], st.tabsLook === 'native' ? 'native' : 'custom', (v) => set({ tabsLook: v })))
        : null,
      S.separateSupported
        ? row(t('separate'), t('separate_t'), toggle(t('separate'), st.separate !== false, (v) => set({ separate: v })), S.apps.some((a) => a.installed) ? btn(t('show_finder'), { onclick: () => api.reveal() }) : null)
        : row(t('icons'), t('icons_t'), toggle(t('icons'), st.shortcuts, (v) => set({ shortcuts: v })), st.shortcuts && S.apps.some((a) => a.installed) ? btn(t('show_finder'), { onclick: () => api.reveal() }) : null),
      row(t('lang'), t('lang_t'), select(t('lang'), [['auto', t('lang_auto')], ['it', 'Italiano'], ['en', 'English']], st.lang, (v) => set({ lang: v })))),
    section(t(api.platform === 'darwin' ? 's_tray' : 's_tray_w'), t('s_tray_p'),
      row(t(api.platform === 'darwin' ? 'tray' : 'tray_w'), t('tray_t'), toggle(t('tray'), st.tray !== false, (v) => set({ tray: v }))),
      ...(st.tray !== false ? [
        row(t('nodock'), t('nodock_t'), toggle(t('nodock'), !!st.trayNoDock, (v) => set({ trayNoDock: v }))),
        row(t('tlook'), t('tlook_t'), select(t('tlook'), ['color', 'auto', 'black', 'white'].map((v) => [v, t('tl_' + v)]), st.trayLook || 'color', (v) => set({ trayLook: v }))),
        ...[['search', 'traySearch', true], ['apps', 'trayApps', true], ['cloud', 'trayCloud', false], ['uploads', 'trayUploads', true], ['updates', 'trayUpdates', true]]
          .map(([k, key, on]) => row(t('tp_' + k), t('tp_' + k + '_t'), toggle(t('tp_' + k), on ? st[key] !== false : !!st[key], (v) => set({ [key]: v })))),
      ] : [])),
    section(t('s_off'), t('s_off_p'),
      h('div.orow', h('div.orow-t', h('ul.olist', ['edit', 'queue', 'read', 'online'].map((lv) => h('li', h('b', t('off_l_' + lv)), ': ', byLevel(lv))))))),
    section(t('s_about'), null, h('div.orow.ocredit', credit(true)),
      // the mark and the name of SavOffice: its own files (savoffice.eu/logos/), light or dark, never the name typed
      h('div.orow.oabout', h('div.orow-t',
        h('div.olock', { role: 'img', 'aria-label': 'SavOffice' }, h('img.lg-light', { src: 'icons/savoffice-lockup.svg', alt: '' }), h('img.lg-dark', { src: 'icons/savoffice-lockup-dark.svg', alt: '' })),
        h('b', t('about_v', { v: S.version }) + selfStatus()), h('small', t('about_t'))),
      h('div.orow-c', S.selfUpdate?.status === 'ready' ? btn(t('su_now'), { variant: 'primary', appearance: 'solid', onclick: () => api.selfInstall() }) : null, btn(t('site'), { onclick: () => api.external('https://www.savoffice.eu/') }), btn(t('source'), { onclick: () => api.external('https://github.com/Sav22999/savoffice/tree/main/desktop') })))),
  ];
}

/** The parts that change with the state but are drawn once: counts, space, offline, the check button. */
function drawChrome() {
  const inst = S.apps.filter((a) => a.installed), upd = inst.filter((a) => a.update);
  const count = (v) => ({ all: S.apps.length, installed: inst.length, updates: upd.length }[v]);
  for (const v of ['all', 'installed', 'updates']) {
    const el = ui.nav.querySelector(`sav-menu-item[value="${v}"] .cnt`);
    if (el) { el.textContent = count(v) || ''; el.classList.toggle('hot', v === 'updates' && upd.length > 0); }
  }
  const ready = upd.filter((a) => !a.open && !a.busy);
  ui.newb.hidden = ready.length < 2 || view === 'updates'; // in Updates the button is beside the title
  ui.newb.textContent = `${t('update_all')} (${ready.length})`;
  const size = inst.reduce((s, a) => s + a.size, 0);
  put(ui.quota, h('div.qhead', icon('database'), h('b', t('space'))), h('span', inst.length ? t('space_t', { s: bytes(size), n: inst.length }) : t('space_none')), h('small', t('space_more')));
  // the space of the account in SavDrive (all the apps keep their files there)
  const c = S.cloud, full = c && !c.unlimited && c.quota > 0 && c.used / c.quota >= 0.95;
  ui.cloud.hidden = !c;
  if (c) put(ui.cloud, h('div.qhead', icon('cloud'), h('b', t('cloud'))), h('span', c.unlimited ? t('cloud_unl', { u: bytes(c.used) }) : t('cloud_t', { u: bytes(c.used), q: bytes(c.quota) })),
    c.unlimited ? null : h('sav-progress-bar', { value: Math.min(100, Math.round((c.used / (c.quota || 1)) * 100)), max: 100, size: 'sm', variant: full ? 'danger' : 'primary', 'aria-label': t('cloud') }),
    full ? h('small.err', t('cloud_full')) : null,
    h('a.qlink', { href: '#', onclick: (e) => { e.preventDefault(); const d = S.apps.find((a) => a.slug === 'savdrive'); if (d?.installed && S.account) act.open('savdrive'); else api.external('https://www.savoffice.eu/savdrive/#/settings'); } }, t('cloud_open')));
  // now and then, after some days of use: SavOffice lives on donations
  ui.give.hidden = !S.give;
  if (S.give && !ui.give.firstChild) put(ui.give, h('sav-card.give', { appearance: 'outlined' }, h('div.givein', h('b', icon('heart'), ' ', t('give_h')), h('small', t('give_t')),
    h('div.givebtns', btn(t('give_yes'), { variant: 'primary', appearance: 'solid', size: 'sm', icon: 'heart', onclick: () => api.give('donate') }),
      btn(t('give_later'), { appearance: 'ghost', variant: 'neutral', size: 'sm', onclick: () => api.give('later') }),
      btn(t('give_done'), { appearance: 'ghost', variant: 'neutral', size: 'sm', onclick: () => api.give('done') })))));
  if (!S.give) ui.give.replaceChildren();
  ui.offb.hidden = S.online;
  // who is signed in: the avatar with its menu, or Sign in
  const sig = JSON.stringify([S.account, S.online, S.lang]);
  if (ui.acct.dataset.sig !== sig) {
    ui.acct.dataset.sig = sig;
    put(ui.acct, S.account
      ? drop(h('sav-button.accb', { appearance: 'ghost', variant: 'neutral', size: 'sm', label: S.account.name },
        h('sav-avatar', { label: S.account.name, image: S.account.picture || null, style: '--sav-avatar-size:28px' })), [
        ['user', S.account.email, null], '-', ['settings', t('settings'), () => go('settings')], ['log-out', t('signout'), () => act.signout(), { danger: true }]], t('account'))
      : drop(h('sav-button', { variant: 'primary', appearance: 'solid', size: 'sm', icon: 'log-in', caret: true, disabled: !S.online || null }, t('signin')), [
        ['key', t('sav_browser'), () => act.signinBrowser()], ['mail', t('with_email'), () => act.signin()], '-', ['user-plus', t('signup'), () => act.signup()]], t('signin')));
  }
  ui.check.button.loading = !!S.checking;
  ui.check.button.disabled = !S.online;
  ui.check.setAttribute('content', S.checking ? t('checking') : `${t('check')} · ${t('last', { t: ago(S.lastCheck) })}`);
}

function go(v) {
  view = v;
  editing = false;
  location.hash = v === 'app' ? 'app/' + detail : v;
  const place = v === 'app' ? from : v; // on the page of an app, the place it was opened from stays lit
  ui.nav.querySelectorAll('sav-menu-item').forEach((i) => i.toggleAttribute('current', i.getAttribute('value') === place));
  ui.bnav.querySelectorAll('sav-bottom-nav-item').forEach((i) => i.toggleAttribute('current', i.getAttribute('value') === place));
  drawMain();
  drawChrome();
  window.scrollTo(0, 0);
}

/**
 * Who made SavOffice, at the bottom of the side (stacked) and in Settings › About (in a row), as saveriomorelli.com/logos/
 * asks where there is room for a logo: its ready files of "Developed by Saverio Morelli" (in the language of the Toolbox,
 * light or dark), unchanged, linked to saveriomorelli.com.
 */
const credit = (row = false) => {
  const ext = (url) => (e) => { e.preventDefault(); api.external(url); };
  const file = (dark) => `icons/saveriomorelli-credit${row ? '-row' : ''}-${L()}${dark ? '-dark' : ''}.svg`;
  return h(row ? 'div.credit.row' : 'div.credit',
    h('a.by', { href: '#', title: 'saveriomorelli.com', onclick: ext('https://www.saveriomorelli.com/') },
      h('img.lg-light', { src: file(false), alt: t('by') }), h('img.lg-dark', { src: file(true), alt: t('by') })));
};

function drawAll() {
  document.documentElement.lang = L();
  cards.clear();
  const places = [['all', 'grid', t('all')], ['installed', 'check-circle', t('installed')], ['updates', 'refresh', t('updates')], ['settings', 'settings', t('settings')]];
  const place = view === 'app' ? from : view;
  const nav = h('sav-menu', { label: t('places'), selectable: true }, places.map(([v, ic, l]) => h('sav-menu-item', { value: v, current: v === place }, icon(ic, { slot: 'prefix' }), l, v === 'settings' ? null : h('span.cnt', { slot: 'suffix' }))));
  nav.addEventListener('sav-select', (e) => go(e.detail.value));
  const bnav = h('sav-bottom-nav.bnav', { label: t('places'), fixed: true }, places.map(([v, ic, l]) => h('sav-bottom-nav-item', { icon: ic, label: l, value: v, current: v === place })));
  bnav.addEventListener('sav-select', (e) => go(e.detail.value));
  const search = h('sav-input.hsearch', { type: 'search', placeholder: t('search'), 'aria-label': t('search'), pill: true, clearable: true, size: 'sm', value: query }, icon('search', { slot: 'prefix' }));
  search.addEventListener('input', () => { query = search.value || ''; if (view === 'settings' || view === 'app') go(view === 'app' ? from : 'all'); else drawMain(); });
  const newb = btn(t('update_all'), { variant: 'primary', appearance: 'solid', size: 'md', class: 'newb', icon: 'refresh', onclick: () => api.updateAll() });
  const check = iconBtn('refresh', t('check'), () => api.check());
  const offb = h('sav-badge.offb', { variant: 'warning', appearance: 'soft', pill: true }, icon('cloud'), ' ', t('offline'));
  const acct = h('div.acct');
  ui = { nav, bnav, newb, check, offb, acct, quota: h('div.quota'), cloud: h('div.quota.qcloud'), give: h('div.givebox'), main: h('main.hmain') };
  check.button = check.querySelector('sav-button');
  put(root, h('div.home',
    h('header.htop', h('div.brand', { role: 'img', 'aria-label': 'SavOffice' }, // the files of the logo, never the name typed (savoffice.eu/logos/)
      h('img.lg-light.wide', { src: 'icons/savoffice-lockup.svg', alt: '' }), h('img.lg-dark.wide', { src: 'icons/savoffice-lockup-dark.svg', alt: '' }), h('img.narrow', { src: 'icons/savoffice.svg', alt: '' })), search, h('div.spacer'), offb, check, iconBtn('settings', t('settings'), () => go('settings')), acct),
    h('div.hbody', h('aside.hside', newb, nav, ui.quota, ui.cloud, ui.give, credit()), ui.main),
    bnav));
  drawChrome();
  drawMain();
}

let lastLang = null;
/** The style of SavComponents chosen (Soft, Tilt, Glass), on this window too. */
function applyStyle() {
  const want = 'sav-style-' + (['soft', 'tilt', 'glass'].includes(S?.settings?.style) ? S.settings.style : 'soft');
  const html = document.documentElement;
  if (html.classList.contains(want)) return;
  for (const c of [...html.classList]) if (c.startsWith('sav-style-')) html.classList.remove(c);
  html.classList.add(want);
}

function onState(s) {
  S = s;
  applyStyle();
  if (S.lang !== lastLang) { lastLang = S.lang; drawAll(); return; }
  drawChrome();
  // while reordering, the tiles stay as they are (a drag may be going on), unless the order changed elsewhere (Alphabetical order)
  if (editing) {
    const box = ui.main.querySelector('.otiles'), want = byOrder(S.apps.filter((a) => a.installed)).map((a) => a.slug).join();
    if (!box || [...box.children].map((x) => x.dataset.id).join() !== want) drawMain();
    return;
  }
  // the settings stay as they are while someone is using them (a select open); they are drawn again on the next visit
  if (view !== 'settings') drawMain();
  else if (!ui.main.querySelector('sav-select[open]')) drawMain();
}

const fromHash = () => {
  const v = location.hash.slice(1);
  if (v.startsWith('app/')) { detail = v.slice(4); return 'app'; }
  return ['all', 'installed', 'updates', 'settings'].includes(v) ? v : null;
};
view = fromHash() || 'all';
api.onView((v) => { if (ui) go(v); else view = v; });
api.onState(onState);
// the time of the last check is relative ("5 minutes ago"): drawn again every minute
setInterval(() => { if (S && ui) drawChrome(); }, 60e3);
// SavComponents: the language of its own words (Close, Search…) follows the page
customElements.whenDefined('sav-button').then(() => api.state().then(onState));
