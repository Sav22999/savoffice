/**
 * Codes from a PDF: the reports and printouts other apps make of their codes, for example the «Data in iCloud» report of
 * Step Two (Account Name, Email Address or Username, Secret Key, Hash Algorithm, Period, Digits, one block per account).
 * Read in this page with pdf.js (the copy of SavPdfs: ../../savpdfs/vendor/), nothing leaves the device:
 *   1. the text, rebuilt line by line from the position of every piece (such reports often write digits and some letters
 *      as separate pieces, in another font: read in their order they break the keys apart), without the text that is
 *      turned (watermarks);
 *   2. in that text: the links otpauth:// and the blocks «label: value» of a code (fromLines);
 *   3. when the text has no code: the pages drawn and their QR codes read (printouts with QR codes).
 */
import { fromText, fromUri, normalise } from './otp.js';

let lib = null;
async function pdfjs() {
  if (lib) return lib;
  const base = new URL('../../savpdfs/vendor/', import.meta.url);
  const L = await import(new URL('pdf.min.mjs', base).href);
  if (typeof window !== 'undefined') L.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', base).href;
  return (lib = L);
}
export const setPdfjs = (L) => { lib = L; }; // the tests, outside a browser

/** The lines of a page: the pieces of text grouped by their height, each line in the order of its pieces from the left. */
export function linesOf(items) {
  const pieces = items.filter((x) => x.str && Math.abs(x.transform[1]) < 1e-3 && Math.abs(x.transform[2]) < 1e-3) // upright text only
    .map((x) => ({ s: x.str, x: x.transform[4], y: x.transform[5], w: x.width || 0, h: Math.abs(x.transform[3]) || x.height || 10 }));
  pieces.sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = [];
  for (const p of pieces) {
    const line = lines.find((l) => Math.abs(l.y - p.y) <= Math.max(2, Math.min(l.h, p.h) * 0.45));
    if (line) line.ps.push(p); else lines.push({ y: p.y, h: p.h, ps: [p] });
  }
  lines.sort((a, b) => b.y - a.y);
  return lines.map((l) => {
    l.ps.sort((a, b) => a.x - b.x);
    let out = '', end = null;
    for (const p of l.ps) {
      // a gap wider than a third of the height of the text is a space; pieces that touch are one word
      if (end !== null && p.x - end > l.h * 0.3 && !out.endsWith(' ') && !p.s.startsWith(' ')) out += ' ';
      out += p.s;
      end = p.x + p.w;
    }
    return out.replace(/\s+/g, ' ').trim();
  }).filter(Boolean);
}

/**
 * Labels of the blocks of a code, in English and Italian: what other apps write before each value. A block starts at the
 * name of the account (or of the site); the key may go on over several lines, until the next label.
 */
const LABELS = [
  ['name', /^(account name|account|name|service|site|website|issuer|nome( dell['’]account)?|servizio|sito|emittente)\s*:\s*/i],
  ['user', /^(e-?mail( address)?( or username)?|username|user ?name|login|utente|nome utente|indirizzo e-?mail)\s*:\s*/i],
  ['secret', /^(secret( key)?|key|totp( secret)?|chiave( segreta)?|segreto|codice segreto)\s*:\s*/i],
  ['algo', /^(hash algorithm|algorithm|algoritmo( di hash)?)\s*:\s*/i],
  ['period', /^(period|interval|time step|periodo|intervallo)\s*:\s*/i],
  ['digits', /^(digits|length|code length|cifre|lunghezza)\s*:\s*/i],
  ['type', /^(type|kind|tipo)\s*:\s*/i],
  ['counter', /^(counter|contatore)\s*:\s*/i],
  ['other', /^[A-Za-zÀ-ÿ][\wÀ-ÿ ’'-]{0,30}:\s*/],
];

/** The codes in the lines of a report: {codes, skipped}. */
export function fromLines(lines) {
  const res = { codes: [], skipped: 0 };
  // the links first (a link may be cut over two lines: joined when the next line goes on without a space)
  const joined = lines.join('\n').replace(/(otpauth(?:-migration)?:\/\/\S+)\n(?=[\w%&=.-]+(?:\n|$))/gi, '$1');
  const links = fromText(joined.split('\n').filter((l) => /(otpauth|steam):/i.test(l)).map((l) => l.slice(l.search(/(otpauth|steam):/i))).join('\n'));
  res.codes.push(...links.codes);
  res.skipped += links.skipped;
  // then the blocks «label: value»
  let cur = null, last = null;
  const done = () => {
    if (cur?.secret) {
      const per = parseInt(String(cur.period || '').replace(/\D/g, ''), 10);
      const x = normalise({ type: /hotp|counter|contatore/i.test(cur.type || '') ? 'hotp' : /steam/i.test(cur.type || '') ? 'steam' : 'totp', secret: cur.secret, issuer: cur.name, account: cur.user,
        algo: String(cur.algo || 'SHA1').replace(/[^a-z0-9]/gi, ''), digits: parseInt(String(cur.digits || '').replace(/\D/g, ''), 10) || 6, period: per || 30, counter: parseInt(String(cur.counter || '').replace(/\D/g, ''), 10) || 0 });
      if (x) res.codes.push(x); else res.skipped++;
    }
    cur = null;
  };
  for (const line of lines) {
    if (/(otpauth|steam):/i.test(line)) continue;
    const hit = LABELS.find(([, re]) => re.test(line));
    if (!hit) {
      // a line without a label goes on with the value before it, when that was the key (a long key wraps)
      if (cur && last === 'secret' && /^[A-Z2-7=\s-]+$/i.test(line)) cur.secret += line;
      else last = null;
      continue;
    }
    const [k, re] = hit, v = line.replace(re, '').trim();
    if (k === 'name') { done(); cur = { name: v }; last = k; continue; }
    if (k === 'other') { last = null; continue; }
    if (!cur) cur = {};
    if (k === 'secret' && cur.secret) { done(); cur = { secret: v }; last = k; continue; } // a second key without a name: another code
    cur[k] = v;
    last = k;
  }
  done();
  return res;
}

/**
 * The codes of a PDF file: {codes, skipped, qr} (qr: how many were read from QR codes). onPage(i, n) says how far it is.
 * readQr(canvas): the reader of QR codes (./qr.js), asked only when the text holds no code.
 */
export async function fromPdf(data, { readQr, onPage } = {}) {
  const L = await pdfjs();
  // SavOffice for iPhone, iPad and Mac: a protected PDF is opened with the ciphers of the system (savpdfs/assets/crypt.js)
  if (globalThis.window?.__savofficeIos) data = await (await import(new URL('../../savpdfs/assets/crypt.js', import.meta.url).href)).clearPdf(new Uint8Array(data));
  const doc = await L.getDocument({ data, isEvalSupported: false, enableXfa: false, disableFontFace: true }).promise;
  try {
    const lines = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      lines.push(...linesOf((await page.getTextContent()).items));
      onPage?.(i, doc.numPages);
    }
    const res = { ...fromLines(lines), qr: 0 };
    if (res.codes.length || !readQr || typeof document === 'undefined') return res;
    for (let i = 1; i <= Math.min(doc.numPages, 40); i++) {
      const page = await doc.getPage(i), vp = page.getViewport({ scale: 2 });
      const c = document.createElement('canvas');
      c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
      await page.render({ canvasContext: c.getContext('2d', { willReadFrequently: true }), viewport: vp }).promise;
      for (const text of await readQr(c)) {
        const r = /^otpauth-migration:/i.test(text) || /\s/.test(text.trim()) ? fromText(text) : { codes: [fromUri(text)].filter(Boolean), skipped: fromUri(text) ? 0 : 1 };
        res.codes.push(...r.codes); res.skipped += r.skipped; res.qr += r.codes.length;
      }
      c.width = c.height = 0;
      onPage?.(i, doc.numPages);
    }
    return res;
  } finally { doc.destroy(); }
}
