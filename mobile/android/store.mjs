#!/usr/bin/env node
/*
 * SavOffice for Android — the texts of the Google Play listing of each app, in the layout of fastlane that the other apps
 * already use (tools/store/README.md): <app>/store/<en-US|it-IT>/title.txt, short_description.txt, full_description.txt.
 * Made from what the site says of each app (desktop/src/catalog.json, desktop/src/launcher/details.js). An app that already
 * has its texts keeps them (--force writes them again).
 *   node mobile/android/store.mjs [--force] [app…]
 * SavOffice, the app with all of them in it, has its texts here (HUB below), in mobile/android/savoffice/store/.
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

// Google Play wants this line of the apps that declare health features there (the sleep in SavDiary, the workouts in SavTrackers).
const HEALTH = {
  slugs: ['savdiary', 'savtrackers'],
  en: (name) => `${name} is not a medical device: it does not diagnose, treat, cure or prevent any medical condition. For your health, ask a doctor.`,
  it: (name) => `${name} non è un dispositivo medico: non diagnostica, tratta, cura o previene alcuna malattia. Per la tua salute, rivolgiti a un medico.`,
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
      ...(HEALTH.slugs.includes(app.slug) ? [HEALTH[lang](app.name), ''] : []),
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
// SavOffice: all the apps in one
const HUB = {
  en: {
    short: 'All the SavOffice apps in one: documents, drive, mail, photos. Free, no ads.',
    lead: (n) => `All of SavOffice in a single app: ${n} apps with one account and one sign-in, from documents and spreadsheets to mail, calendar, photos and notes.`,
    feat: [
      'One grid with every app: each one opens as an app of its own, with its name and icon among the recent apps',
      'Sign in once: every app is ready, and they open each other',
      'Opens your files: Word, Excel, PowerPoint, OpenDocument, PDF, CSV, EPUB, iCalendar, vCard, draw.io and the formats of SavOffice, with “Open with” and “Share”',
      'Put the apps you use most on the home screen: press and hold one in the grid',
      'Light: one small app, with the tools loaded when you open them, then kept for when you are offline',
      'The apps are also available one by one: install SavOffice, only the ones you need, or both',
      'Made for phones and tablets, in light and dark',
    ],
    apps: 'The apps', free: W.en.free, by: W.en.by,
  },
  it: {
    short: 'Tutte le app di SavOffice in una: documenti, drive, posta. Senza pubblicità.',
    lead: (n) => `Tutto SavOffice in una sola app: ${n} app con un solo account e un solo accesso, dai documenti e fogli di calcolo a posta, calendario, foto e quaderni.`,
    feat: [
      'Una griglia con tutte le app: ognuna si apre come un’app a sé, con il suo nome e la sua icona tra le app recenti',
      'Accedi una volta: tutte le app sono pronte e si aprono a vicenda',
      'Apre i tuoi file: Word, Excel, PowerPoint, OpenDocument, PDF, CSV, EPUB, iCalendar, vCard, draw.io e i formati di SavOffice, con «Apri con» e «Condividi»',
      'Metti le app che usi di più nella schermata Home: tienine premuta una nella griglia',
      'Leggera: una sola piccola app, con gli strumenti caricati quando li apri e poi conservati per quando sei offline',
      'Le app ci sono anche una per una: installa SavOffice, solo quelle che ti servono, o entrambe',
      'Pensata per telefoni e tablet, chiara e scura',
    ],
    apps: 'Le app', free: W.it.free, by: W.it.by,
  },
};
if (!only.length || only.includes('savoffice')) for (const [lang, dir] of [['en', 'en-US'], ['it', 'it-IT']]) {
  const out = path.join(HERE, 'savoffice/store', dir), h = HUB[lang];
  if (!force && fs.existsSync(path.join(out, 'full_description.txt'))) continue;
  if (h.short.length > 80) throw new Error(`savoffice ${dir}: the short description is longer than 80 characters`);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'title.txt'), 'SavOffice\n');
  fs.writeFileSync(path.join(out, 'short_description.txt'), h.short + '\n');
  fs.writeFileSync(path.join(out, 'full_description.txt'), cut([h.lead(catalog.length), '', ...h.feat.map((x) => `• ${x}`), '', `${h.apps}:`, ...catalog.map((a) => `• ${a.name}: ${a[lang].short.replace(/^[A-Z](?=[a-zà-ù])/, (c) => c.toLowerCase())}`), '', HEALTH[lang]('SavOffice'), '', h.free, h.by].join('\n'), 4000) + '\n');
  done.push(`savoffice ${dir}`);
}
console.log(`Store texts written: ${done.length ? done.join(', ') : 'none (all there; --force to write them again)'}`);
