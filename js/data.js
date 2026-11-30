/* =========================================================
   PokeLearn · 课程数据层 v3
   - 宝可梦图库 / 进化常量见 js/pokemon.js（本文件之前加载）
   - CURRICULUM：数学(按 MOE K1 分阶) / 英文(含分级读物) / 中文(拼音)
   - 题目对象均为纯数据，可序列化存入错题本：
     { type:'choice'|'type'|'build'|'passage', prompt, sub, visual, speak,
       options:[], answer, tiles:[], explain }
   ========================================================= */

/* ---------------- 工具函数 ---------------- */
/* 数学难度：由 js/question-engine.js 按累计答对数设置（1–5）。
   数字上限随难度放大，题目空间随之变大 —— 这就是数学的「自动扩容」。 */
let MATH_LEVEL = 1;
function setMathLevel(n){ MATH_LEVEL = Math.max(1, Math.min(5, Number(n)||1)); }
function mCap(base, step){ return base + (MATH_LEVEL-1)*step; }
function ri(min,max){ return Math.floor(Math.random()*(max-min+1))+min; }
function pick(arr){ return arr[ri(0,arr.length-1)]; }
function shuffle(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){const j=ri(0,i);[a[i],a[j]]=[a[j],a[i]];} return a; }
function numOptions(answer,min,max){
  const s=new Set([Number(answer)]);
  let guard=0;
  while(s.size<4 && guard++<80){
    const d=Number(answer)+ri(-3,3);
    if(d>=min&&d<=max&&d!==Number(answer)&&!s.has(d)) s.add(d);
  }
  /* 边界值（例如答案正好等于 max，附近凑不满 4 个不同数）必须能兜底退出，
     旧版在这里会无限循环，导致整节课白屏卡死。先取离答案最近的数字。 */
  for(let k=1;k<=12&&s.size<4;k++){
    [Number(answer)-k,Number(answer)+k].forEach(d=>{
      if(d>=min&&d<=max&&!s.has(d)&&s.size<4) s.add(d);
    });
  }
  for(let d=min;d<=max&&s.size<4;d++) if(!s.has(d)) s.add(d);
  let v=Number(answer)+1;
  while(s.size<4){ if(!s.has(v)) s.add(v); v++; }
  return shuffle([...s]).map(String);
}
/* =========================================================
   数学图形：全部使用本地官方宝可梦精灵图（v26）
   - 4 + 3 → 「4 只皮卡丘 + 3 只皮卡丘」
   - 减法只画被减数 a 只，末尾 b 只变灰划 ✕，绝不把答案画出来
   - petKey 会进入 QEngine 的题目指纹，换一只宝可梦算一道新题
   ========================================================= */
const MATH_PETS = [
  {id:25,  name:'Pikachu',    cn:'皮卡丘'},
  {id:1,   name:'Bulbasaur',  cn:'妙蛙种子'},
  {id:4,   name:'Charmander', cn:'小火龙'},
  {id:7,   name:'Squirtle',   cn:'杰尼龟'},
  {id:39,  name:'Jigglypuff', cn:'胖丁'},
  {id:52,  name:'Meowth',     cn:'喵喵'},
  {id:54,  name:'Psyduck',    cn:'可达鸭'},
  {id:133, name:'Eevee',      cn:'伊布'},
  {id:172, name:'Pichu',      cn:'皮丘'},
  {id:173, name:'Cleffa',     cn:'皮宝宝'},
  {id:16,  name:'Pidgey',     cn:'波波'},
  {id:143, name:'Snorlax',    cn:'卡比兽'}
];
function mathPet(){ return pick(MATH_PETS); }
function petKey(pet){ return 'pk'+(pet && pet.id ? pet.id : 25); }
function petGroup(n, pet, opts){
  opts=opts||{}; pet=pet||MATH_PETS[0];
  const removed=Number(opts.removed)||0;
  const tint=opts.tint||'';
  const dense = n>30 ? ' pet-dense' : (n>14 ? ' pet-mid' : '');
  let cells='';
  for(let i=0;i<n;i++){
    const gone = removed>0 && i>=n-removed;
    cells+='<span class="pet-cell'+(gone?' pet-gone':'')+'">'
      +'<img class="pet-img" src="'+pokeImg(pet.id)+'" alt="'+pet.name+'" loading="lazy">'
      +(gone?'<span class="pet-cross">✕</span>':'')
      +'</span>';
  }
  return '<div class="pet-grid '+tint+dense+'" data-pet="'+pet.id+'">'+cells+'</div>';
}
/* 一组算式对应一幅图：加法左右两组，减法一组里划掉末尾若干个 */
function petVisual(a,b,op,pet){
  if(op==='+') return petGroup(a,pet,{tint:'pet-part-a'})
    +'<div class="pet-op">+</div>'+petGroup(b,pet,{tint:'pet-part-b'});
  return petGroup(a,pet,{removed:b,tint:'pet-part-a'})
    +'<div class="pet-op pet-minus">− '+b+' ✕</div>';
}
/* 兼容旧调用：万一还有代码走老函数，也一律落到宝可梦图 */
function blocks(n,opts){ return petGroup(n,MATH_PETS[0],{removed:(opts&&opts.removed)||0}); }
function emojiGroup(n){ return petGroup(n,MATH_PETS[0]); }

/* ---------- 数学解题思路（新加坡 CPA / Number Bonds / Make-10 思维） ----------
   答对后作为 explain 展示，并由 answerSpeak 用英文朗读——和英文模块的
   「答对 → 讲思路」一致，让小朋友更快形成快捷心算思维。 */
function mathTip(op,x,y,ans){
  x=Number(x)||0; y=Number(y)||0; ans=Number(ans)||0;
  if(op==='bonds')
    return `Part-part-whole: ${x} and ${y} are the parts, ${ans} is the whole. ${x} + ${y} = ${ans}.`;
  if(op==='+'){
    if(ans<=10){
      const seq=[]; for(let n=x+1;n<=ans;n++) seq.push(n);
      if(seq.length>0 && seq.length<=5)
        return `Count on: start from ${x}, count ${y} more — ${seq.join(', ')}. ${x} + ${y} = ${ans}.`;
      return `Start from ${x} and count ${y} more. ${x} + ${y} = ${ans}.`;
    }
    const big=Math.max(x,y), need=10-big, left=ans-10;
    if(need>0 && left>=0)
      return `Make 10 first: ${big} + ${need} = 10, then 10 + ${left} = ${ans}. Quick trick!`;
    return `${x} + ${y} = ${ans}.`;
  }
  if(op==='-'){
    if(x<=10)
      return `Think addition: ${ans} and ${y} make ${x} — ${ans} + ${y} = ${x}. So ${x} − ${y} = ${ans}.`;
    const back=x-10;
    if(y>back)
      return `Back to 10 first: ${x} − ${back} = 10, then 10 − ${y-back} = ${ans}. Quick trick!`;
    return `Count back from ${x}, ${y} steps. ${x} − ${y} = ${ans}.`;
  }
  return `${x} ${op} ${y} = ${ans}.`;
}
function mathTipSpeak(t){ return {text:t, lang:'en-US'}; }

/* ---------------------------------------------------------
   v85 · Number Bonds to 10 教学图（照 Eric 手写样例定稿）
   题目区不放任何宝可梦图形：大数放蓝色 START 方框 → 往后数 small 步，
   每步画一个可点的计数方框（初始 ?），用虚线大方框围住，上方大括号标
   "count on small"。孩子点方框 → 数字条选数字填进去（纯过程，不判分），
   最终答案仍由下方选项选择；题目任何位置都不印出得数。
   答对后 solutionHtml 揭示：③ 所以 a+b=w（含接着数序列）
   ④ 交换 b+a=w（蓝色=大数、橙色=小数的对照图）  ⑤ w 的全部拆法（本题那对高亮）。
   --------------------------------------------------------- */
function bondChainVisual(a,b){
  const big=Math.max(a,b), small=Math.min(a,b);
  let h='<div class="bc-demo">';
  h+='<div class="bc-step"><span class="bc-idx">1</span> Which number is bigger? <b>'+big+'</b> is bigger than '+small+' → start from <b>'+big+'</b>.</div>';
  h+='<div class="bc-step"><span class="bc-idx">2</span> Count on '+small+' more — do NOT count from 1:</div>';
  h+='<div class="bc-diagram">';
  h+='<div class="bc-start-box"><div class="bc-start-num">'+big+'</div><div class="bc-start-cap">START</div></div>';
  h+='<span class="bc-arrow">→</span>';
  h+='<div class="bc-count-group">';
  h+='<svg class="bc-brace" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">'
    +'<path d="M2 28 C2 12, 20 6, 47 6 L50 2 L53 6 C80 6, 98 12, 98 28"'
    +' fill="none" stroke="#C4661B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  h+='<div class="bc-brace-label">count on '+small+'</div>';
  h+='<div class="bc-dash-wrap">';
  for(let i=1;i<=small;i++){
    h+='<button class="bc-count-box" data-slot="'+i+'" type="button" aria-label="count '+i+'">'
      +'<span class="bc-q">?</span><span class="bc-cap">count '+i+'</span></button>';
  }
  h+='</div></div></div>';
  h+='<div class="bc-hint">👆 Tap a box, then pick the number</div>';
  h+='<div class="bc-picker" hidden><div class="bc-picker-title">Pick a number</div><div class="bc-picker-grid">';
  for(let n=0;n<=10;n++) h+='<button type="button" data-v="'+n+'">'+n+'</button>';
  h+='</div></div>';
  h+='<div class="bc-foot">Count the steps: 1, 2 … '+small+'. What number do you land on?</div>';
  h+='</div>';
  return h;
}
function bondSolution(a,b,w){
  const big=Math.max(a,b), small=Math.min(a,b);
  const seq=[]; for(let i=1;i<=small;i++) seq.push(big+i);
  let h='<div class="sol-card bc-sol">'
    +'<div class="sol-title">🧠 How we got '+w+'</div>'
    +'<div class="sol-step-line"><span class="bc-idx">3</span> So <b>'+a+' + '+b+' = '+w+'</b>. Start from the bigger number '+big+', count '+small+' more: '+seq.join(', ')+'. You land on <b>'+w+'</b>.</div>'
    +'<div class="sol-step-line"><span class="bc-idx">4</span> Flip them → <b>'+b+' + '+a+' = '+w+'</b> too. Same parts: one '+big+' and one '+small+'. Order does not change the whole.</div>'
    +'<div class="bc-flip-demo">'
      +'<div class="bc-flip-row"><span class="bc-part bc-part-blue">'+big+'</span><span class="bc-op">+</span><span class="bc-part bc-part-orange">'+small+'</span><span class="bc-op">=</span><span class="bc-whole">'+w+'</span></div>'
      +'<div class="bc-flip-row"><span class="bc-part bc-part-orange">'+small+'</span><span class="bc-op">+</span><span class="bc-part bc-part-blue">'+big+'</span><span class="bc-op">=</span><span class="bc-whole">'+w+'</span></div>'
    +'</div>'
    +'<div class="sol-step-line"><span class="bc-idx">5</span> All the number bonds of <b>'+w+'</b> — every pair of parts that makes '+w+':</div>'
    +'<div class="bc-bonds">';
  for(let x=1;x<=Math.floor(w/2);x++){
    const y=w-x, here=(x===small&&y===big);
    h+='<div class="bc-bond'+(here?' bc-bond-here':'')+'">'+x+' + '+y+' = '+w+'</div>';
    if(x!==y) h+='<div class="bc-bond'+(here?' bc-bond-here':'')+'">'+y+' + '+x+' = '+w+'</div>';
  }
  h+='</div><div class="bc-note">Blue boxes = the parts in this question ✨</div></div>';
  return h;
}

/* ---------------------------------------------------------
   v86 · Subtraction within 10 教学图（照 Eric 手写样例）
   减法 = 从整体 a 往回数 b 步（加法往大数前方数，减法往大数后方数）。
   蓝框锚点 a 放最右、箭头朝左；b 个可点填数框靠锚点最近的标 count 1，
   逐格往左 count 2…count b。所有框初始留 ?（包括最后一格 = 答案），
   题目区绝不泄露得数。点框 → 数字条填入，纯过程辅助不判分。
   答对后 solutionHtml 揭示：③ 所以 a−b=w（含往回数序列）
   ④ 所有「差为 w」的减法式子（本题那条高亮）。
   --------------------------------------------------------- */
function subChainVisual(a,b){
  let h='<div class="bc-demo">';
  h+='<div class="bc-step"><span class="bc-idx">1</span> We start from <b>'+a+'</b> — the whole. Addition counts up; subtraction counts <b>back</b>.</div>';
  h+='<div class="bc-step"><span class="bc-idx">2</span> Count back '+b+' steps — do NOT count from 1:</div>';
  h+='<div class="bc-diagram sc-diagram">';
  h+='<div class="bc-start-box"><div class="bc-start-num">'+a+'</div><div class="bc-start-cap">START</div></div>';
  h+='<span class="bc-arrow sc-arrow">←</span>';
  h+='<div class="bc-count-group">';
  h+='<svg class="bc-brace" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">'
    +'<path d="M2 28 C2 12, 20 6, 47 6 L50 2 L53 6 C80 6, 98 12, 98 28"'
    +' fill="none" stroke="#C4661B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  h+='<div class="bc-brace-label">count back '+b+'</div>';
  h+='<div class="bc-dash-wrap sc-dash">';
  for(let i=1;i<=b;i++){
    h+='<button class="bc-count-box" data-slot="'+i+'" type="button" aria-label="count '+i+'">'
      +'<span class="bc-q">?</span><span class="bc-cap">count '+i+'</span></button>';
  }
  h+='</div></div></div>';
  h+='<div class="bc-hint">👆 Tap a box, then pick the number</div>';
  h+='<div class="bc-picker" hidden><div class="bc-picker-title">Pick a number</div><div class="bc-picker-grid">';
  for(let n=0;n<=10;n++) h+='<button type="button" data-v="'+n+'">'+n+'</button>';
  h+='</div></div>';
  h+='<div class="bc-foot">Count back: 1, 2 … '+b+'. What number do you land on?</div>';
  h+='</div>';
  return h;
}
function subSolution(a,b,w){
  const seq=[]; for(let i=1;i<=b;i++) seq.push(a-i);
  let h='<div class="sol-card bc-sol">'
    +'<div class="sol-title">🧠 How we got '+w+'</div>'
    +'<div class="sol-step-line"><span class="bc-idx">3</span> So <b>'+a+' − '+b+' = '+w+'</b>. Start from the whole '+a+', count back '+b+' steps: '+seq.join(', ')+'. You land on <b>'+w+'</b>.</div>'
    +'<div class="sol-step-line"><span class="bc-idx">4</span> All subtractions that leave <b>'+w+'</b> — every pair whose difference is '+w+':</div>'
    +'<div class="bc-rel">';
  for(let x=w+1;x<=Math.min(w+4,10);x++){
    const y=x-w, here=(x===a&&y===b);
    h+='<div class="bc-rel-item'+(here?' bc-rel-here':'')+'">'+x+' − '+y+' = '+w+'</div>';
  }
  h+='</div><div class="bc-note">Blue box = the one from this question ✨</div></div>';
  return h;
}

/* =========================================================
   数学 · 新加坡 MOE 大纲（全英文，20以内）
   Level 1 = N2/K1 起步 · Level 2 = K1 · Level 3 = K1/K2
   ========================================================= */
const MATH = [
  /* 汇总页（只读挂图）：ref 字段让课程列表直接打开 chart，不走「选宝可梦 → 答题」 */
  { id:'m-facts', ref:'math-facts', title:'Facts Chart', emoji:'📊',
    desc:'Number bonds · addition · subtraction within 10 (tap to hear)' },

  { id:'m-count', level:1, title:'Counting 1–10', emoji:'🔢',
    desc:'Count objects and recognise numbers (MOE N2)',
    make(){
      const out=[];
      for(let i=0;i<10;i++){
        const n=ri(1,mCap(10,6)), pet=mathPet();
        out.push({type:'choice', prompt:`How many?`, visual:petGroup(n,pet), petKey:petKey(pet),
          speak:{text:`Count the ${pet.name}. How many?`,lang:'en-US'},
          options:numOptions(n,1,mCap(10,6)), answer:String(n),
          explain:`There are ${n} ${pet.name}. Touch each one as you count: 1, 2, …, ${n}.`,
          answerSpeak:mathTipSpeak(`There are ${n} ${pet.name}. Count one by one: 1, 2, up to ${n}.`)});
      }
      return out;
    }},

  { id:'m-bonds10', level:1, title:'Number Bonds to 10', emoji:'🧩',
    desc:'Big number first, count on the small part (MOE N2/K1)',
    make(){
      const out=[];
      for(let i=0;i<10;i++){
        /* v84 · 照手写步骤：整体 w（5–10），拆成「大数 big + 小数 small」，
           small 控制 1–4（接着数步数短）；题干随机把大小顺序打乱，
           让孩子先判断哪个数大，而不是死记从左往右。 */
        const w=ri(5,10);
        // small 上限取 floor((w-1)/2)：保证 big=w-small 严格大于 small（判断大数才有意义），
        // 再与 4 取小控制接着数步数短。
        const small=ri(1,Math.min(4,Math.floor((w-1)/2))), big=w-small;
        const a=(i%2===0)?big:small, b=(i%2===0)?small:big;
        const ex=`${big} is bigger than ${small}, so start from ${big} and count on ${small} more: ${a} + ${b} = ${w}.`;
        out.push({type:'choice', prompt:`Number bonds · count on`, sub:`${a} + ${b} = ?`,
          visual:bondChainVisual(a,b),
          speak:{text:`${a} plus ${b} equals what?`,lang:'en-US'},
          options:numOptions(w,2,mCap(10,6)), answer:String(w),
          explain:ex, answerSpeak:mathTipSpeak(ex), solutionHtml:bondSolution(a,b,w), tag:'bonds10'});
      }
      return out;
    }},

  { id:'m-sub10', level:2, title:'Subtraction within 10', emoji:'➖',
    desc:'Count back from the whole number (MOE K1)',
    make(){
      const out=[];
      for(let i=0;i<10;i++){
        /* v86 · 照手写：从整体 a 往回数 b 步。a 取 5–10（蓝框锚点够大），
           b 取 1–4（往回数步数短，且保证 a−b≥1）。 */
        const a=ri(5,10), b=ri(1,Math.min(4,a-2)); const ans=a-b;
        const ex=`Start from ${a} and count back ${b}: ${Array.from({length:b},(_,k)=>a-k-1).join(', ')}. So ${a} − ${b} = ${ans}.`;
        out.push({type:'choice', prompt:`Subtraction · count back`, sub:`${a} − ${b} = ?`,
          visual:subChainVisual(a,b),
          speak:{text:`${a} minus ${b} equals what?`,lang:'en-US'},
          options:numOptions(ans,0,mCap(9,6)), answer:String(ans),
          explain:ex, answerSpeak:mathTipSpeak(ex), solutionHtml:subSolution(a,b,ans), tag:'sub10'});
      }
      return out;
    }},

  { id:'m-word', level:3, title:'Math Word Problems', emoji:'📖',
    desc:'Read a story and work out the answer (MOE K1/K2)',
    make(){
      /* 一套题 = 8 个故事。为避免「同一套题里出现重复题目」：
         1) 8 个角色/物品互不相同（shuffle 后取 8 个）
         2) 加、减各 4 个句式，句式也互不相同
         3) 角色 × 句式 一一配对 → 8 道题的题干必然两两不同 */
      /* 12 个小朋友各配一只宝可梦：题干用宝可梦名字，配图用同一只精灵。
         宝可梦名称复数不加 s（官方用法），所以 v 直接用名字。 */
      const NAMES=['Sam','Lily','Tom','May','Ben','Ann','Ken','Zoe','Mia','Tim','Ella','Leo'];
      const CAST=NAMES.map((n,i)=>({n, pet:MATH_PETS[i], v:MATH_PETS[i].name}));
      const ADD=[
        t=>`${t.n} has ${t.a} ${t.pet.name}. ${t.n} gets ${t.b} more. How many ${t.v} now?`,
        t=>`${t.n} has ${t.a} ${t.pet.name}. Grandma gives ${t.b} more. How many ${t.v} does ${t.n} have?`,
        t=>`${t.n} finds ${t.b} ${t.pet.name}. ${t.n} already has ${t.a} ${t.pet.name}. How many ${t.v} in all?`,
        t=>`${t.n} has ${t.a} ${t.pet.name}. ${t.n} buys ${t.b} more. How many ${t.v} in all?`,
        t=>`There are ${t.a} ${t.pet.name} on the table. Mom puts ${t.b} more there. How many ${t.v} on the table?`,
        t=>`${t.n} has ${t.a} ${t.pet.name} in a box. ${t.n} puts ${t.b} more in. How many ${t.v} in the box?`,
      ];
      const SUB=[
        t=>`${t.n} has ${t.a} ${t.pet.name}. ${t.n} gives ${t.b} away. How many ${t.v} left?`,
        t=>`${t.n} has ${t.a} ${t.pet.name}. ${t.n} takes ${t.b} out. How many ${t.v} left?`,
        t=>`${t.n} has ${t.a} ${t.pet.name} on the table. ${t.b} of them fall down. How many ${t.v} are still on the table?`,
        t=>`${t.n} has ${t.a} ${t.pet.name}. ${t.n} gives ${t.b} to a friend. How many ${t.v} left?`,
        t=>`${t.n} has ${t.a} ${t.pet.name} in a bag. ${t.b} of them are lost. How many ${t.v} are in the bag?`,
        t=>`${t.n} has ${t.a} ${t.pet.name}. Mom takes ${t.b} away. How many ${t.v} left?`,
      ];
      const people = shuffle(CAST).slice(0,10);
      const kinds  = shuffle([
        ...shuffle(ADD).slice(0,5).map(f=>({op:'+',f})),
        ...shuffle(SUB).slice(0,5).map(f=>({op:'-',f}))
      ]);
      return kinds.map((k,i)=>{
        const p=people[i]; let a,b;
        if(k.op==='+'){ a=ri(2,mCap(9,5)); b=ri(1,Math.min(8,mCap(18,8)-a)); }
        else          { a=ri(5,mCap(18,8)); b=ri(1,Math.min(5,a-2)); }
        const ans = k.op==='+' ? a+b : a-b;
        const q   = k.f({n:p.n,pet:p.pet,v:p.v,a,b});
        return {type:'choice', prompt:`Read the story`, sub:q,
          visual:petVisual(a,b,k.op,p.pet), petKey:petKey(p.pet),
          speak:{text:q,lang:'en-US'},
          options:numOptions(ans,Math.max(0,ans-3),ans+3), answer:String(ans),
          explain:mathTip(k.op,a,b,ans), answerSpeak:mathTipSpeak(mathTip(k.op,a,b,ans))};
      });
    }},

  { id:'m-mixed', level:3, title:'Mixed Practice', emoji:'🎯',
    desc:'Mix of add and subtract within 20',
    make(){
      const out=[];
      for(let i=0;i<10;i++){
        const op=Math.random()<0.5?'+':'-'; let a,b,ans;
        if(op==='+'){ a=ri(1,mCap(15,6)); b=ri(1,Math.min(mCap(20,8)-a,15)); ans=a+b; }
        else { a=ri(6,mCap(20,8)); b=ri(1,a-1); ans=a-b; }
        const pet=mathPet();
        out.push({type:'choice', prompt:`Solve it`, sub:`${a} ${op} ${b} = ?`,
          visual:petVisual(a,b,op,pet), petKey:petKey(pet),
          speak:{text:`${a} ${op==='+'?'plus':'minus'} ${b} equals what?`,lang:'en-US'},
          options:numOptions(ans,Math.max(0,ans-3),ans+3), answer:String(ans),
          explain:mathTip(op,a,b,ans), answerSpeak:mathTipSpeak(mathTip(op,a,b,ans))});
      }
      return out;
    }},
];

/* =========================================================
   英文 · 全英文（阅读 / 拼写 / 写作 / 分级读物）
   ========================================================= */
const SIGHT=['the','a','I','you','he','she','we','to','and','is','it','in','on','at','can','see','look','go','big','red','blue','cat','dog','sun','run','hot','cup','book','ball','tree'];
/* v65：Sight Words 选项「英文 + 中文」释义表。仅用于显示层，答案/判题/语音仍用英文原词。
   键统一小写；覆盖 SIGHT/CVC/WORDS_L1-L3 全部可能成为 sight 选项的单词，
   这样每个选项都带中文，孩子不会靠「谁有中文」猜出答案。 */
const EN_ZH={
  /* SIGHT */
  the:'这个', a:'一个', i:'我', you:'你', he:'他', she:'她', we:'我们', to:'到/向',
  and:'和', is:'是', it:'它', in:'在…里', on:'在…上', at:'在', can:'能/会', see:'看见',
  look:'看', go:'去', big:'大的', red:'红色的', blue:'蓝色的', cat:'猫', dog:'狗',
  sun:'太阳', run:'跑', hot:'热的', cup:'杯子', book:'书', ball:'球', tree:'树',
  /* CVC 补充 */
  pig:'猪', hat:'帽子', bug:'虫子', pen:'钢笔', top:'顶部', map:'地图', fox:'狐狸',
  bus:'公共汽车', box:'盒子', leg:'腿', sit:'坐',
  /* WORDS_L1 补充 */
  my:'我的', up:'向上', me:'我', has:'有', like:'喜欢', play:'玩', fun:'有趣的',
  bag:'书包', bed:'床', mom:'妈妈', dad:'爸爸',
  /* WORDS_L2 补充 */
  fish:'鱼', bird:'鸟', cake:'蛋糕', milk:'牛奶', rain:'雨', park:'公园', ship:'轮船',
  shop:'商店', duck:'鸭子', frog:'青蛙', jump:'跳', help:'帮助', read:'读', sing:'唱歌',
  walk:'走路', green:'绿色的', yellow:'黄色的', small:'小的', happy:'开心的', water:'水',
  table:'桌子', chair:'椅子', house:'房子', school:'学校', friend:'朋友', apple:'苹果',
  orange:'橙子',
  /* WORDS_L3 补充 */
  garden:'花园', market:'市场', birthday:'生日', rainbow:'彩虹', library:'图书馆',
  umbrella:'雨伞', morning:'早晨', evening:'傍晚', together:'一起', because:'因为',
  favorite:'最喜欢的', picture:'图画', purple:'紫色的', animal:'动物', bicycle:'自行车',
  teacher:'老师', playground:'操场', delicious:'美味的', exciting:'令人兴奋的',
  yesterday:'昨天', tomorrow:'明天',
  /* v68 补全：question-bank.js 的 WORDS 全表（题库扩容后出题用的 271 词）。
     之前只覆盖 SIGHT/CVC/WORDS_L1-L3 那 100 词，扩容题里 computer/elephant 等
     201 个词都没中文，孩子看到「零星几个有翻译」。这里一次性补齐，保证任一选项都有中文。 */
  computer:'电脑', elephant:'大象', dinosaur:'恐龙', butterfly:'蝴蝶', sandwich:'三明治',
  breakfast:'早餐', bedroom:'卧室', football:'足球', sunshine:'阳光', painting:'绘画',
  counting:'数数', writing:'写字', reading:'阅读', singing:'唱歌', dancing:'跳舞',
  swimming:'游泳', running:'跑步', adventure:'冒险', calendar:'日历', chocolate:'巧克力',
  classroom:'教室', community:'社区', different:'不同的', discover:'发现', exercise:'锻炼',
  family:'家庭', festival:'节日', geography:'地理', grandmother:'奶奶', helicopter:'直升机',
  important:'重要的', interesting:'有趣的', keyboard:'键盘', kangaroo:'袋鼠', language:'语言', mountain:'高山',
  newspaper:'报纸', octopus:'章鱼', penguin:'企鹅', question:'问题', remember:'记得',
  restaurant:'餐厅', science:'科学', telescope:'望远镜', vegetable:'蔬菜', waterfall:'瀑布',
  xylophone:'木琴', zebra:'斑马', astronaut:'宇航员', basketball:'篮球', brilliant:'很棒的',
  carnival:'狂欢节', dolphin:'海豚', envelope:'信封', fountain:'喷泉', galaxy:'银河',
  harmony:'和谐', island:'岛屿', jellyfish:'水母', kitchen:'厨房', ladder:'梯子',
  magnet:'磁铁', needle:'针', ocean:'海洋', pencil:'铅笔', quarter:'四分之一',
  spaceship:'宇宙飞船', triangle:'三角形', universe:'宇宙', village:'村庄', window:'窗户',
  young:'年轻的', zoo:'动物园', balloon:'气球', camera:'相机', carrot:'胡萝卜', circle:'圆形',
  doctor:'医生', farmer:'农民', feather:'羽毛', flower:'花朵', forest:'森林', guitar:'吉他',
  honey:'蜂蜜', igloo:'冰屋', jungle:'丛林', kitten:'小猫', lemon:'柠檬', moonlight:'月光',
  noodle:'面条', palace:'宫殿', rabbit:'兔子', silver:'银色的', tiger:'老虎', violet:'紫罗兰色',
  winter:'冬天', watermelon:'西瓜', electricity:'电', imagination:'想象力', celebration:'庆祝',
  thermometer:'温度计', microscope:'显微镜', photography:'摄影', supermarket:'超市', engineer:'工程师',
  wonderful:'精彩的', beautiful:'美丽的', dangerous:'危险的', comfortable:'舒适的', kilometres:'公里',
  mathematics:'数学', alphabet:'字母表', aquarium:'水族馆', barbecue:'烧烤', cucumber:'黄瓜',
  firefighter:'消防员', hamburger:'汉堡包', vacation:'假期', information:'信息', invitation:'邀请',
  magazine:'杂志', necklace:'项链', paragraph:'段落', quality:'质量', yogurt:'酸奶',
  banana:'香蕉', grape:'葡萄', peach:'桃子', mango:'芒果', melon:'甜瓜', cherry:'樱桃',
  strawberry:'草莓', juice:'果汁', bread:'面包', butter:'黄油', cheese:'奶酪', cookie:'饼干',
  pizza:'披萨', salad:'沙拉', soup:'汤', rice:'米饭', tomato:'西红柿', potato:'土豆',
  onion:'洋葱', shirt:'衬衫', shoes:'鞋子', socks:'袜子', dress:'连衣裙', coat:'外套',
  scarf:'围巾', glove:'手套', jacket:'夹克', pocket:'口袋', button:'纽扣', zipper:'拉链',
  clock:'时钟', watch:'手表', lamp:'台灯', door:'门', floor:'地板', wall:'墙', roof:'屋顶',
  stairs:'楼梯', gate:'大门', fence:'栅栏', river:'河流', lake:'湖泊', sea:'大海', beach:'沙滩',
  hill:'小山', road:'道路', bridge:'桥', tunnel:'隧道', train:'火车', ticket:'票',
  ruler:'尺子', eraser:'橡皮', crayon:'蜡笔', paper:'纸', glue:'胶水', scissors:'剪刀',
  backpack:'书包', chalk:'粉笔', board:'黑板', angry:'生气的', tired:'疲倦的', hungry:'饥饿的',
  thirsty:'口渴的', sleepy:'困倦的', brave:'勇敢的', kind:'善良的', quiet:'安静的', loud:'大声的',
  fast:'快的', slow:'慢的', clever:'聪明的', gentle:'温柔的', shiny:'闪亮的'
};
/* v69：进阶词（SIGHT_ADV / SPELL_ADV）的中文释义并入同一张表。
   sightLabel 只查 EN_ZH，所以这里必须补齐，否则进阶词会没有中文。 */
Object.assign(EN_ZH, {
  before:'在…之前', after:'在…之后', always:'总是', never:'从不', often:'经常',
  around:'周围', until:'直到', without:'没有', between:'在…之间', enough:'足够的',
  maybe:'也许', almost:'几乎', during:'在…期间', above:'在上面', below:'在下面',
  behind:'在后面', across:'穿过', another:'另一个', anyone:'任何人', everything:'一切',
  sometimes:'有时', usually:'通常', finally:'最后', quietly:'安静地', quickly:'快速地',
  carefully:'小心地', understand:'理解', describe:'描述', explain:'解释', decide:'决定',
  prepare:'准备', imagine:'想象', improve:'改进', protect:'保护', celebrate:'庆祝',
  holiday:'假日', weather:'天气', answer:'回答', sentence:'句子', spelling:'拼写',
  number:'数字', letter:'字母'
});
/* 阅读理解题库在 js/read-passages.js（独立文件，每周自动上新） */
const CVC=['cat','dog','sun','pig','cup','hat','bug','pen','top','map','fox','bus','red','box','leg','sit','hot','run'];

/* =========================================================
   v69 · 英文难度上台阶（小学三、四年级）
   ---------------------------------------------------------
   Sight Words 与 Spelling 原来只吃 SIGHT / CVC 两套 3 字母词，
   孩子熟练后一直停在「cat / dog」这一档。现在按掌握量分级：
     level 1–2：SIGHT / CVC（保持入门手感）
     level 3  ：混入进阶词（功能词、形容词）
     level 4–5：进阶词为主（学校高频词 + 学科词）
   题目形式不变（听音选词 / 听音拼写），只是词汇与拼写难度上移。
   ========================================================= */
const SIGHT_ADV=['because','before','after','always','never','often','around','until',
  'without','between','important','different','enough','maybe','almost','during','above',
  'below','behind','across','another','anyone','everything','sometimes','usually','finally',
  'quietly','quickly','carefully','beautiful','dangerous','delicious','remember','understand',
  'describe','explain','decide','prepare','discover','imagine','improve','protect','celebrate'];
const SPELL_ADV=['because','before','together','always','never','around','between','important',
  'different','enough','almost','during','behind','across','another','sometimes','usually',
  'finally','quickly','carefully','beautiful','dangerous','delicious','remember','understand',
  'describe','explain','decide','prepare','discover','imagine','improve','protect','celebrate',
  'birthday','holiday','morning','evening','family','weather','picture','question','answer',
  'library','kitchen','mountain','sentence','spelling','reading','writing','number','letter'];
const PHON=[
  {w:'cat',e:'🐱',a:'c'},{w:'dog',e:'🐶',a:'d'},{w:'sun',e:'☀️',a:'s'},
  {w:'pig',e:'🐷',a:'p'},{w:'bug',e:'🐛',a:'b'},{w:'top',e:'🔝',a:'t'},
  {w:'hat',e:'🎩',a:'h'},{w:'fan',e:'🌀',a:'f'},{w:'leg',e:'🦵',a:'l'},
  {w:'rat',e:'🐀',a:'r'},{w:'map',e:'🗺️',a:'m'},{w:'net',e:'🕸️',a:'n'},
];
const BUILD=[
  {t:1,tiles:['I','see','a','dog','.'],a:'I see a dog .'},
  {t:1,tiles:['The','cat','is','red','.'],a:'The cat is red .'},
  {t:1,tiles:['We','go','to','school','.'],a:'We go to school .'},
  {t:1,tiles:['I','like','my','book','.'],a:'I like my book .'},
  {t:1,tiles:['The','sun','is','hot','.'],a:'The sun is hot .'},
  {t:1,tiles:['The','dog','can','run','.'],a:'The dog can run .'},
  {t:1,tiles:['Look','at','the','sun','.'],a:'Look at the sun .'},
  {t:2,tiles:['She','has','a','ball','.'],a:'She has a ball .'},
  {t:2,tiles:['We','are','happy','.'],a:'We are happy .'},
  {t:2,tiles:['I','can','see','a','bird','.'],a:'I can see a bird .'},
  /* 小学三、四年级句型：过去时、进行时、将来时、比较级、because 从句、
     频度状语、所有格 —— 带 t（难度档），低 level 不会先撞上这些长句 */
  {t:3,tiles:['My','sister','reads','a','story','every','night','.'],a:'My sister reads a story every night .'},
  {t:3,tiles:['We','saw','a','rainbow','after','the','rain','.'],a:'We saw a rainbow after the rain .'},
  {t:3,tiles:['The','children','are','playing','in','the','garden','.'],a:'The children are playing in the garden .'},
  {t:3,tiles:['He','wants','a','new','bike','for','his','birthday','.'],a:'He wants a new bike for his birthday .'},
  {t:3,tiles:['My','father','works','in','a','big','office','.'],a:'My father works in a big office .'},
  {t:4,tiles:['I','like','apples','because','they','are','sweet','.'],a:'I like apples because they are sweet .'},
  {t:4,tiles:['She','finished','her','homework','before','dinner','.'],a:'She finished her homework before dinner .'},
  {t:4,tiles:['We','are','going','to','visit','the','zoo','tomorrow','.'],a:'We are going to visit the zoo tomorrow .'},
  {t:4,tiles:['The','library','is','very','quiet','in','the','morning','.'],a:'The library is very quiet in the morning .'},
  {t:5,tiles:['This','book','is','more','interesting','than','that','one','.'],a:'This book is more interesting than that one .'},
];

/* 语法：常见结构，每题一个知识点，答对后播报完整句子 */
const GRAMMAR_ITEMS=[
  {s:'I see ___ apple.',            o:['a','an'],        a:'an',   why:'Use "an" before a vowel sound: an apple.'},
  {s:'The cats ___ sleeping.',      o:['is','are'],      a:'are',  why:'"Cats" is plural, so we use "are".'},
  {s:'One cat, two ___.',           o:['cat','cats'],    a:'cats', why:'Add -s when there is more than one: two cats.'},
  {s:'The ball is ___ the box.',    o:['in','on'],       a:'in',   why:'Use "in" when something is inside the box.'},
  {s:'Tom is a boy. ___ is happy.', o:['He','She'],      a:'He',   why:'Use "He" for a boy and "She" for a girl.'},
  {s:'She ___ reading a book.',     o:['is','are'],      a:'is',   why:'"She" is one person, so we use "is".'},
  {s:'He ___ to school every day.', o:['go','goes'],     a:'goes', why:'With he, she or it we add -es: he goes.'},
  {s:'___ is your name?',           o:['What','Who'],    a:'What', why:'We ask a name with "What is your name?"'},
  {s:'The dog ___ a tail.',         o:['has','have'],    a:'has',  why:'One dog is singular, so we use "has".'},
  {s:'I ___ a pencil.',             o:['has','have'],    a:'have', why:'Use "have" with I, you, we and they.'},
];

/* 分级读物（原创可解码读物，按 Level 分级；每本 10 道理解题，凑满一套 10 题） */
const READERS=[
  { id:'r-samcat', level:1, title:'Sam and the Cat', emoji:'🐱',
    desc:'Level 1 · short decodable sentences',
    passage:`Sam has a cat. The cat is red. Sam can pat the cat. The cat is fun!`,
    visual:'🐱🔴',
    qa:[
      {q:'What pet does Sam have?',o:['a cat','a dog','a sun'],a:'a cat'},
      {q:'Is the cat red?',o:['Yes','No'],a:'Yes'},
      {q:'Is the cat blue?',o:['Yes','No'],a:'No'},
      {q:'Who has a cat?',o:['Sam','Ben','Tom'],a:'Sam'},
      {q:'What does Sam do?',o:['pats the cat','eats the cat','walks the cat'],a:'pats the cat'},
      {q:'Is the cat fun?',o:['Yes','No'],a:'Yes'},
      {q:'What color is the cat?',o:['red','blue','green'],a:'red'},
      {q:'Can Sam pat the cat?',o:['Yes','No'],a:'Yes'},
      {q:'Does Sam have a dog?',o:['Yes','No'],a:'No'},
      {q:'The cat is ___.',short:true,a:'fun',accept:['fun'],hint:'f _ _'}
    ] },
  { id:'r-sun', level:1, title:'The Big Sun', emoji:'☀️',
    desc:'Level 1 · sight words + CVC',
    passage:`The sun is hot. The sun is big. We like the sun. The sun is up.`,
    visual:'☀️',
    qa:[
      {q:'Is the sun hot?',o:['Yes','No'],a:'Yes'},
      {q:'Is the sun small?',o:['Yes','No'],a:'No'},
      {q:'Is the sun big?',o:['Yes','No'],a:'Yes'},
      {q:'Do we like the sun?',o:['Yes','No'],a:'Yes'},
      {q:'What do we like?',o:['the sun','the rain','the cat'],a:'the sun'},
      {q:'Is the sun cold?',o:['Yes','No'],a:'No'},
      {q:'Where is the sun?',o:['up','down','in a box'],a:'up'},
      {q:'The sun is hot and ___.',o:['big','small','sad'],a:'big'},
      {q:'Is the sun up?',o:['Yes','No'],a:'Yes'},
      {q:'We like the ___.',short:true,a:'sun',accept:['sun'],hint:'s _ _'}
    ] },
  { id:'r-dog', level:2, title:"Ben's Dog", emoji:'🐶',
    desc:'Level 2 · simple story',
    passage:`Ben has a big dog. The dog can run. The dog can jump. Ben likes his dog.`,
    visual:'🐶',
    qa:[
      {q:'What does Ben have?',o:['a dog','a cat','a sun'],a:'a dog'},
      {q:'Can the dog jump?',o:['Yes','No'],a:'Yes'},
      {q:'Who has a dog?',o:['Ben','Sam','Tom'],a:'Ben'},
      {q:'Is the dog big?',o:['Yes','No'],a:'Yes'},
      {q:'What can the dog do?',o:['run and jump','fly','swim'],a:'run and jump'},
      {q:'Does Ben like his dog?',o:['Yes','No'],a:'Yes'},
      {q:'Is the dog small?',o:['Yes','No'],a:'No'},
      {q:'Who likes the dog?',o:['Ben','Tom','The cat'],a:'Ben'},
      {q:'Can the dog run?',o:['Yes','No'],a:'Yes'},
      {q:'Ben has a big ___.',short:true,a:'dog',accept:['dog'],hint:'d _ _'}
    ] },
  { id:'r-rain', level:2, title:'A Rainy Day', emoji:'🌧️',
    desc:'Level 2 · everyday words',
    passage:`It is raining. Mom has an umbrella. We sit and read a book. We are happy.`,
    visual:'🌧️☂️📖',
    qa:[
      {q:'What does Mom have?',o:['an umbrella','a dog','a ball'],a:'an umbrella'},
      {q:'Is it raining?',o:['Yes','No'],a:'Yes'},
      {q:'Is it sunny?',o:['Yes','No'],a:'No'},
      {q:'Who has an umbrella?',o:['Mom','Ben','Sam'],a:'Mom'},
      {q:'What do we do?',o:['sit and read','run and jump','swim'],a:'sit and read'},
      {q:'What do we read?',o:['a book','a ball','a cat'],a:'a book'},
      {q:'Are we sad?',o:['Yes','No'],a:'No'},
      {q:'Are we happy?',o:['Yes','No'],a:'Yes'},
      {q:'What is the weather?',o:['raining','snowing','sunny'],a:'raining'},
      {q:'We read a ___.',short:true,a:'book',accept:['book'],hint:'b _ _ _'}
    ] },
  { id:'r-park', level:3, title:'At the Park', emoji:'🏞️',
    desc:'Level 3 · short paragraph',
    passage:`We go to the park. I see a red ball. Tom can kick the ball. We are happy at the park.`,
    visual:'🏞️🔴⚽',
    qa:[
      {q:'Where do we go?',o:['the park','the school','the home'],a:'the park'},
      {q:'What color is the ball?',o:['red','blue','green'],a:'red'},
      {q:'Who can kick the ball?',o:['Tom','Ben','Mom'],a:'Tom'},
      {q:'Is the ball blue?',o:['Yes','No'],a:'No'},
      {q:'What do I see?',o:['a red ball','a cat','a big sun'],a:'a red ball'},
      {q:'Are we happy?',o:['Yes','No'],a:'Yes'},
      {q:'Where are we happy?',o:['at the park','at school','in the rain'],a:'at the park'},
      {q:'Can Tom kick the ball?',o:['Yes','No'],a:'Yes'},
      {q:'Do we go to the park?',o:['Yes','No'],a:'Yes'},
      {q:'I see a ___ ball.',short:true,a:'red',accept:['red'],hint:'r _ _'}
    ] },
];

const ENGLISH=[
  /* 汇总页：全部 45 个美式音素（21 元音 + 24 辅音）+ 字母 A–Z（点读音素本身） */
  { id:'e-ipa', ref:'ipa-chart', title:'Sound Chart', emoji:'🎵',
    desc:'All 45 American phonemes — 21 vowels & 24 consonants · tap any sound to hear it' },

  { id:'e-sight', title:'Sight Words', emoji:'👀',
    desc:'See a word and read it (listen & choose)',
    make(limit, opts){
      /* v69：按掌握量升级。level 1–2 仍是 SIGHT 基础词；
         level>=3 混入进阶功能词/形容词，level>=4 以进阶词为主。 */
      const lv=(opts&&opts.level)||1;
      const pool = lv>=4 ? SIGHT.concat(SIGHT_ADV, SIGHT_ADV)
                 : lv>=3 ? SIGHT.concat(SIGHT_ADV)
                 : SIGHT;
      const out=[];
      for(let i=0;i<10;i++){
        const w=pick(pool);
        const choices=shuffle([w,...shuffle(pool.filter(x=>x!==w)).slice(0,2)]);
        out.push({type:'choice', prompt:`Listen, then tap the word 👂`,
          sub:`(Tap 🔊 and choose the word you hear)`,
          speak:{text:w,lang:'en-US'}, options:shuffle(choices), answer:w, explain:`The word is "${w}".`});
      }
      return out;
    }},

  { id:'e-spell', title:'Spelling (Listen & Type)', emoji:'✍️',
    desc:'Hear the word and spell it',
    make(limit, opts){
      /* v69：拼写分级。level 1–2 拼 CVC（cat/dog）；
         level 3 混入少量进阶词；level 4–5 以 G3–G4 高频词为主。 */
      const lv=(opts&&opts.level)||1;
      const list = lv>=4 ? SPELL_ADV
                 : lv>=3 ? SPELL_ADV.slice(0,22).concat(CVC.slice(0,4))
                 : CVC;
      const out=[];
      shuffle(list).slice(0,10).forEach(w=>{
        out.push({type:'type', prompt:`Listen and spell the word 🔊`,
          sub:`(Tap 🔊, then spell with the keyboard)`, speak:{text:w,lang:'en-US'},
          answer:w, explain:`Spell: ${w.split('').join('-')}.`});
      });
      return out;
    }},

  /* 阅读理解：2 篇短文 × (读 + 3 选择 + 1 短答) = 10 步，放在拼写之后 */
  { id:'e-read', title:'Reading & Understanding', emoji:'📚',
    desc:'Read a story, then answer questions · new stories every week',
    make(limit, opts){ return readSet(limit || 10, opts); }},

  { id:'e-build', title:'Sentence Building (Writing)', emoji:'🧱',
    desc:'Tap words in order to make a sentence',
    make(limit, opts){
      /* v69：BUILD 每条带 t（难度档）。低 level 只出短句，
         level 上来后才加入过去时/比较级/because 从句等长句。 */
      const lv=(opts&&opts.level)||1;
      const lo=Math.max(1, lv-2), hi=lv+1;
      const pool=BUILD.filter(b=>{ const t=b.t||1; return t>=lo && t<=hi; });
      const list=pool.length>=6?pool:BUILD;
      const out=[];
      shuffle(list).slice(0,10).forEach(b=>{
        out.push({type:'build', prompt:`Tap the words in order to build a sentence`,
          sub:`Put the words in the right order`, tiles:shuffle(b.tiles), answer:b.a, tier:b.t||1,
          /* 句子建构题进题必读（不依赖「自动朗读」开关），答对后在 bindBuild 里再读完整句 */
          speak:{text:b.a.replace(/ \./g,'.'),lang:'en-US',forceAuto:true}});
      });
      return out;
    }},

  /* 语法：a/an、单复数、be 动词、介词、代词、三单，各一题 */
  { id:'e-grammar', title:'Grammar Basics', emoji:'🔧',
    desc:'Pick the word that fits: a/an, is/are, plurals, in/on',
    make(){
      return GRAMMAR_ITEMS.map(g=>{
        const full=g.s.replace('___',g.a);
        return {type:'choice', prompt:`Choose the correct word`,
          sub:`<span class="gram-sent">${g.s.replace('___','<b>___</b>')}</span>`,
          speak:{text:g.s.replace('___','blank'),lang:'en-US',forceAuto:true},
          answerSpeak:{text:full,lang:'en-US'},
          options:shuffle(g.o), answer:g.a,
          explain:`${full} — ${g.why}`};
      });
    }},


  { id:'e-phonics', title:'Phonics Review', emoji:'🔡',
    desc:'Listen and find the letter sound',
    make(n,opts){
      if(typeof PHONIC!=='undefined')
        return PHONIC.make(n||10, (opts&&opts.level)||1, (opts&&opts.spread)||0);
      /* 兜底：PHONIC 未加载时仍给「发音辨析」而非旧的首字母题 */
      const out=[];
      shuffle(PHON).slice(0,10).forEach(p=>{
        out.push({type:'choice', prompt:`Which letter starts this word?`,
          visual:`<div class="q-visual">${p.e}</div>`, sub:`"${p.w}" — what is the first letter?`,
          speak:{text:p.w,lang:'en-US'}, options:shuffle([p.a,...shuffle('bcdfghjklmnprst'.split('').filter(x=>x!==p.a)).slice(0,2)]), answer:p.a, explain:`"${p.w}" starts with "${p.a}".`});
      });
      return out;
    }},

  /* 分级读物不再单列课程卡片：5 篇全部归入 Reading & Understanding (e-read)。
     它们在 read-passages.js 里以 rp-reader-* 注册进同一套阅读题库，
     统一走读题去重（答对过的 qid 永不再出现），避免"每个类型下又冒出 5 篇"。 */
];

/* =========================================================
   中文 · 汉语拼音 + 汉字复习（内容保留中文）
   ========================================================= */
/* 拼音表统一由 js/zh-phonics.js 提供（含呼读音汉字、四声题库与识别白名单） */
const INITIALS=ZH_INITIALS.map(x=>x.p);
const FINALS=ZH_FINALS.map(x=>x.p);
const WHOLES=ZH_WHOLES.map(x=>x.p);
const CHARS=[
  {c:'水',p:'shuǐ'},{c:'火',p:'huǒ'},{c:'山',p:'shān'},{c:'木',p:'mù'},
  {c:'日',p:'rì'},{c:'月',p:'yuè'},{c:'人',p:'rén'},{c:'口',p:'kǒu'},
  {c:'手',p:'shǒu'},{c:'足',p:'zú'},{c:'目',p:'mù'},{c:'耳',p:'ěr'},
  {c:'田',p:'tián'},{c:'土',p:'tǔ'},{c:'上',p:'shàng'},{c:'下',p:'xià'},
  {c:'大',p:'dà'},{c:'小',p:'xiǎo'},{c:'中',p:'zhōng'},{c:'国',p:'guó'},
  {c:'我',p:'wǒ'},{c:'你',p:'nǐ'},{c:'妈',p:'mā'},{c:'爸',p:'bà'},
];

/* =========================================================
   v69 · 中文词语专项（小学二–四年级）
   ---------------------------------------------------------
   拼音/认字走到头以后，中文要向「词语运用」上台阶：
   反义词、近义词、量词、同音字辨析、成语补全。
   这些题全部是文字题（不依赖新录音，朗读走设备中文 TTS），
   所以可以放心扩量，不会出现「没录音就没声音」的问题。
   ========================================================= */
/* 反义词：左边是题面，右边是答案 */
const ZH_OPP=[
  ['大','小'],['多','少'],['高','低'],['长','短'],['快','慢'],['冷','热'],['早','晚'],
  ['前','后'],['里','外'],['远','近'],['新','旧'],['胖','瘦'],['轻','重'],['厚','薄'],
  ['粗','细'],['快乐','难过'],['勇敢','胆小'],['勤劳','懒惰'],['诚实','虚伪'],
  ['安静','吵闹'],['整齐','凌乱'],['复杂','简单'],['明亮','昏暗'],['温暖','寒冷'],
  ['仔细','粗心'],['谦虚','骄傲'],['胜利','失败'],['开始','结束'],['保护','破坏'],
  ['节约','浪费'],['团结','分裂'],['清楚','模糊'],['熟悉','陌生'],['危险','安全'],
  ['宽阔','狭窄'],['湿润','干燥'],['幸福','痛苦'],['热闹','冷清']
];
/* 近义词：两个词意思最接近 */
const ZH_SYN=[
  ['高兴','快乐'],['美丽','漂亮'],['立刻','马上'],['忽然','突然'],['著名','有名'],
  ['寂静','安静'],['连忙','赶紧'],['珍贵','宝贵'],['勇敢','英勇'],['朴素','简朴'],
  ['鼓励','鼓舞'],['观察','察看'],['特别','非常'],['经常','常常'],['希望','盼望'],
  ['明白','清楚'],['惊奇','惊讶'],['温柔','温和'],['帮助','协助'],['责备','批评'],
  ['干净','整洁'],['寒冷','严寒'],['炎热','酷热'],['聪明','机灵'],['好看','漂亮'],
  ['宽阔','宽广'],['牢固','坚固'],['认真','用心'],['相信','信任'],['办法','方法'],
  ['清晨','早晨'],['傍晚','黄昏'],['害怕','恐惧'],['观看','观赏']
];
/* 量词：一（ ）+ 名词 */
const ZH_MEASURE=[
  {n:'马',a:'匹',o:['匹','条','只']},{n:'牛',a:'头',o:['头','匹','张']},
  {n:'鱼',a:'条',o:['条','只','片']},{n:'鸟',a:'只',o:['只','头','棵']},
  {n:'花',a:'朵',o:['朵','把','根']},{n:'树',a:'棵',o:['棵','朵','匹']},
  {n:'书',a:'本',o:['本','张','条']},{n:'纸',a:'张',o:['张','本','只']},
  {n:'铅笔',a:'支',o:['支','把','面']},{n:'尺子',a:'把',o:['把','支','匹']},
  {n:'伞',a:'把',o:['把','顶','根']},{n:'桥',a:'座',o:['座','面','条']},
  {n:'山',a:'座',o:['座','条','片']},{n:'河',a:'条',o:['条','座','把']},
  {n:'白云',a:'朵',o:['朵','片','根']},{n:'星星',a:'颗',o:['颗','朵','把']},
  {n:'石头',a:'块',o:['块','张','只']},{n:'衣服',a:'件',o:['件','条','双']},
  {n:'裤子',a:'条',o:['条','件','只']},{n:'鞋子',a:'双',o:['双','条','个']},
  {n:'房子',a:'间',o:['间','座','条']},{n:'窗户',a:'扇',o:['扇','面','根']},
  {n:'镜子',a:'面',o:['面','扇','把']},{n:'国旗',a:'面',o:['面','条','颗']},
  {n:'西瓜',a:'个',o:['个','棵','匹']},{n:'香蕉',a:'根',o:['根','朵','面']},
  {n:'米饭',a:'碗',o:['碗','条','张']},{n:'水',a:'杯',o:['杯','双','棵']},
  {n:'火车',a:'列',o:['列','匹','朵']},{n:'飞机',a:'架',o:['架','座','条']},
  {n:'床',a:'张',o:['张','条','把']},{n:'桌子',a:'张',o:['张','只','根']},
  {n:'椅子',a:'把',o:['把','张','条']},{n:'刀',a:'把',o:['把','面','颗']},
  {n:'信',a:'封',o:['封','张','本']},{n:'歌',a:'首',o:['首','篇','幅']},
  {n:'画',a:'幅',o:['幅','首','本']},{n:'钥匙',a:'把',o:['把','颗','张']}
];
/* 同音字 / 形近字辨析：句子里的空要填对的那个字 */
const ZH_HOMO=[
  {s:'我们一起去（ ）园玩。',a:'公',o:['公','工','功']},
  {s:'妈妈在（ ）房里做饭。',a:'厨',o:['厨','橱','除']},
  {s:'他的（ ）业做完了。',a:'作',o:['作','做','坐']},
  {s:'小鸟在天空（ ）翔。',a:'飞',o:['飞','非','啡']},
  {s:'我要（ ）习功课。',a:'复',o:['复','富','付']},
  {s:'秋天到了，树叶变（ ）了。',a:'黄',o:['黄','皇','煌']},
  {s:'他在操场上（ ）步。',a:'跑',o:['跑','炮','泡']},
  {s:'老师（ ）我们读课文。',a:'教',o:['教','交','叫']},
  {s:'这本书（ ）有意思。',a:'很',o:['很','狠','恨']},
  {s:'我们要爱（ ）公物。',a:'护',o:['护','户','互']},
  {s:'小河的水很（ ）澈。',a:'清',o:['清','青','轻']},
  {s:'他（ ）心地写作业。',a:'专',o:['专','砖','转']},
  {s:'山上的风景真（ ）丽。',a:'美',o:['美','每','妹']},
  {s:'我们一起（ ）祝生日。',a:'庆',o:['庆','轻','清']},
  {s:'阳光照在身上很温（ ）。',a:'暖',o:['暖','缓','援']},
  {s:'他（ ）明地举起了手。',a:'聪',o:['聪','葱','匆']},
  {s:'他把书（ ）在桌子上。',a:'放',o:['放','访','房']},
  {s:'我们要（ ）守纪律。',a:'遵',o:['遵','尊','村']},
  {s:'今天的天气很（ ）朗。',a:'晴',o:['晴','清','请']},
  {s:'小猫（ ）在沙发上。',a:'趴',o:['趴','爬','怕']},
  {s:'他（ ）着雨伞去上学。',a:'撑',o:['撑','掌','常']},
  {s:'这件事很（ ）要。',a:'重',o:['重','众','种']}
];
/* 成语补全：常见成语 / 谚语，考的是「用对字」 */
const ZH_IDIOM=[
  {s:'一心一（ ）',a:'意',o:['意','义','议']},
  {s:'守株待（ ）',a:'兔',o:['兔','免','晚']},
  {s:'画蛇添（ ）',a:'足',o:['足','走','是']},
  {s:'亡羊补（ ）',a:'牢',o:['牢','劳','老']},
  {s:'井底之（ ）',a:'蛙',o:['蛙','娃','洼']},
  {s:'掩耳盗（ ）',a:'铃',o:['铃','零','龄']},
  {s:'刻舟求（ ）',a:'剑',o:['剑','见','建']},
  {s:'对牛弹（ ）',a:'琴',o:['琴','勤','芹']},
  {s:'愚公移（ ）',a:'山',o:['山','三','伞']},
  {s:'尺有所（ ）',a:'短',o:['短','段','断']},
  {s:'千里之（ ），始于足下',a:'行',o:['行','形','型']},
  {s:'众人拾柴火（ ）高',a:'焰',o:['焰','艳','燕']},
  {s:'不耻下（ ）',a:'问',o:['问','闻','文']},
  {s:'胸有成（ ）',a:'竹',o:['竹','足','住']},
  {s:'一石二（ ）',a:'鸟',o:['鸟','马','乌']},
  {s:'百发百（ ）',a:'中',o:['中','忠','钟']},
  {s:'三心二（ ）',a:'意',o:['意','义','议']},
  {s:'画龙点（ ）',a:'睛',o:['睛','晴','清']},
  {s:'井井有（ ）',a:'条',o:['条','挑','跳']},
  {s:'拔苗助（ ）',a:'长',o:['长','常','场']}
];

/* 词语题生成器：level 越高，同音字与成语占比越大（反义词退居基础档）。
   每套 10 题，题型混排，避免一节课只练一种；题目不足时按题型轮转补足。 */
function zhWordSet(limit, level){
  const lv=Math.max(1,Math.min(5,Number(level)||1));
  const n=Math.max(1,limit||10);
  const bag=[];
  const put=(t,c)=>{ for(let i=0;i<c;i++) bag.push(t); };
  put('opp', lv<=2?4:2);
  put('syn', 2);
  put('measure', 2);
  if(lv>=3) put('homo', 2);
  if(lv>=4) put('idiom', 2);
  if(lv>=5) put('idiom', 1);

  const Q={ opp:shuffle(ZH_OPP.slice()), syn:shuffle(ZH_SYN.slice()),
            measure:shuffle(ZH_MEASURE.slice()), homo:shuffle(ZH_HOMO.slice()),
            idiom:shuffle(ZH_IDIOM.slice()) };
  const cursor={opp:0,syn:0,measure:0,homo:0,idiom:0};
  const take=(t)=>{ const arr=Q[t]; if(!arr.length) return null;
    const it=arr[cursor[t]%arr.length]; cursor[t]++; return it; };

  const oppWords=[].concat(...ZH_OPP), synWords=[].concat(...ZH_SYN);
  const decoys=(pool,ans,k)=>shuffle([...new Set(pool)].filter(x=>x!==ans)).slice(0,k);

  const out=[];
  for(const t of shuffle(bag)){
    if(out.length>=n) break;
    if(t==='opp'){
      const p=take('opp'); if(!p) continue;
      out.push({type:'choice',prompt:'选出与它意思相反的词',
        sub:`<span class="zh-big">${p[0]}</span>`,speak:{text:p[0],lang:'zh-CN'},
        options:shuffle([p[1],...decoys(oppWords,p[1],2)]),answer:p[1],
        explain:`「${p[0]}」的反义词是「${p[1]}」。`});
    }else if(t==='syn'){
      const p=take('syn'); if(!p) continue;
      out.push({type:'choice',prompt:'选出意思最接近的词',
        sub:`<span class="zh-big">${p[0]}</span>`,speak:{text:p[0],lang:'zh-CN'},
        options:shuffle([p[1],...decoys(synWords,p[1],2)]),answer:p[1],
        explain:`「${p[0]}」和「${p[1]}」意思最接近。`});
    }else if(t==='measure'){
      const m=take('measure'); if(!m) continue;
      out.push({type:'choice',prompt:'选出合适的量词',
        sub:`一（　）<span class="zh-big">${m.n}</span>`,speak:{text:`一${m.a}${m.n}`,lang:'zh-CN'},
        options:shuffle(m.o.slice()),answer:m.a,
        explain:`一${m.a}${m.n} —— 量词要用「${m.a}」。`});
    }else if(t==='homo'){
      const h=take('homo'); if(!h) continue;
      out.push({type:'choice',prompt:'选出正确的字',
        sub:`<span class="zh-sent">${h.s}</span>`,speak:{text:h.s.replace('（ ）',h.a),lang:'zh-CN'},
        options:shuffle(h.o.slice()),answer:h.a,
        explain:`填「${h.a}」：${h.s.replace('（ ）',h.a)}`});
    }else{
      const d=take('idiom'); if(!d) continue;
      out.push({type:'choice',prompt:'补全成语',
        sub:`<span class="zh-sent">${d.s}</span>`,speak:{text:d.s.replace('（ ）',d.a),lang:'zh-CN'},
        options:shuffle(d.o.slice()),answer:d.a,
        explain:`「${d.s.replace('（ ）',d.a)}」`});
    }
  }
  return out;
}

const CHINESE=[
  /* 汇总页：声母 / 韵母 / 整体认读音节 / 四声调 一页看全（点读音） */
  { id:'c-map', ref:'zh-map', title:'拼音全景 Pinyin Map', emoji:'🗺️',
    desc:'声母 · 韵母 · 整体认读音节 · 四声，点一下听读音' },

  { id:'c-tone', title:'Tone Practice 声调练习', emoji:'🔊',
    desc:'听声音辨声调：一声平、二声扬、三声拐、四声降',
    make(){
      const names=['第一声','第二声','第三声','第四声'];
      const marks=['—','↗','∨','↘'];   // 平 / 扬 / 拐 / 降，图形化更好认
      const combos=[];
      // 先保证四个声调各出一题，再补足 8 题，避免整节课只考一种调
      [1,2,3,4,1,2,3,4,1,2].forEach(t=>combos.push({g:pick(ZH_TONES), t}));
      let guard=0;
      while(combos.length<10 && guard++<300){
        const g=pick(ZH_TONES), t=ri(1,4);
        if(!combos.some(x=>x.g.base===g.base && x.t===t)) combos.push({g,t});
      }
      return shuffle(combos).map(({g,t})=>{
        const hz=g.hz[t-1], py=g.py[t-1];
        return {
          type:'choice', tone:true,
          prompt:'🔊 听一听，这是第几声？',
          sub:`<span class="tone-base">${g.base}</span>
               <div class="tone-tip">点 🔊 可以再听一次 · 一声平、二声扬、三声拐弯、四声降</div>`,
          speak:{ text:hz, lang:'zh-CN', clip:zhToneClip(g.base,t), autoplay:true },
          options:names, optionMarks:marks, answer:names[t-1],
          explain:`「${hz}」${py} 是${['第一','第二','第三','第四'][t-1]}声，例如「${g.word[t-1]}」。`
        };
      });
    }},

  /* 认读课默认「听音选一选」：只播示范音，不显示答案拼音；
   * canSpeak/kind/target/hint 保留，供题目下方「🎤 我来读」切换到跟读模式。 */
  { id:'c-initial', title:'Initials 声母认读', emoji:'🎧',
    desc:'听示范音 → 选声母（也可点「我来读」跟读）',
    make(){
      return shuffle(ZH_INITIALS).slice(0,10).map(t=>({
        type:'choice', canSpeak:true, kind:'initial', target:t.p,
        prompt:'🔊 听一听，选出这个声母',
        sub:'点 🔊 可以再听一次，然后选出正确的拼音',
        speak:{ text:t.hz, lang:'zh-CN', clip:zhClip('initial',t.p), autoplay:true },
        options:shuffle([t.p,...shuffle(INITIALS.filter(x=>x!==t.p)).slice(0,2)]),
        answer:t.p,
        hint:'先点 🔊 听一听，再对着 🎤 大声读出来',
        explain:`声母 ${t.p} 读作「${t.hz}」，要读得又轻又短。`
      }));
    }},

  { id:'c-final', title:'Finals 韵母认读', emoji:'🎧',
    desc:'听示范音 → 选韵母（也可点「我来读」跟读）',
    make(){
      return shuffle(ZH_FINALS).slice(0,10).map(t=>({
        type:'choice', canSpeak:true, kind:'final', target:t.p,
        prompt:'🔊 听一听，选出这个韵母',
        sub:'点 🔊 可以再听一次，然后选出正确的拼音',
        speak:{ text:t.hz, lang:'zh-CN', clip:zhClip('final',t.p), autoplay:true },
        options:shuffle([t.p,...shuffle(FINALS.filter(x=>x!==t.p)).slice(0,2)]),
        answer:t.p,
        hint:'先点 🔊 听一听，再对着 🎤 大声读出来',
        explain:`韵母 ${t.p} 读作「${t.hz}」，要读得响亮。`
      }));
    }},

  { id:'c-whole', title:'Whole Syllables 整体认读音节', emoji:'🔤',
    desc:'16 个「不用拼、直接读」的音节（听音选一选，也可点「我来读」）',
    make(){
      return shuffle(ZH_WHOLES).slice(0,10).map(t=>({
        type:'choice', canSpeak:true, kind:'whole', target:t.p,
        prompt:'🔊 听一听，选出这个整体认读音节',
        sub:'整体认读音节不用拼，看到就能直接读出来',
        speak:{ text:t.hz, lang:'zh-CN', clip:zhClip('whole',t.p), autoplay:true },
        options:shuffle([t.p,...shuffle(WHOLES.filter(x=>x!==t.p)).slice(0,2)]),
        answer:t.p,
        hint:'先点 🔊 听一听，再对着 🎤 大声读出来',
        explain:`${t.p} 是整体认读音节，直接读作「${t.hz}」，例如「${t.word}」。`
      }));
    }},

  { id:'c-blend', title:'Blending 拼读练习', emoji:'🧩',
    desc:'四步拼读法：韵母 → 带调韵母 → 声母拉长音+带调韵母拼读 → 完整音节',
    make(){
      /* 家长真人录制题库：只出「家长已录制」的题，播放真人连读整段。
         家长还没录任何题时，回退到原来的预录合成音，保证课程不会白屏。
         ParentBlendBank 加载完成(ready)且至少录了 1 题 → 进入家长题库模式。 */
      const pb = (typeof ParentBlendBank!=='undefined') ? ParentBlendBank : null;
      const parentMode = pb && pb.ready && pb.count()>0;
      const pool = parentMode
        ? ZH_BLENDS.filter(it=>pb.has(it.syl))
        : ZH_BLENDS;
      return shuffle(pool).slice(0,10).map(it=>{
        const finT = zhToneMark(it.fin, it.tone);   // 韵母带调号，拼读时看得清是第几声
        const sylT = zhToneMark(it.syl, it.tone);   // 拼出来的音节同样带调号
        const tName = zhToneName(it.tone);
        /* 家长已录制的题：整段真人 4 步连读，一个 clip 读完，音色/连读都达标。 */
        if(parentMode && pb.has(it.syl)){
          return {
            type:'choice', prompt:`拼一拼：${it.ini} + ${finT} = ?`,
            sub: `🔊 听真人老师拼读：韵母 ${it.fin} → 带调韵母 ${finT}（${tName}）→ ${it.ini}~${finT} 连读 → 完整读 ${sylT}`,
            speak:{ lang:'zh-CN', autoplay:true, clip:pb.url(it.syl) },
            options:shuffle([sylT,...zhBlendDecoysToned(it)]), answer:sylT,
            explain:`${it.ini} + ${finT} = ${sylT}（${tName}）。例如「${it.word}」的「${it.hz}」。`
          };
        }
        /* 轻声（tone=0）不标调，也就没有「加声调」这一步；轻声仍走三段。 */
        const soft = !(it.tone>=1 && it.tone<=4);
        /* 四步拼读法（Eric 2026-11-17 按视频最终定稿）：
           ① 韵母 → ② 带调韵母 → ③ 声母拉长音+带调韵母一起拼读 → ④ 完整音节。
           第 ③ 步不再单独干读声母，拉长音就含在拼读过渡音里。
           hang 用 Eric 提供的真人视频原声（realhang_*，无合成蜂鸣）；其余题用预录合成音。 */
        const real = it.syl === 'hang';
        const R = n => 'audio/zh/realhang_'+n+'.m4a?a=12';
        const seq = soft ? [
          {clip:zhClip('final',it.fin),   text:it.fin, gap:420},
          {clip:zhClip('initial',it.ini), text:it.ini, gap:420},
          {clip:zhClip('syl',it.syl),     text:sylT}
        ] : real ? [
          {clip:R('1ang'),    text:it.fin, gap:420},
          {clip:R('2ang2'),   text:finT, gap:420},
          {clip:R('4hblend'), text:sylT, gap:150},
          {clip:R('5hang'),   text:sylT}
        ] : [
          {clip:zhClip('final',it.fin),   text:it.fin, gap:420},
          {clip:zhToneFinClip(it.fin,it.tone), text:finT, gap:420},
          {clip:zhPyClip(it.syl),         text:sylT, gap:300},
          {clip:zhClip('syl',it.syl),     text:sylT}
        ];
        return {
          type:'choice', prompt:`拼一拼：${it.ini} + ${finT} = ?`,
          sub: soft
            ? `🔊 听顺序：韵母 ${it.fin} → 声母 ${it.ini} → 拼出来 ${sylT}（${tName}，不标调）`
            : `🔊 听顺序：韵母 ${it.fin} → 带调韵母 ${finT}（${tName}）→ ${it.ini}~${finT} 拼读 → 完整读 ${sylT}`,
          speak:{ lang:'zh-CN', autoplay:true, seq },
          options:shuffle([sylT,...zhBlendDecoysToned(it)]), answer:sylT,
          explain:`${it.ini} + ${finT} = ${sylT}（${tName}）。例如「${it.word}」的「${it.hz}」。`
        };
      });
    }},

  { id:'c-char', title:'Characters 汉字拼音配对', emoji:'🇨🇳',
    desc:'给认识的汉字找正确的拼音',
    make(){
      const out=[];
      shuffle(CHARS.map((c,i)=>Object.assign({},c,{i}))).slice(0,10).forEach(ch=>{
        const decoys=shuffle(CHARS.filter(x=>x.c!==ch.c)).slice(0,2).map(x=>x.p);
        out.push({type:'choice', prompt:`这个字的拼音是？`,
          sub:`<span style="font-size:54px;font-weight:800">${ch.c}</span>`,
          speak:{text:ch.c,lang:'zh-CN',clip:zhClip('char',ch.i)},
          options:shuffle([ch.p,...decoys]), answer:ch.p,
          explain:`${ch.c} 读 ${ch.p}。`});
      });
      return out;
    }},

  /* v69：词语专项。拼音与认字之后，中文要练「词怎么用」——
     反义词 / 近义词 / 量词 / 同音字 / 成语，难度随掌握量上调。
     全部是文字题，朗读走设备中文 TTS，不依赖新录音。 */
  { id:'c-word', title:'Words 词语运用', emoji:'📚',
    desc:'反义词 · 近义词 · 量词 · 同音字 · 成语（小学二–四年级）',
    make(limit, opts){ return zhWordSet(limit||10, (opts&&opts.level)||1); }},
];

/* ---------------- v70：新加坡 CPA + 逻辑/空间/专注力新题 ----------------
   math-v2.js 提供视觉组件与 8 门新课程的 MATH_V2，合并进主 MATH 数组。
   这样课程列表、组题引擎、进度存档都自动纳入，无需改动其它调度逻辑。 */
if(typeof MATH_V2!=='undefined' && Array.isArray(MATH_V2)) MATH.push(...MATH_V2);

/* ---------------- 汇总 ---------------- */
const CURRICULUM = {
  math:    { key:'math',    label:'Math',    lessons:MATH },
  english: { key:'english', label:'English', lessons:ENGLISH },
  chinese: { key:'chinese', label:'中文 Chinese', lessons:CHINESE },
};

/* 难度阶梯标签（MOE 参考） */
const LEVEL_LABEL = { 1:'Level 1 · N2/K1', 2:'Level 2 · K1', 3:'Level 3 · K1/K2' };
