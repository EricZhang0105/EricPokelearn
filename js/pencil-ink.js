/* v96 · 触控笔手写模块（PencilInk）—— 题目页任意空白处可用 Apple Pencil 写画
 *
 * 设计要点（来自 _pencil_sample.html 的 iPad 实测确认版）：
 * 1. canvas 覆盖整个 #screen-lesson，但 pointer-events:none —— 绝不挡住任何
 *    题目按钮（正式版交互元素极多：选项/连线/计数/输入/朗读…），手指点击、
 *    翻页、Check 全部走浏览器原生逻辑，零侵入。
 * 2. 在 section 的「捕获阶段」监听 pointerdown：只有 pointerType==='pen' 且
 *    手写模式开启时，才 preventDefault + stopPropagation 接管书写；其余指针
 *    一律放行。这样笔落在按钮上也写字（不误触发按钮），手指点按钮照常。
 * 3. touch-action:none 只在手写模式开时挂到 section（笔写不被系统识别成滚动
 *    而断笔）；因此手指滑动改由本模块手动滚动 + 松手惯性（方案B，Eric 已确认）。
 * 4. 笔迹按「科目|课程|题干」指纹存 localStorage：每题独立、翻页/重进保留，
 *    重开新课时题目不同 → 指纹不同 → 自动隔离，不会串题。
 * 5.（v108 防误触）Apple Pencil 书写时手掌必然同时贴屏，会产生 touch 指针。
 *    以前 touch 的 move 会触发滚动、touch 的 up 会误结束笔迹 → 笔写不出字。
 *    现在：笔在写时（drawing）或抬笔后的宽限期内，所有 touch/mouse 指针一律
 *    忽略（不滚动、不结束、不抢 capture）；只有当前这支笔自己的 up/cancel
 *    才结束一笔。penId 精确追踪，避免多指/多笔串扰。
 *
 * 对外 API：PencilInk.sync(subject, lessonId, qObj) —— app.js 在 renderQuestion
 * 的每个分支调用，切换当前题目指纹并还原笔迹。
 */
(function(){
'use strict';
if(window.PencilInk) return;

var KEY='pokelearn_ink_v1_';
var section=null, canvas=null, ctx=null, bar=null;
var writeMode=true, tool='pen', color='#34302B', size=4;
var fp='', strokes=[], cur=null, drawing=false;
var scrollState=null, inertiaRaf=null;
/* 防误触状态：penId 精确追踪正在书写的笔；抬笔后给一段宽限期继续屏蔽手掌 */
var activePenId=null, palmRejectUntil=0;
var PALM_GRACE_MS=700;   // 抬笔后 700ms 内的 touch 仍视为手掌（可长按书写不被打断）
function palmActive(){ return drawing || (performance.now()<palmRejectUntil); }

function hash(s){
  var h=5381, i;
  for(i=0;i<s.length;i++) h=((h<<5)+h)^s.charCodeAt(i);
  return (h>>>0).toString(36);
}
function keyFor(f){ return KEY+hash(f); }
function load(){
  try{ var raw=localStorage.getItem(keyFor(fp)); strokes=raw?JSON.parse(raw):[]; }
  catch(e){ strokes=[]; }
  if(!Array.isArray(strokes)) strokes=[];
}
function save(){
  try{ localStorage.setItem(keyFor(fp), JSON.stringify(strokes)); }catch(e){}
}
/* v109：让答题区 section 至少铺满 topbar 以下的整个视口。
 * 这样题目内容不满一屏时露出的黄色背景（原本属于 body、写不了）也纳入 section，
 * canvas（absolute inset:0）随之铺满、事件监听仍在 section 上 → 整屏可写。
 * 用 min-height 不会压缩内容；内容超过一屏时自然高度生效，笔迹仍随内容滚动。 */
function fitSection(){
  if(!section) return;
  var de=document.documentElement;
  var vh=(de&&de.clientHeight)||window.innerHeight||0;
  if(!vh) return;
  var tb=document.getElementById('topbar');
  var topH=(tb&&tb.getBoundingClientRect)?tb.getBoundingClientRect().height:0;
  var mh=Math.max(0,Math.round(vh-topH))+'px';
  if(section.style.minHeight!==mh) section.style.minHeight=mh;  // 值不变则不触发重排/观察回调
}
function resize(){
  if(!canvas||!section) return;
  fitSection();
  var r=section.getBoundingClientRect(), dpr=window.devicePixelRatio||1;
  var w=Math.max(1,Math.round(r.width*dpr)), h=Math.max(1,Math.round(r.height*dpr));
  if(canvas.width!==w||canvas.height!==h){ canvas.width=w; canvas.height=h; }
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.lineCap='round'; ctx.lineJoin='round';
}
function drawStroke(s){
  if(!s||!s.pts||!s.pts.length) return;
  ctx.strokeStyle=s.color||'#34302B';
  ctx.lineWidth=s.size||4;
  ctx.beginPath();
  var p=s.pts;
  ctx.moveTo(p[0].x,p[0].y);
  for(var i=1;i<p.length;i++) ctx.lineTo(p[i].x,p[i].y);
  if(p.length===1) ctx.lineTo(p[0].x+0.1,p[0].y+0.1);
  ctx.stroke();
}
function redraw(){
  if(!ctx||!canvas) return;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  for(var i=0;i<strokes.length;i++) drawStroke(strokes[i]);
}
function pos(e){
  var r=canvas.getBoundingClientRect();
  return { x:Math.round((e.clientX-r.left)*10)/10,
           y:Math.round((e.clientY-r.top)*10)/10,
           p:e.pressure||0.5 };
}
function applyMode(){
  if(section) section.style.touchAction = writeMode ? 'none' : '';
  if(bar) bar.classList.toggle('ink-off', !writeMode);
  var m=bar && bar.querySelector('.ink-mode');
  if(m) m.textContent = writeMode ? '✏️ 手写：开' : '✋ 手写：关';
}

/* ---------- 指针：笔写 / 手指滚动 ---------- */
function onDown(e){
  if(!writeMode) return;                       // 手写关：完全放行，等于没这个模块
  if(e.pointerType==='pen'){
    e.preventDefault(); e.stopPropagation();   // 笔：拦下，不让按钮收到（落笔即写）
    if(inertiaRaf){ cancelAnimationFrame(inertiaRaf); inertiaRaf=null; }
    scrollState=null;                            // 停掉手指滚动惯性
    palmRejectUntil=0;                           // 新的一笔开始，清掉旧宽限期
    drawing=true;
    activePenId=e.pointerId;                     // 精确记住这支笔
    try{ section.setPointerCapture(e.pointerId); }catch(_){}
    var p=pos(e);
    cur={ color: tool==='eraser' ? '#FFFFFF' : color,
          size: tool==='eraser' ? 26 : size, pts:[p] };
    strokes.push(cur);
    drawStroke(cur);
    return;
  }
  // 非笔（touch/mouse）：笔正在写 或 抬笔宽限期内 → 判为手掌，完全忽略
  if(palmActive()){
    scrollState=null;                            // 丢弃可能残留的滚动状态
    return;
  }
  if(e.pointerType==='touch' || e.pointerType==='mouse'){
    // 手指：不拦、不 capture —— 按钮 click 照常。只记录滚动起点。
    if(inertiaRaf){ cancelAnimationFrame(inertiaRaf); inertiaRaf=null; }
    scrollState={ y:e.clientY, t:performance.now(), vy:0 };
  }
}
function onMove(e){
  // 笔：只认当前正在书写的那支笔；别的笔/指针一律不碰
  if(e.pointerType==='pen'){
    if(drawing && e.pointerId===activePenId){
      e.preventDefault(); e.stopPropagation();
      var p=pos(e);
      if(tool==='pen') cur.size=Math.max(2,Math.min(9,size*(0.5+p.p))); // 压感线宽
      cur.pts.push(p); drawStroke(cur);
    }
    return;
  }
  // 手掌：笔在写 或 宽限期内 → 忽略，不滚动、不影响笔迹
  if(palmActive()){ scrollState=null; return; }
  if(scrollState && (e.pointerType==='touch'||e.pointerType==='mouse')){
    var now=performance.now();
    var dy=scrollState.y-e.clientY;
    window.scrollBy(0,dy);
    var dt=Math.max(1,now-scrollState.t);
    scrollState.vy=dy/dt*16;
    scrollState.y=e.clientY; scrollState.t=now;
  }
}
function onUp(e){
  // 笔：只有当前这支笔抬起/取消才结束一笔（手掌 up 绝不结束笔迹）
  if(e.pointerType==='pen'){
    if(drawing && e.pointerId===activePenId){
      e.preventDefault(); e.stopPropagation();
      drawing=false; cur=null; activePenId=null;
      palmRejectUntil=performance.now()+PALM_GRACE_MS; // 抬笔后继续屏蔽手掌
      save();                                   // 一笔结束即落盘
    }
    return;
  }
  // 手掌抬起：忽略，既不结束笔也不触发滚动惯性
  if(palmActive()){ scrollState=null; return; }
  if(scrollState){
    var v=scrollState.vy; scrollState=null;
    var vel=v;
    var glide=function(){
      vel*=0.93;
      if(Math.abs(vel)<0.4){ inertiaRaf=null; return; }
      window.scrollBy(0,vel);
      inertiaRaf=requestAnimationFrame(glide);
    };
    if(Math.abs(vel)>0.8) inertiaRaf=requestAnimationFrame(glide);
  }
}

/* ---------- 工具栏 ---------- */
function makeBar(){
  bar=document.createElement('div');
  bar.className='ink-tools';
  bar.innerHTML=
    '<button type="button" class="ink-mode" title="切换手写模式">✏️ 手写：开</button>'+
    '<span class="ink-sep"></span>'+
    '<button type="button" class="ink-pen on" title="笔">✏️</button>'+
    '<button type="button" class="ink-eraser" title="橡皮">🧽</button>'+
    '<span class="ink-swatches">'+
      '<i class="ink-sw on" style="background:#34302B" data-c="#34302B"></i>'+
      '<i class="ink-sw" style="background:#FF6B6B" data-c="#FF6B6B"></i>'+
      '<i class="ink-sw" style="background:#3DA5FF" data-c="#3DA5FF"></i>'+
      '<i class="ink-sw" style="background:#46C98B" data-c="#46C98B"></i>'+
    '</span>'+
    '<span class="ink-sep"></span>'+
    '<button type="button" class="ink-undo" title="撤销一笔">↩️</button>'+
    '<button type="button" class="ink-clear" title="清空本题笔迹">🗑️</button>';
  section.appendChild(bar);

  bar.querySelector('.ink-mode').onclick=function(){ writeMode=!writeMode; applyMode(); };
  bar.querySelector('.ink-pen').onclick=function(){
    tool='pen';
    bar.querySelector('.ink-pen').classList.add('on');
    bar.querySelector('.ink-eraser').classList.remove('on');
  };
  bar.querySelector('.ink-eraser').onclick=function(){
    tool='eraser';
    bar.querySelector('.ink-eraser').classList.add('on');
    bar.querySelector('.ink-pen').classList.remove('on');
  };
  Array.prototype.forEach.call(bar.querySelectorAll('.ink-sw'),function(sw){
    sw.onclick=function(){
      Array.prototype.forEach.call(bar.querySelectorAll('.ink-sw'),function(x){x.classList.remove('on');});
      sw.classList.add('on'); color=sw.getAttribute('data-c'); tool='pen';
      bar.querySelector('.ink-pen').classList.add('on');
      bar.querySelector('.ink-eraser').classList.remove('on');
    };
  });
  bar.querySelector('.ink-undo').onclick=function(){ strokes.pop(); save(); redraw(); };
  bar.querySelector('.ink-clear').onclick=function(){ strokes=[]; save(); redraw(); };
}

/* ---------- 初始化（幂等） ---------- */
function init(){
  section=document.getElementById('screen-lesson');
  if(!section || section.getAttribute('data-ink-ready')==='1') return;
  section.setAttribute('data-ink-ready','1');
  if(window.getComputedStyle && window.getComputedStyle(section).position==='static'){
    section.style.position='relative';
  }

  canvas=document.createElement('canvas');
  canvas.id='pencilInkCanvas';
  canvas.className='pencil-ink-canvas';
  section.appendChild(canvas);
  ctx=canvas.getContext('2d');

  makeBar();
  applyMode();
  fitSection(); resize(); redraw();   // 首屏立即铺满视口，等不到 sync 也不露黄

  // 捕获阶段：抢在题目按钮之前判断是不是笔
  section.addEventListener('pointerdown',onDown,true);
  section.addEventListener('pointermove',onMove,true);
  section.addEventListener('pointerup',onUp,true);
  section.addEventListener('pointercancel',onUp,true);
  window.addEventListener('resize',function(){ resize(); redraw(); });
  window.addEventListener('orientationchange',function(){
    setTimeout(function(){ resize(); redraw(); },250);
  });
  // 反馈区展开（解题图/翻页按钮）会改变 section 高度，画布自动跟随并重绘
  if(window.ResizeObserver){
    try{ new ResizeObserver(function(){ resize(); redraw(); }).observe(section); }catch(e){}
  }
}

/* ---------- 对外：切换题目指纹并还原笔迹 ---------- */
function sync(subject, lessonId, q){
  if(!canvas) init();
  if(!section) return;
  var stem=(q && (q.q || q.prompt || q.text || q.title)) || '';
  var next=[subject||'',lessonId||'',String(stem).slice(0,120)].join('|');
  if(!next || next==='||'){ next='empty'; }
  if(next!==fp){
    fp=next;
    load();
  }
  resize(); redraw();
}

window.PencilInk={ init:init, sync:sync };
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init);
else init();
})();
