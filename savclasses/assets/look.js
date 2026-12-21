/**
 * What a report points to (#/look/<report id>), for an administrator of SavOffice who opens it from Admin → SavClasses →
 * Reports: only that item (a class: its name and description; a post, a comment, a piece of work: what it holds, with its
 * files), never the rest of the class, and only while the report is open (api cls.look: every look is written in the log).
 */
import { h, put } from './ui.js';
import { t, when } from './i18n.js';
import { api, fileUrl } from './store.js';
import { head, kindIcon } from './shell.js';
import { REASONS } from '../../assets/savoffice/report.js';

export async function lookScreen(root, id) {
  const r = await api('cls.look', null, { report: id });
  const x = r.item;
  document.title = t('look_title') + ' – SavClasses';
  // the files of the reported item open for the administrator through the report (api cls.file &report=)
  const file = (f) => h('div.att', h('a.attm', { href: fileUrl(f.fid) + '&report=' + r.report.id, target: '_blank', rel: 'noopener noreferrer' }, h('span.atti', h('sav-icon', { name: 'file' })), h('span.attt', h('b', f.name), h('small', f.type))));
  const link = (l) => h('div.att', h('a.attm', { href: l.url, target: '_blank', rel: 'noopener noreferrer nofollow' }, h('span.atti', h('sav-icon', { name: 'link' })), h('span.attt', h('b', l.title || l.url), h('small', l.url))));
  const atts = (x.files?.length || x.links?.length) ? h('div.atts', (x.files || []).map(file), (x.links || []).map(link)) : null;
  const lines = [
    x.class ? t('look_in', { class: x.class }) : null,
    x.title ? t('look_under', { title: x.title }) : null,
    x.by ? t('look_by', { name: x.by }) : null,
    x.at ? when(x.at) : null,
  ].filter(Boolean).join(' · ');
  const reason = REASONS.includes(r.report.reason) ? r.report.reason : 'other';
  const body = r.kind === 'class'
    ? [h('h2', [x.name, x.section].filter(Boolean).join(' – ')), h('p.muted', [x.subject, x.room].filter(Boolean).join(' · ')), x.descr ? h('div.pbody', x.descr) : null]
    : r.kind === 'post'
      ? [h('h2', kindIcon(x.kind, x.wtype), ' ', x.title || t('what_ann')), x.body ? h('div.pbody', x.body) : null, atts]
      : r.kind === 'comment'
        ? [x.private ? h('p.muted.small', t('look_private')) : null, h('div.pbody', x.body)]
        : [h('h2', x.title), x.text ? h('div.pbody', x.text) : null, atts];
  put(root, h('div.page.look', h('div.lookw',
    head(t('look_title')),
    h('sav-alert', { variant: 'warning' }, t('look_t')),
    h('sav-card.lookc',
      h('p.small', h('b', t('look_kind_' + r.kind))), h('p.muted.small', lines),
      h('p.small', t('look_reason', { r: t('rsn_' + reason) }) + (r.report.note ? ' — ' + r.report.note : '')),
      r.suspended ? h('sav-badge', { variant: 'danger', appearance: 'soft', pill: true }, t('suspended_badge')) : null,
      ...body),
    h('p.muted.small', t('look_decide')))));
  return null;
}
