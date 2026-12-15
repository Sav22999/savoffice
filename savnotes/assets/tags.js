/** Tags of the notebooks (as in SavReads): the window to give tags to one or more notebooks, and the tags there are. */
import { dialog, h } from './ui.js';
import { getLang, t } from './i18n.js';
import { S, api } from './store.js';

/** The tags of the notebooks out of the trash: [{name, n}], by name (one entry per tag, whatever its case). */
export function allTags() {
  const m = new Map();
  for (const b of S.notebooks || []) {
    if (b.trashed) continue;
    for (const x of b.tags || []) { const k = x.toLowerCase(); const e = m.get(k); if (e) e.n++; else m.set(k, { name: x, n: 1 }); }
  }
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, getLang()));
}

/** The address of the notebooks with a tag. */
export const tagHref = (name) => '#/tag/' + encodeURIComponent(name);

/** The tags as written in a field of chips: no commas or #, at most 40 characters, the same tag once (as clean_tags on the server). */
function clean(list) {
  const out = [];
  for (let x of list) {
    x = String(x).replace(/[\u0000-\u001f\u007f,#]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (x && !out.some((y) => y.toLowerCase() === x.toLowerCase())) out.push(x);
  }
  return out.slice(0, 20);
}

/** The window of the tags of some notebooks (cards of S.notebooks, or {id, tags} of an open notebook): after(tags) when saved. */
export function tagsDialog(nbs, after) {
  const have = clean(nbs.flatMap((b) => b.tags || []));
  const input = h('sav-chip-input', { label: t('tags_of'), placeholder: t('add_tag'), help: t('tags_help'), value: have.join(','), suggestions: allTags().map((x) => x.name).join(',') });
  dialog({ title: nbs.length === 1 ? t('tags') : t('tags_n', { n: nbs.length }), width: '28rem', body: input, actions: [{ label: t('cancel') }, { label: t('save'), primary: true, run: async () => {
    const tags = clean(String(input.value ?? '').split(','));
    const r = await api('nb.tags', { ids: nbs.map((b) => b.id), tags });
    for (const b of nbs) {
      b.tags = r.tags;
      const card = S.notebooks?.find((x) => x.id === b.id);
      if (card && card !== b) card.tags = r.tags;
    }
    after?.(r.tags);
  } }] });
}
