/* v119 回归：手写字形识别器（GlyphRec）
 *   node tools/glyph_rec_check.js
 *
 * 这一版换掉了 v118 的「结构规则拼数字」——那套规则里根本没有能产出 2 的路径，
 * 所以写 2 只会被硬塞成 3。现在是模板匹配（每字符多套手写变体 + 倾斜/切变/
 * 宽窄搜索 + 闭合笔画相位归一 + 结构特征），判定仍然遵守「没把握就不动」。
 *
 * 覆盖：
 *  ① 用户的痛点：写 2 被认成 3 / z / 7 → 全部改回 2
 *  ② 3 ↔ z、3 ↔ 2 互错；7 ↔ > 互错
 *  ③ 5←s、0←O、1←l、8←3、9←g
 *  ④ 系统本来认对时绝不乱改（0-9 全覆盖，误改必须为 0）
 *  ⑤ 英语语境：不把字母改成数字，但把误识别的数字还原成字母
 *  ⑥ 闭合笔画：从任何起点画的圆都认得出（相位归一）
 *  ⑦ 斜杠按倾斜角；‖ = × + ○ // 结构；不成形不硬认
 *  ⑧ 不认识的形状（a/e/g）一律不猜
 *  ⑨ 笔迹点太少 / 没笔迹 / 多字符 → 不动；上下文兜底
 */
const fs=require('fs'), vm=require('vm'), path=require('path');
const ROOT=path.join(__dirname,'..');
const F=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
let pass=0,fail=0;
const ok=(n,c,extra)=>{ if(c){pass++;console.log('  PASS',n);}else{fail++;console.log('  FAIL',n,extra===undefined?'':'→ '+extra);} };

const sandbox={ console, Math, JSON, Date, Array, Object, String, Number, Boolean,
                parseFloat, parseInt, isNaN };
sandbox.window=sandbox;
sandbox.globalThis=sandbox;
vm.createContext(sandbox);
console.log('=== v119 手写字形识别器回归 ===');
try{ vm.runInContext(F('js/glyph-recognizer.js'),sandbox,{filename:'glyph-recognizer.js'}); }
catch(e){ ok('模块加载执行',false,e.message); }
const GR=sandbox.window.GlyphRec;

/* 从源码里取出模板表，用来造「同一笔迹的多种写法」样本 */
const TPL=vm.runInNewContext('(function(){'+
  F('js/glyph-recognizer.js').match(/function pth\(x,y\)\{[\s\S]*?\n\}/)[0]+'\n'+
  F('js/glyph-recognizer.js').match(/var TPL=\{[\s\S]*?\n\};/)[0]+'\nreturn TPL;})()');

/* 确定性伪随机，保证每次跑结果一致 */
let seed=20261213;
function rnd(){ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; }
function rr(a,b){ return a+(b-a)*rnd(); }

/* 折线 → 笔迹：≈1 单位间距（贴近真实 Apple Pencil 采样密度） */
function toInk(strokes){
  return strokes.map(st=>{
    const out=[{x:st[0][0],y:st[0][1]}];
    for(let i=0;i<st.length-1;i++){
      const a=st[i], b=st[i+1];
      const n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])));
      for(let k=1;k<=n;k++) out.push({x:a[0]+(b[0]-a[0])*k/n, y:a[1]+(b[1]-a[1])*k/n});
    }
    return {pts:out};
  });
}
/* 手写变形：倾斜/切变/缩放/平移/手抖（噪声远小于点间距，否则路径变毛线团） */
function deform(strokes){
  const sh=rr(-0.26,0.26), sx=rr(0.85,1.15), sy=rr(0.90,1.10), rot=rr(-8,8)*Math.PI/180;
  const dx=rr(-8,8), dy=rr(-8,8), amp=rr(0.10,0.30);
  const cos=Math.cos(rot), sin=Math.sin(rot);
  return strokes.map(st=>{
    const pts=st.pts.map(q=>{
      let x=q.x*sx, y=q.y*sy;
      x=x+sh*y;
      const X=x*cos-y*sin, Y=x*sin+y*cos;
      return {x:X+dx+rr(-amp,amp), y:Y+dy+rr(-amp,amp)};
    });
    return {pts};
  });
}
function sample(ch){ return deform(toInk(TPL[ch][Math.floor(rnd()*TPL[ch].length)])); }
/* 反复采样统计 */
function rate(fn,N){
  N=N||60;
  let hit=0, nul=0, wrong={};
  for(let i=0;i<N;i++){
    const r=fn();
    if(r===true) hit++; else if(r===null) nul++; else wrong[String(r)]=(wrong[String(r)]||0)+1;
  }
  return { hit:hit, nul:nul, wrong:wrong, N:N };
}
function fixRate(ch,wrong,math){
  return rate(()=>{ const r=GR.correct(wrong,sample(ch),{math:math!==false}); return r===ch?true:r; });
}
function pct(r){ return (r.hit/r.N*100).toFixed(0)+'%'; }

/* ---- 手绘样本（独立于模板，模拟真实书写） ---- */
function poly(list,per){ per=per||3; return toInk([list]); }
function arcPts(cx,cy,rx,ry,a0,a1,n){
  const p=[];
  for(let i=0;i<=n;i++){
    const t=(a0+(a1-a0)*i/n)*Math.PI/180;
    p.push([cx+rx*Math.cos(t), cy+ry*Math.sin(t)]);
  }
  return p;
}
/* 一个普通的 2：上面弧形 → 左下长撇 → 底横 */
const HAND2=toInk([arcPts(80,50,55,40,200,340,14).concat([[30,170],[160,170]])]);
/* 一个普通的 3：上下两个右鼓包 */
const HAND3=toInk([arcPts(75,45,42,34,200,60,12).concat(arcPts(75,135,46,38,300,160,12))]);
/* 7：横 + 长撇 */
const HAND7=toInk([[[22,25],[158,25],[85,178]]]);
/* 5：横 + 竖 + 鼓包 */
const HAND5=toInk([[arcPts(80,120,45,40,200,-40,10)[0]].concat([[150,22],[45,22],[40,95]]).concat(arcPts(80,120,45,40,-90,150,10))]);

ok('GlyphRec API 暴露', !!(GR && typeof GR.correct==='function' && typeof GR.recognize==='function' &&
   typeof GR.symbolOf==='function' && typeof GR.classifyStrokes==='function'));

/* ① 用户的痛点：写 2 */
ok('手绘 2 被系统认成 3 → 改回 2', GR.correct('3',HAND2,{math:true})==='2', GR.correct('3',HAND2,{math:true}));
let r=fixRate('2','3');   ok('写 2 系统给 3 → 100% 改回 2', pct(r)==='100%' && r.wrong['3']===undefined, pct(r)+' '+JSON.stringify(r.wrong));
r=fixRate('2','z');       ok('写 2 系统给 z → 改回 2', r.hit/r.N>=0.95, pct(r));
r=fixRate('2','7');       ok('写 2 系统给 7 → 改回 2', r.hit/r.N>=0.95, pct(r));

/* ② 3 / 7 的互错 */
r=fixRate('3','z');       ok('写 3 系统给 z → 改回 3', r.hit/r.N>=0.95, pct(r));
r=fixRate('3','2');       ok('写 3 系统给 2 → 改回 3', r.hit/r.N>=0.95, pct(r));
r=fixRate('7','>');       ok('写 7 系统给 > → 改回 7', r.hit/r.N>=0.95, pct(r));
ok('写 7 系统给 ? → 改回 7', GR.correct('?',HAND7,{math:true})==='7', GR.correct('?',HAND7,{math:true}));

/* ③ 其他常见误认 */
r=fixRate('5','s');       ok('写 5 系统给 s → 改回 5', r.hit/r.N>=0.85, pct(r));
r=fixRate('0','O');       ok('写 0 系统给 O → 改回 0', r.hit/r.N>=0.95, pct(r));
r=fixRate('1','l');       ok('写 1 系统给 l → 改回 1', r.hit/r.N>=0.95, pct(r));
r=fixRate('8','3');       ok('写 8 系统给 3 → 改回 8', r.hit/r.N>=0.95, pct(r));
r=fixRate('9','g');       ok('写 9 系统给 g → 改回 9', r.hit/r.N>=0.90, pct(r));

/* ④ 系统认对时绝不乱改 —— 这是最要命的一条 */
let bad=0, detail=[];
for(const ch of '0123456789'.split('')){
  const n=60;
  for(let i=0;i<n;i++){
    if(GR.correct(ch,sample(ch),{math:true})!==null){ bad++; detail.push(ch); }
  }
}
ok('系统认对 600 次 → 一次都没乱改', bad===0, bad+' 次：'+detail.slice(0,10).join(''));

/* ⑤ 英语语境 */
ok('英语题里不把字母改成数字（写 3 认成 z 也不改）', GR.correct('z',HAND3,{math:false})===null,
   GR.correct('z',HAND3,{math:false}));
r=fixRate('z','2',false);  ok('英语写 z 系统给 2 → 还原成 z', r.hit/r.N>=0.85, pct(r));
r=fixRate('s','5',false);  ok('英语写 s 系统给 5 → 还原成 s', r.hit/r.N>=0.85, pct(r));
/* 竖线在英语里就是 l，不能被改成 | */
ok('英语里竖线不被改成 |', GR.correct('l',[{pts:[{x:100,y:40},{x:104,y:120},{x:103,y:200}]}],{math:false})===null);
const slashInk=[];
for(let i=0;i<=24;i++) slashInk.push({x:100+i*3, y:200-i*5});
ok('英语里符号纠错仍生效（写斜杠不该变乱码）',
   GR.correct('l',[{pts:slashInk}],{math:false})==='/',
   GR.correct('l',[{pts:slashInk}],{math:false}));

/* ⑥ 闭合笔画：起点/方向不同也是 0 */
const circRight=[{pts:arcPts(120,170,52,52,0,360,40).map(p=>({x:p[0],y:p[1]}))}];
const circTop  =[{pts:arcPts(120,170,52,52,270,630,40).map(p=>({x:p[0],y:p[1]}))}];
const circCcw  =[{pts:arcPts(120,170,52,52,0,-360,40).map(p=>({x:p[0],y:p[1]}))}];
ok('从 3 点方向起笔画的圆 → 0', GR.correct('O',circRight,{math:true})==='0', GR.correct('O',circRight,{math:true}));
ok('从 12 点方向起笔画的圆 → 0', GR.correct('O',circTop,{math:true})==='0', GR.correct('O',circTop,{math:true}));
ok('逆时针画的圆 → 0', GR.correct('O',circCcw,{math:true})==='0', GR.correct('O',circCcw,{math:true}));
ok('英语语境同一个圆 → o', GR.correct('0',circRight,{math:false})==='o', GR.correct('0',circRight,{math:false}));

/* ⑦ 符号：斜杠按倾斜角 + 结构 */
function sym(strokes){ const s=GR.symbolOf(GR.analyse(strokes)); return s?s.ch:''; }
ok('倾斜 ≈75°（接近竖）→ |', sym([{pts:[{x:100,y:100},{x:110,y:230}]}])==='|', sym([{pts:[{x:100,y:100},{x:110,y:230}]}]));
ok('45° 右上 → /', sym([{pts:[{x:100,y:220},{x:170,y:120}]}])==='/');
ok('45° 右下 → \\', sym([{pts:[{x:100,y:110},{x:190,y:230}]}])==='\\');
ok('≈5°（接近横）→ −', sym([{pts:[{x:100,y:200},{x:240,y:205}]}])==='−');
/* v135：横线按画了多长分流（竖式底下那条长横不能只给一截短横） */
ok('长横 300px → 三个破折号', sym([{pts:[{x:100,y:200},{x:400,y:200}]}])==='———',
   JSON.stringify(sym([{pts:[{x:100,y:200},{x:400,y:200}]}])));
ok('横线分档与字号挂钩（96px 一档）', GR.dashFor(140,96)==='−' && GR.dashFor(200,96)==='——' &&
   GR.dashFor(360,96)==='————' && GR.dashFor(900,96)==='——————',
   [140,200,360,900].map(w=>GR.dashFor(w,96)).join(' / '));
ok('双竖 → ‖', sym([{pts:[{x:100,y:100},{x:100,y:220}]},{pts:[{x:130,y:100},{x:130,y:220}]}])==='‖');
ok('双横 → =', sym([{pts:[{x:100,y:180},{x:240,y:180}]},{pts:[{x:100,y:220},{x:240,y:220}]}])==='=');
ok('交叉两笔 → ×', sym([{pts:[{x:100,y:220},{x:170,y:120}]},{pts:[{x:100,y:120},{x:170,y:220}]}])==='×');
ok('竖+横交叉 → +', sym([{pts:[{x:120,y:90},{x:120,y:230}]},{pts:[{x:70,y:160},{x:190,y:160}]}])==='+');
ok('圆圈 → ○', sym(circRight)==='○', sym(circRight));
ok('两条平行斜杠 → //', sym([{pts:[{x:80,y:220},{x:160,y:120}]},{pts:[{x:140,y:220},{x:220,y:120}]}])==='//');
ok('不成形不硬认 → 空', sym(poly([[10,10],[200,30],[40,200],[220,210]]))==='',
   sym(poly([[10,10],[200,30],[40,200],[220,210]])));

/* ⑧ 不认识的形状一律不猜（拒识） */
const unknown={
  a:[[[62,44],[30,44],[26,62],[30,86],[58,94],[78,88]],[[76,44],[76,94]]],
  e:[[[30,60],[80,58],[80,40],[50,36],[28,52],[28,76],[46,92],[74,88]]],
  g:[[[78,40],[50,34],[26,46],[26,68],[54,76],[78,64],[78,40]],[[78,40],[70,96],[40,100]]]
};
for(const ch in unknown){
  let hit=0;
  for(let i=0;i<40;i++){
    const ink=deform(toInk(unknown[ch]));
    if(GR.correct('4',ink,{math:true})===null) hit++;   /* 系统说是 4，我们不该推翻 */
  }
  ok('不认识的「'+ch+'」→ 保持系统结果', hit===40, hit+'/40');
}

/* ⑨ 护栏 + 上下文兜底 */
ok('只有 2 个点（系统层吞了 move）→ 不改',
   GR.correct('z',[{pts:[{x:10,y:10},{x:20,y:20}]}],{math:true})===null);
ok('没有笔迹 → 不改', GR.correct('z',[],{math:true})===null);
ok('多字符插入 → 不处理', GR.correct('zz',HAND3,{math:true})===null);
ok('9+7= 之后把 > 认错 → 兜底改成 7', GR.contextFix('>','9+7=',{math:true})==='7');
ok('开头写 > → 兜底改成 7', GR.contextFix('>','',{math:true})==='7');
ok('9 之后写 >（比较符）→ 不误改', GR.contextFix('>','9',{math:true})===null);
ok('非数学科目不做数字兜底', GR.contextFix('>','=',{math:false})===null);

console.log('\n结果：PASS '+pass+' / FAIL '+fail);
process.exit(fail?1:0);
