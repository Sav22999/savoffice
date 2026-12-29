/**
 * The people found in the photos (face recognition, faces.js): the page of the people, the name of a person or of a face, the
 * contact of SavContacts each person is (chosen among the contacts, or made there when a new name is written), two people
 * that are the same one, a person hidden. The photos of one person are the library (#/person/<id>).
 */
import { btn, chooser, confirm, dialog, dropBtn, empty, errText, h, icon, iconBtn, inApp, installed, put, selBar, select, toast } from './ui.js';
import { getLang, t } from './i18n.js';
import { api, faceUrl } from './store.js';
import { commands, frame, go, prefs } from './account.js';
import { facesBusy, kickFaces } from './faces.js';
import { assignFaces, onDevice, recheck as recheckHere } from './match.js';
import { scanNote } from './share.js';
import { did } from '../../assets/savoffice/undo.js';
import { bandSelect } from './band.js';
import { ANIMAL_KINDS, animalName, animalsOn } from './animals.js';

// ------------------------------------------------------------------ SavContacts: the same account and session (../savcontacts/api/)

const CON = '../savcontacts/api/';
let conCsrf = '', conShared = false;
async function con(r, body, q = '') {
  const ask = async () => {
    if (body && !conCsrf) { const me = await fetch(CON + '?r=auth.me', { cache: 'no-store', credentials: 'same-origin' }).then((x) => x.json()).catch(() => null); conCsrf = me?.csrf || ''; }
    return fetch(`${CON}?r=${r}${q}`, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json', 'X-CSRF-Token': conCsrf } : {}, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', credentials: 'same-origin' }).catch(() => null);
  };
  let res = await ask();
  // a session older than SavContacts gets its cookie there from SavSchedules, once
  if ((res?.status === 401 || res?.status === 403) && !conShared) { conShared = true; conCsrf = ''; await fetch('../savschedules/api/?r=auth.me', { cache: 'no-store' }).catch(() => null); res = await ask(); }
  if (!res) throw Object.assign(new Error('network'), { code: 'network' });
  const d = await res.json().catch(() => ({}));
  if (!res.ok || d.ok === false) throw Object.assign(new Error(d.error || 'server'), { code: d.error || 'contacts' });
  return d;
}
const findContacts = (q, limit = 6) => con('con.search', null, `&limit=${limit}&q=` + encodeURIComponent(q)).then((d) => d.contacts || []).catch(() => []);
/** The card of the owner of the account in SavContacts ("this is me"), or null */
const myContact = () => con('con.me').then((d) => d.contact || null).catch(() => null);
/** Who a contact is to the owner (the words of SavContacts), in the language of the page; one written by the person as it is. */
const RELATIONS = ['partner', 'spouse', 'mother', 'father', 'sister', 'brother', 'daughter', 'son', 'grandparent', 'grandchild', 'uncle', 'cousin', 'nephew', 'inlaw', 'relative', 'friend', 'colleague', 'manager', 'classmate', 'neighbour', 'doctor'];
export const relText = (r) => (!r ? '' : RELATIONS.includes(r) ? t('rel_' + r) : r);
/** What tells two contacts apart in a list: the nickname, who the person is to you, the company. */
const conSub = (c) => [c.me ? t('you') : null, c.nickname ? '“' + c.nickname + '”' : null, relText(c.relation), c.company].filter(Boolean).join(' · ');
/** The relationship written in the contact itself (SavContacts keeps it): the contact as it is, with that one field changed. */
async function setRelation(id, relation) {
  const d = await con('con.contact', null, '&id=' + encodeURIComponent(id));
  const c = d.contact;
  if (!c || (c.relation || '') === relation) return;
  const { extra, created, updated, deleted, photo, ...rest } = c;
  await con('con.contact.save', { ...rest, relation });
}
/** The relationship of the contact a person is linked to ('' when none, or SavContacts cannot be reached). */
export const relationOf = (id) => (id ? con('con.contact', null, '&id=' + encodeURIComponent(id)).then((d) => (d.contact?.me ? 'me' : d.contact?.relation || '')).catch(() => '') : Promise.resolve(''));
/** A new contact in SavContacts with this name: its code */
async function newContact(name) {
  const w = name.trim().split(/\s+/), last = w.length > 1 ? w.pop() : '';
  const d = await con('con.contact.save', { first: w.join(' '), last });
  return d.contact?.id || null;
}

// ------------------------------------------------------------------ SavContacts → SavPhotos: the people linked to a contact

let syncAt = 0;
/**
 * The people linked to a contact take the name it has now in SavContacts; those linked to a contact that no longer exists
 * are unlinked (their name stays; one in the trash keeps its link, it may come back). At most every 10 s unless forced.
 * Returns what changed (person id → {name} or {contact: null}), or null.
 */
export async function syncContacts(people, force = false) {
  const linked = (people || []).filter((p) => p.contact);
  if (!linked.length || (!force && Date.now() - syncAt < 10000)) return null;
  syncAt = Date.now();
  let d;
  try { d = await con('con.names', null, '&ids=' + [...new Set(linked.map((p) => p.contact))].slice(0, 500).join(',')); } catch { return null; }
  const names = d.names || {}, trash = new Set(d.trash || []), out = new Map(), send = {}, gone = new Set();
  for (const p of linked) {
    const n = (names[p.contact] || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (n) { if (n !== p.name) { send[p.contact] = n; out.set(p.id, { name: n }); } }
    else if (!trash.has(p.contact)) { gone.add(p.contact); out.set(p.id, { contact: null }); }
  }
  if (!out.size) return null;
  try { await api('photos.contacts.sync', { names: send, gone: [...gone] }); } catch { return null; }
  return out;
}
/**
 * "This is me" the same in SavContacts and SavPhotos. When SavContacts has your card: the person linked to it becomes you
 * here; with nobody linked to it yet, the person marked as you (without a contact) is linked to it and takes its name.
 * At most every 10 s unless forced. people: all the people (photos.people). True when something changed here.
 */
let meAt = 0;
export async function syncMe(people, force = false) {
  if (!people?.length || (!force && Date.now() - meAt < 10000)) return false;
  meAt = Date.now();
  const c = await myContact();
  if (!c) return false;
  const linked = people.find((p) => p.contact === c.id), cur = people.find((p) => p.me);
  try {
    if (linked) { if (linked.me) return false; await api('photos.person.me', { id: linked.id, me: true }); return true; }
    if (cur && !cur.contact) { await api('photos.person.save', { id: cur.id, name: c.name, contact: c.id }); return true; }
  } catch { /* a name used by another person: left as it is */ }
  return false;
}
/** The card of a contact marked (or no longer) as you in SavContacts, as "This is me" was set here; quietly, as it can */
async function contactMe(id, on) {
  try {
    const c = (await con('con.contact', null, '&id=' + encodeURIComponent(id))).contact;
    if (!c || !!c.me === on) return;
    const { extra, created, updated, deleted, photo, ...rest } = c;
    await con('con.contact.save', { ...rest, me: on });
  } catch { /* SavContacts cannot be reached: SavPhotos alone */ }
}
/** This person is (or is no longer) you: here, and on the card of SavContacts it is linked to. The person as it is now. */
export async function setMe(p, on) {
  const x = (await api('photos.person.me', { id: p.id, me: on })).person || { ...p, me: on };
  const contact = x.contact || p.contact;
  if (contact) await contactMe(contact, on);
  return x;
}
/** fn() when the contacts may have changed: saved in SavContacts in another tab (at once), or back to this tab. Returns how to stop. */
export function onContactsChanged(fn) {
  const ch = 'BroadcastChannel' in self ? new BroadcastChannel('savoffice-contacts') : null;
  const msg = () => fn(true), back = () => { if (!document.hidden) fn(false); };
  ch?.addEventListener('message', msg);
  addEventListener('visibilitychange', back);
  return () => { ch?.close(); removeEventListener('visibilitychange', back); };
}

// ------------------------------------------------------------------ the name of a person or of a face

/**
 * nameDialog({person, face, people}): the name of a person (person: {id, name, contact}) or of one face (face: {id, name,
 * person}). Writing shows the people already named and the contacts of SavContacts; a new name can also become a contact
 * (on unless turned off). Resolves with the person it is now, or null.
 */
/** How a person is called on screen: its name, "Me" for the owner of the account without one, or "Add a name". */
export function whoName(p) {
  return p?.name || (p?.me ? t('me') : t('add_name'));
}

/** The small "You" label next to the owner of the account. */
export function meTag(p) {
  return p?.me && p.name ? h('span.pme', t('you')) : null;
}

export function nameDialog({ person = null, face = null, title = '', onUndo = null } = {}) {
  return new Promise((resolve) => {
    let out = null, people = [], chosen = null, relation = null; // chosen: {kind: 'contact', id, name, relation, me}; relation: null = as the contact has it
    const cur = person || (face?.person ? { id: face.person, name: face.name, me: face.me } : null);
    const input = h('sav-input', { label: t('name'), value: cur?.name || '', maxlength: 120, autofocus: true, clearable: true });
    const list = h('div.nsugg', { role: 'listbox', 'aria-label': t('suggestions') });
    const make = h('sav-checkbox', { checked: prefs().faceContacts !== false }, t('also_contact'));
    // "This is me": the owner of the account (one person at most); no contact is made for oneself
    const isMe = h('sav-checkbox', { checked: !!cur?.me }, t('this_is_me'));
    // "This is me" with no contact chosen: your own card of SavContacts, when you marked one there
    isMe.addEventListener('change', async () => {
      if (isMe.checked && !chosen && !person?.contact) { const c = await myContact(); if (c && isMe.checked) { chosen = { kind: 'contact', id: c.id, name: c.name, me: true }; if (!String(input.value || '').trim()) input.value = c.name; showLinked(); } }
      draw();
    });
    // a contact chosen in the list of SavContacts (or among the suggestions)
    const takeContact = (c) => {
      chosen = { kind: 'contact', id: c.id, name: c.name, relation: c.relation || '', me: !!c.me };
      input.value = c.name;
      if (c.me) isMe.checked = true;
      relation = null;
      picker.hidden = true;
      showLinked(); draw();
    };
    // ---- all the contacts of SavContacts, to choose one without knowing how it is written
    const pq = h('sav-input', { placeholder: t('search_contacts'), size: 'sm', clearable: true, 'aria-label': t('search_contacts') });
    const plist = h('div.nsugg.nplist', { role: 'listbox', 'aria-label': t('from_contacts') });
    const picker = h('div.npick', { hidden: true }, pq, plist);
    let pturn = 0, pto;
    const drawPick = async () => {
      const n = ++pturn;
      put(plist, h('sav-skeleton', { style: 'height:2.4rem' }));
      const list = await findContacts(String(pq.value || '').trim(), 50);
      if (n !== pturn) return;
      const used = new Set(people.filter((p) => p.id !== cur?.id).map((p) => p.contact).filter(Boolean));
      const shown = list.filter((c) => !used.has(c.id));
      put(plist, shown.length ? shown.map((c) => h('button.nopt', { type: 'button', role: 'option', onclick: () => takeContact(c) },
        c.photo ? h('img', { src: c.photo, alt: '' }) : icon('contact'), h('span', h('b', c.name), conSub(c) ? h('small', conSub(c)) : null)))
        : h('small.muted.npnone', t(String(pq.value || '').trim() ? 'no_contacts_found' : 'no_contacts_yet')));
    };
    pq.addEventListener('input', () => { clearTimeout(pto); pto = setTimeout(drawPick, 180); });
    pq.addEventListener('keydown', (e) => e.stopPropagation());
    const pickBtn = btn(t('choose_contact'), { size: 'sm', appearance: 'ghost', icon: 'book-user', class: 'npickb', onclick: () => { picker.hidden = !picker.hidden; if (!picker.hidden) { drawPick(); setTimeout(() => pq.focus?.(), 50); } } });
    // ---- who the person is to you: written in the contact of SavContacts (a new one, or the one linked)
    const relBox = h('div.nrel');
    const drawRel = (cur0) => {
      const v = relation ?? cur0 ?? '';
      const opts = [['', t('rel_none')], ...RELATIONS.map((r) => [r, t('rel_' + r)])];
      if (v && !RELATIONS.includes(v)) opts.push([v, v]);
      put(relBox, select(t('relation'), opts, v, (x) => { relation = x; }));
    };
    const linkedId = () => (chosen?.kind === 'contact' ? chosen.id : person?.contact || null);
    let relShownFor;
    const showRel = () => {
      const willMake = !make.hidden && make.checked, id = linkedId();
      relBox.hidden = isMe.checked || (!id && !willMake) || (id && chosen?.me);
      if (relBox.hidden) return;
      const key = id || 'new';
      if (relShownFor === key) return;
      relShownFor = key;
      if (chosen?.kind === 'contact') drawRel(chosen.relation || '');
      else if (id) { drawRel(''); relationOf(id).then((r) => { if (relShownFor === key && relation === null) drawRel(r === 'me' ? '' : r); }); }
      else drawRel('');
    };
    const linked = h('div.nlinked');
    const showLinked = () => put(linked, chosen?.kind === 'contact' ? h('sav-tag', { size: 'sm', removable: true, 'onsav-remove': () => { chosen = null; relation = null; showLinked(); draw(); } }, icon('contact', { slot: 'prefix' }), t('linked_contact', { name: chosen.name })) : null);
    let turn = 0;
    async function draw() {
      const q = String(input.value || '').trim(), n = ++turn;
      make.hidden = !q || isMe.checked || chosen?.kind === 'contact' || people.some((p) => p.name && p.name.toLowerCase() === q.toLowerCase()) || !!person?.contact;
      pickBtn.hidden = chosen?.kind === 'contact';
      showRel();
      if (!q) { put(list); return; }
      const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
      const mine = people.filter((p) => p.name && p.id !== cur?.id && fold(p.name).includes(fold(q))).slice(0, 4);
      const cons = await findContacts(q);
      if (n !== turn) return;
      const used = new Set(people.map((p) => p.contact).filter(Boolean));
      put(list,
        mine.map((p) => h('button.nopt', { type: 'button', role: 'option', onclick: () => pickPerson(p) }, p.face ? h('img', { src: faceUrl(p.face), alt: '' }) : icon('user'), h('span', h('b', p.name), h('small', t(p.count === 1 ? 'n_photos_1' : 'n_photos', { n: p.count }))))),
        cons.filter((c) => !used.has(c.id) || c.id === person?.contact).map((c) => h('button.nopt', { type: 'button', role: 'option', onclick: () => takeContact(c) },
          c.photo ? h('img', { src: c.photo, alt: '' }) : icon('contact'), h('span', h('b', c.name), h('small', [t('from_contacts'), conSub(c)].filter(Boolean).join(' · '))))));
    }
    async function pickPerson(p) {
      // this face is that person; for a whole person: the two become one
      if (face) { out = (await assignFaces({ ids: [face.id], person: p.id })).person; d.hide(); return; }
      if (!(await confirm(t('merge_q', { name: p.name }), t('merge_t'), t('merge'), false))) return;
      const r = await api('photos.person.merge', { id: person.id, into: p.id });
      mergedNote(r.merge, r.person || p);
      out = { ...p, merged: true };
      d.hide();
    }
    let to;
    input.addEventListener('input', () => { if (chosen?.kind === 'contact' && input.value.trim() !== chosen.name) { chosen = null; showLinked(); } clearTimeout(to); to = setTimeout(draw, 180); });
    // after saving: the person marked (or no longer) as the owner of the account
    const markMe = async () => {
      const id = out?.id || cur?.id;
      if (!id || isMe.checked === !!(out ? out.me : cur?.me)) return;
      out = await setMe({ ...(out || cur), id }, isMe.checked);
    };
    // a face found (not one just added by hand, which Cancel drops): its tag taken away from this photo, or "This is not a
    // face" (never found anywhere again), as in the menu of a tag in the viewer; with Undo (then onUndo, to draw it again)
    const removeFace = async (notface, b) => {
      b.loading = true;
      try {
        const { off } = await api('photos.face.remove', { id: face.id, notface });
        out = { removed: true, notface };
        did(t(notface ? 'tag_notface_done' : 'tag_removed'), async () => { await api('photos.face.restore', { off }); await onUndo?.(); }, { icon: 'tag-x' });
        d.hide();
      } catch (e) { b.loading = false; toast(errText(e), 'danger'); }
    };
    const rm = face?.id && !face.added ? h('div.nrm',
      btn(t('tag_remove'), { size: 'sm', appearance: 'ghost', icon: 'tag-x', onclick: (e) => removeFace(false, e.currentTarget) }),
      btn(t('tag_notface'), { size: 'sm', appearance: 'ghost', icon: 'ban', onclick: (e) => removeFace(true, e.currentTarget) })) : null;
    const d = dialog({
      title: title || t(face ? 'who_is' : cur?.name ? 'rename_person' : 'add_name'), width: '28rem',
      body: h('div.nbody', face ? h('div.nface', h('img', { src: faceUrl(face.id), alt: '' })) : null, input, linked, list, pickBtn, picker, isMe, make, relBox, rm, h('small.muted', t('name_private'))),
      actions: [
        face && face.person && !face.added ? { label: t('not_this_person'), run: async () => { out = (await assignFaces({ ids: [face.id], person: null })).person; } } : null,
        { label: t('cancel') },
        { label: t('save'), primary: true, run: async () => {
          const name = String(input.value || '').trim();
          let contact = chosen?.kind === 'contact' ? chosen.id : person?.contact || null;
          if (name && !contact && !make.hidden && make.checked) { try { contact = await newContact(name); } catch (e) { toast(t('contact_failed', { e: errText(e) }), 'warning'); } }
          // the relationship chosen here goes to the contact itself (SavContacts)
          if (contact && relation !== null && !relBox.hidden) setRelation(contact, relation).catch((e) => toast(t('contact_failed', { e: errText(e) }), 'warning'));
          // a face of a group without a name: the name goes to the whole group (every face found of that person)
          if (face && face.person && !face.name && name && !people.some((p) => p.name && p.name.toLowerCase() === name.toLowerCase())) { out = (await api('photos.person.save', { id: face.person, name, contact })).person; await markMe(); return; }
          // only "This is me", without a name: the whole group of this face is the owner of the account
          if (face && !name && isMe.checked && face.person) { out = { id: face.person, me: !!face.me }; await markMe(); return; }
          if (face) { if (!name) return false; out = (await assignFaces({ ids: [face.id], name, contact })).person; await markMe(); return; }
          try { out = (await api('photos.person.save', { id: person.id, name, contact })).person; } catch (e) {
            if (e.code !== 'name_used') throw e;
            if (!(await confirm(t('merge_q', { name }), t('merge_t'), t('merge'), false))) return false;
            const r = await api('photos.person.save', { id: person.id, name, contact, merge: true });
            // merged into the person with that name: the page of this one gives way to it
            out = { ...r.person, merged: true };
            mergedNote(r.merge, r.person);
          }
          await markMe();
          if (contact && contact !== person?.contact && !chosen) toast(t('contact_made', { name }), 'success');
        } },
      ].filter(Boolean),
      onclose: () => resolve(out),
    });
    make.addEventListener('change', () => { showRel(); setTimeout(() => import('./account.js').then((a) => a.setPrefs({ faceContacts: make.checked }).catch(() => {})), 0); });
    api('photos.people').then((r) => { people = r.people; draw(); }).catch(() => {});
    if (cur?.name) draw();
  });
}

/** "Merged", with «Undo» (also in Recent actions): the two are separate again */
function mergedNote(mid, into) {
  did(into?.name || into?.me ? t('merged_into', { name: whoName(into) }) : t('merged'), mid ? () => undoMerge(mid) : null, { icon: 'merge' });
}
/** A merge taken back: the person that went comes back with its faces (on a page of a person: that one opens) */
async function undoMerge(mid) {
  const r = await api('photos.person.unmerge', { merge: mid });
  if (location.hash.startsWith('#/person/') && (r.person || r.into)) go('#/person/' + (r.person || r.into).id);
  dispatchEvent(new CustomEvent('savphotos-people', { detail: r }));
  return r;
}

/**
 * "Separate again": the people merged into this one (by "Same person as…" or the same name), each with the face it had;
 * one pressed comes out of it with the faces it brought (those not given to someone else since).
 */
async function unmergeDialog(person, done) {
  const r = await api('photos.person.merges', undefined, { id: person.id });
  const list = h('div.umlist');
  const draw = (items) => put(list, items.length ? items.map((m) => h('div.umrow', m.face ? h('img', { src: faceUrl(m.face), alt: '' }) : h('span.umnoface', icon('user')),
    h('span.umtext', h('b', m.name || (m.me ? t('me') : t('no_name_yet'))), h('small', [t(m.faces === 1 ? 'um_faces_1' : 'um_faces', { n: m.faces }), new Date(m.at).toLocaleDateString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { day: 'numeric', month: 'short', year: 'numeric' })].join(' · '))),
    btn(t('um_separate'), { size: 'sm', icon: 'split', onclick: async (e) => {
      const b = e.currentTarget; b.loading = true;
      try {
        const x = await api('photos.person.unmerge', { merge: m.id });
        items = items.filter((y) => y.id !== m.id); draw(items);
        did(t('um_done', { name: whoName(x.person) }), null, { icon: 'split' });
        dispatchEvent(new CustomEvent('savphotos-people', { detail: x }));
        if (x.into) done?.({ ...x.into });
        else done?.(null);
      } catch (err) { toast(errText(err), 'danger'); b.loading = false; }
    } }))) : empty('split', t('um_none'), ''));
  draw(r.merges);
  dialog({ title: t('um_title'), width: '30rem', body: [h('p.muted', t('um_t', { name: whoName(person) })), list], actions: [{ label: t('done'), primary: true }] });
}

/**
 * A person chosen among all of them (the hidden ones too): a search box over the names (accents and case aside), the
 * people with a name first. withNew: when the search finds nobody with that name, "New person «…»" too ({name}).
 * Resolves the person, {name}, or null (closed).
 */
export async function pickPerson({ title, text, exclude = null, withNew = false }) {
  const r = await api('photos.people');
  const others = r.people.filter((p) => p.id !== exclude).sort((a, b) => (b.me - a.me) || (!!b.name - !!a.name) || (a.hidden - b.hidden) || b.count - a.count);
  return new Promise((resolve) => {
    let out = null;
    const fold = (x) => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const choose = (x) => { out = x; d.hide(); };
    const cards = others.map((p) => [p, h('button.pcard' + (p.hidden ? '.phidden' : ''), { type: 'button', onclick: () => choose(p) },
      h('img', { src: faceUrl(p.face), alt: '' }), h('b', whoName(p), meTag(p)), h('small', t(p.count === 1 ? 'n_photos_1' : 'n_photos', { n: p.count })))]);
    const grid = h('div.pgrid.small'), none = h('p.muted.mnone', { hidden: true }, t('no_results')), add = h('div.mnew');
    const find = h('sav-input.mfind', { type: 'search', size: 'sm', placeholder: t('search_person'), clearable: true, autofocus: !matchMedia('(max-width: 900px)').matches, 'aria-label': t('search_person') }, icon('search', { slot: 'prefix' }));
    const filter = () => {
      const raw = (find.value || '').trim(), q = fold(raw);
      const hit = cards.filter(([p]) => !q || fold(p.name || '').includes(q) || (p.me && fold(t('me')).includes(q)));
      put(grid, hit.map(([, c]) => c));
      none.hidden = hit.length > 0 || withNew;
      const same = cards.some(([p]) => p.name && fold(p.name) === q);
      put(add, withNew && raw && !same ? btn(t('who_new_named', { name: raw.slice(0, 60) }), { size: 'sm', appearance: 'outline', icon: 'user-plus', onclick: () => choose({ name: raw.slice(0, 120) }) }) : null);
    };
    find.addEventListener('input', filter);
    find.addEventListener('sav-clear', filter);
    find.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') (grid.querySelector('.pcard') || add.querySelector('sav-button'))?.click(); });
    filter();
    const d = dialog({ title, width: '34rem', body: [text ? h('p.muted', text) : null, ...(others.length || withNew ? [find, add, grid, none] : [empty('users', t('no_people'), '')])],
      actions: [{ label: t('cancel') }], onclose: () => resolve(out) });
  });
}

/** Another person this one is the same as. */
export async function mergeDialog(person) {
  const p = await pickPerson({ title: t('merge_with'), text: t('merge_with_t', { name: person.name || (person.me ? t('me') : t('this_person')) }), exclude: person.id });
  if (!p) return null;
  try {
    const r = await api('photos.person.merge', { id: person.id, into: p.id });
    mergedNote(r.merge, r.person || p);
    return p;
  } catch (e) { toast(errText(e), 'danger'); return null; }
}

/**
 * "Who is this?": the faces SavPhotos is not sure of (two people almost as near, or one of two look-alikes), one at a time,
 * with the people it may be; each answer is a face chosen by hand, which SavPhotos learns from. Resolves when closed.
 */
export async function whoDialog() {
  const r = await api('photos.faces.doubts', undefined, { limit: 60 });
  let items = r.items, i = 0, answered = 0;
  if (!items.length) { toast(t('who_none'), 'success'); return 0; }
  const body = h('div.whob');
  const nm = (p) => p.name || (p.me ? t('me') : t('no_name_yet'));
  return new Promise((resolve) => {
    const d = dialog({ title: t('who_title'), width: '30rem', body, actions: [{ label: t('close') }], onclose: () => resolve(answered) });
    const answer = async (x, person) => {
      body.classList.add('busy');
      try { await assignFaces(person?.name ? { ids: [x.face], name: person.name } : person ? { ids: [x.face], person } : { ids: [x.face] }); answered++; next(); } catch (e) { toast(errText(e), 'danger'); } finally { body.classList.remove('busy'); }
    };
    const next = () => { i++; draw(); };
    function draw() {
      const x = items[i];
      if (!x) { put(body, empty('check', t('who_done'), t(answered === 1 ? 'who_done_t1' : 'who_done_t', { n: answered }))); return; }
      put(body, h('small.muted.whon', t('who_n', { i: i + 1, n: items.length })),
        h('a.whoface', { href: '#/photo/' + x.id, title: t('who_open'), onclick: (e) => { e.preventDefault(); window.open('#/photo/' + x.id, '_blank', 'noopener'); } }, h('img', { src: faceUrl(x.face), alt: '' })),
        h('p.whoq', t(x.people.length === 1 ? 'who_q1' : 'who_q', { name: nm(x.people[0]) })),
        h('div.whoc', x.people.map((p) => h('button.wcand', { type: 'button', onclick: () => answer(x, p.id) }, p.face ? h('img', { src: faceUrl(p.face), alt: '' }) : icon('user'), h('b', nm(p))))),
        // someone else SavPhotos did not suggest: chosen among all the people (or a new one with a name)
        h('div.whoa', btn(t('who_pick'), { size: 'sm', appearance: 'outline', icon: 'users', onclick: async () => { const p = await pickPerson({ title: t('who_pick_title'), text: t('who_pick_t'), withNew: true }); if (p) answer(x, p.name && !p.id ? { name: p.name } : p.id); } }),
          btn(t('who_else'), { size: 'sm', appearance: 'ghost', icon: 'user-plus', onclick: () => answer(x, null) }), btn(t('who_skip'), { size: 'sm', appearance: 'ghost', icon: 'arrow-right', onclick: next })));
    }
    draw();
    void d;
  });
}

/** Who this person looks like (twins, siblings): chosen among the others; a press marks or unmarks one. done(): changed. */
export async function alikeDialog(person, done) {
  const r = await api('photos.people');
  const others = r.people.filter((p) => p.id !== person.id && !p.hidden);
  let alike = new Set((person.alike || []).map((p) => p.id));
  const grid = h('div.pgrid.small');
  const draw = () => put(grid, others.sort((a, b) => (alike.has(b.id) - alike.has(a.id)) || ((b.name ? 1 : 0) - (a.name ? 1 : 0))).map((p) => h('button.pcard' + (alike.has(p.id) ? '.on' : ''), { type: 'button', 'aria-pressed': String(alike.has(p.id)), onclick: async (e) => {
    const on = !alike.has(p.id), b = e.currentTarget;
    b.disabled = true;
    try {
      const x = await api('photos.person.alike', { id: person.id, other: p.id, on });
      // turned on, the faces SavPhotos placed by itself among the two looked at again (here, match.js; with "device and
      // server" the server already did: asked)
      if (on && x.asked == null) x.asked = await recheckHere([person.id, p.id]);
      if (on) alike.add(p.id); else alike.delete(p.id);
      person = x.person || person; done?.(person);
      toast(on ? (x.asked ? t(x.asked === 1 ? 'alike_on_1' : 'alike_on', { n: x.asked, name: whoName(p) }) : t('alike_on_0', { name: whoName(p) })) : t('alike_off', { name: whoName(p) }), on ? 'success' : 'neutral');
      draw();
    } catch (err) { toast(errText(err), 'danger'); b.disabled = false; }
  } }, h('img', { src: faceUrl(p.face), alt: '' }), h('b', whoName(p)), alike.has(p.id) ? h('small.pon', icon('check'), t('alike_yes')) : h('small', t(p.count === 1 ? 'n_photos_1' : 'n_photos', { n: p.count })))));
  draw();
  dialog({ title: t('alike_title', { name: whoName(person) }), width: '36rem', body: [h('p.muted', t('alike_t')), others.length ? grid : empty('users', t('no_people'), '')], actions: [{ label: t('done'), primary: true }] });
}

/** The faces SavPhotos placed by itself in this person (and its look-alikes) looked at again: the doubtful ones are asked. */
async function recheck(p, done) {
  const asked = await recheckHere([p.id, ...(p.alike || []).map((a) => a.id)]);
  if (asked) { toast(t(asked === 1 ? 'recheck_1' : 'recheck_n', { n: asked }), 'warning'); await whoDialog(); }
  else toast(t('recheck_0'), 'success');
  done((await api('photos.person', undefined, { id: p.id }).catch(() => ({}))).person || p);
}

/**
 * "Not a person": the faces of these people are something else (an animal, a statue, a picture…). They leave People and
 * are never found as faces again; what they are can be said (an animal: those photos go to Animals too). done(): finished.
 */
export function notPersonDialog(list, done) {
  const many = list.length > 1;
  const what = select(t('np_what'), [['', t('np_other')], ...ANIMAL_KINDS.map((k) => [k, animalName(k)])], '');
  dialog({
    title: t(many ? 'np_title_n' : 'np_title', { n: list.length }), width: '28rem',
    body: [h('p', t(many ? 'np_text_n' : 'np_text')), animalsOn() ? what : null],
    actions: [{ label: t('cancel') }, {
      label: t('np_ok'), primary: true, run: async () => {
        const animal = animalsOn() ? what.value || null : null;
        let photos = 0;
        for (const p of list) photos += (await api('photos.person.notface', { id: p.id, animal })).photos || 0;
        toast(animal ? t('np_done_animal', { kind: animalName(animal) }) : t('np_done'), 'success');
        done();
      },
    }],
  });
}

/**
 * Check the faces of a person one by one: all of them (the newest first, 120 at a time), each as SavPhotos cut it; those
 * that are someone else are chosen (a tap) and "Not {name}" takes them away (with Undo): nobody's, and faces like them never
 * go to this person again. The magnifier opens the whole photo. done(p): the person after the changes (null: gone).
 */
export function reviewDialog(p, done) {
  // you (the person marked as you, without a name): "Not me", "Your faces"
  // without a name: "Not this person", "Faces of this person"
  const who = whoName(p), sel = new Set(), mine = p.me && !p.name, anon = !p.me && !p.name;
  const T = (k, o = {}) => t(mine ? k + '_me' : anon ? k + '_anon' : k, { name: who, ...o });
  let next = null, changed = false;
  const grid = h('div.rvgrid', { role: 'list' }), moreBox = h('div.rvmore');
  const count = h('small.muted');
  const okBtn = h('sav-button', { slot: 'footer', variant: 'danger', appearance: 'solid', icon: 'user-x', disabled: true }, T('rv_not'));
  const sync = () => {
    okBtn.disabled = !sel.size;
    okBtn.textContent = sel.size ? T('rv_not_n', { n: sel.size }) : T('rv_not');
    // each card (its wrapper: the border, the ×) and its button (aria-pressed)
    for (const w of grid.children) { const on = sel.has(+w.dataset.face); w.classList.toggle('on', on); w.querySelector('.rvface')?.setAttribute('aria-pressed', String(on)); }
  };
  const card = (f) => {
    const c = h('button.rvface', { type: 'button', role: 'listitem', 'data-face': f.face, 'aria-pressed': 'false', title: f.name, onclick: () => { if (sel.has(f.face)) sel.delete(f.face); else sel.add(f.face); sync(); } },
      h('img', { src: faceUrl(f.face), alt: t('face_in', { name: f.name }), loading: 'lazy', draggable: 'false' }),
      h('span.rvx', { 'aria-hidden': 'true' }, icon('x')),
      f.manual ? h('span.rvhand', { title: t('rv_hand') }, icon('check')) : null,
      h('small', f.t ? new Date(f.t.replace(' ', 'T')).toLocaleDateString((getLang() === 'it' ? 'it-IT' : 'en-GB'), { day: 'numeric', month: 'numeric', year: '2-digit' }) : f.name));
    const look = iconBtn('folder-open', t('open_photo'), async () => {
      const { openViewer } = await import('./viewer.js');
      const { fmtOf } = await import('./grid.js');
      openViewer({ items: [{ id: f.id, v: f.v, name: f.name, mime: f.mime, t: f.t, size: f.size, w: f.w || undefined, h: f.h || undefined, fmt: fmtOf(f.mime, f.name) }], index: 0 });
    }, { class: 'rvlook', size: 'sm' });
    return h('div.rvwrap', { 'data-face': f.face }, c, look);
  };
  async function page() {
    put(moreBox, h('sav-spinner'));
    try {
      const r = await api('photos.person.faces', undefined, { id: p.id, ...(next ? { before: next } : {}) });
      next = r.next;
      grid.append(...r.faces.map(card));
      count.textContent = t(grid.children.length === 1 && !next ? 'rv_count_1' : 'rv_count', { n: grid.children.length.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) + (next ? '+' : '') });
      put(moreBox, next ? btn(t('show_more'), { size: 'sm', onclick: page }) : grid.children.length ? null : h('p.muted', t('rv_none')));
    } catch (e) { put(moreBox, h('p.muted', errText(e))); }
  }
  const d = dialog({
    title: T('rv_title'), width: '52rem', cls: 'rvdlg',
    body: [h('p.muted.small', T('rv_text')), count, grid, moreBox],
    onclose: () => { if (changed) done(p); },
  });
  okBtn.addEventListener('click', async () => {
    if (!sel.size || okBtn.loading) return;
    okBtn.loading = true;
    try {
      const ids = [...sel];
      const r = await api('photos.person.notthis', { id: p.id, faces: ids });
      changed = true;
      if (r.person) p = { ...p, ...r.person };
      for (const id of r.faces) grid.querySelector(`.rvwrap[data-face="${id}"]`)?.remove();
      sel.clear(); sync();
      count.textContent = t(grid.children.length === 1 && !next ? 'rv_count_1' : 'rv_count', { n: grid.children.length.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) + (next ? '+' : '') });
      did(T(r.faces.length === 1 ? 'rv_done_1' : 'rv_done', { n: r.faces.length }), async () => { await assignFaces({ ids: r.faces, person: p.id }); done(p); }, { icon: 'user-x' });
    } catch (e) { toast(errText(e), 'danger'); } finally { okBtn.loading = false; }
  });
  d.append(okBtn);
  page();
}

/**
 * The name of these people taken away (and their link to a contact of SavContacts): they stay, with all their faces and
 * photos, among those without a name. With Undo (name and contact back). done(people after).
 */
export async function unnameMany(list, done) {
  const named = list.filter((p) => p.name);
  if (!named.length) return;
  const was = named.map((p) => ({ id: p.id, name: p.name, contact: p.contact || null }));
  const out = [];
  for (const p of named) out.push((await api('photos.person.save', { id: p.id, name: '' })).person || { ...p, name: null, contact: null });
  did(named.length === 1 ? t('unname_done', { name: was[0].name }) : t('unname_done_n', { n: named.length }), async () => {
    for (const w of was) await api('photos.person.save', { id: w.id, name: w.name, contact: w.contact });
    done(null);
  }, { icon: 'tag-x' });
  done(out);
}

/** The menu of a person (its ⋮ and its right click). done(p | null): changed (null: gone, merged into another). */
export function personMenu(p, done) {
  return [
    ['pencil', t(p.name ? 'rename_person' : 'add_name'), async () => { const x = await nameDialog({ person: p }); if (x) done(x.merged ? null : x, x); }],
    p.name ? ['tag-x', t('unname'), () => unnameMany([p], (xs) => done(xs ? xs[0] : p))] : null,
    [p.me ? 'user-x' : 'user-check', t(p.me ? 'not_me' : 'this_is_me'), async () => done(await setMe(p, !p.me))],
    p.contact ? ['external-link', t('open_contact'), () => window.open('../savcontacts/#/c/' + p.contact, '_blank', 'noopener')] : null,
    ['merge', t('merge_with'), async () => { const x = await mergeDialog(p); if (x) done(null, x); }],
    p.merges ? ['split', t('um_menu'), () => unmergeDialog(p, done)] : null,
    ['users', t('alike_menu'), () => alikeDialog(p, (x) => done(x))],
    ['scan-face', t('recheck'), () => recheck(p, done)],
    ['list-checks', t('rv_menu'), () => reviewDialog(p, (x) => done(x))],
    ['paw-print', t('np_menu'), () => notPersonDialog([p], () => done(p.name ? { ...p, count: 0 } : null))],
    [p.hidden ? 'eye' : 'eye-off', t(p.hidden ? 'show_person' : 'hide_person'), async () => { await api('photos.person.hide', { id: p.id, hidden: !p.hidden }); done({ ...p, hidden: !p.hidden }); }],
  ];
}

// ------------------------------------------------------------------ the page of the people

export async function peoplePage(root) {
  let showHidden = false, gone = false;
  const head = h('div.dhead'), note = h('div.lnote'), box = h('div.pbox');
  const main = h('main.hmain.dmain', head, note, box);
  frame(root, 'people', main, { cls: 'photos' });
  document.title = t('people') + ' – SavPhotos';
  // many people chosen (the circle of a card, Ctrl/⌘ or Shift, the rectangle of the mouse): merged into one, hidden or shown
  const sel = new Set(), choose = chooser(sel, () => sync());
  let cards = new Map(), order = [], anchor = -1;
  const selectAll = () => { order.forEach((p) => sel.add(p.id)); sync(); };
  commands([t('people'), [['refresh-cw', t('look_again'), () => kickFaces(true)], ['square-check', t('select_all'), selectAll]]]);

  let data = null;
  async function load() {
    try { data = await api('photos.people'); } catch (e) { if (!gone) { if (!data) put(note); put(box, h('div.dempty', empty('cloud-off', errText(e)))); } return; }
    if (gone) return;
    draw();
    if (data.on && data.left > 0 && !facesBusy()) kickFaces();
    contactsAgain(false);
  }
  // the names of SavContacts (changed there): the people again when some changed
  // and "This is me" as SavContacts has it
  const contactsAgain = (force) => {
    if (!data) return;
    Promise.all([syncContacts(data.people, force), syncMe(data.people, force)]).then(([ch, me]) => { if ((ch || me) && !gone) load(); });
  };
  const stopContacts = onContactsChanged(contactsAgain);
  const chosen = () => data.people.filter((p) => sel.has(p.id));
  /** the header: the title and its buttons, or what is chosen and what can be done with it */
  function drawHead() {
    const hidden = data.people.filter((p) => p.hidden).length;
    choose.mark(root.firstElementChild);
    if (choose.on) {
      const list = chosen(), allHidden = list.every((p) => p.hidden);
      put(head, selBar(() => choose.clear(), t(sel.size === 1 ? 'n_people_chosen_1' : 'n_people_chosen', { n: sel.size }), inApp() && sel.size < order.length ? iconBtn('square-check', t('select_all'), selectAll) : null, !sel.size ? null : [
        list.length > 1 ? btn(h('span.lbl', t('merge')), { icon: 'merge', label: t('merge_people_btn'), size: 'sm', variant: 'primary', appearance: 'solid', onclick: () => mergeMany(list) }) : null,
        // their names taken away (the people and their faces stay, without a name), with Undo
        list.some((p) => p.name) ? btn(h('span.lbl', t(list.length === 1 ? 'unname' : 'unname_many')), { icon: 'tag-x', label: t(list.length === 1 ? 'unname' : 'unname_many'), size: 'sm', appearance: 'ghost', onclick: () => unnameMany(list.filter((p) => p.name), () => { sel.clear(); load(); }) }) : null,
        btn(h('span.lbl', t(allHidden ? 'show_person' : 'hide_person')), { icon: allHidden ? 'eye' : 'eye-off', label: t(allHidden ? 'show_person' : 'hide_person'), size: 'sm', appearance: 'ghost', onclick: () => hideMany(list, !allHidden) }),
        // everything else that can be done with them (with one: the whole menu of that person)
        dropBtn('ellipsis-vertical', t('more'), () => chosenMenu().filter((x) => !x?.head), { caret: false, placement: 'bottom-end' })]));
      return;
    }
    put(head, h('h1', t('people')), data.people.length ? h('small.dcount', t('n_people', { n: data.people.filter((p) => showHidden || !p.hidden).length })) : null, h('span.grow'),
      hidden ? btn(h('span.lbl', t(showHidden ? 'hide_hidden' : 'show_hidden', { n: hidden })), { size: 'sm', appearance: 'ghost', icon: showHidden ? 'eye-off' : 'eye', label: t(showHidden ? 'hide_hidden' : 'show_hidden', { n: hidden }), onclick: () => { showHidden = !showHidden; draw(); } }) : null,
      inApp() && order.length ? iconBtn('square-check', t('select'), () => choose.start()) : null, iconBtn('settings', t('settings'), () => go('#/settings/photos')));
  }
  /** what can be done with the people chosen: the bar of the header, and the right click */
  const chosenMenu = () => {
    const list = chosen(), allHidden = list.every((p) => p.hidden);
    const clear = ['x', t('clear_sel'), () => { sel.clear(); sync(); }];
    // one chosen: the usual menu of that person
    if (list.length === 1) return [{ head: whoName(list[0]) }, ...personMenu(list[0], () => { sel.clear(); load(); }), '-', clear];
    return [{ head: t('n_people_chosen', { n: list.length }) },
      ['merge', t('merge_people_btn'), () => mergeMany(list)],
      list.some((p) => p.name) ? ['tag-x', t('unname_many'), () => unnameMany(list, () => { sel.clear(); load(); })] : null,
      list.length <= 8 ? ['users', t('alike_many'), () => alikeMany(list)] : null,
      ['scan-face', t('recheck_many'), () => recheckMany(list)],
      ['paw-print', t('np_menu'), () => notPersonDialog(list, () => { sel.clear(); load(); })],
      [allHidden ? 'eye' : 'eye-off', t(allHidden ? 'show_person' : 'hide_person'), () => hideMany(list, !allHidden)], '-',
      clear];
  };
  /** they look alike (twins, siblings): each with each other; SavPhotos then asks when a face could be either */
  async function alikeMany(list) {
    let asked = 0;
    try {
      for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
        const x = await api('photos.person.alike', { id: list[a].id, other: list[b].id, on: true });
        if (x.asked != null) asked += x.asked; // the server looked again ("device and server")
      }
      if (onDevice()) asked = await recheckHere(list.map((p) => p.id));
    } catch (e) { toast(errText(e), 'danger'); }
    toast(asked ? t(asked === 1 ? 'alike_many_on_1' : 'alike_many_on', { n: asked }) : t('alike_many_0', { n: list.length }), 'success');
    sel.clear();
    load();
  }
  /** the faces SavPhotos placed by itself in these people looked at again; the doubtful ones are asked */
  async function recheckMany(list) {
    let asked = 0;
    try { for (const p of list) asked += await recheckHere([p.id, ...(p.alike || []).map((a) => a.id)]); } catch (e) { toast(errText(e), 'danger'); }
    sel.clear();
    if (asked) { toast(t(asked === 1 ? 'recheck_1' : 'recheck_n', { n: asked }), 'warning'); await whoDialog(); } else toast(t('recheck_0'), 'success');
    load();
  }
  /** the cards and the header as the choice is now */
  function sync() {
    for (const [id, c] of cards) { const on = sel.has(id); c.classList.toggle('on', on); const k = c.querySelector('sav-checkbox.pick'); if (k && k.checked !== on) k.checked = on; }
    box.classList.toggle('selecting', sel.size > 0);
    drawHead();
  }
  /** many people into one: the one that stays is chosen (it keeps its name), the others' faces go into it; with Undo */
  async function mergeMany(list) {
    if (list.length < 2) return;
    const best = [...list].sort((a, b) => (b.me - a.me) || (!!b.name - !!a.name) || b.count - a.count)[0];
    let into = best.id;
    const names = new Set(list.map((p) => p.name).filter(Boolean));
    const opts = list.map((p) => {
      const b = h('button.pcard' + (p.id === into ? '.on' : ''), { type: 'button', 'aria-pressed': String(p.id === into), onclick: () => { into = p.id; opts.forEach((o) => { const on = o.dataset.id === String(p.id); o.classList.toggle('on', on); o.setAttribute('aria-pressed', String(on)); }); } },
        h('img', { src: faceUrl(p.face), alt: '' }), h('b', whoName(p), meTag(p)), h('small', t(p.count === 1 ? 'n_photos_1' : 'n_photos', { n: p.count })));
      b.dataset.id = String(p.id);
      return b;
    });
    const ok = await new Promise((res) => dialog({ title: t('merge_people_q', { n: list.length }), width: '34rem',
      body: [h('p.muted', t('merge_people_t')), h('div.pgrid.small', opts), names.size > 1 ? h('sav-alert', { variant: 'warning', appearance: 'soft' }, icon('alert-triangle', { slot: 'icon' }), t('merge_people_names')) : null],
      actions: [{ label: t('cancel'), run: () => res(false) }, { label: t('merge'), primary: true, run: () => res(true) }], onclose: () => res(false) }));
    if (!ok) return;
    const target = list.find((p) => p.id === into), mids = [];
    try {
      for (const p of list) if (p.id !== into) { const r = await api('photos.person.merge', { id: p.id, into }); if (r.merge) mids.push(r.merge); }
    } catch (e) { toast(errText(e), 'danger'); }
    sel.clear();
    did(t('merged_people', { n: mids.length + 1, name: whoName(target) }), mids.length ? async () => {
      for (const m of [...mids].reverse()) await api('photos.person.unmerge', { merge: m });
      dispatchEvent(new CustomEvent('savphotos-people', { detail: {} }));
    } : null, { icon: 'merge' });
    load();
  }
  /** many people hidden (or shown again) at once; with Undo */
  async function hideMany(list, hide) {
    const ids = list.filter((p) => !!p.hidden !== hide).map((p) => p.id);
    if (!ids.length) return;
    const set = (v) => Promise.all(ids.map((id) => api('photos.person.hide', { id, hidden: v })));
    try { await set(hide); } catch (e) { toast(errText(e), 'danger'); }
    sel.clear();
    did(t(hide ? (ids.length === 1 ? 'hidden_people_1' : 'hidden_people') : (ids.length === 1 ? 'shown_people_1' : 'shown_people'), { n: ids.length }), async () => { await set(!hide); load(); }, { icon: hide ? 'eye-off' : 'eye' });
    load();
  }
  function draw() {
    // (one without a name whose photos are all left out by the settings, folders or kinds of file: nothing to open)
    const list = data.people.filter((p) => (showHidden || !p.hidden) && (p.count > 0 || p.name || p.me));
    for (const id of [...sel]) if (!list.some((p) => p.id === id)) sel.delete(id);
    cards = new Map(); order = [];
    drawHead();
    drawNote();
    drawWho();
    if (!data.on) { put(box, h('div.dempty', empty('smile', t('faces_off'), t('faces_off_t'), btn(t('open_settings'), { icon: 'settings', onclick: () => go('#/settings/photos') })))); return; }
    if (!list.length) { put(box, h('div.dempty', empty('smile', t('no_people'), data.left ? t('no_people_wait') : t('no_people_t')))); return; }
    const named = list.filter((p) => p.name || p.me), other = list.filter((p) => !p.name && !p.me);
    order = [...named, ...other];
    const card = (p) => {
      const i = order.indexOf(p);
      const c = h('a.pcard' + (p.hidden ? '.phidden' : ''), { href: '#/person/' + p.id, draggable: 'false',
        onclick: (e) => {
          if (choose.ended() || band.swallow) { band.swallow = false; e.preventDefault(); return; }
          // choosing: with Ctrl/⌘ or Shift, or while someone is already chosen (as in Albums and in SavDrive)
          if (!(e.metaKey || e.ctrlKey || e.shiftKey || choose.on)) return;
          e.preventDefault();
          if (e.shiftKey && anchor >= 0) { const [x, z] = anchor < i ? [anchor, i] : [i, anchor]; for (let k = x; k <= z; k++) sel.add(order[k].id); } else if (sel.has(p.id)) sel.delete(p.id); else sel.add(p.id);
          anchor = i;
          sync();
        } }, h('img', { src: faceUrl(p.face), alt: '', loading: 'lazy', draggable: 'false' }), h('b', whoName(p), meTag(p)), h('small', t(p.count === 1 ? 'n_photos_1' : 'n_photos', { n: p.count })), p.contact ? h('span.pcon', { title: t('in_contacts') }, icon('contact')) : null);
      // the circle, outside the link (pressing it never opens the person)
      const pick = h('sav-checkbox.pick', { 'aria-label': t('select_item', { name: whoName(p) }) });
      pick.addEventListener('change', () => { if (pick.checked) sel.add(p.id); else sel.delete(p.id); anchor = i; sync(); });
      const w = h('div.pwrap', { 'data-id': p.id, onpointerdown: (e) => choose.down(e), oncontextmenu: (e) => { if (choose.hold(p.id)) { e.preventDefault(); e.stopPropagation(); } } }, pick, c);
      // the right click: on one of many chosen, what can be done with all of them; otherwise the menu of this person
      w.soMenu = () => (sel.has(p.id) && sel.size > 1 ? chosenMenu() : [['folder-open', t('open_place'), () => go('#/person/' + p.id)], installed ? null : ['app-window', t('new_tab'), () => window.open(c.href, '_blank', 'noopener')], '-', ...personMenu(p, () => load())]);
      cards.set(p.id, w);
      return w;
    };
    put(box, named.length ? h('section', h('h3.dayh', h('span', t('named'))), h('div.pgrid', named.map(card))) : null,
      other.length ? h('section', h('h3.dayh', h('span', t('unnamed'))), h('p.muted.small', t('unnamed_t')), h('div.pgrid', other.map(card))) : null);
    sync();
  }
  // the faces SavPhotos is not sure of: asked here, until answered
  const who = h('div.whonote');
  note.after(who);
  function drawWho() {
    if (!data?.on || !data.doubts) { put(who); return; }
    put(who, h('sav-alert', { variant: 'warning', appearance: 'soft' }, icon('help-circle', { slot: 'icon' }),
      h('span', t(data.doubts === 1 ? 'who_note_1' : 'who_note', { n: data.doubts })), ' ', btn(t('who_btn'), { size: 'sm', variant: 'warning', appearance: 'solid', icon: 'users', onclick: async () => { if (await whoDialog()) load(); } })));
  }
  function drawNote() {
    if (!data?.on || !data.left) { put(note); return; }
    put(note, scanNote('faces', data.left, t('faces_left', { n: data.left.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) }), t(onDevice() ? 'faces_local' : 'faces_mixed')));
  }
  let refresh = 0;
  const progress = (e) => {
    if (!data || gone) return;
    data.left = e.detail.left;
    drawNote();
    // the people again now and then while it looks, and at the end
    if (e.detail.done || ++refresh % 6 === 0) load();
  };
  addEventListener('savphotos-faces', progress);
  addEventListener('savphotos-share', drawNote); // paused, resumed
  // a merge taken back («Undo»): the people again
  const again = () => { if (!gone) load(); };
  addEventListener('savphotos-people', again);
  // the rectangle of SavDrive: press and drag with the mouse, also starting on a face
  const band = bandSelect(main, { sel, item: '.pwrap', items: () => [...cards], onChange: () => drawHead(), onEmpty: () => { if (sel.size) { sel.clear(); sync(); } },
    skip: 'sav-button, sav-checkbox, sav-dropdown, sav-tooltip, a:not(.pcard), sav-input, sav-alert, .selbar, .dhead' });
  // Escape: nobody chosen; Ctrl/⌘+A: everybody shown
  const keys = (e) => {
    if (!data || e.target.closest?.('sav-input, input, textarea, sav-dialog, sav-dropdown')) return;
    if (e.key === 'Escape' && sel.size) { sel.clear(); sync(); }
    else if ((e.metaKey || e.ctrlKey) && e.key === 'a' && order.length) { e.preventDefault(); selectAll(); }
  };
  addEventListener('keydown', keys);
  // the title and what is going on at once, before the first answer
  put(head, h('h1', t('people')));
  put(note, h('sav-alert', { variant: 'neutral' }, h('sav-spinner', { slot: 'icon' }), h('b', t('people_wait')), h('small.muted', ' ' + t(onDevice() ? 'faces_local' : 'faces_mixed'))));
  put(box, h('div.pgrid', Array.from({ length: 8 }, () => h('div.pcard', h('sav-skeleton', { shape: 'circle', style: 'width:96px;height:96px' }), h('sav-skeleton', { style: 'width:60%;height:.9rem' })))));
  await load();
  return () => { gone = true; removeEventListener('savphotos-faces', progress); removeEventListener('savphotos-share', drawNote); removeEventListener('savphotos-people', again); removeEventListener('keydown', keys); stopContacts(); };
}

/** The head of the photos of one person: the face, the name (pressed: to change it), its contact, its menu. */
export function personHead(p, changed) {
  const name = h('button.pname', { type: 'button', onclick: async () => { const x = await nameDialog({ person: p }); if (x) changed(x.merged ? null : x, x); } }, h('h1', whoName(p), meTag(p)), icon('pencil'));
  // who the person is to you, as the contact of SavContacts says
  const rel = h('sav-badge.prel', { size: 'sm', variant: 'neutral', appearance: 'soft', hidden: true });
  if (p.contact && !p.me) relationOf(p.contact).then((r) => { if (r && r !== 'me') { rel.textContent = relText(r); rel.hidden = false; } });
  const alike = (p.alike || []).length ? h('span.palike', icon('users'), t('looks_like'), ' ', ...p.alike.flatMap((a, i) => [i ? ', ' : '', h('a', { href: '#/person/' + a.id }, whoName(a))])) : null;
  return [h('img.pface', { src: faceUrl(p.face), alt: '' }), name, rel, alike,
    p.contact ? h('a.pconl', { href: '../savcontacts/#/c/' + p.contact, target: '_blank', rel: 'noopener', title: t('open_contact') }, icon('contact'), h('span.lbl', t('in_contacts'))) : null];
}

