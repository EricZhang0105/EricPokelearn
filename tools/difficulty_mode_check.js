/* v101 回归：简单/困难两档题库
 *   node tools/difficulty_mode_check.js
 *
 * 覆盖：
 *  ① QEngine.MODE_LEVEL / modeLevel 映射正确（easy=1 / hard=4）
 *  ② freshQuestions 的 forceLevel 覆盖自动升级档（不传则老行为不变）
 *  ③ 数学 easy/hard 数字范围真实不同（≤20 vs ≤50）
 *  ④ app.js 接线：入口重置 easy、结果页 Hard 按钮、More 沿用当前模式
 *  ⑤ 结果页难度徽章 + CSS 样式存在
 *  ⑥ 版本号与课程入口
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
const ok = (n, c, extra) => {
  if (c) { pass++; console.log('  PASS', n); }
  else { fail++; console.log('  FAIL', n, extra === undefined ? '' : extra); }
};
const F = rel => fs.readFileSync(path.join(R, rel), 'utf8');

/* ---- VM 加载依赖链 ---- */
const localStorage = (() => {
  const m = {};
  return {
    getItem: k => (k in m ? m[k] : null),
    setItem: (k, v) => { m[k] = String(v); },
    removeItem: k => { delete m[k]; },
    clear: () => { Object.keys(m).forEach(k => delete m[k]); }
  };
})();
const ctx = {
  console, Math, JSON, Date, Set, Map, Array, Object, String, Number,
  setTimeout, clearTimeout, localStorage,
  document: { querySelectorAll: () => [], querySelector: () => null, getElementById: () => null },
  navigator: { userAgent: 'node' }
};
ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
const FILES = [
  'js/pokemon.js', 'js/zh-phonics.js', 'js/phonics-sounds.js', 'js/math-v2.js',
  'js/data.js', 'js/question-bank.js', 'js/read-passages.js', 'js/storage.js',
  'js/question-engine.js'
];
FILES.forEach(f => {
  try { vm.runInContext(F(f), ctx, { filename: f }); }
  catch (e) { console.log('LOAD ERR', f, e.message); process.exit(1); }
});
vm.runInContext('Store.load();', ctx);

const QEngine = ctx.QEngine;
console.log('=== v102 简单/困难两档回归（专项课保持不变 / 词汇类进阶词） ===');

/* ---- ① 模式映射 ---- */
ok('QEngine.MODE_LEVEL easy=1 hard=4',
   !!(QEngine.MODE_LEVEL && QEngine.MODE_LEVEL.easy===1 && QEngine.MODE_LEVEL.hard===4),
   JSON.stringify(QEngine.MODE_LEVEL));
ok('modeLevel(easy)=1', QEngine.modeLevel('easy')===1);
ok('modeLevel(hard)=4', QEngine.modeLevel('hard')===4);
ok('modeLevel(未知)回退 1', QEngine.modeLevel('weird')===1);

/* ---- ② forceLevel 覆盖自动档 ----
   构造一个最小 lesson，让 make 记录它收到的 opts.level，直接验证引擎传递。 */
function probeLevel(forceLevel, mastered){
  // 用白名单课程 m-count：只有它才吃 forceLevel 强制档
  vm.runInContext('Store.data.qMastered={};', ctx);
  if(mastered) vm.runInContext('Store.data.qMastered["m-count"]='+mastered+';', ctx);
  const seen=[];
  const lesson={ id:'m-count', make:(n,opts)=>{ seen.push(opts && opts.level); return []; } };
  const opts = forceLevel ? {forceLevel} : {};
  try{ QEngine.freshQuestions(lesson,'m-count',10,opts); }catch(e){}
  return seen.length ? seen[0] : null;
}
ok('默认（无 forceLevel、无积累）= 自动 1 档', probeLevel(null,0)===1);
ok('默认随积累自动升级（48 对 → 4 档）', probeLevel(null,48)===4);
ok('forceLevel=1 强制回到简单档（即便已积累 48）', probeLevel(1,48)===1);
ok('forceLevel=4 强制跳到困难档（即便 0 积累）', probeLevel(4,0)===4);

/* ---- ②b v102 困难变体白名单：专项课保持不变 ----
   探测 make 收到的 opts.level：白名单课吃 forceLevel=4，专项课应回退自动档 1。 */
function probeLevelFor(id,force){
  vm.runInContext('Store.data.qMastered={};',ctx);
  const lesson={id:id,make:(n,opts)=>{ lesson.got=opts&&opts.level; return []; }};
  const o={}; if(force) o.forceLevel=force;
  try{ QEngine.freshQuestions(lesson,id,10,o); }catch(e){}
  return lesson.got;
}
['m-count','m-word','m-combo','e-sight','e-spell','e-build','e-grammar','c-word',
 'm-cpa-add','m-cpa-sub'].forEach(id=>{
  ok('困难变体课 '+id+' 吃 4 档', probeLevelFor(id,4)===4);
});
['m-focus','m-doubles','m-think','m-row-column','m-count-groups','m-family-easy','m-family-sub-easy','m-family-hard','m-family-sub-hard'].forEach(id=>{
  ok('结构固定专项课 '+id+' 忽略强制档（保持自动档）', probeLevelFor(id,4)===1);
});
ok('supportsHardVariant 已导出', typeof QEngine.supportsHardVariant==='function');
ok('白名单判定 m-count=true', QEngine.supportsHardVariant('m-count')===true);
ok('白名单判定 m-cpa-add=true（v112 困难档去方框直接出题）', QEngine.supportsHardVariant('m-cpa-add')===true);
ok('白名单判定 m-cpa-sub=true（v112）', QEngine.supportsHardVariant('m-cpa-sub')===true);

/* ---- ②c v102 词汇类困难档真实出进阶词 ---- */
function answerWords(id,level){
  vm.runInContext('Store.data.qSeen={};Store.data.qMastered={};',ctx);
  const all=Object.values(vm.runInContext('CURRICULUM',ctx)).reduce((a,s)=>a.concat(s.lessons),[]);
  const les=all.find(l=>l.id===id);
  if(!les) return [];
  const r=QEngine.freshQuestions(les,id,10,{forceLevel:level});
  return r.items.map(it=>String(it.q.answer||(it.q.speak&&it.q.speak.text)||it.q.sub||''));
}
const sightEasy=answerWords('e-sight',1).join(','), sightHard=answerWords('e-sight',4).join(',');
ok('e-sight 简单/困难词表不同', !!sightEasy && sightEasy!==sightHard);
const spellEasy=answerWords('e-spell',1), spellHard=answerWords('e-spell',4);
const avgLen=a=>a.length?a.reduce((s,w)=>s+w.length,0)/a.length:0;
ok('e-spell 困难档单词更长（进阶词）', avgLen(spellHard)>avgLen(spellEasy),
   avgLen(spellEasy).toFixed(1)+' -> '+avgLen(spellHard).toFixed(1));

/* ---- ③ 数学数字范围真实不同 ----
   mathExpand(level) 里 cap=20+(level-1)*10：1 档≤20，4 档≤50。 */
const expand=QEngine._internal.mathExpand;
function maxNum(level){
  const arr=expand('m-add10',level,120,0);
  let mx=0;
  arr.forEach(q=>{
    const s=String(q.sub||q.prompt||'');
    (s.match(/\d+/g)||[]).forEach(n=>{ mx=Math.max(mx,Number(n)); });
  });
  return mx;
}
const easyMax=maxNum(1), hardMax=maxNum(4);
ok('简单档题目数字 ≤20', easyMax>0 && easyMax<=20, 'easyMax='+easyMax);
ok('困难档题目数字 >20（范围放大到 ≤50）', hardMax>20 && hardMax<=50, 'hardMax='+hardMax);
ok('困难档确实比简单档大', hardMax>easyMax, easyMax+' -> '+hardMax);

/* ---- ④ app.js 接线 ---- */
const app=F('js/app.js');
ok('state 有 mode 字段且默认 easy', /mode:'easy'/.test(app));
ok('beginSession 接收 mode 参数', /function beginSession\(subject,lessonId,mode\)/.test(app));
ok('beginSession 内按 hard 设置 mode', /state\.mode\s*=\s*\(mode==='hard'\)\s*\?\s*'hard'\s*:\s*'easy'/.test(app));
ok('组题注入 forceLevel', /opts\.forceLevel\s*=/.test(app) && /QEngine\.modeLevel\(state\.mode\)/.test(app));
ok('兜底 makeFresh 同步 setMathLevel', /makeFresh[\s\S]{0,200}setMathLevel\(opts\.forceLevel\)/.test(app));
ok('课程入口（宝可梦确认）不传 mode → 重置 easy',
   /beginSession\(pendingLesson\.subject,pendingLesson\.lessonId\)/.test(app));
ok('结果页 Hard 按钮', /id="hardModeBtn"[^>]*>?/.test(app) && /Try Hard Mode/.test(app));
ok('结果页 Back to Easy 按钮', /id="easyModeBtn"/.test(app) && /Back to Easy/.test(app));
ok('Hard 按钮调 beginSession(...,\'hard\')', /beginSession\(state\.subject,state\.lessonId,'hard'\)/.test(app));
ok('More questions 沿用当前 mode', /beginSession\(state\.subject,state\.lessonId,state\.mode\)/.test(app));
ok('结果页难度徽章', /result-mode hard/.test(app) && /result-mode easy/.test(app));

/* ---- ⑤ CSS ---- */
const css=F('css/styles.css');
ok('CSS 有难度徽章样式', /\.result-mode\{/.test(css) && /\.result-mode\.hard\{/.test(css) && /\.result-mode\.easy\{/.test(css));

/* ---- ⑥ 版本 ---- */
const pkg=JSON.parse(F('package.json'));
const ver=String(pkg.version).split('.')[0];
const swVer=(F('sw.js').match(/pokelearn-v(\d+)/)||[])[1];
ok('package 版本与 sw 缓存版本一致（无需随发版手改）', !!swVer && parseInt(ver,10)===parseInt(swVer,10), ver+' / '+swVer);
ok('sw 缓存版本对齐', new RegExp('pokelearn-v'+ver).test(F('sw.js')));
ok('cloud-config 版本对齐', new RegExp('v'+ver+' · ').test(F('js/cloud-config.js')));

console.log('\n结果：PASS '+pass+' / FAIL '+fail);
process.exit(fail?1:0);
