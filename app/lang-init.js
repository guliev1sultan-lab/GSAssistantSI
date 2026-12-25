// Sets the interface language before the page scripts run and translates the static HTML of this page.
// The language comes from the main process (preload: window.si.lang); switching reloads the page.
(function () {
  const I = window.SI_I18N; if (!I) return;
  I.setLang((window.si && window.si.lang) || 'en');
  try { I.applyDom(document.body); } catch (e) { console.warn('i18n', e); }
  // the code panel is skipped by applyDom (it shows code); its empty-state hint is set here, same text as app.js uses
  const code = document.getElementById('code');
  if (code && code.querySelector('.empty')) code.innerHTML = window.tt('<div class="empty"><div class="cico">&lt;/&gt;</div>Здесь появится код,<br>который Claude читает и пишет.</div>');
})();
