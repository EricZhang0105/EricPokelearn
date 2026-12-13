/* v114 · 全屏随手写转文字（ScribbleText）—— 笔落哪里，字就在那里变成系统字体
 *
 * 用户要的是「像 iPad 文档里随手写」：直接在屏幕上写，写完笔迹在原位置变成
 * 系统字体文字/符号/图标，而不是另开一个输入框。
 *
 * 技术前提（不可绕过）： iPadOS 的「随手写 Scribble」是系统级能力，只作用于
 * 【真实可编辑文本容器】，永远不会去识别 <canvas> 上的笔迹。原生 App 能做到
 * 「就地转换」，是因为整页文档本身就是文本容器。
 *
 * 因此做法：把整个答题视口做成一张【看不见的可编辑纸】：
 *  - 视觉上零新增框：背景透明、无边框、无占位符，看起来就是屏幕本身；
 *  - 纸按行预先铺好空行（.sp-line），笔落在第几行，就把插入符放到第几行；
 *  - 落笔的横向位置写入该行的 padding-left，手写转出的文字就出现在落笔的 x 处，
 *    不再是从左上角冒出来；
 *  - 笔一旦落下，target 就是这张纸，iPadOS 随手写接管，就地转成系统字体
 *    （SF Pro / 苹方），字号 = 基准 20px + 2 号 = 28px；
 *  - 手指点按要能透传到底层按钮（命中测试临时 pointer-events:none + 合成 click），
 *    单指滑动透传滚动；
 *  - 与 pencil-ink 共存：落在纸上（含行）的事件一律放行，不 preventDefault；
 *  - 文字按「科目|课程|题干」指纹存 localStorage，换题隔离、翻页保留。
 *
 * 对外 API：ScribbleText.init()、ScribbleText.sync(fp)。
 */
(function(){
'use strict';
if(window.ScribbleText) return;

var KEY='pokelearn_scribble_v1_';
var ZW='\u200b';
var section=null, paper=null, mini=null, toggleBtn=null;
var fp='', open=false;
var pendingTap=null, lastTouchY=null;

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
  return 41;                       /* 28px × 1.45 ≈ 40.6 */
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
  el.textContent=ZW;            /* 零宽字符：保证空行也有文本节点，插入符可落位 */
  return el;
}

/* 按视口高度铺满足够的行，让笔落在任何高度都能就近落位 */
function ensureLines(){
  if(!paper || !paper.appendChild) return;
  var lh=lineHeightPx();
  var h=paper.clientHeight || ((window.innerHeight||800) - 160);
  var need=Math.max(8, Math.ceil(h/lh)+1);
  for(var i=lineCount(); i<need; i++) paper.appendChild(makeLine());
}

/* ---------- 落笔定位：把插入符放到笔尖所在行 + 横向偏移 ---------- */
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

/* 只在空行上按笔尖 x 设定左内缩，避免把已写好的行整体推走 */
function placeCaret(x,y){
  if(!paper) return false;
  var line=nearestLine(y);
  if(!line) return false;
  if(!textOf(line)){
    var off=0;
    try{
      var pr=paper.getBoundingClientRect(), lr=line.getBoundingClientRect();
      if(pr && lr && typeof x==='number') off=Math.round(x-lr.left);
    }catch(e){}
    off=Math.max(0, Math.min(off, 600));
    try{ line.style.paddingLeft=off+'px'; }catch(e2){}
  }
  try{
    var rng=document.createRange();
    rng.selectNodeContents(line);
    rng.collapse(false);
    var sel=window.getSelection && window.getSelection();
    if(sel){ sel.removeAllRanges(); sel.addRange(rng); }
  }catch(e3){ return false; }
  try{ paper.focus({preventScroll:true}); }catch(e4){ try{ paper.focus(); }catch(e5){} }
  return true;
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
    var el=lineEl(i);
    var rec=null;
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

/* 打开转文字时解除整屏 touch-action:none，让 iPadOS 随手写拿到原生笔势 */
function syncScope(){
  try{
    if(document.documentElement) document.documentElement.classList.toggle('scribble-open',open);
    if(document.body) document.body.classList.toggle('scribble-open',open);
  }catch(e){}
}

function markToggle(){
  if(!toggleBtn) return;
  toggleBtn.classList.toggle('on',open);
  toggleBtn.textContent=open?'🅰 转文字：开':'🅰 转文字';
}

function setOpen(v){
  open=!!v;
  if(!paper) return;
  syncScope();
  paper.classList.toggle('hidden',!open);
  if(mini) mini.classList.toggle('hidden',!open);
  markToggle();
  if(open){
    load();
    try{ paper.focus({preventScroll:true}); }catch(e){ try{ paper.focus(); }catch(e2){} }
  }else{
    save();
    pendingTap=null; lastTouchY=null;
    try{ paper.blur(); }catch(e){}
  }
}

/* ---------- 触摸/鼠标透传：底层按钮照常可点，笔事件保留给 Scribble ---------- */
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
  /* 笔：就地放插入符，交给 iPadOS 随手写；不做点击透传 */
  if(e.pointerType==='pen'){
    pendingTap=null;
    if(typeof e.clientX==='number') placeCaret(e.clientX,e.clientY);
    else { try{ paper.focus({preventScroll:true}); }catch(err){} }
    return;
  }
  lastTouchY=(e.pointerType==='touch' && typeof e.clientY==='number')?e.clientY:null;
  pendingTap={
    id:e.pointerId,
    target:hitUnder(e.clientX,e.clientY),
    x:e.clientX, y:e.clientY
  };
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
     (Math.abs(e.clientX-p.x)>14 || Math.abs(e.clientY-p.y)>14)) return; // 滑动，不当点击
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

/* ---------- DOM ---------- */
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
  paper.setAttribute('aria-label','全屏随手写转文字');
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
    '<span>✍️ 直接在屏幕上写，自动变系统字体</span>'+
    '<button type="button" class="scribble-clear" title="清空文字">🗑️</button>'+
    '<button type="button" class="scribble-close" title="完成">×</button>';
  section.appendChild(mini);
  var clear=mini.querySelector?mini.querySelector('.scribble-clear'):null;
  var close=mini.querySelector?mini.querySelector('.scribble-close'):null;
  if(clear) clear.onclick=function(){ clearAll(); save(); };
  if(close) close.onclick=function(){ setOpen(false); };
}

function clearAll(){
  var n=lineCount();
  for(var i=0;i<n;i++){
    var el=lineEl(i);
    try{ el.style.paddingLeft=''; el.textContent=ZW; }catch(e){}
  }
  try{ paper.focus({preventScroll:true}); }catch(e){}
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
  try{ window.addEventListener('resize',function(){ if(open) ensureLines(); }); }catch(e){}
  /* pencil-ink 可能后于本模块初始化：延迟再挂一次开关，确保并进工具栏 */
  setTimeout(function(){
    if(toggleBtn && toggleBtn.className.indexOf('standalone')>=0){
      if(toggleBtn.parentNode) toggleBtn.parentNode.removeChild(toggleBtn);
      toggleBtn=null; buildToggle();
    }
  },0);
}

/* 由 pencil-ink.sync() 传入当前题目指纹：换题先落盘旧题，再载入新题文字 */
function sync(nextFp){
  nextFp=nextFp||'empty';
  if(nextFp===fp) return;
  save();
  fp=nextFp;
  load();
}

window.ScribbleText={ init:init, sync:sync, placeCaret:placeCaret, paper:function(){ return paper; } };
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init);
else init();
})();
