// Computer panel: real numbers from main.js 'sys' (CPU, threads, RAM, GPU via nvidia-smi, disk, internet, the busiest programs).
(() => {
  const stage = document.querySelector('section.panel.stage'); if (!stage) return;
  window.PULT = true;
  stage.classList.add('pult');
  const h = stage.querySelector('h2'); if (h) h.innerHTML = '<span>' + tt('КОМПЬЮТЕР') + '</span><i id="pultSub"></i>';
  const R = 40, C = 2 * Math.PI * R, ARC = .75;
  const gauge = (id, name) => `<div class="pg"><svg viewBox="0 0 100 92"><circle cx="50" cy="50" r="${R}" class="pg-bg" stroke-dasharray="${C * ARC} ${C}" transform="rotate(135 50 50)"/>
    <circle id="pa-${id}" cx="50" cy="50" r="${R}" class="pg-fg" stroke-dasharray="0 ${C}" transform="rotate(135 50 50)"/>
    <text id="pv-${id}" x="50" y="55" text-anchor="middle" class="pg-v">—</text><text x="50" y="69" text-anchor="middle" class="pg-u">%</text></svg>
    <b>${name}</b><small id="pd-${id}">—</small></div>`;
  const box = document.createElement('div'); box.id = 'pult';
  box.innerHTML = `<div class="pgs">${gauge('cpu', tt('Процессор'))}${gauge('gpu', tt('Видеокарта'))}${gauge('ram', tt('Память'))}${gauge('vram', tt('Видеопамять'))}</div>
    <div class="pst"><div class="pstrip"><div class="pt"><span>${tt('Процессор · минута')}</span><b id="psCpu">—</b></div><svg id="phCpu" viewBox="0 0 300 40" preserveAspectRatio="none"></svg></div>
      <div class="pstrip"><div class="pt"><span>${tt('Видеокарта · минута')}</span><b id="psGpu">—</b></div><svg id="phGpu" viewBox="0 0 300 40" preserveAspectRatio="none"></svg></div></div>
    <div class="prow"><div class="pbox"><h3>${tt('Потоки процессора')}</h3><div class="pth" id="pth"></div></div>
      <div class="pbox"><h3>${tt('Кто нагружает')}</h3><div id="pprocs" class="pprocs"><span class="pmut">${tt('собираю…')}</span></div></div></div>
    <div class="prow"><div class="pbox"><h3 id="pdiskN">${tt('Диск')}</h3><div class="pbar"><i id="pdisk"></i></div><div class="pkv"><span>${tt('занято')}</span><span id="pdiskT">—</span></div></div>
      <div class="pbox"><h3>${tt('Интернет')}</h3><div class="pkv"><span>${tt('приём')}</span><span id="pdown">—</span></div><div class="pkv"><span>${tt('отдача')}</span><span id="pup">—</span></div></div></div>`;
  stage.appendChild(box);
  const $ = id => document.getElementById(id);
  const col = (v, w, hot) => v >= hot ? 'var(--p-hot)' : v >= w ? 'var(--p-warn)' : 'var(--p-ok)';
  function set(id, v, det, w = 70, hot = 90){
    const a = $('pa-' + id); if (v == null) { $('pv-' + id).textContent = '—'; $('pd-' + id).textContent = det || tt('нет данных'); return; }
    a.setAttribute('stroke-dasharray', `${C * ARC * v / 100} ${C}`); a.style.stroke = col(v, w, hot);
    $('pv-' + id).textContent = Math.round(v); $('pd-' + id).textContent = det;
  }
  const hist = { cpu: Array(60).fill(0), gpu: Array(60).fill(0) };
  function strip(svg, arr, color){
    const pts = arr.map((v, i) => `${(i / 59) * 300},${40 - v / 100 * 36 - 2}`).join(' ');
    $(svg).innerHTML = `<polygon points="0,40 ${pts} 300,40" fill="${color}" fill-opacity=".14"/><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
  }
  const gb = x => x.toLocaleString(SI_I18N.locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const speed = b => b == null ? '—' : b >= 1048576 ? tt('{n} МБ/с', { n: gb(b / 1048576) }) : tt('{n} КБ/с', { n: Math.round(b / 1024) });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  window.si.onSys(s => {
    $('pultSub').textContent = [s.cpuName, s.gpu && s.gpu.name].filter(Boolean).join(' · ');
    if (s.diskLabel) $('pdiskN').textContent = tt('Диск {d}', { d: s.diskLabel });
    const cpu = (s.cpu || 0) * 100, ram = (s.ram || 0) * 100;
    set('cpu', cpu, (s.cores ? tt('{n} потоков', { n: s.cores.length }) : '') + (s.claude ? ' · ' + tt('Claude работает') : ''));
    set('ram', ram, tt('{a} из {b} ГБ', { a: gb(s.ramGb * s.ram), b: gb(s.ramGb) }), 75, 90);
    const g = s.gpu;
    if (g) { set('gpu', g.util * 100, Math.round(g.temp) + '°C' + (g.watt ? ' · ' + tt('{n} Вт', { n: Math.round(g.watt) }) : '')); set('vram', g.used / g.total * 100, tt('{a} из {b} ГБ', { a: gb(g.used), b: gb(g.total) }), 75, 92); }
    else { set('gpu', null, tt('нет данных')); set('vram', null, tt('нет данных')); }
    hist.cpu.push(cpu); hist.cpu.shift(); hist.gpu.push(g ? g.util * 100 : 0); hist.gpu.shift();
    strip('phCpu', hist.cpu, '#f2b34c'); strip('phGpu', hist.gpu, '#5fb4ff');
    $('psCpu').textContent = Math.round(cpu) + '%'; $('psGpu').textContent = g ? Math.round(g.util * 100) + '%' : '—';
    const th = $('pth');
    if (s.cores) { if (th.children.length !== s.cores.length) th.innerHTML = s.cores.map(() => '<i></i>').join('');
      s.cores.forEach((v, i) => { const b = th.children[i]; b.style.height = Math.max(4, v * 100) + '%'; b.style.background = col(v * 100, 70, 90); }); }
    if (s.procs && s.procs.length) $('pprocs').innerHTML = s.procs.map(p => `<div class="pp"><span>${esc(p.name)}</span><b>${gb(p.cpu)}%</b><em>${p.mb >= 1024 ? tt('{n} ГБ', { n: gb(p.mb / 1024) }) : tt('{n} МБ', { n: p.mb })}</em></div>`).join('');
    if (s.disk) { $('pdisk').style.width = (s.disk.used * 100) + '%'; const tot = s.disk.totalGb || 100; $('pdiskT').textContent = tt('{a} из {b} ГБ', { a: Math.round(tot * s.disk.used), b: Math.round(tot) }); }
    if (s.net) { $('pdown').textContent = speed(s.net.down); $('pup').textContent = speed(s.net.up); }
  });
})();
