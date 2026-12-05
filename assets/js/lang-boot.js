// Runs before the page is painted (classic script in <head>, no defer). The HTML text is English; if the visitor
// chose Kazakh or Russian (?lang= or the stored choice), the page stays hidden until i18n.js has applied that
// language, so the English text never flashes and the layout does not jump (iteration 4). Without JavaScript nothing
// is hidden. If the dictionary never arrives, the page is shown after 3 s anyway (the English text and a notice).
(function () {
  'use strict';
  var root = document.documentElement;
  var lang = null;
  try { lang = new URLSearchParams(window.location.search).get('lang'); } catch (e) { lang = null; }
  if (!lang) {
    try { lang = window.localStorage.getItem('lang'); } catch (e) { lang = null; }
  }
  lang = String(lang || '').trim().toLowerCase().split(/[-_]/)[0];
  if (lang === 'kk' || lang === 'ru') {
    root.classList.add('i18n-pending');
    window.setTimeout(function () { root.classList.remove('i18n-pending'); }, 3000);
  }
})();
