/**
 * SavPodcasts without an account (SavOffice.guest, ../../assets/savoffice/savoffice.js). A guest searches, browses, opens
 * podcasts and listens through the public routes of the API (pub.*: GET only, nothing of any account); nothing is saved,
 * not on the server and not in this browser. The podcasts followed in the visit live only in memory (G.subs): after the
 * sign-in the account follows them (in this page, or through the OPML that SavOffice.guest keeps when the sign-in starts
 * from its bar or its window). Queue, played, starred, OPML import and settings need an account: they open its window.
 */
import { S } from './store.js';

/** on: the app is used as a guest · subs: the podcasts followed in this visit · keys: feed id → the mark of a private feed (pub.open) */
export const G = { on: false, subs: [], keys: new Map() };

/** A feature that needs an account: for a guest the window that says so, and true (the caller stops); false with an account. */
export function needAccount(what) {
  if (S.user) return false;
  window.SavOffice?.guest?.need?.(what);
  return true;
}

const x = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);
/** The podcasts followed in the visit as OPML: the file pod.import reads. */
export function guestOpml(list = G.subs) {
  const rows = list.filter((p) => p.url).map((p) => `    <outline type="rss" text="${x(p.title)}" title="${x(p.title)}" xmlUrl="${x(p.url)}"/>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n  <head>\n    <title>SavPodcasts</title>\n  </head>\n  <body>\n${rows.join('\n')}\n  </body>\n</opml>\n`;
}

/** The app runs as a guest: the discreet bar of SavOffice; signing in from it brings the podcasts followed along. */
export function guestStart() {
  G.on = true;
  S.subs = G.subs;
  S.queue = [];
  if (window.SavOffice?.guest?.on?.()) return;
  window.SavOffice?.guest?.start?.({
    app: 'SavPodcasts',
    exportNow: async () => (G.subs.some((p) => p.url) ? { blob: new Blob([guestOpml()], { type: 'text/x-opml' }), name: 'podcasts.opml' } : null),
    signIn: () => { location.hash = '#/signin'; },
    signUp: () => { location.hash = '#/signup'; },
    dirty: () => G.subs.length > 0,
  });
}
export const guestStop = () => { if (window.SavOffice?.guest?.on?.()) window.SavOffice.guest.stop(); };

/** Follow a podcast in the visit only (or stop). p: a podcast with its feed address (pub.podcast, pub.episode). */
export function guestFollow(p, on) {
  G.subs = G.subs.filter((s) => s.id !== p.id);
  if (on) G.subs.unshift({ id: p.id, title: p.title, author: p.author || '', image: p.image || null, thumb: p.thumb || p.image || null, latest: p.latest || null, episodes: p.episodes || 0, url: p.url || '', new: 0, settings: {}, added: new Date().toISOString() });
  S.subs = G.subs;
}
