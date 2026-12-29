/**
 * The permissions of SavOffice: the same names, icons and words in every app, the ones of SavDrive, from the weakest:
 *
 *   view     Visione         sees that it exists, cannot open it
 *   read     Sola lettura    opens and reads it
 *   comment  Commento        read + comments
 *   add      Solo aggiunta   comment + adds new things (in a folder: uploads and new folders), never over what is there
 *   write    Scrittura       comment + changes (in a folder: uploads, new files and folders, renames)
 *   move     Spostare        write + moves what a folder holds
 *   delete   Eliminare       move + puts things into the trash
 *   none     Nessun accesso  (a rule that takes away what would come from above)
 *
 * Each app keeps the values it stores (viewer / commenter / editor, view / edit…) and says which level each one is, so
 * the people choosing see the same permission, with what it allows written under it, wherever they share something.
 * Writing can last until a time (writeUntil): after it, who wrote can only read.
 *
 *   import { shareLevels, DOC_LEVELS } from '../../assets/savoffice/levels.js';
 *   const L = shareLevels(DOC_LEVELS);               // or {view: 'read', edit: 'write'}, {folder: true} for folders
 *   L.name('editor') · L.text('editor') · L.text('editor', {you: true})
 *   L.select(value, (v) => …, {size: 'md', class: 'rolesel'})   a sav-select: each option with its icon and its words
 *   L.help()                                         «What each permission allows», folded
 *   L.until({role, until, ended}, async (iso | '') => …)          «Writes until…», only for a role that writes
 *   L.title('Report', n)                             «Share “Report”» / «Manage sharing of “Report”»: the title of the window
 *   L.people(async ({email, role, notify, starts, ends}) => …)   «People»: email, permission, «Share», the email and the schedule
 *   L.owner()                                        «Owner», at the end of the owner's row
 *   L.added({email, starts})                         the words of the toast once added: «Shared with…» / «Access scheduled»
 *   const inv = L.invite(); … inv.el … inv.value() → {notify, starts, ends} | null      the email and the schedule of a new person
 *   L.window({starts, ends, scheduled, notify}, async ({starts, ends}) => …)            «Access from… until…» under a person
 *   L.waiting(p)                                     «Scheduled» (who waits for the start) or «Expired» (who had it), next to the name
 *   if (!(await confirmRemove('Bob', 'Report'))) return;      «Remove access» asked first, the same words everywhere
 */
const IT = () => (document.documentElement.lang || navigator.language || 'en').startsWith('it');
const LEVELS = ['view', 'read', 'comment', 'add', 'write', 'move', 'delete'];
const NAMES = {
  none: ['No access', 'Nessun accesso'], view: ['View', 'Visione'], read: ['Read only', 'Sola lettura'], comment: ['Comment', 'Commento'], add: ['Add only', 'Solo aggiunta'],
  write: ['Write', 'Scrittura'], move: ['Move', 'Spostare'], delete: ['Delete', 'Eliminare'], owner: ['Owner', 'Proprietario'],
};
// [who is chosen, you] × [en, it]; the folder words where they differ
const TEXTS = {
  none: [['No access: here it does not exist for this person.', 'Nessun accesso: qui per questa persona non esiste.'], ['You have no access.', 'Non hai accesso.']],
  view: [['Sees that it exists, but cannot open it.', 'Vede che esiste, ma non può aprirne il contenuto.'], ['You can see that it exists, but not open it.', 'Puoi vedere che esiste, ma non aprirne il contenuto.']],
  read: [['Opens and reads it; cannot comment or change anything.', 'Apre e legge il contenuto; non può commentare né modificare nulla.'], ['You can open and read it, not comment or change it.', 'Puoi aprire e leggere il contenuto, non commentare né modificare.']],
  comment: [['As Read only, and can also add comments. Cannot change anything.', 'Come Sola lettura, e in più può lasciare commenti. Non può modificare nulla.'], ['You can open it and add comments, not change it.', 'Puoi aprire il contenuto e lasciare commenti, non modificarlo.']],
  add: [['As Comment, and can also add new things; never changes or removes what is there.', 'Come Commento, e in più può aggiungere cose nuove; non modifica né toglie mai ciò che c’è.'], ['You can add new things, not change or remove what is there.', 'Puoi aggiungere cose nuove, non modificare né togliere ciò che c’è.']],
  write: [['As Comment, and can also change the content.', 'Come Commento, e in più può modificare il contenuto.'], ['You can open, comment and change it.', 'Puoi aprire, commentare e modificare il contenuto.']],
  move: [['As Write, and can also move what it holds.', 'Come Scrittura, e in più può spostare ciò che contiene.'], ['You can also move what it holds.', 'Puoi anche spostare ciò che contiene.']],
  delete: [['As Move, and can also put things into the trash.', 'Come Spostare, e in più può mettere le cose nel cestino.'], ['You can also put things into the trash.', 'Puoi anche spostare le cose nel cestino.']],
  owner: [['Can do everything, also share and delete.', 'Può fare tutto, anche condividere ed eliminare.'], ['You can do everything.', 'Puoi fare tutto.']],
};
const FOLDER = {
  view: [['Sees that it exists, but cannot open it nor see what it holds.', 'Vede che esiste, ma non può aprirla né vedere cosa contiene.'], ['You can see that it exists, but not open it.', 'Puoi vedere che esiste, ma non aprirla.']],
  read: [['Opens it and sees what it holds; cannot comment or change anything.', 'La apre e vede ciò che contiene; non può commentare né modificare nulla.'], ['You can open it and see what it holds.', 'Puoi aprirla e vedere ciò che contiene.']],
  add: [['As Comment, and can also upload files and create folders. Never replaces, renames, moves or deletes: a name already there gets “(2)”.', 'Come Commento, e in più può caricare file e creare cartelle. Non sostituisce, rinomina, sposta né elimina mai: a un nome già presente si aggiunge «(2)».'], ['You can upload files and create folders, not change, move or delete what is there.', 'Puoi caricare file e creare cartelle, non modificare, spostare né eliminare ciò che c’è.']],
  write: [['As Comment, and can also upload, create files and folders, rename and change contents.', 'Come Commento, e in più può caricare file, creare file e cartelle, rinominare e cambiare i contenuti.'], ['You can open, comment and change it, and add files and folders.', 'Puoi aprirla, commentarla e modificarla, e aggiungere file e cartelle.']],
};
// Write where Add only comes before it (SavDrive folders): the step from Add only, not from Comment
const WRITE_AFTER_ADD = {
  file: [['As Add only, and can also change the content.', 'Come Solo aggiunta, e in più può modificare il contenuto.'], ['You can open, comment, add and change it.', 'Puoi aprire, commentare, aggiungere e modificare il contenuto.']],
  folder: [['As Add only, and can also rename, replace and change what it holds.', 'Come Solo aggiunta, e in più può rinominare, sostituire e cambiare ciò che contiene.'], ['You can add, rename, replace and change what it holds.', 'Puoi aggiungere, rinominare, sostituire e cambiare ciò che contiene.']],
};
const T = {
  help: ['What each permission allows', 'Cosa permette ogni permesso'],
  dl_no: ['Cannot download it.', 'Non può scaricarlo.'], dl_yes: ['Can download it.', 'Può scaricarlo.'],
  dl_no_you: ['You cannot download it.', 'Non puoi scaricarlo.'], dl_yes_you: ['You can download it.', 'Puoi scaricarlo.'],
  dl_unless: ['(Unless you turn downloading off for who reads, in the sharing settings.)', '(A meno che tu non disattivi lo scaricamento per chi legge, nelle impostazioni di condivisione.)'],
  dl_unless_you: ['(Unless the owner turned it off.)', '(A meno che il proprietario non l’abbia disattivato.)'],
  until_none: ['Writes with no end', 'Scrittura senza scadenza'], until_at: ['Writes until {date}', 'Scrive fino al {date}'], until_ended: ['Writing ended on {date}: now reads only', 'Scrittura finita il {date}: ora legge soltanto'],
  until_title: ['Writing for a time', 'Scrittura a tempo'],
  until_text: ['After this time the person goes back to Read only: they can still open and read it, but no longer change it.', 'Dopo questo momento la persona torna a Sola lettura: può ancora aprire e leggere il contenuto, ma non più modificarlo.'],
  until_lasts: ['Can write', 'Può scrivere'], until_ever: ['Always', 'Sempre'], until_1h: ['1 hour', '1 ora'], until_1d: ['1 day', '1 giorno'], until_7d: ['7 days', '7 giorni'], until_30d: ['30 days', '30 giorni'], until_date: ['Until…', 'Fino al…'],
  rm_title: ['Remove access', 'Togli l’accesso'], rm_text: ['{who} will no longer reach «{what}».', '{who} non potrà più raggiungere «{what}».'], rm_text_any: ['{who} will no longer reach it.', '{who} non potrà più raggiungerlo.'],
  rm_link: ['Remove this link', 'Elimina questo link'], rm_link_text: ['Who has it can no longer open «{what}» with it.', 'Chi lo ha non potrà più aprire «{what}» con questo link.'],
  manage: ['Manage sharing', 'Gestisci la condivisione'], share: ['Share', 'Condividi'],
  share_of: ['Share “{name}”', 'Condividi “{name}”'], manage_of: ['Manage sharing of “{name}”', 'Gestisci la condivisione di “{name}”'],
  people: ['People', 'Persone'], email: ['Email address', 'Indirizzo email'], perm: ['Permission', 'Permesso'], done: ['Done', 'Fatto'],
  bad_email: ['Write the email address of the person.', 'Scrivi l’indirizzo email della persona.'],
  shared: ['Shared with {who}', 'Condiviso con {who}'],
  until_when: ['Writes until', 'Scrive fino al'], until_bad: ['Choose a time to come.', 'Scegli un momento futuro.'], save: ['Save', 'Salva'], cancel: ['Cancel', 'Annulla'],
  // the email of the sharing, and the access on a schedule (from a time, until a time)
  notify: ['Send them an email', 'Invia un’email alla persona'], notify_at: ['Send them an email when the access starts', 'Invia un’email alla persona quando inizia l’accesso'],
  sch: ['Schedule the access', 'Programma l’accesso'], sch_title: ['Access on a schedule', 'Accesso programmato'],
  sch_text: ['The person gets the access only from the start, and loses it at the end: before and after, it is not shared with them at all. The email, if chosen, leaves when the access starts.', 'La persona riceve l’accesso solo dall’inizio e lo perde alla fine: prima e dopo non le è condiviso affatto. L’email, se scelta, parte quando inizia l’accesso.'],
  sch_from: ['From', 'Dal'], sch_to: ['Until', 'Fino al'], sch_now: ['Now', 'Subito'], sch_never: ['No end', 'Senza fine'],
  sch_bad: ['Choose a start or an end to come; the end after the start.', 'Scegli un inizio o una fine futuri; la fine dopo l’inizio.'],
  sch_starts: ['Access from {date}', 'Accesso dal {date}'], sch_ends: ['Access until {date}', 'Accesso fino al {date}'], sch_both: ['Access from {from} until {to}', 'Accesso dal {from} al {to}'],
  sch_always: ['Access with no end', 'Accesso senza scadenza'], sch_wait: ['Scheduled', 'Programmato'], sch_mail: ['email at the start', 'email all’inizio'],
  sch_expired: ['Expired', 'Scaduto'], sch_ended: ['Access ended on {date}', 'Accesso finito il {date}'],
  sch_started: ['Started: the access is already on.', 'Iniziato: l’accesso è già attivo.'], sch_time: ['Time', 'Ora'],
  sch_done: ['Access scheduled', 'Accesso programmato'], sch_already: ['This person already has access: change the end of their access, or remove them first.', 'Questa persona ha già accesso: cambia la fine del suo accesso, oppure toglila prima.'],
  sch_bad_window: ['Choose a start or an end to come, within five years; the end after the start.', 'Scegli un inizio o una fine futuri, entro cinque anni; la fine dopo l’inizio.'],
};
const ICONS = {
  'so-lv-none': '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  'so-lv-view': '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  'so-lv-read': '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  'so-lv-comment': '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  'so-lv-add': '<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/><path d="M12 8v8"/>',
  'so-lv-write': '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  'so-lv-move': '<path d="M2 9V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-1"/><path d="M2 13h10"/><path d="m9 16 3-3-3-3"/>',
  'so-lv-delete': '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
  'so-lv-owner': '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
  'so-lv-inherit': '<path d="M14 9 9 4 4 9"/><path d="M20 20h-7a4 4 0 0 1-4-4V4"/>',
  'so-lv-timer': '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',
  'so-lv-schedule': '<path d="M16 14v2.2l1.6 1"/><path d="M16 2v4"/><path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5"/><path d="M3 10h5"/><path d="M8 2v4"/><circle cx="16" cy="16" r="6"/>',
};
const CSS = `.so-lv-help{margin-top:.6rem}.so-lv-note{margin:.7rem 0 0;font-size:.82rem;color:var(--sav-color-text-muted)}.so-lv-help ul{list-style:none;margin:.2rem 0 0;padding:0;display:grid;gap:.55rem}
.so-lv-help li{display:grid;grid-template-columns:1.25rem minmax(0,1fr);gap:.55rem;align-items:start;font-size:.86rem;line-height:1.35}
.so-lv-help li sav-icon{margin-top:.1rem;color:var(--sav-color-text-muted,#667)}.so-lv-help li small{display:block;color:var(--sav-color-text-muted,#667);font-size:.8rem}
.so-lv-until{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:.3rem;margin-top:.15rem;font-size:.76rem;color:var(--sav-color-text-muted,#667);cursor:pointer;border-radius:.35rem;padding:.05rem .25rem;margin-left:-.25rem}
.so-lv-until:hover,.so-lv-until:focus-visible{background:var(--sav-color-surface-2,#eef);color:var(--sav-color-text,#223)}.so-lv-until:focus-visible{outline:2px solid var(--sav-color-primary,#36c)}
.so-lv-until.set{color:var(--sav-color-primary,#36c)}.so-lv-until.ended{color:var(--sav-color-warning-text,#a15c00)}.so-lv-until sav-icon{font-size:.85rem;flex:none;width:1em;height:1em;align-self:flex-start;margin-top:.12em}
@media (max-width:640px){:is(.person:has(> .pinfo .so-lv-until),.prow:has(> .grow .so-lv-until)){flex-wrap:wrap;row-gap:.3rem}
:is(.person:has(> .pinfo .so-lv-until) > .pinfo,.prow:has(> .grow .so-lv-until) > .grow){flex:1 1 calc(100% - 3.5rem)}
:is(.person:has(> .pinfo .so-lv-until),.prow:has(> .grow .so-lv-until)) > sav-select{flex:1;margin-left:calc(34px + .7rem)}}
:is(.share,.wshare) .inv:has(> sav-select ~ sav-select){flex-wrap:wrap}:is(.share,.wshare) .inv:has(> sav-select ~ sav-select) > sav-input{flex:1 1 100%}
:is(.share,.wshare) .inv:has(> sav-select ~ sav-select) > sav-select{flex:1 1 8rem;width:auto}
.so-lv-dlg .so-lv-stack{display:grid;gap:.8rem;grid-template-columns:minmax(0,1fr)}.so-lv-dlg p{margin:0;color:var(--sav-color-text-muted,#667);font-size:.88rem}
.so-lv-dlg sav-radio-group{flex-wrap:wrap}.so-lv-dlg .so-lv-err{color:var(--sav-color-danger,#c22);font-size:.82rem}
.so-lv-mail{display:flex;flex-wrap:wrap;gap:.35rem 1.2rem;align-items:center;margin-top:.55rem}
.so-lv-sch{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:.6rem;margin-top:.55rem}.so-lv-sch[hidden]{display:none}
.so-lv-when{display:grid;grid-template-columns:minmax(0,1fr) 6rem;gap:.4rem;align-items:end}
.so-lv-sch .so-lv-err{grid-column:1/-1;color:var(--sav-color-danger,#c22);font-size:.82rem}
.so-lv-until.wait{color:#1f73d2}.so-lv-until.expired{color:#d33a3a}
.so-lv-badge{display:inline-flex;align-items:center;gap:.25rem;font-size:.72rem;font-weight:600;padding:.05rem .4rem;border-radius:999px;background:rgba(31,115,210,.13);color:#1f73d2;vertical-align:middle;margin-left:.35rem}.so-lv-badge.expired{background:rgba(211,58,58,.12);color:#d33a3a}b:has(> .so-lv-badge){white-space:normal;overflow:visible;overflow-wrap:anywhere}.so-lv-badge:first-child{margin-left:0}
.so-lv-badge sav-icon{font-size:.8rem}
.so-lv-people{display:block;margin:0}.so-lv-people>h3.so-lv-h{margin:0 0 .5rem;font-size:1rem;font-weight:600;color:var(--sav-color-text,#223)}
.so-lv-add{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center}.so-lv-add>.so-lv-email{flex:1 1 14rem;min-width:0}.so-lv-add>sav-select{flex:0 1 12rem;min-width:0}.so-lv-add>sav-button{flex:none}
.so-lv-people>.so-lv-err{margin-top:.35rem;color:var(--sav-color-danger,#c22);font-size:.82rem}.so-lv-owner{color:var(--sav-color-text-muted,#667);font-size:.88rem;white-space:nowrap}
@media (max-width:520px){.so-lv-add>.so-lv-email{flex-basis:100%}.so-lv-add>sav-select{flex:1 1 auto}}`;

const el = (tag, attrs = {}, ...kids) => {
  // el('b', 'text') and el('div', node): no attributes, only what goes inside
  if (typeof attrs === 'string' || attrs instanceof Node || Array.isArray(attrs)) { kids.unshift(attrs); attrs = {}; }
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return n;
};
const icon = (name) => el('sav-icon', { name, 'aria-hidden': 'true' });
let ready = false;
function setup() {
  if (ready) return;
  ready = true;
  if (!document.getElementById('so-lv-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'so-lv-css', textContent: CSS }));
  for (const [k, v] of Object.entries(ICONS)) window.Sav?.registerIcon?.(k, v);
}
const pad = (n) => String(n).padStart(2, '0');
const localInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fullDate = (iso) => new Date(iso).toLocaleString(IT() ? 'it-IT' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
// «15 dic, 23:37» (with the year when it is another one): the window of an access, where two dates go on one line
const shortDate = (iso) => { const d = new Date(iso); return d.toLocaleString(IT() ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'short', year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined, hour: '2-digit', minute: '2-digit' }); };

const word = (k, vars = {}) => T[k][IT() ? 1 : 0].replace(/\{(\w+)\}/g, (_, x) => vars[x] ?? '');
/**
 * «Remove access» asked first (a danger button), the same in every app: who (name or email) and what (its title, may be
 * empty). o.link: for a link to share instead of a person. Resolves true when confirmed.
 */
export function confirmRemove(who, what = '', o = {}) {
  setup();
  return new Promise((res) => {
    let yes = false;
    const title = word(o.link ? 'rm_link' : 'rm_title');
    const text = word(o.link ? 'rm_link_text' : what ? 'rm_text' : 'rm_text_any', { who, what });
    const d = el('sav-dialog', { label: title, style: '--width:min(27rem, calc(100vw - 2rem))', 'sheet-on-mobile': true }, el('p', text));
    const ok = el('sav-button', { variant: 'danger', slot: 'footer' }, title), no = el('sav-button', { appearance: 'outline', variant: 'neutral', slot: 'footer' }, word('cancel'));
    no.addEventListener('click', () => d.hide());
    ok.addEventListener('click', () => { yes = true; d.hide(); });
    d.append(no, ok);
    d.addEventListener('sav-after-hide', (e) => { if (e.target === d) { d.remove(); res(yes); } });
    document.body.append(d);
    customElements.whenDefined('sav-dialog').then(() => d.show());
  });
}
/** «Share» or, once somebody is in (n > 0), «Manage sharing»: the label of the button that opens the sharing. */
export const shareLabel = (n) => word(n > 0 ? 'manage' : 'share');

/** The levels of the documents, sheets, presentations and books. */
export const DOC_LEVELS = { viewer: 'read', commenter: 'comment', editor: 'write' };
/** Apps whose people can only look or change everything (calendars, boards, groups). */
export const VIEW_EDIT = { view: 'read', edit: 'write' };
export const VIEWER_EDITOR = { viewer: 'read', editor: 'write' };

/** Names and words of the levels for one app: map = {its value: level}, in order from the weakest. */
export function shareLevels(map = DOC_LEVELS, o = {}) {
  setup();
  const tx = (k, vars = {}) => T[k][IT() ? 1 : 0].replace(/\{(\w+)\}/g, (_, x) => vars[x] ?? '');
  const level = (role) => (role === 'owner' || role === 'none' ? role : map[role] || (LEVELS.includes(role) ? role : 'read'));
  const roles = Object.keys(map);
  const L = {
    level,
    /** The shared words of sharing on a schedule, for the messages of the app: sch_done, sch_already, sch_bad_window. */
    word: tx,
    /** Does this role change things (then writing can have an end)? */
    writes: (role) => LEVELS.indexOf(level(role)) >= LEVELS.indexOf('write'),
    name: (role) => NAMES[level(role)][IT() ? 1 : 0],
    /** May someone with this role download it (and print, export)? From Read only up; View sees only that it exists. */
    downloads: (role) => LEVELS.indexOf(level(role)) >= LEVELS.indexOf('read') || level(role) === 'owner',
    text: (role, x = {}) => {
      const lv = level(role), afterAdd = lv === 'write' && roles.some((r) => level(r) === 'add');
      const src = afterAdd ? WRITE_AFTER_ADD[o.folder ? 'folder' : 'file'] : (o.folder && FOLDER[lv]) || TEXTS[lv];
      // whether it can be downloaded, said for every level (not for «No access» nor for the owner, who does everything).
      // o.dlSwitch: the app lets the owner turn downloading off for who only reads or comments (Documents, Spreadsheets, Books)
      const can = L.downloads(role), off = can && o.dlSwitch && !L.writes(role);
      const dl = lv === 'none' || lv === 'owner' ? '' : ' ' + tx((can ? 'dl_yes' : 'dl_no') + (x.you ? '_you' : '')) + (off ? ' ' + tx('dl_unless' + (x.you ? '_you' : '')) : '');
      return src[x.you ? 1 : 0][IT() ? 1 : 0] + dl;
    },
    icon: (role) => 'so-lv-' + level(role),
    /** A choice of permission: each option with its icon and, under its name, what it allows. extra: [[value, role]] before them (e.g. «As above»). */
    select(value, onChange, attrs = {}, extra = []) {
      const s = el('sav-select', { 'sheet-on-mobile': true, size: 'sm', value, ...attrs },
        // the extra options get their icon too: «No access» the no-entry sign, «As above» an arrow up, or the one given
        ...extra.map(([v, label, desc, ic]) => el('option', { value: v, 'data-icon': ic || (v === 'none' ? 'so-lv-none' : v === '~' || v === '' ? 'so-lv-inherit' : null), 'data-description': desc || null }, label)),
        ...roles.map((r) => el('option', { value: r, 'data-icon': L.icon(r), 'data-description': L.text(r) }, L.name(r))));
      if (onChange) s.addEventListener('change', () => onChange(s.value));
      return s;
    },
    /** «What each permission allows»: the levels of this app, each with its words; folded, open = true to show it open. */
    help(open = false) {
      return el('sav-details', { class: 'so-lv-help', summary: tx('help'), open: open || null },
        el('ul', ...roles.map((r) => el('li', icon(L.icon(r)), el('span', el('b', L.name(r)), el('small', L.text(r)))))));
    },
    /**
     * Writing for a time, under the name of a person: «Writes with no end» / «Writes until…» / «Writing ended…»; a press
     * opens the window to change it (save: async (iso or '') => …). Null for a role that does not write. readonly: only words.
     */
    until(p, save, x = {}) {
      if (!L.writes(p.role)) return null;
      const label = p.until ? (p.ended ? tx('until_ended', { date: fullDate(p.until) }) : tx('until_at', { date: fullDate(p.until) })) : tx('until_none');
      const b = el(x.readonly ? 'span' : 'button', { type: x.readonly ? null : 'button', class: 'so-lv-until' + (p.until ? (p.ended ? ' ended' : ' set') : ''), title: tx('until_text') }, icon('so-lv-timer'), el('span', label));
      if (!x.readonly) b.addEventListener('click', (e) => { e.stopPropagation(); L.untilDialog(p.until, save); });
      return b;
    },
    /** The window of the end of the writing: always, 1 hour, 1 day, 7 or 30 days, or a date and time (as the temporary links of SavDrive). */
    untilDialog(current, save) {
      let pick = current ? 'date' : 'ever';
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const at = el('sav-date-picker', { mode: 'datetime', 'time-zone': tz, label: tx('until_when'), value: localInput(current ? new Date(current) : new Date(Date.now() + 7 * 86400000)), min: localInput(new Date()), 'sheet-on-mobile': true, size: 'sm', hidden: pick !== 'date' });
      const seg = el('sav-radio-group', { appearance: 'buttons', size: 'sm', value: pick, label: tx('until_lasts') },
        ...[['ever', 'until_ever'], ['1h', 'until_1h'], ['1d', 'until_1d'], ['7d', 'until_7d'], ['30d', 'until_30d'], ['date', 'until_date']].map(([v, k]) => el('sav-radio', { value: v }, tx(k))));
      seg.addEventListener('change', () => { pick = seg.value; at.hidden = pick !== 'date'; err.hidden = true; });
      const err = el('div', { class: 'so-lv-err', hidden: true, role: 'alert' }, tx('until_bad'));
      const d = el('sav-dialog', { class: 'so-lv-dlg', label: tx('until_title'), style: '--width:min(30rem, calc(100vw - 2rem))', 'sheet-on-mobile': true },
        el('div', { class: 'so-lv-stack' }, el('p', tx('until_text')), seg, at, err));
      const ok = el('sav-button', { variant: 'primary', slot: 'footer' }, tx('save')), no = el('sav-button', { appearance: 'outline', variant: 'neutral', slot: 'footer' }, tx('cancel'));
      no.addEventListener('click', () => d.hide());
      ok.addEventListener('click', async () => {
        const H = { '1h': 1, '1d': 24, '7d': 168, '30d': 720 };
        let iso = '';
        if (H[pick]) iso = new Date(Date.now() + H[pick] * 3600000).toISOString();
        else if (pick === 'date') {
          const v = new Date(String(at.value || ''));
          if (!at.value || Number.isNaN(+v) || +v < Date.now() + 60000) { err.hidden = false; return; }
          iso = v.toISOString();
        }
        ok.loading = true;
        try { await save(iso); d.hide(); } catch { /* the app says what went wrong */ } finally { ok.loading = false; }
      });
      d.append(no, ok);
      d.addEventListener('sav-after-hide', (e) => { if (e.target === d) d.remove(); });
      document.body.append(d);
      customElements.whenDefined('sav-dialog').then(() => d.show());
      return d;
    },
    /**
     * Under the address and the permission of the form that adds a person: «Send them an email» and «Schedule the access»
     * (from a time, until a time; each can stay empty: now, no end). {el, value(), reset()}: value() is
     * {notify, starts, ends} (ISO or ''), or null when the times do not hold (it says why under them).
     */
    /**
     * The title of every sharing window: «Share “name”», or «Manage sharing of “name”» once it is shared with somebody
     * (n: how many). Without a name: «Share» / «Manage sharing».
     */
    title: (name, n = 0) => (name ? tx(n > 0 ? 'manage_of' : 'share_of', { name }) : tx(n > 0 ? 'manage' : 'share')),
    /** The words once a person is added: «Shared with …», or «Access scheduled» when it starts later. */
    added: (v) => (v.starts ? tx('sch_done') : tx('shared', { who: v.email })),
    /** «Owner», at the end of the row of who owns it. */
    owner: () => el('span', { class: 'so-lv-owner' }, NAMES.owner[IT() ? 1 : 0]),
    /**
     * The top of every sharing window, the same in each app: «People», the email address, the permission and «Share»
     * (the icon of sharing), then «Send them an email» and «Schedule the access» (L.invite). add: async ({email, role,
     * notify, starts, ends}) => something true once added (the form is then emptied). o.role: the permission chosen at
     * first; o.select: the app's own sav-select of the permissions (else L.select). {el, focus()}.
     */
    people(add, o = {}) {
      const mail = el('sav-input', { type: 'email', inputmode: 'email', placeholder: tx('email'), 'aria-label': tx('email'), class: 'so-lv-email', autocomplete: 'off' });
      const sel = o.select || L.select(o.role || Object.keys(map)[0], null, { size: 'md', class: 'rolesel', 'aria-label': tx('perm') });
      const inv = L.invite();
      const err = el('div', { class: 'so-lv-err', hidden: true, role: 'alert' }, tx('bad_email'));
      const go = el('sav-button', { variant: 'primary', appearance: 'solid', size: 'md', icon: 'user-plus' }, tx('share'));
      const send = async () => {
        if (go.loading) return;
        const email = String(mail.value || '').trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.hidden = false; mail.focus(); return; }
        const w = inv.value();
        if (!w) return;
        go.loading = true;
        try { if (await add({ email, role: sel.value, ...w })) { mail.value = ''; inv.reset(); } } catch { /* the app says what went wrong */ } finally { go.loading = false; }
      };
      mail.addEventListener('input', () => { err.hidden = true; });
      // Enter adds; the keys stay in the window (an editor behind it has its own shortcuts)
      mail.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); send(); } });
      go.addEventListener('click', send);
      const box = el('section', { class: 'so-lv-people' }, el('h3', { class: 'so-lv-h' }, tx('people')), el('div', { class: 'so-lv-add' }, mail, sel, go), err, inv.el);
      return { el: box, focus: () => mail.focus() };
    },
    invite(o = {}) {
      const notify = el('sav-checkbox', { checked: o.notify === false ? null : true }, tx('notify'));
      const plan = el('sav-checkbox', {}, tx('sch'));
      const from = picker('sch_from', 'sch_now'), to = picker('sch_to', 'sch_never');
      const err = el('div', { class: 'so-lv-err', hidden: true, role: 'alert' }, tx('sch_bad'));
      const box = el('div', { class: 'so-lv-sch', hidden: true }, from, to, err);
      // with a start to come the email leaves only then: the words say it
      const words = () => { notify.textContent = tx(plan.checked && from.value ? 'notify_at' : 'notify'); err.hidden = true; };
      plan.addEventListener('change', () => { box.hidden = !plan.checked; words(); });
      from.addEventListener('so-change', words);
      to.addEventListener('so-change', words);
      const wrap = el('div', { class: 'so-lv-invite' }, el('div', { class: 'so-lv-mail' }, notify, plan), box);
      return {
        el: wrap,
        value() {
          if (!plan.checked) return { notify: !!notify.checked, starts: '', ends: '' };
          const w = times(from, to, true);
          if (!w) { err.hidden = false; return null; }
          return { notify: !!notify.checked, ...w };
        },
        reset() { plan.checked = false; from.value = ''; to.value = ''; box.hidden = true; words(); },
      };
    },
    /**
     * The window of the access under the name of a person: «Access with no end» / «Access until…» and, for who is waiting
     * for the start (p.scheduled), «Access from… until…»; a press opens the window to change it (save: async ({starts,
     * ends}) => …). p: {starts, ends, scheduled, notify}. readonly: only words, and nothing when there is no window.
     */
    window(p, save, x = {}) {
      const label = p.expired ? tx('sch_ended', { date: shortDate(p.ends) })
        : p.scheduled ? (p.ends ? tx('sch_both', { from: shortDate(p.starts), to: shortDate(p.ends) }) : tx('sch_starts', { date: shortDate(p.starts) }))
        : p.ends ? tx('sch_ends', { date: shortDate(p.ends) }) : tx('sch_always');
      if (x.readonly && !p.scheduled && !p.ends) return null;
      const b = el(x.readonly ? 'span' : 'button', { type: x.readonly ? null : 'button', class: 'so-lv-until' + (p.expired ? ' expired' : p.scheduled ? ' wait' : p.ends ? ' set' : ''), title: tx('sch_text') },
        icon('so-lv-schedule'), el('span', label + (p.scheduled && p.notify ? ' · ' + tx('sch_mail') : '')));
      if (!x.readonly) b.addEventListener('click', (e) => { e.stopPropagation(); L.windowDialog(p, save); });
      return b;
    },
    /**
     * Next to the name: «Scheduled» (blue, in every app) for who waits for the start of their access, «Expired» (red) for
     * who had it until an end now past; nothing for the others. p: the person (p.plan, p.expired).
     */
    waiting: (p = { plan: true }) => (!p || !p.plan ? null : p.expired ? el('span', { class: 'so-lv-badge expired' }, icon('so-lv-schedule'), tx('sch_expired'))
      : el('span', { class: 'so-lv-badge' }, icon('so-lv-schedule'), tx('sch_wait'))),
    /**
     * The window that changes when an access starts and ends; for an access already on, only its end; for one that
     * ended (p.expired), new times from empty: «Now» gives it back at once.
     */
    windowDialog(p, save) {
      const started = !p.scheduled && !p.expired;
      const from = picker('sch_from', 'sch_now', p.expired ? null : p.starts), to = picker('sch_to', 'sch_never', p.expired ? null : p.ends);
      const err = el('div', { class: 'so-lv-err', hidden: true, role: 'alert' }, tx('sch_bad'));
      const d = el('sav-dialog', { class: 'so-lv-dlg', label: tx('sch_title'), style: '--width:min(32rem, calc(100vw - 2rem))', 'sheet-on-mobile': true },
        el('div', { class: 'so-lv-stack' }, el('p', tx('sch_text')), started ? el('p', tx('sch_started')) : null, el('div', { class: 'so-lv-sch' }, started ? null : from, to), err));
      const ok = el('sav-button', { variant: 'primary', slot: 'footer' }, tx('save')), no = el('sav-button', { appearance: 'outline', variant: 'neutral', slot: 'footer' }, tx('cancel'));
      no.addEventListener('click', () => d.hide());
      ok.addEventListener('click', async () => {
        const w = times(started ? null : from, to, false);
        if (!w) { err.hidden = false; return; }
        ok.loading = true;
        try { await save(w); d.hide(); } catch { /* the app says what went wrong */ } finally { ok.loading = false; }
      });
      d.append(no, ok);
      d.addEventListener('sav-after-hide', (e) => { if (e.target === d) d.remove(); });
      document.body.append(d);
      customElements.whenDefined('sav-dialog').then(() => d.show());
      return d;
    },
  };
  return L;
}

/** A day and time to choose (empty allowed: its placeholder says what empty means), in the zone of this device. */
/**
 * A day and a time on the half hour (as the slots of SavNewsletters: the job of the server runs at :00 and :30, so the
 * emails leave on time): the day can stay empty (its placeholder says what empty means: now, no end). The element
 * has value ('YYYY-MM-DDTHH:MM' in the zone of this device, or '') and tells a change with 'so-change'.
 */
function picker(label, empty, iso) {
  const at = iso ? new Date(iso) : null;
  if (at) at.setMinutes(Math.round(at.getMinutes() / 30) * 30, 0, 0); // a time from before the half hours: the nearest one
  const today = localInput(new Date()).slice(0, 10);
  const day = el('sav-date-picker', { label: word(label), placeholder: word(empty), value: at ? localInput(at).slice(0, 10) : null, min: today, clearable: true, 'sheet-on-mobile': true, size: 'sm' });
  // the next half hour, when nothing is chosen yet
  const next = new Date(Date.now() + 30 * 60000);
  next.setMinutes(next.getMinutes() < 30 ? 30 : 60, 0, 0);
  const slots = Array.from({ length: 48 }, (_, i) => `${pad(Math.floor(i / 2))}:${i % 2 ? '30' : '00'}`);
  const time = el('sav-select', { size: 'sm', 'sheet-on-mobile': true, value: localInput(at || next).slice(11, 16), 'aria-label': word('sch_time'), disabled: at ? null : true },
    ...slots.map((x) => el('option', { value: x }, x)));
  const box = el('div', { class: 'so-lv-when' }, day, time);
  const tell = () => { time.disabled = !day.value; box.dispatchEvent(new CustomEvent('so-change')); };
  day.addEventListener('change', tell);
  time.addEventListener('change', tell);
  Object.defineProperty(box, 'value', {
    get: () => (day.value ? `${String(day.value).slice(0, 10)}T${time.value || '00:00'}` : ''),
    set: (v) => { day.value = v ? String(v).slice(0, 10) : ''; if (v && String(v).length >= 16) time.value = String(v).slice(11, 16); time.disabled = !v; },
  });
  return box;
}

/**
 * {starts, ends} (ISO or '') of two pickers, or null when they do not hold: a start to come (or empty: now), an end after
 * the start and after now. need: at least one of them (scheduling with both empty is no schedule).
 */
function times(from, to, need) {
  const at = (p) => (p && p.value ? new Date(String(p.value)) : null);
  const s = at(from), e = at(to), now = Date.now();
  if ((s && Number.isNaN(+s)) || (e && Number.isNaN(+e))) return null;
  if (need && !s && !e) return null;
  if (s && +s < now - 60000) return null;
  if (e && +e < Math.max(now, s ? +s : 0) + 60000) return null;
  return { starts: s && +s > now + 60000 ? s.toISOString() : '', ends: e ? e.toISOString() : '' };
}
