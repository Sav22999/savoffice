/**
 * Highlights and notes of the reader (reader.js), only for who writes them.
 *
 *   a mark     {id, color, from: [block, offset], to: [block, offset], quote, note, created, at}: tied to words, as the
 *              bookmark, never to a page. The quote finds them again when the book was changed meanwhile (settle).
 *   kept       what the account does not have yet stays in this browser (localStorage) and leaves as soon as there is a
 *              connection; the list of the account is copied for reading offline. Without an account: in this browser only,
 *              or for the visit only when the book itself is (a guest).
 *   drawn      with the CSS Custom Highlight API: the page of the book is never changed.
 */
import { confirm, copyText, dialog, dropBtn, empty, fail, h, icon, iconBtn, keepCaret, put, select, toast } from './ui.js';
import { t, when } from './i18n.js';
import { S, api, offline } from './store.js';
import { download, fileName } from './files.js';

export const COLORS = { yellow: '255 214 51', green: '120 205 90', blue: '90 170 255', pink: '255 120 175' };
/** Any other colour is kept as #rrggbb. */
export const isHex = (c) => /^#[0-9a-f]{6}$/.test(c || '');
/** A colour of a mark as red, green and blue. */
export const rgbOf = (c) => COLORS[c] || (isHex(c) ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join(' ') : COLORS.yellow);
/** The rules of the highlights, for the style of the page. */
export const markCss = (night) => Object.entries(COLORS).map(([k, c]) => `::highlight(sb-mark-${k}){background-color:rgb(${c}/${night ? 0.36 : 0.42})}`).join('') + '::highlight(sb-mark-note){text-decoration:underline dotted 2px currentColor}';

// ------------------------------------------------------------------ kept

/** What the account does not have yet, for every book: {pid: {epub, list: {id: mark}}}; a mark to delete has `gone`. */
export const waiting = {
  key: () => 'savbooks-marks:' + (S.user?.id || 0),
  all() { try { return JSON.parse(localStorage.getItem(waiting.key()) || '{}'); } catch { return {}; } },
  save(all) { for (const k of Object.keys(all)) if (!Object.keys(all[k].list).length) delete all[k]; localStorage.setItem(waiting.key(), JSON.stringify(all)); },
  clear: () => localStorage.removeItem(waiting.key()),
  drop(pid) { const all = waiting.all(); delete all[pid]; waiting.save(all); },
  /** Sends what waits for a book; answers the list of the account (null: nothing was sent). */
  async push(pid) {
    const one = waiting.all()[pid], out = Object.values(one?.list || {}).slice(0, 200);
    if (!out.length || !S.user?.verified) return null;
    const { marks } = await api('mark.save', { doc: pid, epub: one.epub ? 1 : 0, marks: out.map(({ at, created, ...m }) => ({ ...m, ago: Math.max(0, Math.round((Date.now() - at) / 1000)) })) });
    // what was changed again while it travelled stays for the next time
    const all = waiting.all(), now = all[pid]?.list || {};
    for (const m of out) if (now[m.id]?.at === m.at) delete now[m.id];
    waiting.save(all);
    await offline.put('marks:' + pid, { marks });
    dispatchEvent(new CustomEvent('savbooks-marks', { detail: { pid, marks } })); // the reader that has this book open
    return Object.keys(now).length ? await waiting.push(pid) || marks : marks;
  },
  /** Every book at once: when the connection comes back, before signing out. */
  async flush() {
    if (!S.user?.verified) return;
    for (const pid of Object.keys(waiting.all())) {
      try { await waiting.push(pid); } catch (e) {
        if (e.code === 'network') return;
        if (/^(doc|epub)_not_found$/.test(e.code)) waiting.drop(pid); // the book is gone, and its marks with it
      }
    }
  },
};

const clean = (m) => ({ id: m.id, color: m.color, from: m.from, to: m.to, quote: m.quote, note: m.note || '', at: m.at || Date.parse(m.updated) || Date.now(), created: typeof m.created === 'string' ? Date.parse(m.created) : m.created || Date.now() });

/**
 * The marks of a book that is open. o: {epub, memory (only for this visit), remote (the account keeps them)}. list() gives
 * them without order; changed() is called when the account answers with something new.
 */
export function bookMarks(pid, { epub = false, memory = false, remote = false } = {}, changed = () => {}) {
  let known = [], timer = null;
  const visit = {}, mine = () => (memory ? visit : waiting.all()[pid]?.list || {});
  const list = () => { const x = mine(), out = new Map(known.map((m) => [m.id, m])); for (const m of Object.values(x)) if (m.gone) out.delete(m.id); else out.set(m.id, m); return [...out.values()].map(clean); };
  const take = (marks) => { if (marks) { known = marks; changed(); } }, sent = (e) => { if (e.detail.pid === pid) take(e.detail.marks); };
  addEventListener('savbooks-marks', sent);
  async function sync(load) {
    clearTimeout(timer);
    if (!remote) return;
    try { if (!await waiting.push(pid) && load) { const { marks } = await api('mark.list', undefined, { doc: pid, epub: epub ? 1 : undefined }); offline.put('marks:' + pid, { marks }); take(marks); } } catch (e) { if (e.code === 'too_many_marks') fail(e); /* else it waits in this browser */ }
  }
  return {
    list, sync,
    async open() { if (remote) { take((await offline.get('marks:' + pid))?.marks); if (!S.offline) sync(true); } },
    set(m) {
      const x = { ...m, at: Date.now() };
      if (memory) visit[m.id] = x;
      else { const all = waiting.all(); (all[pid] ||= { epub, list: {} }).list[m.id] = x; waiting.save(all); }
      changed();
      if (remote) { clearTimeout(timer); timer = setTimeout(sync, 900); }
    },
    remove(id) { this.set({ id, gone: 1 }); if (!remote && !memory) { const all = waiting.all(); delete all[pid]?.list[id]; waiting.save(all); } },
    close() { removeEventListener('savbooks-marks', sent); if (remote && Object.keys(mine()).length) sync(); clearTimeout(timer); },
  };
}

// ------------------------------------------------------------------ places

/** The words without the spaces and line breaks of the file; and the same text with every space alike, letter by letter. */
const flat = (x) => x.replace(/\s+/g, ' ').trim(), even = (x) => x.replace(/\s/g, ' ');
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * Where a mark is now. book: {order: {block: n}, texts: [[block, text]]}. The same place when the words are still there; else
 * the quote is looked for in its paragraph, then in the whole book (a text that was changed). null: those words are gone.
 */
export function settle(m, { order, texts }) {
  const a = order[m.from[0]], b = order[m.to[0]], rows = m.quote.split('\n');
  if (a !== undefined && b !== undefined && a <= b) {
    const said = texts.slice(a, b + 1).map(([, x], i, l) => flat(x.slice(i ? 0 : m.from[1], i === l.length - 1 ? m.to[1] : undefined))).filter(Boolean).join('\n');
    if (said && (said === m.quote || said.startsWith(m.quote))) return { from: m.from, to: m.to };
  }
  const look = (n) => {
    const x = even(texts[n]?.[1] ?? ''), i = x.indexOf(rows[0]);
    if (i < 0) return null;
    let to = [texts[n][0], i + rows[0].length];
    for (let k = 1, j = n + 1; k < rows.length; j++) {
      if (j >= texts.length) return null;
      if (!texts[j][1].trim()) continue;
      const y = even(texts[j][1]).indexOf(rows[k]);
      if (y < 0) return null;
      to = [texts[j][0], y + rows[k].length];
      k++;
    }
    return { from: [texts[n][0], i], to };
  };
  if (a !== undefined) { const x = look(a); if (x) return x; }
  if (m.quote.length < 12) return null; // a short word is everywhere
  // the nearest paragraph that says it, starting from where it was
  const from = a ?? 0;
  for (let d = a === undefined ? 0 : 1; d < texts.length; d++) for (const n of [from + d, from - d]) { const x = n >= 0 && n < texts.length ? look(n) : null; if (x) return x; }
  return null;
}

/** The marks as text (Markdown), chapter by chapter. list: [{quote, note, part}] in the order of the book. */
export function marksText(title, author, list) {
  let part = null, out = `# ${title}\n${author ? `\n${author}\n` : ''}`;
  for (const m of list) {
    if (m.part !== part) { part = m.part; if (part) out += `\n## ${part}\n`; }
    out += `\n${m.quote ? m.quote.split('\n').map((x) => '> ' + x).join('\n') + '\n' : ''}${m.note ? `${m.quote ? '\n' : ''}${m.note}\n` : ''}`;
  }
  return out;
}

// ------------------------------------------------------------------ in the reader

/**
 * The selection, its small bar, the highlights on the page and the panel «Highlights and notes».
 * r: what the reader lends: {pid, book, parts, frame, stage, host, shell, flow, order, home, texts, letters, blockEl, pageOf, jump, openPart, panel, percentOf}.
 */
export function readerMarks(r) {
  const { book, shell, flow, stage, host } = r;
  let settled = new Map(), bar = null, last = localStorage.getItem('savbooks-mark') || 'yellow', told = false, timer = null, holding = false;
  if (!COLORS[last] && !isHex(last)) last = 'yellow';
  // the rules of the colours chosen with the picker: only the ones on the page, next to the style of the reader
  const others = window.CSSStyleSheet && 'adoptedStyleSheets' in shell ? new CSSStyleSheet() : null;
  if (others) shell.adoptedStyleSheets = [...shell.adoptedStyleSheets, others];
  let shown = [];
  const marks = bookMarks(r.pid, { epub: book.outside, memory: book.memory, remote: !!book.route && !!S.user?.verified }, () => { draw(); refresh(); });
  let refresh = () => {}; // the panel, when it is open

  const where = (m) => { const k = m.id + m.at, had = settled.get(k); if (had !== undefined) return had; const x = settle(m, r); settled.set(k, x); return x; };
  /** Every mark with its place, in the order of the book; the ones whose words are gone at the end. */
  const sorted = () => marks.list().map((m) => ({ ...m, place: where(m) })).sort((a, b) => (a.place ? r.order[a.place.from[0]] : 1e9) - (b.place ? r.order[b.place.from[0]] : 1e9) || (a.place && b.place ? a.place.from[1] - b.place.from[1] : 0) || a.created - b.created);

  // ---------- on the page

  function rangeOf(place) {
    const a = r.blockEl(place.from[0]), b = r.blockEl(place.to[0]);
    const head = a && r.letters(a, place.from[1]), tail = b && r.letters(b, Math.max(0, place.to[1] - 1));
    if (!head || !tail) return null;
    const x = document.createRange();
    x.setStart(head.startContainer, head.startOffset);
    x.setEnd(tail.endContainer, tail.endOffset);
    return x.collapsed ? null : x;
  }
  let drawn = []; // [{m, range}] of the part that is open
  function draw() {
    if (!window.Highlight) return;
    drawn = [];
    const by = Object.fromEntries([...Object.keys(COLORS), 'note'].map((k) => [k, []]));
    for (const m of marks.list()) {
      const p = where(m), part = p && r.home[p.from[0]];
      if (!p || part !== r.part()) continue;
      const range = rangeOf(p);
      if (!range) continue;
      drawn.push({ m, range });
      (by[COLORS[m.color] ? m.color : others && isHex(m.color) ? 'x' + m.color.slice(1) : 'yellow'] ||= []).push(range);
      if (m.note) by.note.push(range);
    }
    const now = Object.keys(by).filter((k) => /^x[0-9a-f]{6}$/.test(k));
    for (const k of shown) if (!now.includes(k)) CSS.highlights.delete('sb-mark-' + k);
    if (others && now.join() !== shown.join()) others.replaceSync(now.map((k) => `::highlight(sb-mark-${k}){background-color:rgb(${rgbOf('#' + k.slice(1))}/.4)}`).join(''));
    shown = now;
    for (const [k, l] of Object.entries(by)) if (l.length) CSS.highlights.set('sb-mark-' + k, new Highlight(...l)); else CSS.highlights.delete('sb-mark-' + k);
  }
  /** The mark under a point of the screen (the smallest one, when there are more). */
  const at = (x, y) => drawn.filter(({ range }) => [...range.getClientRects()].some((c) => x >= c.left - 1 && x <= c.right + 1 && y >= c.top - 1 && y <= c.bottom + 1)).sort((a, b) => a.m.quote.length - b.m.quote.length)[0];

  // ---------- the selection

  /** The words selected on the page. They live in a shadow tree: every browser gives them in its own way. */
  function selected() {
    let x = null;
    try { const s = shell.getSelection?.(); if (s?.rangeCount && !s.isCollapsed) x = s.getRangeAt(0); } catch { /* the next way */ }
    const s = getSelection();
    if (!x && s?.getComposedRanges) {
      let c = null;
      try { [c] = s.getComposedRanges({ shadowRoots: [shell] }); } catch { try { [c] = s.getComposedRanges(shell); } catch { /* none */ } }
      if (c && !c.collapsed && flow.contains(c.startContainer) && flow.contains(c.endContainer)) { x = document.createRange(); x.setStart(c.startContainer, c.startOffset); x.setEnd(c.endContainer, c.endOffset); }
    }
    if (!x && s?.rangeCount && !s.isCollapsed) x = s.getRangeAt(0);
    return x && !x.collapsed && flow.contains(x.startContainer) && flow.contains(x.endContainer) && x.toString().trim() ? x : null;
  }
  const unselect = () => { try { shell.getSelection?.()?.removeAllRanges(); } catch { /* not there */ } getSelection()?.removeAllRanges(); };
  /** A selection as a mark: the paragraphs it touches and the letters in them; null where the book has no text of its own (a title page made by the app). */
  function markOf(x) {
    const touched = [...flow.querySelectorAll('[data-b]')].filter((b) => x.intersectsNode(b)), upTo = (b, node, off) => { const q = document.createRange(); q.setStart(b, 0); q.setEnd(node, off); return q.toString().length; };
    const bits = touched.map((b) => {
      const text = b.textContent;
      let i = b.contains(x.startContainer) ? upTo(b, x.startContainer, x.startOffset) : 0, j = b.contains(x.endContainer) ? upTo(b, x.endContainer, x.endOffset) : text.length;
      while (i < j && /\s/.test(text[i])) i++;
      while (j > i && /\s/.test(text[j - 1])) j--;
      return { b: b.dataset.b, i, j, text: flat(text.slice(i, j)) };
    }).filter((y) => y.j > y.i);
    if (!bits.length) return null;
    const z = bits[bits.length - 1];
    return { from: [bits[0].b, bits[0].i], to: [z.b, z.j], quote: bits.map((y) => y.text).join('\n').slice(0, 1000).trim() };
  }
  function add(x, color, note = '') {
    const p = markOf(x);
    if (!p) return null;
    const cmp = (a, b) => r.order[a[0]] - r.order[b[0]] || a[1] - b[1];
    // the highlights without a note that are all inside the new one give it their place
    for (const { m } of drawn) { const q = where(m); if (!m.note && cmp(q.from, p.from) >= 0 && cmp(q.to, p.to) <= 0) marks.remove(m.id); }
    const m = { id: newId(), color, ...p, note, created: Date.now() };
    keep(m);
    unselect();
    if (book.memory && !told) { told = true; toast(t('mk_visit'), 'neutral', { duration: 7000 }); }
    return m;
  }
  function keep(m) { try { marks.set(Object.fromEntries(['id', 'color', 'from', 'to', 'quote', 'note', 'created'].map((k) => [k, m[k]]))); } catch { toast(t('mk_full'), 'danger'); } }
  const pickColor = (c) => { last = c; try { localStorage.setItem('savbooks-mark', c); } catch { /* private mode */ } };

  // ---------- the small bar

  function hide() { bar?.remove(); bar = null; }
  const nameOf = (c) => (COLORS[c] ? t('mk_' + c) : c.toUpperCase());
  const dot = (c, on, run) => h('sav-button.mkdot', { label: nameOf(c), title: nameOf(c), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true, 'aria-pressed': String(!!on), onclick: run }, h('span', { style: `background:rgb(${rgbOf(c)})` }, on ? icon('check') : null));
  /** Any other colour, with the picker of SavComponents: for the mark m, or for the words of the range x. */
  function otherColor(x, m) {
    const words = m ? m.quote : x.toString().trim(), cp = h('sav-color-picker', { label: t('mk_color'), 'sheet-on-mobile': true, picker: 'custom', value: [m?.color, last].find(isHex) || '#ff9f43' });
    const q = h('p.mkquote', words.length > 300 ? words.slice(0, 300) + '…' : words), look = () => { const v = String(cp.value || '').toLowerCase(); if (isHex(v)) q.style.setProperty('--c', v); return v; };
    for (const ev of ['input', 'change']) cp.addEventListener(ev, look);
    look();
    dialog({ title: t('other_color'), width: '24rem', body: h('div.stack', q, cp), actions: [{ label: t('cancel') }, { label: t('highlight'), primary: true, run: () => { const v = look(); if (!isHex(v)) return false; pickColor(v); if (m) keep({ ...m, color: v }); else add(x, v); return true; } }] });
  }
  /** x: the range it speaks of; m: the mark, when it is already there. */
  function showBar(x, m) {
    hide();
    const free = m || markOf(x), text = m ? m.quote : x.toString();
    bar = keepCaret(h('div.mkbar', { role: 'toolbar', 'aria-label': t('mk_title') }, m?.note ? h('p.mknote', m.note) : null, h('div.prow',
      free ? [...Object.keys(COLORS), ...new Set([m?.color, last].filter(isHex))].map((c) => dot(c, m?.color === c, () => { pickColor(c); if (m) keep({ ...m, color: c }); else add(x, c); hide(); })) : null,
      free ? iconBtn('rainbow', t('other_color'), () => { const y = m ? null : x.cloneRange(); hide(); otherColor(y, m); }) : null,
      free ? iconBtn(m?.note ? 'pencil' : 'sticky-note', t(m?.note ? 'mk_edit' : 'mk_note'), () => { const y = m || { ...markOf(x), fresh: x }; hide(); write(y); }) : null,
      iconBtn('copy', t('copy'), () => { copyText(text.trim()); hide(); unselect(); }),
      m ? iconBtn('trash', t('mk_remove'), () => { hide(); remove(m); }) : null)));
    stage.append(bar);
    // over the words, or under them where there is no room; on a phone always under: over them is the menu of the system
    const s = stage.getBoundingClientRect(), v = host.getBoundingClientRect(), on = [...x.getClientRects()].filter((c) => c.width && c.left < v.right && c.right > v.left);
    if (!on.length) return hide();
    const top = Math.min(...on.map((c) => c.top)) - s.top, bottom = Math.max(...on.map((c) => c.bottom)) - s.top, mid = (Math.min(...on.map((c) => c.left)) + Math.max(...on.map((c) => c.right))) / 2 - s.left, w = bar.offsetWidth, hh = bar.offsetHeight, touch = matchMedia('(pointer: coarse)').matches;
    const over = top - hh - 10, under = bottom + (touch ? 26 : 10), y = !touch && over >= 4 ? over : under + hh <= s.height - 4 ? under : Math.max(4, over);
    bar.style.left = Math.max(6, Math.min(s.width - w - 6, mid - w / 2)) + 'px';
    bar.style.top = Math.max(4, Math.min(s.height - hh - 4, y)) + 'px';
    return undefined;
  }
  /** The note of a mark; m.fresh: the words just selected, highlighted only if the note is saved. */
  function write(m) {
    const ta = h('sav-textarea', { label: t('mk_note'), rows: 5, maxlength: 4000, value: m.note || '', autofocus: true });
    const save = () => { const note = ta.value.trim(); if (m.fresh) { if (note) add(m.fresh, last, note); } else keep({ ...m, note }); };
    const d = dialog({ title: t(m.note ? 'mk_edit' : 'mk_note'), width: '30rem', body: h('div.stack', h('p.mkquote', { style: `--c:rgb(${rgbOf(m.color || last)})` }, m.quote.length > 300 ? m.quote.slice(0, 300) + '…' : m.quote), ta), actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: save }] });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); d.hide(); } });
  }
  async function remove(m) { if (!m.note || await confirm(t('mk_remove'), t('mk_remove_t'), t('delete'))) marks.remove(m.id); }

  const look = () => { if (holding || document.querySelector('sav-dialog[open], sav-drawer[open]')) return; const x = selected(); if (x) showBar(x); else if (bar && !bar.onMark) hide(); };
  const onSelect = () => { clearTimeout(timer); timer = setTimeout(look, 220); };
  document.addEventListener('selectionchange', onSelect);
  const down = (e) => { holding = e.pointerType === 'mouse' && e.button === 0; }, up = () => { holding = false; onSelect(); };
  stage.addEventListener('pointerdown', down);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);

  // ---------- the panel

  let filter = '';
  function panel() {
    hide();
    const box = h('div.stack'), list = h('div.mklist'), d = r.panel(t('mk_title'), box, { side: 'end' });
    const own = (book.notes || []).map((c) => ({ id: 'c' + c.id, fixed: true, color: '', quote: c.quote || '', note: c.body, created: Date.parse(c.at), place: c.block && r.order[c.block] !== undefined ? { from: [c.block, Math.max(0, (r.texts[r.order[c.block]]?.[1] || '').indexOf(c.quote || ''))] } : null }));
    const all = () => [...sorted(), ...own].sort((a, b) => (a.place ? r.order[a.place.from[0]] : 1e9) - (b.place ? r.order[b.place.from[0]] : 1e9) || (a.place?.from[1] || 0) - (b.place?.from[1] || 0)).filter((m) => !filter || (filter === 'note' ? m.note : m.color === filter));
    const partName = (m) => (m.place ? r.parts[r.home[m.place.from[0]]].title : '');
    const asText = () => marksText(book.title, book.author, all().map((m) => ({ ...m, part: partName(m) })));
    const card = (m) => {
      const go = m.place ? () => { d.hide(); const p = m.place.from; r.jump(() => r.openPart(r.home[p[0]], () => r.pageOf(p[0], p[1]))); } : null;
      const menu = m.fixed ? null : dropBtn('ellipsis-vertical', t('more'), () => [['pencil', t(m.note ? 'mk_edit' : 'mk_note'), () => write(m)], ['copy', t('copy'), () => copyText(m.quote)], '-', ['trash', t('delete'), () => remove(m), { danger: true }]], { caret: false, placement: 'bottom-end', size: 'sm' });
      return h('div.mkcard', { style: m.color ? `--c:rgb(${rgbOf(m.color)})` : null }, h('div.mkbody', { role: go ? 'button' : null, tabindex: go ? 0 : null, onclick: go, onkeydown: go ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } } : null },
        m.quote ? h('span.mktext', m.quote) : null, m.note ? h('span.mknote', icon('sticky-note'), m.note) : null,
        h('small', [partName(m), m.place ? `${r.percentOf(m.place.from[0])}%` : t('mk_lost'), m.fixed ? t('mk_editor') : when(new Date(m.created).toISOString())].filter(Boolean).join(' · '))), menu);
    };
    refresh = () => {
      const any = marks.list().length + own.length, l = all();
      put(box, any ? h('div.prow.end', h('div.grow', select(t('mk_show'), [['', t('mk_all')], ...[...Object.keys(COLORS), ...new Set(marks.list().map((m) => m.color).filter(isHex))].map((c) => [c, nameOf(c)]), ['note', t('mk_with')]], filter, (v) => { filter = v; refresh(); })),
        dropBtn('download', t('mk_export'), () => [['copy', t('mk_copy'), () => copyText(asText())], ['file-down', t('mk_file'), () => download(new Blob([asText()], { type: 'text/markdown' }), fileName(`${book.title} - ${t('mk_title')}`, 'md'))]], { placement: 'bottom-end' })) : null, list);
      put(list, l.length ? l.map(card) : empty('highlighter', t(any ? 'no_match' : 'mk_none'), any ? '' : t('mk_none_t')), !any || S.user?.verified || book.memory ? null : h('p.muted.small', t('mk_here')));
    };
    refresh();
    d.addEventListener('sav-after-hide', (e) => { if (e.target === d) refresh = () => {}; });
  }

  const ready = marks.open().catch(() => {});
  return {
    ready, draw, hide, panel, add: (color) => { const x = selected(); if (!x) return false; add(x, color || last); hide(); return true; },
    note: () => { const x = selected(), m = x && markOf(x); if (!m) return false; hide(); write({ ...m, fresh: x.cloneRange() }); return true; },
    busy: () => !!bar || !!selected(),
    /** A click on the page: true when it was for a mark, or only closed the bar. */
    click(e) {
      if (e.composedPath().includes(bar)) return true;
      const hit = !selected() && at(e.clientX, e.clientY), had = !!bar;
      if (hit) { showBar(hit.range, hit.m); if (bar) bar.onMark = true; return true; }
      hide();
      return had;
    },
    sync: () => marks.sync(true),
    close() {
      hide();
      clearTimeout(timer);
      document.removeEventListener('selectionchange', onSelect);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      for (const k of [...Object.keys(COLORS), 'note']) CSS.highlights?.delete('sb-mark-' + k);
      marks.close();
    },
  };
}
