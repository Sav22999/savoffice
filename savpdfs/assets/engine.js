/**
 * The engines of SavPdfs, loaded only when needed:
 *   pdf.js 4.4.168 (Mozilla, Apache-2.0: vendor/LICENSE-pdfjs.txt) reads and draws the PDFs, in a worker of its own;
 *   pdf-lib 1.17.1 (MIT, vendor/pdf-lib.min.js, the global PDFLib) writes them, for the changes of the edit mode. When it is
 *   not on the server yet, editing says so (err_no_editing) instead of failing.
 * Nothing comes from another site: the policy of the page (index.php) allows scripts of this site only.
 */

let lib = null;
/** pdf.js, with its worker. */
export async function pdfjs() {
  if (lib) return lib;
  const L = await import('../vendor/pdf.min.mjs');
  L.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;
  return (lib = L);
}

const err = (code) => Object.assign(new Error(code), { code });

/**
 * Opens a PDF. ask(wrong) asks for its password (wrong: the one given was not right) and gives it back, or null to stop.
 * Gives back {doc, password}. bytes are copied: pdf.js hands its copy over to the worker.
 */
export async function openDoc(bytes, { ask, password } = {}) {
  const L = await pdfjs();
  const task = L.getDocument({ data: bytes.slice(), password: password || undefined, isEvalSupported: false, enableXfa: false, disableAutoFetch: true });
  let pw = password || '', stopped = false;
  task.onPassword = (update, reason) => {
    if (!ask) { stopped = true; task.destroy(); return; }
    Promise.resolve(ask(reason === L.PasswordResponses.INCORRECT_PASSWORD)).then((p) => { if (p == null) { stopped = true; task.destroy(); } else { pw = p; update(p); } });
  };
  try {
    const doc = await task.promise;
    return { doc, password: pw };
  } catch (e) {
    if (stopped) throw err('cancelled');
    if (e?.name === 'PasswordException') throw err('pdf_password');
    if (e?.name === 'InvalidPDFException' || e?.name === 'MissingPDFException') throw err('bad_pdf');
    throw Object.assign(e || err('bad_pdf'), { code: e?.code || 'bad_pdf' });
  }
}

/** Is this the start of a PDF? (the header %PDF- in its first kilobyte) */
export function looksPdf(bytes) {
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return false; // a ZIP (a .savpdf) keeps its PDF uncompressed: «%PDF-» is found in it too
  const n = Math.min(bytes.length, 1024);
  for (let i = 0; i < n - 4; i++) if (bytes[i] === 0x25 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x44 && bytes[i + 3] === 0x46 && bytes[i + 4] === 0x2d) return true;
  return false;
}

/** Which file it is: the SHA-256 of its bytes, cut to 40 hex characters (the same file is the same recent file everywhere). */
export async function fileKey(bytes) {
  try {
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return [...d].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 40);
  } catch {
    // no crypto.subtle (an address without https): a weaker hash of its size and of bytes taken along it
    let a = 0x811c9dc5, b = 0x01000193 ^ bytes.length;
    const step = Math.max(1, Math.floor(bytes.length / 65536));
    for (let i = 0; i < bytes.length; i += step) { a = Math.imul(a ^ bytes[i], 16777619) >>> 0; b = Math.imul(b ^ bytes[i] ^ i, 2246822519) >>> 0; }
    return (a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0')).repeat(3).slice(0, 40);
  }
}

/** The CSS pixels of one point of a PDF at 100% (a PDF counts 72 points to the inch, the screen 96 pixels). */
export const CSS_UNITS = 96 / 72;

/** A page drawn on a canvas, w CSS pixels wide (at most): for thumbnails and the pictures of the recent files. */
export async function pageCanvas(doc, n, w, dpr = Math.min(2, window.devicePixelRatio || 1)) {
  const page = await doc.getPage(n);
  const v1 = page.getViewport({ scale: 1 });
  const scale = (w / v1.width) * dpr, vp = page.getViewport({ scale });
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(vp.width));
  c.height = Math.max(1, Math.round(vp.height));
  const ctx = c.getContext('2d', { alpha: false });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  return c;
}

/** The little picture of the first page, as a data: address (JPEG, about 240 pixels wide). */
export async function thumbOf(doc) {
  try { const c = await pageCanvas(doc, 1, 240, 1); return c.toDataURL('image/jpeg', 0.72); } catch { return ''; }
}

let pl = null;
/** pdf-lib (vendor/pdf-lib.min.js), loaded the first time it is needed. Throws err_no_editing when it is not there. */
export function pdfLib() {
  if (window.PDFLib?.PDFDocument) return Promise.resolve(window.PDFLib);
  return (pl ||= new Promise((res, rej) => {
    const s = document.createElement('script');
    const no = () => { pl = null; s.remove(); rej(err('no_editing')); };
    s.src = new URL('../vendor/pdf-lib.min.js', import.meta.url).href;
    s.onload = () => (window.PDFLib?.PDFDocument ? res(window.PDFLib) : no());
    s.onerror = no;
    document.head.append(s);
  }));
}
