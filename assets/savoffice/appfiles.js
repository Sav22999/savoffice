/**
 * SavOffice — the files of the apps that are neither documents nor drawings, read for the previews (./foreign.js loads this
 * only when one of them is shown). Each one is turned into what the previews already draw:
 *
 *   .savfor  a form: its questions, with their choices           as a document of SavDocuments   _as: 'savdoc'
 *   .savsch  a schedule: its options (and how many answered)      as a document
 *   .savnew  a newsletter: its blocks, with its pictures          as a document
 *   .savinv  an invitation: when, where, the programme, what to bring, the guests
 *   .savcla  a class: its announcements, work and materials       as a document
 *   .savcha  a chat archive of SavChats: encrypted with the Vault, so only what it says in the clear (how many chats and
 *            messages, when)                                     as a document
 *   .savspl  a group of SavSplits: its expenses, one a row         as a workbook of SavSpreadsheets _as: 'savspr'
 *   .savtra  a tracker of SavTrackers: its items, one a row        as a workbook
 *   .savrea  a library of SavReads: its articles and feeds         as a workbook
 *
 * Every text of the file goes in as text (escaped): nothing in it becomes markup, a link or an address to load. The pictures
 * of a newsletter are the ones inside the file, never one on the web. The words are in the language of the page.
 *
 *   readAppFile(file, e) -> [data, as, pictures]   pictures: Map of 'media/<id>.<ext>' -> Blob (as ./foreign.js keeps them)
 */
import { text as utf8, unzip } from '../../savdrive/assets/zip.js';

const IT = () => /^it/.test(document.documentElement.lang || '');
const L = (en, it) => (IT() ? it : en);
const locale = () => (IT() ? 'it-IT' : 'en-GB');
const bad = () => Object.assign(new Error('bad_file'), { code: 'bad_file' });
const empty = () => Object.assign(new Error('empty'), { code: 'empty_drawing' });

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** A text with its lines kept. */
const lines = (s) => esc(String(s ?? '').trim()).replace(/\r?\n/g, '<br>');
/** What a piece of HTML says, as text (its tags never reach the page: DOMParser loads nothing). */
const textOf = (html) => (new DOMParser().parseFromString(String(html ?? ''), 'text/html').body.textContent || '').trim();
const str = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' && isFinite(v) ? String(v) : '');
const list = (v) => (Array.isArray(v) ? v : []);
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

/** A moment, in the language of the page (and in its time zone when known). */
function when(iso, { tz, day = false, time = true } = {}) {
  const d = new Date(iso);
  if (!iso || isNaN(d)) return '';
  const o = day ? { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}) };
  try { return d.toLocaleString(locale(), { ...o, ...(tz && !day ? { timeZone: tz } : {}), ...(day ? { timeZone: 'UTC' } : {}) }); } catch { return d.toLocaleString(locale(), o); }
}
const timeOnly = (iso, tz) => { const d = new Date(iso); if (!iso || isNaN(d)) return ''; try { return d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', ...(tz ? { timeZone: tz } : {}) }); } catch { return ''; } };

/** A document as the previews of SavDocuments draw it: one block per piece of HTML, its title on top. */
function doc(title, html) {
  const parts = html.filter(Boolean);
  if (!parts.length && !title) throw empty();
  const blocks = [title ? `<h1>${esc(title)}</h1>` : '', ...parts].filter(Boolean).map((h, i) => ({ id: 'b' + i, h }));
  return { title: '', settings: {}, blocks };
}
const p = (s, cls) => (s ? `<p${cls ? ` class="${cls}"` : ''}>${s}</p>` : '');
const ul = (items) => (items.length ? `<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>` : '');
const table = (head, rows) => (rows.length ? `<table><tbody>${head ? `<tr>${head.map((x) => `<th>${esc(x)}</th>`).join('')}</tr>` : ''}${rows.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '');

/** A workbook as the previews of SavSpreadsheets draw it: rows of texts and numbers, the first one in bold. */
function book(title, sheets) {
  const col = (c) => { let s = ''; for (; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + ((c - 1) % 26)) + s; return s; };
  const out = sheets.filter((s) => s.rows.length > 1 || sheets.length === 1).map(({ name, rows }) => {
    const cells = {}, cols = {}, n = Math.max(...rows.map((r) => r.length));
    for (let c = 0; c < n; c++) {
      const wide = Math.max(...rows.slice(0, 200).map((r) => String(r[c]?.v ?? r[c] ?? '').length));
      cols[col(c + 1)] = { w: Math.max(70, Math.min(320, wide * 7 + 16)) };
    }
    rows.slice(0, 2001).forEach((r, i) => r.forEach((v, c) => {
      if (v === '' || v == null) return;
      // {v, nf}: a number with its format (an amount with its decimals)
      if (v && typeof v === 'object') return void (cells[col(c + 1) + (i + 1)] = { v: v.v, s: { nf: v.nf } });
      cells[col(c + 1) + (i + 1)] = { v: typeof v === 'number' ? v : String(v).replace(/\s*\n\s*/g, ' · '), ...(i ? {} : { s: { b: 1 } }) };
    }));
    return { name: name.slice(0, 31), cells, cols };
  });
  if (!out.length || out.every((s) => Object.keys(s.cells).length <= rows0(s))) throw empty();
  return { title: String(title || ''), settings: {}, sheets: out };
}
const rows0 = (s) => Object.keys(s.cells).filter((k) => /\D1$/.test(k)).length; // only the names of the columns

/** The JSON inside a file of an app: a ZIP with `name`, or the file itself (JSON). */
async function jsonIn(file, name) {
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  if (name && head[0] === 0x50 && head[1] === 0x4b) {
    const files = await unzip(new Uint8Array(await file.arrayBuffer()), { maxFiles: 4000, maxBytes: 400e6 });
    if (!files.has(name)) throw bad();
    try { return { json: JSON.parse(utf8(await files.get(name)())), files }; } catch { throw bad(); }
  }
  if (file.size > 60e6) throw Object.assign(new Error('file_big'), { code: 'file_big' });
  try { return { json: JSON.parse(await file.text()), files: null }; } catch { throw bad(); }
}

// ------------------------------------------------------------------ SavForms

const KINDS = {
  short: ['Short answer', 'Risposta breve'], long: ['Long answer', 'Risposta lunga'], email: ['Email', 'Email'], number: ['Number', 'Numero'],
  single: ['One choice', 'Scelta singola'], multi: ['Several choices', 'Scelta multipla'], dropdown: ['Drop-down list', 'Menu a tendina'], ranking: ['Ranking', 'Classifica'],
  scale: ['Scale', 'Scala'], rating: ['Rating', 'Valutazione'], grid: ['Grid', 'Griglia'], checkgrid: ['Grid of boxes', 'Griglia di caselle'], date: ['Date', 'Data'], time: ['Time', 'Ora'],
};
function form(f) {
  if (f?.format !== 'savfor' || !Array.isArray(f.items)) throw bad();
  const out = [p(lines(f.descr))];
  const answers = list(f.answers).length;
  if (answers) out.push(p(`<em>${esc(L(answers === 1 ? '1 answer inside' : `${answers} answers inside`, answers === 1 ? '1 risposta nel file' : `${answers} risposte nel file`))}</em>`));
  let n = 0;
  for (const q of f.items.slice(0, 400)) {
    const title = esc(str(q?.title)), descr = p(lines(q?.descr));
    if (q?.t === 'section') { out.push(`<h2>${title || '—'}</h2>`, descr); continue; }
    if (q?.t === 'text') { out.push(title ? `<h3>${title}</h3>` : '', descr); continue; }
    if (q?.t === 'image') { if (str(q.alt) || title) out.push(p(`<em>${esc(L('Picture', 'Immagine'))}: ${esc(str(q.alt) || str(q.title))}</em>`)); continue; }
    const kind = KINDS[q?.t];
    if (!kind) continue;
    out.push(`<h3>${++n}. ${title || '…'}${q.req ? ' *' : ''}</h3>`, descr);
    const opts = list(q.opts).map((o) => esc(str(o?.label))).filter(Boolean);
    if (q.other) opts.push(esc(L('Other…', 'Altro…')));
    if (opts.length) out.push(q.t === 'ranking' ? `<ol>${opts.map((x) => `<li>${x}</li>`).join('')}</ol>` : ul(opts));
    else if (q.t === 'grid' || q.t === 'checkgrid') out.push(table(['', ...list(q.cols).map((c) => str(c?.label))], list(q.rows).map((r) => [str(r?.label), ...list(q.cols).map(() => q.t === 'grid' ? '○' : '☐')])));
    else if (q.t === 'scale') out.push(p(esc(`${kind[IT() ? 1 : 0]}: ${q.min ?? 1} – ${q.max ?? 5}` + (str(q.minLabel) || str(q.maxLabel) ? ` (${str(q.minLabel)} … ${str(q.maxLabel)})` : ''))));
    else if (q.t === 'rating') out.push(p(esc('★'.repeat(Math.max(1, Math.min(10, +q.max || 5))))));
    else out.push(p(`<em>${esc(kind[IT() ? 1 : 0])}</em>`));
  }
  return doc(f.title, out);
}

// ------------------------------------------------------------------ SavSchedules

function schedule(s) {
  if (s?.format !== 'savsch' || !Array.isArray(s.options)) throw bad();
  const tz = str(s.settings?.tz) || undefined;
  const opt = (o) => {
    if (str(o?.day)) return when(str(o.day) + 'T00:00:00Z', { day: true });
    const a = when(o?.start, { tz }), b = o?.end ? timeOnly(o.end, tz) : '';
    return a + (b ? ` – ${b}` : '');
  };
  const answers = list(s.answers);
  const kind = { poll: L('Poll of dates', 'Sondaggio di date'), slots: L('Slots to book', 'Fasce da prenotare'), assignment: L('Assignment', 'Assegnazione') }[s.kind] || '';
  return doc(s.title, [
    p(lines(s.descr)),
    p([kind, str(s.place) && `${L('Where', 'Dove')}: ${str(s.place)}`, tz && `${L('Time zone', 'Fuso orario')}: ${tz}`].filter(Boolean).map(esc).join(' · '), ''),
    `<h2>${esc(L('Options', 'Opzioni'))} (${s.options.length})</h2>`,
    ul(s.options.slice(0, 300).map((o) => esc([opt(o), str(o?.label), +o?.cap ? `${L('places', 'posti')}: ${+o.cap}` : ''].filter(Boolean).join(' · ')))),
    answers.length ? `<h2>${esc(L('Answers', 'Risposte'))} (${answers.length})</h2>` : '',
    ul(answers.slice(0, 300).map((a) => esc(str(a?.name) || '—'))),
  ]);
}

// ------------------------------------------------------------------ SavNewsletters

async function newsletter(n, files) {
  if (n?.format !== 'savnew' || !n.doc || typeof n.doc !== 'object') throw bad();
  const pics = new Map(), ids = new Map();
  // a picture of the group, kept in the file: 'img:<20 hex>' -> media/<24 hex>.<ext>, as in a .savdoc
  const pic = async (src, alt) => {
    const path = /^img:[a-f0-9]{20}$/.test(src || '') && typeof n.images?.[src] === 'string' ? n.images[src] : '';
    if (!path || !files?.has(path)) return '';
    if (!ids.has(src)) {
      const id = src.slice(4) + '0000', e = (/\.(jpe?g|png|gif|webp)$/i.exec(path)?.[1] || 'jpg').toLowerCase();
      pics.set(`media/${id}.${e}`, new Blob([await files.get(path)()], { type: e === 'jpg' || e === 'jpeg' ? 'image/jpeg' : 'image/' + e }));
      ids.set(src, id);
    }
    return `<figure data-a="c"><img data-i="${ids.get(src)}" alt="${esc(str(alt))}"></figure>`;
  };
  const html = (s) => { const x = textOf(s); return x ? p(lines(x)) : ''; };
  const out = [p(`<em>${esc(str(n.preheader))}</em>`)];
  const walk = async (blocks, depth = 0) => {
    for (const b of list(blocks).slice(0, 300)) {
      switch (b?.type) {
        case 'heading': out.push(`<h${b.level === 1 ? 1 : b.level === 3 ? 3 : 2}>${esc(str(b.text))}</h${b.level === 1 ? 1 : b.level === 3 ? 3 : 2}>`); break;
        case 'text': out.push(html(b.html)); break;
        case 'image': out.push(await pic(b.src, b.alt)); break;
        case 'button': if (str(b.label)) out.push(p(`<strong>[ ${esc(str(b.label))} ]</strong>`)); break;
        case 'quote': out.push(`<blockquote>${lines(b.text)}${str(b.cite) ? `<br>— ${esc(str(b.cite))}` : ''}</blockquote>`); break;
        case 'card': case 'media':
          out.push(await pic(b.src, b.alt), str(b.title) ? `<h3>${esc(str(b.title))}</h3>` : '', html(b.html), str(b.label) ? p(`<strong>[ ${esc(str(b.label))} ]</strong>`) : ''); break;
        case 'divider': out.push('<hr>'); break;
        case 'columns': if (depth < 2) for (const c of list(b.cols)) await walk(c?.blocks, depth + 1); break;
        default: break; // a spacer; the links to the social networks
      }
    }
  };
  await walk(n.doc.blocks);
  return [doc(n.subject, out), pics];
}

// ------------------------------------------------------------------ SavInvites

function invitation(x) {
  const e = x?.event;
  if (x?.app !== 'SavInvites' || !e || typeof e !== 'object') throw bad();
  const tz = str(e.tz) || undefined;
  const span = [when(e.starts, { tz }), e.ends ? (new Date(e.ends) - new Date(e.starts) < 864e5 ? timeOnly(e.ends, tz) : when(e.ends, { tz })) : ''].filter(Boolean).join(' – ');
  const items = list(e.items), guests = list(e.guests), parts = list(e.parts);
  const answer = { yes: L('Yes', 'Sì'), no: L('No', 'No'), maybe: L('Maybe', 'Forse'), wait: L('Waiting list', 'In attesa') };
  return doc(e.title, [
    str(e.hosts) ? p(`<em>${esc(L('Hosts', 'Organizzano'))}: ${esc(str(e.hosts))}</em>`) : '',
    p(esc(span)),
    p([str(e.place), str(e.address)].filter(Boolean).map(esc).join('<br>')),
    p(lines(e.descr)),
    parts.length ? `<h2>${esc(L('Programme', 'Programma'))}</h2>` : '',
    ul(parts.slice(0, 50).map((m) => esc([timeOnly(m?.time, tz), str(m?.title), str(m?.place)].filter(Boolean).join(' · ')))),
    items.length ? `<h2>${esc(L('Things to bring', 'Cose da portare'))}</h2>` : '',
    ul(items.slice(0, 200).map((i) => esc(str(i?.label) + (+i?.qty > 1 ? ` × ${+i.qty}` : '')))),
    guests.length ? `<h2>${esc(L('Guests', 'Invitati'))} (${guests.length})</h2>` : '',
    table(guests.length ? [L('Name', 'Nome'), L('Answer', 'Risposta')] : null, guests.slice(0, 300).map((g) => [str(g?.name) || '—', answer[g?.answer] || ''])),
  ]);
}

// ------------------------------------------------------------------ SavClasses

function classFile(c) {
  if (c?.format !== 'savcla' || !c.class) throw bad();
  const k = c.class, posts = list(c.posts);
  const kinds = { post: L('Announcement', 'Annuncio'), material: L('Material', 'Materiale'), work: L('Assignment', 'Compito') };
  const wt = { test: L('Written test', 'Verifica scritta'), exercise: L('Exercise', 'Esercitazione'), oral: L('Oral test', 'Interrogazione'), project: L('Project', 'Progetto') };
  const out = [p(esc([str(k.subject), str(k.room)].filter(Boolean).join(' · '))), p(lines(k.descr))];
  for (const x of posts.slice(0, 200)) {
    const kind = x?.kind === 'work' ? wt[x.wtype] || kinds.work : kinds[x?.kind] || '';
    out.push(`<h3>${esc([kind, str(x?.title)].filter(Boolean).join(': ')) || '—'}</h3>`);
    out.push(p(lines(cut(textOf(x?.body), 800))));
    const meta = [x?.due && `${L('Due', 'Scadenza')}: ${when(x.due)}`, +x?.points && `${L('Points', 'Punti')}: ${+x.points}`, str(x?.topic) && `${L('Topic', 'Argomento')}: ${str(x.topic)}`].filter(Boolean);
    if (meta.length) out.push(p(`<em>${esc(meta.join(' · '))}</em>`));
    out.push(ul([...list(x?.files).map((f) => '📎 ' + esc(str(f?.name))), ...list(x?.links).map((l) => '🔗 ' + esc(str(l?.title) || str(l?.url) || str(l)))].filter((s) => s.length > 3)));
  }
  return doc([str(k.name), str(k.section)].filter(Boolean).join(' – '), out);
}

// ------------------------------------------------------------------ SavChats

function chats(x) {
  if (x?.format !== 'savcha') throw bad();
  const n = +x.chats || 0, m = +x.messages || 0;
  return doc(x.scope === 'chat' ? L('A chat of SavChats', 'Una chat di SavChats') : L('The archive of SavChats', 'L’archivio di SavChats'), [
    p(esc(L(`${n === 1 ? '1 chat' : `${n} chats`} · ${m === 1 ? '1 message' : `${m} messages`}`, `${n === 1 ? '1 chat' : `${n} chat`} · ${m === 1 ? '1 messaggio' : `${m} messaggi`}`))),
    x.exported ? p(esc(`${L('Exported', 'Esportato')}: ${when(x.exported)}`)) : '',
    p(`<em>${esc(L('Its messages are encrypted with the Vault of the account that saved it: only that account can read them, by opening the file in SavChats.', 'I messaggi sono cifrati con il Vault dell’account che l’ha salvato: solo quell’account può leggerli, aprendo il file in SavChats.'))}</em>`),
  ]);
}

// ------------------------------------------------------------------ SavSplits

const CUR = { JPY: 0, ISK: 0, KRW: 0, CLP: 0, VND: 0, TND: 3 };
function splits(s) {
  if (s?.format !== 'savspl' || !s.group) throw bad();
  const people = new Map(list(s.members).map((m) => [m?.id, str(m?.name)]));
  const amount = (minor, cur) => { const d = CUR[cur] ?? 2; return { v: +((+minor || 0) / 10 ** d).toFixed(d), nf: d ? '#,##0.' + '0'.repeat(d) : '#,##0' }; };
  const rows = [[L('Day', 'Giorno'), L('What', 'Cosa'), L('Category', 'Categoria'), L('Amount', 'Importo'), L('Currency', 'Valuta'), L('Paid by', 'Pagato da')]];
  for (const e of list(s.expenses)) {
    const cur = str(e?.currency) || str(s.group.currency);
    const by = Object.keys(e?.payers && typeof e.payers === 'object' ? e.payers : {}).map((id) => people.get(id) || people.get(+id) || '').filter(Boolean).join(', ');
    rows.push([str(e?.day), str(e?.title), str(e?.category), amount(e?.amount, cur), cur, by]);
  }
  const ppl = [[L('Person', 'Persona')], ...list(s.members).map((m) => [str(m?.name)])];
  return book(s.group.name, [{ name: L('Expenses', 'Spese'), rows }, { name: L('People', 'Persone'), rows: ppl }]);
}

// ------------------------------------------------------------------ SavTrackers

function tracker(x) {
  if (x?.app !== 'SavTrackers' || !x.tracker) throw bad();
  const fields = list(x.tracker.fields).filter((f) => f && f.k && f.type !== 'photos').slice(0, 40);
  const val = (v, d = 0) => {
    if (typeof v === 'string') return v.trim();
    if (typeof v === 'number') return isFinite(v) ? v : '';
    if (typeof v === 'boolean') return v ? '✓' : '';
    if (Array.isArray(v)) return d > 2 ? '' : v.map((y) => val(y, d + 1)).filter((y) => y !== '').join(', ');
    if (v && typeof v === 'object') return d > 2 ? '' : Object.values(v).map((y) => val(y, d + 1)).filter((y) => typeof y === 'string' && y && !/^[a-f0-9]{32}$/.test(y)).join(' ');
    return '';
  };
  const rows = [[L('Title', 'Titolo'), ...fields.map((f) => str(f.label) || str(f.k)), '★']];
  for (const i of list(x.items)) rows.push([str(i?.title), ...fields.map((f) => { const v = val(i?.data?.[f.k]); return typeof v === 'string' ? cut(v, 300) : v; }), i?.starred ? '★' : '']);
  return book(x.tracker.name, [{ name: str(x.tracker.name) || L('Items', 'Elementi'), rows }]);
}

// ------------------------------------------------------------------ SavReads

function library(r) {
  if (r?.format !== 'savrea' || !Array.isArray(r.articles)) throw bad();
  const day = (iso) => when(iso, { time: false });
  const rows = [[L('Title', 'Titolo'), L('Site', 'Sito'), L('Author', 'Autore'), L('Added', 'Aggiunto'), L('Read', 'Letto'), L('Tags', 'Tag'), L('Address', 'Indirizzo')]];
  for (const a of r.articles) rows.push([str(a?.title), str(a?.site), str(a?.author), day(a?.added), a?.read ? '✓' : '', list(a?.tags).map(str).join(', '), str(a?.url)]);
  const feeds = [[L('Feed', 'Feed'), L('Folder', 'Cartella'), L('Address', 'Indirizzo')], ...list(r.feeds).map((f) => [str(f?.title), str(f?.folder), str(f?.url)])];
  return book('SavReads', [{ name: L('Articles', 'Articoli'), rows }, { name: L('Feeds', 'Feed'), rows: feeds }]);
}

// ------------------------------------------------------------------

const READERS = {
  savfor: ['form.json', form, 'savdoc'], savsch: ['schedule.json', schedule, 'savdoc'], savnew: ['newsletter.json', newsletter, 'savdoc'],
  savinv: [null, invitation, 'savdoc'], savcla: ['class.json', classFile, 'savdoc'], savcha: [null, chats, 'savdoc'],
  savspl: [null, splits, 'savspr'], savtra: [null, tracker, 'savspr'], savrea: [null, library, 'savspr'],
};
export const APP_FILES = Object.keys(READERS);

/** What a file of these apps holds, ready to be drawn: [data, as, pictures]. */
export async function readAppFile(file, e) {
  const [inside, read, as] = READERS[e] || [];
  if (!read) throw bad();
  const { json, files } = await jsonIn(file, inside);
  const r = await read(json, files);
  return Array.isArray(r) ? [r[0], as, r[1]] : [r, as, new Map()];
}
