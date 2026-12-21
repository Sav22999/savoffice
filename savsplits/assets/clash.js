/**
 * Two people changing the same thing at once (an expense, a person, the name and notes of the group): every change goes
 * with the version it was made on (v, or fv for the fields of the group), and the server refuses it when somebody else
 * saved in between (409 changed, with what is there now, who and when). Then, as in SavDocuments, nothing is lost unseen:
 *   - what each one changed is found by comparing with the version both started from (was);
 *   - changes of different fields are put together by themselves (theirs stay, mine go over them) and saved again;
 *   - the same field changed by both: a window shows theirs and mine side by side, and the person chooses: keep theirs,
 *     use mine (only the fields both changed take mine: their other changes stay) or review (the editor opens again on
 *     their version with my other changes in it).
 *
 *   const r = await saveChecked({ was, mine, keys, send: (x, v) => …, label, show, what });
 *   r: { saved: answer } · { kept: true } · { review: { base, values, rows, by } } · { cancel: true }
 */
import { dialog, face, h, icon, put } from './ui.js';
import { t, when } from './i18n.js';

/** One field (or a group of fields that go together, as the amount and who paid) as text that can be compared. */
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((q) => [q, v[q]])) : v));
export const sameAs = (keys, k, a, b) => canon(keys[k](a)) === canon(keys[k](b));

/** What I changed, what they changed (from was), and the fields both changed in different ways. */
export function diff(keys, was, mine, theirs) {
  const ch = (a, b) => Object.keys(keys).filter((k) => !sameAs(keys, k, a, b));
  const m = ch(was, mine), th = ch(was, theirs);
  return { mine: m, theirs: th, clash: m.filter((k) => th.includes(k) && !sameAs(keys, k, mine, theirs)) };
}

/** Theirs, with my changes of the fields in ks over it (each key of keys names the properties it reads: fields[k]). */
export function merge(fields, theirs, mine, ks) {
  const out = { ...theirs };
  for (const k of ks) for (const f of fields[k] || [k]) out[f] = mine[f];
  return out;
}

/**
 * The window of a change made meanwhile: who and when, then each field both changed, theirs and mine. Resolves 'theirs',
 * 'mine', 'review' or null (closed).
 */
export function clashDialog({ what, by, at, rows }) {
  return new Promise((res) => {
    let pick = null;
    const who = by || t('someone');
    const table = h('div.clash', h('div.clrow.clhead', h('span'), h('b', face(who, null, 20), ' ', t('clash_theirs', { n: who })), h('b', icon('user'), ' ', t('clash_mine'))),
      rows.map((r) => h('div.clrow', h('span.cll', r.label), h('span.clv', r.theirs || '—'), h('span.clv.mine', r.mine || '—'))));
    dialog({ title: t('clash_title'), width: '36rem', cls: 'clashdlg',
      body: h('div.form', h('sav-alert', { variant: 'warning', open: true }, icon('users', { slot: 'icon' }), t(at ? 'clash_text_w' : 'clash_text', { n: who, what, w: at ? when(at) : '' })), table, h('small.muted', t('clash_help'))),
      actions: [
        { label: t('clash_keep'), run: () => { pick = 'theirs'; } },
        { label: t('clash_use_mine'), run: () => { pick = 'mine'; } },
        { label: t('clash_review'), primary: true, run: () => { pick = 'review'; } },
      ], onclose: () => res(pick) });
  });
}

/**
 * Sends mine; when somebody else saved meanwhile, puts both together or asks (see above).
 * o: { was, mine (the same shape as what the server sends), keys {k: (x) => value}, fields {k: [properties]} (optional),
 *      send(x, v): the call with the version, label(k), show(k, x): the text of a field, what: its name in the window,
 *      vkey: 'v' | 'fv', quiet: true to never ask (gives { clash } instead) }
 */
export async function saveChecked(o) {
  const vkey = o.vkey || 'v';
  try { return { saved: await o.send(o.mine, o.was[vkey]) }; } catch (e) {
    if (e.code !== 'changed' || !e.data?.current) throw e;
    return settle(o, e.data.current, e.data.by, e.data.when);
  }
}

/** After a refusal (or a change seen by the poll before saving): theirs is the version there now. */
export async function settle(o, theirs, by, at, again = 0) {
  const vkey = o.vkey || 'v';
  const d = diff(o.keys, o.was, o.mine, theirs);
  const resend = async (ks) => {
    try { return { saved: await o.send(merge(o.fields || {}, theirs, o.mine, ks), theirs[vkey]), merged: d.theirs.length > 0, by }; } catch (e) {
      // a third change in between: the same again, from that one (a few times at most)
      if (e.code === 'changed' && e.data?.current && again < 3) return settle({ ...o, was: theirs, mine: merge(o.fields || {}, theirs, o.mine, ks) }, e.data.current, e.data.by, e.data.when, again + 1);
      throw e;
    }
  };
  if (!d.mine.length) return { kept: true, by }; // nothing of mine left to save: theirs is what I wanted, or I changed nothing
  if (!d.clash.length) return resend(d.mine); // different fields: both changes stay
  if (o.quiet) return { clash: d, theirs, by, at };
  const rows = d.clash.map((k) => ({ key: k, label: o.label(k), theirs: o.show(k, theirs), mine: o.show(k, o.mine) }));
  const pick = await clashDialog({ what: o.what, by, at, rows });
  if (pick === 'theirs') return { kept: true, by };
  if (pick === 'mine') return resend(d.mine);
  if (pick === 'review') return { review: { base: theirs, values: merge(o.fields || {}, theirs, o.mine, d.mine.filter((k) => !d.clash.includes(k))), rows, by } };
  return { cancel: true };
}

/** In an editor opened again to review: what both changed, theirs now in the fields, mine under it to copy back. */
export function reviewNote(rv) {
  if (!rv) return null;
  // offline: the fields hold mine (made without a network), the note says what they had made it meanwhile
  return h('sav-alert.revnote', { variant: 'warning', open: true }, icon('users', { slot: 'icon' }),
    h('div', h('b', t(rv.offline ? 'review_offline_head' : 'review_head', { n: rv.by || t('someone') })),
      h('div.revlist', rv.rows.map((r) => h('small', h('b', r.label + ': '), t('review_mine', { v: (rv.offline ? r.theirs : r.mine) || '—' }))))));
}

/** A note in an open editor: who else has it open, or that it changed meanwhile (with a button to see their change). */
export function liveNote() {
  const el = h('div.livenote', { hidden: true });
  return {
    el,
    set(kind, names, onReview) {
      if (!kind) { el.hidden = true; put(el); return; }
      el.hidden = false;
      put(el, h('sav-alert', { variant: kind === 'changed' ? 'warning' : 'primary', appearance: 'soft', open: true }, icon(kind === 'changed' ? 'refresh-cw' : 'pencil', { slot: 'icon' }),
        h('div.livet', h('span', t(kind === 'changed' ? 'live_changed' : kind === 'gone' ? 'live_gone' : 'live_editing', { n: names.join(', ') || t('someone') })),
          kind === 'changed' && onReview ? h('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral', onclick: onReview }, t('live_see')) : null)));
    },
  };
}
