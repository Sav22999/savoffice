#!/usr/bin/env node
/*
 * SavOffice for Android — the texts of the Google Play listing of each app, in the layout of fastlane that the other apps
 * already use (tools/store/README.md): <app>/store/<en-US|it-IT>/title.txt, short_description.txt, full_description.txt.
 * Made from what the site says of each app (desktop/src/catalog.json, desktop/src/launcher/details.js). An app that already
 * has its texts keeps them (--force writes them again).
 *   node mobile/android/store.mjs [--force] [app…]
 * The pictures: tools/store/compose.mjs (store.json), from the screenshots of the Android apps.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const args = process.argv.slice(2);
const force = args.includes('--force');
const only = args.filter((a) => a !== '--force');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/src/catalog.json'), 'utf8'));
const src = fs.readFileSync(path.join(ROOT, 'desktop/src/launcher/details.js'), 'utf8');
const details = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));

const W = {
  en: {
    files: 'Opens and saves', offline: 'Works offline: what you open stays on your device, and the changes are saved when the connection is back',
    suite: (n) => `Part of SavOffice, ${n} free apps with one account: the installed apps open each other and you sign in only once`,
    devices: 'Made for phones and tablets, in light and dark', free: 'Free, open source, no ads, no trackers.',
    by: 'Developed by Saverio Morelli.', tail: ' Free, no ads.',
  },
  it: {
    files: 'Apre e salva', offline: 'Funziona anche offline: ciò che apri resta sul dispositivo e le modifiche si salvano quando torna la connessione',
    suite: (n) => `Fa parte di SavOffice, ${n} app gratuite con un solo account: le app installate si aprono a vicenda e accedi una volta sola`,
    devices: 'Pensata per telefoni e tablet, chiara e scura', free: 'Gratis, open source, senza pubblicità e senza tracciamento.',
    by: 'Sviluppata da Saverio Morelli.', tail: ' Gratis, senza pubblicità.',
  },
};

const cut = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
const done = [];
for (const app of catalog) {
  if (only.length && !only.includes(app.slug)) continue;
  const det = details[app.slug];
  if (!det) continue;
  for (const [lang, dir] of [['en', 'en-US'], ['it', 'it-IT']]) {
    const out = path.join(ROOT, app.slug, 'store', dir);
    if (!force && fs.existsSync(path.join(out, 'full_description.txt'))) continue;
    const w = W[lang], d = det[lang], c = app[lang];
    const short = c.tag.length + w.tail.length <= 80 ? c.tag + w.tail : cut(c.tag, 80);
    const lines = [
      d.lead,
      '',
      // A feature without a title is written as its text alone; after a title the text starts in lower case, names excepted.
      ...d.feat.map(([t, x]) => !t ? `• ${x.replace(/\.$/, '')}` : `• ${t}: ${((lang === 'it' ? /^([A-Z][a-z]|[AI] )/ : /^[A-Z][a-z]/).test(x) && !/^(SavOffice|Sav[A-Z]|PDF|Word|Excel|Google|Gmail|Android|iPhone)/.test(x) ? x[0].toLowerCase() + x.slice(1) : x).replace(/\.$/, '')}`),
      ...(det.files?.length ? [`• ${w.files}: ${det.files.map(f => ({ 'Ogni file': ['any file', 'ogni file'], 'Allegati': ['attachments', 'allegati'] })[f]?.[lang === 'en' ? 0 : 1] ?? f).join(', ')}`] : []),
      ...(!/^(no|nessun)/i.test(d.offline || '') ? [`• ${w.offline}`] : []),
      `• ${w.suite(catalog.length)}`,
      `• ${w.devices}`,
      '',
      w.free,
      w.by,
    ];
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, 'title.txt'), cut(app.name, 30) + '\n');
    fs.writeFileSync(path.join(out, 'short_description.txt'), short + '\n');
    fs.writeFileSync(path.join(out, 'full_description.txt'), cut(lines.join('\n'), 4000) + '\n');
    done.push(`${app.slug} ${dir}`);
  }
}
console.log(`Store texts written: ${done.length ? done.join(', ') : 'none (all there; --force to write them again)'}`);
