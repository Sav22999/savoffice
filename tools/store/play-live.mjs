#!/usr/bin/env node
/*
 * SavOffice — which apps have become public on Google Play since the site was last updated.
 *
 *   node tools/store/play-live.mjs            says what is public and what still waits, changes nothing
 *   node tools/store/play-live.mjs --write    also fills 'play' in data/projects.php (and 'savoffice_play' in data/site.php)
 *
 * Only the apps the site does not show as available yet are asked for. An app counts as public only when its page answers
 * 200 and carries its name: a 404 is "not yet", anything else is "unknown" and changes nothing.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const write = process.argv.includes('--write');
const files = { projects: join(root, 'data/projects.php'), site: join(root, 'data/site.php') };
const text = { projects: readFileSync(files.projects, 'utf8'), site: readFileSync(files.site, 'utf8') };

const entry = /\n    '(sav[a-z]+)' => \[\n\s*'name' => '([^']+)'[^\n]*?'play' => '([^']*)'/g;
const apps = [...text.projects.matchAll(entry)].map(([, slug, name, play]) => ({ slug, name, play }));
const hub = text.site.match(/'savoffice_play' => '([^']*)'/);
if (apps.length < 29 || !hub) { console.error(`cannot read the data: ${apps.length} apps, hub ${!!hub}`); process.exit(2); }
apps.push({ slug: 'savoffice', name: 'SavOffice', play: hub[1] });

async function state({ slug, name }) {
  try {
    const r = await fetch(`https://play.google.com/store/apps/details?id=com.saverio.${slug}&hl=en&gl=IT`, { signal: AbortSignal.timeout(20000) });
    if (r.status === 404) return 'waiting';
    const title = ((await r.text()).match(/<title[^>]*>([^<]*)/) || [])[1] || '';
    return r.status === 200 && title.startsWith(`${name} `) ? 'public' : `unknown (${r.status} ${title.slice(0, 60)})`;
  } catch (e) { return `unknown (${e.message})`; }
}

const found = { public: [], waiting: [], unknown: [] };
for (const a of apps.filter((a) => !a.play)) {
  const s = await state(a);
  found[s.split(' ')[0]].push(s.startsWith('unknown') ? `${a.name} ${s.slice(8)}` : a.name);
  if (s === 'public') {
    const id = `com.saverio.${a.slug}`;
    if (a.slug === 'savoffice') text.site = text.site.replace("'savoffice_play' => ''", `'savoffice_play' => '${id}'`);
    else text.projects = text.projects.replace(new RegExp(`(\\n    '${a.slug}' => \\[\\n[^\\n]*?'play' => ')'`), `$1${id}'`);
  }
  await new Promise((r) => setTimeout(r, 1000));
}
if (write && found.public.length) for (const k of Object.keys(files)) if (readFileSync(files[k], 'utf8') !== text[k]) writeFileSync(files[k], text[k]);

console.log(`on the site already: ${apps.filter((a) => a.play).length}`);
console.log(`newly public: ${found.public.join(', ') || 'none'}${write && found.public.length ? ' (written)' : ''}`);
console.log(`waiting: ${found.waiting.join(', ') || 'none'}`);
if (found.unknown.length) console.log(`unknown: ${found.unknown.join(', ')}`);
