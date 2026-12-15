/**
 * SavConverter — contacts, read and written in the browser as SavContacts reads and writes them on its server
 * (../../savcontacts/lib/vcard.php, the .savcon of ../../savcontacts/lib/contacts.php). Nothing is sent anywhere.
 *
 *   readContacts(file, fmt) → {title, contacts, groups}    fmt: vcf | csv | savcon
 *   writeContacts(book, fmt, opt) → Blob                   fmt: vcf | csv | savcon
 *       opt: vcard ('3.0' | '4.0', for vcf), csv ('google' | 'outlook', for csv)
 *
 * A book is in the model of .savcon, so a .savcon read and written again loses nothing:
 *   groups    [{id, name, color}]
 *   contacts  [{uid, prefix, first, middle, last, suffix, nickname, company, department, title, relation, birthday
 *             ("YYYY-MM-DD" or "--MM-DD"), notes, emails / phones / urls ([{label, value}]), addresses ([{label, street,
 *             city, region, code, country}]), groups (ids of groups), favorite, other ([lines of vCard]), photo (base64
 *             of the picture, or null)}]
 *   A label is home, work, mobile, main, fax, pager, school, other, or any word written by a person.
 *
 * vCard: 2.1, 3.0 and 4.0, one card or many (folded lines, quoted-printable and charsets of 2.1, Apple's labels); what a
 * card has and SavContacts does not show is kept in "other" and written back as it came. The categories of a vCard or a
 * CSV become groups, and the groups become categories again, as SavContacts does when it imports and exports.
 * CSV: the exports of Google Contacts (old and new columns) and of Outlook (also in Italian), with a comma or a semicolon;
 * written with a BOM, and a value that starts like a formula made harmless.
 * .savcon: JSON (application/vnd.savcontacts.contacts+json).
 *
 * Errors (err.code): bad_file (not a file of that kind), no_contacts (read, but no contact in it), file_big (over 20 MB).
 */

const MIME = { vcf: 'text/vcard', csv: 'text/csv', savcon: 'application/vnd.savcontacts.contacts+json' };
const TEXT = ['prefix', 'first', 'middle', 'last', 'suffix', 'nickname', 'company', 'department', 'title', 'relation'];
const LISTS = ['emails', 'phones', 'addresses', 'urls'];
const PARTS = ['street', 'city', 'region', 'code', 'country'];
const GROUP_COLORS = ['#4338ca', '#0b7a87', '#1a7f37', '#b7791f', '#c4362f', '#c2307a', '#6a2cf0', '#0a78c2', '#4a5875', '#8f6500'];
const MAX_BYTES = 20 * 1048576, MAX_GROUPS = 200, MAX_PHOTO = 12 * 1048576;
const enc = new TextEncoder(), utf8 = new TextDecoder();

const err = (code) => Object.assign(new Error(code), { code });
const titleOf = (file) => String(file?.name || '').replace(/\.[^.]+$/, '') || 'contacts';
/** trim() as PHP does it (spaces, tabs, line breaks, NUL), not the wider one of JavaScript. */
const trim = (s) => String(s).replace(/^[ \t\n\r\0\x0b]+|[ \t\n\r\0\x0b]+$/g, '');
const pad = (n) => String(n).padStart(2, '0');
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** A contact as the readers fill it: the model of .savcon with the names of its groups (categories) instead of their ids. */
const blank = () => ({ uid: '', ...Object.fromEntries(TEXT.map((k) => [k, ''])), birthday: '', notes: '', emails: [], phones: [], addresses: [], urls: [], categories: [],
  favorite: false, other: [], photo: null });

/** The name as people read it: "Mario Rossi", else the nickname or the company, else the first email or phone. */
function display(c) {
  const n = trim([c.prefix, c.first, c.middle, c.last, c.suffix].filter((x) => x).join(' ').replace(/\s+/gu, ' '));
  if (n) return n;
  for (const k of ['nickname', 'company']) if (c[k]) return c[k];
  for (const k of ['emails', 'phones']) if (c[k][0]?.value) return c[k][0].value;
  return '';
}

// ------------------------------------------------------------------ text

/**
 * Any text as a string: UTF-16 with its mark (Outlook), UTF-8 with or without the mark, else Windows-1252 (old Excel).
 * unfold (vCard, RFC 6350 3.2): a line that starts with a space or a tab goes on the one before. Joined on the bytes, before
 * they are read, so a letter cut in two by a fold is whole again.
 */
function textOf(b, unfold = false) {
  const utf16 = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : '';
  if (utf16) {
    const s = new TextDecoder(utf16).decode(b.subarray(2));
    return unfold ? s.replace(/(?:\r\n|\r|\n)[ \t]/g, '') : s;
  }
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) b = b.subarray(3);
  if (unfold) {
    const out = new Uint8Array(b.length);
    let n = 0;
    for (let i = 0; i < b.length; i++) {
      const nl = b[i] === 13 && b[i + 1] === 10 ? 2 : b[i] === 10 || b[i] === 13 ? 1 : 0;
      if (nl && (b[i + nl] === 32 || b[i + nl] === 9)) { i += nl; continue; }
      out[n++] = b[i];
    }
    b = out.subarray(0, n);
  }
  return bytesText(b);
}

/** Bytes as text in a charset (UTF-8 when none is given), else Windows-1252 when they are not valid UTF-8. */
function bytesText(b, charset = '') {
  if (charset && !/^utf-?8$/i.test(charset)) {
    try { return new TextDecoder(charset).decode(b); } catch { /* a charset the browser does not know */ }
  }
  try { return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}

/** Quoted-printable undone, as bytes ("=E8" → 0xE8; a "=" at the end of a line is a soft break, left out; another "=" stays). */
function qpBytes(s) {
  const out = [];
  for (const m of s.matchAll(/=([0-9A-Fa-f]{2})|(=[ \t]*(?:\r\n|\r|\n|$))|[^=]+|=/g)) {
    if (m[1]) out.push(parseInt(m[1], 16));
    else if (m[2] === undefined) for (const b of enc.encode(m[0])) out.push(b);
  }
  return new Uint8Array(out);
}

/** A photo given as base64 (or a data: URI), checked: {b64, type} when it is a JPEG, PNG, GIF or WebP picture, else null. */
function photoOf(v, any = false) {
  if (typeof v !== 'string' || !v) return null;
  let b64 = v.replace(/^data:[^,]*;base64,/i, '').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64) || b64.length % 4 === 1 || b64.length * 0.75 > MAX_PHOTO) return null;
  b64 = b64.replace(/=+$/, '');
  b64 += '='.repeat((4 - (b64.length % 4)) % 4);
  let head;
  try { head = atob(b64.slice(0, 16)); } catch { return null; }
  const type = head.startsWith('\xff\xd8\xff') ? 'JPEG' : head.startsWith('\x89PNG') ? 'PNG' : head.startsWith('GIF8') ? 'GIF'
    : head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP' ? 'WEBP' : '';
  // what SavContacts keeps of a file: the pictures it can draw (it writes them back as JPEG)
  if (!type && !any) return null;
  return { b64, type: type || 'JPEG' };
}

// ------------------------------------------------------------------ labels and birthdays

const WORDS = { home: 'home', casa: 'home', abitazione: 'home', personal: 'home', personale: 'home', work: 'work', lavoro: 'work', business: 'work', ufficio: 'work',
  mobile: 'mobile', cell: 'mobile', cellulare: 'mobile', iphone: 'mobile', main: 'main', principale: 'main', fax: 'fax', 'home fax': 'fax', 'work fax': 'fax',
  pager: 'pager', cercapersone: 'pager', school: 'school', scuola: 'school', other: 'other', altro: 'other', homepage: 'home', workfax: 'fax', homefax: 'fax' };

/** One word of a label as SavContacts keeps it: the known ones by name (English or Italian), the others as written. */
function labelWord(s) {
  s = trim(trim(s).replace(/^_\$!<(.+)>!\$_$/, '$1')); // Apple: _$!<HomePage>!$_
  const l = s.toLowerCase();
  if (has(WORDS, l)) return WORDS[l];
  return [...s].slice(0, 40).join('') || 'other';
}

/** A label from the words of a vCard TYPE. */
function labelOf(types, kind) {
  const t = types.map((x) => trim(x).toLowerCase()), any = (...w) => w.some((x) => t.includes(x));
  if (kind === 'phones') {
    if (any('cell', 'mobile', 'iphone')) return 'mobile';
    if (any('fax', 'home fax', 'work fax')) return 'fax';
    if (any('pager')) return 'pager';
    if (any('main')) return 'main';
  }
  for (const k of ['home', 'work', 'school', 'other', 'main']) if (t.includes(k)) return k;
  const skip = ['internet', 'pref', 'voice', 'x-internet', 'intl', 'postal', 'parcel', 'dom', 'text', 'uri', 'x-'];
  for (const x of t) if (x !== '' && !skip.includes(x) && !/^pref=|^\d+$/.test(x)) return labelWord(x);
  return 'other';
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const daysIn = (y, m) => [31, y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];

/** A birthday as SavContacts keeps it ("1985-04-12" or "--04-12"), from what a vCard, Google or Outlook writes; '' when unknown. */
function birthday(s) {
  s = trim(s);
  if (!s) return '';
  const year = new Date().getUTCFullYear();
  const out = (y, m, d) => {
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= daysIn(y || 2000, m))) return '';
    // Apple writes 1604 for a birthday without its year (X-APPLE-OMIT-YEAR), others 0000 or 1900 by habit
    if (y <= 1604 || y > year + 1) return `--${pad(m)}-${pad(d)}`;
    return `${String(y).padStart(4, '0')}-${pad(m)}-${pad(d)}`;
  };
  let m;
  if ((m = /^(\d{4})-?(\d{2})-?(\d{2})(?:T.*)?$/.exec(s))) return out(+m[1], +m[2], +m[3]);
  if ((m = /^--(\d{2})-?(\d{2})$/.exec(s))) return out(0, +m[1], +m[2]);
  if ((m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})$/.exec(s))) {
    // Outlook: month/day/year in English, day/month/year in Italian (a day over 12 tells which one it is)
    const a = +m[1], b = +m[2];
    let y = +m[3];
    if (y === 0 && a === 0) return '';
    if (y < 100) y += y > year % 100 ? 1900 : 2000;
    return a > 12 ? out(y, b, a) : out(y, a, b);
  }
  if ((m = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(s))) return out(+m[1], +m[2], +m[3]);
  // the dates in words that strtotime() reads on the server: "12 April 1985", "April 12, 1985"
  const month = (w) => (w.length >= 3 && MONTHS.includes(w.slice(0, 3).toLowerCase()) ? MONTHS.indexOf(w.slice(0, 3).toLowerCase()) + 1 : 0);
  if ((m = /^(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]+)\.?,?[\s-]+(\d{4})$/i.exec(s)) && month(m[2])) return out(+m[3], month(m[2]), +m[1]);
  if ((m = /^([a-z]+)\.?[\s-]+(\d{1,2})(?:st|nd|rd|th)?,?[\s-]+(\d{4})$/i.exec(s)) && month(m[1])) return out(+m[3], month(m[1]), +m[2]);
  return '';
}

// ------------------------------------------------------------------ vCard: reading

/** One line of a card: [group, NAME, params {NAME: [values]}, raw value]; null when it has no ":". */
function vLine(line) {
  // the name and the parameters end at the first ":" that is not inside quotes
  let i = 0, q = false;
  for (; i < line.length; i++) {
    if (line[i] === '"') q = !q;
    else if (line[i] === ':' && !q) break;
  }
  if (i >= line.length) return null;
  const head = line.slice(0, i), value = line.slice(i + 1), parts = [];
  let cur = '';
  q = false;
  for (const ch of head) {
    if (ch === '"') { q = !q; continue; }
    if (ch === ';' && !q) { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  parts.push(cur);
  let name = parts.shift(), group = '';
  const dot = name.indexOf('.');
  if (dot >= 0) { group = name.slice(0, dot); name = name.slice(dot + 1); }
  const params = {};
  for (const p of parts) {
    if (p === '') continue;
    const eq = p.indexOf('=');
    if (eq < 0) {
      // vCard 2.1: ;HOME;CELL are types, ;QUOTED-PRINTABLE or ;BASE64 an encoding
      const w = trim(p).toUpperCase();
      (['QUOTED-PRINTABLE', 'BASE64', 'B', '8BIT', '7BIT'].includes(w) ? (params.ENCODING ||= []) : (params.TYPE ||= [])).push(p);
      continue;
    }
    const k = trim(p.slice(0, eq)).toUpperCase();
    for (const x of p.slice(eq + 1).split(',')) (params[k] ||= []).push(trim(x));
  }
  return [group.toLowerCase(), trim(name).toUpperCase(), params, value];
}

/**
 * A value as written in the card, with quoted-printable undone and read in its CHARSET (2.1); escapes are undone later.
 * A value that is not quoted-printable is already text: the file was read as a whole (UTF-8, or Windows-1252).
 */
function vRaw(params, value) {
  if (trim(params.ENCODING?.[0] || '').toUpperCase() !== 'QUOTED-PRINTABLE') return value;
  return bytesText(qpBytes(value), params.CHARSET?.[0] || '');
}

const vUnescape = (s) => trim(s.replace(/\\([nN,;:\\])/g, (m, c) => (c === 'n' || c === 'N' ? '\n' : c)));

/** The components of a structured value (N, ADR, ORG), split at the separators that are not escaped, each unescaped. */
function vSplit(v, sep = ';') {
  const out = [];
  let cur = '';
  for (let i = 0; i < v.length; i++) {
    const ch = v[i];
    if (ch === '\\' && i + 1 < v.length) { cur += ch + v[++i]; continue; }
    if (ch === sep) { out.push(vUnescape(cur)); cur = ''; continue; }
    cur += ch;
  }
  out.push(vUnescape(cur));
  return out;
}
const padTo = (a, n) => (a.length < n ? [...a, ...Array(n - a.length).fill('')] : a);

/** The cards of a text (.vcf, its folded lines already joined by textOf()): a list of contacts. */
function readVcards(text) {
  text = text.replace(/\r\n?/g, '\n');
  // vCard 2.1 quoted-printable: a line of such a property ending in "=" goes on in the next one
  const lines = [];
  for (const line of text.split('\n')) {
    const n = lines.length;
    if (n && lines[n - 1].endsWith('=') && /^[^:]*QUOTED-PRINTABLE/i.test(lines[n - 1])) { lines[n - 1] = lines[n - 1].slice(0, -1) + line; continue; }
    lines.push(line);
  }
  const out = [];
  let card = null;
  for (const line of lines) {
    if (trim(line) === '') continue;
    if (/^BEGIN:VCARD\s*$/i.test(line)) { card = []; continue; }
    if (/^END:VCARD\s*$/i.test(line)) { if (card) out.push(readCard(card)); card = null; continue; }
    if (card) card.push(line);
  }
  return out;
}

function readCard(lines) {
  const c = blank(), labels = {}, labelLines = {}, rows = []; // Apple: item1.X-ABLabel gives the label of item1.TEL
  for (const l of lines) {
    const x = vLine(l);
    if (!x) continue;
    if (x[1] === 'X-ABLABEL' && x[0] !== '') { labels[x[0]] = labelWord(vUnescape(vRaw(x[2], x[3]))); labelLines[x[0]] = l; continue; }
    if (x[1] === 'X-ABADR') continue; // Apple's hint of the country of an address
    rows.push([x, l]);
  }
  let fn = '';
  for (const [[group, name, params, v], raw] of rows) {
    const value = vRaw(params, v);
    let types = [...(params.TYPE || []), ...(params.PREF || []).map(() => 'pref')];
    types = (types.length ? types : ['']).flatMap((t) => t.split(','));
    const label = (kind) => (group !== '' && has(labels, group) ? labels[group] : labelOf(types, kind));
    switch (name) {
      case 'VERSION': case 'PRODID': case 'REV': case 'KIND': case 'X-ABSHOWAS': case 'SOURCE': case 'NAME': case 'PROFILE': case 'CLASS': case 'X-ABUID':
        break;
      case 'FN':
        fn = vUnescape(value);
        break;
      case 'N':
        [c.last, c.first, c.middle, c.prefix, c.suffix] = padTo(vSplit(value), 5).slice(0, 5).map((s) => s.replace(/,/g, ' '));
        break;
      case 'NICKNAME':
        c.nickname = vSplit(value, ',').join(', ');
        break;
      case 'ORG': {
        const p = padTo(vSplit(value), 2);
        c.company = p[0];
        c.department = p.slice(1).filter((s) => s !== '').join(', ');
        break;
      }
      case 'TITLE':
        c.title = vUnescape(value);
        break;
      case 'ROLE':
        if (c.title === '') c.title = vUnescape(value);
        else c.other.push(raw);
        break;
      case 'BDAY': {
        if ((params.VALUE?.[0] || '').toLowerCase() === 'text') { c.other.push(raw); break; }
        let b = birthday(vUnescape(value));
        if (params['X-APPLE-OMIT-YEAR']?.length && b !== '' && b[0] !== '-') b = '--' + b.slice(5);
        c.birthday = b;
        break;
      }
      case 'EMAIL': {
        const e = vUnescape(value).replace(/^mailto:/i, '');
        if (e !== '') c.emails.push({ label: label('emails'), value: e });
        break;
      }
      case 'TEL': {
        const t = vUnescape(value).replace(/^tel:/i, '');
        if (t !== '') c.phones.push({ label: label('phones'), value: t });
        break;
      }
      case 'ADR': {
        // post office box; extended address; street; locality; region; postal code; country
        const p = padTo(vSplit(value), 7);
        const a = { label: label('addresses'), street: trim([p[2], p[1], p[0]].filter((s) => s !== '').join('\n')), city: p[3], region: p[4], code: p[5], country: p[6] };
        if (PARTS.some((k) => a[k] !== '')) c.addresses.push(a);
        break;
      }
      case 'URL': {
        const u = vUnescape(value);
        if (u !== '') c.urls.push({ label: label('urls'), value: u });
        break;
      }
      case 'NOTE':
        c.notes = trim(c.notes + '\n' + vUnescape(value));
        break;
      case 'CATEGORIES':
        for (const g of vSplit(value, ',')) if (g !== '') c.categories.push(g);
        break;
      case 'UID':
        c.uid = [...vUnescape(value).replace(/^urn:uuid:/i, '')].slice(0, 190).join('');
        break;
      case 'PHOTO': {
        // base64 inside the card (2.1, 3.0) or a data: URI (4.0); a photo on the web is not fetched
        const e = trim(params.ENCODING?.[0] || '').toUpperCase();
        let p = null;
        if (e === 'B' || e === 'BASE64') p = photoOf(value);
        else if (/^data:image\/[a-z+.-]+;base64,/i.test(trim(value))) p = photoOf(trim(value));
        if (p) c.photo = p.b64;
        break;
      }
      case 'X-SAVCONTACTS-RELATION':
        c.relation = [...trim(vUnescape(value))].slice(0, 60).join('');
        break;
      case 'X-SAVCONTACTS-FAVORITE': case 'X-FAVORITE':
        c.favorite = ['1', 'true', 'yes'].includes(trim(value).toLowerCase());
        break;
      default:
        // kept as it came (anniversaries, related people, social profiles, phonetic names…), but not the long ones
        if (enc.encode(raw).length > 4000 || c.other.length >= 60) break;
        // a field of a group (item3.X-ABDATE + item3.X-ABLabel) keeps its label, with a group name of its own ("o" before
        // it), so it never meets the groups written for the labels of emails, phones, addresses and websites (itemN); a
        // group already renamed (oitem3) stays as it is, so a card read again and again does not grow
        if (group !== '') {
          const o = /^item\d+$/.test(group) ? 'o' : '';
          c.other.push(o + raw);
          if (has(labelLines, group)) { c.other.push(o + labelLines[group]); delete labelLines[group]; }
        } else c.other.push(raw);
    }
  }
  // a card with only FN (or a company written as FN): its name split in two
  if (c.first === '' && c.last === '' && fn !== '' && fn !== c.company) {
    const p = fn.split(/\s+/u);
    c.last = p.length > 1 ? p.pop() : '';
    c.first = p.join(' ');
  }
  c.categories = [...new Set(c.categories)];
  return c;
}

/** Whether a card has anything at all (a card with only BEGIN, VERSION and END is not a contact). */
const isEmpty = (c) => !display(c) && !c.title && !c.department && !c.relation && !c.notes && !c.birthday && !c.photo
  && !c.addresses.length && !c.urls.length && !c.other.length;

// ------------------------------------------------------------------ vCard: writing

const vEscape = (s) => String(s).replace(/[\\\n\r,;]/g, (c) => ({ '\\': '\\\\', '\n': '\\n', '\r': '', ',': '\\,', ';': '\\;' })[c]);

/** A line of more than 75 bytes folded (without cutting a character in two), ended by CRLF. */
function vFold(line) {
  const b = enc.encode(line);
  if (b.length <= 75) return line + '\r\n';
  const out = [];
  let p = 0;
  while (b.length - p > 75) {
    let cut = 75;
    while (cut > 1 && (b[p + cut] & 0xc0) === 0x80) cut--;
    out.push(utf8.decode(b.subarray(p, p + cut)));
    p += cut;
  }
  out.push(utf8.decode(b.subarray(p)));
  return out.join('\r\n ') + '\r\n';
}

/** The TYPE of a label, for a version of vCard; null when it is a word of a person (written with an Apple label instead). */
function vType(label, kind, ver) {
  const ph = kind === 'phones';
  const map = { home: 'HOME', work: 'WORK', other: ver === '4.0' ? '' : 'OTHER', school: null, main: ph ? (ver === '4.0' ? 'VOICE' : 'MAIN') : null,
    mobile: ph ? 'CELL' : null, fax: ph ? 'FAX' : null, pager: ph ? 'PAGER' : null };
  if (!has(map, label) || map[label] === null) return null;
  const t = map[label];
  if (kind === 'emails' && ver === '3.0') return 'INTERNET' + (t !== '' ? ',' + t : '');
  return t;
}

/** One card: c is a contact of the writers (see norm()). */
function writeCard(c, ver) {
  const e = vEscape, L = ['BEGIN:VCARD', 'VERSION:' + ver, 'PRODID:-//SavOffice//SavConverter//EN'];
  if (c.uid !== '') L.push('UID:' + (ver === '4.0' && /^[0-9a-f-]{36}$/i.test(c.uid) ? 'urn:uuid:' : '') + e(c.uid));
  L.push('FN:' + e(display(c) || '?'));
  L.push('N:' + [c.last, c.first, c.middle, c.prefix, c.suffix].map(e).join(';'));
  if (c.nickname !== '') L.push('NICKNAME:' + e(c.nickname));
  if (c.company !== '' || c.department !== '') L.push('ORG:' + e(c.company) + (c.department !== '' ? ';' + e(c.department) : ''));
  if (c.title !== '') L.push('TITLE:' + e(c.title));
  const b = c.birthday;
  if (b !== '') {
    if (b[0] === '-') L.push(ver === '4.0' ? 'BDAY:--' + b.slice(2).replace(/-/g, '') : 'BDAY;X-APPLE-OMIT-YEAR=1604:1604' + b.slice(1));
    else L.push('BDAY:' + (ver === '4.0' ? b.replace(/-/g, '') : b));
  }
  let item = 0;
  const field = (name, kind, label, value) => {
    const t = vType(label, kind, ver);
    if (t !== null) { L.push(name + (t !== '' ? ';TYPE=' + t : '') + ':' + value); return; }
    item++;
    L.push(`item${item}.${name}:${value}`, `item${item}.X-ABLabel:${e(label)}`);
  };
  for (const x of c.emails) field('EMAIL', 'emails', x.label, e(x.value));
  for (const x of c.phones) field('TEL', 'phones', x.label, e(x.value));
  for (const x of c.addresses) {
    const nl = x.street.indexOf('\n'), first = nl < 0 ? x.street : x.street.slice(0, nl), rest = nl < 0 ? '' : x.street.slice(nl + 1);
    field('ADR', 'addresses', x.label, ['', e(rest), e(first), e(x.city), e(x.region), e(x.code), e(x.country)].join(';'));
  }
  for (const x of c.urls) field('URL', 'urls', x.label, x.value);
  if (c.notes !== '') L.push('NOTE:' + e(c.notes));
  if (c.categories.length) L.push('CATEGORIES:' + c.categories.map(e).join(','));
  if (c.relation !== '') L.push('X-SAVCONTACTS-RELATION:' + e(c.relation));
  if (c.favorite) L.push('X-SAVCONTACTS-FAVORITE:TRUE');
  if (c.photo) L.push(ver === '4.0' ? `PHOTO:data:image/${c.photo.type.toLowerCase()};base64,${c.photo.b64}` : `PHOTO;ENCODING=b;TYPE=${c.photo.type}:${c.photo.b64}`);
  for (const o of c.other) if (o !== '' && !/^(BEGIN|END|VERSION):/i.test(o)) L.push(o);
  L.push('END:VCARD');
  return L.map(vFold).join('');
}

// ------------------------------------------------------------------ CSV: reading

/** The rows of a CSV text (quotes, line breaks inside quotes); the separator is the one of the first line (comma, semicolon or tab). */
function csvRows(text) {
  const first = text.replace(/^\n+/, '').split('\n', 1)[0] || '', count = (ch) => first.split(ch).length - 1;
  let sep = ',';
  for (const ch of [';', '\t']) if (count(ch) > count(sep)) sep = ch;
  const stop = sep === ',' ? /[",\r\n]/g : sep === ';' ? /[";\r\n]/g : /["\t\r\n]/g;
  const rows = [];
  let row = [], cell = '', q = false, i = 0;
  while (i < text.length) {
    if (q) {
      const j = text.indexOf('"', i);
      if (j < 0) { cell += text.slice(i); break; }
      cell += text.slice(i, j);
      if (text[j + 1] === '"') { cell += '"'; i = j + 2; } else { q = false; i = j + 1; }
      continue;
    }
    stop.lastIndex = i;
    const m = stop.exec(text), j = m ? m.index : text.length;
    cell += text.slice(i, j);
    if (!m) break;
    i = j + 1;
    if (m[0] === '"') q = true;
    else if (m[0] === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (m[0] !== '\r') { row.push(cell); cell = ''; }
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.join('') !== '');
}

/** The columns of Outlook (English and Italian) and of Google, as what they hold. */
const ONE = {
  first: ['first name', 'given name', 'nome'], middle: ['middle name', 'additional name', 'secondo nome'], last: ['last name', 'family name', 'cognome'],
  prefix: ['name prefix', 'title', 'titolo', 'prefisso'], suffix: ['name suffix', 'suffix', 'suffisso'], nickname: ['nickname', 'soprannome'],
  relation: ['relationship', 'relation', 'relazione', 'parentela'], company: ['organization name', 'organization 1 - name', 'company', 'società', 'azienda'],
  department: ['organization department', 'organization 1 - department', 'department', 'reparto'],
  title: ['organization title', 'organization 1 - title', 'job title', 'posizione', 'qualifica', 'ruolo'], birthday: ['birthday', 'compleanno', 'data di nascita'],
  notes: ['notes', 'note'], categories: ['labels', 'group membership', 'categories', 'categorie'], fullname: ['name', 'display name', 'nome visualizzato'],
};
// Outlook: one column for each kind of phone, email, website and address
const PHONES = { 'mobile phone': 'mobile', cellulare: 'mobile', 'home phone': 'home', 'home phone 2': 'home', 'telefono abitazione': 'home', 'telefono abitazione 2': 'home',
  'business phone': 'work', 'business phone 2': 'work', 'telefono ufficio': 'work', 'telefono ufficio 2': 'work', 'other phone': 'other', 'altro telefono': 'other',
  'primary phone': 'main', 'telefono principale': 'main', 'business fax': 'fax', 'home fax': 'fax', 'fax ufficio': 'fax', 'fax abitazione': 'fax', pager: 'pager',
  cercapersone: 'pager', 'company main phone': 'work', 'car phone': 'other', "assistant's phone": 'work' };
const EMAILS = ['e-mail address', 'e-mail 2 address', 'e-mail 3 address', 'indirizzo posta elettronica', 'indirizzo posta elettronica 2', 'indirizzo posta elettronica 3',
  'email'];
const URLS = { 'web page': 'other', 'pagina web': 'other', 'personal web page': 'home', 'business web page': 'work' };
const ADDR = {}, EN = [['street', 'street'], ['city', 'city'], ['state', 'region'], ['postal code', 'code'], ['country/region', 'country'], ['country', 'country']];
const IT = [['via', 'street'], ['città', 'city'], ['provincia', 'region'], ['cap', 'code'], ['paese/area geografica', 'country'], ['paese', 'country'], ['indirizzo', 'street']];
for (const [en, lab] of [['business', 'work'], ['home', 'home'], ['other', 'other']]) for (const [p, k] of EN) ADDR[`${en} ${p}`] = [lab, k];
for (const [it, lab] of [['ufficio', 'work'], ['abitazione', 'home'], ['altro', 'other']]) for (const [p, k] of IT) ADDR[`${p} (${it})`] = [lab, k];

/** The contacts of a CSV of Google or Outlook. */
function readCsv(text) {
  const rows = csvRows(text);
  if (rows.length < 2) return [];
  const head = rows.shift().map((h) => trim(h).toLowerCase()), out = [];
  const multi = (s) => s.split(/\s*:::\s*/u), star = (s) => s.replace(/^[* ]+/, '');
  for (const r of rows) {
    const c = blank(), cells = Object.create(null);
    head.forEach((h, i) => { cells[h] = trim(r[i] ?? ''); });
    const get = (names) => names.map((n) => cells[n]).find((v) => v) || '';
    for (const k of TEXT) c[k] = get(ONE[k]);
    c.notes = get(ONE.notes).replace(/\r/g, '');
    c.birthday = birthday(get(ONE.birthday));
    for (let g of get(ONE.categories).split(/\s*(?::::|;)\s*/u)) {
      g = trim(g);
      if (g === '') continue;
      if (['* starred', 'starred'].includes(g.toLowerCase())) { c.favorite = true; continue; }
      if (g[0] === '*' || ['mycontacts', 'my contacts'].includes(g.toLowerCase())) continue; // Google's own groups ("* myContacts")
      c.categories.push(g);
    }
    // Google: "E-mail 1 - Label" (or "- Type") + "E-mail 1 - Value", several values joined with " ::: "
    for (const [kind, word] of [['emails', 'e-mail'], ['phones', 'phone'], ['urls', 'website']]) {
      for (let i = 1; i <= 12; i++) {
        const v = cells[`${word} ${i} - value`] ?? '';
        if (v === '') continue;
        const labs = multi(cells[`${word} ${i} - label`] ?? cells[`${word} ${i} - type`] ?? '');
        multi(v).forEach((x, n) => { if (x !== '') c[kind].push({ label: labelWord(star(labs[n] ?? labs[0])), value: x }); });
      }
    }
    for (let i = 1; i <= 6; i++) {
      const at = (k) => cells[`address ${i} - ${k}`] ?? '';
      const a = { label: labelWord(star(cells[`address ${i} - label`] ?? cells[`address ${i} - type`] ?? '')),
        street: trim(at('street') + (at('extended address') !== '' ? '\n' + at('extended address') : '') + (at('po box') !== '' ? '\n' + at('po box') : '')),
        city: at('city'), region: at('region'), code: at('postal code'), country: at('country') };
      if (PARTS.every((k) => a[k] === '') && at('formatted') !== '') a.street = at('formatted');
      if (PARTS.some((k) => a[k] !== '')) c.addresses.push(a);
    }
    // Outlook: a column for each kind
    for (const [h, lab] of Object.entries(PHONES)) if (cells[h]) c.phones.push({ label: lab, value: cells[h] });
    for (const h of EMAILS) if (cells[h] && cells[h].includes('@')) c.emails.push({ label: 'other', value: cells[h] });
    for (const [h, lab] of Object.entries(URLS)) if (cells[h]) c.urls.push({ label: lab, value: cells[h] });
    const ad = {};
    for (const [h, [lab, k]] of Object.entries(ADDR)) if (cells[h]) (ad[lab] ||= {})[k] = cells[h];
    for (const [lab, parts] of Object.entries(ad)) c.addresses.push({ label: lab, ...Object.fromEntries(PARTS.map((k) => [k, parts[k] || ''])) });
    // only a full name (Google's "Name", or a list made by hand)
    const fn = c.first === '' && c.last === '' ? get(ONE.fullname) : '';
    if (fn !== '') {
      const p = fn.split(/\s+/u);
      c.last = p.length > 1 ? p.pop() : '';
      c.first = p.join(' ');
    }
    for (const k of LISTS) { const seen = new Set(); c[k] = c[k].filter((x) => { const s = JSON.stringify(x); return !seen.has(s) && seen.add(s); }); }
    if (display(c) !== '') out.push(c);
  }
  return out;
}

// ------------------------------------------------------------------ CSV: writing

/** A cell of a CSV, safe for spreadsheets (a value starting with = + - @ is not run as a formula, a phone number aside). */
function csvCell(s) {
  if (s !== '' && '=+-@'.includes(s[0]) && !/^\+?[\d\s().-]+$/.test(s)) s = "'" + s;
  return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

const OUTLOOK = ['First Name', 'Middle Name', 'Last Name', 'Title', 'Suffix', 'Nickname', 'Company', 'Department', 'Job Title', 'Business Street', 'Business City',
  'Business State', 'Business Postal Code', 'Business Country/Region', 'Home Street', 'Home City', 'Home State', 'Home Postal Code', 'Home Country/Region', 'Other Street',
  'Other City', 'Other State', 'Other Postal Code', 'Other Country/Region', 'Business Phone', 'Business Phone 2', 'Home Phone', 'Home Phone 2', 'Mobile Phone', 'Other Phone',
  'Business Fax', 'Pager', 'E-mail Address', 'E-mail 2 Address', 'E-mail 3 Address', 'Birthday', 'Notes', 'Web Page', 'Categories'];
const GLABEL = { home: 'Home', work: 'Work', mobile: 'Mobile', main: 'Main', fax: 'Work Fax', pager: 'Pager', school: 'School', other: 'Other' };

/** The contacts as a CSV that Google Contacts ('google') or Outlook ('outlook') imports. */
function writeCsv(cs, flavour) {
  const rows = [];
  if (flavour === 'outlook') {
    rows.push(OUTLOOK);
    const slots = { work: ['Business Phone', 'Business Phone 2'], home: ['Home Phone', 'Home Phone 2'], mobile: ['Mobile Phone'], fax: ['Business Fax'], pager: ['Pager'],
      other: ['Other Phone'] };
    const every = Object.values(slots).flat();
    for (const c of cs) {
      const r = Object.fromEntries(OUTLOOK.map((h) => [h, '']));
      Object.assign(r, { 'First Name': c.first, 'Middle Name': c.middle, 'Last Name': c.last, Title: c.prefix, Suffix: c.suffix, Nickname: c.nickname, Company: c.company,
        Department: c.department, 'Job Title': c.title });
      for (const [lab, w] of [['work', 'Business'], ['home', 'Home'], ['other', 'Other']]) {
        for (const a of c.addresses) {
          if ((a.label === lab || (lab === 'other' && !['work', 'home'].includes(a.label))) && r[`${w} Street`] === '') {
            Object.assign(r, { [`${w} Street`]: a.street, [`${w} City`]: a.city, [`${w} State`]: a.region, [`${w} Postal Code`]: a.code, [`${w} Country/Region`]: a.country });
          }
        }
      }
      for (const p of c.phones) {
        const s = (has(slots, p.label) ? slots[p.label] : slots.other).find((x) => r[x] === '') || every.find((x) => r[x] === '');
        if (s) r[s] = p.value;
      }
      c.emails.slice(0, 3).forEach((m, i) => { r[['E-mail Address', 'E-mail 2 Address', 'E-mail 3 Address'][i]] = m.value; });
      const n = (a, b) => parseInt(c.birthday.slice(a, b), 10) || 0;
      if (c.birthday !== '' && c.birthday[0] !== '-') r.Birthday = `${n(5, 7)}/${n(8, 10)}/${c.birthday.slice(0, 4)}`;
      r.Notes = c.notes;
      r['Web Page'] = c.urls[0]?.value || '';
      r.Categories = c.categories.join(';');
      rows.push(OUTLOOK.map((h) => r[h]));
    }
  } else {
    const max = (k) => Math.max(1, ...cs.map((c) => c[k].length));
    const [ne, np, na, nu] = [max('emails'), max('phones'), max('addresses'), max('urls')];
    const head = ['First Name', 'Middle Name', 'Last Name', 'Name Prefix', 'Name Suffix', 'Nickname', 'Organization Name', 'Organization Title', 'Organization Department',
      'Birthday', 'Notes', 'Labels'];
    for (let i = 1; i <= ne; i++) head.push(`E-mail ${i} - Label`, `E-mail ${i} - Value`);
    for (let i = 1; i <= np; i++) head.push(`Phone ${i} - Label`, `Phone ${i} - Value`);
    for (let i = 1; i <= na; i++) head.push(...['Label', 'Street', 'City', 'Region', 'Postal Code', 'Country'].map((k) => `Address ${i} - ${k}`));
    for (let i = 1; i <= nu; i++) head.push(`Website ${i} - Label`, `Website ${i} - Value`);
    rows.push(head);
    const gl = (x) => (x ? (has(GLABEL, x.label) ? GLABEL[x.label] : x.label) : '');
    for (const c of cs) {
      const labels = [...c.categories, '* myContacts', ...(c.favorite ? ['* starred'] : [])];
      const r = [c.first, c.middle, c.last, c.prefix, c.suffix, c.nickname, c.company, c.title, c.department, c.birthday, c.notes, labels.join(' ::: ')];
      for (let i = 0; i < ne; i++) r.push(gl(c.emails[i]), c.emails[i]?.value || '');
      for (let i = 0; i < np; i++) r.push(gl(c.phones[i]), c.phones[i]?.value || '');
      for (let i = 0; i < na; i++) { const a = c.addresses[i]; r.push(gl(a), a?.street || '', a?.city || '', a?.region || '', a?.code || '', a?.country || ''); }
      for (let i = 0; i < nu; i++) r.push(gl(c.urls[i]), c.urls[i]?.value || '');
      rows.push(r);
    }
  }
  return '\ufeff' + rows.map((r) => r.map((x) => csvCell(String(x))).join(',')).join('\r\n') + '\r\n';
}

// ------------------------------------------------------------------ the book

/**
 * The contacts read from a vCard or a CSV as a book of .savcon, as SavContacts imports them: their categories become groups
 * (by name, any case), the line breaks of the notes and the streets are "\n".
 */
function toBook(list, title) {
  const groups = [], byName = new Map(), codes = new Set();
  const code = () => {
    const abc = 'abcdefghijkmnopqrstuvwxyz23456789';
    for (;;) {
      const c = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => abc[b % abc.length]).join('');
      if (!codes.has(c)) { codes.add(c); return c; }
    }
  };
  const groupOf = (name) => {
    name = [...trim(String(name).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '')).replace(/\s+/gu, ' ')].slice(0, 60).join('');
    if (!name) return null;
    const k = name.toLowerCase();
    if (byName.has(k)) return byName.get(k);
    if (groups.length >= MAX_GROUPS) return null;
    const g = { id: code(), name, color: GROUP_COLORS[groups.length % GROUP_COLORS.length] };
    groups.push(g);
    byName.set(k, g.id);
    return g.id;
  };
  const lf = (s) => s.replace(/\r\n?/g, '\n');
  const contacts = list.map(({ categories, ...c }) => {
    const ids = [...new Set(categories.map(groupOf).filter(Boolean))], x = { uid: c.uid };
    for (const k of TEXT) x[k] = c[k];
    return Object.assign(x, { birthday: c.birthday, notes: lf(c.notes), emails: c.emails, phones: c.phones, addresses: c.addresses.map((a) => ({ ...a, street: lf(a.street) })),
      urls: c.urls, groups: ids, favorite: c.favorite, other: c.other, photo: c.photo });
  });
  return { title, contacts, groups };
}

/** A contact of a book as the writers of vCard and CSV want it: every field there, of its type, its groups as names. */
function norm(c, names) {
  const s = (v) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
  const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  const x = { uid: s(c.uid) };
  for (const k of TEXT) x[k] = s(c[k]);
  x.birthday = s(c.birthday);
  x.notes = s(c.notes);
  for (const k of ['emails', 'phones', 'urls']) x[k] = list(c[k]).map((y) => ({ label: s(y.label) || 'other', value: s(y.value) })).filter((y) => y.value !== '');
  x.addresses = list(c.addresses).map((y) => ({ label: s(y.label) || 'other', ...Object.fromEntries(PARTS.map((k) => [k, s(y[k])])) }))
    .filter((y) => PARTS.some((k) => y[k] !== ''));
  x.categories = (Array.isArray(c.groups) ? c.groups : []).map((g) => names.get(String(g))).filter(Boolean);
  x.favorite = !!c.favorite;
  // one line each: a line break inside would start a property of its own
  x.other = (Array.isArray(c.other) ? c.other : []).filter((o) => typeof o === 'string').map((o) => o.replace(/[\r\n]+/g, ''));
  x.photo = photoOf(c.photo, true);
  return x;
}

/** The contacts of a .savcon (JSON): every field kept as it is, the missing ones filled. */
function readSavcon(text, title) {
  let d;
  try { d = JSON.parse(text); } catch { throw err('bad_file'); }
  if (d?.format !== 'savcon' || !Array.isArray(d.contacts)) throw err('bad_file');
  const groups = (Array.isArray(d.groups) ? d.groups : []).filter((g) => g && typeof g === 'object' && g.id != null && g.name != null);
  const fill = { ...blank(), groups: [] };
  delete fill.categories;
  const contacts = d.contacts.filter((c) => c && typeof c === 'object' && !Array.isArray(c))
    .map((c) => ({ ...c, ...Object.fromEntries(Object.entries(fill).filter(([k]) => !has(c, k))) }));
  return { title, contacts, groups };
}

/** Reads a contacts file. fmt: 'vcf' | 'csv' | 'savcon'. Returns {title, contacts, groups} in the model of .savcon. */
export async function readContacts(file, fmt) {
  if (file.size > MAX_BYTES) throw err('file_big');
  let text;
  try { text = textOf(new Uint8Array(await file.arrayBuffer()), fmt === 'vcf'); } catch { throw err('bad_file'); }
  // nothing in it, or not text (a file of another kind given the name of this one)
  if (!trim(text) || text.includes('\0')) throw err('bad_file');
  const title = titleOf(file);
  let list;
  if (fmt === 'savcon') {
    const book = readSavcon(text, title);
    if (!book.contacts.length) throw err('no_contacts');
    return book;
  }
  if (fmt === 'vcf') {
    if (!/^BEGIN:VCARD\s*$/im.test(text)) throw err('bad_file');
    list = readVcards(text).filter((c) => !isEmpty(c));
  } else if (fmt === 'csv') list = readCsv(text);
  else throw err('no_route');
  if (!list.length) throw err('no_contacts');
  return toBook(list, title);
}

/** Writes them. fmt: 'vcf' | 'csv' | 'savcon'. opt.csv: 'google' (default) | 'outlook'; opt.vcard: '3.0' (default) | '4.0'. Returns a Blob. */
export async function writeContacts(book, fmt, opt = {}) {
  const groups = (Array.isArray(book?.groups) ? book.groups : []).filter((g) => g && typeof g === 'object' && g.id != null && g.name != null);
  const contacts = (Array.isArray(book?.contacts) ? book.contacts : []).filter((c) => c && typeof c === 'object' && !Array.isArray(c));
  if (fmt === 'savcon') {
    const json = { format: 'savcon', version: 1, app: 'SavConverter', exported: new Date().toISOString(), groups, contacts };
    return new Blob([JSON.stringify(json)], { type: MIME.savcon });
  }
  const names = new Map(groups.map((g) => [String(g.id), String(g.name)])), cs = contacts.map((c) => norm(c, names));
  if (fmt === 'vcf') {
    const ver = String(opt.vcard || '').startsWith('4') ? '4.0' : '3.0';
    return new Blob([cs.map((c) => writeCard(c, ver)).join('')], { type: MIME.vcf });
  }
  if (fmt === 'csv') return new Blob([writeCsv(cs, opt.csv === 'outlook' ? 'outlook' : 'google')], { type: MIME.csv });
  throw err('no_route');
}
