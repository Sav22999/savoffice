/**
 * SavSpreadsheets inside the other apps of SavOffice: "Insert from a spreadsheet" of SavDocuments, SavBooks and
 * SavPresentations import this file (../../savspreadsheets/assets/embed.js). It lists the workbooks of the person
 * (doc.list: same site, the cookie of the session goes with every request to /savspreadsheets/), computes the one picked
 * with the same engine as the app (formula.js) and gives back a range of cells as a table, or one of its charts.
 * Nothing of the app that imports it is used: plain DOM and SavComponents.
 *
 *   sheetsPanel(onpick, lang, {only})   the choice as an element, for a tab of a window; chartBlob(x): a chosen chart as a PNG
 *   pickSheet(lang)   a dialog: a workbook, one of its sheets, then a range or a chart. Resolves with one of
 *                       {kind: 'table', title, rows: [[text]], cells: [[{b, i, a, bg, c, n}]], head, src}
 *                       {kind: 'chart', title, type, labels, series: [{name, values}], svg, w, h, src}
 *                     or null. type: 'bar' | 'hbar' | 'stack' | 'line' | 'area' | 'pie' | 'donut' | 'scatter' | 'radar' (the
 *                     names SavDocuments and SavPresentations use); svg: the chart as SavSpreadsheets draws it.
 *   readSource(src)   the same thing read again from the workbook (src: what pickSheet gave), to refresh what was
 *                     inserted; throws {code: 'gone'} when the workbook, the sheet or the chart is not there any more.
 *   isSource(src)     whether a text is such a source ("<workbook>!<sheet id>!A1:C9" or "…!#<chart id>").
 */
import { colName, extent, key, normalize, parseRange, rangeStr, styleAt } from './model.js';
import { formatValue, loc } from './format.js';
import { Engine } from './formula.js';
import { chartData, chartSVG } from './chart.js';
import { loadWorld } from '../../assets/savoffice/worldmap.js';
import { miniSheet } from './thumbs.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

const BASE = new URL('../', import.meta.url).href; // the folder of SavSpreadsheets, wherever the page is
const MAX_ROWS = 200, MAX_COLS = 26;
const TYPES = { column: 'bar', bar: 'hbar', stacked: 'stack', percent: 'stack', combo: 'bar', line: 'line', area: 'area', pie: 'pie', donut: 'donut', scatter: 'scatter', radar: 'radar', funnel: 'funnel', map: 'map' };
const SRC = /^([A-Za-z0-9_-]{4,40})!([a-z0-9]{1,12})!(#[a-z0-9]{4,12}|[A-Z]{1,2}[1-9]\d{0,5}(?::[A-Z]{1,2}[1-9]\d{0,5})?)$/;
const T = {
  title: ['Insert from a spreadsheet', 'Inserisci da un foglio di calcolo'], none: ['No spreadsheets yet', 'Ancora nessun foglio di calcolo'], none_t: ['Make one in SavSpreadsheets, then come back here.', 'Creane uno in SavSpreadsheets, poi torna qui.'],
  off: ['SavSpreadsheets does not answer: sign in there and try again.', 'SavSpreadsheets non risponde: accedi lì e riprova.'], open: ['Open SavSpreadsheets', 'Apri SavSpreadsheets'], cancel: ['Cancel', 'Annulla'],
  back: ['All spreadsheets', 'Tutti i fogli di calcolo'], find: ['Search…', 'Cerca…'], range: ['Cells', 'Celle'], range_t: ['For example A1:D12. Empty: the whole sheet.', 'Per esempio A1:D12. Vuoto: tutto il foglio.'],
  head: ['First row as heading', 'Prima riga come intestazione'], table: ['Insert the table', 'Inserisci la tabella'], charts: ['Charts of this sheet', 'Grafici di questo foglio'], chart: ['Chart', 'Grafico'],
  empty: ['This sheet is empty.', 'Questo foglio è vuoto.'], no_charts: ['This sheet has no charts: make one in SavSpreadsheets, then come back here.', 'Questo foglio non ha grafici: creane uno in SavSpreadsheets, poi torna qui.'], bad: ['These cells do not exist: write them like A1:D12.', 'Queste celle non esistono: scrivile come A1:D12.'], more: ['… and {n} more rows', '… e altre {n} righe'], more1: ['… and one more row', '… e un’altra riga'],
  hint: ['What you insert stays linked to the spreadsheet: when it changes there, it is updated here too (or with «Refresh from the spreadsheet»).', 'Ciò che inserisci resta collegato al foglio di calcolo: quando cambia lì, si aggiorna anche qui (o con «Aggiorna dal foglio di calcolo»).'],
  cut: ['Only the first {r} rows and {c} columns go in.', 'Entrano solo le prime {r} righe e {c} colonne.'],
};
const tx = (k, lang, v = {}) => T[k][String(lang || '').startsWith('it') ? 1 : 0].replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '');
/** The picture of its empty state, drawn here: the app that shows the workbooks may not carry this icon, and one it lacks is
 * fetched from the icon set of SavComponents, which the CSP blocks (an empty tile). Registered when it is needed. */
const art = () => { window.Sav?.registerIcon?.('table', '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>'); return 'table'; };
const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v); } n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false)); return n; };
/** A day as people write it (19 Dec 2026, 19 dic 2026); '' when there is none. */
const day = (iso, lang) => { const d = iso ? new Date(iso) : null; return d && !isNaN(d) ? d.toLocaleDateString(String(lang || '').startsWith('it') ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
const get = (r, q = '') => fetch(BASE + 'api/?r=' + r + q, { credentials: 'same-origin', cache: 'no-store' }).then((x) => x.json());
const gone = () => Object.assign(new Error('gone'), { code: 'gone' });

export const isSource = (src) => typeof src === 'string' && SRC.test(src);

/** Map workbook id -> {v: its revision, title, gone} of the workbooks this person can open (../../assets/savoffice/links.js). */
export async function sheetVersions() {
  const r = await get('doc.list');
  if (!r.ok) throw Object.assign(new Error(r.error || 'server'), { code: r.error || 'server' });
  return new Map((r.docs || []).map((d) => [d.id, { v: d.rev, title: d.title, gone: !!(d.deleted || d.suspended) }]));
}

/** One workbook of the account, computed: {pid, title, book, value(sheet, key), text(sheet, r, c)} */
async function workbook(pid) {
  const g = await get('doc.get', '&quiet=1&doc=' + encodeURIComponent(pid));
  if (!g.ok) throw g.error === 'not_found' || g.error === 'forbidden' ? gone() : Object.assign(new Error(g.error || 'server'), { code: g.error || 'server' });
  const book = normalize(g.content), e = new Engine(book, book.settings?.lang), L = loc(book.settings?.lang || 'en');
  e.recalc();
  return { pid, rev: g.doc.rev, title: g.doc.title, book, value: (s, k) => e.value(s, k), text: (s, r, c) => { const k = key(r, c), v = e.value(s, k); return v === null ? '' : formatValue(v, styleAt(s, r, c, s.cells[k]).nf, L).text; } };
}

/** The cells of a sheet that hold something, as a range (null: nothing there). */
function used(s) {
  const x = extent(s);
  return x.r && x.c ? { r1: 1, c1: 1, r2: x.r, c2: x.c } : null;
}

/** A range of a sheet as a table of texts, without the hidden rows and columns. */
function tableOf(w, s, g) {
  const cols = [], rows = [], cells = [];
  for (let c = g.c1; c <= g.c2 && cols.length < MAX_COLS; c++) if (!s.cols[colName(c)]?.x) cols.push(c);
  let total = 0;
  for (let r = g.r1; r <= g.r2; r++) {
    if (s.rows[r]?.x) continue;
    total++;
    if (rows.length >= MAX_ROWS) continue;
    const texts = [], looks = [];
    for (const c of cols) {
      const k = key(r, c), cell = s.cells[k], st = styleAt(s, r, c, cell), v = w.value(s, k);
      texts.push(w.text(s, r, c));
      looks.push({ b: st.b ? 1 : 0, i: st.i ? 1 : 0, a: st.ha === 'c' ? 'c' : st.ha === 'r' || (!st.ha && typeof v === 'number') ? 'r' : st.ha === 'l' ? 'l' : '', bg: /^#[0-9a-f]{6}$/i.test(st.bg || '') ? st.bg : '', c: /^#[0-9a-f]{6}$/i.test(st.c || '') ? st.c : '', n: typeof v === 'number' ? 1 : 0 });
    }
    rows.push(texts); cells.push(looks);
  }
  // a first row of texts over rows that hold numbers, or a bold first row: the heading
  const first = cells[0] || [], head = rows.length > 1 && rows[0].some((x) => x !== '') && first.every((x, i) => !x.n || rows[0][i] === '') && (first.some((x) => x.b) || cells.slice(1).some((r) => r.some((x) => x.n)));
  return { kind: 'table', v: w.rev, title: w.title + ' · ' + s.name, rows, cells, head, total, wide: g.c2 - g.c1 + 1 > cols.length && cols.length === MAX_COLS, src: `${w.pid}!${s.id}!${rangeStr(g)}` };
}

/** A chart of a sheet: its numbers (for the charts the other apps draw themselves) and its drawing. */
function chartOf(w, s, ch) {
  const data = chartData(ch, (r, c) => w.value(s, key(r, c)), (r, c) => w.text(s, r, c));
  return { kind: 'chart', v: w.rev, title: ch.title || '', type: TYPES[ch.k] || 'bar', labels: data.cats, series: data.series.map((x) => ({ name: x.name, values: x.values.map((v) => v ?? 0) })), svg: chartSVG(ch, data, ch.w, ch.h, {}), w: ch.w, h: ch.h, src: `${w.pid}!${s.id}!#${ch.id}` };
}

export async function readSource(src) {
  const m = SRC.exec(String(src || ''));
  if (!m) throw gone();
  const w = await workbook(m[1]), s = w.book.sheets.find((x) => x.id === m[2]);
  if (!s) throw gone();
  if (m[3][0] === '#') { const ch = s.charts.find((x) => x.id === m[3].slice(1)); if (!ch) throw gone(); if (ch.k === 'map') await loadWorld(); return { ...chartOf(w, s, ch), v: w.rev }; }
  return { ...tableOf(w, s, parseRange(m[3])), v: w.rev };
}

const CSS = `.ss-embed{display:flex;flex-direction:column;gap:.7rem;min-height:16rem}.ss-embed .ss-list{display:flex;flex-direction:column;gap:.3rem;max-height:52vh;overflow:auto;padding:2px}
.ss-embed .ss-doc{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:.6rem;padding:.55rem .7rem;border-radius:.7rem;border:1px solid var(--sav-color-border,rgba(128,128,128,.25))}
.ss-embed .ss-doc:hover,.ss-embed .ss-doc:focus-visible{border-color:var(--sav-color-primary,#36c)}.ss-embed .ss-doc b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.ss-embed .ss-doc small{color:var(--sav-color-text-muted,#667);white-space:nowrap}
.ss-embed .ss-doc[hidden]{display:none}.ss-embed .ss-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(9rem,1fr));gap:.7rem;max-height:52vh;overflow:auto;padding:4px}.ss-embed .ss-grid .ss-doc{display:block;padding:0;overflow:hidden;border-radius:12px}
.ss-embed .ss-th{aspect-ratio:16/10;overflow:hidden;background:var(--sav-color-surface-2,rgba(128,128,128,.12));padding:8% 10% 0;display:grid}.ss-embed .ss-th>sav-icon{place-self:center;font-size:1.6rem;color:var(--sav-color-text-muted,#667)}
.ss-embed .ss-cap{display:flex;flex-direction:column;gap:.05rem;padding:.4rem .6rem .5rem}.ss-embed .ss-cap b{font-size:.85rem}.ss-embed .ss-cap small{font-size:.75rem}
.ss-embed .mini-wrap{width:100%;height:100%;overflow:hidden;border-radius:3px 3px 0 0;background:#fff;pointer-events:none;box-shadow:0 2px 10px rgb(30 40 20/.16),0 0 0 1px rgb(30 40 20/.08)}
.ss-embed table.mini{border-collapse:collapse;table-layout:fixed;font:400 9px/1.3 Inter,system-ui,sans-serif;color:#1c1c1c;background:#fff;width:max-content;margin:0}.ss-embed table.mini td{border:1px solid #e5eadf;padding:0 3px;height:14px;white-space:nowrap;overflow:hidden;text-overflow:clip;max-width:0}.ss-embed table.mini.nogrid td{border-color:transparent}
.ss-embed .ss-tabs{--sav-tab-padding:0;min-width:0}.ss-embed .ss-back{display:grid;justify-items:start;gap:.15rem}.ss-embed .ss-back b{max-width:100%;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:1.05rem}.ss-embed .ss-row{display:flex;gap:.7rem;align-items:flex-end;flex-wrap:wrap}.ss-embed .ss-row>sav-switch{min-height:2rem;display:inline-flex;align-items:center}.ss-embed .ss-hint{margin-top:-.6rem}.ss-embed .ss-row sav-input{flex:1 1 11rem;min-width:0}
.ss-embed .ss-prev{overflow:auto;max-height:15rem;border:1px solid var(--sav-color-border,rgba(128,128,128,.25));border-radius:.6rem}.ss-embed .ss-prev table{border-collapse:collapse;font-size:.8rem;min-width:100%}
.ss-embed .ss-prev td,.ss-embed .ss-prev th{border:1px solid var(--sav-color-border,rgba(128,128,128,.22));padding:.22rem .5rem;white-space:nowrap;max-width:14rem;overflow:hidden;text-overflow:ellipsis;text-align:left}
.ss-embed .ss-prev th{background:var(--sav-color-surface-2,rgba(128,128,128,.12));font-weight:700}.ss-embed .ss-prev .r{text-align:right}.ss-embed .ss-prev .c{text-align:center}
.ss-embed .ss-note{color:var(--sav-color-text-muted,#667);font-size:.82rem;margin:0}.ss-embed h4{margin:.3rem 0 0;font-size:.9rem}
.ss-embed .ss-charts{display:grid;grid-template-columns:repeat(auto-fill,minmax(11rem,1fr));gap:.6rem}.ss-embed .ss-chart{all:unset;box-sizing:border-box;cursor:pointer;border:1px solid var(--sav-color-border,rgba(128,128,128,.25));border-radius:.7rem;padding:.35rem;background:#fff;display:block}
.ss-embed .ss-chart:hover,.ss-embed .ss-chart:focus-visible{border-color:var(--sav-color-primary,#36c)}.ss-embed .ss-chart svg{display:block;width:100%;height:auto}`;

/**
 * The same choice as an element, for a tab of a window of the app: onpick(what was chosen) each time. opt.only: 'chart' for
 * the apps that take pictures only (the cells of a sheet are not offered).
 */
export function sheetsPanel(onpick, lang = document.documentElement.lang, opt = {}) {
  {
    const chartsOnly = opt.only === 'chart';
    if (!document.getElementById('ss-embed-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'ss-embed-css', textContent: CSS }));
    const box = el('div', { class: 'ss-embed' }, skeleton('cards', { n: 4, head: false }));
    const add = el('sav-button', { size: 'sm', variant: 'primary', appearance: 'solid', hidden: true }, tx('table', lang));
    const done = (x) => onpick(x);
    const empty = (k, k2) => box.replaceChildren(el('sav-empty-state', { icon: art(), heading: tx(k, lang), text: k2 ? tx(k2, lang) : '' }, el('sav-button', { href: BASE, target: '_blank', appearance: 'outline', size: 'sm' }, tx('open', lang))));
    let take = null; // what «Insert the table» does now
    add.addEventListener('click', () => take?.());

    function list() {
      add.hidden = true; take = null;
      box.replaceChildren(skeleton('cards', { n: 4, head: false }));
      get('doc.list').then((r) => {
        if (!r.ok) return empty('off');
        const docs = (r.docs || []).filter((x) => !x.deleted && !x.deleted_at && !x.trashed);
        if (!docs.length) return empty('none', 'none_t');
        const q = el('sav-input', { type: 'search', size: 'sm', clearable: true, placeholder: tx('find', lang), autocomplete: 'off' });
        // a card for each workbook with the beginning of its first sheet, as in the home of SavSpreadsheets: the previews are
        // asked only for the cards that are seen, 24 at a time
        const wanted = new Map();
        let pvT = 0;
        const ask = async () => {
          const ids = [...wanted.keys()].slice(0, 24);
          if (!ids.length) return;
          const at = ids.map((id) => [id, wanted.get(id)]);
          ids.forEach((id) => wanted.delete(id));
          let got = {};
          try { got = (await get('doc.previews', '&ids=' + ids.map(encodeURIComponent).join(','))).previews || {}; } catch { /* the icon stays */ }
          for (const [id, th] of at) if (got[id]) { try { th.replaceChildren(miniSheet(got[id])); } catch { /* a preview it cannot draw: the icon */ } }
          if (wanted.size) ask();
        };
        const seen = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { seen.unobserve(e.target); wanted.set(e.target.dataset.id, e.target); } clearTimeout(pvT); pvT = setTimeout(ask, 60); }, { rootMargin: '200px' });
        const rows = docs.map((x) => {
          const th = el('div', { class: 'ss-th', 'data-id': x.id }, el('sav-icon', { name: 'table' }));
          const b = el('button', { type: 'button', class: 'ss-doc', title: x.title }, th, el('div', { class: 'ss-cap' }, el('b', {}, x.title || '—'), el('small', {}, day(x.updated || x.updated_at, lang))));
          b.addEventListener('click', () => { seen.disconnect(); book(x.id); });
          seen.observe(th);
          return [b, String(x.title || '').toLowerCase()];
        });
        const filter = () => { const v = String(q.value || '').trim().toLowerCase(); for (const [b, n] of rows) b.hidden = !!v && !n.includes(v); };
        q.addEventListener('input', filter); q.addEventListener('sav-clear', () => setTimeout(filter));
        box.replaceChildren(q, el('div', { class: 'ss-grid' }, rows.map((x) => x[0])), el('p', { class: 'ss-note' }, tx('hint', lang)));
      }).catch(() => empty('off'));
    }

    async function book(pid) {
      box.replaceChildren(skeleton('table', { n: 6, head: false }));
      let w;
      try { w = await workbook(pid); if (w.book.sheets.some((x) => x.charts.some((ch) => ch.k === 'map'))) await loadWorld(); } catch { return empty('off'); }
      const sheets = w.book.sheets.filter((s) => !s.hidden);
      let cur = sheets[0] || w.book.sheets[0], head = null;
      const tabs = el('sav-tabs', { appearance: 'pills', class: 'ss-tabs' }), range = el('sav-input', { label: tx('range', lang), size: 'sm', autocomplete: 'off', spellcheck: 'false' });
      tabs.addEventListener('sav-tab-show', (e) => { const s = sheets.find((x) => x.id === e.detail?.name); if (s && s !== cur) sheet(s); });
      const headSw = el('sav-switch', { size: 'sm' }, tx('head', lang)), prev = el('div', { class: 'ss-prev' }), note = el('p', { class: 'ss-note' }), charts = el('div');
      const now = () => { const v = String(range.value || '').trim().toUpperCase(); return v ? parseRange(v) : used(cur); };
      const table = () => { const g = now(); if (!g) return null; const x = tableOf(w, cur, g); if (head !== null) x.head = head; return x; };
      function paint() {
        const g = now(), x = g && tableOf(w, cur, g);
        add.hidden = chartsOnly; add.disabled = !x || !x.rows.length;
        if (!x) { prev.replaceChildren(el('p', { class: 'ss-note', style: 'padding:.8rem' }, tx(String(range.value || '').trim() ? 'bad' : 'empty', lang))); note.textContent = ''; headSw.hidden = true; return; }
        headSw.hidden = false;
        const h1 = head === null ? x.head : head;
        headSw.checked = h1;
        prev.replaceChildren(el('table', {}, x.rows.slice(0, 9).map((r, y) => el('tr', {}, r.map((v, i) => el(y === 0 && h1 ? 'th' : 'td', { class: x.cells[y][i].a === 'r' ? 'r' : x.cells[y][i].a === 'c' ? 'c' : null }, v))))));
        note.textContent = [x.rows.length > 9 ? tx(x.total - 9 === 1 ? 'more1' : 'more', lang, { n: x.total - 9 }) : '', x.total > MAX_ROWS || x.wide ? tx('cut', lang, { r: MAX_ROWS, c: MAX_COLS }) : ''].filter(Boolean).join(' ');
      }
      function sheet(s) {
        cur = s; head = null; range.value = '';
        tabs.setAttribute('active', cur.id);
        tabs.replaceChildren(...sheets.map((x) => el('sav-tab', { name: x.id, label: x.name, active: x === cur })));
        charts.replaceChildren(...(chartsOnly && !cur.charts.length ? [el('p', { class: 'ss-note' }, tx('no_charts', lang))] : cur.charts.length ? [el('h4', {}, tx('charts', lang)), el('div', { class: 'ss-charts' }, cur.charts.map((ch) => { const x = chartOf(w, cur, ch), b = el('button', { type: 'button', class: 'ss-chart', title: ch.title || tx('chart', lang) }); b.innerHTML = x.svg; b.querySelector('svg')?.removeAttribute('width'); b.querySelector('svg')?.removeAttribute('height'); b.addEventListener('click', () => done(x)); return b; }))] : []));
        paint();
      }
      range.addEventListener('input', paint);
      range.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); take?.(); } });
      headSw.addEventListener('change', () => { head = headSw.checked; paint(); });
      take = () => { const x = table(); if (x?.rows.length) done(x); };
      box.replaceChildren(el('div', { class: 'ss-back' }, el('sav-button', { size: 'sm', appearance: 'ghost', variant: 'neutral', icon: 'arrow-left', onclick: list }, tx('back', lang)), el('b', {}, w.title)),
        ...(sheets.length > 1 ? [tabs] : []), ...(chartsOnly ? [] : [el('div', { class: 'ss-row' }, range, headSw, add), el('p', { class: 'ss-note ss-hint' }, tx('range_t', lang)), prev, note]), charts);
      sheet(cur);
    }

    list();
    return box;
  }
}

export function pickSheet(lang = document.documentElement.lang, opt = {}) {
  return new Promise((resolve) => {
    let out = null;
    const d = el('sav-dialog', { label: tx('title', lang), style: '--width:min(46rem, calc(100vw - 2rem))', 'sheet-on-mobile': true }, sheetsPanel((x) => { out = x; d.hide(); }, lang, opt),
      el('sav-button', { slot: 'footer', appearance: 'outline', variant: 'neutral', onclick: () => d.hide() }, tx('cancel', lang)));
    d.addEventListener('sav-after-hide', (e) => { if (e.target !== d) return; d.remove(); resolve(out); });
    document.body.append(d);
    customElements.whenDefined('sav-dialog').then(() => d.show());
  });
}

/** A chart that was chosen as a picture (PNG, at most 2400 pixels wide): for the apps that keep pictures, not charts. */
export function chartBlob(x) {
  return new Promise((ok, no) => {
    const im = new Image(), k = Math.min(3, 2400 / x.w);
    im.onload = () => { const c = document.createElement('canvas'); c.width = Math.round(x.w * k); c.height = Math.round(x.h * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.toBlob((b) => (b ? ok(b) : no(new Error('png'))), 'image/png'); };
    im.onerror = () => no(new Error('svg'));
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(x.svg);
  });
}
