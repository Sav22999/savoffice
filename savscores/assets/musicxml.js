/**
 * MusicXML (score-partwise, 4.0): the format MuseScore, Finale, Sibelius, Dorico and the others read and write.
 * toMusicXML(score) writes everything SavScores has; fromMusicXML(text) reads parts, staves, two voices a staff (the notes of
 * a third or fourth join a chord that sounds with them, or the second voice where it is free), notes,
 * rests, chords, ties, slurs, tuplets, articulations, dynamics, hairpins, ottavas, pedals, lyrics, chord symbols, words,
 * tempos, rehearsal marks, clefs, keys, time signatures, barlines, repeats, endings, jumps and breaks. A .mxl (compressed)
 * is opened by files.js.
 */
import { CLEFS, DURS, INSTRUMENT, INSTRUMENTS, STEPS, WHOLE, cleanItems, cleanSettings, clone, drumAt, emptyMeasure, measureTicks, parseChord, restEvent, staffKeys, ticksOf, uid, walk, DRUMS } from './model.js';
import { tidy } from './edit.js';

const TYPE = { 1: 'whole', 2: 'half', 4: 'quarter', 8: 'eighth', 16: '16th', 32: '32nd', 64: '64th' };
const TYPE_D = { breve: 1, whole: 1, half: 2, quarter: 4, eighth: 8, '16th': 16, '32nd': 32, '64th': 64, '128th': 64 };
const ART_X = { stac: 'staccato', stacc: 'staccatissimo', ten: 'tenuto', acc: 'accent', marc: 'strong-accent', port: 'detached-legato' };
const ORN_X = { trill: 'trill-mark', mord: 'mordent', prall: 'inverted-mordent', turn: 'turn' };
const TECH_X = { up: 'up-bow', down: 'down-bow', open: 'open-string', stop: 'stopped' };
const CLEF_X = { G: ['G', 2, 0], G8: ['G', 2, -1], G8a: ['G', 2, 1], F: ['F', 4, 0], F8: ['F', 4, -1], C1: ['C', 1, 0], C3: ['C', 3, 0], C4: ['C', 4, 0], perc: ['percussion', 0, 0] };
const NAV_X = { segno: '<segno/>', coda: '<coda/>' };
const NAV_WORDS = { fine: ['Fine', 'fine="yes"'], dc: ['D.C.', 'dacapo="yes"'], dcfine: ['D.C. al Fine', 'dacapo="yes"'], ds: ['D.S.', 'dalsegno="segno"'], dsfine: ['D.S. al Fine', 'dalsegno="segno"'], dscoda: ['D.S. al Coda', 'dalsegno="segno"'], tocoda: ['To Coda', 'tocoda="coda"'] };

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ------------------------------------------------------------------ writing

export function toMusicXML(score) {
  const { settings } = score, measures = score.items.filter((x) => x.t === 'm'), lines = score.items.filter((x) => x.t === 'sp');
  const info = walk(score.items, settings), today = new Date().toISOString().slice(0, 10);
  const starts = new Map(), stops = new Map();
  lines.forEach((l, i) => { (starts.get(l.a) || starts.set(l.a, []).get(l.a)).push({ ...l, num: (i % 6) + 1 }); (stops.get(l.b) || stops.set(l.b, []).get(l.b)).push({ ...l, num: (i % 6) + 1 }); });
  let x = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n<score-partwise version="4.0">\n';
  if (score.title) x += `  <work><work-title>${esc(score.title)}</work-title></work>\n`;
  x += '  <identification>\n';
  if (settings.composer) x += `    <creator type="composer">${esc(settings.composer)}</creator>\n`;
  if (settings.lyricist) x += `    <creator type="lyricist">${esc(settings.lyricist)}</creator>\n`;
  if (settings.copy) x += `    <rights>${esc(settings.copy)}</rights>\n`;
  x += `    <encoding><software>SavScores</software><encoding-date>${today}</encoding-date></encoding>\n  </identification>\n`;
  if (settings.sub) x += `  <credit page="1"><credit-type>subtitle</credit-type><credit-words>${esc(settings.sub)}</credit-words></credit>\n`;
  x += '  <part-list>\n';
  settings.parts.forEach((p, i) => {
    const ins = INSTRUMENT[p.ins] || INSTRUMENT.piano, id = 'P' + (i + 1), drums = p.ins === 'drums';
    x += `    <score-part id="${id}"><part-name>${esc(p.name)}</part-name>${p.abbr ? `<part-abbreviation>${esc(p.abbr)}</part-abbreviation>` : ''}<score-instrument id="${id}-I1"><instrument-name>${esc(ins[1])}</instrument-name></score-instrument>`
      + `<midi-instrument id="${id}-I1"><midi-channel>${drums ? 10 : (i % 15) + 1 + ((i % 15) >= 9 ? 1 : 0)}</midi-channel>${drums ? '' : `<midi-program>${ins[6] + 1}</midi-program>`}<volume>${Math.round((p.vol ?? .8) * 100)}</volume></midi-instrument></score-part>\n`;
  });
  x += '  </part-list>\n';
  settings.parts.forEach((p, pi) => {
    const drums = p.ins === 'drums';
    x += `  <part id="P${pi + 1}">\n`;
    info.forEach((w, mi) => {
      const m = w.m, prev = info[mi - 1];
      x += `    <measure number="${w.num}"${w.num === 0 ? ' implicit="yes"' : ''}>\n`;
      if (mi > 0 && prev.m.brk) x += `      <print new-${prev.m.brk === 'page' ? 'page' : 'system'}="yes"/>\n`;
      // attributes: what starts here
      let at = '';
      if (mi === 0) at += `<divisions>480</divisions>`;
      if (mi === 0 || m.key !== undefined) at += `<key><fifths>${drums ? 0 : writtenFifths(w.key, p.tr)}</fifths></key>`;
      if (mi === 0 || m.ts) at += `<time${w.tsym === 'c' ? ' symbol="common"' : w.tsym === 'cut' ? ' symbol="cut"' : ''}><beats>${w.ts[0]}</beats><beat-type>${w.ts[1]}</beat-type></time>`;
      if (mi === 0 && p.staves.length > 1) at += `<staves>${p.staves.length}</staves>`;
      p.staves.forEach((s, si) => {
        const sk = p.id + '.' + si, c = w.clefs[sk];
        if (mi === 0 || (prev && prev.clefs[sk] !== c)) { const [sign, line, oc] = CLEF_X[c] || CLEF_X.G; at += `<clef${p.staves.length > 1 ? ` number="${si + 1}"` : ''}><sign>${sign}</sign>${line ? `<line>${line}</line>` : ''}${oc ? `<clef-octave-change>${oc}</clef-octave-change>` : ''}</clef>`; }
      });
      if (mi === 0 && p.tr) { const oct = Math.trunc(p.tr / 12), ch = p.tr, dia = diatonicOf(p.tr); at += `<transpose><diatonic>${dia}</diatonic><chromatic>${ch - oct * 12}</chromatic>${oct ? `<octave-change>${oct}</octave-change>` : ''}</transpose>`; }
      if (at) x += `      <attributes>${at}</attributes>\n`;
      // left barline: repeat, ending
      const voltaStart = m.volta && info[mi - 1]?.m.volta !== m.volta, voltaEnd = m.volta && info[mi + 1]?.m.volta !== m.volta;
      if (m.rs || voltaStart) x += `      <barline location="left">${m.rs ? '<bar-style>heavy-light</bar-style>' : ''}${voltaStart ? `<ending number="${esc((m.volta.match(/\d+/g) || ['1']).join(', '))}" type="start">${esc(m.volta)}</ending>` : ''}${m.rs ? '<repeat direction="forward"/>' : ''}</barline>\n`;
      // directions of the measure (only in the first part)
      if (pi === 0) {
        if (m.mark) x += `      <direction placement="above"><direction-type><rehearsal>${esc(m.mark)}</rehearsal></direction-type></direction>\n`;
        if (m.tempo) { const tp = m.tempo, qbpm = Math.round(tp.bpm * (4 / tp.bu) * (tp.dot ? 1.5 : 1)); x += `      <direction placement="above">${tp.text ? `<direction-type><words font-weight="bold">${esc(tp.text)}</words></direction-type>` : ''}${tp.hide ? '' : `<direction-type><metronome><beat-unit>${TYPE[tp.bu]}</beat-unit>${tp.dot ? '<beat-unit-dot/>' : ''}<per-minute>${tp.bpm}</per-minute></metronome></direction-type>`}<sound tempo="${qbpm}"/></direction>\n`; }
        if (m.text) x += `      <direction placement="above"><direction-type><words>${esc(m.text)}</words></direction-type></direction>\n`;
        if (NAV_X[m.nav]) x += `      <direction placement="above"><direction-type>${NAV_X[m.nav]}</direction-type><sound ${m.nav}="${m.nav}"/></direction>\n`;
      }
      // the notes: staff by staff, voice by voice, going back between them
      let pos = 0;
      p.staves.forEach((s, si) => {
        const sk = p.id + '.' + si, vs = m.s?.[sk] || [[restEvent(0)]];
        vs.forEach((voice, v) => {
          if (pos > 0) x += `      <backup><duration>${pos}</duration></backup>\n`;
          pos = 0;
          const tupOpen = new Set();
          voice.forEach((e, ei) => {
            const len = e.d ? ticksOf(e) : w.len, vn = si * 4 + v + 1, staffTag = p.staves.length > 1 ? `<staff>${si + 1}</staff>` : '';
            if (e.dyn) x += `      <direction placement="${p.ins === 'voice' || ['soprano', 'alto', 'tenor', 'bass'].includes(p.ins) ? 'above' : 'below'}"><direction-type><dynamics><${e.dyn}/></dynamics></direction-type>${staffTag}<sound dynamics="${Math.round({ ppp: 20, pp: 30, p: 45, mp: 60, mf: 75, f: 90, ff: 105, fff: 120 }[e.dyn] || 90)}"/></direction>\n`;
            for (const l of starts.get(e.id) || []) {
              if (l.k === 'cresc' || l.k === 'dim') x += `      <direction placement="below"><direction-type><wedge type="${l.k === 'cresc' ? 'crescendo' : 'diminuendo'}" number="${l.num}"/></direction-type>${staffTag}</direction>\n`;
              if (l.k === '8va' || l.k === '8vb') x += `      <direction placement="${l.k === '8va' ? 'above' : 'below'}"><direction-type><octave-shift type="${l.k === '8va' ? 'down' : 'up'}" size="8" number="${l.num}"/></direction-type>${staffTag}</direction>\n`;
              if (l.k === 'ped') x += `      <direction placement="below"><direction-type><pedal type="start" line="no"/></direction-type>${staffTag}</direction>\n`;
            }
            if (e.tx) x += `      <direction placement="above"><direction-type><words>${esc(e.tx)}</words></direction-type>${staffTag}</direction>\n`;
            if (e.ch) x += harmony(e.ch, staffTag);
            const notes = e.r ? [null] : e.n;
            notes.forEach((n, ni) => {
              x += e.r && e.hid ? '      <note print-object="no">' : '      <note>'; // a hidden rest (what fills voice 2) stays hidden
              if (ni > 0) x += '<chord/>';
              if (!n) x += e.d === 0 ? '<rest measure="yes"/>' : '<rest/>';
              else if (drums) { const [step, oct] = [STEPS[((n.s % 7) + 7) % 7], Math.floor(n.s / 7)]; x += `<unpitched><display-step>${step}</display-step><display-octave>${oct}</display-octave></unpitched>`; }
              else x += `<pitch><step>${STEPS[((n.s % 7) + 7) % 7]}</step>${n.a ? `<alter>${n.a}</alter>` : ''}<octave>${Math.floor(n.s / 7)}</octave></pitch>`;
              x += `<duration>${len}</duration>`;
              const prevE = voice[ei - 1] || info[mi - 1]?.m.s?.[sk]?.[v]?.slice(-1)[0];
              const tiedIn = n && prevE && !prevE.r && prevE.n.some((q) => q.s === n.s && q.ti);
              if (n?.ti) x += '<tie type="start"/>';
              if (tiedIn) x += '<tie type="stop"/>';
              x += `<voice>${vn}</voice>`;
              if (e.d) x += `<type>${TYPE[e.d]}</type>${'<dot/>'.repeat(e.dt || 0)}`;
              if (n && (n.ac || n.a === 2 || n.a === -2)) x += `<accidental>${{ '-2': 'flat-flat', '-1': 'flat', 0: 'natural', 1: 'sharp', 2: 'double-sharp' }[n.a || 0]}</accidental>`;
              if (e.tp) x += `<time-modification><actual-notes>${e.tp[0]}</actual-notes><normal-notes>${e.tp[1]}</normal-notes></time-modification>`;
              if (e.st && n) x += `<stem>${e.st === 'u' ? 'up' : 'down'}</stem>`;
              if (n?.h || (drums && n && drumAt(n.s)?.[2])) x += `<notehead>${{ x: 'x', d: 'diamond', s: 'slash', t: 'triangle' }[n.h || drumAt(n.s)[2]]}</notehead>`;
              x += staffTag;
              // notations
              let no = '';
              if (n?.ti) no += '<tied type="start"/>';
              if (tiedIn) no += '<tied type="stop"/>';
              if (ni === 0) {
                for (const l of starts.get(e.id) || []) if (l.k === 'slur') no += `<slur type="start" number="${l.num}"/>`;
                for (const l of stops.get(e.id) || []) if (l.k === 'slur') no += `<slur type="stop" number="${l.num}"/>`;
                if (e.tp) {
                  const g = e.tp[2], first = !tupOpen.has(g), next = voice[ei + 1];
                  if (first) { tupOpen.add(g); no += '<tuplet type="start" bracket="yes"/>'; }
                  if (!next || next.tp?.[2] !== g) no += '<tuplet type="stop"/>';
                }
                const art = e.art || [];
                const a1 = art.filter((a) => ART_X[a]).map((a) => `<${ART_X[a]}/>`).join('') + (art.includes('breath') ? '<breath-mark/>' : '');
                if (a1) no += `<articulations>${a1}</articulations>`;
                const orn = art.filter((a) => ORN_X[a]).map((a) => `<${ORN_X[a]}/>`).join('') + ((starts.get(e.id) || []).some((l) => l.k === 'trill') ? '<trill-mark/><wavy-line type="start"/>' : '') + ((stops.get(e.id) || []).some((l) => l.k === 'trill') ? '<wavy-line type="stop"/>' : '');
                if (orn) no += `<ornaments>${orn}</ornaments>`;
                const tech = art.filter((a) => TECH_X[a]).map((a) => `<${TECH_X[a]}/>`).join('');
                if (tech) no += `<technical>${tech}</technical>`;
                if (art.includes('ferm')) no += '<fermata type="upright"/>';
                if (art.includes('arp')) no += '<arpeggiate/>';
              }
              if (no) x += `<notations>${no}</notations>`;
              if (ni === 0 && e.lyr) e.lyr.forEach((syl, k) => {
                if (!syl) return;
                const hy = /-$/.test(syl), ext = /_$/.test(syl), txt = syl.replace(/[-_]$/, '');
                const before = lyrBefore(voice, ei, k, info, mi, sk, v);
                const syllabic = hy ? (before ? 'middle' : 'begin') : before ? 'end' : 'single';
                x += `<lyric number="${k + 1}"><syllabic>${syllabic}</syllabic><text>${esc(txt)}</text>${ext ? '<extend/>' : ''}</lyric>`;
              });
              x += '</note>\n';
            });
            for (const l of stops.get(e.id) || []) {
              if (l.k === 'cresc' || l.k === 'dim') x += `      <direction><direction-type><wedge type="stop" number="${l.num}"/></direction-type>${staffTag}</direction>\n`;
              if (l.k === '8va' || l.k === '8vb') x += `      <direction><direction-type><octave-shift type="stop" size="8" number="${l.num}"/></direction-type>${staffTag}</direction>\n`;
              if (l.k === 'ped') x += `      <direction><direction-type><pedal type="stop" line="no"/></direction-type>${staffTag}</direction>\n`;
            }
            pos += len;
          });
        });
      });
      if (pi === 0 && NAV_WORDS[m.nav]) x += `      <direction placement="above"><direction-type><words font-style="italic">${NAV_WORDS[m.nav][0]}</words></direction-type><sound ${NAV_WORDS[m.nav][1]}/></direction>\n`;
      const kind = m.re ? 'light-heavy' : m.bl === 'double' ? 'light-light' : m.bl === 'final' || (mi === info.length - 1 && !m.bl) ? 'light-heavy' : m.bl === 'dashed' ? 'dashed' : m.bl === 'none' ? 'none' : '';
      if (kind || m.re || voltaEnd) x += `      <barline location="right">${kind ? `<bar-style>${kind}</bar-style>` : ''}${voltaEnd ? `<ending number="${esc((m.volta.match(/\d+/g) || ['1']).join(', '))}" type="${m.re ? 'stop' : 'discontinue'}"/>` : ''}${m.re ? `<repeat direction="backward"${m.re > 2 ? ` times="${m.re}"` : ''}/>` : ''}</barline>\n`;
      x += '    </measure>\n';
    });
    x += '  </part>\n';
  });
  return x + '</score-partwise>\n';
}
/** Whether the syllable k of the event before (in the voice, or the measure before) asked to be joined to this one. */
function lyrBefore(voice, ei, k, info, mi, sk, v) {
  for (let i = ei - 1; i >= 0; i--) { const l = voice[i].lyr?.[k]; if (l) return /-$/.test(l); }
  const pv = info[mi - 1]?.m.s?.[sk]?.[v] || [];
  for (let i = pv.length - 1; i >= 0; i--) { const l = pv[i].lyr?.[k]; if (l) return /-$/.test(l); }
  return false;
}
const FIFTHS = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5];
const writtenFifths = (key, tr) => { if (!tr) return key; let k = key + FIFTHS[(((-tr) % 12) + 12) % 12]; if (k > 7) k -= 12; if (k < -7) k += 12; return k; };
const diatonicOf = (semi) => { const s = ((semi % 12) + 12) % 12, d = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6][s], oct = Math.floor(semi / 12); return d + oct * 7 - (semi < 0 && s ? 0 : 0); };
function harmony(txt, staffTag) {
  const c = parseChord(txt);
  if (!c) return `      <direction placement="above"><direction-type><words>${esc(txt)}</words></direction-type>${staffTag}</direction>\n`;
  const k = c.kind;
  const kind = /^(m|min|-)(?!aj)/.test(k) ? (/7/.test(k) ? 'minor-seventh' : 'minor') : /dim|°/.test(k) ? (/7/.test(k) ? 'diminished-seventh' : 'diminished') : /ø|m7b5/.test(k) ? 'half-diminished' : /aug|\+/.test(k) ? 'augmented' : /maj7|M7|Δ/.test(k) ? 'major-seventh' : /sus4|sus/.test(k) ? 'suspended-fourth' : /sus2/.test(k) ? 'suspended-second' : /9/.test(k) ? 'dominant-ninth' : /7/.test(k) ? 'dominant' : /6/.test(k) ? 'major-sixth' : 'major';
  return `      <harmony><root><root-step>${STEPS[c.root]}</root-step>${c.a ? `<root-alter>${c.a}</root-alter>` : ''}</root><kind text="${esc(k)}">${kind}</kind>${c.bass ? `<bass><bass-step>${STEPS[c.bass.root]}</bass-step>${c.bass.a ? `<bass-alter>${c.bass.a}</bass-alter>` : ''}</bass>` : ''}${staffTag}</harmony>\n`;
}

// ------------------------------------------------------------------ reading

const kids = (el, name) => (el ? [...el.children].filter((c) => c.localName === name) : []);
const kid = (el, name) => (el ? [...el.children].find((c) => c.localName === name) || null : null);
const txt = (el, name) => (kid(el, name)?.textContent ?? '').trim();
const KIND_TXT = { major: '', minor: 'm', augmented: 'aug', diminished: 'dim', dominant: '7', 'major-seventh': 'maj7', 'minor-seventh': 'm7', 'diminished-seventh': 'dim7', 'augmented-seventh': 'aug7', 'half-diminished': 'm7b5', 'major-minor': 'm(maj7)', 'major-sixth': '6', 'minor-sixth': 'm6', 'dominant-ninth': '9', 'major-ninth': 'maj9', 'minor-ninth': 'm9', 'dominant-11th': '11', 'dominant-13th': '13', 'suspended-second': 'sus2', 'suspended-fourth': 'sus4', power: '5' };

/**
 * Guess the instrument of a part from its name (English, Italian, German, French), then from its MIDI program. MIDI
 * channel 10 (drumCh) makes drums only of a part whose name says nothing: some files put a violin there.
 */
function guessIns(name, program, staves, unpitched, drumCh = false) {
  if (unpitched) return 'drums';
  const n = (name || '').toLowerCase();
  const byName = INSTRUMENTS.find((x) => n && (n.includes(x[1].toLowerCase()) || n.includes(x[2].toLowerCase())));
  if (byName) return byName[0];
  if (/klavier|clavier|flügel/.test(n)) return 'piano';
  if (/bratsche|alto viola/.test(n)) return 'viola';
  if (/sopran/.test(n)) return 'soprano'; if (/^alt|contralt|\balt\b/.test(n)) return 'alto'; if (/tenor|tenore/.test(n)) return 'tenor'; if (/bass|basso/.test(n)) return staves > 1 ? 'piano' : 'bass';
  if (/voice|voce|vocal|canto|melod|singstimme|stimme|gesang|voix|chant/.test(n)) return 'voice';
  if (drumCh) return 'drums';
  if (program !== null) { const byProg = INSTRUMENTS.find((x) => x[6] === program && x[0] !== 'drums'); if (byProg) return byProg[0]; }
  return staves > 1 ? 'piano' : 'voice';
}

export function fromMusicXML(text, fallbackTitle = '') {
  const doc = new DOMParser().parseFromString(text.replace(/<!DOCTYPE[^>]*>/i, ''), 'application/xml');
  const root = doc.documentElement;
  if (!root || root.localName === 'parsererror' || doc.querySelector('parsererror')) throw Object.assign(new Error('file_invalid'), { code: 'file_invalid' });
  if (root.localName === 'score-timewise') throw Object.assign(new Error('file_timewise'), { code: 'file_invalid' });
  if (root.localName !== 'score-partwise') throw Object.assign(new Error('file_invalid'), { code: 'file_invalid' });
  const title = txt(kid(root, 'work'), 'work-title') || txt(root, 'movement-title') || [...root.querySelectorAll('credit')].find((c) => txt(c, 'credit-type') === 'title')?.querySelector('credit-words')?.textContent?.trim() || fallbackTitle;
  const ident = kid(root, 'identification');
  const creator = (type) => kids(ident, 'creator').find((c) => c.getAttribute('type') === type)?.textContent?.trim() || '';
  const sub = [...root.querySelectorAll('credit')].find((c) => txt(c, 'credit-type') === 'subtitle')?.querySelector('credit-words')?.textContent?.trim() || (txt(root, 'movement-title') && txt(kid(root, 'work'), 'work-title') ? txt(root, 'movement-title') : '');
  const partInfo = new Map();
  for (const sp of kid(root, 'part-list')?.querySelectorAll('score-part') || []) {
    const prog = sp.querySelector('midi-instrument midi-program')?.textContent, ch = sp.querySelector('midi-instrument midi-channel')?.textContent;
    partInfo.set(sp.getAttribute('id'), { name: txt(sp, 'part-name').replace(/\s+/g, ' '), abbr: txt(sp, 'part-abbreviation'), program: prog ? +prog - 1 : null, drumCh: ch === '10' });
  }
  const parts = [], perPart = [];
  const lines = [];
  for (const pe of kids(root, 'part')) {
    const pinfo = partInfo.get(pe.getAttribute('id')) || { name: '', abbr: '', program: null };
    const r = readPart(pe, lines);
    const ins = guessIns(pinfo.name, pinfo.program, r.staves, r.unpitched, pinfo.drumCh);
    const p = { id: 'p' + (parts.length + 1) + uid().slice(1, 4), name: pinfo.name, abbr: pinfo.abbr, ins, staves: r.clefs.map((c) => ({ clef: c })), tr: r.tr, vol: .8 };
    parts.push(p);
    perPart.push(r);
  }
  if (!parts.length) throw Object.assign(new Error('file_invalid'), { code: 'file_invalid' });
  const settings = cleanSettings({ sub, composer: creator('composer'), lyricist: creator('lyricist') || creator('poet'), copy: txt(ident, 'rights'), parts });
  settings.parts.forEach((p, i) => { p.id = parts[i].id; });
  const n = Math.max(...perPart.map((r) => r.measures.length));
  const items = [];
  // the key of the score: of the first part that does not transpose (the written key of a transposing one, back to concert)
  for (let i = 0; i < n; i++) {
    const m = { id: uid(), t: 'm', s: {} };
    perPart.forEach((r, pi) => {
      const pm = r.measures[i];
      if (!pm) return;
      const p = settings.parts[pi];
      if (pi === 0 || !items.length) Object.assign(m, pm.attrs);
      if (pm.attrs.key !== undefined && m.key === undefined) m.key = pm.attrs.key;
      pm.staves.forEach((vs, si) => { m.s[p.id + '.' + si] = vs; });
      if (pm.clef) for (const [si, c] of Object.entries(pm.clef)) (m.clef = m.clef || {})[p.id + '.' + si] = c;
    });
    if (m.key !== undefined) { const p0 = perPart.findIndex((r) => !r.tr); if (p0 < 0 && perPart[0].tr) m.key = concertKey(m.key, perPart[0].tr); }
    items.push(m);
  }
  if (items[0] && !items[0].ts) items[0].ts = [4, 4];
  if (items[0] && items[0].key === undefined) items[0].key = 0;
  // the lines, now that the events have ids
  for (const l of lines) if (l.a && l.b && l.a !== l.b) items.push({ id: uid(), t: 'sp', k: l.k, a: l.a, b: l.b });
  // every measure made right (lengths of the voices; upbeats)
  const clean = cleanItems(items);
  const w = walk(clean, settings);
  const keys = staffKeys(settings);
  const fixed = clean.map((x) => {
    if (x.t !== 'm') return x;
    const wi = w.find((q) => q.m === x), s = {};
    for (const k of keys) {
      const vs = x.s[k] || [[restEvent(0)]], len = wi.len;
      s[k] = tidy(vs.map((v, j) => padVoice(v, len, j)), len, true); // the rests as the edition prints them (fixVoice: a lone one becomes a whole rest)
    }
    return { ...x, s };
  });
  return { title: title.slice(0, 160), settings, items: fixed };
}
const concertKey = (written, tr) => { let k = written - FIFTHS[(((-tr) % 12) + 12) % 12]; if (k > 7) k -= 12; if (k < -7) k += 12; return k; };
/** A voice as long as its measure: rests where it is short (hidden in voice 2), cut where it is long. */
function padVoice(v, len, j) {
  const out = [];
  let at = 0;
  for (const e of v || []) { const l = e.d ? ticksOf(e) : len; if (at + l > len + 1) break; out.push(e); at += l; }
  if (out.length === 1 && out[0].d === 0) return out;
  while (at < len) { let d = 1; for (; d <= 64; d *= 2) { const L = WHOLE / d; if (at % L === 0 && at + L <= len) break; } if (d > 64) break; out.push(restEvent(d, j ? { hid: 1 } : {})); at += WHOLE / d; }
  return out;
}

function readPart(pe, lines) {
  let div = 1, staves = 1, tr = 0, unpitched = false;
  const clefs = ['G'], measures = [];
  let curTs = [4, 4];
  const slurOpen = {}, wedgeOpen = {}, octOpen = {}, pedOpen = {}, trillOpen = {};
  let tupId = 0, lastEventByStaff = {};
  let voltaText = null, pendingBreak = null, pendingRepeat = null;
  const mElems = kids(pe, 'measure');
  mElems.forEach((me, mi) => {
    const attrs = {}, clefChange = {};
    const voiceMap = {}; // staff → {xml voice → 0 | 1}
    const streams = {}; // staff → [list of {at, e}, list]
    let pos = 0, maxPos = 0, lastStart = 0;
    const pendingDyn = {}, pendingCh = {}, pendingWords = {}, pendingLineStarts = {}, pendingLineStops = {};
    if (pendingBreak && measures.length) measures[measures.length - 1].attrs.brk = pendingBreak;
    pendingBreak = null;
    for (const el of me.children) {
      const name = el.localName;
      if (name === 'attributes') {
        const d = txt(el, 'divisions'); if (d) div = +d || 1;
        const k = kid(el, 'key'); if (k && txt(k, 'fifths') !== '') attrs.key = Math.max(-7, Math.min(7, +txt(k, 'fifths')));
        const ti = kid(el, 'time');
        if (ti && txt(ti, 'beats')) { const b = parseInt(txt(ti, 'beats'), 10) || 4, bt = +txt(ti, 'beat-type') || 4; curTs = [b, [1, 2, 4, 8, 16, 32].includes(bt) ? bt : 4]; attrs.ts = curTs; const sym = ti.getAttribute('symbol'); if (sym === 'common') attrs.tsym = 'c'; if (sym === 'cut') attrs.tsym = 'cut'; }
        const st = txt(el, 'staves'); if (st) { staves = Math.min(4, +st || 1); while (clefs.length < staves) clefs.push('F'); }
        for (const c of kids(el, 'clef')) {
          const num = (+c.getAttribute('number') || 1) - 1, sign = txt(c, 'sign'), line = +txt(c, 'line') || 0, oc = +txt(c, 'clef-octave-change') || 0;
          let code = 'G';
          if (sign === 'G') code = oc === -1 ? 'G8' : oc === 1 ? 'G8a' : 'G';
          else if (sign === 'F') code = oc === -1 ? 'F8' : 'F';
          else if (sign === 'C') code = line === 1 ? 'C1' : line === 4 ? 'C4' : 'C3';
          else if (sign === 'percussion') { code = 'perc'; unpitched = true; }
          else if (sign === 'TAB') code = 'G8';
          if (!CLEFS.includes(code)) code = 'G';
          if (mi === 0 && pos === 0) clefs[num] = code; else clefChange[num] = code;
        }
        const tp = kid(el, 'transpose'); if (tp) tr = (+txt(tp, 'chromatic') || 0) + 12 * (+txt(tp, 'octave-change') || 0);
      } else if (name === 'backup') { pos -= Math.round((+txt(el, 'duration') * 480) / div); if (pos < 0) pos = 0; }
      else if (name === 'forward') { pos += Math.round((+txt(el, 'duration') * 480) / div); maxPos = Math.max(maxPos, pos); }
      else if (name === 'print') { if (el.getAttribute('new-page') === 'yes' && mi > 0) measures[measures.length - 1] && (measures[measures.length - 1].attrs.brk = 'page'); else if (el.getAttribute('new-system') === 'yes' && mi > 0 && measures[measures.length - 1]) measures[measures.length - 1].attrs.brk = 'sys'; }
      else if (name === 'harmony') {
        const root = kid(el, 'root'), kind = kid(el, 'kind');
        if (root) {
          const st = (+txt(el, 'staff') || 1) - 1, al = +txt(root, 'root-alter') || 0;
          let s = txt(root, 'root-step') + (al > 0 ? '#' : al < 0 ? 'b' : '') + (kind?.getAttribute('text') ?? KIND_TXT[kind?.textContent?.trim()] ?? '');
          const bass = kid(el, 'bass');
          if (bass) { const ba = +txt(bass, 'bass-alter') || 0; s += '/' + txt(bass, 'bass-step') + (ba > 0 ? '#' : ba < 0 ? 'b' : ''); }
          pendingCh[st] = s;
        }
      } else if (name === 'direction') {
        const st = (+txt(el, 'staff') || 1) - 1;
        for (const dt of kids(el, 'direction-type')) {
          const dy = kid(dt, 'dynamics');
          if (dy && dy.firstElementChild) { const v = dy.firstElementChild.localName; if (['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'sf', 'sfz', 'fp', 'fz', 'rf', 'rfz'].includes(v)) pendingDyn[st] = v; }
          const w = kid(dt, 'words');
          if (w && w.textContent.trim()) {
            const t = w.textContent.trim();
            const nav = /^d\.?\s?c\.?\s*al\s*fine/i.test(t) ? 'dcfine' : /^d\.?\s?s\.?\s*al\s*coda/i.test(t) ? 'dscoda' : /^d\.?\s?s\.?\s*al\s*fine/i.test(t) ? 'dsfine' : /^d\.?\s?c\.?$/i.test(t) || /^da capo$/i.test(t) ? 'dc' : /^d\.?\s?s\.?$/i.test(t) || /^dal segno$/i.test(t) ? 'ds' : /^fine$/i.test(t) ? 'fine' : /^(to coda|al coda)/i.test(t) ? 'tocoda' : null;
            if (nav) attrs.nav = nav;
            else if (kid(el, 'sound')?.getAttribute('tempo') || el.querySelector('metronome')) attrs._tempoText = t;
            else if (pos === 0 && st === 0 && el.getAttribute('placement') !== 'below') attrs.text = attrs.text ? attrs.text + ' ' + t : t;
            else pendingWords[st] = t;
          }
          const mt = kid(dt, 'metronome');
          if (mt && txt(mt, 'per-minute')) { const bu = TYPE_D[txt(mt, 'beat-unit')] || 4; attrs.tempo = { bpm: Math.round(+txt(mt, 'per-minute')) || 100, bu, ...(kid(mt, 'beat-unit-dot') ? { dot: 1 } : {}) }; }
          const rh = kid(dt, 'rehearsal'); if (rh) attrs.mark = rh.textContent.trim().slice(0, 8);
          if (kid(dt, 'segno')) attrs.nav = 'segno';
          if (kid(dt, 'coda')) attrs.nav = attrs.nav === 'tocoda' ? 'tocoda' : 'coda';
          const wd = kid(dt, 'wedge');
          if (wd) { const n = wd.getAttribute('number') || '1', type = wd.getAttribute('type'); if (type === 'stop') (pendingLineStops[st] = pendingLineStops[st] || []).push(['w' + n, wedgeOpen]); else (pendingLineStarts[st] = pendingLineStarts[st] || []).push(['w' + n, wedgeOpen, type === 'crescendo' ? 'cresc' : 'dim']); }
          const os = kid(dt, 'octave-shift');
          if (os) { const n = os.getAttribute('number') || '1', type = os.getAttribute('type'); if (type === 'stop') (pendingLineStops[st] = pendingLineStops[st] || []).push(['o' + n, octOpen]); else (pendingLineStarts[st] = pendingLineStarts[st] || []).push(['o' + n, octOpen, type === 'down' ? '8va' : '8vb']); }
          const pd = kid(dt, 'pedal');
          if (pd) { const type = pd.getAttribute('type'); if (type === 'stop' || type === 'change') (pendingLineStops[st] = pendingLineStops[st] || []).push(['p', pedOpen]); if (type === 'start' || type === 'change') (pendingLineStarts[st] = pendingLineStarts[st] || []).push(['p', pedOpen, 'ped']); }
        }
        const snd = kid(el, 'sound');
        if (snd?.getAttribute('tempo') && !attrs.tempo) attrs.tempo = { bpm: Math.round(+snd.getAttribute('tempo')) || 100, bu: 4, hide: 1 };
        if (snd?.getAttribute('dacapo') === 'yes' && !attrs.nav) attrs.nav = 'dc';
        if (snd?.getAttribute('fine') && !attrs.nav) attrs.nav = 'fine';
      } else if (name === 'barline') {
        const loc = el.getAttribute('location') || 'right', rp = kid(el, 'repeat'), en = kid(el, 'ending'), style = txt(el, 'bar-style');
        if (rp?.getAttribute('direction') === 'forward') attrs.rs = 1;
        if (rp?.getAttribute('direction') === 'backward') attrs.re = Math.max(2, +rp.getAttribute('times') || 2);
        if (en) { const type = en.getAttribute('type'); if (type === 'start') voltaText = (en.textContent.trim() || (en.getAttribute('number') || '1').split(/[ ,]+/).map((x) => x + '.').join(' ')).slice(0, 12); if (type === 'start' || voltaText) attrs.volta = voltaText; if (type === 'stop' || type === 'discontinue') { attrs.volta = attrs.volta || voltaText; voltaText = null; } }
        if (loc === 'right' && !rp) { if (style === 'light-light') attrs.bl = 'double'; else if (style === 'light-heavy') attrs.bl = 'final'; else if (style === 'dashed') attrs.bl = 'dashed'; else if (style === 'none') attrs.bl = 'none'; }
      } else if (name === 'note') {
        if (kid(el, 'grace') || kid(el, 'cue')) continue;
        const chord = !!kid(el, 'chord'), st = Math.min(staves, +txt(el, 'staff') || 1) - 1, xv = txt(el, 'voice') || '1';
        const vm = (voiceMap[st] = voiceMap[st] || {});
        if (vm[xv] === undefined) vm[xv] = Object.keys(vm).length;
        let v = vm[xv];
        if (v > 1) {
          // a third or fourth voice on the staff (SavScores has two): its notes join an event of the first two that sounds
          // with them, as a chord, or they go to the second voice where it is free; only otherwise are they lost
          const dd = Math.round((+txt(el, 'duration') * 480) / div), at0 = chord ? lastStart : pos, p = kid(el, 'pitch');
          const sv = (streams[st] = streams[st] || [[], []]);
          if (p && !kid(el, 'rest')) {
            const host = [0, 1].map((i) => sv[i].find((x) => x.at === at0 && x.e.n && ticksOf(x.e) === dd)).find(Boolean);
            if (host) {
              const note = { s: (+txt(p, 'octave')) * 7 + STEPS.indexOf(txt(p, 'step')), a: Math.max(-2, Math.min(2, Math.round(+txt(p, 'alter') || 0))) };
              if (!note.a) delete note.a;
              if (kids(el, 'tie').some((t) => t.getAttribute('type') === 'start')) note.ti = 1;
              if (note.s >= 0 && !host.e.n.some((x) => x.s === note.s)) host.e.n.push(note);
            } else if (!sv[1].some((x) => x.at < at0 + dd && at0 < x.at + (x.e.d ? ticksOf(x.e) : WHOLE * 4))) v = 1;
          }
          if (v > 1) { if (!chord) { lastStart = pos; pos += dd; maxPos = Math.max(maxPos, pos); } continue; }
        }
        const dur = Math.round((+txt(el, 'duration') * 480) / div);
        const start = chord ? lastStart : pos;
        const typ = txt(el, 'type'), dots = kids(el, 'dot').length, tm = kid(el, 'time-modification');
        let d = TYPE_D[typ] || 0, dt = Math.min(2, dots);
        if (!d) { const fit = fitDuration(dur); d = fit.d; dt = fit.dt; }
        const rest = kid(el, 'rest');
        const s0 = (streams[st] = streams[st] || [[], []]);
        let ev;
        if (chord && s0[v].length) { ev = s0[v][s0[v].length - 1].e; }
        else {
          ev = { id: uid(), d: rest && rest.getAttribute('measure') === 'yes' ? 0 : d };
          if (dt && ev.d) ev.dt = dt;
          if (tm && ev.d) {
            const an = +txt(tm, 'actual-notes') || 3, nn = +txt(tm, 'normal-notes') || 2;
            const tup = kid(el, 'notations')?.querySelector('tuplet');
            const prevE = s0[v][s0[v].length - 1]?.e;
            if (tup?.getAttribute('type') === 'start' || !prevE?.tp || prevE.tp[0] !== an) tupId++;
            ev.tp = [an, nn, 't' + tupId];
          }
          s0[v].push({ at: start, e: ev });
          if (pendingDyn[st]) { ev.dyn = pendingDyn[st]; delete pendingDyn[st]; }
          if (pendingCh[st] !== undefined) { ev.ch = pendingCh[st]; delete pendingCh[st]; }
          if (pendingWords[st]) { ev.tx = pendingWords[st]; delete pendingWords[st]; }
          for (const [key, open, k] of pendingLineStarts[st] || []) open[st + key] = { k, a: ev.id };
          for (const [key, open] of pendingLineStops[st] || []) { const o = open[st + key]; if (o) { lines.push({ k: o.k, a: o.a, b: lastEventByStaff[st] || ev.id }); delete open[st + key]; } }
          delete pendingLineStarts[st]; delete pendingLineStops[st];
          lastEventByStaff[st] = ev.id;
        }
        if (rest) { if (!ev.n) { ev.r = 1; if (el.getAttribute('print-object') === 'no') ev.hid = 1; } } // a rest not printed: hidden here too
        else {
          const p = kid(el, 'pitch'), up = kid(el, 'unpitched');
          let note = null;
          if (p) note = { s: (+txt(p, 'octave')) * 7 + STEPS.indexOf(txt(p, 'step')), a: Math.max(-2, Math.min(2, Math.round(+txt(p, 'alter') || 0))) };
          else if (up) note = { s: (+txt(up, 'display-octave')) * 7 + STEPS.indexOf(txt(up, 'display-step')), a: 0 };
          if (note && note.s >= 0) {
            if (!note.a) delete note.a;
            if (kids(el, 'tie').some((t) => t.getAttribute('type') === 'start')) note.ti = 1;
            const nh = txt(el, 'notehead'); if (nh === 'x' || nh === 'cross') note.h = 'x'; else if (nh === 'diamond') note.h = 'd'; else if (nh === 'slash') note.h = 's'; else if (nh === 'triangle') note.h = 't';
            if (txt(el, 'accidental') && !chord && false) note.ac = 1;
            delete ev.r;
            (ev.n = ev.n || []).push(note);
          }
          const stem = txt(el, 'stem'); if (stem === 'up') ev.st = 'u'; else if (stem === 'down') ev.st = 'd';
        }
        // notations
        const nots = kid(el, 'notations');
        if (nots) {
          for (const sl of nots.querySelectorAll('slur')) { const n = sl.getAttribute('number') || '1', type = sl.getAttribute('type'); if (type === 'start') slurOpen[n] = ev.id; else if (type === 'stop' && slurOpen[n]) { lines.push({ k: 'slur', a: slurOpen[n], b: ev.id }); delete slurOpen[n]; } }
          const art = new Set(ev.art || []);
          for (const [k, xn] of Object.entries(ART_X)) if (nots.querySelector('articulations ' + xn)) art.add(k);
          if (nots.querySelector('articulations breath-mark')) art.add('breath');
          for (const [k, xn] of Object.entries(ORN_X)) if (nots.querySelector('ornaments ' + xn)) art.add(k);
          for (const [k, xn] of Object.entries(TECH_X)) if (nots.querySelector('technical ' + xn)) art.add(k);
          if (nots.querySelector('fermata')) art.add('ferm');
          if (nots.querySelector('arpeggiate')) art.add('arp');
          const wv = nots.querySelector('ornaments wavy-line');
          if (wv?.getAttribute('type') === 'start') { trillOpen[st] = ev.id; art.delete('trill'); }
          if (wv?.getAttribute('type') === 'stop' && trillOpen[st]) { lines.push({ k: 'trill', a: trillOpen[st], b: ev.id }); delete trillOpen[st]; }
          if (nots.querySelector('dynamics') && !ev.dyn) { const dn = nots.querySelector('dynamics').firstElementChild?.localName; if (dn) ev.dyn = dn; }
          if (art.size) ev.art = [...art];
        }
        for (const ly of kids(el, 'lyric')) {
          const num = Math.max(1, Math.min(6, parseInt(ly.getAttribute('number'), 10) || 1)) - 1, t = txt(ly, 'text');
          if (!t) continue;
          const syl = txt(ly, 'syllabic'), ext = !!kid(ly, 'extend');
          ev.lyr = ev.lyr || [];
          while (ev.lyr.length < num) ev.lyr.push('');
          ev.lyr[num] = t + (syl === 'begin' || syl === 'middle' ? '-' : ext ? '_' : '');
        }
        if (!chord) { lastStart = pos; pos += dur; maxPos = Math.max(maxPos, pos); }
      }
    }
    if (attrs._tempoText) { if (attrs.tempo) attrs.tempo.text = attrs._tempoText; else attrs.text = attrs._tempoText; delete attrs._tempoText; }
    if (attrs.tempo?.hide && attrs.tempo.text) delete attrs.tempo.hide;
    void pendingRepeat;
    // the voices of each staff, in order, with rests where they had holes
    const full = measureTicks(curTs);
    // a measure shorter than its time: the upbeat at the start; later, one marked implicit (the first ending, a pickup)
    if (maxPos > 0 && maxPos < full - 1 && (mi === 0 ? me.getAttribute('implicit') === 'yes' || maxPos < full : me.getAttribute('implicit') === 'yes')) attrs.pu = maxPos;
    const len = attrs.pu || full;
    const stavesOut = [];
    for (let st = 0; st < staves; st++) {
      const vs = (streams[st] || [[], []]).map((list, v) => {
        list.sort((a, b) => a.at - b.at);
        const out = [];
        let at = 0;
        for (const { at: a, e } of list) {
          if (e.d === 0) { if (!out.length) out.push(e); at = len; continue; }
          if (a > at) out.push(...gapRests(at, a, v));
          if (a < at) continue; // overlapping events in one voice: the later ones are dropped
          out.push(e);
          at = a + ticksOf(e);
        }
        if (at < len && out.length && !(out.length === 1 && out[0].d === 0)) out.push(...gapRests(at, len, v));
        return out;
      });
      stavesOut.push(vs[1].length ? vs : [vs[0]]);
    }
    measures.push({ attrs, staves: stavesOut, clef: Object.keys(clefChange).length ? clefChange : null });
  });
  return { measures, staves, clefs: clefs.slice(0, staves), tr, unpitched };
}
function gapRests(from, to, v) {
  const out = [];
  let p = from;
  while (p < to) { let d = 1; for (; d <= 64; d *= 2) { const L = WHOLE / d; if (p % L === 0 && p + L <= to) break; } if (d > 64) break; out.push(restEvent(d, v ? { hid: 1 } : {})); p += WHOLE / d; }
  return out;
}
function fitDuration(t) {
  for (const d of DURS) for (const dt of [0, 1, 2]) if (Math.round((WHOLE / d) * (2 - 1 / 2 ** dt)) === t) return { d, dt };
  return { d: 4, dt: 0 };
}
export { DRUMS, clone, emptyMeasure };
