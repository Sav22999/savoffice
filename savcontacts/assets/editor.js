/**
 * Writing a contact: a large dialog (a sheet on phones). The name on top next to the photo, then every list with its own
 * rows (a label and a value, as many as needed), the birthday (the year can be left out), groups, notes.
 */
import { ask, btn, dialog, h, iconBtn, installed, menuAt, select, toggle } from './ui.js';
import { getLang, t } from './i18n.js';
import { S, api } from './store.js';
import { CHATS_ID, CHATS_RE, LABELS, RELATIONS, avatar, chatsLink, chatsOf, chatsShown, fullName, labelText, relText } from './people.js';

const blank = { prefix: '', first: '', middle: '', last: '', suffix: '', nickname: '', company: '', department: '', title: '', relation: '', me: false, birthday: '', notes: '', emails: [], phones: [], addresses: [], urls: [], groups: [], favorite: false, photo: null };

/** An image as a square JPEG of 512 px at most (from its middle), as a data: URL. */
async function shrink(file) {
  if (!/^image\//.test(file.type || '')) throw Object.assign(new Error(), { code: 'photo_type' });
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(Object.assign(new Error(), { code: 'photo_type' })); i.src = url; });
    const side = Math.min(img.naturalWidth, img.naturalHeight), size = Math.min(512, side);
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const g = cv.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, size, size);
    g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    return cv.toDataURL('image/jpeg', 0.86);
  } finally { URL.revokeObjectURL(url); }
}

const D = '../savdrive/api/';
const enc = encodeURIComponent;
/**
 * A face of a photo of SavPhotos as the picture of a contact: a square around the face (with room for hair and chin), from
 * the small picture of the photo (always a JPEG the browser can read), as a data: URL like shrink() gives.
 */
async function faceShot(f) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(Object.assign(new Error(), { code: 'photo_type' })); i.src = `${D}?r=photos.thumb&id=${enc(f.id)}&v=${enc(f.v || '')}`; });
  const W = img.naturalWidth, H = img.naturalHeight, [x, y, w, hh] = f.box;
  const side = Math.min(W, H, Math.max(w * W, hh * H) * 2.1), cx = (x + w / 2) * W, cy = (y + hh / 2) * H - hh * H * 0.08;
  const sx = Math.max(0, Math.min(W - side, cx - side / 2)), sy = Math.max(0, Math.min(H - side, cy - side / 2)), size = Math.min(512, Math.round(side));
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  cv.getContext('2d').drawImage(img, sx, sy, side, side, 0, 0, size, size);
  return cv.toDataURL('image/jpeg', 0.88);
}

/** The faces of the person of SavPhotos linked to this contact (one per photo, the best first): pick one; resolves with its picture or null. */
function pickFace(faces, name) {
  return new Promise((res) => {
    let out = null;
    const grid = h('div.fpgrid', faces.map((f) => {
      const b = h('button.fptile', { type: 'button', title: f.name }, h('img', { src: `${D}?r=photos.face.crop&id=${f.face}`, alt: '', loading: 'lazy' }));
      b.querySelector('img').addEventListener('error', () => b.remove());
      b.addEventListener('click', async () => {
        if (grid.classList.contains('busy')) return;
        grid.classList.add('busy'); b.classList.add('on');
        try { out = await faceShot(f); d.hide(); } catch { grid.classList.remove('busy'); b.classList.remove('on'); }
      });
      return b;
    }));
    const d = dialog({ title: t('from_savphotos_t', { name }), width: '34rem', body: [h('p.muted.small', t('from_savphotos_h')), grid], actions: [{ label: t('cancel') }], onclose: () => res(out) });
  });
}

/** Opens the editor; resolves with the contact saved, or null. o: {groups, favorite} for a new one. */
export function openEditor(c0, o = {}) {
  return new Promise((done) => {
    const c = structuredClone(c0 || { ...blank, groups: o.groups || [], favorite: !!o.favorite });
    // the SavChats ID has its own field: its link among the websites is put back when saving
    let chatsId = chatsOf(c);
    c.urls = c.urls.filter((x) => !CHATS_RE.test(x.value || ''));
    let photo; // undefined: as it is · '': taken away · data: URL: the new one
    let saved = null;
    // the version this change is made on: the server refuses it when the contact changed meanwhile elsewhere («changed»),
    // and the person chooses: the new version, or theirs over it (then made on the new version)
    let rev = c0?.rev ?? null, theirs = null;
    const inp = (k, label, o2 = {}) => { const i = h('sav-input', { label, value: c[k] || '', size: 'sm', maxlength: o2.max || 100, autocomplete: 'off', ...o2.attrs }); i.addEventListener('input', () => { c[k] = i.value; if (/first|last|company/.test(k)) paintPic(); }); return i; };

    // ---- photo and name
    const pic = h('div.edpic');
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
    const paintPic = () => {
      const a = avatar({ ...c, photo: photo === '' ? null : c.photo, first: c.first || '', last: c.last || '' }, 84);
      if (photo) a.setAttribute('image', photo);
      a.setAttribute('title', t('change_photo'));
      a.addEventListener('click', choose);
      const cam = iconBtn('camera', t('change_photo'), (b, e) => choose(e), { class: 'edcam', appearance: 'solid', variant: 'neutral' });
      const del = (photo || (c.photo && photo !== '')) ? iconBtn('x', t('remove_photo'), () => { photo = ''; paintPic(); }, { class: 'edcam', style: 'right:auto;left:-.3rem' }) : null;
      pic.replaceChildren(a, cam, del || '', file);
    };
    // linked to a person of SavPhotos: the picture can also be one of their faces there (asked once, when the editor opens)
    let faces = [];
    if (c.id) fetch(`${D}?r=photos.contact&contact=${enc(c.id)}&faces=1&limit=60`, { cache: 'no-store', credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => { faces = d?.faces || []; }).catch(() => {});
    const fromPhotos = async () => { const p = await pickFace(faces, fullName(c) || t('this_contact')); if (p) { photo = p; paintPic(); } };
    function choose(e) {
      if (!faces.length) return file.click();
      const r = (e?.currentTarget || e?.target)?.getBoundingClientRect?.() || { left: innerWidth / 2, bottom: innerHeight / 2 };
      menuAt(r.left, r.bottom + 4, [['file-up', t('upload_photo'), () => file.click()], ['images', t('from_savphotos'), fromPhotos]], { label: t('change_photo') });
    }
    file.addEventListener('change', async () => { const f = file.files?.[0]; file.value = ''; if (!f) return; try { photo = await shrink(f); paintPic(); } catch (e) { err(e); } });
    const moreName = !!(c.prefix || c.middle || c.suffix);
    const extra = h('div.grid3', { hidden: !moreName }, inp('prefix', t('prefix'), { max: 40 }), inp('middle', t('middle')), inp('suffix', t('suffix'), { max: 40 }));
    // the name people use ("Sav" for Saverio): always in sight, next to who the person is to you
    const nick = inp('nickname', t('nickname'), { attrs: { placeholder: t('nickname_hint') } });
    const relBox = h('div.edrel');
    const drawRel = () => {
      const opts = [['', t('rel_none')], ...RELATIONS.map((r) => [r, relText(r)])];
      if (c.relation && !RELATIONS.includes(c.relation)) opts.push([c.relation, c.relation]);
      relBox.hidden = !!c.me;
      relBox.replaceChildren(select(t('relation'), [...opts, ['*', t('rel_custom')]], c.relation || '', async (v) => {
        if (v !== '*') { c.relation = v; return; }
        const w = await ask(t('rel_ask'), t('relation'), RELATIONS.includes(c.relation) ? '' : c.relation || '', t('ok'));
        if (w && w.trim()) c.relation = w.trim().slice(0, 60);
        drawRel();
      }));
    };
    drawRel();
    const moreBtn = btn(t('more_name'), { size: 'sm', appearance: 'ghost', icon: 'chevron-down', class: 'edmore', hidden: moreName, onclick: () => { extra.hidden = false; moreBtn.hidden = true; } });
    const first = inp('first', t('first'), { attrs: { autofocus: !c0 || !installed(), autocomplete: 'off' } }); // in the app changing a contact does not open the keyboard by itself
    const top = h('div.edtop', pic, h('div.edname', h('div.grid2', first, inp('last', t('last'))), h('div.grid2', nick, relBox), moreBtn));

    // ---- lists: [label] [value] [×]
    const labelSel = (kind, x) => {
      const opts = [...LABELS[kind]];
      if (!opts.includes(x.label)) opts.push(x.label);
      const s = select(null, [...opts.map((l) => [l, labelText(l)]), ['*', t('l_custom')]], x.label, async (v) => {
        if (v !== '*') { x.label = v; return; }
        const w = await ask(t('label'), t('label'), opts.includes(x.label) && LABELS[kind].includes(x.label) ? '' : x.label, t('ok'));
        if (w) x.label = w.slice(0, 40);
        drawList(kind);
      }, { 'aria-label': t('label') });
      return s;
    };
    const boxes = {};
    const keyType = { emails: 'email', phones: 'tel', urls: 'url' };
    const drawList = (kind) => {
      const box = boxes[kind];
      const rows = c[kind].map((x, i) => {
        const rm = iconBtn('x', t('remove'), () => { c[kind].splice(i, 1); drawList(kind); });
        if (kind === 'addresses') {
          const f = (k, label, attrs = {}) => { const el = h(k === 'street' ? 'sav-textarea' : 'sav-input', { label, value: x[k] || '', size: 'sm', rows: k === 'street' ? 2 : null, ...attrs }); el.addEventListener('input', () => { x[k] = el.value; }); return el; };
          return h('div.edaddr', h('div.edhead', labelSel(kind, x), rm), f('street', t('street')), h('div.grid3', f('code', t('code')), f('city', t('city')), f('region', t('region'))), f('country', t('country')));
        }
        const v = h('sav-input', { value: x.value, size: 'sm', type: keyType[kind], placeholder: t(kind), 'aria-label': t(kind), inputmode: kind === 'phones' ? 'tel' : null });
        v.addEventListener('input', () => { x.value = v.value; });
        return h('div.edrow', labelSel(kind, x), v, rm);
      });
      const add = btn(t({ emails: 'add_email', phones: 'add_phone', addresses: 'add_address', urls: 'add_url' }[kind]), { size: 'sm', appearance: 'ghost', icon: 'plus', onclick: () => {
        c[kind].push(kind === 'addresses' ? { label: 'home', street: '', city: '', region: '', code: '', country: '' } : { label: LABELS[kind][0], value: '' });
        drawList(kind);
        (kind === 'addresses' ? [...box.querySelectorAll('.edaddr')].pop()?.querySelector('sav-textarea') : box.querySelectorAll('sav-input')[c[kind].length - 1])?.focus?.();
      } });
      box.replaceChildren(...rows, h('div', add));
    };
    const listSec = (kind, ic) => { boxes[kind] = h('div.edsec'); drawList(kind); return h('div.edsec', h('span.flabel', h('sav-icon', { name: ic }), t(kind)), boxes[kind]); };

    // ---- birthday: day, month, year (optional)
    const b = c.birthday || '';
    const bd = { d: b ? String(+b.slice(-2)) : '', m: b ? String(+b.slice(-5, -3)) : '', y: b && b[0] !== '-' ? b.slice(0, 4) : '' };
    const months = Array.from({ length: 12 }, (_, i) => [String(i + 1), new Date(2000, i, 1).toLocaleDateString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { month: 'long' })]);
    const daySel = select(t('day_l'), [['', '—'], ...Array.from({ length: 31 }, (_, i) => [String(i + 1), String(i + 1)])], bd.d, (v) => { bd.d = v; });
    const monSel = select(t('month_l'), [['', '—'], ...months], bd.m, (v) => { bd.m = v; });
    const year = h('sav-input', { label: t('year_opt'), value: bd.y, size: 'sm', inputmode: 'numeric', maxlength: 4 });
    year.addEventListener('input', () => { bd.y = year.value.replace(/\D/g, ''); });
    const bday = h('div.edsec', h('span.flabel', h('sav-icon', { name: 'cake' }), t('birthday')), h('div.edbday', daySel, monSel, year));

    // ---- groups, favourite, notes
    const chips = S.groups.map((g) => { const ch = h('sav-chip', { value: g.id, selected: c.groups.includes(g.id), size: 'sm' }, h('span.gdot', { slot: 'prefix', style: `--g:${g.color}` }), g.name); ch.addEventListener('change', () => { c.groups = ch.selected ? [...new Set([...c.groups, g.id])] : c.groups.filter((x) => x !== g.id); }); return ch; });
    const groups = chips.length ? h('div.edsec', h('span.flabel', h('sav-icon', { name: 'tag' }), t('groups')), h('div.edgroups', chips)) : null;
    const notes = h('sav-textarea', { label: t('notes'), value: c.notes || '', size: 'sm', rows: 3, maxlength: 5000, resize: 'auto' });
    notes.addEventListener('input', () => { c.notes = notes.value; });
    const fav = toggle(t('favorite'), c.favorite, (v) => { c.favorite = v; });
    // "this is me": the card of the owner of the account (one at most; no relationship with oneself)
    const me = toggle(t('this_is_me'), !!c.me, (v) => { c.me = v; drawRel(); });
    const meBox = h('div.edme', me, h('small.muted', t('this_is_me_t')));

    const chatsIn = h('sav-input', { 'aria-label': t('chats_id'), value: chatsId ? chatsShown(chatsId) : '', size: 'sm', placeholder: 'XXXX XXXX', maxlength: 12, autocapitalize: 'characters', spellcheck: 'false', help: t('chats_id_t') });
    chatsIn.addEventListener('input', () => { chatsId = String(chatsIn.value || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); });
    const chatsSec = h('div.edsec', h('span.flabel', h('sav-icon', { name: window.SavOffice?.chatsIcon?.() || 'globe' }), 'SavChats'), chatsIn);
    const body = h('div.ed', top, extra,
      h('div.grid3', inp('company', t('company'), { max: 160 }), inp('title', t('job'), { max: 160 }), inp('department', t('department'), { max: 160 })),
      listSec('emails', 'mail'), listSec('phones', 'phone'), listSec('addresses', 'map-pin'), listSec('urls', 'globe'), chatsSec, bday, groups, notes, fav, meBox);
    body.addEventListener('keydown', (e) => e.stopPropagation());
    paintPic();

    let dlg;
    const err = (e) => { const a = dlg?.querySelector('.dlg-err'); if (a) { a.textContent = t('err_' + (e.code || 'server')); a.hidden = false; } };
    dlg = dialog({ title: c0 ? t('edit_contact') : t('new_contact'), width: '42rem', cls: 'edlg', guard: true, body, onclose: () => done(saved), actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => {
      if (chatsId && !CHATS_ID.test(chatsId)) throw Object.assign(new Error('bad_chats_id'), { code: 'bad_chats_id' });
      let birthday = '';
      if (bd.d && bd.m) birthday = bd.y && bd.y.length === 4 ? `${bd.y}-${bd.m.padStart(2, '0')}-${bd.d.padStart(2, '0')}` : `--${bd.m.padStart(2, '0')}-${bd.d.padStart(2, '0')}`;
      const payload = { id: c0?.id, ...Object.fromEntries(['prefix', 'first', 'middle', 'last', 'suffix', 'nickname', 'company', 'department', 'title', 'notes'].map((k) => [k, (c[k] || '').trim()])),
        relation: c.me ? '' : c.relation || '', me: !!c.me,
        birthday, favorite: c.favorite, groups: c.groups,
        emails: c.emails.filter((x) => x.value.trim()), phones: c.phones.filter((x) => x.value.trim()), urls: [...c.urls.filter((x) => x.value.trim()), ...(chatsId ? [{ label: 'SavChats', value: chatsLink(chatsId) }] : [])],
        addresses: c.addresses.filter((a) => [a.street, a.city, a.region, a.code, a.country].some((v) => (v || '').trim())) };
      if (photo !== undefined) payload.photo = photo;
      if (rev !== null) payload.rev = rev;
      try {
        const r = await api('con.contact.save', payload);
        saved = r.contact;
      } catch (e) {
        if (e.code !== 'changed') throw e;
        conflict(e.data?.contact || null);
        return false; // the window stays open, with the choice
      }
    } }] });
    /** Changed elsewhere while this window was open: say so above the buttons, with the two ways out. */
    function conflict(now) {
      theirs = now;
      dlg.querySelector('.edconflict')?.remove();
      const see = btn(t('changed_theirs'), { size: 'sm', icon: 'refresh-cw', appearance: 'outline', onclick: () => { saved = theirs; dlg.hide(); } });
      const mine = now ? btn(t('changed_mine'), { size: 'sm', icon: 'check', variant: 'primary', appearance: 'soft', onclick: () => { rev = theirs.rev; al.remove(); dlg.primary?.click(); } }) : null;
      const al = h('sav-alert.edconflict', { variant: 'warning', heading: t('changed_h'), open: true }, h('sav-icon', { name: 'circle-alert', slot: 'icon' }), h('p', t(now ? 'changed_t' : 'changed_gone')), h('div.prow', now ? see : null, mine));
      body.prepend(al);
      al.scrollIntoView?.({ block: 'nearest' });
    }
    // Enter in a one-line field saves (the dialog of ui.js does it for sav-input)
    dlg.setAttribute('aria-label', c0 ? fullName(c0) : t('new_contact'));
  });
}
