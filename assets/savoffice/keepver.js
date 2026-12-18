/**
 * SavOffice — the switch of a replacement chosen by the person: «Keep what it had as a version», with an "i" that tells
 * what versions are. The same words and look wherever a file is replaced: the question before an upload (upask.js), a
 * file found already there while uploading (SavDrive), Replace the original in the editors (photoedit.js, videoedit.js).
 * On at the start, unless the settings of the app say otherwise. Off: what the file had is deleted at once (SavDrive
 * api upload.start, version 'none'; in the Vault the file replaced goes for ever).
 *
 *   const k = keepSwitch(on, { vault });   k.el: the box to put in the window; k.on(): what was chosen
 */
const TEXT = {
  label: ['Keep what it had as a version', 'Tieni il contenuto di prima come versione'],
  on: ['It stays among the versions of the file for 30 days', 'Resta tra le versioni del file per 30 giorni'],
  on_vault: ['It stays among the versions of the file for 30 days, encrypted', 'Resta tra le versioni del file per 30 giorni, cifrato'],
  off: ['What it had is deleted at once and its space freed', 'Il contenuto di prima viene eliminato subito e il suo spazio si libera'],
  what: ['What versions are', 'Che cos’è il versionamento'],
  info: ['When a file is replaced, what it had is not lost: it stays as a version (v1, v2, v3…) for 30 days, at most 50 a file. From the menu of the file › Versions you can look at it, download it, restore it or keep it for ever. Versions count in your space.',
    'Quando un file viene sostituito, il contenuto di prima non si perde: resta come versione (v1, v2, v3…) per 30 giorni, al massimo 50 per file. Dal menu del file › Versioni puoi guardarla, scaricarla, ripristinarla o tenerla per sempre. Le versioni contano nel tuo spazio.'],
};
const it = () => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('it');
const w = (k) => TEXT[k][it() ? 1 : 0];

export function keepSwitch(on = true, { vault = false } = {}) {
  style();
  const help = (v) => w(v ? (vault ? 'on_vault' : 'on') : 'off');
  const tip = document.createElement('sav-info-tip');
  for (const [k, v] of Object.entries({ heading: w('what'), content: w('info'), placement: 'top', icon: 'info' })) tip.setAttribute(k, v);
  const sw = document.createElement('sav-switch');
  sw.setAttribute('size', 'sm');
  sw.setAttribute('help', help(on));
  if (on) sw.setAttribute('checked', '');
  sw.append(w('label'), ' ', tip);
  sw.addEventListener('change', () => sw.setAttribute('help', help(sw.checked)));
  const el = document.createElement('div');
  el.className = 'so-keepver';
  el.append(sw);
  return { el, on: () => !!sw.checked };
}

// how it looks, the same in every app (added once to the page)
function style() {
  if (document.getElementById('so-keepver-css')) return;
  const s = document.createElement('style');
  s.id = 'so-keepver-css';
  s.textContent = '.so-keepver { padding: .65rem .8rem; border-radius: var(--sav-radius); background: color-mix(in srgb, var(--sav-color-primary) 6%, transparent); } .so-keepver[hidden] { display: none; }';
  document.head.append(s);
}
