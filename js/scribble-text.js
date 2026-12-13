/* v116 · 手写转文字（ScribbleText）—— 随手写转成系统字体，长在笔尖原位
 *
 * 用户诉求（2026-12-13 第三轮）：
 *  1. 手写内容在哪个位置，转出来的文字/符号就在哪个位置（例：在 7 下面画斜杠，
 *     符号就出现在 7 下面，不能跑到第二行开头）；
 *  2. 字号再加大 5 号（基准 20px + 7 号 = 48px）；
 *  3. 「往后退 / 往前」撤销重做放到符号栏上，别藏在手写开关那边。
 *
 * 实现要点（v116 从「按行网格」改为「任意位置文字块」）：
 *  - 整屏仍是一张看不见的可编辑纸：Scribble 只认真实文本容器，画布笔迹它永不识别；
 *  - 笔一落下，就在笔尖处新建绝对定位文字块 .sp-blob，插入符放进去 →
 *    iPadOS 随手写转出的文字就长在笔尖原位，2D 任意位置，不再受行限制；
 *  - 形状识别（‖ // × + − = ○）命中时按笔迹包围盒落位，同样精确；
 *  - 撤销/重做：整份文字块快照栈（打字 350ms 合并一步），按钮放符号栏；
 *  - 文字按「科目|课程|题干」指纹存 localStorage：每题独立、换题隔离。
 *
 * 对外 API：init、sync、setOpen、setShapeMode、insertSymbol、placeCaret、
 *           onStrokeDone、classify、undo、redo、serialize、paper。
 */
(function(){
'use strict';
if(window.ScribbleText) return;

var KEY='pokelearn_scribble_v1_';
var ZW='\u200b';
var FONT=48;                    /* 与 CSS --scribble-font-size 一致 */
var LINE=Math.round(FONT*1.45);
var TOP_OFF=Math.round(FONT*0.62);   /* 笔尖 y → 文字块 top 的偏移，让字压在笔迹上 */

var section=null, paper=null, mini=null, toggleBtn=null, shapeBtn=null, undoBtn=null, redoBtn=null;
var fp='', open=true;
var shapeMode=false;
var pendingTap=null, lastTouchY=null;
var syBuf=[], syBase=-1, syTimer=null;
var hist=[], hi=-1, hTimer=null;

function hash(s){
  var h=5381,i;
  for(i=0;i<s.length;i++) h=((h<<5)+h)^s.charCodeAt(i);
  return (h>>>0).toString(36);
}
function keyFor(f){ return KEY+hash(f); }
function textOf(el){
  if(!el) return '';
  return String(el.textContent||'').split(ZW).join('').replace(/\s+$/,'');
}
function blobs(){
  var out=[], kids=(paper&&paper.children)||[];
  for(var i=0;i<kids.length;i++){
    if(kids[i].classList && kids[i].classList.contains('sp-blob')) out.push(kids[i]);
  }
  return out;
}
function lastBlob(){
  var list=blobs();
  return list.length?list[list.length-1]:null;
}

/* ---------- 任意位置文字块 ---------- */
function pruneEmpty(){
  var list=blobs();
  for(var i=0;i<list.length;i++){
    if(!textOf(list[i]) && list[i].parentNode){
      try{ list[i].parentNode.removeChild(list[i]); }catch(e){}
    }
  }
}
function newBlob(x,y){
  var b=document.createElement('div');
  b.className='sp-blob';
  b.setAttribute('spellcheck','false');
  b.textContent=ZW;
  try{
    b.style.left=Math.max(0,Math.round((typeof x==='number'?x:40)-4))+'px';
    b.style.top=Math.max(0,Math.round((typeof y==='number'?y:140)-TOP_OFF))+'px';
  }catch(e){}
  paper.appendChild(b);
  return b;
}
function caretInto(b){
  try{
    var rng=document.createRange();
    rng.selectNodeContents(b);
    rng.collapse(false);
    var sel=window.getSelection && window.getSelection();
    if(sel){ sel.removeAllRanges(); sel.addRange(rng); }
  }catch(e){ return false; }
  try{ paper.focus({preventScroll:true}); }catch(e2){ try{ paper.focus(); }catch(e3){} }
  return true;
}
/* 笔尖处新建文字块 → 随手写转出的内容就落在笔尖原位 */
function placeCaret(x,y){
  if(!paper) return false;
  pruneEmpty();
  var b=newBlob(x,y);
  if(!caretInto(b)) return false;
  try{ b.scrollIntoView({block:'nearest'}); }catch(e){}
  return true;
}

/* ---------- 存档 ---------- */
function serialize(){
  var list=blobs(), out=[];
  for(var i=0;i<list.length;i++){
    var t=textOf(list[i]);
    if(!t) continue;
    out.push({ x:Math.round(parseFloat(list[i].style.left)||0),
               y:Math.round(parseFloat(list[i].style.top)||0),
               t:t });
  }
  return JSON.stringify(out);
}
function clearPaper(){
  var list=blobs();
  for(var i=0;i<list.length;i++){
    try{ list[i].parentNode.removeChild(list[i]); }catch(e){}
  }
}
function applyDoc(json){
  if(!paper) return;
  var data=[];
  try{ data=JSON.parse(json||'[]')||[]; }catch(e){ data=[]; }
  clearPaper();
  var i, fallbackY=140;
  for(i=0;i<data.length;i++){
    var o=data[i]||{};
    if(o.t===undefined) continue;                 /* 兼容 v115 的 {i,t,p} */
    var hasXY=(o.x!==undefined || o.y!==undefined);
    var x=hasXY?(Number(o.x)||0):40;
    var y=hasXY?(Number(o.y)||0):fallbackY;
    if(!hasXY) fallbackY+=LINE;
    var b=newBlob(x+4, y+TOP_OFF);
    b.textContent=ZW+String(o.t);
  }
}
function save(){
  if(!paper) return;
  try{ localStorage.setItem(keyFor(fp), serialize()); }catch(e){}
}
function load(){
  if(!paper) return;
  var raw='';
  try{ raw=localStorage.getItem(keyFor(fp))||''; }catch(e){}
  if(raw && raw.charAt(0)!=='[' && raw.charAt(0)!=='{'){        /* v113 纯文本 */
    raw=JSON.stringify(String(raw).split('\n').filter(Boolean).map(function(t,k){
      return { x:40, y:140+k*LINE, t:t };
    }));
  }
  applyDoc(raw);
  hist=[serialize()]; hi=0; markUndo();
}

/* ---------- 撤销 / 重做（整份文字块快照） ---------- */
function commitNow(){
  var st=serialize();
  if(hi>=0 && hist[hi]===st){ markUndo(); return; }
  hist=hist.slice(0,hi+1);
  hist.push(st);
  hi=hist.length-1;
  markUndo();
}
function commit(){
  save();
  if(hTimer) clearTimeout(hTimer);
  hTimer=setTimeout(function(){ hTimer=null; commitNow(); },350);
}
function flushCommit(){
  if(hTimer){ clearTimeout(hTimer); hTimer=null; }
  commitNow();
}
function undo(){
  flushCommit();
  if(hi>0){ hi--; applyDoc(hist[hi]); save(); }
  markUndo();
}
function redo(){
  flushCommit();
  if(hi<hist.length-1){ hi++; applyDoc(hist[hi]); save(); }
  markUndo();
}
function markUndo(){
  if(undoBtn) undoBtn.disabled=(hi<=0);
  if(redoBtn) redoBtn.disabled=(hi>=hist.length-1);
}

/* ---------- 插入符号（形状识别 / 符号面板） ---------- */
function insertSymbol(sym, box){
  if(!paper || !sym) return false;
  if(box && typeof box.left==='number'){
    pruneEmpty();
    var b=newBlob(box.left, (typeof box.top==='number'?box.top:0)+TOP_OFF);
    b.textContent=ZW+sym;
    try{ caretInto(b); }catch(e){}
  }else{
    var last=lastBlob();
    if(last){ last.textContent=ZW+textOf(last)+sym; }
    else{ newBlob(40,140).textContent=ZW+sym; }
  }
  save(); commit();
  return true;
}

/* ---------- 形状识别：纯几何判定 ---------- */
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
  return { w:w,h:h,dx:dx,dy:dy,chord:chord,dev:dev,span:span,
           minx:minx,miny:miny,
           straight: chord>4 && (len?chord/len:0)>0.72 && dev/span<0.30,
           closed: chord<Math.max(10,0.4*span) && len>2.2*span };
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
function groupBox(list){
  var minx=1e9, miny=1e9;
  for(var i=0;i<(list||[]).length;i++){
    var g=geom(list[i]);
    if(!g) continue;
    if(g.minx<minx) minx=g.minx;
    if(g.miny<miny) miny=g.miny;
  }
  if(minx===1e9) return null;
  return { left:minx, top:miny };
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
    insertSymbol(sym, groupBox(syBuf));   /* 按笔迹包围盒落位：写在 7 下面就在 7 下面 */
    if(window.PencilInk && PencilInk.dropSince){
      try{ PencilInk.dropSince(syBase); }catch(e){}   /* 命中：抹掉这组手绘图 */
    }
  }
  syBuf=[]; syBase=-1;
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

/* ---------- 开关状态：默认打开；只在答题页生效 ---------- */
function lessonVisible(){
  return !!(section && !section.classList.contains('hidden'));
}
function isOn(){ return open && lessonVisible(); }
function syncScope(on){
  try{
    if(document.documentElement) document.documentElement.classList.toggle('scribble-open',on);
    if(document.body) document.body.classList.toggle('scribble-open',on);
  }catch(e){}
  try{ if(paper) paper.style.pointerEvents=(on && shapeMode)?'none':''; }catch(e){}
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
  markUndo();
}
function refresh(){
  var on=isOn();
  if(paper) paper.classList.toggle('hidden',!on);
  if(mini) mini.classList.toggle('hidden',!on);
  syncScope(on);
  markToggle();
}
function setOpen(v){
  open=!!v;
  refresh();
  if(isOn()) load();
  else{ save(); pendingTap=null; lastTouchY=null; try{ paper.blur(); }catch(e){} }
}
function setShapeMode(v){
  shapeMode=!!v;
  syBuf=[]; syBase=-1;
  if(syTimer){ clearTimeout(syTimer); syTimer=null; }
  if(shapeMode){ open=true; refresh(); try{ paper.blur(); }catch(e){} }
  else refresh();
  markToggle();
}

/* ---------- 触摸/鼠标透传 ---------- */
function hitUnder(x,y){
  if(!paper || !document.elementFromPoint) return null;
  var old=paper.style.pointerEvents, el=null;
  try{ paper.style.pointerEvents='none'; el=document.elementFromPoint(x,y); }catch(e){}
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
  if(shapeMode) return;
  if(e.pointerType==='pen'){
    pendingTap=null;
    if(typeof e.clientX==='number') placeCaret(e.clientX,e.clientY);
    else caretInto(newBlob(40,140));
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
function onInput(){
  save();
  var list=blobs();
  for(var i=0;i<list.length;i++){
    if(!textOf(list[i])){                       /* 擦空就丢弃，不留空块 */
      try{ list[i].parentNode.removeChild(list[i]); }catch(e){}
      break;
    }
  }
  commit();
}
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

  paper.addEventListener('input',onInput);
  paper.addEventListener('blur',save);
  paper.addEventListener('pointerdown',onPaperDown,true);
  paper.addEventListener('pointerup',onPaperUp,true);
  paper.addEventListener('pointercancel',onPaperCancel,true);
  paper.addEventListener('touchmove',onTouchMove,false);

  mini=document.createElement('div');
  mini.className='scribble-mini hidden';
  mini.innerHTML=
    '<div class="scribble-row">'+
      '<button type="button" class="scribble-undo" title="往后退一步">↶</button>'+
      '<button type="button" class="scribble-redo" title="往前一步">↷</button>'+
      '<span class="scribble-tip">✍️ 写在哪，字就长在哪</span>'+
      '<button type="button" class="scribble-shape" title="形状识别：写 ‖ × + 这类符号">✒️ 形状</button>'+
      '<button type="button" class="scribble-clear" title="清空文字">🗑️</button>'+
      '<button type="button" class="scribble-close" title="关闭转文字">×</button>'+
    '</div>'+
    '<div class="scribble-syms">'+SYMS.map(function(s){
      return '<button type="button" class="scribble-sym" data-s="'+s+'">'+s+'</button>';
    }).join('')+'</div>';
  section.appendChild(mini);

  var q=function(sel){ return mini.querySelector?mini.querySelector(sel):null; };
  var clear=q('.scribble-clear'), close=q('.scribble-close'), shape=q('.scribble-shape');
  undoBtn=q('.scribble-undo'); redoBtn=q('.scribble-redo');
  if(clear) clear.onclick=function(){ clearPaper(); save(); commitNow(); markUndo(); };
  if(close) close.onclick=function(){ setOpen(false); };
  if(shape){ shapeBtn=shape; shape.onclick=function(){ setShapeMode(!shapeMode); }; }
  if(undoBtn) undoBtn.onclick=function(){ undo(); };
  if(redoBtn) redoBtn.onclick=function(){ redo(); };
  var syms=mini.querySelectorAll?mini.querySelectorAll('.scribble-sym'):[];
  Array.prototype.forEach.call(syms,function(b){
    b.onclick=function(){ insertSymbol(b.getAttribute('data-s')); };
  });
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
  refresh();
  if(window.MutationObserver){
    try{
      new window.MutationObserver(function(){ refresh(); })
        .observe(section,{attributes:true,attributeFilter:['class']});
    }catch(e){}
  }
  setTimeout(function(){
    if(toggleBtn && toggleBtn.className.indexOf('standalone')>=0){
      if(toggleBtn.parentNode) toggleBtn.parentNode.removeChild(toggleBtn);
      toggleBtn=null; buildToggle();
    }
    refresh(); markUndo();
  },0);
}

function sync(nextFp){
  nextFp=nextFp||'empty';
  if(nextFp===fp){ refresh(); return; }
  save();
  fp=nextFp;
  load();
  refresh();
}

window.ScribbleText={
  init:init, sync:sync, setOpen:setOpen, setShapeMode:setShapeMode,
  insertSymbol:insertSymbol, placeCaret:placeCaret, onStrokeDone:onStrokeDone,
  classify:classify, undo:undo, redo:redo, serialize:serialize,
  paper:function(){ return paper; }
};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init);
else init();
})();
