/**
 * Writing a message: new, reply, reply to all, forward, or a draft opened again. From any connected mailbox; to, cc and
 * bcc as chips; a small toolbar for the text (bold, italic, underline, lists, quote, link); attachments up to 20 MB in all
 * (a forward keeps the ones of the original, read again by the server). The draft is kept in the Drafts of the mailbox
 * every half minute while something changes, and when the window closes without sending.
 * The text is sent as HTML and as plain text; the server cleans the HTML again before it leaves.
 */
import { btn, confirm, dialog, drop, h, icon, iconBtn, mobile, put, select, toast, errText, K } from './ui.js';
import { prefs, setPrefs } from './account.js';
import { getLang, t } from './i18n.js';
import { S, api } from './store.js';

const MAX = 20 * 1024 * 1024;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtAddr = (p) => p.name ? `${p.name} <${p.email}>` : p.email;
/** "Ada <ada@x.it>" or "ada@x.it" → {name, email} */
const parseAddr = (s) => { const m = String(s).trim().match(/^(.*?)\s*<([^<>]+)>$/); return m ? { name: m[1].replace(/^"|"$/g, '').trim(), email: m[2].trim() } : { name: '', email: String(s).trim() }; };
/** The locale of the dates in a quoted message: British English or Italian, with the 24-hour clock. */
const loc = () => (getLang() === 'it' ? 'it-IT' : 'en-GB');
const prefix = (p, s) => (new RegExp('^\\s*' + p + '\\s*:', 'i').test(s || '') ? s : `${p === 'fwd' ? 'Fwd' : 'Re'}: ${s || ''}`).trim();

/**
 * The recipients suggested from SavContacts while an address is typed: the same account and session, so its API answers
 * from here (../savcontacts/api/, see savcontacts/README.md). A session older than SavContacts gets its cookie there from
 * SavSchedules once. One suggestion per email; nothing at all when SavContacts is not there.
 */
let contactsShared = false;
async function contactsLike(q) {
  const ask = () => fetch('../savcontacts/api/?r=con.search&need=email&limit=8&q=' + encodeURIComponent(q), { cache: 'no-store', credentials: 'same-origin' }).catch(() => null);
  let r = await ask();
  if (r?.status === 401 && !contactsShared) { contactsShared = true; await fetch('../savschedules/api/?r=auth.me', { cache: 'no-store' }).catch(() => null); r = await ask(); }
  if (!r?.ok) return [];
  const d = await r.json().catch(() => null);
  return (d?.contacts || []).flatMap((c) => c.emails.map((e) => ({ label: fmtAddr({ name: c.name, email: e.value }), value: e.value, description: [c.company, e.label].filter(Boolean).join(' · ') }))).slice(0, 8);
}

function readFile(f) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(r.error); r.readAsDataURL(f); });
}

const TOOLS_DEF = ['bold', 'italic', 'underline', '|', 'bullets', 'numbers', 'quote', 'link', 'clear', '~'];
/** The buttons chosen, in order ('|' a separator, '_' a fixed space, '~' an adaptive one: SavOffice.bars), kept with the account. */
const toolsOn = (TOOLS) => { const B = window.SavOffice?.bars, items = Object.keys(TOOLS).map((k) => [k]), v = prefs().bars?.tools ?? prefs().tools; return B ? B.layout(B.pick(v, TOOLS_DEF, items)) : TOOLS_DEF; };
/** Customising the bar (⋮ → Customise the bars): the window shared by the apps of SavOffice, with its preview. */
function toolsDialog(TOOLS, done) {
  const B = window.SavOffice?.bars;
  if (!B) return;
  const items = Object.entries(TOOLS).map(([k, x]) => [k, x[0], x[1]]);
  B.dialog({ bars: [{ id: 'tools', items, def: TOOLS_DEF, after: [['paperclip', t('attach')], ['ellipsis-vertical', t('more')]] }], value: { tools: B.pick(prefs().bars?.tools ?? prefs().tools, TOOLS_DEF, items) },
    save: async (v) => { await setPrefs({ bars: { ...(prefs().bars || {}), ...v } }); done(); } });
}

export function composeDialog(o) {
  const own = new Set(S.accounts.map((a) => a.email.toLowerCase()));
  let a = S.accounts.find((x) => x.id === o.a) || S.accounts[0];
  const m = o.msg || null, mode = o.mode || 'new';
  let draftUid = mode === 'draft' ? m.uid : 0, dirty = false, sent = false, saving = null, files = [];
  let fwd = mode === 'forward' && m?.atts?.length ? { f: m.f, uid: m.uid, parts: m.atts.map((x) => x.part), list: [...m.atts] } : null;

  // ---------------------------------------------------------------- who
  let to = [], cc = [], subject = '';
  if (mode === 'reply' || mode === 'all') {
    const back = m.replyTo?.length ? m.replyTo : [m.from];
    to = back.filter((p) => p?.email);
    if (own.has(m.from?.email?.toLowerCase()) && m.to?.length) to = m.to; // replying to what I sent: to the same people
    if (mode === 'all') {
      const seen = new Set(to.map((p) => p.email.toLowerCase()));
      for (const p of m.to || []) if (!seen.has(p.email.toLowerCase()) && !own.has(p.email.toLowerCase())) { to.push(p); seen.add(p.email.toLowerCase()); }
      cc = (m.cc || []).filter((p) => !seen.has(p.email.toLowerCase()) && !own.has(p.email.toLowerCase()));
    }
    subject = prefix('re', m.subject);
    // the reply leaves from the mailbox the message was sent to
    const mine = [...(m.to || []), ...(m.cc || [])].find((p) => own.has(p.email.toLowerCase()));
    if (mine) a = S.accounts.find((x) => x.email.toLowerCase() === mine.email.toLowerCase()) || a;
  } else if (mode === 'forward') subject = prefix('fwd', m.subject);
  else if (mode === 'draft') { to = m.to || []; cc = m.cc || []; subject = m.subject || ''; }
  // a link of another app (#/compose?to=…&cc=…&bcc=…&subject=…&body=…): SavClasses writes to a class with its students
  // in bcc, SavSplits sends who pays whom, SavCalendar writes to the guests of an event
  const list = (v) => String(v).split(/[,;]/).map(parseAddr).filter((p) => p.email);
  if (o.to) to = list(o.to);
  if (o.cc) cc = list(o.cc);
  const bcc0 = o.bcc ? list(o.bcc) : [];
  if (o.subject && !subject) subject = String(o.subject).slice(0, 900);

  // ---------------------------------------------------------------- the text
  const sig = (acc) => acc.signature ? `<div class="ml-sig"><br>-- <br>${acc.signature}</div>` : '';
  const quoteHead = (msg) => t('wrote', { date: msg.date ? new Date(msg.date).toLocaleString(loc(), { dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23' }) : '', who: esc(fmtAddr(msg.from || { email: '' })) });
  let body = '<p><br></p>';
  if (mode === 'reply' || mode === 'all') body = `<p><br></p>${sig(a)}<div class="ml-quote"><p>${quoteHead(m)}</p><blockquote type="cite">${m.html || esc(m.text)}</blockquote></div>`;
  else if (mode === 'forward') body = `<p><br></p>${sig(a)}<div class="ml-quote"><p>---------- ${esc(t('fwd_head'))} ----------<br>${esc(t('from'))}: ${esc(fmtAddr(m.from))}<br>${esc(t('date'))}: ${esc(m.date ? new Date(m.date).toLocaleString(loc(), { hourCycle: 'h23' }) : '')}<br>${esc(t('subject'))}: ${esc(m.subject)}<br>${esc(t('to'))}: ${esc((m.to || []).map(fmtAddr).join(', '))}</p>${m.html || esc(m.text)}</div>`;
  else if (mode === 'draft') body = m.html || esc(m.text);
  else if (o.body) body = String(o.body).slice(0, 20000).replace(/\r\n?/g, '\n').trim().split(/\n\s*\n/).map((b) => `<p>${b.split('\n').map(esc).join('<br>')}</p>`).join('') + `<p><br></p>${sig(a)}`; // the text of a link of another app: an empty line begins a paragraph
  else body = `<p><br></p>${sig(a)}`;

  // ---------------------------------------------------------------- the fields
  const chips = (label, list) => {
    // no-filter: SavContacts already chose the contacts that match (names without accents too)
    const c = h('sav-chip-input.addr', { label, size: 'sm', separators: ', ; enter', placeholder: t('addr_hint'), 'no-filter': true });
    c.value = list.map(fmtAddr);
    c.addEventListener('change', () => { dirty = true; });
    c.addEventListener('keydown', (e) => e.stopPropagation());
    c.addEventListener('sav-query', async (e) => { const q = e.detail.query; const found = await contactsLike(q); if (c.text?.trim() === q) c.suggestions = found; });
    return c;
  };
  const fromSel = select(t('from'), S.accounts.map((x) => [x.id, x.name ? `${x.name} <${x.email}>` : x.email]), a.id, (v) => { const old = a; a = S.accounts.find((x) => x.id === v) || a; swapSig(old, a); dirty = true; }, { class: 'cfrom' });
  const toF = chips(t('to'), to), ccF = chips(t('cc'), cc), bccF = chips(t('bcc'), bcc0);
  const subj = h('sav-input.csubj', { label: t('subject'), size: 'sm', value: subject, maxlength: 900 });
  subj.addEventListener('input', () => { dirty = true; });
  subj.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); ed.focus(); } });
  const showCc = !!cc.length || !!bcc0.length;
  ccF.hidden = !showCc; bccF.hidden = !bcc0.length;
  const ccBtn = btn(t('cc_bcc'), { size: 'sm', appearance: 'ghost', class: 'ccbtn', hidden: showCc, onclick: () => { ccF.hidden = false; bccF.hidden = false; ccBtn.hidden = true; ccF.focus?.(); } });

  const ed = h('div.editor', { contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': t('message'), spellcheck: 'true', lang: getLang(), html: body });
  ed.addEventListener('input', () => { dirty = true; });
  ed.addEventListener('keydown', (e) => { e.stopPropagation(); if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); send(); } });
  const swapSig = (from, toAcc) => { const s = ed.querySelector('.ml-sig'); if (s) { if (toAcc.signature) s.innerHTML = `<br>-- <br>${toAcc.signature}`; else s.remove(); } else if (toAcc.signature) ed.querySelector('.ml-quote')?.insertAdjacentHTML('beforebegin', sig(toAcc)); };

  const cmd = (c, v) => { ed.focus(); document.execCommand(c, false, v); dirty = true; };
  const link = () => { const u = prompt(t('link_address'), 'https://'); if (u && /^(https?:|mailto:)/i.test(u)) cmd('createLink', u); };
  // the browser keeps one history for the whole page: what was typed in the search of actions (⌘J) is in it too, and is stepped over
  const undo = () => { const was = ed.innerHTML; for (let i = 0; i < 40 && ed.innerHTML === was; i++) cmd('undo'); };
  // the buttons of the bar: which ones and in what order is a choice of each person (⋮ → Customise the bar), kept in the account
  const TOOLS = {
    bold: ['bold', t('bold'), () => cmd('bold'), 'Mod+B'], italic: ['italic', t('italic'), () => cmd('italic'), 'Mod+I'], underline: ['underline', t('underline'), () => cmd('underline'), 'Mod+U'],
    strike: ['strikethrough', t('strike'), () => cmd('strikeThrough')], bullets: ['list', t('list_bullet'), () => cmd('insertUnorderedList')], numbers: ['list-ordered', t('list_number'), () => cmd('insertOrderedList')],
    quote: ['quote', t('quote'), () => cmd('formatBlock', 'blockquote')], link: ['link', t('link'), link], clear: ['remove-formatting', t('clear_format'), () => cmd('removeFormat')],
    left: ['text-align-start', t('align_left'), () => cmd('justifyLeft')], center: ['text-align-center', t('align_center'), () => cmd('justifyCenter')], right: ['text-align-end', t('align_right'), () => cmd('justifyRight')],
    indent: ['list-indent-increase', t('indent_more'), () => cmd('indent')], outdent: ['list-indent-decrease', t('indent_less'), () => cmd('outdent')], hr: ['separator-horizontal', t('hr'), () => cmd('insertHorizontalRule')],
    undo: ['undo-2', t('undo'), undo, 'Mod+Z'], redo: ['redo-2', t('redo'), () => cmd('redo'), 'Mod+Shift+Z'],
  };
  const bar = h('div.cbar');
  const more = mobile() || !window.SavOffice?.bars ? null : drop(h('sav-button', { icon: 'ellipsis-vertical', label: t('more'), title: t('more'), appearance: 'ghost', variant: 'neutral', size: 'sm', square: true }), () => [['settings-2', window.SavOffice.bars.menuLabel(), () => toolsDialog(TOOLS, drawBar)]], { placement: 'bottom-end' });
  function drawBar() {
    const el = (k) => (k === '|' ? h('span.tsep.so-sep') : k === '_' ? h('i.bgap') : k === '~' ? h('span.spacer') : iconBtn(TOOLS[k][0], TOOLS[k][1], TOOLS[k][2], { kbd: TOOLS[k][3] }));
    put(bar, toolsOn(TOOLS).map(el), iconBtn('paperclip', t('attach'), () => pickFiles()), more);
  }
  drawBar();
  // a right click (a long press) on a bar or on one of its buttons: «Customise…», the window of the bars on that bar
  window.SavOffice?.bars?.attach?.({ tools: bar }, () => toolsDialog(TOOLS, drawBar));
  const attList = h('div.catts');
  // each attachment is a tag of SavComponents with its ×, as the recipients are chips
  const fileTag = (name, n, drop) => { const x = h('sav-tag.cfile', { removable: true, pill: true, size: 'sm', 'remove-label': `${t('remove')} ${name}`, title: name }, icon('paperclip', { slot: 'prefix' }), h('span', name), ' ', h('small', size(n))); x.addEventListener('sav-remove', drop); return x; };
  const drawAtts = () => {
    const total = files.reduce((s, f) => s + f.size, 0);
    put(attList,
      ...(fwd?.list || []).map((x) => fileTag(x.name, x.size, () => { fwd.list = fwd.list.filter((y) => y !== x); fwd.parts = fwd.list.map((y) => y.part); drawAtts(); })),
      ...files.map((f) => fileTag(f.name, f.size, () => { files = files.filter((y) => y !== f); dirty = true; drawAtts(); })),
      total > MAX ? h('sav-alert', { variant: 'danger' }, t('err_attachments_big')) : null);
  };
  const size = (n) => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
  const pickFiles = () => { const i = h('input', { type: 'file', multiple: true }); i.addEventListener('change', () => { files.push(...i.files); dirty = true; drawAtts(); }); i.click(); };
  drawAtts();

  // ---------------------------------------------------------------- sending and drafts
  const err = h('sav-alert.cerr', { variant: 'danger', hidden: true });
  const addrs = (f) => [...f.value, ...(f.text?.trim() ? [f.text.trim()] : [])].map(parseAddr).filter((p) => p.email);
  const payload = async () => {
    const total = files.reduce((s, f) => s + f.size, 0);
    if (total > MAX) throw Object.assign(new Error(), { code: 'attachments_big' });
    const clone = ed.cloneNode(true);
    clone.querySelectorAll('img[data-held]').forEach((i) => i.remove());
    return {
      a: a.id, to: addrs(toF), cc: addrs(ccF), bcc: addrs(bccF), subject: subj.value, html: clone.innerHTML, text: ed.innerText,
      atts: await Promise.all(files.map(async (f) => ({ name: f.name, type: f.type || 'application/octet-stream', data: await readFile(f) }))),
      fwd: fwd && fwd.parts.length ? { f: fwd.f, uid: fwd.uid, parts: fwd.parts } : null,
      inReplyTo: (mode === 'reply' || mode === 'all') ? m.messageId : mode === 'draft' ? m.inReplyTo : '',
      references: (mode === 'reply' || mode === 'all') ? `${m.references || ''} ${m.messageId || ''}`.trim() : mode === 'draft' ? m.references : '',
      replyUid: (mode === 'reply' || mode === 'all' || mode === 'forward') ? m.uid : 0, replyFolder: m?.f || '', forward: mode === 'forward', draftUid,
    };
  };
  const saveDraft = async (quiet) => {
    if (saving) return saving;
    saving = (async () => {
      try { const r = await api('ml.draft', await payload()); draftUid = r.uid || 0; dirty = false; if (!quiet) toast(t('draft_saved'), 'success'); }
      catch (e) { if (!quiet) { err.textContent = errText(e); err.hidden = false; } }
      finally { saving = null; }
    })();
    return saving;
  };
  const sendBtn = h('sav-button', { slot: 'footer', variant: 'primary', appearance: 'solid', icon: 'send', title: K('Mod+Enter') }, t('send'));
  async function send() {
    if (sendBtn.loading) return;
    err.hidden = true;
    const p = await payload().catch((e) => { err.textContent = errText(e); err.hidden = false; return null; });
    if (!p) return;
    if (!p.to.length && !p.cc.length && !p.bcc.length) { err.textContent = t('err_no_recipients'); err.hidden = false; toF.focus?.(); return; }
    if (!p.subject.trim() && !await confirm(t('no_subject_q'), t('no_subject_t'), t('send'), false)) return;
    sendBtn.loading = true;
    try {
      await saving;
      const r = await api('ml.send', p);
      sent = true;
      toast(t(r.warn ? 'sent_warn' : 'sent_ok'), r.warn ? 'warning' : 'success');
      o.sent?.();
      d.hide();
    } catch (e) {
      put(err, h('b', errText(e)), e.data?.server ? h('code.srv', e.data.server) : null);
      err.hidden = false;
    } finally { sendBtn.loading = false; }
  }
  sendBtn.addEventListener('click', send);
  const draftBtn = h('sav-button', { slot: 'footer', appearance: 'outline', variant: 'neutral', icon: 'file-pen' }, t('save_draft'));
  draftBtn.addEventListener('click', async () => { draftBtn.loading = true; await saveDraft(false); draftBtn.loading = false; });
  const discard = h('sav-button', { slot: 'footer', appearance: 'ghost', variant: 'danger', icon: 'trash' }, t('discard'));
  discard.addEventListener('click', async () => {
    if ((dirty || draftUid) && !await confirm(t('discard_q'), t('discard_t'), t('discard'))) return;
    if (draftUid) { const drafts = a.special?.drafts; if (drafts) api('ml.delete', { a: a.id, f: drafts, uids: [draftUid], forever: true }).catch(() => {}); }
    sent = true; // nothing to keep
    d.hide();
  });

  const title = { new: t('new_message'), reply: t('reply'), all: t('reply_all'), forward: t('forward'), draft: t('draft') }[mode];
  const d = h('sav-dialog.compose.keep', { label: title, style: '--width:min(54rem, calc(100vw - 2rem))', 'sheet-on-mobile': true },
    h('div.cform', S.accounts.length > 1 ? fromSel : null, h('div.crow', toF, ccBtn), ccF, bccF, subj, bar, ed, attList, err),
    discard, draftBtn, sendBtn);
  // for the search of actions (mail.js): the window, then every button of the bar, the ones left out of it too (not Redo:
  // typing in the search empties what could be done again)
  d.actions = () => [['send', t('send'), () => send(), 'Mod+Enter'], ['file-pen', t('save_draft'), () => draftBtn.click()], ['paperclip', t('attach'), () => pickFiles()], ccBtn.hidden ? null : ['at-sign', t('cc_bcc'), () => ccBtn.click()],
    ...Object.entries(TOOLS).filter(([k]) => k !== 'redo').map(([, x]) => x), window.SavOffice?.bars && !mobile() ? ['settings-2', window.SavOffice.bars.menuLabel(), () => toolsDialog(TOOLS, drawBar)] : null, ['trash', t('discard'), () => discard.click()]];
  document.body.append(d);
  // files dropped anywhere while the message is being written are attached (the veil of every app: SavOffice.dropOpen)
  const stopDrop = window.SavOffice?.dropOpen?.({ icon: 'paperclip', dialog: d, when: () => d.isConnected, title: t('drop_attach'), note: t('drop_attach_t'), drop: (e) => { files.push(...[...e.dataTransfer.files].filter((f) => f.size || f.type)); dirty = true; drawAtts(); } });
  const timer = setInterval(() => { if (dirty && !sent && !sendBtn.loading) saveDraft(true); }, 30000);
  d.addEventListener('sav-request-close', (e) => { if (dirty && !sent && e.detail?.source === 'overlay') e.preventDefault(); });
  d.addEventListener('sav-after-hide', (e) => {
    if (e.target !== d) return;
    clearInterval(timer);
    stopDrop?.();
    // closed without sending: what was written stays as a draft
    if (dirty && !sent) saveDraft(true).then(() => toast(t('draft_kept'), 'neutral'));
    d.remove();
  });
  customElements.whenDefined('sav-dialog').then(() => { d.show(); setTimeout(() => { if (!to.length) toF.focus?.(); else { ed.focus(); const r = document.createRange(); r.setStart(ed, 0); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r); } }, 120); });
  return d;
}
