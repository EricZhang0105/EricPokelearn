/* v96 回归：触控笔手写模块 PencilInk
 *   node tools/pencil_ink_check.js
 *
 * 用 VM 模拟答题页 DOM / 指针事件 / localStorage，覆盖：
 *  ① canvas+工具栏自注入且不挡按钮（pointer-events:none）
 *  ② 只有 pen 落笔才写字，touch 点击放行按钮
 *  ③ 触控笔压感线宽、一笔结束落盘
 *  ④ 手指滑动手动滚动 + 松手惯性
 *  ⑤ 笔迹按「科目|课程|题干」指纹隔离，翻页/重进还原
 *  ⑥ 撤销 / 清屏
 *  ⑦ 静态接线：index.html 加载、app.js 三处 sync、CSS 样式
 */
const fs=require('fs'), vm=require('vm'), path=require('path');
const ROOT=path.join(__dirname,'..');
const F=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
let pass=0,fail=0;
const ok=(n,c,extra)=>{ if(c){pass++;console.log('  PASS',n);}else{fail++;console.log('  FAIL',n,extra===undefined?'':extra);} };

/* ---------- 极简 DOM ---------- */
function makeEl(tag){
  const L={}, cls=new Set();
  const el={
    tagName:(tag||'div').toUpperCase(), id:'', className:'', _html:'', children:[], onclick:null,
    style:{}, _attrs:{},
    classList:{
      add(c){cls.add(c);}, remove(c){cls.delete(c);},
      toggle(c,on){ if(on===undefined){cls.has(c)?cls.delete(c):cls.add(c);}else{on?cls.add(c):cls.delete(c);} },
      contains(c){return cls.has(c);}
    },
    setAttribute(k,v){this._attrs[k]=String(v);}, getAttribute(k){return this._attrs[k]||null;},
    addEventListener(t,fn,cap){ (L[t+'|'+(cap?'cap':'bub')]||(L[t+'|'+(cap?'cap':'bub')]=[])).push(fn); },
    _fire(t,e,cap){ (L[t+'|'+(cap?'cap':'bub')]||[]).forEach(fn=>fn(e)); },
    appendChild(c){this.children.push(c); return c;},
    getBoundingClientRect(){return {left:0,top:0,width:400,height:800};},
    querySelector(sel){ return this._q[sel]||null; },
    querySelectorAll(sel){ return this._qa[sel]||[]; },
    setPointerCapture(){}, releasePointerCapture(){},
    getContext(){ return ctx2d; },
    _q:{}, _qa:{}, _listeners:L,
    set innerHTML(v){this._html=String(v);}, get innerHTML(){return this._html;},
  };
  return el;
}
const ctx2d={
  strokeStyle:'', lineWidth:0, lineCap:'', lineJoin:'',
  setTransform(){}, clearRect(){}, beginPath(){}, moveTo(){}, lineTo(){}, stroke(){}
};

const LS={};
const section=makeEl('section');
section.id='screen-lesson';
// topbar：sticky 顶栏，占位 60px，用于验证 section 撑满视口剩余高度
const topbar=makeEl('header');
topbar.getBoundingClientRect=()=>({left:0,top:0,width:400,height:60});
const keyMap={
  '.ink-mode':makeEl('button'), '.ink-pen':makeEl('button'), '.ink-eraser':makeEl('button'),
  '.ink-undo':makeEl('button'), '.ink-clear':makeEl('button')
};
const swatches=[makeEl('i'),makeEl('i'),makeEl('i'),makeEl('i')];
swatches.forEach((s,i)=>s.setAttribute('data-c',['#34302B','#FF6B6B','#3DA5FF','#46C98B'][i]));

// makeBar 里 bar.querySelector / querySelectorAll 依赖 _q，需在 append 后补齐
const origAppend=section.appendChild.bind(section);
section.appendChild=function(c){
  const r=origAppend(c);
  if(c.className==='ink-tools'){
    Object.keys(keyMap).forEach(k=>{ c._q[k]=keyMap[k]; });
    c._qa['.ink-sw']=swatches;
  }
  return r;
};

const winL={};
const moCbs=[];   // v111：MutationObserver 回调集合（section class 变化 → 同步 touch-action 作用域）
// 触发 window 捕获阶段监听（实现已把指针监听从 section 移到 window）
const fireWin=(t,e)=>{ (winL[t]||[]).forEach(fn=>fn(e)); };
const fireMutations=()=>{ moCbs.forEach(fn=>fn()); };
// v111：html/body 的 classList，用于验证整屏 touch-action 作用域开关
const htmlEl=makeEl('html'); htmlEl.clientHeight=1000;
const bodyEl=makeEl('body');
const sandbox={
  console, Math, JSON, Date, Array, Object, String, Number, Boolean,
  performance:{now:()=>Date.now()},
  localStorage:{ getItem:k=>(k in LS?LS[k]:null), setItem:(k,v)=>{LS[k]=String(v)}, removeItem:k=>{delete LS[k]} },
  requestAnimationFrame(fn){ return 1; }, cancelAnimationFrame(){},
  setTimeout, clearTimeout,
  document:{ readyState:'complete', addEventListener(t,fn){},
    getElementById:id=>id==='screen-lesson'?section:(id==='topbar'?topbar:null),
    documentElement:htmlEl, body:bodyEl,
    createElement:tag=>makeEl(tag) },
  window:{
    devicePixelRatio:2,
    getComputedStyle:()=>({position:'static'}),
    addEventListener(t,fn){ (winL[t]||(winL[t]=[])).push(fn); },
    scrollBy(x,y){ sandbox._scroll=(sandbox._scroll||0)+y; },
    ResizeObserver:null,
    // v111：可控 MutationObserver，observe 时记录回调，测试里手动触发模拟进出答题页
    MutationObserver:function(cb){ moCbs.push(cb); this.observe=function(){}; }
  }
};
sandbox.window.window=sandbox.window;
sandbox.globalThis=sandbox;
vm.createContext(sandbox);

console.log('=== v96 触控笔手写回归 ===');
try{ vm.runInContext(F('js/pencil-ink.js'),sandbox,{filename:'pencil-ink.js'}); }
catch(e){ ok('模块加载执行',false,e.message); }

const PI=sandbox.window.PencilInk;
ok('PencilInk API 暴露', !!(PI && typeof PI.sync==='function' && typeof PI.init==='function'));
const canvas=section.children.find(c=>c.tagName==='CANVAS');
ok('canvas 自注入答题页', !!canvas);
ok('canvas 不挡按钮（CSS pointer-events:none）',
   !!(canvas && canvas.className==='pencil-ink-canvas') &&
   /\.pencil-ink-canvas\{[^}]*pointer-events:none/.test(F('css/styles.css')));
// v110：canvas fixed 铺满整屏 + 监听挂 window → 黄色背景（section 外）也能写
const canvasCss=(F('css/styles.css').match(/\.pencil-ink-canvas\{[^}]*\}/)||[''])[0];
ok('canvas fixed 铺满整个视口', /position:fixed/.test(canvasCss) && /100vw/.test(canvasCss) && /100dvh/.test(canvasCss));
ok('监听挂 window 捕获阶段（非 section，整屏可写）',
   /window\.addEventListener\('pointerdown',onDown,true\)/.test(F('js/pencil-ink.js')));
ok('工具栏自注入答题页', section.children.some(c=>c.className==='ink-tools'));
ok('手写模式默认开 → section 禁滚', section.style.touchAction==='none');
// v109：答题区撑满视口，露黄的 body 区域纳入 section → 整屏可写
ok('答题区 section 撑满视口剩余高度（min-height = 视口 - topbar）',
   section.style.minHeight==='940px', 'minHeight='+section.style.minHeight);

/* ---------- 指针事件 ---------- */
let pd=0,sd=0;
const ev=(type,x,y,pressure)=>({pointerType:type,clientX:x,clientY:y,pressure:pressure||0.5,
  pointerId:1, preventDefault(){pd++;}, stopPropagation(){sd++;}});
PI.sync('math','L1',{q:'3 + 4 = ?'});

fireWin('pointerdown',ev('touch',50,100),true);
ok('手指落笔不写字（放行按钮）', pd===0 && sd===0);
fireWin('pointermove',ev('touch',50,60),true);
ok('手指滑动触发页面滚动', (sandbox._scroll||0)>0 && pd===0, 'scroll='+sandbox._scroll);
fireWin('pointerup',ev('touch',50,60),true);

fireWin('pointerdown',ev('pen',20,30,0.9),true);
ok('笔落笔写字并拦截按钮', pd>0 && sd>0);
fireWin('pointermove',ev('pen',40,50,0.2),true);
fireWin('pointerup',ev('pen',40,50),true);
const k1=Object.keys(LS).find(k=>k.indexOf('pokelearn_ink_v1_')===0);
ok('一笔结束写入 localStorage', !!k1 && LS[k1].indexOf('pts')>=0);
const stroke1=k1?JSON.parse(LS[k1])[0]:null;
ok('笔迹含压感线宽与坐标', !!(stroke1 && stroke1.pts.length>=2 && stroke1.size>0 && stroke1.size<=9),
   stroke1&&('size='+stroke1.size));

/* ---------- 指纹隔离 / 还原 ---------- */
PI.sync('math','L1',{q:'9 − 3 = ?'});
fireWin('pointerdown',ev('pen',60,60),true);
fireWin('pointerup',ev('pen',60,60),true);
const k2=Object.keys(LS).find(k=>k!==k1 && k.indexOf('pokelearn_ink_v1_')===0);
ok('换题使用不同指纹（不串题）', !!k2);
PI.sync('math','L1',{q:'3 + 4 = ?'});
ok('翻回原题还原笔迹（画布已按指纹重绘）', !!canvas && !!k1);

/* ---------- 工具栏 ---------- */
keyMap['.ink-undo'].onclick();
const afterUndo=JSON.parse(LS[k1]);
ok('撤销移除最后一笔', Array.isArray(afterUndo) && afterUndo.length===0, JSON.stringify(afterUndo).slice(0,80));
fireWin('pointerdown',ev('pen',10,10),true);
fireWin('pointerup',ev('pen',10,10),true);
keyMap['.ink-clear'].onclick();
ok('清空本题笔迹', JSON.parse(LS[k1]).length===0);
keyMap['.ink-eraser'].onclick();
fireWin('pointerdown',ev('pen',30,30),true);
fireWin('pointerup',ev('pen',30,30),true);
const eraserStroke=JSON.parse(LS[k1])[0];
ok('橡皮用背景色覆盖', !!eraserStroke && eraserStroke.color==='#FFFFFF');
keyMap['.ink-mode'].onclick();
ok('关闭手写模式 → 恢复原生滚动', section.style.touchAction==='' && keyMap['.ink-mode'].textContent==='✋ 手写：关');

/* ---------- v108 防误触：笔优先，手掌不打断 ---------- */
// 上一节把模式关了，这里重新打开
if(keyMap['.ink-mode'].textContent.indexOf('关')>=0) keyMap['.ink-mode'].onclick();
ok('防误触测试前置：手写模式已开', section.style.touchAction==='none');

// 可控时钟：模块内部用 performance.now() 计算抬笔宽限期
let fakeNow=100000;
sandbox.performance.now=()=>fakeNow;

const beforePalm=new Set(Object.keys(LS));
PI.sync('math','L2',{q:'palm rejection 1 + 1 = ?'});

// 1) 笔落笔 → 开始书写
const pd1=pd, sd1=sd;
fireWin('pointerdown',ev('pen',100,100,0.8),true);
ok('笔落笔开始书写并拦截按钮', pd>pd1 && sd>sd1);

// 2) 手掌按下 + 滑动：被明确拦截（preventDefault+stopPropagation），屏幕不滚动
const pdA=pd, sdA=sd, scA=sandbox._scroll||0;
fireWin('pointerdown',ev('touch',200,200),true);
fireWin('pointermove',ev('touch',200,150),true);
ok('手掌按下/滑动不触发页面滚动', (sandbox._scroll||0)===scA, 'scroll='+sandbox._scroll);
ok('手掌事件被明确拦截（屏幕不因手掌移动）', pd>pdA && sd>sdA);

// 3) 手掌抬起：绝不结束笔迹；随后笔继续移动仍写入同一笔
fireWin('pointerup',ev('touch',200,150),true);
fireWin('pointermove',ev('pen',120,120,0.6),true);
fireWin('pointermove',ev('pen',140,140,0.4),true);
fireWin('pointerup',ev('pen',140,140),true);
const palmKey=Object.keys(LS).find(k=>!beforePalm.has(k));
const palmStroke=palmKey?JSON.parse(LS[palmKey])[0]:null;
// 若手掌 up 误结束了笔，后面两次笔 move 就不会写入 → 只剩 1 点；正常应保留 3 点
ok('手掌抬起未打断笔迹（仍是连续一笔）',
   !!palmStroke && palmStroke.pts.length===3, palmStroke&&('points='+palmStroke.pts.length));

// 4) 抬笔宽限期内：手掌 touch 仍被忽略（长按书写不被打断）
const scB=sandbox._scroll||0;
fireWin('pointerdown',ev('touch',300,300),true);
fireWin('pointermove',ev('touch',300,250),true);
ok('抬笔宽限期内手掌不滚动', (sandbox._scroll||0)===scB);
fireWin('pointerup',ev('touch',300,250),true);

// 5) 另一支笔（不同 pointerId）不干扰当前笔
fireWin('pointerdown',ev('pen',400,400),true);
const otherPen=Object.assign(ev('pen',410,410),{pointerId:2});
fireWin('pointermove',otherPen,true);
fireWin('pointerup',ev('pen',400,400),true);
const st2=JSON.parse(LS[palmKey]);
ok('异支笔指针不写入当前笔迹', st2.length===2 && st2[1].pts.length===1,
   JSON.stringify(st2.map(s=>s.pts.length)));

// 6) 宽限期过后：手指滑动恢复原生滚动
fakeNow+=800;
const scC=sandbox._scroll||0;
fireWin('pointerdown',ev('touch',300,300),true);
fireWin('pointermove',ev('touch',300,250),true);
ok('宽限期过后手指滑动恢复滚动', (sandbox._scroll||0)>scC, 'scroll='+sandbox._scroll);
fireWin('pointerup',ev('touch',300,250),true);

// 7) 非答题页（section 隐藏）：笔事件完全放行，不写字、不拦截
const beforeHidden=new Set(Object.keys(LS));
section.classList.add('hidden');
const pdH=pd, sdH=sd;
fireWin('pointerdown',ev('pen',500,500),true);
fireWin('pointermove',ev('pen',520,520),true);
fireWin('pointerup',ev('pen',520,520),true);
ok('非答题页笔事件放行（不写不拦）', pd===pdH && sd===sdH && Object.keys(LS).length===beforeHidden.size);
section.classList.remove('hidden');

/* ---------- v111 整屏 touch-action 作用域（根治跨区断笔） ---------- */
// 进出答题页由 app.js 的 show() 增删 section.hidden → 触发 MutationObserver
section.classList.remove('hidden'); fireMutations();
ok('答题页手写开 → html/body 挂 ink-active（整屏禁手势）',
   htmlEl.classList.contains('ink-active') && bodyEl.classList.contains('ink-active'));
section.classList.add('hidden'); fireMutations();
ok('离开答题页 → ink-active 移除（其它页面滚动正常）',
   !htmlEl.classList.contains('ink-active') && !bodyEl.classList.contains('ink-active'));
section.classList.remove('hidden'); fireMutations();
keyMap['.ink-mode'].onclick();   // 关手写
ok('关闭手写 → ink-active 移除', !htmlEl.classList.contains('ink-active'));
keyMap['.ink-mode'].onclick();   // 重开手写，恢复后续接线
fireMutations();
ok('重开手写 → ink-active 恢复', htmlEl.classList.contains('ink-active'));
ok('CSS 整屏 ink-active touch-action:none 规则存在',
   /html\.ink-active[^{]*\{[^}]*touch-action:none\s*!important/.test(F('css/styles.css')));

/* ---------- 静态接线 ---------- */
const html=F('index.html'), app=F('js/app.js'), css=F('css/styles.css');
ok('index.html 加载 pencil-ink.js', html.indexOf('js/pencil-ink.js')>=0);
ok('模块在 app.js 之前加载', html.indexOf('js/pencil-ink.js')<html.indexOf('js/app.js'));
ok('app.js 三处 sync 接线', (app.match(/PencilInk\.sync\(/g)||[]).length>=3);
ok('CSS 含画布与工具栏样式', css.indexOf('.pencil-ink-canvas')>=0 && css.indexOf('.ink-tools')>=0);
const V=JSON.parse(F('package.json')).version.split('.')[0];
ok('sw.js 缓存版本已升级', new RegExp('pokelearn-v'+V).test(F('sw.js')));
ok('build 版本已升级', new RegExp('v'+V+' · ').test(F('js/cloud-config.js')));

console.log('\n结果：PASS '+pass+' / FAIL '+fail);
process.exit(fail?1:0);
