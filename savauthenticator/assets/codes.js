/**
 * The codes (#/, #/favourites, #/trash): a card for each one, as the cards of SavDrive. Its code changes on its own, with
 * a ring that empties until the next one; a press copies it. Locked, the page asks for the PIN of the Vault (once, then a
 * button), or says what is missing (no Vault yet, SavDrive not active, no connection).
 *   order: by name (default), the newest first, used most (counted only in this browser)
 *   Settings › Codes: codes hidden until pressed, the next code shown in the last seconds
 */
import { codeAt, fold, left, pretty, step } from './otp.js';
import { btn, confirm, dialog, drop, empty, errText, fail, h, hue, iconBtn, primary, put, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { S, counts, loadRaw, markUsed, now, used } from './store.js';
import { commands, go, prefs, setPrefs } from './account.js';
import { frame, head } from './shell.js';
import { deleteCodes, emptyTrash, foreign, isOpen, lock, openAll, putCode, trashCodes, unlock, vaultError, vaultForm } from './vault.js';
import { ADD, addButtons, editor, qrDialog } from './add.js';

/** The orders of the list: by hand, by name both ways, by when added both ways, most used first. */
export const SORTS = ['manual', 'az', 'za', 'new', 'old', 'used'];
const SORT_ICON = { manual: 'grip-vertical', az: 'arrow-down-a-z', za: 'arrow-down-z-a', new: 'clock-arrow-down', old: 'clock-arrow-up', used: 'flame' };
/** The order chosen (the names of the first version: name, added). */
export const sortOf = (pr) => ({ name: 'az', added: 'new' }[pr.sort] || (SORTS.includes(pr.sort) ? pr.sort : 'az'));

const TITLES = { codes: 'nav_codes', favs: 'nav_favs', trash: 'nav_trash' };
let asked = false; // the PIN asked once by itself on this page; then only with the button

/** The name of a code, and its second line. */
const nameOf = (c) => c.issuer || c.account || t('no_name');
const subOf = (c) => (c.issuer ? c.account : '');
/** The letter of a code on its colour (from its name): codes are found again at a glance. */
const badge = (c) => { const n = nameOf(c); return h('span.cav', { style: `--h:${hue(fold(c.issuer || c.account))}`, 'aria-hidden': 'true' }, [...n.trim()][0]?.toUpperCase() || '?'); };

export async function codesScreen(root, place = 'codes') {
  const main = frame(root, place);
  document.title = t(TITLES[place]) + ' – SavAuthenticator';
  const box = h('div.codesp');
  main.append(box);
  let timer = 0, cards = [], gone = false;
  const p = () => prefs();

  // ---------------------------------------------------------------- the list
  const visible = () => {
    const q = fold(S.homeQ || '');
    const list = [...S.items.values()].filter((x) => (place === 'trash' ? !!x.trashed : !x.trashed) && (place !== 'favs' || x.code?.fav)
      && (!q || (x.code && fold(`${x.code.issuer} ${x.code.account} ${x.code.note}`).includes(q))));
    const by = sortOf(p());
    const name = (x) => (x.code ? fold(nameOf(x.code) + ' ' + subOf(x.code)) : '~');
    const az = (a, b) => name(a).localeCompare(name(b), getLang(), { numeric: true });
    const added = (a, b) => String(a.created).localeCompare(String(b.created)) || az(a, b);
    if (place === 'trash') return list.sort((a, b) => String(b.trashed).localeCompare(String(a.trashed)));
    if (by === 'za') return list.sort((a, b) => az(b, a));
    if (by === 'new') return list.sort((a, b) => added(b, a));
    if (by === 'old') return list.sort(added);
    if (by === 'used') return list.sort((a, b) => used(b.uid)[0] - used(a.uid)[0] || used(b.uid)[1] - used(a.uid)[1] || az(a, b));
    if (by === 'manual') {
      // the order dragged by hand; codes added since go at the end, the oldest first
      const at = new Map((p().order || []).map((u, i) => [u, i]));
      return list.sort((a, b) => (at.get(a.uid) ?? 1e9) - (at.get(b.uid) ?? 1e9) || added(a, b));
    }
    return list.sort(az);
  };

  /**
   * A code dragged to another place: the new order of the codes on screen (perhaps only the favourites, or those found)
   * goes into the order of all of them, each in a place one of them had.
   */
  function reorder(ids) {
    const all = [...S.items.values()].filter((x) => !x.trashed);
    const at = new Map((p().order || []).map((u, i) => [u, i]));
    all.sort((a, b) => (at.get(a.uid) ?? 1e9) - (at.get(b.uid) ?? 1e9) || String(a.created).localeCompare(String(b.created)));
    const moved = new Set(ids);
    let k = 0;
    const order = all.map((x) => (moved.has(x.uid) ? ids[k++] : x.uid));
    setPrefs({ order }).catch(fail);
  }

  /** Copies the code of a card (and shows it, if codes are hidden until pressed). */
  async function copy(card) {
    const x = card.x;
    card.reveal();
    const code = await codeAt(x.code, now());
    try { await navigator.clipboard.writeText(code); } catch { toast(pretty(code), 'neutral'); return; }
    toast(t('code_copied', { name: nameOf(x.code) }), 'success', { icon: 'copy' });
    markUsed(x.uid);
    // on the card itself too: a ring that follows its corners, and «Copied» in the place of the code for a moment (over
    // it, in the same room: the cards keep their size)
    const el = card.el, num = el.querySelector('.cnum');
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
    clearTimeout(el._copied);
    let tag = num?.querySelector('.ccopied');
    if (num && !tag) { tag = h('span.ccopied', { role: 'status' }, h('sav-icon', { name: 'check', 'aria-hidden': 'true' }), t('copied')); num.append(tag); }
    num?.classList.add('copied');
    el._copied = setTimeout(() => { el.classList.remove('flash'); num?.classList.remove('copied'); setTimeout(() => { if (!num?.classList.contains('copied')) tag?.remove(); }, 250); }, 1400);
  }

  /** One card: its code, its ring, its menu. Its right click and a long press show the items of its ⋮ menu where the pointer
   *  is (SavOffice.context finds the ⋮ of the card), as on the cards of the other apps. */
  function card(x) {
    if (x.bad) {
      return { x, el: h('sav-card.code.bad', { appearance: 'outlined' }, h('div.cin', h('span.cav', '!'), h('div.cmeta', h('b', t('bad_code')), h('small', t('bad_code_t'))),
        drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm' }), [['trash', t('delete'), () => toTrash([x])]], { placement: 'bottom-end' }))), tick() {}, reveal() {} };
    }
    const c = x.code, hidden = () => !!p().hide && place !== 'trash';
    const val = h('span.cval', { class: c.type !== 'steam' && c.digits > 6 ? 'cval long' : 'cval' }), next = h('small.cnext', { hidden: true }), ring = h('sav-progress-ring.cring', { value: 100, label: t('ring_left') }, h('span.csec'));
    const sec = ring.firstChild;
    let shownStep = -1, open = 0, nextStep = -1;
    const hotpNext = async () => { try { await putCode({ ...c, counter: c.counter + 1 }, x); toast(t('hotp_done'), 'success'); } catch (e) { fail(e); } };
    const menu = () => (x.trashed
      ? [['rotate-ccw', t('restore'), () => restore([x])], '-', ['trash-2', t('delete_forever'), () => forever([x]), { danger: true }]]
      : [['copy', t('copy_code'), () => copy(self)], c.type === 'hotp' ? ['refresh-cw', t('hotp_next'), hotpNext] : null, ['pencil', t('edit'), () => editor(x)], [c.fav ? 'star-off' : 'star', t(c.fav ? 'unstar' : 'star_add'), () => star(x)], ['qr-code', t('show_qr'), () => qrDialog(x)], '-', ['trash', t('delete'), () => toTrash([x])]]);
    const more = drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), appearance: 'ghost', variant: 'neutral', square: true, size: 'sm', class: 'cmore' }), menu, { placement: 'bottom-end', label: nameOf(c) });
    more.addEventListener('click', (e) => e.stopPropagation());
    const hotpBtn = c.type === 'hotp' && !x.trashed ? iconBtn('refresh-cw', t('hotp_next'), hotpNext, { class: 'chotp' }) : null;
    if (hotpBtn) { hotpBtn.classList.add('chotp'); hotpBtn.addEventListener('click', (e) => e.stopPropagation()); }
    const el = h('sav-card.code', { appearance: 'outlined', interactive: !x.trashed || null, role: x.trashed ? null : 'button', tabindex: x.trashed ? null : 0, 'aria-label': x.trashed ? null : t('copy_of', { name: nameOf(c) }), 'data-uid': x.uid },
      h('div.cin', badge(c), h('div.cmeta', h('b', h('span.cname', nameOf(c)), c.fav ? h('sav-icon.cfav', { name: 'star', 'aria-label': t('star') }) : null), subOf(c) ? h('small', subOf(c)) : null),
        x.trashed ? null : h('div.cnum', val, next), x.trashed ? h('small.ctrash', t('in_trash_since', { date: new Date(x.trashed).toLocaleDateString(getLang(), { day: 'numeric', month: 'short' }) })) : c.type === 'hotp' ? hotpBtn : ring, more));
    if (!x.trashed) {
      el.addEventListener('click', () => copy(self));
      el.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === el) { e.preventDefault(); copy(self); } });
    }
    const self = {
      x, el,
      reveal() { open = Date.now() + 15000; shownStep = -1; this.tick(); },
      async tick() {
        if (x.trashed) return;
        const ms = now(), st = c.type === 'hotp' ? c.counter : step(c, ms), conceal = hidden() && Date.now() > open;
        if (c.type !== 'hotp') {
          const l = left(c, ms);
          ring.value = Math.max(0, Math.min(100, (l / c.period) * 100));
          sec.textContent = String(Math.ceil(l));
          ring.variant = l <= 5 ? 'danger' : l <= 10 ? 'warning' : 'primary';
          // the next code in the last seconds (Settings › Codes), so a code about to change is not typed in vain
          const showNext = p().next !== false && l <= 8 && !conceal; // on unless turned off (the default of Settings › Codes)
          next.hidden = !showNext;
          if (showNext && nextStep !== st + 1) { nextStep = st + 1; next.textContent = t('next_code', { code: pretty(await codeAt({ ...c }, ms + l * 1000 + 50)) }); }
        }
        const key = conceal ? 'hidden' : st;
        if (key === shownStep) return;
        shownStep = key;
        if (conceal) { val.textContent = c.type === 'steam' ? '•••••' : pretty('0'.repeat(c.digits)).replace(/0/g, '•'); el.classList.add('hid'); return; }
        el.classList.remove('hid');
        val.textContent = pretty(await codeAt(c, ms));
      },
    };
    return self;
  }

  // ---------------------------------------------------------------- what a code can do
  async function star(x) { try { await putCode({ ...x.code, fav: !x.code.fav }, x); draw(); } catch (e) { fail(e); } }
  async function toTrash(list) {
    try {
      await trashCodes(list.map((x) => x.uid), true);
      draw();
      toast(t(list.length === 1 ? 'trashed_1' : 'trashed', { n: list.length, days: S.trashDays }), 'neutral', { action: btn(t('undo'), { size: 'sm', appearance: 'ghost', onclick: () => restore(list) }) });
    } catch (e) { fail(e); }
  }
  async function restore(list) { try { await trashCodes(list.map((x) => x.uid), false); draw(); toast(t('restored', { n: list.length }), 'success'); } catch (e) { fail(e); } }
  async function forever(list) {
    if (!(await confirm(t('forever_q'), t('forever_t'), t('delete_forever')))) return;
    try { await deleteCodes(list.map((x) => x.uid)); draw(); } catch (e) { fail(e); }
  }

  // ---------------------------------------------------------------- the ticking: one timer for the whole page, on the second
  const loop = () => {
    clearTimeout(timer);
    if (gone || !box.isConnected) return;
    for (const c of cards) c.tick();
    timer = setTimeout(loop, 1000 - ((now() % 1000) + 1000) % 1000 + 15);
  };

  // ---------------------------------------------------------------- locked: why, and what to do
  let vaultMaker = null; // the form that makes the Vault, kept while the page is drawn again
  function lockedView() {
    const why = vaultError;
    if (why === 'vault_none') return (vaultMaker ||= h('div', { style: 'max-width:30rem;margin:0 auto;padding:1rem 0' }, h('h2', { style: 'margin:0 0 1rem;text-align:center' }, t('need_vault')), vaultForm(() => { vaultMaker = null; asked = false; draw(); })));
    if (why === 'not_activated') return empty('hard-drive', t('need_drive'), t('need_drive_t', { email: S.user.email }), btn(t('retry'), { icon: 'refresh-cw', onclick: () => { asked = false; draw(); } }));
    if (why === 'no_crypto') return empty('shield-alert', t('no_crypto'), t('no_crypto_t'));
    if (why && why !== 'cancelled') return empty(why === 'network' ? 'wifi-off' : 'cloud-off', t(why === 'network' ? 'vault_offline' : 'vault_err'), why === 'network' ? t('vault_offline_t') : errText({ code: why }), btn(t('retry'), { icon: 'refresh-cw', onclick: () => tryUnlock() }));
    const n = counts()[place === 'trash' ? 'trash' : 'codes'];
    return h('div.locked', empty('lock', t('locked_title'), n ? t(n === 1 ? 'locked_n1' : 'locked_n', { n }) : t('locked_t'), h('div.prow.center', primary(t('va_unlock'), { icon: 'lock-open', onclick: () => tryUnlock() }))));
  }
  async function tryUnlock() {
    asked = true;
    const ok = await unlock({ ask: false });
    if (gone) return;
    draw();
    if (ok && foreign()) toast(t('foreign_t'), 'danger');
  }

  // ---------------------------------------------------------------- the page
  function draw() {
    if (gone) return;
    commands([t('nav_codes'), [...ADD().map(([, ic, label, run]) => [ic, label, run]), isOpen() ? ['lock', t('lock'), () => lock(), 'Alt+L'] : ['lock-open', t('va_unlock'), () => tryUnlock()]]]);
    clearTimeout(timer);
    cards = [];
    const right = [];
    if (isOpen() && place !== 'trash') {
      const by = sortOf(p());
      const choose = (k) => {
        // the first time by hand: the codes keep the order they have on screen now, then they are dragged
        const seed = k === 'manual' && !(p().order || []).length ? { order: visible().map((x) => x.uid) } : {};
        setPrefs({ sort: k, ...seed }).catch(fail);
        draw();
      };
      right.push(drop(h('sav-button', { icon: 'arrow-up-down', appearance: 'ghost', variant: 'neutral', size: 'sm', caret: true }, h('span.lbl', t('sort_' + by))), [
        { head: t('sort') }, ...SORTS.map((k) => [SORT_ICON[k], t('sort_' + k), () => choose(k), { check: by === k }]),
      ], { placement: 'bottom-end', label: t('sort') }));
    }
    if (isOpen() && place === 'trash' && counts().trash) right.push(btn(t('empty_trash'), { icon: 'trash-2', size: 'sm', variant: 'danger', appearance: 'soft', onclick: async () => { if (!(await confirm(t('empty_trash_q'), t('empty_trash_t'), t('empty_trash')))) return; try { await emptyTrash(); draw(); } catch (e) { fail(e); } } }));
    if (isOpen()) { const lb = iconBtn('lock', t('lock'), () => lock(), { kbd: 'Alt+L' }); lb.classList.add('dlock'); right.push(lb); }
    const top = head(t(TITLES[place]), right);
    const notes = [];
    if (S.offline) notes.push(h('sav-alert.cnote', { variant: 'neutral', appearance: 'soft' }, h('sav-icon', { name: 'wifi-off', slot: 'icon' }), t('offline_note')));
    if (isOpen() && S.skew && Math.abs(S.skew) >= 3000) notes.push(h('sav-alert.cnote', { variant: 'neutral', appearance: 'soft' }, h('sav-icon', { name: 'clock', slot: 'icon' }), t(S.skew > 0 ? 'skew_behind' : 'skew_ahead', { n: Math.round(Math.abs(S.skew) / 1000) })));
    if (!isOpen()) {
      put(box, top, notes, lockedView());
      if (!asked && !vaultError) tryUnlock();
      return;
    }
    if (foreign()) {
      put(box, top, empty('key-round', t('foreign'), t('foreign_long'), h('div.prow.center.wrap', btn(t('forget_go'), { icon: 'trash-2', variant: 'danger', appearance: 'soft', onclick: () => go('#/settings/security') }))));
      return;
    }
    const list = visible();
    if (!list.length) {
      const q = (S.homeQ || '').trim();
      put(box, top, notes, q ? empty('search-x', t('no_match'), '') : place === 'trash' ? empty('trash-2', t('trash_empty'), t('trash_empty_t', { n: S.trashDays })) : place === 'favs' ? empty('star', t('favs_empty'), t('favs_empty_t'))
        : h('div.first', empty('shield-check', t('first_title'), t('first_t')), addButtons(), h('p.muted.small.center', t('first_safe'))));
      return;
    }
    cards = list.map(card);
    let grid;
    if (place !== 'trash' && sortOf(p()) === 'manual' && cards.length > 1) {
      // by hand: each card dragged by its handle (or picked up with Space and moved with the arrows); a press still copies
      grid = h('sav-sortable.codes.manual', { direction: 'grid', grip: '', handle: 'grip', 'aria-label': t('sort_manual_t') }, cards.map((c) => { c.el.dataset.id = c.x.uid; return c.el; }));
      grid.addEventListener('sav-sort', (e) => reorder(e.detail.order));
    } else grid = h('div.codes', cards.map((c) => c.el));
    put(box, top, notes, place === 'trash' ? h('p.muted.small.tnote', t('trash_note', { n: S.trashDays })) : null, grid);
    loop();
  }

  // ---------------------------------------------------------------- following what changes
  const onLock = () => { asked = true; draw(); };
  const onSearch = () => draw();
  // the codes changed (here, from a dialog, from «Undo» of a message): the page follows, drawn once for many changes in a row
  let pending = 0;
  const onCounts = () => { if (!pending) pending = setTimeout(() => { pending = 0; draw(); }, 0); };
  // back to the page (another app, another tab): the codes read again, so what changed on another device shows
  let lastSync = Date.now();
  const onVisible = async () => {
    if (document.visibilityState !== 'visible' || gone) return;
    loop();
    if (Date.now() - lastSync < 20000) return;
    lastSync = Date.now();
    try { await loadRaw(); if (isOpen()) await openAll(); draw(); } catch { /* offline: what is kept stays */ }
  };
  const onKey = (e) => {
    if (e.defaultPrevented || document.querySelector('sav-dialog[open]')) return;
    if (e.altKey && !e.metaKey && !e.ctrlKey && e.code === 'KeyL') { e.preventDefault(); if (isOpen()) lock(); else tryUnlock(); }
    if (e.altKey && !e.metaKey && !e.ctrlKey && e.code === 'KeyN') { e.preventDefault(); const d = [...document.querySelectorAll('.newd')].find((x) => x.offsetParent); d?.show?.(); }
  };
  addEventListener('au-lock', onLock);
  addEventListener('au-search', onSearch);
  addEventListener('au-counts', onCounts);
  document.addEventListener('visibilitychange', onVisible);
  addEventListener('keydown', onKey);
  draw();
  return () => {
    gone = true;
    clearTimeout(timer);
    removeEventListener('au-lock', onLock);
    removeEventListener('au-search', onSearch);
    removeEventListener('au-counts', onCounts);
    clearTimeout(pending);
    document.removeEventListener('visibilitychange', onVisible);
    removeEventListener('keydown', onKey);
  };
}

/** Forgetting the codes nobody can open (made with a Vault that no longer exists): Settings › Security. */
export function forgetDialog() {
  const pw = S.user.hasPassword ? h('sav-input', { label: t('password'), type: 'password', 'password-toggle': true, autocomplete: 'current-password' }) : null;
  return new Promise((res) => {
    let ok = false;
    dialog({ title: t('forget_q'), width: '28rem', body: h('div.form', h('p', t('forget_t')), pw), onclose: () => res(ok),
      actions: [{ label: t('cancel') }, { label: t('forget_go'), danger: true, run: async () => {
        const { api } = await import('./store.js');
        await api('au.forget', { password: pw?.value || '' });
        S.raw.clear(); S.items.clear(); S.setup = false;
        ok = true;
        lock();
        toast(t('forget_done'), 'success');
      } }] });
  });
}
