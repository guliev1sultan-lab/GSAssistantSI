// Music: a small player for the files in the user's own Music folder (list from main.js 'music:list').
// Play / pause, previous / next, volume, a click on the bar = seek. Starts only when pressed.
(() => {
  const $ = id => document.getElementById(id); if (!$('musicPanel')) return;
  const au = new Audio(); au.preload = 'none';
  let list = [], i = 0;
  const save = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const load = k => { try { return localStorage.getItem(k); } catch { return null; } };
  au.volume = ($('muVol').value = Number(load('mu-vol') ?? 35)) / 100;
  i = Number(load('mu-i') || 0);
  const show = () => {
    const t = list[i];
    $('muTitle').textContent = t ? t.title : tt('положите mp3 в папку «Музыка»');
    $('muWhat').textContent = t ? (t.group ? t.group + ' · ' : '') + tt('{i} из {n}', { i: i + 1, n: list.length }) : tt('для работы и отдыха');
    $('muPlay').textContent = au.paused ? '▶' : '⏸';
  };
  const go = (n, play) => { if (!list.length) return; i = (n + list.length) % list.length; save('mu-i', i); au.src = list[i].url; if (play) au.play().catch(() => {}); show(); };
  window.si.musicList().then(l => { list = l || []; if (i >= list.length) i = 0; if (list.length) au.src = list[i].url; show(); }).catch(show);
  $('muPlay').onclick = () => { if (!list.length) return; if (au.paused) au.play().catch(() => {}); else au.pause(); };
  $('muPrev').onclick = () => go(i - 1, !au.paused);
  $('muNext').onclick = () => go(i + 1, !au.paused);
  $('muVol').oninput = e => { au.volume = e.target.value / 100; save('mu-vol', e.target.value); };
  au.onplay = au.onpause = show;
  au.onended = () => go(i + 1, true);
  au.ontimeupdate = () => { $('muProg').style.width = (au.duration ? au.currentTime / au.duration * 100 : 0) + '%'; };
  $('musicPanel').querySelector('.muprog').onclick = e => { if (!au.duration) return; const r = e.currentTarget.getBoundingClientRect(); au.currentTime = (e.clientX - r.left) / r.width * au.duration; };
})();
