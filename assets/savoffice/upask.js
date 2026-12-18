/**
 * SavOffice — before an upload, what is already there: one question for all of it (SavDrive, its Vault, SavPdfs), with the
 * same words and choices everywhere.
 *   folders already there: put the files into them, or make new ones next to them ("Name (2)")
 *   files already there: skip them, keep both (the new ones get a number) or replace them
 *
 *   const plan = await askClash({ h, put, dialog, t }, dirs, clash, opts);   // the helpers and the words of the app
 *
 * dirs: the outer folders already there; clash(merge): the files already there (paths) when the files go into the folders
 * there (merge true) or into new ones (false: only those outside the folders). opts: { replaceT, skip, skipT } the keys of
 * other words for a choice (the Vault replaces by deleting, a single PDF is "not kept in SavDrive"), single: one file (no
 * list), only: the choices offered for the files, in order (the first is chosen at the start; saving a copy has no
 * skip, SavReads cannot keep both), version: {on, vault} under Replace the switch «Keep what it had as a version»
 * (keepver.js; on: how it starts, from the settings of the app). Answers { merge, files: 'skip' | 'keep' | 'replace',
 * version: false when the person turned it off }, or null (Cancel: nothing is uploaded).
 * The words are the keys clash_* of the app (and conflict_keep, conflict_replace, cancel); the look is in uppanel.css.
 */
import { panelStyle } from './uppanel.js';
import { keepSwitch } from './keepver.js';

export function askClash({ h, put, dialog, t }, dirs, clash, { replaceT = 'clash_replace_t', skip = 'clash_skip', skipT = 'clash_skip_t', single = false, only = ['skip', 'keep', 'replace'], version = null } = {}) {
  panelStyle();
  return new Promise((res) => {
    let out = null;
    const names = (list) => h('ul.clist', list.slice(0, 5).map((x) => h('li', { title: x }, x)), list.length > 5 ? h('li.muted', t('clash_more', { n: list.length - 5 })) : null);
    const radio = (v, title, text) => h('sav-radio', { value: v }, h('b', title), h('br'), h('small.muted', text));
    const dirChoice = dirs.length ? h('sav-radio-group', { label: t('clash_dirs_q'), value: 'merge' }, radio('merge', t('clash_merge'), t('clash_merge_t')), radio('new', t('clash_newdir'), t('clash_newdir_t', { name: dirs[0] }))) : null;
    const offer = { skip: () => radio('skip', t(skip), t(skipT)), keep: () => radio('keep', t('conflict_keep'), t('clash_keep_t')), replace: () => radio('replace', t('conflict_replace'), t(replaceT)) };
    const fileChoice = h('sav-radio-group', { label: t(single ? 'clash_file_q' : 'clash_files_q'), value: only[0] }, only.map((k) => offer[k]()));
    // under Replace: whether what each file had stays as a version
    const keep = version ? keepSwitch(version.on !== false, { vault: !!version.vault }) : null;
    keep?.el.classList.add('cver');
    const showKeep = () => { if (keep) keep.el.hidden = (fileChoice.value || only[0]) !== 'replace'; };
    fileChoice.addEventListener('sav-change', showKeep);
    fileChoice.addEventListener('change', showKeep);
    showKeep();
    const fileHead = h('p.chead'), fileList = h('div'), fileBox = h('div.cbox', fileHead, fileList, fileChoice, keep?.el || null);
    const merge = () => !dirChoice || dirChoice.value !== 'new';
    // the files already there depend on the choice for the folders: into new folders, only those outside them are
    const files = () => {
      const list = clash(merge());
      fileBox.hidden = !list.length;
      fileHead.replaceChildren(h('b', single ? list[0] || '' : t('clash_files', { n: list.length })));
      put(fileList, single ? [] : names(list));
      return list;
    };
    dirChoice?.addEventListener('sav-change', files);
    dirChoice?.addEventListener('change', files);
    files();
    dialog({ title: t(single ? 'clash_title_one' : 'clash_title'), width: '32rem', cls: 'clashdlg',
      body: h('div.form', h('p', t(single ? 'clash_text_one' : 'clash_text')), dirs.length ? h('div.cbox', h('p.chead', h('b', t('clash_dirs', { n: dirs.length }))), names(dirs), dirChoice) : null, fileBox),
      actions: [{ label: t('cancel') }, { label: t('clash_go'), primary: true, icon: 'upload', run: () => { out = { merge: merge(), files: fileChoice.value || only[0], version: keep ? keep.on() : true }; } }],
      onclose: () => res(out) });
  });
}
