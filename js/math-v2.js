/* =========================================================
   PokeLearn · math-v2.js · v71
   新加坡 CPA 教学法 + 高效心算 + 逻辑/空间/专注力训练
   - 视觉组件返回纯 HTML 字符串，题目为纯数据，可序列化进错题本
   - 两种新触屏交互：circle（点图圈选，支持多选）/ match（点击连线配对）
   - 加载顺序：pokemon.js → math-v2.js → data.js（本文件不依赖 data.js 顶层，
     但题目生成函数运行时会用到 mathTip/MATH_PETS 等全局，均在 make() 时才调用）
   所有给孩子看的文字一律英文。
   ========================================================= */

/* ---------------- 序数（1st / 2nd / 3rd ...） ---------------- */
function ord(n){
  n=Number(n)||0;
  const mod100=n%100;
  if(mod100>=11 && mod100<=13) return n+'th';
  const last=n%10;
  return n+({1:'st',2:'nd',3:'rd'}[last]||'th');
}

/* ---------------- CPA 视觉：十格框（ten-frame） ----------------
   两行五列。opts.b>0 时前 n 个蓝点、接着 b 个橙点（加法）；
   opts.remove>0 时末尾若干点划 ✕（减法）。 */
function tenFrame(n,opts){
  opts=opts||{};
  const a=Math.max(0,Number(n)||0), b=Math.max(0,Number(opts.b)||0);
  const rem=Math.max(0,Number(opts.remove)||0);
  const total=Math.min(10,a+b);
  let cells='';
  for(let i=0;i<10;i++){
    let cls='tf-cell', dot='';
    if(i<total){
      const gone = rem>0 && i>=total-rem;
      if(gone){ cls+=' tf-gone'; dot='<span class="tf-dot">✕</span>'; }
      else if(b>0 && i>=a){ cls+=' tf-b'; dot='<span class="tf-dot"></span>'; }
      else { cls+=' tf-a'; dot='<span class="tf-dot"></span>'; }
    }
    cells+='<span class="'+cls+'">'+dot+'</span>';
  }
  return '<div class="ten-frame">'+cells+'</div>';
}

/* ---------------- CPA 视觉：条形图（bar model, part-whole） ----------------
   parts 为各段数值，按占比画不同颜色段。opts.whole 会给总量加一条括号，
   但若该题答案就是总量，请勿传 whole，避免泄题。 */
function barModel(parts,opts){
  opts=opts||{};
  parts=(parts||[]).map(Number);
  const total=parts.reduce((s,x)=>s+x,0)||1;
  let segs='';
  parts.forEach((v,i)=>{
    segs+='<span class="bar-seg bs'+(i%4)+'" style="width:'+(v/total*100)+'%">'
      +'<span class="bar-num">'+v+'</span></span>';
  });
  return '<div class="bar-model">'
    +(opts.whole?'<div class="bar-whole">'+opts.whole+'</div>':'')
    +'<div class="bar-track">'+segs+'</div></div>';
}

/* ---------------- 一排宝可梦（赛跑 / 排队 / 找不同） ----------------
   items: [{id,key,name,pos}]  pos 为可选位置标记（如 '1st'）。 */
function petRow(items,opts){
  opts=opts||{};
  return (opts.title?'<div class="row-title">'+opts.title+'</div>':'')
    +'<div class="pet-row">'+items.map(it=>
      '<div class="pet-card" data-key="'+(it.key||('pk'+it.id))+'">'
      +'<img src="'+pokeImg(it.id)+'" alt="'+it.name+'" loading="lazy">'
      +(it.pos?'<div class="pet-pos">'+it.pos+'</div>':'')
      +'<div class="pet-name">'+it.name+'</div>'
      +'</div>').join('')+'</div>';
}

/* ---------------- v76 · 凑十法解题图（Make-10 solution） ----------------
   按 Eric 手绘思路：8+7 → 因为 8 比 7 大，留大数 8，把小数 7 拆成
   「凑十的数 + 剩下的数」(7 = 2 + 5)，先 8+2=10，再 10+5=15。
   返回纯 HTML，答对后显示在题目下方，孩子看图即可理解拆/合关系。 */

/* v81 · 拆数结果抽成纯函数：交互填空题与答后解题图共用同一套算法，
   避免「填空答案对、图解答案错」这种两套逻辑跑偏的问题。 */
function make10Parts(a,b){
  const big=Math.max(a,b), small=Math.min(a,b);
  const need=10-big, left=small-need;
  return {big,small,need,left,ans:a+b};
}
/* 破十法（Eric 手绘 13−5 样式）：拆被减数 13 = 3 + 10，
   先 10−5=5，再 3+5=8。注意与旧的「平十法」(拆减数) 不同。 */
function break10Parts(a,take){
  return {a,take,ones:a-10,rest:10-take,ans:a-take};
}

function make10Solution(a,b){
  const p=make10Parts(a,b);
  const big=p.big, small=p.small, need=p.need, left=p.left, ans=p.ans;
  const why = big===small
    ? 'Both numbers are '+big+', so keep one '+big+' and split the other.'
    : big+' is bigger than '+small+', so keep '+big+' and split '+small+'.';
  return '<div class="sol-card">'
    +'<div class="sol-title">🧠 Let\'s make 10!</div>'
    +'<div class="sol-why">'+why+'</div>'
    // number bond：小数拆成 need + left
    +'<div class="sol-bond">'
      +'<div class="sol-bond-top">'+small+'</div>'
      +'<div class="sol-bond-arms"><i></i><i></i></div>'
      +'<div class="sol-bond-parts"><span class="sol-need">'+need+'</span><span class="sol-left">'+left+'</span></div>'
    +'</div>'
    // 两步算式：大数 + need = 10 → 10 + left = 答案
    +'<div class="sol-steps">'
      +'<div class="sol-step"><span class="sol-eq">'+big+' + '+need+'</span><span class="sol-arrow">=</span>'
        +'<span class="sol-ten">10</span></div>'
      +'<div class="sol-step"><span class="sol-eq">10 + '+left+'</span><span class="sol-arrow">=</span>'
        +'<span class="sol-ans">'+ans+'</span></div>'
    +'</div>'
    +'<div class="sol-note">'+big+' + '+small+' = '+ans+' ✓</div>'
  +'</div>';
}

/* ---------------- v82 · 填空式凑十 / 破十（严格照 Eric 手绘作业本） ----------------
   顶部算式用五等分网格对齐：凑十从第二个数分叉，破十从第一个数分叉；
   连线用 SVG 画在底层，方框盖在线上，孩子点方框后从下方固定的 0–10 数字条选数。
   答案框可连点两次输入两位数（先 1 再 7 → 17），其余框只收一个数字。 */
const FS_DIGITS=(function(){
  const a=[];
  for(let i=0;i<=10;i++) a.push(String(i));
  return a;
})();
function fsBar(){
  /* v100 · 0–10 + 清空键排成 2 行 × 6 列，按钮更大、间距更宽。
     之前 0–9 挤成一行 10 列，孩子点选时经常误触相邻数字。 */
  let h='<div class="fill-picker" id="fillPicker"><div class="fs-digit-row">';
  for(let i=0;i<=10;i++) h+='<button type="button" class="fill-num" data-v="'+i+'">'+i+'</button>';
  h+='<button type="button" class="fill-num fill-clear" data-v="">✕</button></div></div>';
  return h;
}
function fsBlank(slot,label,cls,style,max){
  return '<button type="button" class="fs-btn '+(cls||'')+'" data-slot="'+slot+'"'
    +(max?' data-max="'+max+'"':'')+' style="'+style+'" aria-label="'+label+'">?</button>';
}
function fillHtmlAdd(p){
  return '<div class="fill-card" id="fillCard">'
    +'<div class="sol-title">🧠 Let\'s make 10!</div>'
    +'<div class="fs-stage">'
      +'<svg class="fs-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'
        +'<path d="M50 15 L31 45 M50 15 L72 45"/>'
        +'<path d="M10 15 L10 82"/>'
        +'<path d="M10 58 L31 58"/>'
      +'</svg>'
      +'<div class="fs-eq"><span class="fs-num">'+p.big+'</span><span class="fs-op">+</span>'
        +'<span class="fs-num">'+p.small+'</span><span class="fs-op">=</span>'
        +'<span class="fs-answer-slot"></span></div>'
      +fsBlank('ans','answer','fs-ans','left:90%;top:8px',2)
      +'<span class="fs-sign" style="left:20%;top:121px">+</span>'
      +fsBlank('need','make ten','fs-part','left:31%;top:96px')
      +fsBlank('left','left over','fs-part','left:72%;top:96px')
      +'<b class="fs-fixed" style="left:10%;top:156px">10</b>'
    +'</div>'
    +'<div class="fs-hintline">big + need = 10  ·  10 + left = answer</div>'
    +fsBar()
  +'</div>';
}
function fillHtmlSub(p){
  return '<div class="fill-card fill-sub" id="fillCard">'
    +'<div class="sol-title">🧠 Subtract through 10!</div>'
    +'<div class="fs-stage">'
      +'<svg class="fs-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'
        +'<path d="M10 15 L25 45 M10 15 L52 45"/>'
        +'<path d="M52 45 L88 45 M88 45 L88 62"/>'
        +'<path d="M25 55 L25 82 M25 82 L52 82"/>'
      +'</svg>'
      +'<div class="fs-eq"><span class="fs-num">'+p.a+'</span><span class="fs-op">−</span>'
        +'<span class="fs-num">'+p.take+'</span><span class="fs-op">=</span>'
        +'<span class="fs-answer-slot"></span></div>'
      +fsBlank('ans','answer','fs-ans','left:90%;top:8px',2)
      +'<span class="fs-sign" style="left:69%;top:94px">−</span>'
      +'<span class="fs-sign" style="left:36%;top:173px">+</span>'
      +fsBlank('ones','ones','fs-part','left:25%;top:96px')
      +'<b class="fs-fixed" style="left:52%;top:96px">10</b>'
      +fsBlank('rest','left from ten','fs-part fs-rest','left:88%;top:132px')
    +'</div>'
    +'<div class="fs-hintline">10 − take = rest  ·  ones + rest = answer</div>'
    +fsBar()
  +'</div>';
}
function make10Fill(a,b){
  const p=make10Parts(a,b);
  const opts={};
  ['ans','need','left'].forEach(k=>{ opts[k]=FS_DIGITS.slice(); });
  return {kind:'add', html:fillHtmlAdd(p),
    expect:{ans:String(p.ans),need:String(p.need),left:String(p.left)},
    /* v141 · 答题顺序：从左到右、从下到上 —— 左下 need → 右下 left → 右上 ans */
    order:['need','left','ans'],
    maxLen:{ans:2,need:1,left:1}, options:opts};
}
function break10Fill(a,take){
  const p=break10Parts(a,take);
  const opts={};
  ['ans','ones','rest'].forEach(k=>{ opts[k]=FS_DIGITS.slice(); });
  return {kind:'sub', html:fillHtmlSub(p),
    expect:{ans:String(p.ans),ones:String(p.ones),rest:String(p.rest)},
    /* v141 · 答题顺序：左下 ones → 右下 rest → 右上 ans */
    order:['ones','rest','ans'],
    maxLen:{ans:2,ones:1,rest:1}, options:opts};
}

/* ---------------- 题目生成：CPA 加法（Make-10 专项） ----------------
   Concrete(十格框圆点) → Pictorial(条形图) → Abstract(算式) 同屏呈现。 */
function genCpaAdd(n,opts){
  /* v88 · spread 扩展：默认只出「大数 6–9」的 22 道经典凑十题；
     题库去重后不够时引擎传 spread≥1，放宽到全部 20 以内进位加法
     （a∈2..9，b 仍在凑十后有余数），共 36 道合法新题，教学逻辑不变。 */
  const spread=Math.max(0,Number(opts&&opts.spread)||0);
  /* v112 · 困难模式：level≥4 时不再做方框拆分解题（去掉 fill），直接出算式口算题。
     数字仍保持 20 以内进位加（凑十法教学范围不变），只是撤掉所有脚手架。 */
  const level=Math.max(1,Number(opts&&opts.level)||1);
  const hard=level>=4;
  const out=[];
  /* v93 · 同一道凑十事实配 4 种全新问法；spread≥2 再把 a 放宽到 1。
     36 道核心事实 → 144/180 道「本质不同」的题，而不是刷完就见底。 */
  const FORMS=[
    ['Add with Make-10', (a,b)=>`Break ${b} to make 10 with ${a}.`],
    ['Make ten first',   (a,b)=>`${a} + ${b} = 10 + ?. Fill the ten-frame first.`],
    ['Ten-frame addition',(a,b)=>`Fill the ten-frame, then add ${b} more.`],
    ['Add by making ten',(a,b)=>`Which sum is shown? ${a} plus ${b}.`]
  ];
  for(let i=0;i<n;i++){
    const a=spread>=2?ri(1,9):(spread>=1?ri(2,9):ri(6,9));
    const need=10-a, hiB=spread>=1?9:8;
    const extra=ri(1,Math.max(1,hiB-need)), b=need+extra;
    const ans=a+b, pet=mathPet();
    if(hard){
      /* 困难档：直接算式题，无 fill 方框拆分、无十格框图解脚手架。 */
      out.push({type:'choice',prompt:'Add',sub:`${a} + ${b} = ?`,
        speak:{text:a+' plus '+b+' equals what?',lang:'en-US'},
        options:numOptions(ans,10,20), answer:String(ans),
        explain:mathTip('+',a,b,ans), answerSpeak:mathTipSpeak(mathTip('+',a,b,ans)),
        tag:'cpa-hard'});
      continue;
    }
    const form=FORMS[(i+spread)%FORMS.length];
    const visual='<div class="cpa-wrap">'
      +'<div class="cpa-label">① See it · ten-frame</div>'
      +tenFrame(a,{b:b})
      +'<div class="cpa-label">② Model it · number bonds</div>'
      +barModel([a,b])
      +'<div class="cpa-eq">'+a+' + '+b+' = ?</div></div>';
    out.push({type:'choice',prompt:form[0],sub:form[1](a,b), visual, petKey:petKey(pet),
      speak:{text:a+' plus '+b+' equals what?',lang:'en-US'},
      options:numOptions(ans,10,20), answer:String(ans),
      explain:mathTip('+',a,b,ans), answerSpeak:mathTipSpeak(mathTip('+',a,b,ans)),
      solutionHtml:make10Solution(a,b), fill:make10Fill(a,b), tag:'cpa'});
  }
  return out;
}

/* ---------------- v77 · 减法破十法解题图（Subtract through 10） ----------------
   按 Eric 手绘思路：13−5 → 把被减数拆成 3 和 10，
   先 10−5=5，再 3+5=8。v81 起与交互填空共用 break10Parts。
   返回纯 HTML，答对后显示在题目下方，孩子看图即可理解拆/减关系。 */
function subtractSolution(a,take){
  const p=break10Parts(a,take);
  const back=p.ones;               // 被减数里"满十之外的零头"，如 13 → 3
  const left=p.rest;               // 10 减掉减数后剩下的部分，如 10−5=5
  const ans=p.ans;
  return '<div class="sol-card sol-sub">'
    +'<div class="sol-title">🧠 Subtract through 10!</div>'
    +'<div class="sol-why">'+a+' = '+back+' + 10, so take '+take+' away from 10 first.</div>'
    // number bond：被减数拆成「零头 + 10」（Eric 手绘样式）
    +'<div class="sol-bond">'
      +'<div class="sol-bond-top">'+a+'</div>'
      +'<div class="sol-bond-arms"><i></i><i></i></div>'
      +'<div class="sol-bond-parts"><span class="sol-need">'+back+'</span><span class="sol-left">10</span></div>'
    +'</div>'
    // 两步算式：10 − take = left → 零头 + left = 答案
    +'<div class="sol-steps">'
      +'<div class="sol-step"><span class="sol-eq">10 − '+take+'</span><span class="sol-arrow">=</span>'
        +'<span class="sol-ten">'+left+'</span></div>'
      +'<div class="sol-step"><span class="sol-eq">'+back+' + '+left+'</span><span class="sol-arrow">=</span>'
        +'<span class="sol-ans">'+ans+'</span></div>'
    +'</div>'
    +'<div class="sol-note">'+a+' − '+take+' = '+ans+' ✓</div>'
  +'</div>';
}

/* ---------------- 题目生成：CPA 减法（Think-addition / 退位） ---------------- */
function genCpaSub(n,opts){
  const spread=Math.max(0,Number(opts&&opts.spread)||0);
  /* v112 · 困难模式：level≥4 时去掉 fill 方框拆分与十格框图解，直接出算式口算题。
     数字仍保持 20 以内退位减（破十法教学范围不变）。 */
  const level=Math.max(1,Number(opts&&opts.level)||1);
  const hard=level>=4;
  const out=[];
  const FORMS=[
    ['Subtract · back through 10',(a,b)=>`Break 10, take ${b}, then add ${a-10}.`],
    ['Subtract through ten',     (a,b)=>`${a} − ${b} = ? Use the ten-frame first.`],
    ['Take away from ten',       (a,b)=>`Take ${b} from 10, then add the ${a-10} ones.`],
    ['Break ten to subtract',    (a,b)=>`Which difference is shown? ${a} minus ${b}.`]
  ];
  for(let i=0;i<n;i++){
    const a=ri(11,18), back=a-10, b=ri(Math.min(9,back)+0,9);
    // 保证 b>back（需要退位过十），b<=9 且 <a
    const bb=Math.max(b,back+1);
    const take=Math.min(9,bb), ans=a-take, pet=mathPet();
    if(hard){
      /* 困难档：直接算式题，无 fill 方框拆分、无十格框图解脚手架。 */
      out.push({type:'choice',prompt:'Subtract',sub:`${a} − ${take} = ?`,
        speak:{text:a+' minus '+take+' equals what?',lang:'en-US'},
        options:numOptions(ans,1,18), answer:String(ans),
        explain:mathTip('-',a,take,ans), answerSpeak:mathTipSpeak(mathTip('-',a,take,ans)),
        tag:'cpa-hard'});
      continue;
    }
    const form=FORMS[(i+spread)%FORMS.length];
    const visual='<div class="cpa-wrap">'
      +'<div class="cpa-label">① See it · two ten-frames</div>'
      +tenFrame(10)+tenFrame(a-10,{remove:Math.max(0,take-(a-10))})
      +'<div class="cpa-label">② Model it · whole and parts</div>'
      +barModel([ans,take])
      +'<div class="cpa-eq">'+a+' − '+take+' = ?</div></div>';
    out.push({type:'choice',prompt:form[0],sub:form[1](a,take), visual, petKey:petKey(pet),
      speak:{text:a+' minus '+take+' equals what?',lang:'en-US'},
      options:numOptions(ans,1,18), answer:String(ans),
      explain:mathTip('-',a,take,ans), answerSpeak:mathTipSpeak(mathTip('-',a,take,ans)),
      solutionHtml:subtractSolution(a,take), fill:break10Fill(a,take), tag:'cpa'});
  }
  return out;
}

/* ---------------- 题目生成：Doubles & Near-Doubles ---------------- */
function genDoubles(n,opts){
  /* v88 · spread≥1 时把 x 上探到 15（仍是我加我 / 相邻数，教学不变），
     题库容量从 16 提到 28；默认维持原来的 2–9。 */
  const spread=Math.max(0,Number(opts&&opts.spread)||0);
  const out=[];
  for(let i=0;i<n;i++){
    const hi=spread>=1?Math.min(50,15+spread*3):9;
    const x=ri(2,hi), delta=spread>=1?ri(0,2):(Math.random()<0.5?0:1);
    const a=x, b=x+delta, ans=a+b, pet=mathPet();
    const tip=delta
      ? 'Near double: '+x+' + '+x+' = '+(2*x)+', plus '+delta+' more = '+ans+'. Quick trick!'
      : 'Double: '+x+' + '+x+' = '+ans+'. Two of the same is easy to remember!';
    out.push({type:'choice',prompt:delta===0?'Doubles':(delta===1?'Near doubles':'Near doubles +2'),sub:a+' + '+b+' = ?',
      visual:petVisual(a,b,'+',pet), petKey:petKey(pet),
      speak:{text:a+' plus '+b+' equals what?',lang:'en-US'},
      options:numOptions(ans,spread>=1?Math.max(1,ans-8):4,spread>=1?ans+8:20),
      answer:String(ans),
      explain:tip, answerSpeak:mathTipSpeak(tip), tag:'mental'});
  }
  return out;
}

/* ---------------- 题目生成：进阶全英文应用题（比较 / 两步 / more-fewer） ---------------- */
function genWordPlus(n){
  const out=[];
  const NAMES=['Sam','Lily','Tom','May','Ben','Ann','Ken','Zoe','Mia','Tim'];
  for(let i=0;i<n;i++){
    const pet=mathPet(), name=pick(NAMES), friend=pick(NAMES.filter(x=>x!==name));
    const mode=ri(0,3);
    let sub,ans,explain,visual;
    if(mode===0){ // how many more (comparison)
      const big=ri(6,14), small=ri(2,big-2);
      sub=name+' has '+big+' '+pet.name+'. '+friend+' has '+small+' '+pet.name+'. How many more '+pet.name+' does '+name+' have?';
      ans=big-small; visual=barModel([small,ans],{});
      explain=big+' − '+small+' = '+ans+'. '+name+' has '+ans+' more.';
    }else if(mode===1){ // altogether (two groups)
      const a=ri(3,11), b=ri(3,11);
      sub=name+' has '+a+' '+pet.name+'. '+friend+' has '+b+' '+pet.name+'. How many '+pet.name+' altogether?';
      ans=a+b; visual=barModel([a,b]);
      explain=a+' + '+b+' = '+ans+' in all.';
    }else if(mode===2){ // two-step: give away then get more
      const a=ri(10,18), give=ri(2,7), get=ri(2,8);
      sub=name+' had '+a+' '+pet.name+'. '+name+' gave '+give+' away, then got '+get+' more. How many '+pet.name+' now?';
      ans=a-give+get; visual=petVisual(a,give,'-',pet);
      explain=a+' − '+give+' = '+(a-give)+', then + '+get+' = '+ans+'. Two steps!';
    }else{ // fewer left
      const a=ri(8,16), b=ri(2,7);
      sub='There were '+a+' '+pet.name+' in the garden. '+b+' flew away. How many '+pet.name+' are left?';
      ans=a-b; visual=petVisual(a,b,'-',pet);
      explain=a+' − '+b+' = '+ans+' left.';
    }
    out.push({type:'choice',prompt:'Read and solve',sub,visual,petKey:petKey(pet),
      speak:{text:sub,lang:'en-US'},
      options:numOptions(ans,Math.max(0,ans-4),ans+4), answer:String(ans),
      explain, answerSpeak:mathTipSpeak(explain), tag:'word'});
  }
  return out;
}

/* ---------------- v79 · 时间的问题（Time word problems） ----------------
   参考 Eric 举例：现在早上 10 点，6 点起床，已经醒来几小时 → 4。
   全英文、整点、12 小时制，答案 1~12，5 种场景。visual 用时钟示意。 */
function timeVisual(parts){
  // parts: [{label, value}]  value 为钟点数或小时数；kind 决定样式
  const chips=parts.map(p=>{
    const cls='time-chip time-'+(p.kind||'clock');
    return '<span class="'+cls+'">'+(p.kind==='q'?'<b>?</b>':'<b>'+p.value+'</b>')
      +(p.label?'<small>'+p.label+'</small>':'')+'</span>';
  }).join('<span class="time-op">→</span>');
  return '<div class="time-wrap">🕐 '+chips+'</div>';
}
function genTime(n){
  const out=[];
  const NAMES=['Sam','Lily','Tom','May','Ben','Ann','Ken','Zoe','Mia','Tim'];
  for(let i=0;i<n;i++){
    const name=pick(NAMES);
    const mode=ri(0,4);
    let sub,ans,explain,visual;
    if(mode===0){
      // 醒来几小时：现在 now 点，woke 点起床
      const woke=ri(5,9), now=ri(woke+1,12);
      ans=now-woke;
      sub='It is '+now+' o\'clock now. '+name+' woke up at '+woke+' o\'clock. How many hours has '+name+' been awake?';
      explain=now+' − '+woke+' = '+ans+' hours awake.';
      visual=timeVisual([{label:'woke up',value:woke},{label:'now',value:now},{label:'awake',kind:'q'}]);
    }else if(mode===1){
      // 经过几小时：从 from 点到 to 点
      const from=ri(1,9), to=ri(from+1,12);
      ans=to-from;
      sub=name+' started at '+from+' o\'clock and finished at '+to+' o\'clock. How many hours did it take?';
      explain=to+' − '+from+' = '+ans+' hours.';
      visual=timeVisual([{label:'start',value:from},{label:'end',value:to},{label:'hours',kind:'q'}]);
    }else if(mode===2){
      // 再过几小时是几点：现在 now 点，+hours
      const now=ri(1,8), hours=ri(1,12-now);
      ans=now+hours;
      sub='It is '+now+' o\'clock now. What time will it be in '+hours+' hours?';
      explain=now+' + '+hours+' = '+ans+' o\'clock.';
      visual=timeVisual([{label:'now',value:now},{label:'add '+hours+'h',kind:'clock',value:hours},{label:'then',kind:'q'}]);
    }else if(mode===3){
      // 几小时前是几点：现在 now 点，-hours
      const now=ri(4,12), hours=ri(1,now-1);
      ans=now-hours;
      sub='It is '+now+' o\'clock now. What time was it '+hours+' hours ago?';
      explain=now+' − '+hours+' = '+ans+' o\'clock.';
      visual=timeVisual([{label:'now',value:now},{label:'back '+hours+'h',kind:'clock',value:hours},{label:'before',kind:'q'}]);
    }else{
      // 开始几点 + 做了几小时 = 结束几点
      const start=ri(1,8), hours=ri(1,12-start);
      ans=start+hours;
      sub=name+' began at '+start+' o\'clock and played for '+hours+' hours. What time did '+name+' stop?';
      explain=start+' + '+hours+' = '+ans+' o\'clock.';
      visual=timeVisual([{label:'start',value:start},{label:'play '+hours+'h',kind:'clock',value:hours},{label:'stop',kind:'q'}]);
    }
    out.push({type:'choice',prompt:'Time Problem',sub,visual,petKey:petKey(mathPet()),
      speak:{text:sub,lang:'en-US'},
      options:numOptions(ans,1,12), answer:String(ans),
      explain, answerSpeak:mathTipSpeak(explain), tag:'time'});
  }
  return out;
}

/* ---------------- v79 · 钱的问题（Money word problems） ----------------
   参考 Eric 举例：小明有 $10 花 $3 剩多少；买 $5 东西付 $10 找多少。
   全英文、整数美元、答案 1~20，5 种日常场景。visual 用钱袋/硬币示意。 */
function moneyVisual(parts){
  // parts: [{label, value, kind}]  kind='have'|'pay'|'cost'|'q'
  const chips=parts.map(p=>{
    const cls='money-chip money-'+(p.kind||'cost');
    return '<span class="'+cls+'"><b>'+(p.kind==='q'?'?':'$'+p.value)+'</b>'
      +(p.label?'<small>'+p.label+'</small>':'')+'</span>';
  }).join('<span class="money-op">·</span>');
  return '<div class="money-wrap">'+chips+'</div>';
}
function genMoney(n){
  const out=[];
  const NAMES=['Sam','Lily','Tom','May','Ben','Ann','Ken','Zoe','Mia','Tim'];
  const ITEMS=['toy','book','ball','pen','cake','hat','bag','doll'];
  for(let i=0;i<n;i++){
    const name=pick(NAMES), friend=pick(NAMES.filter(x=>x!==name)), item=pick(ITEMS);
    const mode=ri(0,4);
    let sub,ans,explain,visual;
    if(mode===0){
      // 花钱后剩多少：有 $have，花 $spend，剩多少
      const have=ri(6,18), spend=ri(1,have-1);
      ans=have-spend;
      sub=name+' has $'+have+'. '+heShe(name)+' spent $'+spend+' on a '+item+'. How much money is left?';
      explain='$'+have+' − $'+spend+' = $'+ans+'. '+name+' has $'+ans+' left.';
      visual=moneyVisual([{label:'had',value:have,kind:'have'},{label:'spent',value:spend,kind:'cost'},{kind:'q'}]);
    }else if(mode===1){
      // 找零：买 $cost 的东西，付 $pay（10/20），找回多少
      const cost=ri(2,9), pay=pick([10,20]);
      ans=pay-cost;
      sub=name+' buys a '+item+' for $'+cost+'. '+heShe(name)+' pays with a $'+pay+' note. How much change does '+name+' get back?';
      explain='$'+pay+' − $'+cost+' = $'+ans+' change. The shopkeeper gives $'+ans+' back.';
      visual=moneyVisual([{label:'paid',value:pay,kind:'pay'},{label:'cost',value:cost,kind:'cost'},{label:'change',kind:'q'}]);
    }else if(mode===2){
      // 买两样一共多少
      const a=ri(2,9), b=ri(2,9), item2=pick(ITEMS.filter(x=>x!==item));
      ans=a+b;
      sub='A '+item+' costs $'+a+' and a '+item2+' costs $'+b+'. How much do they cost altogether?';
      explain='$'+a+' + $'+b+' = $'+ans+' altogether.';
      visual=moneyVisual([{label:item,value:a,kind:'cost'},{label:item2,value:b,kind:'cost'},{label:'total',kind:'q'}]);
    }else if(mode===3){
      // 还差多少钱：有 $have，东西 $cost，还差多少
      const have=ri(2,9), cost=ri(have+1,15);
      ans=cost-have;
      sub=name+' has $'+have+'. A '+item+' costs $'+cost+'. How much more money does '+name+' need?';
      explain='$'+cost+' − $'+have+' = $'+ans+'. '+name+' needs $'+ans+' more.';
      visual=moneyVisual([{label:'cost',value:cost,kind:'cost'},{label:'has',value:have,kind:'have'},{label:'need',kind:'q'}]);
    }else{
      // 两笔花费一共花多少
      const a=ri(2,8), b=ri(2,8);
      ans=a+b;
      sub=name+' spent $'+a+' on a '+item+' and $'+b+' on a snack. How much did '+name+' spend in all?';
      explain='$'+a+' + $'+b+' = $'+ans+' in all.';
      visual=moneyVisual([{label:'first',value:a,kind:'cost'},{label:'then',value:b,kind:'cost'},{label:'in all',kind:'q'}]);
    }
    out.push({type:'choice',prompt:'Money Problem',sub,visual,petKey:petKey(mathPet()),
      speak:{text:sub,lang:'en-US'},
      options:numOptions(ans,Math.max(0,ans-5),ans+5), answer:String(ans),
      explain, answerSpeak:mathTipSpeak(explain), tag:'money'});
  }
  return out;
}
/* 英文代词，避免题干里反复出现同一个名字 */
function heShe(name){
  return ['May','Ann','Zoe','Mia'].indexOf(name)>=0 ? 'She' : 'He';
}

/* ---------------- 题目生成：逻辑推理（v74 · 4 类） ----------------
   参考学而思一年级「逻辑推理」：传递关系 / 排除法 / 赛跑比较 / 找规律。
   例句中英文均为按 5 岁水平改写，非学而思官方原题。
   所有 emoji/数字题不含 CJK，圈选题一排宝可梦互不重复。 */
function genLogic(n){
  const out=[];
  for(let i=0;i<n;i++){
    const mode=ri(0,3);
    if(mode===2){
      /* ③ 找规律：形状/颜色/数字序列，问下一个 */
      const PATS=[
        {seq:['🔴','🔵','🔴','🔵','🔴'],next:'🔵',why:'Red, blue, red, blue. The colours take turns.'},
        {seq:['⭐','⭐','🌙','⭐','⭐'],next:'🌙',why:'Two stars, then a moon. The pattern repeats.'},
        {seq:['🔺','🟨','🔺','🟨','🔺'],next:'🟨',why:'Triangle, square, triangle, square. Take turns.'},
        {seq:['1','2','3','4','5'],next:'6',why:'The numbers go up by one each time.'},
        {seq:['🍎','🍌','🍎','🍌','🍎'],next:'🍌',why:'Apple, banana, apple, banana. Take turns.'},
        {seq:['2','4','6','8','10'],next:'12',why:'Count up by two each time.'}
      ];
      const p=pick(PATS);
      const pool=[p.next,'🔴','🔵','⭐','🌙','🔺','🟨','🍎','🍌','3','6','7','9','11']
        .filter(x=>x!==p.next);
      const opts=shuffle([p.next,...shuffle(pool).slice(0,3)]);
      out.push({type:'choice',prompt:'What comes next?',sub:p.seq.join('  ')+'  ❓',
        speak:{text:'What comes next? '+p.seq.join(', '),lang:'en-US'},
        options:opts,answer:p.next,explain:p.why,
        answerSpeak:mathTipSpeak(p.why),tag:'logic'});
      continue;
    }
    const pool=shuffle(MATH_PETS).slice(0,mode===0?3:ri(3,4));
    const shown=shuffle(pool.slice());
    let question,sub,ansPet,explain;
    if(mode===0){
      /* ① 传递关系：A taller than B, B taller than C */
      const rank=shuffle(pool.slice());       // rank[0] 最高
      const conds=[
        rank[0].name+' is taller than '+rank[1].name+'.',
        rank[1].name+' is taller than '+rank[2].name+'.'
      ];
      const askTallest=Math.random()<0.5;
      ansPet=askTallest?rank[0]:rank[2];
      question=askTallest?'Who is the tallest?':'Who is the shortest?';
      sub=shuffle(conds).join(' ');
      explain=ansPet.name+' is '+(askTallest?'the tallest':'the shortest')+'. '+conds.join(' ');
    }else if(mode===1){
      /* ② 排除法：谁不是最大 → 剩下那只 */
      const biggest=pool[0];
      const conds=[pool[1].name+' is not the biggest.',
                   pool[2].name+' is not the biggest.'];
      ansPet=biggest;
      question='Who is the biggest?';
      sub=conds.join(' ');
      explain=biggest.name+' is the biggest. The others are not. '+conds.join(' ');
    }else{
      /* ③ 赛跑比较（保留经典） */
      const rank=shuffle(pool.slice());
      const conds=[];
      for(let k=0;k<rank.length-1;k++){
        const fast=rank[k], slow=rank[k+1];
        conds.push(Math.random()<0.5
          ? fast.name+' is faster than '+slow.name+'.'
          : slow.name+' is slower than '+fast.name+'.');
      }
      const askFastest=Math.random()<0.6;
      ansPet=askFastest?rank[0]:rank[rank.length-1];
      question=askFastest?'Who runs the fastest?':'Who runs the slowest?';
      sub=shuffle(conds).join(' ');
      explain=ansPet.name+' is '+(askFastest?'the fastest':'the slowest')+'. '+conds.join(' ');
    }
    out.push({type:'circle',prompt:question,sub,
      visual:petRow(shown.map(p=>({id:p.id,key:petKey(p),name:p.name})),{title:'Use the clues'}),
      items:shown.map(p=>({key:petKey(p),label:p.name,img:pokeImg(p.id)})),
      answer:petKey(ansPet),
      speak:{text:sub+' '+question,lang:'en-US'},
      explain, answerSpeak:mathTipSpeak(ansPet.name+' is the answer. '+explain),
      tag:'logic'});
  }
  return out;
}

/* ---------------- 题目生成：空间位置（v74 · 6 类） ----------------
   参考学而思一年级「位置与顺序 / 方位」：从左数、从右数、相邻、两端、
   之间、镜像翻转。一排宝可梦互不重复，全英文。 */
function genSpace(n,opts){
  n=Math.max(1,Number(n)||10);
  /* v91 · 空间课加入「行与列」：一排几个、一列几个、阵列总数。
     约占一套的四分之一，其余仍是原来的排队/前后/镜像题。 */
  const out=genRowColumn(Math.max(1,Math.floor(n/4)),opts);
  for(let i=out.length;i<n;i++){
    const count=ri(5,6);
    const line=shuffle(MATH_PETS).slice(0,count).map((p,idx)=>({
      id:p.id,key:petKey(p),name:p.name,pos:ord(idx+1)}));
    const mode=ri(0,5);
    let question,keys=[],sub,explain,multi=false;
    if(mode===0){
      // 从左数第 k 只
      const k=ri(1,count), who=line[k-1];
      question='Who is '+ord(k)+' in the line?';
      keys=[who.key];
      sub='The Pokémon stand in a line from left to right. Look at the picture.';
      explain=who.name+' is '+ord(k)+' from the left.';
    }else if(mode===1){
      // 从右数（从后数）第 k 只
      const k=ri(1,count), who=line[count-k];
      question='Who is '+ord(k)+' from the right?';
      keys=[who.key];
      sub='The Pokémon stand in a line. The right end is the back.';
      explain=count+' in line. '+ord(k)+' from the right is '+who.name+'.';
    }else if(mode===2){
      // 相邻：谁挨着 X（左右两只，多选）
      const k=ri(1,count-2);
      const mid=line[k], left=line[k-1], right=line[k+1];
      question='Who is next to '+mid.name+'? Circle both!';
      keys=[left.key,right.key]; multi=true;
      sub=mid.name+' stands in the middle. Find the friends on both sides.';
      explain=left.name+' and '+right.name+' are next to '+mid.name+'. One on the left, one on the right.';
    }else if(mode===3){
      // 两端：圈出最左和最右两只
      keys=[line[0].key,line[count-1].key]; multi=true;
      question='Circle the first and the last in the line.';
      sub='Look at the two ends of the line. Touch both.';
      explain=line[0].name+' is first (left end) and '+line[count-1].name+' is last (right end).';
    }else if(mode===4){
      // 之间：谁在 X 和 Y 中间
      const k=ri(1,count-2);
      const left=line[k-1], mid=line[k], right=line[k+1];
      question='Who is between '+left.name+' and '+right.name+'?';
      keys=[mid.key];
      sub='Look at these three friends standing together.';
      explain=mid.name+' stands between '+left.name+' and '+right.name+'.';
    }else{
      // 镜像翻转：镜子里的第 k 只 = 原队列从右数第 k 只
      const k=ri(1,count);
      const who=line[count-k];
      question='In the mirror, who is '+ord(k)+' from the left?';
      keys=[who.key];
      sub='The mirror flips the line. Count from the left in the mirror.';
      explain='The mirror flips left and right. '+ord(k)+' from the left in the mirror is '+who.name+'.';
    }
    out.push({type:'circle',prompt:question,sub,
      visual:petRow(line,{title:'Standing in a line'}),
      items:line.map(it=>({key:it.key,label:it.name,img:pokeImg(it.id),pos:it.pos})),
      answer:keys.slice().sort().join(','), multi,
      speak:{text:sub+' '+question,lang:'en-US'},
      explain, answerSpeak:mathTipSpeak(explain), tag:'space'});
  }
  return shuffle(out);
}

/* ---------------- 题目生成：专注力 · Look Carefully ----------------
   硬规则：同一题里出现的所有宝可梦必须互不相同 —— 从 12 只 MATH_PETS 里
   shuffle 后取 5~7 只，不再靠"重复同一只"来做找不同/圈同类。
   四种专注力维度（v78 起左右双向）：
     ① Find by name   —— 听名字，在一排各不相同的宝可梦里视觉扫描找出那只
     ② Find by initial—— 看名字首字母，圈出所有匹配的（multi）
     ③ Count from left—— 从左数第 k 只
     ④ Count from right—— 从右数第 k 只（从右端倒着数，强化专注力）
   key 仍带 '_'+k 后缀，保证 DOM 与判分唯一。 */
function genFocus(n){
  const out=[];
  for(let i=0;i<n;i++){
    const mode=ri(0,3);
    const count=ri(5,7);
    // 一排互不相同的宝可梦（MATH_PETS 有 12 只，够抽 5~7 只不重复）
    let seq=shuffle(MATH_PETS).slice(0,count);
    let question,sub,explain,keys=[],multi=false;
    if(mode===0){
      // ① 按名字找：语音念出名字，孩子在各不相同的一排里视觉扫描
      const target=pick(seq);
      keys=[petKey(target)+'_'+seq.indexOf(target)];
      question='Circle '+target.name+'.';
      sub='Listen and look carefully. Find '+target.name+' in the line.';
      explain=target.name+' is the one to circle. Great looking!';
    }else if(mode===1){
      // ② 按名字首字母找：先锁定一个能凑出 2+ 只的字母组（P/C/S），
      //    保证真的是"圈出所有"而不是退化成单选一只。
      const groups={};
      MATH_PETS.forEach(p=>{ const c=p.name.charAt(0).toUpperCase(); (groups[c]=groups[c]||[]).push(p); });
      const usable=Object.keys(groups).filter(c=>groups[c].length>=2);
      const letter=pick(usable);
      const want=ri(2,Math.min(3,groups[letter].length));
      const hits=shuffle(groups[letter]).slice(0,want);
      const others=shuffle(MATH_PETS.filter(p=>p.name.charAt(0).toUpperCase()!==letter)).slice(0,count-want);
      seq=shuffle(hits.concat(others));   // 两组不相交，拼起来仍然互不重复
      keys=seq.map((p,k)=>p.name.charAt(0).toUpperCase()===letter?petKey(p)+'_'+k:null).filter(Boolean);
      multi=true;
      question='Circle all the Pokémon starting with '+letter+'.';
      sub='Look at the names. Touch every Pokémon that starts with '+letter+'. Do not miss any!';
      explain=letter+': '+hits.map(p=>p.name).join(', ')+'. You found them all!';
    }else if(mode===2){
      // ③ 从左数第 k 只
      const k=ri(2,count-1);
      keys=[petKey(seq[k-1])+'_'+(k-1)];
      question='Circle the '+ord(k)+' one from the left.';
      sub='Count from the left. Which one is '+ord(k)+'?';
      explain='The '+ord(k)+' one from the left is '+seq[k-1].name+'.';
    }else{
      // ④ v78 从右数第 k 只（新增 · 专注力）：图上不标左序号，
      //    孩子必须从右端倒着数，训练方向与专注。
      const k=ri(2,count-1);
      const idx=count-k;               // 从右数第 k = 从左数第 count-k+1（0-based 为 count-k）
      keys=[petKey(seq[idx])+'_'+idx];
      question='Circle the '+ord(k)+' one from the right.';
      sub='Count from the RIGHT. Which one is '+ord(k)+'?';
      explain='The '+ord(k)+' one from the right is '+seq[idx].name+'.';
    }
    const items=seq.map((p,k)=>({key:petKey(p)+'_'+k,label:p.name,img:pokeImg(p.id)}));
    const visual=petRow(seq.map((p,k)=>({id:p.id,key:petKey(p)+'_'+k,name:p.name})),{title:'Look at these Pokémon'});
    out.push({type:'circle',prompt:question,sub,visual,items,
      answer:keys.slice().sort().join(','),multi,
      speak:{text:question+' '+sub,lang:'en-US'},
      explain, answerSpeak:mathTipSpeak(explain), tag:'focus'});
  }
  return out;
}

/* ---------------- 题目生成：连线配对（v74 · 4 类） ----------------
   ① ten-frame ↔ 数字  ② 算式 ↔ 答案
   ③ 图形个数 ↔ 数字  ④ 数字分解(part) ↔ 总数(whole)
   left: [{id,html}]  right: [{id,label}]
   pairs: {leftId:rightId}  answer: 排序后数字组合（判分实际走 q.pairs）。 */
function genMatch(n){
  const out=[];
  const PAIRS=3;
  const GLYPHS=['⭐','🔵','🍎','🔺','🌙'];
  for(let i=0;i<n;i++){
    const mode=ri(0,3);
    const vals=[];
    // 生成 PAIRS 个互不相同的目标值
    while(vals.length<PAIRS){
      const v=mode===1?ri(4,15):mode===3?ri(6,15):ri(2,9);
      if(!vals.includes(v)) vals.push(v);
    }
    const rightVals=shuffle(vals.slice());
    const glyph=mode===2?pick(GLYPHS):null;
    const left=vals.map((v,k)=>{
      let html;
      if(mode===0) html=tenFrame(v);
      else if(mode===1) html='<span class="match-eq">'+(v-1)+' + 1 = ?</span>';
      else if(mode===2) html='<span class="match-eq">'+glyph.repeat(v)+'</span>';
      else { const part=ri(1,v-1); html='<span class="match-eq">'+part+' + '+(v-part)+' = ?</span>'; }
      return {id:'L'+k,html};
    });
    const right=rightVals.map((v,k)=>({id:'R'+k,label:String(v)}));
    const pairs={}; vals.forEach((v,k)=>{ pairs['L'+k]='R'+rightVals.indexOf(v); });
    const answer=vals.slice().sort((x,y)=>x-y).join(', ');
    const M=[
      {q:'Match each ten-frame to its number',s:'Count the dots. Draw a line to the right number.'},
      {q:'Match each sum to its answer',s:'Work out each sum. Draw a line to the answer.'},
      {q:'Match the group to its number',s:'Count the shapes. Draw a line to the right number.'},
      {q:'Match the sum to its total',s:'Add the two parts. Draw a line to the total.'}
    ][mode];
    out.push({type:'match',prompt:M.q,sub:M.s,visual:'',left,right,pairs,answer,
      answerKey:vals.join(','),
      speak:{text:M.q+' '+M.s,lang:'en-US'},
      explain:vals.map(v=>String(v)).join(', ')+'. Match them all!',
      answerSpeak:mathTipSpeak('Well done! You matched every pair.'),
      tag:'match'});
  }
  return out;
}

/* ---------------- v74 新题型 ①：找规律（Pattern Detective） ----------------
   颜色/形状/数字序列问下一个，干扰项从别序列借，保证只有一个正确。 */
function genPattern(n,opts){
  const out=[];
  const PATS=[
    {seq:['🔴','🔵','🔴','🔵','🔴'],next:'🔵',why:'Red, blue, red, blue. The colours take turns.'},
    {seq:['⭐','⭐','🌙','⭐','⭐'],next:'🌙',why:'Two stars then a moon. The pattern repeats.'},
    {seq:['🔺','🟨','🟩','🔺','🟨'],next:'🟩',why:'Three shapes in order, then start again.'},
    {seq:['🍎','🍌','🍇','🍎','🍌'],next:'🍇',why:'Apple, banana, grape, then start again.'},
    {seq:['1','2','3','4','5'],next:'6',why:'The numbers go up by one each time.'},
    {seq:['2','4','6','8'],next:'10',why:'Count up by two each time.'},
    {seq:['10','9','8','7'],next:'6',why:'The numbers go down by one each time.'},
    {seq:['🔴','🔴','🔵','🔴','🔴'],next:'🔵',why:'Two red, one blue. The pattern repeats.'},
    {seq:['🔵','🟡','🟡','🔵','🟡'],next:'🟡',why:'One blue, two yellow. The pattern repeats.'},
    {seq:['🌙','⭐','🌙','⭐','🌙'],next:'⭐',why:'Moon, star, moon, star. Take turns.'},
    {seq:['🍓','🍓','🍋','🍓','🍓'],next:'🍋',why:'Two strawberries then a lemon. Repeats.'},
    {seq:['3','5','7','9','11'],next:'13',why:'Odd numbers, counting up by two.'},
    {seq:['20','18','16','14'],next:'12',why:'Count down by two each time.'},
    {seq:['🔺','🔺','🔵','🔵','🔺'],next:'🔺',why:'Two triangles, two circles. Repeats.'},
    {seq:['🐱','🐶','🐱','🐶','🐱'],next:'🐶',why:'Cat, dog, cat, dog. Take turns.'},
    {seq:['1','3','5','7','9'],next:'11',why:'The numbers go up by two each time.'}
  ];
  const ALL=['🔴','🔵','🟡','⭐','🌙','🔺','🟨','🟩','🍎','🍌','🍇','🍓','🍋','🐱','🐶',
    '1','2','3','4','5','6','7','8','9','10','11','12','13','14'];
  /* v88 · spread≥1：固定 16 模式出完后自动程序化造新序列，题库近乎无限。
     只造 4 类教学上安全的规律：AB/ABC 循环、AAB 循环、数字递增、数字递减。 */
  const GL=['🔴','🔵','🟡','🟢','🟣','⭐','🌙','🔺','🟩','🍎','🍌','🍇'];
  function genPatternFresh(){
    const kind=ri(0,3);
    if(kind===0){ // AB / ABC 颜色循环
      const per=ri(2,3), cyc=shuffle(GL).slice(0,per);
      const len=ri(4,6), seq=[];
      for(let k=0;k<len;k++) seq.push(cyc[k%per]);
      const next=cyc[len%per];
      return {seq,next,why:cyc.join(', ')+' repeat in order.'};
    }
    if(kind===1){ // AAB / ABB 循环
      const a=pick(GL), b=pick(GL.filter(x=>x!==a));
      const seq=[a,a,b,a,a];
      return {seq,next:b,why:'Two '+a+' then one '+b+'. It repeats.'};
    }
    if(kind===2){ // 数字递增 +1/+2
      const step=pick([1,2]), start=ri(1,8);
      const seq=[start,start+step,start+2*step,start+3*step];
      return {seq:seq.map(String),next:String(start+4*step),
        why:'The numbers go up by '+step+' each time.'};
    }
    // 数字递减 −1/−2
    const step=pick([1,2]), start=ri(step*4+2,14);
    const seq=[start,start-step,start-2*step,start-3*step];
    return {seq:seq.map(String),next:String(start-4*step),
      why:'The numbers go down by '+step+' each time.'};
  }
  const spread=Math.max(0,Number(opts&&opts.spread)||0);
  for(let i=0;i<n;i++){
    const p=spread>=1&&Math.random()<0.8?genPatternFresh():pick(PATS);
    const distract=shuffle(ALL.filter(x=>x!==p.next&&p.seq.indexOf(x)<0)).slice(0,3);
    out.push({type:'choice',prompt:'What comes next?',sub:p.seq.join('  ')+'  ❓',
      speak:{text:'What comes next? '+p.seq.join(', '),lang:'en-US'},
      options:shuffle([p.next].concat(distract)),answer:p.next,
      explain:p.why,answerSpeak:mathTipSpeak(p.why),tag:'pattern'});
  }
  return out;
}

/* ---------------- v74 新题型 ②：比大小（Compare Numbers） ----------------
   圈出较大/较小的数；偶尔相等用 choice 的 = 判定，避免无解。 */
function genCompare(n){
  const out=[];
  for(let i=0;i<n;i++){
    const askBig=Math.random()<0.5;
    let a=ri(1,20), b=ri(1,20);
    if(a===b) b=a===20?a-1:a+1;             // 本题只比大小，先排除相等
    const big=Math.max(a,b), small=Math.min(a,b);
    const answer=askBig?big:small;
    const pet=mathPet();
    out.push({type:'choice',prompt:askBig?'Which number is bigger?':'Which number is smaller?',
      sub:a+'   vs   '+b, visual:petVisual(a,b,'+',pet),petKey:petKey(pet),
      speak:{text:'Which number is '+(askBig?'bigger':'smaller')+'? '+a+' or '+b+'?',lang:'en-US'},
      options:shuffle([String(a),String(b)]),answer:String(answer),
      explain:big+' is bigger than '+small+'. '+small+' is smaller than '+big+'.',
      answerSpeak:mathTipSpeak(big+' is bigger; '+small+' is smaller.'),tag:'compare'});
  }
  return out;
}

/* ---------------- v74 新题型 ③：序数 / 排序（First, Second, Third） ----------------
   一排互不相同的宝可梦，问从左数第 k 只是谁（与 space 区别在于强调序数词与前后衔接）。 */
/* ---------------- v78 · 序数：从左 / 从右双向（考察专注力） ----------------
   原来只会「从左数第 k」和「k 后面是谁」，方向单一。新增「从右数第 k」，
   图上 pos 标号仍是从左的 1st/2nd…，孩子必须自己从右端重新数——
   正好训练专注力与左右方向的转换。 */
function genOrdinal(n){
  const out=[];
  for(let i=0;i<n;i++){
    const count=ri(4,6);
    const line=shuffle(MATH_PETS).slice(0,count).map((p,idx)=>({
      id:p.id,key:petKey(p)+'_'+idx,name:p.name,pos:ord(idx+1)}));
    const mode=ri(0,2);
    let question,sub,explain,answerKey;
    if(mode===0){
      // 从左数第 k
      const k=ri(1,count), who=line[k-1];
      question='Who is '+ord(k)+' from the left?';
      sub='Count from the LEFT. The first one is at the left end.';
      explain=who.name+' is '+ord(k)+' from the left.';
      answerKey=who.key;
    }else if(mode===1){
      // 从右数第 k（新增 · 专注力）
      const k=ri(1,count), who=line[count-k];
      question='Who is '+ord(k)+' from the right?';
      sub='Count from the RIGHT. The first one is at the right end.';
      explain='Counting from the right, '+ord(k)+' is '+who.name+'.';
      answerKey=who.key;
    }else{
      // 从左数，谁紧跟在第 k 个后面
      const k=ri(1,count-1), who=line[k];
      question='Who comes right after '+ord(k)+' from the left?';
      sub=ord(k)+', then who? Count from the left.';
      explain=who.name+' comes right after '+ord(k)+'.';
      answerKey=who.key;
    }
    out.push({type:'circle',prompt:question,sub,
      visual:petRow(line,{title:'Standing in a line'}),
      items:line.map(it=>({key:it.key,label:it.name,img:pokeImg(it.id),pos:it.pos})),
      answer:answerKey,multi:false,
      speak:{text:sub+' '+question,lang:'en-US'},
      explain, answerSpeak:mathTipSpeak(explain),tag:'ordinal'});
  }
  return out;
}

/* =========================================================
   v92 · 分组数数（Count in groups of 2 … 10）
   ---------------------------------------------------------
   参考学而思一年级：每 2~10 个圈成一组，先按组跳数，再把圈外零头加上。
   v92：步长不再只有 2/5/10，扩展到 2~10 全系列；
        图案由「题目结构」决定，同一结构不会换个水果就算新题。
   ========================================================= */
const CG_GLYPHS=['🍎','🍊','🍓','🫐','🥕','🍇','⭐','🐟'];
const CG_NAMES={'🍎':'apples','🍊':'oranges','🍓':'strawberries','🫐':'blueberries',
  '🥕':'carrots','🍇':'grapes','⭐':'stars','🐟':'fish'};
function uniqStr(a){ return Array.from(new Set((a||[]).map(String))); }
/* 结构 → 图案的稳定映射：结构相同必然图案相同，避免「换个图案就算新题」 */
function rcHash(s){
  let h=2166136261;
  for(let i=0;i<String(s).length;i++){ h^=String(s).charCodeAt(i); h=Math.imul(h,16777619); }
  return h>>>0;
}
function cgItems(answer,spread){
  const s=new Set([Number(answer)]);
  shuffle([1,-1,2,-2,3,-3,4,-4,5,-5,10,-10]).forEach(d=>{
    if(s.size<4 && Number(answer)+d>0) s.add(Number(answer)+d);
  });
  let i=1;
  while(s.size<4) s.add(Number(answer)+(i++)*Math.max(1,spread+1));
  return shuffle([...s]).map(String);
}
/* labels 为真时在每个圈下方写出累计数（跳数序列），missing 处写 ?
   v94 · shortLast：最后一组故意只画 1 个（陷阱），累积数按实际个数算。 */
function groupVisual(groups,size,leftover,glyph,labels,missing,shortLast){
  let h='<div class="cg-wrap" data-g="'+groups+'" data-s="'+size+'" data-x="'+leftover+'"'
    +(shortLast?' data-short="1"':'')+'>';
  for(let g=0;g<groups;g++){
    h+='<div class="cg-group'+(shortLast&&g===groups-1?' cg-short':'')+'"><div class="cg-items">';
    const cnt=(shortLast&&g===groups-1)?1:size;
    for(let i=0;i<cnt;i++) h+='<span class="cg-item">'+glyph+'</span>';
    h+='</div>'+(labels?'<div class="cg-num'+(missing===g?' cg-num-q':'')+'">'
      +(missing===g?'?':(g+1)*size)+'</div>':'')+'</div>';
  }
  if(leftover>0){
    h+='<div class="cg-group cg-extra"><div class="cg-items">';
    for(let i=0;i<leftover;i++) h+='<span class="cg-item">'+glyph+'</span>';
    h+='</div>'+(labels?'<div class="cg-num cg-num-q">?</div>':'')+'</div>';
  }
  return h+'</div>';
}
function genCountGroups(n,opts){
  n=Math.max(1,Number(n)||10);
  const spread=Math.max(0,Number(opts&&opts.spread)||0);
  const out=[],seen=new Set();
  let guard=0;
  while(out.length<n && guard++<n*90){
    const mode=ri(0,5);
    /* v94 · mode 5 = 2s 陷阱：每组 2 个，但最后一组只有 1 个，
       逼孩子看清最后一组不是满的，而不是直接 groups×2。 */
    const step=(mode===5)?2:pick([2,3,4,5,6,7,8,9,10]);
    const groups=ri(2,Math.min(7,4+spread));
    let leftover=(guard%3===0)?ri(1,step-1):0;
    if(mode!==0 && mode!==3) leftover=0;
    const missing=(mode===4)?ri(0,groups-1):-1;
    const shortLast=(mode===5);
    /* 结构指纹故意不含图案：同一组数 + 同一问法只出一次 */
    const structKey=[mode,step,groups,leftover,missing].join('|');
    if(seen.has(structKey)) continue;
    seen.add(structKey);
    const glyph=CG_GLYPHS[rcHash(structKey)%CG_GLYPHS.length], name=CG_NAMES[glyph];
    const total=(shortLast?(groups-1)*step+1:groups*step)+leftover;
    let prompt,sub,answer,explain,labels=false,visLeft=leftover;
    if(mode===5){
      visLeft=0;
      prompt=`Count by 2s. Look carefully — how many ${name} in all?`;
      sub=`The last circle is not full! Count every ${name}.`;
      answer=total;
      explain=`There are ${groups} circles, but the last one has only 1. So ${groups-1} full groups of 2 = ${(groups-1)*step}, plus the last 1 = ${total}. Do not just say ${groups*step}!`;
    }else if(mode===0){
      prompt=`Count the ${name} by ${step}s. How many in all?`;
      sub=`Every circle has ${step} ${name}. Count circle by circle.`;
      answer=total;
      explain=`${groups} groups of ${step} = ${groups*step}${leftover?' plus '+leftover+' extra':''} = ${total}. Count by ${step}s: ${Array.from({length:groups},(_,i)=>(i+1)*step).join(', ')}.`;
    }else if(mode===1){
      labels=true; visLeft=0;
      const seq=Array.from({length:groups},(_,i)=>(i+1)*step);
      prompt=`Count by ${step}s. What number comes next?`;
      sub=`${seq.join(', ')}, ?`;
      answer=(groups+1)*step;
      explain=`Count by ${step}s: ${seq.join(', ')}, ${answer}.`;
    }else if(mode===2){
      visLeft=0;
      prompt=`How many groups of ${step} ${name}?`;
      sub=`Each circle holds ${step} ${name}. Count the circles.`;
      answer=groups;
      explain=`There are ${groups} groups. ${groups} groups of ${step} = ${groups*step}.`;
    }else if(mode===3){
      if(!leftover) continue;
      prompt=`Count by ${step}s, then add the extra. How many ${name} in all?`;
      sub=`Some ${name} sit outside the circles. Do not forget them!`;
      answer=total;
      explain=`${groups} groups of ${step} make ${groups*step}. Plus ${leftover} extra = ${total}.`;
    }else{
      labels=true; visLeft=0;
      prompt=`Count by ${step}s. Which number is missing?`;
      sub=`Look at the number under each group.`;
      answer=(missing+1)*step;
      explain=`The ${ord(missing+1)} group ends at ${answer}. Count by ${step}s to check.`;
    }
    out.push({type:'choice',prompt,sub,
      visual:groupVisual(groups,step,visLeft,glyph,labels,missing,shortLast),
      speak:{text:prompt+' '+sub,lang:'en-US'},
      options:cgItems(answer,spread),answer:String(answer),
      explain,answerSpeak:mathTipSpeak(explain),tag:'count-groups',structKey});
  }
  return out;
}

/* =========================================================
   v92 · 行与列（Rows & Columns / array）
   ---------------------------------------------------------
   一道题的「图案」不再参与去重：结构指纹 = 问法 + 行数 + 列数。
   14 种问法：一排/一列、按行/按列求总数、选连加式、行列配对、
   数行数/列数、逆向求每行/每列、加一行/减一列、行列比较、双阵列求和。
   ========================================================= */
const RC_GLYPHS=['⭐','🔵','🍎','🟣','🍓','🌟'];
const RC_NAMES={'⭐':'stars','🔵':'balls','🍎':'apples','🟣':'balls','🍓':'strawberries','🌟':'stars'};
function repeated(term,times){ return Array.from({length:times},()=>term).join(' + '); }
function gridVisual(rows,cols,glyph,hl){
  let h='<div class="rc-grid" data-r="'+rows+'" data-c="'+cols+'">';
  for(let r=0;r<rows;r++){
    const hiRow=hl&&((hl.t==='row'&&hl.i===r)||(hl.t==='both'&&r===0));
    h+='<div class="rc-row'+(hiRow?' rc-hl':'')+'">';
    for(let c=0;c<cols;c++){
      const hiCol=hl&&((hl.t==='col'&&hl.i===c)||(hl.t==='both'&&c===0));
      h+='<span class="rc-cell'+(hiCol?' rc-hl':'')+'">'+glyph+'</span>';
    }
    h+='</div>';
  }
  return h+'</div>';
}
function rcOpts(answer,list){
  const out=uniqStr([answer].concat(list||[]));
  let i=1;
  while(out.length<4 && i<30){ out.push(String(Number(answer)+i*2)); i++; }
  return shuffle(out.slice(0,4));
}
function genRowColumn(n,opts){
  n=Math.max(1,Number(n)||10);
  const spread=Math.max(0,Number(opts&&opts.spread)||0);
  const maxR=5+Math.min(2,spread), maxC=7+Math.min(3,spread);
  const out=[],seen=new Set();
  let guard=0;
  while(out.length<n && guard++<n*120){
    const rows=ri(2,maxR), cols=ri(2,maxC);
    if(rows*cols>64) continue;
    const mode=ri(0,13);
    let rows2=0,cols2=0;
    if(mode===13){ rows2=ri(2,4); cols2=ri(2,5); }
    if((mode===4||mode===5)&&rows===cols) continue;
    /* 结构指纹不含图案/水果名：同一行数 + 同一问法不会再换皮重出 */
    const structKey=[mode,rows,cols,rows2,cols2].join('|');
    if(seen.has(structKey)) continue;
    seen.add(structKey);
    const glyph=RC_GLYPHS[rcHash(structKey)%RC_GLYPHS.length], name=RC_NAMES[glyph];
    const total=rows*cols;
    let prompt,sub,answer,explain,options,hl=null,visual;
    if(mode===0){
      hl={t:'row',i:0};
      prompt=`How many ${name} are in one row?`;
      sub='Look at the highlighted row. Count across.';
      answer=cols;
      explain=`One row has ${cols} ${name}. ${rows} rows: ${repeated(cols,rows)} = ${total}.`;
      options=rcOpts(cols,[rows,cols+1,Math.max(1,cols-1),total]);
    }else if(mode===1){
      hl={t:'col',i:0};
      prompt=`How many ${name} are in one column?`;
      sub='Look at the highlighted column. Count down.';
      answer=rows;
      explain=`One column has ${rows} ${name}. ${cols} columns: ${repeated(rows,cols)} = ${total}.`;
      options=rcOpts(rows,[cols,rows+1,Math.max(1,rows-1),total]);
    }else if(mode===2){
      prompt=`There are ${rows} rows of ${name}. Each row has ${cols}. How many in all?`;
      sub='Add all the rows together.';
      answer=total;
      explain=`${repeated(cols,rows)} = ${total}.`;
      options=rcOpts(total,[total+rows,Math.max(1,total-cols),rows+cols,total-cols+1]);
    }else if(mode===3){
      prompt=`There are ${cols} columns of ${name}. Each column has ${rows}. How many in all?`;
      sub='Add all the columns together.';
      answer=total;
      explain=`${repeated(rows,cols)} = ${total}.`;
      options=rcOpts(total,[total+cols,Math.max(1,total-rows),rows+cols,total-rows+1]);
    }else if(mode===4){
      prompt=`Which addition finds the total number of ${name}?`;
      sub=`${rows} rows with ${cols} in each row.`;
      answer=repeated(cols,rows);
      explain=`${answer} = ${total}.`;
      options=uniqStr([answer,repeated(rows,cols),`${rows} + ${cols}`,`${total} - 1`]);
    }else if(mode===5){
      prompt='How many rows, and how many in each row?';
      sub='Write the two numbers: rows first.';
      answer=`${rows}, ${cols}`;
      explain=`${rows} rows with ${cols} in each row = ${total} ${name}.`;
      options=uniqStr([answer,`${cols}, ${rows}`,`${rows}, ${rows}`,`${cols}, ${cols}`]);
    }else if(mode===6){
      prompt=`How many rows of ${name} are there?`;
      sub='Rows go across. Count the horizontal lines.';
      answer=rows;
      explain=`There are ${rows} rows of ${cols}. ${repeated(cols,rows)} = ${total}.`;
      options=rcOpts(rows,[cols,rows+1,Math.max(1,rows-1),rows+2]);
    }else if(mode===7){
      prompt=`How many columns of ${name} are there?`;
      sub='Columns go down. Count the vertical lines.';
      answer=cols;
      explain=`There are ${cols} columns of ${rows}. ${repeated(rows,cols)} = ${total}.`;
      options=rcOpts(cols,[rows,cols+1,Math.max(1,cols-1),cols+2]);
    }else if(mode===8){
      prompt=`There are ${total} ${name} shared equally in ${rows} rows. How many are in each row?`;
      sub='Share them out, then check with addition.';
      answer=cols;
      explain=`${repeated(cols,rows)} = ${total}, so each row has ${cols}.`;
      options=rcOpts(cols,[rows,cols+1,Math.max(1,cols-1),total]);
    }else if(mode===9){
      prompt=`There are ${total} ${name} in equal rows of ${cols}. How many rows are there?`;
      sub='Group them by row, then check with addition.';
      answer=rows;
      explain=`${repeated(cols,rows)} = ${total}, so there are ${rows} rows.`;
      options=rcOpts(rows,[cols,rows+1,Math.max(1,rows-1),total]);
    }else if(mode===10){
      prompt=`One more row of ${cols} ${name} joins the grid. How many ${name} now?`;
      sub=`There were ${rows} rows. Add one more row.`;
      answer=total+cols;
      explain=`${repeated(cols,rows)} = ${total}, plus one more row of ${cols} = ${answer}.`;
      options=rcOpts(answer,[total,total+rows,Math.max(1,total-cols),answer+1]);
      visual=gridVisual(rows,cols,glyph)+'<div class="rc-more">+ 1 more row of '+cols+'</div>'
        +gridVisual(1,cols,glyph,{t:'row',i:0});
    }else if(mode===11){
      prompt=`One column of ${name} is taken away. How many ${name} are left?`;
      sub=`There were ${cols} columns. Take one column away.`;
      answer=total-rows;
      explain=`${repeated(rows,cols)} = ${total}. Take away ${rows} = ${answer}.`;
      options=rcOpts(answer,[total,total+rows,Math.max(1,total-rows),answer+1]);
      hl={t:'col',i:cols-1};
      visual=gridVisual(rows,cols,glyph,hl)+'<div class="rc-more">− 1 column of '+rows+'</div>';
    }else if(mode===12){
      hl={t:'both',i:0};
      prompt=`Which has more: one row or one column of ${name}?`;
      sub='Rows go across; columns go down. Count both.';
      answer=cols>rows?'one row':(rows>cols?'one column':'they are the same');
      explain=cols>rows
        ? `One row has ${cols}, one column has ${rows}. One row has more.`
        : (rows>cols
          ? `One column has ${rows}, one row has ${cols}. One column has more.`
          : `One row and one column both have ${rows}. They are the same.`);
      options=uniqStr(['one row','one column','they are the same']);
    }else{
      const total2=rows2*cols2;
      prompt=`There are ${rows} rows of ${cols} ${name} and ${rows2} rows of ${cols2} ${name}. How many in all?`;
      sub='Add the two groups together.';
      answer=total+total2;
      explain=`${repeated(cols,rows)} = ${total} and ${repeated(cols2,rows2)} = ${total2}. ${total} + ${total2} = ${answer}.`;
      options=rcOpts(answer,[total,total2,answer+rows,answer+cols]);
      visual=gridVisual(rows,cols,glyph)+'<div class="rc-plus">+</div>'+gridVisual(rows2,cols2,glyph);
    }
    options=uniqStr(options);
    if(options.indexOf(String(answer))<0 || options.length<3) continue;
    if(!visual) visual=gridVisual(rows,cols,glyph,hl);
    out.push({type:'choice',prompt,sub,visual,
      speak:{text:prompt+' '+sub,lang:'en-US'},
      options:shuffle(options),answer:String(answer),
      explain,answerSpeak:mathTipSpeak(explain),tag:'row-column',structKey});
  }
  return out;
}

/* =========================================================
   综合训练（Mixed Review）：一套里把数学模块所有题型都过一遍
   ---------------------------------------------------------
   数学模块共有 20 类出题器（m-facts 是只读挂图，不算题型）：
     经典 5 类 —— count / bonds10 / sub10 / word / mixed
                 （v85 删 add10；v86 删 bonds20 / add20 / sub20：
                  与 10 以内题型重复或超出当前学习范围）
     CPA/新题 8 类 —— cpa-add / cpa-sub / doubles / word-plus /
                     logic / space / focus / match
     v74 新增 3 类 —— pattern / compare / ordinal
     v79 新增 2 类 —— money / time
     v91 新增 2 类 —— count-groups / row-column（空间课也混入行列题）
   每一类都直接复用原课程的 make()，不再重写一份出题逻辑 ——
   以后任何一门课调整题目，综合训练自动跟着更新。
   一套只有 10 道题，装不下 20 类，所以「打乱题型顺序 → 每类先出 1 道」，
   保证一套里尽量多不同题型，连做几套必然覆盖全部 18 类。
   ========================================================= */
function comboFamilies(){
  const legacyMaker=(id)=>{
    if(typeof MATH==='undefined' || !Array.isArray(MATH)) return null;
    const les=MATH.find(l=>l.id===id);
    return les && typeof les.make==='function' ? les.make : null;
  };
  return [
    {id:'count',     make:legacyMaker('m-count')},
    {id:'word',      make:legacyMaker('m-word')},
    {id:'cpa-add',   make:genCpaAdd},
    {id:'cpa-sub',   make:genCpaSub},
    {id:'doubles',   make:genDoubles},
    {id:'word-plus', make:genWordPlus},
    {id:'logic',     make:genLogic},
    {id:'space',     make:genSpace},
    {id:'focus',     make:genFocus},
    {id:'match',     make:genMatch},
    {id:'pattern',   make:genPattern},
    {id:'compare',   make:genCompare},
    {id:'ordinal',   make:genOrdinal},
    {id:'money',     make:genMoney},
    {id:'time',      make:genTime},
    {id:'count-groups',make:genCountGroups},
    {id:'row-column',make:genRowColumn},
  ].filter(f=>typeof f.make==='function');
}
function genCombo(n, opts){
  n=Math.max(1, Number(n)||10);
  const fams=shuffle(comboFamilies());
  const out=[];
  /* v79 · 内容指纹去重：不同题型偶尔会生成「本质相同」的题
     （例：pattern 的 ⭐⭐🌙⭐⭐❓ 与 logic 扩展出的同串题）。
     同一套里绝不能出现两道一样的，所以在生成器层就拦住，
     指纹口径与 tools/combo_check.js 一致（type/prompt/sub/answer/visual）。 */
  const fp=(q)=>[q.type||'',String(q.prompt||''),String(q.sub||''),
    String(q.answer||''),String(q.visual||'')].join('~');
  const seen=new Set();
  /* 最早一轮就每类各出一道（题型尽量分散），某类万一摇空了再下一轮换一批。 */
  for(let pass=0; pass<8 && out.length<n; pass++){
    for(const f of fams){
      if(out.length>=n) break;
      let batch=[];
      try{ batch=f.make(3)||[]; }catch(e){ batch=[]; }
      if(!batch.length) continue;
      /* 从这一批里挑一道「本套还没出现过」的；全撞车就换下一轮再摇。 */
      const fresh=shuffle(batch).filter(q=>q && !seen.has(fp(q)));
      if(!fresh.length) continue;
      const q=fresh[0];
      seen.add(fp(q));
      /* src 只用于测试/统计「这道题来自哪个题型」，不参与渲染与去重指纹。 */
      q.src=f.id;
      out.push(q);
    }
  }
  return out;
}

/* ---------------- v94 · 合并生成器 ----------------
   把多个旧 gen 函数并进一门课：轮流从每个生成器取一道「指纹没出现过」的题，
   保证题型混合、不扎堆、扩容时随 spread 放大。用于阶段1/6/8 的课程合并。 */
function genMerged(n,opts,gens){
  n=Math.max(1,Number(n)||10);
  const spread=Math.max(0,Number(opts&&opts.spread)||0);
  const out=[],seen=new Set();
  let guard=0;
  while(out.length<n && guard++<n*90){
    const g=gens[guard%gens.length];
    let batch=[];
    try{ batch=g(Math.max(2,Math.ceil(n/gens.length)+spread),opts)||[]; }catch(e){ batch=[]; }
    if(!batch.length) continue;
    for(const q of batch){
      if(out.length>=n) break;
      if(!q) continue;
      const k=[q.type||'',String(q.prompt||''),String(q.sub||''),String(q.answer||''),
        (q.items||[]).map(it=>it.key||it.label||it.txt||'').join(',')].join('~');
      if(seen.has(k)) continue;
      seen.add(k); out.push(q);
    }
  }
  return out;
}

/* ---------------- 课程注册：追加到 MATH 数组末尾（由 data.js 合并） ---------------- */
const MATH_V2 = [
  /* v94 · Fact Family 事实族题库：取代 m-bonds10 / m-sub10。
     v146 · 按「10 以内加法 / 10 以内减法」拆成 4 门，沿用原有形式：
     图解档=蓝框计数图两式同屏，速算档=纯数字两式同屏 + 缺数题；
     家族 1–9，图解档含 0 组，速算档只出 5–10 家族、不含 0 组。
     保留 m-family-easy / m-family-hard 原 ID（对应加法），老进度不丢。 */
  { id:'m-family-easy', level:1, title:'Add within 10 · with Pictures', emoji:'🧩',
    desc:'Addition facts, two at a time — count on with blue-box pictures', noPool:true, allowRepeat:true,
    make(slots,opts){ return (typeof FactFamily!=='undefined' && FactFamily.genFamily)
      ? FactFamily.genFamily(Math.max(10,slots||10),Object.assign({},opts,{level:1,op:'add'})) : []; } },
  { id:'m-family-sub-easy', level:1, title:'Subtract within 10 · with Pictures', emoji:'🧩',
    desc:'Subtraction facts, two at a time — count back with blue-box pictures', noPool:true, allowRepeat:true,
    make(slots,opts){ return (typeof FactFamily!=='undefined' && FactFamily.genFamily)
      ? FactFamily.genFamily(Math.max(10,slots||10),Object.assign({},opts,{level:1,op:'sub'})) : []; } },
  { id:'m-family-hard', level:3, title:'Add within 10 · Speed', emoji:'⚡',
    desc:'Addition facts, two at a time — pure number speed drill', noPool:true, allowRepeat:true,
    make(slots,opts){ return (typeof FactFamily!=='undefined' && FactFamily.genFamily)
      ? FactFamily.genFamily(Math.max(10,slots||10),Object.assign({},opts,{level:4,op:'add'})) : []; } },
  { id:'m-family-sub-hard', level:3, title:'Subtract within 10 · Speed', emoji:'⚡',
    desc:'Subtraction facts, two at a time — pure number speed drill', noPool:true, allowRepeat:true,
    make(slots,opts){ return (typeof FactFamily!=='undefined' && FactFamily.genFamily)
      ? FactFamily.genFamily(Math.max(10,slots||10),Object.assign({},opts,{level:4,op:'sub'})) : []; } },
  { id:'m-cpa-add', level:1, title:'CPA · Add with Make-10', emoji:'🧮',
    desc:'See it · model it · solve it (Singapore CPA)', noPool:true,
    make(slots,opts){ return genCpaAdd(Math.max(12,slots||10),opts); } },
  { id:'m-cpa-sub', level:2, title:'CPA · Subtract', emoji:'🧮',
    desc:'Two ten-frames · back through 10', noPool:true,
    make(slots,opts){ return genCpaSub(Math.max(12,slots||10),opts); } },
  { id:'m-doubles', level:2, title:'Doubles & Near Doubles', emoji:'⚡',
    desc:'Fast mental tricks: 6+6, 6+7', noPool:true,
    make(slots,opts){ return genDoubles(Math.max(12,slots||10),opts); } },
  /* v94 · 阶段6 混合题组：原 Ordinal/Space/Time/Logic/Money/Pattern 六门并入一门 */
  { id:'m-think', level:2, title:'Think & Solve · Mixed', emoji:'🧩',
    desc:'Ordering · space · time · logic · money · patterns — mixed together', noPool:true,
    make(slots,opts){ return genMerged(Math.max(18,slots||14),opts,[genOrdinal,genSpace,genTime,genLogic,genMoney,genPattern]); } },
  /* v94 · 阶段1 专注力：原 Look Carefully / Match the Pairs / Compare Numbers 三门并入一门 */
  { id:'m-focus', level:1, title:'Look Carefully', emoji:'🔍',
    desc:'Find the different one · match pairs · compare numbers · count position', noPool:true,
    make(slots,opts){ return genMerged(Math.max(18,slots||14),opts,[genFocus,genMatch,genCompare]); } },

  /* v91 新增：分组数数（2/5/10）与行列阵列 —— 参考学而思一年级 */
  { id:'m-count-groups', level:1, title:'Count in Groups · 2s, 5s, 10s', emoji:'🔢',
    desc:'Skip-count by 2s to 10s — groups, jumps and leftovers', noPool:true,
    make(slots,opts){ return genCountGroups(Math.max(14,slots||10),opts); } },
  { id:'m-row-column', level:2, title:'Rows & Columns · Grid', emoji:'🔲',
    desc:'Rows, columns, repeated addition and the total in an array', noPool:true,
    make(slots,opts){ return genRowColumn(Math.max(14,slots||10),opts); } },

  /* 综合训练：数学模块全部题型混着练（每套打乱出题顺序，尽量覆盖不同类型） */
  { id:'m-combo', level:3, title:'Mixed Review · All Skills', emoji:'🏆',
    desc:'One set, every math skill: count · groups of 2 to 10 · bonds · add · subtract · stories · CPA · doubles · logic · space · rows and columns · focus · match · money · time',
    noPool:true,
    make(slots){ return genCombo(Math.max(10,slots||10)); } },
];

if(typeof module!=='undefined' && module.exports){
  module.exports={ tenFrame, barModel, petRow, ord, make10Solution, subtractSolution,
    make10Parts, break10Parts, make10Fill, break10Fill,
    genCpaAdd, genCpaSub, genDoubles, genWordPlus, genLogic, genSpace, genFocus, genMatch,
    genPattern, genCompare, genOrdinal, genMoney, genTime, moneyVisual, timeVisual,
    groupVisual, gridVisual, genCountGroups, genRowColumn,
    genMerged, comboFamilies, genCombo, MATH_V2 };
}
