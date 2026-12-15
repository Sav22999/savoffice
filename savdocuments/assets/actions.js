/** Small actions shared by the home and the writing screen. */
import {dialog, fail, h, toast} from './ui.js';
import {t} from './i18n.js';
import {S, keep} from './store.js';
import {readFile} from './files.js';

const RANK = ['viewer', 'commenter', 'editor', 'owner'];
export const can = (role, min) => RANK.indexOf(role) >= RANK.indexOf(min);

export const pickFile = (accept, multiple) => new Promise((res) => {
    const i = h('input', {type: 'file', accept, multiple});
    i.addEventListener('change', () => res([...i.files]));
    i.addEventListener('cancel', () => res([]));
    i.click();
});

export async function openFile(file, folder) {
    const note = toast(t('importing'), 'neutral', {duration: 0});
    try {
        location.hash = '#/d/' + (await keep(await readFile(file), {folder, guest: !S.user})); // without an account: a document of this visit only
    } catch (e) {
        fail(e);
    } finally {
        note.remove();
    }
}

/** «Use it without an account»: a new document or a file of the device, for this visit only (nothing is saved). */
export function guestStart() {
    dialog({title: t('guest_title'), width: '28rem', body: [h('p', t('guest_text')), h('p.muted.small', t('guest_text2'))],
        actions: [{label: t('cancel')}, {label: t('guest_open'), icon: 'file-up', run: () => { importFile().catch(fail); }}, {label: t('guest_new'), icon: 'plus', primary: true, run: () => { guestNew(t('untitled')).catch(fail); }}]});
}

/** A guest starts: a new empty document of this visit (nothing is saved: SavOffice.guest). */
export async function guestNew(title) {
    location.hash = '#/d/' + (await keep(await readFile(new File([''], (title || 'Document') + '.txt', {type: 'text/plain'})), {guest: true}));
}

export const ACCEPT = '.savdoc,.docx,.doc,.odt,.rtf,.html,.htm,.md,.txt';
export async function importFile(folder) {
    const [f] = await pickFile(ACCEPT);
    if (f) await openFile(f, folder);
}
