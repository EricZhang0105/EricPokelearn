/* MEGA X·Y 伊布式顺序进化回归测试
 *   node tools/mega_seq_check.js
 * v105：喷火龙/雷丘的 MEGA X·Y 从「二选一分支」改成顺序两阶：
 *   喷火龙 → Mega X → 继续攒能量 → Mega Y → G-Max
 * 断言：
 *   1) 两条链标记为顺序链，MEGA X/Y 为连续线性两阶、无分支
 *   2) 答题能依次经历 X→Y→G-Max，变过的不重复、不退化
 *   3) 家族图鉴走顺序链（能量石样式）
 *   4) 旧存档迁移：stage3+branch0→X、branch1→Y、stage4(G-Max)→stage5
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = path.resolve(__dirname, '..');

const mem = {};
const localStorage = {
  getItem: k => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: k => { delete mem[k]; },
  clear: () => Object.keys(mem).forEach(k => { delete mem[k]; })
};
const ctx = { console, Math, JSON, Date, localStorage, setTimeout, clearTimeout };
ctx.globalThis = ctx; ctx.window = undefined;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(R, 'js/pokemon.js'), 'utf8')
  + '\n;\n' + fs.readFileSync(path.join(R, 'js/storage.js'), 'utf8')
  + '\n;globalThis.__X={POKEMON,Store,isSequentialChain,isBranchStage};',
  ctx, { filename: 'mega-seq-bundle.js' });
const { POKEMON, Store, isSequentialChain, isBranchStage } = ctx.__X;

let fail = 0;
const ok = (cond, msg) => { if (cond) console.log('  ✓ ' + msg); else { fail++; console.log('  ✗ ' + msg); } };

const CHAINS = [
  { id:'charmander', x:'Mega Charizard X', y:'Mega Charizard Y', g:'G-Max Charizard' },
  { id:'pikachu',    x:'Mega Raichu X',    y:'Mega Raichu Y',    g:'G-Max Pikachu' }
];

console.log('== 1. 顺序链结构 ==');
CHAINS.forEach(c=>{
  const pk=POKEMON.find(p=>p.id===c.id);
  ok(isSequentialChain(pk), `${c.id} 标记为伊布式顺序链`);
  const names=pk.stages.map(s=>Array.isArray(s)?s.map(x=>x.name).join('/'):s.name);
  const i=names.indexOf(c.x);
  ok(i>=0 && names[i+1]===c.y, `${c.id} MEGA X→Y 为连续两阶（${names.slice(i,i+2).join(' → ')}）`);
  ok(names[i+2]===c.g, `${c.id} G-Max 接在 Mega Y 之后`);
  ok(!isBranchStage(pk,i) && !isBranchStage(pk,i+1), `${c.id} MEGA 两阶不再是二选一分支`);
  ok(pk.stages.every(s=>!Array.isArray(s)), `${c.id} 整条链无多选一分支阶`);
});

console.log('\n== 2. 答题依次进化 X→Y→G-Max ==');
localStorage.clear(); Store.load();
const seen=[];
for(let i=0;i<900;i++){
  Store.addEnergy('charmander',2);
  const n=Store.stageInfo('charmander').form.name;
  if(['Mega Charizard X','Mega Charizard Y','G-Max Charizard'].includes(n) && !seen.includes(n)) seen.push(n);
}
ok(seen.join('→')==='Mega Charizard X→Mega Charizard Y→G-Max Charizard',
   `依次经历 X→Y→G-Max（实际 ${seen.join('→')}）`);
ok(new Set(seen).size===3, '三个超级形态各出现一次、不重复');
const final=Store.stageInfo('charmander');
ok(final.form.name==='G-Max Charizard' && final.maxed, '最终停在 G-Max 且 maxed');
const imgBefore=final.form.imgId;
for(let i=0;i<30;i++) Store.addEnergy('charmander',2);
ok(Store.stageInfo('charmander').form.imgId===imgBefore, 'G-Max 终阶能量免疫');

console.log('\n== 3. 答错不退化（伊布式） ==');
localStorage.clear(); Store.load();
for(let i=0;i<320;i++) Store.addEnergy('charmander',2);   // stage 3 = Mega X
const stX=Store.stageInfo('charmander').stage;
for(let i=0;i<20;i++) Store.addEnergy('charmander',-2);   // 能量见底
ok(Store.stageInfo('charmander').stage===stX, `答错不退化回喷火龙（保持 stage ${stX}）`);

console.log('\n== 4. 旧存档迁移（schema 7 → 8） ==');
const migrate=(charmander)=>{
  mem['pokeLearnSave_v1']=JSON.stringify({ schema:7, pokemon:{ charmander } });
  Store.load();
  return Store.stageInfo('charmander');
};
let s=migrate({ energy:0, stage:3, branch:0, deadUntil:null });
ok(s.form.name==='Mega Charizard X', '旧 stage3+branch0(选X) → Mega X');
s=migrate({ energy:0, stage:3, branch:1, deadUntil:null });
ok(s.form.name==='Mega Charizard Y', '旧 stage3+branch1(选Y) → Mega Y');
s=migrate({ energy:0, stage:4, branch:null, deadUntil:null });
ok(s.form.name==='G-Max Charizard' && s.stage===5, '旧 stage4(G-Max) → 新 stage5 G-Max');
s=migrate({ energy:0, stage:2, branch:1, deadUntil:null });
ok(s.form.name==='Charizard', '旧 stage2(喷火龙) 不受影响');

console.log('\n== 5. 家族图鉴走顺序链样式 ==');
const app=fs.readFileSync(path.join(R,'js/app.js'),'utf8');
ok(/info\.sequential\)\{ renderSequentialFamily/.test(app), 'openFamily 对顺序链用能量石样式渲染');
ok(/\$\('#familyHint'\)\.innerHTML=`<b>\$\{pk\.cn\}有自己的能量石路线/.test(app), '顺序链家族图鉴显示能量石路线文案');

console.log(fail===0 ? '\n全部通过 ✓' : `\n失败 ${fail} 项 ✗`);
process.exit(fail?1:0);
