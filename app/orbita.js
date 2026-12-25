/* РАБОЧЕЕ ОКНО — живая анимация GSSI «Орбита» внизу окна.
   Золотое кольцо G·SS·I, по нему комета, напротив синяя точка, вокруг мерцают звёзды. ~30 кадров/с, когда окно скрыто — не рисует. */
(() => {
  const cv = document.getElementById('termOrb'); if (!cv) return;
  const g = cv.getContext('2d');
  let W = 0, H = 0, st = [], last = 0;
  function fit(){
    const r = devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * r); cv.height = Math.round(H * r); g.setTransform(r, 0, 0, r, 0, 0);
    st = Array.from({ length: Math.round(W * H / 2600) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.2 + .3, p: Math.random() * 6 }));
  }
  new ResizeObserver(fit).observe(cv);
  function frame(now){
    requestAnimationFrame(frame);
    if (document.hidden || now - last < 33) return; last = now;
    if (cv.clientWidth !== W || cv.clientHeight !== H) fit();
    if (W < 20 || H < 20) return;
    const t = now / 1000; g.clearRect(0, 0, W, H);
    for (const s of st){ g.globalAlpha = .2 + .4 * Math.sin(now / 900 + s.p) ** 2; g.fillStyle = s.p < .7 ? '#F2B34C' : '#cfd8ff'; g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    const cx = W / 2, cy = H * .55, R = Math.min(W, H) * .3;
    // dashed outer ring, slowly turning back
    g.save(); g.translate(cx, cy); g.rotate(-t * .16); g.setLineDash([2, 9]); g.strokeStyle = 'rgba(246,244,238,.18)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, R * 1.12, 0, 7); g.stroke(); g.restore();
    // gold ring
    const gold = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R); gold.addColorStop(0, '#FBE3A6'); gold.addColorStop(.5, '#F2B34C'); gold.addColorStop(1, '#B9792A');
    // «Премиум HD»: мягкое многослойное свечение вокруг кольца и тёплый ореол позади логотипа
    const halo = g.createRadialGradient(cx, cy, 0, cx, cy, R * 2.1); halo.addColorStop(0, 'rgba(255,170,60,.14)'); halo.addColorStop(1, 'rgba(255,170,60,0)');
    g.fillStyle = halo; g.beginPath(); g.arc(cx, cy, R * 2.1, 0, 7); g.fill();
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const [b, a] of [[26, .22], [11, .4]]){ g.shadowColor = 'rgba(255,170,60,' + a + ')'; g.shadowBlur = b; g.strokeStyle = gold; g.lineWidth = Math.max(2, R * .022); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke(); }
    g.restore(); g.shadowBlur = 0;
    g.strokeStyle = gold; g.lineWidth = Math.max(2, R * .022); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(246,244,238,.1)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R * .92, 0, 7); g.stroke();
    // G SS I
    g.font = '700 ' + (R * .58) + 'px Georgia,serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    const wG = g.measureText('G').width, wS = g.measureText('SS').width, wI = g.measureText('I').width, x0 = cx - (wG + wS + wI) / 2, ty = cy + R * .05;
    const ivory = g.createLinearGradient(0, ty - R * .3, 0, ty + R * .3); ivory.addColorStop(0, '#fffaf0'); ivory.addColorStop(1, '#e8d9b8');
    g.shadowColor = 'rgba(255,190,90,.45)'; g.shadowBlur = 12;
    g.fillStyle = ivory; g.fillText('G', x0, ty); g.fillStyle = gold; g.fillText('SS', x0 + wG, ty); g.fillStyle = ivory; g.fillText('I', x0 + wG + wS, ty);
    g.shadowBlur = 0;
    g.textBaseline = 'alphabetic';
    // comet with tail + blue point opposite
    const a = t * Math.PI * 2 / 5 - Math.PI / 2;
    for (let k = 0; k < 28; k++){ const b = a - k * .02; g.fillStyle = 'rgba(251,227,166,' + ((1 - k / 28) * .8) + ')'; g.beginPath(); g.arc(cx + Math.cos(b) * R, cy + Math.sin(b) * R, Math.max(.6, 2.6 * (1 - k / 28)), 0, 7); g.fill(); }
    const hx = cx + Math.cos(a) * R, hy = cy + Math.sin(a) * R, pul = .45 + .35 * Math.sin(t * 2.5);
    let hg = g.createRadialGradient(hx, hy, 0, hx, hy, R * .12); hg.addColorStop(0, 'rgba(242,179,76,' + pul + ')'); hg.addColorStop(1, 'rgba(242,179,76,0)');
    g.fillStyle = hg; g.beginPath(); g.arc(hx, hy, R * .12, 0, 7); g.fill();
    g.save(); g.globalCompositeOperation = 'lighter'; const cg = g.createRadialGradient(hx, hy, 0, hx, hy, R * .32);
    cg.addColorStop(0, 'rgba(255,240,200,.85)'); cg.addColorStop(.2, 'rgba(255,170,60,.4)'); cg.addColorStop(1, 'rgba(255,140,30,0)');
    g.fillStyle = cg; g.beginPath(); g.arc(hx, hy, R * .32, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#FFF3D1'; g.beginPath(); g.arc(hx, hy, Math.max(3, R * .045), 0, 7); g.fill();
    const bx = cx - Math.cos(a) * R, by = cy - Math.sin(a) * R;
    hg = g.createRadialGradient(bx, by, 0, bx, by, R * .08); hg.addColorStop(0, 'rgba(91,141,255,.6)'); hg.addColorStop(1, 'rgba(91,141,255,0)');
    g.fillStyle = hg; g.beginPath(); g.arc(bx, by, R * .08, 0, 7); g.fill();
    g.fillStyle = '#5B8DFF'; g.beginPath(); g.arc(bx, by, Math.max(2.4, R * .03), 0, 7); g.fill();
  }
  requestAnimationFrame(frame);
})();
