/* v115 · 手写转文字（ScribbleText）—— 转出内容落右侧空白列 + 形状识别
 *
 * 用户诉求（2026-12-13）：
 *  1. 转出来的字放到右边空白处，别压到题目中间；
 *  2. 手写「‖ // × + − = ○」这类形状/标点，系统随手写会认成乱码 → 需要按形状识别；
 *  3. 转文字开关默认打开。
 *
 * 技术边界（不可绕过）：iPadOS「随手写 Scribble」只作用于真实可编辑文本容器，
 * 永远不会识别 canvas 笔迹；它也只做「文字/数字」识别，没有形状/标点模式，
 * 所以「‖」被认成乱码是系统行为，网页无法配置。
 * 因此三重方案：
 *   A. 文字（字母/数字/中文）→ 全屏可编辑纸 + Scribble 就地转系统字体，
 *      转出的内容统一落到【右侧空白列】，不压题目。
 *   B. 形状/标点 → 自带几何识别器：点「✒️ 形状」后笔迹走 canvas，抬笔按几何
 *      特征判定（竖线/斜杠/双斜杠/叉/加/减/等号/圆圈），命中就把符号插入右侧列
 *      并抹掉这组笔迹；未命中则笔迹原样保留（不乱改）。
 *   C. 符号面板：‖ | × ÷ + − = / ○ 一键插入，100% 准确，不依赖识别。
 *
 * 对外 API：ScribbleText.init()、sync(fp)、setOpen(v)、setShapeMode(v)、
 *           insertSymbol(s)、placeCaret(x,y)、onStrokeDone()、classify(list)。
 */
(function(){
'use strict';
if(window.ScribbleText) return;

var KEY='pokelearn_scribble_v1_';
var ZW='\u200b';
var COL_FRAC=0.32, COL_MAX=300, COL_GAP=16;   /* 右侧空白列：占比上限与右边距 */

var section=null, paper=null, mini=null, toggleBtn=null, shapeBtn=null;
var fp='', open=true;                          /* v115：默认打开 */
var shapeMode=false;
var pendingTap=null, lastTouchY=null;
var syBuf=[], syBase=-1, syTimer=null;

function hash(s){
  var h=5381,i;
  for(i=0;i<s.length;i++) h=((h<<5)+h)^s.charCodeAt(i);
  return (h>>>0).toString(36);
}
function keyFor(f){ return KEY+hash(f); }

function lineHeightPx(){
  try{
    var lh=window.getComputedStyle ? window.getComputedStyle(paper).lineHeight : '';
    var n=parseFloat(lh);
    if(n>8) return n;
  }catch(e){}
  return 41;
}
function lineEl(i){
  var kids=paper?paper.children:null;
  return kids && kids[i] ? kids[i] : null;
}
function lineCount(){ return paper&&paper.children ? paper.children.length : 0; }
function textOf(line){
  if(!line) return '';
  return String(line.textContent||'').split(ZW).join('').replace(/\s+$/,'');
}
function padOf(line){
  var n=parseFloat((line&&line.style&&line.style.paddingLeft)||'');
  return n>0?n:0;
}
function makeLine(){
  var el=document.createElement('div');
  el.className='sp-line';
  el.textContent=ZW;                 /* 零宽字符：空行也有文本节点，插入符可落位 */
  return el;
}

/* 右侧空白列的左边界（px）：转出的字都从这里起排，可用宽度即列宽 */
function columnLeft(){
  var w=0;
  try{ w=paper.clientWidth || (window.innerWidth||0); }catch(e){}
  if(!w) return 0;
  var col=Math.min(w*COL_FRAC, COL_MAX);
  return Math.max(0, Math.round(w - col - COL_GAP));
}

function ensureLines(){
  if(!paper || !paper.appendChild) return;
  var lh=lineHeightPx();
  var h=paper.clientHeight || ((window.innerHeight||800) - 160);
  var need=Math.max(8, Math.ceil(h/lh)+1);
  for(var i=lineCount(); i<need; i++) paper.appendChild(makeLine());
}

/* ---------- 文字落点：行跟笔尖，横向固定右侧空白列 ---------- */
function nearestLine(y){
  var n=lineCount(), best=null, bestD=1e9;
  for(var i=0;i<n;i++){
    var el=lineEl(i), r=null;
    try{ r=el.getBoundingClientRect(); }catch(e){ continue; }
    if(!r) continue;
    var d = y<r.top ? (r.top-y) : (y>r.bottom ? (y-r.bottom) : 0);
    if(d<bestD){ bestD=d; best=el; if(d===0) break; }
  }
  return best;
}
function placeCaret(x,y){
  if(!paper) return false;
  var line=nearestLine(y);
  if(!line) return false;
  if(!textOf(line)){
    try{ line.style.paddingLeft=columnLeft()+'px'; }catch(e){}
  }
  try{
    var rng=document.createRange();
    rng.selectNodeContents(line);
    rng.collapse(false);
    var sel=window.getSelection && window.getSelection();
    if(sel){ sel.removeAllRanges(); sel.addRange(rng); }
  }catch(e2){ return false; }
  try{ paper.focus({preventScroll:true}); }catch(e3){ try{ paper.focus(); }catch(e4){} }
  return true;
}

/* 追加位置：已写好的最后一行之后 */
function nextFreeLine(){
  var n=lineCount(), last=-1;
  for(var i=0;i<n;i++) if(textOf(lineEl(i))) last=i;
  return lineEl(Math.min(n-1, last+1));
}
function insertSymbol(sym){
  if(!paper || !sym) return false;
  var line=nextFreeLine();
  if(!line) return false;
  try{
    if(!textOf(line)) line.style.paddingLeft=columnLeft()+'px';
    line.textContent=ZW+textOf(line)+sym;
  }catch(e){ return false; }
  save();
  return true;
}

/* ---------- 形状识别：纯几何判定，不依赖系统识别 ---------- */
function dist2line(p,a,b){
  var dx=b.x-a.x, dy=b.y-a.y;
  var L=Math.sqrt(dx*dx+dy*dy)||1;
  return Math.abs(dy*(p.x-a.x)-dx*(p.y-a.y))/L;
}
function geom(s){
  var p=(s&&s.pts)||[];
  if(p.length<2) return null;
  var i, minx=1e9,maxx=-1e9,miny=1e9,maxy=-1e9,len=0;
  for(i=0;i<p.length;i++){
    if(p[i].x<minx) minx=p[i].x;
    if(p[i].x>maxx) maxx=p[i].x;
    if(p[i].y<miny) miny=p[i].y;
    if(p[i].y>maxy) maxy=p[i].y;
    if(i) len+=Math.sqrt(Math.pow(p[i].x-p[i-1].x,2)+Math.pow(p[i].y-p[i-1].y,2));
  }
  var a=p[0], b=p[p.length-1];
  var dx=b.x-a.x, dy=b.y-a.y;
  var chord=Math.sqrt(dx*dx+dy*dy);
  var dev=0;
  for(i=0;i<p.length;i++){ var d=dist2line(p[i],a,b); if(d>dev) dev=d; }
  var w=maxx-minx, h=maxy-miny, span=Math.max(w,h)||1;
  var straight = chord>4 && (len?chord/len:0)>0.72 && dev/span<0.30;
  var closed = chord<Math.max(10,0.4*span) && len>2.2*span;
  return { w:w,h:h,dx:dx,dy:dy,chord:chord,dev:dev,span:span,
           straight:straight, closed:closed };
}
function classify(list){
  var g=[], i, s;
  for(i=0;i<(list||[]).length;i++){ s=geom(list[i]); if(s) g.push(s); }
  if(!g.length) return '';
  if(g.length===1 && g[0].closed) return '○';
  var vert=0, hor=0, slash=0, bslash=0, diag=0;
  for(i=0;i<g.length;i++){
    s=g[i];
    if(s.closed || !s.straight) continue;
    if(s.h>1.7*s.w && Math.abs(s.dy)>=Math.abs(s.dx)) vert++;
    else if(s.w>1.7*s.h) hor++;
    else if(Math.abs(s.dx)>0.35*s.w && Math.abs(s.dy)>0.35*s.h){
      diag++;
      if(s.dx*s.dy>0) bslash++; else slash++;
    }
  }
  if(vert===1 && hor===1) return '+';
  if(vert===1 && diag===0 && hor===0) return '|';
  if(vert===2 && hor===0) return '‖';
  if(vert>=3) return '‖‖';
  if(hor===2 && vert===0) return '=';
  if(hor===1 && vert===0 && diag===0) return '−';
  if(slash===1 && bslash===1) return '×';
  if(diag===2) return slash===2 ? '//' : '\\\\';
  if(diag===1) return slash===1 ? '/' : '\\';
  return '';
}
/* 笔迹分组：600ms 内、大小相近的笔画算同一个符号 */
function strokeNear(a,b){
  var A=geom(a), B=geom(b);
  if(!A||!B) return false;
  return Math.abs(A.w-B.w)<140 && Math.abs(A.h-B.h)<140;
}
function flushShape(){
  syTimer=null;
  var sym='';
  try{ sym=classify(syBuf); }catch(e){ sym=''; }
  if(sym){
    insertSymbol(sym);
    if(window.PencilInk && PencilInk.dropSince){
      try{ PencilInk.dropSince(syBase); }catch(e){}   /* 命中：抹掉这组手画笔迹 */
    }
  }
  syBuf=[]; syBase=-1;                               /* 未命中：笔迹原样保留，不乱改 */
}
function shapeStroke(stroke){
  if(!shapeMode || !stroke) return;
  if(!syBuf.length && window.PencilInk && PencilInk.strokeCount){
    try{ syBase=PencilInk.strokeCount()-1; }catch(e){ syBase=0; }
  }
  if(syBase<0) syBase=0;
  if(syBuf.length && !strokeNear(syBuf[syBuf.length-1],stroke)) flushShape();
  syBuf.push(stroke);
  if(syTimer) clearTimeout(syTimer);
  syTimer=setTimeout(flushShape,600);
}

/* ---------- 存档：逐行文字 + 横向偏移 ---------- */
function snapshot(){
  var out=[], i, n=lineCount();
  for(i=0;i<n;i++){
    var t=textOf(lineEl(i));
    if(t) out.push({i:i,t:t,p:padOf(lineEl(i))});
  }
  return JSON.stringify(out);
}
function restore(json){
  var i, n=lineCount(), data=[];
  try{ data=JSON.parse(json||'[]')||[]; }catch(e){ data=[]; }
  if(!data.length && json){                 /* 兼容 v113 的纯文本存档 */
    String(json).split('\n').forEach(function(line,k){
      if(line) data.push({i:k,t:line,p:0});
    });
  }
  for(i=0;i<n;i++){
    var el=lineEl(i), rec=null;
    for(var k=0;k<data.length;k++) if(Number(data[k].i)===i){ rec=data[k]; break; }
    try{
      el.style.paddingLeft=(rec && rec.p)?(Number(rec.p)+'px'):'';
      el.textContent=ZW+((rec&&rec.t)?rec.t:'');
    }catch(e){}
  }
}
function load(){
  if(!paper) return;
  ensureLines();
  var raw='';
  try{ raw=localStorage.getItem(keyFor(fp))||''; }catch(e){}
  restore(raw);
}
function save(){
  if(!paper) return;
  try{ localStorage.setItem(keyFor(fp), snapshot()); }catch(e){}
}

/* ---------- 开关状态：默认打开；只有答题页才真正生效 ---------- */
function lessonVisible(){
  return !!(section && !section.classList.contains('hidden'));
}
function isOn(){ return open && lessonVisible(); }
function syncScope(on){
  try{
    if(document.documentElement) document.documentElement.classList.toggle('scribble-open',on);
    if(document.body) document.body.classList.toggle('scribble-open',on);
  }catch(e){}
  try{
    if(paper) paper.style.pointerEvents = (on && shapeMode) ? 'none' : '';
  }catch(e){}
}
function markToggle(){
  if(toggleBtn){
    toggleBtn.classList.toggle('on',open);
    toggleBtn.textContent=open?'🅰 转文字：开':'🅰 转文字';
  }
  if(shapeBtn){
    shapeBtn.classList.toggle('on',shapeMode);
    shapeBtn.textContent=shapeMode?'✒️ 形状：开':'✒️ 形状';
  }
}
function applyState(){
  var on=isOn();
  if(paper) paper.classList.toggle('hidden',!on);
  if(mini) mini.classList.toggle('hidden',!on);
  syncScope(on);
  markToggle();
}
function setOpen(v){
  open=!!v;
  applyState();
  if(isOn()) load();
  else{ save(); pendingTap=null; lastTouchY=null; try{ paper.blur(); }catch(e){} }
}
function setShapeMode(v){
  shapeMode=!!v;
  syBuf=[]; syBase=-1;
  if(syTimer){ clearTimeout(syTimer); syTimer=null; }
  if(shapeMode){ open=true; applyState(); try{ paper.blur(); }catch(e){} }
  else applyState();
  markToggle();
}

/* ---------- 触摸/鼠标透传：底层按钮照常可点 ---------- */
function hitUnder(x,y){
  if(!paper || !document.elementFromPoint) return null;
  var old=paper.style.pointerEvents;
  var el=null;
  try{
    paper.style.pointerEvents='none';
    el=document.elementFromPoint(x,y);
  }catch(e){}
  try{ paper.style.pointerEvents=old; }catch(e){}
  if(el===paper || (paper.contains && paper.contains(el))) return null;
  return el;
}
function dispatchClick(el){
  if(!el) return;
  if(typeof el.click==='function'){ el.click(); return; }
  try{
    var ev=document.createEvent('MouseEvents');
    ev.initEvent('click',true,true);
    el.dispatchEvent(ev);
  }catch(e){}
}
function onPaperDown(e){
  if(shapeMode) return;                       /* 形状模式：纸不接笔，交给 canvas */
  if(e.pointerType==='pen'){
    pendingTap=null;
    if(typeof e.clientX==='number') placeCaret(e.clientX,e.clientY);
    else { try{ paper.focus({preventScroll:true}); }catch(err){} }
    return;
  }
  lastTouchY=(e.pointerType==='touch' && typeof e.clientY==='number')?e.clientY:null;
  pendingTap={ id:e.pointerId, target:hitUnder(e.clientX,e.clientY), x:e.clientX, y:e.clientY };
}
function onPaperUp(e){
  if(e.pointerType==='pen') return;
  var p=pendingTap;
  pendingTap=null; lastTouchY=null;
  if(!p || !p.target) return;
  if(e.pointerId!==undefined && p.id!==e.pointerId) return;
  var target=(typeof e.clientX==='number')?hitUnder(e.clientX,e.clientY):p.target;
  if(target!==p.target) return;
  if(typeof e.clientX==='number' &&
     (Math.abs(e.clientX-p.x)>14 || Math.abs(e.clientY-p.y)>14)) return;
  dispatchClick(p.target);
}
function onPaperCancel(){ pendingTap=null; lastTouchY=null; }
function onTouchMove(e){
  if(!e.touches || e.touches.length!==1) return;
  var y=e.touches[0].clientY;
  if(typeof y!=='number') return;
  if(lastTouchY!==null && Math.abs(y-lastTouchY)>0.5){
    if(window.scrollBy) window.scrollBy(0,lastTouchY-y);
    if(e.preventDefault) e.preventDefault();
  }
  lastTouchY=y;
}
/* 形状模式：canvas 收笔后由 pencil-ink 回调，把这一笔交给识别器 */
function onStrokeDone(){
  if(!shapeMode || !window.PencilInk) return;
  var list=[];
  try{
    if(!PencilInk.strokesSince) return;
    var from = syBase>=0 ? syBase : ((PencilInk.strokeCount?PencilInk.strokeCount()-1:0));
    list=PencilInk.strokesSince(from);
  }catch(e){ list=[]; }
  if(list.length) shapeStroke(list[list.length-1]);
}

/* ---------- DOM ---------- */
var SYMS=['‖','|','×','÷','+','−','=','/','\\','○','?','.'];
function buildPaper(){
  section=document.getElementById('screen-lesson');
  if(!section || section.getAttribute('data-scribble-ready')==='1') return;
  section.setAttribute('data-scribble-ready','1');

  paper=document.createElement('div');
  paper.className='scribble-surface hidden';
  paper.setAttribute('contenteditable','true');
  paper.setAttribute('spellcheck','false');
  paper.setAttribute('autocorrect','off');
  paper.setAttribute('autocapitalize','off');
  paper.setAttribute('autocomplete','off');
  paper.setAttribute('role','textbox');
  paper.setAttribute('aria-multiline','true');
  paper.setAttribute('aria-label','手写转文字区');
  section.appendChild(paper);

  paper.addEventListener('input',save);
  paper.addEventListener('blur',save);
  paper.addEventListener('pointerdown',onPaperDown,true);
  paper.addEventListener('pointerup',onPaperUp,true);
  paper.addEventListener('pointercancel',onPaperCancel,true);
  paper.addEventListener('touchmove',onTouchMove,false);

  mini=document.createElement('div');
  mini.className='scribble-mini hidden';
  mini.innerHTML=
    '<div class="scribble-row">'+
      '<span class="scribble-tip">✍️ 直接写 → 右侧空白处变系统字体</span>'+
      '<button type="button" class="scribble-shape" title="形状识别：写 ‖ × + 这类符号">✒️ 形状</button>'+
      '<button type="button" class="scribble-clear" title="清空文字">🗑️</button>'+
      '<button type="button" class="scribble-close" title="关闭转文字">×</button>'+
    '</div>'+
    '<div class="scribble-syms">'+SYMS.map(function(s){
      return '<button type="button" class="scribble-sym" data-s="'+s+'">'+s+'</button>';
    }).join('')+'</div>';
  section.appendChild(mini);

  var clear=mini.querySelector?mini.querySelector('.scribble-clear'):null;
  var close=mini.querySelector?mini.querySelector('.scribble-close'):null;
  var shape=mini.querySelector?mini.querySelector('.scribble-shape'):null;
  if(clear) clear.onclick=function(){ clearAll(); save(); };
  if(close) close.onclick=function(){ setOpen(false); };
  if(shape){ shapeBtn=shape; shape.onclick=function(){ setShapeMode(!shapeMode); }; }
  var syms=mini.querySelectorAll?mini.querySelectorAll('.scribble-sym'):[];
  Array.prototype.forEach.call(syms,function(b){
    b.onclick=function(){ insertSymbol(b.getAttribute('data-s')); };
  });
}

function clearAll(){
  var n=lineCount();
  for(var i=0;i<n;i++){
    var el=lineEl(i);
    try{ el.style.paddingLeft=''; el.textContent=ZW; }catch(e){}
  }
}

function buildToggle(){
  var bar=document.querySelector ? document.querySelector('.ink-tools') : null;
  if(!bar){
    var nodes=document.getElementsByTagName ? document.getElementsByTagName('div') : [];
    for(var i=0;i<nodes.length;i++){
      if(nodes[i].className==='ink-tools'){ bar=nodes[i]; break; }
    }
  }
  toggleBtn=document.createElement('button');
  toggleBtn.type='button';
  toggleBtn.className='ink-scribble-toggle';
  toggleBtn.textContent='🅰 转文字';
  toggleBtn.onclick=function(){ setOpen(!open); };
  if(bar) bar.appendChild(toggleBtn);
  else{ toggleBtn.className='ink-scribble-toggle standalone'; section.appendChild(toggleBtn); }
  markToggle();
}

function init(){
  if(!paper) buildPaper();
  if(!paper) return;
  if(!toggleBtn) buildToggle();
  ensureLines();
  applyState();
  try{ window.addEventListener('resize',function(){ if(isOn()) ensureLines(); }); }catch(e){}
  /* 进出答题页（section.hidden 增删）自动开关：默认打开即自动生效 */
  if(window.MutationObserver){
    try{
      new window.MutationObserver(function(){ applyState(); })
        .observe(section,{attributes:true,attributeFilter:['class']});
    }catch(e){}
  }
  setTimeout(function(){
    if(toggleBtn && toggleBtn.className.indexOf('standalone')>=0){
      if(toggleBtn.parentNode) toggleBtn.parentNode.removeChild(toggleBtn);
      toggleBtn=null; buildToggle();
    }
    applyState();
  },0);
}

function sync(nextFp){
  nextFp=nextFp||'empty';
  if(nextFp===fp){ applyState(); return; }
  save();
  fp=nextFp;
  load();
  applyState();
}

window.ScribbleText={
  init:init, sync:sync, setOpen:setOpen, setShapeMode:setShapeMode,
  insertSymbol:insertSymbol, placeCaret:placeCaret, onStrokeDone:onStrokeDone,
  classify:classify, paper:function(){ return paper; }
};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init);
else init();
})();
