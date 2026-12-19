/**
 * Polls in a group: a question with 2–12 answers (one, or more than one, to choose), sent as a message (t: 'poll') and
 * encrypted as every message. A vote travels to the people of the group as a reaction does ({k: 'vote', mid, ids}): every
 * device counts them, so everybody sees how many chose each answer and who (nothing is secret from the group). Who made
 * the poll may close it ({k: 'pollend'}): from then on nobody votes, the results stay.
 */
import { btn, dialog, fail, h, icon, iconBtn, put, toggle } from './ui.js';
import { t } from './i18n.js';
import { S, now, tell } from './store.js';
import { nameOf, putMsg, POLL_OPTS } from './data.js';
import { sendMsg, sendTo } from './sync.js';

const gOf = (c) => (c.type === 'g' ? c.gid : undefined);

/** This account's choice in a poll (no answers: the vote taken back). */
export async function vote(c, m, ids) {
  if (m.poll?.closed || c.left) return;
  m.votes = { ...(m.votes || {}) };
  if (ids.length) m.votes[S.me.id] = ids; else delete m.votes[S.me.id];
  putMsg(c.uid, m);
  tell('msgs');
  await sendTo(c, { k: 'vote', g: gOf(c), mid: m.mid, ids });
}
/** A poll of this account closed: the results stay as they are. */
export async function closePoll(c, m) {
  m.poll = { ...m.poll, closed: now() };
  putMsg(c.uid, m);
  tell('msgs');
  await sendTo(c, { k: 'pollend', g: gOf(c), mid: m.mid });
}

const countOf = (m, id) => Object.values(m.votes || {}).filter((v) => v.includes(id)).length;

/** The poll in its bubble: the question, the answers to press (with how many chose each and a bar), who voted. */
export function pollView(c, m) {
  const p = m.poll, votes = m.votes || {}, mine = votes[S.me.id] || [];
  const people = Object.keys(votes).length, closed = !!p.closed || !!c.left;
  const pick = (id) => {
    const on = mine.includes(id);
    const next = p.multi ? (on ? mine.filter((x) => x !== id) : [...mine, id]) : on ? [] : [id];
    vote(c, m, next).catch(fail);
  };
  return h('div.bpoll', { role: 'group', 'aria-label': `${t('poll')}: ${p.q}` },
    h('div.pq', icon('vote'), h('b', p.q)),
    h('small.pkind', p.closed ? t('poll_closed') : t(p.multi ? 'poll_multi' : 'poll_single')),
    h('div.popts', { role: p.multi ? 'group' : 'radiogroup', 'aria-label': p.q }, p.opts.map((o) => {
      const n = countOf(m, o.id), on = mine.includes(o.id), share = people ? n / people : 0;
      return h('button.popt', { type: 'button', role: p.multi ? 'checkbox' : 'radio', 'aria-checked': String(on), class: (on ? 'on ' : '') + (p.multi ? 'multi' : ''), disabled: closed ? true : null, title: `${o.text} · ${t('poll_n', { n })}`, onclick: () => pick(o.id) },
        h('span.pmark', { 'aria-hidden': 'true' }, on ? icon('check') : null),
        h('span.plbody',
          h('span.plrow', h('span.ptxt', o.text), h('span.pn', String(n))),
          h('span.pbar', { 'aria-hidden': 'true' }, h('i', { style: `--p:${share.toFixed(3)}` }))));
    })),
    h('button.pwho', { type: 'button', disabled: people ? null : true, onclick: () => voters(m) }, people ? t('poll_people', { n: people }) : t('poll_none')));
}

/** Who chose each answer. */
function voters(m) {
  const p = m.poll, votes = m.votes || {};
  const name = (id) => (id === S.me.id ? t('you') : nameOf(id));
  dialog({ title: p.q, width: '26rem', cls: 'polldlg', body: h('div.pvoters', p.opts.map((o) => {
    const ids = Object.keys(votes).filter((id) => votes[id].includes(o.id));
    return h('section.pvsec', h('div.pvhead', h('b', o.text), h('small', t('poll_n', { n: ids.length }))),
      ids.length ? h('ul', ids.map((id) => h('li', name(id)))) : h('p.muted', t('poll_nobody')));
  })), actions: [{ label: t('close'), primary: true }] });
}

/** The window of a new poll: the question, the answers (two at least; more can be added), more than one answer or not. */
export function pollDialog(c) {
  let multi = false;
  const q = h('sav-input', { label: t('poll_q'), size: 'sm', maxlength: 300 });
  const list = h('div.pnew');
  const answers = [];
  const addRow = (focus) => {
    if (answers.length >= POLL_OPTS) return;
    const inp = h('sav-input', { size: 'sm', maxlength: 100, placeholder: t('poll_opt_n', { n: answers.length + 1 }), 'aria-label': t('poll_opt_n', { n: answers.length + 1 }) });
    answers.push(inp);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && inp === answers[answers.length - 1] && String(inp.value || '').trim()) { e.preventDefault(); e.stopPropagation(); addRow(true); } });
    draw();
    if (focus) setTimeout(() => inp.focus(), 30);
  };
  const draw = () => {
    put(list, answers.map((inp, i) => {
      inp.setAttribute('placeholder', t('poll_opt_n', { n: i + 1 }));
      inp.setAttribute('aria-label', t('poll_opt_n', { n: i + 1 }));
      // SavComponents buttons, as everywhere in the suite: an icon button to take an answer away, a ghost one to add one
      return h('div.pnrow', inp, answers.length > 2 ? iconBtn('x', t('poll_opt_rm', { n: i + 1 }), () => { answers.splice(i, 1); draw(); }, { class: 'pnrm' }) : null);
    }), answers.length < POLL_OPTS ? btn(t('poll_opt_add'), { icon: 'list-plus', appearance: 'ghost', size: 'sm', class: 'pnadd', onclick: () => addRow(true) }) : null);
  };
  addRow(); addRow();
  dialog({ title: t('poll_new_t'), width: '28rem', cls: 'polldlg', body: [q, h('div.pnlabel', t('poll_opts')), list, toggle(t('poll_multi_on'), false, (v) => { multi = v; })], actions: [
    { label: t('cancel') },
    { label: t('send'), icon: 'send-horizontal', primary: true, run: async () => {
      const question = String(q.value || '').trim();
      const texts = [...new Set(answers.map((a) => String(a.value || '').trim()).filter(Boolean))];
      if (!question) throw Object.assign(new Error('poll_no_q'), { code: 'poll_no_q' });
      if (texts.length < 2) throw Object.assign(new Error('poll_few'), { code: 'poll_few' });
      const opts = texts.map((text, i) => ({ id: 'abcdefghijkl'[i], text }));
      sendMsg(c, { t: 'poll', poll: { q: question, opts, multi } }).catch(fail);
    } }] });
  setTimeout(() => q.focus?.(), 60);
}
