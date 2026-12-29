/**
 * The places of the photos: the map (map.js, drawn here without any service on the internet) with the photos grouped by
 * where they were taken, and the countries with their towns (found from the position written in each photo, on the server).
 * A group on the map opens the photos of that area (#/area/<s,w,n,e>), a town or a country its photos (#/place/<cc>/<town>).
 * #/places/<lat>,<lon>: the map starts there (the small map in the details of a photo).
 */
import { empty, errText, h, icon, installed, put } from './ui.js';
import { getLang, placeLocal, t } from './i18n.js';
import { api, thumbFor } from './store.js';
import { commands, frame, go } from './account.js';
import { merc, worldMap } from './map.js';

export async function placesPage(root, at = '') {
  let gone = false, map = null;
  const head = h('div.dhead', h('h1', t('locations'))), box = h('div.plbox', h('sav-skeleton.wmapsk', { shape: 'rect' }));
  const main = h('main.hmain.dmain', head, box);
  frame(root, 'locations', main, { cls: 'photos' });
  document.title = t('locations') + ' – SavPhotos';
  commands();
  let places, points;
  try { [places, points] = await Promise.all([api('photos.places'), api('photos.map')]); } catch (e) { put(box, h('div.dempty', empty('cloud-off', errText(e)))); return () => {}; }
  if (gone) return () => {};
  const n = places.located;
  put(head, h('h1', t('locations')), n ? h('small.dcount', t(n === 1 ? 'n_located_1' : 'n_located', { n: n.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) })) : null);
  if (!n) { put(box, h('div.dempty', empty('map-pin', t('no_places'), t('no_places_t')))); return () => {}; }
  const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(at);
  map = worldMap({ points: points.points, thumb: (x) => thumbFor(x), onArea: (bb) => go('#/area/' + bb.join(',')), focus: m ? merc(+m[1], +m[2]) : null });
  const lang = getLang() === 'it' ? 1 : 0;
  // the right click on a town or a country: its photos, or in a new tab (the address is copied by SavOffice's own menu)
  const linkMenu = (el) => { el.soMenu = () => [['folder-open', t('open_place'), () => go(el.getAttribute('href'))], installed ? null : ['app-window', t('new_tab'), () => window.open(el.href, '_blank', 'noopener')]]; return el; };
  const card = (cc, p) => linkMenu(h('a.plcard', { href: '#/place/' + cc + '/' + encodeURIComponent(p.place) },
    (() => { const im = h('span.plimg'); thumbFor({ id: p.cover.id, v: p.cover.v }).then((u) => { im.style.backgroundImage = `url("${u}")`; }, () => im.append(icon('image'))); return im; })(),
    h('span.pltext', h('b', placeLocal(p.place)), h('small', [placeLocal(p.region), t('n_items_short', { n: p.count.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) })].filter(Boolean).join(' · ')))));
  put(box, map, h('div.plcountries', places.countries.map((c) => h('section.plc',
    linkMenu(h('a.plch', { href: '#/place/' + c.cc }, h('h2', c.name ? c.name[lang] : c.cc), h('small.muted', t('n_items_short', { n: c.count.toLocaleString((getLang() === 'it' ? 'it-IT' : 'en-GB')) })), icon('chevron-right'))),
    h('div.plgrid', c.places.map((p) => card(c.cc, p)))))));
  return () => { gone = true; map?.destroy?.(); };
}
