/**
 * An expense being written or read: what kind (an expense, a payback, money received), how much and in which currency
 * (with the rate of the European Central Bank), who paid (one or more people) and for whom (equal, shares, percent,
 * exact amounts or a table of thousandths). The parts are shown as they will be saved; the server checks them again.
 *
 * Two people on the same expense: the editor says who else has it open and when it changed meanwhile; a save goes with
 * the version it was made on, and a change made in between is put together with mine or shown side by side (clash.js).
 * Below it, its comments (comments.js), for whoever may only look too.
 */
import { btn, confirm, dialog, face, fail, h, icon, put, select, segmented, toast } from './ui.js';
import { getLang, t, when } from './i18n.js';
import { S, api, canWrite, groupCall, meId, memberName, photoUrl, src, uploadPhoto } from './store.js';
import { CATS, catName, curOptions, dec, isSum, money, parseAmount, previewSplit, toInput } from './money.js';
import { longDay, todayKey } from './time.js';
import { cmBlocked, expenseName, redraw, reload } from './group.js';
import { comments } from './comments.js';
import { diff, liveNote, merge, reviewNote, sameAs, saveChecked } from './clash.js';

/**
 * The fields of an expense that change together (what was paid, by whom and for whom is one) and how they compare: the
 * parts of an equal split or of a table are only who is in it.
 */
const normSplit = (x) => { const sp = x.split || {}, mode = sp.mode || 'equal', parts = { ...(sp.parts || {}) };
  if (mode === 'equal' || mode === 'table') for (const k of Object.keys(parts)) parts[k] = 1;
  return { mode, parts, table: mode === 'table' ? sp.table || '' : '' }; };
export const EKEYS = {
  money: (x) => ({ kind: x.kind, amount: +x.amount, currency: x.currency, rate: x.currency === S.G?.group.currency ? 1 : +x.rate, payers: x.payers, split: x.kind === 'transfer' ? { to: Object.keys(x.split?.parts || {}) } : normSplit(x) }),
  title: (x) => x.title || '', category: (x) => x.category || '', day: (x) => x.day, notes: (x) => x.notes || '', repeat: (x) => x.repeat || '',
  photos: (x) => (x.photos || []).map((p) => p.id),
};
const EFIELDS = { money: ['kind', 'amount', 'currency', 'rate', 'payers', 'split'] };
const ELABEL = { money: 'clash_money', title: 'what', category: 'category', day: 'day', notes: 'notes', repeat: 'repeat', photos: 'photos' };
function eshow(k, x) {
  if (k === 'money') {
    const who = Object.keys(x.payers || {}).map(memberName).join(', ');
    return money(x.amount, x.currency) + ' · ' + (x.kind === 'transfer' ? who + ' → ' + Object.keys(x.split?.parts || {}).map(memberName).join(', ') : t(x.kind === 'income' ? 'received_by' : 'paid_by', { n: who }) + ' · ' + t('mode_' + (x.split?.mode || 'equal')).toLowerCase());
  }
  if (k === 'day') return x.day ? longDay(x.day) : '';
  if (k === 'category') return x.category ? catName(x.category) : t('cat_none');
  if (k === 'repeat') return t('rep_' + (x.repeat || 'none'));
  if (k === 'photos') return t('n_photos', { n: (x.photos || []).length });
  const v = String(x[k] || '');
  return v.length > 140 ? v.slice(0, 140) + '…' : v;
}
/** What the server takes for an expense written as the app keeps it. */
const toBody = (x) => ({ eid: x.id, kind: x.kind, title: x.title, category: x.category, day: x.day, amount: x.amount, currency: x.currency, rate: x.rate, notes: x.notes, repeat: x.repeat,
  payers: x.payers, split: x.split, photos: (x.photos || []).map((p) => p.id) });

/**
 * The threads of an expense, at the bottom of its window: a reading of the comments of its own, read again when the
 * others write (S.cmStamp, from the polling of group.js) or the guest says who they are. {el, stop}; null for an expense
 * not saved yet or a personal group.
 */
function expenseComments(e) {
  if (!e?.id || e.waiting || S.G?.group.kind === 'personal') return null;
  const cm = comments({ where: src, role: () => S.G.role, here: () => e.id, only: true, label: () => expenseName(e), go: () => {}, blocked: cmBlocked,
    // a comment written here: the poll tells the list of the group at once (the marks on the expenses)
    onChange: () => { if (S.cmStamp !== cm.stamp()) dispatchEvent(new Event('savsplits-pollnow')); } });
  const again = () => { if (S.cmStamp && S.cmStamp !== cm.stamp()) cm.load().catch(() => {}); };
  const who = () => cm.load().catch(() => {});
  addEventListener('savsplits-poll', again);
  addEventListener('savsplits-who', who);
  cm.load().catch(() => {});
  return { el: h('section.ecmts', h('span.flabel', t('comments')), cm.el), stop: () => { removeEventListener('savsplits-poll', again); removeEventListener('savsplits-who', who); } };
}

const MODES = [['equal', 'equal'], ['shares', 'split'], ['percent', 'percent'], ['exact', 'hash'], ['table', 'building']];

export function expenseDialog(e, preset = {}) {
  if (e && !canWrite()) return readOnly(e);
  const d = S.G, g = d.group, me = meId();
  // the version this editor works on: the expense as opened (or, reviewing a change made meanwhile, theirs)
  const was = preset.base || e;
  const active = d.members.filter((m) => m.active || (e && (e.payers[m.id] !== undefined || e.split.parts[m.id] !== undefined)));
  const tables = g.tables || [];
  // a personal group: only the account, so nobody to choose (who paid, for whom) and no paybacks
  const alone = g.kind === 'personal' && !!me;
  // the state of the form: amounts in minor units of the expense currency
  const st = {
    kind: e?.kind || preset.kind || 'expense',
    cur: e?.currency || g.currency,
    rate: e?.rate || 1,
    multi: e ? Object.keys(e.payers).length > 1 : false,
    payer: e ? Object.keys(e.payers)[0] : (me && active.some((m) => m.id === me) ? me : active[0]?.id),
    payers: e ? { ...e.payers } : {},
    mode: e?.split.mode || (g.kind === 'condo' && tables.length ? 'table' : 'equal'),
    table: e?.split.table || tables[0]?.id || '',
    parts: e ? { ...e.split.parts } : Object.fromEntries(active.filter((m) => m.active).map((m) => [m.id, g.kind === 'couple' || m.weight === 1 ? 1 : m.weight])),
    to: e?.kind === 'transfer' ? Object.keys(e.alloc)[0] : preset.to || active.find((m) => m.id !== (me || active[0]?.id))?.id,
    photos: (e?.photos || []).map((p) => ({ ...p })),
  };
  // the parts of the "shares" split start from the default share of each person
  if (!e && st.mode === 'equal' && active.some((m) => m.weight !== 1)) st.mode = 'shares';
  if (!e && st.mode === 'shares') st.parts = Object.fromEntries(active.filter((m) => m.active && m.weight > 0).map((m) => [m.id, m.weight]));
  if (!e && st.mode === 'table') st.parts = {};
  if (alone) { st.payer = me; st.multi = false; st.mode = 'equal'; st.parts = { [me]: 1 }; if (st.kind === 'transfer') st.kind = 'expense'; }

  // ---------------------------------------------------------------- fields
  const kind = segmented(t('kind'), st.kind, [['expense', 'receipt', t('k_expense')], ['transfer', 'arrow-right-left', t('k_transfer')], ['income', 'banknote', t('k_income')]], (v) => { st.kind = v; paint(); }, { class: 'ekind', show: false });
  kind.querySelectorAll('sav-radio').forEach((r) => r.append(' ', h('span.lbl', r.getAttribute('title'))));
  const title = h('sav-input', { label: t('what'), value: e?.title || '', maxlength: 120, autofocus: !e });
  const amount = h('sav-input', { label: t('amount'), value: e ? toInput(e.amount, e.currency) : '', inputmode: 'decimal', autocomplete: 'off', class: 'eamount', help: ' ' });
  const curSel = select(t('currency'), curOptions(), st.cur, (v) => { st.cur = v || g.currency; askRate(); paint(); }, { searchable: true, class: 'ecur' });
  // the rate as it is written in the language of the page (a comma in Italian); the field reads both
  const rateText = (v) => { const x = String(+(+v).toFixed(6)); return getLang() === 'it' ? x.replace('.', ',') : x; };
  const rate = h('sav-input', { value: rateText(st.rate), inputmode: 'decimal', size: 'sm', class: 'erate', 'aria-label': t('rate') });
  const rateNote = h('small.muted');
  const rateRow = h('div.raterow', h('span.rl'), rate, h('span.rr'), btn(t('rate_ecb'), { size: 'sm', appearance: 'ghost', icon: 'refresh', onclick: () => askRate(true) }), rateNote);
  const day = h('sav-date-picker', { 'sheet-on-mobile': true, label: t('day'), value: e?.day || preset.day || todayKey(), size: 'md' });
  const cat = select(t('category'), [['', t('cat_none')], ...CATS.map(([c]) => [c, catName(c)])], e?.category ?? '', null, { searchable: true });
  const notes = h('sav-textarea', { label: t('notes'), value: e?.notes || '', maxlength: 2000, rows: 2, resize: 'auto' });
  const repeat = select(t('repeat'), [['', t('rep_none')], ['week', t('rep_week')], ['month', t('rep_month')], ['quarter', t('rep_quarter')], ['year', t('rep_year')]], e?.repeat || '', null, { help: e?.repeatNext ? t('rep_next', { d: longDay(e.repeatNext) }) : t('rep_t') });
  const who = h('div.ewho'), split = h('div.esplit'), sumNote = h('div.esum');
  for (const n of [title, amount, rate]) n.addEventListener('keydown', (ev) => ev.stopPropagation());
  amount.addEventListener('input', () => paintSums());
  amount.addEventListener('change', () => { const v = parseAmount(amount.value, st.cur); if (v !== null && isSum(amount.value)) amount.value = toInput(v, st.cur); paintSums(); });
  rate.addEventListener('input', () => { const v = parseFloat(String(rate.value).replace(',', '.')); if (v > 0) st.rate = v; paintSums(); });

  const amt = () => parseAmount(amount.value, st.cur);
  async function askRate(force) {
    if (st.cur === g.currency) { st.rate = 1; return; }
    if (!force && e && e.currency === st.cur) return;
    try {
      const r = await api('splits.rate', undefined, { from: st.cur, to: g.currency, ...(d.src.code ? { code: d.src.code } : {}) });
      if (r.rate) { st.rate = r.rate.rate; rate.value = rateText(r.rate.rate); rateNote.textContent = t('rate_from', { d: r.rate.day ? longDay(r.rate.day) : '' }); } else rateNote.textContent = t('rate_none');
      paintSums();
    } catch (x) { rateNote.textContent = t('rate_none'); }
  }

  // ---------------------------------------------------------------- who paid
  const amountBox = (id, value, onset) => {
    const n = h('sav-input', { value: value ? toInput(value, st.cur) : '', inputmode: 'decimal', size: 'sm', 'aria-label': memberName(id), class: 'pin' });
    n.addEventListener('keydown', (ev) => ev.stopPropagation());
    n.addEventListener('input', () => { onset(parseAmount(n.value, st.cur) || 0); paintSums(); });
    n.addEventListener('change', () => { if (isSum(n.value)) { const v = parseAmount(n.value, st.cur); if (v !== null) n.value = toInput(v, st.cur); } });
    return n;
  };
  function paintWho() {
    if (alone) { put(who); return; }
    const opts = active.map((m) => [m.id, m.name + (m.id === me ? ' (' + t('you') + ')' : '')]);
    if (st.kind === 'transfer') {
      const from = select(t('from_who'), opts, st.payer, (v) => { st.payer = v; if (st.to === v) st.to = active.find((m) => m.id !== v)?.id; paintWho(); });
      const to = select(t('to_who'), opts.filter(([id]) => id !== st.payer), st.to, (v) => { st.to = v; });
      put(who, h('div.ftr', from, h('span.farr', icon('arrow-right')), to));
      return;
    }
    const lbl = st.kind === 'income' ? t('received_by_l') : t('paid_by_l');
    if (!st.multi) {
      put(who, h('div.prow.end', select(lbl, opts, st.payer, (v) => { st.payer = v; }), btn(t('more_payers'), { size: 'sm', appearance: 'ghost', icon: 'users', onclick: () => { st.multi = true; const a = amt(); if (a && st.payer) st.payers = { [st.payer]: a }; paintWho(); paintSums(); } })));
      return;
    }
    put(who, h('div.mhead', h('span.flabel', lbl), btn(t('one_payer'), { size: 'sm', appearance: 'ghost', onclick: () => { st.multi = false; paintWho(); paintSums(); } })),
      h('div.plist2', active.map((m) => h('div.pr', face(m.name, null, 26), h('span.grow', m.name), amountBox(m.id, st.payers[m.id], (v) => { if (v > 0) st.payers[m.id] = v; else delete st.payers[m.id]; })))));
  }

  // ---------------------------------------------------------------- for whom
  function paintSplit() {
    if (st.kind === 'transfer' || alone) { put(split); return; }
    const modes = MODES.filter(([m]) => m !== 'table' || tables.length);
    const seg = segmented(t('split_how'), st.mode, modes.map(([m, ic]) => [m, ic, t('mode_' + m)]), (v) => {
      // the parts of the new way start from the ones chosen: the same people
      const chosen = active.filter((m) => st.parts[m.id] > 0).map((m) => m.id);
      st.mode = v;
      if (v === 'equal') st.parts = Object.fromEntries(chosen.map((id) => [id, 1]));
      else if (v === 'shares') st.parts = Object.fromEntries(chosen.map((id) => [id, active.find((m) => m.id === id)?.weight || 1]));
      else if (v === 'percent') { const n = chosen.length || 1; st.parts = Object.fromEntries(chosen.map((id, i) => [id, Math.round(10000 / n) / 100 + (i === 0 ? Math.round((100 - Math.round(10000 / n) / 100 * n) * 100) / 100 : 0)])); }
      else if (v === 'exact') { const a = amt() || 0, p = previewSplit(a, { mode: 'equal', parts: Object.fromEntries(chosen.map((id) => [id, 1])) }, active); st.parts = p.parts; }
      else st.parts = {};
      paintSplit(); paintSums();
    }, { class: 'emode', show: false });
    seg.querySelectorAll('sav-radio').forEach((r) => r.append(' ', h('span.lbl', r.getAttribute('title'))));
    const tableSel = st.mode === 'table' ? select(t('table'), tables.map((x) => [x.id, x.name]), st.table, (v) => { st.table = v; paintSums(); }) : null;
    const rows = active.map((m) => {
      // exact and percent: a person chosen with nothing written yet keeps a 0 (the key is there)
      const free = st.mode === 'exact' || st.mode === 'percent';
      const on = st.mode === 'table' ? (!Object.keys(st.parts).length || st.parts[m.id] > 0) && +(m.quotas?.[st.table] || 0) > 0 : free ? m.id in st.parts : st.parts[m.id] > 0;
      const box = h('sav-checkbox', { checked: on || null, 'aria-label': m.name });
      box.addEventListener('change', () => {
        if (st.mode === 'table') {
          // nobody chosen = everybody with a share; a box taken away chooses the others
          if (!Object.keys(st.parts).length) for (const x of active) if (+(x.quotas?.[st.table] || 0) > 0) st.parts[x.id] = 1;
          if (box.checked) st.parts[m.id] = 1; else delete st.parts[m.id];
        } else if (box.checked) st.parts[m.id] = st.mode === 'shares' ? (m.weight || 1) : free ? 0 : 1;
        else delete st.parts[m.id];
        paintSplit(); paintSums();
      });
      let input = null;
      if (st.mode === 'shares' || st.mode === 'percent') {
        input = h('sav-number-input', { value: st.parts[m.id] || '', min: 0, step: st.mode === 'percent' ? 5 : 1, size: 'sm', limits: 'never', 'aria-label': m.name, class: 'pin' });
        input.addEventListener('keydown', (ev) => ev.stopPropagation());
        input.addEventListener('input', () => { const v = parseFloat(String(input.value).replace(',', '.')) || 0; if (v > 0 || free) st.parts[m.id] = Math.max(0, v); else delete st.parts[m.id]; box.checked = free ? m.id in st.parts : v > 0; paintSums(); });
      } else if (st.mode === 'exact') input = amountBox(m.id, st.parts[m.id], (v) => { st.parts[m.id] = Math.max(0, v); box.checked = true; });
      else if (st.mode === 'table') input = h('small.muted.q', (m.quotas?.[st.table] || 0) + ' ‰');
      return h('label.sr' + (on ? '.on' : ''), box, face(m.name, null, 26), h('span.grow', m.name, m.id === me ? h('small.muted', ' · ' + t('you')) : null), input, h('b.part', { 'data-id': m.id }));
    });
    const all = btn(t('all'), { size: 'sm', appearance: 'ghost', onclick: () => {
      if (st.mode === 'table') st.parts = {};
      else for (const m of active.filter((x) => x.active)) if (!(st.parts[m.id] > 0)) st.parts[m.id] = st.mode === 'shares' ? m.weight || 1 : st.mode === 'equal' ? 1 : 0;
      paintSplit(); paintSums();
    } });
    const none = btn(t('none'), { size: 'sm', appearance: 'ghost', onclick: () => { st.parts = st.mode === 'table' ? { _: 0 } : {}; paintSplit(); paintSums(); } });
    put(split, h('div.mhead', h('span.flabel', st.kind === 'income' ? t('for_whom_income') : t('for_whom')), h('span.spacer'), all, none), seg, tableSel, h('div.slist', rows));
  }

  /** The parts as they will be saved, the totals that do not add up, the amount in the currency of the group. */
  function paintSums() {
    const a = amt() || 0;
    amount.setAttribute('help-text', isSum(amount.value) && a ? '= ' + money(a, st.cur) : ' ');
    rateRow.hidden = st.cur === g.currency;
    rateRow.querySelector('.rl').textContent = `1 ${st.cur} =`;
    rateRow.querySelector('.rr').textContent = g.currency + (a && st.cur !== g.currency ? ' · ' + money(Math.round(a / 10 ** dec(st.cur) * st.rate * 10 ** dec(g.currency)), g.currency) : '');
    const msgs = [];
    if (st.kind !== 'transfer' && st.multi) {
      const paid = Object.values(st.payers).reduce((x, y) => x + y, 0);
      if (paid !== a) msgs.push(paid < a ? t('payers_left', { a: money(a - paid, st.cur) }) : t('payers_over', { a: money(paid - a, st.cur) }));
    }
    if (st.kind !== 'transfer') {
      const parts = st.mode === 'table' && st.parts._ === 0 ? { _: 0 } : Object.fromEntries(Object.entries(st.parts).filter(([k]) => k !== '_'));
      const p = previewSplit(a, { mode: st.mode, parts, table: st.table }, active, tables);
      for (const n of split.querySelectorAll('.part')) { const v = p.parts[n.dataset.id]; n.textContent = v ? money(v, st.cur) : ''; n.closest('.sr')?.classList.toggle('on', !!v); }
      if (st.mode === 'exact' && p.left) msgs.push(p.left > 0 ? t('exact_left', { a: money(p.left, st.cur) }) : t('exact_over', { a: money(-p.left, st.cur) }));
      if (st.mode === 'percent' && p.error) msgs.push(p.left > 0 ? t('percent_left', { n: p.left }) : t('percent_over', { n: -p.left }));
      if (p.error === 'table_empty') msgs.push(t('err_table_empty'));
    }
    put(sumNote, ...msgs.map((m) => h('span', icon('circle-alert'), ' ', m)));
    sumNote.hidden = !msgs.length;
  }

  function paint() {
    kind.hidden = alone;
    title.hidden = st.kind === 'transfer';
    title.setAttribute('placeholder', t(st.kind === 'income' ? 'what_income_ph' : 'what_ph'));
    cat.hidden = st.kind === 'transfer';
    repeat.hidden = st.kind === 'transfer';
    paintWho(); paintSplit(); paintSums();
  }
  paint();
  if (st.cur !== g.currency && !e) askRate();

  // ---------------------------------------------------------------- photos (a receipt, a bill): up to 6, 5 MB each
  const photos = h('div.ephotos');
  let busy = 0;
  async function addFiles(files) {
    for (const f of [...files].filter((x) => /^image\//.test(x.type) || /\.(jpe?g|png|webp|gif|heic)$/i.test(x.name))) {
      if (st.photos.length + busy >= 6) { toast(t('err_too_many_photos'), 'danger'); break; }
      if (f.size > 5 * 1048576) { toast(t('photo_too_big', { n: f.name }), 'danger'); continue; }
      busy++; paintPhotos();
      try { st.photos.push(await uploadPhoto(f)); } catch (x) { fail(x); } finally { busy--; paintPhotos(); }
    }
  }
  // the drop zone of SavComponents (a click chooses from the device, a photo can be dropped on it), as the item editor of
  // SavTrackers; the photos attached below it
  const zone = h('sav-dropzone', { label: t('photos_drop'), accept: 'image/*,.heic', multiple: true, class: 'phzone' });
  // the zone forgets the files once they are taken (its form reset), so its own list does not stay under it
  zone.addEventListener('change', () => { const fl = [...(zone.files || [])]; if (!fl.length) return; zone.formResetCallback?.(); addFiles(fl); });
  const thumbs = h('div.phgrid');
  function paintPhotos() {
    const tiles = st.photos.map((p, i) => h('div.ph', h('sav-image', { src: photoUrl(p.id), ratio: '1', fit: 'cover', zoom: true, alt: t('photo_n', { n: i + 1 }) }),
      h('sav-button.phx', { icon: 'x', label: t('remove_photo'), size: 'sm', square: true, appearance: 'solid', variant: 'neutral', onclick: () => { st.photos.splice(i, 1); paintPhotos(); } })));
    for (let i = 0; i < busy; i++) tiles.push(h('div.ph.wait', h('sav-spinner')));
    zone.hidden = st.photos.length + busy >= 6;
    put(thumbs, tiles);
  }
  put(photos, h('div.mhead', h('span.flabel', t('photos')), h('small.muted', t('photos_t'))), zone, thumbs);
  paintPhotos();

  /** The expense as this editor has it now, in the shape the server sends (photos as they are, with their ids). */
  const mineNow = () => {
    const a = amt() || 0;
    const x = { ...(was || {}), id: was?.id, photos: st.photos.map((p) => ({ ...p })), kind: st.kind, title: title.value, category: st.kind === 'transfer' ? '' : cat.value, day: day.value || todayKey(), amount: a, currency: st.cur, rate: st.rate, notes: notes.value, repeat: st.kind === 'transfer' ? '' : repeat.value };
    if (st.kind === 'transfer') { x.payers = { [st.payer]: a }; x.split = { mode: 'exact', parts: { [st.to]: a } }; }
    else {
      x.payers = st.multi ? { ...st.payers } : { [st.payer]: a };
      x.split = { mode: st.mode, parts: Object.fromEntries(Object.entries(st.parts).filter(([k, v]) => k !== '_' && v > 0)), table: st.table };
    }
    return x;
  };
  const checked = (mine) => ({ was, mine, keys: EKEYS, fields: EFIELDS, label: (k) => t(ELABEL[k]), show: eshow, what: was?.title || mine.title || t('k_' + mine.kind),
    send: (x, v) => groupCall('splits.expense.save', { ...toBody(x), v }) });
  const save = async () => {
    if (busy) throw Object.assign(new Error(), { code: 'photo_wait' });
    const a = amt();
    if (!a || a <= 0) throw Object.assign(new Error(), { code: 'amount_required' });
    const mx = mineNow();
    let r;
    if (!was) r = await groupCall('splits.expense.save', toBody(mx));
    else {
      let x;
      try { x = await saveChecked(checked(mx)); } catch (err) {
        // deleted meanwhile by somebody else: written again as a new expense, if wanted
        if (err.code !== 'expense_gone') throw err;
        if (!(await confirm(t('gone_title'), t('gone_text', { n: err.data?.by || t('someone') }), t('gone_add'), false))) return;
        r = await groupCall('splits.expense.save', { ...toBody(mx), eid: undefined });
        toast(t('expense_added'), 'success'); redraw();
        return;
      }
      if (x.cancel) return false; // back to the editor
      if (x.kept) { toast(t('kept_theirs', { n: x.by || t('someone') }), 'neutral'); reload(); return; }
      if (x.review) { redraw(); setTimeout(() => expenseDialog(x.review.values, { base: x.review.base, review: x.review }), 50); return; }
      r = x.saved;
      if (x.merged) { toast(t('merged_with', { n: x.by || t('someone') }), 'success'); redraw(); return; }
    }
    toast(t(e ? 'expense_saved' : 'expense_added'), 'success');
    redraw();
    // a monthly cap of My spending passed with this expense: a note (assets/budget.js)
    const mine = S.user && r.eid && r.me ? S.G.expenses.find((x) => x.id === r.eid)?.alloc[r.me] : 0;
    if (mx.kind === 'expense' && mx.category && mine > 0) import('./budget.js').then((m) => m.capCheck(mx.category, mx.day, mine, S.G.group.currency)).catch(() => {});
  };
  const actions = [{ label: t('cancel') }, { label: t(e ? 'save' : 'add'), primary: true, run: save }];
  if (e) actions.unshift({ label: t('delete'), danger: true, icon: 'trash', run: async () => { await removeExpense(was); } });

  // who else has this expense open, and a change saved meanwhile (the poll of group.js tells every few seconds)
  const live = liveNote();
  const seen = new Set(); // who had it open while this editor was: the likely author of a change
  const onPoll = () => {
    if (!was) return;
    const others = (S.here || []).filter((p) => !p.me && p.on.includes(was.id)).map((p) => p.name || t('guest'));
    others.forEach((n) => seen.add(n));
    const now = S.G?.expenses.find((x) => x.id === was.id);
    if (!now) live.set('gone', [...seen]);
    else if (now.v !== was.v) live.set('changed', [...seen], () => liveReview(now));
    else live.set(others.length ? 'editing' : null, others);
  };
  // their change, seen before saving: the editor again on their version, with my changes that do not touch the same fields
  function liveReview(theirs) {
    const mine = mineNow(), dd = diff(EKEYS, was, mine, theirs);
    const keep = dd.mine.filter((k) => !dd.clash.includes(k));
    const rows = dd.clash.map((k) => ({ key: k, label: t(ELABEL[k]), theirs: eshow(k, theirs), mine: eshow(k, mine) }));
    dlg.hide();
    setTimeout(() => expenseDialog(merge(EFIELDS, theirs, mine, keep), { base: theirs, review: rows.length ? { rows, by: [...seen].join(', ') } : null }), 50);
    if (!rows.length) toast(t('live_merged'), 'success');
  }
  const cmx = expenseComments(preset.review ? null : e);
  const dlg = dialog({ title: e ? t('edit_expense') : t(st.kind === 'transfer' ? 'add_transfer' : 'add_expense'), width: '40rem', cls: 'edlg',
    body: h('div.form.eform', reviewNote(preset.review), live.el, kind, title, h('div.amtrow', amount, curSel), rateRow, who, split, sumNote, h('div.grid2', day, cat), photos, repeat, h('sav-details.efold', { summary: t('notes'), appearance: 'plain', open: !!e?.notes || null }, notes),
      e ? h('small.muted.emeta', t('created_by', { n: e.by || t('someone'), w: when(e.created) })) : null, cmx?.el),
    actions, onclose: () => { cmx?.stop(); removeEventListener('savsplits-poll', onPoll); if (S.editing === was?.id) { S.editing = ''; dispatchEvent(new Event('savsplits-pollnow')); } } });
  if (was) { S.editing = was.id; addEventListener('savsplits-poll', onPoll); dispatchEvent(new Event('savsplits-pollnow')); onPoll(); }
  dlg.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); dlg.primary?.click(); } });
  dlg.addEventListener('paste', (ev) => { const f = [...(ev.clipboardData?.files || [])]; if (f.length) { ev.preventDefault(); addFiles(f); } });
}

/**
 * A change made offline that the server refused when it was sent (somebody else changed or deleted the same expense
 * meanwhile, store.js sendQ): the editor opens with mine in the fields over their version, and what they had made it.
 */
export async function reviewOffline(x) {
  // theirs as the server sent it with the refusal (the copy here may still hold mine, replayed while it waited)
  const b = x.body, theirs = x.gone ? null : x.theirs;
  const mine = { ...(theirs || x.theirs), kind: b.kind, title: b.title, category: b.category, day: b.day, amount: b.amount, currency: b.currency, rate: b.rate, notes: b.notes, repeat: b.repeat,
    payers: b.payers, split: b.split, photos: (b.photos || []).map((id) => (x.theirs.photos || []).find((p) => p.id === id) || { id }) };
  if (!theirs) {
    if (!(await confirm(t('gone_title'), t('gone_text', { n: x.by || t('someone') }), t('gone_add'), false))) return;
    await groupCall('splits.expense.save', { ...toBody(mine), eid: undefined });
    toast(t('expense_added'), 'success'); redraw();
    return;
  }
  const rows = Object.keys(EKEYS).filter((k) => !sameAs(EKEYS, k, mine, theirs)).map((k) => ({ key: k, label: t(ELABEL[k]), theirs: eshow(k, theirs), mine: eshow(k, mine) }));
  expenseDialog(mine, { base: theirs, review: { rows, by: x.by, offline: true } });
}

/** Deleted, with the chance to bring it back at once. */
export async function removeExpense(e) {
  // changed by somebody else since it was opened: asked first (what is deleted is theirs)
  const now = S.G?.expenses.find((x) => x.id === e.id);
  if (now && e.v && now.v !== e.v && !(await confirm(t('delete_changed'), t('delete_changed_t'), t('delete')))) throw Object.assign(new Error(), { silent: true });
  await groupCall('splits.expense.delete', { eid: e.id });
  redraw();
  const note = toast(t('expense_deleted', { n: e.title || t('k_' + e.kind) }), 'neutral', { duration: 8000 });
  note?.append(' ', btn(t('undo'), { size: 'sm', appearance: 'outline', icon: 'undo-2', onclick: async () => { note.remove(); try { await groupCall('splits.expense.restore', { eid: e.id }); redraw(); toast(t('expense_back'), 'success'); } catch (x) { fail(x); } } }));
}

/** An expense for whoever may only look: everything about it, and each one's part. */
function readOnly(e) {
  const d = S.G, cur = d.group.currency;
  const row = (l, v) => h('div.drow', h('span.muted', l), h('b', v));
  const parts = Object.entries(e.alloc).map(([id, v]) => h('div.pr', face(memberName(id), null, 24), h('span.grow', memberName(id)), h('b', money(Math.abs(v), cur))));
  const cmx = expenseComments(e);
  dialog({ title: e.title || t('k_' + e.kind), width: '30rem', body: h('div.form',
    row(t('amount'), money(e.amount, e.currency) + (e.currency !== cur ? ` · ${money(e.base, cur)}` : '')), row(t('day'), longDay(e.day)), e.category ? row(t('category'), catName(e.category)) : null,
    row(e.kind === 'income' ? t('received_by_l') : e.kind === 'transfer' ? t('from_who') : t('paid_by_l'), Object.entries(e.payers).map(([id, v]) => memberName(id) + (Object.keys(e.payers).length > 1 ? ' ' + money(v, e.currency) : '')).join(', ')),
    h('div', h('span.flabel', e.kind === 'transfer' ? t('to_who') : t('for_whom')), h('div.plist2', parts)), e.notes ? h('p.enotes', e.notes) : null,
    e.photos?.length ? h('div', h('span.flabel', t('photos')), h('div.phgrid', e.photos.map((p, i) => h('div.ph', h('sav-image', { src: photoUrl(p.id), ratio: '1', fit: 'cover', zoom: true, alt: t('photo_n', { n: i + 1 }) }))))) : null,
    h('small.muted', t('created_by', { n: e.by || t('someone'), w: when(e.created) })), cmx?.el), actions: [{ label: t('close') }], onclose: () => cmx?.stop() });
}

