/**
 * Comments, as in SavPresentations: threads on a part of the work (a measure of a score, a sheet of a notebook, or the
 * whole of it), with their replies. Whoever can open it reads them; Comment and Write add them and answer; their writer
 * edits them; the writer of a thread and Write resolve it; the writer and the owner delete them.
 * The same file in SavScores (editor.js) and SavNotebooks (notebook.js). SavCalendar (event.js) shows the threads of one
 * event in its window: o.fixed, only the comments of here() (asked to the server with a), no choice of the part.
 */
import { confirm, dialog, face, fail, h, put } from './ui.js';
import { t, when } from './i18n.js';
import { S, api } from './store.js';

const RANK = { viewer: 0, commenter: 1, editor: 2, owner: 3 };

/**
 * o: {id, role(): owner | editor | commenter | viewer, here(): the part being looked at ('' none), label(a): its name
 * ('' = the whole work; null: no longer there), go(a): show it, onChange(list): after each reading (the marks),
 * fixed: only the comments of here()}.
 * Returns {el, load(), stamp(), open(a): the panel on a part, count(a?): the open threads}.
 */
export function comments(o) {
  const fixed = !!o.fixed;
  let list = [], stamp = '', filter = fixed ? 'here' : 'all', showDone = false, openId = null, onHere = true, busy = false;
  const can = (r) => RANK[o.role()] >= RANK[r];
  const me = () => S.user?.id;
  const el = h('div.cmts');
  const text = h('sav-textarea', { placeholder: t('cm_ph'), rows: 2, maxlength: 2000, 'aria-label': t('comment') });

  let first = true;
  function set(r) { list = r.comments || []; stamp = r.stamp || ''; if (first && fixed && onlyDone(o.here())) showDone = true; first = false; draw(); o.onChange?.(list); }
  async function load() { set(await api('comment.list', undefined, { id: o.id, a: fixed ? o.here() : undefined })); }
  const act = async (route, data) => {
    if (busy) return false;
    busy = true;
    try { set(await api(route, { id: o.id, ...data })); return true; } catch (e) { fail(e); return false; } finally { busy = false; }
  };
  const threads = () => list.filter((c) => !c.parent && (showDone || !c.resolved) && (filter === 'all' || c.a === o.here()));
  /** Only resolved threads on a part (a: undefined, all of them): then they show, not «nothing here» (a reply to one, from an email). */
  const onlyDone = (a) => { const on = list.filter((c) => !c.parent && (a === undefined || c.a === a)); return on.length > 0 && on.every((c) => c.resolved); };
  const linkify = (s) => s.split(/(https?:\/\/[^\s<>"']+)/).map((p, i) => (i % 2 ? h('a', { href: p, target: '_blank', rel: 'noopener noreferrer nofollow' }, p) : p));
  const send = async () => {
    const v = text.value.trim();
    if (!v) return;
    const a = onHere ? o.here() : '';
    if (await act('comment.add', { body: v, a })) { text.value = ''; openId = null; }
  };
  text.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } });

  /** A comment changed in a window of its own (up to 2000 characters, its lines kept). */
  const edit = (c) => {
    const box = h('sav-textarea', { label: t('comment'), value: c.body, rows: 4, maxlength: 2000, resize: 'auto' });
    box.addEventListener('keydown', (e) => e.stopPropagation());
    dialog({ title: t('edit'), width: '30rem', body: box, actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => {
      const v = box.value.trim();
      if (!v) return false;
      if (v !== c.body) await act('comment.edit', { cid: c.id, body: v });
    } }] });
  };

  /** One comment, with what can be done with it. */
  const one = (c, reply) => {
    const mine = c.user === me();
    const links = [
      !reply && can('commenter') && (mine || can('editor')) ? [c.resolved ? t('cm_reopen') : t('cm_resolve'), () => act('comment.resolve', { cid: c.id, on: !c.resolved })] : null,
      mine && can('commenter') ? [t('edit'), () => edit(c)] : null,
      (mine && can('commenter')) || o.role() === 'owner' ? [t('delete'), async () => { if (await confirm(t('delete'), t(reply ? 'cm_del_t' : 'cm_del_thread_t'), t('delete'))) act('comment.delete', { cid: c.id }); }] : null,
    ].filter(Boolean);
    return h('div.cm', face(c.name, c.hue, 26), h('div.cmb',
      h('div.cmh', h('b', c.name), h('small', when(c.at) + (c.edited ? ' · ' + t('cm_edited') : ''))),
      h('p', ...linkify(c.body)),
      links.length ? h('div.cma', links.map(([l, fn]) => h('sav-button', { appearance: 'link', size: 'sm', onclick: (e) => { e.stopPropagation(); fn(); } }, l))) : null));
  };
  const about = (c) => {
    if (fixed) return null;
    const l = o.label(c.a);
    return h('button.cmw', { type: 'button', disabled: l === null || null, onclick: (e) => { e.stopPropagation(); if (l !== null) o.go(c.a); } }, l === null ? t('cm_gone') : l || t('cm_whole'));
  };
  const thread = (c) => {
    const inp = h('sav-input', { size: 'sm', placeholder: t('cm_reply'), maxlength: 2000, 'aria-label': t('cm_reply') });
    inp.addEventListener('keydown', async (e) => {
      e.stopPropagation();
      const v = inp.value.trim();
      if (e.key !== 'Enter' || !v) return;
      inp.value = ''; // emptied first: the redraw after the answer keeps what is in the box
      if (await act('comment.add', { parent: c.id, body: v })) openId = c.id, draw(); else inp.value = v;
    });
    const replies = list.filter((r) => r.parent === c.id);
    return h('div.cmt' + (openId === c.id ? '.on' : '') + (c.resolved ? '.done' : ''), { onclick: () => { if (openId !== c.id) { openId = c.id; if (!fixed && o.label(c.a)) o.go(c.a); draw(); queueMicrotask(() => el.querySelector('.cmt.on sav-input')?.focus?.()); } } },
      about(c), one(c), replies.map((r) => one(r, true)), openId === c.id && can('commenter') ? inp : !replies.length || openId === c.id ? null : h('small.muted.cmn', t(replies.length === 1 ? 'cm_replies_1' : 'cm_replies_n', { n: replies.length })));
  };

  function draw() {
    // a redraw (new comments from the others) keeps the box being written in, and its focus
    const f = document.activeElement, old = el.querySelector('.cmt.on sav-input');
    const inText = f === text || text.contains(f), reply = old ? { v: old.value, f: f === old || old.contains(f) } : null;
    const here = o.here(), hl = here ? o.label(here) : '';
    const where = h('sav-chip-group', { value: filter, 'aria-label': t('comments'), onchange: (e) => { filter = e.detail?.value ?? e.target.value; draw(); } },
      h('sav-chip', { value: 'all', size: 'sm', selected: filter === 'all' || null }, t('cm_all')), h('sav-chip', { value: 'here', size: 'sm', selected: filter === 'here' || null, disabled: !here || null }, hl || t('cm_here')));
    const done = h('sav-switch', { size: 'sm', checked: showDone || null, onchange: (e) => { showDone = e.target.checked; draw(); } }, t('cm_resolved'));
    const composer = can('commenter') ? h('div.cmnew', text,
      h('div.cmrow', fixed ? null : here ? h('sav-checkbox', { size: 'sm', checked: onHere || null, onchange: (e) => { onHere = e.target.checked; } }, t('cm_on', { x: hl })) : h('small.muted', t('cm_on_whole')),
        h('span.spacer'), h('sav-button', { size: 'sm', variant: 'primary', icon: 'send', onclick: send }, t('cm_send'))))
      : h('p.muted.small', t('cm_only_read'));
    const ts = threads();
    put(el, composer, h('div.cmf', fixed ? h('span') : where, done), ts.length ? h('div.cml', ts.map(thread)) : h('p.muted.cmempty', t(filter === 'here' && !fixed ? 'cm_none_here' : 'cm_none')));
    if (inText) text.focus?.();
    const inp = reply && el.querySelector('.cmt.on sav-input');
    if (inp) { if (reply.v) inp.value = reply.v; if (reply.f) inp.focus?.(); }
  }
  draw();
  return {
    el, load, draw, here: o.here,
    stamp: () => stamp,
    /** The panel on a part: its threads, and a new comment goes there. */
    // installed, the whole list opens to be read: the keyboard would cover it
    open(a) { filter = a ? 'here' : 'all'; if (onlyDone(a || undefined)) showDone = true; onHere = true; draw(); if (a || !document.documentElement.dataset.installed) queueMicrotask(() => text.focus?.()); },
    count: (a) => list.filter((c) => !c.parent && !c.resolved && (a === undefined || c.a === a)).length,
  };
}
