/**
 * Kind "assign", for the owner: the recommended way of giving each person their slots (one each, a number each or all
 * of them shared out, with the rule on how the slots of one person sit), the other possible solutions, the people who
 * cannot be placed (with the choice of forcing them), changes by hand and the confirmation.
 * Once confirmed, the assignment is kept on the server and everybody sees their slots on the page of the schedule.
 * An assignment is a Map(option id → person id): one person per slot.
 */
import { btn, confirm, dialog, drop, face, fail, h, icon, primary, put, toast } from './ui.js';
import { t, tn } from './i18n.js';
import { S, api } from './store.js';
import { byDay, longDay, span } from './time.js';
import { changes, planner, rulesOf } from './assign.js';

// what was being looked at survives the redraws of the page (a refresh, a new answer of the same people)
let memo = { key: '', force: false, alts: [], cur: null, editing: false, sv: null };

const AV = { 2: ['check', 'success', 'av_yes'], 1: ['circle-help', 'warning', 'av_maybe'], 0: ['x', 'danger', 'st_forced'] };

/** The rule on how the slots of one person sit, in words ("one after the other", "at least 2 slots in between"). */
export const ruleText = (R) => (R.spacing === 'near' ? t('rule_near') : R.spacing === 'far' ? (R.gap === 1 ? t('rule_far1') : t('rule_far', { g: R.gap })) : '');

/** s: the schedule (owner view); onSaved(schedule) after a confirmation or a cancellation. Returns {panel, best} */
export function assignView(s, { tz, onSaved }) {
  const people = s.responses.map((r) => ({ id: r.id, name: r.name, choices: Object.fromEntries(Object.entries(r.choices).map(([k, v]) => [+k, v])) }));
  const options = s.options;
  const R = rulesOf(s.settings);
  const key = s.id + '|' + JSON.stringify([people.map((p) => [p.id, p.choices]), options.map((o) => o.id), s.assignment, [R.per, R.spacing, R.hard, R.gap]]);
  if (memo.key !== key) memo = { key, force: memo.key.split('|')[0] === s.id && memo.force, alts: [], cur: null, editing: !s.assigned, sv: null };
  const byP = new Map(people.map((p) => [p.id, p])), byO = new Map(options.map((o) => [o.id, o]));
  const saved = () => new Map((s.assignment || []).filter((a) => byO.has(a.option)).map((a) => [a.option, a.response]));
  const optText = (o) => (o.day ? longDay(o.day) : longDay(byDay([o], tz)[0][0]) + ' · ' + span(o, tz, '')) + (o.label ? ' · ' + o.label : '');
  const av = (p, o) => p.choices[o] || 0;
  const names = (ids) => ids.map((id) => byP.get(id)?.name).filter(Boolean).join(', ');

  const compute = () => {
    memo.sv = planner(people, options, s.settings, { force: memo.force });
    memo.alts = [];
    if (!memo.cur || memo.cur.kind !== 'custom') memo.cur = { kind: 'best', occ: new Map(memo.sv.best.occ) };
  };
  if (!memo.sv) compute();
  if (!memo.editing && s.assigned) memo.cur = { kind: 'saved', occ: saved() };
  const sv = () => memo.sv;
  const K = sv().seats, single = K === 1, fixed = R.per > 0;

  const panel = h('div.asgwrap');
  const draw = () => put(panel, mainCard(), memo.editing ? altsCard() : null);

  // ------------------------------------------------------------------ the assignment shown
  function mainCard() {
    const occ = memo.cur.occ, d = sv().describe(occ), n = people.length;
    const kind = memo.cur.kind, isSaved = kind === 'saved', best = sv().best;
    const title = { best: t('sol_rec'), alt: t('sol_n', { n: (memo.cur.idx || 0) + 2 }), custom: t('sol_custom'), saved: t('sol_saved') }[kind];
    const chip = (ic, variant, text) => h('sav-badge', { appearance: 'soft', variant, pill: true }, icon(ic), ' ', text);
    const want = fixed ? Math.min(options.length, n * K) : options.length;
    const chips = h('div.achips', chip('users', d.out.length ? 'warning' : 'success', t('placed_n', { a: d.placed, b: n })),
      single ? null : chip('calendar-days', d.filled < want ? 'warning' : 'success', t('slots_given_n', { a: d.filled, b: want })),
      d.available ? chip('check', 'success', tn('av_n', d.available)) : null,
      d.maybe ? chip('circle-help', 'warning', tn('maybe_free_n', d.maybe)) : null, d.forced ? chip('triangle-alert', 'danger', tn('forced_n', d.forced)) : null,
      R.spacing !== 'none' && !single ? chip(R.hard ? 'lock' : 'list-checks', d.hardB.length || d.softB.length ? 'warning' : 'neutral', ruleText(R) + ' · ' + t(R.hard ? 'rule_hard' : 'rule_soft').toLowerCase()) : null);
    const rows = options.map((o) => {
      const pid = occ.get(o.id), p = pid != null ? byP.get(pid) : null;
      const who = p ? h('div.aperson', face(p.name, null, 28), h('b', p.name), status(p, o.id)) : h('span.muted.small.afree', t('free'));
      return h('div.arow' + (p ? '' : '.empty') + (p && !av(p, o.id) ? '.forced' : ''), h('div.aslot', h('b', o.day ? longDay(o.day) : longDay(byDay([o], tz)[0][0])), h('small', [o.day ? t('all_day') : span(o, tz, ''), o.label].filter(Boolean).join(' · '))),
        who, memo.editing ? personMenu(o) : null);
    });
    // one slot each: who is left out; more each: every person with how many they have
    const outRows = single ? d.out.map((pid) => { const p = byP.get(pid); return h('div.arow.out', h('div.aperson', face(p.name, null, 28), h('b', p.name), h('sav-badge', { appearance: 'soft', variant: 'danger', pill: true }, icon('user-x'), ' ', t('without_slot'))), memo.editing ? slotMenu(p) : null); }) : [];
    const perRows = single ? [] : people.map((p) => {
      const c = d.count.get(p.id) || 0, low = c < d.want, over = fixed && c > K, broke = d.hardB.includes(p.id) || d.softB.includes(p.id);
      return h('div.arow.out', h('div.aperson', face(p.name, null, 28), h('b', p.name),
        h('sav-badge', { appearance: 'soft', variant: !c ? 'danger' : low || over ? 'warning' : 'success', pill: true }, icon(c ? 'calendar-days' : 'user-x'), ' ', fixed ? t('n_of_k', { n: c, k: K }) : tn('n_slots', c)),
        broke ? h('sav-badge', { appearance: 'soft', variant: d.hardB.includes(p.id) ? 'danger' : 'warning', pill: true }, icon('triangle-alert'), ' ', t('rule_not_kept')) : null),
      memo.editing && (!fixed || c < K) ? slotMenu(p) : null);
    });
    const warn = [];
    if (s.settings.expected && n < s.settings.expected) warn.push(h('sav-alert', { variant: 'neutral' }, icon('hourglass', { slot: 'icon' }), tn('waiting_n', s.settings.expected - n)));
    if (memo.editing && options.length < n) warn.push(h('sav-alert', { variant: 'warning' }, icon('triangle-alert', { slot: 'icon' }), t('fewer_slots', { n: options.length, p: n })));
    else if (memo.editing && fixed && !single && options.length < n * K) warn.push(h('sav-alert', { variant: 'warning' }, icon('triangle-alert', { slot: 'icon' }), t('fewer_slots_n', { n: options.length, p: n, k: K })));
    // what the shown solution cannot give: people without slots (or with fewer), and why
    const lacking = best.out.length || best.short.length;
    const forceSw = () => { const sw = h('sav-switch', { checked: memo.force || null, help: t('force_t') }, t('force_l')); sw.addEventListener('change', () => { memo.force = sw.checked; memo.cur = null; compute(); draw(); }); return sw; };
    if (memo.editing && lacking && kind !== 'custom') {
      if (single) warn.push(h('sav-alert', { variant: 'warning', heading: t('out_title', { n: best.out.length }) }, icon('user-x', { slot: 'icon' }), h('p', t('out_t', { names: names(best.out) })), forceSw()));
      else {
        const list = [...best.out, ...best.short].map((id) => t('short_item', { n: byP.get(id).name, a: best.count.get(id) || 0, k: fixed ? K : best.want })).join(' · ');
        const lost = best.loose ? best.loose.filled - best.filled : 0;
        // forcing helps only someone who said "not available" somewhere (or already forced)
        const canForce = memo.force || [...best.out, ...best.short].some((id) => options.some((o) => !av(byP.get(id), o.id)));
        warn.push(h('sav-alert', { variant: 'warning', heading: fixed ? t('short_title', { k: K }) : t('uneven_title') }, icon('user-x', { slot: 'icon' }), h('p', list),
          R.hard && lost > 0 ? h('p', tn('rule_cost', lost, { r: ruleText(R) }), ' ', h('a', { href: '#/e/' + s.id }, t('change_rules'))) : null, canForce ? forceSw() : null));
      }
    } else if (memo.editing && memo.force && kind !== 'custom') warn.push(h('sav-alert', { variant: 'neutral' }, icon('triangle-alert', { slot: 'icon' }), forceSw()));
    // the rule, in the solution shown: a required one broken (only by hand) stops the confirmation
    const over = fixed && !single ? people.filter((p) => (d.count.get(p.id) || 0) > K).map((p) => p.id) : [];
    if (!isSaved && d.hardB.length) warn.push(h('sav-alert', { variant: 'danger' }, icon('lock', { slot: 'icon' }), t('rule_hard_broken', { r: ruleText(R), names: names(d.hardB) }), ' ', h('a', { href: '#/e/' + s.id }, t('change_rules'))));
    if (!isSaved && over.length) warn.push(h('sav-alert', { variant: 'danger' }, icon('triangle-alert', { slot: 'icon' }), t('too_many_for', { names: names(over), k: K })));
    if (!single && d.softB.length) warn.push(h('sav-alert', { variant: 'neutral' }, icon('list-checks', { slot: 'icon' }), t('rule_soft_broken', { r: ruleText(R), names: names(d.softB) })));
    const blocked = !!(d.hardB.length || over.length);
    const actions = isSaved
      ? [btn(t('asg_change'), { icon: 'pencil', size: 'sm', onclick: () => { memo.editing = true; memo.cur = { kind: 'custom', occ: saved() }; draw(); } }), btn(t('asg_undo'), { icon: 'undo-2', size: 'sm', appearance: 'ghost', variant: 'danger', onclick: undo })]
      : [primary(t('confirm_asg'), { icon: 'calendar-check', size: 'sm', disabled: !occ.size || blocked || s.status === 'suspended' || null, onclick: () => save(occ) }),
        kind !== 'best' ? btn(t('asg_reset'), { icon: 'rotate-ccw', size: 'sm', appearance: 'ghost', onclick: () => { memo.cur = { kind: 'best', occ: new Map(sv().best.occ) }; draw(); } }) : null,
        // back to the confirmed one (it used to stay on the changes, as if they were a new solution waiting to be confirmed)
        s.assigned ? btn(t('cancel'), { size: 'sm', appearance: 'ghost', onclick: () => { memo.editing = false; memo.cur = { kind: 'saved', occ: saved() }; draw(); } }) : null];
    return h('sav-card.asg' + (isSaved ? '.saved' : ''),
      h('div.ahead', h('div.grow', h('h2', title, kind === 'best' ? h('sav-badge', { appearance: 'solid', variant: 'primary', pill: true }, icon('sparkles'), ' ', t('recommended')) : null), kind === 'best' ? h('small.muted', t(single ? 'sol_why' : 'sol_why_rules')) : isSaved ? h('small.muted', t('sol_saved_t')) : null)),
      chips, warn, h('div.alist2', rows, outRows.length ? [h('h3.aout', t('without_slot')), outRows] : null, perRows.length ? [h('h3.aout', t('per_person_h')), perRows] : null), h('div.aact', actions));
  }
  function status(p, o) {
    const [ic, variant, label] = AV[av(p, o)] || AV[0];
    return h('sav-badge', { appearance: 'soft', variant, pill: true }, icon(ic), ' ', t(label));
  }

  // ------------------------------------------------------------------ changes by hand
  const slotsOf = (occ, pid) => options.filter((o) => occ.get(o.id) === pid).map((o) => o.id);
  /**
   * Puts person pid in slot oid (null: leaves the slot free). One slot each: whoever was there takes the old slot of pid
   * (or stays out). More each: whoever was there loses it; with a number each, pid gives up a slot they do not need only
   * when they are already full.
   */
  function place(pid, oid, from = null) {
    const occ = new Map(memo.cur.occ);
    if (oid == null) occ.delete(from);
    else {
      const occupant = occ.get(oid);
      if (single) {
        const before = slotsOf(occ, pid)[0];
        if (before != null) occ.delete(before);
        occ.set(oid, pid);
        if (occupant != null && occupant !== pid && before != null) occ.set(before, occupant);
      } else occ.set(oid, pid);
    }
    memo.cur = { kind: 'custom', occ };
    draw();
  }
  const ranked = (list, score) => [...list].sort((a, b) => score(b) - score(a));
  function personMenu(o) {
    const items = () => {
      const occ = memo.cur.occ, occupant = occ.get(o.id), d = sv().describe(occ);
      return [{ head: optText(o) }, ...ranked(people, (p) => av(p, o.id)).map((p) => {
        const [ic, , label] = AV[av(p, o.id)] || AV[0], has = d.count.get(p.id) || 0;
        const full = !single && fixed && has >= K && p.id !== occupant;
        const extra = p.id === occupant ? ' ✓' : single && has && occupant != null ? ' · ' + t('swap_with', { n: byP.get(occupant).name }) : !single ? ' · ' + (fixed ? t('n_of_k', { n: has, k: K }) : tn('n_slots', has)) : '';
        return [ic, `${p.name} · ${t(label)}${extra}`, () => place(p.id, o.id), { disabled: p.id === occupant || full }];
      }), occupant != null ? '-' : null, occupant != null ? ['circle-minus', t('leave_free'), () => place(occupant, null, o.id)] : null];
    };
    return drop(h('sav-button', { icon: 'arrow-left-right', label: t('change_person'), appearance: 'ghost', size: 'sm', square: true }), items, { placement: 'bottom-end' });
  }
  function slotMenu(p) {
    const items = () => {
      const occ = memo.cur.occ;
      const list = single ? options : options.filter((o) => occ.get(o.id) !== p.id);
      return [{ head: p.name }, ...ranked(list, (o) => av(p, o.id) * 10 - (occ.has(o.id) ? 1 : 0)).map((o) => {
        const [ic, , label] = AV[av(p, o.id)] || AV[0], who = occ.get(o.id);
        return [ic, `${optText(o)} · ${t(label)}${who != null ? ' · ' + t('instead_of', { n: byP.get(who)?.name || '?' }) : ''}`, () => place(p.id, o.id)];
      })];
    };
    return drop(h('sav-button', { icon: 'plus', size: 'sm', appearance: 'outline' }, t(single ? 'put_in' : 'add_slot')), items, { placement: 'bottom-end' });
  }

  // ------------------------------------------------------------------ the other solutions
  function altsCard() {
    const list = h('div.altlist');
    const fill = () => {
      if (!memo.alts.length && !sv().done()) memo.alts.push(...sv().more(10));
      const best = sv().best.occ;
      put(list, memo.alts.length ? memo.alts.map((a, i) => {
        const on = memo.cur.kind === 'alt' && memo.cur.idx === i;
        return h('div.altrow' + (on ? '.on' : ''), h('div.grow', h('b', t('sol_n', { n: i + 2 })), h('small.muted', [t('placed_n', { a: a.placed, b: people.length }), a.maybe ? tn('maybe_free_n', a.maybe) : t('all_av'), a.forced ? tn('forced_n', a.forced) : '', a.softB.length ? t('rule_not_kept_n', { n: a.softB.length }) : '', tn('changes_n', changes(best, a.occ))].filter(Boolean).join(' · '))),
          on ? h('sav-badge', { appearance: 'soft', variant: 'primary', pill: true }, t('shown')) : btn(t('see'), { size: 'sm', appearance: 'outline', icon: 'eye', onclick: () => { memo.cur = { kind: 'alt', idx: i, occ: new Map(a.occ) }; draw(); panel.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }));
      }) : h('p.muted.small', t('no_other')),
      !sv().done() ? h('div', btn(t('show_more'), { icon: 'plus', size: 'sm', appearance: 'ghost', onclick: () => { const more = sv().more(10); memo.alts.push(...more); fill(); if (!more.length && sv().done()) toast(t('no_more'), 'neutral'); } })) : null);
    };
    const det = h('sav-details.altd', { summary: t('other_sols'), appearance: 'plain' }, h('div.stack', h('p.muted.small', t('other_sols_t')), list));
    // the solutions are looked for when the list is opened the first time (a big schedule takes a moment)
    let built = false;
    det.addEventListener('sav-show', () => { if (!built) { built = true; fill(); } });
    if (memo.alts.length || memo.cur.kind === 'alt') { det.setAttribute('open', ''); built = true; fill(); }
    return h('sav-card.alts', det);
  }

  // ------------------------------------------------------------------ saving
  function save(occ) {
    const d = sv().describe(occ);
    const given = {};
    for (const o of options) { const pid = occ.get(o.id); if (pid != null && byP.has(pid)) (given[pid] ||= []).push(o.id); }
    const withMail = s.responses.some((r) => (r.email || r.account) && given[r.id]);
    const notify = h('sav-switch', { checked: withMail || null, disabled: !withMail || !S.config.mailReady || null, help: S.config.mailReady ? t('asg_mail_t') : t('mail_off') }, t(single ? 'asg_mail' : 'asg_mail_n'));
    const lacking = single ? d.out : [...d.out, ...d.short];
    dialog({ title: t('confirm_asg'), width: '30rem', body: h('div.form', h('p', t(single ? 'confirm_asg_t' : 'confirm_asg_t_n')),
      d.forced ? h('sav-alert', { variant: 'warning' }, icon('triangle-alert', { slot: 'icon' }), tn(single ? 'asg_forced_warn' : 'asg_forced_warn_s', d.forced)) : null,
      lacking.length ? h('sav-alert', { variant: 'warning' }, icon('user-x', { slot: 'icon' }), single ? t('asg_out_warn', { names: names(d.out) }) : lacking.map((id) => t('short_item', { n: byP.get(id).name, a: d.count.get(id) || 0, k: fixed ? K : d.want })).join(' · ')) : null,
      d.softB.length ? h('sav-alert', { variant: 'neutral' }, icon('list-checks', { slot: 'icon' }), t('rule_soft_broken', { r: ruleText(R), names: names(d.softB) })) : null, notify),
    actions: [{ label: t('cancel') }, { label: t('confirm_asg'), icon: 'calendar-check', primary: true, run: async () => {
      const r = await api('sch.assign', { id: s.id, assign: given, notify: notify.checked });
      memo.editing = false;
      toast(t('asg_done'), 'success');
      onSaved(r.schedule);
    } }] });
  }
  async function undo() {
    if (!(await confirm(t('asg_undo'), t('asg_undo_t'), t('asg_undo')))) return;
    try { const r = await api('sch.assign', { id: s.id, assign: null }); memo.editing = true; memo.cur = null; onSaved(r.schedule); } catch (e) { fail(e); }
  }

  draw();
  return { panel, best: sv().best, current: () => memo.cur.occ };
}

