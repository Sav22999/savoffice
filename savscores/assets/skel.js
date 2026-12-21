/*
 * SavScores — the shape of every page in soft grey while it loads, before the app (and its requests) are there: read at
 * once by the page (index.php, right after #app, not deferred), it draws the shape of the page the address asks for (the
 * home, a score in the editor, the settings, signing in, the Catalogue, a score of the Catalogue). The app draws the page
 * over it; while it waits for data later (opening a score, a page of the Catalogue) it uses the same shapes:
 * window.savSkel(kind, mainOnly).
 */
(function () {
  var sk = function (c) { return '<span class="sk ' + c + '"></span>'; };
  var rep = function (s, n) { var o = ''; for (var i = 0; i < n; i++) o += s; return o; };
  var top = '<div class="sk-top">' + sk('sk-logo') + sk('sk-search') + sk('sk-dot') + '</div>';
  var side = function (n) { return '<div class="sk-side">' + rep(sk('sk-item'), n) + sk('sk-door') + '</div>'; };
  var MAIN = {
    list: sk('sk-h1') + sk('sk-line') + sk('sk-line short') + '<div class="sk-grid">' + rep(sk('sk-card'), 6) + '</div>',
    home: sk('sk-h1') + '<div class="sk-qrow">' + rep(sk('sk-q'), 4) + '</div>' + sk('sk-line short') + '<div class="sk-grid">' + rep(sk('sk-card'), 8) + '</div>',
    score: '<div class="sk-score"><div class="sk-info">' + sk('sk-back') + sk('sk-title') + sk('sk-title short') + sk('sk-line short') + sk('sk-badge') + sk('sk-btn') + sk('sk-btn') + sk('sk-btn half') + sk('sk-box') + '</div>'
      + '<div class="sk-pages">' + sk('sk-page') + sk('sk-page') + '</div></div>',
  };
  /** The whole page of a kind, or (mainOnly) the part beside the menu of a page with a bar and a menu. */
  function savSkel(kind, mainOnly) {
    var body;
    if (MAIN[kind]) {
      if (mainOnly) return '<div class="sk-main" aria-busy="true">' + MAIN[kind] + '</div>';
      body = top + '<div class="sk-body">' + side(kind === 'home' ? 6 : 3) + '<div class="sk-main">' + MAIN[kind] + '</div></div>';
    } else if (kind === 'editor') {
      body = '<div class="sk-ed"><div class="sk-edtop">' + sk('sk-logo') + sk('sk-edtitle') + '<i></i>' + sk('sk-tools') + sk('sk-play') + sk('sk-dot') + '</div>'
        + '<div class="sk-edbar">' + rep(sk('sk-tool'), 9) + '</div><div class="sk-edbody">' + sk('sk-sheet') + '</div></div>';
    } else if (kind === 'page') {
      body = top + '<div class="sk-col">' + sk('sk-h1') + sk('sk-line') + sk('sk-line short') + sk('sk-box') + sk('sk-box') + '</div>';
    } else if (kind === 'form') {
      body = '<div class="sk-form">' + sk('sk-logo') + sk('sk-panel') + '</div>';
    } else {
      body = top + '<div class="sk-hero"><div class="sk-info">' + sk('sk-title') + sk('sk-title short') + sk('sk-line') + sk('sk-line short') + sk('sk-btn half') + '</div>' + sk('sk-stage') + '</div>';
    }
    return '<div class="skel" aria-hidden="true">' + body + '</div>';
  }
  /** The kind of page an address asks for (as app.js, route, decides it). */
  function kindOf(signed) {
    var q = location.search, a = location.hash.split('/')[1] || '';
    if (/^#\/./.test(location.hash) || !/[?&](catalog|c|x|collection)\b/.test(q)) {
      if (a === 's') return 'editor';
      if (a === 'settings' || a === 'changelog') return 'page';
      if (/^(signin|signup|verify|reset)$/.test(a)) return 'form';
      return signed ? 'home' : 'landing';
    }
    return /[?&](c|x)=/.test(q) ? 'score' : 'list';
  }
  window.savSkel = savSkel;
  var app = document.getElementById('app');
  if (app && !app.querySelector('.skel')) app.insertAdjacentHTML('beforeend', savSkel(kindOf(app.getAttribute('data-signed') === '1')));
})();
