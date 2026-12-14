/* v87 回归测试：noPool 专项课题库耗尽不再空白 + 错题复习不跨课串题
 *   node tools/nopool_check.js
 *
 * 背景（Eric 反馈）：
 *   1) 数学「CPA · Add with Make-10」打开是空白页 —— 该课 noPool，
 *      手写题库只有 22 道，全进 qSeen 后 freshQuestions 返回 0 题。
 *   2) 从别的题库退回凑十法，会看到别的题型 —— beginSession 把上一局
 *      「所有课」的错题垫底到本套，没按 lessonId 过滤。
 * 校验：
 *   - 所有 noPool 课在 qSeen 耗尽后仍能出满 slots 题、本套内不重复
 *   - m-cpa-add 的填空结构（fill）在回退题里依旧完整（恢复原来的凑十法）
 *   - beginSession 的错题过滤只保留同一 subject/lessonId
 *   - 版本号对齐 v87
 */
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
let pass=0,fail=0;
const ok=(n,c,extra)=>{ if(c){pass++;console.log('  PASS',n);}else{fail++;console.log('  FAIL',n,extra===undefined?'':extra);} };
const F=rel=>fs.readFileSync(path.join(R,rel),'utf8');

const m={};
const localStorage={getItem:k=>(k in m?m[k]:null),setItem:(k,v)=>{m[k]=String(v);},removeItem:k=>{delete m[k];},clear:()=>{Object.keys(m).forEach(k=>delete m[k]);}};
const ctx={console,Math,JSON,Date,Set,Map,Array,Object,String,Number,setTimeout,clearTimeout,localStorage,
  document:{querySelectorAll:()=>[],querySelector:()=>null,getElementById:()=>null},navigator:{userAgent:'node'}};
ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);
const FILES=['js/pokemon.js','js/zh-phonics.js','js/phonics-sounds.js','js/math-v2.js',
  'js/data.js','js/question-bank.js','js/read-passages.js','js/storage.js',
  'js/question-forge.js','js/question-engine.js'];
FILES.forEach(f=>{ try{vm.runInContext(F(f),ctx,{filename:f});}catch(e){console.log('LOAD ERR',f,e.message);process.exit(1);} });
vm.runInContext('Store.load();',ctx);
const QE=ctx.QEngine||vm.runInContext('QEngine',ctx);
const MATH=vm.runInContext('MATH',ctx);

/* ---- 1. noPool 课清单 ---- */
const noPool=MATH.filter(l=>l.noPool && typeof l.make==='function');
ok('noPool 专项课 ≥ 10 门', noPool.length>=10, 'got '+noPool.length);

/* ---- 2. 每门 noPool 课：qSeen 全耗尽后仍出满题、本套内不重复 ---- */
function exhaust(lessonId){
  vm.runInContext('Store.data.qSeen={};Store.data.qMastered={};Store.data.qGrown={};',ctx);
  const lesson=MATH.find(l=>l.id===lessonId);
  const fresh=n=>vm.runInContext(`QEngine.freshQuestions(MATH.find(l=>l.id==='${lessonId}'),'${lessonId}',${n},{})`,ctx);
  // 反复出 15 轮并把出现的题全部记进 qSeen，榨干题库
  for(let i=0;i<15;i++){
    const r=fresh(10);
    r.items.forEach(it=>{ const k=QE.qKey(it.q); if(k) vm.runInContext(`Store.data.qSeen[${JSON.stringify(k)}]=Date.now()`,ctx); });
  }
  return fresh(10);
}
let exhaustedAll=true, dupAll=true;
for(const lesson of noPool){
  const r=exhaust(lesson.id);
  if(r.items.length<10){ exhaustedAll=false; console.log('    EMPTY',lesson.id,'=',r.items.length); }
  const keys=r.items.map(it=>QE.qKey(it.q));
  if(new Set(keys).size!==keys.length){ dupAll=false; console.log('    DUP',lesson.id); }
}
ok('全部 noPool 课题库耗尽后仍出满 10 题（不再空白）', exhaustedAll);
ok('回退题本套内不重复', dupAll);

/* ---- 3. m-cpa-add 的凑十法填空结构在回退题里仍完整 ---- */
const cpa=exhaust('m-cpa-add');
const withFill=cpa.items.filter(it=>it.q.fill && it.q.fill.html && /id="fillCard"/.test(it.q.fill.html));
ok('CPA 凑十法回退题仍带完整填空卡（恢复原来的凑十法）', withFill.length===cpa.items.length,
   'withFill='+withFill.length+' / '+cpa.items.length);
ok('凑十法题是 choice 类型（沿用判分链路）', cpa.items.every(it=>it.q.type==='choice'));
ok('凑十法题全英文题干', cpa.items.every(it=>!/[\u3400-\u9fff]/.test(String(it.q.prompt||''))));

/* ---- 4. beginSession 错题过滤：只保留同一 subject/lessonId ---- */
const appSrc=F('js/app.js');
/* v101 · beginSession 新增 mode 参数（难度档），签名放宽到可含第三参数 */
ok('beginSession 错题过滤带 lessonId', /beginSession\(subject,lessonId(?:,mode)?\)\s*\{[\s\S]{0,1600}?lastSessionMistakes\(\)\s*\.filter\([^)]*lessonId/.test(appSrc));
ok('beginSession 错题过滤带 subject', /lastSessionMistakes\(\)\s*\.filter\([^)]*subject/.test(appSrc));
/* 错题本「Practice again」刻意跨课，不能被误改 */
ok('错题本 Practice again 仍跨课复习（未被误改）', /startPractice[\s\S]{0,300}?Store\.allMistakes\(\)/.test(appSrc));

/* ---- 5. noPool 回退逻辑：v90 起只造新题，绝不重做旧题 ---- */
const qeSrc=F('js/question-engine.js');
ok('take 强制过滤已见过的题', /if\(!k \|\| isSeenQ\(q\) \|\| local\.has\(k\)/.test(qeSrc));
ok('引擎没有 allowSeen 重做旧题通道', !/,true\)/.test(qeSrc));
ok('题库不足时调用自动出题工厂', /QuestionForge\.make/.test(qeSrc) && /forgeFill\(\)/.test(qeSrc));

/* ---- 6. v88 · 题库不足时自动造新题 ---- */
/* 模拟孩子做完默认题：把 make(slots,{}) 出的题记进 qSeen，再经引擎开课，
   应靠 spread 造出全新的题（指纹不在 qSeen），而不是重做旧题。 */
function defaultBankSeen(lessonId){
  vm.runInContext('Store.data.qSeen={};Store.data.qMastered={};Store.data.qGrown={};',ctx);
  for(let r=0;r<5;r++){
    const batch=vm.runInContext(`MATH.find(l=>l.id==='${lessonId}').make(10,{})`,ctx);
    batch.forEach(q=>{ const k=QE.qKey(q); if(k) vm.runInContext(`Store.data.qSeen[${JSON.stringify(k)}]=Date.now()`,ctx); });
  }
  return vm.runInContext('Object.keys(Store.data.qSeen).length',ctx);
}
const isSeen=q=>vm.runInContext(`!!Store.data.qSeen[${JSON.stringify(QE.qKey(q))}]`,ctx);
for(const id of ['m-cpa-add','m-doubles']){
  defaultBankSeen(id);
  const r=vm.runInContext(`QEngine.freshQuestions(MATH.find(l=>l.id==='${id}'),'${id}',10,{})`,ctx);
  const brandNew=r.items.filter(it=>!isSeen(it.q)).length;
  ok(id+' 默认题做完后自动造出 10 道全新题', r.items.length===10 && brandNew===10,
     'items='+r.items.length+' new='+brandNew);
}
/* v94 · m-pattern 已并入 m-think，生成器本体仍在，直接测生成器 */
const genPattern=vm.runInContext('genPattern',ctx);
/* 扩展档容量确实大于默认档 */
function capacity(lessonId,spread){
  const u=new Set();
  for(let r=0;r<40;r++){
    const b=typeof lessonId==='function'
      ? lessonId(30,{spread})
      : vm.runInContext(`MATH.find(l=>l.id==='${lessonId}').make(30,{spread:${spread}})`,ctx);
    b.forEach(q=>u.add(QE.qKey(q)));
  }
  return u.size;
}
ok('凑十扩展档容量(36) > 默认档(22)', capacity('m-cpa-add',1)>capacity('m-cpa-add',0));
ok('倍数扩展档容量 > 默认档', capacity('m-doubles',1)>capacity('m-doubles',0));
ok('找规律扩展档容量 > 默认档（程序化造题）', capacity(genPattern,1)>capacity(genPattern,0)*5);
/* 扩展题结构合法：答案在选项内、本套不重复、凑十仍是 choice+fill */
const cpaFresh=vm.runInContext(`MATH.find(l=>l.id==='m-cpa-add').make(30,{spread:2})`,ctx);
ok('凑十扩展题全部有 fill 填空卡', cpaFresh.every(q=>q.fill&&q.fill.html&&/fillCard/.test(q.fill.html)));
ok('凑十扩展题 answer 在 options', cpaFresh.every(q=>q.options&&q.options.includes(String(q.answer))));
const patFresh=genPattern(40,{spread:2});
ok('找规律扩展题 answer 在 options', patFresh.every(q=>q.options&&q.options.includes(String(q.answer))));
ok('找规律扩展题 options 恰好 4 个且唯一', patFresh.every(q=>q.options.length===4&&new Set(q.options).size===4));
ok('找规律扩展题题干全英文', patFresh.every(q=>!/[一-龥]/.test(q.sub+q.prompt+q.explain)));
/* 引擎源码含 spread 逐级重试 */
ok('引擎 noPool 分支含 spread 逐级造题循环', /for\(let spread=1; spread<=24 && picked\.length<slots/.test(qeSrc));
ok('课程 make 转发 opts（凑十/倍数/合并课）',
   /make\(slots,opts\)\{ return genCpaAdd/.test(F('js/math-v2.js'))
   && /make\(slots,opts\)\{ return genDoubles/.test(F('js/math-v2.js'))
   && /make\(slots,opts\)\{ return genMerged/.test(F('js/math-v2.js')));

/* ---- 7. 版本对齐 ---- */
const sw=F('sw.js'), cc=F('js/cloud-config.js'), pkg=F('package.json');
const V=JSON.parse(pkg).version.split('.')[0];
ok('sw 版本 v'+V, new RegExp('pokelearn-v'+V).test(sw));
ok('cloud 版本 v'+V, new RegExp('v'+V+' · ').test(cc));
ok('package 版本 '+V, new RegExp('"version": "'+V+'\\.0\\.0"').test(pkg));

console.log(`\n========== 结果: ${pass} PASS / ${fail} FAIL ==========`);
process.exit(fail?1:0);
