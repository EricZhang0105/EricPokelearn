/* v118 回归：手写几何识别器（GlyphRec）
 *   node tools/glyph_rec_check.js
 *
 * 覆盖：
 *  ① 3 被随手写认成 z → 纠正成 3；真写 z（三条直线）→ 不动
 *  ② 7 被认成 > → 纠正成 7；真写 > （两条斜线）→ 不动
 *  ③ 1 / 0 / 5 的常见误认（l、O、s）→ 纠正
 *  ④ 斜杠按倾斜角：≈竖 → |，≈横 → −，倾斜 → / 或 \
 *  ⑤ ‖ = × + ○ // 结构识别；不成形 → 空
 *  ⑥ 笔迹点太少（系统层吞了事件）→ 一律不改
 *  ⑦ 没有笔迹时的上下文兜底：只在「该出数字」的位置改
 */
const fs=require('fs'), vm=require('vm'), path=require('path');
const ROOT=path.join(__dirname,'..');
const F=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
let pass=0,fail=0;
const ok=(n,c,extra)=>{ if(c){pass++;console.log('  PASS',n);}else{fail++;console.log('  FAIL',n,extra===undefined?'':extra);} };

const sandbox={ console, Math, JSON, Date, Array, Object, String, Number, Boolean,
                parseFloat, parseInt, isNaN };
sandbox.window=sandbox;
sandbox.globalThis=sandbox;
vm.createContext(sandbox);
console.log('=== v118 手写几何识别器回归 ===');
try{ vm.runInContext(F('js/glyph-recognizer.js'),sandbox,{filename:'glyph-recognizer.js'}); }
catch(e){ ok('模块加载执行',false,e.message); }
const GR=sandbox.window.GlyphRec;

/* 造笔迹：直线按段细分；曲线按弧线采样（贴近真实手写的点数密度） */
function poly(list, per){
  per=per||8;
  const pts=[];
  for(let i=0;i<list.length-1;i++){
    const a=list[i], b=list[i+1];
    for(let k=0;k<per;k++) pts.push({ x:a[0]+(b[0]-a[0])*k/per, y:a[1]+(b[1]-a[1])*k/per });
  }
  const last=list[list.length-1];
  pts.push({x:last[0], y:last[1]});
  return { pts:pts };
}
function arc(cx,cy,r,a0,a1,n){
  const p=[];
  for(let i=0;i<=n;i++){
    const t=(a0+(a1-a0)*i/n)*Math.PI/180;
    p.push({ x:cx+r*Math.cos(t), y:cy+r*Math.sin(t) });
  }
  return p;
}
/* 手写的「3」：上下两个右侧鼓包，中间左收 */
function three(){
  const a=arc(95,150,45,250,470,45);
  const b=arc(95,245,45,250,470,45);
  return { pts:a.concat(b.slice(1)) };
}
function polyslash(){
  const p=[]; for(let i=0;i<=10;i++) p.push({x:100+i*7, y:220-i*10});
  return p;
}
function zero(){
  const p=arc(120,170,45,0,360,40);
  p.push({x:p[0].x,y:p[0].y});
  return { pts:p };
}

const S3=three();
const SZ=poly([[60,100],[150,100],[70,220],[160,220]]);            /* 三条直线 = z */
const S7=poly([[60,90],[160,95],[110,230]]);
const SGT=poly([[60,110],[150,170],[60,230]]);                      /* > */
const S1=poly([[100,90],[100,230]]);
const S0=zero();
const S5=poly([[60,100],[160,100],[60,105],[60,160],[100,175],[150,185],[155,230],[100,245]]);

ok('GlyphRec API 暴露', !!(GR && typeof GR.correct==='function' && typeof GR.symbolOf==='function' &&
   typeof GR.classifyStrokes==='function' && typeof GR.digits==='function'));

/* ① 3 vs z */
ok('写 3 被认成 z → 改回 3', GR.correct('z',[S3],{math:true})==='3', GR.correct('z',[S3],{math:true}));
ok('真写 z（三条直线）→ 不误改成 3', GR.correct('z',[SZ],{math:true})===null, GR.correct('z',[SZ],{math:true}));
ok('写 3 被认成 8 → 不动（不在纠错表）', GR.correct('8',[S3],{math:true})===null);

/* ② 7 vs > */
ok('写 7 被认成 > → 改回 7', GR.correct('>',[S7],{math:true})==='7', GR.correct('>',[S7],{math:true}));
ok('写 7 被认成 ? → 改回 7', GR.correct('?',[S7],{math:true})==='7', GR.correct('?',[S7],{math:true}));
ok('真写 >（两条斜线）→ 不误改成 7', GR.correct('>',[SGT],{math:true})===null, GR.correct('>',[SGT],{math:true}));

/* ③ 1 / 0 / 5 */
ok('写 1 被认成 l → 改回 1', GR.correct('l',[S1],{math:true})==='1');
ok('写 0 被认成 O → 改回 0', GR.correct('O',[S0],{math:true})==='0', GR.correct('O',[S0],{math:true}));
ok('写 5 被认成 s → 改回 5', GR.correct('s',[S5],{math:true})==='5', GR.correct('s',[S5],{math:true}));
ok('英语题里不把字母改成数字（拼写不被改坏）', GR.correct('z',[S3],{math:false})===null,
   GR.correct('z',[S3],{math:false}));
ok('英语题里符号纠错仍生效（写斜杠不该变乱码）',
   GR.correct('l',[{pts:polyslash()}],{math:false})==='/',
   GR.correct('l',[{pts:polyslash()}],{math:false}));

/* ④ 斜杠按倾斜角 */
function sym(strokes){ const s=GR.symbolOf(GR.analyse(strokes)); return s?s.ch:''; }
ok('倾斜角 ≈75°（接近竖）→ |', sym([poly([[100,100],[110,230]])])==='|', sym([poly([[100,100],[110,230]])]));
ok('倾斜角 45° 右上 → /', sym([poly([[100,220],[170,120]])])==='/');
ok('倾斜角 45° 右下 → \\', sym([poly([[100,110],[190,230]])])==='\\');
ok('倾斜角 ≈5°（接近横）→ −', sym([poly([[100,200],[240,205]])])==='−');
ok('近似竖的斜杠也不会被认成 /', sym([poly([[100,100],[125,230]])])==='|', sym([poly([[100,100],[125,230]])]));

/* ⑤ 结构识别 */
ok('双竖 → ‖', sym([poly([[100,100],[100,220]]),poly([[130,100],[130,220]])])==='‖');
ok('双横 → =', sym([poly([[100,180],[240,180]]),poly([[100,220],[240,220]])])==='=');
ok('交叉两笔 → ×', sym([poly([[100,220],[170,120]]),poly([[100,120],[170,220]])])==='×');
ok('竖+横交叉 → +', sym([poly([[120,90],[120,230]]),poly([[70,160],[190,160]])])==='+');
ok('圆圈 → ○', sym([S0])==='○', sym([S0]));
ok('两条平行斜杠 → //', sym([poly([[80,220],[160,120]]),poly([[140,220],[220,120]])])==='//',
   sym([poly([[80,220],[160,120]]),poly([[140,220],[220,120]])]));
ok('不成形不硬认 → 空', sym([poly([[10,10],[200,30],[40,200],[220,210]])])==='',
   sym([poly([[10,10],[200,30],[40,200],[220,210]])]));

/* ⑥ 笔迹点太少 → 不动 */
ok('只有 2 个点（系统层吞了 move）→ 不改',
   GR.correct('z',[{pts:[{x:10,y:10},{x:20,y:20}]}],{math:true})===null);
ok('没有笔迹 → 不改', GR.correct('z',[],{math:true})===null);
ok('多字符插入 → 不处理', GR.correct('zz',[S3],{math:true})===null);

/* ⑦ 上下文兜底 */
ok('9+7= 之后把 > 认错 → 兜底改成 7', GR.contextFix('>','9+7=',{math:true})==='7');
ok('开头写 > → 兜底改成 7', GR.contextFix('>','',{math:true})==='7');
ok('9 之后写 >（比较符）→ 不误改', GR.contextFix('>','9',{math:true})===null, GR.contextFix('>','9',{math:true}));
ok('非数学科目不做数字兜底', GR.contextFix('>','=',{math:false})===null);
ok('z 不在上下文兜底表（2/3 分不清就不猜）', GR.contextFix('z','=',{math:true})===null);

console.log('\n结果：PASS '+pass+' / FAIL '+fail);
process.exit(fail?1:0);
