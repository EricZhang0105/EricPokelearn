/* v114 回归：全屏随手写转文字 ScribbleText（笔落哪里，字就在那里变系统字体）
 *   node tools/scribble_text_check.js
 *
 * 覆盖：
 *  ① 注入全屏可编辑纸 .scribble-surface（contenteditable），不再有输入框
 *  ② 纸按视口预铺 .sp-line 空行（就地落位的前提）
 *  ③ 字体系 iPad 系统字体栈，字号 = 基准 20px + 2 号 = 28px
 *  ④ 落笔定位：笔尖 y → 就近行；笔尖 x → 该行 padding-left；插入符落到该行
 *  ⑤ 逐行文字 + 偏移按指纹存 localStorage，换题隔离 / 翻回还原
 *  ⑥ 清空、关闭落盘、scribble-open 作用域开关
 *  ⑦ 触摸透传源码断言 + pencil-ink 放行 / 指纹转发 + index.html 加载顺序
 */
const fs=require('fs'), vm=require('vm'), path=require('path');
const ROOT=path.join(__dirname,'..');
const F=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
let pass=0,fail=0;
const ok=(n,c,extra)=>{ if(c){pass++;console.log('  PASS',n);}else{fail++;console.log('  FAIL',n,extra===undefined?'':extra);} };

/* ---------- 极简 DOM ---------- */
const LH=41;
function makeEl(tag){
  const L={}, cls=new Set();
  const el={
    tagName:(tag||'div').toUpperCase(), id:'', type:'', _text:'',
    children:[], parentNode:null, clientHeight:900,
    style:{}, _q:{}, _listeners:L,
    get className(){ return Array.from(cls).join(' '); },
    set className(v){ cls.clear(); String(v||'').split(/\s+/).filter(Boolean).forEach(c=>cls.add(c)); },
    classList:{
      add(c){cls.add(c);}, remove(c){cls.delete(c);},
      toggle(c,on){ if(on===undefined){cls.has(c)?cls.delete(c):cls.add(c);}else{on?cls.add(c):cls.delete(c);} },
      contains(c){return cls.has(c);}
    },
    get textContent(){ return this._text; },
    set textContent(v){ this._text=String(v).split('\u200b').join(''); this.children=[]; },
    setAttribute(k,v){this['_a_'+k]=String(v);}, getAttribute(k){return this['_a_'+k]||null;},
    addEventListener(t,fn){ (L[t]||(L[t]=[])).push(fn); },
    _fire(t,e){ (L[t]||[]).slice().forEach(fn=>fn(e||{})); },
    appendChild(c){ if(!c) return null; c.parentNode=this; this.children.push(c); return c; },
    removeChild(c){ const i=this.children.indexOf(c); if(i>=0)this.children.splice(i,1); c.parentNode=null; },
    focus(){ this._focused=true; }, blur(){ this._focused=false; },
    click(){ if(typeof this.onclick==='function') this.onclick(); },
    contains(c){ let n=c; while(n){ if(n===this) return true; n=n.parentNode; } return false; },
    querySelector(sel){ return this._q[sel]||null; },
    querySelectorAll(sel){ return this._qa[sel]||[]; },
    getBoundingClientRect(){
      if(this.parentNode && this.parentNode.children){
        const i=this.parentNode.children.indexOf(this);
        if(i>=0 && this.classList.contains('sp-line'))
          return {top:i*LH,bottom:i*LH+LH,left:0,right:360,width:360,height:LH};
      }
      return {top:0,bottom:this.clientHeight,left:0,right:360,width:360,height:this.clientHeight};
    },
    set innerHTML(v){ this._html=String(v); }, get innerHTML(){ return this._html||''; }
  };
  return el;
}

const LS={};
const section=makeEl('section'); section.id='screen-lesson';
const inkBar=makeEl('div'); inkBar.className='ink-tools';
section.appendChild(inkBar);

let paperEl=null, miniEl=null;
const clearEl=makeEl('button'); clearEl.className='scribble-clear';
const closeEl=makeEl('button'); closeEl.className='scribble-close';
const origAppend=section.appendChild.bind(section);
section.appendChild=function(c){
  const r=origAppend(c);
  if(c.className.indexOf('scribble-surface')>=0) paperEl=c;
  if(c.className.indexOf('scribble-mini')>=0){
    miniEl=c;
    c._q['.scribble-clear']=clearEl;
    c._q['.scribble-close']=closeEl;
  }
  return r;
};

let toggleEl=null;
inkBar.appendChild=function(c){ c.parentNode=this; this.children.push(c); if(c.className.indexOf('ink-scribble-toggle')>=0) toggleEl=c; return c; };

const htmlEl=makeEl('html');
const bodyEl=makeEl('body');
const timeouts=[];
let lastRange=null, lastSelection=null;
const sandbox={
  console, Math, JSON, Date, Array, Object, String, Number, Boolean, parseFloat, parseInt, isNaN,
  localStorage:{ getItem:k=>(k in LS?LS[k]:null), setItem:(k,v)=>{LS[k]=String(v)}, removeItem:k=>{delete LS[k]} },
  setTimeout(fn){ timeouts.push(fn); return 1; }, clearTimeout(){},
  document:{
    readyState:'complete',
    addEventListener(t,fn){},
    getElementById:id=>id==='screen-lesson'?section:null,
    documentElement:htmlEl, body:bodyEl,
    createElement:tag=>makeEl(tag),
    createRange(){
      const r={ el:null, collapsed:false,
        selectNodeContents(e){ this.el=e; }, collapse(){ this.collapsed=true; } };
      lastRange=r; return r;
    },
    querySelector:sel=>sel==='.ink-tools'?inkBar:null,
    getElementsByTagName:()=>[],
    elementFromPoint:()=>null
  },
  window:{
    innerHeight:1000, visualViewport:null, scrollBy(){},
    addEventListener(t,fn){},
    getSelection(){
      lastSelection={ ranges:[], removeAllRanges(){ this.ranges=[]; }, addRange(r){ this.ranges.push(r); } };
      return lastSelection;
    }
  }
};
sandbox.window.window=sandbox.window;
sandbox.globalThis=sandbox;
vm.createContext(sandbox);

console.log('=== v114 全屏随手写转文字回归（就地转系统字体）===');
try{ vm.runInContext(F('js/scribble-text.js'),sandbox,{filename:'scribble-text.js'}); }
catch(e){ ok('模块加载执行',false,e.message); }

const ST=sandbox.window.ScribbleText;
ok('ScribbleText API 暴露', !!(ST && typeof ST.sync==='function' && typeof ST.init==='function'));
ok('注入全屏可编辑纸（div / contenteditable，不再是输入框）',
   !!paperEl && paperEl.tagName==='DIV' &&
   paperEl.classList.contains('scribble-surface') &&
   !paperEl.classList.contains('scribble-input') &&
   paperEl.getAttribute('contenteditable')==='true');
ok('纸按视口预铺 .sp-line 空行', paperEl.children.length>=8 &&
   paperEl.children.every(l=>l.classList.contains('sp-line')));
ok('工具栏开关并入 ink-tools', !!toggleEl);
ok('默认收起', paperEl.classList.contains('hidden') && miniEl.classList.contains('hidden'));

/* 字体 / 字号 / 纸的视觉 */
const css=F('css/styles.css');
ok('字体为 iPad 系统字体栈', /--scribble-font:\s*-apple-system/.test(css) && /PingFang SC/.test(css));
ok('字号 = 基准 20px + 2 号 = 28px', /--scribble-font-size:\s*28px/.test(css) && /基准 20px \+ 2 号/.test(css));
ok('纸铺满视口 + 背景透明 + 无边框/占位（不是输入框长相）',
   /\.scribble-surface\{[^}]*position:fixed[^}]*inset:0[^}]*border:0[^}]*background:transparent/.test(css));
ok('空行有稳定行高（插入符可逐行落位）', /\.sp-line\{[^}]*min-height:var\(--scribble-line\)/.test(css));
ok('scribble-open 覆盖 ink-active 的 touch-action',
   /html\.ink-active\.scribble-open[^{]*\{[^}]*touch-action:auto\s*!important/.test(css));

/* 打开 */
if(toggleEl) toggleEl.click();
ok('点开关 → 纸显示', !paperEl.classList.contains('hidden'));
ok('打开 → 迷你控件显示', !miniEl.classList.contains('hidden'));
ok('打开 → html/body 挂 scribble-open', htmlEl.classList.contains('scribble-open') && bodyEl.classList.contains('scribble-open'));
ok('打开 → 纸聚焦', paperEl._focused===true);

/* 落笔定位：就地 */
ST.sync('math|L1|3 + 4 = ?');            /* 先定题，写字才落到这道题的存档里 */
paperEl._fire('pointerdown',{pointerType:'pen',clientX:120,clientY:200,target:paperEl});
const line4=paperEl.children[4];
ok('笔尖 y → 就近行（第 5 行）', !!lastRange && lastRange.el===line4);
ok('笔尖 x → 该行 padding-left（就地横坐标）', String(line4.style.paddingLeft)==='120px', line4.style.paddingLeft);
ok('插入符已 collapse 到该行末尾', !!lastRange && lastRange.collapsed===true);
ok('插入符已写入 selection', !!lastSelection && lastSelection.ranges.length===1);

/* 写字：模拟 iPadOS 随手写把笔迹换成文字 */
line4.textContent='\u200b15';
paperEl._fire('input');
const keys=Object.keys(LS).filter(k=>k.indexOf('pokelearn_scribble_v1_')===0);
const saved=keys.find(k=>{ try{ return (JSON.parse(LS[k])||[]).some(r=>r.t==='15'); }catch(e){ return false; } });
let parsed=null; try{ parsed=JSON.parse(LS[saved]||'[]'); }catch(e){}
ok('文字按指纹写入 localStorage', !!saved && Array.isArray(parsed) && parsed.some(r=>r.t==='15' && r.i===4));
ok('横坐标一并存档', !!parsed && parsed.some(r=>r.t==='15' && Number(r.p)===120));

/* 换题隔离 */
ST.sync('math|L1|9 − 3 = ?');
ok('换题 → 纸清空', paperEl.children.every(l=>l.textContent===''));
ok('换题 → 旧行横坐标清空', String(paperEl.children[4].style.paddingLeft||'')==='');

/* 翻回还原 */
ST.sync('math|L1|3 + 4 = ?');
ok('翻回旧题 → 文字还原到原来那一行', paperEl.children[4].textContent==='15', paperEl.children[4].textContent);
ok('翻回旧题 → 横向偏移还原', String(paperEl.children[4].style.paddingLeft)==='120px', paperEl.children[4].style.paddingLeft);

/* 清空 */
clearEl.click();
ok('清空按钮 → 所有行清空', paperEl.children.every(l=>l.textContent===''));
ok('清空按钮 → 落盘为空', LS[saved]==='[]', LS[saved]);

/* 关闭 */
paperEl._fire('pointerdown',{pointerType:'pen',clientX:40,clientY:80,target:paperEl});
paperEl.children[1].textContent='\u200bok';
paperEl._fire('input');
if(toggleEl) toggleEl.click();
ok('关闭 → 纸隐藏', paperEl.classList.contains('hidden'));
ok('关闭 → 移除 scribble-open（恢复整屏手写）', !htmlEl.classList.contains('scribble-open'));

/* 源码断言 */
const src=F('js/scribble-text.js');
ok('触摸透传：临时 pointer-events:none + elementFromPoint',
   /pointerEvents='none'/.test(src) && /document\.elementFromPoint/.test(src));
ok('触摸透传：抬手合成 click', /function dispatchClick/.test(src) && /el\.click\(\)/.test(src));
ok('单指滑动透传滚动窗口', /window\.scrollBy/.test(src) && /onTouchMove/.test(src));
ok('笔事件走 placeCaret 就地定位', /pointerType==='pen'/.test(src) && /placeCaret\(e\.clientX,e\.clientY\)/.test(src));
const ink=F('js/pencil-ink.js');
ok('pencil-ink 三处事件均调用 inScribble 放行',
   (ink.match(/if\(inScribble\(e\)\) return;/g)||[]).length>=3);
ok('inScribble 识别 .scribble-surface', /classList\.contains\('scribble-surface'\)/.test(ink));
ok('pencil-ink.sync 转发指纹给 ScribbleText', /ScribbleText\.sync\(next\)/.test(ink));

/* 加载顺序 */
const html=F('index.html');
ok('index.html: pencil-ink → scribble-text → app.js',
   html.indexOf('pencil-ink.js')<html.indexOf('scribble-text.js') &&
   html.indexOf('scribble-text.js')<html.indexOf('js/app.js'));

console.log('\n结果：PASS '+pass+' / FAIL '+fail);
process.exit(fail?1:0);
