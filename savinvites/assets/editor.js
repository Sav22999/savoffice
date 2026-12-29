/**
 * The editor of an invitation: on the side what it says (the event), how it looks, how guests answer and what they can
 * bring; next to it the invitation as the guests will see it, drawn again at every change. It saves by itself while one
 * works, together with its co-hosts: only the parts that changed leave, and the changes of the others come in while one
 * works (collab.js, inv.sync). Its guests, things to bring and board are the other tab (guests.js). A draft is seen only
 * by its hosts: "Publish" gives it its link. A co-host who can only look (or only comment) sees everything and changes nothing.
 *
 * Comments of the hosts (comments.js, as in SavDiagrams): threads on a part of the invitation (a part of the outline, a
 * moment, a question, a thing to bring, the guests) or on the whole of it, in a panel on the right; a small yellow mark
 * with how many are open on each part and card that has some. Only the owner and the co-hosts see them: never the guests,
 * whose messages are the board (guests.js), another thing.
 */
import '../../assets/savoffice/report.js'; // the icon of a suspended item (ban), where the icons of savcomponents.com are kept out
import { backCloses, btn, colorPop, confirm, copyText, dialog, dropBtn, errText, face, fail, field, h, icon, iconBtn, installed, mobile, num, primary, put, segmented, select, toast } from './ui.js';
import { mediaDialog } from '../../assets/savoffice/media.js';
import { t } from './i18n.js';
import { S, api, drop, inviteHash, keep, shareLink, toTrash } from './store.js';
import { Sync, itemCode, listOf } from './collab.js';
import { comments } from './comments.js';
import { commands, go, prefs, setPrefs, userMenu } from './account.js';
import { ANIMS, ANIM_AMOUNT, ANIM_LEN, ANIM_WHEN, FONTS, FONT_STACK, FRAMES, GROUPS, KINDS, PALETTES, PATTERNS, STYLES, applyLook, kindIcon, lookOf, patternCss, styleOf } from './themes.js';
import { animOpts, celebrate } from './anim.js';
import { renderInvite, shareInvite } from './invite.js';
import { stateBadge } from './home.js';
import { LOCAL_TZ, ZONES, fromLocalInput, moment, toLocalInput } from './time.js';

/** A picture made smaller in the browser (at most `side` pixels, JPEG, under the limit of the server) as a data: URL. */
export async function shrinkImage(file, side = 1600, limit = 420000) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw Object.assign(new Error('bad_image'), { code: 'bad_image' });
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const w = img.naturalWidth, hgt = img.naturalHeight;
    let s = Math.min(1, side / Math.max(w, hgt));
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

const uid = () => itemCode().slice(0, 8); // the id of a new question, choice or moment: kept by the server as it is

/** The window to share an invitation: its link, the system's sheet, and the usual chats. */
export function shareDialog(E, o = {}) {
  const url = shareLink(E.id), text = (E.title || t('untitled'));
  const enc = encodeURIComponent, st = E.settings || {};
  const small = (label, icon, more) => btn(label, { icon, size: 'sm', appearance: 'ghost', ...more });
  const who = [t('who_anyone'), st.rsvpBy ? t('s_rsvp_by') + ' ' + moment(st.rsvpBy, E.tz) : null, st.capacity ? t('cap_line', { a: E.counts?.heads || 0, b: st.capacity }) : null].filter(Boolean).join(' · ');
  const d = dialog({ title: t('share_invite'), width: '32rem', body: h('div.share',
    h('section', h('h3', t('share_link')), h('div.linkrow', h('code', url), btn(t('copy'), { icon: 'copy', variant: 'primary', appearance: 'solid', onclick: () => copyText(url, t('link_copied')) })),
      h('div.prow.wrap', small(t('open'), 'external-link', { href: inviteHash(E.id), target: '_blank', rel: 'noopener' }),
        small(t('by_email'), 'mail', { href: `mailto:?subject=${enc(text)}&body=${enc(t('share_mail_body', { t: text }) + '\n\n' + url)}` }),
        small('WhatsApp', 'message-circle', { href: `https://wa.me/?text=${enc(text + ' ' + url)}`, target: '_blank', rel: 'noopener' }),
        small('Telegram', 'send', { href: `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}`, target: '_blank', rel: 'noopener' }),
        navigator.share ? small(t('share_other'), 'share-2', { onclick: () => shareInvite(E) }) : null),
      h('small.muted', t('share_preview_t'))),
    h('section', h('h3', t('who_answers')), h('small.muted', who),
      o.settings ? h('div', small(t('more_settings'), 'settings', { onclick: () => { d.hide(); o.settings(); } })) : null)), actions: [{ label: t('close') }] });
  return d;
}

/** cmLink: the part of a comment (from the link of its email, '' the whole invitation): the comments open on it; null: as usual. */
export async function editorScreen(root, id, tab = 'edit', cmLink = null) {
  const r = await api('inv.get', undefined, { id });
  const E = r.event;
  // the things to bring are part of the invitation for editing together (E.items): the same array all along
  E.items = r.items.map((i) => ({ id: i.id, label: i.label, qty: i.qty, link: i.link }));
  const items = E.items;
  const ro = E.role === 'viewer' || E.role === 'commenter'; // a co-host who only looks (or only comments)
  let gone = false;
  const status = h('span.savest', { 'aria-live': 'polite' });
  const setStatus = (k) => { status.textContent = k ? t(k) : ''; status.dataset.s = k; };

  // ---------------------------------------------------------------- saving as one works, together with the co-hosts
  const reloadEditor = () => { if (gone) return; gone = true; sync.stop(); dispatchEvent(new HashChangeEvent('hashchange')); };
  const sync = new Sync(E, {
    state: (k) => setStatus(ro ? '' : k),
    brief: (b) => { if (!b || gone) return; Object.assign(E, { state: b.state, counts: b.counts, updated: b.updated }); keep({ ...b, starred: E.starred, archived: E.archived, role: E.role, shared: E.shared, owner: E.owner }); refreshHead(); },
    weather: (w) => { E.weather = w; paintPreview(); },
    remote: (touched) => remote(touched),
    people: (list) => drawPeople(list),
    role: reloadEditor,
    reload: reloadEditor,
    // the access ended, or the invitation went (its owner removed this person, put it in the trash, it was suspended)
    gone: (e) => { if (gone) return; toast(['not_found', 'forbidden', 'suspended'].includes(e.code) ? t('ch_gone') : errText(e), 'danger'); if (['not_found', 'forbidden', 'suspended'].includes(e.code)) { drop(E.id); go('#/'); } },
    bad: (c) => toast(errText({ code: c }), 'danger'),
    // the comments changed (someone wrote, resolved, deleted): read again
    comments: (stamp) => { if (cm && !gone && stamp && stamp !== cm.stamp()) cm.load().catch(() => {}); },
  });
  const flush = () => sync.flush();
  const save = (part, now = false) => { if (ro) return; sync.changed(now); paintPreview(); };
  const saveSettings = (now) => save(null, now);
  const saveTheme = () => save();
  const saveItems = () => save();
  // ⌘S / Ctrl+S: the invitation saves as one works, so the keys save at once instead of opening the browser's «Save page»
  // (as SavForms and SavDocuments), also while writing in a field; with nothing left to save they just say «Saved»
  const saveNow = () => { if (sync.pending) flush(); else if (status.dataset.s !== 'saving' && !ro) setStatus('saved'); };
  const onSaveKey = (e) => { if (gone || !(e.metaKey || e.ctrlKey) || e.altKey || e.key.toLowerCase() !== 's') return; e.preventDefault(); saveNow(); };
  addEventListener('keydown', onSaveKey);
  const onUnload = (e) => { if (!ro && sync.pending) { flush(); e.preventDefault(); e.returnValue = ''; } };
  addEventListener('beforeunload', onUnload);

  /** What the others changed is in E: the title, the head, the invitation and the panel follow (a field being written keeps its place). */
  let stale = false;
  function remote() {
    if (gone) return;
    if (title.value !== (E.title || '')) title.value = E.title || '';
    refreshHead(true);
    paintPreview();
    if (mode !== 'edit') return;
    if (panel.matches(':focus-within')) {
      panel.querySelectorAll('sav-input, sav-textarea').forEach((n) => { if (!n._get) return; const v = n._get() ?? ''; if (n.value !== v) n.value = v; });
      stale = true;
    } else redrawPanel();
  }
  function redrawPanel() {
    const top = panel.querySelector('.pbody')?.scrollTop || 0;
    drawSide();
    const nb = panel.querySelector('.pbody');
    if (nb && top) nb.scrollTop = top;
  }
  /** Who else has it open: their faces in the bar, with where they are. */
  const peopleBox = h('div.epeople');
  const PART_WORDS = { event: 'p_event', look: 'p_look', answers: 'p_answers', bring: 'p_bring', guests: 'tab_guests' };
  function drawPeople(list) {
    const seen = new Set();
    put(peopleBox, list.filter((p) => !seen.has(p.name) && seen.add(p.name)).slice(0, 5).map((p) => { const f = face(p.name, p.hue, 28); const w = t('ch_here', { n: p.name }) + (PART_WORDS[p.part] ? ' · ' + t(PART_WORDS[p.part]) : ''); f.title = w; f.setAttribute('aria-label', w); return f; }));
  }

  // ---------------------------------------------------------------- the frame, as in the other editors of SavOffice
  // the bar on top (logo, title, status, actions), the parts of the invitation on the left, the invitation in the middle with
  // its status bar, the panel of what is chosen on the right and its rail (at the bottom on phones)
  const title = h('sav-input.dtitle', { value: E.title || '', maxlength: 200, size: 'sm', placeholder: t('untitled'), 'aria-label': t('f_title'), spellcheck: 'false', readonly: ro || null });
  title.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') title.blur(); });
  title.addEventListener('input', () => { E.title = title.value; save({ title: title.value }); refreshHead(true); });
  const badge = h('span.ebadge');
  const guestsB = h('sav-button.gbtn', { icon: 'users', appearance: 'ghost', variant: 'neutral', size: 'md', label: t('tab_guests') });
  guestsB.addEventListener('click', () => show(mode === 'guests' ? 'edit' : 'guests'));
  const pubBtn = h('span.epub');
  const refreshHead = (fromTitle) => {
    if (!fromTitle && title.value !== (E.title || '')) title.value = E.title || '';
    put(badge, stateBadge(E));
    put(guestsB, h('span.lbl', t('tab_guests')), E.counts.heads ? h('span.tcount', String(E.counts.heads)) : null);
    guestsB.variant = mode === 'guests' ? 'primary' : 'neutral'; guestsB.appearance = mode === 'guests' ? 'soft' : 'ghost';
    put(pubBtn, E.status === 'draft' ? (ro ? null : primary(t('publish'), { icon: 'send', size: 'sm', onclick: publish })) : primary(t('share'), { icon: 'user-plus', size: 'sm', onclick: () => share() }));
    if (coB) put(coB, h('span.lbl', t('cohosts')), E.people ? h('span.tcount', String(E.people)) : null);
    drawOutline();
  };
  // the co-hosts (only the owner shares): the people who organise it, apart from the link of the guests
  const coB = E.role === 'owner' ? h('sav-button.cbtn', { icon: 'users-round', appearance: 'ghost', variant: 'neutral', size: 'md', label: t('cohosts'), title: t('cohosts_t') }) : null;
  const openCohosts = async () => { await flush(); (await import('./cohosts.js')).cohostsDialog(E, (n) => { E.people = n; refreshHead(); }); };
  coB?.addEventListener('click', openCohosts);
  // a co-host sees whose it is and what they can do
  const RW = { viewer: 'view', commenter: 'cm' }[E.role] || 'edit';
  const sharedNote = E.role !== 'owner' ? h('span.eshared', { title: t('ch_you_' + RW) }, icon(E.role === 'commenter' ? 'message-square' : 'users-round'), ' ', t('ch_by_' + RW, { n: E.owner || '' })) : null;
  const leaveIt = async () => {
    if (!(await confirm(t('ch_leave'), t('ch_leave_t'), t('ch_leave')))) return;
    await flush(); sync.stop(); gone = true;
    await api('inv.leave', { id: E.id }); drop(E.id); toast(t('ch_left'), 'success'); go('#/');
  };
  // the panel Answers is where who can answer is chosen: «More settings» of the window to share opens it
  const share = () => shareDialog(E, { settings: () => { show('edit'); setTab('answers', true); } });
  const setState = (v) => { E.status = v; save(null, true); refreshHead(); };
  async function publish() {
    if (!E.starts) { toast(t('err_date_required'), 'danger'); show('edit'); setTab('event', true); return; }
    setState('published');
    await flush();
    if (E.status === 'published') { toast(t('published'), 'success'); share(); }
  }
  const openPreview = () => { flush(); window.open(inviteHash(E.id), '_blank', 'noopener'); };
  const downloadInv = async () => { await flush(); (await import('./files.js')).saveSavinv(E.id, false); };
  const duplicate = async () => { await flush(); const x = await api('inv.duplicate', { id: E.id }); keep(x.event); go('#/e/' + x.event.id); };
  // ---------------------------------------------------------------- comments of the hosts (comments.js)
  // on a part of the invitation: one of the outline on the left (cover, title, when, where, parts, descr, style, answers,
  // bring), a moment, a question or a thing to bring ('parts:<id>', 'questions:<id>', 'items:<id>'), the guests; '' = the
  // whole invitation. «Here» is the part last chosen: in the outline, in the panel (a field, a card) or the guests. Only for
  // the hosts with an account (inv.get already refuses anyone else), in a panel on the right next to the panel of the part
  const CM_LIST = { parts: ['event', 'cm_moment', 'cm_moment_n', (x) => x.title], questions: ['answers', 'cm_question', 'cm_question_n', (x) => x.title], items: ['bring', 'cm_item', 'cm_item_n', (x) => x.label] };
  const CM_OUTLINE = { parts: 'parts', questions: 'answers', items: 'bring' }; // the part of the outline that holds each list
  let cmAt = '', cmOpenP = false, cmOpen = new Map();
  const clip = (v) => { const x = String(v || '').trim().split('\n')[0]; return x.length > 28 ? x.slice(0, 27) + '…' : x; };
  const cm = !S.user ? null : comments({
    id: E.id, role: () => (E.suspended ? 'viewer' : E.role),
    here: () => cmAt,
    label: (a) => {
      if (!a) return '';
      const [l, id] = a.split(':');
      if (id) {
        const x = CM_LIST[l] && listOf(E, l).find((y) => y.id === id);
        if (!x) return null;
        const v = clip(CM_LIST[l][3](x));
        return v ? t(CM_LIST[l][1], { x: v }) : t(CM_LIST[l][2]);
      }
      if (a === 'guests') return t('tab_guests');
      return PARTS().find((p) => p[0] === a)?.[2] ?? null;
    },
    // on phones the panel covers the invitation: there a thread opened only chooses its part (its name closes the panel first)
    go: (a) => (mobile() && cmOpenP ? cmPick(a) : cmGo(a)),
    onChange: (list) => { cmOpen = new Map(); for (const c of list) if (!c.parent && !c.resolved) cmOpen.set(c.a, (cmOpen.get(c.a) || 0) + 1); markCm(); },
  });
  const cpanel = h('aside.cpanel', { 'aria-label': t('comments') });
  // phones: the name of the part a thread is on closes the panel, then shows the part (cmGo)
  cpanel.addEventListener('click', (e) => { if (mobile() && e.target.closest?.('.cmw')) toggleComments(false); }, true);
  const cmCount = h('b.cmcount', { hidden: true }), cmB = cm ? iconBtn('message-square', t('comments'), () => toggleComments(), { size: 'md' }) : null;
  const cmBox = cm ? h('span.cmbw', cmB, cmCount) : null;
  // the guests: their mark next to the button of the guests
  const cmGuests = h('button.cmk.cmk-g', { type: 'button', hidden: true, onclick: (e) => { e.stopPropagation(); openCmOn('guests'); } });
  const guestsBox = h('span.cmbw', guestsB, cmGuests);
  /** Open threads on a part: its own, and for a part of the outline also those of its moments, questions or things to bring. */
  const cmN = (a, roll) => (cmOpen.get(a) || 0) + (roll ? [...cmOpen].filter(([k]) => k.startsWith(Object.keys(CM_OUTLINE).find((l) => CM_OUTLINE[l] === a) + ':')).reduce((n, [, v]) => n + v, 0) : 0);
  const cmLabel = (n) => t(n === 1 ? 'cm_open_1' : 'cm_open_n', { n });
  /** A small yellow mark with how many threads are open (null with none). */
  const cmMark = (a, n, fn) => (n ? h('button.cmk', { type: 'button', 'data-a': a, title: cmLabel(n), 'aria-label': cmLabel(n), onclick: (e) => { e.preventDefault(); e.stopPropagation(); fn(); } }, icon('message-square'), String(n)) : null);
  /** The marks: the count on the button of the title bar, the guests, the outline (drawn with it) and the cards of the panel. */
  function markCm() {
    const n = cm?.count() || 0;
    cmCount.hidden = !n; cmCount.textContent = String(n);
    cmB?.button?.setAttribute('icon', n ? 'message-square-text' : 'message-square');
    const g = cmOpen.get('guests') || 0;
    cmGuests.hidden = !g; put(cmGuests, icon('message-square'), String(g)); cmGuests.title = cmLabel(g); cmGuests.setAttribute('aria-label', cmLabel(g));
    drawOutline();
    markCards();
  }
  /** The marks on the moments, questions and things to bring of the panel (made again when the panel is drawn again). */
  let cmObs = null;
  function markCards() {
    cmObs?.disconnect();
    for (const c of panel.querySelectorAll('[data-cm*=":"]')) {
      const a = c.dataset.cm, n = cmOpen.get(a) || 0, old = c.querySelector(':scope > .cmk');
      if (old && old.textContent === String(n)) continue;
      old?.remove();
      const m = cmMark(a, n, () => openCmOn(a));
      if (m) c.append(m);
    }
    cmObs?.observe(panel, { childList: true, subtree: true });
  }
  if (cm) cmObs = new MutationObserver(() => requestAnimationFrame(markCards));
  /** Where a comment is: the part of the outline, the card in its panel, or the guests. */
  function cmGo(a) {
    cmAt = a;
    if (a === 'guests') { if (mode !== 'guests') show('guests'); return; }
    const [l, id] = a.split(':');
    if (id && CM_LIST[l]) {
      if (mode !== 'edit') show('edit');
      if (panelTab !== CM_LIST[l][0]) setTab(CM_LIST[l][0], true);
      focusK = CM_OUTLINE[l];
      drawOutline();
      requestAnimationFrame(() => { const c = panel.querySelector(`[data-cm="${a}"]`); if (c) { c.scrollIntoView({ block: 'center', behavior: 'smooth' }); c.classList.add('flash'); setTimeout(() => c.classList.remove('flash'), 1400); } });
      return;
    }
    const p = PARTS().find((x) => x[0] === a);
    if (p) goPart(p[0], p[4], p[5]);
  }
  /** The comments of a part, from one of its marks: the part shown, the panel open on its threads. */
  function openCmOn(a) {
    if (!cm) return;
    // a part of the outline with no thread of its own: the first of its moments, questions or things that has one
    const l = Object.keys(CM_OUTLINE).find((x) => CM_OUTLINE[x] === a);
    const to = !cmOpen.get(a) && l ? listOf(E, l).map((x) => l + ':' + x.id).find((k) => cmOpen.get(k)) || a : a;
    if (!mobile()) cmGo(to);
    cmAt = to;
    toggleComments(true);
  }
  /** The part chosen here (a field or a card of the panel, a part of the outline): new comments go on it. */
  function cmPick(a) { if (!cm || a === cmAt) return; cmAt = a; if (cmOpenP) cm.draw(); }
  /** The panel of the comments: open (on the part chosen) or closed. */
  const cmBack = backCloses(() => toggleComments(false));
  function toggleComments(v = !cmOpenP) {
    if (!cm) return;
    cmOpenP = v;
    cmBack(v && mobile());
    frame.classList.toggle('cm-open', v);
    cmB?.on?.(v);
    if (!v) return;
    // not much room: the outline makes way (it can be opened again)
    if (!mobile() && innerWidth <= 1360) toggleLeft(false);
    put(cpanel, h('div.phead', h('h2', t('comments')), iconBtn('x', t('close'), () => toggleComments(false))), h('div.pbody', h('p.muted.small.cmhint', icon('lock'), ' ', t('cm_hosts')), cm.el));
    cm.open(cm.here());
  }

  const moreList = () => [
    ['eye', t('preview'), openPreview],
    E.status !== 'draft' ? ['link', t('copy_link'), () => copyText(shareLink(E.id), t('link_copied'))] : null,
    '-',
    !ro && E.status === 'published' ? ['pencil', t('unpublish'), async () => { if (await confirm(t('unpublish'), t('unpublish_t'), t('unpublish'), false)) setState('draft'); }] : null,
    !ro && E.status === 'published' ? ['ban', t('cancel_event'), async () => { if (await confirm(t('cancel_event'), t('cancel_event_t'), t('cancel_event'))) setState('cancelled'); }] : null,
    !ro && E.status === 'cancelled' ? ['rotate-ccw', t('restore_event'), () => setState('published')] : null,
    ['copy-plus', t('duplicate'), duplicate],
    ['download', t('download_savinv'), downloadInv],
    ['printer', t('print_invite'), openPreview],
    E.role === 'owner' ? ['users-round', t('cohosts'), openCohosts] : null,
    cm ? ['message-square', t('comments'), () => toggleComments()] : null,
    // the trash is the owner's; a co-host takes it away from their own list
    '-', E.role === 'owner' ? ['trash', t('to_trash'), async () => { await flush(); sync.stop(); gone = true; await toTrash(E); go('#/'); }, { danger: true }] : ['log-out', t('ch_leave'), leaveIt, { danger: true }],
  ];
  // the title bar, as in SavForms and the other editors of SavOffice: the logo and the title on the left, ⋮ and the account on
  // the right (always); between them the buttons each person chooses, in their order (⋮ → Customise the bars, kept with the account)
  const T2 = { preview: iconBtn('eye', t('preview'), openPreview, { size: 'md' }), guests: guestsBox, share: pubBtn, comments: cmBox,
    download: iconBtn('download', t('download_savinv'), () => downloadInv(), { size: 'md' }), duplicate: iconBtn('copy-plus', t('duplicate'), () => duplicate().catch(fail), { size: 'md' }),
    print: iconBtn('printer', t('print_invite'), openPreview, { size: 'md' }) };
  // the guests are the other page of the invitation (the tabs of SavForms): always in the bar
  const TITLE_ITEMS = [['preview', 'eye', t('preview')], ['guests', 'users', t('tab_guests'), { lock: true }], ['comments', 'message-square', t('comments')], ['share', 'user-plus', t('share')], ['download', 'download', t('download_savinv')], ['duplicate', 'copy-plus', t('duplicate')], ['print', 'printer', t('print_invite')]];
  // (Comments is new: who had already chosen the bar finds it in ⋮ too)
  const TITLE_DEF = ['~', 'preview', 'guests', 'comments', 'share', 'download'];
  const BARS = window.SavOffice?.bars;
  // phones: no room for the buttons that are also in ⋮
  const barPick = () => { const l = BARS ? BARS.pick(prefs().bars?.title, TITLE_DEF, TITLE_ITEMS) : TITLE_DEF; return mobile() ? l.filter((k) => !['download', 'duplicate', 'print'].includes(k)) : l; };
  const fixedL = [h('a.ehome', { href: '#/', title: t('back_invites'), 'aria-label': t('back_invites'), onclick: async (e) => { e.preventDefault(); await flush(); go('#/'); } }, installed() ? icon('arrow-left') : h('img', { src: 'icons/favicon.svg', width: 30, height: 30, alt: '' })),
    h('div.etitle', title, h('div.emeta', badge, sharedNote, status))];
  const fixedR = [peopleBox, coB, dropBtn('ellipsis-vertical', t('more'), () => [...moreList(), ...(!mobile() && BARS ? ['-', ['settings-2', BARS.menuLabel(), () => barsDialog()]] : [])], { caret: false, placement: 'bottom-end' }), userMenu()];
  const top = h('header.etop');
  const layoutTitle = () => put(top, fixedL, (BARS ? BARS.layout(barPick()) : barPick()).map((k) => (k === '|' ? h('span.esep.so-sep') : k === '_' ? h('i.bgap') : k === '~' ? h('span.spacer') : T2[k])), fixedR);
  /** Customising the bars (⋮ → Customise the bars): the window shared by the apps of SavOffice. */
  function barsDialog() {
    BARS.dialog({ bars: [{ id: 'title', items: TITLE_ITEMS, def: TITLE_DEF, before: [[null, E.title || t('untitled')]], after: [['ellipsis-vertical', t('more')], ['layout-grid', 'SavOffice'], ['user', t('g_account')]] }], value: { title: barPick() },
      save: async (v) => { await setPrefs({ bars: { ...(prefs().bars || {}), ...v } }); layoutTitle(); } });
  }
  layoutTitle();
  // a right click (a long press) on the bar or on one of its buttons: «Customise bar», the window of the bars on that bar
  BARS?.attach?.({ title: top }, barsDialog);
  const left = h('aside.eleft'), center = h('section.ecenter'), panel = h('aside.epanel'), rail = h('sav-bottom-nav.rail', { label: t('panels') });
  // suspended by the administrators after a report: the host keeps it and reads why (DSA art. 17); nobody else opens it
  const susNote = E.suspended ? h('sav-alert.esus', { variant: 'danger', open: true }, icon('ban', { slot: 'icon' }), h('b', t('inv_suspended')), ' ', t('inv_suspended_own'), E.suspended.note ? h('div', h('small', t('inv_suspended_why', { w: E.suspended.note }))) : null) : null;
  const frame = h('div.editor' + (mobile() ? '' : '.left-open'), susNote ? h('div', top, susNote) : top, h('div.emain', left, center, panel, cm ? cpanel : null, rail));
  put(root, frame);

  // ---------------------------------------------------------------- the invitation in the middle, and its status bar
  const prevPage = h('div.ipage.eprevpage');
  const desk = h('div.edesk', prevPage);
  let device = localStorage.getItem('savinvites-device') || 'computer';
  const deviceSeg = segmented(t('preview_on'), device, [['computer', 'monitor', t('on_computer')], ['phone', 'smartphone', t('on_phone')]].map(([k, ic, l]) => [k, ic, l]), (v) => { device = v; try { localStorage.setItem('savinvites-device', v); } catch { /* private */ } desk.classList.toggle('phone', v === 'phone'); }, { size: 'sm', class: 'devseg', icons: true });
  desk.classList.toggle('phone', !mobile() && device === 'phone'); // on a phone the invitation is already as on a phone
  const leftB = iconBtn('panel-left', t('parts_panel'), () => toggleLeft(), { place: 'top' });
  const bottom = h('div.ebottom', leftB, h('small.muted.ebnote', t('preview_t')), h('span.spacer'), mobile() ? null : deviceSeg,
    btn(h('span.lbl', t('play_anim')), { size: 'sm', appearance: 'ghost', icon: 'sparkles', label: t('play_anim'), onclick: () => celebrate(E.theme.anim, E.theme.color, animOpts(E.theme, { into: prevPage })) }));
  let pv = 0;
  function paintPreview() {
    cancelAnimationFrame(pv);
    pv = requestAnimationFrame(() => { applyLook(prevPage, E.theme); put(prevPage, h('div.iwrap', renderInvite({ ...E, state: E.status === 'draft' ? 'open' : E.state }, { preview: true }))); drawOutline(); });
  }
  function toggleLeft(v) { frame.classList.toggle('left-open', v ?? !frame.classList.contains('left-open')); leftB.on(frame.classList.contains('left-open')); }

  // ---------------------------------------------------------------- the parts of the invitation, on the left
  // each one: where it is on the invitation, the panel (and the field) where it changes, and what it says now
  const PARTS = () => [
    ['cover', E.theme.cover ? 'image' : kindIcon(E.theme.kind), t('o_cover'), E.theme.cover ? t('o_cover_pic') : t('k_' + E.theme.kind), 'look', '.icover, .ideco'],
    ['title', 'type', t('o_title'), E.title || t('untitled'), 'event', '.ititle'],
    ['when', 'calendar-heart', t('o_when'), E.starts ? moment(E.starts, E.tz) : t('date_tbd'), 'event', '.iwhen'],
    ['where', 'map-pin', t('o_where'), E.place || E.address || t('o_none'), 'event', '.iwhere'],
    ['parts', 'list-ordered', t('parts'), E.parts.length ? t(E.parts.length === 1 ? 'o_1_parts' : 'o_n_parts', { n: E.parts.length }) : t('o_none'), 'event', '.iparts'],
    ['descr', 'align-left', t('o_descr'), (E.descr || '').trim().split('\n')[0].slice(0, 60) || t('o_none'), 'event', '.idescr'],
    ['style', 'palette', t('o_style'), [t('font_' + E.theme.font), t('pat_' + E.theme.pattern)].join(' · '), 'look', null],
    ['answers', 'user-check', t('p_answers'), t(E.settings.questions.length === 1 ? 'o_1_questions' : 'o_n_questions', { n: E.settings.questions.length }), 'answers', null],
    ['bring', 'gift', t('p_bring'), E.settings.bring ? t(items.length === 1 ? 'o_1_items' : 'o_n_items', { n: items.length }) : t('o_off'), 'bring', null],
  ];
  function drawOutline() {
    // each part with the mark of its open comments (those of its moments, questions or things to bring too)
    put(left, h('div.lhead', h('h2', t('parts_panel')), iconBtn('panel-left-close', t('close'), () => toggleLeft(false))),
      h('nav.outl', { 'aria-label': t('parts_panel') }, PARTS().map(([k, ic, label, sub, tabK, sel]) => h('div.owrap', h('button.oitem' + (focusK === k ? '.on' : ''), { type: 'button', onclick: () => goPart(k, tabK, sel) },
        h('span.oic', icon(ic)), h('span.otx', h('b', label), h('small', sub))), cm ? cmMark(k, cmN(k, true), () => openCmOn(k)) : null))));
  }
  let focusK = '';
  function goPart(k, tabK, sel) {
    focusK = k;
    cmPick(k);
    // the title is written in the title bar: there, with what it says selected
    if (k === 'title') { if (mode !== 'edit') show('edit'); drawOutline(); title.focus(); title.select?.(); const p = prevPage.querySelector(sel); if (p) { p.scrollIntoView({ block: 'center', behavior: 'smooth' }); p.classList.add('iflash'); setTimeout(() => p.classList.remove('iflash'), 1400); } if (mobile()) toggleLeft(false); return; }
    if (mode !== 'edit') show('edit');
    setTab(tabK, true);
    drawOutline();
    // the field in the panel, and the piece of the invitation, for a moment
    requestAnimationFrame(() => {
      const f = panel.querySelector(`[data-k="${k}"]`);
      if (f) { f.scrollIntoView({ block: 'start', behavior: 'smooth' }); f.classList.add('flash'); setTimeout(() => f.classList.remove('flash'), 1400); }
      const p = sel && prevPage.querySelector(sel);
      if (p) { p.scrollIntoView({ block: 'center', behavior: 'smooth' }); p.classList.add('iflash'); setTimeout(() => p.classList.remove('iflash'), 1400); }
      if (mobile()) toggleLeft(false);
    });
  }

  // ---------------------------------------------------------------- pieces of the panels
  const row = (label, help, control) => h('div.orow', h('div.orow-t', h('b', label), help ? h('small', help) : null), h('div.orow-c', control));
  const group = (title, ...rows) => h('div.osec', title ? h('h3', title) : null, h('sav-card.ocard', { appearance: 'outlined' }, h('div.orows', rows.filter(Boolean))));
  const sw = (on, label, help, onchange) => { const s = h('sav-switch', { checked: on || null, 'aria-label': label }); s.addEventListener('change', () => onchange(s.checked)); return row(label, help, s); };
  const setSw = (k, label, help, o = {}) => sw(E.settings[k], label, help, (v) => { E.settings[k] = v; saveSettings(); o.then?.(v); });
  // o.get: where the value is, so that a change of a co-host shows in the field even while it is being written
  const text = (label, value, onchange, o = {}) => { const n = h(o.multi ? 'sav-textarea' : 'sav-input', { label, value: value || '', maxlength: o.max || 200, rows: o.multi ? o.rows || 4 : null, resize: o.multi ? 'auto' : null, placeholder: o.ph || null, help: o.help || null, size: o.size || null }); n._get = o.get || null; n.addEventListener('keydown', (e) => e.stopPropagation()); n.addEventListener('input', () => onchange(n.value)); return n; };
  const datePick = (label, iso, onchange, o = {}) => {
    const i = h('sav-date-picker', { 'sheet-on-mobile': true, mode: 'datetime', 'time-zone': E.tz || LOCAL_TZ, value: toLocalInput(iso, E.tz), placeholder: t('not_set'), size: 'sm', label: o.bare ? null : label, 'aria-label': label });
    i.addEventListener('change', () => onchange(fromLocalInput(i.value, E.tz)));
    return o.clear ? h('div.prow.end', i, iso ? iconBtn('x', t('remove'), () => { onchange(null); o.redraw?.(); }) : null) : i;
  };

  // ---------------------------------------------------------------- Event: what, when, where
  function eventTab() {
    const box = h('div.stack');
    const draw = () => put(box,
      h('div', { 'data-cm': 'title' }, text(t('f_hosts'), E.hosts, (v) => { E.hosts = v; save({ hosts: v }); }, { max: 200, ph: t('f_hosts_ph'), help: t('f_hosts_t'), get: () => E.hosts })),
      h('div.grid2', { 'data-k': 'when' }, datePick(t('f_starts'), E.starts, (v) => { E.starts = v; save({ starts: v }); }), datePick(t('f_ends'), E.ends, (v) => { E.ends = v; save({ ends: v }); }, { clear: true, redraw: draw })),
      select(t('timezone'), ZONES.map((z) => [z, z.replace(/_/g, ' ')]), E.tz || LOCAL_TZ, (v) => { E.tz = v; save({ tz: v }); draw(); }, { searchable: true }),
      h('sav-divider'),
      h('div.stack', { 'data-k': 'where' }, text(t('f_place'), E.place, (v) => { E.place = v; save({ place: v }); }, { max: 200, ph: t('f_place_ph'), get: () => E.place }),
      text(t('f_address'), E.address, (v) => { E.address = v; save({ address: v }); }, { max: 400, ph: t('f_address_ph'), get: () => E.address }),
      h('div.prow.wrap', btn(t('find_map'), { icon: 'map-pin', size: 'sm', onclick: () => findPlace(draw) }),
        E.lat != null ? h('sav-badge', { variant: 'success', appearance: 'soft', pill: true }, icon('check'), ' ', t('on_map')) : h('small.muted', t('on_map_t')),
        E.lat != null ? btn(t('remove'), { size: 'sm', appearance: 'ghost', onclick: () => { E.lat = E.lng = null; save({ lat: null, lng: null }); draw(); } }) : null)),
      h('sav-divider'),
      h('div', { 'data-k': 'descr' }, text(t('f_descr'), E.descr, (v) => { E.descr = v; save({ descr: v }); }, { multi: true, max: 5000, rows: 5, ph: t('f_descr_ph'), get: () => E.descr })),
      h('div.osec', { 'data-k': 'parts' }, h('h3', t('parts')), h('p.muted.small', t('parts_t')), partsBox()));
    draw();
    return box;
  }
  function partsBox() {
    const box = h('div.stack');
    const draw = () => put(box, E.parts.map((p, i) => h('div.epart', { 'data-cm': 'parts:' + p.id }, h('div.grow.stack', h('div.grid2', text(t('part_title'), p.title, (v) => { p.title = v; save({ parts: E.parts }); }, { max: 120, ph: t('part_title_ph'), size: 'sm', get: () => p.title }),
      datePick(t('part_time'), p.time, (v) => { p.time = v; save({ parts: E.parts }); })), text(t('part_place'), p.place, (v) => { p.place = v; save({ parts: E.parts }); }, { max: 200, size: 'sm', ph: t('part_place_ph'), get: () => p.place })),
    iconBtn('trash', t('remove'), () => { const k = E.parts.indexOf(p); if (k >= 0) E.parts.splice(k, 1); save({ parts: E.parts }); draw(); }))),
    E.parts.length < 8 ? btn(t('add_part'), { icon: 'plus', size: 'sm', appearance: 'outline', onclick: () => { E.parts.push({ id: uid(), title: '', time: E.starts || null, place: '' }); save({ parts: E.parts }); draw(); } }) : null);
    draw();
    return box;
  }
  function findPlace(after) {
    const qIn = h('sav-input', { label: t('find_map_q'), value: [E.place, E.address].filter(Boolean).join(', '), autofocus: true });
    const list = h('div.places');
    const run = async () => {
      put(list, h('sav-spinner'));
      try {
        const res = await api('inv.geocode', undefined, { q: qIn.value });
        put(list, res.places.length ? h('div.stack', res.places.map((p) => btn(h('span.ptxt', h('b', p.name), h('small', p.address)), { appearance: 'outline', class: 'placebtn', onclick: () => {
          E.lat = p.lat; E.lng = p.lng;
          if (!E.address) E.address = p.address;
          if (!E.place) E.place = p.name;
          save({ lat: p.lat, lng: p.lng, address: E.address, place: E.place }, true); d.hide(); after();
        } }))) : h('p.muted', t('find_none')));
      } catch (e) { put(list, h('p.qerr', h('span', t(e.code === 'rate_limited' ? 'err_rate_limited' : 'err_server')))); }
    };
    qIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
    const d = dialog({ title: t('find_map'), width: '34rem', body: h('div.form', h('p.muted.small', t('find_map_t')), h('div.prow.end', qIn, btn(t('search'), { icon: 'search', onclick: run })), list), actions: [{ label: t('close') }] });
    if (qIn.value.trim().length >= 3) run();
  }

  // ---------------------------------------------------------------- Look
  function lookTab() {
    const box = h('div.stack', { 'data-cm': 'style' });
    const th = E.theme;
    const draw = () => {
      // the occasion: one choice among many, in their groups and with a search (a sav-select, as the other panels of SavOffice)
      const kinds = h('sav-select', { 'sheet-on-mobile': true, searchable: true, size: 'sm', value: th.kind, 'aria-label': t('occasion') },
        GROUPS.map(([g, ks]) => h('optgroup', { label: t('kg_' + g) }, ks.map((k) => h('option', { value: k, 'data-icon': KINDS.find((x) => x[0] === k)[1], 'data-description': t('k_' + k + '_t') }, t('k_' + k))))));
      kinds.addEventListener('change', () => { const k = kinds.value; if (!k || k === th.kind || !KINDS.some((x) => x[0] === k)) return; Object.assign(th, lookOf(k)); saveTheme(); draw(); });
      const cover = th.cover ? h('div.ecover', h('img', { src: th.cover, alt: '', style: `object-position:50% ${th.coverY}%` })) : null;
      const coverY = th.cover ? h('sav-range', { label: t('cover_pos'), value: th.coverY, min: 0, max: 100, step: 1, oninput: (e) => { th.coverY = +e.currentTarget.value; cover.firstChild.style.objectPosition = `50% ${th.coverY}%`; saveTheme(); } }) : null;
      const pal = h('div.pals', PALETTES.map(([c, b, ink]) => h('button.pal' + (th.color === c && th.bg === b ? '.on' : ''), { type: 'button', title: t('palette'), style: `--c:${c};--b:${b};--k:${ink}`, onclick: () => { Object.assign(th, { color: c, bg: b, ink }); saveTheme(); draw(); } }, h('i'))));
      // a ready style: everything of the look but the occasion and the picture
      const cur = styleOf(th);
      const styles = h('div.stys', STYLES.map(([id, l]) => h('button.sty' + (cur === id ? '.on' : ''), { type: 'button', 'aria-pressed': String(cur === id), onclick: () => { Object.assign(th, l); saveTheme(); draw(); celebrate(l.anim, l.color, animOpts(th, { into: prevPage })); } },
        h('span.sty-pic.fr-' + l.frame, { style: `--b:${l.bg};--k:${l.ink};--c:${l.color};--f:${FONT_STACK[l.font]};--p:${patternCss(l.pattern, l.color)}` }, h('b', 'Aa'), h('i')), h('span', t('sty_' + id)))));
      const fonts = h('div.fonts', FONTS.map((f) => h('button.fnt.f-' + f + (th.font === f ? '.on' : ''), { type: 'button', 'aria-pressed': String(th.font === f), style: `--f:${FONT_STACK[f]}`, onclick: () => { th.font = f; saveTheme(); draw(); } },
        h('b', 'Aa'), h('small', t('font_' + f)))));
      const pats = h('div.pats', PATTERNS.map((pt) => h('button.pat' + (th.pattern === pt ? '.on' : ''), { type: 'button', 'aria-pressed': String(th.pattern === pt), onclick: () => { th.pattern = pt; saveTheme(); draw(); } },
        h('span', { style: `--b:${th.bg};--p:${patternCss(pt, th.color)}` }), t('pat_' + pt))));
      const color = (k, label) => h('div.cf', h('span.flabel', label), colorPop(label, th[k], (v) => { th[k] = v; saveTheme(); }, { list: [...new Set(PALETTES.map((p) => p[k === 'color' ? 0 : k === 'bg' ? 1 : 2]))] }));
      put(box,
        group(t('occasion'), h('div.orow.lookrow', kinds, h('small.muted', t('occasion_t')))),
        group(t('styles'), h('div.orow.lookrow', h('small.muted', t('styles_t')), styles)),
        h('div', { 'data-k': 'cover' }, group(t('cover'), cover, coverY, row(t('cover'), t('cover_t'), h('div.prow', btn(t(th.cover ? 'replace_image' : 'choose_image'), { icon: 'image-plus', size: 'sm', onclick: () => mediaDialog({ image: { onFiles: async ([f]) => { th.cover = await shrinkImage(f); saveTheme(); draw(); } } }) }),
          th.cover ? btn(t('remove'), { size: 'sm', appearance: 'ghost', onclick: () => { th.cover = ''; saveTheme(); draw(); } }) : null)))),
        group(t('colours'), h('div.orow', pal), h('div.orow.grid3', color('color', t('c_accent')), color('bg', t('c_back')), color('ink', t('c_ink')))),
        h('div', { 'data-k': 'style' }, group(t('style'),
          h('div.orow.lookrow', h('span.flabel', t('font')), fonts),
          h('div.orow.lookrow', h('span.flabel', t('pattern')), pats),
          row(t('frame'), null, select(null, FRAMES.map((f) => [f, t('frame_' + f)]), th.frame || 'none', (v) => { th.frame = v; saveTheme(); }, { 'aria-label': t('frame') })),
          row(t('anim'), t('anim_t'), h('div.prow', select(null, ANIMS.map((a) => [a, t('anim_' + a)]), th.anim, (v) => { const was = th.anim; th.anim = v; saveTheme(); if ((was === 'none') !== (v === 'none')) draw(); celebrate(v, th.color, animOpts(th, { into: prevPage })); }, { 'aria-label': t('anim') }),
            iconBtn('sparkles', t('play_anim'), () => celebrate(th.anim, th.color, animOpts(th, { into: prevPage }))))),
          // how the celebration plays: when, how long, how many (not shown with no celebration)
          th.anim && th.anim !== 'none' ? row(t('anim_when'), t('anim_when_t'), select(null, ANIM_WHEN.map((v) => [v, t('aw_' + v)]), th.animWhen || 'both', (v) => { th.animWhen = v; saveTheme(); }, { 'aria-label': t('anim_when') })) : null,
          th.anim && th.anim !== 'none' ? row(t('anim_len'), null, segmented(t('anim_len'), th.animLen || 'normal', ANIM_LEN.map((v) => [v, '=' + t('al_' + v), t('al_' + v)]), (v) => { th.animLen = v; saveTheme(); celebrate(th.anim, th.color, animOpts(th, { into: prevPage })); })) : null,
          th.anim && th.anim !== 'none' ? row(t('anim_amount'), null, segmented(t('anim_amount'), th.animAmount || 'normal', ANIM_AMOUNT.map((v) => [v, '=' + t('aa_' + v), t('aa_' + v)]), (v) => { th.animAmount = v; saveTheme(); celebrate(th.anim, th.color, animOpts(th, { into: prevPage })); })) : null)));
    };
    draw();
    return box;
  }

  // ---------------------------------------------------------------- Answers: who, how many, until when, questions
  function answersTab() {
    const st = E.settings, box = h('div.stack', { 'data-cm': 'answers' });
    const draw = () => {
      const cap = num(null, st.capacity || '', (v) => { st.capacity = Math.max(0, Math.round(+v || 0)); saveSettings(); draw(); }, { min: 0, max: 5000, empty: true, placeholder: t('no_limit'), 'aria-label': t('capacity') });
      const inCal = h('sav-switch', { checked: E.inCalendar || null, 'aria-label': t('in_calendar') });
      inCal.addEventListener('change', () => { E.inCalendar = inCal.checked; save({ inCalendar: inCal.checked }, true); });
      put(box,
        group(t('g_who'),
          setSw('maybe', t('s_maybe'), t('s_maybe_t')),
          row(t('s_adults'), t('s_adults_t'), num(null, st.adults, (v) => { st.adults = Math.round(v); saveSettings(); }, { min: 0, max: 10, 'aria-label': t('s_adults') })),
          row(t('s_kids'), t('s_kids_t'), num(null, st.kids, (v) => { st.kids = Math.round(v); saveSettings(); }, { min: 0, max: 10, 'aria-label': t('s_kids') })),
          row(t('capacity'), t('capacity_t'), cap),
          st.capacity ? setSw('waitlist', t('s_waitlist'), t('s_waitlist_t')) : null,
          row(t('s_rsvp_by'), t('s_rsvp_by_t'), datePick(t('s_rsvp_by'), st.rsvpBy, (v) => { st.rsvpBy = v; saveSettings(true); }, { clear: true, bare: true, redraw: draw })),
          row(t('s_email'), t('s_email_t'), select(null, [['optional', t('email_optional')], ['required', t('email_required')], ['none', t('email_none')]], st.askEmail, (v) => { st.askEmail = v; saveSettings(); }, { 'aria-label': t('s_email') })),
          setSw('note', t('s_note'), t('s_note_t'))),
        group(t('g_page'),
          row(t('s_list'), t('s_list_t'), select(null, [['counts', t('list_counts')], ['all', t('list_all')], ['none', t('list_none')]], st.guestList, (v) => { st.guestList = v; saveSettings(); }, { 'aria-label': t('s_list') })),
          setSw('board', t('s_board'), t('s_board_t')),
          setSw('countdown', t('s_countdown'), null),
          setSw('weather', t('s_weather'), t('s_weather_t'))),
        group(t('g_notify'),
          setSw('notify', t('s_notify'), S.config.mailReady === false ? t('mail_off') : t('s_notify_t', { e: S.user.email })),
          // the link to SavCalendar under the text, the switch alone on the right: in the narrow panel both fit
          h('div.orow', h('div.orow-t', h('b', t('in_calendar')), h('small', t('in_calendar_t')), E.starts ? h('a.olink', { href: S.calendarUrl + '#/day/' + toLocalInput(E.starts, E.tz).slice(0, 10), target: '_blank', rel: 'noopener' }, icon('external-link'), ' ', t('see_in_calendar')) : null), h('div.orow-c', inCal))),
        h('div.osec', h('h3', t('questions')), h('p.muted.small', t('questions_t')), questionsBox()));
    };
    draw();
    return box;
  }
  function questionsBox() {
    const qs = E.settings.questions, box = h('div.stack');
    const draw = () => put(box, qs.map((q, i) => {
      const opts = q.t === 'single' || q.t === 'multi' ? h('div.qopts', (q.opts || []).map((o, j) => h('div.prow', icon(q.t === 'single' ? 'circle' : 'square'),
        h('div.grow', text(null, o.label, (v) => { o.label = v; saveSettings(); }, { max: 200, size: 'sm', ph: t('option_n', { n: j + 1 }), get: () => o.label })),
        iconBtn('x', t('remove'), () => { const k = q.opts.indexOf(o); if (k >= 0) q.opts.splice(k, 1); saveSettings(); draw(); }))),
      btn(t('add_option'), { icon: 'plus', size: 'sm', appearance: 'ghost', onclick: () => { q.opts.push({ id: uid(), label: '' }); saveSettings(); draw(); } })) : null;
      return h('sav-card.qcard', { appearance: 'outlined', 'data-cm': 'questions:' + q.id }, h('div.stack',
        h('div.prow', h('div.grow', text(null, q.title, (v) => { q.title = v; saveSettings(); }, { max: 300, ph: t('q_title_ph'), size: 'sm', get: () => q.title })),
          select(null, [['short', t('qt_short')], ['long', t('qt_long')], ['single', t('qt_single')], ['multi', t('qt_multi')]], q.t, (v) => { q.t = v; if ((v === 'single' || v === 'multi') && !q.opts?.length) q.opts = [{ id: uid(), label: '' }, { id: uid(), label: '' }]; saveSettings(); draw(); }, { 'aria-label': t('q_type') })),
        opts,
        h('div.prow.wrap.qfoot', select(null, [['yes', t('q_who_yes')], ['all', t('q_who_all')]], q.who, (v) => { q.who = v; saveSettings(); }, { 'aria-label': t('q_who'), class: 'qwho' }),
          (() => { const s = h('sav-switch', { checked: q.req || null, size: 'sm' }, t('required')); s.addEventListener('change', () => { q.req = s.checked; saveSettings(); }); return s; })(), h('div.spacer'),
          i > 0 ? iconBtn('arrow-up', t('move_up'), () => { const k = qs.indexOf(q); if (k > 0) { qs.splice(k - 1, 0, qs.splice(k, 1)[0]); sync.moved('questions', q.id); } draw(); }) : null,
          i < qs.length - 1 ? iconBtn('arrow-down', t('move_down'), () => { const k = qs.indexOf(q); if (k >= 0 && k < qs.length - 1) { qs.splice(k + 1, 0, qs.splice(k, 1)[0]); sync.moved('questions', q.id); } draw(); }) : null,
          iconBtn('trash', t('remove'), () => { const k = qs.indexOf(q); if (k >= 0) qs.splice(k, 1); saveSettings(); draw(); }))));
    }), qs.length < 20 ? btn(t('add_question'), { icon: 'plus', size: 'sm', appearance: 'outline', onclick: () => { qs.push({ id: uid(), t: 'short', title: '', req: false, who: 'yes' }); saveSettings(); draw(); } }) : null);
    draw();
    return box;
  }

  // ---------------------------------------------------------------- Things to bring (or gifts)
  function bringTab() {
    const st = E.settings, box = h('div.stack', { 'data-cm': 'bring' });
    const draw = () => put(box,
      group(null, setSw('bring', t('s_bring'), t('s_bring_t'), { then: () => draw() }),
        st.bring ? row(t('s_bring_title'), null, text(null, st.bringTitle, (v) => { st.bringTitle = v; saveSettings(); }, { max: 80, ph: t('bring_title'), size: 'sm', get: () => st.bringTitle })) : null,
        st.bring ? setSw('bringHide', t('s_bring_hide'), t('s_bring_hide_t')) : null),
      st.bring ? h('div.osec', h('h3', t('items')), h('div.stack', items.map((it, i) => h('div.eitem', { 'data-cm': 'items:' + it.id }, h('div.grow.stack', h('div.prow', h('div.grow', text(null, it.label, (v) => { it.label = v; saveItems(); }, { max: 200, ph: t('item_ph'), size: 'sm', get: () => it.label })),
          num(null, it.qty, (v) => { it.qty = Math.max(1, Math.round(v)); saveItems(); }, { min: 1, max: 999, 'aria-label': t('item_qty'), style: 'max-width:7.5rem' })),
        text(null, it.link, (v) => { it.link = v; saveItems(); }, { max: 500, ph: t('item_link_ph'), size: 'sm', get: () => it.link })),
        // what can be done to a thing of the list: one ⋮, not a row of bare icons
        dropBtn('ellipsis-vertical', t('more'), () => { const k = items.indexOf(it); return [k > 0 ? ['arrow-up', t('move_up'), () => { const x = items.indexOf(it); if (x > 0) { items.splice(x - 1, 0, items.splice(x, 1)[0]); sync.moved('items', it.id); } draw(); }] : null,
          k >= 0 && k < items.length - 1 ? ['arrow-down', t('move_down'), () => { const x = items.indexOf(it); if (x >= 0 && x < items.length - 1) { items.splice(x + 1, 0, items.splice(x, 1)[0]); sync.moved('items', it.id); } draw(); }] : null,
          k > 0 || k < items.length - 1 ? '-' : null, ['trash', t('remove'), () => { const x = items.indexOf(it); if (x >= 0) items.splice(x, 1); saveItems(); draw(); }, { danger: true }]]; }, { caret: false, placement: 'bottom-end' }))),
      items.length < 100 ? btn(t('add_item'), { icon: 'plus', size: 'sm', appearance: 'outline', onclick: () => { items.push({ id: itemCode(), label: '', qty: 1, link: '' }); draw(); } }) : null)) : null);
    draw();
    return box;
  }

  // ---------------------------------------------------------------- the panels (rail) and the guests
  let leaveGuests = null, panelTab = mobile() ? '' : 'event', mode = 'edit';
  const TABS = [['event', 'calendar-heart', 'p_event', eventTab], ['look', 'palette', 'p_look', lookTab], ['answers', 'user-check', 'p_answers', answersTab], ['bring', 'gift', 'p_bring', bringTab]];
  function drawRail() {
    queueMicrotask(() => window.SavOffice?.railMore?.(rail));
    put(rail, TABS.map(([k, ic, l]) => h('sav-bottom-nav-item', { label: t(k === 'bring' ? 'p_bring_rail' : l), title: t(l), icon: ic, value: k, badge: k === 'answers' && E.settings.questions.length ? E.settings.questions.length : null, current: mode === 'edit' && panelTab === k })));
  }
  rail.addEventListener('sav-select', (e) => { e.stopPropagation(); if (mobile() && cmOpenP) toggleComments(false); /* phones: the panel of the comments covered it */ if (mode !== 'edit') { show('edit'); setTab(e.detail.value, true); } else setTab(e.detail.value); });
  function setTab(name, force) { panelTab = force ? name : panelTab === name ? '' : name; drawSide(); }
  const panelBack = backCloses(() => { panelTab = ''; drawSide(); });
  function drawSide() {
    frame.classList.toggle('has-panel', mode === 'edit' && !!panelTab);
    panelBack(mode === 'edit' && !!panelTab && mobile());
    drawRail();
    sync.at(mode === 'guests' ? 'guests' : panelTab);
    stale = false;
    if (mode !== 'edit' || !panelTab) return put(panel);
    const [, , l, make] = TABS.find((x) => x[0] === panelTab);
    put(panel, h('div.phead', h('h2', t(l)), iconBtn('x', t('close'), () => setTab(panelTab))),
      h('div.pbody', ro ? [h('sav-alert.ronote', { variant: 'neutral', appearance: 'soft', open: true }, icon(E.role === 'commenter' ? 'message-square' : 'eye', { slot: 'icon' }), t(E.role === 'commenter' ? 'ch_ro_note_cm' : 'ch_ro_note', { n: E.owner || '' })), h('div.roform', { inert: true }, make())] : make()));
    return undefined;
  }
  // the part chosen in the panel (a field, a card) is where a new comment goes; for who only looks the form is inert (no
  // clicks inside it), so what is under the pointer is found by its place, the marks on the cards too
  const under = (sel, e) => [...panel.querySelectorAll(sel)].findLast((n) => { const r = n.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
  const partOf = (n) => n && (n.dataset.cm || n.dataset.k);
  panel.addEventListener('focusin', (e) => cmPick(partOf(e.target.closest?.('[data-cm], [data-k]')) || cmAt));
  panel.addEventListener('click', (e) => {
    if (!cm) return;
    const mk = ro ? under('.cmk', e) : null;
    if (mk) { openCmOn(mk.dataset.a); return; }
    const a = partOf(e.target.closest?.('[data-cm], [data-k]') || (ro ? under('[data-cm], [data-k]', e) : null));
    if (a) cmPick(a);
  });
  // a field left: what the others changed meanwhile is drawn now
  panel.addEventListener('focusout', () => setTimeout(() => { if (stale && !gone && !panel.matches(':focus-within')) { stale = false; redrawPanel(); } }, 60));
  let guestActions = null; // what the page of the guests tells the search of actions, while it is on screen
  async function show(v) {
    leaveGuests?.(); leaveGuests = guestActions = null;
    mode = v;
    // the guests are a part of their own for the comments
    if (v === 'guests') cmPick('guests'); else if (cmAt === 'guests') cmPick(focusK || '');
    history.replaceState(null, '', (v === 'guests' ? '#/g/' : '#/e/') + E.id);
    frame.classList.toggle('guests-on', v === 'guests');
    refreshHead();
    drawSide();
    if (v === 'guests') {
      await flush();
      const { guestsView } = await import('./guests.js');
      if (gone) return;
      const gbox = h('div.eguests');
      put(center, gbox);
      leaveGuests = await guestsView(gbox, E, { role: E.role, refreshHead, shareDialog: () => share(), back: () => show('edit'), actions: (f) => { guestActions = f; }, panel: (k) => { show('edit'); setTab(k, true); } });
      document.title = t('tab_guests') + ' – ' + (E.title || t('untitled'));
      return;
    }
    put(center, desk, bottom);
    paintPreview();
    document.title = (E.title || t('untitled')) + ' – SavInvites';
  }
  commands([t('guests'), () => guestActions?.() || []], [t('tab_edit'), [ro && E.status === 'draft' ? null : [E.status === 'draft' ? 'send' : 'user-plus', t(E.status === 'draft' ? 'publish' : 'share'), () => (E.status === 'draft' ? publish() : share())], ['eye', t('preview'), openPreview], ['users', t('tab_guests'), () => show('guests')],
    coB ? ['users-round', t('cohosts'), openCohosts] : null,
    cm ? ['message-square', t('comments'), () => toggleComments()] : null,
    ...TABS.map(([k, ic, l]) => [ic, t(l), () => { show('edit'); setTab(k, true); }]), ['panel-left', t('parts_panel'), () => toggleLeft()]]],
    // what ⋮ does, as in SavForms
    [t('more'), [['save', t('save'), saveNow, 'Mod+S'], ...moreList().filter((x) => Array.isArray(x) && !['eye', 'users-round', 'message-square'].includes(x[0])).map(([ic, l, fn]) => [ic, l, fn]), BARS && !mobile() ? ['settings-2', BARS.menuLabel(), () => barsDialog()] : null, ['arrow-left', t('back_invites'), '#/']].filter(Boolean)]);
  toggleLeft(frame.classList.contains('left-open'));
  await show(tab === 'guests' ? 'guests' : 'edit');
  // the comments: who can only comment finds them open (and who only reads, when there are some); not on phones, where
  // the panel covers the invitation
  if (cm) {
    markCards();
    cm.load().then(() => {
      if (gone) return;
      if (cmLink !== null) {
        // from the email: the address goes back to the invitation's own, so that reloading does not open them again
        history.replaceState(null, '', '#/e/' + E.id);
        if (cmLink) openCmOn(cmLink); else { cmAt = ''; toggleComments(true); }
        return;
      }
      if (ro && !E.suspended && !mobile() && (E.role === 'commenter' || cm.count())) toggleComments(true);
    }).catch(() => {});
  }
  // a test hook for the browser checks
  window.__savinv = { E, get cmAt() { return cmAt; }, cm, toggleComments, openCmOn, cmGo, ro };
  return () => { cmObs?.disconnect(); const was = gone; gone = true; leaveGuests?.(); if (!was) flush().finally(() => sync.stop()); else sync.stop(); removeEventListener('beforeunload', onUnload); removeEventListener('keydown', onSaveKey); };
}

export { kindIcon };
