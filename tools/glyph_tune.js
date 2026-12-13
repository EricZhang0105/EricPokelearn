/* 调参用：用「模板 + 真实量级扰动」造手写样本，看每个字符的识别率与混淆对
 *   node tools/glyph_tune.js
 *
 * 造样本的原则（否则测的是假的）：
 *   - 笔迹点间距 ≈ 1 单位（真实 Apple Pencil 在 100px 字上就是这个密度）
 *   - 手抖噪声 ≈ 0.2 单位（远小于点间距，不会把路径变成毛线团）
 *   - 整体倾斜 ±5°、切变 ±0.22、横纵缩放 ±12%、位置随机
 */
const fs=require('fs'), vm=require('vm'), path=require('path');
const ROOT=path.join(__dirname,'..');
const sandbox={ console, Math, JSON, Date, Array, Object, String, Number, Boolean, parseFloat, parseInt, isNaN };
sandbox.window=sandbox; sandbox.globalThis=sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT,'js/glyph-recognizer.js'),'utf8'),sandbox,{filename:'glyph-recognizer.js'});
const GR=sandbox.window.GlyphRec;

const src=fs.readFileSync(path.join(ROOT,'js/glyph-recognizer.js'),'utf8');
const TPL=vm.runInNewContext('(function(){'+src.match(/function pth\(x,y\)\{[\s\S]*?\n\}/)[0]+'\n'+src.match(/var TPL=\{[\s\S]*?\n\};/)[0]+'\nreturn TPL;})()');

let seed=12345;
function rnd(){ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; }
function rr(a,b){ return a+(b-a)*rnd(); }

/* 折线 → 笔迹：按 ≈1 单位间距插点 */
function toInk(strokes){
  return strokes.map(st=>{
    const out=[{x:st[0][0],y:st[0][1]}];
    for(let i=0;i<st.length-1;i++){
      const a=st[i], b=st[i+1];
      const L=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const n=Math.max(1,Math.round(L));
      for(let k=1;k<=n;k++) out.push({x:a[0]+(b[0]-a[0])*k/n, y:a[1]+(b[1]-a[1])*k/n});
    }
    return { pts:out };
  });
}
function jitter(strokes){
  const sh=rr(-0.22,0.22), sx=rr(0.88,1.12), sy=rr(0.92,1.08), rot=rr(-5,5)*Math.PI/180;
  const dx=rr(-7,7), dy=rr(-7,7), amp=rr(0.12,0.30);
  const cos=Math.cos(rot), sin=Math.sin(rot);
  return strokes.map(st=>{
    const pts=st.pts.map(q=>{
      let x=q.x*sx, y=q.y*sy;
      x=x+sh*y;
      const X=x*cos-y*sin, Y=x*sin+y*cos;
      return { x:X+dx+rr(-amp,amp), y:Y+dy+rr(-amp,amp) };
    });
    return { pts:pts };
  });
}
function sample(ch){
  const vi=Math.floor(rnd()*TPL[ch].length);
  return jitter(toInk(TPL[ch][vi]));
}

const GROUPS=[
  { name:'数学：数字', math:true, chars:'0123456789'.split('') },
  { name:'数学：符号', math:true, chars:['>','<'] },
  { name:'英语：字母', math:false, chars:['z','s','o','l'] }
];
let total=0, good=0;
for(const G of GROUPS){
  console.log('\n--- '+G.name+' ---');
  for(const ch of G.chars){
    let g=0, sum=0, n=0; const conf={};
    const N=200;
    for(let i=0;i<N;i++){
      const r=GR.recognize(sample(ch),{math:G.math});
      if(!r){ conf['null']=(conf['null']||0)+1; continue; }
      sum+=r.d; n++;
      if(r.ch===ch) g++; else conf[r.ch]=(conf[r.ch]||0)+1;
    }
    total+=N; good+=g;
    const cf=Object.keys(conf).map(k=>k+':'+conf[k]).join(' ')||'-';
    console.log(' ', ch, (g/N*100).toFixed(1).padStart(5)+'%',
      'd='+(n?(sum/n):0).toFixed(3), cf);
  }
}
console.log('\n总准确率', (good/total*100).toFixed(2)+'%');
