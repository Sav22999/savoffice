/*
 * SavOffice — the second step of signing in with email and password, in the page: the window that asks for it (second) and
 * the one that sets it up (manage). Loaded by identity.js only when one of them is needed; the server side, and what the
 * second step is, are in twostep.php. kit: the pieces of identity.js (call, open, el, button, field…).
 */
const TEXT = {
    it: {
        ask: 'Conferma che sei tu',
        ask_key: 'Usa la tua passkey o la chiave di sicurezza.',
        ask_totp: 'Scrivi il codice di 6 cifre della tua app per i codici.',
        ask_code: 'Scrivi uno dei tuoi codici di recupero. Ognuno vale una volta sola.',
        ask_none: 'In questa app le passkey non funzionano: usa un codice di recupero.',
        f_totp: 'Codice di 6 cifre',
        f_code: 'Codice di recupero',
        go: 'Continua',
        go_key: 'Usa la passkey',
        to_key: 'Usa la passkey',
        to_totp: 'Usa il codice dell’app',
        to_code: 'Usa un codice di recupero',
        cancel: 'Annulla',
        close: 'Chiudi',
        title: 'Verifica in due passaggi',
        pw_t: 'Prima, la password del tuo account SavOffice.',
        pw: 'Password',
        no_pw: 'La verifica in due passaggi protegge l’accesso con email e password, e il tuo account non ha una password: entri con SavAccount. La verifica si attiva lì, nelle impostazioni di SavAccount.',
        off_t: 'Quando entri con email e password, SavOffice ti chiederà anche una seconda conferma. Scegli come darla: puoi attivare anche entrambi i modi.',
        on_t: 'Attiva: quando entri con email e password, SavOffice ti chiede anche una seconda conferma.',
        sav: 'Se entri con SavAccount questa verifica non viene chiesta: vale quella di SavAccount.',
        totp: 'App per i codici',
        totp_t: 'Un codice di 6 cifre che cambia ogni 30 secondi. Funziona su tutti i dispositivi.',
        keys: 'Passkey',
        keys_t: 'L’impronta o il volto del dispositivo, oppure una chiave di sicurezza.',
        keys_no: 'In questa app non si possono creare: apri SavOffice nel browser.',
        key_only: 'Le passkey non funzionano nelle app per Android e per computer: lì servirà un codice. Attiva anche l’app per i codici.',
        rec: 'Codici di recupero',
        rec_t: 'Ne restano {n}. Servono se perdi il telefono o la passkey.',
        rec_new: 'Creane di nuovi',
        add: 'Aggiungi',
        remove: 'Rimuovi',
        sure: 'Premi di nuovo per confermare.',
        sure_off: 'È l’ultimo modo: la verifica in due passaggi verrà disattivata. Premi di nuovo per confermare.',
        sure_rec: 'I codici di recupero di prima non varranno più. Premi di nuovo per confermare.',
        off: 'Disattiva la verifica',
        off_sure: 'Per entrare basteranno email e password. Premi di nuovo per confermare.',
        made: 'creata il {d}',
        used: 'usata il {d}',
        qr_t: 'Inquadra questo codice con la tua app per i codici, oppure scrivi la chiave a mano. Poi digita il codice che l’app mostra.',
        qr_alt: 'Codice QR per l’app dei codici',
        secret: 'Chiave',
        qr_loop: 'Se la tieni solo in SavAuthenticator, per aprire SavAuthenticator ti servirebbe il codice che sta lì dentro. Aggiungila anche a un’altra app, o tieni i codici di recupero fuori da SavOffice.',
        confirm: 'Attiva',
        codes_h: 'I tuoi codici di recupero',
        codes_t: 'Li vedi solo adesso. Conservali fuori da SavOffice (su carta o in un gestore di password): ognuno ti fa entrare una volta se non hai più il telefono o la passkey.',
        copy: 'Copia',
        copied: 'Copiati.',
        save: 'Salva come file',
        file: 'SavOffice: codici di recupero di {email}. Ognuno vale una volta sola.',
        kept: 'Li ho conservati in un posto sicuro',
        done: 'Fatto',
        back: 'Indietro',
        e_second_wrong: 'Codice non corretto, o già usato. Aspetta il prossimo e riprova.',
        e_code_wrong: 'Codice di recupero non corretto, o già usato.',
        e_second_wait: 'Troppi codici sbagliati. Riprova tra un’ora, oppure usa una passkey o un codice di recupero.',
        e_second_expired: 'Il tempo è scaduto. Ricomincia.',
        e_key_failed: 'La passkey non ha funzionato. Riprova.',
        e_key_closed: 'Passkey annullata. Puoi riprovare.',
        e_key_have: 'Questo dispositivo ha già una passkey per il tuo account.',
        e_key_full: 'Hai già 10 passkey: rimuovine una.',
        e_email_unverified: 'Prima conferma il tuo indirizzo email.',
    },
    en: {
        ask: 'Confirm it is you',
        ask_key: 'Use your passkey or your security key.',
        ask_totp: 'Type the 6-digit code of your authenticator app.',
        ask_code: 'Type one of your recovery codes. Each one works once.',
        ask_none: 'Passkeys do not work in this app: use a recovery code.',
        f_totp: '6-digit code',
        f_code: 'Recovery code',
        go: 'Continue',
        go_key: 'Use the passkey',
        to_key: 'Use the passkey',
        to_totp: 'Use the code of the app',
        to_code: 'Use a recovery code',
        cancel: 'Cancel',
        close: 'Close',
        title: 'Two-step verification',
        pw_t: 'First, the password of your SavOffice account.',
        pw: 'Password',
        no_pw: 'Two-step verification protects signing in with email and password, and your account has no password: you sign in with SavAccount. Turn it on there, in the settings of SavAccount.',
        off_t: 'When you sign in with email and password, SavOffice will ask for a second confirmation too. Choose how to give it: you can turn on both ways.',
        on_t: 'On: when you sign in with email and password, SavOffice asks for a second confirmation too.',
        sav: 'Signing in with SavAccount does not ask for it: the verification of SavAccount counts there.',
        totp: 'Authenticator app',
        totp_t: 'A 6-digit code that changes every 30 seconds. It works on every device.',
        keys: 'Passkeys',
        keys_t: 'The fingerprint or the face of your device, or a security key.',
        keys_no: 'They cannot be made in this app: open SavOffice in a browser.',
        key_only: 'Passkeys do not work in the apps for Android and for computers: a code is needed there. Turn on the authenticator app too.',
        rec: 'Recovery codes',
        rec_t: '{n} left. They are for when you lose your phone or your passkey.',
        rec_new: 'Make new ones',
        add: 'Add',
        remove: 'Remove',
        sure: 'Press again to confirm.',
        sure_off: 'It is the last way: two-step verification will be turned off. Press again to confirm.',
        sure_rec: 'The recovery codes you have now will stop working. Press again to confirm.',
        off: 'Turn it off',
        off_sure: 'Email and password will be enough to sign in. Press again to confirm.',
        made: 'made on {d}',
        used: 'used on {d}',
        qr_t: 'Scan this code with your authenticator app, or type the key by hand. Then type the code the app shows.',
        qr_alt: 'QR code for the authenticator app',
        secret: 'Key',
        qr_loop: 'If you keep it only in SavAuthenticator, opening SavAuthenticator would need the code that is in there. Add it to another app too, or keep your recovery codes outside SavOffice.',
        confirm: 'Turn on',
        codes_h: 'Your recovery codes',
        codes_t: 'You see them only now. Keep them outside SavOffice (on paper or in a password manager): each one lets you in once when you no longer have your phone or your passkey.',
        copy: 'Copy',
        copied: 'Copied.',
        save: 'Save as a file',
        file: 'SavOffice: recovery codes of {email}. Each one works once.',
        kept: 'I have kept them somewhere safe',
        done: 'Done',
        back: 'Back',
        e_second_wrong: 'Wrong code, or already used. Wait for the next one and try again.',
        e_code_wrong: 'Wrong recovery code, or already used.',
        e_second_wait: 'Too many wrong codes. Try again in an hour, or use a passkey or a recovery code.',
        e_second_expired: 'Time is over. Start again.',
        e_key_failed: 'The passkey did not work. Try again.',
        e_key_closed: 'Passkey cancelled. You can try again.',
        e_key_have: 'This device already has a passkey for your account.',
        e_key_full: 'You already have 10 passkeys: remove one.',
        e_email_unverified: 'Confirm your email address first.',
    },
};
const texts = (kit) => (k, v = {}) => ((TEXT[kit.lang()] || TEXT.en)[k] || k).replace(/\{(\w+)\}/g, (m, x) => v[x] ?? m);
const failText = (kit, t, e) => { const s = t('e_' + e.code); return s === 'e_' + e.code ? kit.errText(e) : s; };
const oops = (code) => Object.assign(new Error(code), { code });

// ---------------------------------------------------------------- passkeys

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const ids = (list) => (list || []).map((c) => ({ ...c, id: bytes(c.id) }));
/** Browsers only: the apps for Android (a WebView) and for the computer have no passkeys. */
const canKeys = () => !window.SavOfficeDesktop && !window.SavOfficeAndroid && !!window.PublicKeyCredential && !!navigator.credentials?.get;

async function ceremony(run) {
    try { return await run(); } catch (e) { throw oops(e?.name === 'InvalidStateError' ? 'key_have' : e?.name === 'NotAllowedError' || e?.name === 'AbortError' ? 'key_closed' : 'key_failed'); }
}
async function useKey(o) {
    const c = await ceremony(() => navigator.credentials.get({ publicKey: { ...o, challenge: bytes(o.challenge), allowCredentials: ids(o.allowCredentials) } })), r = c.response;
    return { id: b64u(c.rawId), client: b64u(r.clientDataJSON), auth: b64u(r.authenticatorData), signature: b64u(r.signature) };
}
async function makeKey(o) {
    const c = await ceremony(() => navigator.credentials.create({ publicKey: { ...o, challenge: bytes(o.challenge), user: { ...o.user, id: bytes(o.user.id) }, excludeCredentials: ids(o.excludeCredentials) } })), r = c.response;
    const key = r.getPublicKey?.();
    if (!key) throw oops('key_failed');
    return { id: b64u(c.rawId), client: b64u(r.clientDataJSON), auth: b64u(r.getAuthenticatorData()), key: b64u(key), transports: r.getTransports?.() || [] };
}
/** A name people recognise in the list: the system and the browser. */
function deviceName() {
    const u = navigator.userAgent, has = (re) => re.test(u);
    const system = has(/iPhone/) ? 'iPhone' : has(/iPad/) || (has(/Macintosh/) && navigator.maxTouchPoints > 1) ? 'iPad' : has(/Macintosh/) ? 'Mac' : has(/Windows/) ? 'Windows' : has(/Android/) ? 'Android' : has(/CrOS/) ? 'ChromeOS' : has(/Linux/) ? 'Linux' : '';
    const browser = has(/Edg/) ? 'Edge' : has(/OPR\//) ? 'Opera' : has(/Firefox|FxiOS/) ? 'Firefox' : has(/Chrome|CriOS/) ? 'Chrome' : has(/Safari/) ? 'Safari' : '';
    return [system, browser].filter(Boolean).join(' · ') || 'Passkey';
}

// ---------------------------------------------------------------- asking for the second step

/**
 * Draws in w.body the way to prove the second step that fits: the passkey (asked by itself the first time), the code of the
 * app, a recovery code. route: auth.2fa.verify or auth.2fa.prove; done(answer); cancel().
 */
function prover(kit, w, step, { route, done, cancel }) {
    const { el, button, field, message, say, busy, call } = kit, t = texts(kit);
    const keys = step.key && canKeys();
    let over = false;
    const send = async (b, body, m) => {
        say(m, '');
        try { const d = await busy(b, () => call(route, body)); over = true; done(d); } catch (e) {
            if (e.data?.step) step = e.data.step;
            if (e.code === 'second_expired') {
                over = true;
                return w.body.replaceChildren(el('p', {}, t('e_second_expired')), el('div', { class: 'idl-row' }, button(t('close'), cancel, 'main')));
            }
            say(m, e.code === 'second_wrong' && body.method === 'code' ? t('e_code_wrong') : failText(kit, t, e));
        }
    };
    const others = (now) => el('div', { class: 'idl-ways' },
        now !== 'key' && keys ? button(t('to_key'), () => byKey(true), 'plain') : null,
        now !== 'totp' && step.totp ? button(t('to_totp'), () => byCode('totp'), 'plain') : null,
        now !== 'code' && step.codes ? button(t('to_code'), () => byCode('code'), 'plain') : null);
    const stop = () => button(t('cancel'), cancel);
    function byKey(now) {
        const m = message();
        const go = button(t('go_key'), press, 'main');
        async function press() {
            say(m, '');
            let credential;
            try { credential = await busy(go, () => useKey(step.key)); } catch (e) { if (!over && m.isConnected) say(m, failText(kit, t, e)); return; }
            if (!over && m.isConnected) await send(go, { method: 'key', credential }, m);
        }
        w.body.replaceChildren(el('p', {}, t('ask_key')), m, el('div', { class: 'idl-row' }, stop(), go), others('key'));
        go.focus();
        if (now) press();
    }
    function byCode(kind) {
        const m = message(), totp = kind === 'totp';
        const c = el('input', totp ? { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 7, class: 'idl-code', required: true } : { autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: 20, placeholder: 'XXXX-XXXX-XXXX', class: 'idl-code', required: true });
        const go = el('button', { type: 'submit', class: 'idl-b main' }, t('go'));
        const run = async () => {
            if (go.disabled || !c.value.trim()) return;
            await send(go, { method: kind, code: c.value }, m);
            if (!over && c.isConnected) c.select();
        };
        // the sixth digit sends it, as everywhere in SavOffice
        if (totp) c.addEventListener('input', () => { if (c.value.replace(/\D/g, '').length === 6) run(); });
        w.body.replaceChildren(el('p', {}, t('ask_' + kind)), el('form', { novalidate: true, onsubmit: (e) => { e.preventDefault(); run(); } }, field(t('f_' + kind), c), m, el('div', { class: 'idl-row' }, stop(), go)), others(kind));
        c.focus();
    }
    if (keys) byKey(true);
    else if (step.totp) byCode('totp');
    else { byCode('code'); if (step.key && !canKeys()) w.body.firstElementChild.textContent = t('ask_none'); }
}

/**
 * The second step of a sign-in: answer is {error: "second_step", step} of the API. Resolves with the answer the sign-in
 * would have had ({ok, user, csrf}); when the window is closed onCancel() (otherwise back to the page of the sign-in: whoever
 * called is still waiting for a session that does not come).
 */
export function second(kit, answer, { onCancel } = {}) {
    return new Promise((res, rej) => {
        let ended = false;
        const t = texts(kit);
        const w = kit.open(t('ask'), () => {
            if (ended) return;
            ended = true;
            if (onCancel) { onCancel(); return rej(oops('second_cancelled')); }
            // the link of an email works once: back to the page of the sign-in (SavPresentations has it in the query), not to it
            if (/^#\/(reset|verify)\b/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search + '#/signin');
            else if (/[?&](reset|verify)=/.test(location.search)) history.replaceState(null, '', location.pathname + '?signin=login');
            location.reload();
        });
        prover(kit, w, answer.step, { route: 'auth.2fa.verify', done: (d) => { ended = true; w.close(); res(d); }, cancel: () => w.close() });
    });
}

// ---------------------------------------------------------------- setting it up

export async function manage(kit) {
    const { el, button, field, message, say, busy, call, open } = kit, t = texts(kit);
    let me;
    try { me = await call('auth.2fa'); } catch (e) { return kit.note(failText(kit, t, e)); }
    const w = open(t('title'));
    const close = () => w.close();
    if (!me.password) return void w.body.append(el('p', {}, t('no_pw')), el('div', { class: 'idl-row' }, button(t('close'), close, 'main')));
    let state = me;
    const day = (iso) => (iso ? new Date(iso).toLocaleDateString(kit.lang(), { day: 'numeric', month: 'long', year: 'numeric' }) : '');

    // the password first (and the second step, when there is one already)
    (function password() {
        const m = message(), pw = el('input', { type: 'password', autocomplete: 'current-password', required: true });
        const go = el('button', { type: 'submit', class: 'idl-b main' }, t('go'));
        w.body.replaceChildren(el('p', {}, t('pw_t')), el('form', { novalidate: true, onsubmit: async (e) => {
            e.preventDefault();
            if (go.disabled || !pw.value) return;
            say(m, '');
            try {
                const d = await busy(go, () => call('auth.2fa.open', { password: pw.value }));
                state = d.state;
                if (d.step) prover(kit, w, d.step, { route: 'auth.2fa.prove', done: (x) => { state = x.state; home(); }, cancel: close }); else home();
            } catch (x) { say(m, failText(kit, t, x)); }
        } }, field(t('pw'), pw), m, el('div', { class: 'idl-row' }, button(t('cancel'), close), go)));
        pw.focus();
    })();

    /** A button that asks to be pressed twice: what it ends is said first. */
    const twice = (label, text, run, m, kind = '') => button(label, async (e) => {
        const b = e.currentTarget;
        if (!b.dataset.sure) { b.dataset.sure = '1'; return say(m, text()); }
        delete b.dataset.sure;
        say(m, '');
        try { await busy(b, run); } catch (x) { failed(x, m); }
    }, kind);
    function failed(e, m) {
        if (e.code === 'second_expired') return w.body.replaceChildren(el('p', {}, t('e_second_expired')), el('div', { class: 'idl-row' }, button(t('close'), close, 'main')));
        say(m, failText(kit, t, e));
    }
    const take = (d) => { state = d.state; if (d.recovery) codes(d.recovery); else home(); };

    function home() {
        const m = message(), last = () => (state.totp ? 1 : 0) + state.keys.length === 1;
        const sure = () => t(last() ? 'sure_off' : 'sure');
        const row = (title, text, ...act) => el('div', { class: 'idl-m' }, el('div', {}, el('b', {}, title), el('small', {}, text)), act);
        const addKey = button(t('add'), async () => {
            say(m, '');
            try {
                await busy(addKey, async () => {
                    const { options } = await call('auth.2fa.key.start', {});
                    take(await call('auth.2fa.key.add', { credential: await makeKey(options), name: deviceName() }));
                });
            } catch (e) { failed(e, m); }
        });
        w.body.replaceChildren(
            el('p', {}, t(state.on ? 'on_t' : 'off_t')),
            row(t('totp'), t('totp_t'), state.totp ? twice(t('remove'), sure, async () => take(await call('auth.2fa.totp.off', {})), m) : button(t('add'), (e) => busy(e.currentTarget, app).catch((x) => failed(x, m)))),
            row(t('keys'), t(canKeys() ? 'keys_t' : 'keys_no'), canKeys() ? addKey : null),
            ...state.keys.map((k) => el('div', { class: 'idl-m idl-sub' }, el('div', {}, el('b', {}, k.name), el('small', {}, k.used ? t('used', { d: day(k.used) }) : t('made', { d: day(k.created) }))), twice(t('remove'), sure, async () => take(await call('auth.2fa.key.remove', { id: k.id })), m))),
            ...(state.on ? [row(t('rec'), t('rec_t', { n: state.codes }), twice(t('rec_new'), () => t('sure_rec'), async () => take(await call('auth.2fa.codes', {})), m))] : []),
            ...(state.on && !state.totp ? [el('p', { class: 'idl-note' }, t('key_only'))] : []),
            el('p', { class: 'idl-note' }, t('sav')), m,
            el('div', { class: 'idl-row' }, state.on ? twice(t('off'), () => t('off_sure'), async () => take(await call('auth.2fa.off', {})), m, 'bad') : null, button(t('close'), close, 'main')));
    }

    /** The app with the codes: its secret as a QR code and in letters, kept only after a right code. */
    async function app() {
        const d = await call('auth.2fa.totp.start', {});
        const m = message(), c = el('input', { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 7, class: 'idl-code', required: true });
        const go = el('button', { type: 'submit', class: 'idl-b main' }, t('confirm'));
        const pic = el('div', { class: 'idl-qr', role: 'img', 'aria-label': t('qr_alt') });
        kit.qr(d.uri).then((svg) => { pic.innerHTML = svg; }).catch(() => pic.remove());
        w.body.replaceChildren(el('p', {}, t('qr_t')), pic, el('p', { class: 'idl-secret' }, el('small', {}, t('secret')), el('code', {}, d.secret.match(/.{1,4}/g).join(' '))), el('p', { class: 'idl-note' }, t('qr_loop')),
            el('form', { novalidate: true, onsubmit: async (e) => {
                e.preventDefault();
                if (go.disabled || !c.value.trim()) return;
                say(m, '');
                try { take(await busy(go, () => call('auth.2fa.totp.on', { code: c.value }))); } catch (x) { failed(x, m); if (c.isConnected) c.select(); }
            } }, field(t('f_totp'), c), m, el('div', { class: 'idl-row' }, button(t('back'), home), go)));
        c.focus();
    }

    /** The recovery codes, seen once: the window goes on when they have been kept. */
    function codes(list) {
        const m = message(), ok = el('input', { type: 'checkbox' });
        const go = button(t('done'), home, 'main');
        go.disabled = true;
        ok.addEventListener('change', () => { go.disabled = !ok.checked; });
        const text = () => t('file', { email: kit.email() }) + '\n\n' + list.join('\n') + '\n';
        w.title(t('codes_h'));
        go.addEventListener('click', () => w.title(t('title')));
        w.body.replaceChildren(el('p', {}, t('codes_t')), el('ul', { class: 'idl-codes' }, list.map((x) => el('li', {}, x))),
            el('div', { class: 'idl-row idl-start' }, button(t('copy'), async () => { try { await navigator.clipboard.writeText(text()); say(m, t('copied'), true); } catch { /* chosen by hand */ } }),
                button(t('save'), () => { const a = el('a', { href: URL.createObjectURL(new Blob([text()], { type: 'text/plain' })), download: 'savoffice-recovery-codes.txt' }); w.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); })),
            m, el('label', { class: 'idl-c' }, ok, el('span', {}, t('kept'))), el('div', { class: 'idl-row' }, go));
    }
}
