/**
 * A presentation as the administrators look at it (?p=review&d=<uid>), opened from SavOffice Admin (Settings,
 * SavPresentations): its slides, read only. Only the ones with a link and the reported ones, and every look is written in
 * the log (admin.view). The administration itself is in SavOffice Admin (../admin/settings/#/savpresentations).
 */
import {get, h, icon, oops} from './core.js';
import {t, lang} from './i18n.js';
import {brand, credit} from './auth.js';
import {userMenu} from './home.js';
import {context} from './themes.js';
import {fluidThumb} from './render.js';
import {fixSlide} from './model.js';
import {skeleton} from '../../assets/savoffice/skeleton.js';

export async function reviewScreen(app, q) {
    document.body.classList.add('admin');
    document.title = t('admin') + ' – SavPresentations';
    const body = h('main.hmain.abody');
    const back = h('sav-button', {appearance: 'outline', variant: 'neutral', size: 'sm', href: `../admin/settings/${lang() === 'it' ? '?lang=it' : ''}#/savpresentations`}, icon('arrow-left', {slot: 'prefix'}), 'SavOffice Admin');
    app.append(h('header.htop', brand(), h('sav-badge', {variant: 'primary', appearance: 'soft', pill: true}, t('admin')), h('div.spacer'), back, userMenu()), h('div.hbody', body), credit());
    body.append(skeleton('cards'));
    try {
        const r = await get('admin.view', {d: q.get('d') || ''});
        r.meta.theme.colors ||= {};
        r.meta.theme.fonts ||= {};
        const ctx = context(r.meta);
        document.title = r.title + ' – SavPresentations';
        body.replaceChildren(h('h1.ah', r.title), h('div.grid.aview', ...r.slides.map((s, i) => fluidThumb(fixSlide(s.d), ctx, {index: i, count: r.slides.length}))));
    } catch (e) {
        body.replaceChildren();
        oops(e);
    }
}
