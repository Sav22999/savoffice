/**
 * The space of a class, laid out as the editors of SavOffice (SavDocuments, SavPresentations, SavSpreadsheets): the bar on
 * top (the icon back to the classes, the name of the class as the title of a document, then its actions and the account),
 * on the left the panel of the topics (what is due soon, then every assignment and material by topic: it closes and
 * opens by the button next to the name, as the side of SavNotes; with no classwork it starts closed), the page in the middle, and on the right the rail of the sections of the class
 * (Stream, Classwork, People, Grades) with a panel that opens next to it (Invite). On phones and tablets the rail goes to
 * the bottom and the panels open over the page, as in the editors.
 */
import { backCloses, h, icon, iconBtn, mobile, put } from './ui.js';
import { moment, t } from './i18n.js';
import { S } from './store.js';
import { go, userMenu } from './account.js';
import { kindIcon } from './shell.js';

const APP = !!document.documentElement.dataset.installed; // installed on a phone or a tablet: an arrow back in the place of the logo
const LEFT_KEY = 'savclasses-outline';
const leftPref = () => { try { const v = localStorage.getItem(LEFT_KEY); return v === null ? true : v === '1'; } catch { return true; } };

/**
 * space(root, r, o): r is what cls.get gives (class, posts, people). o:
 *   view     the section on screen: stream, work, people, grades (the rail), or null on the page of an assignment
 *   current  the pid of the assignment open (marked in the panel on the left)
 *   actions  what goes in the bar on the right, before the account
 *   panels   { name: [label, icon, () => content] }: panels opened next to the rail (by the bar, not by the rail)
 *   onView   (k) => …: a section chosen in the rail (by default its address)
 *   up       in the installed app the bar goes back one step: where to (the classes, by default)
 *   spaced   the actions bring their own adaptive space (a bar customised with SavOffice.bars)
 * Returns { center, openPanel(name), closePanel(), frame, top }.
 */
export function space(root, r, o = {}) {
  const c = r.class, teacher = c.role === 'teacher';
  const sub = [c.section, c.subject, c.room ? (/\p{L}{3,}/u.test(c.room) ? c.room : t('room_n', { room: c.room })) : ''].filter(Boolean).join(' · ');
  const items = r.posts.filter((p) => p.kind !== 'post');
  // the panel starts closed while there is nothing to list in it (it opens by its button all the same)
  let leftOn = !mobile() && leftPref() && items.length > 0, panel = null;

  // ---------------------------------------------------------------- the bar on top
  // the only switch of the panel, next to the name as in SavNotes; lit while the panel is open, as in the other apps
  const leftBtn = iconBtn('panel-left', t('outline_cls'), () => toggleLeft());
  const top = h('header.etop', { style: `--c:${c.color}` },
    APP ? h('a.ehome.eback', { href: o.up || '#/', 'aria-label': t('back') }, icon('arrow-left'))
      : h('a.ehome', { href: '#/', title: t('nav_classes') }, h('img', { src: 'icons/favicon.svg', width: 30, height: 30, alt: 'SavClasses' })),
    h('div.etitle', h('b.ctitle', h('span.cdot', { style: `--c:${c.color}` }), h('span.cname', c.name)),
      h('small.muted.csub2', [sub, c.archived ? t('archived') : ''].filter(Boolean).join(' · ') || t(teacher ? 'you_teach' : 'enrolled_in'))),
    leftBtn, o.spaced ? null : h('span.spacer'), o.actions || null, userMenu());

  // ---------------------------------------------------------------- the panel on the left: the topics
  const left = h('aside.eleft', { 'aria-label': t('outline_cls') });
  const drawLeft = () => {
    const due = items.filter((p) => p.kind === 'work' && p.due && Date.parse(p.due) > Date.now() - 86400000 && (teacher || p.mine?.state === 'draft')).sort((a, b) => Date.parse(a.due) - Date.parse(b.due)).slice(0, 4);
    const byTopic = new Map();
    for (const p of items.slice().sort((a, b) => Date.parse(b.created) - Date.parse(a.created))) { const k = p.topic || ''; if (!byTopic.has(k)) byTopic.set(k, []); byTopic.get(k).push(p); }
    const keys = [...byTopic.keys()].sort((a, b) => (a === '') - (b === '') || a.localeCompare(b));
    // the items as the side menu of the homes (sav-menu, the same hover and selected look), the topics as its labels
    const line = (p, when) => {
      const x = h('sav-menu-item.oitem', { value: p.kind === 'work' ? '#/w/' + p.pid : `#/c/${c.cid}/work`, title: p.title },
        h('span.oic', { slot: 'prefix', class: p.kind }, kindIcon(p.kind, p.wtype)), h('span.otx', h('span', p.title), when ? h('small', when) : null),
        !teacher && p.kind === 'work' && p.mine?.state === 'handed_in' ? icon('check', { slot: 'suffix', class: 'odone', label: t('state_handed') }) : null);
      x.toggleAttribute('current', p.pid === o.current);
      return x;
    };
    const menu = items.length ? h('sav-menu.omenu', { label: t('outline_cls'), selectable: true },
      due.length ? [h('sav-menu-label', t('upcoming')), ...due.map((p) => line(p, moment(p.due)))] : null,
      ...keys.map((k) => [h('sav-menu-label', k || t('no_topic')), ...byTopic.get(k).map((p) => line(p))])) : null;
    // on phones the panel is over the page: an item chosen closes it
    menu?.addEventListener('sav-select', (e) => { const v = String(e.detail.value || ''); if (!v) return; if (mobile()) toggleLeft(false); go(v); });
    // named by what it lists, as «Outline» in SavDocuments; closed by the button of the bar only (as the side of SavNotes);
    // empty, a short hint as «Add headings to see them here.» in the outline of SavDocuments
    put(left, h('div.xhead', h('h2', t('outline_cls'))),
      h('div.outl', menu || h('p.muted.hint.oempty', t('outline_empty'))));
  };
  function toggleLeft(on = !leftOn, store = true) {
    leftOn = on;
    frame.classList.toggle('left-open', leftOn);
    leftBtn.on(leftOn);
    if (store && !mobile()) try { localStorage.setItem(LEFT_KEY, leftOn ? '1' : '0'); } catch { /* private mode */ }
  }

  // ---------------------------------------------------------------- the panels on the right, and the rail
  const side = h('aside.epanel');
  const rail = h('sav-bottom-nav.rail', { label: c.name });
  const VIEWS = [['stream', 'megaphone', 'nav_stream'], ['work', 'clipboard-list', 'rail_work'], ['people', 'users', 'nav_people'], teacher ? ['grades', 'table', 'nav_grades'] : null].filter(Boolean);
  put(rail, VIEWS.map(([k, ic, label]) => h('sav-bottom-nav-item', { label: t(label), icon: ic, value: k, current: o.view === k || null })));
  rail.addEventListener('sav-select', (e) => { e.stopPropagation(); const k = e.detail.value; if (o.onView) o.onView(k); else go(`#/c/${c.cid}` + (k === 'stream' ? '' : '/' + k)); });
  // the panel open is kept in S.panel: a live update draws the page again with it open (live.js keep)
  const closePanel = () => { panel = null; S.panel = null; frame.classList.remove('has-panel'); side.replaceChildren(); };
  const openPanel = (name) => {
    const p = o.panels?.[name];
    if (!p || panel === name) return closePanel();
    panel = name;
    S.panel = name;
    put(side, h('div.xhead', h('h2', p[0]), iconBtn('x', t('close'), closePanel)), h('div.xbody', p[2]()));
    frame.classList.add('has-panel');
  };

  const center = h('div.cpage');
  // phones and tablets: the panel opens over the page; a tap beside it closes it, as the side of SavNotes
  const scrim = h('div.lscrim', { onclick: () => toggleLeft(false) });
  const frame = h('div.space', top, h('div.emain', left, scrim, h('section.ecenter', h('div.desk', center)), side, rail));
  S.panel = null;
  backCloses(frame, 'has-panel', closePanel); backCloses(frame, 'left-open', () => toggleLeft(false));
  drawLeft();
  toggleLeft(leftOn, false); // the choice is kept only when the person makes it
  put(root, frame);
  scrollTo(0, 0);
  return { center, openPanel, closePanel, frame, top };
}
