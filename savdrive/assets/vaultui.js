/**
 * The Vault of SavOffice made and looked after without leaving the app: creating it (PIN and recovery password), a new PIN, a
 * new recovery password. Shared by the apps that use the Vault next to SavDrive (SavMail, SavPhotos, SavAuthenticator), so
 * nobody is sent to SavDrive for it; SavDrive has its own page (vault.js). The Vault is one for the account: every screen says
 * that what is made or changed here holds in all the apps.
 *
 *   const vu = vaultUi(ui, { lang, email });    ui: the ui.js of the app (h, btn, primary, put, dialog, toast, errText…)
 *   vu.setupBox({ why, opened, done })          an element: the form that creates the Vault; opened(mk, until) gets the master key
 *                                               (wiped right after) and until when it is remembered (0: not), done() when the recovery password has been kept
 *   vu.setupDialog({ why, opened })             the same in a dialog: a promise, true when the Vault was made
 *   vu.newPin({ forgot })                       a dialog: the PIN now (or the recovery password), then the new one
 *   vu.newRecoveryPassword()                    a dialog: the PIN, then the new recovery password shown once
 *
 * Nothing in clear leaves the browser: the keys are made and wrapped by vaultcore.js, as in SavDrive.
 */
import { V, keysOf, makeVault, masterFrom, masterFromRecovery, newRecovery, pinWrap, recall, remember, subtle, touch, vapi, wish } from './vaultcore.js';

const T = {
  title: ['Create your SavOffice Vault', 'Crea il tuo Vault di SavOffice'],
  one: ['One Vault for all of SavOffice', 'Un solo Vault per tutto SavOffice'],
  one_t: ['It is not only for this app: with the same PIN it opens the Vault of SavDrive, the Vault albums of SavPhotos, the codes of SavAuthenticator and the mailboxes of SavMail.', 'Non vale solo per questa app: con lo stesso PIN si aprono il Vault di SavDrive, gli album nel Vault di SavPhotos, i codici di SavAuthenticator e le caselle di SavMail.'],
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
    const sure = h('sav-checkbox', {}, t('sure')), keep = h('sav-checkbox', { checked: wish() || null }, t('remember'));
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

  return { setupBox, setupDialog, newPin, newRecoveryPassword };
}
