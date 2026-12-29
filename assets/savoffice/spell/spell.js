/**
 * SavOffice.spell — the checker of what is written, in every app of the suite: wrong words underlined in red, grammar in blue,
 * style in amber, each kind switched on or off by itself. Nothing leaves this device: the dictionaries are files of the site
 * (dict/), the rules are rules.js, the work is done in worker.js.
 *
 * ../savoffice.js loads this file the first time a person writes in a text with a format (contenteditable, unless it says
 * spellcheck="false"), and calls attach(). An app that wants the marks before that, or another language than the page's:
 *   const s = await SavOffice.spell.attach(element, { lang: () => 'it' });  s.check()  s.list  s.next()  s.stop()
 *   element.addEventListener('so-spell', (e) => e.detail.n)   how many there are now
 *   SavOffice.spell.settings()   the window of the choices, the same for all the apps, kept with the account
 *
 * The marks are painted with the highlights of CSS: the text of the app is never touched (nothing to clean, save or undo). A
 * browser without them keeps its own checker, as before. The language is the one given, but a paragraph clearly in another one
 * is checked in that one.
 */
import { guess } from './rules.js';

const IT = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
const T = {
  title: ['Spelling and grammar', 'Ortografia e grammatica'], menu: ['Spelling and grammar…', 'Ortografia e grammatica…'],
  on: ['Check while I write', 'Controlla mentre scrivo'], on_t: ['In every app of SavOffice with formatted text. What you write does not leave this device.', 'In tutte le app di SavOffice in cui si scrive un testo con formattazione. Quello che scrivi non esce da questo dispositivo.'],
  spelling: ['Spelling', 'Ortografia'], spelling_t: ['Words that are not in the dictionary, underlined in red', 'Parole che non sono nel dizionario, sottolineate in rosso'],
  grammar: ['Grammar', 'Grammatica'], grammar_t: ['“a apple”, “they was”, “could of”, underlined in blue', '«qual’è», «se avrei», «un’altro», sottolineati in blu'],
  style: ['Style and punctuation', 'Stile e punteggiatura'], style_t: ['Words written twice, spaces in the wrong place, underlined in amber', 'Parole doppie, spazi fuori posto, sottolineati in ambra'],
  ai: ['Rewrite with local AI', 'Riscrivi con l’AI locale'], ai_t: ['In the menu of the selected text: improve, rephrase, expand, shorten. It needs Ollama on this computer', 'Nel menu del testo selezionato: migliora, riformula, espandi, riduci. Serve Ollama su questo computer'],
  langs: ['Languages', 'Lingue'], langs_t: ['Each paragraph is checked in its own language. Choose the ones you write in.', 'Ogni paragrafo è controllato nella sua lingua. Scegli quelle in cui scrivi.'],
  mine: ['Your dictionary', 'Il tuo dizionario'], mine_t: ['Words you added: they are never marked.', 'Le parole che hai aggiunto: non vengono mai segnate.'], mine_none: ['No word yet. Add one from the menu of a marked word, or here.', 'Ancora nessuna. Aggiungine una dal menu di una parola segnata, o qui.'], mine_add: ['Add a word', 'Aggiungi una parola'], add_go: ['Add', 'Aggiungi'],
  close: ['Done', 'Fine'], add: ['Add to the dictionary', 'Aggiungi al dizionario'], ignore: ['Ignore', 'Ignora'], ignore_all: ['Ignore in this text', 'Ignora in questo testo'], none: ['No suggestion', 'Nessun suggerimento'], remove: ['Remove', 'Togli'], unknown: ['Not in the dictionary', 'Non è nel dizionario'],
  added: ['Added to your dictionary.', 'Aggiunta al tuo dizionario.'], old: ['This browser cannot show the marks: it keeps its own checker of the spelling.', 'Questo browser non può mostrare i segni: resta il suo correttore.'], label: ['Suggestions', 'Suggerimenti'], settings: ['Settings', 'Impostazioni'],
};
const tx = (k) => T[k][IT() ? 1 : 0];
const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v); } n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false)); return n; };

// the languages with a dictionary: the files of dict/ (made by build.mjs) and their name
export const LANGS = { it: ['Italiano', ['it']], en: ['English', ['en-us', 'en-gb']], fr: ['Français', ['fr']], de: ['Deutsch', ['de']], es: ['Español', ['es']], pt: ['Português', ['pt-pt', 'pt-br']], nl: ['Nederlands', ['nl']], pl: ['Polski', ['pl']], ro: ['Română', ['ro']] };
const DICTS = 1; // up by one when a file of dict/ changes: it is asked again

const ICONS = {
  'spell-check': '<path d="m6 16 6-12 6 12"/><path d="M8 12h8"/><path d="m16 20 2 2 4-4"/>', 'book-plus': '<path d="M12 7v6"/><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/><path d="M9 10h6"/>',
  'eye-off': '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
  check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', 'settings-2': '<path d="M14 17H5"/><path d="M19 7h-9"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
};
const CSS_TEXT = `::highlight(so-spelling){text-decoration:underline wavy #d92d20;text-decoration-thickness:1px;text-underline-offset:.18em}
::highlight(so-grammar){text-decoration:underline wavy #2563eb;text-decoration-thickness:1px;text-underline-offset:.18em}
::highlight(so-style){text-decoration:underline wavy #b7791f;text-decoration-thickness:1px;text-underline-offset:.18em}
@media print{::highlight(so-spelling),::highlight(so-grammar),::highlight(so-style){text-decoration:none}}
.so-sp{position:fixed;z-index:2147483000;max-width:min(22rem,calc(100vw - 1rem));box-sizing:border-box;padding:.5rem;border-radius:12px;background:var(--sav-color-surface,#fff);color:var(--sav-color-text,#1a1a1a);border:1px solid var(--sav-color-border,#d9dde1);box-shadow:0 10px 30px rgb(0 0 0 / .18);font:400 .875rem/1.4 var(--sav-font-family,system-ui,sans-serif)}
.so-sp p{margin:.1rem .35rem .45rem;color:var(--sav-color-text-muted,#667)}.so-sp-w{display:flex;flex-wrap:wrap;gap:.35rem}.so-sp-f{display:flex;gap:.15rem;margin-top:.4rem;padding-top:.35rem;border-top:1px solid var(--sav-color-border,#e3e6e9)}.so-sp-f>:last-child{margin-inline-start:auto}
.so-sps{display:grid;gap:1.1rem}.so-sps-r{display:flex;gap:1rem;align-items:center;justify-content:space-between}.so-sps-r>div{min-width:0}.so-sps-r b,.so-sps h3{display:block;font-weight:600;font-size:.95rem;margin:0}.so-sps small,.so-sps p{color:var(--sav-color-text-muted,#667);font-size:.82rem;line-height:1.45;margin:.1rem 0 0;display:block}
.so-sps section{display:grid;gap:.75rem;border-top:1px solid var(--sav-color-border,#e3e6e9);padding-top:1rem}.so-sps-l{display:flex;flex-wrap:wrap;gap:.4rem}.so-sps-g{gap:.6rem 1.1rem}.so-sps-a{display:flex;gap:.5rem;align-items:center}.so-sps-a sav-input{flex:1;min-width:0}`;
const CAN = typeof Highlight === 'function' && !!globalThis.CSS?.highlights;
let dressed = false;
function dress() {
  if (dressed) return;
  dressed = true;
  document.head.append(el('style', { id: 'so-spell-css' }, CSS_TEXT));
  for (const [k, v] of Object.entries(ICONS)) window.Sav?.registerIcon?.('so-sp-' + k, v);
}

// ------------------------------------------------------------------ the choices: of this browser, and of the account when there is one

const KEY = 'savoffice-spell';
const KINDS = ['spelling', 'grammar', 'style'];
const clean = (x) => {
  const o = x && typeof x === 'object' ? x : {};
  return { on: o.on !== false, spelling: o.spelling !== false, grammar: o.grammar !== false, style: o.style !== false, ai: o.ai !== false,
    langs: Array.isArray(o.langs) ? o.langs.filter((l) => LANGS[l]) : null, words: Array.isArray(o.words) ? [...new Set(o.words.filter((w) => typeof w === 'string' && w && w.length <= 60))].slice(0, 2000) : [] };
};
let P = clean((() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } })());
let mine = new Set(P.words);
const norm = (w) => w.toLowerCase().replace(/’/g, "'").replace(/'$/, '');
/** The languages looked for: the ones chosen, or the one of the app and English. */
const among = () => P.langs?.length ? P.langs : [...new Set([(document.documentElement.lang || 'en').slice(0, 2), 'it', 'en'])].filter((l) => LANGS[l]);

const api = (r) => new URL('../../../savschedules/api/?r=' + r, import.meta.url).href;
const DUE = KEY + '-due'; // chosen here and not yet with the account: a page closed at once, no connection
const due = (x) => { try { if (x === undefined) return !!localStorage.getItem(DUE); if (x) localStorage.setItem(DUE, x); else localStorage.removeItem(DUE); } catch { /* private mode */ } return false; };
let csrf = null, asked = null, guest = false;
/** What the account has, once a page. */
const pull = () => (asked ||= fetch(api('suite.spell'), { credentials: 'same-origin', cache: 'no-store' }).then((r) => r.json()).then((d) => {
  csrf = d?.csrf || null;
  if (!csrf) { guest = d?.ok === true; if (guest) due(''); return; }
  if (due() && d.spell && typeof d.spell === 'object') { P = clean({ ...P, words: [...P.words, ...clean(d.spell).words.filter((w) => !dropped().includes(w))] }); keep(); }
  else if (d.spell && typeof d.spell === 'object' && Object.keys(d.spell).length) { const got = clean(d.spell); if (JSON.stringify(got) !== JSON.stringify(P)) { P = got; keep(false); } }
  else if (localStorage.getItem(KEY)) push(); // chosen before signing in: the account takes it
}).catch(() => {}));
let pushT = null;
const send = () => {
  clearTimeout(pushT); pushT = null;
  if (!csrf) return;
  const body = JSON.stringify({ spell: P }), sent = P;
  fetch(api('suite.spell.set'), { method: 'POST', credentials: 'same-origin', cache: 'no-store', keepalive: body.length < 60000, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body })
    .then((x) => { if (x.ok && sent === P) due(''); }).catch(() => { /* the next page sends it */ });
};
const push = () => { clearTimeout(pushT); pushT = setTimeout(send, 600); };
addEventListener('pagehide', () => { if (pushT) send(); });
/** The words taken out of the dictionary here and not yet from the account's. */
const dropped = () => { try { return JSON.parse(localStorage.getItem(DUE) || '[]'); } catch { return []; } };
function keep(up = true) {
  mine = new Set(P.words);
  try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { /* private mode: for this page */ }
  if (up) push();
  told.clear();
  for (const s of all) s.fresh();
}
export const prefs = () => structuredClone(P);
export function set(x) {
  const was = P.words;
  P = clean({ ...P, ...x });
  if (!guest) due(JSON.stringify([...new Set([...dropped(), ...was])].filter((w) => !P.words.includes(w))));
  keep();
}
addEventListener('storage', (e) => { if (e.key !== KEY) return; try { P = clean(JSON.parse(e.newValue || '{}')); } catch { return; } mine = new Set(P.words); told.clear(); for (const s of all) s.fresh(); });

// ------------------------------------------------------------------ the worker, and the dictionaries

let calls = 0, helper = null;
const waits = new Map();
/** The one that judges: a worker, or the same code in the page when a worker cannot start. */
const judge = () => (helper ||= new Promise((ok, no) => {
  const here = async () => { let j; try { j = await import('./judge.js'); } catch (e) { helper = null; no(e); return; } ok((m) => Promise.resolve(m.op === 'learn' ? j.learn(m.lang, m.files) || true : m.op === 'judge' ? ((w) => m.texts.map(([t, l]) => j.judge(t, l, m.on, w)))(new Set(m.mine)) : j.knows(m.lang) ? j.near(m.word, m.lang) : [])); };
  let w, up = false;
  try { w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch { here(); return; }
  w.onmessage = ({ data }) => {
    if (data.id === 0) { up = true; stock(); ok((m) => new Promise((yes, no) => { const id = ++calls; waits.set(id, [yes, no]); w.postMessage({ ...m, id }); })); return; }
    const x = waits.get(data.id);
    waits.delete(data.id);
    if (data.error) x?.[1](new Error(data.error)); else x?.[0](data.r);
  };
  w.onerror = () => { if (up) return; w.terminate(); here(); };
}));

/** The files of the worker asked by the page too: so the app keeps them for when there is no connection. */
const stock = () => { if (navigator.serviceWorker?.controller) setTimeout(() => { for (const f of ['judge.js', 'engine.js', 'words.js', 'worker.js']) fetch(new URL('./' + f, import.meta.url)).catch(() => {}); }, 3000); };

const STORE = 'savoffice-dict-' + DICTS;
async function file(name) {
  const url = new URL(`./dict/${name}.dict?v=${DICTS}`, import.meta.url).href;
  const box = await caches?.open(STORE).catch(() => null);
  let r = await box?.match(url).catch(() => null);
  if (!r) {
    r = await fetch(url);
    if (!r.ok) throw new Error('dict ' + name);
    box?.put(url, r.clone()).catch(() => {});
    caches?.keys().then((k) => k.filter((x) => x.startsWith('savoffice-dict-') && x !== STORE).forEach((x) => caches.delete(x))).catch(() => {});
  }
  let data = await r.arrayBuffer();
  const b = new Uint8Array(data, 0, 2);
  if (b[0] === 0x1f && b[1] === 0x8b) data = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return new TextDecoder().decode(data).split('\u0000');
}
const loads = {};
/** The dictionary of a language, once a page. False when it cannot be had (no connection, and never used before). */
const learn = (l) => (loads[l] ||= Promise.all(LANGS[l][1].map(file)).then(async (files) => { await (await judge())({ op: 'learn', lang: l, files }); return true; }).catch(() => { delete loads[l]; return false; }));

// ------------------------------------------------------------------ the text of an element

const BLOCKS = 'P,LI,H1,H2,H3,H4,H5,H6,TD,TH,DIV,BLOCKQUOTE,FIGCAPTION,DT,DD,SECTION,ARTICLE,CAPTION,UL,OL,TABLE,TR,TBODY,FIGURE'.split(',');
const isBlock = new Set(BLOCKS);
const SKIP = 'pre,code,kbd,samp,script,style,svg,math,textarea,sav-icon,[contenteditable="false"],[data-so-nospell],[translate="no"]';
/** Its paragraphs: [{text, nodes: [[node, where it starts]]}]. A line break is a new line of the same paragraph. */
function paragraphs(root) {
  const out = [];
  let cur = null, of = null;
  const end = () => { if (cur?.text.trim()) out.push(cur); cur = null; };
  (function go(n) {
    for (let c = n.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) { if (!c.data) continue; cur ||= { text: '', nodes: [] }; cur.nodes.push([c, cur.text.length]); cur.text += c.data; continue; }
      if (c.nodeType !== 1) continue;
      if (c.matches(SKIP)) { if (cur) cur.text += '\ufffc'; continue; } // something there, not a word
      if (c.localName === 'br') { if (cur) cur.text += '\n'; continue; }
      if (isBlock.has(c.tagName)) { end(); go(c); end(); } else go(c);
    }
  })(root, of);
  end();
  return out;
}
/** A piece of a paragraph as a range of the document. */
function range(p, from, to) {
  const at = (x, last) => { for (let i = p.nodes.length - 1; i >= 0; i--) { const [n, s] = p.nodes[i]; if (last ? x > s : x >= s) return [n, Math.min(x - s, n.data.length)]; } return [p.nodes[0][0], 0]; };
  const r = document.createRange(), a = at(from, false), b = at(to, true);
  try { r.setStart(...a); r.setEnd(...b); } catch { return null; }
  return r;
}

// ------------------------------------------------------------------ one text being checked

const all = new Set();
const told = new Map(); // language + text → what is wrong in it: a paragraph is judged again only when it changes
const byKind = {};
function paint() {
  if (!CAN) return;
  for (const s of [...all]) if (!s.root.isConnected) s.leave(); // a text box closed, a page left
  for (const k of KINDS) { byKind[k] ||= new Highlight(); byKind[k].clear(); globalThis.CSS.highlights.set('so-' + k, byKind[k]); }
  for (const s of all) for (const x of s.list) if (!x.held) byKind[x.kind].add(x.range);
}

const misses = (l) => l.filter((x) => x.kind === 'spelling').length;
const strange = (p, l) => { const n = misses(l); return n > 0 && n / (p.text.match(/\p{L}{2,}/gu) || [1]).length >= 0.4; };

class Watch {
  constructor(root, o = {}) {
    this.root = root;
    this.o = o;
    this.list = [];
    this.skip = new Set(); // ignored in this text, until the page is closed
    this.typing = false;
    this.native = root.spellcheck;
    this.run = 0;
    this.mo = new MutationObserver(() => this.later());
    this.mo.observe(root, { childList: true, subtree: true, characterData: true });
    this.on = { input: () => { this.typing = true; hide(); }, blur: () => { this.still(); setTimeout(() => { if (!this.root.isConnected) paint(); }, 400); }, keydown: (e) => { if (/^(?:Arrow|Home|End|Page|Escape|Tab)/.test(e.key)) this.still(); }, pointerdown: () => { hide(); this.still(); }, click: (e) => this.pressed(e) };
    for (const [k, f] of Object.entries(this.on)) root.addEventListener(k, f, k === 'blur');
    all.add(this);
    this.check();
  }

  leave() {
    this.mo.disconnect();
    for (const [k, f] of Object.entries(this.on)) this.root.removeEventListener(k, f, k === 'blur');
    clearTimeout(this.t);
    all.delete(this);
    if (this.root.__soSpell === this) delete this.root.__soSpell;
    this.root.spellcheck = this.native;
  }
  stop() { this.leave(); paint(); }

  get active() { return P.on && KINDS.some((k) => P[k]) && this.root.isContentEditable; }
  /** The person moved on: the word just written is judged too. */
  still() { if (!this.typing) return; this.typing = false; this.hold(); paint(); }
  /** The choices changed. */
  fresh() { hide(); this.check(); }
  later() { clearTimeout(this.t); this.t = setTimeout(() => this.check(), Math.min(1500, 260 + this.list.length / 4)); }

  async check() {
    clearTimeout(this.t);
    if (!this.root.isConnected) { this.stop(); return; }
    const run = ++this.run;
    if (!this.active) { this.root.spellcheck = this.native && P.on; this.done([]); return; }
    const main = String(this.o.lang?.() || this.root.lang || this.root.closest('[lang]')?.lang || 'en').slice(0, 2).toLowerCase(), langs = [...new Set([main, ...among()])].filter((l) => LANGS[l]);
    const ps = paragraphs(this.root), ask = [], most = guess(ps.slice(0, 400).map((p) => p.text).join('\n'), main, langs); // the language of most of it: for the short lines
    for (const p of ps) { p.lang = guess(p.text, most, langs); p.key = p.lang + '\u0001' + p.text; }
    const use = [...new Set([most, ...ps.map((p) => p.lang)])].filter((l) => LANGS[l]);
    const got = new Set((await Promise.all(use.map(async (l) => (!P.spelling || (await learn(l)) ? l : null)))).filter(Boolean));
    if (run !== this.run) return;
    // the browser's own checker only when this one has no dictionary for the text
    this.root.spellcheck = P.spelling && this.native && (!LANGS[most] || !got.has(most));
    for (const p of ps) if (!told.has(p.key) && !ask.some((a) => a.key === p.key)) ask.push(p);
    if (ask.length) {
      const work = await judge().catch(() => null), on = { spelling: P.spelling, grammar: P.grammar, style: P.style }, words = [...mine];
      if (!work) return; // no connection, and never used before
      for (let i = 0; i < ask.length; i += 60) {
        const some = ask.slice(i, i + 60), r = await work({ op: 'judge', texts: some.map((p) => [p.text, p.lang]), on, mine: words }).catch(() => null);
        if (run !== this.run) return;
        if (r) some.forEach((p, k) => { if (got.has(p.lang) || !LANGS[p.lang]) told.set(p.key, r[k]); });
        if (r) await this.other(some.filter((p, k) => got.has(p.lang) && strange(p, r[k])), langs, { work, on, words });
        if (run !== this.run) return;
      }
      if (told.size > 6000) for (const k of [...told.keys()].slice(0, 3000)) told.delete(k);
    }
    const list = [];
    for (const p of ps) for (const x of told.get(p.key) || []) {
      const word = p.text.slice(x.from, x.to);
      if (this.skip.has(x.id + ':' + norm(word))) continue;
      const rg = range(p, x.from, x.to);
      if (rg) list.push({ ...x, word, lang: told.get(p.key).lang || p.lang, range: rg });
    }
    this.done(list);
  }

  /** A line where too many words are wrong is likely in another language (too short to tell from its small words): the one of
   *  the languages chosen where fewer are. */
  async other(ps, langs, { work, on, words }) {
    for (const l of ps.length ? langs : []) {
      const some = ps.filter((p) => p.lang !== l);
      if (!some.length || !(await learn(l))) continue;
      const r = await work({ op: 'judge', texts: some.map((p) => [p.text, l]), on, mine: words }).catch(() => null);
      r?.forEach((x, k) => { if (misses(x) * 2 <= misses(told.get(some[k].key) || [])) told.set(some[k].key, Object.assign(x, { lang: l })); });
    }
  }

  done(list) {
    this.list = list;
    this.hold();
    paint();
    const n = list.length;
    if (n !== this.n) { this.n = n; this.root.dispatchEvent(new CustomEvent('so-spell', { bubbles: true, detail: { n } })); }
  }

  /** The word being written is not marked until it is finished. */
  hold() {
    const s = getSelection(), n = this.typing && s?.isCollapsed ? s.anchorNode : null;
    for (const x of this.list) { x.held = false; if (n) try { x.held = x.range.isPointInRange(n, s.anchorOffset); } catch { /* gone from the document */ } }
  }

  /** The mark under a point of the window. */
  at(x, y) {
    const c = document.caretPositionFromPoint?.(x, y), r = c ? null : document.caretRangeFromPoint?.(x, y), [n, o] = c ? [c.offsetNode, c.offset] : r ? [r.startContainer, r.startOffset] : [];
    if (!n || !this.root.contains(n)) return null;
    return this.list.find((m) => { try { return m.range.isPointInRange(n, o) && [...m.range.getClientRects()].some((q) => x >= q.left - 3 && x <= q.right + 3 && y >= q.top - 3 && y <= q.bottom + 4); } catch { return false; } }) || null;
  }

  pressed(e) {
    if (e.button || e.shiftKey || e.ctrlKey || e.metaKey || !getSelection()?.isCollapsed) return;
    const m = this.at(e.clientX, e.clientY);
    if (m) show(this, m);
  }

  /** To the next one after the caret (and round again): it is shown with its suggestions. */
  next() {
    if (!this.list.length) return null;
    const s = getSelection(), r = s?.rangeCount && this.root.contains(s.anchorNode) ? s.getRangeAt(0) : null;
    const m = (r && this.list.find((x) => { try { return x.range.compareBoundaryPoints(Range.START_TO_START, r) > 0; } catch { return false; } })) || this.list[0];
    this.root.focus({ preventScroll: true });
    s.removeAllRanges();
    const c = document.createRange();
    c.setStart(m.range.startContainer, m.range.startOffset);
    s.addRange(c);
    (m.range.startContainer.parentElement || this.root).scrollIntoView({ block: 'center' });
    setTimeout(() => { if (m.range.startContainer.isConnected) show(this, m); }, 60);
    return m;
  }

  /** What to write instead: the rule's words, or the near ones of the dictionary. */
  async ways(m) { if (m.fix) return m.fix; if (!m.near) try { m.near = await (await judge())({ op: 'near', word: m.word, lang: m.lang }); } catch { return []; } return m.near; }

  /** The browser writes it, as a person would: the format stays and it can be undone. */
  put(m, text) {
    if (m.range.toString() !== m.word) return;
    this.root.focus({ preventScroll: true });
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(m.range.cloneRange());
    if (text) document.execCommand('insertText', false, text); else document.execCommand('delete');
    this.typing = false;
    this.later();
  }
  ignore(m) { this.skip.add(m.id + ':' + norm(m.word)); this.check(); }
  add(m) { set({ words: [...P.words, norm(m.word)] }); window.Sav?.toast?.(tx('added'), { variant: 'success', placement: 'bottom-start' }); }
}

// ------------------------------------------------------------------ what a mark says: a small card next to the word

let card = null;
function hide() { card?.remove(); card = null; }
const said = (m) => (m.why ? m.why[IT() ? 1 : 0] : tx('unknown'));
const shown = (m, s) => (s === '' ? tx('remove') + ' «' + m.word.trim() + '»' : s.trim() === '' ? (IT() ? 'Un solo spazio' : 'One space') : s);
async function show(w, m) {
  hide();
  dress();
  const ways = await w.ways(m);
  if (!w.list.includes(m)) return;
  hide();
  const stay = (e) => e.preventDefault(); // the caret stays in the text
  const b = (label, icon, run, o = {}) => el('sav-button', { size: 'sm', ...o, icon, label: o.text ? null : label, title: o.text ? null : label, onclick: () => { hide(); run(); } }, o.text ? label : null);
  card = el('div', { class: 'so-sp', role: 'dialog', 'aria-label': tx('label'), 'data-so-nospell': true, onmousedown: stay },
    el('p', {}, said(m)),
    el('div', { class: 'so-sp-w' }, ways.length ? ways.slice(0, 4).map((s) => b(shown(m, s), null, () => w.put(m, s), { text: true, variant: 'primary', appearance: 'soft' })) : el('p', {}, tx('none'))),
    el('div', { class: 'so-sp-f' }, b(tx('ignore'), 'so-sp-eye-off', () => w.ignore(m), { appearance: 'ghost', variant: 'neutral', text: true }),
      m.kind === 'spelling' ? b(tx('add'), 'so-sp-book-plus', () => w.add(m), { appearance: 'ghost', variant: 'neutral' }) : null,
      b(tx('settings'), 'so-sp-settings-2', settings, { appearance: 'ghost', variant: 'neutral' })));
  // over a modal dialog the card must be inside it
  ([...document.querySelectorAll('dialog:modal')].pop() || document.body).append(card);
  const q = m.range.getClientRects()[0] || m.range.getBoundingClientRect(), c = card.getBoundingClientRect(), below = q.bottom + 6;
  card.style.left = Math.max(8, Math.min(innerWidth - c.width - 8, q.left)) + 'px';
  card.style.top = (below + c.height > innerHeight - 8 && q.top - c.height - 6 > 8 ? q.top - c.height - 6 : below) + 'px';
}
addEventListener('scroll', hide, true);
addEventListener('resize', hide);
addEventListener('pointerdown', (e) => { if (card && !e.composedPath().includes(card)) hide(); }, true);
addEventListener('keydown', (e) => { if (card && e.key === 'Escape') { hide(); e.stopPropagation(); } }, true);

/** For the menu of the right click (../savoffice.js): what can be done with the mark at this point, at its top. */
export function menu(x, y) {
  for (const w of all) {
    const m = w.at(x, y);
    if (!m) continue;
    dress();
    const ways = m.fix || m.near;
    hide();
    return [{ head: said(m) }, ...(ways ? ways.slice(0, 4).map((s) => ['so-sp-check', shown(m, s), () => w.put(m, s)]) : [['so-sp-spell-check', tx('label') + '…', () => show(w, m)]]),
      ['so-sp-eye-off', tx('ignore_all'), () => w.ignore(m)], m.kind === 'spelling' ? ['so-sp-book-plus', tx('add'), () => w.add(m)] : null, ['so-sp-settings-2', tx('menu'), settings], '-'].filter(Boolean);
  }
  return null;
}
// the near words are looked for when the pointer is on a mark, so the menu of the right click has them at once
let over = 0;
addEventListener('pointermove', (e) => { if (e.timeStamp - over < 90 || !all.size) return; over = e.timeStamp; for (const w of all) if (w.root.contains(e.target)) { const m = w.at(e.clientX, e.clientY); if (m) w.ways(m); } }, { passive: true });

// ------------------------------------------------------------------ the window of the choices

export function settings() {
  hide();
  dress();
  const sw = (k, label, help) => { const s = el('sav-switch', { checked: P[k] || null, 'aria-label': label }); s.addEventListener('change', () => { set({ [k]: s.checked }); if (k === 'on') lock(); }); return el('div', { class: 'so-sps-r', 'data-k': k }, el('div', {}, el('b', {}, label), help ? el('small', {}, help) : null), s); };
  const kinds = KINDS.map((k) => sw(k, tx(k), tx(k + '_t')));
  const chips = el('div', { class: 'so-sps-l so-sps-g' });
  const drawLangs = () => chips.replaceChildren(...Object.entries(LANGS).map(([k, [name]]) => {
    const c = el('sav-checkbox', { checked: among().includes(k) || null }, name);
    c.addEventListener('change', () => { const now = new Set(among()); if (c.checked) now.add(k); else now.delete(k); if (!now.size) { c.checked = true; return; } set({ langs: [...now] }); });
    return c;
  }));
  drawLangs();
  const words = el('div', { class: 'so-sps-l' });
  const drawWords = () => words.replaceChildren(...(P.words.length ? [...P.words].sort((a, b) => a.localeCompare(b)).map((w) => { const t = el('sav-tag', { removable: true, 'remove-label': tx('remove') + ' ' + w }, w); t.addEventListener('sav-remove', (e) => { e.preventDefault(); set({ words: P.words.filter((x) => x !== w) }); drawWords(); }); return t; }) : [el('p', {}, tx('mine_none'))]));
  drawWords();
  const field = el('sav-input', { size: 'sm', placeholder: tx('mine_add'), 'aria-label': tx('mine_add'), maxlength: 60, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const addIt = () => { const w = norm(String(field.value || '').trim()); if (!w || /\s/.test(w)) return; set({ words: [...P.words, w] }); field.value = ''; drawWords(); };
  field.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); addIt(); } });
  const body = el('div', { class: 'so-sps', 'data-so-nospell': true }, CAN ? null : el('sav-alert', { variant: 'warning' }, tx('old')), sw('on', tx('on'), tx('on_t')), el('section', {}, kinds), matchMedia('(hover: hover)').matches ? el('section', {}, sw('ai', tx('ai'), tx('ai_t'))) : null,
    el('section', {}, el('div', {}, el('h3', {}, tx('langs')), el('p', {}, tx('langs_t'))), chips),
    el('section', {}, el('div', {}, el('h3', {}, tx('mine')), el('p', {}, tx('mine_t'))), words, el('div', { class: 'so-sps-a' }, field, el('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral', onclick: addIt }, tx('add_go')))));
  const lock = () => { for (const r of kinds) r.querySelector('sav-switch').toggleAttribute('disabled', !P.on); };
  lock();
  const d = el('sav-dialog', { label: tx('title'), 'sheet-on-mobile': true, style: '--width:min(32rem, calc(100vw - 2rem))' }, body, el('sav-button', { slot: 'footer', variant: 'primary', appearance: 'solid', onclick: () => d.hide() }, tx('close')));
  d.addEventListener('sav-after-hide', (e) => { if (e.target === d) d.remove(); });
  document.body.append(d);
  customElements.whenDefined('sav-dialog').then(() => requestAnimationFrame(() => d.show()));
  return d;
}

// ------------------------------------------------------------------ to the apps

/** Watches a text. The same element twice: the same watch (with the new choices). */
export function attach(root, o = {}) {
  dress();
  pull();
  if (root.__soSpell) { Object.assign(root.__soSpell.o, o); root.__soSpell.later(); return root.__soSpell; }
  if (!CAN) return null; // the browser's own checker stays
  return (root.__soSpell = new Watch(root, o));
}
export const texts = () => [...all];
export { tx as text, el };
