/**
 * SavChats — the app: start and addresses.
 *   #/ the chats · #/c/<uid> a chat · #/archived[/<uid>] the chats put aside · #/trash the chats and contacts in the trash · #/contacts[/<ID>] · #/add/<ID>[?k=…] the link
 *   · #/i/<secret>?k=… an invitation link (invites.js)
 *   (or the QR code) of somebody · #/settings[/<section>] · #/changelog · #/welcome, #/signin, #/signup, #/verify/<token>,
 *   #/reset/<token>
 *
 * Messages encrypted end to end, without a phone number: every account has a SavChats ID, and everything it keeps (contacts,
 * chats, messages, settings, its private key) is encrypted in this browser with the Vault of SavDrive (vault.js); the
 * messages travel encrypted with the keys of the two people (crypto.js, sync.js). Only an account can use it, never a
 * guest. While the Vault is closed nothing can be read and nothing arrives (the messages wait on the server).
 *
 * Files handed over by another app of SavOffice (?handoff=…) or opened from SavDrive (?savdrive=…) come in through
 * SavOffice.fromDrive: the person chooses the chat they go to.
 *
 * EXPERIMENT_MASTERS_ONLY in lib/bootstrap.php (told to the app by auth.config as mastersOnly), when on, keeps it to the
 * master admins; the others then see account.js adminOnly.
 */
import { btn, dialog, empty, errText, fail, h, primary, put, toast, face, hue } from './ui.js';
import { registerIcons } from './icons.js';
import { getLang, setLang, t } from './i18n.js';
import { S, api } from './store.js';
import { adminOnly, commands, applyTheme, go, land, reset, setUser, unverified, verify } from './account.js';
import { isOpen, lock, onOpen, unlock } from './vault.js';
import { convName, loadAll, flush } from './data.js';
import { startSync } from './sync.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const root = document.getElementById('app');
let leave = null, turn = 0, asked = false;
const shut = () => S.config?.mastersOnly !== false && !S.user?.master; // kept to the master admins, and this account is not one

// the Vault opened: the archive read again and opened, and the messages start to arrive
onOpen(async () => { await loadAll(); applyTheme(); startSync(); import('./contacts.js').then((m) => { m.loadBook(true); setInterval(() => m.loadBook(), 300000); addEventListener('focus', () => m.loadBook()); }).catch(() => {}); if (S.pending) setTimeout(shareFiles, 50); });

/** Files given by another app: to which chat? */
async function shareFiles() {
  const files = S.pending;
  if (!files?.length || !isOpen()) return;
  S.pending = null;
  const list = [...S.convs.values()].filter((c) => (c.rev || S.last.get(c.uid)) && !c.left && !c.trashed).sort((a, b) => (S.last.get(b.uid)?.at || 0) - (S.last.get(a.uid)?.at || 0));
  let d;
  const pickOne = (c) => {
    d.hide();
    go('#/c/' + c.uid);
    const tries = Date.now();
    const wait = () => { if (window.__savchatsSend) window.__savchatsSend(files); else if (Date.now() - tries < 8000) setTimeout(wait, 150); };
    setTimeout(wait, 200);
  };
  d = dialog({ title: t('share_to'), width: '28rem', body: h('div.stack', h('p.muted', files.map((f) => f.name).join(', ')), list.length ? h('div.plist', list.map((c) => h('button.prow2', { type: 'button', onclick: () => pickOne(c) }, c.type === 'g' ? face(c.name || '', hue(c.gid), 34) : face(convName(c), hue(c.peer), 34), h('div.grow', h('b', convName(c)))))) : empty('message-circle', t('no_chats'), t('no_chats_t'))), actions: [{ label: t('cancel') }] });
}

async function start() {
  await loadAll();
  // the Vault remembered for 30 minutes (here or in another app of the suite) opens without asking, on any page
  if (!isOpen()) await unlock({ ask: false }).catch(() => false);
  applyTheme();
  if (isOpen()) startSync();
}

async function boot() {
  registerIcons();
  setLang(getLang());
  applyTheme();
  shape(kindOf(location.hash.split('?')[0].split('/'))); // the screen's shape while the account is asked, instead of an empty page
  try {
    S.config = await api('auth.config');
    if (S.config.installed) {
      let me = await api('auth.me');
      // signed in to SavSchedules before this folder got the cookie of the suite: SavSchedules hands its session over
      if (!me.user) { const r = await fetch('../savschedules/api/?r=auth.me', { cache: 'no-store' }).then((x) => x.json()).catch(() => null); if (r?.user) me = await api('auth.me'); }
      if (me.user) setUser(me.user, me.csrf);
    }
  } catch (e) {
    S.config = { installed: false, down: true };
    if (e.code !== 'network') console.error(e);
  }
  window.Identity?.setup({ name: 'SavChats', lang: getLang, accent: '#24345A', accept: 'acceptTerms', acceptUrl: () => 'terms.html', body: () => ({ lang: getLang() }) });
  const next = sessionStorage.getItem('savchats-next');
  if (S.user?.verified && next) { sessionStorage.removeItem('savchats-next'); if (/^(#\/?(signin|signup|welcome)?)?$/.test(location.hash)) history.replaceState(null, '', next); }
  // a file of another app of the suite, or of SavDrive: sent in a chat chosen by the person
  // a .savcha (a chat or the archive exported) is brought back; any other file is sent in a chat
  const take = async (files) => {
    const own = files.filter((f) => /\.savcha$/i.test(f.name)), rest = files.filter((f) => !own.includes(f));
    if (own.length) { const { importDialog } = await import('./backup.js'); if (!isOpen() && !(await unlock())) return; for (const f of own) await importDialog(f); }
    if (rest.length) { S.pending = rest; if (isOpen()) shareFiles(); }
  };
  window.SavOffice?.fromDrive?.(async (x) => { const files = await Promise.all((x?.files || []).map((f) => f.getFile())); if (files.length) take(files); });
  if (S.user?.verified && new URL(location.href).searchParams.has('drive')) import('./files.js').then((m) => m.fromDriveIds()).then((files) => { if (files.length) take(files); }).catch(fail);
  window.SavOffice?.dropOpen?.({ multiple: true, add: true, fail, when: () => S.user?.verified && isOpen() && !/^#\/(c|archived\/)/.test(location.hash) && !/^#\/(settings|changelog|verify|reset|signin|signup)\b/.test(location.hash), open: take });
  addEventListener('hashchange', route);
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || !e.altKey || e.metaKey || e.ctrlKey || !S.user?.verified || document.querySelector('sav-dialog[open]')) return;
    if (e.code === 'KeyN') { e.preventDefault(); import('./contacts.js').then((m) => m.newChatDialog()); }
    if (e.code === 'KeyK') { e.preventDefault(); go('#/contacts'); }
    if (e.code === 'KeyL') { e.preventDefault(); if (isOpen()) lock(); else unlock().then((ok) => ok && route()); }
  });
  await route();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__savchatsInstall = e; });
  navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.savoffice === 'offline') S.offline = true; });
  addEventListener('beforeunload', () => { flush().catch(() => {}); });
}

async function route() {
  const [path, query = ''] = location.hash.split('?');
  const parts = path.split('/'), [, a = '', b = ''] = parts, n = ++turn;
  S.from = S.here || ''; S.here = path; // where the person came from, for the way back of a chat on phones
  const was = leave;
  leave = null;
  try { await was?.(); } catch { /* a page that left badly */ }
  if (n !== turn) return;
  commands();
  document.querySelectorAll('sav-dialog:not(.keep)').forEach((d) => d.hide?.());
  document.querySelectorAll('sav-drawer.infod').forEach((d) => d.hide?.());
  document.title = 'SavChats';
  try {
    if (a === 'verify') return verify(root, b);
    if (a === 'reset') return reset(root, b);
    if (a === 'changelog') { const { changelogScreen } = await import('./changelog.js'); return changelogScreen(root, 'SavChats'); }
    if (a === 'signin' || a === 'signup') { if (S.user) return go('#/'); leave = land(root, a); return; }
    if (!S.user) { leave = land(root, a === 'welcome' || a === '' ? '' : 'signin'); return; }
    if (!S.user.verified) return unverified(root);
    if (shut()) return adminOnly(root);
    if (!S.loaded) { shape(kindOf(['', a])); try { await start(); } catch (e) { if (e.code === 'not_admin') return adminOnly(root); throw e; } }
    if (n !== turn) return;
    if (a === 'settings') { const { settingsScreen } = await import('./options.js'); return settingsScreen(root, b); }
    // the first time on a page of chats or contacts: the Vault asked at once (SavChats is closed without it)
    // the PIN alone, as always: no shape of loading behind it while it waits for the person
    if (!isOpen() && !asked) { asked = true; if (root.querySelector(':scope > .skel')) put(root); const ok = await unlock(); if (n !== turn) return; if (ok) return route(); }
    if (a === 'add') { const { addFromLink } = await import('./contacts.js'); return addFromLink(b, new URLSearchParams(query).get('k') || ''); }
    if (a === 'i') { const { openInvite } = await import('./invites.js'); return openInvite(b, new URLSearchParams(query).get('k') || ''); }
    let x;
    if (a === 'contacts') { const { contactsScreen } = await import('./contacts.js'); x = await contactsScreen(root, b ? decodeURIComponent(b) : null); }
    else { const { chatsScreen } = await import('./chats.js'); x = await chatsScreen(root, a === 'archived' || a === 'trash' ? a : 'chats', a === 'c' || a === 'archived' ? b || null : null); }
    if (n === turn) leave = x; else await x?.();
  } catch (e) {
    if (n !== turn) return;
    if (!e.code) console.error(e);
    const off = e.code === 'network';
    put(root, h('div.wait', empty(off ? 'wifi-off' : 'cloud-off', off ? t('err_offline_page') : errText(e), '', h('div.prow', primary(t('home'), { href: '#/' }), btn(t('retry'), { onclick: () => route() })))));
  }
}

/** The shape of the screen that is coming, while the account or the archive load (once: one already there stays still). */
function shape(kind) { if (!root.querySelector(':scope > .skel')) put(root, skeleton(kind)); }
/** Which shape: the settings a column of blocks, the contacts a list, the rest the chats beside the one open. */
const kindOf = ([, a = '']) => (a === 'settings' ? 'form' : a === 'contacts' ? 'rows' : 'split');

boot();
export { toast };
