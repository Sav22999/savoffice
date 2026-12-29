/**
 * Vault albums: albums whose photos are encrypted in this browser, in the Vault of SavDrive (the same Vault and the same PIN:
 * ../../savdrive/assets/vaultcore.js). Each one is a folder inside the folder "SavPhotos" of the Vault, so it is seen in
 * SavDrive too, and what SavDrive puts there shows here.
 *
 * - Locked, nothing of them can be seen: not on the page of the albums (only the place to unlock them), not in the photos,
 *   the people, the places, the memories or the search. The server never sees a name or a picture.
 * - Open, the photos are decrypted here: their small pictures are made here and kept only in the memory of this page,
 *   gone when the Vault locks. Nothing is looked for in them (faces, animals, kinds, copies, places, memories).
 * - A photo moved into a Vault album is encrypted and sent first, then the original is deleted for good (with its RAW when
 *   it has one): a copy in clear never stays behind, not even in the trash. Taken out again, it comes back as a new photo.
 * - It locks after some minutes without anything done, when the page closes, or when the person presses Lock; "Remember
 *   for 30 minutes" keeps it open meanwhile, and spares the PIN in every app that uses the Vault (vaultcore.js, remember).
 */
import { V, vaultSetup, subtle, keysOf, masterFrom, lock, lockNow, remember, recall, wish, onLock, touch, vapi, loadAll, kids, nodes, seal, plain, sendFile, getFile, thumbOf, canThumb } from '../../savdrive/assets/vaultcore.js';
import { vaultUi } from '../../savdrive/assets/vaultui.js';
import * as ui from './ui.js';
import { canDecode, decodeJpeg } from '../../assets/savoffice/decode.js';
import { bytes, btn, confirm, ctxAt, dialog, drop, dropBtn, chooser, empty, fail, h, icon, iconBtn, inApp, inner, primary, put, selBar, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { API, S, api, request } from './store.js';
import { commands, frame, go } from './account.js';
import { down } from './down.js';

vaultSetup({
  base: API, request: (url, opts) => request(url, { credentials: 'same-origin', ...opts }), csrf: () => S.csrf, lang: getLang, chunk: () => S.config.chunk,
  autoMin: () => 10, onAutoLock: () => toast(t('va_locked_auto'), 'neutral'), unreadable: () => t('va_unreadable'),
  cancelUpload: (id) => api('upload.cancel', { id }).catch(() => {}),
});

S.vaultLock = lockNow;
/** The Vault made, its PIN and its recovery password changed, without going to SavDrive. */
const vaults = vaultUi(ui, { lang: getLang, email: () => S.user?.email || '' });
const ROOT = 'SavPhotos'; // the folder of the Vault that holds the Vault albums (one folder each)
let state = null; // vault.state, read when it is opened
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isMedia = (x) => x.kind === 'file' && (/^(image|video)\//.test(x.mime) || canThumb(x));
const root = () => kids(null).find((x) => x.kind === 'folder' && x.name === ROOT) || null;
/** The Vault albums (open Vault only), by name. */
export const vaultAlbums = () => { const r = root(); return r ? kids(r.id).filter((x) => x.kind === 'folder').sort((a, b) => a.name.localeCompare(b.name, getLang(), { numeric: true })) : []; };
const RAW = /\.(dng|cr2|cr3|crw|nef|nrw|arw|srf|sr2|raf|orf|rw2|rwl|pef|srw|3fr|iiq|x3f|erf|kdc|mrw|raw)$/i;
const base = (n) => n.replace(/\.[^.]+$/, '').toLowerCase();
const isMain = (x) => /\.(jpe?g|heic|heif)$/i.test(x.name);
/** The RAW kept with a JPEG or HEIC (same name, same album): shown as one photo, as SavPhotos does. */
const rawsOf = (x) => (isMain(x) ? kids(x.parent).filter((y) => y.kind === 'file' && RAW.test(y.name) && base(y.name) === base(x.name)) : []);
const withRaws = (list) => [...new Set(list.flatMap((x) => [x, ...rawsOf(x)]))];
const photosOf = (id) => {
  const all = kids(id).filter(isMedia), mains = new Set(all.filter(isMain).map((x) => base(x.name)));
  return all.filter((x) => !(RAW.test(x.name) && mains.has(base(x.name)))).sort((a, b) => (b.modified || 0) - (a.modified || 0) || a.name.localeCompare(b.name));
};
export const isOpen = () => !!V.K;

/**
 * Opens the Vault with its PIN (a dialog), or without it when it is remembered: true when it is open. Without a Vault yet, it
 * is made here. quiet: only when it is remembered, without asking or saying anything.
 */
export async function unlock(quiet = false) {
  if (V.K) return true;
  if (!subtle) { if (!quiet) toast(t('va_no_crypto'), 'danger'); return false; }
  const r = await recall();
  if (quiet && !r) return false;
  let st;
  try { st = await vapi('vault.state'); } catch (e) { r?.mk.fill(0); if (!quiet) fail(e); return false; }
  const openWith = async (mk, keep, until = 0) => {
    try { V.K = await keysOf(mk); V.rememberUntil = until; if (keep) await remember(mk); } finally { mk.fill(0); }
    touch();
    // whoever opens the Vault stops a reset asked by somebody who had lost both the PIN and the recovery password
    if (st.reset) await vapi('vault.keep', {}).catch(() => {});
    state = st;
    await loadAll();
  };
  if (r) { try { await openWith(r.mk, false, r.until); return true; } catch (e) { lock(); if (!quiet) fail(e); return false; } }
  if (!st.setup) {
    // no Vault yet: made right here, the same of every app of SavOffice (../../savdrive/assets/vaultui.js)
    await vaults.setupDialog({ why: t('va_setup_text'), opened: async (mk, until) => { st = await vapi('vault.state'); await openWith(mk, false, until); } });
    return V.K ? true : unlock(true);
  }
  // the fingerprint or the passkey, where this device has one (../../savdrive/assets/vaultkeys.js); closed, the PIN
  if (await vaults.openNow(st, (mk) => openWith(mk, wish()))) return true;
  const digits = [6, 8].includes(st.key?.digits) ? st.key.digits : 6;
  return new Promise((res) => {
    let ok = false;
    const field = () => { const f = h('sav-otp.vapin', { label: t('va_pin'), length: digits, type: 'numeric', mask: true }); f.addEventListener('sav-complete', () => d.primary?.click()); return f; };
    let pin;
    const keep = h('sav-switch', { checked: wish() || null }, t('va_remember'));
    const wrong = h('sav-alert', { variant: 'danger', hidden: true }, t('va_wrong'));
    const d = dialog({
      title: t('va_unlock_title'), width: '26rem', cls: 'vadlg',
      body: h('div.vask', h('p', t('va_unlock_text', { n: digits })), (pin = field()), keep, h('div.vways', vaults.quick(st, async (mk) => { wish(!!keep.checked); await openWith(mk, keep.checked); ok = true; d.hide(); }), btn(t('va_forgot'), { size: 'sm', appearance: 'ghost', icon: 'key', onclick: () => { d.hide(); setTimeout(() => vaults.newPin({ forgot: true }), 300); } })), wrong),
      actions: [{ label: t('cancel') }, {
        label: t('va_unlock'), primary: true, icon: 'unlock', run: async () => {
          if (!new RegExp(`^\\d{${digits}}$`).test(pin.value || '')) return false;
          const mk = await masterFrom(st, pin.value);
          if (!mk) { await sleep(800); wrong.hidden = false; const f = field(); pin.replaceWith(f); pin = f; setTimeout(() => pin.focus?.(), 30); return false; }
          wish(!!keep.checked);
          await openWith(mk, keep.checked);
          ok = true;
          return undefined;
        },
      }],
      onclose: () => res(ok),
    });
    setTimeout(() => pin.focus?.(), 120);
  });
}
/** The pages of the Vault: going from one to another keeps it open. */
const vaultPlace = () => location.hash === '#/vault' || location.hash.startsWith('#/valbum/');
/** Leaving the Vault albums (for a page that does not show them): it locks, unless it was remembered for 30 minutes. */
export const leaveVault = () => setTimeout(() => { if (V.K && !V.rememberUntil && !vaultPlace()) lock(); }, 0);

/** A folder of the Vault made with this name (inside parent). */
async function newFolder(name, parent) {
  const r = await vapi('vault.folder', { parent: parent || null, meta: await seal({ n: name }) });
  const x = await plain(r.item);
  nodes.set(x.id, x);
  return x;
}
const ensureRoot = async () => root() || newFolder(ROOT, null);
const cleanName = (v) => v.trim().replace(/[\\/\x00-\x1f]/g, '_').slice(0, 120);
function nameDialog(title, value, okLabel) {
  return new Promise((res) => {
    let out = null;
    const i = h('sav-input', { label: t('album_name'), value, maxlength: 120, autofocus: true });
    dialog({ title, width: '26rem', body: i, actions: [{ label: t('cancel') }, { label: okLabel, primary: true, run: () => { const v = cleanName(i.value || ''); if (!v) return false; out = v; return undefined; } }], onclose: () => res(out) });
  });
}
/** A new Vault album (asks its name): the folder, or null. */
export async function newVaultAlbum() {
  if (!(await unlock())) return null;
  const name = await nameDialog(t('va_new'), '', t('create'));
  if (!name) return null;
  if (vaultAlbums().some((a) => a.name.toLowerCase() === name.toLowerCase())) { toast(t('va_exists'), 'danger'); return null; }
  try { return await newFolder(name, (await ensureRoot()).id); } catch (e) { fail(e); return null; }
}
async function renameVaultAlbum(a) {
  const name = await nameDialog(t('rename'), a.name, t('save'));
  if (!name || name === a.name) return false;
  try { await vapi('vault.rename', { id: a.id, meta: await seal({ n: name }) }); a.name = name; return true; } catch (e) { fail(e); return false; }
}
async function deleteVaultAlbum(a) {
  const n = photosOf(a.id).length;
  if (!(await confirm(t('va_delete_q', { name: a.name }), t(n === 0 ? 'va_delete_t0' : n === 1 ? 'va_delete_t1' : 'va_delete_t', { n }), t('delete_forever')))) return false;
  try { await vapi('vault.delete', { ids: [a.id] }); for (const y of [a, ...kids(a.id)]) nodes.delete(y.id); return true; } catch (e) { fail(e); return false; }
}
async function deletePhotos(shown) {
  const list = withRaws(shown);
  if (!(await confirm(t('delete_forever'), t(shown.length === 1 ? 'va_del_photos_1' : 'va_del_photos', { n: shown.length }), t('delete_forever')))) return false;
  try { await vapi('vault.delete', { ids: list.map((x) => x.id) }); for (const x of list) nodes.delete(x.id); toast(t('va_deleted', { n: shown.length }), 'success'); return true; } catch (e) { fail(e); return false; }
}

/** A progress at the bottom while photos are encrypted or decrypted (it can be stopped between two photos). */
function progress(label) {
  const ctl = new AbortController(), bar = h('sav-progress-bar', { value: 0, max: 100, 'aria-label': label });
  const tt = toast(label, 'neutral', { duration: 0, closable: false, icon: 'lock' });
  tt?.append?.(h('div.vaprog', bar, h('sav-button', { size: 'sm', appearance: 'outline', variant: 'neutral', onclick: () => ctl.abort() }, t('cancel'))));
  return { signal: ctl.signal, set: (v) => { bar.value = Math.round(v * 100); }, done: () => tt?.remove?.() };
}

/**
 * Photos of SavPhotos moved into a Vault album (chosen, or a new one): encrypted and sent, then the originals (with their
 * RAW) deleted for good. after(ids moved) when done.
 */
export async function moveToVault(items, after) {
  if (!items.length || !(await unlock())) return;
  const target = await chooseAlbum(items.length);
  if (!target) return;
  if (!(await confirm(t('va_move_q', { n: items.length, name: target.name }), t('va_move_t'), t('va_move_go')))) return;
  let files;
  try { files = (await api('photos.vault.files', { ids: items.map((x) => x.id) })).files; } catch (e) { fail(e); return; }
  const total = files.reduce((n, f) => n + f.size, 0) || 1;
  const p = progress(t('va_moving', { name: target.name }));
  const sent = new Set(), failedOf = new Set();
  let doneB = 0;
  try {
    for (const f of files) {
      if (p.signal.aborted || failedOf.has(f.of)) continue;
      try {
        const res = await request(`${API}?r=file.get&id=${encodeURIComponent(f.id)}`, { credentials: 'same-origin', cache: 'no-store' });
        if (!res.ok) throw Object.assign(new Error('not_found'), { code: 'not_found' });
        const blob = await res.blob();
        const it = items.find((x) => x.id === f.of);
        const when = it?.t ? Date.parse(String(it.t).replace(' ', 'T') + 'Z') || Date.now() : Date.now();
        const r = await sendFile(new File([blob], f.name, { type: f.mime || blob.type, lastModified: when }), target.id, {}, state);
        if (r.item) nodes.set(r.item.id, { id: r.item.id, kind: 'file', parent: target.id, name: r.item.name, mime: r.item.mime, size: r.item.size, csize: r.item.csize, seg: r.item.seg, key: r.item.key, modified: r.item.modified, created: r.item.created, updated: r.item.updated });
        sent.add(f.id);
      } catch (e) { failedOf.add(f.of); fail(e); }
      doneB += f.size;
      p.set(doneB / total);
    }
    // the originals go for good only for the photos whose every file is safe in the Vault
    const okPhotos = items.map((x) => x.id).filter((id) => !failedOf.has(id) && files.filter((f) => f.of === id).every((f) => sent.has(f.id)));
    const gone = files.filter((f) => okPhotos.includes(f.of)).map((f) => f.id);
    if (gone.length) {
      await api('node.trash', { ids: gone });
      await api('node.delete', { ids: gone });
    }
    if (okPhotos.length) toast(t('va_moved', { n: okPhotos.length, name: target.name }), 'success', { duration: 6000 });
    after?.(okPhotos);
  } catch (e) { fail(e); } finally { p.done(); leaveVault(); }
}
/** The Vault album to move photos into: one of them, or a new one. */
function chooseAlbum(n) {
  return new Promise((res) => {
    let out = null;
    const list = vaultAlbums();
    const rows = h('div.alist', list.length ? list.map((a) => h('button.arow', { type: 'button', onclick: () => { out = a; d.hide(); } }, h('span.acov.vacov', icon('lock')), h('span.grow', h('b', a.name), h('small', t('n_photos', { n: photosOf(a.id).length })))))
      : h('p.muted', t('va_none_yet')));
    const d = dialog({ title: t(n === 1 ? 'va_move_one' : 'va_move_n', { n }), width: '28rem', body: rows,
      actions: [{ label: t('cancel') }, { label: t('va_new'), icon: 'plus', run: async () => { const a = await newVaultAlbum(); if (!a) return false; out = a; return undefined; } }], onclose: () => res(out) });
  });
}
/** Photos of the Vault taken out: decrypted here and sent back to SavPhotos as new photos, then gone from the Vault. */
async function moveOut(shown, after) {
  const list = withRaws(shown);
  if (!(await confirm(t('va_out_q', { n: shown.length }), t('va_out_t'), t('va_out_go'), false))) return;
  const { sendNow } = await import('./upload.js');
  const total = list.reduce((n, x) => n + x.size, 0) || 1;
  const p = progress(t('va_taking_out'));
  const done = [];
  let doneB = 0;
  try {
    for (const x of list) {
      if (p.signal.aborted) break;
      try {
        const blob = await getFile(x, { signal: p.signal });
        await sendNow(new File([blob], x.name, { type: x.mime || blob.type, lastModified: x.modified || Date.now() }));
        done.push(x);
      } catch (e) { if (e.name !== 'AbortError') fail(e); }
      doneB += x.size;
      p.set(doneB / total);
    }
    if (done.length) {
      await vapi('vault.delete', { ids: done.map((x) => x.id) });
      for (const x of done) nodes.delete(x.id);
      toast(t('va_out_done', { n: done.filter((x) => shown.includes(x)).length }), 'success');
    }
  } catch (e) { fail(e); } finally { p.done(); after?.(done); }
}
/** A photo, decrypted here: in the panel of the downloads, which forgets it as soon as it is saved. */
const download = (x) => down({ name: x.name, size: x.size, video: x.mime.startsWith('video/'), make: (o) => getFile(x, o) });

/** A small picture of a Vault photo: made here when it comes near the screen (nothing while locked). */
const seen = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { seen.unobserve(e.target); e.target._load?.(); } }, { rootMargin: '300px' }) : null;
function tile(x, onOpen, extra = null) {
  const box = h('span.vatile', h('sav-skeleton', { shape: 'rect', style: 'width:100%;height:100%' }));
  box._load = async () => {
    const u = await thumbOf(x).catch(() => null);
    if (!box.isConnected && !u) return;
    put(box, u ? h('img', { src: u, alt: '', decoding: 'async' }) : h('span.vanoimg', icon(x.mime.startsWith('video/') ? 'film' : 'image')), x.mime.startsWith('video/') ? h('span.vaplay', icon('play')) : null);
  };
  if (seen) seen.observe(box); else box._load();
  return h('button.vacell', { type: 'button', 'aria-label': x.name, onclick: (e) => onOpen(x, e) }, box, extra);
}

/** The Vault, a section of its own (#/vault): locked, only the way to open it (and nothing of what is inside); open, its albums. */
export async function vaultPage(rootEl) {
  const head = h('div.dhead'), body = h('div.dbody'), main = h('main.hmain.dmain', head, body);
  frame(rootEl, 'vault', main, { cls: 'photos' });
  document.title = t('vault') + ' – SavPhotos';
  let alive = true, none = false;
  const open = async () => { if (await unlock()) none = false; draw(); };
  const add = async () => { if (await newVaultAlbum()) draw(); };
  const lockIt = () => { lockNow(); toast(t('va_locked_now'), 'neutral'); };
  const draw = () => {
    if (!alive) return;
    if (!V.K) {
      commands([t('vault'), [['unlock', t(none ? 'va_create' : 'va_unlock'), open]]]);
      put(head, h('h1', t('vault')), h('span.grow'));
      put(body, h('div.dempty', none ? empty('lock', t('va_none'), t('va_setup_text'), primary(t('va_create'), { icon: 'lock', onclick: open }))
        : empty('lock', t('va_locked'), t('va_locked_t'), primary(t('va_unlock'), { icon: 'unlock', onclick: open }))));
      return;
    }
    const list = vaultAlbums();
    const until = V.rememberUntil ? new Date(V.rememberUntil).toLocaleTimeString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { hour: '2-digit', minute: '2-digit' }) : '';
    commands([t('vault'), [['plus', t('va_new'), add], ['lock', t('va_lock'), lockIt]]]);
    put(head, h('h1', t('vault')), until && !inApp() ? h('sav-badge.vauntil', { variant: 'neutral', appearance: 'soft', pill: true }, icon('clock'), t('va_until', { time: until })) : null, h('span.grow'),
      iconBtn('lock', t('va_lock'), lockIt),
      dropBtn('settings', t('va_settings'), () => [until && inApp() ? { head: t('va_until', { time: until }) } : null, { head: t('va_one') }, ['key', t('va_change_pin'), () => vaults.newPin()], ['refresh-cw', t('va_new_rec'), () => vaults.newRecoveryPassword()], ['fingerprint', t('va_keys'), () => vaults.keys()]], { caret: false, placement: 'bottom-end' }),
      inApp() && !list.length ? null : btn(h('span.lbl', t('va_new')), { icon: 'plus', size: 'sm', label: t('va_new'), onclick: add }));
    put(body, list.length ? h('div.dgrid.albums.vagrid', { role: 'list' }, list.map((a) => card(a)))
      : h('div.dempty', empty('lock', t('va_no_albums'), t('va_empty'), primary(t('va_new'), { icon: 'plus', onclick: add }))));
  };
  function card(a) {
    const ph = photosOf(a.id), cover = ph.find((x) => canThumb(x));
    const menu = () => [{ head: a.name }, ['folder-open', t('open'), () => go('#/valbum/' + a.id)], '-', ['pencil', t('rename'), async () => { if (await renameVaultAlbum(a)) draw(); }], '-', ['trash-2', t('va_delete'), async () => { if (await deleteVaultAlbum(a)) draw(); }, { danger: true }]];
    const more = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), menu, { placement: 'bottom-end', label: a.name });
    more.addEventListener('click', (e) => e.stopPropagation());
    const stage = h('div.dthumb.albstage.vastage', cover ? tile(cover, () => go('#/valbum/' + a.id)) : h('span.noimg', icon('lock')), h('span.valockchip', icon('lock')));
    return h('div.dcard.albc.vacard', { role: 'listitem', tabindex: '0', 'aria-label': a.name, onclick: (e) => { if (!e.target.closest('sav-dropdown')) go('#/valbum/' + a.id); }, onkeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) go('#/valbum/' + a.id); }, oncontextmenu: (e) => { e.preventDefault(); ctxAt(e.clientX, e.clientY, menu(), { label: a.name }); } },
      stage, h('div.dinfo', h('div.dname', h('b', a.name), h('small', t(ph.length === 1 ? 'n_photos_1' : 'n_photos', { n: ph.length }))), more));
  }
  onLock.add(draw);
  draw();
  // remembered for 30 minutes: it opens by itself; none yet: the page says so, and makes it
  if (!V.K) unlock(true).then(async (ok) => { if (!ok && subtle) none = !(await vapi('vault.state')).setup; draw(); }).catch(() => {});
  return () => { alive = false; onLock.delete(draw); leaveVault(); };
}

/** The page of a Vault album (#/valbum/<id>): its photos decrypted here, or the PIN first. */
export async function vaultAlbumPage(rootEl, id) {
  const head = h('div.dhead'), body = h('div.dbody'), main = h('main.hmain.dmain', head, body);
  frame(rootEl, 'vault', main, { cls: 'photos' });
  const sel = new Set(), choose = chooser(sel, () => draw());
  let alive = true;
  const album = () => nodes.get(id);
  const draw = () => {
    if (!alive) return;
    document.title = (album()?.name || t('va_title')) + ' – SavPhotos';
    if (!V.K) {
      put(head, inApp() ? inner('#/vault', t('va_title')) : h('sav-breadcrumb.crumbs', h('sav-breadcrumb-item', { href: '#/vault' }, t('vault')), h('sav-breadcrumb-item', t('va_title'))));
      put(body, h('div.dempty', empty('lock', t('va_locked'), t('va_locked_t'), primary(t('va_unlock'), { icon: 'unlock', onclick: async () => { if (await unlock()) draw(); } }))));
      return;
    }
    const a = album();
    if (!a) { go('#/vault'); return; }
    const list = photosOf(a.id);
    for (const s of [...sel]) if (!nodes.has(s)) sel.delete(s);
    commands([t('va_title'), [['plus', t('add_photos'), () => go('#/')], ['lock', t('va_lock'), () => lockNow()]]]);
    choose.mark(rootEl.firstElementChild);
    if (choose.on) {
      const chosen = list.filter((x) => sel.has(x.id));
      put(head, selBar(() => choose.clear(), t(sel.size === 1 ? 'n_chosen_1' : 'n_selected', { n: sel.size }), inApp() && sel.size < list.length ? iconBtn('square-check', t('select_all'), () => { list.forEach((x) => sel.add(x.id)); draw(); }) : null, !sel.size ? null : [
        iconBtn('image-up', t('va_out'), () => moveOut(chosen, () => { sel.clear(); draw(); })),
        iconBtn('trash-2', t('delete_forever'), async () => { if (await deletePhotos(chosen)) { sel.clear(); draw(); } })]));
    } else {
      put(head, inApp() ? inner('#/vault', a.name) : h('sav-breadcrumb.crumbs', h('sav-breadcrumb-item', { href: '#/vault' }, t('vault')), h('sav-breadcrumb-item', a.name)),
        inApp() ? null : h('sav-badge.vaenc', { variant: 'success', appearance: 'soft', pill: true, title: t('va_enc_t') }, icon('lock'), t('va_enc')), h('span.grow'),
        inApp() && list.length ? iconBtn('square-check', t('select'), () => choose.start()) : null, iconBtn('lock', t('va_lock'), () => { lockNow(); toast(t('va_locked_now'), 'neutral'); }));
    }
    if (!list.length) { put(body, h('div.dempty', empty('lock', t('va_album_empty'), t('va_album_empty_t')))); return; }
    put(body, h('p.muted.vanote', icon('lock'), t('va_note')), h('div.vawall', { role: 'list' }, list.map((x, i) => {
      const pick = h('sav-checkbox.pick', { checked: sel.has(x.id) || null, 'aria-label': t('select_item', { name: x.name }) });
      pick.addEventListener('click', (e) => e.stopPropagation());
      pick.addEventListener('change', () => { if (pick.checked) sel.add(x.id); else sel.delete(x.id); draw(); });
      const c = tile(x, (y, e) => { if (choose.ended()) return; if (choose.on || e.metaKey || e.ctrlKey) { if (sel.has(y.id)) sel.delete(y.id); else sel.add(y.id); draw(); return; } view(list, i, () => draw()); }, pick);
      c.classList.toggle('on', sel.has(x.id));
      c.addEventListener('pointerdown', (e) => choose.down(e));
      c.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (choose.hold(x.id)) return;
        // on one of many chosen: what the bar of the selection does, for all of them
        if (sel.has(x.id) && sel.size > 1) {
          const chosen = list.filter((y) => sel.has(y.id));
          return ctxAt(e.clientX, e.clientY, [{ head: t(chosen.length === 1 ? 'n_chosen_1' : 'n_selected', { n: chosen.length }) }, ['image-up', t('va_out'), () => moveOut(chosen, () => { sel.clear(); draw(); })], '-',
            ['trash-2', t('delete_forever'), async () => { if (await deletePhotos(chosen)) { sel.clear(); draw(); } }, { danger: true }], '-', ['x', t('clear_sel'), () => { sel.clear(); draw(); }]], { label: t(chosen.length === 1 ? 'n_chosen_1' : 'n_selected', { n: chosen.length }) });
        }
        ctxAt(e.clientX, e.clientY, [{ head: x.name }, ['folder-open', t('open'), () => view(list, i, () => draw())], '-', ['image-up', t('va_out'), () => moveOut([x], () => draw())], ['download', t('download'), () => download(x)], '-', ['trash-2', t('delete_forever'), async () => { if (await deletePhotos([x])) draw(); }, { danger: true }]], { label: x.name });
      });
      return c;
    })));
  };
  onLock.add(draw);
  if (!V.K) await unlock();
  draw();
  return () => { alive = false; onLock.delete(draw); leaveVault(); };
}

/** A photo of the Vault, large: decrypted here (from memory), the one before and after with the arrows. */
function view(list, i, changed) {
  let url = '', cur = i, token = 0;
  const stage = h('div.vavstage'), info = h('div.vavinfo');
  const d = dialog({ title: '', width: '96vw', cls: 'vaview', body: [stage, info], onclose: () => { if (url) URL.revokeObjectURL(url); removeEventListener('keydown', keys); changed?.(); } });
  // the right click on the photo: what its bar does, and the one before and after
  d.addEventListener('contextmenu', (e) => {
    if (!stage.contains(e.target) && !info.contains(e.target)) return;
    e.preventDefault();
    const x = list[cur];
    ctxAt(e.clientX, e.clientY, [cur > 0 ? ['chevron-left', t('previous'), () => step(-1)] : null, cur < list.length - 1 ? ['chevron-right', t('next'), () => step(1)] : null, cur > 0 || cur < list.length - 1 ? '-' : null,
      ['image-up', t('va_out'), () => moveOut([x], (done) => { if (done.length) d.hide(); })], ['download', t('download'), () => download(x)], '-',
      ['trash-2', t('delete_forever'), async () => { if (await deletePhotos([x])) d.hide(); }, { danger: true }]], { label: x.name });
  });
  const keys = (e) => { if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); };
  addEventListener('keydown', keys);
  const step = (k) => { const n = cur + k; if (n >= 0 && n < list.length) { cur = n; show(); } };
  async function show() {
    const x = list[cur], my = ++token;
    d.setAttribute('label', x.name);
    put(stage, h('sav-spinner'), cur > 0 ? h('button.vanav.prev', { type: 'button', 'aria-label': t('previous'), onclick: () => step(-1) }, icon('chevron-left')) : null, cur < list.length - 1 ? h('button.vanav.next', { type: 'button', 'aria-label': t('next'), onclick: () => step(1) }, icon('chevron-right')) : null);
    put(info, h('small.muted', `${cur + 1} / ${list.length} · ${bytes(x.size)}`), h('span.grow'), h('sav-badge', { variant: 'success', appearance: 'soft', pill: true }, icon('lock'), t('va_local')),
      btn(h('span.lbl', t('download')), { size: 'sm', icon: 'download', label: t('download'), onclick: () => download(x) }),
      btn(h('span.lbl', t('va_out')), { size: 'sm', icon: 'image-up', label: t('va_out'), onclick: () => moveOut([x], (done) => { if (done.length) d.hide(); }) }),
      btn(h('span.lbl', t('delete_forever')), { size: 'sm', icon: 'trash-2', label: t('delete_forever'), variant: 'danger', appearance: 'outline', onclick: async () => { if (await deletePhotos([x])) d.hide(); } }));
    try {
      let blob = await getFile(x);
      if (canDecode(x.mime, x.name)) blob = await decodeJpeg(blob, x.mime, x.name, 3000); // HEIC, TIFF: read here
      if (my !== token || !d.isConnected) return;
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(blob);
      stage.querySelector('sav-spinner')?.replaceWith(x.mime.startsWith('video/') ? h('video.vavmedia', { src: url, controls: true, playsinline: true }) : h('img.vavmedia', { src: url, alt: x.name }));
    } catch (e) { if (my === token) stage.querySelector('sav-spinner')?.replaceWith(empty('alert-triangle', x.name, String(e.code || e.message))); }
  }
  // a finger moves to the one before or after
  let from = null;
  stage.addEventListener('touchstart', (e) => { from = e.touches.length === 1 && !e.target.closest('video') ? e.touches[0] : null; }, { passive: true });
  stage.addEventListener('touchend', (e) => { if (!from) return; const at = e.changedTouches[0], dx = at.clientX - from.clientX; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(at.clientY - from.clientY)) step(dx < 0 ? 1 : -1); from = null; });
  onLock.add(function gone() { onLock.delete(gone); d.hide(); });
  show();
}
