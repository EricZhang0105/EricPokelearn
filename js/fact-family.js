/* =========================================================
   PokeLearn · Fact Family 事实族题库（v94）
   ---------------------------------------------------------
   一道「复合题」= 一个数字家族的一组四式同屏：
     加法 0+N / N+0 …… 减法 N−0 / N−N
   初级 = 带蓝框教学图（点计数框填数，纯过程辅助）；
   高级 = 纯数字速算。四个子式各自选答案，全对才算这题完成。

   家族 N=1..9；按 a+b=N (a<=b) 归组：
     {0,N} 零组：0+N, N+0, N−0, N−N（四题）
     {a,b} a<b ：a+b, b+a, N−b, N−a（四题）
     {a,a} 相等组：a+a, N−a（两题）
   生成器用 spread 逐轮扩大「取哪一组 / 哪个家族 / 难度」来扩容，
   保证题库足够大且不重放（指纹由引擎 qKey/contentKey 保证）。
   ========================================================= */
(function(global){
'use strict';

function ri(a,b){ return Math.floor(Math.random()*(b-a+1))+a; }
function pick(a){ return a.length?a[ri(0,a.length-1)]:null; }
function shuffle(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){const j=ri(0,i);const t=a[i];a[i]=a[j];a[j]=t;} return a; }

function allGroups(n){ const g=[]; for(let a=0;a<=Math.floor(n/2);a++) g.push([a,n-a]); return g; }
function totalFacts(n){ return 2*(n+1); }

/* 一个子式：{txt, a, b, ans, kind, badge} */
function groupSubs(n,g){
  const a=g[0], b=g[1];
  if(a===0) return [
    {txt:'0 + '+n, a:0, b:n, ans:n, kind:'add', badge:'0+数'},
    {txt:n+' + 0', a:n, b:0, ans:n, kind:'add', badge:'数+0'},
    {txt:n+' − 0', a:n, b:0, ans:n, kind:'sub', badge:'减0'},
    {txt:n+' − '+n, a:n, b:n, ans:0, kind:'sub', badge:'减自身'}
  ];
  if(a===b) return [
    {txt:a+' + '+b, a:a, b:b, ans:n, kind:'add', badge:'相等相加'},
    {txt:n+' − '+a, a:n, b:a, ans:a, kind:'sub', badge:'平分'}
  ];
  return [
    {txt:a+' + '+b, a:a, b:b, ans:n, kind:'add', badge:'小+大'},
    {txt:b+' + '+a, a:b, b:a, ans:n, kind:'add', badge:'大+小'},
    {txt:n+' − '+b, a:n, b:b, ans:a, kind:'sub', badge:'减大数'},
    {txt:n+' − '+a, a:n, b:a, ans:b, kind:'sub', badge:'减小数'}
  ];
}

function optsFor(ans){
  const pool=[];
  [ans-1,ans+1,ans-2,ans+2,ans-3].forEach(v=>{ if(v>=0&&v<=10&&v!==ans&&pool.indexOf(v)<0) pool.push(v); });
  const distr=pool.slice(0,3);
  for(let i=0;i<=10&&distr.length<3;i++) if(i!==ans&&distr.indexOf(i)<0) distr.push(i);
  return shuffle([ans].concat(distr));
}

/* 蓝框教学图（内联样式与正式版一致，紧凑版） */
function addVisual(a,b){
  const big=Math.max(a,b), small=Math.min(a,b);
  const zero=(small===0);
  let h='<div class="ff-demo"><div class="ff-tip">'+(zero?('Adding 0 = no extra step. Stay at '+big):('Start from '+big+', count on '+small+' — not from 1'))+'</div>';
  h+='<div class="ff-diagram">';
  h+='<div class="bc-start-box"><div class="bc-start-num">'+big+'</div><div class="bc-start-cap">START</div></div>';
  h+='<span class="bc-arrow">→</span><div class="ff-count-group">';
  h+='<svg class="bc-brace" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d="M2 28 C2 12, 20 6, 47 6 L50 2 L53 6 C80 6, 98 12, 98 28" fill="none" stroke="#C4661B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  h+='<div class="bc-brace-label">'+(zero?'count on 0':'count on '+small)+'</div><div class="ff-dash-wrap">';
  if(zero) h+='<span class="ff-empty">no steps<br>(+0)</span>';
  const lim=Math.min(small,10);
  for(let i=1;i<=lim;i++) h+='<button class="bc-count-box ff-box" type="button" aria-label="count '+i+'"><span class="bc-q">?</span><span class="bc-cap">count '+i+'</span></button>';
  h+='</div></div></div><div class="ff-hint">'+(zero?'Adding 0 = no jump. It stays at '+big:'👆 Tap a box, then pick the number')+'</div>';
  h+='<div class="bc-picker" hidden><div class="bc-picker-title">Pick a number</div><div class="bc-picker-grid">';
  for(let v=0;v<=10;v++) h+='<button type="button" data-v="'+v+'">'+v+'</button>';
  h+='</div></div></div>';
  return h;
}
function subVisual(a,b){
  const zero=(b===0);
  let h='<div class="ff-demo"><div class="ff-tip">'+(zero?('Subtracting 0 = no step. Stay at '+a):('Start from '+a+', count back '+b+' — not from 1'))+'</div>';
  h+='<div class="ff-diagram sc-diagram">';
  h+='<div class="bc-start-box"><div class="bc-start-num">'+a+'</div><div class="bc-start-cap">START</div></div>';
  h+='<span class="bc-arrow">←</span><div class="ff-count-group">';
  h+='<svg class="bc-brace" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d="M2 28 C2 12, 20 6, 47 6 L50 2 L53 6 C80 6, 98 12, 98 28" fill="none" stroke="#C4661B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  h+='<div class="bc-brace-label">'+(zero?'count back 0':'count back '+b)+'</div><div class="ff-dash-wrap sc-dash">';
  if(zero) h+='<span class="ff-empty">no steps<br>(−0)</span>';
  const lim=Math.min(b,10);
  for(let i=1;i<=lim;i++) h+='<button class="bc-count-box ff-box" type="button" aria-label="count '+i+'"><span class="bc-q">?</span><span class="bc-cap">count '+i+'</span></button>';
  h+='</div></div></div><div class="ff-hint">'+(zero?'Subtracting 0 = no jump. It stays at '+a:'👆 Tap a box, then pick the number')+'</div>';
  h+='<div class="bc-picker" hidden><div class="bc-picker-title">Pick a number</div><div class="bc-picker-grid">';
  for(let v=0;v<=10;v++) h+='<button type="button" data-v="'+v+'">'+v+'</button>';
  h+='</div></div></div>';
  return h;
}

/*
 * 生成一道复合 family 题。
 * 结构：type='family'，subs=[{txt,kind,visual,options,answer,badge}]，
 *       family={n,a,b,level,groupLabel}，answer 取第一个子式的答案（占位，判分由 bindFamily 逐子式处理）。
 */
function makeFamily(n,g,level){
  const subs=groupSubs(n,g);
  const items=subs.map(s=>{
    const visual=(level==='easy')?(s.kind==='add'?addVisual(s.a,s.b):subVisual(s.a,s.b)):'';
    return {txt:s.txt, kind:s.kind, badge:s.badge, visual:visual,
      options:optsFor(s.ans).map(String), answer:String(s.ans)};
  });
  const groupLabel=(g[0]===0)?('zero group '+g[0]+'+'+n):(g[0]===g[1]?('double group '+g[0]+'+'+g[1]):('pair '+g[0]+'+'+g[1]));
  const explain='Same three numbers: '+g[0]+', '+g[1]+', '+n+'. Addition and subtraction undo each other.';
  return {
    type:'family', prompt:level==='easy'?'Fact family · with picture':'Fact family · speed',
    sub:'All about '+n+' — '+groupLabel,
    family:{n:n, a:g[0], b:g[1], level:level, groupLabel:groupLabel, total:totalFacts(n)},
    items:items, answer:String(items[0].answer),     explain:explain,
    /* v99 · 之前这里把四个子式的答案全拼进去（"1 + 3 equals 4"），
       进题自动播报 / 点 🔊 都会把答案念出来。改成只念题目，且 noAuto
       让这个题型不再进题自动播报；手动 🔊 仍可读题，但不泄露答案。 */
    speak:{text:'Fact family for '+n+'. '+items.map(x=>
      x.txt.replace(/\+/g,' plus ').replace(/−/g,' minus ').replace(/\s+/g,' ').trim()+' equals what?'
    ).join('. '),lang:'en-US',noAuto:true}
  };
}

/* 生成器：n 道题，spread 逐轮放大可选家族/组/难度 */
function genFamily(n,opts){
  n=Math.max(1,Number(n)||10);
  const spread=Math.max(0,Number(opts&&opts.spread)||0);
  const levelHint=opts&&opts.level; // 1..5，来自引擎难度
  const out=[], seen=new Set();
  let guard=0;
  const families=(spread<2)?[4,5,6,7,8,9]:[1,2,3,4,5,6,7,8,9];
  while(out.length<n && guard++<n*60){
    const F=pick(families), groups=allGroups(F);
    const g=pick(groups);
    /* 难度：level 1-2 偏初图解，3-5 偏速算；spread 大时两档都出 */
    let level;
    if(spread>=2) level=(guard%2===0)?'easy':'hard';
    else level=(levelHint&&levelHint>=3)?'hard':'easy';
    const key=[F,g[0],g[1],level].join('|');
    if(seen.has(key)) continue;
    seen.add(key);
    out.push(makeFamily(F,g,level));
  }
  return out;
}

const FF={ genFamily:genFamily, makeFamily:makeFamily, allGroups:allGroups,
  totalFacts:totalFacts, groupSubs:groupSubs, addVisual:addVisual, subVisual:subVisual };

if(typeof module!=='undefined'&&module.exports) module.exports=FF;
global.FactFamily=FF;
})(typeof window!=='undefined'?window:globalThis);
