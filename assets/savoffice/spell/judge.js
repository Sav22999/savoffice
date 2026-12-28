/**
 * Which words of a text are not in the dictionary of its language, and what else is wrong in it (rules.js). It runs in
 * worker.js, or in the page when a worker cannot start (an app opened without a connection for the first time).
 */
import { Speller } from './engine.js';
import { check } from './rules.js';
import { EXTRA } from './words.js';

const ready = {}; // language → its dictionaries (English has two: a word right in one of them is right)
export function learn(lang, files) { ready[lang] = files.map(([aff, dic]) => new Speller(aff, dic)); }
export const knows = (lang) => !!ready[lang];

const WORD = /[\p{L}\p{M}][\p{L}\p{M}\p{N}]*(?:[-'’.·][\p{L}\p{M}\p{N}]+)*['’]?/gu;
const ADDRESS = /(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w-]+\.[\w.]+|\b[\w-]+\.(?:com|it|eu|org|net|io|fr|de|es|uk|pt|nl|pl|ro|app|dev|html?|pdf|docx?|xlsx?|pptx?|png|jpe?g|zip|txt|csv)\b\S*|(?<![\p{L}\p{N}])[@#][\p{L}\p{N}_]+|(?:\/[\w.-]+){2,}/giu;
const has = (lang, w) => { const l = w.toLowerCase(); return EXTRA.any.has(l) || !!EXTRA[lang]?.has(l) || !!EXTRA[lang]?.has(w); };
const inDict = (lang, w) => lang === 'ro' && /[şţŞŢ]/.test(w) ? inDict(lang, w.replace(/[şţŞŢ]/g, (c) => ({ ş: 'ș', ţ: 'ț', Ş: 'Ș', Ţ: 'Ț' })[c])) : ready[lang].some((d) => d.ok(w)) || has(lang, w);

/** Is this word right in this language? */
export function right(lang, word) {
  const w = word.replace(/’/g, "'").normalize('NFC');
  if (inDict(lang, w)) return true;
  if (w.endsWith("'")) { const s = w.slice(0, -1); if (inDict(lang, s)) return true; if (s.includes("'") || s.includes('-')) return right(lang, s); return false; }
  // l'app, dell'app; a word with a hyphen: each of its parts. The English 's too
  if (/[-'.]/.test(w)) {
    if (/'s$/i.test(w) && lang === 'en') return right(lang, w.slice(0, -2));
    const parts = w.split(/(?<=')|[-.]/).filter(Boolean);
    return parts.length > 1 && parts.every((p) => inDict(lang, p) || (p.endsWith("'") ? ELIDED[lang]?.test(p) : names(p) || /^\p{N}+$/u.test(p)));
  }
  return false;
}
const ELIDED = {
  it: /^(?:l|un|d|dell|all|nell|dall|sull|coll|quell|quest|c|n|s|m|t|v|gl|bell|sant|cent|tutt|mezz|senz|anch|com|dov|cos|po|buon|nient|quand|quant|ciascun|nessun|alcun)'$/i,
  fr: /^(?:l|d|j|m|t|s|n|c|qu|jusqu|lorsqu|puisqu|quoiqu|quelqu|presqu|aujourd)'$/i,
};
/** Not a word to judge: an acronym (USB), a name with capitals inside (iPhone, SavOffice), a code with numbers. */
const names = (w) => /\p{N}/u.test(w) || (w.length < 7 && w === w.toUpperCase() && w !== w.toLowerCase()) || /\p{Ll}\p{Lu}|^\p{Lu}{2,}\p{Ll}/u.test(w);

/** Everything wrong in a text: [{from, to, kind: 'spelling' | 'grammar' | 'style', id, word, fix, why}] in order. */
export function judge(text, lang, on = { spelling: true, grammar: true, style: true }, mine = new Set()) {
  const out = on.grammar || on.style ? check(text, lang).filter((x) => on[x.kind]) : [];
  const away = [...text.matchAll(ADDRESS)].map((m) => [m.index, m.index + m[0].length]);
  const free = (a, b) => !away.some(([x, y]) => a < y && b > x);
  const list = out.filter((x) => free(x.from, x.to));
  if (on.spelling && ready[lang]) {
    for (const m of text.matchAll(WORD)) {
      const w = m[0], a = m.index, b = a + w.length;
      if (w.length < 2 || w.length > 60 || names(w.replace(/^\p{L}{1,5}['’]/u, '')) || !free(a, b)) continue;
      if (mine.has(w.toLowerCase().replace(/’/g, "'").replace(/'$/, '')) || right(lang, w)) continue;
      const head = w.match(/^\p{L}{1,5}['’](?=\p{L}{2})/u)?.[0] || '';
      if (head && mine.has(w.slice(head.length).toLowerCase())) continue;
      // a name in the middle of a sentence is not a mistake (in German every noun has its capital)
      if (lang !== 'de' && /^\p{Lu}\p{Ll}/u.test(w.slice(head.length)) && a > 0 && !/(?:^|[.!?…:\n]["'”»)]*\s*["'“«(]*|^\s*[-–—•]\s*)$/u.test(text.slice(0, a))) continue;
      if (list.some((x) => x.from < b && x.to > a)) continue; // a rule already says what it should be
      list.push({ from: a, to: b, kind: 'spelling', id: 'word', word: w });
    }
  }
  return list.sort((a, b) => a.from - b.from);
}

/** The words near a wrong one, with the apostrophe the text uses. */
export function near(word, lang) {
  if (!ready[lang]) return [];
  const w = word.replace(/’/g, "'").normalize('NFC'), curly = word.includes('’') || !word.includes("'"), out = [];
  const head = w.match(/^(\p{L}{1,5}')(\p{L}{2,}.*)$/u);
  const push = (l) => { for (const s of l) { const x = curly ? s.replace(/'/g, '’') : s; if (!out.includes(x) && x !== word) out.push(x); } };
  // l'aqua: the word after the apostrophe is the wrong one
  if (head && ELIDED[lang]?.test(head[1])) push(ready[lang].flatMap((d) => d.suggest(head[2], 5)).filter((s) => /^[aeiouhàèéìòùâêîôû]/i.test(s) && !s.includes(' ')).map((s) => head[1] + s));
  const l = ready[lang].map((d) => d.suggest(w.replace(/'$/, ''), 6));
  for (let i = 0; i < 6; i++) push(l.map((x) => x[i]).filter(Boolean));
  return out.slice(0, 5);
}
