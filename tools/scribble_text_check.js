/* v118 回归：手写转文字（几何纠错 / 部首字形居中定位 / 页面不动 / 旧存档清除 / 字号 96 / 大按钮）
 *   node tools/scribble_text_check.js
 *
 * 覆盖：
 *  ① 全屏可编辑纸 .scribble-surface（contenteditable），非输入框
 *  ② 坐标换算：client 坐标 → 纸面局部坐标（纸被偏移也不会算歪）
 *  ③ 写在哪长在哪：笔尖处新建 .sp-blob；同行右侧继续写则接在上一块末尾
 *  ④ 滚动锁：落笔后页面被拉回原位；关闭转文字即释放
 *  ⑤ 存档只认新格式；v115 {i,t,p} / v113 纯文本不再渲染，并被清除
 *  ⑥ 清空 = 文字 + 画布笔迹一起清（旧版遗留笔迹也能删掉）
 *  ⑦ 字号 96px（再放大一倍）、撤销/前进按钮放大且在原行
 *  ⑧ 形状识别 classify()：竖线/双竖/斜杠/叉/加/减/等号/圆圈/不成形
 *  ⑨ 撤销 / 重做快照栈
 *  ⑩ 默认打开且只在答题页生效；形状模式纸不接笔
 *  ⑪ 随手写认错时就地纠正：写 3 得到 z → 改回 3；写 7 得到 > → 改回 7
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

/* 预埋「上个版本」的旧存档，验证初始化即清除 */
LS['pokelearn_scribble_v1_legacy01']='[{"i":0,"t":"9+7=","p":40}]';
LS['pokelearn_scribble_v1_legacy02']='9+7=';

const section=makeEl('section'); section.id='screen-lesson';
section.className='screen hidden';
const inkBar=makeEl('div'); inkBar.className='ink-tools';
section.appendChild(inkBar);

let paperEl=null, symBarEl=null;
const mkBtn=cls=>{ const b=makeEl('button'); b.className=cls; return b; };
/* v135：转文字的控制件已经并到手写工具带上，桩里也照着挂到 inkBar 上 */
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
let toggleEl=null;
inkBar.appendChild=function(c){ c.parentNode=this; this.children.push(c); if(c.className.indexOf('ink-scribble-toggle')>=0) toggleEl=c; return c; };

const htmlEl=makeEl('html'), bodyEl=makeEl('body');
const timers=[];
const winL={};
let lastRange=null, lastSelection=null;
const win={
  innerHeight:1000, innerWidth:W, pageYOffset:0, pageXOffset:0, scrollX:0, scrollY:0,
  addEventListener(t,fn){ (winL[t]||(winL[t]=[])).push(fn); },
  scrollTo(x,y){ this.pageXOffset=x; this.pageXOffset=x; this.scrollX=x; this.pageYOffset=y; this.scrollY=y; },
  scrollBy(){},
  getComputedStyle(){ return null; },
  getSelection(){ lastSelection={ ranges:[], removeAllRanges(){this.ranges=[];}, addRange(r){this.ranges.push(r);} }; return lastSelection; }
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
const fireWin=t=>{ (winL[t]||[]).slice().forEach(fn=>fn({type:t})); };
const setScroll=y=>{ win.scrollY=y; win.pageYOffset=y; };

console.log('=== v117 手写转文字回归（定位/页面不动/旧存档/字号/大按钮）===');
try{ vm.runInContext(F('js/glyph-recognizer.js'),sandbox,{filename:'glyph-recognizer.js'}); }
catch(e){ ok('几何识别器加载',false,e.message); }
try{ vm.runInContext(F('js/scribble-text.js'),sandbox,{filename:'scribble-text.js'}); }
catch(e){ ok('模块加载执行',false,e.message); }

/* v135：删除键在 pencil-ink.js 里接线（转文字模块在就交给 clearAll） */
clearEl.onclick=()=>sandbox.window.ScribbleText.clearAll();

const hash=f=>{ let h=5381; for(let i=0;i<f.length;i++) h=((h<<5)+h)^f.charCodeAt(i); return (h>>>0).toString(36); };
const keyFor=f=>'pokelearn_scribble_v1_'+hash(f);
const ST=sandbox.window.ScribbleText;
const blobs=()=>paperEl.children.filter(c=>c.classList.contains('sp-blob'));
const nblobs=()=>blobs().length;
const px=v=>Math.round(parseFloat(v||'0'));

ok('ScribbleText API 暴露', !!(ST && typeof ST.placeCaret==='function' && typeof ST.undo==='function' &&
   typeof ST.clearAll==='function' && typeof ST.classify==='function'));
ok('注入全屏可编辑纸（contenteditable，非输入框）',
   !!paperEl && paperEl.classList.contains('scribble-surface') &&
   paperEl.getAttribute('contenteditable')==='true');
ok('工具栏开关并入 ink-tools', !!toggleEl);

/* ⑤ 旧存档：初始化即清除（v115 的 {i,t,p}、v113 的纯文本） */
ok('初始化清除 v115 旧格式存档', !('pokelearn_scribble_v1_legacy01' in LS));
ok('初始化清除 v113 纯文本存档', !('pokelearn_scribble_v1_legacy02' in LS));

/* ⑦ 默认打开 */
ok('答题页未显示 → 纸隐藏、不污染全局手势',
   paperEl.classList.contains('hidden') && !htmlEl.classList.contains('scribble-open'));
section.classList.remove('hidden');
ST.sync('math|L1|9 + 7 = ?');
ok('默认打开：进答题页即生效（纸显示 + 工具带上转文字那组按钮露出来）',
   !paperEl.classList.contains('hidden') && inkBar.classList.contains('ink-txt-on'));
ok('默认打开：scribble-open 已挂',
   htmlEl.classList.contains('scribble-open') && bodyEl.classList.contains('scribble-open'));

/* ② 坐标换算：纸被偏移时仍按纸面局部坐标落位 */
paperEl._rect={left:12, top:8, width:W, height:900};
paperEl._fire('pointerdown',{pointerType:'pen',clientX:120,clientY:200,target:paperEl});
let bs=blobs();
ok('笔尖处新建文字块', bs.length===1);
ok('横坐标按纸面局部换算（120-纸left12-内缩4=104）', Math.abs(px(bs[0].style.left)-104)<=2, bs[0].style.left);
ok('纵坐标按纸面局部换算（200-纸top8-上偏60=132）', Math.abs(px(bs[0].style.top)-132)<=3, bs[0].style.top);
ok('插入符落在新文字块内', !!lastRange && lastRange.el===bs[0] && lastRange.collapsed===true);
ok('落笔不再调用 scrollIntoView（页面不跟笔尖跑）', !paperEl._scrolledIntoView);

/* ③ 同一行右侧继续写 → 接在上一块末尾，不再乱开新块 */
bs[0].textContent='\u200b9+7=';
paperEl._fire('input'); flushTimers();
paperEl._fire('pointerdown',{pointerType:'pen',clientX:400,clientY:200,target:paperEl});
ok('同一行右侧继续写 → 复用上一块（不新开）', nblobs()===1, 'n='+nblobs());
ok('复用时光标落在该块末尾', !!lastRange && lastRange.el===bs[0]);

/* ② 在「7」下面另起一行写 → 新块，位置就是笔尖 */
paperEl._rect={left:0, top:0, width:W, height:900};
paperEl._fire('pointerdown',{pointerType:'pen',clientX:300,clientY:300,target:paperEl});
bs=blobs();
ok('换行另写 → 新建第二个文字块', bs.length===2, 'n='+bs.length);
const b2=bs[1];
ok('第二个块横坐标跟随笔尖（x≈296）', Math.abs(px(b2.style.left)-296)<=2, b2.style.left);
ok('第二个块纵坐标跟随笔尖（y≈240）', Math.abs(px(b2.style.top)-240)<=3, b2.style.top);
b2.textContent='\u200b‖';
paperEl._fire('input'); flushTimers();

/* ③b 形状符号按笔迹包围盒中心落位 */
ST.insertSymbol('×', {left:420, top:360, w:60, h:80});
const b3=blobs().filter(b=>b.textContent.indexOf('×')>=0);
ok('形状符号按包围盒中心落位（x=450-4）', b3.length===1 && Math.abs(px(b3[0].style.left)-446)<=2,
   b3.length?b3[0].style.left:'none');
ok('形状符号纵向按中心落位（y=400-60）', b3.length===1 && Math.abs(px(b3[0].style.top)-340)<=3,
   b3.length?b3[0].style.top:'none');

/* ⑨ 撤销 / 重做 */
const beforeUndo=blobs().map(b=>b.textContent).join('|');
ST.undo(); flushTimers();
const afterUndo=blobs().map(b=>b.textContent).join('|');
ok('往后退：文字块回退一步', afterUndo!==beforeUndo, afterUndo+' vs '+beforeUndo);
ST.redo(); flushTimers();
ok('往前：恢复回来', blobs().map(b=>b.textContent).join('|')===beforeUndo,
   blobs().map(b=>b.textContent).join('|'));

/* ④ 滚动锁 */
setScroll(0);
paperEl._fire('pointerdown',{pointerType:'pen',clientX:200,clientY:400,target:paperEl});
setScroll(120);
fireWin('scroll');
ok('落笔期间页面被拉回原位（不随笔尖滚动）', win.scrollY===0, 'y='+win.scrollY);
ST.setOpen(false);
setScroll(120);
fireWin('scroll');
ok('关闭转文字后释放滚动锁（手指可滚）', win.scrollY===120, 'y='+win.scrollY);
ST.setOpen(true);

/* ⑦ 字号 / 按钮 */
const css=F('css/styles.css');
ok('字号放大一倍 → 96px', /--scribble-font-size:\s*96px/.test(css) && /再放大一倍|放大一倍/.test(css));
ok('行高随字号 → 139px', /--scribble-line:\s*139px/.test(css));
ok('系统字体栈', /--scribble-font:\s*-apple-system/.test(css) && /PingFang SC/.test(css));
ok('文字块绝对定位样式存在', /\.sp-blob\{[^}]*position:absolute/.test(css));
ok('撤销/前进已搬到手写工具带（上方悬浮面板取消）',
   /\.ink-tools \.ink-txt-undo,\.ink-tools \.ink-txt-redo\{[^}]*font-size:26px/.test(css) &&
   /\.ink-tools\.ink-txt-on \.ink-txt-only\{[^}]*display:inline-flex/.test(css) &&
   !/\.scribble-mini\{/.test(css));
const inkSrc=F('js/pencil-ink.js');
ok('工具带上有撤销/前进/形状/符号四个按钮', /class="ink-txt-undo/.test(inkSrc) && /class="ink-txt-redo/.test(inkSrc) &&
   /class="ink-shape/.test(inkSrc) && /class="ink-symtoggle/.test(inkSrc));
const src=F('js/scribble-text.js');
ok('JS 字号常量与 CSS 一致（96）', /var FONT=96/.test(src));

/* ⑤ 存档 / 换题隔离 / 坐标还原 */
const savedKey=Object.keys(LS).find(k=>{ try{ return (JSON.parse(LS[k])||[]).some(r=>r.t==='9+7='); }catch(e){ return false; } });
let parsed=null; try{ parsed=JSON.parse(LS[savedKey]||'[]'); }catch(e){}
ok('文字块（含坐标）写入 localStorage',
   !!savedKey && Array.isArray(parsed) && parsed.some(r=>r.t==='9+7=' && typeof r.x==='number' && typeof r.y==='number'));
ST.sync('math|L1|4 + 5 = ?');
ok('换题 → 纸清空', nblobs()===0);
ST.sync('math|L1|9 + 7 = ?');
ok('翻回旧题 → 文字块与坐标还原',
   nblobs()>=2 && blobs().some(b=>b.textContent==='9+7=' && Math.abs(px(b.style.left)-104)<=2),
   blobs().map(b=>b.textContent+'@'+b.style.left).join(','));

/* ⑤b 旧格式存档不再渲染（不会被旧内容「复活」） */
const legacyFp='math|L9|legacy question';
const legacyKey=keyFor(legacyFp);
LS[legacyKey]='[{"i":0,"t":"9+7=","p":40}]';
ST.sync(legacyFp);
ST.setOpen(false); ST.setOpen(true);
ok('旧格式存档不再渲染（不会复活旧内容）', nblobs()===0, 'n='+nblobs());
ok('旧格式存档已被就地作废', LS[legacyKey]==='[]', LS[legacyKey]);
ST.sync('math|L1|9 + 7 = ?');

/* ⑥ 清空 = 文字 + 笔迹 */
let inkCleared=0;
sandbox.window.PencilInk={ clearStrokes(){ inkCleared++; return true; } };
ST.insertSymbol('‖');
ok('插入符号后面板里有内容', nblobs()>=1, 'n='+nblobs());
clearEl.click();
ok('清空按钮 → 文字块清空', nblobs()===0);
ok('清空按钮 → 一并清掉画布笔迹（旧版遗留也能删）', inkCleared===1, 'cleared='+inkCleared);
delete sandbox.window.PencilInk;

/* ⑧ 形状识别 */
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


/* ⑪ v118：随手写认错 → 就地纠正 */
function strokePath(list, per){
  per=per||6;
  const pts=[];
  for(let i=0;i<list.length-1;i++){
    const a=list[i], b=list[i+1];
    for(let k=0;k<per;k++) pts.push([a[0]+(b[0]-a[0])*k/per, a[1]+(b[1]-a[1])*k/per]);
  }
  const last=list[list.length-1]; pts.push([last[0],last[1]]);
  return pts;
}
function arcPath(cx,cy,r,a0,a1,n){
  const p=[];
  for(let i=0;i<=n;i++){
    const t=(a0+(a1-a0)*i/n)*Math.PI/180;
    p.push([cx+r*Math.cos(t), cy+r*Math.sin(t)]);
  }
  return p;
}
function penGlyph(pts){
  paperEl._fire('pointerdown',{pointerType:'pen',pointerId:9,clientX:pts[0][0],clientY:pts[0][1],target:paperEl});
  for(let i=1;i<pts.length;i++){
    paperEl._fire('pointermove',{pointerType:'pen',pointerId:9,clientX:pts[i][0],clientY:pts[i][1],target:paperEl});
  }
  const e=pts[pts.length-1];
  paperEl._fire('pointerup',{pointerType:'pen',pointerId:9,clientX:e[0],clientY:e[1],target:paperEl});
}
const lastBlobText=()=>{ const bs=blobs(); return bs.length?bs[bs.length-1].textContent:''; };

clearEl.click();
const threePts=arcPath(300,320,45,250,470,45).concat(arcPath(300,415,45,250,470,45).slice(1));
penGlyph(threePts);
let gb=blobs(); gb=gb[gb.length-1];
gb.textContent='\u200bz';
paperEl._fire('input'); flushTimers();
ok('写 3 被随手写认成 z → 就地改成 3', lastBlobText()==='3', lastBlobText());

clearEl.click();
penGlyph(strokePath([[300,300],[400,305],[350,440]]));
gb=blobs(); gb=gb[gb.length-1];
gb.textContent='\u200b>';
paperEl._fire('input'); flushTimers();
ok('写 7 被随手写认成 > → 就地改成 7', lastBlobText()==='7', lastBlobText());

clearEl.click();
penGlyph(strokePath([[300,300],[340,360]]));
gb=blobs(); gb=gb[gb.length-1];
gb.textContent='\u200b1';
paperEl._fire('input'); flushTimers();
ok('本来就对的字不会被乱改（1 保持 1）', lastBlobText()==='1', lastBlobText());
clearEl.click();

/* ⑩ 形状模式 / 关闭 / 离开 */
ST.setShapeMode(true);
ok('形状模式 → 纸 pointer-events:none', paperEl.style.pointerEvents==='none');
ST.setShapeMode(false);
ok('关形状模式 → 纸恢复接笔', paperEl.style.pointerEvents==='' || paperEl.style.pointerEvents===undefined);
if(toggleEl) toggleEl.click();
ok('手动关闭 → 纸隐藏、scribble-open 移除',
   paperEl.classList.contains('hidden') && !htmlEl.classList.contains('scribble-open'));
section.classList.add('hidden');
ST.sync('math|L1|9 + 7 = ?');
ok('离开答题页 → 不残留 scribble-open', !htmlEl.classList.contains('scribble-open'));

/* 源码断言 */
const code=F('js/scribble-text.js').replace(/\/\*[\s\S]*?\*\//g,'');
ok('不再有 scrollIntoView / 会滚动的 focus',
   !/scrollIntoView\s*\(/.test(code) && !/paper\.focus\(\s*\)/.test(code));
ok('有滚动锁（holdScroll / guardScroll）', /function holdScroll/.test(src) && /function guardScroll/.test(src));
ok('坐标走纸面局部换算', /function toLocal/.test(src) && /getBoundingClientRect/.test(src));
ok('形状命中回删笔迹', /PencilInk\.dropSince\(syBase\)/.test(src));
const ink=F('js/pencil-ink.js');
ok('pencil-ink 三处放行 + 笔迹接口',
   (ink.match(/if\(inScribble\(e\)\) return;/g)||[]).length>=3 &&
   /strokeCount:strokeCount/.test(ink) && /dropSince:dropSince/.test(ink) &&
   /clearStrokes:clearStrokes/.test(ink));

console.log('\n结果：PASS '+pass+' / FAIL '+fail);
process.exit(fail?1:0);
