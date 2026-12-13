/* v113 · 手写转文字（ScribbleText）—— 借 iPadOS「随手写」把笔迹直接变成系统字体文字
 *
 * 背景：iPadOS 的「随手写 / Scribble」是系统级能力，只在【真正的文本输入框】里生效：
 *  输入框获得焦点后，用 Apple Pencil 在框内书写，系统会实时把笔迹转成文字，
 *  文字字体即 iPad 系统字体（San Francisco / PingFang SC），无需任何 OCR 或联网。
 *  画在 <canvas> 上的笔迹永远不会被转换——所以这里提供一个专用输入框。
 *
 * 设计要点：
 * 1. 在答题页 #screen-lesson 内注入一个 textarea（.scribble-box），工具栏加「🅰 转文字」开关。
 *    打开即聚焦输入框，孩子直接用笔在框里写，写完文字已经在那儿了（自动转换）。
 * 2. 字体：iPad 系统字体栈；字号 = 应用基准 20px + 2 号（每号约 4px） = 28px。
 *    集中到 CSS 变量 --scribble-font-size，想再调只改一处。
 * 3. 与 pencil-ink 共存：pencil-ink 在 window 捕获阶段拦截所有笔事件以防手掌误触，
 *    若不放行会让 Scribble 完全失效。pencil-ink.js 用 inScribble() 对落在本框内的
 *    事件直接 return（不 preventDefault / 不 stopPropagation），其它区域照旧可整屏手写。
 * 4. 文本按「科目|课程|题干」同一指纹存 localStorage，翻页/重进保留，换题隔离。
 * 5. 键盘避让：visualViewport 变化时把输入框抬到软键盘上方。
 *
 * 对外 API：ScribbleText.init()、ScribbleText.sync(fp)。
 */
(function(){
'use strict';
if(window.ScribbleText) return;

var KEY='pokelearn_scribble_v1_';
var section=null, box=null, input=null, toggleBtn=null;
var fp='', open=false;

function hash(s){
  var h=5381,i;
  for(i=0;i<s.length;i++) h=((h<<5)+h)^s.charCodeAt(i);
  return (h>>>0).toString(36);
}
function keyFor(f){ return KEY+hash(f); }

function load(){
  if(!input) return;
  var txt='';
  try{ var raw=localStorage.getItem(keyFor(fp)); txt=raw||''; }catch(e){}
  if(input.value!==txt) input.value=txt;
}
function save(){
  if(!input) return;
  try{ localStorage.setItem(keyFor(fp), input.value); }catch(e){}
}

/* 软键盘弹出时把输入框抬到键盘上方；fixed 定位相对 layout viewport，
   用 visualViewport 的差值推算被键盘遮住的高度。 */
function place(){
  if(!box || !open) return;
  var kb=0;
  try{
    var vv=window.visualViewport;
    if(vv && typeof vv.height==='number'){
      kb=Math.max(0,(window.innerHeight||0)-vv.height-(vv.offsetTop||0));
    }
  }catch(e){}
  var bottom=78+kb;   // 78px = 底部工具栏高度 + 安全余量
  box.style.bottom=bottom+'px';
}

function markToggle(){
  if(!toggleBtn) return;
  toggleBtn.classList.toggle('on',open);
  toggleBtn.textContent=open?'🅰 转文字：开':'🅰 转文字';
}

/* 打开转文字框时解除整屏 touch-action:none（否则 iPadOS 随手写拿不到原生手势），
 * 关闭后由 pencil-ink 的 syncInkScope 恢复；这里同时兜底恢复。 */
function syncScope(){
  try{
    if(document.documentElement) document.documentElement.classList.toggle('scribble-open',open);
    if(document.body) document.body.classList.toggle('scribble-open',open);
  }catch(e){}
}

function setOpen(v){
  open=!!v;
  if(!box) return;
  syncScope();
  box.classList.toggle('hidden',!open);
  markToggle();
  if(open){
    place();
    load();
    try{ input.focus({preventScroll:true}); }catch(e){ try{ input.focus(); }catch(e2){} }
  }else{
    save();
    try{ input.blur(); }catch(e){}
    box.style.bottom='';
  }
}

function buildBox(){
  section=document.getElementById('screen-lesson');
  if(!section || section.getAttribute('data-scribble-ready')==='1') return;
  section.setAttribute('data-scribble-ready','1');

  box=document.createElement('div');
  box.className='scribble-box hidden';
  box.innerHTML=
    '<div class="scribble-head">'+
      '<span class="scribble-tip">✍️ 用笔在框里写 · 自动变文字</span>'+
      '<button type="button" class="scribble-clear" title="清空文字">🗑️</button>'+
      '<button type="button" class="scribble-close" title="收起">×</button>'+
    '</div>'+
    '<textarea class="scribble-input" rows="3" spellcheck="false" autocorrect="off" '+
      'autocapitalize="off" autocomplete="off" '+
      'placeholder="点这里，然后用 Apple Pencil 写字…"></textarea>';
  section.appendChild(box);
  input=box.querySelector('.scribble-input');

  if(input){
    input.addEventListener('input',save);
    input.addEventListener('blur',save);
    input.addEventListener('focus',place);
  }
  var clear=box.querySelector('.scribble-clear');
  if(clear) clear.onclick=function(){ if(input){ input.value=''; save(); input.focus(); } };
  var close=box.querySelector('.scribble-close');
  if(close) close.onclick=function(){ setOpen(false); };
}

function buildToggle(){
  // 优先并入 pencil-ink 的工具栏；若工具栏尚未生成则自建一个浮动按钮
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
  if(!section){ buildBox(); }
  if(!section) return;
  if(toggleBtn) return;
  buildToggle();
  if(window.visualViewport){
    try{ window.visualViewport.addEventListener('resize',place); }catch(e){}
  }
  window.addEventListener('resize',place);
  // 掌上 pencil-ink 可能后于本模块初始化：延迟再挂一次开关，确保并进工具栏
  setTimeout(function(){
    if(!toggleBtn || toggleBtn.className.indexOf('standalone')>=0){
      if(toggleBtn && toggleBtn.parentNode) toggleBtn.parentNode.removeChild(toggleBtn);
      toggleBtn=null; buildToggle(); place();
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

window.ScribbleText={ init:init, sync:sync };
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init);
else init();
})();
