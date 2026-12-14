/* v117 · 触控笔手写模块（PencilInk）—— 题目页「整个视口」任意处可用 Apple Pencil 写画
 *
 * 设计要点：
 * 1. canvas 用 position:fixed 铺满整个视口（100vw × 100dvh），pointer-events:none
 *    —— 绝不挡住任何按钮；题目卡片外的黄色背景（属于 body）也在覆盖范围内。
 * 2. 监听挂在 window 的「捕获阶段」，而非 section —— 这是关键：笔落在 section
 *    之外的任何元素（黄色背景、反馈区、其它层）都能被捕获到。只有处于答题页
 *    （section 可见）且 pointerType==='pen' 时才 preventDefault 接管书写。
 * 3.（v111 根治跨区断笔）canvas fixed + window 监听只解决了「事件能收到」，但
 *    touch-action:none 之前只挂在 section 上；iPad 宽屏时左右两侧的黄色背景属于
 *    body（section 之外），那里 touch-action 是 auto → iOS 把笔势判成滚动手势 →
 *    发 pointercancel → 正在写的一笔被中断（写「15」时 1 在白区能写、5 跨到黄区
 *    就断）。根治：答题页手写开启时，给 html/body 整屏加 .ink-active（CSS 里
 *    touch-action:none !important），让整屏任何落点都不触发系统手势/pointercancel。
 *    离开答题页或关手写立刻移除，其它页面滚动不受影响。
 * 4. 笔优先 + 防误触：笔在写（drawing）或抬笔后宽限期内，所有 touch 指针一律
 *    preventDefault + stopPropagation（屏幕绝不因手掌碰触而滚动/点按）；只有
 *    当前这支笔自己的 up/cancel 才结束一笔（penId 精确追踪）。
 * 5. 抬笔宽限期结束后：手指滑动恢复原生滚动逻辑（本模块手动 scrollBy + 惯性），
 *    手指点按钮 click 照常。
 * 6. 笔迹按「科目|课程|题干」指纹存 localStorage：每题独立、翻页/重进保留、隔离。
 *
 * 对外 API：PencilInk.sync(subject, lessonId, qObj)。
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
/* 只在大写模式的答题页接管；section 未显示时完全放行其它页面 */
function inLesson(){
  return !!(section && !section.classList.contains('hidden') && writeMode);
}
/* v114 · 全屏随手写输入面（ScribbleText）放行：事件 target 落在 .scribble-surface
 * （全屏透明 textarea）内时，本模块绝不 preventDefault/stopPropagation——否则
 * iPadOS「随手写」拿不到笔事件，屏幕上就写不出字、更不会就地转文字。
 * 保留旧 .scribble-box/.scribble-input 判断以兼容旧存档；canvas 其它区域照旧拦截。 */
function inScribble(e){
  var t=e && e.target;
  while(t){
    if(t.classList && (t.classList.contains('scribble-surface') ||
                       t.classList.contains('scribble-box') ||
                       t.classList.contains('scribble-input'))) return true;
    t=t.parentNode;
  }
  return false;
}
/* v111 根治跨区断笔：答题页手写开启时，给 html/body 整屏挂 .ink-active，
 * CSS 里对该 class 设 touch-action:none !important。这样连 section 之外的
 * 黄色背景（body）也不会被 iOS 判成滚动手势而发 pointercancel 打断笔迹。
 * 离开答题页/关手写立刻移除，其它页面的原生滚动完全不受影响。 */
function syncInkScope(){
  var on=inLesson();
  try{
    if(document.documentElement) document.documentElement.classList.toggle('ink-active',on);
    if(document.body) document.body.classList.toggle('ink-active',on);
  }catch(e){}
}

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
/* v134：把工具条实测高度写进 CSS 变量 --ink-bar-h。
 * 起因：横屏平板工具条折成两行（115px），而 #screen-lesson 只预留了写死的 86px，
 * → 工具条固定叠在最后一排 Fact Family 卡片上（第四张卡底部正好 671）。
 * 让页面留位跟着工具条真实高度走：单行 64px、窄屏两行 115px 都能留够；
 * 键盘展开时工具条 display:none（高度取到 0），跳过更新，沿用 kb-open 的 250px 档。 */
function reportBarHeight(){
  if(!bar||!bar.getBoundingClientRect) return;
  var de=document.documentElement;
  if(!de||!de.style||typeof de.style.setProperty!=='function'||typeof de.style.getPropertyValue!=='function') return;
  var h=Math.round(bar.getBoundingClientRect().height)||0;
  if(h>0 && de.style.getPropertyValue('--ink-bar-h')!==h+'px'){
    de.style.setProperty('--ink-bar-h', h+'px');
  }
}
function resize(){
  if(!canvas||!section) return;
  var dpr=window.devicePixelRatio||1;
  // canvas fixed 铺满视口 → 用视口尺寸，而非 section 尺寸（section 只到内容高度）
  var de=document.documentElement;
  var vw=window.innerWidth||(de&&de.clientWidth)||1;
  var vh=window.innerHeight||(de&&de.clientHeight)||1;
  var w=Math.max(1,Math.round(vw*dpr)), h=Math.max(1,Math.round(vh*dpr));
  if(canvas.width!==w||canvas.height!==h){ canvas.width=w; canvas.height=h; }
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.lineCap='round'; ctx.lineJoin='round';
  reportBarHeight();   // v134：横竖屏切换后工具条行数会变，底部留位同步跟随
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
  syncInkScope();
}

/* ---------- 指针：笔写（最高优先级）/ 手掌屏蔽 / 手指滚动 ---------- */
function onDown(e){
  if(!inLesson()) return;                      // 手写关 / 非答题页：完全放行
  if(inScribble(e)) return;                    // v113：转文字输入框内交给 iPadOS 随手写
  if(e.pointerType==='pen'){
    e.preventDefault(); e.stopPropagation();   // 笔：最高优先级，落笔即写，不触发按钮
    if(inertiaRaf){ cancelAnimationFrame(inertiaRaf); inertiaRaf=null; }
    scrollState=null;                            // 停掉手指滚动惯性
    palmRejectUntil=0;                           // 新的一笔开始，清掉旧宽限期
    drawing=true;
    activePenId=e.pointerId;                     // 精确记住这支笔
    // 不依赖 setPointerCapture：window 捕获阶段已能收到整屏事件，capture 反而在
    // 部分 iPadOS 上导致后续 move 丢失。这里只做 best-effort，失败也无所谓。
    var p=pos(e);
    cur={ color: tool==='eraser' ? '#FFFFFF' : color,
          size: tool==='eraser' ? 26 : size, pts:[p] };
    strokes.push(cur);
    drawStroke(cur);
    return;
  }
  // 非笔（touch/mouse）：笔在写 或 抬笔宽限期内 → 判为手掌
  // 关键：必须 preventDefault + stopPropagation，屏幕才不会因手掌碰触而滚动/点按
  if(palmActive()){
    e.preventDefault(); e.stopPropagation();
    scrollState=null;
    return;
  }
  if(e.pointerType==='touch' || e.pointerType==='mouse'){
    // 手指：不拦 —— 按钮 click 照常。只记录滚动起点。
    if(inertiaRaf){ cancelAnimationFrame(inertiaRaf); inertiaRaf=null; }
    scrollState={ y:e.clientY, t:performance.now(), vy:0 };
  }
}
function onMove(e){
  if(!inLesson()) return;
  if(inScribble(e)) return;                    // v113：输入框内不拦截，随手写正常工作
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
  // 手掌：笔在写 或 宽限期内 → 拦截，屏幕不动
  if(palmActive()){ e.preventDefault(); e.stopPropagation(); scrollState=null; return; }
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
  if(!inLesson()) return;
  if(inScribble(e)) return;                    // v113：输入框内不拦截
  // 笔：只有当前这支笔抬起/取消才结束一笔（手掌 up 绝不结束笔迹）
  if(e.pointerType==='pen'){
    if(drawing && e.pointerId===activePenId){
      e.preventDefault(); e.stopPropagation();
      drawing=false; activePenId=null;
      cur=null;
      palmRejectUntil=performance.now()+PALM_GRACE_MS; // 抬笔后继续屏蔽手掌
      save();                                   // 一笔结束即落盘
      // v115：把这一笔交给形状识别器（符号模式下命中会回删这组笔迹）
      if(window.ScribbleText && typeof ScribbleText.onStrokeDone==='function'){
        try{ ScribbleText.onStrokeDone(); }catch(err){}
      }
    }
    return;
  }
  // 手掌抬起：拦截，既不结束笔也不触发滚动惯性
  if(palmActive()){ e.preventDefault(); e.stopPropagation(); scrollState=null; return; }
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
    '<button type="button" class="ink-undo" title="撤销一笔笔迹">↩️</button>'+
    /* v135：转文字面板取消后，撤销/前进搬到这里。只在「转文字：开」时露出，
       省得孩子分不清「撤销一笔」和「撤销一次转文字」。 */
    '<button type="button" class="ink-txt-undo ink-txt-only" title="撤销一次转文字（回退上一步）">↶</button>'+
    '<button type="button" class="ink-txt-redo ink-txt-only" title="重做（往前一步）">↷</button>'+
    '<button type="button" class="ink-shape ink-txt-only" title="形状识别：画 ‖ × + 这类符号">✒️</button>'+
    '<button type="button" class="ink-symtoggle ink-txt-only" title="常用符号（点一下展开）">±</button>'+
    /* v135：删除键一次清干净 —— 笔迹 + 转出来的字一起删 */
    '<button type="button" class="ink-clear" title="清空本题：笔迹 + 转出来的字">🗑️</button>';
  section.appendChild(bar);
  reportBarHeight();                                   // v134：首屏就按真实高度留位
  if(window.ResizeObserver){                           // 转文字按钮等后加进来时再量一次
    try{ new ResizeObserver(reportBarHeight).observe(bar); }catch(e){}
  }
  window.addEventListener('load',reportBarHeight);
  setTimeout(reportBarHeight,300);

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
  /* v135：删除键同时清掉「转文字」写出来的字（转文字模块在就交给它统一清，
     它内部也会回调 clearStrokes，不会重复删两次）。 */
  bar.querySelector('.ink-clear').onclick=function(){
    if(window.ScribbleText && typeof window.ScribbleText.clearAll==='function'){
      try{ window.ScribbleText.clearAll(); return; }catch(e){}
    }
    clearStrokes();
  };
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

  // window 捕获阶段：抢在页面任何元素/按钮之前判断。挂 window 而非 section，
  // 这样笔落在 section 之外（黄色背景/反馈区/任何层）也能被捕获 → 整屏可写。
  window.addEventListener('pointerdown',onDown,true);
  window.addEventListener('pointermove',onMove,true);
  window.addEventListener('pointerup',onUp,true);
  window.addEventListener('pointercancel',onUp,true);
  window.addEventListener('resize',function(){ resize(); redraw(); });
  window.addEventListener('orientationchange',function(){
    setTimeout(function(){ resize(); redraw(); },250);
  });
  // 反馈区展开（解题图/翻页按钮）会改变 section 高度，画布自动跟随并重绘
  if(window.ResizeObserver){
    try{ new ResizeObserver(function(){ resize(); redraw(); }).observe(section); }catch(e){}
  }
  // v111：进出答题页由 app.js 的 show() 增删 section.hidden 控制，不经过 sync；
  // 监听 class 变化，确保整屏 touch-action 作用域随答题页显示/隐藏精确开关。
  if(window.MutationObserver){
    try{ new window.MutationObserver(function(){ syncInkScope(); }).observe(section,{attributes:true,attributeFilter:['class']}); }catch(e){}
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
    // v113：同一指纹同步切换写转文字输入框的文字（旧题落盘、新题载入）
    if(window.ScribbleText && typeof window.ScribbleText.sync==='function') window.ScribbleText.sync(next);
  }
  syncInkScope();          // v111：切到答题页时确保整屏 touch-action 生效
  fitSection(); resize(); redraw();
}

/* ---------- 对外：笔迹数据接口（v115 形状识别用） ---------- */
function strokeCount(){ return strokes.length; }
function strokesSince(i){
  var from=Math.max(0, i||0), out=[], k;
  for(k=from;k<strokes.length;k++){
    var s=strokes[k];
    out.push({ pts:(s&&s.pts)?s.pts.slice():[] });
  }
  return out;
}
/* v117：清空本题全部笔迹（转文字栏的 🗑️ 一并清掉旧版遗留笔迹） */
function clearStrokes(){
  strokes=[];
  save(); redraw();
  return true;
}
/* 抹掉第 i 笔及其后的所有笔迹（形状识别命中后调用） */
function dropSince(i){
  var from=Math.max(0, i||0);
  if(from>=strokes.length) return 0;
  var n=strokes.length-from;
  strokes.splice(from, n);
  save(); redraw();
  return n;
}

window.PencilInk={
  init:init, sync:sync,
  strokeCount:strokeCount, strokesSince:strokesSince, dropSince:dropSince,
  clearStrokes:clearStrokes
};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init);
else init();
})();
