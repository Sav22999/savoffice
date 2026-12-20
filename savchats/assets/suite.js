/**
 * SavChats — something made in another app of SavOffice, sent in a chat (the + menu, «From a SavOffice app»):
 *   - a copy: one of the documents of that app (the list it keeps in SavDrive, office.get), made into its file by the app
 *     itself: the document opens in a frame out of sight (?so-copy=…), its editor makes the file as «Download» does and
 *     hands it back (SavOffice.exporter in savoffice.js); it goes as any file. «Choose in SavDrive» takes files of SavDrive
 *     instead (SavOffice.pickDrive, the kinds of file of that app);
 *   - a link to take part (the apps where a document is shared with single-use links: SavDocuments, SavSpreadsheets,
 *     SavBooks, SavPresentations): one link for each person of the chat, made in that app (same site, its cookie) and sealed
 *     only for that person, so nobody opens the link of another. Whoever opens it first, signed in, gets the access chosen
 *     (edit, comment, view) on the document of the owner, who manages it from the app as any other person it was shared with.
 * A message with links is m.t 'inv', m.inv {app, title, role, url (the link of this person; none on the side of who sent it),
 * n (how many links were made: who sent it)}.
 */
import { t } from './i18n.js';
import { btn, dialog, h, icon, select } from './ui.js';

/** The apps whose files can be sent: the kinds of file of each (its own first), and how a document is shared by link. */
export const APPS = [
  { app: 'savdocuments', name: 'SavDocuments', ext: ['savdoc', 'docx', 'odt', 'doc', 'rtf', 'md', 'txt', 'html'], link: 'docs' },
  { app: 'savspreadsheets', name: 'SavSpreadsheets', ext: ['savspr', 'xlsx', 'xlsm', 'xls', 'ods', 'csv', 'tsv'], link: 'docs' },
  { app: 'savpresentations', name: 'SavPresentations', ext: ['savpre', 'pptx', 'ppt', 'odp'], link: 'deck' },
  { app: 'savbooks', name: 'SavBooks', ext: ['savboo', 'epub', 'fb2'], link: 'docs' },
  { app: 'savpdfs', name: 'SavPdfs', ext: ['pdf'] },
  { app: 'savdiagrams', name: 'SavDiagrams', ext: ['savdia', 'drawio'] },
  { app: 'savwhiteboard', name: 'SavWhiteboard', ext: ['savwhi'] },
  { app: 'savnotes', name: 'SavNotes', ext: ['savnot'] },
  { app: 'savscores', name: 'SavScores', ext: ['savsco', 'musicxml', 'mxl'] },
  { app: 'savtasks', name: 'SavTasks', ext: ['savtas'] },
  { app: 'savcalendar', name: 'SavCalendar', ext: ['savcal', 'ics'], card: 'event' },
  { app: 'savforms', name: 'SavForms', ext: ['savfor'] },
  { app: 'savsplits', name: 'SavSplits', ext: ['savspl'] },
  { app: 'savschedules', name: 'SavSchedules', ext: ['savsch'] },
  { app: 'savcontacts', name: 'SavContacts', ext: ['savcon', 'vcf'], card: 'contact' },
  { app: 'savinvites', name: 'SavInvites', ext: [], card: 'invite' },
];
export const appOf = (id) => APPS.find((a) => a.app === id) || null;
export const appLogo = (id, size = 28) => h('img.applogo', { src: `../${id}/icons/favicon.svg`, alt: '', width: size, height: size, draggable: false });
const ROLES = ['editor', 'commenter', 'viewer'];
const HOURS = [24, 168, 720];

/** The account in that app (its cookie on this site): its csrf, or null when it is not used there. */
async function meIn(app) {
  const d = await fetch(`../${app}/api/?r=auth.me`, { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()).catch(() => null);
  return d?.user ? d : null;
}
async function call(app, r, body, csrf) {
  const res = await fetch(`../${app}/api/?r=${r}`, { method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', headers: body ? { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf } : {}, body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => ({ ok: false, error: 'server' }));
  if (!res.ok || j.ok === false) throw Object.assign(new Error(j.error || 'server'), { code: j.error === 'rate_limited' ? 'rate_limited' : j.error === 'too_many' ? 'suite_too_many' : 'suite_failed' });
  return j;
}
/** The documents of this account in the app that it owns (only the owner makes links), newest first. */
async function myDocs(a) {
  if (a.link === 'deck') {
    const j = await call(a.app, 'home.list');
    return (j.decks || []).filter((d) => d.role === 'owner' && !d.trashed && d.status !== 'deleted').map((d) => ({ id: d.uid, title: d.title || t('untitled'), updated: d.updated }));
  }
  const j = await call(a.app, 'doc.list');
  return (j.docs || []).filter((d) => d.role === 'owner' && !d.deleted && (!d.status || d.status === 'active')).map((d) => ({ id: d.id, title: d.title || t('untitled'), updated: d.updated }));
}
/** What this account keeps in the app, as the app lists it for SavDrive: [{id, title, updated, open}] (newest first). */
async function appItems(a) {
  const r = await fetch(`../savdrive/api/?r=office.get&app=${a.app}`, { credentials: 'same-origin', cache: 'no-store' });
  if (r.status === 404) return [];
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.ok) throw new Error('suite_failed');
  return (j.items || []).map((d) => ({ id: String(d[0]), title: String(d[1] || t('untitled')), updated: d[4] || null, open: String(d[5] || '') }))
    .sort((x, y) => String(y.updated || '').localeCompare(String(x.updated || '')));
}
/** A document of the app made into its file by the app itself (in a frame out of sight): a File, or an error. */
function makeCopy(a, item) {
  return new Promise((ok, bad) => {
    const tok = (Math.random().toString(36).slice(2, 12) + Date.now().toString(36)).slice(0, 30);
    let u;
    try { u = new URL(`../${a.app}/${item.open.replace(/^\/+/, '')}`, location.href); } catch { return bad(new Error('suite_failed')); }
    if (u.origin !== location.origin || !u.pathname.startsWith(`/${a.app}/`)) return bad(new Error('suite_failed'));
    u.searchParams.set('so-copy', tok);
    const frame = h('iframe', { src: u.href, title: '', 'aria-hidden': 'true', tabindex: '-1', style: 'position:fixed;left:-12000px;top:0;width:1280px;height:900px;border:0;visibility:hidden' });
    const end = () => { clearTimeout(slow); window.removeEventListener('message', got); frame.remove(); };
    const got = (e) => {
      if (e.origin !== location.origin || e.data?.soCopy !== tok) return;
      end();
      const b = e.data.blob;
      if (b instanceof Blob && b.size) ok(new File([b], String(e.data.name || item.title).slice(0, 180), { type: b.type || '' }));
      else bad(new Error('suite_copy_fail'));
    };
    const slow = setTimeout(() => { end(); bad(new Error('suite_copy_fail')); }, 60000);
    window.addEventListener('message', got);
    document.body.append(frame);
  });
}
/** One single-use link for each person: {ID: url}. */
async function makeLinks(a, doc, role, hours, people, csrf) {
  const out = {};
  for (const p of people) {
    const label = p.label.slice(0, 60);
    const j = a.link === 'deck'
      ? await call(a.app, 'share.link', { d: doc.id, role, hours, label }, csrf)
      : await call(a.app, 'invite.create', { doc: doc.id, role, hours, label }, csrf);
    const u = typeof j.url === 'string' ? cleanUrl(a.app, j.url) : null;
    if (u) out[p.id] = u;
  }
  return out;
}
/**
 * The link of an app, kept as its path on this site (/savdocuments/#/invite/…, /savpresentations/?join=…) or null: what
 * arrives in a chat always opens on the site where the chat is, never on an address written by somebody else.
 */
export function cleanUrl(app, url) {
  try {
    const u = new URL(url, location.href);
    if (u.pathname !== `/${app}/` || u.username || u.password) return null;
    if (/^#\/invite\/[a-f0-9]{20,80}$/.test(u.hash) && !u.search) return `/${app}/${u.hash}`;
    if (/^\?join=[a-f0-9]{16,80}$/.test(u.search) && !u.hash) return `/${app}/${u.search}`;
    return null;
  } catch { return null; }
}
export const okUrl = (app, url) => !!cleanUrl(app, url);

/**
 * The window: the apps; then, for one that shares by link, Link to take part or A copy; a copy is chosen in SavDrive
 * (sendFiles), a link goes as a message (send). people: [{id, label}] the others in the chat.
 */
export function suiteDialog({ people, sendFiles, send, card }) {
  const body = h('div.suitepick');
  const d = dialog({ title: t('suite_title'), width: '34rem', body, actions: [{ label: t('cancel') }] });
  const close = () => d.hide();
  const grid = () => {
    body.replaceChildren(h('p.muted.small', t('suite_intro')), h('div.suiteapps', APPS.map((a) => h('button.suiteapp', { type: 'button', onclick: () => chose(a) }, appLogo(a.app, 30), h('span.suitename', h('b', a.name), h('small.muted', t(a.card ? 'suite_card_' + a.card : a.link ? 'suite_link_too' : 'suite_copy_only')))))));
  };
  const head = (a) => h('div.suitehead', appLogo(a.app, 30), h('b', a.name));
  const backTo = (fn) => btn(t('back'), { size: 'sm', icon: 'arrow-left', appearance: 'ghost', variant: 'neutral', onclick: fn });
  /** The files of SavDrive of the kinds of that app (who keeps a .docx in SavDrive, not in SavDocuments). */
  const fromDrive = async (a) => {
    close();
    if (!window.SavOffice?.pickDrive) return;
    const files = await window.SavOffice.pickDrive({ multiple: true, ext: a.ext, title: t('suite_drive_title', { app: a.name }) });
    if (files?.length) await sendFiles(files);
  };
  const driveBtn = (a) => btn(t('suite_drive'), { size: 'sm', icon: 'hard-drive', appearance: 'outline', variant: 'neutral', onclick: () => fromDrive(a) });
  /** A copy: the documents of that app (only those), one or more, each made into its file by the app. */
  const copy = async (a) => {
    if (a.drive) return fromDrive(a);
    body.replaceChildren(head(a), h('p.muted', t('loading')));
    const back = a.link ? () => chose(a) : grid;
    if (!(await meIn(a.app))) {
      body.replaceChildren(head(a), h('p', t('suite_signin_copy', { app: a.name })),
        h('div.prow.wrap', h('a.sav-link', { href: `../${a.app}/`, target: '_blank', rel: 'noopener' }, t('suite_open', { app: a.name })), h('span.spacer'), backTo(back), driveBtn(a)));
      return;
    }
    let items = [];
    try { items = await appItems(a); } catch { body.replaceChildren(head(a), h('p', t('suite_failed')), h('div.prow.wrap', backTo(back), h('span.spacer'), driveBtn(a))); return; }
    if (!items.length) { body.replaceChildren(head(a), h('p', t('suite_noitems', { app: a.name })), h('div.prow.wrap', backTo(back), h('span.spacer'), driveBtn(a))); return; }
    const picked = new Set();
    const q = h('sav-input', { label: t('suite_search'), clearable: true });
    const list = h('div.suitedocs', { role: 'listbox', 'aria-multiselectable': 'true', 'aria-label': t('suite_docs') });
    const state = h('p.muted.small.suitestate', { 'aria-live': 'polite' });
    const go = btn(t('suite_copy_send', { n: 0 }), { icon: 'send-horizontal', variant: 'primary', appearance: 'solid', disabled: true, onclick: async () => {
      if (!picked.size || go.loading) return;
      go.loading = true;
      const files = [], bad = [];
      for (const x of items.filter((y) => picked.has(y))) {
        state.textContent = t('suite_copy_prep', { title: x.title });
        try { files.push(await makeCopy(a, x)); } catch { bad.push(x.title); }
      }
      go.loading = false;
      state.textContent = '';
      if (bad.length) { const { toast } = await import('./ui.js'); toast(t('suite_copy_fail', { title: bad.join(', '), app: a.name }), 'danger'); }
      if (!files.length) return;
      close();
      await sendFiles(files);
    } });
    const paintGo = () => { go.disabled = !picked.size; go.textContent = t('suite_copy_send', { n: picked.size }); };
    const draw = () => {
      const s = (q.value || '').trim().toLowerCase();
      list.replaceChildren(...items.filter((x) => !s || x.title.toLowerCase().includes(s)).slice(0, 300).map((x) => h('button.suitedoc', { type: 'button', role: 'option', 'aria-selected': picked.has(x) ? 'true' : 'false', onclick: (e) => {
        if (picked.has(x)) picked.delete(x); else if (picked.size < 10) picked.add(x);
        e.currentTarget.setAttribute('aria-selected', picked.has(x) ? 'true' : 'false'); paintGo();
      } }, appLogo(a.app, 22), h('span.grow', x.title), x.updated ? h('small.muted', new Date(String(x.updated).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(String(x.updated)) ? '' : 'Z')).toLocaleDateString()) : null)));
    };
    q.addEventListener('sav-input', draw); q.addEventListener('input', draw);
    draw(); paintGo();
    body.replaceChildren(head(a), h('p.muted.small', t('suite_copy_how', { app: a.name })), q, list, state,
      h('div.prow.wrap', backTo(back), driveBtn(a), h('span.spacer'), go));
  };
  const chose = (a) => {
    // a contact, an event, an invitation: a card (cards.js), or files of SavDrive (.vcf, .ics)
    if (a.card && card) { close(); return card(a.card, a.ext.length ? () => fromDrive(a) : null); }
    if (!a.link) return copy(a);
    body.replaceChildren(
      h('div.suitehead', appLogo(a.app, 30), h('b', a.name)),
      h('div.suitechoice',
        h('button.suiteopt', { type: 'button', onclick: () => linkStep(a) }, icon('users'), h('span', h('b', t('suite_link')), h('small.muted', t('suite_link_t')))),
        h('button.suiteopt', { type: 'button', onclick: () => copy(a) }, icon('copy'), h('span', h('b', t('suite_copy')), h('small.muted', t('suite_copy_t'))))),
      btn(t('back'), { size: 'sm', icon: 'arrow-left', appearance: 'ghost', variant: 'neutral', onclick: grid }));
  };
  const linkStep = async (a) => {
    body.replaceChildren(h('div.suitehead', appLogo(a.app, 30), h('b', a.name)), h('p.muted', t('loading')));
    const me = await meIn(a.app);
    if (!me) {
      body.replaceChildren(h('div.suitehead', appLogo(a.app, 30), h('b', a.name)), h('p', t('suite_signin', { app: a.name })),
        h('div.prow.wrap', h('a.sav-link', { href: `../${a.app}/`, target: '_blank', rel: 'noopener' }, t('suite_open', { app: a.name })), btn(t('back'), { size: 'sm', icon: 'arrow-left', appearance: 'ghost', variant: 'neutral', onclick: () => chose(a) })));
      return;
    }
    let docs = [];
    try { docs = await myDocs(a); } catch { body.replaceChildren(h('p', t('suite_failed'))); return; }
    if (!docs.length) {
      body.replaceChildren(h('div.suitehead', appLogo(a.app, 30), h('b', a.name)), h('p', t('suite_nodocs', { app: a.name })), btn(t('back'), { size: 'sm', icon: 'arrow-left', appearance: 'ghost', variant: 'neutral', onclick: () => chose(a) }));
      return;
    }
    let pick = null;
    const role = select(t('suite_role'), ROLES.map((r) => [r, t('suite_role_' + r)]), 'editor', null, { size: 'md' });
    const hours = select(t('suite_hours'), HOURS.map((x) => [String(x), t('suite_hours_' + x)]), '168', null, { size: 'md' });
    const q = h('sav-input', { label: t('suite_search'), clearable: true });
    const list = h('div.suitedocs', { role: 'listbox', 'aria-label': t('suite_docs') });
    const go = btn(t('suite_send', { n: people.length }), { icon: 'send-horizontal', variant: 'primary', appearance: 'solid', disabled: true, onclick: async () => {
      if (!pick || go.loading) return;
      go.loading = true;
      try {
        const urls = await makeLinks(a, pick, role.value, +hours.value, people, me.csrf);
        if (!Object.keys(urls).length) throw Object.assign(new Error('suite_failed'), { code: 'suite_failed' });
        await send({ app: a.app, title: pick.title.slice(0, 160), role: role.value, urls });
        close();
      } catch (e) { const { fail } = await import('./ui.js'); fail(e); } finally { go.loading = false; }
    } });
    const draw = () => {
      const s = (q.value || '').trim().toLowerCase();
      list.replaceChildren(...docs.filter((x) => !s || x.title.toLowerCase().includes(s)).slice(0, 200).map((x) => h('button.suitedoc', { type: 'button', role: 'option', 'aria-selected': pick === x ? 'true' : 'false', onclick: () => { pick = x; go.disabled = false; draw(); } },
        appLogo(a.app, 22), h('span.grow', x.title), x.updated ? h('small.muted', new Date(x.updated).toLocaleDateString()) : null)));
    };
    q.addEventListener('sav-input', draw); q.addEventListener('input', draw);
    draw();
    body.replaceChildren(h('div.suitehead', appLogo(a.app, 30), h('b', a.name)), h('p.muted.small', t('suite_link_how')), q, list, h('div.prow2.wrap.suiteopts', role, hours),
      h('div.prow.wrap', btn(t('back'), { size: 'sm', icon: 'arrow-left', appearance: 'ghost', variant: 'neutral', onclick: () => chose(a) }), h('span.spacer'), go));
  };
  grid();
  return d;
}

/** A message with a link to take part: the app, the document, the access, and Take part (only the person it is for). */
export function inviteView(m) {
  const v = m.inv || {}, a = appOf(v.app);
  const path = a && v.url ? cleanUrl(v.app, v.url) : null;
  return h('div.invcard', h('div.invhead', appLogo(v.app, 34), h('span.grow', h('b', v.title || t('untitled')), h('small.muted', (a?.name || '') + ' · ' + t('suite_role_' + (ROLES.includes(v.role) ? v.role : 'viewer'))))),
    m.me ? h('small.muted', t('suite_sent_n', { n: v.n || 0 }))
      : path ? h('a.invgo', { href: new URL(path, location.origin).href, target: '_blank', rel: 'noopener' }, icon('log-in'), t('suite_join'))
        : h('small.muted', t('suite_nolink')),
    m.me ? null : h('small.muted.invnote', t('suite_once')));
}
