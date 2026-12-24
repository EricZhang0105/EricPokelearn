/* =========================================================
   PokeLearn · 自动出题工厂（v90）
   ---------------------------------------------------------
   目标：任何课程题库不够时，现场造出「从没出现过」的新题，
   绝不重做旧题、绝不拿别的课题来凑。

   原则：
   1) 题目内容由 seed + 参数化数据（数字 / 词 / 拼音 / 宠物 / 句型）决定；
      seed 每次不同，所以 contentKey 必然不同。
   2) 复用现有已录制音频：中文用 zhClip / zhToneClip / ParentBlendBank，
      英文不需要新录音（题库本身就是 TTS + 预录音）。
   3) 每题都带 forgeSeed，回归测试可验证「新题而非旧题」。
   4) 加载顺序：data.js / math-v2.js / english-v2.js / question-bank.js
      之后，question-engine.js 之前。
   ========================================================= */
(function(global){
'use strict';

let _seq=0;
function ri(a,b){ return Math.floor(Math.random()*(b-a+1))+a; }
function pick(a){ return a.length?a[ri(0,a.length-1)]:null; }
function shuffle(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){const j=ri(0,i);[a[i],a[j]]=[a[j],a[i]];} return a; }
function uniq(a){ return Array.from(new Set(a.map(String))); }
/* 3 个选项，答案必在内且互不重复；list 不足时用数字/字母补齐 */
function opts(answer,list){
  const pool=uniq(list).filter(x=>x!==String(answer));
  const out=shuffle(pool).slice(0,2);
  let i=1;
  while(out.length<2){ const x=String(answer)+'_'+i++; if(x!==String(answer)) out.push(x); }
  return shuffle([String(answer)].concat(out));
}
/* v93 · seed 不再写进孩子看到的题干：以前 "· Set 123" 既丑又像 bug，
   新题的区分靠真正的数字/词/问法变化，seed 只作为非枚举调试标记。 */
function mark(){ return ''; }
function q(prompt,sub,options,answer,explain,extra){
  return Object.assign({type:'choice',prompt,sub,options:opts(answer,options),
    answer:String(answer),explain},extra||{});
}

/* ---------------- 数学 ---------------- */
const PETS=()=>typeof MATH_PETS!=='undefined'?MATH_PETS:[
  {name:'Pikachu'},{name:'Eevee'},{name:'Pichu'},{name:'Meowth'}];
const ORD=['first','second','third','fourth','fifth','sixth'];
const NAMES=['Emma','Liam','Noah','Ava','Mia','Leo','Zoe','Sam'];
const ITEMS=['apple','ball','sticker','pencil','marble','cookie'];

/* v93 · 凑十/破十只有 36 个事实，配 12 种问法 → 432 道可区分的新题 */
const FORGE_ADD_FORMS=[
  (x,y)=>['Add with Make-10',`Break ${y} to make 10 with ${x}.`],
  (x,y)=>['Make ten first',`${x} + ${y} = 10 + ?. Fill the ten-frame.`],
  (x,y)=>['Ten-frame addition',`Fill the ten-frame with ${x}, then add ${y}.`],
  (x,y)=>['Add by making ten',`Which sum is shown? ${x} plus ${y}.`],
  (x,y)=>['Find the total',`${x} dots and ${y} dots. How many dots in all?`],
  (x,y)=>['Addition fact',`Complete the fact: ${x} + ${y} = ?`],
  (x,y)=>['Count on to add',`Start at ${x} and count on ${y} more.`],
  (x,y)=>['Make ten, then add',`First make 10 from ${x}, then add the rest of ${y}.`],
  (x,y)=>['Add the two groups',`${x} in the first group and ${y} in the second. Total?`],
  (x,y)=>['Ten and more',`${x} + ${y} makes one ten and some more. How many?`],
  (x,y)=>['Solve the sum',`Look at the bar model: ${x} and ${y}.`],
  (x,y)=>['Quick addition',`${x} plus ${y} — make ten in your head.`]
];
const FORGE_SUB_FORMS=[
  (x,t)=>['Subtract · back through 10',`Break 10, take ${t}, then add ${x-10}.`],
  (x,t)=>['Subtract through ten',`${x} − ${t} = ? Use the ten-frame first.`],
  (x,t)=>['Take away from ten',`Take ${t} from 10, then add the ${x-10} ones.`],
  (x,t)=>['Break ten to subtract',`Which difference is shown? ${x} minus ${t}.`],
  (x,t)=>['Find the difference',`${x} take away ${t}. What is left?`],
  (x,t)=>['Subtraction fact',`Complete the fact: ${x} − ${t} = ?`],
  (x,t)=>['Count back to subtract',`Start at ${x} and count back ${t}.`],
  (x,t)=>['Use the ten-frame',`Cross out ${t} from the ten-frames. How many remain?`],
  (x,t)=>['Take from a ten',`Break ${x} into 10 and ${x-10}, then subtract ${t}.`],
  (x,t)=>['How many left?',`There are ${x}. You take ${t} away.`],
  (x,t)=>['Subtract the ones',`Look at the bar model: ${x} and ${t}.`],
  (x,t)=>['Quick subtraction',`${x} minus ${t} — go back through ten.`]
];

function mathQuestion(id,seed,spread){
  const k=Math.max(0,Number(spread)||0);
  const lim=20+k*10;
  const a=ri(1,lim), b=ri(1,lim), sum=a+b, pet=pick(PETS()).name;
  const m=ri(2,9), n=ri(2,9), diff=Math.max(m,n)+ri(1,6+k*3), smaller=diff-ri(1,9);
  const family=({
    'm-cpa-add':'add','m-facts':'add',
    'm-word':'word','m-count':'count',
    'm-cpa-sub':'sub','m-doubles':'double',
    /* v94 · 旧独立课已并入阶段课：compare/match → focus，ordinal/space/time/
       logic/money/pattern → think，word-plus → word。 */
    'm-focus':'focus','m-think':'logic',
    'm-combo':null,
    'm-count-groups':'countgroups','m-row-column':'rowcolumn'
  })[id];
  /* v94 / v146 · 事实族课：题库耗尽时由 FactFamily 现场造，不走统一数字题 */
  if(/^m-family-(easy|sub-easy|hard|sub-hard)$/.test(id)){
    if(typeof FactFamily!=='undefined'&&FactFamily.genFamily)
      return shuffle(FactFamily.genFamily(1,{spread:k,
        level:/hard/.test(id)?4:1,
        op:/sub/.test(id)?'sub':'add'}))[0];
  }
  const f=family||pick(['add','sub','bond','double','compare','ordinal','word']);
  switch(f){
    case 'add':
      { if(id==='m-cpa-add'){
          const x=ri(2,9), need=10-x, y=need+ri(1,Math.max(1,9-need)), ans=x+y;
          const extra={visual:`<div class="cpa-wrap"><div class="cpa-label">① See it · ten-frame</div>`
              +(typeof tenFrame==='function'?tenFrame(x,{b:y}):'')
              +`<div class="cpa-label">② Model it · number bonds</div>`
              +(typeof barModel==='function'?barModel([x,y]):'')
              +`<div class="cpa-eq">${x} + ${y} = ?</div></div>`,
            solutionHtml:typeof make10Solution==='function'?make10Solution(x,y):'',
            fill:typeof make10Fill==='function'?make10Fill(x,y):null,tag:'cpa'};
          const fm=FORGE_ADD_FORMS[_seq%FORGE_ADD_FORMS.length](x,y);
          return q(fm[0],fm[1],
            [ans,ans+1,ans-1,ans+2],ans,`${x} + ${y} = ${ans}.`,extra);
        }
        return q(`What is ${a} + ${b}?`,`${pet} is counting. Add the two groups.`,
          [sum,sum+1,sum-1,sum+2],sum,`${a} + ${b} = ${sum}.`); }
    case 'sub':
      { if(id==='m-cpa-sub'){
          const x=ri(11,18), back=x-10, take=ri(Math.min(9,back)+1,9), ans=x-take;
          const extra={visual:`<div class="cpa-wrap"><div class="cpa-label">① See it · two ten-frames</div>`
              +(typeof tenFrame==='function'?tenFrame(10)+tenFrame(x-10,{remove:Math.max(0,take-back)}):'')
              +`<div class="cpa-label">② Model it · whole and parts</div>`
              +(typeof barModel==='function'?barModel([ans,take]):'')
              +`<div class="cpa-eq">${x} − ${take} = ?</div></div>`,
            solutionHtml:typeof subtractSolution==='function'?subtractSolution(x,take):'',
            fill:typeof break10Fill==='function'?break10Fill(x,take):null,tag:'cpa'};
          const fm=FORGE_SUB_FORMS[_seq%FORGE_SUB_FORMS.length](x,take);
          return q(fm[0],fm[1],
            [ans,ans+1,Math.max(0,ans-1),ans+2],ans,`${x} - ${take} = ${ans}.`,extra);
        }
        const x0=ri(1,lim), y0=ri(1,lim), total=x0+y0;
        return q(`What is ${total} - ${x0}?`,`Start with ${total} and take away ${x0}.`,
          [y0,y0+1,Math.max(0,y0-1),y0+2],y0,`${total} - ${x0} = ${y0}.`); }
    case 'bond':
      { const t=ri(4,20+k*10), left=ri(1,t-1);
        return q(`${t} = ${left} + ?`,`Number bond with ${pet}. Find the missing part.`,
          [t-left,t-left+1,t-left-1,t-left+2],t-left,`${left} + ${t-left} = ${t}.`); }
    case 'word':
      { const name=pick(NAMES), item=pick(ITEMS), x=ri(2,12+k*5), y=ri(2,12+k*5);
        return q(`${name} has ${x} ${item}s and gets ${y} more. How many ${item}s now?`,
          'Read the story, then add the two numbers.',
          [x+y,x+y-1,x+y+1,x+y+2],x+y,`${x} + ${y} = ${x+y}.`); }
    case 'count':
      { const n=ri(3,20+k*10);
        return q(`How many ${itemName()} are there?`,`${pet} sees ${n} of them.`,
          [n,n+1,n-1,n+2],n,`There are ${n}.`); }
    case 'countgroups':
      { if(typeof genCountGroups==='function') return shuffle(genCountGroups(1,{spread:k}))[0];
        const step=pick([2,5,10]), g=ri(2,6+k), total=step*g;
        return q(`Count by ${step}s. How many in all?`,`${g} full groups.`,
          [total,total+step,total-step,total+1],total,`${g} groups of ${step} = ${total}.`); }
    case 'rowcolumn':
      { if(typeof genRowColumn==='function') return shuffle(genRowColumn(1,{spread:k}))[0];
        const r=ri(2,5), c=ri(2,6), total=r*c;
        return q(`There are ${r} rows with ${c} in each row. How many in all?`,
          'Add the rows.',[total,total+r,total-c,r+c],total,
          `${Array.from({length:r},()=>c).join(' + ')} = ${total}.`); }
    case 'double':
      { const x=ri(2,12+k*8), d=ri(0,2), a=x, b=x+d, ans=a+b;
        const FORMS=[
          [`Double ${x}. What is ${x} + ${x}?`,'Doubles mean two equal groups.'],
          [`What is ${a} plus ${b}?`,'A near double: add one more group.'],
          [`Near doubles: ${a} + ${b}`,'Start from the double, then add the extra.'],
          [`Add two close numbers: ${a} and ${b}`,'Use a double to make it quick.']
        ];
        const f=FORMS[_seq%FORMS.length];
        return q(f[0],f[1],[ans,ans+1,Math.max(0,ans-1),ans+2],ans,
          `${a} + ${b} = ${ans}.`); }
    case 'compare':
      { const x=ri(1,30+k*20); let y=ri(1,30+k*20); if(x===y) y++;
        return q(`Which number is greater? ${x} or ${y}?`,'Compare the tens first.',
          [Math.max(x,y),Math.min(x,y),x+y,Math.abs(x-y)],Math.max(x,y),
          `${Math.max(x,y)} is greater than ${Math.min(x,y)}.`); }
    case 'ordinal':
      { const list=shuffle(PETS()).slice(0,5).map(p=>p.name), pos=ri(0,list.length-1);
        return q(`Who is ${ORD[pos]} in the line?`,list.join(' → '),list,list[pos],
          `${list[pos]} is ${ORD[pos]}.`); }
    case 'money':
      { const price=ri(2,15+k*10), paid=price+ri(1,15);
        return q(`A toy costs $${price}. You pay $${paid}. How much change?`,
          'Subtract the price from the money you pay.',
          [paid-price,paid-price+1,Math.max(0,paid-price-1),paid+price],paid-price,
          `$${paid} - $${price} = $${paid-price}.`); }
    case 'time':
      { const h=ri(1,12), add=ri(1,5+k*2), end=((h+add-1)%12)+1;
        return q(`It is ${h} o'clock. What time will it be in ${add} hours?`,
          `${pet} is waiting. Count the hours forward.`,
          [`${end} o'clock`,`${(end%12)+1} o'clock`,`${h} o'clock`,`${add} o'clock`],
          `${end} o'clock`,`${h} + ${add} hours = ${end} o'clock.`); }
    case 'pattern':
      { const start=ri(1,10+k*5), step=ri(1,6+k*3);
        return q(`What comes next? ${start}, ${start+step}, ${start+2*step}, ?`,
          'Find the step, then add it once more.',
          [start+3*step,start+2*step,start+4*step,start+step],start+3*step,
          `The step is ${step}, so the next number is ${start+3*step}.`); }
    case 'logic': case 'space': case 'focus': case 'match':
    default:
      { const list=shuffle(PETS()).slice(0,4).map(p=>p.name), pos=ri(0,list.length-1);
        const word=pick(['left','right','middle','front','back']);
        return q(`Which pet is ${word} in this group?`,list.join(' · '),list,list[pos],
          `${list[pos]} is ${word} in this group.`); }
  }
}
function itemName(){ return pick(['apples','stars','cars','flowers','balls','books']); }

/* ---------------- 英文 ---------------- */
const EN_SENT=[
  ['I can ___ a bike.','ride',['ride','read','red','run']],
  ['We ___ to school every day.','go',['go','going','goes','went']],
  ['She ___ a book now.','reads',['reads','read','reading','reader']],
  ['The cat is ___ the table.','under',['under','over','inside','between']],
  ['I like ___ apples.','red',['red','ride','read','run']],
  ['He is my ___.','friend',['friend','friendly','friendship','friends']],
  ['There are ___ cats.','three',['three','tree','free','threee']],
  ['Please ___ the door.','open',['open','opens','opened','opening']]
];
/* v93 · 复用主题库的完整词表，工厂题不再只有 8~12 个词来回换 */
const EN_PAIRS=(typeof EG_OPPOSITES!=='undefined'&&EG_OPPOSITES.length)?EG_OPPOSITES:[
  ['big','small'],['hot','cold'],['up','down'],['fast','slow']];
const EN_RHYME=(typeof EG_RHYMES!=='undefined'&&EG_RHYMES.length)?EG_RHYMES:[
  ['cat','hat'],['dog','log'],['sun','fun'],['bee','tree']];
const EN_PREP=(typeof EG_PREP!=='undefined'&&EG_PREP.length)
  ?EG_PREP.map(x=>({word:x.word,clue:x.clue,emoji:x.emoji,ask:x.ask}))
  :[{word:'in',clue:'The cat is ___ the box.',emoji:'🐱📦',ask:'Where is the cat?'}];
const FORGE_OPP_FORMS=[
  (w)=>['What is the opposite?','"'+w+'" — choose the opposite word.'],
  (w)=>['Choose the opposite','Which word means the opposite of "'+w+'"?'],
  (w)=>['Opposite match','"'+w+'" is not the same as ...'],
  (w)=>['Find the opposite word','Tap the word that means the opposite of "'+w+'".'],
  (w)=>['Opposites','"'+w+'" → pick its opposite.']
];
const FORGE_RHYME_FORMS=[
  (w)=>['Which word rhymes with it?','"'+w+'"'],
  (w)=>['Find the rhyming word','Which word sounds like "'+w+'"?'],
  (w)=>['Word that sounds the same at the end','"'+w+'" → choose a rhyming word.'],
  (w)=>['Rhyme time','Tap the word that rhymes with "'+w+'".'],
  (w)=>['Pick a rhyming word','"'+w+'" — which word ends the same?'],
  (w)=>['Listen for the ending','Which word rhymes: "'+w+'"?']
];
/* v93 · 问法刻意不同于主题库，避免「换个问法其实同一道」的重叠 */
const FORGE_PREP_FORMS=[
  (p)=>['Choose the missing place word',p.emoji+'  '+p.clue],
  (p)=>['What word completes this sentence?',p.emoji+'  '+p.clue],
  (p)=>['Tap the word that tells where',p.emoji+'  '+p.clue],
  (p)=>['Fill in the blank with a place word',p.emoji+'  '+p.clue],
  (p)=>['Which word describes the position?',p.clue+'  '+p.emoji],
  (p)=>['Finish the sentence',p.emoji+'  '+p.clue.replace('___','[blank]')],
  (p)=>['Where is it? Choose one word',p.ask+'  '+p.clue],
  (p)=>['One word is missing. Tap it.',p.emoji+'  '+p.clue]
];
const EN_CAT={animal:['cat','dog','bird','fish','lion','bear'],
  food:['cake','bread','milk','rice','apple','fish'],
  colour:['red','blue','green','yellow','black','white'],
  school:['book','pen','desk','chair','bag','ruler']};

function englishQuestion(id,seed,spread){
  const k=Math.max(0,Number(spread)||0);
  const s=pick(EN_SENT), pet=pick(PETS()).name;
  const families={
    'e-sight':()=>q(`Choose the word: "${s[0]}"`,'Sight words are read by heart.',s[2],s[1],`The missing word is "${s[1]}".`),
    'e-spell':()=>{
      const w=pick(['school','friend','together','because','little','family','animal','yellow']);
      const wrong=shuffle([w.slice(1),w+'s',w.replace(/e/i,'a'),w.slice(0,-1)+'x']).slice(0,2);
      return q(`Which spelling is correct?`,`${pet} is learning to spell.`,[w].concat(wrong),w,`"${w}" is the correct spelling.`);
    },
    'e-read':()=>q('Choose the best title for the story.',`${pet} read a new story today.`,
      [pick(['A Happy Day','My Pet','The Big Game','A Rainy Morning'])],'A Happy Day','The story is about a happy day.'),
    'e-build':()=>{
      const a=pick(['I','We','She','He']), v=pick(['like','play','read','see']), o=pick(['a ball','a book','the sun','a cat']);
      const correct=`${a} ${v} ${o}.`;
      return q('Choose the correct sentence.',`${pet} is building a sentence.`,
        [correct,`${a} ${v}s ${o}.`,`${v} ${a} ${o}.`,`${a} ${o} ${v}.`],correct,`Correct sentence: ${correct}`);
    },
    'e-grammar':()=>{
      const subj=pick(['She','He','They','I']);
      const verb=subj==='They'||subj==='I'?'go':'goes';
      return q(`Choose the right word: ${subj} ___ to school.`,'Subject and verb must match.',
        [verb,verb+'s',verb+'ing',pick(['go','goes','going','went'])],verb,`${subj} ${verb} to school.`);
    },
    'e-phonics':()=>{
      const P=(typeof PHONIC!=='undefined')?PHONIC:null; const keys=P?P.keys:[]; const key=pick(keys.length?keys:['a-short']);
      const info=P?P.sounds[key]:{name:'short a',word:'cat'};
      const words=P?P.words[key]:[['cat',1]];
      const ans=pick(words)[0];
      return q(`Which word has the ${info.name} sound?`,'Listen to the vowel sound.',
        [ans,'dog','sun','book'],ans,`${ans} has the ${info.name} sound.`);
    },
    'e-vocab':()=>{
      const cat=pick(Object.keys(EN_CAT)), list=EN_CAT[cat], ans=pick(list);
      return q(`Which word is a ${cat}?`,'Choose the word that belongs to the group.',
        [ans].concat(shuffle(Object.keys(EN_CAT).filter(x=>x!==cat)).slice(0,2).map(x=>pick(EN_CAT[x]))),ans,
        `${ans} is a ${cat}.`);
    },
    'e-opposite':()=>{
      const p=EN_PAIRS[_seq%EN_PAIRS.length], rev=Math.floor(_seq/EN_PAIRS.length)%2===1,
        word=rev?p[1]:p[0], ans=rev?p[0]:p[1];
      const f=FORGE_OPP_FORMS[Math.floor(_seq/(EN_PAIRS.length*2))%FORGE_OPP_FORMS.length](word);
      const pool=[]; EN_PAIRS.forEach(x=>x.forEach(w=>{ if(w!==word&&w!==ans&&pool.indexOf(w)<0) pool.push(w); }));
      return q(f[0],f[1],[ans].concat(shuffle(pool).slice(0,3)),ans,
        `The opposite of "${word}" is "${ans}".`);
    },
    'e-preposition':()=>{
      const p=EN_PREP[_seq%EN_PREP.length],
        f=FORGE_PREP_FORMS[Math.floor(_seq/EN_PREP.length)%FORGE_PREP_FORMS.length](p);
      const pool=Array.from(new Set(EN_PREP.map(x=>x.word)));
      return q(f[0],f[1],
        [p.word].concat(shuffle(pool.filter(w=>w!==p.word)).slice(0,3)),p.word,
        `Use "${p.word}" here: ${p.clue.replace('___',p.word)}`);
    },
    'e-rhyme':()=>{
      const p=EN_RHYME[_seq%EN_RHYME.length], rev=Math.floor(_seq/EN_RHYME.length)%2===1,
        word=rev?p[1]:p[0], ans=rev?p[0]:p[1];
      if(word===ans) return null;
      const f=FORGE_RHYME_FORMS[Math.floor(_seq/(EN_RHYME.length*2))%FORGE_RHYME_FORMS.length](word);
      const pool=[]; EN_RHYME.forEach(x=>x.forEach(w=>{ if(w!==word&&w!==ans&&pool.indexOf(w)<0) pool.push(w); }));
      return q(f[0],f[1],[ans].concat(shuffle(pool).slice(0,3)),ans,
        `"${word}" rhymes with "${ans}".`);
    },
    'e-order':()=>{
      const list=shuffle(PETS()).slice(0,4).map(p=>p.name), pos=ri(0,3);
      return q(`Who is ${ORD[pos]} in the story?`,list.join(' → '),list,list[pos],`${list[pos]} is ${ORD[pos]}.`);
    },
    'e-combo':null
  };
  const f=families[id]||pick(['e-sight','e-spell','e-build','e-grammar','e-vocab','e-opposite','e-order']);
  return typeof f==='function'?f():englishQuestion(pick(['e-sight','e-build','e-vocab','e-opposite','e-order']),seed,spread);
}

/* ---------------- 中文 ---------------- */
function zhClip(kind,key){ return 'audio/zh/'+kind+'_'+key+'.m4a?a=8'; }
function zhToneClip(base,t){ return 'audio/zh/tone_'+base+'_'+t+'.m4a?a=9'; }
function zhToneMark(s,t){ return String(s||''); }   // 兜底使用无调号，避免引入不存在的音频
function data(){ return {
  ble:typeof ZH_BLENDS!=='undefined'?ZH_BLENDS:[],
  ini:typeof ZH_INITIALS!=='undefined'?ZH_INITIALS:[],
  fin:typeof ZH_FINALS!=='undefined'?ZH_FINALS:[],
  who:typeof ZH_WHOLES!=='undefined'?ZH_WHOLES:[],
  chars:typeof CHARS!=='undefined'?CHARS:[],
  tones:typeof ZH_TONES!=='undefined'?ZH_TONES:[],
  opp:typeof ZH_OPP!=='undefined'?ZH_OPP:[],
  syn:typeof ZH_SYN!=='undefined'?ZH_SYN:[],
  mea:typeof ZH_MEASURE!=='undefined'?ZH_MEASURE:[],
  hom:typeof ZH_HOMO!=='undefined'?ZH_HOMO:[],
  idiom:typeof ZH_IDIOM!=='undefined'?ZH_IDIOM:[]
}; }

function chineseQuestion(id,seed,spread){
  const k=Math.max(0,Number(spread)||0);
  const D=data();
  const ble=D.ble, ini=D.ini, fin=D.fin, who=D.who, chars=D.chars, tones=D.tones;
  const it=pick(ble)||{ini:'b',fin:'a',syl:'ba',tone:1,hz:'八',word:'八个'};
  const zpick=(list)=>pick(list)||{p:'a',hz:'啊',word:'啊'};
  const speaksyl={text:it.hz,lang:'zh-CN',clip:zhClip('syl',it.syl),autoplay:true};
  const pbf=(typeof ParentBlendBank!=='undefined')?ParentBlendBank:null;
  const parent=!!(pbf && pbf.ready && pbf.count()>0);
  const family=({
    'c-tone':'tone','c-initial':'initial','c-final':'final','c-whole':'whole',
    'c-blend':'blend','c-char':'char','c-word':'word'
  })[id]||pick(['initial','final','blend','char','tone']);

  if(family==='word'){
    const opp=D.opp, syn=D.syn, mea=D.mea, hom=D.hom, idiom=D.idiom;
    const family2=pick(['opp','syn','mea','hom','idiom']);
    if(family2==='opp'&&opp.length){ const p=pick(opp);
      return q(`选出与「${p[0]}」意思相反的词`,'看清楚题面再选',uniq([p[1]].concat(opp.filter(x=>x!==p).slice(0,2).map(x=>pick(x)))),p[1],`「${p[0]}」的反义词是「${p[1]}」。`); }
    if(family2==='syn'&&syn.length){ const p=pick(syn);
      return q(`哪个词和「${p[0]}」意思最接近？`,'选出意思最相近的词',uniq([p[1]].concat(syn.filter(x=>x!==p).slice(0,2).map(x=>pick(x)))),p[1],`「${p[0]}」和「${p[1]}」意思最接近。`); }
    if(family2==='mea'&&mea.length){ const m=pick(mea);
      return q(`一（　）${m.n}，选出合适的量词`,'中文量词要搭配 nouns',uniq([m.a].concat(m.o)),m.a,`一${m.a}${m.n}。`); }
    if(family2==='hom'&&hom.length){ const h=pick(hom);
      return q(`选出正确的字：${h.s}`,'看句子选字',uniq([h.a].concat(h.o)),h.a,`填「${h.a}」。`); }
    if(idiom.length){ const d=pick(idiom);
      return q(`补全成语：${d.s}`,'选出缺失的字',uniq([d.a].concat(d.o)),d.a,`成语是「${d.s.replace('（ ）',d.a)}」。`); }
  }

  if(family==='tone'&&tones.length){
    const g=tones[_seq%tones.length], t=(Math.floor(_seq/tones.length)%4)+1,
      py=g.py[t-1], hz=g.hz[t-1], names=['第一声','第二声','第三声','第四声'];
    const FORMS=[
      [`「${hz}」读 ${py}，是第几声？`,'一声平、二声扬、三声拐、四声降'],
      [`🔊 听一听：「${hz}」的声调是？`,'点 🔊 再听一次'],
      [`选出「${hz}」的正确声调`,'看看拼音里的声调符号'],
      [`「${py}」是第几声？`,`例如「${g.word[t-1]}」`],
      [`${hz} 这个字读第几声？`,'一声平、二声扬、三声拐、四声降']
    ];
    const f=FORMS[Math.floor(_seq/(tones.length*4))%FORMS.length];
    return q(f[0],f[1],names,names[t-1],
      `「${hz}」是${names[t-1]}。`,{speak:{text:hz,lang:'zh-CN',clip:zhToneClip(g.base,t),autoplay:true}});
  }
  if(family==='initial'&&ini.length){
    const t=ini[_seq%ini.length], forms=[
      [`🔊 听一听，「${t.hz}」是哪个声母的示范音？`,t.p,ini.map(x=>x.p)],
      [`看汉字「${t.hz}」，选出开头的声母`,t.p,ini.map(x=>x.p)],
      [`🔊 听一听，选出声母「${t.p}」的示范字`,t.hz,ini.map(x=>x.hz)]
    ];
    const f=forms[Math.floor(_seq/ini.length)%forms.length];
    return q(f[0],'点 🔊 再听一次',uniq(f[2]),f[1],`声母 ${t.p} 读作「${t.hz}」。`,
      {speak:{text:t.hz,lang:'zh-CN',clip:zhClip('initial',t.p),autoplay:true}});
  }
  if(family==='final'&&fin.length){
    const t=fin[_seq%fin.length], forms=[
      [`🔊 听一听，「${t.hz}」是哪个韵母的示范音？`,t.p,fin.map(x=>x.p)],
      [`看汉字「${t.hz}」，选出对应的韵母`,t.p,fin.map(x=>x.p)],
      [`🔊 听一听，选出韵母「${t.p}」的示范字`,t.hz,fin.map(x=>x.hz)]
    ];
    const f=forms[Math.floor(_seq/fin.length)%forms.length];
    return q(f[0],'点 🔊 再听一次',uniq(f[2]),f[1],`韵母 ${t.p} 读作「${t.hz}」。`,
      {speak:{text:t.hz,lang:'zh-CN',clip:zhClip('final',t.p),autoplay:true}});
  }
  if(family==='whole'&&who.length){
    const t=who[_seq%who.length], forms=[
      [`🔊 听一听，「${t.word}」的「${t.hz}」读什么？`,t.p,who.map(x=>x.p)],
      [`整体认读音节 ${t.p}，选出对应的汉字`,t.hz,who.map(x=>x.hz)],
      [`🔊 听一听，哪个词里有 ${t.p} 这个音？`,t.word,who.map(x=>x.word)]
    ];
    const f=forms[Math.floor(_seq/who.length)%forms.length];
    return q(f[0],'整体认读音节不用拼，直接读',uniq(f[2]),f[1],`「${t.hz}」读 ${t.p}。`,
      {speak:{text:t.hz,lang:'zh-CN',clip:zhClip('whole',t.p),autoplay:true}});
  }
  if(family==='char'&&chars.length){
    const c=chars[_seq%chars.length];
    const forms=[
      [`看拼音 ${c.p}，选出对应的汉字`,c.c,chars.map(x=>x.c)],
      [`🔊 听一听，哪个字读 ${c.p}？`,c.c,chars.map(x=>x.c)],
      [`看汉字「${c.c}」，选出它的拼音`,c.p,chars.map(x=>x.p)]
    ];
    const f=forms[Math.floor(_seq/chars.length)%forms.length];
    return q(f[0],'点 🔊 可以再听一次',uniq(f[2]),f[1],`「${c.c}」读 ${c.p}。`,
      {speak:{text:c.c,lang:'zh-CN',clip:zhClip('char',chars.indexOf(c)),autoplay:true}});
  }

  /* blend / 默认：家长录音模式只能用已录音节，但问法可以全新 */
  let syl=it, clip=speaksyl.clip;
  if(parent){
    const found=ble.filter(x=>pbf.has(x.syl));   // 必须用绑定对象调用，不能把 has 当裸函数传
    syl=pick(found.length?found:[it]);
    clip=pbf.url(syl.syl)||clip;
  }
  const finT=zhToneMark(syl.fin,syl.tone), sylT=zhToneMark(syl.syl,syl.tone);
  const forms=[
    [`拼一拼：${syl.ini} + ${finT} → 选出音节`,sylT,ble.map(x=>zhToneMark(x.syl,x.tone))],
    [`🔊 听一听，「${syl.word}」的「${syl.hz}」读什么？`,sylT,ble.map(x=>zhToneMark(x.syl,x.tone))],
    [`🔊 听一听，${syl.syl} 的声母是？`,syl.ini,ini.map(x=>x.p)],
    [`🔊 听一听，${syl.syl} 的韵母是？`,syl.fin,fin.map(x=>x.p)],
    [`听音节 ${sylT}，选出开头的声母`,syl.ini,ini.map(x=>x.p)],
    [`看音节 ${syl.syl}，选出后面的韵母`,syl.fin,fin.map(x=>x.p)],
    [`🔊 听一听，「${syl.word}」的「${syl.hz}」由哪两个音拼成？`,`${syl.ini} + ${finT}`,ble.map(x=>x.ini+' + '+zhToneMark(x.fin,x.tone))]
  ];
  const f=pick(forms);
  return q(f[0],parent?'🔊 听真人老师拼读':'点 🔊 再听一次',uniq(f[2]),f[1],
    `${syl.ini} + ${finT} = ${sylT}，例如「${syl.word}」。`,
    {speak:{text:syl.hz,lang:'zh-CN',clip,autoplay:true}});
}

/* ---------------- 对外接口 ---------------- */
function make(lessonId,slots,opts){
  opts=opts||{};
  const spread=Math.max(0,Number(opts.spread)||0);
  const zh=/^c-/.test(String(lessonId||''));
  const base=Date.now()%1000000;
  const out=[];
  const total=Math.max(0,Number(slots)||0);
  while(out.length<total){
    const seed=base+'-'+(++_seq)+'-'+spread;
    let question;
    if(/^m-/.test(lessonId)) question=mathQuestion(lessonId,seed,spread);
    else if(zh) question=chineseQuestion(lessonId,seed,spread);
    else question=englishQuestion(lessonId,seed,spread);
    if(!question) continue;
    question.sub=String(question.sub||'')+mark(seed,zh);
    Object.defineProperty(question,'forgeSeed',{value:seed,enumerable:false,configurable:true});
    out.push(question);
  }
  return out;
}
global.QuestionForge={make};
})(typeof window!=='undefined'?window:globalThis);
