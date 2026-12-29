/*
 * SavOffice — the files of the Quick Look extensions (iPhone, iPad and Mac): page.html, thumb.html and every module, style, typeface and
 * picture of the repository it can ask for, at their own places, in one folder. Needs only Node:
 *   node mobile/quicklook/build.mjs <folder>
 * The same typeface used by two apps is copied once: same.json says which address is which file.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = process.env.ROOT || path.resolve(HERE, '../..'), OUT = path.resolve(process.argv[2] || path.join(HERE, 'build'));
const PAGES = ['savdocuments', 'savbooks'];
/** Where it begins: what the preview asks for by an address made while it runs, which no import names. */
const start = [
  'assets/savoffice/preview.js', 'assets/savoffice/preview.css', 'assets/sav/sav.js', 'assets/sav/sav.css',
  ...PAGES.flatMap((a) => ['editor', 'settings', 'fonts', 'thumbs', 'clean'].map((f) => `${a}/assets/${f}.js`)), ...PAGES.flatMap((a) => ['fonts', 'doc', 'app'].map((f) => `${a}/assets/${f}.css`)),
  'savspreadsheets/assets/app.css', 'savpresentations/assets/app.css', 'savpdfs/vendor/pdf.min.mjs', 'savpdfs/vendor/pdf.worker.min.mjs',
  ...['core', 'local', 'zip'].map((f) => `savpresentations/assets/${f}.js`),
  ...['savpresentations', 'savscores', 'savwhiteboard', 'savdiagrams', 'savnotes'].flatMap((a) => folder(a + '/fonts')),
  ...JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/src/catalog.json'), 'utf8')).map((a) => `${a.slug}/icons/favicon.svg`),
];
function folder(dir) { return fs.existsSync(path.join(ROOT, dir)) ? fs.readdirSync(path.join(ROOT, dir), { recursive: true }).map((f) => path.join(dir, f)).filter((f) => /\.(woff2?|ttf|otf)$/.test(f)) : []; }
/** The files of other programs are shown by the system: how they are read is left out. */
const SKIP = /\/(import-(ppt|pptx|odp)|heic)\.js$|\/assets\/(api|sw)\.js$/;

const seen = new Set(), todo = [...start];
while (todo.length) {
  const f = path.normalize(todo.pop());
  if (seen.has(f) || f.startsWith('..') || SKIP.test(f) || !fs.existsSync(path.join(ROOT, f)) || !fs.statSync(path.join(ROOT, f)).isFile()) continue;
  seen.add(f);
  if (/\/vendor\//.test(f)) continue;
  const text = /\.(m?js|css)$/.test(f) ? fs.readFileSync(path.join(ROOT, f), 'utf8') : '';
  const names = /\.css$/.test(f) ? text.matchAll(/url\(\s*["']?((?!data:)[^"')]+)["']?\s*\)/g) : text.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["'`](\.{1,2}\/[^"'`$]+)["'`]/g);
  for (const m of names) todo.push(path.join(path.dirname(f), m[1].replace(/[?#].*/, '')));
}

/** pdf.js without its ciphers: the app uses only the ones of the system. A PDF with a password says that it is protected. */
function noCiphers(js) {
  for (const name of ['ARCFourCipher', 'AESBaseCipher', 'AES128Cipher', 'AES256Cipher', 'CipherTransformFactory']) {
    const at = js.indexOf(`class ${name}`);
    if (at < 0) throw new Error('pdf.js has changed: ' + name);
    let i = js.indexOf('{', at), deep = 0;
    do { if (js[i] === '{') deep++; else if (js[i] === '}') deep--; i++; } while (deep);
    js = `${js.slice(0, at)}class ${name}{constructor(){throw new PasswordException("",1)}}${js.slice(i)}`;
  }
  return js;
}

fs.rmSync(OUT, { recursive: true, force: true });
const by = new Map(), same = {};
let bytes = 0;
for (const f of [...seen].sort()) {
  const kept = fs.readFileSync(path.join(ROOT, f)), data = f.endsWith('pdf.worker.min.mjs') ? Buffer.from(noCiphers(kept.toString('utf8'))) : kept, hash = crypto.createHash('sha256').update(data).digest('hex');
  if (/\.(woff2?|ttf|otf)$/.test(f) && by.has(hash)) { same[f] = by.get(hash); continue; }
  by.set(hash, f);
  fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true });
  fs.writeFileSync(path.join(OUT, f), data);
  bytes += data.length;
}
fs.mkdirSync(path.join(OUT, 'quicklook'));
for (const f of ['page.html', 'thumb.html', 'page.css', 'page.js']) fs.copyFileSync(path.join(HERE, f), path.join(OUT, 'quicklook', f));
fs.writeFileSync(path.join(OUT, 'same.json'), JSON.stringify(same));
console.log(`${seen.size} files, ${(bytes / 1e6).toFixed(1)} MB, ${Object.keys(same).length} typefaces shared`);
