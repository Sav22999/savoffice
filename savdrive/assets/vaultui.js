/**
 * The Vault of SavOffice made and looked after without leaving the app: creating it (PIN and recovery password), a new PIN, a
 * new recovery password, the passkeys, the fingerprint and Touch ID (SavOffice for Mac) that open it without the PIN (vaultkeys.js). Shared by the apps that
 * use the Vault next to SavDrive (SavMail, SavPhotos, SavAuthenticator, SavDiary), so nobody is sent to SavDrive for it; SavDrive has
 * its own page (vault.js) and takes only the passkeys and the fingerprint from here. The Vault is one for the account: every screen says
 * that what is made or changed here holds in all the apps.
 *
 *   const vu = vaultUi(ui, { lang, email });    ui: the ui.js of the app (h, btn, primary, put, dialog, toast, errText…)
 *   vu.setupBox({ why, opened, done })          an element: the form that creates the Vault; opened(mk, until) gets the master key
 *                                               (wiped right after) and until when it is remembered (0: not), done() when the recovery password has been kept
 *   vu.setupDialog({ why, opened })             the same in a dialog: a promise, true when the Vault was made
 *   vu.newPin({ forgot })                       a dialog: the PIN now (or the recovery password), then the new one
 *   vu.newRecoveryPassword()                    a dialog: the PIN, then the new recovery password shown once
 *   vu.keys()                                   a dialog: the passkeys (or, in the apps for Android, the fingerprint) that
 *                                               open the Vault, added and removed after the PIN
 *   vu.openNow(st, open)                        asks for the fingerprint or the passkey at once, when one is set up (closed, the
 *                                               PIN is there): open(mk) gets the master key and wipes it; true when it went well
 *   vu.quick(st, open)                          an element for the place where the PIN is typed: the button that opens without
 *                                               it, or the one that sets it up; empty where this device cannot
 *
 * Nothing in clear leaves the browser: the keys are made and wrapped by vaultcore.js, as in SavDrive.
 */
import { addPasskey, bioForget, bioKeep, bioOn, keysKind, keysState, masterFromKeys, removePasskey } from './vaultkeys.js';
import { V, keysOf, makeVault, masterFrom, masterFromRecovery, newRecovery, pinWrap, recall, remember, subtle, touch, vapi, wish } from './vaultcore.js';

const T = {
  title: ['Create your SavOffice Vault', 'Crea il tuo Vault di SavOffice'],
  one: ['One Vault for all of SavOffice', 'Un solo Vault per tutto SavOffice'],
  one_t: ['It is not only for this app: with the same PIN it opens the Vault of SavDrive, the Vault albums of SavPhotos, the codes of SavAuthenticator, the mailboxes of SavMail and the diary of SavDiary.', 'Non vale solo per questa app: con lo stesso PIN si aprono il Vault di SavDrive, gli album nel Vault di SavPhotos, i codici di SavAuthenticator, le caselle di SavMail e il diario di SavDiary.'],
  len: ['Length of the PIN', 'Lunghezza del PIN'], digits: ['{n} digits', '{n} cifre'],
  pin: ['PIN of the Vault', 'PIN del Vault'], pin_again: ['The PIN again', 'Ripeti il PIN'], pin_now: ['The PIN now', 'Il PIN attuale'], pin_new: ['New PIN', 'Nuovo PIN'],
  pin_help: ['Only digits. Avoid dates and sequences such as 123456; 8 digits are much harder to guess than 6.', 'Solo cifre. Evita date e sequenze come 123456; 8 cifre sono molto più difficili da indovinare di 6.'],
  next: ['Right after, you will see a recovery password, only once: it opens the Vault if you forget the PIN.', 'Subito dopo vedrai una password di ripristino, una sola volta: apre il Vault se dimentichi il PIN.'],
  sure: ['I understand that without PIN and recovery password nobody can open the Vault, in any app', 'Ho capito che senza PIN né password di ripristino nessuno può aprire il Vault, in nessuna app'],
  create: ['Create the Vault', 'Crea il Vault'], ready: ['Your SavOffice Vault is ready', 'Il tuo Vault di SavOffice è pronto'],
  e_short: ['The PIN needs {n} digits.', 'Il PIN deve avere {n} cifre.'], e_differ: ['The two PINs are not the same.', 'I due PIN non coincidono.'],
  e_sure: ['Confirm that you understand that without PIN and recovery password nothing can be opened.', 'Conferma di aver capito che senza PIN né password di ripristino non si apre nulla.'],
  e_wrong: ['Wrong PIN.', 'PIN sbagliato.'], e_wrong_rec: ['Wrong recovery password.', 'Password di ripristino sbagliata.'], e_kept: ['Keep the recovery password first, then tick the box.', 'Prima conserva la password di ripristino, poi spunta la casella.'],
  e_none: ['There is no Vault yet.', 'Non c’è ancora un Vault.'],
  remember: ['Remember for 30 minutes in every app', 'Ricorda per 30 minuti in tutte le app'],
  rec: ['Recovery password', 'Password di ripristino'], rec_title: ['Your recovery password', 'La tua password di ripristino'],
  rec_text: ['If you forget the PIN of the SavOffice Vault, this password opens it and lets you choose a new one. It is shown only now: copy it or save it as a file, and keep it away from this device.', 'Se dimentichi il PIN del Vault di SavOffice, questa password lo apre e ti fa scegliere un nuovo PIN. È mostrata solo ora: copiala o salvala come file e tienila lontana da questo dispositivo.'],
  rec_warn: ['Anyone with this password and access to your account can open your Vault.', 'Chiunque abbia questa password e accesso al tuo account può aprire il tuo Vault.'],
  rec_kept: ['I have kept the recovery password somewhere safe', 'Ho conservato la password di ripristino in un posto sicuro'],
  rec_file: ['Recovery password of the Vault of SavOffice ({email}). If you forget the PIN, it opens the Vault and sets a new PIN: keep it safe.', 'Password di ripristino del Vault di SavOffice ({email}). Se dimentichi il PIN, apre il Vault e imposta un nuovo PIN: conservala al sicuro.'],
  copy: ['Copy', 'Copia'], copied: ['Recovery password copied', 'Password di ripristino copiata'], save_file: ['Save as a file', 'Salva come file'], done: ['Done', 'Fatto'],
  change: ['Change the PIN of the Vault', 'Cambia il PIN del Vault'], change_t: ['The new PIN holds for the Vault of SavOffice in every app. The recovery password keeps working.', 'Il nuovo PIN vale per il Vault di SavOffice in tutte le app. La password di ripristino continua a funzionare.'],
  forgot: ['I forgot the PIN', 'Ho dimenticato il PIN'], forgot_t: ['Type the recovery password (the 32 letters and digits shown when you made the Vault) and choose a new PIN: it will hold in every app.', 'Scrivi la password di ripristino (le 32 lettere e cifre mostrate quando hai creato il Vault) e scegli un nuovo PIN: varrà in tutte le app.'],
  changed: ['The PIN of the Vault has changed', 'Il PIN del Vault è cambiato'], save: ['Save', 'Salva'], cancel: ['Cancel', 'Annulla'],
  k_title: ['Fingerprint, face and passkeys', 'Impronta, volto e passkey'], k_title_a: ['Fingerprint or face', 'Impronta o volto'],
  k_open: ['Use fingerprint, face or passkey', 'Usa impronta, volto o passkey'], k_open_a: ['Use fingerprint or face', 'Usa impronta o volto'],
  k_set: ['Open without typing the PIN…', 'Apri senza digitare il PIN…'],
  k_t: ['A passkey opens the Vault in the place of the PIN, in every app of SavOffice: with the fingerprint or the face of this device (Touch ID, Face ID, Windows Hello), with your password manager or with a security key. The PIN keeps working everywhere.', 'Una passkey apre il Vault al posto del PIN, in tutte le app di SavOffice: con l’impronta o il volto di questo dispositivo (Touch ID, Face ID, Windows Hello), con il tuo gestore di password o con una chiave di sicurezza. Il PIN continua a valere ovunque.'],
  k_t_a: ['The fingerprint or the face opens the Vault in the place of the PIN, in this app and on this device. The PIN keeps working everywhere.', 'L’impronta o il volto aprono il Vault al posto del PIN, in questa app e su questo dispositivo. Il PIN continua a valere ovunque.'],
  k_first: ['First, the PIN of the Vault.', 'Prima, il PIN del Vault.'], k_next: ['Continue', 'Continua'],
  k_add: ['Add a passkey', 'Aggiungi una passkey'], k_remove: ['Remove', 'Rimuovi'], k_none_yet: ['No passkey yet.', 'Ancora nessuna passkey.'], k_made: ['Added on {date}', 'Aggiunta il {date}'],
  k_added: ['From now on this passkey opens the Vault too', 'Da ora anche questa passkey apre il Vault'], k_removed: ['That passkey no longer opens the Vault', 'Quella passkey non apre più il Vault'],
  k_on: ['Open with the fingerprint or the face', 'Apri con l’impronta o il volto'], k_on_done: ['From now on the fingerprint or the face opens the Vault here', 'Da ora l’impronta o il volto aprono il Vault qui'], k_off_done: ['Only the PIN opens the Vault here', 'Qui il Vault si apre solo con il PIN'],
  k_who: ['Anyone whose fingerprint or face is set up on that device, or who knows the code that unlocks it, may open your Vault there: use only devices of yours.', 'Chi ha l’impronta o il volto registrati su quel dispositivo, o ne conosce il codice di sblocco, potrebbe aprire lì il tuo Vault: usa solo dispositivi tuoi.'],
  k_who_a: ['Anyone whose fingerprint or face is set up on this device can open your Vault here. Adding one to the device turns this off.', 'Chi ha l’impronta o il volto registrati su questo dispositivo può aprire qui il tuo Vault. Se ne viene aggiunto uno al dispositivo, questa opzione si disattiva.'],
  k_cannot: ['This device or this browser cannot open the Vault with a fingerprint, a face or a passkey. In SavOffice for Windows and Linux, and on a Mac without Touch ID, use the PIN, or open the app in the browser.', 'Questo dispositivo o questo browser non può aprire il Vault con impronta, volto o passkey. In SavOffice per Windows e Linux, e su un Mac senza Touch ID, usa il PIN, oppure apri l’app nel browser.'],
  k_title_m: ['Touch ID', 'Touch ID'], k_open_m: ['Use Touch ID', 'Usa Touch ID'], k_on_m: ['Open with Touch ID', 'Apri con Touch ID'],
  k_t_m: ['Touch ID opens the Vault in the place of the PIN, in the apps of SavOffice on this Mac. The PIN keeps working everywhere, and it is asked again every 30 days.', 'Touch ID apre il Vault al posto del PIN, nelle app di SavOffice su questo Mac. Il PIN continua a valere ovunque, e viene chiesto di nuovo ogni 30 giorni.'],
  k_who_m: ['The key of the Vault stays on this Mac, encrypted with its keychain, and SavOffice gives it back only after Touch ID. Anyone whose fingerprint is set up on this Mac can open your Vault here: use it only on a Mac of yours. A new PIN turns it off.', 'La chiave del Vault resta su questo Mac, cifrata con il suo portachiavi, e SavOffice la usa solo dopo Touch ID. Chi ha l’impronta registrata su questo Mac può aprire qui il tuo Vault: usalo solo su un Mac tuo. Un nuovo PIN lo disattiva.'],
  k_on_done_m: ['From now on Touch ID opens the Vault on this Mac', 'Da ora Touch ID apre il Vault su questo Mac'],
  k_expired: ['Touch ID: 30 days have passed. Type the PIN once and it works again.', 'Touch ID: sono passati 30 giorni. Scrivi il PIN una volta e torna a funzionare.'],
  k_reason: ['open the Vault', 'aprire il Vault'], k_reason_on: ['use Touch ID for the Vault', 'usare Touch ID per il Vault'],
  key_here: ['Touch ID was turned on in another app of SavOffice: type the PIN once here, then Touch ID works here too.', 'Touch ID è stato attivato in un’altra app di SavOffice: scrivi qui il PIN una volta, poi Touch ID funziona anche qui.'],
  k_here: ['Touch ID: type the PIN once in this app, then it works here too.', 'Touch ID: scrivi il PIN una volta in questa app, poi funziona anche qui.'],
  key_expired: ['30 days have passed since the PIN: type it once, then Touch ID works again.', 'Sono passati 30 giorni dal PIN: scrivilo una volta, poi Touch ID torna a funzionare.'],
  key_gone_mac: ['The PIN of the Vault has changed: type it, then turn Touch ID on again.', 'Il PIN del Vault è cambiato: scrivilo, poi riattiva Touch ID.'],
  k_close: ['Close', 'Chiudi'], k_prompt: ['Open the Vault', 'Apri il Vault'], k_prompt_pin: ['Use the PIN', 'Usa il PIN'],
  key_have: ['This device already has a passkey of the Vault.', 'Questo dispositivo ha già una passkey del Vault.'], key_none: ['This passkey cannot open the Vault: the browser or the password manager does not support it (extension PRF). Try another browser or another place to keep it.', 'Questa passkey non può aprire il Vault: il browser o il gestore di password non lo supporta (estensione PRF). Prova un altro browser o un altro posto in cui salvarla.'],
  key_failed: ['It did not work: use the PIN, or try again.', 'Non ha funzionato: usa il PIN, o riprova.'], key_gone: ['The fingerprints or faces of this device have changed: type the PIN, then set it up again.', 'Le impronte o i volti di questo dispositivo sono cambiati: digita il PIN, poi attivala di nuovo.'], vault_passkeys_full: ['There are already 20 passkeys: remove one first.', 'Ci sono già 20 passkey: prima rimuovine una.'],
  new_rec: ['New recovery password', 'Nuova password di ripristino'], new_rec_t: ['A new recovery password is made and shown once; the old one stops working.', 'Viene creata una nuova password di ripristino, mostrata una sola volta; quella vecchia smette di funzionare.'],
};

export function vaultUi(ui, { lang, email }) {
  const { h, btn, primary, dialog, toast, errText, copyText, segmented } = ui;
  const t = (k, v = {}) => T[k][lang() === 'it' ? 1 : 0].replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
  const stack = (...kids) => h('div', { style: 'display:grid;gap:.9rem' }, kids);
  const small = (text) => h('small', { style: 'color:var(--sav-color-text-muted);line-height:1.45' }, text);
  const pinField = (label, n) => h('sav-otp', { label, length: n, type: 'numeric', mask: true, style: 'justify-self:start;max-width:100%' });
  const pinOk = (v, n) => new RegExp(`^\\d{${n}}$`).test(v || '');
  const digitsChoice = (fields, onpick) => segmented(t('len'), 6, [6, 8].map((n) => [n, '=' + t('digits', { n }), t('digits', { n })]), (v) => { for (const f of fields) f.setAttribute('length', v); onpick(+v); }, { show: true });
  const errBox = () => { const b = h('sav-alert', { variant: 'danger', hidden: true }); b.say = (m) => { b.textContent = m || ''; b.hidden = !m; return false; }; return b; };

  /** The recovery password, shown once: the window closes only when the person says they kept it. */
  function showRecovery(code) {
    return new Promise((res) => {
      const kept = h('sav-checkbox', {}, t('rec_kept')), err = errBox();
      const file = () => {
        const u = URL.createObjectURL(new Blob([`${t('rec_file', { email: email() })}\n\n${code}\n`], { type: 'text/plain' })), a = h('a', { href: u, download: 'savoffice-vault-recovery-password.txt' });
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
      };
      const d = dialog({ title: t('rec_title'), width: '32rem', cls: 'keep', onclose: res,
        body: stack(h('p', t('rec_text')), h('code', { style: 'display:block;padding:.9rem 1rem;border-radius:12px;background:var(--sav-color-surface-2);border:1px dashed var(--sav-color-border);font:600 1.05rem/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.04em;text-align:center;word-break:break-all;user-select:all;-webkit-user-select:all' }, code),
          h('div', { style: 'display:flex;gap:.5rem;flex-wrap:wrap' }, btn(t('copy'), { icon: 'copy', size: 'sm', onclick: () => copyText(code, t('copied')) }), btn(t('save_file'), { icon: 'download', size: 'sm', onclick: file })),
          h('sav-alert', { variant: 'warning' }, t('rec_warn')), kept, err),
        actions: [{ label: t('done'), primary: true, run: () => (kept.checked ? undefined : err.say(t('e_kept'))) }] });
      d.setAttribute('persistent', '');
      d.setAttribute('no-close', '');
      // SavComponents still draws the cross of a no-close dialog, and Escape closes it: neither here
      d.append(h('style', 'sav-dialog[no-close]::part(close-button) { display: none; }'));
      d.addEventListener('sav-request-close', (e) => { if (e.target === d) e.preventDefault(); });
    });
  }

  function setupBox({ why, opened, done }) {
    let digits = 6;
    const pin = pinField(t('pin'), digits), again = pinField(t('pin_again'), digits), err = errBox();
    const sure = h('sav-checkbox', {}, t('sure')), keep = h('sav-switch', { checked: wish() || null }, t('remember'));
    const go = primary(t('create'), { icon: 'lock', block: true, onclick: async () => {
      err.say('');
      if (!pinOk(pin.value, digits)) return err.say(t('e_short', { n: digits }));
      if (pin.value !== again.value) return err.say(t('e_differ'));
      if (!sure.checked) return err.say(t('e_sure'));
      let r, failed = null, kept = 0;
      try { r = await makeVault(pin.value, digits); } catch (e) {
        if (e.code === 'vault_exists') return void done?.(); // made meanwhile in another page: its PIN is asked
        return err.say(errText(e));
      }
      try {
        wish(!!keep.checked);
        if (keep.checked) { const had = V.K, until = V.rememberUntil; V.K ||= await keysOf(r.mk); await remember(r.mk); kept = V.rememberUntil; if (!had) { V.K = null; V.rememberUntil = until; } }
        await opened?.(r.mk, kept);
      } catch (e) { failed = e; } finally { r.mk.fill(0); }
      await showRecovery(r.code); // before anything else: it is the only time it can be seen
      toast(t('ready'), 'success');
      if (failed) toast(errText(failed), 'danger');
      done?.();
      return undefined;
    } });
    const box = stack(h('sav-alert', { variant: 'neutral', appearance: 'soft' }, h('sav-icon', { name: 'lock', slot: 'icon' }), h('b', t('one')), h('div', { style: 'font-size:.88rem;line-height:1.45;margin-top:.2rem' }, t('one_t'))),
      why ? h('p', { style: 'margin:0' }, why) : null, digitsChoice([pin, again], (n) => { digits = n; }), pin, again, small(t('pin_help')), small(t('next')), sure, keep, err, go);
    box.focusPin = () => setTimeout(() => pin.focus?.(), 120);
    return box;
  }
  const setupDialog = ({ why, opened } = {}) => new Promise((res) => {
    let ok = false;
    const box = setupBox({ why, opened, done: () => { ok = true; d.hide(); } });
    const d = dialog({ title: t('title'), width: '30rem', body: box, actions: [{ label: t('cancel') }], onclose: () => res(ok) });
    box.focusPin();
  });

  /** Changes what wraps the master key (body: a new PIN or recovery password); a Vault remembered in this browser is remembered again (the server forgets it). */
  async function rekey(st, mk, body) {
    const had = V.K, until = V.rememberUntil, was = await recall();
    was?.mk.fill(0);
    try {
      V.K ||= await keysOf(mk);
      await vapi('vault.rekey', body);
      if (st.reset) await vapi('vault.keep', {}).catch(() => {});
      if (was || until) await remember(mk);
    } finally { if (!had) { V.K = null; V.rememberUntil = 0; } else touch(); }
  }
  async function state() {
    if (!subtle) return null;
    try { const st = await vapi('vault.state'); if (st.setup) return st; toast(t('e_none'), 'neutral'); } catch (e) { toast(errText(e), 'danger'); }
    return null;
  }
  const digitsOf = (st) => ([6, 8].includes(st.key?.digits) ? st.key.digits : 6);
  /** The master key from what was typed, or null (said in err). */
  async function master(st, value, rec, err) {
    const v = String(value || '').trim();
    const mk = rec ? await masterFromRecovery(st, v) : pinOk(v, digitsOf(st)) ? await masterFrom(st, v) : null;
    if (!mk) { await new Promise((r) => setTimeout(r, 800)); err.say(t(rec ? 'e_wrong_rec' : 'e_wrong')); }
    return mk;
  }

  /** A new PIN, with the one of now or (forgot) the recovery password: true when it changed. */
  async function newPin({ forgot = false } = {}) {
    const st = await state();
    if (!st) return false;
    return new Promise((res) => {
      let digits = 6, ok = false;
      const now = forgot ? h('sav-input', { label: t('rec'), placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX', autocomplete: 'off', spellcheck: 'false' }) : pinField(t('pin_now'), digitsOf(st));
      const pin = pinField(t('pin_new'), digits), again = pinField(t('pin_again'), digits), err = errBox();
      const d = dialog({ title: t(forgot ? 'forgot' : 'change'), width: '30rem', onclose: () => res(ok),
        body: stack(h('p', t(forgot ? 'forgot_t' : 'change_t')), now, forgot ? null : h('div', btn(t('forgot'), { size: 'sm', appearance: 'ghost', icon: 'key', onclick: () => { d.hide(); setTimeout(() => newPin({ forgot: true }), 300); } })),
          digitsChoice([pin, again], (n) => { digits = n; }), pin, again, small(t('pin_help')), err),
        actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => {
          err.say('');
          if (!pinOk(pin.value, digits)) return err.say(t('e_short', { n: digits }));
          if (pin.value !== again.value) return err.say(t('e_differ'));
          const mk = await master(st, now.value, forgot, err);
          if (!mk) return false;
          try { await rekey(st, mk, await pinWrap(pin.value, digits, mk)); } finally { mk.fill(0); }
          ok = true;
          toast(t('changed'), 'success');
          return undefined;
        } }] });
      setTimeout(() => now.focus?.(), 120);
    });
  }
  async function newRecoveryPassword() {
    const st = await state();
    if (!st) return;
    const now = pinField(t('pin_now'), digitsOf(st)), err = errBox();
    let code = '';
    dialog({ title: t('new_rec'), width: '28rem', body: stack(h('p', t('new_rec_t')), now, err), onclose: () => { if (code) showRecovery(code); },
      actions: [{ label: t('cancel') }, { label: t('new_rec'), primary: true, run: async () => {
        err.say('');
        const mk = await master(st, now.value, false, err);
        if (!mk) return false;
        try { const r = await newRecovery(mk); await rekey(st, mk, { wrapRecovery: r.wrap }); code = r.code; } finally { mk.fill(0); }
        return undefined;
      } }] });
    setTimeout(() => now.focus?.(), 120);
  }

  // ---------------------------------------------------------------- the fingerprint, the face, the passkeys (vaultkeys.js)

  // the icon of it, in the apps that do not have it among theirs (Lucide)
  window.Sav?.registerIcon?.('fingerprint', '<path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/>');
  const keyErr = (e) => (T[e?.code] ? t(e.code) : errText(e));
  const prompt = (on) => ({ title: t('k_prompt'), cancel: t('k_prompt_pin'), reason: t(on ? 'k_reason_on' : 'k_reason') });
  let asking = false; // one window of the system at a time

  /** The fingerprint or the passkey, then open(mk): true when it went well; what went wrong is said. */
  async function openWithKey(st, open) {
    if (asking) return false;
    asking = true;
    try {
      const mk = await masterFromKeys(st, email(), prompt());
      if (!mk) return false;
      try { await open(mk); } finally { mk.fill(0); }
      return true;
    } catch (e) { toast(keyErr(e), 'danger'); return false; } finally { asking = false; }
  }
  async function openNow(st, open) { return (await keysState(st, email())).can ? openWithKey(st, open) : false; }

  function quick(st, open) {
    const box = h('div', { hidden: true });
    const draw = async () => {
      const s = await keysState(st, email());
      box.hidden = !s.kind;
      if (!s.kind) return;
      if (s.expired || s.here) return void box.replaceChildren(small(t(s.here ? 'k_here' : 'k_expired')));
      const b = s.can ? btn(t(s.kind === 'android' ? 'k_open_a' : s.kind === 'mac' ? 'k_open_m' : 'k_open'), { icon: 'fingerprint', size: 'sm', variant: 'primary', appearance: 'soft', onclick: async () => { if (!(await openWithKey(st, open))) draw(); } })
        : btn(t('k_set'), { icon: 'fingerprint', size: 'sm', appearance: 'ghost', onclick: async () => { await keys(); try { Object.assign(st, await vapi('vault.state')); } catch { /* as it was */ } draw(); } });
      box.replaceChildren(b);
    };
    draw();
    return box;
  }

  /** The PIN (or the fingerprint or a passkey already there), then run(mk) while the dialog of keys() is open. */
  function askMaster(st, title) {
    return new Promise((res) => {
      let out = null;
      const now = pinField(t('pin'), digitsOf(st)), err = errBox();
      const d = dialog({ title, width: '28rem', onclose: () => res(out), body: stack(h('p', t('k_first')), now, err),
        actions: [{ label: t('cancel') }, { label: t('k_next'), primary: true, run: async () => { err.say(''); out = await master(st, now.value, false, err); return out ? undefined : false; } }] });
      now.addEventListener('sav-complete', () => d.primary?.click());
      setTimeout(() => now.focus?.(), 120);
    });
  }
  /** Something asked to the server with the proof of the Vault, also where the Vault is not open in this page. */
  async function proven(mk, run) {
    const had = V.K, until = V.rememberUntil;
    try { V.K ||= await keysOf(mk); return await run(); } finally { if (!had) { V.K = null; V.rememberUntil = until; } }
  }
  async function keys() {
    const st = await state();
    if (!st) return;
    const kind = await keysKind(), mac = kind === 'mac', android = kind === 'android' || mac, title = t(mac ? 'k_title_m' : android ? 'k_title_a' : 'k_title');
    let list = st.key.passkeys || [];
    if (!kind && !list.length) return void dialog({ title, width: '28rem', body: h('p', t('k_cannot')), actions: [{ label: t('k_close'), primary: true }] });
    const mk = await askMaster(st, title);
    if (!mk) return;
    const err = errBox(), body = h('div');
    const doing = (run) => async () => { err.say(''); try { await run(); } catch (e) { if (e.code !== 'key_cancelled') err.say(keyErr(e)); } await draw(); };
    const row = (p) => h('div', { style: 'display:flex;align-items:center;gap:.8rem;padding:.7rem 0;border-bottom:1px solid var(--sav-color-border)' }, h('sav-icon', { name: 'fingerprint' }),
      h('div', { style: 'flex:1;min-width:0' }, h('b', { style: 'display:block;overflow-wrap:anywhere' }, p.name), small(t('k_made', { date: new Date(p.created).toLocaleDateString((lang() === 'it' ? 'it-IT' : 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric' }) }))),
      btn(t('k_remove'), { size: 'sm', appearance: 'ghost', variant: 'danger', onclick: doing(async () => { list = await proven(mk, () => removePasskey(p)); toast(t('k_removed'), 'success'); }) }));
    async function draw() {
      if (android) {
        const on = await bioOn(st, email()), sw = h('sav-switch', { checked: on || null }, t(mac ? 'k_on_m' : 'k_on'));
        sw.addEventListener('change', doing(async () => {
          if (sw.checked) { await bioKeep(st, mk, email(), prompt(true)); toast(t(mac ? 'k_on_done_m' : 'k_on_done'), 'success'); } else { await bioForget(); toast(t('k_off_done'), 'success'); }
        }));
        body.replaceChildren(stack(h('p', t(mac ? 'k_t_m' : 'k_t_a')), sw, small(t(mac ? 'k_who_m' : 'k_who_a'))));
        return;
      }
      body.replaceChildren(stack(h('p', t('k_t')), list.length ? h('div', list.map(row)) : small(t('k_none_yet')),
        kind ? h('div', btn(t('k_add'), { icon: 'fingerprint', variant: 'primary', appearance: 'soft', onclick: doing(async () => { list = await proven(mk, () => addPasskey({ key: { ...st.key, passkeys: list } }, mk, email())); toast(t('k_added'), 'success'); }) })) : small(t('k_cannot')), small(t('k_who'))));
    }
    await draw();
    await new Promise((res) => { dialog({ title, width: '32rem', body: [body, err], onclose: res, actions: [{ label: t('done'), primary: true }] }); });
    mk.fill(0);
  }

  return { setupBox, setupDialog, newPin, newRecoveryPassword, keys, openNow, quick };
}
