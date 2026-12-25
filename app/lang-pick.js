/* Language choice in the main window:
   - first start: a small window «Choose your language» over the program (until a language is chosen once);
   - always: the 🌐 button in the header opens the same list.
   Choosing saves settings.lang; the main process then reloads the windows in that language. */
(function () {
  const I = window.SI_I18N; if (!I || !window.si) return;
  const css = document.createElement('style');
  css.textContent = `
  #langPick{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(3,5,10,.72);backdrop-filter:blur(6px)}
  #langPick[hidden]{display:none}
  #langPick .box{width:min(440px,92vw);background:linear-gradient(180deg,#121722,#0b0f17);border:1px solid rgba(242,179,76,.45);border-radius:16px;padding:22px 22px 18px;box-shadow:0 30px 80px -20px rgba(0,0,0,.8),0 0 40px -10px rgba(242,179,76,.35);color:#F1EEE6;font-family:Manrope,"Segoe UI",sans-serif}
  #langPick h3{margin:0 0 4px;font:800 18px Manrope,sans-serif;color:#FBE3A6;letter-spacing:.02em}
  #langPick p{margin:0 0 14px;font-size:12.5px;color:#a9a091}
  #langPick .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  #langPick button.l{all:unset;cursor:pointer;padding:11px 12px;border-radius:11px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.03);font:700 14px Manrope,sans-serif;text-align:center}
  #langPick button.l:hover{border-color:rgba(242,179,76,.6);background:rgba(242,179,76,.08)}
  #langPick button.l.on{border-color:#F2B34C;background:rgba(242,179,76,.16);color:#FBE3A6}
  #langPick .x{all:unset;cursor:pointer;float:right;color:#8d8577;font-size:16px;margin:-6px -4px 0 0}
  #btnLang{min-width:0}`;
  document.head.appendChild(css);

  const wrap = document.createElement('div'); wrap.id = 'langPick'; wrap.hidden = true; wrap.setAttribute('data-no-i18n', '');
  wrap.innerHTML = '<div class="box"><button class="x" type="button" title="✕">✕</button><h3>Choose your language</h3><p>Язык · Мова · Dil</p><div class="grid"></div></div>';
  document.body.appendChild(wrap);
  const grid = wrap.querySelector('.grid');
  for (const l of I.LANGS) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'l' + (l.id === I.getLang() ? ' on' : '');
    b.textContent = l.name; if (l.rtl) b.dir = 'rtl';
    b.onclick = async () => {
      try { await window.si.setSettings({ lang: l.id, langChosen: true }); } catch {}
      if (l.id === I.getLang()) wrap.hidden = true;   // same language: nothing to reload
    };
    grid.appendChild(b);
  }
  let firstRun = false;
  const close = () => { if (!firstRun) wrap.hidden = true; };
  wrap.querySelector('.x').onclick = async () => { if (firstRun) { try { await window.si.setSettings({ langChosen: true }); } catch {} firstRun = false; } wrap.hidden = true; };
  wrap.onclick = e => { if (e.target === wrap) close(); };
  window.siLangPick = () => { wrap.hidden = false; };

  // 🌐 button in the header, before the settings gear
  const gear = document.getElementById('btnSettings');
  if (gear) {
    const b = document.createElement('button'); b.id = 'btnLang'; b.type = 'button';
    b.textContent = '🌐 ' + I.getLang().toUpperCase(); b.title = I.nameOf();
    b.onclick = () => window.siLangPick();
    gear.parentNode.insertBefore(b, gear);
  }
  (async () => { try { const s = await window.si.getSettings(); if (!s.langChosen) { firstRun = true; wrap.hidden = false; } } catch {} })();
})();
