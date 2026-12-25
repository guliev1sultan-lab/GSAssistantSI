// Окно настроек бесплатной версии: читает и сохраняет пути/папки через main (settings:get/set, pick:folder/file).
const $ = id => document.getElementById(id);
const FIELDS = ['claudePath', 'projectsDir', 'ollamaExe', 'ollamaModels', 'agyExe', 'playwrightMcp', 'playwrightBrowsers', 'tripoPython', 'tripoSrc', 'tripoModel', 'cloudflarePagesProject'];
// language list (names are always written in their own language)
{ const sel = $('lang'), I = window.SI_I18N;
  if (sel && I) for (const l of I.LANGS) { const o = document.createElement('option'); o.value = l.id; o.textContent = l.name; if (l.id === I.getLang()) o.selected = true; sel.appendChild(o); } }
(async () => { const s = await window.si.getSettings(); for (const f of FIELDS) if ($(f) && s[f]) $(f).value = s[f]; if ($('watchdogReport')) $('watchdogReport').checked = s.watchdogReport !== false; })();
for (const b of document.querySelectorAll('[data-pick]')) b.onclick = async () => {
  const p = b.dataset.pick === 'folder' ? await window.si.pickFolder() : await window.si.pickFile();
  if (p) $(b.dataset.for).value = p;
};
$('btnSave').onclick = async () => {
  const patch = {}; for (const f of FIELDS) patch[f] = ($(f).value || '').trim();
  if ($('watchdogReport')) patch.watchdogReport = $('watchdogReport').checked;
  if ($('lang') && window.SI_I18N && $('lang').value !== window.SI_I18N.getLang()) { patch.lang = $('lang').value; patch.langChosen = true; }   // the windows reload in the new language
  await window.si.setSettings(patch);
  $('msg').textContent = tt('✓ Сохранено. Часть изменений применится после перезапуска программы.');
};
$('btnClose').onclick = () => window.close();
