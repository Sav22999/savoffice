/**
 * Library: the podcasts followed (covers, with how many new episodes), what is half listened, the starred episodes and
 * the history. Also OPML, the file every podcast app reads and writes: in (import) and out (export).
 */
import { btn, dropBtn, empty, fail, h, put, select, toast, goesOn } from './ui.js';
import { t } from './i18n.js';
import { S, api, keep } from './store.js';
import { commands, followedCommands, go, prefs, setPrefs } from './account.js';
import { frame, head } from './shell.js';
import { epRow, podCard } from './eps.js';
import { needAccount } from './guest.js';
import { skeleton } from '../../assets/savoffice/skeleton.js';

/** The podcasts of an OPML text followed by the account; quiet: no message when nothing new was added. Returns how many. */
export async function importOpmlText(text, quiet = false) {
  const r = await api('pod.import', { opml: text });
  S.subs = r.subs;
  S.pending = r.added;
  window.dispatchEvent(new CustomEvent('pod-subs'));
  if (r.added || !quiet) toast(r.added ? t('imported', { n: r.added }) : t('imported_none'), 'success', { duration: 5000 });
  if (r.added) { const { refresh } = await import('./home.js'); refresh(true).catch(() => {}); }
  return r.added;
}

/** An OPML file from the device: its podcasts are followed. Returns how many were added. A guest: the window of the account. */
export function importOpml() {
  if (needAccount(t('import_opml'))) return Promise.resolve(0);
  return new Promise((done) => {
    const f = h('input', { type: 'file', accept: '.opml,.xml,text/x-opml,text/xml,application/xml' });
    f.addEventListener('change', async () => {
      const file = f.files[0];
      if (!file) return done(0);
      try { done(await importOpmlText(await file.text())); } catch (e) { fail(e); done(0); }
    });
    f.click();
  });
}
export function exportOpml() {
  const a = h('a', { href: 'api/?r=pod.export_opml', download: 'savpodcasts.opml' });
  document.body.append(a);
  a.click();
  a.remove();
}

const TABS = [['podcasts', 'podcast', 'lib_podcasts'], ['progress', 'circle-play', 'lib_progress'], ['starred', 'star', 'lib_starred'], ['history', 'history', 'lib_history']];

export function libraryScreen(root, tab = 'podcasts') {
  if (!TABS.some((x) => x[0] === tab)) tab = 'podcasts';
  const panes = {};
  const tabs = h('sav-tabs.ltabs', { active: tab }, TABS.map(([k, ic, label]) => h('sav-tab', { name: k, label: t(label), icon: ic }, (panes[k] = h('div.lpane')))));
  tabs.addEventListener('sav-tab-show', (e) => { history.replaceState(null, '', '#/library/' + e.detail.name); draw(e.detail.name); });
  frame(root, 'library', head(t('nav_library'), dropBtn('ellipsis-vertical', t('more'), () => [['file-up', t('import_opml'), () => importOpml().then((n) => n && draw('podcasts'))], S.subs.length ? ['download', t('export_opml'), exportOpml] : null], { caret: false, placement: 'bottom-end' })), tabs);
  document.title = t('nav_library') + ' – SavPodcasts';
  commands([t('nav_library'), [['file-up', t('import_opml'), () => importOpml()], ['download', t('export_opml'), exportOpml], ...TABS.map(([k, ic, label]) => [ic, t(label), () => go('#/library/' + k)])]], followedCommands());

  async function draw(k) {
    const pane = panes[k];
    if (k === 'podcasts') {
      let sort = prefs().libSort || 'latest';
      const grid = h('div.pgrid');
      const fill = () => {
        const list = [...S.subs].sort(sort === 'title' ? (a, b) => a.title.localeCompare(b.title) : sort === 'added' ? (a, b) => String(b.added).localeCompare(String(a.added)) : (a, b) => String(b.latest || '').localeCompare(String(a.latest || '')));
        put(grid, list.map((p) => podCard(p)));
      };
      fill();
      // a podcast followed or not from elsewhere (its right click, the side): the covers follow
      const onSubs = () => { if (!grid.isConnected) { removeEventListener('pod-subs', onSubs); return; } if (S.subs.length) fill(); else draw('podcasts'); };
      addEventListener('pod-subs', onSubs);
      put(pane, S.subs.length ? [h('div.ltools', select(null, [['latest', t('sort_latest')], ['title', t('sort_title')], ['added', t('sort_added')]], sort, (v) => { sort = v; setPrefs({ libSort: v }).catch(() => {}); fill(); }, { 'aria-label': t('sort_latest') })), grid]
        : empty('podcast', t('none_following'), t('welcome_t'), btn(t('find_podcasts'), { icon: 'compass', variant: 'primary', appearance: 'solid', href: '#/discover' })));
      return;
    }
    put(pane, skeleton('rows', { head: false, n: 6 }));
    try {
      let r = await api('pod.library', undefined, { tab: k });
      let eps = keep(r.episodes);
      const list = h('div.eplist', { role: 'list' });
      const more = h('div');
      const fill = () => {
        put(list, eps.map((e) => epRow(e, { podcast: true })));
        put(more, r.more ? btn(t('load_more'), { block: true, class: 'more', onclick: async () => { r = await api('pod.library', undefined, { tab: k, offset: eps.length }); eps = eps.concat(keep(r.episodes)); fill(); } }) : null);
        goesOn(more);
      };
      fill();
      const none = { progress: ['circle-play', t('none_progress'), ''], starred: ['star', t('none_starred'), t('none_starred_t')], history: ['history', t('none_history'), ''] }[k];
      put(pane, eps.length ? [list, more] : empty(...none));
    } catch (e) { fail(e); put(pane, empty('cloud-off', t('err_network'), '')); }
  }
  draw(tab);
}
