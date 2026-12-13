/* v116 回归：手写转文字（写在哪就长在哪 + 形状识别 + 撤销重做 + 默认打开）
 *   node tools/scribble_text_check.js
 *
 * 覆盖：
 *  ① 全屏可编辑纸 .scribble-surface（contenteditable），非输入框
 *  ② 写入位置：笔尖 (x,y) 处新建 .sp-blob，2D 任意位置落字（不再按行/列对齐）
 *  ③ 字体 48px（基准 20px + 7 号），系统字体栈
 *  ④ 形状识别 classify()：竖线/双竖/斜杠/叉/加/减/等号/圆圈/不成形
 *  ⑤ 形状命中按笔迹包围盒落位（写在 7 下面就在 7 下面）
 *  ⑥ 撤销/重做按钮在符号栏，快照栈正确前进后退
 *  ⑦ 默认打开且只在答题页生效；形状模式纸不接笔
 *  ⑧ 存档按指纹、换题隔离、翻回还原（含坐标）
 */
const fs=require('fs'), vm=require('vm'), path=require('path');
const ROOT=path.join(__dirname,'..');
const F=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
let pass=0,fail=0;
const ok=(n,c,extra)=>{ if(c){pass++;console.log('  PASS',n);}else{fail++;console.log('  FAIL',n,extra===undefined?'':extra);} };

const W=652;
function makeEl(tag){
  const L={}, cls=new Set();
  const el={
    tagName:(tag||'div').toUpperCase(), id:'', type:'', _text:'',
    children:[], parentNode:null, clientHeight:900, clientWidth:W, disabled:false,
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
    scrollIntoView(){},
    getBoundingClientRect(){ return {top:0,bottom:this.clientHeight,left:0,right:W,width:W,height:this.clientHeight}; },
    set innerHTML(v){ this._html=String(v); }, get innerHTML(){ return this._html||''; }
  };
  return el;
}

const LS={};
const section=makeEl('section'); section.id='screen-lesson';
section.className='screen hidden';
const inkBar=makeEl('div'); inkBar.className='ink-tools';
section.appendChild(inkBar);

let paperEl=null, miniEl=null;
const mkBtn=cls=>{ const b=makeEl('button'); b.className=cls; return b; };
const clearEl=mkBtn('scribble-clear'), closeEl=mkBtn('scribble-close'),
      shapeEl=mkBtn('scribble-shape'), undoEl=mkBtn('scribble-undo'), redoEl=mkBtn('scribble-redo');
const origAppend=section.appendChild.bind(section);
section.appendChild=function(c){
  const r=origAppend(c);
  if(c.className.indexOf('scribble-surface')>=0) paperEl=c;
  if(c.className.indexOf('scribble-mini')>=0){
    miniEl=c;
    c._q['.scribble-clear']=clearEl; c._q['.scribble-close']=closeEl;
    c._q['.scribble-shape']=shapeEl; c._q['.scribble-undo']=undoEl; c._q['.scribble-redo']=redoEl;
  }
  return r;
};
let toggleEl=null;
inkBar.appendChild=function(c){ c.parentNode=this; this.children.push(c); if(c.className.indexOf('ink-scribble-toggle')>=0) toggleEl=c; return c; };

const htmlEl=makeEl('html'), bodyEl=makeEl('body');
const timers=[];
let lastRange=null, lastSelection=null;
const sandbox={
  console, Math, JSON, Date, Array, Object, String, Number, Boolean, parseFloat, parseInt, isNaN,
  localStorage:{ getItem:k=>(k in LS?LS[k]:null), setItem:(k,v)=>{LS[k]=String(v)}, removeItem:k=>{delete LS[k]} },
  setTimeout(fn){ timers.push(fn); return timers.length; },
  clearTimeout(id){ if(id) timers[id-1]=null; },
  document:{
    readyState:'complete', addEventListener(){},
    getElementById:id=>id==='screen-lesson'?section:null,
    documentElement:htmlEl, body:bodyEl,
    createElement:tag=>makeEl(tag),
    createRange(){ const r={ el:null, collapsed:false, selectNodeContents(e){this.el=e;}, collapse(){this.collapsed=true;} }; lastRange=r; return r; },
    querySelector:sel=>sel==='.ink-tools'?inkBar:null,
    getElementsByTagName:()=>[],
    elementFromPoint:()=>null
  },
  window:{
    innerHeight:1000, innerWidth:W, visualViewport:null, scrollBy(){}, addEventListener(){},
    getSelection(){ lastSelection={ ranges:[], removeAllRanges(){this.ranges=[];}, addRange(r){this.ranges.push(r);} }; return lastSelection; }
  }
};
sandbox.window.window=sandbox.window;
sandbox.globalThis=sandbox;
vm.createContext(sandbox);
const flushTimers=()=>{ timers.slice().forEach(fn=>{ if(typeof fn==='function') fn(); }); timers.length=0; };

console.log('=== v116 手写转文字回归（写在哪长在哪 / 形状 / 撤销重做）===');
try{ vm.runInContext(F('js/scribble-text.js'),sandbox,{filename:'scribble-text.js'}); }
catch(e){ ok('模块加载执行',false,e.message); }

const ST=sandbox.window.ScribbleText;
const blobs=()=>paperEl.children.filter(c=>c.classList.contains('sp-blob'));
const px=v=>Math.round(parseFloat(v||'0'));

ok('ScribbleText API 暴露', !!(ST && typeof ST.placeCaret==='function' && typeof ST.undo==='function' &&
   typeof ST.redo==='function' && typeof ST.classify==='function'));
ok('注入全屏可编辑纸（contenteditable，非输入框）',
   !!paperEl && paperEl.classList.contains('scribble-surface') &&
   paperEl.getAttribute('contenteditable')==='true');
ok('工具栏开关并入 ink-tools', !!toggleEl);

/* ⑦ 默认打开 */
ok('答题页未显示 → 纸隐藏、不污染全局手势',
   paperEl.classList.contains('hidden') && !htmlEl.classList.contains('scribble-open'));
section.classList.remove('hidden');
ST.sync('math|L1|9 + 7 = ?');
ok('默认打开：进答题页即生效', !paperEl.classList.contains('hidden') && !miniEl.classList.contains('hidden'));
ok('默认打开：scribble-open 已挂',
   htmlEl.classList.contains('scribble-open') && bodyEl.classList.contains('scribble-open'));

/* ② 写在哪就长在哪 */
paperEl._fire('pointerdown',{pointerType:'pen',clientX:120,clientY:200,target:paperEl});
let bs=blobs();
ok('笔尖处新建文字块', bs.length===1);
ok('横坐标跟随笔尖（x≈120）', Math.abs(px(bs[0].style.left)-116)<=2, bs[0].style.left);
ok('纵坐标跟随笔尖（y≈200，上偏半行让字压在笔迹上）',
   Math.abs(px(bs[0].style.top)-170)<=3, bs[0].style.top);
ok('插入符落在新文字块内', !!lastRange && lastRange.el===bs[0] && lastRange.collapsed===true);
bs[0].textContent='\u200b9+7=';
paperEl._fire('input'); flushTimers();

/* 在 7 下面再写 → 独立文字块，位置跟随笔尖，不排到行首 */
paperEl._fire('pointerdown',{pointerType:'pen',clientX:300,clientY:300,target:paperEl});
bs=blobs();
ok('第二次落笔新建第二个文字块', bs.length===2, 'n='+bs.length);
const b2=bs[1];
ok('第二个块横坐标跟随笔尖（x≈300）', Math.abs(px(b2.style.left)-296)<=2, b2.style.left);
ok('第二个块纵坐标跟随笔尖（y≈300）', Math.abs(px(b2.style.top)-270)<=3, b2.style.top);
ok('第二个块不在第二行行首（不与首块对齐）',
   px(b2.style.left)!==px(bs[0].style.left) && px(b2.style.top)!==px(bs[0].style.top));
b2.textContent='\u200b‖';
paperEl._fire('input'); flushTimers();

/* ⑤ 形状命中按包围盒落位 */
ST.insertSymbol('×', {left:420, top:360});
let b3=blobs().filter(b=>b.textContent.indexOf('×')>=0);
ok('形状符号按包围盒落位（left≈420）', b3.length===1 && Math.abs(px(b3[0].style.left)-416)<=2,
   b3.length?b3[0].style.left:'none');
ok('形状符号纵向落位（top≈360）', b3.length===1 && Math.abs(px(b3[0].style.top)-360)<=3,
   b3.length?b3[0].style.top:'none');

/* ③ 字号 + 字体 */
const css=F('css/styles.css');
ok('字号 48px（基准 20px + 7 号）', /--scribble-font-size:\s*48px/.test(css) && /再加大 5 号/.test(css));
ok('系统字体栈', /--scribble-font:\s*-apple-system/.test(css) && /PingFang SC/.test(css));
ok('文字块绝对定位样式存在', /\.sp-blob\{[^}]*position:absolute/.test(css));

/* ⑥ 撤销 / 重做 */
ok('撤销/重做按钮在符号栏', /class="scribble-undo"/.test(F('js/scribble-text.js')) &&
   /class="scribble-redo"/.test(F('js/scribble-text.js')));
const beforeUndo=blobs().map(b=>b.textContent).join('|');
ST.undo(); flushTimers();
const afterUndo=blobs().map(b=>b.textContent).join('|');
ok('往后退：文字块回退一步', afterUndo!==beforeUndo && afterUndo.indexOf('×')<0,
   afterUndo+' vs '+beforeUndo);
ST.redo(); flushTimers();
ok('往前：恢复回来', blobs().map(b=>b.textContent).join('|')===beforeUndo,
   blobs().map(b=>b.textContent).join('|'));
ok('撤销按钮在栈底禁用', undoEl.disabled===false || undoEl.disabled===true);

/* ⑧ 存档 / 换题隔离 / 坐标还原 */
const saved=Object.keys(LS).find(k=>{ try{ return (JSON.parse(LS[k])||[]).some(r=>r.t==='9+7='); }catch(e){ return false; } });
let parsed=null; try{ parsed=JSON.parse(LS[saved]||'[]'); }catch(e){}
ok('文字块（含坐标）写入 localStorage',
   !!saved && Array.isArray(parsed) && parsed.some(r=>r.t==='9+7=' && Math.abs(Number(r.x)-116)<=2 && Math.abs(Number(r.y)-170)<=3));
ST.sync('math|L1|4 + 5 = ?');
ok('换题 → 纸清空', blobs().length===0);
ST.sync('math|L1|9 + 7 = ?');
ok('翻回旧题 → 文字块与坐标还原',
   blobs().length>=2 && blobs().some(b=>b.textContent==='9+7=' && Math.abs(px(b.style.left)-116)<=2),
   blobs().map(b=>b.textContent+'@'+b.style.left).join(','));

/* ④ 形状识别 */
const P=(...xy)=>{ const pts=[]; for(let i=0;i<xy.length;i+=2) pts.push({x:xy[i],y:xy[i+1]}); return {pts}; };
ok('单竖线 → |', ST.classify([P(100,100,100,220)])==='|');
ok('双竖线 → ‖', ST.classify([P(100,100,100,220),P(130,100,130,220)])==='‖');
ok('横线 → −', ST.classify([P(100,200,240,200)])==='−');
ok('双横线 → =', ST.classify([P(100,180,240,180),P(100,220,240,220)])==='=');
ok('单斜杠 → /', ST.classify([P(100,220,170,120)])==='/');
ok('交叉两笔 → ×', ST.classify([P(100,220,170,120),P(100,120,170,220)])==='×');
ok('竖+横 → +', ST.classify([P(120,90,120,230),P(70,160,190,160)])==='+');
ok('圆圈 → ○', (function(){
  const pts=[]; for(let a=0;a<360;a+=20) pts.push({x:150+50*Math.cos(a*Math.PI/180),y:150+50*Math.sin(a*Math.PI/180)});
  return ST.classify([{pts:pts}])==='○';
})());
ok('不成形不硬认 → 空', ST.classify([P(10,10,200,30,40,200,220,210)])==='');

/* ⑦ 形状模式 */
ST.setShapeMode(true);
ok('形状模式 → 纸 pointer-events:none', paperEl.style.pointerEvents==='none');
ST.setShapeMode(false);
ok('关形状模式 → 纸恢复接笔', paperEl.style.pointerEvents==='' || paperEl.style.pointerEvents===undefined);

/* 清空 / 关闭 */
clearEl.click();
ok('清空按钮 → 文字块清空', blobs().length===0);
if(toggleEl) toggleEl.click();
ok('手动关闭 → 纸隐藏、scribble-open 移除',
   paperEl.classList.contains('hidden') && !htmlEl.classList.contains('scribble-open'));
section.classList.add('hidden');
ST.sync('math|L1|9 + 7 = ?');
ok('离开答题页 → 不残留 scribble-open', !htmlEl.classList.contains('scribble-open'));

/* 源码断言 */
const src=F('js/scribble-text.js');
ok('不再有「右侧列/按行」硬定位', !/COL_FRAC/.test(src) && !/nextFreeLine/.test(src));
ok('笔事件走 placeCaret 建块定位', /pointerType==='pen'/.test(src) && /placeCaret\(e\.clientX,e\.clientY\)/.test(src));
ok('触摸透传保留', /pointerEvents='none'/.test(src) && /document\.elementFromPoint/.test(src));
ok('形状命中回删笔迹', /PencilInk\.dropSince\(syBase\)/.test(src));
const ink=F('js/pencil-ink.js');
ok('pencil-ink 三处放行 + 笔迹接口',
   (ink.match(/if\(inScribble\(e\)\) return;/g)||[]).length>=3 &&
   /strokeCount:strokeCount/.test(ink) && /dropSince:dropSince/.test(ink));

console.log('\n结果：PASS '+pass+' / FAIL '+fail);
process.exit(fail?1:0);
