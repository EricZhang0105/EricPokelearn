/* v118 · 手写转文字（ScribbleText）—— 笔尖在哪，转出的字就长在哪
 *
 * 用户诉求（2026-12-13 第五轮）：
 *  1. 写 3 被认成 z、写 7 被认成 >，要求提升识别准确度；
 *  2. 定位仍有偏差，要求重新校准；
 *  3. 画斜杠要按倾斜角度识别。
 *
 * 识别准确度（v118）：
 *  - iPadOS 随手写无法配置语言/词表，只能由我们「事后纠错」：答题纸上被动记录
 *    笔迹点（不拦事件，随手写照常工作），input 时用笔迹几何判定，系统给错就改；
 *  - 判定逻辑在 js/glyph-recognizer.js（RDP 分段 → 横/竖/斜结构 → 数字/符号）；
 *  - 单根斜线按角度：≥68° → | ，22°~68° → / 或 \ ，≤22° → − ；
 *  - 只在高把握时改；笔迹点太少（系统层吞了事件）→ 完全不动，另给上下文兜底。
 *
 * 定位（v118）：文字块的对齐基准从「盒子左上角」改为「首字真实字形盒的中心」，
 *  用 Range 量出字形盒后把它的中心对到笔尖锚点（横纵双向），消除系统性偏移。
 *
 * 定位根本重做（v117）：
 *  - 坐标基准从「视口 client 坐标」改为「纸面局部坐标」：一律用 paper.getBoundingClientRect()
 *    换算，纸被任何祖先的 transform / 安全区 / 可视视口偏移挪动都不会再算偏；
 *  - 删除 placeCaret 里的 scrollIntoView / 会滚动的 focus —— 这两者是「页面跟着笔尖跑」的真凶；
 *  - 新增滚动锁：落笔/输入期间记住窗口滚动位置，任何 scroll 事件都立刻回滚，
 *    抬笔 1.6s 后自动释放（手指滚动、点按钮都不受影响）；
 *  - 每次输入后用 getBoundingClientRect 反算一次，把文字块钉回笔尖锚点（自校正）；
 *  - 同一行右侧 3 个字以内继续写 → 接着上一个块的末尾写（保证「9+7=」连贯），
 *    写到别的行/别的列 → 新建块（写在 7 下面就在 7 下面）。
 *
 * 存档（v117）：只认新格式 [{x,y,t}]。v115 的 {i,t,p} 与 v113 的纯文本一律不再渲染，
 *  并在初始化时从 localStorage 里清掉 —— 旧版留下的字不会复活。
 *
 * 对外 API：init、sync、setOpen、setShapeMode、insertSymbol、placeCaret、
 *           onStrokeDone、classify、undo、redo、clearAll、serialize、paper。
 */
(function(){
'use strict';
if(window.ScribbleText) return;

var KEY='pokelearn_scribble_v1_';
var SCHEMA_KEY='pokelearn_scribble_schema';
var SCHEMA='2';
var ZW='\u200b';
var FONT=96;                       /* 与 CSS --scribble-font-size 一致（v117 放大一倍） */
var LINE=139;                      /* = 96 × 1.45 */
var TOP_OFF=60;                    /* 笔尖 y → 文字块 top：让字的视觉中心压在笔迹上 */
var INSET=4;                       /* 笔尖 x → 文字块 left：让首字左边缘对齐笔迹 */

var section=null, paper=null, toggleBtn=null, shapeBtn=null, undoBtn=null, redoBtn=null;
var bar=null, symBar=null, symToggle=null, symOpen=false;   /* v135：控制件并到下面那条工具带 */
var fp='', open=true;
var shapeMode=false;
var pendingTap=null, lastTouchY=null;
var syBuf=[], syBase=-1, syTimer=null;
var hist=[], hi=-1, hTimer=null;
var lockX=0, lockY=null, lockT=null;
/* v118：被动笔迹采集（不拦事件，随手写照常跑），用于 input 后纠错 */
var capBuf=[], capCur=null, capId=null, capLastT=0;
var prevBurstBox=null;            /* v120：上一组笔迹的包围盒（判断 8 的上下两圈） */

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

/* ---------- 坐标基准：一律换算到「纸面局部坐标」 ---------- */
function paperRect(){
  try{
    var r=paper && paper.getBoundingClientRect && paper.getBoundingClientRect();
    if(r) return { left:r.left||0, top:r.top||0, w:r.width||0, h:r.height||0 };
  }catch(e){}
  return { left:0, top:0,
           w:(window.innerWidth||0), h:(window.innerHeight||0) };
}
function toLocal(cx,cy){
  var p=paperRect();
  return { x:(typeof cx==='number'?cx:0)-p.left,
           y:(typeof cy==='number'?cy:0)-p.top };
}
function fontSync(){
  try{
    var cs=window.getComputedStyle?window.getComputedStyle(paper):null;
    var f=cs?parseFloat(cs.fontSize):NaN;
    if(f>0) FONT=f;
    var l=cs?parseFloat(cs.lineHeight):NaN;
    LINE=Math.round(l>0?l:FONT*1.45);
    TOP_OFF=Math.round(FONT*0.62);
    INSET=Math.max(2,Math.round(FONT*0.04));
  }catch(e){}
}

/* ---------- 滚动锁：书写期间页面绝对不动 ---------- */
function scrollX(){
  var v=window.pageXOffset;
  return (typeof v==='number')?v:(window.scrollX||0);
}
function scrollY(){
  var v=window.pageYOffset;
  return (typeof v==='number')?v:(window.scrollY||0);
}
function holdScroll(ms){
  if(lockY===null){ lockX=scrollX(); lockY=scrollY(); }
  if(lockT){ clearTimeout(lockT); }
  lockT=setTimeout(function(){ lockT=null; lockY=null; }, ms||1600);
}
function releaseScroll(){
  if(lockT){ clearTimeout(lockT); lockT=null; }
  lockY=null;
}
function guardScroll(){
  if(lockY===null) return;
  var x=scrollX(), y=scrollY();
  if(x!==lockX || y!==lockY){
    try{ window.scrollTo(lockX, lockY); }catch(e){}
  }
}

/* ---------- 任意位置文字块 ---------- */
/* v120：空块不能随便删。
 * 写 8 是两笔：第一笔落下建了空块，系统还在攒笔迹、一个字都还没插入；
 * 第二笔落下时若把空块删掉，系统待插入的目标节点就没了，整笔识别结果直接丢。
 * 所以只清理「光标不在里面 + 已经过了 8 秒还没出字」的空块。 */
function pruneEmpty(){
  var list=blobs(), now=Date.now(), cur=caretBlob(), i, b;
  for(i=0;i<list.length;i++){
    b=list[i];
    if(!b.parentNode || textOf(b)) continue;
    if(b===cur) continue;                                     /* 光标在里面 = 正在写这个字 */
    if(now-(typeof b.__born==='number'?b.__born:0)<8000) continue;   /* 太新，可能还在等插入 */
    try{ b.parentNode.removeChild(b); }catch(e){}
  }
}
function blobBox(b){
  try{
    var r=b.getBoundingClientRect(), p=paperRect();
    if(!r) return null;
    var w=r.width||0, h=r.height||0;
    if(!w && !h) return null;
    /* 整屏尺寸 = 拿不到真实盒子（也用于退化 DOM 环境），交给锚点估算 */
    if(p.w && p.h && Math.abs(w-p.w)<0.5 && Math.abs(h-p.h)<0.5) return null;
    return { l:(r.left||0)-p.left, t:(r.top||0)-p.top, w:w, h:h };
  }catch(e){ return null; }
}
/* px,py = 纸面局部坐标（笔尖位置） */
function newBlob(px,py){
  var b=document.createElement('div');
  b.className='sp-blob';
  b.setAttribute('spellcheck','false');
  b.textContent=ZW;
  var p=paperRect();
  var ax=(typeof px==='number'?px:40);
  var ay=(typeof py==='number'?py:140);
  var left=Math.max(0,Math.round(ax-INSET));
  var top=Math.max(0,Math.round(ay-TOP_OFF));
  if(p.w>0) left=Math.min(left,Math.max(0,Math.round(p.w-FONT*0.9)));
  if(p.h>0) top=Math.min(top,Math.max(0,Math.round(p.h-LINE)));
  try{ b.style.left=left+'px'; b.style.top=top+'px'; }catch(e){}
  b.__ax=ax; b.__ay=ay;
  b.__born=Date.now();               /* v120：刚落笔的空块不能被 pruneEmpty 当垃圾清掉 */
  b.__inkT=Date.now();               /* v120：这一块最近一次落笔时间（判断续笔） */
  b.__prev='';                       /* v118：纠错用的「上一次文本」基线 */
  paper.appendChild(b);
  return b;
}
/* 首字的真实字形盒：Range 量的是「字形」而不是「行盒」，这才是孩子看到的那个字的范围 */
function firstGlyphRect(b){
  try{
    var t=String(b.textContent||''), i=0;
    while(i<t.length && t.charAt(i)===ZW) i++;
    if(i>=t.length) return null;
    var node=b.firstChild;
    if(!node || node.nodeType!==3) return null;
    var rng=document.createRange();
    if(!rng || !rng.getBoundingClientRect) return null;
    rng.setStart(node,i);
    rng.setEnd(node,i+1);
    var r=rng.getBoundingClientRect();
    if(!r || (!r.width && !r.height)) return null;
    return r;
  }catch(e){ return null; }
}
/* v118 定位核心：把首字字形盒的中心对到笔尖锚点（横纵双向都对齐）
 *  - 首字位置不会因为后面追加文字而变，所以这个对齐是幂等的，不会越写越漂；
 *  - 量不到字形盒（退化环境）时返回 false，交给 realign 的盒子对齐兜底。 */
function centerOnAnchor(b){
  if(!b || typeof b.__ax!=='number' || typeof b.__ay!=='number') return false;
  var r=firstGlyphRect(b);
  if(!r) return false;
  var p=paperRect();
  var dx=(p.left+b.__ax)-(r.left+r.width/2);
  var dy=(p.top+b.__ay)-(r.top+r.height/2);
  var lim=FONT*1.8;
  if(typeof dx!=='number' || typeof dy!=='number' || isNaN(dx) || isNaN(dy) ||
     Math.abs(dx)>lim || Math.abs(dy)>lim) return false;
  if(Math.abs(dx)>=0.5 || Math.abs(dy)>=0.5){
    try{
      b.style.left=Math.round((parseFloat(b.style.left)||0)+dx)+'px';
      b.style.top=Math.round((parseFloat(b.style.top)||0)+dy)+'px';
    }catch(e){ return false; }
  }
  return true;
}
/* 输入后用真实盒子反算，把块钉回锚点（中心对齐失败时的兜底） */
function realign(b){
  if(!b || typeof b.__ax!=='number') return;
  if(centerOnAnchor(b)) return;
  var box=blobBox(b);
  if(!box) return;
  var wantL=Math.max(0,Math.round(b.__ax-INSET));
  var wantT=Math.max(0,Math.round(b.__ay-TOP_OFF));
  var dl=wantL-box.l, dt=wantT-box.t;
  if(Math.abs(dl)>=1){
    try{ b.style.left=(Math.round(parseFloat(b.style.left||0)+dl))+'px'; }catch(e){}
  }
  if(Math.abs(dt)>=1){
    try{ b.style.top=(Math.round(parseFloat(b.style.top||0)+dt))+'px'; }catch(e){}
  }
}
/* v120：量不到真实盒子时，按锚点 + 字号估算这个字占的范围（判断「还算不算同一个字」） */
function estBox(b){
  var box=blobBox(b);
  if(box) return box;
  if(!b) return null;
  var t=textOf(b), ax=b.__ax, ay=b.__ay;
  if(typeof ax!=='number' || typeof ay!=='number') return null;
  return { l:ax-INSET, t:ay-TOP_OFF,
           w:Math.max(FONT*0.55, t.length*FONT*0.58), h:LINE };
}
function caretBlob(){  try{
    var sel=window.getSelection&&window.getSelection();
    if(!sel || !sel.rangeCount || !sel.getRangeAt) return null;
    var n=sel.getRangeAt(0).startContainer;
    while(n){
      if(n.classList && n.classList.contains('sp-blob')) return n;
      n=n.parentNode;
    }
  }catch(e){}
  return null;
}
function caretInto(b){
  try{
    var rng=document.createRange();
    rng.selectNodeContents(b);
    rng.collapse(false);
    var sel=window.getSelection && window.getSelection();
    if(sel){ sel.removeAllRanges(); sel.addRange(rng); }
  }catch(e){ return false; }
  /* 只允许 preventScroll 的聚焦：绝不让浏览器把纸/页面滚到插入符处 */
  try{ paper.focus({preventScroll:true}); }catch(e){}
  return true;
}
/* 同一行右侧继续写 → 接着上一块末尾（保证算式连贯、不误开新块） */
function reuseLast(b,px,py){
  var box=blobBox(b);
  var txt=textOf(b);
  var ax=(typeof b.__ax==='number')?b.__ax:px;
  var ay=(typeof b.__ay==='number')?b.__ay:py;
  var l = box?box.l:Math.round(ax-INSET);
  var w = box?box.w:(txt.length*FONT*0.62);
  if(!box && !txt) w=0;
  var t = box?box.t:Math.round(ay-TOP_OFF);
  var h = box?Math.max(box.h,LINE):LINE;
  if(py < t+FONT*0.08 || py > t+FONT*1.30) return false;
  var right=l+w;
  if(px < right-FONT*0.85) return false;
  return px <= right+FONT*3.2;
}
function placeCaret(cx,cy){
  if(!paper) return false;
  fontSync();
  holdScroll(4000);
  var p=toLocal(cx,cy);
  pruneEmpty();
  var last=lastBlob();
  if(last){
    /* v120：上一笔还一个字都没出 → 这是同一个字的后半笔（8 的第二圈、4 的竖）
       绝不换块、也不重设光标：换块等于把系统待插入的目标节点废掉，字就没了。 */
    if(!textOf(last)){
      var lb=estBox(last);
      if(!lb || (p.x>lb.l-FONT*2.2 && p.x<lb.l+lb.w+FONT*2.2 &&
                 p.y>lb.t-FONT*2.2 && p.y<lb.t+Math.max(lb.h,LINE)+FONT*2.2)){
        if(caretBlob()===last) return true;
        return caretInto(last);
      }
    }
    /* v120：刚落笔 1.5 秒内、且笔尖还压在这个字身上 → 同一块里续写，多笔字不拆块 */
    if(textOf(last) && last.__inkT && (Date.now()-last.__inkT)<1500){
      var lb2=estBox(last);
      if(lb2 && p.y<lb2.t+LINE*0.95 && p.y>lb2.t-LINE*0.35 &&
         p.x>lb2.l-FONT*0.35 && p.x<lb2.l+lb2.w+FONT*0.35){
        if(caretBlob()===last) return true;
        return caretInto(last);
      }
    }
    if(reuseLast(last,p.x,p.y)){
      if(caretBlob()===last) return true;
      return caretInto(last);
    }
  }
  var nb=newBlob(p.x,p.y);
  return caretInto(nb);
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
function parseDoc(json){
  var data=[];
  try{ data=JSON.parse(json||'[]')||[]; }catch(e){ data=[]; }
  if(!data || typeof data.length!=='number') return [];
  var out=[], i, o;
  for(i=0;i<data.length;i++){
    o=data[i]||{};
    if(typeof o.t!=='string' || !o.t) continue;
    if(typeof o.x!=='number' || typeof o.y!=='number') continue;  /* 旧格式不认 */
    out.push({ x:o.x, y:o.y, t:o.t });
  }
  return out;
}
function applyDoc(json){
  if(!paper) return [];
  var docs=parseDoc(json);
  clearPaper();
  for(var i=0;i<docs.length;i++){
    var b=newBlob(docs[i].x+INSET, docs[i].y+TOP_OFF);
    b.textContent=ZW+docs[i].t;
    b.__prev=docs[i].t;
  }
  return docs;
}
function save(){
  if(!paper) return;
  try{ localStorage.setItem(keyFor(fp), serialize()); }catch(e){}
}
/* v117：旧格式（v115 {i,t,p} / v113 纯文本）一律清除，避免旧内容复活删不掉 */
function purgeLegacy(){
  try{
    if(localStorage.getItem(SCHEMA_KEY)===SCHEMA) return;
  }catch(e){ return; }
  try{
    var keys=[], i, n=0;
    if(typeof localStorage.length==='number' && localStorage.key){
      for(i=0;i<localStorage.length;i++){
        var k=localStorage.key(i);
        if(k) keys.push(k);
      }
    }
    for(i=0;i<keys.length;i++){
      if(String(keys[i]).indexOf(KEY)!==0) continue;
      var v=localStorage.getItem(keys[i])||'';
      var doc=[];
      try{ doc=JSON.parse(v)||[]; }catch(e){ doc=[]; }
      var good=(doc && doc.length>0);
      if(good){
        for(n=0;n<doc.length;n++){
          if(!doc[n] || typeof doc[n].x!=='number' || typeof doc[n].y!=='number'){ good=false; break; }
        }
      }else if(v.replace(/\s+/g,'')!=='[]'){ good=false; }   /* 非空又不是新格式 */
      if(!good) localStorage.removeItem(keys[i]);
    }
  }catch(e){}
  try{ localStorage.setItem(SCHEMA_KEY,SCHEMA); }catch(e){}
}
function load(){
  if(!paper) return;
  var raw='';
  try{ raw=localStorage.getItem(keyFor(fp))||''; }catch(e){}
  var docs=applyDoc(raw);
  if(raw && raw!=='[]' && !docs.length){         /* 旧格式：就地作废，不再显示 */
    try{ localStorage.setItem(keyFor(fp),'[]'); }catch(e){}
  }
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
  fontSync();
  if(box && typeof box.left==='number'){
    pruneEmpty();
    /* box 来自画布笔迹包围盒 = 视口坐标，这里统一换算成纸面局部坐标再落块 */
    var vx=box.left+(typeof box.w==='number'?box.w/2:0);
    var vy=box.top+(typeof box.h==='number'?box.h/2:0);
    var lp=toLocal(vx,vy);
    var nb=newBlob(lp.x,lp.y);
    nb.textContent=ZW+sym;
    realign(nb);                       /* v118：符号也按字形中心对到笔迹中心 */
  }else{
    var last=lastBlob();
    if(last){ last.textContent=ZW+textOf(last)+sym; }
    else{ newBlob(40,140).textContent=ZW+sym; }
  }
  save(); commit();
  return true;
}
/* 清空当前题：文字 + 画布笔迹（旧版笔迹也能一次删干净） */
function clearAll(){
  clearPaper();
  capBuf=[]; prevBurstBox=null;
  try{ if(window.PencilInk && window.PencilInk.clearStrokes) window.PencilInk.clearStrokes(); }catch(e){}
  try{ localStorage.removeItem(keyFor(fp)); }catch(e){}
  save(); commitNow(); markUndo();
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
  /* v118：符号判定整体交给几何识别器（含「斜杠按倾斜角度」）；
     GlyphRec 说「不成形」就是不成形，不再走下面的粗略归纳，免得把数字认成符号 */
  try{
    if(window.GlyphRec && window.GlyphRec.classifyStrokes){
      return window.GlyphRec.classifyStrokes(list)||'';
    }
  }catch(e){}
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
  if(hor===1 && vert===0 && diag===0){
    var hw=0; for(i=0;i<g.length;i++){ if(g[i].straight && g[i].w>hw) hw=g[i].w; }
    return (window.GlyphRec && window.GlyphRec.dashFor) ? window.GlyphRec.dashFor(hw,FONT) : '−';
  }
  if(slash===1 && bslash===1) return '×';
  if(diag===2) return slash===2 ? '//' : '\\\\';
  if(diag===1) return slash===1 ? '/' : '\\';
  return '';
}
function groupBox(list){
  var minx=1e9, miny=1e9, maxx=-1e9, maxy=-1e9;
  for(var i=0;i<(list||[]).length;i++){
    var g=geom(list[i]);
    if(!g) continue;
    if(g.minx<minx) minx=g.minx;
    if(g.miny<miny) miny=g.miny;
    if(g.minx+g.w>maxx) maxx=g.minx+g.w;
    if(g.miny+g.h>maxy) maxy=g.miny+g.h;
  }
  if(minx===1e9) return null;
  return { left:minx, top:miny, w:Math.max(1,maxx-minx), h:Math.max(1,maxy-miny) };
}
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
    insertSymbol(sym, groupBox(syBuf));
    if(window.PencilInk && window.PencilInk.dropSince){
      try{ window.PencilInk.dropSince(syBase); }catch(e){}
    }
  }
  syBuf=[]; syBase=-1;
}
function shapeStroke(stroke){
  if(!shapeMode || !stroke) return;
  if(!syBuf.length && window.PencilInk && window.PencilInk.strokeCount){
    try{ syBase=window.PencilInk.strokeCount()-1; }catch(e){ syBase=0; }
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
  if(!on) releaseScroll();
}
function markToggle(){
  if(toggleBtn){
    toggleBtn.classList.toggle('on',open);
    toggleBtn.textContent=open?'🅰 转文字：开':'🅰 转文字';
  }
  if(shapeBtn){
    shapeBtn.classList.toggle('on',shapeMode);
    if(shapeBtn.setAttribute){
      shapeBtn.setAttribute('title',shapeMode?'形状识别：开（画的线变成符号）':'形状识别：画 ‖ × + 这类符号');
    }
  }
  markUndo();
}
/* v135：符号条是叠在手写工具带上沿的第二层，页面要按两层留位。
 * 收起时置 0，底部留位自动缩回一条工具带的高度。 */
function reportBandHeight(){
  var de=document.documentElement;
  if(!de||!de.style||typeof de.style.setProperty!=='function'||typeof de.style.getPropertyValue!=='function') return;
  var h=0;
  if(symBar && !symBar.classList.contains('hidden') && symBar.getBoundingClientRect){
    h=Math.round(symBar.getBoundingClientRect().height)||0;
  }
  if(de.style.getPropertyValue('--scribble-h')!==h+'px') de.style.setProperty('--scribble-h',h+'px');
}
function refresh(){
  var on=isOn();
  if(paper) paper.classList.toggle('hidden',!on);
  if(symBar) symBar.classList.toggle('hidden',!(on && symOpen));
  if(bar) bar.classList.toggle('ink-txt-on',on);   /* 撤销/前进/形状/± 只在转文字开着时出现 */
  syncScope(on);
  markToggle();
  reportBandHeight();
}
function setOpen(v){
  open=!!v;
  refresh();
  if(isOn()) load();
  else{ save(); pendingTap=null; lastTouchY=null; releaseScroll(); try{ paper.blur(); }catch(e){} }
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
/* ---------- v118：被动笔迹采集（绝不 preventDefault，随手写照常工作） ---------- */
function capPt(e){
  return { x:(typeof e.clientX==='number'?e.clientX:0),
           y:(typeof e.clientY==='number'?e.clientY:0) };
}
function capDown(e){
  if(!e || e.pointerType!=='pen') return;
  capId=e.pointerId;
  capCur={ pts:[capPt(e)] };
  capLastT=Date.now();
}
function capMove(e){
  if(!e || e.pointerType!=='pen' || !capCur || e.pointerId!==capId) return;
  capCur.pts.push(capPt(e));
  capLastT=Date.now();
}
function capPush(){
  if(!capCur) return;
  if(capCur.pts.length<2){
    capCur.pts.push({ x:capCur.pts[0].x+0.1, y:capCur.pts[0].y+0.1 });
  }
  capBuf.push(capCur);
  while(capBuf.length>3) capBuf.shift();
  capCur=null; capId=null; capLastT=Date.now();
}
function capUp(e){
  if(!e || e.pointerType!=='pen' || !capCur || e.pointerId!==capId) return;
  capCur.pts.push(capPt(e));
  capPush();
}
function capCancel(e){
  if(!e || e.pointerType!=='pen') return;
  if(capCur && e.pointerId===capId) capPush();
  else{ capCur=null; capId=null; }
}
/* ---------- v118：随手写结果就地纠错 ---------- */
function commonPrefix(a,b){
  var n=Math.min(a.length,b.length), i=0;
  while(i<n && a.charAt(i)===b.charAt(i)) i++;
  return i;
}
function commonSuffix(a,b,minPrefix){
  var n=Math.min(a.length,b.length)-minPrefix, i=0;
  while(i<n && a.charAt(a.length-1-i)===b.charAt(b.length-1-i)) i++;
  return Math.max(0,i);
}
function isMathFp(){ return String(fp).indexOf('math|')===0; }
/* v120：单笔笔迹的包围盒（判断「上下两个圈」用） */
function strokeBox(st){
  var pts=(st&&st.pts)||[], i, q, minx=1e9, miny=1e9, maxx=-1e9, maxy=-1e9;
  for(i=0;i<pts.length;i++){
    q=pts[i]; if(!q) continue;
    if(q.x<minx) minx=q.x;
    if(q.x>maxx) maxx=q.x;
    if(q.y<miny) miny=q.y;
    if(q.y>maxy) maxy=q.y;
  }
  if(minx===1e9) return null;
  return { l:minx, t:miny, w:Math.max(1,maxx-minx), h:Math.max(1,maxy-miny) };
}
/* A 在上、B 在下：横向基本对齐、纵向上下叠着（并排的 00 不算） */
function stacked(A,B){
  if(!A || !B) return false;
  var ov=Math.min(A.l+A.w,B.l+B.w)-Math.max(A.l,B.l);
  if(ov < 0.50*Math.min(A.w,B.w)) return false;
  if(Math.abs((A.l+A.w/2)-(B.l+B.w/2)) > 0.55*Math.max(A.w,B.w)) return false;
  var dy=(B.t+B.h/2)-(A.t+A.h/2);
  return (dy >= A.h*0.40 && dy <= A.h*2.1);
}
/* v120：8 写成上下两个圈时，系统会分两次各给一个 0/o（偶尔一次给 "00"）。
 * 只有数学语境、且笔迹确实是「上下叠」才合成 8 —— 并排的两个 0 绝不动。 */
function loopMerge(cur, inserted, A, B, buf){
  if(!isMathFp()) return '';
  if(inserted!=='0' && inserted!=='o' && inserted!=='00' && inserted!=='oo') return '';
  if(cur.length<2) return '';
  var c1=cur.charAt(cur.length-2), c2=cur.charAt(cur.length-1);
  if(c1!==c2 || (c1!=='0' && c1!=='o')) return '';
  if(inserted.length===2){
    var s2=(buf && buf.length>=2) ? strokeBox(buf[buf.length-2]) : null;
    if(!(s2 && B && stacked(s2,B))) return '';
  }else if(!(A && B && stacked(A,B))) return '';
  return '8';
}
/* 比对「这次新增了哪几个字」，用笔迹几何判断系统给的对不对；不对就当场改掉。
 * 返回被改正后的字符（没改则 null）。 */
function applyFix(b, prev, cur){
  var pre=commonPrefix(prev,cur);
  if(pre>=cur.length) return null;                       /* 纯删除，不处理 */
  var suf=commonSuffix(prev,cur,pre);
  var inserted=cur.slice(pre, cur.length-suf);
  if(!inserted || inserted.length>2) return null;

  var fix=null, opt={ math:isMathFp() };
  var thisBox=strokeBox(capBuf[capBuf.length-1]);

  /* v120：8 = 上下两个圈 → 系统分两次各给一个 0，这里当场合成 8 */
  var merged=loopMerge(cur, inserted, prevBurstBox, thisBox, capBuf);
  if(merged){
    var mtext=cur.slice(0,cur.length-2)+merged;
    try{ b.textContent=ZW+mtext; }catch(e){ return null; }
    b.__prev=mtext;
    caretInto(b);
    capBuf=[]; prevBurstBox=thisBox;
    return merged;
  }

  var fresh = capBuf.length && (Date.now()-capLastT)<3000;
  if(fresh){
    try{
      if(window.GlyphRec && window.GlyphRec.correct){
        fix=window.GlyphRec.correct(inserted, capBuf, opt);
      }
    }catch(e){ fix=null; }
  }else{
    capBuf=[];
    try{
      if(window.GlyphRec && window.GlyphRec.contextFix){
        fix=window.GlyphRec.contextFix(inserted, cur.slice(0,pre), opt);
      }
    }catch(e){ fix=null; }
  }
  if(fresh) capBuf=[];
  prevBurstBox=thisBox;                                  /* v120：留给下一次「上下叠」判断 */
  if(!fix || fix===inserted) return null;

  var next=cur.slice(0,pre)+fix+cur.slice(cur.length-suf);
  try{ b.textContent=ZW+next; }catch(e){ return null; }
  b.__prev=next;
  caretInto(b);                                          /* 光标回到末尾，继续写 */
  return fix;
}
function onPaperDown(e){
  if(shapeMode) return;
  if(e.pointerType==='pen'){
    pendingTap=null;
    capDown(e);                                          /* v118：只记录，不拦截 */
    if(typeof e.clientX==='number') placeCaret(e.clientX,e.clientY);
    else caretInto(newBlob(40,140));
    var cb=caretBlob();
    if(cb) cb.__inkT=Date.now();                          /* v120：这一块刚被写，续笔判断用 */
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
  if(lockY!==null) return;                       /* 书写锁定期内不允许滚 */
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
  holdScroll(1600);                              /* 输入期间也不许页面动 */
  var b=caretBlob()||lastBlob();
  var cur=b?textOf(b):'';
  var prev=(b && typeof b.__prev==='string')?b.__prev:cur;
  if(b && cur!==prev) applyFix(b, prev, cur);    /* v118：3/z、7/> 这类就地改正 */
  if(b) b.__prev=textOf(b);

  save();
  pruneEmpty();                                  /* v120：只清确实废掉的空块，别删正在等插入的 */
  var cur2=caretBlob()||lastBlob();
  if(cur2) realign(cur2);
  commit();
}
function onStrokeDone(){
  if(!shapeMode || !window.PencilInk) return;
  var list=[];
  try{
    if(!window.PencilInk.strokesSince) return;
    var from = syBase>=0 ? syBase : ((window.PencilInk.strokeCount?window.PencilInk.strokeCount()-1:0));
    list=window.PencilInk.strokesSince(from);
  }catch(e){ list=[]; }
  if(list.length) shapeStroke(list[list.length-1]);
}

/* ---------- DOM ---------- */
var SYMS=['‖','|','×','÷','+','−','—','=','/','\\','○','?','.'];   /* v135：加长横线 — */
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
  /* v118：笔迹被动采集（冒泡阶段、passive，不影响随手写） */
  paper.addEventListener('pointermove',capMove,true);
  paper.addEventListener('pointerup',capUp,true);
  paper.addEventListener('pointercancel',capCancel,true);
  paper.addEventListener('touchmove',onTouchMove,false);

  /* v135：上面那块悬浮面板整个取消 —— 1024×768 下它正好盖住题头
     「Fact family · speed」，手机上又把「All about 6」挡掉一截。
     撤销 / 前进、形状并到下面那条手写工具带（pencil-ink.js 建好），
     常用符号做成工具带上沿可收起的一条。 */
  bindBar();
  buildSymBar();
}

/* 把模块状态挂到下方工具带上的四个按钮 */
function bindBar(){
  bar=(document.querySelector?document.querySelector('.ink-tools'):null);
  if(!bar || !bar.querySelector) return;
  undoBtn=bar.querySelector('.ink-txt-undo');
  redoBtn=bar.querySelector('.ink-txt-redo');
  shapeBtn=bar.querySelector('.ink-shape');
  symToggle=bar.querySelector('.ink-symtoggle');
  if(undoBtn) undoBtn.onclick=function(){ undo(); };
  if(redoBtn) redoBtn.onclick=function(){ redo(); };
  if(shapeBtn) shapeBtn.onclick=function(){ setShapeMode(!shapeMode); };
  if(symToggle) symToggle.onclick=function(){ setSymOpen(!symOpen); };
  markUndo(); markToggle();
}

/* 符号条：贴在工具带上沿的一条，默认收起；点「±」展开 */
function buildSymBar(){
  symBar=document.createElement('div');
  symBar.className='ink-syms hidden';
  symBar.innerHTML=SYMS.map(function(s){
    return '<button type="button" class="ink-sym" data-s="'+s+'">'+s+'</button>';
  }).join('');
  section.appendChild(symBar);
  var syms=symBar.querySelectorAll?symBar.querySelectorAll('.ink-sym'):[];
  Array.prototype.forEach.call(syms,function(b){
    b.onclick=function(){ insertSymbol(b.getAttribute('data-s')); };
  });
}
function setSymOpen(v){
  symOpen=!!v;
  if(symToggle) symToggle.classList.toggle('on',symOpen);
  refresh();
}

function buildToggle(){
  var host=(document.querySelector?document.querySelector('.ink-tools'):null);
  if(!host){
    var nodes=document.getElementsByTagName ? document.getElementsByTagName('div') : [];
    for(var i=0;i<nodes.length;i++){
      if(nodes[i].className==='ink-tools'){ host=nodes[i]; break; }
    }
  }
  if(host) bar=host;
  toggleBtn=document.createElement('button');
  toggleBtn.type='button';
  toggleBtn.className='ink-scribble-toggle';
  toggleBtn.textContent='🅰 转文字';
  toggleBtn.onclick=function(){ setOpen(!open); };
  /* 排在「撤销一笔」之后、转文字那组按钮之前：宽屏时它留在第一行，
     窄屏时和撤销/前进/形状/符号一起落到第二行，不会孤零零占一整行。 */
  if(host && host.insertBefore && host.querySelector && host.querySelector('.ink-txt-undo')){
    host.insertBefore(toggleBtn, host.querySelector('.ink-txt-undo'));
  }else if(host) host.appendChild(toggleBtn);
  else{ toggleBtn.className='ink-scribble-toggle standalone'; section.appendChild(toggleBtn); }
  markToggle();
}

function init(){
  if(!paper) buildPaper();
  if(!paper) return;
  fontSync();
  purgeLegacy();
  if(!toggleBtn) buildToggle();
  /* 滚动锁：捕获阶段监听，任何滚动（含内部容器）都立刻拉回 */
  try{ window.addEventListener('scroll',guardScroll,true); }catch(e){}
  /* v134：横竖屏切换 / 键盘收起后工具带高矮会变，重新量一次面板高度 */
  try{ window.addEventListener('resize',reportBandHeight); }catch(e){}
  try{ window.addEventListener('orientationchange',function(){ setTimeout(reportBandHeight,250); }); }catch(e){}
  if(window.ResizeObserver && symBar){ try{ new ResizeObserver(reportBandHeight).observe(symBar); }catch(e){} }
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
    if(!undoBtn || !shapeBtn) bindBar();    /* 工具带上那四个按钮可能比本模块晚建好 */
    refresh(); markUndo(); reportBandHeight();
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
  init:init, sync:sync, setOpen:setOpen, setShapeMode:setShapeMode, setSymOpen:setSymOpen,
  insertSymbol:insertSymbol, placeCaret:placeCaret, onStrokeDone:onStrokeDone,
  classify:classify, undo:undo, redo:redo, clearAll:clearAll, serialize:serialize,
  applyFix:applyFix, centerOnAnchor:centerOnAnchor,
  paper:function(){ return paper; }
};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init);
else init();
})();
