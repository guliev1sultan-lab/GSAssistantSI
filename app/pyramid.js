// Model pyramid: the "Model team" panel. Strong models on top, a small figure for each model.
// Wheel = zoom, drag = move, click = a reaction, double click on a helper = the assistant hurries it up.
// Fed by app.js through window.siTeam: every model of roster(), the mode of the check boxes, the helper working now.
(() => {
const host = document.querySelector('.teambox'); if (!host) return;
const box = document.createElement('div'); box.id = 'pyrBox';
box.innerHTML = '<div id="stage"><div id="pyr"></div><div id="zoom"><button class="b" id="zin" type="button" aria-label="' + tt('Увеличить') + '">+</button><button class="b" id="zout" type="button" aria-label="' + tt('Уменьшить') + '">−</button><button class="b" id="zfit" type="button" aria-label="' + tt('Показать целиком') + '">⤢</button></div></div>'
  + '<footer><div id="info" aria-live="polite"></div><button class="b" id="up" type="button" title="' + tt('Поднять выше') + '">▲</button><button class="b" id="down" type="button" title="' + tt('Опустить ниже') + '">▼</button><button class="b" id="reset" type="button" title="' + tt('Порядок по силе') + '">↺</button></footer>';
host.appendChild(box); host.classList.add('pyr-on'); window.PYR = true;
const $ = s => box.querySelector(s);

// ===== figures (drawn in a 100x100 field, standing on y=100) =====
const eyes=(x1,x2,y,r=4,c='#10131f')=>`<g class="eye" fill="${c}"><circle cx="${x1}" cy="${y}" r="${r}"/><circle cx="${x2}" cy="${y}" r="${r}"/><g fill="#fff"><circle cx="${x1+1.3}" cy="${y-1.4}" r="${r/3}"/><circle cx="${x2+1.3}" cy="${y-1.4}" r="${r/3}"/></g></g>`;
const smile=(x,y,w=6,c='#10131f')=>`<path d="M${x-w} ${y}q${w} ${w} ${w*2} 0" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>`;
const star='M50 4C54 34 66 46 96 50C66 54 54 66 50 96C46 66 34 54 4 50C34 46 46 34 50 4Z';
const capy=(col,dark,extra)=>`<g class="bob"><g fill="${dark}"><rect class="leg" x="26" y="84" width="10" height="16" rx="4"/><rect class="leg z" x="42" y="84" width="10" height="16" rx="4"/><rect class="leg" x="66" y="84" width="10" height="16" rx="4"/></g>
<rect x="18" y="50" width="66" height="40" rx="20" fill="${col}"/><circle cx="40" cy="25" r="7" fill="${dark}"/><circle cx="64" cy="25" r="7" fill="${dark}"/><rect x="28" y="24" width="50" height="45" rx="18" fill="${col}"/><rect x="42" y="46" width="38" height="22" rx="11" fill="${dark}"/><circle cx="55" cy="53" r="2.4"/><circle cx="67" cy="53" r="2.4"/>${smile(61,60,5)}${eyes(43,67,39)}${extra}</g>`;
const nv=(extra)=>`<g class="bob"><rect class="leg" x="30" y="84" width="11" height="16" rx="4" fill="#4c7a00"/><rect class="leg z" x="59" y="84" width="11" height="16" rx="4" fill="#4c7a00"/>${extra}<rect x="14" y="26" width="72" height="62" rx="16" fill="#76b900"/><path d="M20 57Q50 24 80 57Q50 90 20 57Z" fill="#fff"/><g class="look"><circle cx="50" cy="57" r="14" fill="#4c7a00"/><path d="M50 50a7 7 0 1 1-7 7" fill="none" stroke="#d8ff8a" stroke-width="3.5" stroke-linecap="round"/><circle cx="50" cy="57" r="3" fill="#10131f"/></g></g>`;
const ART={
claude:`<g class="bob"><g fill="#b9573a"><rect class="leg" x="22" y="76" width="8" height="24"/><rect class="leg z" x="36" y="76" width="8" height="24"/><rect class="leg" x="56" y="76" width="8" height="24"/><rect class="leg z" x="70" y="76" width="8" height="24"/></g><g fill="#d97757"><rect class="wag" x="4" y="48" width="16" height="13"/><rect class="wag" x="80" y="48" width="16" height="13"/><rect x="16" y="28" width="68" height="54"/></g><g class="eye"><rect x="31" y="43" width="8" height="15" fill="#10131f"/><rect x="61" y="43" width="8" height="15" fill="#10131f"/></g><path d="M28 25L25 5L39 15L50 1L61 15L75 5L72 25Z" fill="#f5c542" stroke="#fff0b0" stroke-width="1.5"/><circle cx="50" cy="18" r="3.5" fill="#e0315c"/></g>`,
gemini:`<defs><linearGradient id="pyr-gg" x2="1" y2="1"><stop stop-color="#4c8dff"/><stop offset=".55" stop-color="#9b72f2"/><stop offset="1" stop-color="#f0788c"/></linearGradient></defs><g class="bob"><path d="${star}" fill="url(#pyr-gg)" stroke="url(#pyr-gg)" stroke-width="7" stroke-linejoin="round"/>${eyes(42,58,47,4.5)}${smile(50,57)}</g><g transform="translate(74 4) scale(.24)"><path class="tw" d="${star}" fill="#9fc3ff"/></g><g transform="translate(4 66) scale(.18)"><path class="tw" d="${star}" fill="#f5a9c0"/></g>`,
kimi:`<g class="bob"><path d="M64 10A42 42 0 1 0 92 70A35 35 0 0 1 64 10Z" fill="#f3f0ff"/><circle cx="26" cy="68" r="5" fill="#d3cdf0"/><circle cx="54" cy="84" r="4" fill="#d3cdf0"/>${eyes(30,48,48,4.5)}${smile(39,59)}<circle class="tw" cx="78" cy="32" r="8" fill="#3b82ff"/></g>`,
deepseek:`<g class="bob"><g class="spout" fill="none" stroke="#a9c8ff" stroke-width="4" stroke-linecap="round"><path d="M40 32V20Q38 10 28 13M40 20Q42 10 52 13"/></g><g class="wag" style="transform-origin:0 100%"><path d="M76 60Q88 54 85 36Q74 32 72 42Q82 44 100 30Q104 46 90 56Q88 70 76 76Z" fill="#4d6bfe"/></g><path d="M6 66Q6 34 42 34Q66 34 84 56Q84 94 44 94Q8 94 6 66Z" fill="#4d6bfe"/><path d="M8 74Q30 84 62 78Q56 93 40 94Q14 94 8 74Z" fill="#dfe6ff"/><path class="wag" d="M46 74Q62 78 60 96Q44 92 46 74Z" fill="#3148c9"/>${eyes(24,46,58,4.5)}${smile(33,67,5)}</g>`,
glm:`<g class="bob"><rect class="leg" x="28" y="82" width="12" height="18" rx="4" fill="#8d94ad"/><rect class="leg z" x="60" y="82" width="12" height="18" rx="4" fill="#8d94ad"/><path d="M50 18V6" stroke="#fff" stroke-width="4"/><circle class="tw" cx="50" cy="6" r="5" fill="#6cc4ff"/><rect x="12" y="18" width="76" height="68" rx="18" fill="#f6f7fb"/><rect x="20" y="26" width="60" height="52" rx="12" fill="#1c1f2e"/>${eyes(36,64,41,5,'#6cc4ff')}<path d="M39 54H61L39 70H61" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/></g>`,
qwen:capy('#8b6cff','#5b3fd6','<path d="M53 1L68 12L62 24H44L38 12Z" fill="#d9ceff"/><circle cx="53" cy="14" r="4" fill="#5b3fd6"/>'),
qwencoder:capy('#6f8cff','#3d55c4','<g fill="none" stroke="#fff" stroke-width="3"><circle cx="43" cy="39" r="9"/><circle cx="67" cy="39" r="9"/><path d="M52 39H58"/></g><path d="M30 74L23 79L30 84M42 74L49 79L42 84" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'),
qwengroq:capy('#ff8a5c','#c4481f','<path d="M20 60L2 58M20 70L-3 72M20 80L4 85" stroke="#ffc9b3" stroke-width="3" stroke-linecap="round" class="tw"/>'),
qwenbaby:`<g transform="translate(16 30) scale(.7)">${capy('#b7a4ff','#7f66dd','<path class="wag" d="M53 24Q50 10 60 6" stroke="#7f66dd" stroke-width="5" fill="none" stroke-linecap="round"/>')}</g>`,
minimax:`<g class="bob"><g>${[[8,34,'#ff5f8f'],[24,56,'#ff5470'],[40,76,'#ff4b55'],[56,64,'#ff6543'],[72,48,'#ff8038'],[86,28,'#ff9a35']].map(([x,h,c],i)=>`<rect class="bar" style="animation-delay:-${i*.27}s" x="${x}" y="${58-h/2}" width="11" height="${h}" rx="5.5" fill="${c}"/>`).join('')}</g><rect x="26" y="42" width="48" height="32" rx="16" fill="#fff"/>${eyes(41,59,55)}${smile(50,64,5)}</g>`,
gptoss:`<g class="bob"><g class="spin" fill="none" stroke="#e9f5f1" stroke-width="7">${[0,60,120,180,240,300].map(a=>`<rect x="38" y="8" width="32" height="42" rx="15" transform="rotate(${a} 50 52)"/>`).join('')}</g><circle cx="50" cy="52" r="23" fill="#10a37f"/>${eyes(42,58,49,4.5)}${smile(50,59)}</g>`,
nemotron:nv('<path d="M22 32L16 8L38 26ZM78 32L84 8L62 26Z" fill="#a4e022"/>'),
nemoomni:nv('<path d="M10 58V46a40 40 0 0 1 80 0V58" fill="none" stroke="#d8ff8a" stroke-width="7"/><rect class="tw" x="3" y="46" width="13" height="26" rx="6" fill="#d8ff8a"/><rect class="tw" x="84" y="46" width="13" height="26" rx="6" fill="#d8ff8a"/>'),
inkling:`<g class="bob"><g fill="none" stroke="#12a892" stroke-width="9" stroke-linecap="round"><path class="wag" style="transform-origin:top" d="M32 70Q22 84 30 96"/><path class="wag" style="transform-origin:top;animation-delay:-.4s" d="M44 74Q40 88 45 97"/><path class="wag" style="transform-origin:top;animation-delay:-.7s" d="M56 74Q60 88 55 97"/><path class="wag" style="transform-origin:top;animation-delay:-1s" d="M68 70Q78 84 70 96"/></g><path d="M50 4Q84 40 80 58A30 24 0 0 1 20 58Q16 40 50 4Z" fill="#1fd3b8"/><ellipse cx="38" cy="34" rx="4" ry="9" transform="rotate(28 38 34)" fill="#b8fff2"/>${eyes(39,61,56,5.5)}${smile(50,67)}</g>`,
gemma:`<g class="bob"><path d="M24 26H76L96 50L50 98L4 50Z" fill="#3d7bff"/><path d="M24 26L34 50H4ZM76 26L66 50H96Z" fill="#7fb0ff"/><path d="M34 50H66L50 26Z" fill="#b5d2ff"/><path d="M34 50H66L50 98Z" fill="#5a92ff"/>${eyes(41,59,58,4.5)}${smile(50,68,5)}</g><path class="tw" d="M84 8L87 16L95 19L87 22L84 30L81 22L73 19L81 16Z" fill="#fff"/>`,
llama:`<g class="bob"><g fill="#cbb48f"><rect class="leg" x="34" y="82" width="9" height="18" rx="4"/><rect class="leg z" x="50" y="82" width="9" height="18" rx="4"/><rect class="leg" x="70" y="82" width="9" height="18" rx="4"/></g><rect x="28" y="54" width="58" height="34" rx="17" fill="#fff4dd"/><rect x="26" y="18" width="26" height="60" rx="13" fill="#fff4dd"/><path d="M29 22L26 3L38 16ZM49 22L53 3L41 16Z" fill="#cbb48f"/><rect x="17" y="34" width="24" height="15" rx="7.5" fill="#e6d2ad"/>${eyes(31,45,29,3.5)}${smile(28,42,4)}<path d="M50 56H76L70 76H52Z" fill="#0a7cff"/><path d="M51 63H74" stroke="#fff" stroke-width="3"/></g>`,
mistral:`<g class="bob"><path class="wag" style="transform-origin:0 100%" d="M80 86Q98 80 92 56" fill="none" stroke="#ff7000" stroke-width="8" stroke-linecap="round"/><path d="M18 40V8L38 24H62L82 8V40Z" fill="#ffd000"/><rect x="18" y="34" width="64" height="18" fill="#ffa300"/><rect x="18" y="52" width="64" height="17" fill="#ff7000"/><rect x="18" y="69" width="64" height="17" fill="#f03a17"/><rect x="18" y="86" width="16" height="14" fill="#c81e10"/><rect x="66" y="86" width="16" height="14" fill="#c81e10"/>${eyes(36,64,46,5.5)}${smile(50,58)}</g>`,
grok:`<g class="bob"><circle cx="50" cy="56" r="34" fill="#f4f4f6"/><path d="M8 82Q50 66 92 18" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><circle cx="50" cy="56" r="25" fill="#15161c"/>${eyes(41,59,53,5,'#fff')}${smile(50,64,6,'#fff')}</g>`,
phi:`<g class="bob"><rect x="16" y="22" width="33" height="33" fill="#f25022"/><rect x="51" y="22" width="33" height="33" fill="#7fba00"/><rect x="16" y="57" width="33" height="33" fill="#00a4ef"/><rect x="51" y="57" width="33" height="33" fill="#ffb900"/>${eyes(34,66,46,6)}${smile(50,66,9)}</g>`,
cloudflare:`<g class="bob"><path d="M20 86A19 19 0 0 1 20 48A27 27 0 0 1 70 38A24 24 0 0 1 80 86Z" fill="#f6821f"/><path d="M58 86Q80 84 74 62A13 13 0 0 1 80 86Z" fill="#fbad41"/>${eyes(36,58,60,5)}${smile(47,71)}</g>`};
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const robot=m=>{let h=0;for(const c of m.from||m.name)h=(h*31+c.charCodeAt())%360;const c=`hsl(${h} 75% 62%)`,d=`hsl(${h} 60% 38%)`;return`<g class="bob"><rect class="leg" x="30" y="82" width="11" height="18" rx="4" fill="${d}"/><rect class="leg z" x="59" y="82" width="11" height="18" rx="4" fill="${d}"/><path d="M50 26V12" stroke="${d}" stroke-width="4"/><circle class="tw" cx="50" cy="10" r="6" fill="${c}"/><rect class="wag" x="4" y="50" width="12" height="22" rx="6" fill="${d}"/><rect class="wag" x="84" y="50" width="12" height="22" rx="6" fill="${d}"/><rect x="14" y="24" width="72" height="62" rx="20" fill="${c}"/>${eyes(36,64,43,6)}<text x="50" y="78" text-anchor="middle" font-size="26" font-weight="700" fill="${d}">${esc([...m.name][0]||'?').toUpperCase()}</text></g>`};
const RULES=[['claude',/claude|anthropic|ассистент/],['gemma',/gemma/],['gemini',/gemini|antigravity/],['kimi',/kimi|moonshot/],['deepseek',/deepseek/],['glm',/glm|z\.ai|zhipu/],['minimax',/minimax/],['gptoss',/gpt|openai/],['nemoomni',/nemotron.*omni/],['nemotron',/nemotron/],['inkling',/inkling/],['qwencoder',/qwen.*coder/],['qwenbaby',/qwen\S*[: ]?[0-4](\.\d)?b\b/],['qwengroq',/qwen.*groq|groq.*qwen/],['qwen',/qwen|qwq/],['llama',/llama(?!\.cpp)/],['mistral',/mi[sx]tral|codestral|devstral/],['grok',/grok|xai/],['phi',/\bphi|microsoft/],['cloudflare',/cloudflare/]];
const artOf=m=>{if(ART[m.art])return m.art;const t=[m.id,m.name,m.from].join(' ').toLowerCase();return RULES.find(([,x])=>x.test(t))?.[0]||''};

let M=[], base=[], order=[], sel=null, work=[], rows=[], filter='on';
const KEY='gssi-pyramid-order';
const by=id=>M.find(m=>m.id===id);
function restore(){
  order=[...base];
  try{const o=JSON.parse(localStorage.getItem(KEY));if(Array.isArray(o)){const k=o.filter((x,i)=>base.includes(x)&&o.indexOf(x)===i);base.forEach((x,i)=>{if(!k.includes(x))k.splice(i,0,x)});order=k}}catch{}
}
function shape(n){let r=0;while((r+1)*(r+2)/2<=n)r++;const a=Array.from({length:r},(_,i)=>i+1);let x=n-r*(r+1)/2;for(let i=r-1;x>0;i--,x--)a[i]++;return a}
const enabled=m=>m.main||filter==='all'||(filter==='off')===m.local;
const node=id=>[...box.querySelectorAll('.m')].find(b=>b.dataset.id===id);
function build(){
  if(!M.length){$('#pyr').innerHTML='';return}
  let k=0;rows=shape(order.length);const top=rows[rows.length-1]||1,cell=100/top;
  $('#pyr').innerHTML='<svg id="links" aria-hidden="true"></svg>'+rows.map((n,r)=>{const w=Math.min(100,Math.max(n*cell*.98,n===1?Math.min(34,cell*2.2):n===2?Math.min(42,cell*2.6):0)),s=Math.min(r?15-r*.4:21,w/n*.82);return`<div class="row" style="width:${n===top?100:w}%;--s:${s}cqw;grid-template-columns:repeat(${n},minmax(0,1fr))">`+order.slice(k,k+=n).map((id,i)=>{const m=by(id);return`<button class="m" type="button" data-id="${esc(id)}" style="--d:-${(i*1.3+r*.7).toFixed(1)}s"><i>${esc(tt('думает'))}</i><svg viewBox="0 0 100 100" aria-hidden="true">${ART[artOf(m)]||robot(m)}</svg><b>${esc(m.name)}</b></button>`}).join('')+'</div>'}).join('');
  paint();
}
function paint(){
  if(!M.length)return;
  for(const m of M){const n=node(m.id);if(!n)continue;const c=n.classList;c.toggle('off',!enabled(m));c.toggle('on',work.includes(m.id));c.toggle('sel',sel===m.id)}
  const m=by(sel)||M[0],p=order.indexOf(m.id);
  $('#info').innerHTML=`<strong>${esc(m.name)}</strong>${esc(m.from)} · ${tt('место {p} из {n}',{p:p+1,n:M.length})}${enabled(m)?'':' · '+tt('выключен')}`;
  $('#up').disabled=p===0;$('#down').disabled=p===M.length-1;links();
}
function links(){
  if(!M.length||!$('#links'))return;
  const bx=$('#pyr').getBoundingClientRect(),pt=id=>{const r=node(id).querySelector('svg').parentNode.getBoundingClientRect();return[(r.x+r.width/2-bx.x)/z,(r.y+r.height*.4-bx.y)/z]};
  const line=(a,b,c='')=>{const[x,y]=pt(a),[u,v]=pt(b);return`<path class="${c}" d="M${x} ${y}C${x} ${(y+v)/2} ${u} ${(y+v)/2} ${u} ${v}"/>`};
  let s='',k=0;
  for(let r=0;r<rows.length-1;r++){const a=order.slice(k,k+=rows[r]),b=order.slice(k,k+rows[r+1]);for(const i of a)for(const j of b)s+=line(i,j)}
  const boss=(M.find(m=>m.main)||{id:order[0]}).id;for(const w of work)if(w!==boss&&by(w))s+=line(w,boss,'on');
  $('#links').innerHTML=s;
}
function move(d){const p=order.indexOf(sel),q=p+d;if(p<0||q<0||q>=order.length)return;[order[p],order[q]]=[order[q],order[p]];save();build()}
function save(){try{localStorage.setItem(KEY,JSON.stringify(order))}catch{}}
$('#pyr').addEventListener('click',e=>{const b=e.target.closest('.m');if(b&&!moved){sel=b.dataset.id;paint();joke(b,by(sel))}});
$('#up').onclick=()=>move(-1);$('#down').onclick=()=>move(1);$('#reset').onclick=()=>{order=[...base];save();build()};

// ===== zoom and drag =====
let z=1,px=0,py=0,moved=false,last=null;const st=$('#stage'),P=new Map();
function view(){
  const w=st.clientWidth,h=st.clientHeight,W=w*z,H=$('#pyr').offsetHeight*z;
  if(userView){px=Math.min(w*.7,Math.max(w*.3-W,px));py=Math.min(h*.7,Math.max(h*.3-H,py));}
  $('#pyr').style.transform=`translate(${px}px,${py}px) scale(${z})`;
}
function zoom(k,cx=st.clientWidth/2,cy=st.clientHeight/2){userView=true;const n=Math.min(6,Math.max(.12,z*k));cy-=30;px=cx-(cx-px)*n/z;py=cy-(cy-py)*n/z;z=n;view()}
// whole pyramid in the panel: shrink to its height, centre it
let userView=false;
function fit(){userView=false;const h=st.clientHeight-34,H=$('#pyr').offsetHeight,w=st.clientWidth;z=H>h&&H>0?Math.max(.12,h/H):1;px=(w-w*z)/2;py=0;view()}
st.addEventListener('wheel',e=>{e.preventDefault();const r=st.getBoundingClientRect();zoom(Math.exp(-Math.max(-120,Math.min(120,e.deltaY*(e.deltaMode?30:1)))*.0018),e.clientX-r.x,e.clientY-r.y)},{passive:false});
st.addEventListener('pointerdown',e=>{if(e.button||e.target.closest('#zoom'))return;if(!P.size)moved=false;P.set(e.pointerId,[e.clientX,e.clientY]);last=null});
addEventListener('pointermove',e=>{
  const o=P.get(e.pointerId);if(!o)return;
  if(P.size===1){const dx=e.clientX-o[0],dy=e.clientY-o[1];if(!moved&&Math.hypot(dx,dy)<6)return;moved=true;userView=true;st.classList.add('drag');px+=dx;py+=dy;P.set(e.pointerId,[e.clientX,e.clientY]);view();return}
  P.set(e.pointerId,[e.clientX,e.clientY]);moved=true;
  const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),r=st.getBoundingClientRect();if(last)zoom(d/last,(a[0]+b[0])/2-r.x,(a[1]+b[1])/2-r.y);last=d;
});
const drop=e=>{P.delete(e.pointerId);last=null;if(!P.size)st.classList.remove('drag')};
addEventListener('pointerup',drop);addEventListener('pointercancel',drop);
st.addEventListener('dblclick',e=>{if(!e.target.closest('.m,#zoom'))fit()});
$('#zin').onclick=()=>zoom(1.35);$('#zout').onclick=()=>zoom(1/1.35);$('#zfit').onclick=fit;

// ===== funny reactions =====
const T=(...a)=>a.map(t=>({transform:t}));
const FUN={
claude:[T('none','translateX(-30%) rotate(-12deg)','translateX(30%) rotate(12deg)','translateX(-30%) scaleX(-1)','translateY(-45%) rotate(360deg)','scale(1.3,.6)','none'),1700,'★♛',[tt('Я тут главный!'),tt('Танцуют все!'),tt('Корону не трогать!')]],
gemini:[T('none','scale(.2) rotate(180deg)','scale(1.5) rotate(540deg)','scale(.8) rotate(700deg)','rotate(720deg)'),1300,'✦★',[tt('Дзынь!'),tt('Я звезда!')]],
kimi:[T('none','translateX(60%) rotate(200deg)','translateX(-60%) rotate(-250deg)','rotate(-360deg)'),1700,'☾★',[tt('Качусь-качусь!'),tt('Кто выключил солнце?')]],
deepseek:[T('none','scale(1.2,.7)','translateY(-65%) rotate(-180deg)','translateY(-40%) rotate(-330deg)','scale(1.3,.6) rotate(-360deg)','rotate(-360deg)'),1400,'●•',[tt('Плюх!'),tt('Ныряю глубоко!')]],
glm:[T('none','skewX(25deg)','skewX(-25deg) translateY(-10%)','rotate(90deg)','rotate(180deg)','rotate(270deg)','rotate(360deg)'),1300,'Z01',[tt('Бип-буп!'),tt('Я робот, честно!')]],
capy:[T('none','translateY(-20%)','rotate(95deg) translate(15%,0)','rotate(88deg) translate(15%,0)','rotate(92deg) translate(15%,0)','rotate(90deg) translate(15%,0)','none'),2200,'zZ',[tt('Хррр...'),tt('Я на минуточку'),tt('Полежу и доделаю')]],
minimax:[T('none','scale(1,1.7)','scale(1.6,.5)','scale(.6,1.6)','scale(1.5,.6)','scale(.8,1.3)','none'),1300,'♪♫',[tt('Ля-ля-ля!'),tt('Тыц-тыц!')]],
gptoss:[T('none','rotate(900deg) scale(1.2)','rotate(1080deg) translateX(15%)','rotate(1065deg) translateX(-12%)','rotate(1080deg)'),1900,'@?',[tt('Голова кружится!'),tt('Кручу-верчу!')]],
nvidia:[T('none','scale(1.7)','scale(1.65) rotate(6deg)','scale(1.7) rotate(-6deg)','scale(1.65) rotate(6deg)','scale(.7)','none'),1400,'◉◎',[tt('Я всё вижу!'),tt('Кто нажал?!')]],
omni:[T('none','rotate(28deg)','rotate(-28deg)','rotate(28deg)','rotate(-28deg)','rotate(28deg)','none'),1200,'♪♫',[tt('Громче бас!'),tt('А? Не слышу!')]],
inkling:[T('none','scale(1.5,.4)','translateY(-70%) scale(.6,1.5)','translateY(-60%) rotate(360deg)','scale(1.4,.5) rotate(360deg)','rotate(360deg)'),1300,'●',[tt('Клякса!'),tt('Ой, капнул!')]],
gemma:[T('none','scaleX(-1)','scaleX(1) translateY(-30%)','scaleX(-1) translateY(-30%)','scaleX(1)','rotate(20deg)','none'),1300,'◆✦',[tt('Я бриллиант!'),tt('Не урони!')]],
llama:[T('none','translateY(-30%) rotate(-12deg)','none','translateY(-30%) rotate(12deg)','translateX(-20%)','none'),1300,'•',[tt('Тьфу!'),tt('Плюну!')]],
mistral:[T('none','scale(1.4,.6)','translate(40%,-50%) rotate(30deg)','translate(-40%,-20%) scaleX(-1)','none'),1300,'♥',[tt('Мяу!'),tt('Мурр!')]],
any:[T('none','translateY(-45%) rotate(180deg)','rotate(360deg) scale(1.3,.7)','translateX(15%) rotate(370deg)','rotate(360deg)'),1300,'★!',[tt('Опа!'),tt('Щекотно!'),tt('Эй, работаю!')]]};
const kind=a=>a.startsWith('qwen')?'capy':a==='nemotron'?'nvidia':a==='nemoomni'?'omni':FUN[a]?a:'any';
const calm=matchMedia('(prefers-reduced-motion:reduce)');
function joke(b,m){
  const[k,ms,bits,say]=FUN[kind(artOf(m))],pic=b.querySelector('svg');
  b.querySelectorAll('.say,.bit').forEach(x=>x.remove());pic.getAnimations().forEach(a=>a.cancel());
  const add=(c,t)=>{const e=document.createElement('span');e.className=c;e.textContent=t;b.append(e);return e};
  const s=add('say',say[Math.random()*say.length|0]);setTimeout(()=>s.remove(),Math.max(ms,1600));
  if(calm.matches)return;
  b.style.zIndex=3;b.parentNode.style.zIndex=3;
  const a=pic.animate(k,{duration:ms,easing:'ease-in-out'});a.onfinish=()=>{b.style.zIndex=b.parentNode.style.zIndex=''};
  for(let i=0;i<12;i++){const e=add('bit',bits[i%bits.length]),g=i/12*6.283,d=40+Math.random()*40;e.style.color=['#f5c542','#3df0a0','#6cc4ff','#ff7aa8'][i%4];
    e.animate([{transform:'translate(-50%,0) scale(.3)',opacity:1},{transform:`translate(${Math.cos(g)*d}px,${Math.sin(g)*d}px) scale(1.2) rotate(${i*60}deg)`,opacity:0}],{duration:900+i*40,easing:'ease-out'}).onfinish=()=>e.remove()}
}
const OUCH=[tt('Ай! Бегу!'),tt('Уже делаю!'),tt('Работаю-работаю!'),tt('Ой! Быстрее!'),tt('Не бейте, сделаю!'),tt('Есть, шеф!')];
const BOSS=[tt('Быстрее!'),tt('Работать!'),tt('Живее!'),tt('Ну-ка!')];
// whip sound: a whoosh, then a sharp crack (synthesised, no files)
let actx=null;
function whipSound(){
  try{
    actx=actx||new (window.AudioContext||window.webkitAudioContext)(); if(actx.state==='suspended')actx.resume();
    const t0=actx.currentTime, sr=actx.sampleRate;
    const noise=sec=>{const b=actx.createBuffer(1,Math.max(1,sr*sec|0),sr),d=b.getChannelData(0);for(let k=0;k<d.length;k++)d[k]=Math.random()*2-1;const n=actx.createBufferSource();n.buffer=b;return n};
    // whoosh of the swing
    const w=noise(.34),wf=actx.createBiquadFilter(),wg=actx.createGain();wf.type='bandpass';wf.Q.value=1.2;
    wf.frequency.setValueAtTime(400,t0);wf.frequency.exponentialRampToValueAtTime(3200,t0+.3);
    wg.gain.setValueAtTime(0,t0);wg.gain.linearRampToValueAtTime(.22,t0+.2);wg.gain.exponentialRampToValueAtTime(.001,t0+.34);
    w.connect(wf).connect(wg).connect(actx.destination);w.start(t0);
    // the crack: very short bright noise + a low thump
    const tc=t0+.3,c=noise(.09),cf=actx.createBiquadFilter(),cg=actx.createGain();cf.type='highpass';cf.frequency.value=1800;
    cg.gain.setValueAtTime(.9,tc);cg.gain.exponentialRampToValueAtTime(.001,tc+.08);
    c.connect(cf).connect(cg).connect(actx.destination);c.start(tc);
    const o=actx.createOscillator(),og=actx.createGain();o.type='triangle';o.frequency.setValueAtTime(220,tc);o.frequency.exponentialRampToValueAtTime(60,tc+.12);
    og.gain.setValueAtTime(.35,tc);og.gain.exponentialRampToValueAtTime(.001,tc+.13);o.connect(og).connect(actx.destination);o.start(tc);o.stop(tc+.15);
  }catch{}
}
// the whip: from Claude's HAND, a swing back over the head, then a lash forward to the helper
function whip(id){
  const boss=M.find(m=>m.main), a=boss&&node(boss.id), b=node(id); if(!a||!b||a===b)return;
  const bx=$('#pyr').getBoundingClientRect(), ra=a.querySelector('svg').getBoundingClientRect(), rb=b.querySelector('svg').getBoundingClientRect();
  const P=(r,fx,fy)=>[(r.x+r.width*fx-bx.x)/z,(r.y+r.height*fy-bx.y)/z];
  const tx=(rb.x+rb.width/2-bx.x)/z, dir=tx>=(ra.x+ra.width/2-bx.x)/z?1:-1;
  const H=P(ra,dir>0?.92:.08,.55);                       // the hand on the side of the target (Claude's arms are at y≈55 of 100)
  const T=P(rb,.5,.42);                                   // where it hits
  const back=[H[0]-dir*ra.width/z*.9,H[1]-ra.height/z*1.1]; // the tip behind and above the head (wind-up)
  const ns='http://www.w3.org/2000/svg', sv=document.createElementNS(ns,'svg'); sv.setAttribute('class','whip');
  const p=document.createElementNS(ns,'path'), hd=document.createElementNS(ns,'line'); hd.setAttribute('class','handle');
  sv.append(p,hd); $('#pyr').appendChild(sv);
  const say=(btn,t,ms)=>{btn.querySelectorAll('.say').forEach(x=>x.remove());const e=document.createElement('span');e.className='say';e.textContent=t;btn.append(e);setTimeout(()=>e.remove(),ms)};
  say(a,BOSS[Math.random()*BOSS.length|0],1500);
  whipSound();
  if(calm.matches){say(b,OUCH[Math.random()*OUCH.length|0],1800);setTimeout(()=>sv.remove(),400);return}
  // Claude's body leans back, then forward with the swing
  a.querySelector('svg').animate([{transform:'none'},{transform:`rotate(${-dir*14}deg) translateY(-4%)`,offset:.4},{transform:`rotate(${dir*16}deg)`,offset:.62},{transform:'none'}],{duration:650,easing:'ease-out'});
  const lerp=(u,v,k)=>[u[0]+(v[0]-u[0])*k,u[1]+(v[1]-u[1])*k], ease=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
  const dur=560, t0=performance.now(); let cracked=false;
  const step=now=>{
    const k=Math.min(1,(now-t0)/dur);
    let tip, sway;
    if(k<.42){const q=ease(k/.42);tip=lerp(lerp(H,[H[0]+dir*8,H[1]+10],1-q),back,q);sway=-1}          // wind-up behind the head
    else if(k<.62){const q=ease((k-.42)/.2);tip=lerp(back,T,q);sway=1-q*2}                             // the lash
    else{const q=(k-.62)/.38;tip=[T[0]+Math.sin(q*18)*4*(1-q),T[1]+Math.cos(q*14)*3*(1-q)];sway=-.2*(1-q)} // the tip trembles on the hit
    const mid=lerp(H,tip,.5), len=Math.hypot(tip[0]-H[0],tip[1]-H[1])||1, nx=-(tip[1]-H[1])/len, ny=(tip[0]-H[0])/len;
    const c1=[mid[0]+nx*len*.32*sway*dir,mid[1]+ny*len*.32*sway*dir-len*.12];
    p.setAttribute('d',`M${H[0]} ${H[1]}Q${c1[0]} ${c1[1]} ${tip[0]} ${tip[1]}`);
    const hx=H[0]-dir*6, hy=H[1]+9; hd.setAttribute('x1',hx);hd.setAttribute('y1',hy);hd.setAttribute('x2',H[0]);hd.setAttribute('y2',H[1]);
    if(!cracked&&k>=.62){cracked=true;
      const boom=document.createElement('span');boom.className='crack';boom.textContent=tt('ЩЁЛК!');b.append(boom);setTimeout(()=>boom.remove(),700);
      b.querySelector('svg').animate([{transform:'none'},{transform:'translateY(-30%) rotate(-10deg)'},{transform:'translateX(-8%) rotate(8deg)'},{transform:'translateX(8%)'},{transform:'none'}],{duration:600,easing:'ease-out'});
      say(b,OUCH[Math.random()*OUCH.length|0],1900);}
    if(k<1)requestAnimationFrame(step); else sv.animate([{opacity:1},{opacity:0}],{duration:300,fill:'forwards'}).onfinish=()=>sv.remove();
  };
  requestAnimationFrame(step);
}
// double click on a helper: Claude whips it
$("#pyr").addEventListener("dblclick",e=>{const b=e.target.closest(".m");if(!b)return;e.stopPropagation();const m=by(b.dataset.id);if(m&&!m.main)whip(m.id)});
new ResizeObserver(()=>{links();if(!userView)fit();else view()}).observe($('#pyr'));
new ResizeObserver(()=>{if(!userView)fit()}).observe(st);

const API={
  setModels(list){M=list.map((m,i)=>({from:'',power:0,...m,i,id:String(m.id),name:String(m.name||m.id),local:!!m.local,main:!!m.main})).sort((a,b)=>b.main-a.main||b.power-a.power||a.i-b.i);
    base=M.map(m=>m.id);if(!by(sel))sel=base[0];work=work.filter(by);restore();build();if(!userView)fit();setTimeout(()=>console.info("pyramid models="+M.length+" figures="+box.querySelectorAll(".m").length+" rows="+rows.join(",")+" stage="+st.clientWidth+"x"+st.clientHeight+" pyr="+$("#pyr").offsetHeight+" z="+z.toFixed(2)),1500)},
  setWorking(ids){const was=work;work=[].concat(ids??[]).filter(by);paint();for(const id of work)if(!was.includes(id))whip(id)},
  setFilter(f){filter=f;paint()},
  get ids(){return[...base]}
};
window.GSSIPyramid=API;

// ===== link to the program, cloudState, teamRun) =====
// strength: rough order, strong on top (user can move a figure with ▲▼, kept in this window)
const POWER=[['@',1000],[/gemini_pro/,97],[/kimi/,95],[/nemotron-3-ultra/,93],[/antigravity/i,91],[/step-5/,90],[/glm/,89],[/minimax/,88],[/gpt-oss/,86],[/gemini/,85],[/nemotron-3\.5-super/,84],[/qwen4/,82],[/inkling-2-small/,78],[/nemotron-3-nano-omni/,74],[/lightning/,72],[/laguna/,70],[/inkling-2-mini/,68],[/groq:qwen/,66],[/bolt/,55],[/riva/,52],[/cloudflare/,48],[/hunyuan3d/,47],[/acestep/,47],[/triposr/i,46],[/comfyui/,46],[/concat/,45],[/local:whisper/,44],[/qwen3\.5:9b|qwen2\.5:7b/,40],[/coder/,38],[/qwen3\.5:4b/,30],[/gemma/,28]];
const powerOf=id=>{for(const[k,v]of POWER)if(k===id||(k instanceof RegExp&&k.test(id)))return v;return 20};
const fromOf=r=>{const id=r.model;
  if(id==='@')return tt('Anthropic · главный ассистент');
  if(/^nvidia:/.test(id))return tt('через NVIDIA');
  if(/^groq:/.test(id))return tt('через Groq');
  if(/^openrouter:/.test(id))return tt('через OpenRouter (бесплатно)');
  if(/^gemini/.test(id))return'Google';
  if(/^cloudflare/.test(id))return tt('Cloudflare · картинки');
  if(/triposr/i.test(id))return tt('на этом компьютере · картинка → 3D с цветом');
  if(/hunyuan3d/.test(id))return tt('на этом компьютере · картинка → 3D-форма');
  if(/acestep/.test(id))return tt('на этом компьютере · музыка и песни');
  if(/local:whisper/.test(id))return tt('на этом компьютере · речь → текст (запасной)');
  if(/concat/.test(id))return tt('на этом компьютере · видеомонтаж');
  if(/antigravity/i.test(id))return tt('Google · код в проекте');
  return tt('на этом компьютере')};
let sig='', fsig='', wsig='';
function sync(){
  try{
    const list=[{model:'@',name:'Ассистент',cloud:true}].concat(window.siTeam?window.siTeam.roster():[]);
    const s=list.map(r=>r.model).join('|');
    if(s!==sig){sig=s;API.setModels(list.map(r=>({id:r.model,name:r.model==='@'?'Claude':String(r.name||r.model).replace(/^[^\wА-яЁё]+\s*/u,'').replace(/^(NVIDIA|Groq|OpenRouter) · /,'').replace(/^Nemotron /,'Nemo ').replace(/^Inkling /,'Ink ').replace(/^qwen2\.5-coder:7b$/,'Qwen Coder').replace(/^qwen3\.5:(\d+b)$/,'Qwen 3.5 $1').replace(/^gemma4:e4b$/,'Gemma 4'),from:fromOf(r),local:!r.cloud,main:r.model==='@',power:powerOf(r.model)})))}
    const m=window.siTeam?window.siTeam.mode():'online',f=m==='offline'?'off':m==='online'?'on':'all';
    if(f!==fsig){fsig=f;API.setFilter(f)}
    const w=window.siTeam?window.siTeam.active():'';
    if(w!==wsig){wsig=w;API.setWorking(w?[w]:null)}
  }catch(e){if(!sync.err){sync.err=1;console.info("pyramid sync error "+e.message)}}
}
setInterval(sync,700); sync();
})();
