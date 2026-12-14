/* v89 回归测试：跨课切换不得显示上一课题目 + 题库耗尽绝不空白
 *   node tools/lesson_switch_check.js
 *
 * 背景（Eric 反馈）：
 *   点开「声母认读」再点「拼读练习」，屏幕上出现的却是刚才声母认读的最后一题。
 *   根因：题库/家长录音池耗尽 → freshQuestions 返回 [] → renderQuestion 对
 *   undefined.q 抛错 → show('screen-lesson') 已切屏但 #questionArea 未更新，
 *   于是上一课的旧 DOM 原样留在屏幕上。
 * 校验：
 *   1) app.js 进入答题页前清场；renderQuestion 对空题集有友好兜底
 *   2) 家长录音模式：录音池练完后只复用本课录音，不空、不混合成音
 *   3) 声母认读 → 拼读练习：不出现上一课任何题，更不出现其末题
 *   4) 中文题库耗尽后现场造新题；所有语言全部课程反复刷都不返回空题集
 *   5) 版本号对齐 v89
 */
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
const F=f=>fs.readFileSync(path.join(R,f),'utf8');
let pass=0,fail=0;
const ok=(n,c,extra)=>{ if(c){pass++;console.log('  PASS',n);}else{fail++;console.log('  FAIL',n,extra===undefined?'':extra);} };

/* ---------- 真实模块沙箱 ---------- */
const mem={};
const localStorage={getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v);},removeItem:k=>{delete mem[k];}};
const ctx={console,Math,JSON,Date,Set,Map,Array,Object,String,Number,Boolean,setTimeout,clearTimeout,
  localStorage,document:{querySelectorAll:()=>[],querySelector:()=>null,getElementById:()=>null},
  navigator:{userAgent:'node'},URL:{createObjectURL:()=> 'blob:test'},window:{}};
ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);
const FILES=['js/pokemon.js','js/zh-phonics.js','js/phonics-sounds.js','js/data.js','js/math-v2.js',
  'js/english-v2.js','js/question-bank.js','js/read-passages.js','js/storage.js',
  'js/question-forge.js','js/question-engine.js','js/parent-blend.js'];
FILES.forEach(f=>{ try{ vm.runInContext(F(f),ctx,{filename:f}); }catch(e){ console.log('LOAD ERR',f,e.message); process.exit(1); } });
vm.runInContext('Store.load();',ctx);
const QE=vm.runInContext('QEngine',ctx);
const PB=vm.runInContext('ParentBlendBank',ctx);
const CHINESE=vm.runInContext('CHINESE',ctx);
const ENGLISH=vm.runInContext('ENGLISH',ctx);
const MATH=vm.runInContext('MATH_V2',ctx);
const sig=q=>[q.prompt||'',q.sub||'',q.answer||''].join('~');
const clearSeen=()=>vm.runInContext('Store.data.qSeen={};Store.data.qMastered={};Store.data.qGrown={};',ctx);
function build(lesson,n){ ctx.__lesson=lesson; return QE.freshQuestions(lesson,lesson.id,n,{}); }
function markAll(items){
  items.forEach(it=>{ const k=QE.qKey(it.q); if(k) vm.runInContext(`Store.data.qSeen[${JSON.stringify(k)}]=Date.now()`,ctx); });
}
function session(lesson,n=10){ const r=build(lesson,n); markAll(r.items); return r; }
function find(list,id){ return list.find(l=>l.id===id); }

console.log('【1】app.js 防御：切屏清场 + 空题兜底');
const appSrc=F('js/app.js');
ok('show(screen-lesson) 先清空 #questionArea',
  /if\(id==='screen-lesson'\)[\s\S]{0,600}?\$\('#questionArea'\)[\s\S]{0,80}?innerHTML=''/.test(appSrc));
ok('renderQuestion 对空 item 有保护', /if\(!item \|\| !item\.q\)\{/.test(appSrc));
ok('空题兜底文案不会抛 undefined', /这一课暂时没有可用题目/.test(appSrc));
/* v133：题单去重后过滤条件变成块语句，空项保护挪进 keep 前的 if —— 两版都认 */
ok('beginSession 过滤空项',
  /\.\.\.review\]\.filter\(it=>\{\s*if\(!it \|\| !it\.q\) return false;/.test(appSrc)
  || /\.\.\.review\]\.filter\(it=>it && it\.q\)/.test(appSrc));
ok('引擎已彻底移除重做旧题兜底', !/allowSeen/.test(F('js/question-engine.js').replace(/彻底删除 allowSeen[^\n]*/,'')));

console.log('【2】家长录音池耗尽：只重做本课录音，不空、不混合成音');
clearSeen();
PB.map={bu:{url:'blob:bu'},hang:{url:'blob:hang'}}; PB.ready=true;
const cInit=find(CHINESE,'c-initial'), cBlend=find(CHINESE,'c-blend');
const first=session(cInit);
const lastInitSig=sig(first.items[first.items.length-1].q);
const initKeys=new Set(first.items.map(it=>QE.qKey(it.q)));
const pb1=session(cBlend), pb2=session(cBlend);
ok('第一次拼读练习只出已录题', pb1.items.length>0 && pb1.items.every(it=>/^blob:(bu|hang)$/.test(it.q.speak.clip||'')));
ok('第二次拼读练习仍有题（旧版这里返回 0）', pb2.items.length>0, 'items='+pb2.items.length);
ok('回退题全部来自本课已录题', pb2.items.every(it=>/^blob:(bu|hang)$/.test(it.q.speak.clip||'')));
ok('录音池耗尽后自动生成全新问法', pb2.items.every(it=>it.q.forgeSeed) && new Set(pb2.items.map(it=>QE.qKey(it.q))).size===pb2.items.length);
ok('录音模式始终使用真人音频', pb2.items.every(it=>/^blob:(bu|hang)$/.test(it.q.speak.clip||'')));
ok('拼读练习没有声母认读末题', !pb1.items.concat(pb2.items).some(it=>sig(it.q)===lastInitSig));

console.log('【3】无录音：声母认读 → 拼读练习不串题');
clearSeen(); PB.map={}; PB.ready=false;
const ini=session(cInit), bld=session(cBlend);
ok('声母认读出满 10 题', ini.items.length===10);
ok('拼读练习出满 10 题', bld.items.length===10);
ok('拼读练习没有上一课任何题',
  !bld.items.some(it=>initKeys.has(QE.qKey(it.q)) || sig(it.q)===sig(ini.items[ini.items.length-1].q)));

console.log('【4】中文题库耗尽后现场造新题');
clearSeen();
const zhGen=QE._internal.zhFreshVariants;
for(const id of ['c-initial','c-final','c-whole','c-blend','c-char','c-tone']){
  const g1=zhGen(id,10,1), g2=zhGen(id,10,2);
  ok(id+' 生成的新题答案都在选项里', g1.length===10 && g1.every(q=>q.options&&q.options.includes(String(q.answer))),
     'got='+g1.length);
  ok(id+' 两轮生成题不重复', new Set(g1.map(QE.qKey)).size===10 &&
     g1.every(q=>!g2.some(x=>QE.qKey(x)===QE.qKey(q))));
}
clearSeen();
const le=find(CHINESE,'c-initial');
for(let r=0;r<18;r++) session(le);                 // 榨干原始题库
const after=build(le,10);
ok('刷完原始题库后仍出满 10 题', after.items.length===10, 'items='+after.items.length);
ok('新题没有被 qSeen 拦掉（非复习轮）', after.items.filter(it=>!it.repeat).length>=8,
   'fresh='+after.items.filter(it=>!it.repeat).length);

console.log('【5】中文 / 英文 / 数学所有课程反复刷不空白');
for(const [label,list] of [['中文',CHINESE],['英文',ENGLISH],['数学',MATH]]){
  let empty=[], wrong=[], repeat=[];
  for(const les of list){
    if(!les.make || les.ref) continue;
    clearSeen();
    if(les.id==='c-blend'){ PB.map={}; PB.ready=false; }
    const seenAny=new Set();
    for(let r=0;r<40;r++){
      const out=build(les,10);
      if(!out.items.length){ empty.push(les.id+'@'+r); break; }
      if(out.items.some(it=>!it.q)){ wrong.push(les.id+'@'+r); break; }
      out.items.forEach(it=>{
        if(it.q.type==='passage') return;
        const k=QE.qKey(it.q);
        if(k && seenAny.has(k)) repeat.push(les.id+'@'+r);
        if(k) seenAny.add(k);
      });
      markAll(out.items);
    }
  }
  ok(label+' 全部课程 40 轮无空题集', empty.length===0, empty.join(','));
  ok(label+' 全部课程无 undefined 题目', wrong.length===0, wrong.join(','));
  ok(label+' 全部课程 40 轮没有重做旧题', repeat.length===0, repeat.slice(0,6).join(','));
}

console.log('【6】题库容量与工厂题文案');
const QF=vm.runInContext('QuestionForge',ctx);
const capCheck=(id,min)=>{
  const les=[...CHINESE,...ENGLISH,...MATH].find(l=>l.id===id);
  const keys=new Set();
  for(let sp=0;sp<12;sp++){
    (les.make(80,{spread:sp})||[]).forEach(q=>{ if(q){ const k=QE.qKey(q); if(k) keys.add(k); } });
  }
  ok(id+' 题库容量 ≥ '+min, keys.size>=min, 'got='+keys.size);
};
capCheck('e-preposition',150);
capCheck('e-opposite',350);
capCheck('e-rhyme',250);
capCheck('m-cpa-add',140);
capCheck('m-cpa-sub',140);
capCheck('m-doubles',120);
const forgeSample=QF.make('m-cpa-add',20,{spread:0});
ok('工厂题不再显示 Set 标记', forgeSample.every(q=>!/· Set \d/.test(String(q.sub||''))));
ok('工厂题保留 forgeSeed 调试标记', forgeSample.every(q=>q.forgeSeed));

const V=JSON.parse(F('package.json')).version.split('.')[0];
console.log('【7】版本对齐 v'+V);
ok('sw 缓存版本 v'+V, new RegExp('pokelearn-v'+V).test(F('sw.js')));
ok('cloud-config v'+V, new RegExp('v'+V+' · ').test(F('js/cloud-config.js')));
ok('package 版本 '+V, new RegExp('"version": "'+V+'\\.0\\.0"').test(F('package.json')));

console.log(fail?`\n✗ ${fail} 项失败`:`\n✓ 全部 ${pass} 项通过`);
process.exit(fail?1:0);
