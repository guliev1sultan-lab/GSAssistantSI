// Draws the GSAssistantSI icon — the GSSI «Орбита» logo (gold ring, G·SS·I, a gold comet on the orbit, a blue dot opposite)
// and saves icon.png + icon.ico. Run once: node_modules\electron\dist\electron.exe make-icon.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const html = `<html><body style="margin:0;background:transparent">
<canvas id="c" width="256" height="256"></canvas>
<script>
const c = document.getElementById('c').getContext('2d');
const R = Math.PI / 180, cx = 128, cy = 128, r = 92;
// dark rounded tile
c.fillStyle = '#04070b'; c.beginPath(); c.roundRect(8, 8, 240, 240, 52); c.fill();
c.strokeStyle = '#1a2636'; c.lineWidth = 4; c.stroke();
const gold = c.createLinearGradient(40, 40, 216, 216);
gold.addColorStop(0, '#FBE3A6'); gold.addColorStop(.5, '#F2B34C'); gold.addColorStop(1, '#B9792A');
// faint outer ring + gold ring
c.strokeStyle = 'rgba(246,244,238,.14)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, 106, 0, Math.PI * 2); c.stroke();
c.strokeStyle = gold; c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
// G SS I — the SS in gold
c.font = '700 62px Georgia, "Times New Roman", serif'; c.textBaseline = 'alphabetic';
const parts = [['G', '#F6F4EE'], ['SS', gold], ['I', '#F6F4EE']];
const total = parts.reduce((s, p) => s + c.measureText(p[0]).width, 0);
let x = cx - total / 2;
for (const [t, col] of parts){ c.fillStyle = col; c.fillText(t, x, 150); x += c.measureText(t).width; }
// the comet: a tail along the orbit and a bright head at the top
const a0 = -140 * R, a1 = -90 * R;
const tx = cx + r * Math.cos(a0), ty = cy + r * Math.sin(a0), hx = cx, hy = cy - r;
const tail = c.createLinearGradient(tx, ty, hx, hy); tail.addColorStop(0, 'rgba(242,179,76,0)'); tail.addColorStop(1, '#FBE3A6');
c.strokeStyle = tail; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.arc(cx, cy, r, a0, a1); c.stroke();
c.shadowColor = '#F2B34C'; c.shadowBlur = 26; c.fillStyle = 'rgba(242,179,76,.8)'; c.beginPath(); c.arc(hx, hy, 14, 0, Math.PI * 2); c.fill();
c.shadowBlur = 10; c.fillStyle = '#FFF3D1'; c.beginPath(); c.arc(hx, hy, 8, 0, Math.PI * 2); c.fill();
// the blue dot on the other side
c.shadowColor = '#5B8DFF'; c.shadowBlur = 12; c.fillStyle = '#5B8DFF'; c.beginPath(); c.arc(cx, cy + r, 6, 0, Math.PI * 2); c.fill();
c.shadowBlur = 0;
</script></body></html>`;

function ico(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach(({ size, buf }, i) => {
    const e = 6 + i * 16;
    head.writeUInt8(size >= 256 ? 0 : size, e); head.writeUInt8(size >= 256 ? 0 : size, e + 1);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(buf.length, e + 8); head.writeUInt32LE(offset, e + 12);
    offset += buf.length;
  });
  return Buffer.concat([head, ...pngs.map(p => p.buf)]);
}

app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 256, height: 256, show: false, transparent: true, frame: false, useContentSize: true });
  await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise(r => setTimeout(r, 400));
  const img = (await w.capturePage({ x: 0, y: 0, width: 256, height: 256 })).resize({ width: 256, height: 256, quality: 'best' });
  const sizes = [256, 64, 48, 32, 16].map(size => ({ size, buf: (size === 256 ? img : img.resize({ width: size, height: size, quality: 'best' })).toPNG() }));
  fs.writeFileSync(path.join(__dirname, 'icon.png'), sizes[0].buf);
  fs.writeFileSync(path.join(__dirname, 'icon.ico'), ico(sizes));
  // the window and the desktop shortcut use orbita.ico (a new name, so Windows drops its cached old picture)
  fs.writeFileSync(path.join(__dirname, 'orbita.png'), sizes[0].buf);
  fs.writeFileSync(path.join(__dirname, 'orbita.ico'), ico(sizes));
  console.log('icon saved');
  app.quit();
});
