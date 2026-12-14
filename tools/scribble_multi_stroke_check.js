/* v120 回归：多笔字不再丢（写 8 不出字 / 8 被拆成 00）
 *   node tools/scribble_multi_stroke_check.js
 *
 * 曾经的真事故：8 是两笔写的。第一笔落下建了空文字块，系统还在攒笔迹、没插入任何字；
 * 第二笔落下时 placeCaret 里的 pruneEmpty() 把这个空块删了 —— 系统待插入的目标节点消失，
 * 整笔识别结果直接丢，于是「写 8 完全不出字」。单笔字（2/3/5/7）不撞这个时序。
 *
 * 覆盖：
 *  ① 换笔（第二笔落下）不清掉「还没出字」的当前块，也不新开块
 *  ② pruneEmpty 只清「光标不在里面 + 过了 8 秒」的空块
 *  ③ 上下两个圈分别被系统给成 0 → 当场合成 8
 *  ④ 并排两个 0（不是上下叠）→ 绝不动
 *  ⑤ 写完一个字隔一会儿在别处落笔 → 仍正常新开块（不破坏原来行为）
 */
const fs=require('fs'), vm=require('vm'), path=require('path');
const ROOT=path.join(__dirname,'..');
const F=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
let pass=0,fail=0;
const ok=(n,c,extra)=>{ if(c){pass++;console.log('  PASS',n);}else{fail++;console.log('  FAIL',n,extra===undefined?'':extra);} };

const W=1024;
function makeEl(tag){
  const L={}, cls=new Set();
  const el={
    tagName:(tag||'div').toUpperCase(), id:'', type:'', _text:'', disabled:false,
    children:[], parentNode:null, clientHeight:900, clientWidth:W,
    style:{}, _q:{}, _qa:{}, _listeners:L, _rect:null,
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
    scrollIntoView(){ this._scrolledIntoView=true; },
    getBoundingClientRect(){
      const r=this._rect||{};
      const l=r.left||0, t=r.top||0;
      const w=(r.width===undefined?W:r.width), h=(r.height===undefined?this.clientHeight:r.height);
      return {left:l, top:t, width:w, height:h, right:l+w, bottom:t+h};
    },
    set innerHTML(v){ this._html=String(v); }, get innerHTML(){ return this._html||''; }
  };
  return el;
}

const LS={};
const LSAPI={
  getItem:k=>(k in LS?LS[k]:null),
  setItem:(k,v)=>{LS[k]=String(v)},
  removeItem:k=>{delete LS[k]},
  key:i=>Object.keys(LS)[i]||null,
  get length(){ return Object.keys(LS).length; }
};

const section=makeEl('section'); section.id='screen-lesson'; section.className='screen';
const inkBar=makeEl('div'); inkBar.className='ink-tools';
section.appendChild(inkBar);

let paperEl=null, symBarEl=null;
const mkBtn=cls=>{ const b=makeEl('button'); b.className=cls; return b; };
/* v135：控制件已并到手写工具带 */
const clearEl=mkBtn('ink-clear'), closeEl=mkBtn('ink-scribble-toggle'),
      shapeEl=mkBtn('ink-shape'), undoEl=mkBtn('ink-txt-undo'), redoEl=mkBtn('ink-txt-redo'),
      symToggleEl=mkBtn('ink-symtoggle');
inkBar._q['.ink-txt-undo']=undoEl; inkBar._q['.ink-txt-redo']=redoEl;
inkBar._q['.ink-shape']=shapeEl;   inkBar._q['.ink-symtoggle']=symToggleEl;
const origAppend=section.appendChild.bind(section);
section.appendChild=function(c){
  const r=origAppend(c);
  if(c.className.indexOf('scribble-surface')>=0) paperEl=c;
  if(c.className.indexOf('ink-syms')>=0) symBarEl=c;
  return r;
};
inkBar.appendChild=function(c){ c.parentNode=this; this.children.push(c); return c; };

const htmlEl=makeEl('html'), bodyEl=makeEl('body');
const timers=[];
const winL={};
let lastRange=null, lastSelection=null;
const win={
  innerHeight:1000, innerWidth:W, pageYOffset:0, pageXOffset:0, scrollX:0, scrollY:0,
  addEventListener(t,fn){ (winL[t]||(winL[t]=[])).push(fn); },
  scrollTo(x,y){ this.pageXOffset=x; this.scrollX=x; this.pageYOffset=y; this.scrollY=y; },
  scrollBy(){},
  getComputedStyle(){ return null; },
  getSelection(){
    lastSelection={ ranges:[], removeAllRanges(){this.ranges=[];}, addRange(r){this.ranges.push(r);} };
    return lastSelection;
  }
};
win.window=win;
const sandbox={
  console, Math, JSON, Date, Array, Object, String, Number, Boolean, parseFloat, parseInt, isNaN,
  localStorage:LSAPI,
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
  window:win
};
sandbox.globalThis=sandbox;
vm.createContext(sandbox);
const flushTimers=()=>{ timers.slice().forEach(fn=>{ if(typeof fn==='function') fn(); }); timers.length=0; };

console.log('=== v120 多笔字回归（写 8 不出字 / 8 被拆成 00）===');
try{ vm.runInContext(F('js/glyph-recognizer.js'),sandbox,{filename:'glyph-recognizer.js'}); }
catch(e){ ok('几何识别器加载',false,e.message); }
try{ vm.runInContext(F('js/scribble-text.js'),sandbox,{filename:'scribble-text.js'}); }
catch(e){ ok('模块加载执行',false,e.message); }

const ST=sandbox.window.ScribbleText;
const blobs=()=>paperEl.children.filter(c=>c.classList.contains('sp-blob'));
const nblobs=()=>blobs().length;
paperEl._rect={left:0, top:0, width:W, height:900};
section.classList.remove('hidden');
ST.sync('math|L1|8 + 1 = ?');

/* 笔画工具：一条圆形笔迹（近似一圈） */
function loop(cx,cy,r,n){
  const pts=[];
  for(let i=0;i<=(n||30);i++){
    const t=i/(n||30)*Math.PI*2;
    pts.push({ x:cx+r*Math.cos(t), y:cy+r*Math.sin(t) });
  }
  return pts;
}
function stroke(cx,cy,r){                      /* 一次完整落笔-移动-抬笔 */
  paperEl._fire('pointerdown',{pointerType:'pen',pointerId:1,clientX:cx-r,clientY:cy,target:paperEl});
  const pts=loop(cx,cy,r,20);
  for(let i=0;i<pts.length;i++){
    paperEl._fire('pointermove',{pointerType:'pen',pointerId:1,clientX:pts[i].x,clientY:pts[i].y,target:paperEl});
  }
  paperEl._fire('pointerup',{pointerType:'pen',pointerId:1,clientX:cx+r,clientY:cy,target:paperEl});
}

/* ---------- ① 第一笔落下：空块就位 ---------- */
stroke(400,400,42);
let bs=blobs();
ok('第一笔落下即建文字块（此时系统还没插入字，块是空的）', bs.length===1 && bs[0].textContent==='', 'n='+bs.length);
const B1=bs[0];

/* ---------- ② 第二笔落下：绝不删块、绝不换块 ---------- */
stroke(400,462,42);
ok('第二笔落下后原来的空块还在（没被当垃圾清掉）', B1.parentNode===paperEl && blobs().indexOf(B1)>=0);
ok('第二笔落下不新开文字块（还是同一个字）', nblobs()===1, 'n='+nblobs());
ok('光标仍在这个块里（系统待插入的目标没被换掉）', !!lastRange && lastRange.el===B1);

/* ---------- ③ 上下两个圈被系统分两次给成 0 → 合成 8 ---------- */
ST.clearAll(); flushTimers();
stroke(402,400,44);                            /* 上圈 */
const B8=blobs()[0];
ok('清空后重新落笔记的是新块', !!B8);
B8.textContent='\u200b0';
paperEl._fire('input'); flushTimers();
ok('上圈：系统只给了 0 时先保持 0（此时还不该判成 8）', B8.textContent==='0', JSON.stringify(B8.textContent));

stroke(402,466,44);                            /* 下圈：同一个字的下半部分 */
ok('下圈落笔仍在同一个块里（没被拆成第二个字）', nblobs()===1, 'n='+nblobs());
B8.textContent='\u200b00';
paperEl._fire('input'); flushTimers();
ok('上下叠的两个 0 → 当场合成 8', B8.textContent==='8', JSON.stringify(B8.textContent));

/* ---------- ④ 并排两个 0（不是上下叠）→ 绝不动 ---------- */
ST.clearAll(); flushTimers();
stroke(200,300,40);
bs=blobs();
bs[0].textContent='\u200b0';
paperEl._fire('input'); flushTimers();
stroke(290,300,40);                            /* 右边并排，x 不重叠 */
bs[0].textContent='\u200b00';
paperEl._fire('input'); flushTimers();
ok('并排的两个 0 不会被误合成 8', bs[0].textContent==='00', JSON.stringify(bs[0].textContent));

/* ---------- ⑤ 隔一会儿在别处写 → 仍新开块 ---------- */
ST.clearAll(); flushTimers();
stroke(200,300,40);
bs=blobs();
bs[0].textContent='\u200b9';
paperEl._fire('input'); flushTimers();
ok('先写一个 9', bs[0].textContent==='9');
bs[0].__inkT=Date.now()-5000;                  /* 已经写过一阵子 */
stroke(200,600,40);                            /* 下一行另起 */
ok('隔一段时间在下一行落笔 → 正常新开块', nblobs()===2, 'n='+nblobs());

/* ---------- ⑥ pruneEmpty 只清「旧 + 不在光标里」的空块 ---------- */
ST.clearAll(); flushTimers();
stroke(400,400,40);
bs=blobs();
const B2=bs[0];
ok('新空块不会被立刻清掉', B2.parentNode===paperEl);
B2.__born=Date.now()-20000;                    /* 假装它已经空了 20 秒 */
B2.__ax=-9999; B2.__ay=-9999;                  /* 挪到远处，让落笔不再算「续笔」 */
lastRange={ el:null, collapsed:true };         /* 光标移出这个块 */
stroke(700,700,40);
ok('过了很久又没人写的空块会被清掉', B2.parentNode!==paperEl || blobs().indexOf(B2)<0);

console.log('\n结果：PASS '+pass+' / FAIL '+fail);
process.exit(fail?1:0);
