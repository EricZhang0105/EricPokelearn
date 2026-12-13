/* v113 回归：手写转文字模块 ScribbleText（借 iPadOS 随手写）
 *   node tools/scribble_text_check.js
 *
 * 覆盖：
 *  ① 真 textarea 注入答题页、工具栏开关并入、默认收起
 *  ② 点开 → 聚焦输入框、scribble-open 解除整屏 touch-action:none
 *  ③ 字体为 iPad 系统字体栈、字号 = 基准 20px + 2 号（28px）
 *  ④ 文本按指纹存 localStorage，换题落盘旧题/载入新题
 *  ⑤ 清空按钮、关闭时落盘
 *  ⑥ pencil-ink 对框内事件放行 inScribble；sync 转发指纹（源码断言）
 *  ⑦ index.html 加载顺序：pencil-ink → scribble-text → app.js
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
    tagName:(tag||'div').toUpperCase(), id:'', value:'', type:'',
    textContent:'', children:[], parentNode:null,
    style:{}, _q:{}, _qa:{}, _listeners:L,
    get className(){ return Array.from(cls).join(' '); },
    set className(v){ cls.clear(); String(v||'').split(/\s+/).filter(Boolean).forEach(c=>cls.add(c)); },
    classList:{
      add(c){cls.add(c);}, remove(c){cls.delete(c);},
      toggle(c,on){ if(on===undefined){cls.has(c)?cls.delete(c):cls.add(c);}else{on?cls.add(c):cls.delete(c);} },
      contains(c){return cls.has(c);}
    },
    setAttribute(k,v){this['_a_'+k]=String(v);}, getAttribute(k){return this['_a_'+k]||null;},
    addEventListener(t,fn){ (L[t]||(L[t]=[])).push(fn); },
    _fire(t){ (L[t]||[]).forEach(fn=>fn()); },
    appendChild(c){ c.parentNode=this; this.children.push(c); return c; },
    removeChild(c){ const i=this.children.indexOf(c); if(i>=0)this.children.splice(i,1); c.parentNode=null; },
    focus(){ this._focused=true; }, blur(){ this._focused=false; },
    querySelector(sel){ return this._q[sel]||null; },
    querySelectorAll(sel){ return this._qa[sel]||[]; },
    set innerHTML(v){ this._html=String(v); }, get innerHTML(){ return this._html||''; }
  };
  return el;
}

const LS={};
const section=makeEl('section'); section.id='screen-lesson';
const inkBar=makeEl('div'); inkBar.className='ink-tools';
section.appendChild(inkBar);

const inputEl=makeEl('textarea'); inputEl.className='scribble-input';
const clearEl=makeEl('button'); clearEl.className='scribble-clear';
const closeEl=makeEl('button'); closeEl.className='scribble-close';
let boxEl=null;
const origAppend=section.appendChild.bind(section);
section.appendChild=function(c){
  const r=origAppend(c);
  if(c.className.indexOf('scribble-box')>=0){
    boxEl=c;
    c._q['.scribble-input']=inputEl;
    c._q['.scribble-clear']=clearEl;
    c._q['.scribble-close']=closeEl;
  }
  return r;
};

let toggleEl=null;
function newButton(){ const b=makeEl('button'); return b; }
inkBar.appendChild=function(c){ c.parentNode=this; this.children.push(c); if(c.className.indexOf('ink-scribble-toggle')>=0) toggleEl=c; return c; };

const htmlEl=makeEl('html'); htmlEl.clientHeight=1000;
const bodyEl=makeEl('body');
const timeouts=[];
const sandbox={
  console, Math, JSON, Date, Array, Object, String, Number, Boolean,
  localStorage:{ getItem:k=>(k in LS?LS[k]:null), setItem:(k,v)=>{LS[k]=String(v)}, removeItem:k=>{delete LS[k]} },
  setTimeout(fn){ timeouts.push(fn); return 1; }, clearTimeout(){},
  document:{
    readyState:'complete',
    addEventListener(t,fn){},
    getElementById:id=>id==='screen-lesson'?section:null,
    documentElement:htmlEl, body:bodyEl,
    createElement:tag=>makeEl(tag),
    querySelector:sel=>sel==='.ink-tools'?inkBar:null,
    getElementsByTagName:()=>[]
  },
  window:{
    innerHeight:1000, visualViewport:null,
    addEventListener(t,fn){},
  }
};
sandbox.window.window=sandbox.window;
sandbox.globalThis=sandbox;
vm.createContext(sandbox);

console.log('=== v113 手写转文字回归 ===');
try{ vm.runInContext(F('js/scribble-text.js'),sandbox,{filename:'scribble-text.js'}); }
catch(e){ ok('模块加载执行',false,e.message); }

const ST=sandbox.window.ScribbleText;
ok('ScribbleText API 暴露', !!(ST && typeof ST.sync==='function' && typeof ST.init==='function'));
ok('textarea 注入答题页', !!boxEl && !!inputEl && boxEl.querySelector('.scribble-input')===inputEl);
ok('工具栏开关并入 ink-tools', !!toggleEl);
ok('默认收起', boxEl.classList.contains('hidden'));

/* 字号 / 字体 */
const css=F('css/styles.css');
ok('字体为 iPad 系统字体栈', /--scribble-font:\s*-apple-system/.test(css) && /PingFang SC/.test(css));
ok('字号 = 基准 20px + 2 号 = 28px', /--scribble-font-size:\s*28px/.test(css) && /基准 20px \+ 2 号/.test(css));

/* 打开 */
if(toggleEl) toggleEl.onclick();
ok('点开关 → 框显示', !boxEl.classList.contains('hidden'));
ok('打开 → html/body 挂 scribble-open', htmlEl.classList.contains('scribble-open') && bodyEl.classList.contains('scribble-open'));
ok('打开 → 输入框聚焦', inputEl._focused===true);
ok('CSS scribble-open 覆盖 ink-active 的 touch-action',
   /html\.ink-active\.scribble-open[^{]*\{[^}]*touch-action:auto\s*!important/.test(css));

/* 文本按指纹落盘 */
ST.sync('math|L1|3 + 4 = ?');
inputEl.value='15'; inputEl._fire('input');
const sk=Object.keys(LS).find(k=>LS[k]==='15' && k.indexOf('pokelearn_scribble_v1_')===0);
ok('文字按指纹写入 localStorage', !!sk, sk||JSON.stringify(LS));

/* 换题 */
ST.sync('math|L1|9 − 3 = ?');
ok('换题输入框清空', inputEl.value==='');
inputEl.value='6'; inputEl._fire('input');
ST.sync('math|L1|3 + 4 = ?');
ok('翻回旧题还原文字', inputEl.value==='15', 'got='+inputEl.value);

/* 清空按钮 */
if(clearEl) clearEl.onclick();
ok('清空按钮清空文字并落盘', inputEl.value==='' && LS[sk]==='');

/* 关闭 */
inputEl.value='done'; if(toggleEl) toggleEl.onclick();
ok('关闭 → 框隐藏', boxEl.classList.contains('hidden'));
ok('关闭 → 移除 scribble-open（恢复整屏手写）', !htmlEl.classList.contains('scribble-open'));

/* pencil-ink 放行 + 转发指纹（源码断言） */
const ink=F('js/pencil-ink.js');
ok('pencil-ink 三处事件均调用 inScribble 放行',
   (ink.match(/if\(inScribble\(e\)\) return;/g)||[]).length>=3);
ok('inScribble 识别 .scribble-box / .scribble-input',
   /classList\.contains\('scribble-box'\)/.test(ink) && /classList\.contains\('scribble-input'\)/.test(ink));
ok('pencil-ink.sync 转发指纹给 ScribbleText', /ScribbleText\.sync\(next\)/.test(ink));

/* 加载顺序 */
const html=F('index.html');
ok('index.html: pencil-ink → scribble-text → app.js',
   html.indexOf('pencil-ink.js')<html.indexOf('scribble-text.js') &&
   html.indexOf('scribble-text.js')<html.indexOf('js/app.js'));

console.log('\n结果：PASS '+pass+' / FAIL '+fail);
process.exit(fail?1:0);
