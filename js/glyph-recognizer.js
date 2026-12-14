/* v119 · 手写字形识别器（GlyphRec）—— 纯本地，不联网、不用模型
 *
 * 为什么需要它：
 *   iPadOS 的「随手写」是系统能力，网页不能配置它的语言/词表。它会把 2 认成 3、
 *   3 认成 z、7 认成 >。唯一办法是我们自己按笔迹几何判断，系统给错时改对。
 *
 * v118 的教训：靠「几条横、几条竖、曲折度」这类规则拼数字，永远凑不全 10 个数字
 *   （v118 根本没有任何一条规则能产出 '2'，所以 2 只能被硬塞成 3）。v119 换成
 *   模板匹配：每个字符给出若干手写变体的标准笔顺，笔迹和模板走完全相同的重采样 +
 *   归一化流程，再逐点比距离，并叠加「底部是否有长横」「收笔在哪」等结构特征。
 *
 * 判定流程：
 *   1. 按弧长把笔迹重采样成固定 48 点（多笔按长度分配点数，保持笔顺）；
 *   2. 等比归一化到单位框（保留宽高比：'1' 依然是细的）；
 *   3. 与每个模板（每字符多套变体）算逐点平均距离 d + 结构特征差；
 *   4. 系统结果也参与比较：**只有在明显比系统更自信时**才改（see KEEP）。
 *
 * 原则：**没把握就不动**。认不准返回 null，保留系统结果。
 *
 * 对外 API：
 *   GlyphRec.analyse(strokes)         → 结构特征 D
 *   GlyphRec.symbolOf(D)              → {ch,conf,angle} | null（斜杠按角度）
 *   GlyphRec.recognize(strokes, opt)  → {ch,d,second,conf,list} | null
 *   GlyphRec.classifyStrokes(strokes) → 符号字符串 | ''
 *   GlyphRec.digits(strokes, opt)     → [{ch,d}] 按把握排序
 *   GlyphRec.correct(inserted, strokes, opt) → 应替换成的字符 | null
 *   GlyphRec.contextFix(inserted, before, opt) → 字符 | null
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

/* ---------- 笔迹 → 结构特征（符号判定用） ---------- */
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

/* ---------- 符号（单笔/双笔的强结构，按倾斜角） ---------- */
function angleOf(s){
  return Math.atan2(Math.abs(s.dy), Math.abs(s.dx))*180/Math.PI;
}
/* v135 · 横线按「画了多长」分流
 * 孩子写竖式，最后那条底横要跨过两三列数字，画出来 200px 以上；原来不管多长
 * 一律给一个「−」，落到纸上变成一小截短横，压不住上面那两行数。
 * 这里按宽度分档：不到 1.7 个字宽仍是减号 −；再长就按「每满一个字宽一个破折号」
 * 给一串「——」，宽度跟画出来的长度大致对齐（破折号字形宽度 = 1 个字宽）。
 * unit 默认取转文字字号（CSS --scribble-font-size = 96px），所以换设备也等比。 */
var DASH_UNIT=96;
function dashFor(w,unit){
  unit=unit||DASH_UNIT;
  w=Number(w)||0;
  if(w < 1.7*unit) return '−';
  var n=Math.round(w/unit);
  if(n<2) n=2;
  if(n>6) n=6;
  var s='';
  for(var i=0;i<n;i++) s+='—';
  return s;
}
function symbolOf(D,opt){
  if(!D) return null;
  var unit=(opt&&opt.unit)||DASH_UNIT;
  var sp=D.span;
  var c=cats(D,0.22), H=c.H, V=c.V, G=c.G;
  var nH=H.length, nV=V.length, nG=G.length;

  /* 闭合环（○ / 手写 0 的写法） */
  if(D.closed && D.n===1 && D.longest < 0.78*sp) return { ch:'○', conf:0.78 };

  /* 单根斜线：按倾斜角度判定（用户要求） */
  if(D.n===1 && nH===0 && nV===0 && nG===1){
    var g=G[0], ang=angleOf(g);
    if(ang>=68) return { ch:'|', conf:0.92, angle:Math.round(ang) };
    if(ang<=22) return { ch:dashFor(Math.abs(g.dx),unit), conf:0.82, angle:Math.round(ang) };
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
  if(nH===1 && nV===0 && nG===0) return { ch:dashFor(D.maxx-D.minx,unit), conf:0.84, angle:0 };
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

/* ================================================================
 *  模板匹配核心
 * ================================================================ */
var NRES=48;    /* 重采样点数：48 点足够区分笔画细节，也不会太慢 */

function plen(p){
  var L=0,i;
  for(i=1;i<p.length;i++) L+=dist(p[i-1],p[i]);
  return L;
}
/* 把一条笔迹按等弧长重采样成 m 个点 */
function resampleOne(p,m){
  var i;
  if(m<2) m=2;
  var I=plen(p);
  if(!(I>1e-6)){
    var a=p[0], out0=[{x:a.x,y:a.y}];
    for(i=1;i<m;i++) out0.push({x:a.x,y:a.y});
    return out0;
  }
  var D=I/(m-1), out=[{x:p[0].x,y:p[0].y}];
  var prev=p[0], d=0, j=1;
  while(j<p.length && out.length<m){
    var cur=p[j];
    var dd=dist(prev,cur);
    if(d+dd>=D && dd>1e-9){
      var t=(D-d)/dd;
      var nx=prev.x+(cur.x-prev.x)*t, ny=prev.y+(cur.y-prev.y)*t;
      out.push({x:nx,y:ny});
      prev={x:nx,y:ny};
      d=0;
    }else{
      d+=dd; prev=cur; j++;
    }
  }
  while(out.length<m){
    var last=out[out.length-1];
    out.push({x:last.x,y:last.y});
  }
  return out;
}
/* 多笔统一重采样：按弧长分配点数，保持笔顺 */
function flatPow(strokes){
  var list=[], lens=[], total=0, i, j;
  for(i=0;i<(strokes||[]).length;i++){
    var raw=strokes[i], p=raw && raw.pts ? raw.pts : raw;
    if(!p || !p.length) continue;
    var q=[];
    for(j=0;j<p.length;j++){
      var v=p[j];
      if(!v) continue;
      if(typeof v.x==='number' && typeof v.y==='number') q.push({x:v.x,y:v.y});
      else if(typeof v[0]==='number' && typeof v[1]==='number') q.push({x:v[0],y:v[1]});
    }
    if(!q.length) continue;
    if(q.length===1) q.push({x:q[0].x+0.01,y:q[0].y+0.01});
    var L=plen(q);
    list.push(q); lens.push(L); total+=L;
  }
  if(!list.length || !(total>0)) return null;
  var n=[], sum=0;
  for(i=0;i<list.length;i++){
    var k=Math.max(2, Math.round(NRES*lens[i]/total));
    n.push(k); sum+=k;
  }
  while(sum<NRES){
    var bi=0;
    for(i=1;i<list.length;i++) if(lens[i]>lens[bi]) bi=i;
    n[bi]++; sum++;
  }
  while(sum>NRES){
    var mi=-1;
    for(i=0;i<list.length;i++) if(n[i]>2 && (mi<0 || n[i]>n[mi])) mi=i;
    if(mi<0) break;
    n[mi]--; sum--;
  }
  var out=[];
  for(i=0;i<list.length;i++) out=out.concat(resampleOne(list[i], n[i]));
  return out;
}
/* 等比归一化：中心到 0.5,0.5，长边缩放到 1（保留宽高比） */
function normalise(p){
  var i, minx=1e9,maxx=-1e9,miny=1e9,maxy=-1e9;
  for(i=0;i<p.length;i++){
    if(p[i].x<minx) minx=p[i].x;
    if(p[i].x>maxx) maxx=p[i].x;
    if(p[i].y<miny) miny=p[i].y;
    if(p[i].y>maxy) maxy=p[i].y;
  }
  var s=Math.max(maxx-minx, maxy-miny, 1e-6);
  var cx=(minx+maxx)/2, cy=(miny+maxy)/2, out=[];
  for(i=0;i<p.length;i++) out.push({ x:(p[i].x-cx)/s+0.5, y:(p[i].y-cy)/s+0.5 });
  return out;
}
/* 闭合笔迹（0、o、8 这类绕一圈回到起点的）有个「从哪儿起笔」的自由度：
   从 3 点起笔的圆和从 12 点起笔的圆是同一个字，但逐点比对会差出半径那么远。
   处理办法：闭合笔迹统一「从最上面那点起笔」，并同时试顺/逆两个方向。 */
function spanOf(p){
  var i, minx=1e9,maxx=-1e9,miny=1e9,maxy=-1e9;
  for(i=0;i<p.length;i++){
    if(p[i].x<minx) minx=p[i].x;
    if(p[i].x>maxx) maxx=p[i].x;
    if(p[i].y<miny) miny=p[i].y;
    if(p[i].y>maxy) maxy=p[i].y;
  }
  return { w:maxx-minx, h:maxy-miny, span:Math.max(maxx-minx,maxy-miny,1e-6) };
}
function isClosedPts(p){
  if(!p || p.length<8) return false;
  var i, L=0;
  for(i=1;i<p.length;i++) L+=dist(p[i-1],p[i]);
  var s=spanOf(p).span;
  return dist(p[0],p[p.length-1]) < 0.18*s && L > 1.70*s;
}
function rotToTop(p){
  var bi=0, i;
  for(i=1;i<p.length;i++){
    if(p[i].y < p[bi].y-1e-9 || (Math.abs(p[i].y-p[bi].y)<=1e-9 && p[i].x<p[bi].x)) bi=i;
  }
  if(!bi) return p;
  return p.slice(bi).concat(p.slice(0,bi));
}
function orient(np){
  if(!isClosedPts(np)) return [np];
  var rev=np.slice().reverse();
  return [rotToTop(np), rotToTop(rev)];
}

/* 结构特征（归一化坐标，长边 = 1）：
 *   [0] 底带横向跨度（有底横的 2/7/z 大，3/5 小）
 *   [1] 顶带横向跨度（7/5/z 的平顶大，1 小）
 *   [2] 收笔 x 位置（0=左，1=右；2 收在右下，3 收在左下）
 *   [3] 收笔 y 位置（0=顶，1=底）
 *   [4] 顶带弯曲度（2 的顶是弧，z/7 的顶是直线 → 这一项把 2 和 z 分开）
 *   [5][6] 收笔方向（单位向量；2 向右，3 向左上）
 *   [7] 底带弯曲度（3/5/s 的底是弧，2 的底是直线） */
function bandDev(pts, pred, minx, span){
  var sel=[], i;
  for(i=0;i<pts.length;i++) if(pred(pts[i])) sel.push(pts[i]);
  if(sel.length<3) return 0;
  var a=sel[0], b=sel[sel.length-1];
  var dx=b.x-a.x, dy=b.y-a.y, L=Math.sqrt(dx*dx+dy*dy);
  if(!(L>1e-6)) return 0;
  var dev=0;
  for(i=1;i<sel.length-1;i++){
    var d=Math.abs(dy*(sel[i].x-a.x)-dx*(sel[i].y-a.y))/L;
    if(d>dev) dev=d;
  }
  return dev/span;
}
function feat(p){
  var i, minx=1e9,maxx=-1e9,miny=1e9,maxy=-1e9;
  for(i=0;i<p.length;i++){
    if(p[i].x<minx) minx=p[i].x;
    if(p[i].x>maxx) maxx=p[i].x;
    if(p[i].y<miny) miny=p[i].y;
    if(p[i].y>maxy) maxy=p[i].y;
  }
  var w=Math.max(maxx-minx,1e-6), h=Math.max(maxy-miny,1e-6);
  var span=Math.max(w,h);
  var band=h*0.20, b0=1e9, b1=-1e9, t0=1e9, t1=-1e9;
  for(i=0;i<p.length;i++){
    var y=p[i].y;
    if(y>=maxy-band){ if(p[i].x<b0)b0=p[i].x; if(p[i].x>b1)b1=p[i].x; }
    if(y<=miny+band){ if(p[i].x<t0)t0=p[i].x; if(p[i].x>t1)t1=p[i].x; }
  }
  if(b0>b1){ b0=minx; b1=maxx; }
  if(t0>t1){ t0=minx; t1=maxx; }
  var e=p[p.length-1];
  var tx=0, ty=0, k=Math.min(5,p.length-1);
  if(k>0){
    var s=p[p.length-1-k];
    tx=e.x-s.x; ty=e.y-s.y;
    var L=Math.sqrt(tx*tx+ty*ty)||1;
    tx/=L; ty/=L;
  }
  var topDev=bandDev(p, function(q){ return q.y<=miny+band; }, minx, span);
  var botDev=bandDev(p, function(q){ return q.y>=maxy-band; }, minx, span);
  return [ (b1-b0)/span, (t1-t0)/span, (e.x-minx)/span, (e.y-miny)/span,
           topDev, tx, ty, botDev ];
}
function meanDist(a,b){
  var n=Math.min(a.length,b.length), i, s=0;
  if(!n) return 1;
  for(i=0;i<n;i++) s+=dist(a[i],b[i]);
  return s/n;
}
/* 带提前终止的版本：逐点到第 k 个时，最终均值一定 ≥ 当前和/n，
   一旦超过 cut 就没必要再算了。字越不像，停得越早。 */
function meanDistCut(a,b,cut){
  var n=Math.min(a.length,b.length), i, s=0, inv=1/n;
  if(!n) return 1;
  for(i=0;i<n;i++){
    var dx=a[i].x-b[i].x, dy=a[i].y-b[i].y;
    s+=Math.sqrt(dx*dx+dy*dy);
    if(s*inv>cut) return s*inv;
  }
  return s*inv;
}
function featDist(a,b){
  return 0.24*Math.abs(a[0]-b[0]) + 0.16*Math.abs(a[1]-b[1])
       + 0.15*Math.abs(a[2]-b[2]) + 0.12*Math.abs(a[3]-b[3])
       + 0.14*Math.abs(a[4]-b[4]) + 0.09*Math.abs(a[5]-b[5])
       + 0.05*Math.abs(a[6]-b[6]) + 0.05*Math.abs(a[7]-b[7]);
}

/* ---------- 模板：每个字符给几套真实手写变体 ---------- */
function pth(x,y){
  var pts=[[x,y]];
  function last(){ return pts[pts.length-1]; }
  var api={
    L:function(x,y){ pts.push([x,y]); return api; },
    Q:function(cx,cy,x,y){
      var p0=last(), t;
      for(t=1;t<=10;t++){
        var u=t/10, v=1-u;
        pts.push([ v*v*p0[0]+2*v*u*cx+u*u*x, v*v*p0[1]+2*v*u*cy+u*u*y ]);
      }
      return api;
    },
    C:function(c1x,c1y,c2x,c2y,x,y){
      var p0=last(), t;
      for(t=1;t<=14;t++){
        var u=t/14, v=1-u;
        pts.push([ v*v*v*p0[0]+3*v*v*u*c1x+3*v*u*u*c2x+u*u*u*x,
                   v*v*v*p0[1]+3*v*v*u*c1y+3*v*u*u*c2y+u*u*u*y ]);
      }
      return api;
    },
    /* 椭圆弧：角度制，0=右，90=下（屏幕 y 向下） */
    A:function(cx,cy,rx,ry,a0,a1){
      var n=Math.max(6, Math.ceil(Math.abs(a1-a0)/12)), i, a;
      for(i=1;i<=n;i++){
        a=(a0+(a1-a0)*i/n)*Math.PI/180;
        pts.push([cx+rx*Math.cos(a), cy+ry*Math.sin(a)]);
      }
      return api;
    },
    out:function(){ return pts; }
  };
  return api;
}
/* 模板坐标系 0..100，y 向下；只取形状与比例，绝对位置无所谓 */
var TPL={
  '0':[ [ pth(50,4).A(50,50,30,46,270,630).out() ] ],
  '1':[ [ pth(32,18).L(50,5).L(50,96).out() ],
        [ pth(50,5).L(50,96).out() ],
        [ pth(32,18).L(50,5).L(50,96).out(), pth(26,96).L(74,96).out() ] ],
  '2':[ [ pth(22,22).A(50,34,32,28,205,342).L(12,88).L(92,88).out() ],
        [ pth(18,26).A(50,30,34,24,202,340).L(14,90).L(94,90).out() ],
        /* 带底圈的手写 2（小孩子常见写法） */
        [ pth(22,22).A(50,34,32,28,205,340).L(18,84).C(4,94,16,102,34,92).L(92,92).out() ] ],
  '3':[ [ pth(24,18).C(22,2,60,0,76,16).C(92,32,72,47,48,50)
            .C(74,50,92,64,86,82).C(80,97,42,100,22,86).out() ],
        [ pth(26,14).C(60,2,88,12,74,32).C(62,44,50,48,44,50)
            .C(62,52,88,60,88,78).C(88,96,52,102,24,88).out() ],
        /* 鼓包收得很靠左的写法（两个几乎闭合的弧） */
        [ pth(19,14).A(50,28,38,24,250,470).A(50,74,42,27,250,470).out() ] ],
  '4':[ [ pth(66,26).L(14,70).L(92,70).out(), pth(68,4).L(68,96).out() ],
        [ pth(68,4).L(14,68).L(94,68).out(), pth(68,4).L(68,96).out() ],
        [ pth(70,18).L(12,72).L(92,72).out(), pth(64,4).L(64,96).out() ] ],
  '5':[ [ pth(88,10).L(28,10).L(24,46).C(52,38,92,52,84,78).C(80,96,42,98,22,86).out() ],
        [ pth(86,8).L(26,8).L(22,44).C(50,36,94,50,86,76).C(82,96,44,100,20,88).out() ] ],
  '6':[ [ pth(78,6).C(46,14,28,44,26,68).C(24,94,54,102,68,88)
            .C(86,72,72,46,44,50).C(30,52,26,62,26,74).out() ],
        [ pth(74,6).C(34,18,22,52,24,74).C(26,96,58,100,70,84)
            .C(84,66,66,48,44,54).C(28,58,24,66,24,74).out() ] ],
  '7':[ [ pth(12,10).L(90,10).L(46,96).out() ],
        [ pth(10,8).L(92,8).L(56,96).out() ],
        [ pth(14,12).L(88,12).L(38,94).out() ],
        [ pth(12,10).L(90,10).L(46,96).out(), pth(34,58).L(74,58).out() ] ],
  '8':[ [ pth(50,50).C(24,48,24,16,50,16).C(76,16,76,48,50,50)
            .C(20,52,16,86,50,90).C(84,86,80,52,50,50).out() ] ],
  '9':[ [ pth(78,34).A(52,34,26,22,0,360).out(), pth(78,34).L(56,96).out() ],
        [ pth(78,30).C(72,8,32,8,28,34).C(24,56,54,62,74,48).L(58,96).out() ] ],
  'z':[ [ pth(14,12).L(88,12).L(16,88).L(90,88).out() ] ],
  's':[ [ pth(80,16).C(50,2,22,14,24,32).C(26,48,70,52,76,70)
            .C(82,92,44,100,22,86).out() ] ],
  'o':[ [ pth(50,6).A(50,50,30,44,270,630).out() ] ],
  'l':[ [ pth(48,6).L(48,94).out() ] ],
  '>':[ [ pth(14,10).L(84,50).L(14,90).out() ] ],
  '<':[ [ pth(84,10).L(16,50).L(86,90).out() ] ]
};

var TBL=null;
function table(){
  if(TBL) return TBL;
  TBL=[];
  for(var ch in TPL){
    if(!TPL.hasOwnProperty(ch)) continue;
    for(var v=0;v<TPL[ch].length;v++){
      var strokes=TPL[ch][v];
      var raw=flatPow(strokes);
      if(!raw) continue;
      var ors=orient(normalise(raw));
      for(var oi=0;oi<ors.length;oi++){
        TBL.push({ ch:ch, pts:ors[oi], f:feat(ors[oi]), n:strokes.length });
      }
    }
  }
  return TBL;
}

/* ---------- 识别 ---------- */
/* 真手写最大的三个变量：整体倾斜（旋转）、笔画斜度（切变）、写字宽窄（横向拉伸）。
   模板不该为这些「写得不一样」背锅，所以把笔迹在这几维上试几档，取最好的一档。
   每档带一点惩罚，避免靠夸张变换硬凑成别的字符。 */
var ROTS=[-12,0,12];
var SHEARS=[-0.22,-0.11,0,0.11,0.22];
var WIDEN=[0.86,1,1.16];
function enough(D){
  return !!(D && D.npts>=8 && D.span>=16 && D.inkLen>=0.55*D.span);
}
var DIGIT=/^[0-9]$/, LETTER=/^[A-Za-z]$/;
function isDigit(c){ return DIGIT.test(String(c)); }
function isLetter(c){ return LETTER.test(String(c)); }

function recognize(strokes, opt){
  opt=opt||{};
  var D=analyse(strokes);
  if(!enough(D)) return null;
  var raw=flatPow(strokes);
  if(!raw) return null;
  var np=normalise(raw);
  var ors=orient(np);
  var views=[], vi, vj, vk, vn, i;
  for(vn=0;vn<ors.length;vn++){
    var base=ors[vn];
    for(vi=0;vi<ROTS.length;vi++){
      var ang=ROTS[vi]*Math.PI/180, ca=Math.cos(ang), sa=Math.sin(ang);
      for(vj=0;vj<SHEARS.length;vj++){
        for(vk=0;vk<WIDEN.length;vk++){
          var sh=SHEARS[vj], k=WIDEN[vk], q=[];
          for(i=0;i<base.length;i++){
            var x0=base[i].x-0.5, y0=base[i].y-0.5;
            var x1=x0*ca-y0*sa, y1=x0*sa+y0*ca;
            x1=x1+sh*y1;
            x1=x1*k;
            q.push({ x:x1+0.5, y:y1+0.5 });
          }
          views.push({ pts:q, f:feat(q),
                       pen:0.004*Math.abs(ROTS[vi])/12 + 0.006*Math.abs(sh)/0.22
                          + 0.005*Math.abs(k-1)/0.20 });
        }
      }
    }
  }
  var T=table(), byCh={}, ch, e, d, t, best, fp, dd;
  var ns=D.n;
  for(i=0;i<T.length;i++){
    e=T[i];
    best=1e9;
    for(t=0;t<views.length;t++){
      fp=views[t].pen + 0.12*featDist(views[t].f, e.f);
      if(fp>=best) continue;
      dd=meanDistCut(views[t].pts, e.pts, best-fp);
      if(dd+fp<best) best=dd+fp;
    }
    best+=0.018*Math.min(2, Math.abs(ns-e.n));       /* 笔数差得太多，扣一点分 */
    if(byCh[e.ch]===undefined || best<byCh[e.ch]) byCh[e.ch]=best;
  }
  var list=[];
  for(ch in byCh) if(byCh.hasOwnProperty(ch)){
    var bonus=0;
    if(opt.math && isDigit(ch)) bonus=0.015;        /* 数学语境先信数字 */
    else if(!opt.math && isLetter(ch)) bonus=0.025; /* 英语语境先信字母 */
    list.push({ ch:ch, d:byCh[ch]-bonus, raw:byCh[ch] });
  }
  list.sort(function(a,b){ return a.d-b.d; });
  var bestC=list[0], second=list[1]||null;
  return { ch:bestC.ch, d:bestC.d, raw:bestC.raw, second:second, list:list, D:D, np:np };
}

/* ---------- 对外：纠错 ---------- */
/* 系统给的字 ↔ 我们可能认出的数字：只在数学语境下启用。
 * 数字→数字不查这张表（由「明显更自信」规则把关）。 */
var CONFUSE={
  '>':['7'], '<':['7'], '?':['7'], 'T':['7'], 't':['7'], 'f':['7'], 'F':['7'],
  'z':['2','3'], 'Z':['2','3'],
  'l':['1'], 'I':['1'], 'i':['1'], '!':['1'], '|':['1'], 'j':['1'], 'J':['1'], '\'':['1'],
  'O':['0'], 'o':['0'], 'D':['0'], 'Q':['0'], 'U':['0'], 'C':['0'],
  's':['5','3'], 'S':['5'],
  'b':['6'], 'G':['6'],
  'g':['9'], 'q':['9'], 'a':['9'],
  'B':['8'],
  'A':['4'], 'y':['4'], 'Y':['4'],
  '=':['7','2'], '-':['7'], '−':['7'], '×':['4'], '+':['4'], '_':['2']
};
var CONTEXT={
  '>':'7', '<':'7', 'l':'1', 'I':'1', '|':'1', 'O':'0', 'o':'0',
  's':'5', 'S':'5', 'g':'9', 'q':'9', 'b':'6', 'B':'8'
};
var PUNCT=/^[|/\\?!=+,.;:·‖<>×÷−\-_'\s]+$/;

var LIMIT=0.130;   /* 最佳模板距离上限：超过就说明这笔迹不像我们认识的任何字符 */
var MARGIN=0.010;  /* 第一名与第二名的差距下限 */
var KEEP=0.018;    /* 一般情形：系统结果与我们的差距不到这个值 → 相信系统 */
var KEEP_D=0.040;  /* 数字改数字：系统本来认数字就准，要有压倒性证据才推翻 */
var KEEP_L=0.018;  /* 数字改回字母（英语语境）：接近就按语境还原 */

function correct(inserted, strokes, opt){
  opt=opt||{};
  var txt=String(inserted||'');
  if(txt.length!==1) return null;
  var D=analyse(strokes);
  if(!enough(D)) return null;

  /* ① 符号优先：斜杠按倾斜角、等号/加号/乘号等强结构（系统给的是字母或标点才改） */
  var sym=symbolOf(D);
  if(sym && sym.conf>=0.84 && txt!==sym.ch && (isLetter(txt) || PUNCT.test(txt))){
    /* 单独一根竖线是最弱的符号：数学里它就是 1，英语里它就是 l。
       真要用 |（绝对值）请点符号栏里的 |。 */
    if(sym.ch==='|') return opt.math? '1' : null;
    return sym.ch;
  }

  /* ② 字形匹配 */
  var g=recognize(strokes,opt);
  if(!g || g.d>LIMIT) return null;
  var c=g.ch;
  var isD=isDigit(c), isL=isLetter(c);

  /* 单纯的闭合圈：0 和 o 的形状几乎一模一样，谁对谁错只能由语境定 ——
     数学里就是 0，英语里就是 o。这类不去比距离。 */
  if(D.closed && D.n===1 && (c==='0' || c==='o')){
    var loop=opt.math? '0':'o';
    if(txt!==loop && ((opt.math && isLetter(txt)) || (!opt.math && isDigit(txt)))) return loop;
  }

  /* 系统结果自己也在候选里 —— 除非我们明显更有把握，否则保留系统的。
     数字对数字要求最高的「证据门槛」：系统本来认数字就很准，
     我们只在它确实认错（差距很大）时才推翻，避免把对的 4 改成 1。 */
  var dSys=null, i, kk;
  for(i=0;i<g.list.length;i++) if(g.list[i].ch===txt){ dSys=g.list[i].d; break; }
  if(dSys===null && /^[A-Z]$/.test(txt)){
    kk=txt.toLowerCase();                                  /* 大写的 S/Z/O 按小写模板算同一形状 */
    for(i=0;i<g.list.length;i++) if(g.list[i].ch===kk){ dSys=g.list[i].d; break; }
  }
  if(dSys!==null){
    var need=KEEP;
    if(isD && isDigit(txt)) need=KEEP_D;
    else if(isL && isDigit(txt)) need=KEEP_L;
    if((g.d - dSys) > -need) return null;
  }
  /* 第一名没有明显领先 → 不猜（纠错表已经明确支持这个替换时除外） */
  var supported=!!(opt.math && CONFUSE[txt] && CONFUSE[txt].indexOf(c)>=0);
  if(!supported && g.second && (g.second.d - g.d) < MARGIN) return null;

  if(isD){
    if(isDigit(txt)) return c===txt? null : c;               /* 2↔3 这类数字互错 */
    if(opt.math){
      if(CONFUSE[txt] && CONFUSE[txt].indexOf(c)>=0) return c;
      if(!isLetter(txt)) return c;
    }
    return null;
  }
  if(isLetter(c)){
    if(isDigit(txt) && !opt.math) return c;                  /* 英语语境：把误识别的数字还原成字母 */
    return null;                                             /* 字母→字母绝不改，避免拼写被改坏 */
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
function classifyStrokes(list,opt){
  var D=analyse(list);
  if(!D) return '';
  var sym=symbolOf(D,opt);
  return sym? sym.ch : '';
}
function digitsOf(strokes, opt){
  var g=recognize(strokes,opt);
  if(!g) return [];
  var out=[];
  for(var i=0;i<g.list.length;i++){
    if(isDigit(g.list[i].ch)) out.push({ ch:g.list[i].ch, s:Math.max(0,1-g.list[i].d/0.3), d:g.list[i].d });
  }
  return out;
}

window.GlyphRec={
  analyse:analyse,
  symbolOf:symbolOf,
  dashFor:dashFor,
  recognize:recognize,
  digits:digitsOf,
  classifyStrokes:classifyStrokes,
  correct:correct,
  contextFix:contextFix,
  enough:enough,
  _templates:table
};
})();
