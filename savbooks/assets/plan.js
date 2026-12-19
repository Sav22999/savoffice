/**
 * SavBooks — the story behind the book, kept in settings.plan and never in the text, the preview or the EPUB:
 *   characters   who they are, what they want, need and fear, their arc, their relationships, where the text names them
 *   places       where the story happens, and where the text names them
 *   plot         logline, theme, synopsis; a structure (three acts, the hero's journey, Save the Cat…) whose beats are tied
 *                to chapters, with where each falls in the book against where it usually falls; the plot lines
 *   scenes       tied to a chapter, with their state, point of view, characters, place, plot line, time, summary
 *   board        the scenes chapter by chapter (dragged from one to the other), and two grids: plot lines × chapters,
 *                characters × chapters (how many times the text names each one)
 *   in the text  a word selected is linked to a character or a place (it becomes one of its names); while the panel is
 *                open the names are underlined, and the right click on one opens its sheet. Nothing is written in the text.
 *   suggestions  a word of the text that looks like one of them (a part of the name, as Clara for Clara Neri) or a name
 *                said again and again that is in no sheet: proposed to be linked (panel, dashed underline, right click);
 *                the ones refused are kept in plan.no, never suggested again
 * clean_plan() in lib/clean.php checks the same fields with the same limits: keep them in step.
 */
import { ask, btn, colorField, confirm, dialog, empty, field, h, icon, iconBtn, menuAt, put, sec, segmented, select, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { newId } from './clean.js';
import { chapters, words } from './book.js';
import { download, fileName } from './files.js';

export const PLAN = { log: '', theme: '', syn: '', tpl: '', beats: {}, threads: [], chars: [], places: [], scenes: [], no: [] };
const LIST = { chars: 300, places: 300, threads: 40, scenes: 1000 };
/** The plan of a book, every field there. */
export const plan = (s) => {
  const p = s?.plan || {};
  return { ...PLAN, ...p, beats: p.beats && !Array.isArray(p.beats) ? p.beats : {}, threads: p.threads || [], chars: p.chars || [], places: p.places || [], scenes: p.scenes || [], no: Array.isArray(p.no) ? p.no : [] };
};
/** What the panel last drew (or wrote): a plan changed by someone else, or by undo, is drawn again. */
export const planSig = (s) => JSON.stringify(plan(s));

export const ROLES = ['pro', 'ant', 'sup', 'min', ''];
export const STATES = ['idea', 'draft', 'rev', 'done'];
const COLORS = ['#8a2346', '#1d4e89', '#0f6e56', '#b7791f', '#5b4cf0', '#c2410c', '#a1328c', '#0f5f8f', '#3a5a40', '#5f6660', '#b3261e', '#111111'];
const L = (pair) => pair[getLang() === 'it' ? 1 : 0];

// ------------------------------------------------------------------ structures of a story: beats, with where they usually fall

const B = (k, at, en, it, hen, hit) => ({ k, at, n: [en, it], h: [hen, hit] });
export const TEMPLATES = {
  three: { n: ['Three acts', 'Tre atti'], beats: [
    B('setup', 0, 'Setup', 'Situazione iniziale', 'The protagonist and their ordinary world, before anything changes.', 'Il protagonista e il suo mondo di tutti i giorni, prima che qualcosa cambi.'),
    B('inciting', 10, 'Inciting incident', 'Incidente scatenante', 'The event that breaks the balance and starts the story.', 'L’evento che rompe l’equilibrio e fa partire la storia.'),
    B('pp1', 25, 'First turning point', 'Primo punto di svolta', 'The protagonist commits: there is no going back. The second act begins.', 'Il protagonista si impegna: non si torna indietro. Comincia il secondo atto.'),
    B('midpoint', 50, 'Midpoint', 'Punto centrale', 'A discovery or a reversal that changes the stakes.', 'Una scoperta o un rovesciamento che cambia la posta in gioco.'),
    B('pp2', 75, 'Second turning point', 'Secondo punto di svolta', 'Everything seems lost; the third act begins.', 'Tutto sembra perduto; comincia il terzo atto.'),
    B('climax', 90, 'Climax', 'Climax', 'The decisive confrontation.', 'Lo scontro decisivo.'),
    B('resolution', 98, 'Resolution', 'Scioglimento', 'The new balance: what has changed.', 'Il nuovo equilibrio: cosa è cambiato.'),
  ] },
  hero: { n: ['The hero’s journey', 'Il viaggio dell’eroe'], beats: [
    B('ordinary', 0, 'The ordinary world', 'Il mondo ordinario', 'The hero at home, with what is missing.', 'L’eroe a casa sua, con quello che gli manca.'),
    B('call', 8, 'The call to adventure', 'La chiamata all’avventura', 'A problem or an offer that asks the hero to leave.', 'Un problema o una proposta che chiede all’eroe di partire.'),
    B('refusal', 12, 'Refusal of the call', 'Il rifiuto della chiamata', 'Fear or doubt: the hero hesitates.', 'Paura o dubbio: l’eroe esita.'),
    B('mentor', 17, 'Meeting the mentor', 'L’incontro con il mentore', 'Someone gives advice, a gift or courage.', 'Qualcuno dà un consiglio, un dono o coraggio.'),
    B('threshold', 25, 'Crossing the threshold', 'Il superamento della prima soglia', 'The hero enters the special world.', 'L’eroe entra nel mondo straordinario.'),
    B('tests', 35, 'Tests, allies, enemies', 'Prove, alleati, nemici', 'The rules of the new world, friends and foes.', 'Le regole del nuovo mondo, amici e nemici.'),
    B('approach', 45, 'Approach to the inmost cave', 'L’avvicinamento alla caverna più profonda', 'Getting ready for the greatest danger.', 'La preparazione al pericolo più grande.'),
    B('ordeal', 50, 'The ordeal', 'La prova centrale', 'The hero faces death, real or symbolic.', 'L’eroe affronta la morte, reale o simbolica.'),
    B('reward', 60, 'The reward', 'La ricompensa', 'What the hero wins by surviving.', 'Quello che l’eroe conquista sopravvivendo.'),
    B('roadback', 75, 'The road back', 'La via del ritorno', 'The consequences chase the hero home.', 'Le conseguenze inseguono l’eroe verso casa.'),
    B('resurrection', 90, 'The resurrection', 'La resurrezione', 'The last test: the hero is reborn changed.', 'L’ultima prova: l’eroe rinasce cambiato.'),
    B('return', 98, 'Return with the elixir', 'Il ritorno con l’elisir', 'Home again, with something to share.', 'Di nuovo a casa, con qualcosa da condividere.'),
  ] },
  cat: { n: ['Save the Cat (15 beats)', 'Save the Cat (15 passaggi)'], beats: [
    B('opening', 0, 'Opening image', 'Immagine d’apertura', 'A picture of the world before the story.', 'Un’immagine del mondo prima della storia.'),
    B('theme', 5, 'Theme stated', 'Tema dichiarato', 'Someone says what the story is really about.', 'Qualcuno dice di cosa parla davvero la storia.'),
    B('setup', 8, 'Setup', 'Presentazione', 'The hero, their life and what must change.', 'L’eroe, la sua vita e cosa deve cambiare.'),
    B('catalyst', 12, 'Catalyst', 'Catalizzatore', 'The event that changes everything.', 'L’evento che cambia tutto.'),
    B('debate', 18, 'Debate', 'Dibattito', 'Should I go? The hero doubts.', 'Devo andare? L’eroe dubita.'),
    B('break2', 25, 'Break into two', 'Ingresso nel secondo atto', 'The hero chooses and enters a new world.', 'L’eroe sceglie ed entra in un mondo nuovo.'),
    B('bstory', 30, 'B story', 'Storia B', 'A second story, often of love or friendship, that carries the theme.', 'Una seconda storia, spesso d’amore o d’amicizia, che porta il tema.'),
    B('fun', 40, 'Fun and games', 'Divertimento e giochi', 'The promise of the premise: what the reader came for.', 'La promessa della premessa: quello per cui il lettore è venuto.'),
    B('midpoint', 50, 'Midpoint', 'Punto centrale', 'A false victory or a false defeat; the stakes rise.', 'Una falsa vittoria o una falsa sconfitta; la posta sale.'),
    B('badguys', 62, 'Bad guys close in', 'I cattivi si avvicinano', 'Enemies outside, doubts inside.', 'Nemici fuori, dubbi dentro.'),
    B('lost', 75, 'All is lost', 'Tutto è perduto', 'The lowest point; something or someone dies.', 'Il punto più basso; qualcosa o qualcuno muore.'),
    B('dark', 80, 'Dark night of the soul', 'La notte buia dell’anima', 'The hero mourns and finds the answer.', 'L’eroe soffre e trova la risposta.'),
    B('break3', 85, 'Break into three', 'Ingresso nel terzo atto', 'The solution: A and B stories meet.', 'La soluzione: la storia A e la storia B si incontrano.'),
    B('finale', 92, 'Finale', 'Finale', 'The hero applies what was learnt and wins.', 'L’eroe mette in pratica quello che ha imparato e vince.'),
    B('final', 99, 'Final image', 'Immagine finale', 'The opening image, changed.', 'L’immagine d’apertura, cambiata.'),
  ] },
  seven: { n: ['Seven points', 'Sette punti'], beats: [
    B('hook', 0, 'Hook', 'Aggancio', 'Where the hero starts: the opposite of the resolution.', 'Da dove parte l’eroe: l’opposto della risoluzione.'),
    B('pt1', 15, 'First plot turn', 'Prima svolta', 'The call: the conflict begins.', 'La chiamata: comincia il conflitto.'),
    B('pinch1', 35, 'First pinch', 'Prima stretta', 'The antagonist shows its strength.', 'L’antagonista mostra la sua forza.'),
    B('midpoint', 50, 'Midpoint', 'Punto centrale', 'The hero stops reacting and starts acting.', 'L’eroe smette di reagire e comincia ad agire.'),
    B('pinch2', 65, 'Second pinch', 'Seconda stretta', 'Things go wrong: the plan fails, an ally is lost.', 'Le cose vanno male: il piano fallisce, si perde un alleato.'),
    B('pt2', 80, 'Second plot turn', 'Seconda svolta', 'The hero gets the last piece needed to win.', 'L’eroe ottiene l’ultimo pezzo che serve per vincere.'),
    B('resolution', 95, 'Resolution', 'Risoluzione', 'The climax and the end of the story.', 'Il climax e la fine della storia.'),
  ] },
  freytag: { n: ['Freytag’s pyramid', 'Piramide di Freytag'], beats: [
    B('exposition', 0, 'Exposition', 'Esposizione', 'Characters, place, situation.', 'Personaggi, luogo, situazione.'),
    B('rising', 25, 'Rising action', 'Azione crescente', 'The conflict grows.', 'Il conflitto cresce.'),
    B('climax', 50, 'Climax', 'Climax', 'The turning point of the story.', 'Il punto di svolta della storia.'),
    B('falling', 75, 'Falling action', 'Azione discendente', 'The consequences unfold.', 'Le conseguenze si dispiegano.'),
    B('denouement', 95, 'Dénouement', 'Scioglimento', 'The knots come undone.', 'I nodi si sciolgono.'),
  ] },
  kisho: { n: ['Kishōtenketsu (four acts)', 'Kishōtenketsu (quattro atti)'], beats: [
    B('ki', 0, 'Ki: introduction', 'Ki: introduzione', 'Characters and their world.', 'I personaggi e il loro mondo.'),
    B('sho', 25, 'Shō: development', 'Shō: sviluppo', 'The world unfolds, without conflict.', 'Il mondo si sviluppa, senza conflitto.'),
    B('ten', 50, 'Ten: twist', 'Ten: svolta', 'Something unexpected changes how everything looks.', 'Qualcosa di inatteso cambia il modo in cui si vede tutto.'),
    B('ketsu', 75, 'Ketsu: conclusion', 'Ketsu: conclusione', 'The pieces come together in a new picture.', 'I pezzi si ricompongono in un quadro nuovo.'),
  ] },
};

// ------------------------------------------------------------------ reading and writing the plan

const P = (W) => plan(W.ed.settings);
/** Writes a part of the plan (seen at once, saved as one step a moment later, as the details of the book). */
function save(W, part) {
  const next = { ...P(W), ...part };
  W.planSeen = planSig({ plan: next });
  W.setSettings({ plan: next });
  W.planRefresh?.(true);
}
const upd = (W, kind, id, patch) => save(W, { [kind]: P(W)[kind].map((x) => (x.id === id ? { ...x, ...patch } : x)) });
const find = (W, kind, id) => (id ? P(W)[kind].find((x) => x.id === id) : null);
function addItem(W, kind, item) {
  const p = P(W);
  if (p[kind].length >= LIST[kind]) { toast(t('pl_full'), 'warning'); return null; }
  const x = { id: newId(), ...item };
  save(W, { [kind]: [...p[kind], x] });
  return x.id;
}
/** Out of the plan, and out of everything that pointed at it. */
function removeItem(W, kind, id) {
  const p = P(W), part = { [kind]: p[kind].filter((x) => x.id !== id) };
  if (kind === 'chars') {
    part.scenes = p.scenes.map((s) => ({ ...s, pov: s.pov === id ? '' : s.pov, chars: (s.chars || []).filter((c) => c !== id) }));
    part.chars = part.chars.map((c) => ({ ...c, rel: (c.rel || []).filter((r) => r.to !== id) }));
  } else if (kind === 'places') part.scenes = p.scenes.map((s) => (s.place === id ? { ...s, place: '' } : s));
  else if (kind === 'threads') part.scenes = p.scenes.map((s) => (s.thread === id ? { ...s, thread: '' } : s));
  save(W, part);
}
/** The new order of some of the items (the ones shown) goes into the places they had among all of them. */
function reorderSome(all, ids) {
  const by = Object.fromEntries(all.map((x) => [x.id, x])), at = all.map((x, i) => (ids.includes(x.id) ? i : -1)).filter((i) => i >= 0);
  if (at.length !== ids.length) return all;
  const out = [...all];
  at.forEach((i, k) => { out[i] = by[ids[k]]; });
  return out;
}

// ------------------------------------------------------------------ the chapters, seen from the plan

/** The chapters with their number, words and where each starts in the book (0…1). */
function chapInfo(W) {
  const list = chapters(W.ed).filter((c) => !c.open), w = list.map((c) => words(c.nodes)), total = w.reduce((a, b) => a + b, 0);
  let acc = 0;
  return list.map((c, i) => { const o = { id: c.id.replace(/^b-/, ''), n: i + 1, title: c.title || t('ch_untitled'), words: w[i], start: total ? acc / total : 0, nodes: c.nodes }; acc += w[i]; return o; });
}
const chapName = (c) => `${c.n}. ${c.title}`;
const chapOptions = (chs, none = t('pl_no_chap')) => [['', none], ...chs.map((c) => [c.id, chapName(c)])];
const textOf = (c) => (c.text ??= c.nodes.filter((n) => !n.matches('.toc,.pb')).map((n) => n.textContent).join('\n'));
/** The chapter where the caret is (its id), or ''. */
function chapterAtCaret(W) {
  try {
    let b = W.ed.selected()[0];
    while (b && b.parentElement && b.parentElement !== W.ed.ed) b = b.parentElement;
    for (let x = b; x; x = x.previousElementSibling) if (x.localName === 'h1') return x.id.replace(/^b-/, '');
  } catch { /* no caret */ }
  return '';
}
/** Scrolls to a chapter; with words, to the first of them in it, selected. */
function goChapter(W, ch, terms = []) {
  const hd = document.getElementById('b-' + ch);
  if (!hd) return;
  if (terms.length) {
    W.ed.scan?.();
    for (let n = hd; n && (n === hd || n.localName !== 'h1'); n = n.nextElementSibling) {
      const r = terms.map((x) => W.ed.find(x, { matchCase: true, block: n })[0]).filter(Boolean).sort((a, b) => a.compareBoundaryPoints(Range.START_TO_START, b))[0];
      if (r) { r.startContainer.parentElement?.scrollIntoView({ behavior: 'smooth', block: 'center' }); getSelection().removeAllRanges(); getSelection().addRange(r); return; }
    }
  }
  hd.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (W.editable) { W.ed.ed.focus({ preventScroll: true }); W.ed.collapse(hd); }
}

/** The names a character (or a place) has in the text: its name and the others given, separated by commas. */
export const termsOf = (x) => [x.name, ...String(x.alias || '').split(/[,;\n]/)].map((s) => s.trim()).filter((s) => s.length >= 2);
function mentionRe(terms) {
  if (!terms.length) return null;
  const alt = [...terms].sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${alt})(?![\\p{L}\\p{N}])`, 'gu');
}
/** How many times the text of each chapter names it. */
const mentions = (x, chs) => { const re = mentionRe(termsOf(x)); return chs.map((c) => (re ? (textOf(c).match(re) || []).length : 0)); };

// ------------------------------------------------------------------ names to link, suggested

/** Little words of names that are never a name by themselves (Faro di Sant’Elmo, the Lady of…). */
const PARTICLES = new Set(['di', 'da', 'del', 'della', 'dello', 'dei', 'degli', 'delle', 'de', 'la', 'lo', 'il', 'le', 'gli', 'un', 'una', 'san', 'santa', 'sant', 'santo', 'signor', 'signora', 'signorina', 'dottor', 'dottore', 'dottoressa', 'zio', 'zia', 'nonno', 'nonna', 'the', 'of', 'van', 'von', 'mr', 'mrs', 'ms', 'dr', 'saint', 'st', 'lady', 'lord', 'sir', 'miss', 'uncle', 'aunt', 'el', 'al', 'dio', 'god']);
/** A word that starts with a capital letter (with ’ or - inside: Sant’Elmo, Jean-Luc). */
const CAPITAL = /(?<![\p{L}\p{N}])\p{Lu}[\p{L}\p{M}\p{N}]*(?:[’'-]\p{L}[\p{L}\p{M}\p{N}]*)*/gu;
let calendar = null;
/** The months and the days, in both languages: capital in English, never names. */
const calendarWords = () => (calendar ||= new Set(['it-IT', 'en-GB'].flatMap((l) => [...Array.from({ length: 12 }, (_, m) => new Date(2024, m, 15).toLocaleDateString(l, { month: 'long' })), ...Array.from({ length: 7 }, (_, d) => new Date(2024, 0, 7 + d).toLocaleDateString(l, { weekday: 'long' }))]).map((w) => w.charAt(0).toUpperCase() + w.slice(1))));
/**
 * What the text seems to say about the story without being linked: [{ w, n, items: [[kind, item]…] }…]
 *   a part of the name of a character or a place, said alone (Clara for Clara Neri): items are the ones it can mean;
 *   a name in the middle of a sentence, three times or more, that is in no sheet (a nickname, someone new): items empty.
 * Nothing when the story has no character and no place yet (who does not use it is never bothered).
 */
export function storySuggestions(W) {
  const p = P(W), items = [...p.chars.map((x) => ['chars', x]), ...p.places.map((x) => ['places', x])];
  if (!items.length || !W.ed?.ed) return [];
  const known = new Set(items.flatMap(([, x]) => termsOf(x))), no = new Set(p.no), knownRe = mentionRe([...known]);
  // the parts of the names that could be said alone, and whom each can mean
  const parts = new Map();
  for (const [kind, x] of items) {
    for (const w of String(x.name || '').split(/\s+/).map((v) => v.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''))) {
      if (w.length < 3 || !/^\p{Lu}/u.test(w) || PARTICLES.has(w.toLowerCase()) || known.has(w) || no.has(w)) continue;
      if (!parts.has(w)) parts.set(w, []);
      if (!parts.get(w).some(([, y]) => y === x)) parts.get(w).push([kind, x]);
    }
  }
  // one look at the text: the names already linked taken out, then every word with a capital (and where it stands)
  const all = new Map(), mid = new Map(), lower = new Map();
  for (const b of W.ed.ed.children) {
    if (b.matches('.toc,.pb,hr,h1')) continue;
    const txt = knownRe ? b.textContent.replace(knownRe, (m) => 'x'.repeat(m.length)) : b.textContent;
    for (const m of txt.matchAll(CAPITAL)) {
      const w = m[0];
      all.set(w, (all.get(w) || 0) + 1);
      const before = txt.slice(Math.max(0, m.index - 3), m.index).trimEnd().slice(-1);
      if (before && /[\p{Ll}\p{N},;)]/u.test(before)) mid.set(w, (mid.get(w) || 0) + 1);
    }
    for (const m of txt.matchAll(/(?<![\p{L}\p{N}])\p{Ll}[\p{L}\p{M}]{2,}/gu)) lower.set(m[0], (lower.get(m[0]) || 0) + 1);
  }
  const out = [];
  for (const [w, who] of parts) if (all.get(w)) out.push({ w, n: all.get(w), items: who });
  out.sort((a, b) => b.n - a.n);
  const cal = calendarWords(), fresh = [];
  for (const [w, n] of mid) {
    if (n < 3 || w.length < 3 || known.has(w) || no.has(w) || parts.has(w) || cal.has(w) || PARTICLES.has(w.toLowerCase())) continue;
    if ((lower.get(w.toLowerCase()) || 0) >= n) continue; // a common word written with a capital now and then
    fresh.push({ w, n: all.get(w) || n, items: [] });
  }
  fresh.sort((a, b) => b.n - a.n);
  return [...out, ...fresh.slice(0, 8)];
}
const sugSig = (list) => list.map((x) => x.w + ':' + x.n + ':' + x.items.length).join('|');
/** Never suggested again (undone with Ctrl+Z, as every change of the story). */
function refuse(W, w) {
  save(W, { no: [...P(W).no.filter((v) => v !== w), w].slice(-300) });
  W.paintMentions?.();
  toast(t('pl_sug_hidden', { w }), 'neutral');
}
/** What to do with a suggestion: link it to the one it means (one button, or a menu when it can mean more), or say no. */
function sugActions(W, s, small = true) {
  const link = s.items.length === 1 ? () => linkWord(W, s.items[0][0], s.items[0][1].id, s.w)
    : s.items.length ? (b, e) => { const r = (e?.currentTarget || b).getBoundingClientRect(); menuAt(r.left, r.bottom, s.items.map(([kind, x]) => [kind === 'chars' ? 'user' : 'map-pin', x.name, () => linkWord(W, kind, x.id, s.w)])); }
      : () => linkDialog(W, s.w);
  return [btn(s.items.length > 1 || !s.items.length ? t('pl_sug_link_more') : t('pl_sug_link'), { icon: 'link-2', size: small ? 'sm' : null, appearance: 'outline', onclick: (e) => link(e?.currentTarget, e) }),
    iconBtn('x', t('pl_sug_no'), () => refuse(W, s.w), { size: 'sm' })];
}
/** The card at the top of the Story panel; drawn again when the text changes (W.sugBox). */
function sugCard(W, st) {
  const box = h('div.plsug');
  const fill = (list) => {
    W.sugShown = sugSig(list);
    if (!list.length || !W.editable) { box.hidden = true; box.replaceChildren(); return; }
    box.hidden = false;
    const n1 = (n) => t(n === 1 ? 'pl_sug_n1' : 'pl_sug_n', { n });
    const who = (s) => (s.items.length ? '→ ' + s.items.map(([, x]) => x.name).join(t('pl_sug_or')) : t('pl_sug_new'));
    const shown = st.sugAll ? list : list.slice(0, 3);
    put(box, h('div.plsugh', icon('lightbulb'), h('b', t('pl_sug')), h('small.muted', String(list.length))),
      h('p.muted.small', t('pl_sug_t')),
      shown.map((s) => h('div.plsugr', h('div.plsugw', h('button.plsugb', { type: 'button', title: t('pl_sug_find'), onclick: () => findWord(W, s.w) }, s.w), h('small.muted', `${n1(s.n)} · ${who(s)}`)), h('div.plsuga', sugActions(W, s)))),
      list.length > 3 ? btn(st.sugAll ? t('pl_sug_less') : t('pl_sug_more', { n: list.length - 3 }), { size: 'sm', appearance: 'ghost', onclick: () => { st.sugAll = !st.sugAll; fill(W.storySug || []); } }) : null);
  };
  box.fill = fill;
  fill(W.storySug ||= storySuggestions(W));
  return box;
}
/** The first time the text says the word, selected (the next one each time it is pressed again). */
function findWord(W, w) {
  W.ed.scan?.();
  const edge = (n, i) => i < 0 || i >= n.nodeValue.length || !/[\p{L}\p{N}]/u.test(n.nodeValue[i]);
  const all = (W.ed.find(w, { matchCase: true }) || []).filter((r) => r.startContainer.nodeType !== 3 || (edge(r.startContainer, r.startOffset - 1) && edge(r.endContainer, r.endOffset)));
  if (!all.length) return;
  const sel = getSelection(), cur = sel.rangeCount ? sel.getRangeAt(0) : null;
  const r = (cur && all.find((x) => x.compareBoundaryPoints(Range.START_TO_START, cur) > 0)) || all[0];
  r.startContainer.parentElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  sel.removeAllRanges(); sel.addRange(r);
}
/** The suggestion whose word is where the range starts (for the right click). */
function sugAt(W, r) {
  const list = W.storySug || [];
  if (!list.length || !r || r.startContainer.nodeType !== 3) return null;
  const txt = r.startContainer.nodeValue, off = r.startOffset;
  for (const s of list) {
    for (let i = txt.indexOf(s.w); i >= 0; i = txt.indexOf(s.w, i + 1)) {
      const edge = (c) => !c || !/[\p{L}\p{N}]/u.test(c);
      if (i <= off && off <= i + s.w.length && edge(txt[i - 1]) && edge(txt[i + s.w.length])) return s;
    }
  }
  return null;
}

// ------------------------------------------------------------------ small pieces

const avatar = (c, size = 28) => h('sav-avatar.plav', { label: c?.name || '?', title: c?.name || '', style: `--size:${size}px;--sav-avatar-size:${size}px;background:${c?.color || '#5f6660'};color:#fff;border-radius:50%` });
const dot = (state) => h('span.plst', { 'data-st': state || 'idea', title: t('pl_st_' + (state || 'idea')) });
const roleName = (r) => (r ? t('pl_role_' + r) : '');
const nScenes = (n) => t(n === 1 ? 'pl_n_scene' : 'pl_n_scenes', { n });
/** A text of several lines, saved while it is written (and when it is left). */
function area(label, value, onsave, o = {}) {
  const a = h('sav-textarea', { label, value: value || '', rows: o.rows || 3, maxlength: o.max || 2000, size: 'sm', readonly: o.ro || null, placeholder: o.ph || null, help: o.help || null, resize: 'auto' });
  let tm = 0, last = value || '';
  const put_ = () => { clearTimeout(tm); const v = a.value; if (v !== last) { last = v; onsave(v); } };
  a.addEventListener('keydown', (e) => e.stopPropagation());
  a.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(put_, 700); });
  a.addEventListener('change', put_);
  a.flush = put_;
  return a;
}
function line(label, value, onsave, o = {}) {
  const i = field(label, value || '', (v) => onsave(v.trim()), { readonly: o.ro || null, maxlength: o.max || 160, placeholder: o.ph || null, help: o.help || null, class: o.cls || null });
  return i;
}
/** Some characters at once (a list with boxes). */
function multi(label, options, values, onchange, o = {}) {
  const s = h('sav-select', { label, multiple: true, searchable: options.length > 8 || null, 'sheet-on-mobile': true, size: 'sm', value: values.join(','), disabled: o.ro || null, placeholder: o.ph || null, 'max-chips': 6 }, options.map(([v, l]) => h('option', { value: v }, l)));
  s.addEventListener('change', () => { const v = s.value; onchange((Array.isArray(v) ? v : String(v || '').split(',')).filter(Boolean)); });
  return s;
}
const rowItem = (id, sortable, lead, title, sub, onclick, menu, q) => Object.assign(h('div.chrow.plrow', { 'data-id': id, 'data-q': q ? q.toLowerCase() : null },
  sortable ? icon('grip-vertical', { class: 'grip' }) : h('span.grip'),
  h('button.chgo', { type: 'button', onclick, title }, lead, h('span.chtt', title), h('small.muted', sub || '\u00a0')),
  menu ? iconBtn('ellipsis-vertical', t('more'), (b, e) => { const r = e.currentTarget.getBoundingClientRect(); menuAt(r.left, r.bottom, menu()); }, { size: 'sm' }) : null), { soMenu: menu || null });
function sortList(items, onorder, label) {
  const s = h('sav-sortable.chlist', { handle: '.grip', 'aria-label': label }, items);
  s.addEventListener('sav-sort', (e) => onorder(e.detail.order));
  return s;
}
/** Hides the rows of a tab that do not have the words searched (and the headings left with none). */
function filterRows(tab, q) {
  const w = (q || '').trim().toLowerCase();
  let shown = 0;
  for (const r of tab.querySelectorAll('.plrow[data-q]')) { r.hidden = !!w && !r.dataset.q.includes(w); if (!r.hidden) shown++; }
  for (const g of tab.querySelectorAll('.plgrp')) g.hidden = ![...(g.nextElementSibling?.children || [])].some((r) => !r.hidden);
  const none = tab.querySelector('.plnone');
  if (none) none.hidden = !w || shown > 0;
}
/** A search over a long list: it hides rows, the list is not drawn again. */
function searchBox(st, key) {
  const q = h('sav-input', { type: 'search', size: 'sm', clearable: true, placeholder: t('search'), value: st[key] || '', 'aria-label': t('search') }, icon('search', { slot: 'prefix' }));
  q.addEventListener('keydown', (e) => e.stopPropagation());
  const go = () => { st[key] = q.value || ''; const tab = q.closest('.pltab'); if (tab) filterRows(tab, st[key]); };
  q.addEventListener('input', go); q.addEventListener('sav-clear', go);
  return q;
}
const noneFound = () => h('p.muted.hint.plnone', { hidden: true }, t('pl_found_none'));

// ------------------------------------------------------------------ the Story panel

/** The panel on the right: characters, plot, scenes and places, one tab each. */
export function storyPanel(W) {
  const st = (W.planUi ||= { tab: 'chars', ch: '*', qc: '', qp: '', qs: '' }), ro = !W.editable;
  W.planSeen = planSig(W.ed.settings);
  const box = h('div.plpanel');
  const draw = () => {
    const p = P(W), chs = chapInfo(W);
    const pane = (name) => ({ chars: charsTab, plot: plotTab, scenes: scenesTab, places: placesTab })[name](W, p, chs, st, ro, draw);
    const fill = (at, name) => { put(at, pane(name)); const q = st[{ chars: 'qc', places: 'qp', scenes: 'qs' }[name]]; if (q) filterRows(at, q); };
    const tabs = h('sav-tabs.pltabs', { active: st.tab }, [['chars', t('pl_chars')], ['plot', t('pl_plot')], ['scenes', t('pl_scenes')], ['places', t('pl_places')]].map(([k, l]) => h('sav-tab', { name: k, label: l }, h('div.stack.pltab'))));
    for (const at of tabs.querySelectorAll('.pltab')) if (at.parentElement.getAttribute('name') === st.tab) fill(at, st.tab);
    tabs.addEventListener('sav-tab-show', (e) => { if (e.target !== tabs) return; st.tab = e.detail.name; const at = tabs.querySelector(`sav-tab[name="${st.tab}"] > .pltab`); if (at && !at.firstChild) fill(at, st.tab); });
    W.sugBox = ro ? null : sugCard(W, st);
    put(box, h('div.plbar', btn(t('pl_board'), { icon: 'columns-3', size: 'sm', block: true, onclick: () => boardDialog(W) })), W.sugBox, tabs);
    queueMicrotask(() => paintMentions(W));
  };
  W.planDraw = draw;
  draw();
  return box;
}

function charsTab(W, p, chs, st, ro, redraw) {
  const used = (id) => p.scenes.filter((s) => s.pov === id || (s.chars || []).includes(id)).length;
  const menu = (c) => () => [['pencil', t('pl_open'), () => charDialog(W, c.id)], '-', ['trash', t('delete'), () => askRemove(W, 'chars', c.id, c.name), { danger: true }]];
  const rows = p.chars.map((c) => rowItem(c.id, !ro, avatar(c), c.name, [roleName(c.role), used(c.id) ? nScenes(used(c.id)) : ''].filter(Boolean).join(' · '), () => charDialog(W, c.id), ro ? null : menu(c), [c.name, c.alias, roleName(c.role)].join(' ')));
  const add = ro ? null : btn(t('pl_char_add'), { icon: 'user-plus', size: 'sm', variant: 'primary', appearance: 'soft', block: true, onclick: async () => { const name = await ask(t('pl_char_add'), t('name')); if (!name) return; const id = addItem(W, 'chars', { name: name.slice(0, 80), alias: '', role: p.chars.length ? 'sup' : 'pro', color: COLORS[p.chars.length % COLORS.length], rel: [] }); if (id) charDialog(W, id); } });
  return [p.chars.length > 7 ? searchBox(st, 'qc') : null,
    p.chars.length ? [!ro ? sortList(rows, (ids) => save(W, { chars: reorderSome(P(W).chars, ids) }), t('pl_chars')) : h('div.chlist', rows), noneFound()] : empty('users', t('pl_chars_none'), t('pl_chars_none_t')),
    add, ro ? null : h('p.muted.hint', t('pl_link_tip'))];
}

function placesTab(W, p, chs, st, ro, redraw) {
  const used = (id) => p.scenes.filter((s) => s.place === id).length;
  const menu = (x) => () => [['pencil', t('pl_open'), () => placeDialog(W, x.id)], '-', ['trash', t('delete'), () => askRemove(W, 'places', x.id, x.name), { danger: true }]];
  const rows = p.places.map((x) => rowItem(x.id, !ro, h('span.chno', icon('map-pin')), x.name, [x.kind, used(x.id) ? nScenes(used(x.id)) : ''].filter(Boolean).join(' · '), () => placeDialog(W, x.id), ro ? null : menu(x), [x.name, x.alias, x.kind].join(' ')));
  const add = ro ? null : btn(t('pl_place_add'), { icon: 'plus', size: 'sm', variant: 'primary', appearance: 'soft', block: true, onclick: async () => { const name = await ask(t('pl_place_add'), t('name')); if (!name) return; const id = addItem(W, 'places', { name: name.slice(0, 80), alias: '', kind: '' }); if (id) placeDialog(W, id); } });
  return [p.places.length > 7 ? searchBox(st, 'qp') : null,
    p.places.length ? [!ro ? sortList(rows, (ids) => save(W, { places: reorderSome(P(W).places, ids) }), t('pl_places')) : h('div.chlist', rows), noneFound()] : empty('map-pin', t('pl_places_none'), t('pl_places_none_t')),
    add];
}

function scenesTab(W, p, chs, st, ro, redraw) {
  const known = new Set(chs.map((c) => c.id));
  const chOf = (s) => (known.has(s.ch) ? s.ch : '');
  if (st.ch !== '*' && st.ch !== '' && !known.has(st.ch)) st.ch = '*';
  const done = p.scenes.filter((s) => s.st === 'done').length;
  const filter = select(t('pl_show'), [['*', t('pl_all_chaps')], ...chs.map((c) => [c.id, chapName(c)]), ['', t('pl_no_chap')]].map(([v, l]) => [v === '' ? '-' : v, l]), st.ch === '' ? '-' : st.ch, (v) => { st.ch = v === '-' ? '' : v; redraw(); });
  const sub = (s) => [find(W, 'chars', s.pov)?.name, find(W, 'places', s.place)?.name, s.when].filter(Boolean).join(' · ');
  const lead = (s) => { const th = find(W, 'threads', s.thread); return h('span.chno.plsc', { style: th ? `--th:${th.color}` : null }, dot(s.st)); };
  const menu = (s) => () => [['pencil', t('pl_open'), () => sceneDialog(W, s.id)], known.has(s.ch) ? ['book-open', t('pl_go_chap'), () => goChapter(W, s.ch)] : null, '-', ...STATES.map((k) => [null, t('pl_st_' + k), () => upd(W, 'scenes', s.id, { st: k }), { check: (s.st || 'idea') === k }]), '-', ['trash', t('delete'), () => askRemove(W, 'scenes', s.id, s.title), { danger: true }]];
  const row = (s, sortable) => rowItem(s.id, sortable, lead(s), s.title || t('pl_untitled_scene'), sub(s), () => sceneDialog(W, s.id), ro ? null : menu(s), [s.title, s.sum, s.when, sub(s)].join(' '));
  let body;
  if (st.ch === '*') {
    const groups = [...chs.map((c) => [c.id, chapName(c)]), ['', t('pl_no_chap')]].map(([id, label]) => [label, p.scenes.filter((s) => chOf(s) === id)]).filter(([, l]) => l.length);
    body = groups.length ? [groups.map(([label, l]) => [h('div.plgrp', label), h('div.chlist', l.map((s) => row(s, false)))]), noneFound()] : null;
  } else {
    const l = p.scenes.filter((s) => chOf(s) === st.ch);
    body = l.length ? [!ro ? sortList(l.map((s) => row(s, true)), (ids) => save(W, { scenes: reorderSome(P(W).scenes, ids) }), t('pl_scenes')) : h('div.chlist', l.map((s) => row(s, false))), noneFound()] : null;
  }
  const add = ro ? null : btn(t('pl_scene_add'), { icon: 'plus', size: 'sm', variant: 'primary', appearance: 'soft', block: true, onclick: async () => { const title = await ask(t('pl_scene_add'), t('pl_title')); if (!title) return; const ch = st.ch !== '*' ? st.ch : chapterAtCaret(W); const id = addItem(W, 'scenes', { title: title.slice(0, 120), ch, st: 'idea', pov: '', chars: [], place: '', thread: '', when: '', sum: '' }); if (id) sceneDialog(W, id); } });
  return [p.scenes.length ? h('div.plprog', h('div.prow', h('small.muted.grow', t(p.scenes.length === 1 ? 'pl_progress1' : 'pl_progress', { n: p.scenes.length, d: done })), h('small.muted', Math.round((done / p.scenes.length) * 100) + '%')), h('sav-progress-bar', { value: Math.round((done / p.scenes.length) * 100), size: 'sm', 'aria-label': t(p.scenes.length === 1 ? 'pl_progress1' : 'pl_progress', { n: p.scenes.length, d: done }) })) : null,
    filter, p.scenes.length > 7 ? searchBox(st, 'qs') : null,
    body || (p.scenes.length ? h('p.muted.hint', t('pl_scenes_here_none')) : empty('clapperboard', t('pl_scenes_none'), t('pl_scenes_none_t'))),
    add];
}

function plotTab(W, p, chs, st, ro, redraw) {
  const idea = sec(t('pl_idea'), line(t('pl_log'), p.log, (v) => save(W, { log: v }), { ro, max: 300, help: t('pl_log_h') }), line(t('pl_theme'), p.theme, (v) => save(W, { theme: v }), { ro, max: 300, ph: t('pl_theme_ph') }),
    area(t('pl_syn'), p.syn, (v) => save(W, { syn: v }), { ro, rows: 5, max: 8000, help: t('pl_syn_h') }));
  // the structure: its beats, each with what happens and the chapter where it happens
  const tpl = TEMPLATES[p.tpl];
  const pick = select(t('pl_struct'), [['', t('pl_struct_none')], ...Object.entries(TEMPLATES).map(([k, x]) => [k, L(x.n)])], p.tpl, (v) => { save(W, { tpl: v }); redraw(); }, { disabled: ro });
  const at = Object.fromEntries(chs.map((c) => [c.id, c]));
  const beats = tpl ? h('div.plbeats', tpl.beats.map((b, i) => {
    const key = p.tpl + '.' + b.k, v = p.beats[key] || {}, c = at[v.ch];
    const where = c ? h('small.muted.plwhere', { 'data-off': Math.abs(c.start * 100 - b.at) > 12 ? '' : null }, t('pl_beat_at', { p: Math.round(c.start * 100), q: b.at })) : h('small.muted.plwhere', t('pl_beat_usual', { q: b.at }));
    const set = (patch) => { const now = P(W); save(W, { beats: { ...now.beats, [key]: { ...(now.beats[key] || {}), ...patch } } }); };
    return h('div.plbeat', h('div.prow', h('span.plbn', String(i + 1)), h('strong.grow', L(b.n)), h('sav-info-tip', { heading: L(b.n), content: L(b.h), placement: 'left' })),
      area(null, v.n, (x) => set({ n: x }), { ro, rows: 2, max: 2000, ph: L(b.h) }),
      h('div.prow', select(null, chapOptions(chs, t('pl_beat_nochap')), v.ch && at[v.ch] ? v.ch : '', (x) => { set({ ch: x }); redraw(); }, { disabled: ro, 'aria-label': t('pl_beat_chap'), class: 'grow' }), where));
  })) : h('p.muted.hint', t('pl_struct_h'));
  const struct = sec(t('pl_struct'), pick, beats);
  // the plot lines (main plot, subplots): the scenes say which one they move
  const n = (id) => p.scenes.filter((s) => s.thread === id).length;
  const menu = (x) => () => [['pencil', t('pl_open'), () => threadDialog(W, x.id)], '-', ['trash', t('delete'), () => askRemove(W, 'threads', x.id, x.name), { danger: true }]];
  const rows = p.threads.map((x) => rowItem(x.id, !ro, h('span.chno.plth', { style: `--th:${x.color || '#5f6660'}` }), x.name, n(x.id) ? nScenes(n(x.id)) : t('pl_no_scenes'), () => threadDialog(W, x.id), ro ? null : menu(x)));
  const lines = sec(t('pl_threads'), h('p.muted.hint', t('pl_threads_h')), rows.length ? (ro ? h('div.chlist', rows) : sortList(rows, (ids) => save(W, { threads: reorderSome(P(W).threads, ids) }), t('pl_threads'))) : null,
    ro ? null : btn(t('pl_thread_add'), { icon: 'plus', size: 'sm', variant: 'primary', appearance: 'soft', block: true, onclick: async () => { const name = await ask(t('pl_thread_add'), t('name'), p.threads.length ? '' : t('pl_thread_main')); if (!name) return; const id = addItem(W, 'threads', { name: name.slice(0, 80), color: COLORS[(p.threads.length + 1) % COLORS.length], desc: '' }); if (id) threadDialog(W, id); } }));
  return [idea, struct, lines];
}

async function askRemove(W, kind, id, name) {
  if (!(await confirm(t('pl_del_' + kind), t('pl_del_t', { name: name || '…' }), t('delete')))) return false;
  removeItem(W, kind, id);
  return true;
}

// ------------------------------------------------------------------ the sheets

/** Shows a sheet; while it is open the item may change elsewhere: the fields keep what is written in them. */
function sheet(W, kind, id, title, body, extra = []) {
  const ro = !W.editable;
  const d = dialog({ title, width: '40rem', cls: 'plsheet', body, actions: [...(ro ? [] : [{ label: t('delete'), icon: 'trash', run: async () => (await askRemove(W, kind, id, find(W, kind, id)?.name || find(W, kind, id)?.title)) ? undefined : false }]), ...extra, { label: t('done'), primary: true }],
    onclose: () => { W.planRefresh?.(true); } });
  // before it closes, what is being written is saved
  d.addEventListener('sav-hide', () => { for (const a of d.querySelectorAll('sav-textarea')) a.flush?.(); }, { capture: true });
  return d;
}

function charDialog(W, id) {
  const c = find(W, 'chars', id);
  if (!c) return;
  const ro = !W.editable, up = (patch) => upd(W, 'chars', id, patch);
  let d = null;
  const name = line(t('name'), c.name, (v) => { if (!v) return; up({ name: v }); d?.setAttribute('label', v); }, { ro, max: 80, cls: 'grow' });
  const who = h('div.form', h('div.prow.end', name, ro ? null : colorField(t('pl_color'), c.color, (v) => up({ color: v || COLORS[0] }), { list: COLORS })),
    line(t('pl_alias'), c.alias, (v) => up({ alias: v }), { ro, max: 200, help: t('pl_alias_h') }),
    h('div.prow', select(t('pl_role'), ROLES.map((k) => [k, k ? t('pl_role_' + k) : t('pl_role_none')]), c.role, (v) => up({ role: v }), { disabled: ro, class: 'grow' }), line(t('pl_age'), c.age, (v) => up({ age: v }), { ro, max: 40 })),
    area(t('pl_look'), c.look, (v) => up({ look: v }), { ro, max: 2000, ph: t('pl_look_ph') }),
    area(t('pl_traits'), c.traits, (v) => up({ traits: v }), { ro, max: 2000, ph: t('pl_traits_ph') }));
  const story = h('div.form', area(t('pl_past'), c.past, (v) => up({ past: v }), { ro, rows: 4, max: 4000 }),
    area(t('pl_goal'), c.goal, (v) => up({ goal: v }), { ro, rows: 2, max: 1000, help: t('pl_goal_h') }),
    area(t('pl_need'), c.need, (v) => up({ need: v }), { ro, rows: 2, max: 1000, help: t('pl_need_h') }),
    area(t('pl_fear'), c.fear, (v) => up({ fear: v }), { ro, rows: 2, max: 1000 }),
    area(t('pl_arc'), c.arc, (v) => up({ arc: v }), { ro, rows: 3, max: 2000, help: t('pl_arc_h') }),
    area(t('pl_notes'), c.notes, (v) => up({ notes: v }), { ro, rows: 4, max: 4000 }));
  // relationships: with whom, and what they are to each other
  const relBox = h('div.stack');
  const drawRel = () => {
    const me = find(W, 'chars', id), others = P(W).chars.filter((x) => x.id !== id), rel = me?.rel || [];
    const set = (list) => { up({ rel: list }); drawRel(); };
    put(relBox, rel.length ? rel.map((r, i) => h('div.prow.plrel', avatar(find(W, 'chars', r.to), 26),
      select(null, others.map((x) => [x.id, x.name]), r.to, (v) => set(rel.map((y, j) => (j === i ? { ...y, to: v } : y))), { disabled: ro, class: 'grow', 'aria-label': t('pl_rel_who') }),
      field(null, r.kind || '', (v) => up({ rel: (find(W, 'chars', id)?.rel || []).map((y, j) => (j === i ? { ...y, kind: v.trim().slice(0, 80) } : y)) }), { readonly: ro || null, maxlength: 80, placeholder: t('pl_rel_kind_ph'), 'aria-label': t('pl_rel_kind'), class: 'grow' }),
      ro ? null : iconBtn('x', t('remove'), () => set(rel.filter((y, j) => j !== i))))) : h('p.muted.hint', others.length ? t('pl_rel_none') : t('pl_rel_alone')),
    ro || !others.length || rel.length >= 30 ? null : btn(t('pl_rel_add'), { icon: 'plus', size: 'sm', onclick: () => set([...rel, { to: others.find((x) => !rel.some((r) => r.to === x.id))?.id || others[0].id, kind: '' }]) }));
  };
  drawRel();
  // whom the others say they are to this character
  const back = P(W).chars.filter((x) => x.id !== id && (x.rel || []).some((r) => r.to === id));
  const rels = h('div.form', relBox, back.length ? h('div.stack', h('span.flabel', t('pl_rel_back')), back.map((x) => h('div.prow.plback', avatar(x, 22), h('span', x.name), h('small.muted', x.rel.filter((r) => r.to === id).map((r) => r.kind).filter(Boolean).join(', '))))) : null);
  const inBook = h('div.form');
  const tabs = h('sav-tabs.pldtabs', h('sav-tab', { name: 'who', label: t('pl_c_who') }, who), h('sav-tab', { name: 'story', label: t('pl_c_story') }, story), h('sav-tab', { name: 'rel', label: t('pl_c_rel') }, rels), h('sav-tab', { name: 'book', label: t('pl_c_book') }, inBook));
  presenceTab(W, tabs, inBook, 'chars', id, () => d);
  d = sheet(W, 'chars', id, c.name, tabs);
}

/** The tab "In the book" of a sheet: counted each time it is shown, with the names just written. */
function presenceTab(W, tabs, box, kind, id, dlg) {
  tabs.addEventListener('sav-tab-show', (e) => {
    if (e.target !== tabs || e.detail.name !== 'book') return;
    for (const a of tabs.querySelectorAll('sav-textarea')) a.flush?.();
    const x = find(W, kind, id);
    if (x) put(box, bookPresence(W, x, (sid) => { dlg().hide(); setTimeout(() => sceneDialog(W, sid), 200); }, () => dlg().hide(), kind === 'places'));
  });
}
/** Where a character (or a place) is in the book: the chapters that name it, and the scenes. */
function bookPresence(W, x, openScene, closeSheet, isPlace = false) {
  const chs = chapInfo(W), m = mentions(x, chs), total = m.reduce((a, b) => a + b, 0), max = Math.max(1, ...m), terms = termsOf(x);
  const p = P(W), scenes = p.scenes.filter((s) => (isPlace ? s.place === x.id : s.pov === x.id || (s.chars || []).includes(x.id)));
  const chName = Object.fromEntries(chs.map((c) => [c.id, chapName(c)]));
  const first = m.findIndex((v) => v > 0);
  return [
    h('p.muted.small', !terms.length ? t('pl_m_noname') : total ? t('pl_m_total', { n: total, c: m.filter(Boolean).length, f: chapName(chs[first]) }) : t('pl_m_none')),
    total ? h('div.plbars', chs.map((c, i) => h('button.plbarrow', { type: 'button', disabled: !m[i] || null, title: m[i] ? t('pl_m_go') : '', onclick: () => { closeSheet(); setTimeout(() => goChapter(W, c.id, terms), 200); } },
      h('span.plbl', chapName(c)), h('span.plbt', h('span.plbf', { style: `width:${(m[i] / max) * 100}%;background:${x.color || 'var(--sav-color-primary)'}` })), h('small.muted', String(m[i]))))) : null,
    h('span.flabel', t('pl_m_scenes')),
    scenes.length ? h('div.chlist', scenes.map((s) => rowItem(s.id, false, h('span.chno.plsc', dot(s.st)), s.title || t('pl_untitled_scene'), [chName[s.ch] || t('pl_no_chap'), !isPlace && s.pov === x.id ? t('pl_pov') : ''].filter(Boolean).join(' · '), () => openScene(s.id)))) : h('p.muted.hint', t('pl_no_scenes')),
  ];
}

function placeDialog(W, id) {
  const x = find(W, 'places', id);
  if (!x) return;
  const ro = !W.editable, up = (patch) => upd(W, 'places', id, patch);
  let d = null;
  const about = h('div.form', h('div.prow', line(t('name'), x.name, (v) => { if (!v) return; up({ name: v }); d?.setAttribute('label', v); }, { ro, max: 80, cls: 'grow' }), line(t('pl_kind'), x.kind, (v) => up({ kind: v }), { ro, max: 80, ph: t('pl_kind_ph') })),
    line(t('pl_alias'), x.alias, (v) => up({ alias: v }), { ro, max: 200, help: t('pl_alias_ph') }),
    area(t('pl_desc'), x.desc, (v) => up({ desc: v }), { ro, rows: 5, max: 4000, ph: t('pl_desc_ph') }),
    area(t('pl_notes'), x.notes, (v) => up({ notes: v }), { ro, rows: 4, max: 4000 }));
  const inBook = h('div.form'), tabs = h('sav-tabs.pldtabs', h('sav-tab', { name: 'about', label: t('pl_p_about') }, about), h('sav-tab', { name: 'book', label: t('pl_c_book') }, inBook));
  presenceTab(W, tabs, inBook, 'places', id, () => d);
  d = sheet(W, 'places', id, x.name, tabs);
}

function threadDialog(W, id) {
  const x = find(W, 'threads', id);
  if (!x) return;
  const ro = !W.editable, up = (patch) => upd(W, 'threads', id, patch);
  let d = null;
  const p = P(W), chs = chapInfo(W), chName = Object.fromEntries(chs.map((c) => [c.id, chapName(c)])), scenes = p.scenes.filter((s) => s.thread === id);
  const body = h('div.form', h('div.prow.end', line(t('name'), x.name, (v) => { if (!v) return; up({ name: v }); d?.setAttribute('label', v); }, { ro, max: 80, cls: 'grow' }), ro ? null : colorField(t('pl_color'), x.color, (v) => up({ color: v || COLORS[0] }), { list: COLORS })),
    area(t('pl_desc'), x.desc, (v) => up({ desc: v }), { ro, rows: 4, max: 2000, ph: t('pl_thread_ph') }),
    h('span.flabel', t('pl_m_scenes')),
    scenes.length ? h('div.chlist', scenes.map((s) => rowItem(s.id, false, h('span.chno.plsc', dot(s.st)), s.title || t('pl_untitled_scene'), chName[s.ch] || t('pl_no_chap'), () => { d.hide(); setTimeout(() => sceneDialog(W, s.id), 200); }))) : h('p.muted.hint', t('pl_thread_none')));
  d = sheet(W, 'threads', id, x.name, body);
}

function sceneDialog(W, id) {
  const s = find(W, 'scenes', id);
  if (!s) return;
  const ro = !W.editable, up = (patch) => upd(W, 'scenes', id, patch), p = P(W), chs = chapInfo(W);
  let d = null;
  const people = p.chars.map((c) => [c.id, c.name]);
  const body = h('div.form',
    line(t('pl_title'), s.title, (v) => { if (!v) return; up({ title: v.slice(0, 120) }); d?.setAttribute('label', v); }, { ro, max: 120 }),
    h('div.stack.plstate', h('span.flabel', t('pl_state')), segmented(t('pl_state'), s.st || 'idea', STATES.map((k) => [k, '=' + t('pl_st_' + k), t('pl_st_' + k)]), (v) => up({ st: v }), { class: 'plseg' })),
    h('div.prow', select(t('pl_chap'), chapOptions(chs), chs.some((c) => c.id === s.ch) ? s.ch : '', (v) => up({ ch: v }), { disabled: ro, class: 'grow' }), line(t('pl_when'), s.when, (v) => up({ when: v }), { ro, max: 80, ph: t('pl_when_ph') })),
    h('div.prow', select(t('pl_pov'), [['', t('pl_pov_none')], ...people], s.pov, (v) => up({ pov: v }), { disabled: ro, class: 'grow', searchable: people.length > 8 || null }),
      select(t('pl_place'), [['', t('pl_place_none')], ...p.places.map((x) => [x.id, x.name])], s.place, (v) => up({ place: v }), { disabled: ro, class: 'grow', searchable: p.places.length > 8 || null })),
    people.length ? multi(t('pl_who'), people, (s.chars || []).filter((c) => people.some(([k]) => k === c)), (v) => up({ chars: v.slice(0, 40) }), { ro, ph: t('pl_who_ph') }) : null,
    select(t('pl_thread'), [['', t('pl_thread_no')], ...p.threads.map((x) => [x.id, x.name])], s.thread, (v) => up({ thread: v }), { disabled: ro }),
    area(t('pl_sum'), s.sum, (v) => up({ sum: v }), { ro, rows: 4, max: 2000, ph: t('pl_sum_ph') }),
    area(t('pl_notes'), s.notes, (v) => up({ notes: v }), { ro, rows: 3, max: 4000 }));
  if (ro) for (const x of body.querySelectorAll('sav-radio-group')) x.disabled = true;
  const go = { label: t('pl_go_chap'), icon: 'book-open', run: () => { const ch = find(W, 'scenes', id)?.ch; if (ch) setTimeout(() => goChapter(W, ch), 150); } };
  d = sheet(W, 'scenes', id, s.title || t('pl_untitled_scene'), body, document.getElementById('b-' + s.ch) ? [go] : []);
}

// ------------------------------------------------------------------ the board

/** The whole story at a glance: the scenes chapter by chapter, plot lines × chapters, characters × chapters. */
export function boardDialog(W) {
  const st = (W.boardUi ||= { view: 'scenes' }), ro = !W.editable, stage = h('div.plstage'), hint = h('small.muted', t('pl_board_h'));
  let d = null;
  const reopen = (fn) => { d.hide(); setTimeout(fn, 200); };
  const draw = () => {
    const p = P(W), chs = chapInfo(W);
    hint.hidden = st.view !== 'scenes' || ro;
    if (st.view === 'scenes') put(stage, sceneBoard(W, p, chs, ro, draw, reopen));
    else if (st.view === 'threads') put(stage, threadGrid(W, p, chs, reopen));
    else put(stage, charGrid(W, p, chs, reopen));
  };
  W.boardDraw = draw;
  const views = segmented(t('pl_board'), st.view, [['scenes', '=' + t('pl_scenes'), t('pl_scenes')], ['threads', '=' + t('pl_threads'), t('pl_threads')], ['chars', '=' + t('pl_chars'), t('pl_chars')]], (v) => { st.view = v; draw(); });
  d = dialog({ title: t('pl_board'), width: '84rem', cls: 'plboard', body: h('div.stack', h('div.prow.wrap', views, h('span.grow'), hint), stage),
    actions: [{ label: t('pl_export'), icon: 'download', run: () => { download(new Blob([planMarkdown(W)], { type: 'text/markdown' }), fileName(W.ed.title + ' – ' + t('pl_story'), 'md')); return false; } }, { label: t('close'), primary: true }],
    onclose: () => { W.boardDraw = null; } });
  draw();
}

function sceneBoard(W, p, chs, ro, redraw, reopen) {
  const known = new Set(chs.map((c) => c.id)), chOf = (s) => (known.has(s.ch) ? s.ch : '');
  const cols = [...chs.map((c) => ({ id: c.id, title: chapName(c), sub: `${c.words.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB'))} ${t('words')}` })), { id: '', title: t('pl_no_chap'), sub: '' }];
  let dragged = null;
  const move = (sid, ch, before) => {
    const list = [...P(W).scenes], i = list.findIndex((x) => x.id === sid);
    if (i < 0) return;
    const [sc] = list.splice(i, 1);
    let j = before ? list.findIndex((x) => x.id === before) : -1;
    if (j < 0) { const last = list.map((x) => chOf(x)).lastIndexOf(ch); j = last >= 0 ? last + 1 : list.length; }
    list.splice(j, 0, { ...sc, ch });
    save(W, { scenes: list });
    redraw();
  };
  const card = (s) => {
    const th = find(W, 'threads', s.thread), pov = find(W, 'chars', s.pov), place = find(W, 'places', s.place);
    const c = h('div.plcard', { 'data-id': s.id, draggable: ro ? null : 'true', tabindex: 0, role: 'button', style: th ? `--th:${th.color}` : null, 'aria-label': s.title,
      onclick: () => reopen(() => sceneDialog(W, s.id)), onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); reopen(() => sceneDialog(W, s.id)); } },
      oncontextmenu: ro ? null : (e) => { e.preventDefault(); menuAt(e.clientX, e.clientY, [{ head: t('pl_move_to') }, ...cols.map((x) => [x.id === chOf(s) ? 'check' : null, x.title, () => move(s.id, x.id, null)])]); } },
    h('div.prow', dot(s.st), h('strong.grow', s.title || t('pl_untitled_scene')), pov ? avatar(pov, 22) : null),
    s.sum ? h('p.plsum', s.sum) : null,
    place || s.when || th ? h('small.muted.plmeta', place ? h('span', icon('map-pin'), place.name) : null, s.when ? h('span', icon('clock'), s.when) : null, th ? h('span', h('span.plthd'), th.name) : null) : null);
    c.addEventListener('dragstart', (e) => { dragged = s.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', s.id); c.classList.add('drag'); });
    c.addEventListener('dragend', () => { dragged = null; c.classList.remove('drag'); });
    return c;
  };
  const board = h('div.plcols', cols.map((col) => {
    const list = p.scenes.filter((s) => chOf(s) === col.id);
    if (!col.id && !list.length && !ro) return h('div.plcol.empty', { 'data-ch': '' }, h('div.plch', h('strong', col.title)), h('div.plcards'));
    const cards = h('div.plcards', list.map(card));
    const box = h('div.plcol', { 'data-ch': col.id }, h('div.plch', h('div.grow', h('strong', col.title), col.sub ? h('small.muted', col.sub) : null), h('sav-badge', { variant: 'neutral', appearance: 'soft' }, String(list.length))), cards,
      ro ? null : btn(t('pl_scene_add'), { icon: 'plus', size: 'sm', appearance: 'ghost', block: true, onclick: async () => { const title = await ask(t('pl_scene_add'), t('pl_title')); if (!title) return; const sid = addItem(W, 'scenes', { title: title.slice(0, 120), ch: col.id, st: 'idea', pov: '', chars: [], place: '', thread: '', when: '', sum: '' }); if (sid) redraw(); } }));
    // where it falls: before the first card whose middle is below the pointer
    const beforeOf = (y) => [...cards.children].find((x) => x.dataset.id !== dragged && y < x.getBoundingClientRect().top + x.offsetHeight / 2)?.dataset.id || null;
    box.addEventListener('dragover', (e) => { if (!dragged) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; box.classList.add('over'); const b = beforeOf(e.clientY); for (const x of cards.children) x.classList.toggle('before', x.dataset.id === b); cards.classList.toggle('atend', !b); });
    box.addEventListener('dragleave', (e) => { if (!box.contains(e.relatedTarget)) { box.classList.remove('over'); for (const x of cards.children) x.classList.remove('before'); cards.classList.remove('atend'); } });
    box.addEventListener('drop', (e) => { if (!dragged) return; e.preventDefault(); const id = dragged; dragged = null; move(id, col.id, beforeOf(e.clientY)); });
    return box;
  }));
  return [!chs.length ? h('p.muted.hint', t('pl_board_nochap')) : null, board];
}

function threadGrid(W, p, chs, reopen) {
  if (!chs.length) return h('p.muted.hint', t('pl_board_nochap'));
  const known = new Set(chs.map((c) => c.id)), rows = [...p.threads, { id: '', name: t('pl_thread_no'), color: '#9aa29d' }];
  const cell = (th, c) => p.scenes.filter((s) => (s.thread || '') === th.id && known.has(s.ch) && s.ch === c.id);
  const used = rows.filter((r) => r.id || chs.some((c) => cell(r, c).length));
  if (!p.threads.length && !p.scenes.length) return empty('route', t('pl_threads_none'), t('pl_threads_h'));
  return h('div.plgridw', h('table.plgrid', h('thead', h('tr', h('th.plcorner', t('pl_threads')), chs.map((c) => h('th', { title: chapName(c) }, h('span', String(c.n)), h('small.muted', c.title))))),
    h('tbody', used.map((r) => h('tr', h('th', { scope: 'row' }, h('span.plthd', { style: `--th:${r.color}` }), r.name), chs.map((c) => h('td', cell(r, c).map((s) => h('button.plchip', { type: 'button', style: `--th:${r.color}`, title: s.sum || s.title, onclick: () => reopen(() => sceneDialog(W, s.id)) }, dot(s.st), s.title || t('pl_untitled_scene'))))))))));
}

function charGrid(W, p, chs, reopen) {
  if (!chs.length) return h('p.muted.hint', t('pl_board_nochap'));
  if (!p.chars.length) return empty('users', t('pl_chars_none'), t('pl_chars_none_t'));
  const rows = p.chars.map((c) => ({ c, m: mentions(c, chs) })), max = Math.max(1, ...rows.flatMap((r) => r.m));
  const inScene = (c, ch) => p.scenes.filter((s) => s.ch === ch && (s.pov === c.id || (s.chars || []).includes(c.id)));
  return [h('p.muted.small', t('pl_grid_chars_h')), h('div.plgridw', h('table.plgrid.plheat', h('thead', h('tr', h('th.plcorner', t('pl_chars')), chs.map((c) => h('th', { title: chapName(c) }, h('span', String(c.n)), h('small.muted', c.title))))),
    h('tbody', rows.map(({ c, m }) => h('tr', h('th', { scope: 'row' }, h('button.plname', { type: 'button', onclick: () => reopen(() => charDialog(W, c.id)) }, avatar(c, 22), c.name)), chs.map((ch, i) => {
      const sc = inScene(c, ch.id), pov = sc.some((s) => s.pov === c.id);
      return h('td', h('button.plheatc', { type: 'button', disabled: !m[i] && !sc.length || null, style: `--k:${m[i] ? 0.12 + (m[i] / max) * 0.7 : 0};--c:${c.color || '#5f6660'}`, title: [t('pl_grid_named', { n: m[i] }), sc.length ? nScenes(sc.length) : '', pov ? t('pl_pov') : ''].filter(Boolean).join(' · '),
        onclick: () => { if (m[i]) reopen(() => goChapter(W, ch.id, termsOf(c))); else if (sc[0]) reopen(() => sceneDialog(W, sc[0].id)); } }, m[i] ? String(m[i]) : '', sc.length ? h('span.plin', { 'data-pov': pov ? '' : null }) : null));
    }))))))];
}

// ------------------------------------------------------------------ the story in the text

const at = (nodes, p, end) => { for (let k = nodes.length - 1; k >= 0; k--) if (nodes[k][1] < p || (!end && nodes[k][1] === p)) return [nodes[k][0], p - nodes[k][1]]; return [nodes[0][0], 0]; };
/** While the Story panel is open, the names of its characters and places are underlined in the text (CSS highlights). */
export function paintMentions(W) {
  if (!window.CSS?.highlights) return;
  const p = W.tab === 'story' ? P(W) : null, re = p && mentionRe([...new Set([...p.chars, ...p.places].flatMap(termsOf))]);
  paintRe(W, 'sb-story-sug', p && W.editable && mentionRe((W.storySug || []).map((x) => x.w)));
  if (!re) { CSS.highlights.delete('sb-story'); return; }
  const ranges = [];
  for (const b of W.ed.ed.children) {
    if (b.matches('.toc,.pb,hr') || ranges.length > 6000) continue;
    const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT), nodes = [];
    let txt = '';
    for (let n = w.nextNode(); n; n = w.nextNode()) { nodes.push([n, txt.length]); txt += n.nodeValue; }
    if (!txt) continue;
    for (const m of txt.matchAll(re)) { const r = document.createRange(); r.setStart(...at(nodes, m.index, false)); r.setEnd(...at(nodes, m.index + m[0].length, true)); ranges.push(r); }
  }
  CSS.highlights.set('sb-story', new Highlight(...ranges));
}
/** The words of a pattern, as a CSS highlight (none without a pattern). */
function paintRe(W, name, re) {
  if (!re) { CSS.highlights.delete(name); return; }
  const ranges = [];
  for (const b of W.ed.ed.children) {
    if (b.matches('.toc,.pb,hr,h1') || ranges.length > 3000) continue;
    const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT), nodes = [];
    let txt = '';
    for (let n = w.nextNode(); n; n = w.nextNode()) { nodes.push([n, txt.length]); txt += n.nodeValue; }
    if (txt) for (const m of txt.matchAll(re)) { const r = document.createRange(); r.setStart(...at(nodes, m.index, false)); r.setEnd(...at(nodes, m.index + m[0].length, true)); ranges.push(r); }
  }
  CSS.highlights.set(name, new Highlight(...ranges));
}
/**
 * The text changed (or the story): the suggestions are looked for again, the count on the Story button, the card and
 * the dashed underlines follow. Returns how many there are.
 */
export function refreshSuggestions(W) {
  const list = W.editable ? storySuggestions(W) : [];
  const changed = sugSig(list) !== W.sugShown;
  W.storySug = list;
  if (changed && W.sugBox?.isConnected) W.sugBox.fill(list);
  return list.length;
}
/** The character or place whose name is where the range starts. */
export function storyAt(W, r) {
  if (!r || !W.ed.ed.contains(r.startContainer)) return null;
  let b = r.startContainer.nodeType === 3 ? r.startContainer.parentElement : r.startContainer;
  while (b && b.parentElement !== W.ed.ed) b = b.parentElement;
  if (!b) return null;
  const pre = document.createRange();
  pre.setStart(b, 0);
  pre.setEnd(r.startContainer, r.startOffset);
  const off = pre.toString().length, text = b.textContent, p = P(W);
  for (const [kind, list] of [['chars', p.chars], ['places', p.places]]) {
    for (const x of list) { const re = mentionRe(termsOf(x)); if (re) for (const m of text.matchAll(re)) if (m.index <= off && off < m.index + m[0].length) return { kind, x }; }
  }
  return null;
}
/** Whether the right click there has items of the story: a name linked, or (panel open) a name suggested. */
export const storyHere = (W, r) => !!(storyAt(W, r) || (W.tab === 'story' && W.editable && sugAt(W, r)));
/** The items of the right click on the text: the sheet of the name there, and linking the words selected to the story. */
export function storyItems(W, words, range) {
  const out = [], hit = storyAt(W, range), w = (words || '').trim().replace(/\s+/g, ' ');
  if (hit) out.push([hit.kind === 'chars' ? 'user' : 'map-pin', t('pl_open_x', { name: hit.x.name }), () => (hit.kind === 'chars' ? charDialog : placeDialog)(W, hit.x.id)]);
  const sug = !hit && W.tab === 'story' && W.editable && (!w || w === sugAt(W, range)?.w) ? sugAt(W, range) : null;
  if (sug) {
    for (const [kind, x] of sug.items) out.push([kind === 'chars' ? 'user' : 'map-pin', t('pl_sug_link_to', { w: sug.w, name: x.name }), () => linkWord(W, kind, x.id, sug.w)]);
    if (!sug.items.length) out.push(['link-2', t('pl_link'), () => linkDialog(W, sug.w)]);
    out.push(['x', t('pl_sug_no_x', { w: sug.w }), () => refuse(W, sug.w)]);
    return out;
  }
  if (W.editable && w.length >= 2 && w.length <= 60 && !/[\n,;]/.test(words.trim())) out.push(['link-2', t('pl_link'), () => linkDialog(W, w)]);
  return out;
}
/** Whom (or what) the words mean: a character or a place of the story, or a new one with that name. */
function linkDialog(W, word) {
  const p = P(W), mine = (x) => termsOf(x).includes(word);
  let d = null;
  const pick = (kind, id) => { d.hide(); linkWord(W, kind, id, word); };
  const rows = (kind, list) => list.map((x) => rowItem(x.id, false, kind === 'chars' ? avatar(x) : h('span.chno', icon('map-pin')), x.name, mine(x) ? t('pl_link_already') : kind === 'chars' ? roleName(x.role) : x.kind, () => pick(kind, x.id), null, [x.name, x.alias, x.kind].join(' ')));
  const many = p.chars.length + p.places.length > 8;
  const box = h('div.stack.pltab',
    many ? searchBox({}, 'q') : null,
    p.chars.length ? [h('div.plgrp', t('pl_chars')), h('div.chlist', rows('chars', p.chars))] : null,
    p.places.length ? [h('div.plgrp', t('pl_places')), h('div.chlist', rows('places', p.places))] : null, noneFound());
  const add = async (kind) => {
    d.hide();
    const n = P(W)[kind].length, id = addItem(W, kind, kind === 'chars' ? { name: word.slice(0, 80), alias: '', role: n ? 'sup' : 'pro', color: COLORS[n % COLORS.length], rel: [] } : { name: word.slice(0, 80), alias: '', kind: '' });
    if (id) { linkWord(W, kind, id, word, true); setTimeout(() => (kind === 'chars' ? charDialog : placeDialog)(W, id), 200); }
  };
  d = dialog({ title: t('pl_link_t', { w: word }), width: '28rem', cls: 'pllink', body: h('div.form', h('p.muted.small', t('pl_link_h', { w: word })), p.chars.length || p.places.length ? box : null,
    h('div.stack', btn(t('pl_link_new_char', { w: word }), { icon: 'user-plus', size: 'sm', block: true, onclick: () => add('chars') }), btn(t('pl_link_new_place', { w: word }), { icon: 'map-pin', size: 'sm', block: true, onclick: () => add('places') }))),
    actions: [{ label: t('cancel') }] });
}
/** The word becomes a name of that item (in “Also called”), and of no other: every time the text says it, it counts for it. */
function linkWord(W, kind, id, word, quiet = false) {
  const p = P(W), part = {};
  const names = (x) => String(x.alias || '').split(/[,;\n]/).map((v) => v.trim()).filter(Boolean);
  for (const k of ['chars', 'places']) {
    part[k] = p[k].map((x) => {
      if (k === kind && x.id === id) return termsOf(x).includes(word) ? x : { ...x, alias: [...names(x), word].join(', ') };
      return names(x).includes(word) ? { ...x, alias: names(x).filter((v) => v !== word).join(', ') } : x;
    });
  }
  const x = part[kind].find((y) => y.id === id);
  if (!x) return;
  if (x.alias.length > 200) { toast(t('pl_alias_full'), 'warning'); return; }
  save(W, part);
  W.paintMentions?.();
  if (!quiet) toast(t('pl_linked', { w: word, name: x.name, n: mentions(x, chapInfo(W)).reduce((a, b) => a + b, 0) }), 'success');
}

// ------------------------------------------------------------------ the story bible, as Markdown

export function planMarkdown(W) {
  const p = P(W), chs = chapInfo(W), chName = Object.fromEntries(chs.map((c) => [c.id, chapName(c)])), out = [`# ${W.ed.title} — ${t('pl_story')}`, ''];
  const name = (kind, id) => find(W, kind, id)?.name || '';
  const para = (label, v) => (v ? [`**${label}:** ${String(v).replace(/\n+/g, '  \n')}`, ''] : []);
  if (p.log || p.theme || p.syn) out.push(`## ${t('pl_idea')}`, '', ...para(t('pl_log'), p.log), ...para(t('pl_theme'), p.theme), ...para(t('pl_syn'), p.syn));
  const tpl = TEMPLATES[p.tpl];
  if (tpl) {
    out.push(`## ${t('pl_struct')}: ${L(tpl.n)}`, '');
    tpl.beats.forEach((b, i) => { const v = p.beats[p.tpl + '.' + b.k] || {}; out.push(`${i + 1}. **${L(b.n)}**${v.ch && chName[v.ch] ? ` (${chName[v.ch]})` : ''}${v.n ? ': ' + v.n.replace(/\n+/g, ' ') : ''}`); });
    out.push('');
  }
  if (p.threads.length) { out.push(`## ${t('pl_threads')}`, ''); for (const x of p.threads) out.push(`- **${x.name}**${x.desc ? ': ' + x.desc.replace(/\n+/g, ' ') : ''}`); out.push(''); }
  if (p.chars.length) {
    out.push(`## ${t('pl_chars')}`, '');
    for (const c of p.chars) {
      out.push(`### ${c.name}`, '', ...para(t('pl_role'), roleName(c.role)), ...para(t('pl_alias'), c.alias), ...para(t('pl_age'), c.age), ...para(t('pl_look'), c.look), ...para(t('pl_traits'), c.traits), ...para(t('pl_past'), c.past), ...para(t('pl_goal'), c.goal), ...para(t('pl_need'), c.need), ...para(t('pl_fear'), c.fear), ...para(t('pl_arc'), c.arc));
      const rel = (c.rel || []).filter((r) => name('chars', r.to));
      if (rel.length) out.push(`**${t('pl_c_rel')}:** ${rel.map((r) => name('chars', r.to) + (r.kind ? ` (${r.kind})` : '')).join(', ')}`, '');
      out.push(...para(t('pl_notes'), c.notes));
    }
  }
  if (p.places.length) { out.push(`## ${t('pl_places')}`, ''); for (const x of p.places) out.push(`### ${x.name}`, '', ...para(t('pl_kind'), x.kind), ...para(t('pl_desc'), x.desc), ...para(t('pl_notes'), x.notes)); }
  if (p.scenes.length) {
    out.push(`## ${t('pl_scenes')}`, '');
    const known = new Set(chs.map((c) => c.id));
    for (const [id, label] of [...chs.map((c) => [c.id, chapName(c)]), ['', t('pl_no_chap')]]) {
      const list = p.scenes.filter((s) => (known.has(s.ch) ? s.ch : '') === id);
      if (!list.length) continue;
      out.push(`### ${label}`, '');
      for (const s of list) {
        const meta = [t('pl_st_' + (s.st || 'idea')), s.pov && name('chars', s.pov) ? `${t('pl_pov')}: ${name('chars', s.pov)}` : '', name('places', s.place), s.when, name('threads', s.thread)].filter(Boolean).join(' · ');
        out.push(`- **${s.title || t('pl_untitled_scene')}** (${meta})${s.sum ? '  \n  ' + s.sum.replace(/\n+/g, ' ') : ''}`);
      }
      out.push('');
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}

