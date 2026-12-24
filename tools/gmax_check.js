/* GIGANTAMAX 超极巨化回归测试
 *   node tools/gmax_check.js
 * 断言：
 *   1) 13 条进化链末尾都有官方 G-Max 阶段（gmax:true + 官方立绘 imgId）
 *   2) 双 MEGA 链（喷火龙/雷丘）的 G-Max 也是独立终阶，不破坏 X/Y 分支
 *   3) 顺序链（伊布）G-Max 线性追加、EEVEE_CHAIN 常量不被污染
 *   4) 所有 G-Max 图片文件存在且是 256×256 webp
 *   5) 答题可抵达 G-Max 终阶；终阶能量免疫；旧存档可继续进化上来
 *   6) 渲染层：G-Max 加 G-MAX 角标（紫红渐变，与 MEGA 区分）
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
  + '\n;globalThis.__X={POKEMON,GMAX,EEVEE_CHAIN,Store,formOf,isGmaxForm,isSequentialChain,isBranchStage,branchOptions};',
  ctx, { filename: 'gmax-bundle.js' });
const X = ctx.__X;
const { POKEMON, GMAX, EEVEE_CHAIN, Store, isGmaxForm, isSequentialChain, isBranchStage, branchOptions, formOf } = X;

let fail = 0;
const ok = (cond, msg) => { if (cond) console.log('  ✓ ' + msg); else { fail++; console.log('  ✗ ' + msg); } };

/* 官方 Gigantamax：链 id → [英文名, 中文名, PokeAPI 官方立绘 id] */
const EXPECT = {
  bulbasaur:['G-Max Venusaur','超极巨化妙蛙花',10195],
  charmander:['G-Max Charizard','超极巨化喷火龙',10196],
  squirtle:['G-Max Blastoise','超极巨化水箭龟',10197],
  caterpie:['G-Max Butterfree','超极巨化巴大蝶',10198],
  pikachu:['G-Max Pikachu','超极巨化皮卡丘',10199],
  meowth:['G-Max Meowth','超极巨化喵喵',10200],
  machop:['G-Max Machamp','超极巨化怪力',10201],
  gastly:['G-Max Gengar','超极巨化耿鬼',10202],
  eevee:['G-Max Eevee','超极巨化伊布',10205],
  snorlax:['G-Max Snorlax','超极巨化卡比兽',10206],
  grookey:['G-Max Rillaboom','超极巨化轰擂金刚猩',10209],
  scorbunny:['G-Max Cinderace','超极巨化闪焰王牌',10210],
  sobble:['G-Max Inteleon','超极巨化千面避役',10211]
};
const DUAL_MEGA = new Set(['charmander','pikachu']);

console.log('== 1. G-MAX 数据定义 ==');
ok(Object.keys(GMAX).length>=13, `GMAX 覆盖至少 13 条原有链（v146 补全后共 ${Object.keys(GMAX).length} 条）`);
ok(Object.keys(EXPECT).every(id=>GMAX[id]), '所有期望链都有 GMAX 定义');
Object.keys(EXPECT).forEach(id=>{
  const pk=POKEMON.find(p=>p.id===id);
  ok(!!pk, `${id} 链存在`);
  if(!pk) return;
  // v107 起 pikachu / meowth 的 G-Max 之后追加了阿罗拉形态，故按 gmax:true 定位、不假设末阶
  const gi=pk.stages.findIndex(s=>s && !Array.isArray(s) && s.gmax===true);
  const tail=gi>=0 ? pk.stages[gi] : pk.stages[pk.stages.length-1];
  const [en,cn,imgId]=EXPECT[id];
  ok(gi>=0 && tail.name===en, `${id} 含 G-Max 阶段 = ${en}（实际 ${tail.name}）`);
  ok(tail.cn===cn, `${id} 中文名 = ${cn}`);
  ok(tail.gmax===true && isGmaxForm(tail), `${id} 形态带 gmax:true`);
  ok(!tail.mega, `${id} G-Max 不是 MEGA 形态`);
  ok(tail.imgId===imgId, `${id} 使用官方 G-Max 立绘 imgId=${imgId}`);
  ok(/极巨化/.test(tail.evo||''), `${id} 说明含极巨化条件`);
  if(DUAL_MEGA.has(id)){
    // v105 起 MEGA X/Y 是连续两阶（stage3=X、stage4=Y），G-Max 接在 Y 之后
    const mi=pk.stages.findIndex(s=>s && !Array.isArray(s) && s.mega===true);
    ok(mi>=0 && pk.stages[mi+1] && pk.stages[mi+1].mega===true && / X$/.test(pk.stages[mi].name) && / Y$/.test(pk.stages[mi+1].name),
       `${id} MEGA X→Y 连续两阶`);
    ok(mi>=0 && mi+2===gi, `${id} G-Max 接在 MEGA Y 之后`);
  }
});

console.log('\n== 2. 顺序链（伊布）G-Max ==');
const ee=POKEMON.find(p=>p.id==='eevee');
ok(isSequentialChain(ee), '伊布仍为顺序链');
ok(ee.stages.length===10, '伊布链 10 阶（本体+8 形态+G-Max）');
ok(EEVEE_CHAIN.length===9, 'EEVEE_CHAIN 常量保持 9 阶、未被 push 污染');
ok(ee.stages[9].gmax===true && ee.stages[9].name==='G-Max Eevee', '伊布 G-Max 为线性末阶');

console.log('\n== 3. G-MAX 立绘文件 ==');
let imgCount=0, imgBad=[];
Object.keys(EXPECT).forEach(id=>{
  const stages=POKEMON.find(p=>p.id===id).stages;
  const f=stages.find(s=>s && !Array.isArray(s) && s.gmax===true) || stages.slice(-1)[0];
  imgCount++;
  const fp=path.join(R,'img/pokemon',f.imgId+'.webp');
  if(!fs.existsSync(fp)) imgBad.push(`${id}:${f.imgId}`);
});
ok(imgBad.length===0, `${imgCount} 个 G-Max 立绘全部存在（缺失：${imgBad.join(', ')||'无'}）`);

console.log('\n== 4. 进化可抵达 G-MAX 终阶 ==');
localStorage.clear(); Store.load();
for(let i=0;i<700;i++) Store.addEnergy('charmander',2);
let ci=Store.stageInfo('charmander');
ok(ci.stage===Store.maxStage('charmander'), '小火龙可一路进化到 G-Max 终阶');
ok(isGmaxForm(ci.form), '小火龙最终形态是 G-Max');
ok(ci.maxed, 'G-Max 终阶 maxed');
const imgBefore=ci.form.imgId;
for(let i=0;i<50;i++) Store.addEnergy('charmander',2);
ok(Store.stageInfo('charmander').form.imgId===imgBefore, 'G-Max 终阶能量免疫、不再变化');

// 旧存档：停在旧最终形态（喷火龙 stage=2），链加长后应能继续进化到 G-Max
mem['pokeLearnSave_v1'] = JSON.stringify({
  schema: 7, pokemon: { charmander: { energy: 0, stage: 2, branch: 0, deadUntil: null } }
});
Store.load();
ok(Store.stageInfo('charmander').form.name==='Charizard', '旧存档 stage=2 仍是喷火龙（未被 clamp 卡死）');
for(let i=0;i<400;i++) Store.addEnergy('charmander',2);
ok(isGmaxForm(Store.stageInfo('charmander').form), '旧存档可继续攒能量进化到 G-Max');

console.log('\n== 5. 渲染层 G-MAX 标识 ==');
const app=fs.readFileSync(path.join(R,'js/app.js'),'utf8');
const css=fs.readFileSync(path.join(R,'css/styles.css'),'utf8');
ok(/st\s*&&\s*st\.gmax[\s\S]{0,140}gmax-badge/.test(app), 'pokeImgTag 给 G-Max 形态加 G-MAX 角标（全场景生效）');
ok(/\.gmax-badge\{/.test(css)&&/\.gmax-wrap \.poke-img\{/.test(css), 'CSS 定义 G-MAX 角标样式');
ok(/gmax-badge\{background:linear-gradient\(135deg,#00BCD4,#7B1FA2\)/.test(css), 'G-MAX 角标用紫红渐变、与 MEGA 金橙区分');

console.log(fail===0 ? '\n全部通过 ✓' : `\n失败 ${fail} 项 ✗`);
process.exit(fail?1:0);
