/* 压力测试：把手写模板变形到「真实手写能有多不规整」，看识别率与拒识率
 *   node tools/glyph_stress.js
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

let seed=987654321;
function rnd(){ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; }
function rr(a,b){ return a+(b-a)*rnd(); }

function toInk(strokes){
  return strokes.map(st=>{
    const out=[{x:st[0][0],y:st[0][1]}];
    for(let i=0;i<st.length-1;i++){
      const a=st[i], b=st[i+1];
      const n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])));
      for(let k=1;k<=n;k++) out.push({x:a[0]+(b[0]-a[0])*k/n, y:a[1]+(b[1]-a[1])*k/n});
    }
    return { pts:out };
  });
}
/* 手写变形的全部花招：倾斜/切变/缩放/平移/收笔甩出/中途抬笔/噪声 */
function deform(strokes){
  const sh=rr(-0.30,0.30), sx=rr(0.82,1.18), sy=rr(0.88,1.12), rot=rr(-10,10)*Math.PI/180;
  const dx=rr(-8,8), dy=rr(-8,8), amp=rr(0.10,0.32);
  const cos=Math.cos(rot), sin=Math.sin(rot);
  let out=strokes.map(st=>{
    const pts=st.pts.map(q=>{
      let x=q.x*sx, y=q.y*sy;
      x=x+sh*y;
      const X=x*cos-y*sin, Y=x*sin+y*cos;
      return { x:X+dx+rr(-amp,amp), y:Y+dy+rr(-amp,amp) };
    });
    /* 收笔甩出（20~60% 的人手会带一点尾巴） */
    if(rnd()<0.25 && pts.length>3){
      const a=pts[pts.length-3], b=pts[pts.length-1];
      const L=Math.hypot(b.x-a.x,b.y-a.y)||1;
      const ext=rr(0.1,0.35);
      pts.push({ x:b.x+(b.x-a.x)/L*L*ext+rr(-1,1), y:b.y+(b.y-a.y)/L*L*ext+rr(-1,1) });
    }
    return { pts:pts };
  });
  /* 中途抬笔：把一笔切成两笔（很常见） */
  if(rnd()<0.28 && out.length===1 && out[0].pts.length>12){
    const p=out[0].pts, m=Math.floor(p.length*rr(0.3,0.7));
    out=[{pts:p.slice(0,m+1)},{pts:p.slice(m)}];
  }
  /* 多笔字符：偶尔画反顺序（4 的两笔互换） */
  if(rnd()<0.15 && out.length===2) out=[out[1],out[0]];
  return out;
}

/* 测试专用「非目标字符」：识别器不该把它们硬认成数字（拒识能力） */
const UNKNOWN={
  'a':[[[62,44],[30,44],[26,62],[30,86],[58,94],[78,88]],[[76,44],[76,94]]],
  'e':[[[30,60],[80,58],[80,40],[50,36],[28,52],[28,76],[46,92],[74,88]]],
  'g':[[[78,40],[50,34],[26,46],[26,68],[54,76],[78,64],[78,40]],[[78,40],[70,96],[40,100]]]
};

const DIG='0123456789'.split('');
const N=300;
let total=0, good=0;
console.log('=== 数字（强扰动）===');
for(const ch of DIG){
  let g=0, n=0, sum=0, maxd=0; const conf={};
  for(let i=0;i<N;i++){
    const ink=deform(toInk(TPL[ch][Math.floor(rnd()*TPL[ch].length)]));
    const r=GR.recognize(ink,{math:true});
    if(!r){ conf['null']=(conf['null']||0)+1; continue; }
    n++; sum+=r.d; if(r.d>maxd) maxd=r.d;
    if(r.ch===ch) g++; else conf[r.ch]=(conf[r.ch]||0)+1;
  }
  total+=N; good+=g;
  console.log(' ',ch,(g/N*100).toFixed(1).padStart(5)+'%','avgD='+(sum/n).toFixed(3),'maxD='+maxd.toFixed(3),
    Object.keys(conf).map(k=>k+':'+conf[k]).join(' ')||'-');
}
console.log('数字总准确率',(good/total*100).toFixed(2)+'%');

console.log('\n=== 非目标字符（应为 null 或非数字）===');
for(const ch in UNKNOWN){
  let nul=0, asDigit=0, other={};
  for(let i=0;i<120;i++){
    const ink=deform(toInk(UNKNOWN[ch]));
    const r=GR.recognize(ink,{math:true});
    if(!r) nul++;
    else if(/^[0-9]$/.test(r.ch)){ asDigit++; other[r.ch+':'+r.d.toFixed(3)]=1; }
    else other[r.ch]=1;
  }
  console.log('  写',ch,'→ null',nul,'/120, 被认成数字',asDigit,Object.keys(other).slice(0,6).join(' '));
}

console.log('\n=== correct() 集成（模拟系统给错）===');
function one(ch, wrong, math){
  const ink=deform(toInk(TPL[ch][0]));
  return GR.correct(wrong, ink, {math:math});
}
const cases=[
  ['2','3',true,'写2系统给3'],['2','z',true,'写2系统给z'],['2','7',true,'写2系统给7'],
  ['3','z',true,'写3系统给z'],['3','2',true,'写3系统给2'],
  ['7','>',true,'写7系统给>'],['5','s',true,'写5系统给s'],
  ['8','3',true,'写8系统给3'],['9','g',true,'写9系统给g'],
  ['z','2',false,'英语写z系统给2'],['s','5',false,'英语写s系统给5'],
  ['o','0',false,'英语写o系统给0']
];
for(const [ch,wrong,math,label] of cases){
  let hit=0; const N=80, got={};
  for(let i=0;i<N;i++){
    const r=one(ch,wrong,math);
    if(r===ch) hit++;
    got[String(r)]=(got[String(r)]||0)+1;
  }
  console.log(' ',label.padEnd(16),'改对 '+(hit/N*100).toFixed(0)+'%',
    Object.keys(got).map(k=>k+':'+got[k]).join(' '));
}
