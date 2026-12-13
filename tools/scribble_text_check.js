/* v115 回归：手写转文字（右侧空白列 + 形状识别 + 默认打开）
 *   node tools/scribble_text_check.js
 *
 * 覆盖：
 *  ① 全屏可编辑纸 .scribble-surface（contenteditable），非输入框
 *  ② 默认打开：进入答题页即生效，且只在答题页生效（不污染其它页面手势）
 *  ③ 转出内容定位到【右侧空白列】：行跟笔尖，横向固定右侧列左边界
 *  ④ 逐行文字 + 偏移按指纹存 localStorage，换题隔离 / 翻回还原
 *  ⑤ 形状识别 classify()：竖线/双竖/斜杠/叉/加/减/等号/圆圈/不成形
 *  ⑥ 形状模式：纸不接笔（pointer-events:none）→ 笔迹走 canvas；命中后回删笔迹
 *  ⑦ 符号面板一键插入（insertSymbol），写入右侧列
 *  ⑧ 触摸透传 / pencil-ink 放行与笔迹接口 / index.html 顺序
 */
const fs=require('fs'), vm=require('vm'), path=require('path');
const ROOT=path.join(__dirname,'..');
const F=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
let pass=0,fail=0;
const ok=(n,c,extra)=>{ if(c){pass++;console.log('  PASS',n);}else{fail++;console.log('  FAIL',n,extra===undefined?'':extra);} };

const LH=41, W=652;
function makeEl(tag){
  const L={}, cls=new Set();
  const el={
    tagName:(tag||'div').toUpperCase(), id:'', type:'', _text:'',
    children:[], parentNode:null, clientHeight:900, clientWidth:W,
    style:{}, _q:{}, _qa:{}, _listeners:L,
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
          return {top:i*LH,bottom:i*LH+LH,left:0,right:W,width:W,height:LH};
      }
      return {top:0,bottom:this.clientHeight,left:0,right:W,width:W,height:this.clientHeight};
    },
    set innerHTML(v){ this._html=String(v); }, get innerHTML(){ return this._html||''; }
  };
  return el;
}

const LS={};
const section=makeEl('section'); section.id='screen-lesson';
section.className='screen hidden';                 /* 真实初始态：答题页未显示 */
const inkBar=makeEl('div'); inkBar.className='ink-tools';
section.appendChild(inkBar);

let paperEl=null, miniEl=null;
const clearEl=makeEl('button'); clearEl.className='scribble-clear';
const closeEl=makeEl('button'); closeEl.className='scribble-close';
const shapeEl=makeEl('button'); shapeEl.className='scribble-shape';
const origAppend=section.appendChild.bind(section);
section.appendChild=function(c){
  const r=origAppend(c);
  if(c.className.indexOf('scribble-surface')>=0) paperEl=c;
  if(c.className.indexOf('scribble-mini')>=0){
    miniEl=c;
    c._q['.scribble-clear']=clearEl;
    c._q['.scribble-close']=closeEl;
    c._q['.scribble-shape']=shapeEl;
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
    innerHeight:1000, innerWidth:W, visualViewport:null, scrollBy(){},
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

console.log('=== v115 手写转文字回归（右侧空白列 / 形状识别 / 默认打开）===');
try{ vm.runInContext(F('js/scribble-text.js'),sandbox,{filename:'scribble-text.js'}); }
catch(e){ ok('模块加载执行',false,e.message); }

const ST=sandbox.window.ScribbleText;
ok('ScribbleText API 暴露', !!(ST && typeof ST.sync==='function' && typeof ST.insertSymbol==='function' &&
   typeof ST.setShapeMode==='function' && typeof ST.classify==='function'));

/* 纸基本形态 */
ok('注入全屏可编辑纸（div / contenteditable，不是输入框）',
   !!paperEl && paperEl.tagName==='DIV' &&
   paperEl.classList.contains('scribble-surface') &&
   paperEl.getAttribute('contenteditable')==='true');
ok('纸按视口预铺 .sp-line 空行', paperEl.children.length>=8 &&
   paperEl.children.every(l=>l.classList.contains('sp-line')));
ok('工具栏开关并入 ink-tools', !!toggleEl);

/* ② 默认打开 + 只在答题页生效 */
ok('答题页未显示时 → 纸隐藏、不污染全局手势',
   paperEl.classList.contains('hidden') && !htmlEl.classList.contains('scribble-open'));
section.classList.remove('hidden');                 /* 进入答题页 */
ST.sync('math|L1|3 + 4 = ?');
ok('默认打开：进入答题页即生效（无需手动开）',
   !paperEl.classList.contains('hidden') && !miniEl.classList.contains('hidden'));
ok('默认打开：scribble-open 已挂（解除整屏 touch-action）',
   htmlEl.classList.contains('scribble-open') && bodyEl.classList.contains('scribble-open'));

/* ③ 右侧空白列定位 */
const COL_LEFT=Math.max(0, Math.round(W-Math.min(W*0.32,300)-16));
paperEl._fire('pointerdown',{pointerType:'pen',clientX:120,clientY:200,target:paperEl});
const line4=paperEl.children[4];
ok('笔尖 y → 就近行（第 5 行）', !!lastRange && lastRange.el===line4);
ok('横向定位到右侧空白列（忽略笔尖 x）', String(line4.style.paddingLeft)===COL_LEFT+'px',
   line4.style.paddingLeft+' vs '+COL_LEFT);
ok('插入符 collapse 到该行', !!lastRange && lastRange.collapsed===true);
ok('插入符写入 selection', !!lastSelection && lastSelection.ranges.length===1);

/* 存档 */
line4.textContent='\u200b15';
paperEl._fire('input');
const saved=Object.keys(LS).find(k=>{ try{ return (JSON.parse(LS[k])||[]).some(r=>r.t==='15'); }catch(e){ return false; } });
let parsed=null; try{ parsed=JSON.parse(LS[saved]||'[]'); }catch(e){}
ok('文字按指纹写入 localStorage', !!saved && Array.isArray(parsed) && parsed.some(r=>r.t==='15' && r.i===4));
ok('右侧列偏移一并存档', !!parsed && parsed.some(r=>r.t==='15' && Number(r.p)===COL_LEFT));

/* 换题隔离 / 翻回还原 */
ST.sync('math|L1|9 − 3 = ?');
ok('换题 → 纸清空', paperEl.children.every(l=>l.textContent===''));
ST.sync('math|L1|3 + 4 = ?');
ok('翻回旧题 → 文字还原到原行', paperEl.children[4].textContent==='15', paperEl.children[4].textContent);
ok('翻回旧题 → 右侧列偏移还原', String(paperEl.children[4].style.paddingLeft)===COL_LEFT+'px');

/* ⑦ 符号面板插入（‖ 这类系统必认错的符号） */
ST.insertSymbol('‖');
const filled=paperEl.children.filter(l=>l.textContent==='‖');
ok('符号一键插入到右侧列', filled.length===1 && String(filled[0].style.paddingLeft)===COL_LEFT+'px',
   paperEl.children.map(l=>l.textContent).filter(Boolean).join(','));
ST.insertSymbol('×');
ok('连续插入追加到同一行/下一行', paperEl.children.some(l=>l.textContent.indexOf('×')>=0));

/* ⑤ 形状识别（纯几何） */
const P=(...xy)=>{ const pts=[]; for(let i=0;i<xy.length;i+=2) pts.push({x:xy[i],y:xy[i+1]}); return {pts}; };
ok('单竖线 → |', ST.classify([P(100,100,100,220)])==='|', ST.classify([P(100,100,100,220)]));
ok('双竖线 → ‖', ST.classify([P(100,100,100,220),P(130,100,130,220)])==='‖',
   ST.classify([P(100,100,100,220),P(130,100,130,220)]));
ok('横线 → −', ST.classify([P(100,200,240,200)])==='−');
ok('双横线 → =', ST.classify([P(100,180,240,180),P(100,220,240,220)])==='=');
ok('单斜杠 → /', ST.classify([P(100,220,170,120)])==='/', ST.classify([P(100,220,170,120)]));
ok('交叉两笔 → ×', ST.classify([P(100,220,170,120),P(100,120,170,220)])==='×',
   ST.classify([P(100,220,170,120),P(100,120,170,220)]));
ok('竖+横 → +', ST.classify([P(120,90,120,230),P(70,160,190,160)])==='+');
ok('圆圈 → ○', (function(){
  const pts=[]; for(let a=0;a<360;a+=20) pts.push({x:150+50*Math.cos(a*Math.PI/180),y:150+50*Math.sin(a*Math.PI/180)});
  return ST.classify([{pts:pts}])==='○';
})());
ok('不成形（折线）不硬认 → 空', ST.classify([P(10,10,200,30,40,200,220,210)])==='');

/* ⑥ 形状模式：纸不接笔，笔迹交给 canvas */
ST.setShapeMode(true);
ok('形状模式 → 纸 pointer-events:none（笔落到 canvas）', paperEl.style.pointerEvents==='none');
ST.setShapeMode(false);
ok('关闭形状模式 → 纸恢复接笔', paperEl.style.pointerEvents==='' || paperEl.style.pointerEvents===undefined);

/* 清空 / 关闭 */
clearEl.click();
ok('清空按钮 → 所有行清空', paperEl.children.every(l=>l.textContent===''));
if(toggleEl) toggleEl.click();
ok('手动关闭 → 纸隐藏、scribble-open 移除',
   paperEl.classList.contains('hidden') && !htmlEl.classList.contains('scribble-open'));
section.classList.add('hidden');
ST.sync('math|L1|3 + 4 = ?');
ok('离开答题页 → 不残留 scribble-open', !htmlEl.classList.contains('scribble-open'));

/* ⑧ 源码断言 */
const src=F('js/scribble-text.js');
ok('触摸透传：pointer-events:none + elementFromPoint',
   /pointerEvents='none'/.test(src) && /document\.elementFromPoint/.test(src));
ok('触摸透传：抬手合成 click', /function dispatchClick/.test(src) && /el\.click\(\)/.test(src));
ok('单指滑动透传滚动窗口', /window\.scrollBy/.test(src) && /onTouchMove/.test(src));
ok('右侧空白列常量（COL_FRAC / COL_GAP）', /COL_FRAC=0\.32/.test(src) && /COL_GAP=16/.test(src));
ok('形状识别命中后回删笔迹', /PencilInk\.dropSince\(syBase\)/.test(src));
ok('符号面板按钮接 insertSymbol', /class="scribble-sym"/.test(src) && /insertSymbol\(b\.getAttribute\('data-s'\)\)/.test(src));
const ink=F('js/pencil-ink.js');
ok('pencil-ink 三处事件均调用 inScribble 放行',
   (ink.match(/if\(inScribble\(e\)\) return;/g)||[]).length>=3);
ok('inScribble 识别 .scribble-surface', /classList\.contains\('scribble-surface'\)/.test(ink));
ok('pencil-ink 暴露笔迹接口 strokeCount/strokesSince/dropSince',
   /strokeCount:strokeCount/.test(ink) && /strokesSince:strokesSince/.test(ink) && /dropSince:dropSince/.test(ink));
ok('pencil-ink 收笔后回调形状识别', /ScribbleText\.onStrokeDone\(\)/.test(ink));
ok('pencil-ink.sync 转发指纹给 ScribbleText', /ScribbleText\.sync\(next\)/.test(ink));

const html=F('index.html');
ok('index.html: pencil-ink → scribble-text → app.js',
   html.indexOf('pencil-ink.js')<html.indexOf('scribble-text.js') &&
   html.indexOf('scribble-text.js')<html.indexOf('js/app.js'));

console.log('\n结果：PASS '+pass+' / FAIL '+fail);
process.exit(fail?1:0);
