/**
 * «Report» (DSA art. 16): the same window in every app of SavOffice that shows content to other people (a public link,
 * a page to answer, something shared). Anyone who sees the content can report it, with or without an account; a master
 * reviews it in SavOffice Admin (Settings → the app → Reports). The server side is mod_route() of
 * ../../identity/moderation.php (report.add).
 *
 *   import { reportDialog, reportButton } from '../../assets/savoffice/report.js';
 *   reportDialog({ send: (b) => api('report.add', { kind: 'form', id, ...b }), signedIn: !!S.user, what: 'Survey' });
 *   footer.append(reportButton(() => reportDialog({ … })));          a small «Report» link with a flag
 *
 * send({reason, note, email}) must reject on failure (its message is shown) and resolve when sent.
 *
 * An app where nothing is readable by the server (SavChats, end to end) puts what the report will carry in the window:
 *   reportDialog({ …, intro: 'These messages will be shown to the administrators…', extra: node })   extra: shown under
 *   the intro (a list to tick, what will be sent); intro replaces the usual first line.
 */

const IT = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
const T = {
  report: ['Report', 'Segnala'],
  title: ['Report this content', 'Segnala questo contenuto'],
  title_of: ['Report “{w}”', 'Segnala «{w}»'],
  intro: ['If this content is illegal or breaks the rules of SavOffice, tell us. A person reviews every report.', 'Se questo contenuto è illecito o viola le regole di SavOffice, segnalacelo. Ogni segnalazione è esaminata da una persona.'],
  reason: ['What is wrong', 'Cosa c’è che non va'],
  r_illegal: ['Illegal or against the rules', 'Illecito o contro le regole'],
  r_phishing: ['Phishing or a scam (asks for passwords, money…)', 'Phishing o truffa (chiede password, soldi…)'],
  r_spam: ['Spam', 'Spam'],
  r_abuse: ['Abusive, hateful or violent', 'Offensivo, d’odio o violento'],
  r_copyright: ['Copyright infringement', 'Violazione del diritto d’autore'],
  r_privacy: ['Someone’s private data', 'Dati personali di qualcuno'],
  r_malware: ['Malware', 'Malware'],
  r_csam: ['Material that exploits minors', 'Materiale che sfrutta minori'],
  r_other: ['Something else', 'Altro'],
  note: ['Details (optional)', 'Dettagli (facoltativo)'],
  note_ph: ['Tell us why, so we can review it faster.', 'Spiegaci perché, così lo esaminiamo prima.'],
  email: ['Your email (optional)', 'La tua email (facoltativo)'],
  email_t: ['Only to follow up on your report. You can leave it out, above all for reports about minors.', 'Solo per dare seguito alla tua segnalazione. Puoi non indicarla, soprattutto per le segnalazioni che riguardano minori.'],
  faith: ['I am reporting this in good faith.', 'Segnalo in buona fede.'],
  need_faith: ['Confirm that you report it in good faith.', 'Conferma che segnali in buona fede.'],
  bad_email: ['This email is not valid.', 'Questa email non è valida.'],
  send: ['Send report', 'Invia segnalazione'],
  cancel: ['Cancel', 'Annulla'],
  sent: ['Thank you: the report has been sent and a person will review it.', 'Grazie: la segnalazione è stata inviata e una persona la esaminerà.'],
  failed: ['The report could not be sent. Try again in a moment.', 'Non è stato possibile inviare la segnalazione. Riprova tra poco.'],
  limited: ['Too many reports in a short time: try again in a minute.', 'Troppe segnalazioni in poco tempo: riprova tra un minuto.'],
};
const word = (k, v = {}) => T[k][IT() ? 1 : 0].replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '');
// the reasons the server keeps (REPORT_REASONS of moderation.php), in the order people look for them
export const REASONS = ['illegal', 'phishing', 'spam', 'abuse', 'copyright', 'privacy', 'malware', 'csam', 'other'];

const CSS = `.so-rep{display:grid;gap:.85rem;grid-template-columns:minmax(0,1fr)}.so-rep p{margin:0;color:var(--sav-color-text-muted,#667);font-size:.86rem;line-height:1.4}
.so-rep .so-rep-err{color:var(--sav-color-danger,#c22);font-size:.84rem}.so-rep-btn{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:.3rem;font-size:.8rem;color:var(--sav-color-text-muted,#667);border-radius:.35rem;padding:.15rem .35rem}
.so-rep-btn:hover,.so-rep-btn:focus-visible{color:var(--sav-color-danger,#c22);background:var(--sav-color-surface-2,#eef)}.so-rep-btn:focus-visible{outline:2px solid var(--sav-color-primary,#36c)}.so-rep-btn sav-icon{font-size:.9rem}`;

const el = (tag, attrs = {}, ...kids) => {
  if (typeof attrs === 'string' || attrs instanceof Node || Array.isArray(attrs)) { kids.unshift(attrs); attrs = {}; }
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return n;
};
// the two icons of reporting and of suspended content, drawn here (Lucide): an app whose rules keep out the icons of
// savcomponents.com has them too. Registered when this module loads, only where the app has not got them already.
const ICONS = {
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
};
function icons() { for (const [k, v] of Object.entries(ICONS)) if (!window.Sav?.icons?.[k]) window.Sav?.registerIcon?.(k, v); }
icons();
function setup() {
  icons();
  if (document.getElementById('so-rep-css')) return;
  document.head.append(Object.assign(document.createElement('style'), { id: 'so-rep-css', textContent: CSS }));
}
const toast = (text, variant) => window.Sav?.toast?.(text, { variant, placement: 'bottom-start', duration: 5000 });

/** A small «Report» link with a flag, for the foot of a public page. */
export function reportButton(onclick) {
  setup();
  return el('button', { type: 'button', class: 'so-rep-btn', onclick }, el('sav-icon', { name: 'flag', 'aria-hidden': 'true' }), word('report'));
}

/**
 * The window. o.send({reason, note, email}) → Promise; o.signedIn: no email asked (the account is the reporter);
 * o.what: the title of what is reported, in the title of the window; o.reasons: a shorter list when some cannot apply;
 * o.intro: the first line in place of the usual one; o.extra: a node (or nodes) under it, e.g. what the report will carry;
 * o.width: a wider window for it.
 */
export function reportDialog(o) {
  setup();
  const reasons = (o.reasons || REASONS).filter((r) => REASONS.includes(r));
  const why = el('sav-select', { label: word('reason'), value: reasons[0], 'sheet-on-mobile': true }, reasons.map((r) => el('option', { value: r }, word('r_' + r))));
  const note = el('sav-textarea', { label: word('note'), rows: '3', maxlength: '1000', placeholder: word('note_ph') });
  const email = o.signedIn ? null : el('sav-input', { label: word('email'), type: 'email', maxlength: '190', autocomplete: 'email' });
  const faith = el('sav-checkbox', {}, word('faith'));
  const err = el('div', { class: 'so-rep-err', role: 'alert', hidden: true });
  const d = el('sav-dialog', { label: o.what ? word('title_of', { w: o.what }) : word('title'), style: `--width:min(${o.width || '30rem'}, calc(100vw - 2rem))`, 'sheet-on-mobile': true },
    el('div', { class: 'so-rep' }, el('p', o.intro || word('intro')), o.extra || null, why, note, email, email ? el('p', word('email_t')) : null, faith, err));
  const no = el('sav-button', { appearance: 'outline', variant: 'neutral', slot: 'footer' }, word('cancel'));
  const go = el('sav-button', { variant: 'danger', slot: 'footer' }, el('sav-icon', { name: 'flag', slot: 'prefix', 'aria-hidden': 'true' }), word('send'));
  const say = (m) => { err.textContent = m; err.hidden = !m; };
  no.addEventListener('click', () => d.hide());
  go.addEventListener('click', async () => {
    say('');
    if (!faith.checked) { say(word('need_faith')); return; }
    const mail = (email?.value || '').trim();
    if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { say(word('bad_email')); return; }
    go.loading = true;
    try {
      await o.send({ reason: why.value || reasons[0], note: String(note.value || '').trim(), email: mail });
      d.hide();
      toast(word('sent'), 'success');
    } catch (e) {
      say(e?.status === 429 || e?.code === 'rate_limited' ? word('limited') : (e?.message && !/^\w+$/.test(e.message) ? e.message : word('failed')));
    } finally { go.loading = false; }
  });
  d.append(no, go);
  d.addEventListener('sav-after-hide', (e) => { if (e.target === d) d.remove(); });
  document.body.append(d);
  customElements.whenDefined('sav-dialog').then(() => d.show());
  return d;
}
