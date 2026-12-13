/* v118 · 手写几何识别器（GlyphRec）—— 本地判定，不联网、不用模型
 *
 * 为什么需要它：
 *   iPadOS 的「随手写」是系统能力，网页无法配置它的语言/词表。它会把 3 认成 z、
 *   7 认成 >、‖ 认成一堆乱码，且没有任何开关能让它优先认数字。唯一可靠的办法是
 *   我们自己按笔迹几何判断，在系统给错时把它改对。
 *
 * 判定原理（纯几何，可解释）：
 *  1. Ramer–Douglas–Peucker 把每一笔压成若干「直线段」；
 *  2. 按段的方向分成 横(H) / 竖(V) / 斜(G) 三类；
 *  3. 用「有几段横、几段竖、几段斜、是否闭合、有没有下降长撇、横在哪一带」这些
 *     结构特征判定数字（0-9 的强特征子集）与符号（‖ | × + − = ○ // \\ > <）；
 *  4. 单根斜线按倾斜角判定：≥68° → |，22°~68° → / 或 \，≤22° → −。
 *
 * 设计原则：**只在有把握时改**。认不准一律返回 null，保留系统的结果，绝不瞎改。
 *
 * 对外 API：
 *   GlyphRec.symbolOf(strokes)       → {ch, conf, angle} | null
 *   GlyphRec.classifyStrokes(strokes) → '‖' 等字符串 | ''
 *   GlyphRec.digits(strokes)          → [{ch, s}] 按把握排序
 *   GlyphRec.correct(inserted, strokes, opt) → 应替换成的字符 | null
 */
(function(){
'use strict';
if(window.GlyphRec) return;

function dist(a,b){ var dx=a.x-b.x, dy=a.y-b.y; return Math.sqrt(dx*dx+dy*dy); }

/* ---------- 折线压缩：Ramer–Douglas–Peucker ---------- */
function rdp(pts, eps){
  var n=pts.length, i;
  if(n<3){
    var all=[];
    for(i=0;i<n;i++) all.push(i);
    return all;
  }
  var keep=new Array(n);
  for(i=0;i<n;i++) keep[i]=0;
  keep[0]=1; keep[n-1]=1;
  var stack=[[0,n-1]];
  while(stack.length){
    var seg=stack.pop(), i0=seg[0], i1=seg[1];
    if(i1<=i0+1) continue;
    var ax=pts[i0].x, ay=pts[i0].y, bx=pts[i1].x, by=pts[i1].y;
    var dx=bx-ax, dy=by-ay, L=Math.sqrt(dx*dx+dy*dy);
    var best=-1, bi=-1;
    if(L<1e-3){
      /* 退化弦（首尾重合，画圆/画 0 的常见画法）：改按「到起点的距离」找最远点 */
      for(i=i0+1;i<i1;i++){
        var rdx=pts[i].x-ax, rdy=pts[i].y-ay;
        var dd=Math.sqrt(rdx*rdx+rdy*rdy);
        if(dd>best){ best=dd; bi=i; }
      }
    }else{
      for(i=i0+1;i<i1;i++){
        var d=Math.abs(dy*(pts[i].x-ax)-dx*(pts[i].y-ay))/L;
        if(d>best){ best=d; bi=i; }
      }
    }
    if(best>eps && bi>0){ keep[bi]=1; stack.push([i0,bi]); stack.push([bi,i1]); }
  }
  var out=[];
  for(i=0;i<n;i++) if(keep[i]) out.push(i);
  return out;
}

/* ---------- 笔迹 → 结构特征 ---------- */
function pushSeg(segs,a,b,si,span){
  var dx=b.x-a.x, dy=b.y-a.y, len=Math.sqrt(dx*dx+dy*dy);
  if(!(len>=Math.max(2, span*0.06))) return;
  segs.push({ x1:a.x, y1:a.y, x2:b.x, y2:b.y, dx:dx, dy:dy, len:len, si:si,
              mx:(a.x+b.x)/2, my:(a.y+b.y)/2 });
}
function analyse(strokes){
  var list=[], i, j;
  for(i=0;i<(strokes||[]).length;i++){
    var st=strokes[i];
    if(st && st.pts && st.pts.length) list.push(st);
  }
  if(!list.length) return null;
  var minx=1e9, miny=1e9, maxx=-1e9, maxy=-1e9, npts=0;
  for(i=0;i<list.length;i++){
    var p=list[i].pts;
    for(j=0;j<p.length;j++){
      var q=p[j];
      if(typeof q.x!=='number' || typeof q.y!=='number') continue;
      if(q.x<minx) minx=q.x;
      if(q.x>maxx) maxx=q.x;
      if(q.y<miny) miny=q.y;
      if(q.y>maxy) maxy=q.y;
      npts++;
    }
  }
  if(npts<2) return null;
  var w=maxx-minx, h=maxy-miny, span=Math.max(w,h)||1;
  var segs=[], eps=Math.max(1.4, span*0.045), fine=0;
  for(i=0;i<list.length;i++){
    var pts=list[i].pts;
    if(pts.length<2){ fine+=2; continue; }
    if(pts.length===2){ pushSeg(segs, pts[0], pts[1], i, span); fine+=2; continue; }
    var idx=rdp(pts, eps);
    for(j=1;j<idx.length;j++) pushSeg(segs, pts[idx[j-1]], pts[idx[j]], i, span);
    /* 细粒度关键点数量 = 这组笔迹的「曲折程度」：直线很少，曲线很多 */
    fine+=rdp(pts, Math.max(1, span*0.015)).length;
  }
  var closed=false, inLen=0, longest=0;
  if(list.length===1){
    var sp=list[0].pts;
    for(j=1;j<sp.length;j++) inLen+=dist(sp[j-1], sp[j]);
    closed = dist(sp[0], sp[sp.length-1]) < 0.30*span && inLen > 1.85*span;
  }
  /* 总墨长按原始点算（段可能被过滤掉，不能拿来当墨长） */
  var inkLen=0;
  for(i=0;i<list.length;i++){
    var rp=list[i].pts;
    for(j=1;j<rp.length;j++) inkLen+=dist(rp[j-1], rp[j]);
  }
  for(i=0;i<segs.length;i++){
    if(segs[i].len>longest) longest=segs[i].len;
  }
  return { n:list.length, pts:list, minx:minx, miny:miny, maxx:maxx, maxy:maxy,
           w:w, h:h, span:span, segs:segs, closed:closed,
           npts:npts, inkLen:inkLen, longest:longest, fine:fine };
}
/* 段方向分类：|dy| ≤ 0.42|dx| → 横；|dx| ≤ 0.42|dy| → 竖；其余 → 斜 */
function cats(D, minFrac){
  var sp=D.span, H=[], V=[], G=[], i, s, ax, ay;
  for(i=0;i<D.segs.length;i++){
    s=D.segs[i];
    if(s.len < (minFrac||0.22)*sp) continue;
    ax=Math.abs(s.dx); ay=Math.abs(s.dy);
    if(ay<=0.42*ax) H.push(s);
    else if(ax<=0.42*ay) V.push(s);
    else G.push(s);
  }
  return { H:H, V:V, G:G };
}
function pt(s,i){ return i? {x:s.x2,y:s.y2} : {x:s.x1,y:s.y1}; }
function crossVal(o,p,q){ return (p.x-o.x)*(q.y-o.y)-(p.y-o.y)*(q.x-o.x); }
function segCross(a,b){
  var p1=pt(a,0), p2=pt(a,1), p3=pt(b,0), p4=pt(b,1);
  var d1=crossVal(p3,p4,p1), d2=crossVal(p3,p4,p2);
  var d3=crossVal(p1,p2,p3), d4=crossVal(p1,p2,p4);
  return ((d1>0&&d2<0)||(d1<0&&d2>0)) && ((d3>0&&d4<0)||(d3<0&&d4>0));
}
function junction(a,b,span){
  var best=null, A=[pt(a,0),pt(a,1)], B=[pt(b,0),pt(b,1)], i, j, d;
  for(i=0;i<2;i++) for(j=0;j<2;j++){
    d=dist(A[i],B[j]);
    if(!best || d<best.d) best={ d:d, p:A[i] };
  }
  if(best && best.d <= Math.max(6, 0.24*span)) return best;
  return null;
}
function anyCross(A,B){
  for(var i=0;i<A.length;i++) for(var j=0;j<B.length;j++) if(segCross(A[i],B[j])) return true;
  return false;
}

/* ---------- 符号 ---------- */
function angleOf(s){
  return Math.atan2(Math.abs(s.dy), Math.abs(s.dx))*180/Math.PI;
}
function symbolOf(D){
  if(!D) return null;
  var sp=D.span;
  var c=cats(D,0.22), H=c.H, V=c.V, G=c.G;
  var nH=H.length, nV=V.length, nG=G.length;

  /* 闭合环（○ / 手写 0 的写法） */
  if(D.closed && D.n===1 && D.longest < 0.78*sp) return { ch:'○', conf:0.78 };

  /* 单根斜线：按倾斜角度判定（用户要求） */
  if(D.n===1 && nH===0 && nV===0 && nG===1){
    var g=G[0], ang=angleOf(g);
    if(ang>=68) return { ch:'|', conf:0.92, angle:Math.round(ang) };
    if(ang<=22) return { ch:'−', conf:0.82, angle:Math.round(ang) };
    return { ch:(g.dx*g.dy>0?'\\':'/'), conf:0.92, angle:Math.round(ang) };
  }
  /* 两根斜线：交叉 → ×；平行 → // \\；同端相接 → > < */
  if(nH===0 && nV===0 && nG===2 && D.n<=2){
    var a=G[0], b=G[1];
    if(segCross(a,b)) return { ch:'×', conf:0.86 };
    var pa=Math.atan2(a.dy,a.dx), pb=Math.atan2(b.dy,b.dx);
    var diff=Math.abs(pa-pb)*180/Math.PI;
    if(diff>180) diff=360-diff;
    diff=diff>90?180-diff:diff;
    if(diff<16){
      var midA=(a.mx+b.mx)/2, midB=(a.my+b.my)/2;
      if(Math.abs(a.mx-b.mx)>0.30*sp || Math.abs(a.my-b.my)>0.30*sp){
        return { ch:(a.dx*a.dy>0?'\\\\':'//'), conf:0.80 };
      }
      return null;
    }
    var jn=junction(a,b,sp);
    if(jn){
      var cx=(D.minx+D.maxx)/2;
      return { ch:(jn.p.x>=cx?'>':'<'), conf:0.64 };
    }
    return null;
  }
  if(nV===2 && nH===0 && nG===0) return { ch:'‖', conf:0.90 };
  if(nH===2 && nV===0 && nG===0){
    var y1=(H[0].y1+H[0].y2)/2, y2=(H[1].y1+H[1].y2)/2;
    if(Math.abs(y1-y2) > 0.14*sp) return { ch:'=', conf:0.90 };
    return null;
  }
  if(nV>=3 && nH===0) return { ch:'‖‖', conf:0.62 };
  if(nV===1 && nH===0 && nG===0) return { ch:'|', conf:0.86, angle:Math.round(angleOf(V[0])) };
  if(nH===1 && nV===0 && nG===0) return { ch:'−', conf:0.84, angle:0 };
  if(nV===1 && nH===1){
    var v=V[0], hh=H[0], cy=(hh.y1+hh.y2)/2;
    if(segCross(v,hh) &&
       cy > D.miny+0.22*D.h && cy < D.miny+0.78*D.h &&
       Math.min(v.len,hh.len) > 0.45*Math.max(v.len,hh.len)){
      return { ch:'+', conf:0.84 };
    }
  }
  return null;
}

/* ---------- 数字（只做有把握的强特征） ---------- */
function enough(D){
  return !!(D && D.npts>=8 && D.span>=16 && D.inkLen>=0.55*D.span);
}
function digitsOf(D){
  if(!D) return [];
  var sp=D.span, w=D.w, h=D.h;
  var c=cats(D,0.22), H=c.H, V=c.V;
  var out=[];
  var topH=H.filter(function(s){
    return (Math.min(s.y1,s.y2)-D.miny) < 0.42*h && s.len>=0.32*w;
  });
  var midH=H.filter(function(s){
    var cy=(s.y1+s.y2)/2;
    return cy > D.miny+0.25*h && cy < D.miny+0.75*h;
  });
  var desc=D.segs.filter(function(s){ return Math.abs(s.dy)>=0.55*h; });

  if(D.closed && h>=0.45*sp) out.push({ ch:'0', s:0.78 });                 /* 0 */
  if(!D.closed && V.length>=1 && H.length===0 && h>=0.50*sp && w<=0.62*sp)
    out.push({ ch:'1', s:0.76 });                                          /* 1 */
  if(!D.closed && topH.length>=1 && desc.length>=1) out.push({ ch:'7', s:0.84 });  /* 7 */
  /* 3 与 z 的判别：z 是 3 条直线（细粒度关键点很少），3 是连续曲线（关键点很多） */
  if(!D.closed && D.fine>=7 && w>=0.28*sp && h>=0.45*sp) out.push({ ch:'3', s:0.78 });
  /* 5：顶部有长横 + 左侧有竖（3 没有左侧竖） */
  if(!D.closed && topH.length>=1 && V.length>=1 &&
     V.some(function(s){ return Math.min(s.x1,s.x2) <= D.minx+0.40*w; }) &&
     D.fine>=4) out.push({ ch:'5', s:0.72 });
  if(!D.closed && midH.length>=1 && V.length>=1 &&
     (anyCross(V,midH) || V.length>=2)) out.push({ ch:'4', s:0.62 });      /* 4 */
  if(D.closed && (D.segs.length>=6 || D.inkLen>2.4*sp)) out.push({ ch:'8', s:0.5 }); /* 8 */

  out.sort(function(a,b){ return b.s-a.s; });
  return out;
}

/* ---------- 系统结果纠错表：左边是随手写可能给的错字 ---------- */
var CONFUSE={
  '>':['7'], '<':['7'], '?':['7'], 'T':['7'], 't':['7'], 'f':['7'], 'F':['7'],
  'z':['2','3'], 'Z':['2','3'],
  'l':['1'], 'I':['1'], 'i':['1'], '!':['1'], '|':['1'], 'j':['1'], 'J':['1'],
  'O':['0'], 'o':['0'], 'D':['0'], 'Q':['0'], 'U':['0'],
  's':['5','3'], 'S':['5'],
  'b':['6'], 'G':['6'],
  'g':['9'], 'q':['9'], 'a':['9'],
  'B':['8'],
  'A':['4'], 'y':['4'], 'Y':['4'],
  '=':['7'], '-':['7'], '−':['7'], '×':['4'], '+':['4']
};
/* 没有笔迹数据时的上下文兜底：只有在「该出数字」的位置才改，避免误伤 9>7 */
var CONTEXT={
  '>':'7', '<':'7', 'l':'1', 'I':'1', '|':'1', 'O':'0', 'o':'0',
  's':'5', 'S':'5', 'g':'9', 'q':'9', 'b':'6', 'B':'8'
};
var PUNCT=/^[|/\\?!=+,.;:·‖<>×÷−\-]+$/;

/* ---------- 对外：纠错 ---------- */
function correct(inserted, strokes, opt){
  opt=opt||{};
  var txt=String(inserted||'');
  if(!txt || txt.length>2) return null;
  var D=analyse(strokes);
  if(!enough(D)) return null;               /* 笔迹点太少 → 不判断，宁可保留系统结果 */

  var cands=digitsOf(D);
  var map=CONFUSE[txt];
  /* 数字纠错只在数学题里做：英语拼写时把 l 改成 1 会毁掉单词 */
  if(opt.math && map && map.length){
    /* 按纠错表的优先顺序找（例如 s 优先判 5，其次才 3），不按分数乱抢 */
    for(var k=0;k<map.length;k++){
      for(var i=0;i<cands.length;i++){
        if(cands[i].ch===map[k] && cands[i].s>=0.68) return cands[i].ch;
      }
    }
  }

  var sym=symbolOf(D);
  if(sym && sym.conf>=0.84 && txt!==sym.ch){
    if(/^[A-Za-z]$/.test(txt) || PUNCT.test(txt)) return sym.ch;
  }
  return null;
}
/* 没拿到笔迹时：按上下文判断该不该把字母/符号改成数字 */
function contextFix(inserted, before, opt){
  if(!opt || !opt.math) return null;
  var txt=String(inserted||'');
  if(txt.length!==1) return null;
  var ch=CONTEXT[txt];
  if(!ch) return null;
  var b=String(before||'').replace(/\s+$/,'');
  var last=b?b.charAt(b.length-1):'';
  if(!last || '=+−-×÷:(（'.indexOf(last)>=0) return ch;
  return null;
}
function classifyStrokes(list){
  var D=analyse(list);
  if(!D) return '';
  var sym=symbolOf(D);
  return sym? sym.ch : '';
}

window.GlyphRec={
  analyse:analyse,
  symbolOf:symbolOf,
  digits:digitsOf,
  classifyStrokes:classifyStrokes,
  correct:correct,
  contextFix:contextFix,
  enough:enough
};
})();
