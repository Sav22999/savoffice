/**
 * A group: its expenses (by day, with a search and filters), the balances and who pays whom, the charts, the people (and
 * the tables of shares of a condominium), what happened. Opened by an account (#/g/<id>) or from its link (#/j/<code>):
 * a guest of the link says who they are (kept in this browser) and may join with an account at any time.
 * A personal group (kind "personal") has only its owner: no balances, no people, no link; its expenses count in My spending.
 *
 * Live, as SavDocuments and SavWhiteboard: while the group is on screen it asks splits.poll every few seconds (quicker
 * when somebody else is on it), so the changes of the others come in by themselves (only when the group changed: rev)
 * and the faces of who is on it show in the bar. A change of the group, a person or an expense goes with the version it
 * was made on; one made meanwhile by somebody else is put together with it or shown side by side (clash.js).
 *
 * Comments (comments.js): threads on an expense or on the whole group, in a panel on the side (the button in the bar, or
 * #/g/<id>/comments from an email); an expense with open threads shows how many; the others' arrive with the polling.
 */
import { reportButton, reportDialog } from '../../assets/savoffice/report.js';
import { confirmRemove, shareLabel, shareLevels, VIEW_EDIT, VIEWER_EDITOR } from '../../assets/savoffice/levels.js';
import { btn, colorPop, confirm, copyText, dialog, drop, empty, errText, face, fail, h, icon, iconBtn, mobile, primary, put, select, toast, K } from './ui.js';
import { getLang, t, when } from './i18n.js';
import { S, api, canWrite, groupCall, guestAs, loadGroup, meId, member, memberName, parked, replay, setGuestAs, setParked, src } from './store.js';
import { reviewNote, saveChecked } from './clash.js';
import { brand, commands, credit, go, langButton, userMenu } from './account.js';
import { appsButton } from './office.js';
import { CATS, catHue, catIcon, catName, curOptions, major, money, toInput, parseAmount } from './money.js';
import { dayHead, monthKey, monthLabel, todayKey } from './time.js';
import { KINDS, groupIcon, kindOf } from './home.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';
import { comments } from './comments.js';

const TABS = [['expenses', 'receipt'], ['stats', 'pie-chart'], ['people', 'users'], ['activity', 'history']];
// the permissions of SavOffice (../../assets/savoffice/levels.js): the people with an account, and whoever has the link
const LP = shareLevels(VIEWER_EDITOR), LL = shareLevels(VIEW_EDIT);
const GROUP_ICONS = ['user', 'wallet', 'plane', 'house', 'heart', 'party-popper', 'users', 'building', 'utensils', 'car', 'tent', 'gift', 'shopping-cart', 'graduation-cap', 'dumbbell', 'music', 'briefcase', 'coffee', 'globe', 'star'];
let sc = null; // the screen open now
/** Installed on a phone or a tablet the group has one bar (back, its name, its buttons); up to 900px each tab is a screen of its own. */
const APP = !!document.documentElement.dataset.installed;
const narrow = matchMedia('(max-width: 900px)');
const phone = () => APP && narrow.matches;

const G = () => S.G;
const cur = () => S.G.group.currency;
const fmt = (v) => money(v, cur());
const base = () => (S.G.src.code ? '#/j/' + S.G.src.code : '#/g/' + S.G.group.id);
export const linkUrl = (code) => location.origin + location.pathname.replace(/[^/]*$/, '') + '#/j/' + code;
const isGuest = () => !S.user || !S.user.verified;
const personal = () => S.G?.group.kind === 'personal';
const tabsOf = () => (personal() ? TABS.filter(([k]) => k !== 'people') : phone() ? [TABS[0], ['balances', 'scale'], ...TABS.slice(1)] : TABS);

export async function groupScreen(root, where, tab) {
  // stale: the changes made offline went out (store.js): read again as the server has it, not as replayed here
  const first = !sc || sc.key !== JSON.stringify(where) || !root.contains(sc.el) || S.G?.stale;
  if (first) {
    if (!root.firstElementChild?.classList.contains('skel-rows')) put(root, skeleton('rows')); // the start may have put it already
    await loadGroup(where);
    // an account that belongs to the group and opened its link: the address of the group of its own
    if (where.code && G().via === 'account') { history.replaceState(null, '', '#/g/' + G().group.id + (tab ? '/' + tab : '')); where = { id: G().group.id }; S.G.src = where; }
    sc = { key: JSON.stringify(where), el: null, tab: 'expenses', filter: { q: '', who: '', cat: '' } };
    groupComments();
  }
  // #/g/<id>/comments[/<expense>] (the link of the email about a new comment): the group, with the panel of the comments
  // open; for a comment on an expense, the window of the expense, down at its comments
  const showCm = tab === 'comments' || String(tab || '').startsWith('comments/'), cmExp = showCm ? String(tab).slice(9) : '';
  sc.tab = tabsOf().some((x) => x[0] === tab) ? tab : tabsOf().some((x) => x[0] === sc.tab) ? sc.tab : 'expenses';
  if (showCm) history.replaceState(null, '', base() + '/' + sc.tab);
  driveGroup();
  draw(root);
  if (showCm && sc.cm) setTimeout(() => {
    const e = cmExp && S.G.expenses.find((x) => x.id === cmExp);
    if (!e) return commentsPanel();
    openExpense(e);
    let n = 0;
    const down = () => { const s = document.querySelector('.ecmts'); if (s) s.scrollIntoView({ block: 'start', behavior: 'smooth' }); else if (++n < 60) requestAnimationFrame(down); };
    requestAnimationFrame(down);
  }, 200);
  if (first && G().src.code && !G().me && !guestAs(G().src.code) && G().members.length) setTimeout(() => whoAreYou(), 250);
  commands([G().group.name, () => [canWrite() ? ['plus', t('add_expense'), () => openExpense(), 'Alt+Shift+N'] : null, canWrite() ? ['hand-coins', t('add_transfer'), () => openExpense(null, { kind: 'transfer' })] : null,
    ...tabsOf().map(([k, ic], i) => [ic, t('tab_' + k), () => setTab(k), String(i + 1)]), personal() ? null : ['message-square', t('comments'), () => commentsPanel()], personal() ? null : ['user-plus', shareLabel(sharedWith()), () => shareDialog()], ['search', t('search_expenses'), () => { if (sc.tab !== 'expenses') setTab('expenses'); requestAnimationFrame(() => document.querySelector('.eq')?.focus()); }, '/'],
    G().me && canWrite() && G().via === 'account' ? ['file-up', t('import_bank'), () => importBank()] : null, S.user ? ['pie-chart', t('my_spending'), '#/spending'] : null, S.user ? ['layout-grid', t('my_groups'), '#/'] : null]]);
  const onKey = (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || document.querySelector('sav-dialog[open], sav-drawer[open]')) return;
    if (e.composedPath().some((x) => /^(input|textarea|sav-input|sav-textarea|sav-select|sav-search|sav-chip-input|sav-date-picker|sav-number-input)$/.test(x.localName || ''))) return;
    // a letter is a shortcut only with ⌥⇧ (Alt+Shift), never alone: read from the key itself (on a Mac ⌥ changes the character)
    const L = e.altKey && e.shiftKey && /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : null;
    if ((e.altKey && !L) || (!L && /^[a-z]$/i.test(e.key))) return;
    const map = { n: () => canWrite() && openExpense(), a: () => canWrite() && openExpense(), '/': () => document.querySelector('.eq')?.focus() };
    tabsOf().forEach(([k], i) => { map[String(i + 1)] = () => setTab(k); });
    const kk = L || e.key;
    if (map[kk]) { e.preventDefault(); map[kk](); }
  };
  // live: the news of the group every few seconds while it is on screen, and at once when it comes back
  const stop = live();
  const onVis = () => { if (document.visibilityState === 'visible') pollNow(); };
  // rows of a bank statement imported into this group (assets/bankcsv.js): the group as the server sent it back
  const onBudget = () => redraw();
  addEventListener('keydown', onKey);
  addEventListener('savsplits-budget', onBudget);
  document.addEventListener('visibilitychange', onVis);
  if (APP) narrow.addEventListener('change', redraw); // the tablet turned
  return () => { narrow.removeEventListener('change', redraw); stop(); cmPanel?.hide?.(); removeEventListener('keydown', onKey); removeEventListener('savsplits-budget', onBudget); document.removeEventListener('visibilitychange', onVis); };
}

// ------------------------------------------------------------------ comments (comments.js)

/** The comments of the group open now: one reading kept for the screen, the panel and the marks on the expenses. */
function groupComments() {
  sc.cm = null;
  S.cmOpen = new Map();
  if (personal()) return;
  sc.cm = comments({
    where: src, role: () => S.G.role, here: () => '',
    label: (a) => { if (!a) return ''; const e = S.G.expenses.find((x) => x.id === a); return e ? expenseName(e) : null; },
    go: (a) => { const e = S.G.expenses.find((x) => x.id === a); if (e) { cmPanel?.hide(); openExpense(e); } },
    blocked: cmBlocked,
    onChange: (list) => { S.cmOpen = new Map(); for (const c of list) if (!c.parent && !c.resolved && c.a) S.cmOpen.set(c.a, (S.cmOpen.get(c.a) || 0) + 1); S.cmCount = list.filter((c) => !c.parent && !c.resolved).length; markCm(); },
  });
  sc.cm.load().catch(() => {});
}
/** The name of an expense in a comment (a payback: who gave to whom). */
export const expenseName = (e) => (e.kind === 'transfer' ? memberName(Object.keys(e.payers)[0]) + ' → ' + memberName(Object.keys(e.alloc)[0]) : e.title || t('k_' + e.kind));

/**
 * Who cannot write a comment yet, though they may add expenses: a guest of the link (or an account not among the people)
 * who has not said which person they are, or chose one with an account (that person signs in to write). Null: they can.
 */
export function cmBlocked() {
  const d = G();
  if (!d || !canWrite() || d.via === 'account') return null;
  const m = member(guestAs(d.src.code));
  if (m && m.active && !m.linked) return null;
  return h('div.cmwho', h('small.muted', m?.linked ? t('cm_who_account', { n: m.name }) : t('cm_who')),
    m?.linked && isGuest() ? btn(t('sign_in'), { size: 'sm', onclick: () => { sessionStorage.setItem('savsplits-next', location.hash); go('#/signin'); } }) : null,
    btn(t(m ? 'change' : 'who_btn'), { size: 'sm', variant: 'primary', appearance: 'soft', onclick: () => whoAreYou() }));
}

/** How many threads are open on an expense, in its row of the list. */
const cmMark = (eid) => { const n = S.cmOpen?.get(eid) || 0; return n ? [' · ', icon('message-square', { class: 'rep', label: t('comments') }), ' ', String(n)] : []; };
/** How many threads are open on each expense of the list, and in all on the button of the bar. */
function markCm() {
  if (!sc?.el) return;
  for (const row of sc.el.querySelectorAll('.erow[data-id]')) { const box = row.querySelector('.ecm'); if (box) put(box, cmMark(row.dataset.id)); }
  const b = sc.el.querySelector('.cmbtn');
  if (b) { b.setAttribute('icon', S.cmCount ? 'message-square-text' : 'message-square'); const c = b.querySelector('.cmc'); if (c) { c.textContent = S.cmCount ? String(S.cmCount) : ''; c.hidden = !S.cmCount; } }
}

/** The panel of the comments of the group, on the side. */
let cmPanel = null;
function commentsPanel() {
  if (!sc?.cm) return;
  if (cmPanel) { cmPanel.show?.(); return; }
  const d = h('sav-drawer.cmpanel', { label: t('comments'), placement: 'end', style: '--size:min(24rem, 94vw)' }, sc.cm.el);
  d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; d.remove(); if (cmPanel === d) cmPanel = null; });
  document.body.append(d);
  cmPanel = d;
  sc.cm.open('');
  customElements.whenDefined('sav-drawer').then(() => d.show());
  sc.cm.load().catch(fail);
}

// ------------------------------------------------------------------ live: the others' changes, and who is on the group

let pollNow = () => {};
/**
 * Asks splits.poll while the group is open and the page visible: every 2.5 s while somebody else (or this person in another
 * window) is on it, 5 s when others can reach it, 10 s alone. The answer brings the group again only when it changed.
 * The editor of an expense says which one it is on (S.editing): the others see it, and it sees them (savsplits-poll).
 */
function live() {
  const client = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
  let timer = 0, busy = false, again = false, stopped = false;
  S.here = [];
  const typing = () => { const a = document.activeElement; return !!(a && sc?.el?.contains(a) && /^(input|textarea|select|sav-input|sav-textarea|sav-select|sav-number-input|sav-date-picker)$/.test(a.localName)); };
  async function poll() {
    clearTimeout(timer);
    if (stopped) return;
    if (busy) { again = true; return; }
    if (!document.hidden && navigator.onLine !== false && S.G) {
      busy = true;
      try {
        const r = await api('splits.poll', { ...src(), client, rev: S.G.group.rev, on: S.editing || undefined });
        if (stopped) return;
        S.here = r.here || []; S.windows = r.windows || 1;
        // the comments changed (someone wrote, resolved or deleted one): read again (the window of an expense reads S.cmStamp)
        S.cmStamp = r.comments;
        if (sc?.cm && r.comments && r.comments !== sc.cm.stamp()) sc.cm.load().catch(() => {});
        if (r.data) { S.G = { ...r.data, src: S.G.src }; await replay(); sc.later = true; }
        // not while writing in the page (a search, a share of a table): it would lose the caret; right after
        if (sc.later && !typing()) { sc.later = false; const y = scrollY; redraw(); scrollTo(0, y); }
        drawHere();
        dispatchEvent(new Event('savsplits-poll'));
      } catch (e) {
        // the group can no longer be reached (access taken away, link off or renewed, suspended): said once, then home
        if (['not_found', 'link_invalid', 'suspended', 'forbidden'].includes(e.code) && !stopped) {
          stopped = true;
          toast(e.code === 'not_found' ? t('access_gone') : errText(e), 'danger', { duration: 8000 });
          if (S.user) location.hash = '#/'; else { sc = null; location.reload(); }
          return;
        }
      } finally { busy = false; }
      if (again) { again = false; return poll(); }
    }
    const others = S.here.filter((p) => !p.me).length;
    const reach = S.G && (S.G.members.some((m) => m.linked && m.id !== S.G.me) || S.G.group.link || S.G.src.code);
    timer = setTimeout(poll, others || S.windows > 1 ? 2500 : reach ? 5000 : 10000);
  }
  pollNow = () => poll();
  // leaving (another page, the tab closed): the others stop seeing this face at once, not after 20 seconds
  const bye = () => { if (!S.G || stopped === 'bye') return; fetch('api/?r=splits.poll', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', ...(S.csrf ? { 'X-CSRF-Token': S.csrf } : {}) }, body: JSON.stringify({ ...src(), client, bye: 1 }) }).catch(() => {}); };
  addEventListener('savsplits-pollnow', pollNow);
  addEventListener('pagehide', bye);
  poll();
  return () => { bye(); stopped = 'bye'; clearTimeout(timer); removeEventListener('savsplits-pollnow', pollNow); removeEventListener('pagehide', bye); pollNow = () => {}; S.here = []; };
}

/** The faces of who else is on the group now (in the bar), and on each expense the faces of who is editing it. */
function drawHere() {
  const box = sc?.el?.querySelector('.here');
  if (!box) return;
  const others = (S.here || []).filter((p) => !p.me), nm = (p) => p.name || t('guest');
  put(box, others.slice(0, 5).map((p) => { const f = face(nm(p), null, 28); f.title = nm(p) + (p.on.length ? ' · ' + t('here_editing') : ''); if (p.on.length) f.classList.add('ed'); return f; }),
    others.length > 5 ? h('small.more', '+' + (others.length - 5)) : null);
  box.title = others.length ? t('here_now', { n: others.map(nm).join(', ') }) : '';
  box.setAttribute('aria-label', box.title);
  for (const row of sc.el.querySelectorAll('.erow[data-id]')) {
    const who = others.filter((p) => p.on.includes(row.dataset.id));
    const tag = row.querySelector('.eedit');
    if (tag) put(tag, who.length ? [icon('pencil'), ' ', who.map(nm).join(', ')] : []);
  }
}
const importBank = () => import('./bankcsv.js').then((m) => m.importDialog(G().group.id)).catch(fail);

/**
 * SavDrive: a group of the account open is the document of SavOffice.exporter: «Save a copy in SavDrive» in ⋮ and in ⌘J,
 * and a group made from a file of SavDrive goes back into it on its own (the cloud next to the grid of the apps). A group
 * seen only through its link has none. Told again only when another group opens (app.js drops it on any other screen).
 */
function driveGroup() {
  const id = S.user?.verified && G().via === 'account' ? G().group.id : null;
  if (id === S.driveGroup || !window.SavOffice?.exporter) return;
  S.driveGroup = id;
  if (!id) return window.SavOffice.exporter(null);
  // back: a group taken in from a file before (it did not go back into it then) goes back into it from now on
  window.SavOffice.exporter({ key: id, back: true, file: S.fromFile?.id === id ? S.fromFile.file : null, make: () => import('./files.js').then((m) => m.makeFile(id)) });
}

/** Again from the server (another person may have added something), only when something changed. */
/** The group again from the server, drawn again (after «Keep theirs»: what the others saved, at once). */
export const reload = () => refresh(true).catch(fail);
async function refresh(force) {
  const rev = G().group.rev;
  await loadGroup(G().src);
  if ((force || G().group.rev !== rev) && sc?.el?.isConnected) redraw();
  pollNow();
}
export const redraw = () => { if (sc?.el?.isConnected) draw(sc.el.parentNode); };
function setTab(k) {
  if (k === 'balances' && !phone()) { document.querySelector('.bcard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  history.replaceState(null, '', base() + '/' + k); sc.tab = k; redraw();
  if (phone()) scrollTo(0, 0);
}
const openExpense = (e, preset) => import('./expense.js').then((m) => m.expenseDialog(e, preset)).catch(fail);

// ------------------------------------------------------------------ the page

/**
 * As the page of a schedule in SavSchedules: the bar (back, refresh, edit, share, add, more), the title with its kind,
 * four numbers, then the balances and who pays whom on the side and the expenses (with charts, people, history) beside.
 */
function draw(root) {
  const d = G(), g = d.group, me = meId(), slim = phone();
  if (!tabsOf().some(([k]) => k === sc.tab)) sc.tab = 'expenses';
  const top = APP ? null : h('header.htop', brand(S.user ? '#/' : '#/welcome'), h('div.spacer'),
    isGuest() ? [langButton(), appsButton(), btn(t('sign_in'), { appearance: 'outline', size: 'sm', onclick: () => { sessionStorage.setItem('savsplits-next', location.hash); go('#/signin'); } })] : userMenu());
  const people = d.members.filter((m) => m.active);
  const head = h(APP ? 'header.htop.rhead.gtop' : 'div.rhead', APP ? [h('a.eback', { href: S.user ? '#/' : '#/welcome', 'aria-label': t('my_groups') }, icon('arrow-left')), h('h1.gname', g.name)] : null, h('span.spacer'), h('span.here', { role: 'group' }),
    APP && isGuest() ? btn(t('sign_in'), { appearance: 'outline', size: 'sm', onclick: () => { sessionStorage.setItem('savsplits-next', location.hash); go('#/signin'); } }) : null,
    slim ? null : iconBtn('refresh-cw', t('refresh'), () => refresh(true)), canWrite() && d.via === 'account' && !slim ? btn(t('edit'), { icon: 'pencil', size: 'sm', onclick: () => settingsDialog() }) : null,
    sc.cm ? h('sav-tooltip', { content: t('comments'), placement: 'bottom', delay: 350 }, h('sav-button.cmbtn', { icon: S.cmCount ? 'message-square-text' : 'message-square', size: 'sm', appearance: 'outline', variant: 'neutral', label: t('comments'), onclick: () => commentsPanel() }, h('span.lbl', t('comments')), h('span.cmc', { hidden: !S.cmCount || null }, S.cmCount ? String(S.cmCount) : ''))) : null,
    personal() ? null : btn(shareLabel(sharedWith()), { icon: 'user-plus', size: 'sm', variant: 'primary', appearance: 'soft', onclick: () => shareDialog() }), canWrite() ? primary(t('add_expense'), { icon: 'plus', size: 'sm', class: 'addb', onclick: () => openExpense() }) : null, groupMenu(), APP && !slim && !isGuest() ? userMenu() : null);
  const title = h('div.rtitle', h('span.rk', icon(groupIcon(g)), t('k_' + g.kind)), APP ? null : h('h1', g.name), h('p.muted', [people.map((m) => m.name).join(', '), t('updated_w', { w: when(g.updated) })].filter(Boolean).join(' · ')), g.notes ? h('p.gnotes', g.notes) : null);
  // the four numbers as sav-stat, as the results of SavForms and the work of SavClasses; what you get back or owe keeps its green or red
  const st = (label, value, ic, cls) => h('sav-stat', { label, value, icon: ic, class: cls || null });
  const ex = d.expenses.filter((e) => e.kind === 'expense'), mine = me ? +d.balance[me] || 0 : null;
  const month = todayKey().slice(0, 7), months = new Set(ex.map((e) => monthKey(e.day)));
  const stats = personal() ? h('div.stats', st(t('total_spent'), fmt(g.total), 'receipt'), st(t('this_month'), fmt(ex.filter((e) => e.day.slice(0, 7) === month).reduce((a, e) => a + e.base, 0)), 'calendar'),
    st(t('n_expenses_l'), String(ex.length), 'list'), st(t('month_avg'), fmt(Math.round(g.total / Math.max(1, months.size))), 'bar-chart')) : h('div.stats', st(t('total_spent'), fmt(g.total), 'receipt'),
    mine !== null ? st(t(mine > 0 ? 'to_get' : mine < 0 ? 'to_give' : 'your_balance'), mine ? fmt(Math.abs(mine)) : t('settled'), 'scale', mine > 0 ? 'pos' : mine < 0 ? 'neg' : '') : st(t('people'), String(people.length), 'users'),
    st(t('n_expenses_l'), String(ex.length), 'list'), st(t('per_person'), fmt(Math.round(g.total / Math.max(1, people.length))), 'users'));
  const tabs = h('sav-tabs.gtabs', { active: sc.tab }, tabsOf().map(([k, ic]) => h('sav-tab', { name: k, label: t('tab_' + k), icon: ic }, h('div.tabbody', { 'data-tab': k }))));
  tabs.addEventListener('sav-tab-show', (e) => { if (e.target !== tabs) return; sc.tab = e.detail.name; history.replaceState(null, '', base() + '/' + sc.tab); fillTab(tabs); });
  const fab = canWrite() ? h('sav-button.so-fab', { variant: 'primary', appearance: 'solid', icon: 'plus', label: t('add_expense'), size: 'lg', onclick: () => openExpense() }) : null;
  // phones and tablets: the tabs of the group in the bar at the bottom of SavOffice (the row of tabs is left out)
  const bnav = window.SavOffice?.bottomNav?.({ label: g.name, current: sc.tab, items: tabsOf().map(([k, ic]) => ({ value: k, icon: ic, label: t('tab_' + k), run: () => setTab(k) })) });
  const k = sc.tab;
  const el = h('div.home.resp', { style: `--c:${g.color}` }, top,
    APP ? head : null, slim ? h('main.rmain.slim', { 'data-tab': k }, k === 'expenses' ? [title, susBanner(), offlineClash(), banner(me)] : null, k === 'expenses' || k === 'stats' ? stats : null, k === 'balances' ? [balancesCard(), settleCard()] : h('div.rbody.solo', h('sav-card.tcard', tabs)))
      : h('main.rmain', APP ? null : head, title, susBanner(), offlineClash(), banner(me), stats, personal() ? h('div.rbody.solo', h('sav-card.tcard', tabs)) : h('div.rbody', h('div.rside', balancesCard(), settleCard()), h('sav-card.tcard', tabs))), slim ? null : credit(), fab, bnav);
  put(root, el);
  sc.el = el;
  if (k !== 'balances') fillTab(tabs);
  drawHere();
  markCm();
  document.title = g.name + ' – SavSplits';
}

function fillTab(tabs) {
  const box = tabs.querySelector(`.tabbody[data-tab="${sc.tab}"]`);
  if (!box) return;
  tabs.querySelectorAll('.tabbody').forEach((b) => { if (b !== box) b.replaceChildren(); });
  const f = { expenses: expensesTab, stats: statsTab, people: peopleTab, activity: activityTab }[sc.tab];
  put(box, f());
  drawHere();
  markCm();
}

/** A guest of the link: who they are, and joining with an account. An account not yet among the people: which one it is. */
/** Suspended by the administrators after a report: the people of the group read why (DSA art. 17); its link does not open. */
function susBanner() {
  const s = G().group.suspended;
  return s ? h('sav-alert.gban', { variant: 'danger', open: true }, icon('ban', { slot: 'icon' }), h('div.gban-t', h('b', t('group_suspended')), h('small', t('group_suspended_t')), s.note ? h('small', t('suspended_why', { w: s.note })) : null)) : null;
}
/** A change made offline that met somebody else's change of the same expense (store.js sendQ): to be reviewed. */
function offlineClash() {
  const key = G().src.code || G().group.id, x = parked().find((y) => y.where === key);
  if (!x || !canWrite()) return null;
  const forget = () => { setParked(parked().filter((y) => y.at !== x.at)); redraw(); };
  const what = x.body.title || t('k_' + (x.body.kind || 'expense'));
  return h('sav-alert.gban', { variant: 'warning', appearance: 'soft', open: true }, icon('cloud-off', { slot: 'icon' }),
    h('div.gban-t', h('b', t(x.gone ? 'offline_gone' : 'offline_clash', { n: x.by || t('someone'), what })), h('small', t('offline_clash_t'))),
    h('div.prow.wrap', btn(t('clash_review'), { size: 'sm', variant: 'primary', appearance: 'soft', onclick: () => { forget(); import('./expense.js').then((m) => m.reviewOffline(x)).catch(fail); } }), btn(t('discard'), { size: 'sm', onclick: forget })));
}
/** «Report» (DSA): who opened the group from its link (../../assets/savoffice/report.js, report.add of the API). */
const reportBtn = () => reportButton(() => reportDialog({ what: G().group.name, signedIn: !!S.user, send: (b) => api('report.add', { kind: 'group', code: G().src.code, ...b }) }));
function banner(me) {
  const d = G();
  if (personal()) return h('sav-alert.gban', { variant: 'neutral', appearance: 'soft' }, icon('user', { slot: 'icon' }), h('div.gban-t', h('b', t('personal_title')), h('small', t('personal_ban_t'))),
    h('div.prow.wrap', S.user ? btn(t('my_spending'), { size: 'sm', icon: 'pie-chart', onclick: () => go('#/spending') }) : null, canWrite() && d.me ? btn(t('import_bank_s'), { size: 'sm', icon: 'file-up', variant: 'primary', appearance: 'soft', onclick: () => importBank() }) : null));
  if (d.src.code && isGuest()) {
    const who = me ? memberName(me) : '';
    return h('sav-alert.gban', { variant: 'neutral', appearance: 'soft' }, icon('link', { slot: 'icon' }),
      h('div.gban-t', h('b', who ? t('guest_as', { n: who }) : t('guest_title')), h('small', d.role === 'viewer' ? t('guest_view_t') : t('guest_edit_t'))),
      h('div.prow.wrap', btn(who ? t('change') : t('who_btn'), { size: 'sm', onclick: () => whoAreYou() }), btn(t('keep_group'), { size: 'sm', variant: 'primary', appearance: 'soft', onclick: () => { sessionStorage.setItem('savsplits-next', location.hash); go('#/signup'); } }), reportBtn()));
  }
  if (S.user?.verified && !d.me) {
    const free = d.members.filter((m) => !m.linked && m.active);
    return h('sav-alert.gban', { variant: 'primary', appearance: 'soft' }, icon('user-plus', { slot: 'icon' }),
      h('div.gban-t', h('b', t('join_title')), h('small', t('join_t'))), h('div.prow.wrap', btn(t('join_btn'), { size: 'sm', variant: 'primary', appearance: 'solid', onclick: () => claimDialog(free) })));
  }
  if (d.archived) return h('sav-alert.gban', { variant: 'neutral', appearance: 'soft' }, icon('archive', { slot: 'icon' }), h('div.gban-t', h('b', t('archived_group'))), btn(t('unarchive'), { size: 'sm', onclick: () => archive(false) }));
  return null;
}

// ------------------------------------------------------------------ expenses

/** What an expense means for a person: what they paid minus their part (minor units of the group). */
const net = (e, mid) => (+e.paid[mid] || 0) - (+e.alloc[mid] || 0);
const payersText = (e) => { const ids = Object.keys(e.payers); return ids.length === 1 ? memberName(ids[0]) : ids.map(memberName).join(', '); };

function expensesTab() {
  const d = G(), me = meId(), f = sc.filter;
  const q = h('sav-input.eq', { type: 'search', placeholder: t('search_expenses'), value: f.q, clearable: true, size: 'sm', 'aria-label': t('search') }, icon('search', { slot: 'prefix' }));
  q.addEventListener('keydown', (e) => e.stopPropagation());
  q.addEventListener('input', () => { f.q = q.value; paint(); });
  const who = personal() ? null : select(null, [['', t('everyone')], ...d.members.map((m) => [m.id, m.name])], f.who, (v) => { f.who = v; paint(); }, { 'aria-label': t('filter_person'), class: 'efilter' });
  const used = new Set(d.expenses.map((e) => e.category));
  const cat = select(null, [['', t('all_categories')], ...CATS.filter(([c]) => used.has(c)).map(([c]) => [c, catName(c)]), used.has('') ? ['-', t('cat_none')] : null].filter(Boolean), f.cat, (v) => { f.cat = v; paint(); }, { 'aria-label': t('category'), class: 'efilter' });
  const list = h('div.elist');
  const foot = h('div.efoot');
  function paint() {
    const words = f.q.trim().toLowerCase();
    const rows = d.expenses.filter((e) => (!f.who || e.payers[f.who] !== undefined || e.alloc[f.who] !== undefined) && (!f.cat || (f.cat === '-' ? !e.category : e.category === f.cat))
      && (!words || [e.title, e.notes, catName(e.category), payersText(e), ...Object.keys(e.alloc).map(memberName)].join(' ').toLowerCase().includes(words)));
    if (!d.expenses.length) {
      put(list, empty('receipt', t('no_expenses'), canWrite() ? t('no_expenses_t') : t('no_expenses_view'), canWrite() ? primary(t('add_expense'), { icon: 'plus', onclick: () => openExpense() }) : null));
      put(foot);
      return;
    }
    if (!rows.length) { put(list, empty('search', t('nothing_found'), '')); put(foot); return; }
    const days = new Map();
    for (const e of rows) { if (!days.has(e.day)) days.set(e.day, []); days.get(e.day).push(e); }
    put(list, [...days].map(([day, items]) => h('section.eday', h('h3', dayHead(day)), items.map((e) => expenseRow(e, me)))));
    const sum = rows.filter((e) => e.kind === 'expense').reduce((a, e) => a + e.base, 0);
    put(foot, h('span.muted', t('n_expenses', { n: rows.filter((e) => e.kind === 'expense').length })), h('span.spacer'), h('b', fmt(sum)));
  }
  paint();
  return h('div.etab', h('div.etools', q, who, cat), list, foot);
}

function expenseRow(e, me) {
  const tr = e.kind === 'transfer', inc = e.kind === 'income';
  const to = tr ? Object.keys(e.alloc)[0] : null, from = tr ? Object.keys(e.payers)[0] : null;
  const title = tr ? h('b', memberName(from), ' ', icon('arrow-right', { class: 'arr' }), ' ', memberName(to)) : h('b', e.title || t('k_' + e.kind));
  const sub = personal() ? catName(e.category) : tr ? t('payback') : inc ? t('received_by', { n: payersText(e) }) : t('paid_by', { n: payersText(e) });
  const mine = me && !personal() ? net(e, me) : null;
  const involved = mine !== null && (e.alloc[me] !== undefined || e.paid[me] !== undefined);
  // a payback is money given or received; an expense is money lent or owed
  const say = tr ? (mine > 0 ? t('you_gave', { a: fmt(mine) }) : t('you_received', { a: fmt(-mine) })) : mine > 0 ? t('you_lent', { a: fmt(mine) }) : mine < 0 ? t('you_borrowed', { a: fmt(-mine) }) : t('even');
  const impact = mine === null ? null : !involved ? h('small.eimp.zero', t('not_involved')) : h('small.eimp.' + (tr ? 'zero' : mine > 0 ? 'pos' : mine < 0 ? 'neg' : 'zero'), say);
  const ic = tr ? 'arrow-right-left' : inc ? 'banknote' : catIcon(e.category);
  const hue = tr ? 150 : inc ? 140 : catHue(e.category);
  const n = h('div.erow', { 'data-id': e.id, tabindex: 0, role: 'button', 'aria-label': (e.title || t('k_' + e.kind)) + ', ' + money(e.amount, e.currency), onclick: () => openExpense(e), onkeydown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openExpense(e); } } },
    h('span.eic' + (tr ? '.tr' : ''), { style: `--h:${hue}` }, icon(ic)),
    h('div.emid', title, h('small.eedit'), h('small.muted', sub, e.waiting ? [' · ', icon('clock', { class: 'rep' }), ' ', t('waiting_net')] : null, e.repeat ? [' · ', icon('repeat', { class: 'rep' }), ' ', t('rep_' + e.repeat)] : null, e.repeatOf ? [' · ', icon('repeat', { class: 'rep' })] : null, e.photos?.length ? [' · ', icon('camera', { class: 'rep', label: t('n_photos', { n: e.photos.length }) }), ' ', String(e.photos.length)] : null, h('span.ecm', cmMark(e.id)))),
    h('div.eamt', h('strong' + (inc ? '.inc' : ''), (inc ? '+' : '') + money(e.amount, e.currency)), e.currency !== cur() ? h('small.muted', fmt(e.base)) : null, impact));
  // the right click (a long press) on an expense: open it, or delete it (with «Undo» in the note, as from its window)
  n.soMenu = () => [['folder-open', t('open'), () => openExpense(e)], canWrite() ? '-' : null, canWrite() ? ['trash', t('delete'), () => import('./expense.js').then((m) => m.removeExpense(e)).catch(fail), { danger: true }] : null];
  return n;
}

// ------------------------------------------------------------------ balances and who pays whom

function balancesCard() {
  const d = G(), me = meId();
  const top = Math.max(1, ...d.members.map((m) => Math.abs(+d.balance[m.id] || 0)));
  const rows = d.members.filter((m) => m.active || d.balance[m.id]).map((m) => {
    const v = +d.balance[m.id] || 0, w = Math.round(Math.abs(v) / top * 100);
    return h('div.brow' + (m.id === me ? '.me' : ''), face(m.name, null, 30),
      h('div.bname', h('b', m.name, m.id === me ? h('small.tu', ' · ' + t('you')) : null), h('small.muted', t('paid_share', { p: fmt(d.paid[m.id] || 0), s: fmt(d.spent[m.id] || 0) }))),
      h('strong.bval.' + (v > 0 ? 'pos' : v < 0 ? 'neg' : 'zero'), v ? money(v, cur(), { sign: true }) : t('even')),
      h('div.bbar', h('i.l', h('span', { class: v < 0 ? 'neg' : '', style: `width:${v < 0 ? w : 0}%` })), h('i.r', h('span', { class: v > 0 ? 'pos' : '', style: `width:${v > 0 ? w : 0}%` }))));
  });
  return h('sav-card.bcard', h('h2', t('balances')), h('small.muted.bnote', t('balances_t')), h('div.blist', rows));
}

function settleCard() {
  const d = G();
  const pay = d.settle.map((p) => {
    const to = member(p.to);
    // the names on their own row (never cut), the amount on the row of its buttons
    return h('div.prow2', h('div.pp', face(memberName(p.from), null, 28), h('b', memberName(p.from)), icon('arrow-right', { class: 'parr' }), face(memberName(p.to), null, 28), h('b', memberName(p.to))),
      h('div.pact', h('strong.pamt', fmt(p.amount)), to?.pay ? btn(t('how_to_pay'), { size: 'sm', icon: 'wallet', appearance: 'ghost', onclick: () => payInfo(to, p.amount) }) : null,
        canRemind(p) ? btn(t('remind_mail'), { size: 'sm', icon: 'bell', appearance: 'ghost', onclick: () => remindMail(p) }) : null,
        canWrite() ? btn(t('mark_paid'), { size: 'sm', variant: 'primary', appearance: 'soft', icon: 'check', onclick: () => markPaid(p) }) : null));
  });
  return h('sav-card.scard2', h('div.bhead', h('h2', t('to_settle')), h('span.spacer'), d.settle.length ? [iconBtn('mail', t('send_savmail'), () => sendSavmail()), iconBtn('copy', t('copy_summary'), () => copyText(summaryText()))] : null),
    d.settle.length ? [h('small.muted.bnote', t(d.settle.length === 1 ? 'settle_one' : 'settle_n', { n: d.settle.length })), h('div.plist', pay)] : h('div.alleven', icon('circle-check'), h('div', h('b', t('all_even')), h('small.muted', t('all_even_t')))));
}

/** A payment of the plan done: it becomes a payback (a transfer), which brings both to even. */
async function markPaid(p) {
  const amount = h('sav-input', { label: t('amount'), value: toInput(p.amount, cur()), inputmode: 'decimal', help: t('mark_paid_t', { a: memberName(p.from), b: memberName(p.to) }) });
  let ok = false;
  await new Promise((res) => dialog({
    title: t('mark_paid'), width: '26rem', body: h('div.form', amount),
    actions: [{ label: t('cancel') }, { label: t('mark_paid'), primary: true, run: async () => {
      const v = parseAmount(amount.value, cur());
      if (!v || v <= 0) throw Object.assign(new Error(), { code: 'amount_required' });
      await groupCall('splits.expense.save', { kind: 'transfer', title: '', amount: v, currency: cur(), payers: { [p.from]: v }, split: { mode: 'exact', parts: { [p.to]: v } } });
      ok = true;
    } }], onclose: res,
  }));
  if (ok) { toast(t('paid_done'), 'success'); redraw(); }
}

function payInfo(m, amount) {
  const text = m.pay;
  dialog({ title: t('pay_to', { n: m.name }), width: '28rem', body: h('div.form', h('p', t('pay_amount', { a: fmt(amount) })), h('div.linkrow', h('code', text), btn(t('copy'), { size: 'sm', icon: 'copy', onclick: () => copyText(text) })),
    /^https?:\/\//.test(text) ? btn(t('pay_open'), { icon: 'external-link', href: text, target: '_blank', rel: 'noopener' }) : null, h('small.muted', t('pay_note'))), actions: [{ label: t('close') }] });
}

/**
 * «Remind by email»: SavSplits writes to whoever has to pay (a person of the group with an account, never oneself) what
 * they owe and to whom; the server works the amounts out and keeps the address to itself. Only from an account.
 */
function canRemind(p) {
  const m = member(p.from);
  return !!(m?.linked && p.from !== S.G.me && S.G.via === 'account' && S.config?.mailReady && S.user);
}
async function remindMail(p) {
  if (!(await confirm(t('remind_q', { n: memberName(p.from) }), t('remind_t', { n: memberName(p.from), a: fmt(p.amount) }), t('remind_send'), false))) return;
  try { await groupCall('splits.remind', { member: p.from }); toast(t('remind_done', { n: memberName(p.from) }), 'success'); } catch (e) { fail(e); }
}
/** «Send with SavMail»: a new message with who pays whom (and the link of the group), the addresses chosen there. */
function sendSavmail() {
  const q = new URLSearchParams({ subject: t('settle_subject', { g: G().group.name }), body: summaryText() });
  window.open(new URL('../savmail/#/compose?' + q, location.href).href, '_blank', 'noopener');
}

/** Who pays whom, as text for a chat. */
function summaryText() {
  const d = G();
  return [d.group.name, ...d.settle.map((p) => `• ${memberName(p.from)} → ${memberName(p.to)}: ${fmt(p.amount)}`), '', S.G.group.link ? linkUrl(S.G.group.link) : ''].join('\n').trim();
}

// ------------------------------------------------------------------ charts

function statsTab() {
  const d = G(), ex = d.expenses.filter((e) => e.kind === 'expense');
  if (!ex.length) return empty('pie-chart', t('no_stats'), t('no_stats_t'));
  const byCat = {};
  for (const e of ex) byCat[e.category] = (byCat[e.category] || 0) + e.base;
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const pie = h('sav-chart-pie', { type: 'donut', label: t('by_category'), height: 220, center: fmt(d.group.total), 'show-values': true, 'no-legend': true });
  pie.data = { labels: cats.map(([c]) => catName(c)), values: cats.map(([, v]) => major(v, cur())) };
  const catList = h('div.clist', cats.map(([c, v]) => h('div.crow', h('span.eic.sm', { style: `--h:${catHue(c)}` }, icon(catIcon(c))), h('span.grow', catName(c)), h('small.muted', Math.round(v / d.group.total * 100) + '%'), h('b', fmt(v)))));
  // what each one paid and what was theirs, side by side
  const persons = d.members.filter((m) => d.spent[m.id] || d.paid[m.id]);
  const bars = h('sav-chart-bar', { label: t('by_person'), height: 230, 'show-values': true, gap: 0.3, style: 'width:100%' });
  // on phones the two numbers of a person are too close to each other with the cents
  const part = (v) => (matchMedia('(max-width: 640px)').matches ? Math.round(major(v || 0, cur())) : major(v || 0, cur()));
  bars.data = { labels: persons.map((m) => m.name), series: [{ name: t('they_paid'), values: persons.map((m) => part(d.paid[m.id])), color: 'var(--sav-color-primary)' }, { name: t('their_share'), values: persons.map((m) => part(d.spent[m.id])), color: 'var(--sun)' }] };
  const byMonth = {};
  for (const e of ex) byMonth[monthKey(e.day)] = (byMonth[monthKey(e.day)] || 0) + e.base;
  const months = Object.keys(byMonth).sort().slice(-12);
  const mbars = months.length > 1 ? h('sav-chart-bar', { label: t('by_month'), height: 200, 'show-values': true, 'no-legend': true, style: 'width:100%' }) : null;
  if (mbars) mbars.data = { labels: months.map((m) => monthLabel(m, true)), series: [{ name: t('spent'), values: months.map((m) => major(byMonth[m], cur())), color: 'var(--sav-color-primary)' }] };
  return h('div.stab',
    h('section.ssec', h('h3', t('by_category')), h('div.catbox', pie, catList)),
    personal() ? null : h('section.ssec', h('h3', t('by_person')), h('small.muted', t('by_person_t')), bars),
    mbars ? h('section.ssec', h('h3', t('by_month')), mbars) : null);
}

// ------------------------------------------------------------------ people and tables

function peopleTab() {
  const d = G(), me = meId(), tables = d.group.tables || [];
  const card = (m) => {
    const badges = [m.id === me ? h('sav-badge', { variant: 'primary', appearance: 'soft', pill: true }, t('you')) : null,
      m.linked ? h('sav-badge', { variant: 'neutral', appearance: 'soft', pill: true }, icon('user-check'), ' ', t(m.role === 'viewer' ? 'role_viewer' : 'role_editor')) : null,
      !m.active ? h('sav-badge', { variant: 'neutral', appearance: 'outline', pill: true }, t('left')) : null];
    const quotas = tables.filter((x) => m.quotas?.[x.id]).map((x) => `${x.name} ${fmtQ(m.quotas[x.id])}`);
    const r = h('div.mrow' + (m.active ? '' : '.away'), face(m.name, null, 38),
      h('div.mname', h('b', m.name, ...badges), h('small.muted', [m.weight !== 1 ? t('default_share', { n: fmtQ(m.weight) }) : null, ...quotas, m.pay ? t('has_pay') : null].filter(Boolean).join(' · ') || ' ')),
      canWrite() ? iconBtn('pencil', t('edit'), () => memberDialog(m)) : null);
    // the right click (a long press) on a person: the same «Edit» as its button
    if (canWrite()) r.soMenu = () => [['pencil', t('edit'), () => memberDialog(m)]];
    return r;
  };
  const tbl = tables.length || d.group.kind === 'condo' ? h('section.bsec', h('div.bhead', h('h2', t('tables')), h('span.spacer'), canWrite() && d.via === 'account' ? btn(t('edit_tables'), { size: 'sm', icon: 'pencil', onclick: () => tablesDialog() }) : null),
    h('small.muted.bnote', t('tables_t')), tables.length ? quotasGrid(tables) : empty('building', t('no_tables'), t('no_tables_t'))) : null;
  const mine = d.members.find((m) => m.id === d.me);
  return h('div.ptab',
    h('section.bsec', h('div.bhead', h('h2', t('n_people', { n: d.members.filter((m) => m.active).length })), h('span.spacer'), canWrite() ? btn(t('add_person'), { size: 'sm', icon: 'user-plus', onclick: () => memberDialog() }) : null),
      h('div.mlist', d.members.filter((m) => m.active).map(card)), d.members.some((m) => !m.active) ? h('sav-details', { summary: t('left_n', { n: d.members.filter((m) => !m.active).length }), appearance: 'plain' }, h('div.mlist', d.members.filter((m) => !m.active).map(card))) : null),
    tbl,
    mine && d.role !== 'owner' ? h('section.bsec', h('div.prow.wrap', h('small.muted.grow', t('leave_t')), btn(t('leave'), { size: 'sm', icon: 'log-out', variant: 'danger', appearance: 'outline', onclick: () => leaveGroup() }))) : null);
}
const fmtQ = (n) => new Intl.NumberFormat(getLang() === 'it' ? 'it-IT' : 'en-GB', { maximumFractionDigits: 4 }).format(+n || 0);

/** The shares of each person in each table (the thousandths), changed in the cell, with the total of each table. */
function quotasGrid(tables) {
  const d = G(), people = d.members.filter((m) => m.active), edit = canWrite();
  const cell = (m, x) => {
    if (!edit) return h('td.qn', fmtQ(m.quotas?.[x.id] || 0));
    const n = h('sav-number-input', { value: m.quotas?.[x.id] || '', min: 0, size: 'sm', 'aria-label': `${m.name} · ${x.name}`, limits: 'never', step: 1 });
    n.addEventListener('keydown', (e) => e.stopPropagation());
    n.addEventListener('change', async () => {
      const v = parseFloat(String(n.value).replace(',', '.'));
      // only this share, over the ones there now (somebody may be writing another one of the same person)
      try { await groupCall('splits.member.save', { mid: m.id, quota: { table: x.id, value: Number.isFinite(v) && v > 0 ? v : 0 } }); redraw(); } catch (e) { fail(e); }
    });
    return h('td', n);
  };
  const sums = tables.map((x) => people.reduce((a, m) => a + (+m.quotas?.[x.id] || 0), 0));
  return h('div.qwrap', h('table.qgrid', h('thead', h('tr', h('th', t('person')), tables.map((x) => h('th', x.name)))),
    h('tbody', people.map((m) => h('tr', h('th', m.name), tables.map((x) => cell(m, x))))),
    h('tfoot', h('tr', h('th', t('total')), sums.map((s) => h('td.qn', h('b', fmtQ(s)), s && Math.abs(s - 1000) > 1e-6 && Math.abs(s - 100) > 1e-6 ? h('small.muted', ' ' + t('not_1000')) : null))))));
}

/** The fields of a person, as clash.js compares them (each share of a table on its own). */
const MKEYS = { name: (x) => x.name, weight: (x) => +x.weight, pay: (x) => x.pay || '', quotas: (x) => x.quotas || {}, role: (x) => x.role };
const MLABEL = { name: 'name', weight: 'default_share_l', pay: 'pay_info', quotas: 'tables', role: 'can' };
const mshow = (k, x) => (k === 'quotas' ? (G().group.tables || []).filter((tb) => x.quotas?.[tb.id]).map((tb) => `${tb.name} ${fmtQ(x.quotas[tb.id])}`).join(', ') : k === 'role' ? LP.name(x.role) : k === 'weight' ? fmtQ(x.weight) : String(x[k] ?? ''));

function memberDialog(m, preset = {}) {
  const d = G(), tables = d.group.tables || [];
  const was = preset.base || m;
  const name = h('sav-input', { label: t('name'), value: m?.name || '', maxlength: 80, autofocus: !m });
  const weight = h('sav-number-input', { label: t('default_share_l'), value: m?.weight ?? 1, min: 0, step: 0.5, help: t('default_share_t'), limits: 'never' });
  const pay = h('sav-input', { label: t('pay_info'), value: m?.pay || '', maxlength: 300, placeholder: t('pay_info_ph'), help: t('pay_info_t') });
  const qs = tables.map((x) => h('sav-number-input', { label: x.name, value: m?.quotas?.[x.id] || '', min: 0, 'data-id': x.id, limits: 'never' }));
  const role = m?.linked && d.role === 'owner' ? LP.select(m.role, null, { label: t('can'), size: 'md' }) : null;
  const actions = [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => {
    const quotas = {};
    for (const n of qs) { const v = parseFloat(String(n.value).replace(',', '.')); if (Number.isFinite(v) && v > 0) quotas[n.dataset.id] = v; }
    const mine = { ...(was || {}), name: name.value, weight: parseFloat(String(weight.value).replace(',', '.')) || 0, pay: pay.value, quotas, role: role?.value || was?.role };
    const send = (x, v) => groupCall('splits.member.save', { mid: x.id, name: x.name, weight: x.weight, pay: x.pay, quotas: x.quotas, role: role ? x.role : undefined, active: x.id ? true : undefined, v });
    if (!was) { await send(mine); redraw(); return; }
    const r = await saveChecked({ was, mine, keys: MKEYS, label: (k) => t(MLABEL[k]), show: mshow, what: was.name, send });
    if (r.cancel) return false;
    redraw();
    if (r.kept) { toast(t('kept_theirs', { n: r.by || t('someone') }), 'neutral'); reload(); }
    else if (r.merged) toast(t('merged_with', { n: r.by || t('someone') }), 'success');
    else if (r.review) setTimeout(() => memberDialog(r.review.values, { base: r.review.base, review: r.review }), 50);
  } }];
  if (m) actions.unshift({ label: m.active ? t('remove') : t('bring_back'), danger: m.active, run: async () => {
    if (!m.active) { await groupCall('splits.member.save', { mid: m.id, active: true }); redraw(); return; }
    if (!(await confirm(t('remove_person'), t('remove_person_t', { n: m.name }), t('remove')))) return false;
    const r = await groupCall('splits.member.delete', { mid: m.id });
    toast(r.kept ? t('person_kept', { n: m.name }) : t('person_removed', { n: m.name }), 'success');
    redraw();
  } });
  dialog({ title: m ? m.name : t('add_person'), width: '30rem', body: h('div.form', reviewNote(preset.review), name, weight, tables.length ? h('div.grid2', qs) : null, pay, role), actions });
}

/** The fields of the group, as clash.js compares them; saved with fv, the version they were changed on. */
const GKEYS = { name: (x) => x.name, kind: (x) => x.kind, icon: (x) => x.icon || '', color: (x) => x.color, currency: (x) => x.currency, notes: (x) => x.notes || '', tables: (x) => (x.tables || []).map((tb) => [tb.id || '', tb.name]) };
const GLABEL = { name: 'group_name', kind: 'kind', icon: 'icon', color: 'color', currency: 'currency', notes: 'notes', tables: 'tables' };
const gshow = (k, x) => (k === 'kind' ? t('k_' + x.kind) : k === 'tables' ? (x.tables || []).map((tb) => tb.name).join(', ') : String(x[k] ?? ''));
const fieldsOf = (g) => ({ name: g.name, kind: g.kind, icon: g.icon, color: g.color, currency: g.currency, notes: g.notes || '', tables: g.tables || [], fv: g.fv });
/** Saves the fields of the group changed in a window (mine), with what it started from (was); again: the window opened again to review. */
async function saveFields(was, mine, again) {
  const r = await saveChecked({ was, mine, keys: GKEYS, vkey: 'fv', label: (k) => t(GLABEL[k]), show: gshow, what: was.name,
    send: (x, fv) => groupCall('splits.group.save', { name: x.name, kind: x.kind, icon: x.icon, color: x.color, currency: x.currency, notes: x.notes, tables: x.tables, fv }) });
  if (r.cancel) return false;
  redraw();
  if (r.kept) { toast(t('kept_theirs', { n: r.by || t('someone') }), 'neutral'); reload(); }
  else if (r.merged) toast(t('merged_with', { n: r.by || t('someone') }), 'success');
  else if (r.review) setTimeout(() => again({ base: r.review.base, values: r.review.values, review: r.review }), 50);
}

function tablesDialog(preset = {}) {
  const d = G(), was = preset.base || fieldsOf(d.group);
  let rows = ((preset.values || d.group).tables || []).map((x) => ({ ...x }));
  const box = h('div.stack');
  const paint = () => put(box, rows.map((x, i) => { const n = h('sav-input', { value: x.name, size: 'sm', maxlength: 60, 'aria-label': t('table_name') }); n.addEventListener('input', () => { x.name = n.value; }); return h('div.prow', n, iconBtn('trash', t('remove'), () => { rows.splice(i, 1); paint(); })); }),
    rows.length < 12 ? btn(t('add_table'), { size: 'sm', icon: 'plus', onclick: () => { rows.push({ name: '' }); paint(); box.querySelector('sav-input:last-of-type')?.focus?.(); } }) : null);
  paint();
  dialog({ title: t('tables'), width: '28rem', body: h('div.form', reviewNote(preset.review), h('p.muted.small', t('tables_edit_t')), box), actions: [{ label: t('cancel') }, { label: t('save'), primary: true,
    run: () => saveFields(was, { ...was, tables: rows.filter((x) => x.name.trim()) }, tablesDialog) }] });
}

// ------------------------------------------------------------------ what happened

function activityTab() {
  const box = h('div.atab', skeleton('rows', { n: 6, head: false }));
  api('splits.log', undefined, G().src.code ? { code: G().src.code } : { id: G().group.id }).then((r) => {
    if (!r.log.length) return put(box, empty('history', t('no_activity'), ''));
    put(box, h('div.alist', r.log.map((x) => h('div.arow', h('span.aic', icon(ACT_ICONS[x.action] || 'history')), h('div.grow', h('span', actText(x))), h('small.muted', { title: new Date(x.when).toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }, when(x.when))))));
  }).catch((e) => put(box, empty('circle-alert', t('err_server'), e.code || '')));
  return box;
}
const ACT_ICONS = { 'member.invite': 'user-plus', 'member.unlink': 'user-x', 'member.remind': 'bell', 'expense.import': 'file-up', 'expense.add': 'plus', 'expense.edit': 'pencil', 'expense.delete': 'trash', 'expense.restore': 'rotate-ccw', 'member.add': 'user-plus', 'member.edit': 'user', 'member.remove': 'user-x', 'member.join': 'user-check', 'member.leave': 'log-out', 'group.create': 'sparkles', 'group.import': 'file-up', 'group.edit': 'settings', 'group.link': 'link' };
function actText(x) {
  const i = x.info || {}, who = x.who || t('someone');
  const what = i.kind === 'transfer' ? t('a_payback') : `«${i.title || t('k_' + (i.kind || 'expense'))}»`;
  const amt = i.base !== undefined ? ` (${fmt(i.base)})` : '';
  const m = { 'expense.add': 'act_add', 'expense.edit': 'act_edit', 'expense.delete': 'act_delete', 'expense.restore': 'act_restore' }[x.action];
  if (m) return t(m, { who, what: what + amt });
  if (x.action === 'expense.import') return t('act_import_rows', { who, n: i.n });
  if (x.action === 'member.add') return t('act_member_add', { who, n: i.name });
  if (x.action === 'member.edit') return i.was ? t('act_member_rename', { who, was: i.was, n: i.name }) : t('act_member_edit', { who, n: i.name });
  if (x.action === 'member.remove') return t('act_member_remove', { who, n: i.name });
  if (x.action === 'member.join') return t('act_member_join', { who, n: i.name });
  if (x.action === 'member.invite') return t(i.role === 'viewer' ? 'act_member_invite_v' : 'act_member_invite', { who, n: i.name });
  if (x.action === 'member.unlink') return t('act_member_unlink', { who, n: i.name });
  if (x.action === 'member.leave') return t('act_member_leave', { who, n: i.name });
  if (x.action === 'member.remind') return t('act_member_remind', { who, n: i.name });
  if (x.action === 'group.create') return t('act_create', { who });
  if (x.action === 'group.import') return t('act_import', { who });
  if (x.action === 'group.edit') return t('act_group_edit', { who });
  if (x.action === 'group.link') return t(i.on ? (i.renew ? 'act_link_new' : i.role === 'view' ? 'act_link_view' : 'act_link_edit') : 'act_link_off', { who });
  return x.action;
}

// ------------------------------------------------------------------ the group: menu, settings, link, joining

function groupMenu() {
  const d = G();
  const account = d.via === 'account';
  const edit = canWrite() && account;
  return drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: APP ? 'ghost' : 'outline', variant: 'neutral', size: 'sm', square: true }), () => [
    // «Edit» (the settings of the group) and «Share» are buttons of the bar: not here again, but on an installed phone
    phone() && edit ? ['pencil', t('edit'), () => settingsDialog()] : null, phone() ? ['refresh-cw', t('refresh'), () => refresh(true)] : null, phone() ? '-' : null,
    d.me && canWrite() && account ? ['file-up', t('import_bank'), () => importBank()] : null,
    d.me && canWrite() && account ? '-' : null,
    ['download', t('save_savspl'), () => import('./files.js').then((m) => m.saveSavspl(G()))],
    ['download', t('save_csv'), () => import('./files.js').then((m) => m.saveCsv(G()))],
    // «Save a copy in SavDrive» (SavOffice.driveItem): only for a group of the account (driveGroup)
    ...((() => { const x = account && S.user?.verified ? window.SavOffice?.driveItem?.(mobile()) : null; return x ? [['cloud-upload', x.label, x.run]] : []; })()),
    ['printer', t('print'), () => print()],
    d.me ? '-' : null,
    d.me ? (d.archived ? ['archive', t('unarchive'), () => archive(false)] : ['archive', t('archive'), () => archive(true)]) : null,
    d.me && d.role !== 'owner' ? ['log-out', t('leave'), () => leaveGroup(), { danger: true }] : null,
    d.role === 'owner' ? ['trash-2', t('delete_group'), () => deleteGroup(), { danger: true }] : null,
  ], { placement: 'bottom-end', label: t('more') });
}

async function archive(v) {
  await groupCall('splits.group.archive', { archived: v }).catch(fail);
  toast(t(v ? 'archived_done' : 'unarchived_done'), 'success');
  redraw();
}

async function leaveGroup() {
  if (!(await confirm(t('leave'), t('leave_confirm', { n: G().group.name }), t('leave')))) return;
  try { await api('splits.member.leave', { id: G().group.id }); go('#/'); } catch (e) { fail(e); }
}

async function deleteGroup() {
  const g = G().group;
  if (!(await confirm(t('delete_group'), t('delete_group_t', { n: g.name, x: G().expenses.length }), t('delete_forever')))) return;
  try { await api('splits.group.delete', { id: g.id }); toast(t('group_deleted'), 'success'); go('#/'); } catch (e) { fail(e); }
}

function settingsDialog(preset = {}) {
  const d = G(), was = preset.base || fieldsOf(d.group), g = { ...d.group, ...(preset.values || {}) };
  let color = g.color, ic = g.icon || kindOf(g.kind)[1], kind = g.kind;
  const name = h('sav-input', { label: t('group_name'), value: g.name, maxlength: 80 });
  // a personal group stays personal, a shared one does not become personal
  const kindSel = personal() ? h('sav-input', { label: t('kind'), value: t('k_personal'), readonly: true, size: 'sm' }) : select(t('kind'), KINDS.filter(([k]) => k !== 'personal').map(([k]) => [k, t('k_' + k)]), kind, (v) => { kind = v; });
  const icons = h('div.icgrid', { role: 'radiogroup', 'aria-label': t('icon') });
  const paintIcons = () => put(icons, GROUP_ICONS.map((x) => h('sav-button', { icon: x, label: x, square: true, size: 'sm', appearance: x === ic ? 'solid' : 'ghost', variant: x === ic ? 'primary' : 'neutral', role: 'radio', 'aria-checked': String(x === ic), onclick: () => { ic = x; paintIcons(); } })));
  paintIcons();
  const colr = colorPop(t('color'), color, (v) => { color = v || g.color; }, { list: ['#1a7f37', '#b7791f', '#0b7a87', '#1f56d1', '#6a2cf0', '#c2307a', '#c93a2f', '#c4461c', '#0e7b58', '#4a5875', '#7a5c3e'] });
  const locked = d.role !== 'owner' || d.expenses.length > 0;
  const currency = select(t('currency'), curOptions(), g.currency, null, { searchable: true, disabled: locked || null, help: locked ? t(d.role !== 'owner' ? 'currency_owner' : 'currency_locked_t') : t('currency_t') });
  const notes = h('sav-textarea', { label: t('notes'), value: g.notes || '', maxlength: 2000, rows: 3, resize: 'auto', placeholder: t('group_notes_ph') });
  dialog({ title: t('group_settings'), width: '34rem', body: h('div.form', reviewNote(preset.review), name, h('div.grid2', kindSel, h('div.cf', h('span.flabel', t('color')), colr)), h('div', h('span.flabel', t('icon')), icons), currency, notes),
    actions: [{ label: t('cancel') }, { label: t('save'), primary: true,
      run: () => saveFields(was, { ...was, name: name.value, kind, icon: ic, color, currency: currency.value || g.currency, notes: notes.value }, settingsDialog) }] });
}

/** How many people with an account (besides the owner) and links reach the group: «Share» or «Manage sharing». */
const sharedWith = () => (S.G ? S.G.members.filter((m) => m.linked && !m.owner).length + (S.G.group.link ? 1 : 0) : 0);

/**
 * Sharing, as in SavDocuments (../../savdocuments/assets/share.js) with the permissions of SavOffice (levels.js): the
 * owner adds people with an account by their email, as Write (editor) or Read only (viewer), changes or takes away their
 * access; then the link of the group, for anybody without an account, to read only or to write too.
 */
export function shareDialog() {
  const d = G(), g = d.group, can = d.via === 'account' && d.role !== 'viewer', owner = d.role === 'owner' && d.via === 'account';
  const body = h('div.share');
  const dlg = dialog({ title: LP.title(g.name, sharedWith()), width: '36rem', cls: 'sharedlg', body, actions: [{ label: t('done') }] });
  const call = async (r, b, ok) => { try { await groupCall(r, b); if (ok) toast(ok, 'success'); paint(); redraw(); return true; } catch (x) { fail(x); return false; } };
  // «People»: the email, the permission and «Share», the email to the person (no schedule here: a group has no times)
  const form = owner ? LP.people(async (v) => call('splits.share.add', { email: v.email, role: v.role, notify: v.notify }, LP.added(v)), { role: 'editor' }) : null;
  form?.el.querySelector('.so-lv-mail')?.children[1]?.remove();
  const paint = () => {
    const d2 = G(), g2 = d2.group;
    dlg.setAttribute('label', LP.title(g2.name, sharedWith()));
    const url = g2.link ? linkUrl(g2.link) : '';
    const people = d2.members.filter((m) => m.linked);
    const own = people.find((m) => m.owner);
    const person = (m) => h('div.person', face(m.name, null, 34), h('div.pinfo', h('b', m.name, m.id === d2.me ? h('small.muted', ' · ' + t('you')) : null), h('small', m.owner ? LP.text('owner') : LP.text(m.role))),
      m.owner ? LP.owner() : owner ? LP.select(m.role, (v) => call('splits.member.save', { mid: m.id, role: v }, t('settings_saved')), { size: 'sm', class: 'rolesel', 'aria-label': t('can') }) : h('small.muted', LP.name(m.role)),
      owner && !m.owner ? iconBtn('x', LP.word('rm_title'), async () => { if (await confirmRemove(m.name, g2.name)) call('splits.share.remove', { mid: m.id }, t('access_removed', { n: m.name })); }) : null);
    put(body,
      form ? form.el : null,
      people.length ? h('div.plist', own ? person(own) : null, people.filter((m) => !m.owner).map(person)) : null,
      owner ? h('small.muted', t('share_people_t')) : null,
      LP.help(),
      h('section', h('h3', t('link_title')), h('p.muted', t('share_t')),
        can ? h('div.orow.flat', h('div.orow-t', h('b', t('link_on')), h('small', t('link_on_t'))), h('sav-switch', { checked: !!g2.link || null, 'aria-label': t('link_on'), onchange: (e) => call('splits.group.link', { on: e.currentTarget.checked }) })) : null,
        url && can ? h('div.prow.lr', h('span', t('link_can')), LL.select(g2.linkRole, (v) => call('splits.group.link', { role: v }), { size: 'sm', class: 'rolesel', 'aria-label': t('link_can') })) : null,
        url ? h('div.linkrow', h('code', url), btn(t('copy_link'), { size: 'sm', icon: 'link', onclick: () => copyText(url, t('link_copied')) })) : null,
        url && navigator.share ? btn(t('send_link_app'), { size: 'sm', icon: 'share-2', onclick: () => navigator.share({ title: g2.name, text: t('share_text', { n: g2.name }), url }).catch(() => {}) }) : null,
        url && can ? btn(t('link_renew'), { size: 'sm', icon: 'refresh', appearance: 'ghost', onclick: async () => { if (!(await confirm(t('link_renew'), t('link_renew_t'), t('link_renew'), false))) return; call('splits.group.link', { renew: true }, t('link_renewed')); } }) : null,
        !url && !can ? h('sav-alert', { variant: 'neutral' }, t(d2.src.code ? 'share_guest' : 'share_ask_owner')) : null,
        d2.src.code && !can ? h('div.linkrow', h('code', linkUrl(d2.src.code)), btn(t('copy_link'), { size: 'sm', icon: 'link', onclick: () => copyText(linkUrl(d2.src.code), t('link_copied')) })) : null));
  };
  paint();
}

/** A guest of the link: which of the people they are (or a new one), kept in this browser. */
export function whoAreYou() {
  const d = G(), code = d.src.code, now = guestAs(code);
  let pick = now;
  const list = h('sav-radio-group', { 'aria-label': t('who_title'), value: now || '' }, d.members.filter((m) => m.active).map((m) => h('sav-radio', { value: m.id }, m.name)), h('sav-radio', { value: '' }, t('just_looking')));
  list.addEventListener('change', () => { pick = list.value; });
  const name = canWrite() ? h('sav-input', { label: t('not_listed'), placeholder: t('your_name'), maxlength: 80, size: 'sm' }) : null;
  dialog({ title: t('who_title'), width: '26rem', body: h('div.form', h('p.muted', t('who_t')), list, name), actions: [{ label: t('ok'), primary: true, run: async () => {
    if (name && name.value.trim()) { const r = await groupCall('splits.member.save', { name: name.value.trim() }); pick = r.mid; }
    setGuestAs(code, pick);
    redraw();
    // the comments read again: which are mine changes with the person (and the window of an expense draws its own again)
    sc?.cm?.load().catch(() => {});
    dispatchEvent(new Event('savsplits-who'));
  } }] });
}

/** An account not yet among the people: one of them that has no account yet, or a new one with its name. */
function claimDialog(free) {
  let pick = free[0]?.id || '';
  const opts = [...free.map((m) => h('sav-radio', { value: m.id }, m.name)), canWrite() ? h('sav-radio', { value: '' }, t('join_new', { n: S.user.name })) : null];
  const list = h('sav-radio-group', { label: t('join_which'), value: pick }, opts);
  list.addEventListener('change', () => { pick = list.value; });
  dialog({ title: t('join_title'), width: '26rem', body: h('div.form', h('p.muted', t('join_dialog_t')), list), actions: [{ label: t('cancel') }, { label: t('join_btn'), primary: true, run: async () => {
    const r = await api('splits.member.claim', { ...(G().src.code ? { code: G().src.code } : { id: G().group.id }), mid: pick || undefined });
    if (G().src.code) setGuestAs(G().src.code, '');
    S.G = { ...r, src: { id: r.group.id } };
    toast(t('joined', { n: r.group.name }), 'success');
    if (location.hash.startsWith('#/j/')) { sc = null; go('#/g/' + r.group.id); } else redraw();
  } }] });
}

export function shortcutsDialog() {
  const rows = [[K('Alt+Shift+N'), t('add_expense')], ['1 – 5', t('tabs_keys')], ['/', t('search_expenses')], [K('Mod+F'), t('search')], [K('Mod+?'), t('shortcuts')], [K('Mod+J'), t('actions_search')]];
  dialog({ title: t('shortcuts'), width: '26rem', body: h('div.keys', rows.map(([k, l]) => h('div.krow', h('kbd', k), h('span', l)))), actions: [{ label: t('close') }] });
}

