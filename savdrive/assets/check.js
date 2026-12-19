/**
 * Checking the files (Settings › Space › Check the files): which files of the drive are missing or damaged on the server
 * (lib/check.php). The server looks at them a few hundred at a time (drive.check, again from where it stopped); here a
 * dialog shows how far it got, about how long it still needs (../../assets/savoffice/eta.js) and every file with a problem:
 * where it is, what is wrong, and what can be done (show it in its folder, put a copy from this device in its place, move it
 * to the trash or, in the trash, delete it). Quick: the files are there, with their size and a beginning of their kind.
 * Thorough: every file is also read whole and its fingerprint compared with the one of the last thorough check.
 * The date and the result of the last check are kept in the settings (prefs.lastCheck).
 */
import { btn, bytes, confirm, dialog, errText, h, icon, iconBtn, primary, put, segmented, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { api, upload } from './store.js';
import { go, prefs, setPrefs } from './account.js';
import { queueUploads, showSpace } from './drive.js';
import { duration, eta } from '../../assets/savoffice/eta.js';

const MAX_SHOWN = 1000;

/** The line of the settings: when the files were last checked, and what was found. */
export function lastCheckText() {
  const c = prefs().lastCheck;
  if (!c?.at) return t('chk_never');
  const when = new Date(c.at).toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { dateStyle: 'medium', timeStyle: 'short' }) + (c.deep ? ' (' + t('chk_deep').toLowerCase() + ')' : '');
  return t(c.bad ? (c.bad === 1 ? 'chk_last_bad_1' : 'chk_last_bad') : 'chk_last_ok', { when, n: c.bad });
}

export function checkDialog(onDone) {
  let mode = 'quick', run = 0, busy = false, found = [], state = null; // state: {checked, total, bytes, totalBytes, vault, over, stopped, err}
  const head = h('div.chkhead'), list = h('div.chklist'), foot = h('div.chkfoot');
  const d = dialog({ title: t('chk_title'), width: '40rem', cls: 'chkdlg', body: [head, list, foot], actions: [{ label: t('close') }], onclose: () => { run++; onDone?.(); } });

  const pace = eta({ windowMs: 60000, minMs: 5000 });
  const fmt = (n) => n.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB'));
  function drawHead() {
    if (!state) {
      put(head, h('p', t('chk_text')),
        segmented(t('chk_mode'), mode, [['quick', '=' + t('chk_quick'), t('chk_quick')], ['deep', '=' + t('chk_deep'), t('chk_deep')]], (v) => { mode = v; drawHead(); }, { class: 'chkmode' }),
        h('small.muted.chkmodet', t(mode === 'deep' ? 'chk_deep_t' : 'chk_quick_t')),
        h('div.prow', primary(t('chk_start'), { icon: 'file-search', size: 'sm', onclick: start })));
      return;
    }
    const s = state, deep = s.deep;
    const done = deep ? s.bytes : s.checked, all = deep ? s.totalBytes : s.total, pc = all ? Math.min(100, (done / all) * 100) : 100;
    let line;
    if (busy) {
      const left = pace.left(Math.max(0, all - done));
      line = [t('chk_progress', { n: fmt(s.checked), total: fmt(s.total) }), deep ? bytes(s.bytes) + ' / ' + bytes(s.totalBytes) : null, left != null ? t('chk_left', { t: duration(left) }) : t('chk_left_wait')].filter(Boolean).join(' · ');
    } else if (s.err) line = errText(s.err);
    else line = t(s.stopped ? 'chk_stopped' : 'chk_over', { n: fmt(s.checked) }) + ' · ' + t('chk_took', { t: duration((s.end - s.start) / 1000) });
    put(head,
      h('div.chktop', busy ? h('sav-spinner') : icon(s.err ? 'alert-circle' : found.length || s.vault?.bad ? 'alert-triangle' : 'check-circle', { class: 'chkic' + (found.length || s.vault?.bad || s.err ? ' bad' : ' ok') }),
        h('b.grow', busy ? t(deep ? 'chk_running_deep' : 'chk_running') : s.err ? t('chk_failed') : found.length ? t(found.length === 1 ? 'chk_found_1' : 'chk_found', { n: fmt(found.length) }) : t('chk_none')),
        busy ? btn(t('chk_stop'), { size: 'sm', appearance: 'ghost', onclick: () => { run++; finish(true); } }) : btn(t('chk_again'), { size: 'sm', appearance: 'outline', icon: 'refresh-cw', onclick: () => { state = null; found = []; drawHead(); drawList(); } })),
      h('sav-progress-bar', { value: Math.round(pc), max: 100, variant: s.err ? 'danger' : found.length ? 'warning' : busy ? 'primary' : 'success', 'aria-label': t('chk_title') }),
      h('small.muted.chkline', { role: 'status' }, line),
      // the Vault: its names are encrypted, so only how many
      !busy && s.vault?.bad ? h('sav-alert', { variant: 'warning' }, icon('lock', { slot: 'icon' }), t(s.vault.bad === 1 ? 'chk_vault_1' : 'chk_vault', { n: fmt(s.vault.bad) })) : null);
  }

  const WHAT = { missing: 'chk_p_missing', unreadable: 'chk_p_unreadable', size: 'chk_p_size', damaged: 'chk_p_damaged', changed: 'chk_p_changed' };
  function drawList() {
    if (!found.length) { put(list); put(foot); return; }
    put(list, found.slice(0, MAX_SHOWN).map((x) => h('div.chkrow', { 'data-problem': x.problem },
      h('span.chkfic', icon(x.problem === 'missing' ? 'file-x' : 'file-exclamation-point')),
      h('div.chkinfo',
        h('b.chkname', { title: x.name }, x.name),
        h('small.muted.chkpath', { title: '/' + x.path.join('/') }, x.trashed ? t('trash') : [t('my_drive'), ...x.path].join(' › ')),
        h('small.chkwhy', t(WHAT[x.problem], { size: bytes(x.size), disk: bytes(x.disk ?? 0) }) + (x.problem === 'damaged' && x.zeros ? ' ' + t('chk_p_zeros') : ''))),
      h('div.chkact',
        iconBtn('folder-open', t(x.trashed ? 'chk_open_trash' : 'show_in_folder'), () => { d.hide(); go(x.trashed ? '#/trash' : x.folder ? '#/f/' + x.folder : '#/'); }),
        x.trashed ? null : iconBtn('upload', t('chk_replace'), () => replace(x)),
        iconBtn(x.trashed ? 'trash-2' : 'trash', t(x.trashed ? 'delete_forever' : 'to_trash'), () => remove(x), { variant: 'danger' })))));
    put(foot, found.length > MAX_SHOWN ? h('small.muted', t('chk_more', { n: fmt(found.length - MAX_SHOWN) })) : null, h('small.muted.chkhelp', icon('info'), ' ', t('chk_help')));
  }

  async function start() {
    const me = ++run;
    busy = true; found = [];
    state = { deep: mode === 'deep', checked: 0, total: 0, bytes: 0, totalBytes: 0, start: Date.now() };
    pace.reset();
    drawHead(); drawList();
    let from = 0;
    try {
      for (;;) {
        const r = await api('drive.check', { from, deep: state.deep });
        if (me !== run) return;
        if (from === 0) { state.total = r.total; state.totalBytes = r.totalBytes; }
        state.checked += r.checked; state.bytes += r.bytes;
        found.push(...r.problems);
        pace.add(state.deep ? state.bytes : state.checked);
        drawHead(); if (r.problems.length) drawList();
        if (r.next == null) { state.vault = r.vault; break; }
        from = r.next;
      }
      finish(false);
    } catch (e) { if (me !== run) return; state.err = e; finish(true); }
  }
  function finish(stopped) {
    busy = false;
    state.end = Date.now();
    state.stopped = stopped && !state.err;
    drawHead(); drawList();
    // the last whole check is remembered (one stopped half-way says nothing of the rest)
    if (!stopped) setPrefs({ lastCheck: { at: new Date().toISOString(), bad: found.length + (state.vault?.bad || 0), deep: state.deep } }).catch(() => {});
  }
  const gone = (x) => { found = found.filter((y) => y !== x); drawHead(); drawList(); };

  // a copy from this device in its place (the same file: name, folder, links and people stay), with the panel of the uploads
  function replace(x) {
    const i = h('input', { type: 'file', style: 'display:none' });
    i.addEventListener('change', () => {
      const file = i.files[0];
      i.remove();
      if (!file) return;
      queueUploads([{ file, folder: x.folder, name: x.name, send: (f, folder, o) => upload(f, folder, { ...o, replace: x.id }), after: () => { toast(t('chk_replaced', { name: x.name }), 'success'); gone(x); } }]);
    });
    document.body.append(i);
    i.click();
  }
  async function remove(x) {
    try {
      if (x.trashed) {
        if (!(await confirm(t('chk_delete_q', { name: x.name }), t('chk_delete_t'), t('delete_forever')))) return;
        const r = await api('node.delete', { ids: [x.id] });
        if (r.used !== undefined) showSpace(r.used, r.quota, r.parts, r.sub);
      } else {
        await api('node.trash', { ids: [x.id] });
        toast(t('chk_trashed', { name: x.name }), 'success');
      }
      gone(x);
    } catch (e) { toast(errText(e), 'danger'); }
  }

  drawHead();
  return d;
}
