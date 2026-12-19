/**
 * The versions of a file of SavDrive (api file.versions, ../../savdrive/lib/versions.php), the same window in SavDrive and
 * in SavPhotos: what the file had before each replacement, newest first, with the file itself on top. Each can be looked
 * at, downloaded, restored (the file gets that content back and what it had becomes a version too: nothing is lost), kept
 * for ever or deleted. For who can change the file; in the trash they can only be looked at and downloaded.
 *
 * versionsDialog(x, o): x {id, name, mime}; o:
 *   ui        the helpers of the app: {bytes, confirm, dialog, drop, empty, fail, h, icon, iconBtn, put, toast}
 *   lang      () => 'it' | 'en'
 *   api       (r, body, query) => the answer of SavDrive (the app's own, with its token)
 *   url       (id, v, inline, thumb) => the address of a version (api file.version)
 *   current   (x, at) => the address of the small picture of the file itself, or '' (or a promise of it)
 *   small     (v) => the small picture of a version, or a promise of it, or '' (optional: otherwise the server's, or the
 *             image itself when it is small)
 *   kind      ({name, mime}) => {ic}: the icon of a kind of file
 *   look      (file, bar, v): shows a version (file: {id, name, mime, size, updated, src, small}); bar(close) gives what goes
 *             under it (what it is, Restore, Download)
 *   down      (item, v) => downloads {name, url, size, mime}
 *   changed   (answer of version.restore | version.delete, restored) after a restore (the file has another content) or a
 *             delete (the space changed)
 *   live      false: the file is in the trash
 *   vault     true: a file of the Vault (only an upload with the same name replaces it)
 */
const TEXT = {
  versions_of: ['Versions of “{name}”', 'Versioni di «{name}»'],
  intro: ['When the file is replaced, what it had stays here for {days} days (at most {max} versions), unless you keep it for ever. Earlier versions count in your space.', 'Quando il file viene sostituito, il contenuto di prima resta qui per {days} giorni (al massimo {max} versioni), a meno che tu non lo tenga per sempre. Le versioni precedenti contano nel tuo spazio.'],
  intro_trash: ['The file is in the trash: its versions can be looked at and downloaded. Restore the file to use them again.', 'Il file è nel cestino: le sue versioni si possono guardare e scaricare. Ripristina il file per usarle di nuovo.'],
  list: ['Versions', 'Versioni'], current: ['Current', 'Attuale'], by: ['by {name}', 'di {name}'], from: ['restored from v{n}', 'ripristinata dalla v{n}'],
  until: ['goes on {date}', 'scade il {date}'], kept: ['Kept for ever', 'Tenuta per sempre'],
  none: ['No earlier versions yet', 'Ancora nessuna versione precedente'],
  none_vault: ['When this file is replaced by an upload with the same name, what it had stays here, encrypted as the file.', 'Quando questo file viene sostituito da un caricamento con lo stesso nome, il contenuto di prima resta qui, cifrato come il file.'],
  none_t: ['When this file is replaced (by an upload, an app saving it, Finder or Explorer, an edit), what it had stays here.', 'Quando questo file viene sostituito (da un caricamento, da un’app che lo salva, dal Finder o da Esplora file, da una modifica), il contenuto di prima resta qui.'],
  look: ['Preview', 'Anteprima'], download: ['Download', 'Scarica'], more: ['More', 'Altro'], close: ['Close', 'Chiudi'], cancel: ['Cancel', 'Annulla'],
  restore: ['Restore', 'Ripristina'], restore_q: ['Restore v{n}?', 'Ripristinare la v{n}?'],
  restore_t: ['The file gets back the content of v{n}. What it has now stays as a version: nothing is lost.', 'Il file riprende il contenuto della v{n}. Quello che ha ora resta come versione: non si perde niente.'],
  restored: ['v{n} restored', 'v{n} ripristinata'],
  keep: ['Keep for ever', 'Tieni per sempre'], unkeep: ['Stop keeping for ever', 'Non tenere più per sempre'],
  delete: ['Delete this version', 'Elimina questa versione'], delete_q: ['Delete v{n}?', 'Eliminare la v{n}?'], delete_ok: ['Delete', 'Elimina'],
  delete_t: ['It is deleted for ever and its space is freed at once.', 'Viene eliminata per sempre e il suo spazio si libera subito.'],
  deleted: ['v{n} deleted', 'v{n} eliminata'], load: ['The versions could not be loaded. Try again.', 'Non è stato possibile caricare le versioni. Riprova.'],
};

/** «Name (v3).ext»: how a version is called when it is downloaded or looked at. */
export const versionName = (name, n) => { const i = name.lastIndexOf('.'); return i > 0 ? `${name.slice(0, i)} (v${n})${name.slice(i)}` : `${name} (v${n})`; };

export function versionsDialog(x, o) {
  const { bytes, confirm, dialog, drop, empty, fail, h, icon, iconBtn, put, toast } = o.ui;
  const it = () => o.lang() === 'it';
  const w = (k, v = {}) => (TEXT[k] ? TEXT[k][it() ? 1 : 0] : k).replace(/\{(\w+)\}/g, (m, y) => v[y] ?? m);
  const when = (iso) => (iso ? new Date(iso).toLocaleString((o.lang() === 'it' ? 'it-IT' : 'en-GB'), { dateStyle: 'medium', timeStyle: 'short' }) : '—');
  const day = (iso) => new Date(iso).toLocaleDateString((o.lang() === 'it' ? 'it-IT' : 'en-GB'), { dateStyle: 'medium' });
  const pic = (url, k) => h('img', { src: url, alt: '', loading: 'lazy', onerror: (e) => e.currentTarget.replaceWith(icon(k.ic)) });
  // a small picture given at once, or later (made in the browser): the icon of the kind meanwhile
  const art = (s, k) => {
    if (!s) return icon(k.ic);
    if (typeof s === 'string') return pic(s, k);
    const el = icon(k.ic);
    Promise.resolve(s).then((u) => { if (u && el.parentNode) el.replaceWith(pic(u, k)); }, () => {});
    return el;
  };
  let live = o.live !== false;

  const box = h('div.verbox', h('sav-skeleton', { shape: 'rect', style: 'height:6rem' }));
  const d = dialog({ title: w('versions_of', { name: x.name }), width: '36rem', body: box, cls: 'verdlg', actions: [{ label: w('close') }] });
  const load = async () => {
    let r;
    try { r = await o.api('file.versions', undefined, { id: x.id }); } catch (e) { put(box, h('p.muted', w('load'))); fail(e); return; }
    live = live && !r.trashed;
    const c = r.current, kx = o.kind(x), small0 = o.current?.(x, c.at) || '';
    const cur = h('li.verrow.vercur',
      h('span.veric', art(small0, kx)),
      h('div.vertx', h('b', `v${c.n}`, ' ', h('sav-badge', { variant: 'primary', appearance: 'soft', pill: true }, w('current'))),
        h('small', [when(c.at), c.by ? w('by', { name: c.by }) : '', bytes(c.size), c.from ? w('from', { n: c.from }) : ''].filter(Boolean).join(' · '))));
    const rows = r.versions.map((v) => {
      const src = o.url(x.id, v.id, true);
      const k = o.kind({ name: v.name || x.name, mime: v.mime });
      // its small picture, if the server made one; a small image is its own picture
      const small = o.small ? o.small(v) : v.thumb ? o.url(x.id, v.id, false, true) : /^image\/(png|jpeg|gif|webp|avif)$/.test(v.mime) && v.size <= 3e6 ? src : '';
      const look = () => o.look({ id: `${x.id}@${v.id}`, name: versionName(v.name || x.name, v.n), mime: v.mime, size: v.size, updated: v.replaced, src, small },
        (close) => [h('small.muted', `v${v.n} · ${when(v.at)}${v.by ? ' · ' + w('by', { name: v.by }) : ''} · ${bytes(v.size)}`), h('span.grow'),
          live ? h('sav-button', { size: 'sm', icon: 'rotate-ccw', variant: 'primary', appearance: 'solid', onclick: () => { close(); restore(v); } }, w('restore')) : null,
          h('sav-button', { size: 'sm', icon: 'download', appearance: 'outline', variant: 'neutral', onclick: () => get(v) }, w('download'))], v);
      const more = drop(h('sav-button', { icon: 'ellipsis-vertical', label: w('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), () => [
        ['eye', w('look'), look],
        ['download', w('download'), () => get(v)],
        live ? ['rotate-ccw', w('restore'), () => restore(v)] : null,
        live ? '-' : null,
        live ? [v.keep ? 'pin-off' : 'pin', w(v.keep ? 'unkeep' : 'keep'), () => keep(v)] : null,
        live ? ['trash', w('delete'), () => remove(v), { danger: true }] : null,
      ].filter(Boolean), { placement: 'bottom-end', label: `v${v.n}` });
      return h('li.verrow',
        h('button.veric', { type: 'button', title: w('look'), 'aria-label': `${w('look')} v${v.n}`, onclick: look }, art(small, k)),
        h('div.vertx', h('b', `v${v.n}`, v.keep ? [' ', h('sav-badge', { variant: 'success', appearance: 'soft', pill: true }, w('kept'))] : null),
          h('small', [when(v.at), v.by ? w('by', { name: v.by }) : '', bytes(v.size), v.from ? w('from', { n: v.from }) : '', !v.keep && v.until ? w('until', { date: day(v.until) }) : ''].filter(Boolean).join(' · '))),
        live ? iconBtn('rotate-ccw', w('restore'), () => restore(v)) : null,
        more);
    });
    put(box, h('p.muted.small.verintro', w(live ? 'intro' : 'intro_trash', { days: r.days, max: r.max })), h('ul.verlist', { 'aria-label': w('list') }, cur, rows),
      rows.length ? null : empty('file-clock', w('none'), w(o.vault ? 'none_vault' : 'none_t')));
  };
  const get = (v) => o.down({ name: versionName(v.name || x.name, v.n), url: o.url(x.id, v.id), size: v.size, mime: v.mime }, v);
  const restore = async (v) => {
    if (!(await confirm(w('restore_q', { n: v.n }), w('restore_t', { n: v.n }), w('restore'), false))) return;
    try {
      const r = await o.api('version.restore', { id: x.id, v: v.id });
      toast(w('restored', { n: v.n }), 'success');
      o.changed?.(r, true);
      load();
    } catch (e) { fail(e); }
  };
  const keep = async (v) => {
    try { await o.api('version.keep', { id: x.id, v: v.id, keep: !v.keep }); load(); } catch (e) { fail(e); }
  };
  const remove = async (v) => {
    if (!(await confirm(w('delete_q', { n: v.n }), w('delete_t'), w('delete_ok')))) return;
    try {
      const r = await o.api('version.delete', { id: x.id, v: v.id });
      toast(w('deleted', { n: v.n }), 'success');
      o.changed?.(r, false);
      load();
    } catch (e) { fail(e); }
  };
  load();
  return d;
}

// how the window looks, the same in every app (added once to the page)
const CSS = `
.verintro { margin: 0 0 .8rem; }
.verlist { list-style: none; margin: 0; padding: 0; display: grid; }
.verrow { display: flex; align-items: center; gap: .75rem; padding: .55rem .2rem; border-bottom: 1px solid var(--sav-color-border); }
.verrow:last-child { border-bottom: 0; }
.veric { flex: none; width: 2.5rem; height: 2.5rem; border-radius: 8px; display: grid; place-items: center; overflow: hidden; background: var(--sav-color-surface-2); color: var(--sav-color-text-muted); font-size: 1.2rem; border: 0; padding: 0; font: inherit; }
button.veric { cursor: pointer; } button.veric:focus-visible { outline: 2px solid var(--sav-color-focus); outline-offset: 2px; }
.veric img { width: 100%; height: 100%; object-fit: cover; }
.vertx { flex: 1 1 auto; min-width: 0; display: grid; gap: .1rem; } .vertx small { color: var(--sav-color-text-muted); font-size: .8rem; overflow-wrap: anywhere; }
.vercur { background: color-mix(in srgb, var(--sav-color-primary) 6%, transparent); border-radius: 10px; border-bottom: 0; margin-bottom: .3rem; padding-inline: .5rem; }
.verbox sav-empty-state { margin-top: .6rem; }
.verlook { display: grid; gap: .8rem; } .verlook img, .verlook video { display: block; max-width: 100%; max-height: 70vh; margin: 0 auto; border-radius: 8px; }
.verlook .verbar { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; } .verlook .verbar .grow { flex: 1 1 auto; }
`;
if (typeof document !== 'undefined' && !document.getElementById('so-versions-css')) {
  const s = document.createElement('style');
  s.id = 'so-versions-css';
  s.textContent = CSS;
  document.head.append(s);
}
