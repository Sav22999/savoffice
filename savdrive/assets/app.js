/** SavDrive — the app: start and addresses. No other module imports this one. */
import { btn, ctxAt, dialog, empty, errText, h, icon, iconBtn, menuAt, primary, put } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t, when } from './i18n.js';
import { S, api, lazyImg, pubThumbFor, pubUrl, pubZip } from './store.js';
import { PLACES, applyTheme, brand, commands, credit, go, land, langButton, placeHref, reportDialog, reset, setUser, signOut, unverified, userMenu, verify, waiting } from './account.js';
import { CHANGES, VERSION } from './version.js';
import { pdfView } from '../../assets/savoffice/pdfview.js';
import { stuck } from '../../assets/savoffice/stuck.js';
stuck('.dhead'); // the head of the page, stuck below the top bar: a light shadow while the page scrolls under it

const root = document.getElementById('app');
let leave = null, turn = 0;

async function boot() {
  registerIcons();
  setLang(getLang());
  applyTheme();
  try {
    S.config = await api('auth.config');
    if (S.config.installed) { const me = await api('auth.me'); if (me.user) setUser(me.user, me.csrf); }
  } catch (e) {
    S.config = { installed: false, down: true };
    if (e.code !== 'network') console.error(e);
  }
  window.Identity?.setup({ name: 'SavDrive', lang: getLang, accent: '#0A6FB0', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savdrive-next');
  if (S.user?.verified && next) {
    sessionStorage.removeItem('savdrive-next');
    // SavPhotos sends here to sign in (it uses the account of SavDrive) and gets the person back
    if (/^\.\.\/savphotos\/(#[\w/-]*)?$/.test(next)) return location.replace(next);
    if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next);
  }
  addEventListener('hashchange', route);
  // the right button everywhere else in SavDrive (the drive has its own menus, by place): where to go from here
  root.addEventListener('contextmenu', (e) => {
    if (e.defaultPrevented || e.composedPath().some((n) => n.localName && (/^(input|textarea|sav-input|sav-textarea|sav-search)$/.test(n.localName) || n.isContentEditable))) return;
    // a thing of a page that says what can be done with it (a file or a folder of a link, the page of a link): that first
    let own = null, label = 'SavDrive';
    for (let n = e.target; n && n !== root && !own; n = n.parentElement) if (typeof n.soMenu === 'function') { own = n.soMenu(); label = n.getAttribute('aria-label') || label; }
    if (!own?.length && e.target.closest('a[href]')) return; // a link: the menu of SavOffice (open, new tab, copy the address)
    e.preventDefault();
    const u = S.user, ok = u?.verified && u.activated;
    const base = ok ? [...PLACES().map((d) => [d.icon, d.label, () => go(placeHref(d.id))]), '-',
      ['settings', t('settings'), () => go('#/settings')], u.master ? ['shield', t('admin'), () => go('#/admin')] : null, ['sparkles', t('changelog'), () => go('#/changelog')], '-', ['refresh-cw', t('refresh'), () => route()], ['log-out', t('sign_out'), () => signOut()]]
      : u ? [['refresh-cw', t('refresh'), () => location.reload()], ['log-out', t('sign_out'), () => signOut()]]
        : [['log-in', t('sign_in'), () => go('#/signin')], ['user-plus', t('sign_up'), () => go('#/signup')], ['sparkles', t('changelog'), () => go('#/changelog')]];
    ctxAt(e.clientX, e.clientY, own?.length ? [...own, '-', ...base] : base, { label });
  });
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

async function route() {
  const [, a = '', b = '', c = ''] = location.hash.split('/'), n = ++turn;
  leave?.();
  leave = null;
  commands(); // every address starts from the pages of SavDrive; a screen adds its own
  document.querySelectorAll('sav-dialog').forEach((d) => d.hide?.());
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 's' && b) return await shared(b, c); // c: a folder inside a shared folder
    if (a === 't' && b) { const { tempPage } = await import('./temp.js'); return await tempPage(root, b); } // a temporary link: no account needed
    document.title = 'SavDrive';
    if (a === 'changelog') return changelog();
    if (a === 'signin' || a === 'signup') return S.user ? go('#/') : land(root, a);
    if (!S.user) return land(root, a === '' || a === 'welcome' ? '' : 'signin');
    if (!S.user.verified) return unverified(root);
    if (!S.user.activated) return waiting(root);
    if (a === 'settings') { const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    if (a === 'admin' && S.user.master) { const { admin } = await import('./admin.js'); return await admin(root, b || 'overview'); }
    const { home } = await import('./drive.js');
    const x = await home(root, a, b, c);
    if (n === turn) leave = x; else x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    if (e.code === 'not_activated') { if (S.user) S.user.activated = false; return waiting(root); }
    if (e.code === 'unauthenticated') { S.user = null; return land(root, 'signin'); }
    put(root, h('div.wait', empty('cloud-off', errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

/** A download started from a menu (as the buttons of the pages of a link do with their href and download). */
const dl = (href, name) => { const a = h('a', { href, download: name || '' }); document.body.append(a); a.click(); a.remove(); };

/** A file or a folder shared with a link: anyone can see it and download it, with or without an account. */
const pubHeader = () => h('header.htop', brand(S.user ? '#/' : '#/welcome'), h('div.spacer'), S.user ? userMenu() : [langButton(), btn(t('sign_in'), { appearance: 'outline', href: '#/signin' })]);

/** Keeps asking the server about a share link (every ~5s, and when the tab comes back); decide(info) returns true to stop. */
function watchShare(tok, decide) {
  let n = 0, busy = false, dead = false;
  const here = location.hash;
  const stop = () => { dead = true; clearInterval(iv); removeEventListener('hashchange', onhash); removeEventListener('visibilitychange', wake); removeEventListener('focus', wake); };
  const onhash = () => { if (location.hash !== here) stop(); };
  const poll = async () => { if (dead || busy) return; busy = true; try { const r = await api('pub.info', undefined, { t: tok }); if (!dead && decide(r)) { stop(); return; } } catch { /* keep watching */ } busy = false; };
  const wake = () => { if (!document.hidden) poll(); };
  const iv = setInterval(() => { if (!dead && ++n % 5 === 0) poll(); }, 1000);
  addEventListener('hashchange', onhash); addEventListener('visibilitychange', wake); addEventListener('focus', wake);
}

/** A compact "time left" string, e.g. "2g 03:04:12" (days only when there is at least one). */
const fmtLeft = (ms) => { const p = (x) => String(x).padStart(2, '0'); let s = Math.max(0, Math.floor(ms / 1000)); const d = Math.floor(s / 86400); s -= d * 86400; const hr = Math.floor(s / 3600); s -= hr * 3600; const mi = Math.floor(s / 60); s -= mi * 60; return (d ? d + t('emb_d') + ' ' : '') + `${p(hr)}:${p(mi)}:${p(s)}`; };

async function shared(tok, sub = '') {
  if (!root.querySelector('.pubf')) put(root, h('div.wait', h('sav-spinner', { style: 'font-size:2rem' }))); // inside a folder link: the page stays until the next folder is there
  let info;
  const n = turn; // another address meanwhile (a click on the next folder before this one arrived): this answer is not drawn
  try { info = await api('pub.info', undefined, { t: tok, in: sub || undefined }); } catch (e) {
    if (n !== turn) return;
    put(root, h('div.home', pubHeader(), h('div.wait', empty('link-2-off', t('pub_gone'), t('pub_gone_t'))), credit()));
    document.title = t('pub_gone') + ' – SavDrive';
    return;
  }
  if (n !== turn) return;
  if (info.embargo) return embargoPage(tok, info.embargo, sub);
  if (info.folder) return folderPage(tok, info);
  const f = info.file;
  const { kindOf, bytes } = await import('./drive.js');
  const { NAMES } = await import('./office.js');
  const k = kindOf(f), src = pubUrl(tok, true);
  const view = k.k === 'image' ? h('img.pvimg', { src, alt: f.name }) : k.k === 'pdf' ? pdfView(src, { title: f.name }) : k.k === 'video' ? h('sav-video.pvvid', { src, label: f.name }) : k.k === 'audio' ? h('div.pvaud', icon('music'), h('sav-audio', { src, label: f.name }))
    : h('div.pvnone', f.app ? h('img', { src: `../${f.app}/icons/favicon.svg`, width: 72, height: 72, alt: '' }) : h('span.tic.big', { style: `--fc:${k.c}` }, icon(k.ic)), h('b', f.name), f.app ? h('p.muted', t('pub_app', { app: NAMES[f.app] })) : null);
  // an end of availability: a live "available until … · N left" line; the file locks again when it passes
  const untilLeft = f.until ? h('b.pubuntil-left') : null;
  const untilBar = f.until ? h('div.pubuntil', icon('clock'), h('span', t('emb_until', { date: when(f.until) })), untilLeft) : null;
  const report = ['flag', t('rep_link'), () => reportDialog(tok)];
  const pubMain = h('main.pubm', { 'aria-label': f.name }, h('div.pubhead', h('div', h('h1', f.name), h('p.muted', t('pub_by', { name: f.owner, size: bytes(f.size) }))), h('span.grow'), btn(t('rep_link'), { icon: 'flag', appearance: 'ghost', size: 'sm', title: t('rep_link'), onclick: () => reportDialog(tok) }), primary(t('download'), { icon: 'download', href: pubUrl(tok), download: f.name })),
      untilBar, f.desc ? h('p.pubdesc.muted', f.desc) : null, h('div.pubview', view));
  // the right button on the page: what its buttons do
  pubMain.soMenu = () => [['download', t('download'), () => dl(pubUrl(tok), f.name)], '-', report];
  put(root, h('div.home.pubp', pubHeader(), pubMain, credit()));
  document.title = f.name + ' – SavDrive';
  if (f.until) {
    // count down to the end, and (like a withdraw) go back to the waiting/expired page the moment it is no longer available
    untilWatch(tok, f.until, untilLeft);
  } else if (f.revocable) {
    // open only thanks to a manual release: if the owner withdraws it, the file locks again and this page goes back to waiting
    watchShare(tok, (r) => (r.embargo ? (embargoPage(tok, r.embargo), true) : false));
  }
}

/** An end of availability: counts down in `left`, and (like a withdraw) goes back to the waiting/expired page the moment it is no longer available. */
function untilWatch(tok, iso, left, sub = '') {
  const until = new Date(iso).getTime(), here = location.hash;
  let n = 0, busy = false, dead = false;
  const stop = () => { dead = true; clearInterval(iv); removeEventListener('hashchange', onhash); removeEventListener('visibilitychange', wake); removeEventListener('focus', wake); };
  const onhash = () => { if (location.hash !== here) stop(); };
  const check = async () => { if (dead || busy) return; busy = true; try { const r = await api('pub.info', undefined, { t: tok }); if (!dead && r.embargo) { stop(); embargoPage(tok, r.embargo, sub); return; } } catch { /* keep watching */ } busy = false; };
  const wake = () => { if (!document.hidden) check(); };
  const paint = () => { const ms = until - Date.now(); if (ms > 0) left.textContent = ' · ' + t('emb_until_left', { time: fmtLeft(ms) }); else check(); };
  const iv = setInterval(() => { if (dead) return; paint(); if (++n % 5 === 0) check(); }, 1000);
  addEventListener('hashchange', onhash); addEventListener('visibilitychange', wake); addEventListener('focus', wake);
  paint();
}

/**
 * A folder shared with a link (#/s/<token>, #/s/<token>/<folder inside it>): read only. Its folders open here, its files
 * are previewed (pictures, PDF, video, audio) or downloaded; the folder, and each folder inside it, as a ZIP.
 */
async function folderPage(tok, info) {
  const { kindOf, bytes } = await import('./drive.js');
  const { NAMES } = await import('./office.js');
  const f = info.folder, sub = f.id === f.root ? '' : f.id;
  const addr = (id) => '#/s/' + tok + (id && id !== f.root ? '/' + id : '');
  const coll = new Intl.Collator(getLang(), { numeric: true, sensitivity: 'base' });
  const items = [...info.items].sort((x, y) => (x.kind === y.kind ? coll.compare(x.name, y.name) : x.kind === 'folder' ? -1 : 1));
  const files = items.filter((x) => x.kind === 'file');
  const nItems = (n) => t(n === 1 ? 'n_items_1' : 'n_items', { n });
  const zipOk = (x) => x.count > 0 && x.size < 4e9; // a folder inside it: the server checks again (pub.zip)
  const dlBtn = (href, name, label) => h('sav-tooltip', { content: label, delay: 350 }, h('sav-button', { icon: 'download', label, href, download: name, appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }));
  const plain = (x) => { const k = kindOf(x); return x.app ? h('span.tic.app', h('img', { src: `../${x.app}/icons/favicon.svg`, alt: '', width: 26, height: 26 })) : h('span.tic', { style: `--fc:${k.c}` }, icon(k.ic)); };
  const thumb = (x) => {
    if (x.kind === 'folder') return h('span.fic', { style: '--fc:#5f7d95' }, icon('folder'));
    if (kindOf(x).k !== 'image' || x.size >= 40e6) return plain(x);
    const box = h('span.tic.pfimg');
    box.append(lazyImg(h('img', { alt: '', decoding: 'async' }), () => pubThumbFor(tok, x.id), () => box.replaceWith(plain(x))));
    return box;
  };
  const row = (x) => menuOn(h('div.tprow.pfrow', { role: 'listitem', 'aria-label': x.name }, thumb(x),
    x.kind === 'folder'
      ? h('a.pfn', { href: addr(x.id) }, h('b', { title: x.name }, x.name), h('small.muted', x.count ? `${nItems(x.count)} · ${bytes(x.size)}` : t('folder_empty')))
      : h('button.pfn', { type: 'button', onclick: () => preview(x) }, h('b', { title: x.name }, x.name), h('small.muted', `${bytes(x.size)} · ${when(x.updated)}`)),
    x.kind === 'file' ? dlBtn(pubUrl(tok, false, x.id), x.name, t('download')) : zipOk(x) ? dlBtn(pubZip(tok, x.id), x.name + '.zip', t('download_zip')) : null), x);
  // the right button on a file or a folder of the link: open it, download it
  const menuOn = (n, x) => {
    n.soMenu = () => x.kind === 'folder'
      ? [['folder-open', t('open'), () => { location.hash = addr(x.id); }], zipOk(x) ? ['download', t('download_zip'), () => dl(pubZip(tok, x.id), x.name + '.zip')] : null]
      : [['eye', t('preview'), () => preview(x)], ['download', t('download'), () => dl(pubUrl(tok, false, x.id), x.name)]];
    return n;
  };
  const crumbs = info.path.length > 1 ? h('sav-breadcrumb.crumbs.pubcrumbs', { label: t('path') }, info.path.map((p, i) => h('sav-breadcrumb-item', { href: i === info.path.length - 1 ? null : addr(p.id) }, p.name))) : null;
  const untilLeft = f.until ? h('b.pubuntil-left') : null;
  const untilBar = f.until ? h('div.pubuntil', icon('clock'), h('span', t('emb_until', { date: when(f.until) })), untilLeft) : null;
  // a link that lets people add (Add only): Add files and New folder, and files dropped on the page, into the folder open
  const again = () => shared(tok, sub);
  let adding = null, sendTo = null, addItems = null;
  if (f.canAdd) {
    const { addButtons, addMenu, sendToFolder } = await import('./pubadd.js');
    sendTo = (fs) => sendToFolder(tok, sub, fs, again);
    adding = h('div.pubadd', h('span.pubaddt.muted.small', t('pub_can_add')), h('span.grow'), ...addButtons(tok, sub, again));
    addItems = addMenu(tok, sub, again);
  }
  const fMain = h('main.pubm', { 'aria-label': f.name }, h('div.pubhead', h('span.fic.pubfic', { style: '--fc:#5f7d95' }, icon('folder')), h('div.pubht', h('h1', f.name), h('p.muted', t('pub_by', { name: f.owner, size: bytes(f.size) }) + ' · ' + (f.count ? nItems(f.count) : t('folder_empty')))), h('span.grow'),
      btn(t('rep_link'), { icon: 'flag', appearance: 'ghost', size: 'sm', title: t('rep_link'), onclick: () => reportDialog(tok) }),
      f.zip ? primary(t('download_zip'), { icon: 'download', href: pubZip(tok, sub), download: f.name + '.zip' }) : null),
      untilBar, f.desc && !sub ? h('p.pubdesc.muted', f.desc) : null, crumbs, adding,
      f.files && !f.zip ? h('p.muted.small', t('zip_too_big')) : null,
      items.length ? h('div.tplist.pflist', { role: 'list', 'aria-label': f.name }, items.map(row)) : h('div.pubview.pfempty', empty('folder', t('folder_empty'), '')),
      h('p.muted.small', t(f.canAdd ? 'pub_folder_note_add' : 'pub_folder_note')));
  // the right button on the page: adding (a link that lets people add), the ZIP of the folder open, a report
  fMain.soMenu = () => [...(addItems || []), addItems ? '-' : null, f.zip ? ['download', t('download_zip'), () => dl(pubZip(tok, sub), f.name + '.zip')] : null, f.zip ? '-' : null, ['flag', t('rep_link'), () => reportDialog(tok)]];
  put(root, h('div.home.pubp.pubf', pubHeader(), fMain, credit()));
  document.title = f.name + ' – SavDrive';
  if (sendTo) {
    const page = root.querySelector('.pubf');
    window.SavOffice?.dropOpen?.({ icon: 'upload', when: () => page.isConnected, title: t('pub_drop'), drop: (e) => { const fs = [...e.dataTransfer.files].filter((x) => x.size || x.type); if (fs.length) sendTo(fs); } });
  }
  if (f.until) untilWatch(tok, f.until, untilLeft, sub);
  else if (f.revocable) watchShare(tok, (r) => (r.embargo ? (embargoPage(tok, r.embargo, sub), true) : false));

  /** A file of the folder in a large window; the arrows go to the files next to it. */
  function preview(x) {
    let i = Math.max(0, files.findIndex((y) => y.id === x.id));
    const stage = h('div.pvstage'), bar = h('div.pvinfo');
    const show = () => {
      const g = files[i], k = kindOf(g), src = pubUrl(tok, true, g.id);
      d.setAttribute('label', g.name);
      put(bar, h('small.muted', `${bytes(g.size)} · ${t('modified')} ${when(g.updated)}`), h('span.grow'), primary(t('download'), { size: 'sm', icon: 'download', href: pubUrl(tok, false, g.id), download: g.name }));
      const none = () => h('div.pvnone', plain(g), h('b', g.name), h('p.muted', g.app ? t('pub_app', { app: NAMES[g.app] || g.app }) : t('pv_none')));
      if (k.k === 'image') put(stage, h('img.pvimg', { src, alt: g.name, onerror: () => put(stage, none()) }));
      else if (k.k === 'pdf') put(stage, pdfView(src, { title: g.name }));
      else if (k.k === 'video') put(stage, h('sav-video.pvvid', { src, label: g.name }));
      else if (k.k === 'audio') put(stage, h('div.pvaud', icon('music'), h('sav-audio', { src, label: g.name })));
      else put(stage, none());
    };
    const nav = (dir) => { if (files.length < 2) return; i = (i + dir + files.length) % files.length; show(); };
    const prev = iconBtn('chevron-left', t('previous'), () => nav(-1), { class: 'pvnav l' }), next = iconBtn('chevron-right', t('next'), () => nav(1), { class: 'pvnav r' });
    const d = dialog({ title: x.name, width: '72rem', cls: 'pv', body: [h('div.pvwrap', files.length > 1 ? prev : null, stage, files.length > 1 ? next : null), bar] });
    d.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') nav(-1); else if (e.key === 'ArrowRight') nav(1); });
    show();
  }
}

/**
 * A share link with a scheduled release ("embargo") not open yet: it shows only what the owner chose (name, description,
 * size, type, the release time and a live countdown). The server clock decides availability — this page just keeps asking:
 * it opens the file by itself at the set time, and also catches an early release by the owner (a poll every ~20s).
 */
async function embargoPage(tok, em, sub = '') {
  const { bytes } = await import('./drive.js');
  const { NAMES } = await import('./office.js');
  const expired = !!em.expired; // the availability ended (vs not yet started)
  const target = em.at && !expired ? new Date(em.at).getTime() : 0;
  const pad = (n) => String(n).padStart(2, '0');
  // a soft, dynamic countdown: a card per unit (days appear only when at least a day is left), the seconds give a small pop
  const units = ['d', 'h', 'm', 's'], uv = {}, ucard = {};
  const buildCount = () => { const row = h('div.countdown'); for (const k of units) { uv[k] = h('b.cu-v', '00'); ucard[k] = h('div.cu', uv[k], h('span.cu-l', t('cu_' + k))); row.append(ucard[k]); } return row; };
  const count = target ? buildCount() : null;
  const opening = h('p.embopen', { hidden: true }, h('sav-spinner', { style: 'font-size: 1.1rem' }), h('span', t('emb_opening')));
  const setUnit = (k, val) => { const s = pad(val); if (uv[k].textContent === s) return; uv[k].textContent = s; uv[k].classList.remove('tick'); void uv[k].offsetWidth; uv[k].classList.add('tick'); };
  const meta = [em.size != null ? bytes(em.size) : null, em.type ? (em.app ? NAMES[em.app] : em.type) : null].filter(Boolean).join(' · ');
  const heading = em.name || (expired ? t('emb_expired') : t('emb_title'));
  const card = h('div.embcard',
    h('span.embicon' + (expired ? '.embgone' : ''), { style: '--fc:#0a6fb0' }, icon(expired ? 'lock' : em.at ? 'clock' : 'lock')),
    h('h1', heading),
    em.desc ? h('p.embdesc', em.desc) : null,
    expired ? h('p.muted', t('emb_expired_t')) : target ? h('div.embtime', h('p.muted.small', t('emb_from')), h('p.embat', when(em.at)), count, opening) : h('p.muted', t('emb_manual')),
    meta ? h('p.muted.small', meta) : null,
    expired ? null : h('p.muted.small.embauto', t('emb_auto')),
    h('p', btn(t('rep_link'), { icon: 'flag', appearance: 'ghost', size: 'sm', onclick: () => reportDialog(tok) })));
  put(root, h('div.home.pubp', pubHeader(), h('main.pubm.embm', card), credit()));
  document.title = heading + ' – SavDrive';

  let secs = 1, busy = false, dead = false;
  const here = location.hash;
  const stop = () => { dead = true; clearInterval(iv); removeEventListener('hashchange', onhash); removeEventListener('visibilitychange', wake); removeEventListener('focus', wake); };
  const onhash = () => { if (location.hash !== here) stop(); };
  const recheck = async () => {
    if (dead || busy) return;
    busy = true;
    try {
      const r = await api('pub.info', undefined, { t: tok });
      if (dead) return;
      if (!r.embargo) { stop(); shared(tok, sub); return; } // released: open the file (or the folder)
      if (JSON.stringify(r.embargo) !== JSON.stringify(em)) { stop(); embargoPage(tok, r.embargo, sub); return; } // the owner changed the time, the text or what is shown
    } catch { /* keep waiting */ }
    busy = false;
  };
  const wake = () => { if (!document.hidden) recheck(); }; // back on this tab: open at once if it was released meanwhile
  const tick = () => {
    if (dead) return;
    if (target) {
      const ms = target - Date.now();
      if (ms > 0) {
        let s = Math.floor(ms / 1000); const d = Math.floor(s / 86400); s -= d * 86400; const hr = Math.floor(s / 3600); s -= hr * 3600; const mi = Math.floor(s / 60); s -= mi * 60;
        ucard.d.hidden = d === 0;
        setUnit('d', d); setUnit('h', hr); setUnit('m', mi); setUnit('s', s);
      } else { if (count) count.hidden = true; opening.hidden = false; recheck(); }
    }
    if (secs % 5 === 0) recheck(); // a manual release, or an early one, shows up within a few seconds
    secs++;
  };
  const iv = setInterval(tick, 1000);
  addEventListener('hashchange', onhash);
  addEventListener('visibilitychange', wake);
  addEventListener('focus', wake);
  tick();
}

function changelog() {
  const it = getLang() === 'it', day = (d) => new Date(d + 'T12:00:00').toLocaleDateString(getLang(), { day: 'numeric', month: 'long', year: 'numeric' });
  put(root, h('div.home.setp', h('header.htop', brand(S.user ? '#/' : '#/welcome'), h('div.spacer'), S.user ? userMenu() : [langButton(), btn(t('sign_in'), { appearance: 'outline', href: '#/signin' })]),
    h('main.smain.chlog', h('div.shd', btn(t('home'), { icon: 'arrow-left', appearance: 'ghost', onclick: () => go(S.user ? '#/' : '#/welcome') }), h('h1', t('changelog'))), h('p.muted', t('changelog_t', { v: VERSION })),
      h('div.vlist', CHANGES.map((c) => h('section.vcard', h('div.vhead', h('sav-badge', { variant: c.v === VERSION ? 'primary' : 'neutral', appearance: 'soft', pill: true }, 'v' + c.v), c.v === VERSION ? h('small.vnow', t('current_v')) : null, h('span.grow'), h('time', { datetime: c.date }, day(c.date))), h('ul', c.items.map((x) => h('li', x[it ? 1 : 0]))))))), credit()));
  document.title = t('changelog') + ' – SavDrive';
}

boot();
