/**
 * The editor of a form: its questions (the form as it will look, the chosen question opened for changes), its answers
 * (results.js) and its settings. It saves by itself while one works, also with other people on the same form at the same
 * time (sync.js: only what changed leaves, the changes of the others come in and are merged with the own ones; who is on
 * which question shows on it). Who can only look (viewer) or comment (commenter) sees it all without changing it. The
 * kinds of question to add (Elements), the look (colour, font, background, picture on top) and the comments of the
 * people who work on the form (comments.js) are panels of the rail on the right, as in SavDocuments; on narrow screens
 * the look and the comments are dialogs.
 */
import '../../assets/savoffice/report.js'; // the icon of a suspended item (ban), where the icons of savcomponents.com are kept out
import { btn, colorPop, copyText, dialog, drop, dropBtn, empty, face, fail, h, icon, iconBtn, installed, mobile, put, sec, segmented, select, tile, toast } from './ui.js';
import { mediaDialog } from '../../assets/savoffice/media.js';
import { getLang, t } from './i18n.js';
import { S, api, formLink, keep } from './store.js';
import { FormSync } from './sync.js';
import { commands, go, prefs, setPrefs, userMenu } from './account.js';
import { CHOICE, KINDS, OTHER, STATIC, kindIcon, kindName, newItem, uid } from './models.js';
import { control, reqMark } from './inputs.js';
import { headCard, richText, themed } from './fill.js';
import { leaveForm, stateBadge, trashForm } from './home.js';
import { comments } from './comments.js';
import { LOCAL_TZ, ZONES, fromLocalInput, moment, toLocalInput } from './time.js';

// the side panel of the look shows above 1000px (app.css hides .qside below); under it the Look button opens it in a window
const narrow = () => matchMedia('(max-width: 1000px)').matches;

const COLORS = ['#86329e', '#6a2cf0', '#1f56d1', '#0b7a87', '#0e7b58', '#a16207', '#c4461c', '#c93a2f', '#c2307a', '#4a5875'];
const GRADED = ['single', 'dropdown', 'multi', 'short'];
/** The panels of the rail of the questions, as in SavDocuments: [key, icon, word]. */
const PANELS = [['elements', 'shapes', 'tab_elements'], ['look', 'palette', 'look']];
/** The panel of the comments: the last one of the rail; the only one to who can only look or comment. */
const CM_PANEL = ['comments', 'message-square', 'comments'];

/** A picture made smaller in the browser (at most `side` pixels, JPEG, under the limit of the server) as a data: URL. */
export async function shrinkImage(file, side = 1400, limit = 330000) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw Object.assign(new Error('bad_image'), { code: 'bad_image' });
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    let w = img.naturalWidth, hgt = img.naturalHeight, s = Math.min(1, side / Math.max(w, hgt));
    for (let q = .86; ; q -= .12) {
      const c = document.createElement('canvas');
      c.width = Math.round(w * s); c.height = Math.round(hgt * s);
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      const d = c.toDataURL('image/jpeg', Math.max(.4, q));
      if (d.length * .75 < limit) return d;
      if (q < .5) s *= .75;
    }
  } finally { URL.revokeObjectURL(url); }
}
const pickFile = (accept) => new Promise((ok) => { const i = h('input', { type: 'file', accept }); i.addEventListener('change', () => ok(i.files[0] || null)); i.click(); });

/** append() without the empty pieces (the native one writes "null"). */
const add = (n, ...kids) => { n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false)); return n; };

/** An input of text inside the form canvas that grows with what is written. */
/** A field of the editor (a title, a description, a choice): a field of SavComponents, a text area that grows with its text. */
function grow(tag, value, placeholder, oninput, o = {}) {
  const multi = tag !== 'input';
  const n = h(multi ? 'sav-textarea' : 'sav-input', { class: 'ce ' + (o.cls || ''), placeholder, rows: multi ? 1 : null, resize: multi ? 'auto' : null, maxlength: o.max || null, 'aria-label': o.label || placeholder, spellcheck: 'true', size: o.size || null });
  n.value = value || '';
  n.addEventListener('input', () => oninput(n.value));
  n.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !multi && o.onEnter) { e.preventDefault(); o.onEnter(); } });
  return n;
}

/** The comments asked for by the link of an email (app.js), once, for this form: the part ('' all of it) or null. */
const cmLink = (id) => { const v = JSON.parse(sessionStorage.getItem('savforms-cm') || 'null'); if (!v || v.id !== id) return null; sessionStorage.removeItem('savforms-cm'); return v.a; };
export async function editorScreen(root, id, tab = 'questions') {
  const r = await api('forms.get', undefined, { id });
  const F = r.form;
  // what this person may do: the owner everything; who edits changes the form and its answers; who comments looks and
  // comments; who only looks, looks
  const role = F.role || 'owner', canEdit = role === 'owner' || role === 'editor', isOwner = role === 'owner';
  let sel = null, gone = false, sync = null;
  // as in SavDocuments: a cloud and a word under the title («Saved», «Saving…», «Not saved»)
  const status = h('span.savest', { 'aria-live': 'polite' });
  const setStatus = (k) => { status.dataset.s = k; put(status, k ? [icon({ saved: 'cloud-check', not_saved: 'cloud-off' }[k] || 'refresh-cw'), ' ', t(k)] : []); };
  setStatus('saved'); // what is open is what the server has

  // ---------------------------------------------------------------- saving as one works, together with the others
  // what changed is found by comparing the form with what the server has (sync.js): `part` only says that something did
  const flush = () => (sync ? sync.flush() : Promise.resolve());
  const save = (part, now = false) => sync?.changed(now);
  const saveItems = () => sync?.changed();
  const onUnload = (e) => { if (sync?.pending) { flush(); e.preventDefault(); e.returnValue = ''; } };
  addEventListener('beforeunload', onUnload);
  // ⌘S / Ctrl+S: the form saves as one works, so the keys save at once instead of opening the browser's «Save page»
  // (as SavDocuments and SavScores), also while writing in a field; with nothing left to save they just say «Saved»
  const saveNow = () => { if (sync?.pending) flush(); else if (status.dataset.s !== 'saving') setStatus('saved'); };
  const onSaveKey = (e) => { if (gone || !(e.metaKey || e.ctrlKey) || e.altKey || e.key.toLowerCase() !== 's') return; e.preventDefault(); saveNow(); };

  // ---------------------------------------------------------------- the bar
  // the title is a field of SavComponents, as in SavDocuments
  const title = h('sav-input.etitle', { value: F.title, placeholder: t('untitled'), maxlength: 200, size: 'sm', 'aria-label': t('form_title'), spellcheck: 'false', readonly: canEdit ? null : true });
  title.addEventListener('input', () => { F.title = title.value; save({ title: F.title }); syncTitle(); });
  const badge = h('span.ebadge');
  const refreshHead = () => { put(badge, stateBadge(F)); tabs.querySelector('[value="answers"]')?.replaceChildren(...[icon('chart-column'), ' ', t('tab_answers'), F.responses ? h('span.tcount', String(F.responses)) : null].filter(Boolean)); };
  const tabs = segmented(t('tabs'), tab, [['questions', 'clipboard-list', t('tab_questions')], ['answers', 'chart-column', t('tab_answers')], ['settings', 'settings', t('tab_settings')]], (v) => { history.replaceState(null, '', '#/e/' + F.id + '/' + v); show(v); }, { class: 'etabs' });
  tabs.querySelectorAll('sav-radio').forEach((x) => x.append(' ', t('tab_' + x.getAttribute('value'))));
  const moreList = () => [
      ['copy-plus', t('duplicate'), async () => { await flush(); const x = await api('forms.duplicate', { id: F.id }); keep(x.form); go('#/e/' + x.form.id); }],
      ['download', t('download_savfor'), async () => { await flush(); (await import('./files.js')).saveSavfor(F.id, false); }],
      ['printer', t('print_form'), () => { flush(); window.open(formLink(F.id), '_blank', 'noopener'); }],
      // to the trash, as from its card: Undo in the message, Delete forever from Trash (the owner); a form shared with me
      // goes out of my list
      '-', isOwner ? ['trash', t('to_trash'), async () => { await flush(); await trashForm(F); go('#/'); }, { danger: true }] : ['log-out', t('leave_form'), () => leaveForm(F).then((x) => { if (x) go('#/'); }).catch(fail), { danger: true }],
  ];
  // as in SavDocuments and SavSchedules: the word goes away on narrower screens, the icon stays (app.css: .etop .lbl)
  const shareBtn = btn(h('span.lbl', t('share')), { icon: 'user-plus', label: t('share'), variant: 'primary', appearance: 'soft', size: 'sm', onclick: () => shareDialog() });
  // who else has the form open now (their faces, as in SavDocuments); each one also shows on the question they are on
  const peopleBox = h('div.epeople', { 'aria-label': t('people_here') });
  // the title bar: back, the logo and the title on the left, ⋮, the apps and the account on the right (always); between them the
  // buttons each person chooses, in their order (⋮ → Customise the bars, kept with the account)
  const [dupL, dlL, prL] = moreList();
  // the comments: how many are open beside the icon; a press opens (or closes) their panel
  const cmCount = h('span.cmcount'), cmB = btn(cmCount, { icon: 'message-square', label: t('comments'), title: t('comments'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true, class: 'cmbtn', onclick: () => toggleComments() });
  const T2 = { preview: iconBtn('eye', t('preview'), () => { flush(); window.open(formLink(F.id), '_blank', 'noopener'); }), share: shareBtn, comments: cmB,
    duplicate: iconBtn('copy-plus', dupL[1], () => Promise.resolve(dupL[2]()).catch(fail)), download: iconBtn('download', dlL[1], () => Promise.resolve(dlL[2]()).catch(fail)), print: iconBtn('printer', prL[1], () => prL[2]()) };
  const TITLE_ITEMS = [['preview', 'eye', t('preview')], ['comments', 'message-square', t('comments')], ['share', 'user-plus', t('share')], ['duplicate', 'copy-plus', dupL[1]], ['download', 'download', dlL[1]], ['print', 'printer', prL[1]]];
  const TITLE_DEF = ['~', 'preview', 'comments', 'share'];
  const BARS = window.SavOffice?.bars;
  const barPick = () => (BARS ? BARS.pick(prefs().bars?.title, TITLE_DEF, TITLE_ITEMS) : TITLE_DEF);
  // a form shared with me: whose it is and what I may do, next to its state
  const roleBadge = isOwner ? null : h('sav-badge.erole', { appearance: 'soft', variant: canEdit ? 'primary' : 'neutral', pill: true, title: t('shared_by', { n: F.owner || '' }) }, icon(canEdit ? 'pencil' : role === 'commenter' ? 'message-square' : 'eye', { style: 'margin-right:.25rem' }), t(canEdit ? 'role_editor' : role === 'commenter' ? 'role_commenter' : 'role_viewer'));
  const fixedL = [Object.assign(iconBtn('arrow-left', t('back_forms'), () => go('#/')), { className: 'mback' }), h('a.elogo', { href: '#/', title: t('back_forms'), 'aria-label': t('back_forms') }, h('img', { src: 'icons/favicon.svg', width: 30, height: 30, alt: '' })), h('div.etitlebox', title, h('div.emeta', badge, roleBadge, canEdit ? status : null))];
  // «Save a copy in SavDrive» (SavOffice.driveItem) in ⋮ only: ⌘J has it from SavOffice (driveCommands), so not in moreList
  const driveItem = () => { const d = window.SavOffice?.driveItem?.(mobile()); return d ? [['cloud-upload', d.label, d.run]] : []; };
  const fixedR = [peopleBox, dropBtn('ellipsis-vertical', t('more'), () => { const l = moreList(); return [...l.slice(0, 2), ...driveItem(), ...l.slice(2), ...(!mobile() && BARS ? ['-', ['settings-2', BARS.menuLabel(), () => barsDialog()]] : [])]; }, { caret: false, placement: 'bottom-end' }), userMenu()]; // userMenu() carries the apps of SavOffice (and the cloud of SavDrive)
  const bar = h('header.etop');
  const layoutTitle = () => put(bar, fixedL, (BARS ? BARS.layout(barPick()) : TITLE_DEF).map((k) => (k === '|' ? h('span.esep.so-sep') : k === '_' ? h('i.bgap') : k === '~' ? h('div.spacer') : T2[k])), fixedR);
  /** Customising the bars (⋮ → Customise the bars): the window shared by the apps of SavOffice. */
  function barsDialog() {
    BARS.dialog({ bars: [{ id: 'title', items: TITLE_ITEMS, def: TITLE_DEF, before: [[null, F.title || t('untitled')]], after: [['ellipsis-vertical', t('more')], ['layout-grid', 'SavOffice'], ['user', t('account')]] }], value: { title: barPick() },
      save: async (v) => { await setPrefs({ bars: { ...(prefs().bars || {}), ...v } }); layoutTitle(); } });
  }
  layoutTitle();
  // a right click (a long press) on a bar or on one of its buttons: «Customise…», the window of the bars on that bar
  BARS?.attach?.({ title: bar }, barsDialog);
  const syncTitle = () => { document.title = (F.title || t('untitled')) + ' – SavForms'; const h1 = body.querySelector('.fhead .ftitle'); if (h1 && h1 !== document.activeElement) h1.value = F.title; };
  const body = h('div.ebody');
  // phones and tablets: the three tabs in the bar at the bottom of SavOffice (the tabs on top are left out); computers keep them on top
  const bnav = window.SavOffice?.bottomNav?.({ label: t('tabs'), current: tab, items: [['questions', 'clipboard-list'], ['answers', 'chart-column'], ['settings', 'settings']].map(([v, ic]) => ({ value: v, icon: ic, label: t('tab_' + v), run: () => { tabs.value = v; history.replaceState(null, '', '#/e/' + F.id + '/' + v); show(v); } })) });
  // suspended by the administrators after a report: the owner keeps it and reads why (DSA art. 17); nobody answers it
  const susNote = F.suspended ? h('sav-alert.esus', { variant: 'danger', open: true }, icon('ban', { slot: 'icon' }), h('b', t('form_suspended')), ' ', t('form_suspended_own'), F.suspended.note ? h('div', h('small', t('form_suspended_why', { w: F.suspended.note }))) : null) : null;
  // phones and tablets: the button that adds a question always at hand, as + in the home (the one under the form is far below a long form)
  const fab = canEdit ? h('sav-button.so-fab', { variant: 'primary', appearance: 'solid', icon: 'plus', size: 'lg', label: t('add_question'), onclick: () => window.SavOffice?.actionSheet?.({ title: t('add_question'),
    items: ['text', 'choice', 'scale', 'time', 'layout'].flatMap((g) => ['-', ...KINDS.filter((k) => k[2] === g).map(([k, ic]) => [ic, kindName(k), () => addItem(k)])]) }) }) : null;
  const tabbar = h('div.etabbar', tabs), frame = h('div.editor', bar, tabbar, susNote, body, bnav, fab);
  put(root, frame);
  // how tall the two bars are: the panel and the rail of the questions stay right under them (app.css: --bars)
  // (and the bar of the tabs right under the title bar: --etop)
  const barsSeen = new ResizeObserver(() => { frame.style.setProperty('--etop', bar.offsetHeight + 'px'); frame.style.setProperty('--bars', (bar.offsetHeight + tabbar.offsetHeight) + 'px'); });
  barsSeen.observe(bar); barsSeen.observe(tabbar);
  refreshHead();
  // the search of actions (⌘J / Ctrl+J): the tabs, then what the bar and its menu do
  // a panel from ⌘J: the questions are shown first (on narrow screens Look is a window, Elements the menu «Add a question»)
  const openPanel = (k) => {
    if (tab !== 'questions') { tabs.value = 'questions'; history.replaceState(null, '', '#/e/' + F.id + '/questions'); show('questions'); }
    if (narrow()) { if (k === 'look') dialog({ title: t('look'), body: lookPanel(), width: '24rem', actions: [{ label: t('done'), primary: true }] }); else canvas?.querySelector('.addrow sav-button')?.click(); return; }
    panelTab = k; drawSide?.();
  };
  commands([t('panels'), canEdit ? PANELS.map(([k, ic, l]) => [ic, t(l), () => openPanel(k)]) : []], [t('tabs'), [['clipboard-list', t('tab_questions'), () => { tabs.value = 'questions'; history.replaceState(null, '', '#/e/' + F.id + '/questions'); show('questions'); }], ['chart-column', t('tab_answers'), () => { tabs.value = 'answers'; history.replaceState(null, '', '#/e/' + F.id + '/answers'); show('answers'); }, null, [t('download'), t('csv_file'), t('to_contacts'), t('delete_all_answers')].join(' · ')], ['settings', t('tab_settings'), () => { tabs.value = 'settings'; history.replaceState(null, '', '#/e/' + F.id + '/settings'); show('settings'); }, null, ['accepting', 'opens_at', 'deadline', 'limit', 'collect_email', 'require_signin', 'one_per_person', 'confirm_msg', 'quiz_mode', 'progress_bar', 'shuffle_q', 'notify_each'].map((k) => t(k)).join(' · ')]]],
    [t('more'), [['save', t('save'), saveNow, 'Mod+S'], ['message-square', t('comments'), () => openComments()], ['user-plus', t('share'), () => shareDialog()], ['eye', t('preview'), () => { flush(); window.open(formLink(F.id), '_blank', 'noopener'); }], ['link', t('copy_link'), () => copyText(formLink(F.id), t('link_copied'))], ...moreList().filter(Array.isArray).map(([ic, l, fn]) => [ic, l, fn]), ['arrow-left', t('back_forms'), '#/']]]);
  syncTitle();

  function show(v) {
    if (v !== tab) scrollTo(0, 0); // each of the three is a page of its own
    tab = v;
    if (fab) fab.hidden = v !== 'questions';
    bnav?.setCurrent(v);
    if (v === 'answers') { flush(); import('./results.js').then((m) => { if (tab === 'answers' && !gone) m.ownerResults(body, F, { flush, canEdit }); }); return; }
    if (v === 'settings') return settingsTab();
    questionsTab();
  }

  // ---------------------------------------------------------------- questions
  // as in SavDocuments and SavPresentations: the panels open from the rail on the right (Elements: the kinds of question to
  // add; Look: colour, font, background, picture on top), with their title and ×; a second press on the open one closes it.
  // Up to 1000px there is no rail (the tabs are in the bar at the bottom): «Add a question» and «Look» sit under the form
  // (who can only look or comment: only the comments, open from the start)
  const panels = canEdit ? [...PANELS, CM_PANEL] : [CM_PANEL];
  let canvas = null, panelTab = narrow() ? '' : canEdit ? 'elements' : 'comments', drawSide = null;
  function questionsTab() {
    canvas = themed(h('div.canvas'), F.theme);
    if (narrow()) { drawSide = null; put(body, h('div.qlayout', h('div.qcol', canvas))); drawCanvas(); return; }
    const panel = h('aside.epanel'), rail = h('sav-bottom-nav.rail', { label: t('panels') });
    const box = h('div.qlayout', h('div.qcol', canvas), panel, rail);
    drawSide = () => {
      box.classList.toggle('has-panel', !!panelTab);
      syncCmB();
      put(rail, panels.map(([k, ic, l]) => h('sav-bottom-nav-item', { label: t(l), icon: ic, value: k, current: panelTab === k || null })));
      if (!panelTab) return put(panel);
      const l = panels.find((x) => x[0] === panelTab)[2];
      return put(panel, h('div.phead', h('h2', t(l)), iconBtn('x', t('close'), () => { panelTab = ''; drawSide(); })), h('div.pbody', panelTab === 'comments' ? (cm.draw(), cm.el) : panelTab === 'look' ? lookPanel() : elementsPanel()));
    };
    rail.addEventListener('sav-select', (e) => { e.stopPropagation(); panelTab = panelTab === e.detail.value ? '' : e.detail.value; drawSide(); });
    put(body, box);
    drawSide();
    drawCanvas();
  }
  /** The panel Elements: every kind of question by group, as the tiles of the Elements of SavDocuments; a press adds it after the chosen one. */
  function elementsPanel() {
    return h('div', h('p.muted.hint', t('add_hint')), ['text', 'choice', 'scale', 'time', 'layout'].map((g) => sec(t('g_' + g),
      h('div.pmedia', KINDS.filter((k) => k[2] === g).map(([k, ic]) => tile(kindName(k), () => addItem(k), { class: 'ins-t big' }, h('span.bigt', icon(ic), h('span', kindName(k)))))))));
  }
  const pos = (qid) => F.items.findIndex((q) => q.id === qid);
  function addItem(k, after = sel) {
    const q = newItem(k);
    const i = after ? pos(after) + 1 : F.items.length;
    F.items.splice(i < 1 && after ? F.items.length : i, 0, q);
    sel = q.id;
    saveItems();
    drawCanvas();
    requestAnimationFrame(() => { const c = canvas.querySelector(`[data-id="${q.id}"]`); c?.scrollIntoView({ behavior: 'smooth', block: 'center' }); c?.querySelector('.qt-title')?.focus(); });
  }
  const addMenu = (label = t('add_question'), o = {}) => dropBtn('plus', label, () => {
    const groups = ['text', 'choice', 'scale', 'time', 'layout'];
    return groups.flatMap((g, gi) => [gi ? '-' : null, { head: t('g_' + g) }, ...KINDS.filter((k) => k[2] === g).map(([k, ic]) => [ic, kindName(k), () => addItem(k, o.after)])]).filter(Boolean);
  }, { text: true, appearance: o.appearance || 'outline', variant: o.variant || 'neutral', size: 'sm', placement: 'bottom-start' });

  function drawCanvas() {
    if (!canvas) return;
    const head = h('section.fcard.fhead.ehead' + (sel === 'head' ? '.on' : ''), { onclick: () => { if (sel === 'head') return; if (!canEdit) { sel = 'head'; markSel(); return; } const prev = F.items.find((x) => x.id === sel); sel = 'head'; if (prev) redraw(prev); markSel(); } },
      F.theme.header ? h('img.fhimg', { src: F.theme.header, alt: '' }) : h('i.fband'),
      canEdit ? h('div.fcin', grow('input', F.title, t('untitled'), (v) => { F.title = v; title.value = v; save({ title: v }); syncTitle(); }, { cls: 'ftitle', max: 200, label: t('form_title') }),
        grow('textarea', F.descr, t('form_descr_ph'), (v) => { F.descr = v; save({ descr: v }); }, { cls: 'fdescr', max: 5000 }))
        : h('div.fcin', h('h1.ftitle.ro', F.title || t('untitled')), F.descr ? richText(F.descr, 'div.fdescr.ro') : null));
    const list = h('div.qlist');
    F.items.forEach((q, i) => list.append(itemCard(q, i)));
    put(canvas, h('div.fwrap', head, list, F.items.length ? null : h('section.fcard.qempty', empty('clipboard-list', t('no_questions'), canEdit ? t('no_questions_t') : '')),
      canEdit ? h('div.addrow', addMenu(t('add_question'), { appearance: 'soft', variant: 'primary', after: null }), narrow() ? btn(t('look'), { icon: 'palette', size: 'sm', onclick: () => dialog({ title: t('look'), body: lookPanel(), width: '24rem', actions: [{ label: t('done'), primary: true }] }) }) : null) : null));
    drawPeers();
    sync?.where(sel);
  }
  const markSel = () => { canvas?.querySelectorAll('.qcard, .ehead').forEach((c) => c.classList.toggle('on', (c.dataset.id || 'head') === sel)); sync?.where(sel); if (cmShown()) cm.draw(); };

  /**
   * The list of questions again after the others changed it (added, deleted, moved): the cards stay, the one being
   * written in is not drawn again (it would lose the cursor); the ones whose place changed are (their arrows).
   */
  function relist() {
    const list = canvas?.querySelector('.qlist');
    if (!list || !F.items.length || !list.children.length) return keepFocus(canvas, drawCanvas);
    if (sel && sel !== 'head' && !F.items.some((q) => q.id === sel)) sel = null;
    const want = new Set(F.items.map((q) => q.id));
    [...list.children].forEach((c) => { if (!want.has(c.dataset.id)) c.remove(); });
    const old = new Map([...list.children].map((c) => [c.dataset.id, c]));
    F.items.forEach((q, i) => {
      let c = old.get(q.id);
      if (!c || (c.dataset.i !== String(i) && !c.contains(document.activeElement))) { const n = itemCard(q, i); if (c) c.replaceWith(n); c = n; }
      if (list.children[i] !== c) list.insertBefore(c, list.children[i] || null);
    });
    drawPeers();
  }
  /** A box drawn again keeping the field one was writing in (by its place among the fields). */
  const FIELDS = 'sav-input,sav-textarea,sav-number-input,sav-select,sav-switch,sav-date-picker,sav-color-picker';
  function keepFocus(box, fn) {
    const a = document.activeElement?.closest?.(FIELDS);
    const i = box && a && box.contains(a) ? [...box.querySelectorAll(FIELDS)].indexOf(a) : -1;
    const now = fn() || box; // a box drawn anew in place of the old one
    if (i >= 0) now.querySelectorAll?.(FIELDS)[i]?.focus?.();
  }
  /** Who else is on which question: their name on its card, in their colour. */
  function drawPeers() {
    if (!canvas) return;
    canvas.querySelectorAll('.qpeer').forEach((x) => x.remove());
    canvas.querySelectorAll('.peered').forEach((x) => x.classList.remove('peered'));
    for (const p of sync?.people || []) {
      if (p.me || !p.item) continue;
      const c = p.item === 'head' ? canvas.querySelector('.ehead') : canvas.querySelector(`.qcard[data-id="${p.item}"]`);
      if (!c) continue;
      c.classList.add('peered');
      c.style.setProperty('--ph', p.hue);
      c.append(h('span.qpeer', { style: `--ph:${p.hue}` }, p.name));
    }
  }
  const redraw = (q) => { const old = canvas.querySelector(`[data-id="${q.id}"]`); if (!old) return null; const n = itemCard(q, pos(q.id)); old.replaceWith(n); return n; };

  function move(q, d) {
    const i = pos(q.id), j = i + d;
    if (j < 0 || j >= F.items.length) return;
    [F.items[i], F.items[j]] = [F.items[j], F.items[i]];
    saveItems(); drawCanvas();
    requestAnimationFrame(() => canvas.querySelector(`[data-id="${q.id}"]`)?.scrollIntoView({ block: 'nearest' }));
  }

  /** Where a question or a section can lead: on, a section further down (never back: no circles), or the end of the form. */
  function goSelect(q, value, onpick, label) {
    const at = pos(q.id), secs = F.items.slice(at + 1).filter((x) => x.t === 'section');
    const opts = [['next', t('go_next')], ...secs.map((x) => [x.id, t('go_section', { s: x.title || t('k_section') + ' ' + (F.items.filter((y) => y.t === 'section').indexOf(x) + 1) })]), ['submit', t('go_submit')]];
    return select(label, opts, value && opts.some((o) => o[0] === value) ? value : 'next', (v) => onpick(v === 'next' ? undefined : v), { size: 'sm', class: 'gosel' });
  }

  /** A question on the canvas, with the mark of its open comments. */
  function itemCard(q, i) { return cmMark(cardOf(q, i)); }
  function cardOf(q, i) {
    const on = sel === q.id;
    // who cannot edit chooses a question too: the comments are written on it
    const card = h('section.fcard.qcard' + (on ? '.on' : '') + (q.t === 'section' ? '.qsec' : ''), { 'data-id': q.id, 'data-i': i, onclick: (e) => { if (sel === q.id) return; if (!canEdit) { sel = q.id; markSel(); return; } if (e.target.closest('sav-button,sav-dropdown,button')) return; sel = q.id; const prev = canvas.querySelector('.qcard.on'); if (prev) redraw(F.items.find((x) => x.id === prev.dataset.id) || q); redraw(q); markSel(); requestAnimationFrame(() => canvas.querySelector(`[data-id="${q.id}"] .qt-title`)?.focus()); } });
    // dragging a card by its handle moves it (on touch screens the arrows do it)
    if (!canEdit) return previewCard(card, q, i);
    const grip = h('div.qgrip', { draggable: 'true', title: t('drag_to_move') }, icon('grip-vertical'));
    grip.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', q.id); e.dataTransfer.effectAllowed = 'move'; card.classList.add('dragging'); });
    grip.addEventListener('dragend', () => card.classList.remove('dragging'));
    card.addEventListener('dragover', (e) => { e.preventDefault(); card.classList.add('dropto'); });
    card.addEventListener('dragleave', () => card.classList.remove('dropto'));
    card.addEventListener('drop', (e) => { e.preventDefault(); card.classList.remove('dropto'); const from = pos(e.dataTransfer.getData('text/plain')), to = pos(q.id); if (from < 0 || from === to) return; const [x] = F.items.splice(from, 1); F.items.splice(to, 0, x); saveItems(); drawCanvas(); });
    add(card, grip);
    const dup = () => { const c = structuredClone(q); c.id = uid(); for (const k of ['opts', 'rows', 'cols']) if (c[k]) { const map = {}; c[k] = c[k].map((o) => { const n = uid(); map[o.id] = n; return { ...o, id: n }; }); if (k === 'opts' && c.correct) c.correct = c.correct.map((x) => map[x]).filter(Boolean); } F.items.splice(pos(q.id) + 1, 0, c); sel = c.id; saveItems(); drawCanvas(); };
    const del = () => { const i2 = pos(q.id); if (i2 < 0) return; F.items.splice(i2, 1); sel = F.items[Math.max(0, i2 - 1)]?.id || null; saveItems(); drawCanvas(); toast(t('question_deleted'), 'neutral', { duration: 5000 }); };
    // what the ⋮ of a choice question offers (shuffle, «Other», how many, go by the answer)
    const opts = () => [
      ['shuffle', t('shuffle_opts'), () => { q.shuffle = !q.shuffle; saveItems(); redraw(q); }, { check: !!q.shuffle }],
      q.t === 'single' || q.t === 'multi' ? ['plus', t('other_option'), () => { q.other = !q.other; saveItems(); redraw(q); }, { check: !!q.other }] : null,
      q.t === 'multi' ? ['sliders-horizontal', t('how_many'), () => limitsDialog(q, () => { saveItems(); redraw(q); })] : null,
      q.t === 'single' || q.t === 'dropdown' ? ['git-branch', t('go_by_answer'), () => { q.branch = !q.branch; if (!q.branch) for (const o of q.opts) delete o.go; saveItems(); redraw(q); }, { check: !!q.branch }] : null,
    ];
    // the right click (a long press) on a question, chosen or not: the buttons of its foot and its ⋮ (SavOffice.context)
    card.soMenu = () => [
      ['arrow-up', t('move_up'), () => move(q, -1), { disabled: i === 0 }], ['arrow-down', t('move_down'), () => move(q, 1), { disabled: i === F.items.length - 1 }],
      ['copy-plus', t('duplicate'), dup], ...(CHOICE.includes(q.t) ? ['-', ...opts()] : []), '-', ['trash', t('delete'), del, { danger: true }]];
    if (!on) return previewCard(card, q, i);

    const changed = () => saveItems();
    const kind = select(null, KINDS.map(([k]) => [k, kindName(k)]), q.t, (v) => changeKind(q, v), { size: 'sm', class: 'qkind', 'aria-label': t('kind') });
    kind.prepend(icon(kindIcon(q.t), { slot: 'prefix' }));
    const head = h('div.qedit-head', grow('textarea', q.title, t(q.t === 'section' ? 'section_title_ph' : q.t === 'text' ? 'text_title_ph' : q.t === 'image' ? 'image_caption_ph' : 'question_ph'), (v) => { q.title = v; changed(); }, { cls: 'qt-title', max: 600 }), kind);
    const descr = q.t === 'image' ? null : grow('textarea', q.descr, t(q.t === 'text' || q.t === 'section' ? 'text_body_ph' : 'descr_ph'), (v) => { q.descr = v; changed(); }, { cls: 'qt-descr', max: 3000 });
    const quiz = F.settings.quiz && GRADED.includes(q.t);
    add(card, head, descr, kindBody(q, changed, quiz));
    if (q.t === 'section') add(card, h('div.goafter', icon('git-branch'), goSelect(q, q.go, (v) => { q.go = v; changed(); }, t('go_after_section'))));

    const foot = h('div.qfoot',
      quiz ? h('div.points', icon('trophy'), h('sav-number-input', { value: q.points ?? 1, min: 0, max: 100, size: 'sm', limits: 'never', 'aria-label': t('points'), onchange: (e) => { q.points = Math.max(0, Math.min(100, +e.currentTarget.value || 0)); changed(); } }), h('small.muted', t('points'))) : null,
      h('div.spacer'),
      // as Google Forms and the cards of the other apps: Duplicate and Delete, Required, then ⋮ with the rest (moving it, and the
      // choices of a choice question); the arrows stay in ⋮ for touch screens, where the handle cannot be dragged
      iconBtn('copy-plus', t('duplicate'), dup),
      iconBtn('trash', t('delete'), del),
      STATIC.includes(q.t) ? null : h('span.qsep'),
      STATIC.includes(q.t) ? null : (() => { const s = h('sav-switch', { checked: !!q.req || null, size: 'sm' }, t('required')); s.addEventListener('change', () => { q.req = s.checked; changed(); }); return s; })(),
      dropBtn('ellipsis-vertical', t('more'), () => [['arrow-up', t('move_up'), () => move(q, -1), { disabled: i === 0 }], ['arrow-down', t('move_down'), () => move(q, 1), { disabled: i === F.items.length - 1 }], ...(CHOICE.includes(q.t) ? ['-', ...opts()] : [])], { caret: false, placement: 'bottom-end' }));
    add(card, foot);
    return card;
  }

  /** A question not chosen: as the people who answer will see it (its controls do nothing here). */
  function previewCard(card, q) {
    if (q.t === 'section') add(card, h('div.secmark', icon('rows-3'), t('k_section')), h('h2', q.title || t('k_section')), q.descr ? richText(q.descr) : null);
    else if (q.t === 'text') add(card, q.title ? h('h2', q.title) : h('h2.muted', t('k_text')), q.descr ? richText(q.descr) : null);
    else if (q.t === 'image') add(card, q.src ? h('img.qimg', { src: q.src, alt: q.alt || '' }) : h('div.noimg', icon('image'), t('no_image')), q.title ? h('p.cap', q.title) : null);
    else add(card, q.branch ? h('div.gobadge', icon('git-branch'), t('go_by_answer_on')) : null, h('h3.qtitle', h('span', q.title || h('span.muted', t('untitled_q'))), q.req ? reqMark() : null), q.descr ? richText(q.descr, 'div.qdescr') : null, h('div.qprev', control(q, {}, { disabled: true })));
    return card;
  }

  function changeKind(q, k) {
    if (k === q.t) return;
    const fresh = newItem(k, { id: q.id, title: q.title, descr: q.descr });
    if (!STATIC.includes(k)) fresh.req = !!q.req;
    // the choices go from one kind of choice to the other
    if (CHOICE.includes(k) && q.opts) fresh.opts = q.opts;
    if ((k === 'grid' || k === 'checkgrid') && q.rows) Object.assign(fresh, { rows: q.rows, cols: q.cols });
    Object.keys(q).forEach((x) => delete q[x]);
    Object.assign(q, fresh);
    saveItems();
    redraw(q);
  }

  /** The list of choices (or rows, or columns) of a question, with "correct" for a quiz. */
  function optList(q, key, changed, o = {}) {
    const box = h('div.opts');
    const marker = (j) => q.t === 'ranking' ? h('b.onum', String(j + 1)) : icon(o.icon || (q.t === 'multi' || q.t === 'checkgrid' ? 'square' : q.t === 'dropdown' ? 'hash' : 'circle'));
    const draw = (focus) => {
      put(box, q[key].map((op, j) => {
        const inp = grow('input', op.label, o.ph ? o.ph(j + 1) : t('option_n', { n: j + 1 }), (v) => { op.label = v; changed(); }, { cls: 'optin', max: 300, size: 'sm', onEnter: () => { addAt(j + 1); } });
        inp.addEventListener('paste', (e) => {
          const lines = (e.clipboardData?.getData('text') || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
          if (lines.length < 2) return;
          e.preventDefault();
          op.label = lines[0];
          q[key].splice(j + 1, 0, ...lines.slice(1, 100).map((label) => ({ id: uid(), label })));
          changed(); draw();
        });
        inp.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !inp.value && q[key].length > 1) { e.preventDefault(); remove(j, true); } });
        const correct = o.quiz ? (() => {
          const isOn = (q.correct || []).includes(op.id);
          return iconBtn(isOn ? 'circle-check' : 'circle', t(isOn ? 'is_correct' : 'mark_correct'), () => { const c = new Set(q.correct || []); if (c.has(op.id)) c.delete(op.id); else { if (q.t !== 'multi') c.clear(); c.add(op.id); } q.correct = [...c]; changed(); draw(); }, { class: 'corr' + (isOn ? ' on' : '') });
        })() : null;
        const go = key === 'opts' && q.branch ? goSelect(q, op.go, (v) => { if (v) op.go = v; else delete op.go; changed(); }, null) : null;
        return h('div.optrow' + (o.quiz && (q.correct || []).includes(op.id) ? '.right' : ''), marker(j), inp, go, correct, q[key].length > 1 ? iconBtn('x', t('remove'), () => remove(j)) : null);
      }), q[key].length < (o.max || 100) ? h('div.optrow.addopt', marker(q[key].length), h('button.linkbtn', { type: 'button', onclick: () => addAt(q[key].length) }, o.addLabel || t('add_option')),
        key === 'opts' && q.other ? h('span.muted', ' · ', t('other_added')) : key === 'opts' && (q.t === 'single' || q.t === 'multi') ? [h('span.muted', ' ' + t('or') + ' '), h('button.linkbtn', { type: 'button', onclick: () => { q.other = true; changed(); redraw(q); } }, t('add_other'))] : null) : null,
      key === 'opts' && q.other ? h('div.optrow.other', marker(q[key].length), h('span.muted.grow', t('other') + '…'), iconBtn('x', t('remove'), () => { q.other = false; changed(); redraw(q); })) : null);
      if (focus != null) requestAnimationFrame(() => box.querySelectorAll('.optin')[focus]?.focus());
    };
    const addAt = (j) => { q[key].splice(j, 0, { id: uid(), label: '' }); changed(); draw(j); };
    const remove = (j, focusPrev) => { const [x] = q[key].splice(j, 1); if (q.correct) q.correct = q.correct.filter((c) => c !== x.id); changed(); draw(focusPrev ? Math.max(0, j - 1) : null); };
    draw();
    return box;
  }

  function kindBody(q, changed, quiz) {
    const num = (label, v, set, o = {}) => { const n = h('sav-number-input', { label, value: v ?? '', size: 'sm', limits: 'never', ...o }); n.addEventListener('change', () => { const x = String(n.value).trim() === '' ? null : Number(String(n.value).replace(',', '.')); set(Number.isFinite(x) ? x : null); changed(); }); return n; };
    const line = (label, v, set, o = {}) => { const i = h('sav-input', { label, value: v || '', size: 'sm', ...o }); i.addEventListener('input', () => { set(i.value); changed(); }); return i; };
    switch (q.t) {
      case 'single': case 'multi': case 'dropdown': case 'ranking':
        return h('div.kbody', optList(q, 'opts', changed, { quiz: quiz && q.t !== 'ranking' }), quiz && !(q.correct || []).length ? h('small.muted.qhint', icon('info'), ' ', t('quiz_mark_hint')) : null);
      case 'grid': case 'checkgrid':
        return h('div.kbody.grid2', h('div', h('span.flabel', t('rows')), optList(q, 'rows', changed, { icon: 'rows-3', ph: (n) => t('row_n', { n }), addLabel: t('add_row'), max: 50 })), h('div', h('span.flabel', t('cols')), optList(q, 'cols', changed, { icon: q.t === 'grid' ? 'circle' : 'square', ph: (n) => t('col_n', { n }), addLabel: t('add_col'), max: 20 })));
      case 'scale':
        return h('div.kbody', h('div.prow.wrap', select(t('from'), [['0', '0'], ['1', '1']], String(q.min), (v) => { q.min = +v; changed(); redraw(q); }, { size: 'sm', class: 'w6' }), select(t('to'), Array.from({ length: 9 }, (_, i) => [String(i + 2), String(i + 2)]), String(q.max), (v) => { q.max = +v; changed(); redraw(q); }, { size: 'sm', class: 'w6' })),
          h('div.grid2', line(t('label_n', { n: q.min }), q.minLabel, (v) => { q.minLabel = v; }, { maxlength: 60, placeholder: t('scale_low_ph') }), line(t('label_n', { n: q.max }), q.maxLabel, (v) => { q.maxLabel = v; }, { maxlength: 60, placeholder: t('scale_high_ph') })),
          h('div.qprev', control(q, {}, { disabled: true })));
      case 'rating':
        return h('div.kbody', h('div.prow.wrap', select(t('levels'), Array.from({ length: 8 }, (_, i) => [String(i + 3), String(i + 3)]), String(q.max), (v) => { q.max = +v; changed(); redraw(q); }, { size: 'sm', class: 'w6' }),
          segmented(t('shape'), q.icon, [['star', 'star', t('star')], ['heart', 'heart', t('heart')], ['thumbs-up', 'thumbs-up', t('thumb')], ['smile', 'smile', t('smile')]], (v) => { q.icon = v; changed(); redraw(q); })), h('div.qprev', control(q, {}, { disabled: true })));
      case 'number':
        return h('div.kbody', h('div.prow.wrap', num(t('min'), q.min, (v) => { q.min = v; }), num(t('max'), q.max, (v) => { q.max = v; }), (() => { const s = h('sav-switch', { checked: !!q.int || null, size: 'sm' }, t('whole_numbers')); s.addEventListener('change', () => { q.int = s.checked; changed(); }); return s; })()), h('div.qprev', control(q, {}, { disabled: true })));
      case 'short': case 'long':
        return h('div.kbody', h('div.qprev', control(q, {}, { disabled: true })), h('div.prow.wrap', num(t('max_chars'), q.max || null, (v) => { q.max = v ? Math.round(v) : 0; }, { min: 0, max: q.t === 'short' ? 500 : 10000, placeholder: t('no_limit') })),
          quiz && q.t === 'short' ? line(t('right_answers'), (q.correct || []).join(' | '), (v) => { q.correct = v.split('|').map((s) => s.trim()).filter(Boolean); }, { help: t('right_answers_t') }) : null);
      case 'email': case 'date': case 'time':
        return h('div.kbody', h('div.qprev', control(q, {}, { disabled: true })));
      case 'image': {
        const pic = h('div.imgbox', q.src ? h('img.qimg', { src: q.src, alt: q.alt || '' }) : h('div.noimg', icon('image'), t('no_image')));
        return h('div.kbody', pic, h('div.prow.wrap', btn(t(q.src ? 'replace_image' : 'choose_image'), { icon: 'upload', size: 'sm', onclick: () => mediaDialog({ image: { onFiles: async ([f]) => { q.src = await shrinkImage(f); changed(); redraw(q); } } }) }), // «Insert media», the window shared by the apps of SavOffice
          q.src ? btn(t('remove'), { icon: 'trash', size: 'sm', appearance: 'ghost', onclick: () => { q.src = ''; changed(); redraw(q); } }) : null), line(t('alt_text'), q.alt, (v) => { q.alt = v; }, { maxlength: 300, help: t('alt_text_t') }));
      }
    }
    return null;
  }

  function limitsDialog(q, done) {
    const n = q.opts.length + (q.other ? 1 : 0);
    const opts = [['0', t('no_limit')], ...Array.from({ length: n }, (_, i) => [String(i + 1), String(i + 1)])];
    let mn = String(q.min || 0), mx = String(q.max || 0);
    dialog({ title: t('how_many'), width: '24rem', body: h('div.form', h('p.muted', t('how_many_t')), select(t('at_least_n'), opts, mn, (v) => { mn = v; }), select(t('at_most_n'), opts, mx, (v) => { mx = v; })),
      actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: () => { q.min = +mn; q.max = +mx && +mx < +mn ? +mn : +mx; done(); } }] });
  }

  // ---------------------------------------------------------------- look
  function lookPanel() {
    const th = F.theme, set = (p) => { Object.assign(th, p); save({ theme: th }); if (canvas) { canvas.className = 'canvas'; themed(canvas, th); } };
    const cp = h('sav-color-picker', { 'sheet-on-mobile': true, value: th.color, swatches: COLORS.join(' '), picker: 'custom', size: 'sm', 'aria-label': t('color') });
    cp.addEventListener('change', (e) => { const v = String(e.detail?.value ?? cp.value).toLowerCase(); if (/^#[0-9a-f]{6}$/.test(v)) set({ color: v }); });
    // the picture on top: its box, then Choose (Replace) and, only when there is one, Remove
    const header = h('div.hdrbox'), hbtns = h('div.prow');
    const drawHeader = () => {
      put(header, th.header ? h('img', { src: th.header, alt: '' }) : h('small.muted', t('no_header')));
      put(hbtns, btn(t(th.header ? 'replace_image' : 'choose_image'), { icon: 'upload', size: 'sm', onclick: () => mediaDialog({ image: { onFiles: async ([f]) => { set({ header: await shrinkImage(f, 1600, 300000) }); drawHeader(); drawCanvas(); } } }) }),
        th.header ? btn(t('remove'), { icon: 'trash', size: 'sm', appearance: 'ghost', onclick: () => { set({ header: '' }); drawHeader(); drawCanvas(); } }) : null);
    };
    drawHeader();
    // the panel (or, on narrow screens, the window) already says «Look»: no title of its own; every label as the labels of SavComponents
    return h('div.look',
      h('div', h('span.flabel', t('color')), cp),
      select(t('font'), [['sans', t('font_sans')], ['serif', t('font_serif')], ['rounded', t('font_rounded')], ['mono', t('font_mono')]], th.font, (v) => set({ font: v }), { size: 'sm' }),
      select(t('background'), [['tint', t('back_tint')], ['plain', t('back_plain')], ['dots', t('back_dots')], ['waves', t('back_waves')]], th.back, (v) => set({ back: v }), { size: 'sm' }),
      h('div', h('span.flabel', t('header_image')), header, hbtns));
  }

  // ---------------------------------------------------------------- settings
  function settingsTab() {
    const st = F.settings;
    const row = (label, help, control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), h('div.orow-c', control));
    const section = (title, text, ...rows) => h('div.osec', h('h2', title), text ? h('p.muted', text) : null, h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', rows.filter(Boolean))));
    const sw = (k, label, help, o = {}) => { const s = h('sav-switch', { checked: !!st[k] || null, disabled: o.disabled || null, 'aria-label': label }); s.addEventListener('change', () => { st[k] = s.checked; o.then?.(s.checked); save({ settings: st }); if (o.redraw) settingsTab(); }); return row(label, help, s); };
    const when = (key, label, help) => {
      const i = h('sav-date-picker', { 'sheet-on-mobile': true, mode: 'datetime', 'time-zone': F.tz || LOCAL_TZ, value: toLocalInput(F[key], F.tz), placeholder: t('not_set'), size: 'sm', 'aria-label': label });
      i.addEventListener('change', () => { F[key] = fromLocalInput(i.value, F.tz); save({ [key]: F[key] }, true); settingsTab(); });
      return row(label, help, h('div.prow', i, F[key] ? iconBtn('x', t('remove'), () => { F[key] = null; save({ [key]: null }, true); settingsTab(); }) : null));
    };
    const accept = h('sav-switch', { checked: F.accepting || null, 'aria-label': t('accepting') });
    accept.addEventListener('change', () => { F.accepting = accept.checked; save({ accepting: F.accepting }, true); });
    const limit = h('sav-number-input', { value: st.limit || '', min: 0, max: 20000, size: 'sm', placeholder: t('no_limit'), limits: 'never', 'aria-label': t('limit') });
    limit.addEventListener('change', () => { st.limit = Math.max(0, Math.round(+limit.value || 0)); save({ settings: st }); });
    const text = (k, label, ph) => { const a = h('sav-textarea', { value: st[k] || '', rows: 3, resize: 'auto', maxlength: 2000, placeholder: ph, 'aria-label': label }); a.addEventListener('input', () => { st[k] = a.value; save({ settings: st }); }); return a; };
    const calLink = F.closes ? btn(t('see_in_calendar'), { size: 'sm', appearance: 'ghost', icon: 'external-link', href: S.calendarUrl + '#/day/' + toLocalInput(F.closes, F.tz).slice(0, 10) }) : null;
    const inCal = h('sav-switch', { checked: F.inCalendar || null, 'aria-label': t('in_calendar') });
    inCal.addEventListener('change', () => { F.inCalendar = inCal.checked; save({ inCalendar: F.inCalendar }, true); });

    put(body, h('main.smain.esettings',
      section(t('s_answers'), t('s_answers_t'),
        row(t('accepting'), t('accepting_t'), accept),
        when('opens', t('opens_at'), t('opens_at_t')),
        when('closes', t('deadline'), F.closes ? t('deadline_on', { w: moment(F.closes, F.tz) }) : t('deadline_t')),
        row(t('in_calendar'), t('in_calendar_t'), h('div.prow', calLink, inCal)),
        row(t('timezone'), t('timezone_form_t'), select(null, ZONES.map((z) => [z, z.replace(/_/g, ' ')]), F.tz || LOCAL_TZ, (v) => { F.tz = v; save({ tz: v }, true); settingsTab(); }, { size: 'sm', searchable: true, 'aria-label': t('timezone') })),
        row(t('limit'), t('limit_t'), limit)),
      section(t('s_people'), t('s_people_t'),
        row(t('collect_email'), t('collect_email_t'), select(null, [['none', t('ce_none')], ['ask', t('ce_ask')], ['account', t('ce_account')]], st.collectEmail, (v) => { st.collectEmail = v; if (v === 'account') st.requireSignin = true; save({ settings: st }); settingsTab(); }, { size: 'sm', 'aria-label': t('collect_email') })),
        sw('requireSignin', t('require_signin'), t('require_signin_t'), { disabled: st.collectEmail === 'account' || st.onePerPerson }),
        sw('onePerPerson', t('one_per_person'), t('one_per_person_t'), { then: (v) => { if (v) st.requireSignin = true; }, redraw: true }),
        sw('allowEdit', t('allow_edit'), t('allow_edit_t'))),
      section(t('s_after'), t('s_after_t'),
        row(t('confirm_msg'), t('confirm_msg_t'), text('confirm', t('confirm_msg'), t('answers_sent_t'))),
        sw('showSummary', t('show_summary'), t('show_summary_t')),
        sw('anotherLink', t('another_link'), t('another_link_t')),
        row(t('closed_msg'), t('closed_msg_t'), text('closedMsg', t('closed_msg'), t('form_closed_t')))),
      section(t('s_quiz'), t('s_quiz_t'),
        sw('quiz', t('quiz_mode'), t('quiz_mode_t'), { redraw: true }),
        st.quiz ? sw('showScore', t('show_score'), t('show_score_t')) : null,
        st.quiz ? sw('showAnswers', t('show_answers'), t('show_answers_t')) : null),
      section(t('s_present'), null, sw('progress', t('progress_bar'), t('progress_bar_t')), sw('shuffleQuestions', t('shuffle_q'), t('shuffle_q_t'))),
      section(t('s_notify'), null, sw('notify', t('notify_each'), S.config.mailReady === false ? t('mail_off') : isOwner ? t('notify_each_t', { e: S.user.email }) : t('notify_each_owner', { n: F.owner || '' })))));
    // who only looks: the same page, nothing to change
    if (!canEdit) body.querySelectorAll('.esettings :is(sav-switch, sav-select, sav-number-input, sav-date-picker, sav-textarea, sav-input, sav-button)').forEach((x) => x.setAttribute('disabled', ''));
  }

  // ---------------------------------------------------------------- sharing
  // the window Share (share.js): the link to answer, apart from the people who work on the form with their permissions
  function shareDialog() {
    flush();
    import('./share.js').then((m) => m.shareDialog({ F, isOwner, canEdit, role,
      setAccepting: (v) => { F.accepting = v; save({ accepting: v }, true); if (tab === 'settings') settingsTab(); },
      openSettings: () => { tabs.value = 'settings'; history.replaceState(null, '', '#/e/' + F.id + '/settings'); show('settings'); } })).catch(fail);
  }

  // ---------------------------------------------------------------- comments (comments.js)
  // on a question (its id) or on the whole form (''), for the people who work on the form (never for who answers it): in
  // the panel of the rail (on narrow screens a window); on each question with open comments a mark with how many
  let cmOpen = new Map(), cmDlg = null;
  const cm = comments({
    id: F.id, role: () => role,
    here: () => (sel && sel !== 'head' && pos(sel) >= 0 ? sel : ''),
    label: (a) => {
      if (!a) return '';
      const q = F.items.find((x) => x.id === a);
      if (!q) return null;
      const x = (q.title || '').replace(/\s+/g, ' ').trim();
      if (x) return x.length > 30 ? x.slice(0, 29) + '…' : x;
      return STATIC.includes(q.t) ? kindName(q.t) : t('cm_question', { n: F.items.filter((y) => !STATIC.includes(y.t)).indexOf(q) + 1 });
    },
    go: (a) => pick(a),
    onChange: (list) => { cmOpen = new Map(); for (const c of list) if (!c.parent && !c.resolved && c.a) cmOpen.set(c.a, (cmOpen.get(c.a) || 0) + 1); markCm(); },
  });
  /** Whether the comments are on the screen (the panel, or the window on narrow screens). */
  function cmShown() { return !!cmDlg || (tab === 'questions' && !!drawSide && panelTab === 'comments'); }
  /** The mark of the open comments of a question (a press: its comments). */
  function cmMark(card) {
    card.querySelector(':scope > .qcm')?.remove();
    const n = cmOpen.get(card.dataset.id), l = t(n === 1 ? 'cm_open_1' : 'cm_open_n', { n });
    if (n) card.append(h('button.qcm', { type: 'button', title: l, 'aria-label': l, onclick: (e) => { e.stopPropagation(); openComments(card.dataset.id); } }, icon('message-square'), String(n > 99 ? '99+' : n)));
    return card;
  }
  function markCm() { canvas?.querySelectorAll('.qcard').forEach(cmMark); syncCmB(); }
  /** The button of the title bar: how many threads are open, pressed while the comments show. */
  function syncCmB() {
    const n = cm?.count() || 0;
    put(cmCount, n ? String(n) : null);
    cmB.toggleAttribute('square', !n);
    cmB.setAttribute('icon', n ? 'message-square-text' : 'message-square');
    cmB.title = n ? t(n === 1 ? 'cm_open_1' : 'cm_open_n', { n }) : t('comments');
    const on = cmShown();
    cmB.variant = on ? 'primary' : 'neutral'; cmB.appearance = on ? 'soft' : 'ghost'; cmB.setAttribute('aria-pressed', String(on));
  }
  /** A question chosen from elsewhere (a comment, its mark): on the screen, and open for changes to who can make them. */
  function pick(qid) {
    if (pos(qid) < 0) return;
    if (tab !== 'questions') { tabs.value = 'questions'; history.replaceState(null, '', '#/e/' + F.id + '/questions'); show('questions'); }
    if (sel !== qid) {
      const prev = F.items.find((x) => x.id === sel);
      sel = qid;
      if (canEdit) { if (prev) redraw(prev); redraw(F.items[pos(qid)]); }
      markSel();
    }
    requestAnimationFrame(() => canvas?.querySelector(`.qcard[data-id="${qid}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  }
  /** The comments open, on a question (its threads, and a new comment goes there) or on the one chosen. */
  function openComments(a) {
    if (a) pick(a);
    if (narrow()) {
      if (!cmDlg) cmDlg = dialog({ title: t('comments'), body: cm.el, width: '26rem', onclose: () => { cmDlg = null; syncCmB(); } });
    } else {
      if (tab !== 'questions') { tabs.value = 'questions'; history.replaceState(null, '', '#/e/' + F.id + '/questions'); show('questions'); }
      panelTab = 'comments';
      drawSide?.();
    }
    cm.open(a ?? cm.here());
    syncCmB();
  }
  function toggleComments() {
    if (cmShown() && !narrow()) { panelTab = ''; drawSide?.(); return; }
    openComments();
  }

  // ---------------------------------------------------------------- the others
  function drawPeople(list) {
    const seen = new Set();
    put(peopleBox, list.filter((p) => !p.me && !seen.has(p.name) && seen.add(p.name)).slice(0, 4).map((p) => face(p.name, p.hue, 26)));
    drawPeers();
  }
  sync = new FormSync({ F, canEdit, on: {
    state: (k) => setStatus(k),
    people: (list) => drawPeople(list),
    info: (d) => {
      // a new, changed, resolved or deleted comment (theirs or someone else's): the comments again
      if (d.comments !== undefined && d.comments !== cm.stamp()) cm.load().catch(() => {});
      Object.assign(F, { state: d.state, why: d.why, responses: d.responses, updated: d.updated, lastResponse: d.lastResponse }); keep({ id: F.id, title: F.title, color: F.theme?.color, state: d.state, why: d.why, responses: d.responses, updated: d.updated }); refreshHead(); },
    // a question changed by someone else: its card again (the one being written in keeps the cursor)
    item: (qid) => {
      if (tab !== 'questions' || !canvas) return;
      const q = F.items.find((x) => x.id === qid), c = canvas.querySelector(`.qcard[data-id="${qid}"]`);
      if (q && c) keepFocus(c, () => redraw(q));
      drawPeers();
    },
    structure: () => { if (tab === 'questions') relist(); },
    meta: (k) => {
      if (k === 'title') { if (document.activeElement !== title) title.value = F.title; syncTitle(); }
      if (tab === 'questions' && canvas) {
        if (k === 'title' || k === 'descr') {
          // the title and the description in the card on top, in place (also while someone writes in them here)
          const el = canvas.querySelector(k === 'title' ? '.ehead sav-input.ftitle' : '.ehead sav-textarea.fdescr');
          if (el) { if (el.value !== (F[k] || '')) el.value = F[k] || ''; } else keepFocus(canvas, drawCanvas);
        }
        if (k === 'theme') { canvas.className = 'canvas'; themed(canvas, F.theme); if (panelTab === 'look') drawSide?.(); }
        // a new picture on top, or the quiz switched on or off (every question shows its points): all drawn again
        if (k === 'theme' || k === 'settings') keepFocus(canvas, drawCanvas);
      }
      if (tab === 'settings' && !['title', 'descr', 'theme'].includes(k)) keepFocus(body, settingsTab);
      refreshHead();
    },
    role: () => { toast(t('role_changed'), 'neutral'); dispatchEvent(new HashChangeEvent('hashchange')); },
    reload: () => dispatchEvent(new HashChangeEvent('hashchange')),
    error: (e) => {
      fail(e);
      if (e.soft) { if (tab === 'settings') keepFocus(body, settingsTab); return; }
      if (['not_found', 'forbidden', 'suspended'].includes(e.code)) go('#/');
    },
  } });

  show(tab);
  const cmWant = cmLink(id);
  cm.load().then(() => { if (!gone && cmWant !== null) openComments(cmWant); }).catch(() => {});
  // who can comment and not change it: told once, as the form opens without the tools
  if (role === 'commenter') toast(t('sh_ro_cm'), 'neutral');
  addEventListener('keydown', onSaveKey);
  // SavDrive: the form open is the document of SavOffice.exporter: «Save a copy in SavDrive» (⋮ and ⌘J), and a form made
  // from a file of SavDrive goes back into it on its own (the cloud next to the grid of the apps). make: its «Download
  // .savfor», once what was just changed is saved (files.js: makeFile)
  // back: a form taken in from a file before (it did not go back into it then) goes back into it from now on
  window.SavOffice?.exporter?.({ key: F.id, back: true, file: S.fromFile?.id === F.id ? S.fromFile.file : null, make: async () => { await flush(); return (await import('./files.js')).makeFile(F.id); } });
  S.driveForm = F.id;
  // closed: no document for SavDrive, unless another editor already said its own
  return () => { gone = true; cmDlg?.hide?.(); barsSeen.disconnect(); removeEventListener('beforeunload', onUnload); removeEventListener('keydown', onSaveKey); flush().finally(() => sync.stop()); if (S.driveForm === F.id) { S.driveForm = null; window.SavOffice?.exporter?.(null); } };
}
