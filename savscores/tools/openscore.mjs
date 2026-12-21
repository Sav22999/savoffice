/**
 * The index of the external sources the Catalogue searches besides its own scores: the two collections of OpenScore
 * (CC0, MusicXML on GitHub), the Lieder (voice and piano) and the String Quartets.
 *
 *   node savscores/tools/openscore.mjs        writes savscores/lib/openscore.json
 *
 * It reads the metadata of each collection (data/composers.yaml, scores.yaml, sets.yaml) and its tree, at the commit of
 * main it finds, so that every path of the index stays valid (the files are read at that commit, lib/external.php).
 * Only the works of composers who died more than 70 years before the end of the year it runs in (public domain in
 * the European Union too), and only those with a .mxl in the tree.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '../lib/openscore.json');
const LAST_DEATH = new Date().getFullYear() - 71; // died in this year or before: public domain on 1 January of this year

const SOURCES = {
  L: { repo: 'OpenScore/Lieder', name: 'OpenScore Lieder', site: 'https://fourscoreandmore.org/openscore/lieder/', prefix: 'lc', ms: 'https://musescore.com/openscore-lieder-corpus/scores/' },
  Q: { repo: 'OpenScore/StringQuartets', name: 'OpenScore String Quartets', site: 'https://fourscoreandmore.org/openscore/stringquartets/', prefix: 'sq', ms: 'https://musescore.com/openscore-string-quartets/scores/' },
};

async function get(url, json = false) {
  const r = await fetch(url, { headers: { 'User-Agent': 'savscores-index', Accept: json ? 'application/vnd.github+json' : '*/*' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return json ? r.json() : r.text();
}

/** The flat YAML of OpenScore (StrictYAML): an id, then its fields indented by two spaces. */
function yaml(text) {
  const out = new Map();
  let cur = null;
  for (const line of text.split('\n')) {
    let m = line.match(/^(\d+):\s*$/);
    if (m) { cur = {}; out.set(m[1], cur); continue; }
    m = cur && line.match(/^ {2}([A-Za-z_]+):\s?(.*)$/);
    if (m) cur[m[1]] = m[2].replace(/^'(.*)'$/, '$1').replace(/^"(.*)"$/, '$1').trim();
  }
  return out;
}

/** A segment of a path as words: «03_Heidenröslein,_D.257» → «Heidenröslein, D.257». */
const words = (seg) => (seg || '').replace(/^\d+[a-z]?_/, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();

const composers = [], cIndex = new Map(), scores = [], sources = {};
for (const [k, src] of Object.entries(SOURCES)) {
  const sha = (await get(`https://api.github.com/repos/${src.repo}/commits/main`, true)).sha;
  const tree = await get(`https://api.github.com/repos/${src.repo}/git/trees/${sha}?recursive=1`, true);
  if (tree.truncated) throw new Error('tree truncated: ' + src.repo);
  const mxl = new Map(); // score id → path of its .mxl
  for (const x of tree.tree) {
    const m = x.type === 'blob' && x.path.match(new RegExp(`^scores/(.+)/${src.prefix}(\\d+)\\.mxl$`));
    if (m) mxl.set(m[2], { path: x.path, size: x.size });
  }
  const raw = (f) => get(`https://raw.githubusercontent.com/${src.repo}/${sha}/${f}`);
  const [C, P, T] = await Promise.all([raw('data/composers.yaml'), raw('data/scores.yaml'), raw('data/sets.yaml')].map((p) => p.then(yaml)));
  const byPath = new Map([...C.values()].map((c) => [c.path, c]));
  let n = 0, old = 0;
  for (const [id, s] of P) {
    const file = mxl.get(id);
    if (!file) continue;
    const parts = (s.path || '').split('/'), set = T.get(s.set_id) || null;
    const c = byPath.get(parts[0]) || (set && [...C.entries()].find(([cid]) => cid === set.composer_id)?.[1]);
    if (!c?.name) continue;
    const died = +c.died || 0;
    if (!died || died > LAST_DEATH) { old++; continue; }
    if (!cIndex.has(c.name)) { cIndex.set(c.name, composers.length); composers.push({ n: c.name, b: +c.born || 0, d: died, w: c.wikipedia || '' }); }
    const setName = set?.name && !/^Other songs by /i.test(set.name) ? set.name : '';
    const title = k === 'Q' ? (s.name || words(parts.at(-1))) : words(parts.at(-1));
    scores.push({ id: k + id, t: title, s: setName && setName !== title ? setName : '', c: cIndex.get(c.name), ...(s.lyricist ? { ly: s.lyricist } : {}), ...(s.language ? { lg: s.language } : {}),
      ...(k === 'Q' && set?.movements ? { mv: +set.movements } : {}), p: file.path, kb: Math.round(file.size / 1024) });
    n++;
  }
  sources[k] = { repo: src.repo, sha, name: src.name, site: src.site, ms: src.ms, licence: 'CC0-1.0' };
  console.log(`${src.name}: ${n} scores (${old} left out: composers who died after ${LAST_DEATH}), commit ${sha.slice(0, 7)}`);
}
scores.sort((a, b) => composers[a.c].n.localeCompare(composers[b.c].n) || a.s.localeCompare(b.s) || a.t.localeCompare(b.t));
fs.writeFileSync(OUT, JSON.stringify({ built: new Date().toISOString().slice(0, 10), lastDeath: LAST_DEATH, sources, composers, scores }));
console.log(`${scores.length} scores, ${composers.length} composers → lib/openscore.json (${Math.round(fs.statSync(OUT).size / 1024)} KB)`);
