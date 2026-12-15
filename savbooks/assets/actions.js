/** Small actions shared by the home and the writing screen. */
import {dialog, fail, h, toast} from './ui.js';
import {t} from './i18n.js';
import {S, keep} from './store.js';
import {ACCEPT, readFile} from './files.js';

const RANK = ['viewer', 'commenter', 'editor', 'owner'];
export const can = (role, min) => RANK.indexOf(role) >= RANK.indexOf(min);

export const pickFile = (accept, multiple) => new Promise((res) => {
    const i = h('input', {type: 'file', accept, multiple});
    i.addEventListener('change', () => res([...i.files]));
    i.addEventListener('cancel', () => res([]));
    i.click();
});

/** Opens a file. An EPUB can also be read as it is (the shelf «To read», shelf.js): it is asked, unless the shelf is open. */
export async function openFile(file, folder) {
    if (/\.epub$/i.test(file.name)) {
        const shelf = await import('./shelf.js'), what = location.hash === '#/reading' ? 'read' : await shelf.askEpub(file.name);
        if (what === 'read') await shelf.addEpubs([file]).catch(fail);
        if (what !== 'write') return;
    }
    const note = toast(t('importing'), 'neutral', {duration: 0});
    try {
        location.hash = '#/d/' + (await keep(await readFile(file), {folder, guest: !S.user})); // without an account: a book of this visit only
    } catch (e) {
        fail(e);
    } finally {
        note.remove();
    }
}

/** «Use it without an account»: a new book or a file of the device, for this visit only (nothing is saved). */
export function guestStart() {
    dialog({title: t('guest_title'), width: '28rem', body: [h('p', t('guest_text')), h('p.muted.small', t('guest_text2'))],
        actions: [{label: t('cancel')}, {label: t('guest_open'), icon: 'file-up', run: () => { importFile().catch(fail); }}, {label: t('guest_new'), icon: 'plus', primary: true, run: () => { guestNew(t('untitled')).catch(fail); }}]});
}

/** A guest starts: a new empty book of this visit (nothing is saved: SavOffice.guest). */
export async function guestNew(title) {
    const {fromTemplate} = await import('./templates.js');
    location.hash = '#/d/' + (await keep({title: title || 'Book', ...fromTemplate('blank')}, {guest: true}));
}

export async function importFile(folder, accept = ACCEPT) {
    const [f] = await pickFile(accept);
    if (f) await openFile(f, folder);
}
