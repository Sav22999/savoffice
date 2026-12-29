/**
 * SavOffice — the panel of the uploads (SavDrive, SavPhotos, SavPdfs…) and of the downloads (downloads.js): a card at the bottom right with a title (and how
 * long it has been going), Collapse, the app's buttons (Stop, Close…), then the lines and the list of the files.
 *
 * It is drawn again many times a second while files travel, so nothing in it is ever thrown away and made again: each row
 * of the list is kept by its key and only what changed in it is touched (its state, its icon, its bar), the buttons are
 * made again only when they change, and the list keeps where it was scrolled to.
 *
 *   const p = upPanel({ h, icon, iconBtn, btn, t });   // the helpers of the app (ui.js) and its words (collapse, expand)
 *   p.draw(model);   // on the next frame (many calls in a frame draw once); p.draw(null) takes the panel away
 *
 * model: {
 *   title, time?,                                  // the title, and a small line under it (elapsed · left)
 *   actions: [{ key, label, icon?, run }],         // buttons in the head: with icon only an icon button
 *   bar?: { value, max, variant },                 // a bar for the whole upload
 *   above: [{ key, sig, render }], below: […],     // lines over and under the list: made again only when sig changes
 *   rows: [{ key, icon, name, state, sent?, size?, note?, noteCls?, cancel?: { label, run }, act?: { label, href?, run? } }],
 *                                                  // state: run | wait | prep | done | error | skip; a bar while
 *                                                  // run/wait/prep without a note, otherwise the note; act: a small
 *                                                  // button at the end of the row (Open an album made)
 *   more?: string,                                 // a line under the list (rows left out)
 * }
 */
const CSS_URL = new URL('./uppanel.css', import.meta.url).href;
let styled = false;
/** The look of the panel and of the question before an upload (upask.js): loaded once. */
export function panelStyle() {
  if (styled || document.querySelector(`link[href="${CSS_URL}"]`)) { styled = true; return; }
  styled = true;
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: CSS_URL }));
}

/** The corner with the panels of the page (its uploads, its downloads), one over the other; home(): in its place in the page. */
let corner = null;
const home = () => { corner.popover = null; document.body.append(corner); };

export function upPanel({ h, icon, iconBtn, btn, t }) {
  let el = null, head = null, titleB = null, timeS = null, actBox = null, minBtn = null, barEl = null, aboveBox = null, list = null, moreEl = null, belowBox = null;
  // on a phone, installed, only its title and its bar: a third of the screen is too much for a list nobody reads. A file that
  // did not go opens it
  let small = !!document.documentElement.dataset.installed && matchMedia('(max-width: 640px), (max-height: 500px)').matches;
  let min = small, frame = 0, model = null, actSig = '';
  const rows = new Map(); // key → its row element
  const runs = new Map(); // key of an action → what it does now (the buttons call the latest)

  function build() {
    panelStyle();
    titleB = h('b');
    timeS = h('small.utime.muted');
    actBox = h('span.uacts');
    minBtn = iconBtn('chevron-down', t('collapse'), () => { min = !min; small = false; paint(); });
    head = h('div.uhead', h('div.utitle', { role: 'status', 'aria-live': 'polite' }, titleB, timeS), h('span.grow'), minBtn, actBox);
    barEl = h('sav-progress-bar.ubar', { value: 0, max: 100 });
    aboveBox = h('div.uabove');
    list = h('div.ulist');
    moreEl = h('small.umore.muted');
    belowBox = h('div.ubelow');
    el = h('sav-card.upanel', { appearance: 'elevated' }, head, barEl, aboveBox, list, moreEl, belowBox);
    // the uploads and the downloads at the same time: one panel over the other, in the same corner
    if (!corner) corner = h('div.upanels');
    if (!corner.isConnected) home();
    corner.append(el);
  }

  /** Sections of lines ({key, sig, render}): a box for each key, filled again only when its sig changes. */
  function sections(box, list = []) {
    const want = new Set(list.map((s) => s.key));
    for (const c of [...box.children]) if (!want.has(c.dataset.key)) c.remove();
    list.forEach((s, i) => {
      let c = box.querySelector(`:scope > [data-key="${CSS.escape(s.key)}"]`);
      if (!c) { c = h('div.usec', { 'data-key': s.key }); }
      if (box.children[i] !== c) box.insertBefore(c, box.children[i] || null);
      if (c._sig !== s.sig) { c._sig = s.sig; c.replaceChildren(...[s.render()].flat(5).filter((x) => x != null && x !== false)); }
    });
  }

  function row(r) {
    let n = rows.get(r.key);
    if (!n) {
      const ic = icon(r.icon);
      n = h('div.urow', h('span.uic', ic), h('div.uinfo', h('span.uname'), h('span.uline')));
      n._ic = ic;
      rows.set(r.key, n);
    }
    if (n.dataset.state !== r.state) n.dataset.state = r.state;
    if (n._ic.getAttribute('name') !== r.icon) n._ic.setAttribute('name', r.icon);
    const name = n.querySelector('.uname');
    if (name.textContent !== r.name) { name.textContent = r.name; name.title = r.name; }
    // under the name: the bar while it travels (or waits), otherwise a note
    const line = n.querySelector('.uline'), going = (r.state === 'run' || r.state === 'wait' || r.state === 'prep') && r.note == null;
    if (going) {
      let bar = line.firstElementChild;
      if (!bar || bar.localName !== 'sav-progress-bar') { bar = h('sav-progress-bar', { 'aria-label': r.name }); line.replaceChildren(bar); }
      const max = r.size || 1, v = Math.min(max, r.sent || 0);
      if (bar._max !== max) { bar._max = max; bar.setAttribute('max', max); }
      if (bar._v !== v) { bar._v = v; bar.setAttribute('value', v); }
    } else {
      let s = line.firstElementChild;
      if (!s || s.localName !== 'small') { s = h('small'); line.replaceChildren(s); }
      const cls = r.noteCls || (r.state === 'error' ? 'uerr' : '');
      if (s.className !== cls) s.className = cls;
      if (s.textContent !== (r.note || '')) s.textContent = r.note || '';
    }
    // its own stop button
    n._cancel = r.cancel?.run || null;
    const btnNow = n.querySelector(':scope > .ux');
    if (r.cancel && !btnNow) { const b = iconBtn('x', r.cancel.label, () => n._cancel?.()); b.classList.add('ux'); n.append(b); }
    else if (!r.cancel && btnNow) btnNow.remove();
    // a button of its own (Open), made again only when it is another one
    n._act = r.act?.run || null;
    const actSig = r.act ? r.act.label + '|' + (r.act.href || '') : '';
    let actNow = n.querySelector(':scope > .uact');
    if ((actNow?._sig || '') !== actSig) {
      actNow?.remove();
      if (r.act) { actNow = btn(r.act.label, { size: 'sm', appearance: 'ghost', href: r.act.href, onclick: r.act.href ? undefined : () => n._act?.() }); actNow.classList.add('uact'); actNow._sig = actSig; n.append(actNow); }
    }
    return n;
  }

  function paint() {
    const m = model;
    if (!m) { el?.remove(); if (corner && !corner.children.length) corner.remove(); el = null; rows.clear(); runs.clear(); actSig = ''; return; }
    if (!el) build();
    if (small && m.rows?.some((r) => r.state === 'error')) min = small = false;
    // put over a window (raise) that is closed now: back in its place, under the menus and the windows of the app
    if (corner.popover && !corner.closest('sav-dialog[open]')) home();
    if (titleB.textContent !== m.title) titleB.textContent = m.title;
    const time = m.time || '';
    if (timeS.textContent !== time) timeS.textContent = time;
    timeS.hidden = !time;
    // the buttons of the head: made again only when they are other buttons
    const sig = JSON.stringify((m.actions || []).map((a) => [a.key, a.label, a.icon || '']));
    for (const a of m.actions || []) runs.set(a.key, a.run);
    if (sig !== actSig) {
      actSig = sig;
      actBox.replaceChildren(...(m.actions || []).map((a) => (a.icon ? iconBtn(a.icon, a.label, () => runs.get(a.key)?.()) : btn(a.label, { size: 'sm', appearance: 'ghost', onclick: () => runs.get(a.key)?.() }))));
    }
    minBtn.button.setAttribute('icon', min ? 'chevron-up' : 'chevron-down');
    minBtn.button.setAttribute('label', t(min ? 'expand' : 'collapse'));
    minBtn.setAttribute('content', t(min ? 'expand' : 'collapse'));
    barEl.hidden = !m.bar;
    if (m.bar) {
      if (barEl.getAttribute('value') !== String(m.bar.value)) barEl.setAttribute('value', m.bar.value);
      if (barEl.getAttribute('max') !== String(m.bar.max)) barEl.setAttribute('max', m.bar.max);
      if (barEl.getAttribute('variant') !== (m.bar.variant || 'primary')) barEl.setAttribute('variant', m.bar.variant || 'primary');
      barEl.setAttribute('aria-label', m.title);
    }
    sections(aboveBox, m.above);
    sections(belowBox, m.below);
    // the rows: those gone are taken away, the others put in their order (moving a row keeps the scroll of the list)
    const want = m.rows || [], keys = new Set(want.map((r) => r.key));
    for (const [k, n] of rows) if (!keys.has(k)) { n.remove(); rows.delete(k); }
    want.forEach((r, i) => { const n = row(r); if (list.children[i] !== n) list.insertBefore(n, list.children[i] || null); });
    list.hidden = !want.length;
    moreEl.textContent = m.more || '';
    moreEl.hidden = !m.more;
    el.classList.toggle('collapsed', min);
  }

  return {
    draw(m) {
      model = m;
      if (!m) { cancelAnimationFrame(frame); frame = 0; paint(); return; }
      // a page in the background gets no frames: drawn at once then (it is seen only when it comes back)
      if (document.hidden) { paint(); return; }
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; paint(); });
    },
    get open() { return !!el; },
    /** Over the window that is open (a download asked from the preview of a file would go on behind it), until it closes. */
    raise() {
      const d = [...document.querySelectorAll('sav-dialog[open]')].pop();
      if (!el || !d || !corner.showPopover) return;
      // inside that window: what is outside it cannot be pressed while it is open; a popover is drawn over everything
      d.append(corner);
      corner.popover = 'manual';
      if (!corner.matches(':popover-open')) corner.showPopover();
    },
  };
}
