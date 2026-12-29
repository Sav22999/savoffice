/**
 * The side of the editor: the panels of the rail on the right (as in SavDocuments and SavPresentations): the palettes
 * (what can be put on the selection), the properties of what is selected, the instruments, the page (paper, note names,
 * title and credits) and the sound; each panel applies a change as soon as it is made. And the windows: transposing,
 * a time signature or a tempo of one's own.
 */
import { K, btn, dialog, field, h, icon, iconBtn, installed, num, put, select, toast } from './ui.js';
import { t } from './i18n.js';
import { musicSvg, keySvg } from './musicons.js';
import { CLEFS, DURS, DYNS, FAMILIES, INSTRUMENT, INSTRUMENTS, KEY_NAMES, NOTE_LANGS, clone, emptyMeasure, keyName, makePart, midiOf, nameOf, spell, uid, drumAt, fixAll } from './model.js';

const pal = (name, label, run, o = {}) => {
  const b = h('button.pal' + (o.wide ? '.wide' : ''), { type: 'button', title: label, 'aria-label': label, html: o.html || (name ? musicSvg(name, o.size || 26) : '') }, o.text ? h('span', o.text) : null);
  b.addEventListener('click', () => { try { run(); } catch (e) { console.error(e); } });
  return b;
};
const grid = (...kids) => h('div.palg', kids);
const fold = (title, open, ...kids) => h('sav-details.pfold', { summary: title, open: open || null, appearance: 'plain' }, h('div.stack', kids));

// ------------------------------------------------------------------ palettes

export function buildPalette(ed) {
  const it = ed.it;
  const clefs = [['G', 'm-clefG', 'clef_G'], ['F', 'm-clefF', 'clef_F'], ['C3', 'm-clefC', 'clef_C3'], ['C4', 'm-clefC', 'clef_C4'], ['G8', 'm-clefG', 'clef_G8'], ['F8', 'm-clefF', 'clef_F8'], ['C1', 'm-clefC', 'clef_C1'], ['perc', 'm-clefP', 'clef_perc']];
  const times = [[[2, 4]], [[3, 4]], [[4, 4]], [[4, 4], 'c'], [[2, 2], 'cut'], [[5, 4]], [[6, 4]], [[2, 2]], [[3, 8]], [[6, 8]], [[9, 8]], [[12, 8]], [[5, 8]], [[7, 8]], [[3, 2]]];
  const timeOther = () => {
    const n = num(t('beats'), 4, () => {}, { min: 1, max: 32 }), d = select(t('beat_unit'), [1, 2, 4, 8, 16].map((x) => [String(x), String(x)]), '4');
    dialog({ title: t('time_other'), width: '22rem', body: h('div.grid2', n, d), actions: [{ label: t('cancel') }, { label: t('apply'), primary: true, run: () => ed.setTime([Math.max(1, Math.min(32, Math.round(+n.value || 4))), +d.value]) }] });
  };
  const tempos = [['Largo', 50], ['Adagio', 70], ['Andante', 92], ['Moderato', 112], ['Allegretto', 120], ['Allegro', 138], ['Vivace', 160], ['Presto', 180]];
  const tempoOther = () => {
    const m = ed.measures()[ed.selMeasure() ?? 0], tp = m?.tempo || { bpm: 100, bu: 4 };
    const bpm = num(t('bpm'), tp.bpm, () => {}, { min: 10, max: 400 }), unit = select(t('beat_unit'), [['4', t('dur_4')], ['2', t('dur_2')], ['8', t('dur_8')], ['4.', t('dur_4') + ' ' + t('dot').toLowerCase()], ['2.', t('dur_2') + ' ' + t('dot').toLowerCase()]], tp.bu + (tp.dot ? '.' : '')), words = h('sav-input', { label: t('tempo_words'), value: tp.text || '', maxlength: 60 });
    dialog({ title: t('tempo'), width: '24rem', body: h('div.form', words, h('div.grid2', bpm, unit)), actions: [{ label: t('cancel') }, { label: t('apply'), primary: true, run: () => { const u = unit.value; ed.measureProps({ tempo: { bpm: Math.max(10, Math.min(400, Math.round(+bpm.value || 100))), bu: parseInt(u, 10), ...(u.endsWith('.') ? { dot: 1 } : {}), ...(words.value.trim() ? { text: words.value.trim() } : {}) } }); } }] });
  };
  const words = (key, kind) => pal('', t(key), () => ed.startText(kind), { text: t(key), wide: true });
  return h('div.pals',
    h('p.muted.small.phint', t('pal_hint')),
    fold(t('p_clefs'), true, grid(clefs.map(([c, ic, k]) => pal(ic, t(k), () => ed.setClef(c), { html: c.endsWith('8') ? `<span class="clef8">${musicSvg(ic, 26)}<b>8</b></span>` : undefined })))),
    fold(t('p_keys'), true, h('div.palg.keys', [0, 1, 2, 3, 4, 5, 6, 7, -1, -2, -3, -4, -5, -6, -7].map((f) => pal('', keyName(f, it), () => ed.setKey(f), { html: keySvg(f, 40) + `<small>${KEY_NAMES[f][0]}</small>` })))),
    fold(t('p_times'), true, grid(times.map(([ts, sym]) => pal(sym === 'c' ? 'm-c44' : sym === 'cut' ? 'm-c22' : `m-t${ts[0]}-${ts[1]}`, sym === 'c' ? t('common_time') : sym === 'cut' ? t('cut_time') : ts.join('/'), () => ed.setTime(ts, sym))), pal('', t('time_other'), timeOther, { text: '…' }))),
    fold(t('p_acc'), true, grid(pal('m-dflat', t('dflat'), () => ed.setAcc(-2)), pal('m-flat', t('flat'), () => ed.setAcc(-1)), pal('m-natural', t('natural'), () => ed.setAcc(0)), pal('m-sharp', t('sharp'), () => ed.setAcc(1)), pal('m-dsharp', t('dsharp'), () => ed.setAcc(2)))),
    fold(t('p_arts'), true, grid([['stac', 'm-stac'], ['stacc', 'm-stacc'], ['ten', 'm-ten'], ['port', 'm-port'], ['acc', 'm-acc'], ['marc', 'm-marc'], ['ferm', 'm-ferm'], ['breath', 'm-breath']].map(([a, ic]) => pal(ic, t('art_' + a), () => ed.toggleArt(a))))),
    fold(t('p_orn'), false, grid([['trill', 'm-trill'], ['mord', 'm-mord'], ['prall', 'm-prall'], ['turn', 'm-turn'], ['arp', 'm-arp'], ['up', 'm-up'], ['down', 'm-down'], ['open', 'm-open'], ['stop', 'm-stop']].map(([a, ic]) => pal(ic, t('art_' + a), () => ed.toggleArt(a))))),
    fold(t('p_dyn'), true, grid(DYNS.map((d) => pal('m-d-' + d, d, () => ed.setDyn(d))), pal('m-cresc', t('cresc'), () => ed.addLine('cresc')), pal('m-dim', t('dim'), () => ed.addLine('dim')))),
    fold(t('p_lines'), false, grid(pal('m-slur', t('slur'), () => ed.addLine('slur')), pal('m-cresc', t('cresc'), () => ed.addLine('cresc')), pal('m-dim', t('dim'), () => ed.addLine('dim')), pal('', t('line_8va'), () => ed.addLine('8va'), { text: '8va' }), pal('', t('line_8vb'), () => ed.addLine('8vb'), { text: '8vb' }), pal('m-ped', t('line_ped'), () => ed.addLine('ped')), pal('m-trill', t('line_trill'), () => ed.addLine('trill')), pal('x', t('lines_remove'), () => ed.removeLinesOf(), { html: `<sav-icon name="x"></sav-icon>` }))),
    fold(t('p_bars'), false, grid(
      pal('', t('bar_single'), () => ed.measureProps({ bl: undefined }), { html: barSvg('single') }), pal('', t('bar_double'), () => ed.measureProps({ bl: 'double' }), { html: barSvg('double') }), pal('', t('bar_final'), () => ed.measureProps({ bl: 'final' }), { html: barSvg('final') }), pal('', t('bar_dashed'), () => ed.measureProps({ bl: 'dashed' }), { html: barSvg('dashed') }),
      pal('', t('repeat_start'), () => ed.measureProps({ rs: ed.measures()[ed.selMeasure() ?? 0]?.rs ? undefined : 1 }), { html: barSvg('rs') }), pal('', t('repeat_end'), () => ed.measureProps({ re: ed.measures()[ed.selMeasure() ?? 0]?.re ? undefined : 2 }), { html: barSvg('re') }),
      pal('', t('volta_1'), () => ed.measureProps({ volta: '1.' }), { text: '1.' }), pal('', t('volta_2'), () => ed.measureProps({ volta: '2.' }), { text: '2.' }), pal('', t('volta_none'), () => ed.measureProps({ volta: undefined }), { html: '<sav-icon name="x"></sav-icon>' }))),
    fold(t('p_tempo'), false, h('div.palg.wide', tempos.map(([w, b]) => pal('', `${w} (♩ = ${b})`, () => ed.measureProps({ tempo: { bpm: b, bu: 4, text: w } }), { text: w, wide: true })), pal('', t('tempo_other'), tempoOther, { text: t('tempo_other'), wide: true }))),
    fold(t('p_text'), true, h('div.palg.wide', words('lyrics', 'lyr'), words('chord', 'ch'), words('staff_text', 'tx'), pal('', t('rehearsal'), () => ed.measureProps({ mark: ed.nextMark() }), { text: t('rehearsal'), wide: true }), pal('', t('measure_text'), () => measureText(ed), { text: t('measure_text'), wide: true }))),
    fold(t('p_nav'), false, grid(pal('m-segno', 'Segno', () => ed.measureProps({ nav: 'segno' })), pal('m-coda', 'Coda', () => ed.measureProps({ nav: 'coda' })), pal('', t('nav_none'), () => ed.measureProps({ nav: undefined }), { html: '<sav-icon name="x"></sav-icon>' })),
      h('div.palg.jumps', [['tocoda', 'To Coda'], ['dc', 'D.C.'], ['dcfine', 'D.C. al Fine'], ['ds', 'D.S.'], ['dsfine', 'D.S. al Fine'], ['dscoda', 'D.S. al Coda'], ['fine', 'Fine']].map(([k, l]) => pal('', l, () => ed.measureProps({ nav: k }), { text: l, wide: true })))),
    fold(t('p_heads'), false, grid(pal('m-hn', t('head_n'), () => ed.setHead('')), pal('m-hx', t('head_x'), () => ed.setHead('x')), pal('m-hd', t('head_d'), () => ed.setHead('d')), pal('m-hs', t('head_s'), () => ed.setHead('s')), pal('m-ht', t('head_t'), () => ed.setHead('t')))),
    fold(t('p_beams'), false, h('div.palg.wide', pal('', t('beam_auto'), () => ed.setBeam(''), { text: t('beam_auto'), wide: true }), pal('', t('beam_b'), () => ed.setBeam('b'), { text: t('beam_b'), wide: true }), pal('', t('beam_j'), () => ed.setBeam('j'), { text: t('beam_j'), wide: true }), pal('', t('stem_u'), () => ed.setStem('u'), { text: t('stem_u'), wide: true }), pal('', t('stem_d'), () => ed.setStem('d'), { text: t('stem_d'), wide: true }), pal('', t('stem_auto'), () => ed.setStem(''), { text: t('stem_auto'), wide: true }))),
    fold(t('p_layout'), false, h('div.palg.wide', pal('', t('brk_sys'), () => ed.measureProps({ brk: ed.measures()[ed.selMeasure() ?? 0]?.brk === 'sys' ? undefined : 'sys' }), { text: t('brk_sys'), wide: true }), pal('', t('brk_page'), () => ed.measureProps({ brk: ed.measures()[ed.selMeasure() ?? 0]?.brk === 'page' ? undefined : 'page' }), { text: t('brk_page'), wide: true }), pal('', t('insert_measure'), () => ed.insertMeasures(1), { text: t('insert_measure'), wide: true }), pal('', t('append_measures'), () => ed.appendMeasures(1), { text: t('append_measures'), wide: true }), pal('', t('append_4'), () => ed.appendMeasures(4), { text: t('append_4'), wide: true }), pal('', t('delete_measures'), () => ed.deleteMeasures(), { text: t('delete_measures'), wide: true }))),
  );
}
function barSvg(k) {
  const L = (x, w = .9) => `<rect x="${x}" y="4" width="${w}" height="16"/>`, dots = (x) => `<circle cx="${x}" cy="10" r="1.3"/><circle cx="${x}" cy="14" r="1.3"/>`;
  const body = { single: L(11.5), double: L(9.5) + L(13.5), final: L(9) + L(12, 3.2), dashed: '<path d="M12 4v16" stroke="currentColor" stroke-width="1" stroke-dasharray="2.4 1.8"/>', rs: L(7, 3.2) + L(12) + dots(16), re: dots(8) + L(11.5) + L(14.5, 3.2) }[k];
  return `<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M2 6h20M2 10h20M2 14h20M2 18h20" stroke="currentColor" stroke-width=".5" opacity=".45"/>${body}</svg>`;
}
function measureText(ed) {
  const m = ed.measures()[ed.selMeasure() ?? 0];
  if (!m) return toast(t('select_first'), 'neutral');
  const i = h('sav-input', { label: t('measure_text'), value: m.text || '', maxlength: 120, autofocus: true });
  dialog({ title: t('measure_text'), width: '26rem', body: i, actions: [{ label: t('cancel') }, { label: t('apply'), primary: true, run: () => ed.measureProps({ text: i.value.trim() || undefined }) }] });
}

// ------------------------------------------------------------------ properties of the selection

export function buildProps(ed) {
  const it = ed.it, sel = ed.sel, out = [];
  const lang = ed.noteLang();
  const x = ed.selEv();
  if (x) {
    const e = x.e;
    out.push(h('h3.ph', e.r ? t('rest') : e.n.length > 1 ? t('chord_notes') : t('note')));
    // the duration
    out.push(h('div.durs', [1, 2, 4, 8, 16, 32].map((d) => { const b = pal('m-n' + d, t('dur_' + d), () => ed.setDuration(d, 0)); if (e.d === d) b.classList.add('on'); return b; }),
      (() => { const b = pal('m-dot', t('dot'), () => ed.toggleDot(1)); if (e.dt === 1) b.classList.add('on'); return b; })(), (() => { const b = pal('m-ddot', t('ddot'), () => ed.toggleDot(2)); if (e.dt === 2) b.classList.add('on'); return b; })()));
    if (e.tp) out.push(h('p.muted.small', t('in_tuplet', { n: e.tp[0], m: e.tp[1] })));
    if (!e.r) {
      out.push(h('div.notes', [...e.n].reverse().map((n) => {
        const i = e.n.indexOf(n), drums = ed.partOf(x.sk)?.ins === 'drums';
        const acc = select(null, [['-2', '𝄫'], ['-1', '♭'], ['0', '♮'], ['1', '♯'], ['2', '𝄪']], String(n.a || 0), (v) => ed.mapNotes((q, ev) => (ev.n.indexOf(q) === i ? { ...q, a: +v || undefined } : q), false), { 'aria-label': t('accidental'), class: 'accsel' });
        const tie = h('sav-switch', { size: 'sm', checked: !!n.ti || null }, t('tie'));
        tie.addEventListener('change', () => ed.mapNotes((q, ev) => (ev.n.indexOf(q) === i ? { ...q, ti: tie.checked ? 1 : undefined } : q), false));
        const row = h('div.nrow' + (sel.ni === i ? '.on' : ''), h('button.nname', { type: 'button', onclick: () => ed.select({ k: 'ev', id: e.id, ni: i }, true) }, drums ? (drumAt(n.s)?.[ed.it ? 4 : 3] || t('drum') + ' ' + n.s) : nameOf(n, lang)), drums ? null : acc, tie,
          btn('', { icon: 'x', size: 'sm', appearance: 'ghost', title: t('remove'), onclick: () => ed.mapNotes((q, ev) => (ev.n.indexOf(q) === i ? null : q), false) }));
        return row;
      })));
      // without a keyboard the arrows are buttons
      const step = (how, label) => h('span.pstep', h('span.small', label), [true, false].map((up) => iconBtn(up ? 'arrow-up' : 'arrow-down', label + ' ' + t(up ? 'up' : 'down'), () => ed.transposeSel(how, up))));
      out.push(installed ? h('div.prow.psteps', step('semi', t('semitone')), step('oct', t('octave'))) : h('p.muted.small', t('props_pitch')));
    }
    // words on the note
    const verses = Math.min(6, (e.lyr?.length || 0) + 1);
    if (!e.r) out.push(h('div.stack', Array.from({ length: verses }, (_, k) => field(t('verse') + ' ' + (k + 1), (e.lyr?.[k] || ''), (v) => ed.mapEvents((ev, w) => (w.e.id === e.id ? { ...ev, lyr: setVerse(ev.lyr, k, v) } : null), true), { placeholder: t('lyric_ph') }))));
    out.push(field(t('chord'), e.ch || '', (v) => ed.mapEvents((ev, w) => (w.e.id === e.id ? { ...ev, ch: v.trim() || undefined } : null), true), { placeholder: 'C, Am7, F/A, B♭maj7…' }));
    out.push(field(t('staff_text'), e.tx || '', (v) => ed.mapEvents((ev, w) => (w.e.id === e.id ? { ...ev, tx: v.trim() || undefined } : null), true)));
    out.push(select(t('dynamic'), [['', t('none')], ...DYNS.map((d) => [d, d])], e.dyn || '', (v) => ed.mapEvents((ev, w) => (w.e.id === e.id ? { ...ev, dyn: v || undefined } : null), true)));
    if (!e.r) out.push(h('div.grid2', select(t('stem'), [['', t('auto')], ['u', t('up')], ['d', t('down')]], e.st || '', (v) => ed.setStem(v)), select(t('beam'), [['', t('auto')], ['b', t('beam_b_s')], ['j', t('beam_j_s')]], e.bm || '', (v) => ed.setBeam(v))));
    if (e.r && x.v > 0) { const sw = h('sav-switch', { size: 'sm', checked: !!e.hid || null }, t('hidden_rest')); sw.addEventListener('change', () => ed.mapEvents((ev, w) => (w.e.id === e.id ? { ...ev, hid: sw.checked ? 1 : undefined } : null), true)); out.push(sw); }
    if (e.art?.length) out.push(h('div.chips', e.art.map((a) => h('sav-tag', { size: 'sm', removable: true, 'onsav-remove': () => ed.toggleArt(a) }, t('art_' + a)))));
  }
  const mi = ed.selMeasure();
  if (mi !== null && mi !== undefined && ed.measures()[mi]) out.push(measureProps(ed, mi), h('div.stack.addn', h('span.muted.small', t('add_measures')), h('div.prow.wrap', btn(t('m_before'), { size: 'sm', icon: 'm-before', title: t('m_before_t') + ' (' + K('Shift+M') + ')', onclick: () => ed.addMeasure(false) }), btn(t('m_after'), { size: 'sm', icon: 'm-after', title: t('m_after_t') + ' (' + K('M') + ')', onclick: () => ed.addMeasure(true) }))));
  if (!out.length) out.push(h('sav-empty-state', { icon: 'mouse-pointer-click', heading: t('nothing_sel'), text: t('nothing_sel_t') }));
  out.push(h('div.pfoot', h('h3.ph', t('score')), h('div.prow.wrap', btn(t('instruments'), { size: 'sm', icon: 'users', onclick: () => ed.openPanel('instruments') }), btn(t('page_tab'), { size: 'sm', icon: 'panel-top', onclick: () => ed.openPanel('page') }), btn(t('transpose'), { size: 'sm', icon: 'arrow-up-down', onclick: () => transposeDialog(ed) }))));
  return out;
}
const setVerse = (lyr, k, v) => { const l = [...(lyr || [])]; while (l.length <= k) l.push(''); l[k] = v.trim(); while (l.length && !l[l.length - 1]) l.pop(); return l.length ? l : undefined; };

function measureProps(ed, mi) {
  const it = ed.it, m = ed.measures()[mi], w = ed.info[mi];
  const sec = h('div.stack.mprops', h('h3.ph', `${t('measure')} ${w.num || t('upbeat')}`));
  // the time signature goes on the measure as soon as one of its two numbers changes
  const applyTs = () => { const ts = [Math.max(1, Math.min(32, Math.round(+tsN.value || 4))), +tsD.value || 4]; if (ts[0] !== w.ts[0] || ts[1] !== w.ts[1]) ed.setTime(ts); };
  const tsN = num(t('beats'), w.ts[0], () => applyTs(), { min: 1, max: 32 }), tsD = select(t('beat_unit'), [1, 2, 4, 8, 16].map((x) => [String(x), String(x)]), String(w.ts[1]), () => applyTs());
  sec.append(h('div.grid2', tsN, tsD));
  sec.append(select(t('key'), [0, 1, 2, 3, 4, 5, 6, 7, -1, -2, -3, -4, -5, -6, -7].map((f) => [String(f), keyName(f, it)]), String(w.key), (v) => ed.setKey(+v)));
  const sk = ed.selStaff();
  sec.append(select(t('clef') + (ed.keys().length > 1 ? ' · ' + (ed.partOf(sk)?.name || '') : ''), CLEFS.map((c) => [c, t('clef_' + c)]), w.clefs[sk], (v) => ed.setClef(v)));
  sec.append(select(t('barline'), [['', t('bar_single')], ['double', t('bar_double')], ['final', t('bar_final')], ['dashed', t('bar_dashed')], ['none', t('bar_none')]], m.bl || '', (v) => ed.measureProps({ bl: v || undefined })));
  const rs = h('sav-switch', { size: 'sm', checked: !!m.rs || null }, t('repeat_start'));
  rs.addEventListener('change', () => ed.measureProps({ rs: rs.checked ? 1 : undefined }));
  sec.append(h('div.grid2', rs, num(t('repeat_times'), m.re || '', (v) => ed.measureProps({ re: v >= 2 ? Math.round(v) : undefined }), { min: 0, max: 10, empty: true, placeholder: '—' })));
  sec.append(field(t('volta'), m.volta || '', (v) => ed.measureProps({ volta: v.trim() || undefined }), { placeholder: '1., 2.…' }));
  const tp = m.tempo;
  sec.append(h('div.grid2', num(t('bpm'), tp?.bpm || '', (v) => ed.measureProps({ tempo: v ? { ...(tp || { bu: 4 }), bpm: Math.round(v) } : undefined }), { min: 0, max: 400, empty: true, placeholder: '—' }), field(t('tempo_words'), tp?.text || '', (v) => ed.measureProps({ tempo: tp || v.trim() ? { ...(tp || { bpm: 100, bu: 4 }), text: v.trim() || undefined } : undefined }))));
  sec.append(h('div.grid2', field(t('rehearsal'), m.mark || '', (v) => ed.measureProps({ mark: v.trim() || undefined }), { maxlength: 8 }), select(t('nav'), [['', t('none')], ['segno', 'Segno'], ['coda', 'Coda'], ['tocoda', 'To Coda'], ['dc', 'D.C.'], ['dcfine', 'D.C. al Fine'], ['ds', 'D.S.'], ['dsfine', 'D.S. al Fine'], ['dscoda', 'D.S. al Coda'], ['fine', 'Fine']], m.nav || '', (v) => ed.measureProps({ nav: v || undefined }))));
  sec.append(select(t('brk'), [['', t('none')], ['sys', t('brk_sys')], ['page', t('brk_page')]], m.brk || '', (v) => ed.measureProps({ brk: v || undefined })));
  if (mi === 0) {
    const beat = 1920 / w.ts[1];
    sec.append(num(t('upbeat_beats'), m.pu ? Math.round((m.pu / beat) * 100) / 100 : '', (v) => { const pu = v > 0 ? Math.round(v * beat) : 0; const list = ed.measures().slice(); list[0] = { ...list[0], pu: pu && pu < (1920 / w.ts[1]) * w.ts[0] ? pu : undefined }; if (!list[0].pu) delete list[0].pu; ed.applyMeasures(fixLater(ed, list)); }, { min: 0, max: w.ts[0] - .25, step: .5, empty: true, placeholder: t('none') }));
  }
  return sec;
}
// (the measures made right for an upbeat: fixAll of model.js, through the editor)
const fixLater = (ed, list) => fixAll(list, ed.settings);

// ------------------------------------------------------------------ windows of the score

// ------------------------------------------------------------------ panels of the rail

const sec = (title, ...kids) => h('section.psec', title ? h('h3.psh', title) : null, kids);
/** An input of a panel: its keys stay in it (not the shortcuts of the editor); onchange when it is left. */
/** The description of the piece: a few paragraphs, never printed on the pages; the Catalogue shows it. */
const descInput = (value, onchange) => {
  const i = h('sav-textarea', { label: t('desc_l'), value: value || '', maxlength: 4000, rows: 5, size: 'sm', resize: 'auto', help: t('desc_t') });
  i.addEventListener('keydown', (e) => e.stopPropagation());
  i.addEventListener('change', () => onchange(i.value.trim()));
  return i;
};
const panelInput = (label, value, max, onchange) => {
  const i = h('sav-input', { label, value: value || '', maxlength: max, size: 'sm' });
  i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); });
  i.addEventListener('change', () => onchange(i.value.trim()));
  return i;
};

/** Page: paper, size of the staff, the names of the notes, title and credits. */
export function pagePanel(ed, title, setTitle) {
  const s = ed.settings;
  const page = (x) => { const pg = { ...ed.settings.page, ...x }; if (!pg.land) delete pg.land; ed.setSettings({ page: pg }); };
  const size = select(t('paper'), [['a4', 'A4 (210 × 297 mm)'], ['letter', 'Letter (8.5 × 11 in)']], s.page.size, (v) => page({ size: v }));
  const sp = select(t('staff_size'), [1.4, 1.5, 1.6, 1.75, 1.9, 2, 2.2, 2.5].map((x) => [String(x), t('staff_size_v', { mm: (x * 4).toFixed(1) })]), String(s.page.sp), (v) => page({ sp: +v }));
  const land = h('sav-switch', { size: 'sm', checked: !!s.page.land || null }, t('landscape'));
  land.addEventListener('change', () => page({ land: land.checked ? 1 : 0 }));
  const show = h('sav-switch', { size: 'sm', checked: !!s.nshow || null }, t('note_names_show'));
  show.addEventListener('change', () => ed.setSettings({ nshow: show.checked ? 1 : undefined, nl: ed.settings.nl || (ed.it ? 'it' : 'en') }));
  const nl = select(t('nl_lang'), NOTE_LANGS.map(([k, l]) => [k, l]), s.nl || (ed.it ? 'it' : 'en'), (v) => ed.setSettings({ nl: v }));
  return h('div.pstack',
    sec(t('sec_paper'), size, sp, land),
    sec(t('note_names'), show, nl, h('p.muted.small', t('note_names_page_t'))),
    sec(t('score_info'), panelInput(t('title_l'), title, 160, (v) => v && setTitle(v)), panelInput(t('subtitle'), s.sub, 160, (v) => ed.setSettings({ sub: v })),
      panelInput(t('composer'), s.composer, 120, (v) => ed.setSettings({ composer: v })), panelInput(t('lyricist'), s.lyricist, 120, (v) => ed.setSettings({ lyricist: v })),
      panelInput(t('copyright'), s.copy, 200, (v) => ed.setSettings({ copy: v })), descInput(s.desc, (v) => ed.setSettings({ desc: v || undefined }))));
}

/** Instruments: the parts of the score, top to bottom; each change goes into the score at once. */
export function instrumentsPanel(ed, redraw) {
  const it = ed.it, parts = clone(ed.settings.parts);
  const commit = (again) => { if (!parts.length) return; ed.setSettings({ parts: clone(parts) }); if (again) redraw(); };
  const insOptions = INSTRUMENTS.map((x) => [x[0], x[it ? 2 : 1]]);
  const famOptions = FAMILIES.flatMap((f) => [[`~${f}`, '— ' + t('fam_' + f) + ' —', 'font-weight:600'], ...INSTRUMENTS.filter((x) => x[9] === f).map((x) => [x[0], x[it ? 2 : 1]])]).filter((o) => !o[0].startsWith('~'));
  const cards = parts.map((p, i) => {
    const name = panelInput(t('name'), p.name, 60, (v) => { p.name = v; commit(true); }), abbr = panelInput(t('abbr'), p.abbr, 20, (v) => { p.abbr = v; commit(); });
    const ins = select(t('instrument'), insOptions, p.ins, (v) => { const x = INSTRUMENT[v]; if (p.name === INSTRUMENT[p.ins]?.[it ? 2 : 1] || !p.name) p.name = x[it ? 2 : 1]; if (p.abbr === INSTRUMENT[p.ins]?.[it ? 4 : 3] || !p.abbr) p.abbr = x[it ? 4 : 3]; p.ins = v; p.tr = x[7]; if (p.staves.length !== x[5].length || v === 'drums') p.staves = x[5].map((c) => ({ clef: c })); commit(true); });
    const staves = num(t('staves'), p.staves.length, (v) => { const n = Math.max(1, Math.min(4, Math.round(v))); while (p.staves.length < n) p.staves.push({ clef: p.staves.length ? 'F' : 'G' }); p.staves.length = n; commit(true); }, { min: 1, max: 4 });
    const clefs = p.staves.map((st, k) => select(p.staves.length > 1 ? t('clef') + ' ' + (k + 1) : t('clef'), CLEFS.map((c) => [c, t('clef_' + c)]), st.clef, (v) => { st.clef = v; commit(); }));
    const tr = num(t('transposition'), p.tr, (v) => { p.tr = Math.round(v); commit(); }, { min: -36, max: 36 });
    const move = (d) => { const j = i + d; if (j < 0 || j >= parts.length) return; [parts[i], parts[j]] = [parts[j], parts[i]]; commit(true); };
    // turned off for now: out of the page, the playback and the prints, with its notes kept; the last one on stays on
    const lastOn = !p.off && parts.filter((x) => !x.off).length < 2;
    const toggle = () => { if (p.off) delete p.off; else p.off = 1; commit(true); };
    return h('sav-card.icard' + (p.off ? '.off' : ''), { appearance: 'outlined' }, h('div.ihead', h('b', `${i + 1}. ${p.name || INSTRUMENT[p.ins]?.[it ? 2 : 1]}`), p.off ? h('sav-badge', { appearance: 'soft', variant: 'neutral', size: 'sm' }, t('part_off')) : null, h('span.spacer'),
      btn('', { icon: p.off ? 'eye-off' : 'eye', size: 'sm', appearance: 'ghost', title: t(p.off ? 'turn_on' : lastOn ? 'part_last_on' : 'turn_off'), disabled: lastOn || null, onclick: toggle }),
      btn('', { icon: 'arrow-up', size: 'sm', appearance: 'ghost', title: t('move_up'), disabled: i === 0 || null, onclick: () => move(-1) }), btn('', { icon: 'arrow-down', size: 'sm', appearance: 'ghost', title: t('move_down'), disabled: i === parts.length - 1 || null, onclick: () => move(1) }),
      btn('', { icon: 'trash-2', size: 'sm', appearance: 'ghost', variant: 'danger', title: t('remove'), disabled: parts.length < 2 || null, onclick: () => { parts.splice(i, 1); commit(true); } })),
    ...(p.off ? [h('p.muted.small', t('part_off_t')), btn(t('turn_on'), { size: 'sm', icon: 'eye', onclick: toggle })] : [name, abbr, ins, h('div.grid2', staves, tr), ...clefs]));
  });
  const addSel = select(t('add_instrument'), famOptions, 'violin');
  const add = btn(t('add'), { icon: 'plus', size: 'sm', onclick: () => { parts.push(makePart(addSel.value, it, parts.length)); commit(true); } });
  return h('div.pstack', sec('', h('div.prow.end', addSel, add)), h('div.ilist.inpanel', cards), h('p.muted.small.ptip', t('transposition_t')));
}

/** Sound: speed, metronome, chords, the sound while writing, and the volume of each instrument. */
export function soundPanel(ed) {
  const P = ed.prefs, s = ed.settings;
  const tempo = h('sav-range', { label: t('tempo_scale'), value: P.tempoScale || 100, min: 25, max: 200, step: 5, unit: '%', 'show-value': true });
  tempo.addEventListener('change', () => { ed.setPref({ tempoScale: +tempo.value }); ed.hearSpeed(); });
  const sw = (key, label, on) => { const x = h('sav-switch', { size: 'sm', checked: on || null }, label); x.addEventListener('change', () => ed.setPref({ [key]: x.checked })); return x; };
  const timbre = select(t('timbre'), [['', t('timbre_acoustic')], ['digital', t('timbre_digital')]], P.timbre || '', (v) => ed.setTimbre(v || ''));
  const rows = s.parts.map((p, i) => {
    if (p.off) return null;
    const r = h('sav-range', { label: p.name || INSTRUMENT[p.ins]?.[ed.it ? 2 : 1], value: Math.round((p.vol ?? .8) * 100), min: 0, max: 100, step: 5, 'show-value': true, unit: '%' });
    const mute = h('sav-switch', { size: 'sm', checked: !p.mute || null, 'aria-label': t('audible') });
    const save = () => { const parts = clone(ed.settings.parts); parts[i] = { ...parts[i], vol: +r.value / 100, mute: mute.checked ? undefined : 1 }; if (!parts[i].mute) delete parts[i].mute; ed.setSettings({ parts }); };
    r.addEventListener('input', () => ed.tryVolume(p.id, +r.value / 100)); r.addEventListener('change', save); mute.addEventListener('change', save);
    return h('div.mixrow', r, mute);
  });
  return h('div.pstack', sec(t('sec_play'), tempo, timbre, sw('metronome', t('metronome'), !!P.metronome), sw('playChords', t('play_chords'), !!P.playChords), sw('sound', t('sound_input'), P.sound !== false)), sec(t('instruments'), rows));
}

const INTERVALS = [[0, 0, 'iv_p1'], [1, 1, 'iv_m2'], [2, 1, 'iv_M2'], [3, 2, 'iv_m3'], [4, 2, 'iv_M3'], [5, 3, 'iv_p4'], [6, 3, 'iv_a4'], [7, 4, 'iv_p5'], [8, 5, 'iv_m6'], [9, 5, 'iv_M6'], [10, 6, 'iv_m7'], [11, 6, 'iv_M7'], [12, 7, 'iv_p8']];
const FIFTHS = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5];
export function transposeDialog(ed) {
  const iv = select(t('interval'), INTERVALS.map(([s, , k], i) => [String(i), t(k)]), '2'), dir = select(t('direction'), [['1', t('up')], ['-1', t('down')]], '1');
  const scope = select(t('scope'), [['all', t('whole_score')], ['sel', t('selection_only')]], ed.sel ? 'sel' : 'all');
  const keys = h('sav-switch', { checked: true }, t('transpose_keys'));
  dialog({ title: t('transpose'), width: '26rem', body: h('div.form', h('div.grid2', iv, dir), scope, keys), actions: [{ label: t('cancel') }, { label: t('apply'), primary: true, run: () => {
    const [semi0, dia0] = INTERVALS[+iv.value], sign = +dir.value, semi = semi0 * sign, dia = dia0 * sign;
    const one = (n) => {
      const target = midiOf(n) + semi, s = n.s + dia, base = midiOf({ s, a: 0 }), a = target - base;
      if (Math.abs(a) <= 2 && s >= 0 && s <= 76) { const q = { ...n, s }; if (a) q.a = a; else delete q.a; return q; }
      const sp = spell(target, 0); const q = { ...n, s: sp.s }; if (sp.a) q.a = sp.a; else delete q.a; return q;
    };
    if (scope.value === 'sel' && ed.sel) { ed.mapNotes((n) => one(n), false); return; }
    const kf = FIFTHS[((semi % 12) + 12) % 12];
    const list = ed.measures().map((m, i) => {
      const s = {};
      for (const [sk, vs] of Object.entries(m.s || {})) { const drums = ed.partOf(sk)?.ins === 'drums'; s[sk] = vs.map((v) => v.map((e) => (e.r || drums ? e : { ...e, n: e.n.map(one) }))); }
      const out = { ...m, s };
      if (keys.checked && (m.key !== undefined || i === 0)) { let k = (m.key ?? 0) + kf; if (k > 7) k -= 12; if (k < -7) k += 12; out.key = k; }
      return out;
    });
    ed.applyMeasures(list);
  } }] });
}
export { DURS, uid, emptyMeasure };
