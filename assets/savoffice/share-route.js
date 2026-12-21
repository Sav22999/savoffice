/*
 * SavOffice — a shared link that the server can read (?d=<id>: its picture and words for link previews, see
 * include/og-card.php share_head) becomes the route of the app (#/d/<id>) before the app starts.
 * data-map on the script: query parameter = route, separated by commas ("s=#/s/,si=#/si/").
 */
(() => {
  const s = document.currentScript;
  if (!s || location.hash.length > 2) return;
  const q = new URLSearchParams(location.search);
  for (const pair of (s.dataset.map || '').split(',')) {
    const i = pair.indexOf('='), k = pair.slice(0, i), route = pair.slice(i + 1), v = q.get(k);
    if (!k || !route || !v || !/^[A-Za-z0-9_-]{4,64}$/.test(v)) continue;
    q.delete(k);
    q.delete('lang');
    const rest = q.toString();
    history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + route + v);
    return;
  }
})();
