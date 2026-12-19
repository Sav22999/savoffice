/**
 * The space of a class, laid out as the editors of SavOffice (SavDocuments, SavPresentations, SavSpreadsheets): the bar on
 * top (the icon back to the classes, the name of the class as the title of a document, then its actions and the account),
 * on the left the panel of the classwork (what is due soon, then every assignment and material by topic: it closes and
 * opens, as the outline of a document), the page in the middle, and on the right the rail of the sections of the class
 * (Stream, Classwork, People, Grades) with a panel that opens next to it (Invite). On phones and tablets the rail goes to
 * the bottom and the panels open over the page, as in the editors.
 */
import { h, icon, iconBtn, mobile, put } from './ui.js';
import { moment, t } from './i18n.js';
import { S } from './store.js';
import { go, userMenu } from './account.js';
import { kindIcon } from './shell.js';

const LEFT_KEY = 'savclasses-outline';
const leftPref = () => { try { const v = localStorage.getItem(LEFT_KEY); return v === null ? true : v === '1'; } catch { return true; } };

/**
 * space(root, r, o): r is what cls.get gives (class, posts, people). o:
 *   view     the section on screen: stream, work, people, grades (the rail), or null on the page of an assignment
 *   current  the pid of the assignment open (marked in the panel on the left)
 *   actions  what goes in the bar on the right, before the account
 *   panels   { name: [label, icon, () => content] }: panels opened next to the rail (by the bar, not by the rail)
 *   onView   (k) => …: a section chosen in the rail (by default its address)
 *   create   () => …: «+ New assignment» at the bottom of the panel on the left (teachers)
 * Returns { center, openPanel(name), closePanel() }.
 */
export function space(root, r, o = {}) {
  const c = r.class, teacher = c.role === 'teacher';
  const sub = [c.section, c.subject, c.room ? (/\p{L}{3,}/u.test(c.room) ? c.room : t('room_n', { room: c.room })) : ''].filter(Boolean).join(' · ');
  let leftOn = !mobile() && leftPref(), panel = null;

  // ---------------------------------------------------------------- the bar on top
  const leftBtn = iconBtn('panel-left-open', t('outline_open'), () => toggleLeft());
  const top = h('header.etop', { style: `--c:${c.color}` },
    h('a.ehome', { href: '#/', title: t('nav_classes') }, h('img', { src: 'icons/favicon.svg', width: 34, height: 34, alt: 'SavClasses' })),
    h('div.etitle', h('b.ctitle', h('span.cdot', { style: `--c:${c.color}` }), h('span.cname', c.name)),
      h('small.muted.csub2', [sub, c.archived ? t('archived') : ''].filter(Boolean).join(' · ') || t(teacher ? 'you_teach' : 'enrolled_in'))),
    leftBtn, h('span.spacer'), o.actions || null, userMenu());

  // ---------------------------------------------------------------- the panel on the left: the classwork
  const left = h('aside.eleft', { 'aria-label': t('nav_work') });
  const drawLeft = () => {
    const items = r.posts.filter((p) => p.kind !== 'post');
    const due = items.filter((p) => p.kind === 'work' && p.due && Date.parse(p.due) > Date.now() - 86400000 && (teacher || p.mine?.state === 'draft')).sort((a, b) => Date.parse(a.due) - Date.parse(b.due)).slice(0, 4);
    const byTopic = new Map();
    for (const p of items.slice().sort((a, b) => Date.parse(b.created) - Date.parse(a.created))) { const k = p.topic || ''; if (!byTopic.has(k)) byTopic.set(k, []); byTopic.get(k).push(p); }
    const keys = [...byTopic.keys()].sort((a, b) => (a === '') - (b === '') || a.localeCompare(b));
    const line = (p, when) => h('a.oitem', { href: p.kind === 'work' ? '#/w/' + p.pid : `#/c/${c.cid}/work`, class: p.pid === o.current ? 'on' : '', title: p.title },
      h('span.oic', { class: p.kind }, kindIcon(p.kind, p.wtype)), h('span.otx', h('span', p.title), when ? h('small', when) : null),
      !teacher && p.kind === 'work' && p.mine?.state === 'handed_in' ? icon('check', { class: 'odone', label: t('state_handed') }) : null);
    put(left, h('div.xhead', h('h2', t('nav_work')), iconBtn('panel-left-close', t('close'), () => toggleLeft())),
      h('div.outl',
        due.length ? h('section.osec2', h('h3', t('upcoming')), due.map((p) => line(p, moment(p.due)))) : null,
        items.length ? keys.map((k) => h('section.osec2', h('h3', k || t('no_topic')), byTopic.get(k).map((p) => line(p)))) : h('p.muted.small.oempty', t(teacher ? 'work_empty_t' : 'work_empty_s'))),
      o.create ? h('div.ofoot', h('sav-button', { icon: 'plus', block: true, appearance: 'outline', variant: 'neutral', onclick: o.create }, t('new_work'))) : null);
  };
  function toggleLeft(on = !leftOn) {
    leftOn = on;
    frame.classList.toggle('left-open', leftOn);
    leftBtn.hidden = leftOn;
    if (!mobile()) try { localStorage.setItem(LEFT_KEY, leftOn ? '1' : '0'); } catch { /* private mode */ }
  }
  // on phones the panel is over the page: an item chosen closes it
  left.addEventListener('click', (e) => { if (mobile() && e.target.closest('a.oitem')) toggleLeft(false); });

  // ---------------------------------------------------------------- the panels on the right, and the rail
  const side = h('aside.epanel');
  const rail = h('sav-bottom-nav.rail', { label: c.name });
  const VIEWS = [['stream', 'megaphone', 'nav_stream'], ['work', 'clipboard-list', 'rail_work'], ['people', 'users', 'nav_people'], teacher ? ['grades', 'table', 'nav_grades'] : null].filter(Boolean);
  put(rail, VIEWS.map(([k, ic, label]) => h('sav-bottom-nav-item', { label: t(label), icon: ic, value: k, current: o.view === k || null })));
  rail.addEventListener('sav-select', (e) => { e.stopPropagation(); const k = e.detail.value; if (o.onView) o.onView(k); else go(`#/c/${c.cid}` + (k === 'stream' ? '' : '/' + k)); });
  const closePanel = () => { panel = null; frame.classList.remove('has-panel'); side.replaceChildren(); };
  const openPanel = (name) => {
    const p = o.panels?.[name];
    if (!p || panel === name) return closePanel();
    panel = name;
    put(side, h('div.xhead', h('h2', p[0]), iconBtn('x', t('close'), closePanel)), h('div.xbody', p[2]()));
    frame.classList.add('has-panel');
  };

  const center = h('div.cpage');
  const frame = h('div.space', top, h('div.emain', left, h('section.ecenter', h('div.desk', center)), side, rail));
  drawLeft();
  toggleLeft(leftOn);
  put(root, frame);
  scrollTo(0, 0);
  return { center, openPanel, closePanel, frame };
}
