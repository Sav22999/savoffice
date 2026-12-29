/** Texts of the app, in English and Italian. */
const T = {
  // general
  cancel: ['Cancel', 'Annulla'], close: ['Close', 'Chiudi'], save: ['Save', 'Salva'], delete: ['Delete', 'Elimina'], create: ['Create', 'Crea'], add: ['Add', 'Aggiungi'], done: ['Done', 'Fatto'],
  shortcuts: ['Keyboard shortcuts', 'Scorciatoie da tastiera'], actions_search: ['Search the actions', 'Cerca tra le azioni'],
  copy: ['Copy', 'Copia'], copied: ['Copied', 'Copiato'], more: ['More', 'Altro'], retry: ['Try again', 'Riprova'], remove: ['Remove', 'Rimuovi'], name: ['Name', 'Nome'], search: ['Search', 'Cerca'],
  open: ['Open', 'Apri'], edit: ['Edit', 'Modifica'], home: ['Home', 'Home'], back: ['Back', 'Indietro'], send: ['Send', 'Invia'], restore: ['Restore', 'Ripristina'], refresh: ['Refresh', 'Aggiorna'], print: ['Print', 'Stampa'],
  previous: ['Previous', 'Precedente'], next: ['Next', 'Successivo'], today: ['Today', 'Oggi'], or: ['or', 'oppure'], yes: ['Yes', 'Sì'], no: ['No', 'No'], maybe: ['If need be', 'Se serve'], total: ['Total', 'Totale'],
  status: ['Status', 'Stato'], view: ['View', 'Vista'], week: ['Week', 'Settimana'], month: ['Month', 'Mese'], date: ['Date', 'Data'], time: ['Time', 'Ora'], from: ['From', 'Dalle'], to: ['To', 'Alle'],
  free: ['Free', 'Libero'], taken: ['Taken', 'Occupato'], people: ['People', 'Persone'], dates: ['Dates', 'Date'], places: ['Places', 'Posti'], reason: ['Reason', 'Motivo'],

  // landing and accounts (shared with SavDocuments)
  land_kicker: ['Free and open, part of SavOffice', 'Libero e aperto, parte di SavOffice'],
  land_title: ['Find the date. Hand out the slots.', 'Trova la data. Distribuisci gli slot.'],
  land_text: ['Ask a group which dates suit them, or let people book a time that nobody else can take. Whoever answers needs no account: a link is enough.', 'Chiedi a un gruppo quali date vanno bene, oppure lascia prenotare un orario che nessun altro potrà prendere. Chi risponde non ha bisogno di un account: basta un link.'],
  ft_poll: ['Polls on dates', 'Sondaggi sulle date'], ft_poll_t: ['Everyone says yes, if need be or no. The best date comes up by itself.', 'Ognuno dice sì, se serve o no. La data migliore viene fuori da sola.'],
  ft_slots: ['Unique slots', 'Slot unici'], ft_slots_t: ['Once a slot is taken it is locked: interviews, office hours, shifts.', 'Quando uno slot è preso si blocca: colloqui, ricevimenti, turni.'],
  ft_guest: ['No account to answer', 'Nessun account per rispondere'], ft_guest_t: ['A name is enough. Or ask for a SavSchedules account, if you prefer.', 'Basta un nome. Oppure chiedi un account SavSchedules, se preferisci.'],
  ft_rules: ['Your rules', 'Le tue regole'], ft_rules_t: ['Deadline, hidden answers, places per person, emails at every answer.', 'Scadenza, risposte nascoste, posti a persona, email a ogni risposta.'],
  l_cta: ['Start for free', 'Inizia gratis'], l_small: ['Free, open source, no ads, no trackers.', 'Gratis, open source, senza pubblicità né tracciamenti.'],
  ft_zones: ['Every time zone', 'Ogni fuso orario'], ft_zones_t: ['You plan in yours; whoever answers sees the times in their own.', 'Tu organizzi nel tuo; chi risponde vede gli orari nel proprio.'],
  ft_files: ['Calendars and files', 'Calendari e file'], ft_files_t: ['Add to calendar (.ics), answers in CSV, whole schedules in .savsch.', 'Aggiungi al calendario (.ics), risposte in CSV, pianificazioni intere in .savsch.'],
  how_title: ['How it works', 'Come funziona'],
  how_1: ['Draw your times', 'Disegna gli orari'], how_1_t: ['Click or drag on the week, or create a whole series at once.', 'Clicca o trascina sulla settimana, oppure crea un’intera serie in un colpo.'],
  how_2: ['Share the link', 'Condividi il link'], how_2_t: ['By chat, email or a QR code on the door.', 'In chat, per email o con un codice QR sulla porta.'],
  how_3: ['Watch the answers', 'Guarda le risposte'], how_3_t: ['Choose the date, or see who took each slot.', 'Scegli la data, o guarda chi ha preso ogni slot.'],
  sign_in: ['Sign in', 'Accedi'], sign_up: ['Create account', 'Crea account'], sign_out: ['Sign out', 'Esci'], settings: ['Settings', 'Impostazioni'], admin: ['Admin area', 'Area di amministrazione'],
  your_name: ['Your name', 'Il tuo nome'], email: ['Email', 'Email'], password: ['Password', 'Password'], email_fixed: ['It cannot be changed later.', 'Non potrà essere cambiata in seguito.'], pw_hint: ['At least 8 characters.', 'Almeno 8 caratteri.'],
  accept: ['I accept the', 'Accetto i'], terms: ['terms', 'termini'], and_privacy: ['and the', 'e l’'], privacy: ['privacy notice', 'informativa sulla privacy'], terms_c: ['Terms', 'Termini'],
  forgot: ['Forgot your password?', 'Password dimenticata?'], forgot_text: ['We will send you a link to choose a new one.', 'Ti mandiamo un link per sceglierne una nuova.'], send_link: ['Send the link', 'Invia il link'], link_sent: ['If the address has an account, the link is on its way.', 'Se l’indirizzo ha un account, il link è in arrivo.'],
  check_email: ['Check your email', 'Controlla la tua email'], check_email_text: ['We sent you a link to confirm the address. If you do not see it, look in the spam.', 'Ti abbiamo mandato un link per confermare l’indirizzo. Se non lo vedi, guarda nello spam.'],
  mail_off: ['Emails are switched off on this server.', 'Le email sono disattivate su questo server.'],
 google_terms: ['By continuing with SavAccount you accept the terms and the privacy notice.', 'Continuando con SavAccount accetti i termini e l’informativa sulla privacy.'],
not_ready: ['Not ready yet', 'Non ancora pronto'],
  verify_title: ['Confirm your email', 'Conferma la tua email'], verify_text: ['Press the button to confirm the address and sign in.', 'Premi il pulsante per confermare l’indirizzo e accedere.'], verify_btn: ['Confirm and sign in', 'Conferma e accedi'],
  reset_title: ['Choose a new password', 'Scegli una nuova password'], new_password: ['New password', 'Nuova password'], current_pw: ['Current password', 'Password attuale'],
  unverified: ['Confirm your email to go on', 'Conferma la tua email per continuare'], resend: ['Send the link again', 'Invia di nuovo il link'], resent: ['Link sent', 'Link inviato'], language: ['Language', 'Lingua'],

  // home
  new_l: ['New', 'Nuovo'], new_schedule: ['New schedule', 'Nuova pianificazione'], search_sch: ['Search your schedules', 'Cerca nelle tue pianificazioni'], ready_made: ['Templates', 'Modelli'],
  open_file: ['Open a file', 'Apri un file'], imported: ['Schedule opened from the file', 'Pianificazione aperta dal file'], start_new: ['Start a schedule', 'Inizia una pianificazione'],
  k_poll: ['Date poll', 'Sondaggio date'], k_slots: ['Slot booking', 'Prenotazione posti'],
  k_poll_t: ['Propose some dates and times: everyone says which ones suit them, and you pick the best.', 'Proponi alcune date e orari: ognuno dice quali gli vanno bene e tu scegli la migliore.'],
  k_slots_t: ['Offer times with a number of places: each person takes one, and a full slot is locked for the others.', 'Offri slot con un certo numero di posti: ognuno ne prende uno e uno slot pieno si blocca per gli altri.'],
  k_poll_s: ['Find a date together', 'Trovate una data insieme'], k_slots_s: ['People book a place', 'Le persone prenotano un posto'],
  p_meeting: ['Team meeting', 'Riunione di gruppo'], p_dinner: ['Dinner with friends', 'Cena tra amici'], p_office: ['Office hours', 'Ricevimento'], p_interviews: ['Parent-teacher interviews', 'Colloqui con i genitori'], p_shifts: ['Volunteer shifts', 'Turni dei volontari'], p_visits: ['Guided visits', 'Visite guidate'],
  all_sch: ['My schedules', 'Le mie pianificazioni'], all_sch_s: ['Mine', 'Le mie'], polls: ['Polls', 'Sondaggi'], slot_sheets: ['Bookings', 'Prenotazioni'], slot_sheets_s: ['Bookings', 'Prenotati'], starred: ['Favourites', 'Preferiti'], answered: ['Answered by me', 'Le mie risposte'], trash: ['Trash', 'Cestino'],
  open_now: ['open now', 'aperte ora'], new_answers: ['new answers', 'nuove risposte'], places_taken: ['places taken', 'posti presi'], answer_1: ['answer', 'risposta'], answers_n: ['answers', 'risposte'],
  see_answers: ['See the answers', 'Vedi le risposte'], open_as_guest: ['Open as a guest', 'Apri come ospite'], copy_link: ['Copy the link', 'Copia il link'], link_copied: ['Link copied', 'Link copiato'],
  star: ['Add to favourites', 'Aggiungi ai preferiti'], unstar: ['Remove from favourites', 'Togli dai preferiti'], duplicate: ['Duplicate', 'Duplica'], copy_of: ['Copy of {t}', 'Copia di {t}'], title_l: ['Title', 'Titolo'],
  close_sch: ['Stop the answers', 'Chiudi le risposte'], reopen: ['Open the answers again', 'Riapri le risposte'], download_savsch: ['Download (.savsch)', 'Scarica (.savsch)'], download_savsch_all: ['Download with the answers (.savsch)', 'Scarica con le risposte (.savsch)'],
  to_trash: ['Move to the trash', 'Sposta nel cestino'], trashed: ['Moved to the trash', 'Spostata nel cestino'], delete_forever: ['Delete forever', 'Elimina per sempre'], delete_forever_t: ['The schedules and all their answers will be gone for good.', 'Le pianificazioni e tutte le loro risposte spariranno per sempre.'],
  n_new: ['{n} new', '{n} nuove'], date_set: ['Date chosen', 'Data scelta'], suspended: ['Suspended', 'Sospesa'], closed: ['Closed', 'Chiusa'], open_l: ['Open', 'Aperta'],
  until: ['until {d}', 'fino al {d}'], last_answer: ['last answer {w}', 'ultima risposta {w}'], created_w: ['created {w}', 'creata {w}'], by_owner: ['by {n}', 'di {n}'], you_answered: ['You answered', 'Hai risposto'], more_l: ['More', 'Altro'],
  sort_updated: ['Last changed', 'Ultima modifica'], sort_date: ['By date', 'Per data'], sort_title: ['By title', 'Per titolo'], as_list: ['Show as a list', 'Mostra come elenco'], as_grid: ['Show as a grid', 'Mostra come griglia'],
  results_for: ['Results for “{q}”', 'Risultati per «{q}»'], empty_trash: ['Empty the trash', 'Svuota il cestino'], trash_empty: ['The trash is empty', 'Il cestino è vuoto'], trash_t: ['Schedules stay here for 30 days, then they are deleted.', 'Le pianificazioni restano qui 30 giorni, poi vengono eliminate.'],
  answered_empty: ['Nothing here yet', 'Ancora niente'], answered_t: ['Schedules you answer while signed in show up here.', 'Qui compaiono le pianificazioni a cui rispondi dopo aver fatto l’accesso.'],
  no_recent: ['Nothing yet', 'Ancora niente'], no_recent_t: ['The schedules you make or change appear here, the latest first.', 'Qui compaiono le pianificazioni che crei o modifichi, le più recenti per prime.'],
  nothing_found: ['Nothing found', 'Nessun risultato'], none_yet: ['No schedules yet', 'Ancora nessuna pianificazione'], none_yet_t: ['Start with a date poll or a sheet of slots.', 'Inizia con un sondaggio sulle date o un foglio di slot.'],

  // editor
  untitled_poll: ['Untitled poll', 'Sondaggio senza titolo'], untitled_slots: ['Untitled booking', 'Prenotazione senza titolo'],
  saved: ['Saved', 'Salvato'], saving: ['Saving…', 'Salvataggio…'], not_saved: ['Not saved yet', 'Non ancora salvato'], not_saved_err: ['Not saved: trying again', 'Non salvato: riprovo'],
  preview: ['Preview as a guest', 'Anteprima come ospite'], share: ['Share', 'Condividi'], add_first: ['Add at least one date or slot first.', 'Aggiungi prima almeno una data o uno slot.'],
  length: ['Length', 'Durata'], new_length: ['New slots last', 'I nuovi slot durano'], new_length_poll: ['New times last', 'I nuovi orari durano'], series: ['Add a series', 'Aggiungi una serie'],
  month_hint: ['Click the days to propose them as whole days.', 'Clicca i giorni per proporli come giornate intere.'], month_hint_slots: ['Click a day to open its week.', 'Clicca un giorno per aprire la sua settimana.'],
  all_day: ['All day', 'Tutto il giorno'], all_day_s: ['day', 'giorno'], add_all_day: ['Add as a whole day', 'Aggiungi come giornata intera'], edit_option: ['Change', 'Modifica'], places_n: ['{n} places', '{n} posti'], times_n: ['{n} times', '{n} orari'], times_1: ['1 time', '1 orario'],
  added_n: ['{n} added', '{n} aggiunti'], remove_option: ['Remove?', 'Rimuovere?'], remove_option_t: ['{n} answers chose it: they will lose this choice.', '{n} risposte l’hanno scelto: perderanno questa scelta.'],
  option_label: ['Note on this time (optional)', 'Nota su questo orario (facoltativa)'], label_help: ['A place, a room, a detail.', 'Un luogo, una stanza, un dettaglio.'], label_help_slots: ['A room, a teacher, a task…', 'Una stanza, un insegnante, un compito…'],
  label_ph: ['e.g. Online', 'es. Online'], label_ph_slots: ['e.g. Room 2', 'es. Aula 2'], option_has: ['{n} people already chose it.', '{n} persone l’hanno già scelto.'],
  from_day: ['From', 'Dal'], to_day: ['To', 'Al'], weekdays: ['Days of the week', 'Giorni della settimana'], gap: ['Break between', 'Pausa tra uno e l’altro'], no_gap: ['No break', 'Nessuna pausa'],
  series_days: ['Whole days instead of times', 'Giornate intere invece di orari'], will_add: ['{n} will be added.', 'Ne verranno aggiunti {n}.'], will_add_0: ['Nothing to add with these choices.', 'Niente da aggiungere con queste scelte.'],
  all_templates: ['All templates', 'Tutti i modelli'], sch_name: ['Name of the schedule', 'Nome della pianificazione'], panels: ['Panels', 'Pannelli'], download: ['Download', 'Scarica'], tab_dates: ['Dates', 'Date'], tab_details: ['Details', 'Dettagli'], tab_rules: ['Rules', 'Regole'],
  no_dates: ['No dates yet', 'Ancora nessuna data'], no_dates_t: ['Click the calendar to propose a time, or switch to the month for whole days.', 'Clicca il calendario per proporre un orario, o passa al mese per le giornate intere.'],
  no_slots: ['No slots yet', 'Ancora nessuno slot'], no_slots_t: ['Click the week to add a slot, drag to cut a longer time into slots, or add a series.', 'Clicca la settimana per aggiungere uno slot, trascina per dividere un periodo in più slot, o aggiungi una serie.'],
  slots_total: ['{n} slots · {p} places', '{n} slot · {p} posti'], copy_next_day: ['Copy to the next day', 'Copia nel giorno dopo'], copy_next_week: ['Copy to the next week', 'Copia nella settimana dopo'], remove_day: ['Remove the day', 'Rimuovi il giorno'],
  description: ['Description', 'Descrizione'], descr_ph: ['What it is about, what to bring, who to ask…', 'Di cosa si tratta, cosa portare, a chi chiedere…'], place: ['Place', 'Luogo'], place_ph: ['An address, a room or a video call', 'Un indirizzo, una stanza o una videochiamata'],
  color: ['Colour', 'Colore'], other_color: ['Another colour', 'Un altro colore'], color_t: ['The colour of its page and of its card.', 'Il colore della sua pagina e della sua scheda.'],
  c_blue: ['Blue', 'Blu'], c_violet: ['Violet', 'Viola'], c_green: ['Green', 'Verde'], c_coral: ['Coral', 'Corallo'], c_amber: ['Amber', 'Ambra'], c_pink: ['Pink', 'Rosa'], c_teal: ['Teal', 'Ottanio'], c_slate: ['Slate', 'Ardesia'],
  r_who: ['Who answers', 'Chi risponde'], r_poll: ['The poll', 'Il sondaggio'], r_slots: ['The places', 'I posti'], r_time: ['Time', 'Tempo'], r_mail: ['Emails', 'Email'],
  who_answers: ['Who can answer', 'Chi può rispondere'], acc_open: ['Anyone with the link', 'Chiunque abbia il link'], acc_open_t: ['A name is enough, no account.', 'Basta un nome, nessun account.'],
  acc_account: ['Only signed-in people', 'Solo chi ha fatto l’accesso'], acc_account_t: ['A SavSchedules account is needed: one answer each.', 'Serve un account SavSchedules: una risposta a testa.'],
  ask_email: ['Email of who answers', 'Email di chi risponde'], email_no: ['Do not ask', 'Non chiederla'], email_optional: ['Optional', 'Facoltativa'], email_required: ['Required', 'Obbligatoria'], allow_note: ['They can leave a short note', 'Possono lasciare una breve nota'],
  allow_maybe: ['“If need be” as an answer', '«Se serve» come risposta'], allow_maybe_t: ['Besides yes and no.', 'Oltre a sì e no.'], min_per: ['Dates each person must accept', 'Date che ognuno deve accettare'], min_per_t: ['0 = no minimum.', '0 = nessun minimo.'],
  max_per: ['Places each person can take', 'Posti che ognuno può prendere'], max_per_t: ['1 = one each. 0 = no limit.', '1 = uno a testa. 0 = nessun limite.'], cap_default: ['Places in a new slot', 'Posti in un nuovo slot'], cap_default_t: ['1 = a unique slot: once taken it is locked.', '1 = slot unico: una volta preso si blocca.'],
  hide_answers: ['Hide the answers of the others', 'Nascondi le risposte degli altri'], hide_answers_t: ['Only you see who said what.', 'Solo tu vedi chi ha detto cosa.'], hide_answers_slots: ['People see that a slot is taken, not by whom.', 'Le persone vedono che uno slot è preso, non da chi.'],
  accepting: ['Accepting answers', 'Risposte aperte'], accepting_t: ['When it is off nobody can answer or change an answer.', 'Quando è spento nessuno può rispondere o cambiare la risposta.'], deadline: ['Deadline', 'Scadenza'],
  timezone: ['Time zone', 'Fuso orario'], timezone_t: ['The times you draw are in this zone; whoever answers sees them in their own.', 'Gli orari che disegni sono in questo fuso; chi risponde li vede nel proprio.'],
  notify: ['Email me at every answer', 'Mandami un’email a ogni risposta'], notify_t: ['Also when someone changes or withdraws an answer.', 'Anche quando qualcuno cambia o ritira una risposta.'],

  // sharing
  share_title: ['Share “{t}”', 'Condividi “{t}”'], share_open: ['Anyone with the link can answer, without an account.', 'Chiunque abbia il link può rispondere, senza account.'], share_account: ['Anyone with the link can see it; to answer they must sign in.', 'Chiunque abbia il link può vederla; per rispondere deve fare l’accesso.'],
  share_closed: ['The answers are closed now: people can only look.', 'Le risposte ora sono chiuse: le persone possono solo guardare.'], qr_title: ['QR code', 'Codice QR'], qr_text: ['Print it on a notice or show it on a screen.', 'Stampalo su un avviso o mostralo su uno schermo.'],
  qr_download: ['Download the QR code', 'Scarica il codice QR'], send_email: ['Send by email', 'Invia per email'],
  mail_poll: ['Which of these dates suit you for “{t}”? Answer here:', 'Quali di queste date ti vanno bene per «{t}»? Rispondi qui:'], mail_slots: ['Book your place for “{t}” here:', 'Prenota il tuo posto per «{t}» qui:'],

  // answering
  sch_missing: ['This schedule does not exist', 'Questa pianificazione non esiste'], sch_missing_t: ['The link may be wrong, or its owner deleted it.', 'Il link potrebbe essere sbagliato, oppure è stata eliminata.'],
  sch_suspended: ['Schedule suspended', 'Pianificazione sospesa'], sch_suspended_t: ['This schedule was suspended by the administrators of SavSchedules.', 'Questa pianificazione è stata sospesa dagli amministratori di SavSchedules.'], make_own: ['Make your own', 'Creane una tua'],
  invite_poll: ['{n} asks when you can', '{n} chiede quando puoi'], invite_slots: ['{n} invites you to book', '{n} ti invita a prenotare'],
  answers_until: ['Answers until {d}', 'Risposte fino a {d}'], pick_one: ['Pick one slot', 'Scegli uno slot'], pick_up_to: ['Pick up to {n} slots', 'Scegli fino a {n} slot'], pick_any: ['Pick all the slots you want', 'Scegli tutti gli slot che vuoi'],
  vote_hint: ['Yes or no for each date', 'Sì o no per ogni data'], vote_hint_maybe: ['Yes, if need be or no for each date', 'Sì, se serve o no per ogni data'], times_in: ['Times in {z}', 'Orari in {z}'], signed_in_only: ['Signed-in people only', 'Solo con accesso'],
  date_is_set: ['The date is set', 'La data è decisa'], add_calendar: ['Add to calendar', 'Aggiungi al calendario'],
  closed_t: ['This schedule no longer accepts answers.', 'Questa pianificazione non accetta più risposte.'], signin_to_answer: ['Sign in to answer', 'Accedi per rispondere'], signin_to_answer_t: ['The organiser asks for a SavSchedules account. It is free.', 'Chi organizza chiede un account SavSchedules. È gratuito.'],
  hidden_note: ['The answers of the others are hidden: only the organiser sees them.', 'Le risposte degli altri sono nascoste: le vede solo chi organizza.'], hidden_note_slots: ['You see which slots are taken, but not by whom.', 'Vedi quali slot sono presi, ma non da chi.'],
  owner_view: ['This is your schedule, as the others see it.', 'Questa è la tua pianificazione, come la vedono gli altri.'],
  your_answer: ['Your answer', 'La tua risposta'], saved_as: ['as {n}, {w}', 'come {n}, {w}'], nothing_yet: ['Nothing chosen', 'Niente di scelto'], change_answer: ['Change', 'Cambia'],
  private_link: ['Private link', 'Link privato'], private_link_t: ['With this link you can change or withdraw your answer from any device. It is also in the email of the answer, if you left one.', 'Con questo link puoi cambiare o ritirare la tua risposta da qualsiasi dispositivo. È anche nell’email della risposta, se l’hai lasciata.'],
  private_link_warn: ['Do not share it: whoever has it can change your answer.', 'Non condividerlo: chi lo ha può cambiare la tua risposta.'],
  withdraw: ['Withdraw', 'Ritira'], withdraw_t: ['Your answer will be removed.', 'La tua risposta verrà eliminata.'], withdraw_slots_t: ['Your places will be free again for the others.', 'I tuoi posti torneranno liberi per gli altri.'], withdrawn: ['Answer withdrawn', 'Risposta ritirata'],
  max_reached: ['You can take {n} places at most.', 'Puoi prendere al massimo {n} posti.'], yours: ['Yours', 'Tuo'], selected: ['Selected', 'Selezionato'], left_n: ['{n} of {c} left', '{n} su {c} liberi'],
  yes_n: ['{n} yes', '{n} sì'], maybe_n: ['{n} if need be', '{n} se serve'], no_options: ['Nothing to choose yet', 'Ancora niente da scegliere'], no_options_t: ['The organiser has not added any date.', 'Chi organizza non ha ancora aggiunto date.'],
  choose_slots: ['Choose your slot', 'Scegli il tuo slot'], choose_dates: ['When can you?', 'Quando puoi?'], answers_so_far: ['Answers so far ({n})', 'Risposte finora ({n})'],
  your_email: ['Email (optional)', 'Email (facoltativa)'], your_email_req: ['Email', 'Email'], email_why: ['For a copy of your answer and the link to change it. Only the organiser sees it.', 'Per una copia della risposta e il link per cambiarla. La vede solo chi organizza.'],
  note_l: ['Note', 'Nota'], note_ph: ['Anything to add?', 'Qualcosa da aggiungere?'], note_opt: ['Note (optional)', 'Nota (facoltativa)'],
  n_selected: ['{n} selected', '{n} selezionati'], select_slot: ['Select a free slot', 'Seleziona uno slot libero'], n_answered: ['{n} of {m} answered', '{n} su {m} con risposta'], answer_each: ['Answer the dates that suit you', 'Rispondi alle date che ti vanno bene'],
  save_changes: ['Save the changes', 'Salva le modifiche'], book: ['Book', 'Prenota'], send_answer: ['Send the answer', 'Invia la risposta'], answering_as: ['Answering as', 'Rispondi come'],
  booked: ['Booked!', 'Prenotato!'], answer_saved: ['Answer saved, thank you!', 'Risposta salvata, grazie!'],
  report: ['Report this schedule', 'Segnala questa pianificazione'], report_why: ['What is wrong?', 'Cosa non va?'], report_note: ['Details (optional)', 'Dettagli (facoltativi)'], report_sent: ['Thank you: the administrators will look at it.', 'Grazie: gli amministratori la esamineranno.'],
  rep_spam: ['Spam or advertising', 'Spam o pubblicità'], rep_scam: ['A scam or asks for personal data', 'Una truffa o chiede dati personali'], rep_offensive: ['Offensive content', 'Contenuti offensivi'], rep_other: ['Something else', 'Altro'],

  // answers (owner)
  places_taken_l: ['Places taken', 'Posti presi'], slots_full: ['Full slots', 'Slot pieni'], best_date: ['Best date', 'Data migliore'], ranking: ['Dates by preference', 'Date in ordine di preferenza'],
  make_invite: ['Make an invitation', 'Crea un invito'], make_invite_t: ['An invitation for this date in SavInvites, with the title and the place of the poll', 'Un invito per questa data in SavInvites, con il titolo e il luogo del sondaggio'],
  choose: ['Choose', 'Scegli'], undo_choice: ['Undo', 'Annulla scelta'], choose_date: ['Choose this date', 'Scegli questa data'], choose_date_t: ['The answers close and the page of the schedule shows the date to everyone.', 'Le risposte si chiudono e la pagina della pianificazione mostra la data a tutti.'],
  final_mail: ['Tell the people who left an email', 'Avvisa chi ha lasciato un’email'], final_mail_t: ['They get an email with the date.', 'Ricevono un’email con la data.'],
  no_answers: ['No answers yet', 'Ancora nessuna risposta'], no_answers_t: ['Share the link: the answers show up here as they arrive.', 'Condividi il link: le risposte compaiono qui man mano che arrivano.'],
  who_said: ['Who said what', 'Chi ha detto cosa'], with_account: ['with an account', 'con account'], write_email: ['Write an email', 'Scrivi un’email'], remove_answer: ['Remove the answer', 'Rimuovi la risposta'],
  remove_answer_t: ['The answer of {n} will be deleted and their places freed.', 'La risposta di {n} verrà eliminata e i suoi posti liberati.'], free_place: ['Free the place', 'Libera il posto'], booked_of: ['{a} of {b} taken', '{a} di {b} presi'],
  answered_at: ['Answered', 'Risposta del'], download_csv: ['Download the answers (CSV)', 'Scarica le risposte (CSV)'], download_ics: ['Download for the calendar (.ics)', 'Scarica per il calendario (.ics)'], updated_w: ['changed {w}', 'modificata {w}'],

  // settings
  settings_t: ['They apply to this account on every device.', 'Valgono per questo account su ogni dispositivo.'], settings_saved: ['Settings saved', 'Impostazioni salvate'],
  g_defaults: ['New schedules', 'Nuove pianificazioni'], defaults_text: ['How a new schedule starts. Each one can still be changed.', 'Come parte una nuova pianificazione. Ognuna si può comunque cambiare.'],
  look_app: ['Look', 'Aspetto'], theme: ['Theme', 'Tema'], g_account: ['Account', 'Account'], change_pw: ['Change the password', 'Cambia la password'], set_pw: ['Set a password', 'Imposta una password'],
  your_data: ['Your data', 'I tuoi dati'], your_data_t: ['Download everything your account keeps, or delete it with all its schedules.', 'Scarica tutto quello che il tuo account conserva, oppure eliminalo con tutte le sue pianificazioni.'],
  export_data: ['Download my data', 'Scarica i miei dati'], delete_account: ['Delete the account', 'Elimina l’account'], delete_account_text: ['The account is the same in every app of SavOffice: deleting it deletes it in all of them, for good, with everything it has there (documents, files, calendars, polls…), also for the people you shared them with.', 'L’account è lo stesso in tutte le app di SavOffice: eliminarlo lo elimina in tutte, per sempre, con tutto quello che contiene (documenti, file, calendari, sondaggi…), anche per le persone con cui li hai condivisi.'],

  // administration
  a_overview: ['Overview', 'Panoramica'], a_users: ['Accounts', 'Account'], a_schedules: ['Schedules', 'Pianificazioni'], a_reports: ['Reports', 'Segnalazioni'], a_answers: ['Answers', 'Risposte'], a_guests: ['Answers without account', 'Risposte senza account'],
  a_active: ['Active in 30 days', 'Attivi in 30 giorni'], a_privacy: ['Admins see titles, owners and numbers, never the answers.', 'Gli admin vedono titoli, proprietari e numeri, mai le risposte.'], a_find: ['Find a name or an email', 'Cerca un nome o un’email'], a_find_sch: ['Find a title or an email', 'Cerca un titolo o un’email'],
  a_last: ['Last access', 'Ultimo accesso'], a_owner: ['Owner', 'Proprietario'], a_blocked: ['Blocked', 'Bloccato'], a_unverified: ['Email not confirmed', 'Email non confermata'], a_block: ['Block', 'Blocca'], a_unblock: ['Unblock', 'Sblocca'],
  a_suspend: ['Suspend', 'Sospendi'], a_unsuspend: ['Reactivate', 'Riattiva'], a_view: ['View content', 'Vedi contenuto'], a_open: ['Open', 'Aperta'], a_done: ['Closed', 'Chiusa'], a_close: ['Close report', 'Chiudi segnalazione'], a_noreports: ['No reports', 'Nessuna segnalazione'],

  // errors
  err_server: ['Something went wrong. Try again in a moment.', 'Qualcosa è andato storto. Riprova tra poco.'], err_network: ['No connection.', 'Nessuna connessione.'], err_not_installed: ['The database is not configured yet.', 'Il database non è ancora configurato.'],
  err_quota: ['Your space of SavOffice is full (one for every app, the space of SavDrive): free some to save more.', 'Il tuo spazio di SavOffice è pieno (uno per tutte le app, quello di SavDrive): liberane un po’ per salvare altro.'],
  err_unauthenticated: ['Sign in again.', 'Accedi di nuovo.'], err_disabled: ['This account is blocked.', 'Questo account è bloccato.'], err_email_unverified: ['Confirm your email first.', 'Prima conferma la tua email.'], err_csrf: ['The session expired: reload the page.', 'La sessione è scaduta: ricarica la pagina.'],
  err_rate_limited: ['Too many attempts: wait a little.', 'Troppi tentativi: aspetta un po’.'], err_bad_credentials: ['Wrong email or password.', 'Email o password errate.'], err_name_required: ['Write your name.', 'Scrivi il tuo nome.'], err_email_invalid: ['That email does not look right.', 'Questa email non sembra corretta.'],
  err_password_short: ['The password needs at least 8 characters.', 'La password deve avere almeno 8 caratteri.'], err_password_long: ['The password is too long.', 'La password è troppo lunga.'], err_terms_required: ['Accept the terms to go on.', 'Accetta i termini per continuare.'],
  err_token_invalid: ['The link expired or was already used.', 'Il link è scaduto o è già stato usato.'], err_bad_password: ['Wrong password.', 'Password errata.'], err_not_found: ['Not found.', 'Non trovato.'], err_suspended: ['This schedule is suspended.', 'Questa pianificazione è sospesa.'],
  err_title_required: ['Give it a title.', 'Dagli un titolo.'], err_too_many_options: ['400 dates or slots at most.', 'Al massimo 400 date o slot.'], err_too_many_schedules: ['You reached the limit of schedules.', 'Hai raggiunto il limite di pianificazioni.'],
  err_closed: ['This schedule no longer accepts answers.', 'Questa pianificazione non accetta più risposte.'], err_signin_required: ['Sign in to answer.', 'Accedi per rispondere.'], err_forbidden: ['You cannot do this.', 'Non puoi farlo.'], err_email_required: ['Write your email.', 'Scrivi la tua email.'],
  err_nothing_chosen: ['Choose at least one.', 'Scegline almeno uno.'], err_need_yes: ['Say yes to at least one date.', 'Di’ sì ad almeno una data.'], err_too_many_places: ['You chose more places than allowed.', 'Hai scelto più posti di quelli consentiti.'],
  err_too_few_dates: ['Say yes to more dates: the organiser asks for a minimum.', 'Di’ sì a più date: chi organizza chiede un minimo.'], err_too_many_answers: ['This schedule is full of answers.', 'Questa pianificazione ha raggiunto il massimo di risposte.'],
  err_slot_taken: ['Someone took that slot a moment ago: choose another one.', 'Qualcuno ha appena preso quello slot: scegline un altro.'], err_file_big: ['The file is too big.', 'Il file è troppo grande.'], err_file_invalid: ['This is not a .savsch file.', 'Questo non è un file .savsch.'],
  err_bad_request: ['Something in the request is not right.', 'Qualcosa nella richiesta non va.'],  // settings, as in SavPresentations and SavDocuments
  name_t: ['Shown on your account, in every app of SavOffice that uses it.', 'Compare sul tuo account, in ogni app di SavOffice che lo usa.'],
  password_t: ['To sign in with your email.', 'Per entrare con la tua email.'],
  password_none_t: ['You sign in with SavAccount: you can add one.', 'Entri con SavAccount: puoi aggiungerne una.'],
  sign_in_ways: ['Ways to sign in', 'Modi per entrare'], sign_in_ways_t: ['SavAccount and password, joined to this account.', 'SavAccount e password, collegati a questo account.'],
  sign_out_t: ['On this device.', 'Su questo dispositivo.'],
  export_data_t: ['Everything stored about you, in one file.', 'Tutto quello che è salvato su di te, in un file.'],
  delete_account_short: ['It goes in every app of SavOffice, with everything in it.', 'Sparisce in tutte le app di SavOffice, con tutto quello che contiene.'],
  recent: ['Recent', 'Recenti'],
  // versions
  changelog: ['What’s new', 'Novità'],
  changelog_t: ['The versions of SavSchedules and what changed in each. This is version {v}.', 'Le versioni di SavSchedules e cosa è cambiato in ognuna. Questa è la versione {v}.'],
  current_v: ['current version', 'versione attuale'],
  // assignment (one slot each)
  k_assign: ['Slot assignment', 'Assegnazione slot'], k_assign_s: ['One slot each', 'Uno slot a testa'],
  k_assign_t: ['Everyone says when they are available; then each person gets a slot of their own, chosen with you.', 'Ognuno dice quando è disponibile; poi ciascuno riceve uno slot tutto suo, scelto con te.'],
  p_rota: ['One day each', 'Un giorno a testa'], assign_sheets: ['Assignments', 'Assegnazioni'], assign_sheets_s: ['Assign', 'Assegna'], untitled_assign: ['Untitled assignment', 'Assegnazione senza titolo'],
  r_assign: ['The assignment', 'L’assegnazione'], assign_rule_t: ['For every slot each person answers available, I can free myself or not available; then you give out the slots, with the rules below.', 'Per ogni slot ognuno risponde disponibile, posso liberarmi o non disponibile; poi assegni gli slot, con le regole qui sotto.'],
  expected: ['People expected', 'Persone attese'], expected_t: ['When this many have answered you get an email, and the solutions are ready.', 'Quando avranno risposto tutte ricevi un’email, e le soluzioni sono pronte.'],
  hide_answers_assign: ['Only you see who is available when.', 'Solo tu vedi chi è disponibile e quando.'],
  assign_total: ['{n} slots for {p} people', '{n} slot per {p} persone'], assign_total0: ['{n} slots, one person each', '{n} slot, una persona ciascuno'], assign_short: ['Add {n} more slots, or someone will stay without one.', 'Aggiungi altri {n} slot, o qualcuno resterà senza.'],
  invite_assign: ['{n} asks for your availability', '{n} chiede la tua disponibilità'], assign_hint: ['Say for every slot if you can: you will get one', 'Indica per ogni slot se puoi: te ne verrà assegnato uno'],
  choose_assign: ['Your availability', 'La tua disponibilità'], av_yes: ['Available', 'Disponibile'], av_maybe: ['I can free myself', 'Posso liberarmi'], av_no: ['Not available', 'Non disponibile'],
  answer_all: ['{n} slots still without an answer', 'Ancora {n} slot senza risposta'], all_answered: ['Every slot has an answer', 'Tutti gli slot hanno una risposta'],
  your_slot: ['Your slot', 'Il tuo slot'], slots_given: ['The slots are given out', 'Gli slot sono stati assegnati'], no_slot_for_you: ['There was no slot for you this time', 'Questa volta non c’era uno slot per te'], slots_given_t: ['The organiser gave each person a slot', 'Chi organizza ha dato uno slot a ognuno'],
  sol_rec: ['Recommended solution', 'Soluzione consigliata'], sol_n: ['Solution {n}', 'Soluzione {n}'], sol_custom: ['Your solution', 'La tua soluzione'], sol_saved: ['Assignment confirmed', 'Assegnazione confermata'],
  sol_why: ['As many people as possible in a slot where they are available; “I can free myself” only when needed, and then preferably for whoever answered last.', 'Più persone possibili in uno slot in cui sono disponibili; «Posso liberarmi» solo se serve, e allora preferibilmente per chi ha risposto per ultimo.'],
  sol_saved_t: ['Everybody sees their slot on the page of the schedule.', 'Ognuno vede il suo slot nella pagina della pianificazione.'],
  placed_n: ['{a} of {b} placed', '{a} su {b} sistemati'], av_n: ['{n} available', '{n} disponibili'], maybe_free_n: ['{n} freeing themselves', '{n} si liberano'], forced_n: ['{n} forced', '{n} forzati'], all_av: ['all available', 'tutti disponibili'],
  st_forced: ['Forced', 'Forzato'], without_slot: ['Without a slot', 'Senza slot'],
  out_title: ['People left without a slot: {n}', 'Persone rimaste senza slot: {n}'], out_t: ['With the answers given there is no way to fit {names}.', 'Con le risposte date non c’è modo di sistemare {names}.'],
  force_l: ['Place them anyway, even where they said they are not available', 'Sistemale comunque, anche dove hanno detto di non essere disponibili'], force_t: ['Or choose a slot for each one by hand below.', 'Oppure scegli a mano uno slot per ciascuna qui sotto.'],
  fewer_slots: ['There are {n} slots for {p} people: not everyone can have one.', 'Ci sono {n} slot per {p} persone: non tutti possono averne uno.'],
  waiting_n: ['Still {n} answers to come: the solutions may change.', 'Mancano ancora {n} risposte: le soluzioni potrebbero cambiare.'], all_in: ['Everyone has answered', 'Hanno risposto tutti'],
  put_in: ['Choose a slot', 'Scegli uno slot'], change_person: ['Change person', 'Cambia persona'], leave_free: ['Leave it free', 'Lascia libero'], swap_with: ['swaps with {n}', 'scambio con {n}'], instead_of: ['instead of {n}', 'al posto di {n}'],
  confirm_asg: ['Confirm the assignment', 'Conferma l’assegnazione'], confirm_asg_t: ['The answers close and everybody sees their slot on the page of the schedule.', 'Le risposte si chiudono e ognuno vede il suo slot nella pagina della pianificazione.'],
  asg_mail: ['Email each person their slot', 'Manda a ognuno il suo slot per email'], asg_mail_t: ['Only to people who left an email or answered with an account.', 'Solo a chi ha lasciato un’email o ha risposto con un account.'],
  asg_forced_warn: ['{n} people get a slot they said they are not available for.', '{n} persone ricevono uno slot per cui hanno detto di non essere disponibili.'], asg_out_warn: ['Without a slot: {names}.', 'Senza slot: {names}.'],
  asg_done: ['Slots given', 'Slot assegnati'], asg_change: ['Change the assignment', 'Modifica l’assegnazione'], asg_reset: ['Back to the recommended one', 'Torna alla consigliata'],
  asg_undo: ['Cancel the assignment', 'Annulla l’assegnazione'], asg_undo_t: ['Nobody will have a slot any more; the answers stay closed until you open them again.', 'Nessuno avrà più uno slot; le risposte restano chiuse finché non le riapri.'],
  other_sols: ['Other possible solutions', 'Le altre possibili soluzioni'], other_sols_t: ['Just as complete as the recommended one, in order of preference.', 'Complete quanto quella consigliata, in ordine di preferenza.'],
  no_other: ['No other solution is as good.', 'Nessun’altra soluzione è altrettanto buona.'], no_more: ['There are no others.', 'Non ce ne sono altre.'], show_more: ['Show more', 'Mostra altre'], see: ['See', 'Vedi'], shown: ['Shown', 'Mostrata'], changes_n: ['{n} changes', '{n} cambi'],
  assigned_col: ['Assigned slot', 'Slot assegnato'], placed_l: ['Placed', 'Sistemati'], placed_best: ['Can be placed', 'Sistemabili'], who_when: ['Who is available when', 'Chi è disponibile e quando'],
  err_slot_twice: ['Two people in the same slot.', 'Due persone nello stesso slot.'],
  av_n1: ['{n} available', '{n} disponibile'], maybe_free_n1: ['{n} freeing themselves', '{n} si libera'], forced_n1: ['{n} forced', '{n} forzato'], changes_n1: ['{n} change', '{n} cambio'],
  asg_forced_warn1: ['{n} person gets a slot they said they are not available for.', '{n} persona riceve uno slot per cui ha detto di non essere disponibile.'],
  waiting_n1: ['Still one answer to come: the solutions may change.', 'Manca ancora una risposta: le soluzioni potrebbero cambiare.'],
  answer_all1: ['One slot still without an answer', 'Ancora uno slot senza risposta'], assign_short1: ['Add one more slot, or someone will stay without one.', 'Aggiungi un altro slot, o qualcuno resterà senza.'],
  slots_l: ['Slots', 'Slot'], all_in_s: ['Complete', 'Completo'],
  // assignment: more than one slot each, and how they sit
  per_person: ['Slots for each person', 'Slot per ogni persona'], per_person_t: ['1 = one each, as usual.', '1 = uno a testa, come di solito.'],
  per_even: ['Share all the slots out evenly', 'Dividi tutti gli slot in parti uguali'], per_even_t: ['Each person gets about the same number, and no slot stays free if the answers allow it.', 'Ognuno ne riceve circa lo stesso numero, e nessuno slot resta libero se le risposte lo permettono.'],
  spacing: ['Slots of the same person', 'Slot della stessa persona'],
  sp_none: ['Anywhere', 'Ovunque'], sp_none_t: ['No rule on where they are.', 'Nessuna regola su dove si trovano.'],
  sp_near: ['One after the other', 'Uno dopo l’altro'], sp_near_t: ['Next to each other in the list of slots, like a shift.', 'Vicini nell’elenco degli slot, come un turno.'],
  sp_far: ['Spread out', 'Distanziati'], sp_far_t: ['With other slots in between.', 'Con altri slot in mezzo.'],
  min_gap: ['Slots in between, at least', 'Slot in mezzo, almeno'], min_gap_t: ['Between two slots of the same person.', 'Tra due slot della stessa persona.'],
  rule_strength: ['This rule is', 'Questa regola è'],
  rule_soft: ['Preferred', 'Preferita'], rule_soft_t: ['Kept when the answers allow it.', 'Rispettata quando le risposte lo permettono.'],
  rule_hard: ['Required', 'Obbligatoria'], rule_hard_t: ['Never broken: rather, someone gets fewer slots.', 'Mai infranta: piuttosto qualcuno riceve meno slot.'],
  gap_too_big: ['Spread out like this, {k} slots each need {s} slots in all, and there are {m}: everyone will get fewer.', 'Distanziati così, {k} slot a testa ne richiedono {s} in tutto, e ce ne sono {m}: tutti ne riceveranno meno.'],
  assign_total_n: ['{n} slots for {p} people, {k} each', '{n} slot per {p} persone, {k} a testa'], assign_total0_n: ['{n} slots, {k} for each person', '{n} slot, {k} per ogni persona'],
  assign_total_share: ['{n} slots shared out among {p} people', '{n} slot divisi tra {p} persone'], assign_total0_share: ['{n} slots, shared out among the people', '{n} slot, divisi tra le persone'],
  assign_short_n: ['Add {n} more slots, or someone will get fewer than {k}.', 'Aggiungi altri {n} slot, o qualcuno ne riceverà meno di {k}.'], assign_short_n1: ['Add one more slot, or someone will get fewer than {k}.', 'Aggiungi un altro slot, o qualcuno ne riceverà meno di {k}.'],
  assign_hint_n: ['Say for every slot if you can: you will get {n}', 'Indica per ogni slot se puoi: te ne verranno assegnati {n}'], assign_hint_share: ['Say for every slot if you can: the slots will be shared out', 'Indica per ogni slot se puoi: gli slot verranno divisi tra tutti'],
  your_slots: ['Your slots', 'I tuoi slot'], n_slots: ['{n} slots', '{n} slot'], n_slots1: ['1 slot', '1 slot'], n_of_k: ['{n} of {k}', '{n} su {k}'],
  slots_given_n: ['{a} of {b} slots given', '{a} su {b} slot assegnati'], per_person_h: ['Each person', 'Ogni persona'], add_slot: ['Add a slot', 'Aggiungi uno slot'],
  rule_near: ['one after the other', 'uno dopo l’altro'], rule_far: ['at least {g} slots in between', 'almeno {g} slot in mezzo'], rule_far1: ['at least one slot in between', 'almeno uno slot in mezzo'],
  rule_not_kept: ['Rule not kept', 'Regola non rispettata'], rule_not_kept_n: ['rule not kept for {n}', 'regola non rispettata per {n}'],
  short_title: ['Not everyone gets {k} slots', 'Non tutti ricevono {k} slot'], uneven_title: ['The slots cannot be shared out evenly', 'Gli slot non si possono dividere in parti uguali'],
  short_item: ['{n}: {a} of {k}', '{n}: {a} su {k}'],
  rule_cost: ['The rule “{r}” is required, so it is never broken: without it, {n} more slots could be given.', 'La regola «{r}» è obbligatoria, quindi non viene mai infranta: senza, si potrebbero assegnare altri {n} slot.'],
  rule_cost1: ['The rule “{r}” is required, so it is never broken: without it, one more slot could be given.', 'La regola «{r}» è obbligatoria, quindi non viene mai infranta: senza, si potrebbe assegnare un altro slot.'],
  change_rules: ['Change the rules', 'Cambia le regole'],
  rule_soft_broken: ['The rule “{r}” could not be kept for {names}.', 'La regola «{r}» non si è potuta rispettare per {names}.'],
  rule_hard_broken: ['These changes break the required rule “{r}” for {names}: fix them, or make the rule preferred.', 'Queste modifiche infrangono la regola obbligatoria «{r}» per {names}: correggile, o rendi la regola preferita.'],
  too_many_for: ['{names}: more than {k} slots.', '{names}: più di {k} slot.'],
  sol_why_rules: ['As many people as possible, each with their slots where they are available and following your rules; “I can free myself” only when needed, and then preferably for whoever answered last.', 'Più persone possibili, ognuna con i suoi slot dove è disponibile e seguendo le tue regole; «Posso liberarmi» solo se serve, e allora preferibilmente per chi ha risposto per ultimo.'],
  fewer_slots_n: ['There are {n} slots for {p} people, {k} each: not everyone can have {k}.', 'Ci sono {n} slot per {p} persone, {k} a testa: non tutti possono averne {k}.'],
  confirm_asg_t_n: ['The answers close and everybody sees their slots on the page of the schedule.', 'Le risposte si chiudono e ognuno vede i suoi slot nella pagina della pianificazione.'],
  asg_mail_n: ['Email each person their slots', 'Manda a ognuno i suoi slot per email'],
  asg_forced_warn_s: ['{n} slots go to someone who said they are not available.', '{n} slot vanno a chi ha detto di non essere disponibile.'], asg_forced_warn_s1: ['One slot goes to someone who said they are not available.', 'Uno slot va a chi ha detto di non essere disponibile.'],
  err_too_many_slots: ['Someone has more slots than the rules allow.', 'Qualcuno ha più slot di quanti ne permettano le regole.'], err_rule_broken: ['The slots break a required rule.', 'Gli slot infrangono una regola obbligatoria.'],
};
/** Installed on a phone or a tablet there is no mouse: these take the place of the texts above. */
if (document.documentElement.dataset.installed) {
  Object.assign(T, {
    month_hint: ['Tap the days to propose them as whole days.', 'Tocca i giorni per proporli come giornate intere.'], month_hint_slots: ['Tap a day to open its week.', 'Tocca un giorno per aprire la sua settimana.'],
    no_dates_t: ['Tap the calendar to propose a time, or switch to the month for whole days.', 'Tocca il calendario per proporre un orario, o passa al mese per le giornate intere.'],
    no_slots_t: ['Tap the week to add a slot, or add a series.', 'Tocca la settimana per aggiungere uno slot, o aggiungi una serie.'],
  });
}
T.places_taken_l = T.places_taken_l || T.places_taken;

let lang = (() => { try { return localStorage.getItem('savschedules-lang'); } catch { return null; } })() || (navigator.language.startsWith('it') ? 'it' : 'en');
export const getLang = () => lang;
export function setLang(l) {
  lang = l === 'it' ? 'it' : 'en';
  try { localStorage.setItem('savschedules-lang', lang); } catch { /* private mode */ }
  document.documentElement.lang = lang;
}
const DEV = /^(localhost|127\.)/.test(location.hostname);
export const t = (k, v = {}) => { if (!T[k] && DEV) console.warn('i18n missing:', k); return (T[k] ? T[k][lang === 'it' ? 1 : 0] : k).replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m); };
export const has = (k) => !!T[k];
/** t with a number: the key ending in 1 when there is one of them (if the texts have it). */
export const tn = (k, n, v = {}) => t(n === 1 && T[k + '1'] ? k + '1' : k, { n, ...v });
export function when(iso) {
  if (!iso) return '';
  const d = new Date(iso), s = (Date.now() - d) / 1000, rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  if (s < 60) return rtf.format(0, 'minute');
  if (s < 3600) return rtf.format(-Math.floor(s / 60), 'minute');
  if (s < 86400) return rtf.format(-Math.floor(s / 3600), 'hour');
  if (s < 7 * 86400) return rtf.format(-Math.floor(s / 86400), 'day');
  return d.toLocaleDateString((lang === 'it' ? 'it-IT' : 'en-GB'), { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}
