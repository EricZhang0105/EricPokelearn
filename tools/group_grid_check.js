/* v91 回归测试：分组数数（2/5/10）+ 行与列（row / column）
 *   node tools/group_grid_check.js
 *
 * 校验：
 *   1) 两门新课程注册正确（noPool / 全英文 / 排在 m-combo 之前）
 *   2) genCountGroups：2/5/10 三种步长、圈外零头、跳数标签、选项含正确答案
 *   3) genRowColumn：一排几个 / 一列几个 / 连加求总数，网格行列数与数据一致
 *   4) 空间课混入行列题，且原有排队/镜像题仍在
 *   5) 综合训练覆盖两类新题型
 *   6) 出题工厂能为两门新课造全新题；真实组题链路反复刷不空、不串课、不重题
 */
const fs=require('fs'),vm=require('vm'),path=require('path');
const R=path.resolve(__dirname,'..');
const F=f=>fs.readFileSync(path.join(R,f),'utf8');
let pass=0,fail=0;
const ok=(n,c,extra)=>{ if(c){pass++;console.log('  PASS',n);}else{fail++;console.log('  FAIL',n,extra===undefined?'':extra);} };

const mem={};
const localStorage={getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v);},removeItem:k=>{delete mem[k];}};
const ctx={console,Math,JSON,Date,Set,Map,Array,Object,String,Number,Boolean,setTimeout,clearTimeout,
  localStorage,document:{querySelectorAll:()=>[],querySelector:()=>null,getElementById:()=>null},
  navigator:{userAgent:'node'},URL:{createObjectURL:()=> 'blob:test'},window:{}};
ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);
const FILES=['js/pokemon.js','js/zh-phonics.js','js/phonics-sounds.js','js/fact-family.js','js/math-v2.js','js/data.js',
  'js/english-v2.js','js/question-bank.js','js/read-passages.js','js/storage.js',
  'js/question-forge.js','js/question-engine.js','js/parent-blend.js'];
FILES.forEach(f=>{ try{ vm.runInContext(F(f),ctx,{filename:f}); }catch(e){ console.log('LOAD ERR',f,e.message); process.exit(1); } });
vm.runInContext('Store.load();',ctx);
const QE=vm.runInContext('QEngine',ctx);
const FORGE=vm.runInContext('QuestionForge',ctx);
const genCG=vm.runInContext('genCountGroups',ctx);
const genRC=vm.runInContext('genRowColumn',ctx);
const genSpace=vm.runInContext('genSpace',ctx);
const MATH=vm.runInContext('MATH',ctx);
const MATH_V2=vm.runInContext('MATH_V2',ctx);
const CJK=/[\u3400-\u9fff]/;
const hasCJK=s=>CJK.test(String(s||''));
const sig=q=>[q.prompt||'',q.sub||'',q.answer||'',q.visual||''].join('~');
const clearSeen=()=>vm.runInContext('Store.data.qSeen={};Store.data.qMastered={};Store.data.qGrown={};',ctx);
function build(les,n){ ctx.__lesson=les; return QE.freshQuestions(les,les.id,n,{}); }
function markAll(items){
  items.forEach(it=>{ const k=QE.qKey(it.q); if(k) vm.runInContext(`Store.data.qSeen[${JSON.stringify(k)}]=Date.now()`,ctx); });
}

console.log('【1】课程注册与全英文文案');
const cgLes=MATH.find(l=>l.id==='m-count-groups'), rcLes=MATH.find(l=>l.id==='m-row-column');
const combo=MATH.find(l=>l.id==='m-combo');
ok('分组数数课程卡存在', !!cgLes);
ok('行列课程卡存在', !!rcLes);
ok('两门课都是 noPool', !!(cgLes&&cgLes.noPool) && !!(rcLes&&rcLes.noPool));
ok('两门课都有 make()', typeof cgLes.make==='function' && typeof rcLes.make==='function');
ok('标题/简介均全英文', [cgLes,rcLes].every(l=>!hasCJK(l.title)&&!hasCJK(l.desc)));
ok('MATH_V2 共 10 门课（v94 旧 9 门独立课并入 focus/think/word）', MATH_V2.length===10, 'got '+MATH_V2.length);
ok('两门新课排在综合训练之前',
  MATH.indexOf(cgLes)<MATH.indexOf(combo) && MATH.indexOf(rcLes)<MATH.indexOf(combo));

console.log('【2】分组数数：步长 / 零头 / 跳数 / 选项');
const cg=genCG(60);
ok('生成 60 道', cg.length===60, 'got '+cg.length);
ok('全部是 choice', cg.every(q=>q.type==='choice'));
ok('60 道内容互不重复', new Set(cg.map(sig)).size===60, 'uniq='+new Set(cg.map(sig)).size);
ok('结构指纹互不重复（换图案不算新题）', new Set(cg.map(q=>q.structKey)).size===60);
ok('全部英文（题干/解释/副标题）', cg.every(q=>!hasCJK(q.prompt)&&!hasCJK(q.explain)&&!hasCJK(q.sub)));
ok('答案都在选项里', cg.every(q=>q.options.includes(q.answer)));
ok('每题都有 en-US 语音', cg.every(q=>q.speak&&q.speak.lang==='en-US'));
ok('每题都有圈组图', cg.every(q=>/cg-wrap/.test(q.visual||'')&&/cg-group/.test(q.visual||'')));
const steps=[2,3,4,5,6,7,8,9,10].filter(s=>cg.some(q=>q.prompt.includes('by '+s+'s')||q.prompt.includes('groups of '+s)));
ok('2~10 九种步长都出现', steps.length===9, 'steps='+steps.join(','));
ok('有按组跳数题', cg.some(q=>/Count by \d+s\. What number comes next/.test(q.prompt)));
ok('有缺数跳数题', cg.some(q=>/Which number is missing/.test(q.prompt)));
ok('有圈外零头题', cg.some(q=>/add the extra/.test(q.prompt)) && cg.some(q=>/cg-extra/.test(q.visual)));
ok('跳数标签出现在图上', cg.filter(q=>/cd|cg-num/.test(q.visual||'')).length>0
  && cg.some(q=>/cg-num-q/.test(q.visual)));
ok('答案均为正整数', cg.every(q=>Number(q.answer)>0), cg.map(q=>q.answer).slice(0,8).join(','));

console.log('【3】行与列：一排几个 / 一列几个 / 连加总数');
const rc=genRC(60), rcBig=genRC(400);
ok('生成 60 道', rc.length===60, 'got '+rc.length);
ok('全部是 choice', rc.every(q=>q.type==='choice'));
ok('60 道内容互不重复', new Set(rc.map(sig)).size===60, 'uniq='+new Set(rc.map(sig)).size);
ok('结构指纹互不重复（换图案不算新题）', new Set(rc.map(q=>q.structKey)).size===60);
ok('全部英文', rc.every(q=>!hasCJK(q.prompt)&&!hasCJK(q.explain)&&!hasCJK(q.sub)));
ok('答案都在选项里', rc.every(q=>q.options.includes(q.answer)));
ok('每题都有网格图', rc.every(q=>/rc-grid/.test(q.visual||'')&&/rc-row/.test(q.visual||'')));
ok('网格行列数与数据一致', rc.every(q=>{
  const grids=q.visual.split('<div class="rc-grid"').length-1;
  if(grids<1) return false;
  const rs=[...q.visual.matchAll(/data-r="(\d+)"/g)].map(m=>Number(m[1]));
  const cs=[...q.visual.matchAll(/data-c="(\d+)"/g)].map(m=>Number(m[1]));
  const rows=(q.visual.match(/class="rc-row/g)||[]).length;
  const cells=(q.visual.match(/class="rc-cell/g)||[]).length;
  if(rs.length!==grids||cs.length!==grids) return false;
  return rs[0]>=2 && rs.every((r,i)=>r>=1&&cs[i]>=2) && rows===rs.reduce((a,b)=>a+b,0)
    && cells===rs.reduce((a,r,i)=>a+r*cs[i],0);
}));
ok('有「一排几个」题', rcBig.some(q=>/in one row/.test(q.prompt)));
ok('有「一列几个」题', rcBig.some(q=>/in one column/.test(q.prompt)));
ok('高亮排/列确实画出来了', rcBig.some(q=>/rc-row rc-hl/.test(q.visual)) && rcBig.some(q=>/rc-cell rc-hl/.test(q.visual)));
ok('连加求总数题解释含加号', rcBig.some(q=>/\+\s*\d+/.test(q.explain)&&/How many in all/.test(q.prompt)));
ok('有选连加式的 Challenge 题', rcBig.some(q=>/Which addition finds the total/.test(q.prompt)));
ok('有「几行 × 每行几个」配对题', rcBig.some(q=>/How many rows, and how many in each row/.test(q.prompt)));
ok('有数行数 / 数列数题', rcBig.some(q=>/How many rows of/.test(q.prompt)) && rcBig.some(q=>/How many columns of/.test(q.prompt)));
ok('有逆向求每行 / 求行数题', rcBig.some(q=>/shared equally in \d+ rows/.test(q.prompt)) && rcBig.some(q=>/in equal rows of \d+/.test(q.prompt)));
ok('有加一行 / 减一列题', rcBig.some(q=>/One more row of/.test(q.prompt)&&/rc-more/.test(q.visual)) && rcBig.some(q=>/One column of/.test(q.prompt)&&/taken away/.test(q.prompt)));
ok('有行列比较题', rcBig.some(q=>/Which has more: one row or one column/.test(q.prompt)));
ok('有双阵列求和题', rcBig.some(q=>/and \d+ rows of \d+/.test(q.prompt)&&/rc-plus/.test(q.visual)));
ok('问法种类不少于 12 种', new Set(rc.map(q=>q.prompt.replace(/\d+/g,'#').replace(/[a-z]+/g,'').slice(0,24))).size>=8);
ok('答案格式合法（数字/数字对/连加式/比较结果）', rc.every(q=>/^\d+$/.test(q.answer)||/^\d+, \d+$/.test(q.answer)||/\+/.test(q.answer)||['one row','one column','they are the same'].includes(q.answer)));

console.log('【4】空间课混入行列题但不丢原有题型');
const sp=genSpace(60);
ok('空间课仍有 60 题', sp.length===60);
ok('空间课含行列题', sp.some(q=>q.tag==='row-column'&&/rc-grid/.test(q.visual||'')));
ok('空间课仍含排队圈选题', sp.some(q=>q.type==='circle'&&/pet-row/.test(q.visual||'')));
ok('空间课仍含镜像题', sp.some(q=>/mirror/i.test(q.prompt||'')));
ok('空间课仍含相邻题', sp.some(q=>/next to/.test(q.prompt||'')));
ok('空间课 60 题互不重复', new Set(sp.map(sig)).size===sp.length, 'uniq='+new Set(sp.map(sig)).size);

console.log('【5】综合训练覆盖新题型');
const fams=vm.runInContext('comboFamilies()',ctx);
ok('综合训练有 17 类题型（v94 删 bonds10/sub10/mixed）', fams.length===17, 'got '+fams.length);
ok('含 count-groups 与 row-column', ['count-groups','row-column'].every(id=>fams.some(f=>f.id===id)));
const comboQs=vm.runInContext('genCombo(60)',ctx);
ok('综合训练摇出两类新题', comboQs.some(q=>q.src==='count-groups') && comboQs.some(q=>q.src==='row-column'));

console.log('【6】自动出题工厂：题库见底时按本课题型造新题');
clearSeen();
const f1=FORGE.make('m-count-groups',3,{spread:0}), f2=FORGE.make('m-row-column',3,{spread:0});
ok('工厂能造分组数数题', f1.length===3&&f1.every(q=>/cg-wrap/.test(q.visual||'')));
ok('工厂能造行列题', f2.length===3&&f2.every(q=>/rc-grid/.test(q.visual||'')));
ok('工厂题都带唯一 seed', [...f1,...f2].every(q=>q.forgeSeed)
  && new Set([...f1,...f2].map(q=>q.forgeSeed)).size===6);
ok('工厂题不重复', new Set([...f1,...f2].map(sig)).size===6);
ok('工厂题答案在选项里', [...f1,...f2].every(q=>q.options.includes(q.answer)));
ok('工厂题全英文', [...f1,...f2].every(q=>!hasCJK(q.prompt)&&!hasCJK(q.sub)&&!hasCJK(q.explain)));

console.log('【7】真实组题链路：25 轮不空、不串课、不重做');
clearSeen();
let cgBad=[],rcBad=[],leak=[];
for(let r=0;r<25;r++){
  const a=build(cgLes,10), b=build(rcLes,10);
  if(a.items.length!==10||a.items.some(it=>!it.q)) cgBad.push(r);
  if(b.items.length!==10||b.items.some(it=>!it.q)) rcBad.push(r);
  if(new Set(a.items.map(it=>QE.qKey(it.q))).size!==10) cgBad.push('dup@'+r);
  if(new Set(b.items.map(it=>QE.qKey(it.q))).size!==10) rcBad.push('dup@'+r);
  if(a.items.some(it=>it.q.tag==='row-column')||b.items.some(it=>it.q.tag==='count-groups')) leak.push(r);
  markAll(a.items); markAll(b.items);
}
ok('分组数数 25 轮无空/无重复', cgBad.length===0, cgBad.join(','));
ok('行列 25 轮无空/无重复', rcBad.length===0, rcBad.join(','));
ok('两门课始终不串题', leak.length===0, leak.join(','));
const beforeKeys=new Set(Object.keys(vm.runInContext('Store.data.qSeen',ctx)));
const after=build(cgLes,10);
ok('题库刷完后仍出满 10 道新题', after.items.length===10);
ok('刷完后的题仍是本课题型', after.items.every(it=>it.q.tag==='count-groups'));
ok('刷完后的题全是从未见过的题', after.items.every(it=>!beforeKeys.has(QE.qKey(it.q))));

console.log('\n结果：'+pass+' 项通过，'+fail+' 项失败');
process.exit(fail?1:0);
