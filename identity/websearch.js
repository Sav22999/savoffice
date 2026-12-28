/*
 * SavOffice — «Picture and video search»: the window of the account where one's own keys of Brave Search and YouTube are
 * put, seen from every app. Loaded by identity.js only when it is opened; what the keys are for, and how they are kept, is
 * in websearch.php; the search itself is in ../assets/savoffice/websearch.js. kit: the pieces of identity.js.
 */
const TEXT = {
    it: {
        title: 'Ricerca di immagini e video',
        intro: 'Oltre alle immagini libere, da «Inserisci media» puoi cercare in tutto il web con una chiave tua. Vale in tutte le app di SavOffice.',
        why: 'Google e Bing non danno più chiavi per cercare immagini: al loro posto ci sono Brave Search, per immagini e video, e YouTube, che è di Google, per i video.',
        guide: 'Guida passo passo',
        brave_t: 'Immagini e video di tutto il web',
        youtube_t: 'Video di YouTube',
        on: 'Attiva · chiave {h}',
        add: 'Aggiungi', change: 'Cambia', remove: 'Rimuovi', close: 'Chiudi', back: 'Indietro', save: 'Prova e salva',
        remove_sure: 'La ricerca con questa chiave si spegne in tutte le app. Premi di nuovo per confermare.',
        saved: 'La chiave funziona: trovi la ricerca in «Inserisci media».',
        removed: 'Chiave rimossa.',
        kept: 'La chiave è salvata cifrata, serve solo per le tue ricerche e non viene più mostrata per intero. Le ricerche contano sul tuo piano con {s}.',
        key: 'Chiave API',
        rights: 'I risultati possono essere protetti dal diritto d’autore: prima di pubblicarli controlla di poterli usare.',
        brave_1: ['Crea un account su ', ['Brave Search API', 'https://api-dashboard.search.brave.com/register'], ' e conferma l’indirizzo email.'],
        brave_2: ['Attiva il piano «Search» nella ', ['pagina dei piani', 'https://api-dashboard.search.brave.com/app/subscriptions/subscribe'], '. Ogni mese 5 dollari di ricerche (circa 1.000) sono gratis, ma Brave chiede una carta.'],
        brave_3: ['In ', ['API Keys', 'https://api-dashboard.search.brave.com/app/keys'], ' premi «Add API Key», dalle un nome e copiala qui.'],
        youtube_1: ['Accedi a ', ['Google Cloud', 'https://console.cloud.google.com/projectcreate'], ' con il tuo account Google e crea un progetto. È gratis e senza carta.'],
        youtube_2: ['Apri ', ['YouTube Data API v3', 'https://console.cloud.google.com/apis/library/youtube.googleapis.com'], ' e premi «Abilita».'],
        youtube_3: ['In ', ['Credenziali', 'https://console.cloud.google.com/apis/credentials'], ' scegli «Crea credenziali», poi «Chiave API», e copiala qui.'],
        youtube_n: ['Usando questa ricerca accetti i ', ['Termini di YouTube', 'https://www.youtube.com/t/terms'], '; Google tratta le parole cercate secondo le sue ', ['Norme sulla privacy', 'https://policies.google.com/privacy'], '.'],
        brave_n: ['Brave riceve le parole che cerchi: vedi la sua ', ['informativa sulla privacy', 'https://api-dashboard.search.brave.com/documentation/resources/privacy-notice'], '.'],
    },
    en: {
        title: 'Picture and video search',
        intro: 'Besides the free pictures, from “Insert media” you can search the whole web with a key of your own. It works in every app of SavOffice.',
        why: 'Google and Bing no longer give keys to search pictures: in their place there are Brave Search, for pictures and videos, and YouTube, which is Google’s, for videos.',
        guide: 'Step-by-step guide',
        brave_t: 'Pictures and videos of the whole web',
        youtube_t: 'Videos of YouTube',
        on: 'On · key {h}',
        add: 'Add', change: 'Change', remove: 'Remove', close: 'Close', back: 'Back', save: 'Try and save',
        remove_sure: 'The search with this key goes off in every app. Press again to confirm.',
        saved: 'The key works: the search is in “Insert media”.',
        removed: 'Key removed.',
        kept: 'The key is kept encrypted, is used for your searches only and is never shown whole again. The searches count on your plan with {s}.',
        key: 'API key',
        rights: 'Results may be protected by copyright: before you publish them, check that you may use them.',
        brave_1: ['Make an account on ', ['Brave Search API', 'https://api-dashboard.search.brave.com/register'], ' and confirm your email address.'],
        brave_2: ['Turn on the “Search” plan in the ', ['page of the plans', 'https://api-dashboard.search.brave.com/app/subscriptions/subscribe'], '. Every month 5 dollars of searches (about 1,000) are free, but Brave asks for a card.'],
        brave_3: ['In ', ['API Keys', 'https://api-dashboard.search.brave.com/app/keys'], ' press “Add API Key”, give it a name and copy it here.'],
        youtube_1: ['Sign in to ', ['Google Cloud', 'https://console.cloud.google.com/projectcreate'], ' with your Google account and make a project. It is free, without a card.'],
        youtube_2: ['Open ', ['YouTube Data API v3', 'https://console.cloud.google.com/apis/library/youtube.googleapis.com'], ' and press “Enable”.'],
        youtube_3: ['In ', ['Credentials', 'https://console.cloud.google.com/apis/credentials'], ' choose “Create credentials”, then “API key”, and copy it here.'],
        youtube_n: ['By using this search you accept the ', ['Terms of YouTube', 'https://www.youtube.com/t/terms'], '; Google handles the words you search under its ', ['Privacy Policy', 'https://policies.google.com/privacy'], '.'],
        brave_n: ['Brave receives the words you search: see its ', ['privacy notice', 'https://api-dashboard.search.brave.com/documentation/resources/privacy-notice'], '.'],
    },
};
const NAMES = { brave: 'Brave Search', youtube: 'YouTube' };

/** open: 'brave' | 'youtube' to start from the key of that service. Resolves with the state when the window is closed. */
export async function manage(kit, open = '') {
    const { el, button, field, message, say, busy, call } = kit;
    const t = (k, v = {}) => { const x = (TEXT[kit.lang()] || TEXT.en)[k]; return typeof x === 'string' ? x.replace(/\{(\w+)\}/g, (m, n) => v[n] ?? m) : x; };
    const words = (parts) => parts.map((x) => (Array.isArray(x) ? el('a', { href: x[1], target: '_blank', rel: 'noopener noreferrer' }, x[0]) : x));
    let keys;
    try { ({ keys } = await call('auth.search')); } catch (e) { kit.note(kit.errText(e)); return null; }
    return new Promise((done) => {
        const w = kit.open(t('title'), () => { document.dispatchEvent(new CustomEvent('savoffice-search', { detail: keys })); done(keys); });
        const guide = () => el('a', { href: kit.base + '../help/savoffice/web-search-key/?lang=' + kit.lang(), target: '_blank', rel: 'noopener' }, t('guide'));

        function home(text = '') {
            const m = message();
            say(m, text, true);
            const row = (s) => {
                const on = keys[s];
                const drop = on && button(t('remove'), async (e) => {
                    const b = e.currentTarget;
                    if (!b.dataset.sure) { b.dataset.sure = '1'; return say(m, t('remove_sure')); }
                    try { ({ keys } = await busy(b, () => call('auth.search.remove', { service: s }))); home(t('removed')); } catch (x) { say(m, kit.errText(x)); }
                });
                return el('div', { class: 'idl-m' }, el('div', {}, el('b', {}, NAMES[s]), el('small', {}, on ? t('on', { h: '…' + on.hint }) : t(s + '_t'))),
                    el('div', { class: 'idl-acts' }, drop, button(t(on ? 'change' : 'add'), () => add(s), on ? '' : 'main')));
            };
            w.body.replaceChildren(el('p', {}, t('intro')), row('brave'), row('youtube'), m, el('p', { class: 'idl-note' }, t('why'), ' ', guide()), el('div', { class: 'idl-row' }, button(t('close'), () => w.close())));
        }

        function add(s) {
            const m = message(), key = el('input', { type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: 200, required: true, 'data-1p-ignore': '', 'data-lpignore': 'true' });
            const go = el('button', { type: 'submit', class: 'idl-b main' }, t('save'));
            w.body.replaceChildren(el('p', {}, el('b', {}, NAMES[s])), el('ol', { class: 'idl-steps' }, [1, 2, 3].map((n) => el('li', {}, words(t(s + '_' + n))))),
                el('form', { novalidate: true, onsubmit: async (e) => {
                    e.preventDefault();
                    if (go.disabled || !key.value.trim()) return key.focus();
                    say(m, '');
                    try { ({ keys } = await busy(go, () => call('auth.search.set', { service: s, key: key.value.trim() }))); home(t('saved')); } catch (x) { say(m, kit.errText(x)); if (key.isConnected) key.select(); }
                } }, field(t('key'), key), m, el('p', { class: 'idl-note' }, t('kept', { s: NAMES[s] }), ' ', words(t(s + '_n'))), el('p', { class: 'idl-note' }, t('rights'), ' ', guide()), el('div', { class: 'idl-row' }, button(t('back'), () => home()), go)));
        }
        if (open in keys && !keys[open]) add(open); else home();
    });
}
