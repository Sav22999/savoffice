/*
 * Sign in with SavAccount, and the questions of identity.php: "this address already has an account, is it yours?", the
 * end of a new account, the ways of signing in, the second step (twostep.js), the keys of the search on the web (websearch.js). Shared by the projects with accounts: each one calls Identity.setup().
 */
window.Identity = (() => {
    'use strict';
    const TEXT = {
        it: {
            sav_button: 'Continua con SavAccount',
            or_sav: 'SavAccount',
            google: 'Google',
            savaccount: 'SavAccount',
            password: 'Email e password',
            link_title: 'Hai già un account',
            link_pw: 'Con {email} ti sei registrato con email e password. Inserisci la password di {app} per collegare {p}: poi potrai accedere in entrambi i modi.',
            link_other: 'Con {email} accedi già a {app} con {m}. Conferma che sei tu per collegare {p}: poi potrai accedere in entrambi i modi.',
            link_none: 'Esiste già un account {app} con {email}. Conferma che sei tu per collegare {p}.',
            pw_label: 'Password di {app}',
            join: 'Collega e accedi',
            cancel: 'Annulla',
            use_code: 'Ricevi un codice via email',
            use_pw: 'Usa la password',
            forgot: 'Non ricordi la password? Ricevi un codice via email',
            code_text: 'Abbiamo mandato un codice a {email}. Vale 15 minuti; se non lo vedi, guarda nello spam.',
            code_label: 'Codice di 6 cifre',
            resend: 'Manda un altro codice',
            sent: 'Codice inviato.',
            confirm_with: 'Conferma con {p}',
            signup_title: 'Crea il tuo account {app}',
            signup_text: 'Accederai con {p} come {email}.',
            username: 'Username',
            invite: 'Codice invito (facoltativo)',
            privacy_a: 'Ho letto e accetto ',
            privacy_b: 'l’informativa sulla privacy',
            terms_b: 'i termini',
            create: 'Crea account',
            must_accept: 'Per continuare devi accettare.',
            methods: 'Metodi di accesso',
            two_step: 'Verifica in due passaggi', two_step_t: 'Una seconda conferma quando entri con email e password: un codice o una passkey.', two_step_go: 'Configura',
            web_search: 'Ricerca di immagini e video', web_search_t: 'Cerca in tutto il web da «Inserisci media», con una chiave tua di Brave Search o YouTube. Vale in tutte le app.', web_search_go: 'Configura',
            methods_text: 'I modi in cui puoi accedere a {app}. Ne deve restare sempre almeno uno.',
            set: 'Impostata',
            not_set: 'Non impostata',
            linked: 'Collegato',
            not_linked: 'Non collegato',
            link: 'Collega',
            unlink: 'Scollega',
            close: 'Chiudi',
            unlink_sure: 'Scollegare {p}? Non potrai più usarlo per accedere a {app}.',
            r_connected: 'SavAccount è collegato: da ora puoi usarlo per accedere.',
            r_linked: 'Account collegati.',
            r_cancelled: 'Accesso con SavAccount annullato.',
            r_failed: 'SavAccount non ha confermato l’accesso. Riprova.',
            r_expired: 'La richiesta è scaduta. Riprova.',
            r_taken: 'Questo account è già collegato a un altro profilo di {app}.',
            r_other: 'Questo indirizzo appartiene a un profilo già collegato a un altro account dello stesso tipo.',
            r_mismatch: 'Non è lo stesso account: accedi a SavAccount con quello collegato a {app}.',
            r_disabled: 'Questo account è stato disattivato.',
            r_nobody: 'Nessun account {app} usa questo SavAccount ({email}).',
            e_bad_password: 'Password non corretta.',
            e_bad_code: 'Codice non corretto o scaduto.',
            e_link_expired: 'La richiesta è scaduta o ci sono stati troppi tentativi. Ricomincia l’accesso.',
            e_rate_limited: 'Troppi tentativi. Aspetta qualche minuto e riprova.',
            e_identity_taken: 'Questo account è già collegato a un altro profilo.',
            e_identity_other: 'Il profilo è già collegato a un altro account dello stesso tipo.',
            e_identity_mismatch: 'Non è lo stesso account Google.',
            e_last_method: 'È l’unico modo che hai per accedere: prima imposta una password o collega un altro account.',
            e_username_taken: 'Questo username è già in uso.',
            e_username_invalid: 'Questo username non è valido.',
            e_username_required: 'Scegli uno username.',
            e_disabled: 'Questo account è stato disattivato.',
            e_network: 'Connessione assente. Riprova.',
            e_mail_off: 'Al momento non è possibile inviare email.',
            e_search_key: 'Questa chiave non è valida: controlla di averla copiata tutta.',
            e_search_off: 'La chiave è giusta, ma nel suo progetto la YouTube Data API v3 non è abilitata. Abilitala e riprova tra qualche minuto.',
            e_search_plan: 'La chiave è giusta, ma il suo piano non comprende la ricerca di immagini e video: attiva il piano «Search».',
            e_search_quota: 'Per ora le ricerche del tuo piano sono finite. Riprova più tardi, o controlla il piano sul sito del servizio.',
            e_search_limited: 'Questa chiave è limitata a un sito, a un’app o a un’altra API: togli la limitazione o permetti la YouTube Data API v3.',
            e_search_failed: 'Il servizio non risponde. Riprova tra poco.',
            e_search_none: 'Non c’è una chiave per questo servizio: aggiungila nelle impostazioni dell’account.',
            e_search_store: 'Ora la chiave non si può salvare in modo sicuro. Riprova più tardi.',
            e_search_old: 'I risultati sono scaduti: ripeti la ricerca.',
            e_search_picture: 'Il sito non dà questa immagine: scegline un’altra.',
            e_server: 'Qualcosa non ha funzionato. Riprova.',
        },
        en: {
            sav_button: 'Continue with SavAccount',
            or_sav: 'SavAccount',
            google: 'Google',
            savaccount: 'SavAccount',
            password: 'Email and password',
            link_title: 'You already have an account',
            link_pw: 'You signed up with {email} using an email and password. Enter your {app} password to link {p}: you can then sign in either way.',
            link_other: 'You already sign in to {app} as {email} with {m}. Confirm it is you to link {p}: you can then sign in either way.',
            link_none: 'There is already a {app} account with {email}. Confirm it is you to link {p}.',
            pw_label: '{app} password',
            join: 'Link and sign in',
            cancel: 'Cancel',
            use_code: 'Get a code by email',
            use_pw: 'Use the password',
            forgot: 'Forgot your password? Get a code by email',
            code_text: 'We sent a code to {email}. It works for 15 minutes; if you don’t see it, check your spam.',
            code_label: '6-digit code',
            resend: 'Send another code',
            sent: 'Code sent.',
            confirm_with: 'Confirm with {p}',
            signup_title: 'Create your {app} account',
            signup_text: 'You will sign in with {p} as {email}.',
            username: 'Username',
            invite: 'Invite code (optional)',
            privacy_a: 'I have read and accept ',
            privacy_b: 'the privacy policy',
            terms_b: 'the terms',
            create: 'Create account',
            must_accept: 'You need to accept to continue.',
            methods: 'Sign-in methods',
            two_step: 'Two-step verification', two_step_t: 'A second confirmation when you sign in with email and password: a code or a passkey.', two_step_go: 'Set up',
            web_search: 'Picture and video search', web_search_t: 'Search the whole web from “Insert media”, with a key of your own of Brave Search or YouTube. It works in every app.', web_search_go: 'Set up',
            methods_text: 'The ways you can sign in to {app}. At least one must always remain.',
            set: 'Set',
            not_set: 'Not set',
            linked: 'Linked',
            not_linked: 'Not linked',
            link: 'Link',
            unlink: 'Unlink',
            close: 'Close',
            unlink_sure: 'Unlink {p}? You will no longer be able to use it to sign in to {app}.',
            r_connected: 'SavAccount is linked: from now on you can use it to sign in.',
            r_linked: 'Accounts linked.',
            r_cancelled: 'SavAccount sign-in cancelled.',
            r_failed: 'SavAccount did not confirm the sign-in. Try again.',
            r_expired: 'The request has expired. Try again.',
            r_taken: 'This account is already linked to another {app} profile.',
            r_other: 'This address belongs to a profile already linked to another account of the same kind.',
            r_mismatch: 'That is a different account: sign in to SavAccount with the one linked to {app}.',
            r_disabled: 'This account has been disabled.',
            r_nobody: 'No {app} account uses this SavAccount ({email}).',
            e_bad_password: 'Wrong password.',
            e_bad_code: 'Wrong or expired code.',
            e_link_expired: 'The request has expired or there were too many attempts. Start signing in again.',
            e_rate_limited: 'Too many attempts. Wait a few minutes and try again.',
            e_identity_taken: 'This account is already linked to another profile.',
            e_identity_other: 'The profile is already linked to another account of the same kind.',
            e_identity_mismatch: 'That is a different Google account.',
            e_last_method: 'This is your only way to sign in: set a password or link another account first.',
            e_username_taken: 'This username is already taken.',
            e_username_invalid: 'This username is not valid.',
            e_username_required: 'Choose a username.',
            e_disabled: 'This account has been disabled.',
            e_network: 'No connection. Try again.',
            e_mail_off: 'Emails cannot be sent right now.',
            e_search_key: 'This key is not valid: check that you copied all of it.',
            e_search_off: 'The key is right, but the YouTube Data API v3 is not enabled in its project. Enable it and try again in a few minutes.',
            e_search_plan: 'The key is right, but its plan does not include the search of pictures and videos: turn on the “Search” plan.',
            e_search_quota: 'The searches of your plan are over for now. Try later, or check the plan on the site of the service.',
            e_search_limited: 'This key is limited to a site, an app or another API: remove the limit or allow the YouTube Data API v3.',
            e_search_failed: 'The service does not answer. Try again in a moment.',
            e_search_none: 'There is no key for this service: add it in the settings of the account.',
            e_search_store: 'The key cannot be kept safely right now. Try later.',
            e_search_old: 'These results have expired: search again.',
            e_search_picture: 'The site does not give this picture: choose another one.',
            e_server: 'Something went wrong. Try again.',
        },
    };
    const base = document.currentScript ? new URL('.', document.currentScript.src).href : '/identity/';
    const cfg = {
        name: document.title,
        lang: () => document.documentElement.lang,
        accept: 'acceptPrivacy',
        acceptUrl: 'privacy.html',
        accent: '',
        onAccent: '',
        google: null,
        username: null,
        invite: null,
        page: '',
        api: '', // the API that answers, when the page is not the app itself (the last step of SavOffice: ../signin.php)
        next: '', // where to go once an account has been joined or created, instead of loading the page again
        signup: true,
        body: () => ({})
    };
    const t = (k, v = {}) => ((TEXT[String(cfg.lang()).slice(0, 2)] || TEXT.en)[k] || k).replace(/\{(\w+)\}/g, (m, x) => (x === 'app' ? cfg.name : v[x] ?? m));
    const name = (p) => t(p);
    const errText = (e) => {
        const s = t('e_' + e.code);
        return s === 'e_' + e.code ? e.message || t('e_server') : s;
    };

    // what came back from SavAccount: taken from the address at once, before the app looks at it
    const here = new URL(location.href);
    const arrival = here.searchParams.get('sav');
    if (arrival !== null) {
        here.searchParams.delete('sav');
        history.replaceState(history.state, '', here.pathname + here.search + here.hash);
    }

    async function call(route, body) {
        const headers = {Accept: 'application/json', 'X-Lang': String(cfg.lang()).slice(0, 2)};
        const init = {method: body ? 'POST' : 'GET', headers, credentials: 'same-origin', cache: 'no-store'};
        if (body) {
            headers['Content-Type'] = 'application/json';
            if (/^auth\.(methods|2fa\.(?!verify)|search\.(set|remove))/.test(route) || body.mode === 'connect') {
                const me = await call('auth.me');
                if (me.csrf) headers['X-CSRF-Token'] = me.csrf;
            }
            init.body = JSON.stringify(body);
        }
        let r, d;
        try {
            r = await fetch((cfg.api || 'api/index.php') + '?r=' + route, init);
            d = await r.json();
        } catch (e) {
            throw Object.assign(new Error(), {code: r ? 'server' : 'network'});
        }
        if (!r.ok || d.ok === false) throw Object.assign(new Error(typeof d.message === 'string' ? d.message : ''), {
            code: d.error || 'server',
            data: d
        });
        return d;
    }

    // ---------- the dialog
    const el = (tag, props = {}, ...kids) => {
        const n = document.createElement(tag);
        for (const [k, v] of Object.entries(props)) {
            if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v);
        }
        n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
        return n;
    };
    const dark = () => {
        for (let n = document.body; n; n = n.parentElement) {
            const m = getComputedStyle(n).backgroundColor.match(/[\d.]+/g);
            if (m && (m.length < 4 || +m[3] > .5)) return (m[0] * 299 + m[1] * 587 + m[2] * 114) / 1000 < 128;
        }
        return matchMedia('(prefers-color-scheme: dark)').matches;
    };

    /** Installed on a phone, "back" closes the window, not the page: a step in the history that the app never sees. SavOffice has
        one for all its windows (savBack). It gives what to call when the window closes in another way. */
    function step(close) {
        if (window.savBack) return window.savBack.open(close);
        if (!document.documentElement.dataset.installed) return () => {};
        let on = true;
        const back = (e) => {
            e.stopImmediatePropagation();
            removeEventListener('popstate', back, true);
            if (on) {
                on = false;
                close();
            }
        };
        history.pushState({...history.state, idl: 1}, '');
        addEventListener('popstate', back, true);
        return () => {
            if (on) {
                on = false;
                history.back();
            }
        };
    }

    function open(title, onclose) {
        const body = el('div', {class: 'idl-body'});
        const h = el('h2', {id: 'idl-title'}, title);
        const d = el('dialog', {class: 'idl' + (dark() ? ' idl-dark' : ''), 'aria-labelledby': 'idl-title'}, h, body);
        if (cfg.accent) d.style.setProperty('--idl-accent', cfg.accent);
        if (cfg.onAccent) d.style.setProperty('--idl-on-accent', cfg.onAccent);
        document.body.append(d);
        const closed = step(() => d.close());
        d.addEventListener('close', () => {
            closed();
            d.remove();
            onclose?.();
        });
        // keys and clicks stay in the dialog: some projects listen on the whole page
        for (const ev of ['keydown', 'keyup', 'pointerdown', 'click']) d.addEventListener(ev, (e) => e.stopPropagation());
        if (document.documentElement.dataset.installed) d.addEventListener('click', (e) => { // a tap outside closes it, as the other sheets
            if (e.target === d && e.clientY < d.getBoundingClientRect().top) d.close();
        });
        d.showModal();
        return {
            d, body, title: (s) => {
                h.textContent = s;
            }, close: () => d.close()
        };
    }

    const button = (label, onclick, kind = '') => el('button', {
        type: 'button',
        class: 'idl-b ' + kind,
        onclick
    }, label);
    const message = () => el('p', {class: 'idl-msg', role: 'alert', hidden: true});
    const say = (m, text, good) => {
        m.hidden = !text;
        m.textContent = text || '';
        m.classList.toggle('good', !!good);
    };
    const field = (label, input, hint) => el('label', {class: 'idl-f'}, el('span', {}, label), input, hint ? el('small', {}, hint) : null);

    async function busy(b, f) {
        b.disabled = true;
        try {
            return await f();
        } finally {
            b.disabled = false;
        }
    }

    function note(text) {
        const w = open(cfg.name);
        w.body.append(el('p', {}, text), el('div', {class: 'idl-row'}, button(t('close'), () => w.close(), 'main')));
    }

    // ---------- an address that already has an account
    function link(info) {
        const p = name(info.provider);
        let done = false;
        const w = open(t('link_title'), () => {
            if (!done) call('auth.link.cancel', {}).catch(() => {
            });
        });
        const m = message();
        const stop = button(t('cancel'), () => w.close());
        const finish = async (b, body) => {
            say(m, '');
            try {
                await busy(b, async () => {
                    try {
                        await call('auth.link', {...cfg.body(), ...(cfg.invite ? {inviteCode: cfg.invite()} : {}), ...body});
                    } catch (e) {
                        if (e.code !== 'second_step') throw e;
                        done = true; // closing this window must not forget what is being joined
                        w.close();
                        await second(e.data, {onCancel: () => call('auth.link.cancel', {}).catch(() => {})});
                    }
                });
                done = true;
                if (cfg.next) location.replace(cfg.next); else location.reload();
            } catch (e) {
                if (e.code === 'second_cancelled') return;
                if (!w.d.isConnected) return note(errText(e));
                if (e.code === 'link_expired') {
                    w.body.replaceChildren(el('p', {}, errText(e)), el('div', {class: 'idl-row'}, button(t('close'), () => w.close(), 'main')));
                    return;
                }
                say(m, errText(e));
            }
        };
        const others = (skip) => {
            const list = [];
            for (const o of ['google', 'savaccount']) {
                if (!info.methods[o] || o === info.provider) continue;
                if (o === 'savaccount') list.push(button(t('confirm_with', {p: name(o)}), () => {
                    done = true;
                    start('confirm').catch((e) => {
                        done = false;
                        say(m, errText(e));
                    });
                }));
                else if (cfg.google) {
                    const slot = el('div', {class: 'idl-google'});
                    list.push(slot);
                    setTimeout(() => cfg.google(slot, (credential) => finish(stop, {method: 'google', credential})), 0);
                }
            }
            if (skip !== 'password' && info.methods.password) list.push(button(t('use_pw'), withPassword, 'plain'));
            if (skip !== 'code' && info.methods.code) list.push(button(skip === 'password' ? t('forgot') : t('use_code'), sendCode, 'plain'));
            return list;
        };

        function withPassword() {
            const pw = el('input', {type: 'password', autocomplete: 'current-password', required: true});
            const go = el('button', {type: 'submit', class: 'idl-b main'}, t('join'));
            w.body.replaceChildren(el('p', {}, t('link_pw', {email: info.email, p})),
                el('form', {
                        onsubmit: (e) => {
                            e.preventDefault();
                            if (pw.value) finish(go, {method: 'password', password: pw.value});
                        }
                    },
                    el('input', {
                        type: 'email',
                        autocomplete: 'username',
                        value: info.email,
                        readonly: true,
                        hidden: true
                    }), field(t('pw_label'), pw), m, el('div', {class: 'idl-row'}, stop, go)),
                ...others('password'));
            pw.focus();
        }

        async function sendCode() {
            say(m, '');
            try {
                await call('auth.link.code', {});
            } catch (e) {
                say(m, errText(e));
                if (!m.isConnected) w.body.append(m);
                return;
            }
            const c = el('input', {
                inputmode: 'numeric',
                autocomplete: 'one-time-code',
                maxlength: 7,
                pattern: '[0-9 ]*',
                required: true
            });
            const go = el('button', {type: 'submit', class: 'idl-b main'}, t('join'));
            w.body.replaceChildren(el('p', {}, t('code_text', {email: info.email})),
                el('form', {
                    onsubmit: (e) => {
                        e.preventDefault();
                        if (c.value.trim()) finish(go, {method: 'code', code: c.value});
                    }
                }, field(t('code_label'), c), m, el('div', {class: 'idl-row'}, stop, go)),
                button(t('resend'), async () => {
                    try {
                        await call('auth.link.code', {});
                        say(m, t('sent'), true);
                    } catch (e) {
                        say(m, errText(e));
                    }
                }, 'plain'), ...others('code'));
            c.focus();
        }

        if (info.methods.password) return withPassword();
        const has = ['google', 'savaccount'].filter((o) => info.methods[o] && o !== info.provider).map(name).join(', ');
        w.body.replaceChildren(el('p', {}, has ? t('link_other', {
            email: info.email,
            p,
            m: has
        }) : t('link_none', {email: info.email, p})), ...others(''), m, el('div', {class: 'idl-row'}, stop));
    }

    // ---------- a new account that came from SavAccount
    function signup(info) {
        const w = open(t('signup_title'));
        const m = message();
        const user = cfg.username ? el('input', {
            type: 'text',
            autocomplete: 'username',
            autocapitalize: 'none',
            spellcheck: 'false',
            maxlength: 30,
            required: true,
            value: info.suggest || ''
        }) : null;
        const inv = cfg.invite && cfg.inviteField ? el('input', {
            type: 'text',
            maxlength: 12,
            autocapitalize: 'characters',
            value: cfg.invite() || ''
        }) : null;
        const ok = el('input', {type: 'checkbox'});
        const go = el('button', {type: 'submit', class: 'idl-b main'}, t('create'));
        w.body.append(el('p', {}, t('signup_text', {p: name(info.provider), email: info.email})),
            el('form', {
                    novalidate: true, onsubmit: async (e) => {
                        e.preventDefault();
                        if (!ok.checked) return say(m, t('must_accept'));
                        say(m, '');
                        try {
                            await busy(go, () => call('auth.sav', {
                                ...cfg.body(),
                                [cfg.accept]: true, ...(user ? {username: user.value.trim()} : {}),
                                inviteCode: inv ? inv.value : cfg.invite ? cfg.invite() : ''
                            }));
                            if (cfg.next) location.replace(cfg.next); else location.reload();
                        } catch (x) {
                            if (x.code === 'link_needed') {
                                w.close();
                                link(x.data.link);
                            } else say(m, errText(x));
                        }
                    }
                }, user ? field(t('username'), user, cfg.username[String(cfg.lang()).slice(0, 2)] || cfg.username.en) : null, inv ? field(t('invite'), inv) : null,
                el('label', {class: 'idl-c'}, ok, el('span', {}, t('privacy_a'), el('a', {
                    href: typeof cfg.acceptUrl === 'function' ? cfg.acceptUrl() : cfg.acceptUrl,
                    target: '_blank',
                    rel: 'noopener'
                }, t(cfg.accept === 'acceptTerms' ? 'terms_b' : 'privacy_b')))),
                m, el('div', {class: 'idl-row'}, button(t('cancel'), () => {
                    call('auth.link.cancel', {}).catch(() => {
                    });
                    w.close();
                }), go)));
        (user || ok).focus();
    }

    // ---------- the ways of signing in, from the profile
    async function methods() {
        let d;
        try {
            d = await call('auth.methods');
        } catch (e) {
            return note(errText(e));
        }
        const w = open(t('methods'));
        const m = message();
        const draw = () => {
            const row = (p, on, act) => el('div', {class: 'idl-m'}, el('div', {}, el('b', {}, name(p)), el('small', {}, p === 'password' ? (on ? t('set') : t('not_set')) : on ? t('linked') : t('not_linked'))), act || '');
            const un = (p) => button(t('unlink'), async (e) => {
                if (!e.currentTarget.dataset.sure) {
                    e.currentTarget.dataset.sure = '1';
                    return say(m, t('unlink_sure', {p: name(p)}));
                }
                try {
                    d = await call('auth.methods.unlink', {provider: p});
                    say(m, '');
                    draw();
                } catch (x) {
                    say(m, errText(x));
                }
            });
            let google = null;
            if (!d.google && d.available.google && cfg.google) {
                google = el('div', {class: 'idl-google'});
                setTimeout(() => cfg.google(google, async (credential) => {
                    try {
                        d = await call('auth.methods.link', {provider: 'google', credential});
                        say(m, '');
                        draw();
                    } catch (x) {
                        say(m, errText(x));
                    }
                }), 0);
            }
            w.body.replaceChildren(...[el('p', {}, t('methods_text')), row('password', d.password),
                d.google || d.available.google ? row('google', d.google, d.google ? un('google') : null) : null, google,
                d.savaccount || available(d.available.savaccount) ? row('savaccount', d.savaccount, d.savaccount ? un('savaccount') : button(t('link'), () => start('connect').catch((x) => say(m, errText(x))))) : null,
                m, el('div', {class: 'idl-row'}, button(t('close'), () => w.close(), 'main'))].filter(Boolean)); // replaceChildren would write a missing one as "null"
        };
        draw();
    }

    // ---------- SavAccount
    /** Not inside the Android apps published before SavAccount: there its page would open outside the app. */
    const available = (on) => !!on && !(/App\/Android/.test(navigator.userAgent) && !/ SavAccount\b/.test(navigator.userAgent));

    async function start(mode) {
        location.href = (await call('auth.sav.start', {mode, ...(cfg.page ? {page: cfg.page} : {})})).url;
    }

    /**
     * The official button (https://www.savaccount.eu/docs). Its script is asked only where the button is shown; until it
     * arrives, or if it cannot, the plain one inside the element is there and does the same.
     */
    const BUTTON = 'https://www.savaccount.eu/button/v1/savaccount.js';
    let asked = false;

    function savButton(enabled) {
        if (!available(enabled)) return null;
        const lang = String(cfg.lang()).slice(0, 2);
        const go = (b) => busy(b, () => start('login')).catch((e) => note(errText(e)));
        const plain = el('button', {
            type: 'button',
            class: 'idl-sav' + (dark() ? ' idl-dark' : '')
        }, el('img', {src: base + 'savaccount.svg', alt: '', width: 20, height: 20}), t('sav_button'));
        plain.addEventListener('click', () => go(plain));
        const b = el('savaccount-button', {
            class: 'idl-savbtn',
            block: true,
            shape: 'rounded',
            theme: dark() ? 'dark' : 'light',
            lang
        }, plain);
        b.addEventListener('savaccount-start', (e) => {
            e.preventDefault();
            b.setAttribute('disabled', '');
            start('login').catch((x) => note(errText(x))).finally(() => setTimeout(() => b.removeAttribute('disabled'), 1500));
        });
        if (!asked && !customElements.get('savaccount-button')) {
            asked = true;
            const s = el('script', {src: BUTTON, referrerpolicy: 'strict-origin'});
            s.async = true;
            document.head.append(s);
        }
        return b;
    }

    // ---------- the second step (two-step verification): its windows are in twostep.js, loaded only when they are needed
    let mail = '';
    const kit = {
        el, open, button, message, say, field, busy, note, errText,
        call: (route, body) => call(route, body),
        lang: () => (String(cfg.lang()).slice(0, 2) === 'it' ? 'it' : 'en'),
        email: () => mail,
        base,
        /** A QR code as SVG, drawn in the page (the library of SavAuthenticator). */
        qr: async (text) => {
            if (!window.qrcode) await new Promise((res, rej) => document.head.append(el('script', {src: base + '../savauthenticator/vendor/qrcode.js', onload: res, onerror: rej})));
            const q = window.qrcode(0, 'M');
            q.addData(text);
            q.make();
            return q.createSvgTag({cellSize: 4, margin: 4, scalable: true});
        },
    };
    const steps = () => import(base + 'twostep.js?v=1');
    /** What the API answered to a sign-in: the same answer as without a second step, after it ({error: "second_step"} only). */
    const second = async (answer, o) => (await steps()).second(kit, answer, o);
    async function twoStep() {
        try {
            mail = (await call('auth.me')).user?.email || '';
            await (await steps()).manage(kit);
        } catch (e) {
            note(errText(e));
        }
    }

    // ---------- pictures and videos of the whole web, with keys of one's own (websearch.js)
    /** The window of the keys; service: 'brave' | 'youtube' to start from that one. */
    const webSearch = async (service = '') => {
        try {
            return await (await import(base + 'websearch.js?v=1')).manage(kit, service);
        } catch (e) {
            note(errText(e));
            return null;
        }
    };
    /** For «Insert media» (../assets/savoffice/websearch.js): the API of this app, and the words of its errors. */
    const web = {call: (route, body) => call(route, body), url: (route) => (cfg.api || 'api/index.php') + '?r=' + route, errText};

    async function arrive() {
        if (arrival === null || arrival === 'in') return;
        if (arrival === 'link' || arrival === 'signup') {
            try {
                const d = await call('auth.link');
                if (d.link) return link(d.link);
                if (d.signup) {
                    if (cfg.signup) return signup(d.signup);
                    call('auth.link.cancel', {}).catch(() => {
                    });
                    return note(t('r_nobody', {email: d.signup.email}));
                }
            } catch (e) {
                return note(errText(e));
            }
            return note(t('r_expired'));
        }
        const s = t('r_' + arrival);
        if (s !== 'r_' + arrival) note(s);
    }

    return {
        setup(o) {
            Object.assign(cfg, o);
            if (document.readyState === 'complete') arrive(); else addEventListener('load', arrive, {once: true});
        },
        button: savButton, link, methods, start, second, twoStep, webSearch, web,
        /** For the error of a Google sign-in: true when it has been handled here. */
        handle(e) {
            const d = e && (e.data || e);
            if (d && d.error === 'link_needed' && d.link) {
                link(d.link);
                return true;
            }
            return false;
        },
        text: (k) => t(k),
    };
})();
