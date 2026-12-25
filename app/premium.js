/* «ПРЕМИУМ HD» — морские волны внизу каждого окна.
   Вместо картинки-линии — три плавные светящиеся волны на canvas (чётко под масштаб экрана), качаются и переливаются.
   ~30 кадров/с, когда окно программы свёрнуто — не рисует. Убрать <script premium.js> = старых волн тоже не будет (их прячет premium.css). */
(() => {
  const LINES = [   // высота (доля), скорость, толщина, цвет, яркость
    [.58, .9, 1.6, '255,190,90', .55],
    [.74, .6, 1.1, '251,227,166', .30],
    [.86, 1.3, 1.2, '70,120,255', .28],
  ];
  const items = [];
  function setup(){
    for (const p of document.querySelectorAll('main .panel')){
      if (p.querySelector(':scope > canvas.wvc')) continue;
      const cv = document.createElement('canvas'); cv.className = 'wvc'; p.prepend(cv);
      items.push({ cv, g: cv.getContext('2d'), w: 0, h: 0, ph: Math.random() * 10 });
    }
  }
  function fit(o){
    const d = Math.min(2, devicePixelRatio || 1), w = o.cv.clientWidth, h = o.cv.clientHeight;
    if (w === o.w && h === o.h) return; o.w = w; o.h = h;
    o.cv.width = Math.round(w * d); o.cv.height = Math.round(h * d); o.g.setTransform(d, 0, 0, d, 0, 0);
  }
  let last = 0;
  function frame(now){
    requestAnimationFrame(frame);
    if (document.hidden || now - last < 33) return; last = now;
    const t = now / 1000;
    for (const o of items){
      if (!o.cv.offsetParent) continue;
      fit(o); const g = o.g, W = o.w, H = o.h; if (W < 20) continue;
      g.clearRect(0, 0, W, H);
      for (const [yk, sp, lw, rgb, al] of LINES){
        const gr = g.createLinearGradient(0, 0, W, 0);
        gr.addColorStop(0, 'rgba(' + rgb + ',0)'); gr.addColorStop(.2, 'rgba(' + rgb + ',' + al + ')'); gr.addColorStop(.8, 'rgba(' + rgb + ',' + al + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
        g.strokeStyle = gr; g.lineWidth = lw; g.shadowColor = 'rgba(' + rgb + ',.8)'; g.shadowBlur = 8; g.beginPath();
        for (let x = 0; x <= W; x += 4){
          const y = H * yk + Math.sin(x / 70 + t * sp + o.ph) * 5 + Math.sin(x / 31 - t * sp * .7 + o.ph) * 2;
          x ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
      }
      g.shadowBlur = 0;
    }
  }
  function start(){ setup(); requestAnimationFrame(frame); }
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', start) : start();
})();
