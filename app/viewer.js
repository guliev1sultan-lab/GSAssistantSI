// Viewer window: a site works live, phone / computer view,
// pictures, videos and PDF. Opened by main.js openViewer(file) → viewer.html?f=<path>&t=<title>
const q = new URLSearchParams(location.search);
const f = q.get('f') || '', title = q.get('t') || f.split('\\').pop();
// own address si-art://s/… — the page cannot reach this window
const url = 'si-art://s/' + f.replace(/^[a-z]:\\/i, '').split('\\').map(encodeURIComponent).join('/');
const stage = document.getElementById('stage');
document.getElementById('title').textContent = '👁 ' + title;
document.title = tt('Просмотр — {title}', { title });
const isImg = /\.(png|jpe?g|webp|gif|svg)$/i.test(f), isVid = /\.(mp4|webm|mov)$/i.test(f);
let el;
if (isImg) { el = document.createElement('img'); el.src = url; }
else if (isVid) { el = document.createElement('video'); el.src = url; el.controls = true; el.autoplay = true; }
else { el = document.createElement('iframe'); el.src = url; if (!/\.pdf$/i.test(f)) el.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-modals'); }
stage.appendChild(el);
const bPhone = document.getElementById('bPhone'), bPc = document.getElementById('bPc');
const isPage = !isImg && !isVid && !/\.pdf$/i.test(f);
if (!isPage) { bPhone.style.display = bPc.style.display = 'none'; stage.classList.remove('full'); }
function mode(phone) {
  stage.classList.toggle('phone', phone); stage.classList.toggle('full', !phone);
  bPhone.classList.toggle('on', phone); bPc.classList.toggle('on', !phone);
}
bPhone.onclick = () => mode(true);
bPc.onclick = () => mode(false);
document.getElementById('bReload').onclick = () => { el.src = url + '?' + Date.now(); };
document.getElementById('bOpen').onclick = () => window.si.openFile(f);
document.getElementById('bDir').onclick = () => window.si.showFile(f);
if (q.get('m') === 'phone' && isPage) mode(true);
