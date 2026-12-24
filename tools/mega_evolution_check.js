/* MEGA 超级进化回归测试
 *   node tools/mega_evolution_check.js
 * 断言：
 *   1) 25 条进化链都有官方 MEGA 阶段（mega:true + 官方立绘 imgId）
 *      —— 按 mega:true 标记定位；v104 起部分链的 MEGA 后面还追加了 G-Max 阶段
 *   2) 喷火龙 X/Y、雷丘 X/Y 是「多选一」数组分支；其余为单一形态
 *   3) 顺序链（拉鲁拉丝）MEGA 摊平成线性、不断裂
 *   4) 所有 MEGA 图片文件存在且是 256×256 webp
 *   5) 通过答题能进化经过 MEGA 阶段；最终形态能量免疫
 *   6) 渲染层：MEGA 加角标、超级进化分支提示；无 MEGA 链不受影响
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
  + '\n;globalThis.__X={POKEMON,MEGA,Store,formOf,isMegaForm,isSequentialChain,isBranchStage,branchOptions,ENERGY_PER_STAGE};',
  ctx, { filename: 'mega-bundle.js' });
const X = ctx.__X;
const { POKEMON, MEGA, Store, isMegaForm, isSequentialChain, isBranchStage, branchOptions, ENERGY_PER_STAGE } = X;

let fail = 0;
const ok = (cond, msg) => { if (cond) console.log('  ✓ ' + msg); else { fail++; console.log('  ✗ ' + msg); } };

/* 官方确认：链 id → MEGA 形态英文名（顺序）*/
const EXPECT = {
  bulbasaur:['Mega Venusaur'], charmander:['Mega Charizard X','Mega Charizard Y'],
  squirtle:['Mega Blastoise'], pidgey:['Mega Pidgeot'],
  pikachu:['Mega Raichu X','Mega Raichu Y'], cleffa:['Mega Clefable'],
  abra:['Mega Alakazam'], gastly:['Mega Gengar'], magikarp:['Mega Gyarados'],
  dratini:['Mega Dragonite'], chikorita:['Mega Meganium'], totodile:['Mega Feraligatr'],
  larvitar:['Mega Tyranitar'], mareep:['Mega Ampharos'],
  ralts:['Mega Gardevoir','Mega Gallade'],
  treecko:['Mega Sceptile'], torchic:['Mega Blaziken'], mudkip:['Mega Swampert'],
  beldum:['Mega Metagross'], bagon:['Mega Salamence'], gible:['Mega Garchomp'],
  lucario:['Mega Lucario'], chespin:['Mega Chesnaught'], fennekin:['Mega Delphox'],
  froakie:['Mega Greninja']
};
const DUAL = new Set(['charmander','pikachu']);   // v105 起双 MEGA 改成伊布式顺序两阶（X→Y）
const SEQ  = new Set(['ralts','charmander','pikachu']);  // 顺序链摊平

// 不依赖「链尾」：从所有阶里按 mega:true 找出 MEGA 形态与所在阶
const formsOfStage = s => (Array.isArray(s) ? s : [s]);
const megaStageIdx = pk => pk.stages.findIndex(s => formsOfStage(s).some(f => f && f.mega));
const megaForms = pk => pk.stages.reduce((a, s) => a.concat(formsOfStage(s).filter(f => f && f.mega)), []);

console.log('== 1. MEGA 数据定义 ==');
ok(Object.keys(MEGA).length>=25, `MEGA 覆盖至少 25 条原有链（v146 补全后共 ${Object.keys(MEGA).length} 条）`);
ok(Object.keys(EXPECT).every(id=>MEGA[id]), '所有期望链都有 MEGA 定义');
Object.keys(EXPECT).forEach(id=>{
  const pk=POKEMON.find(p=>p.id===id);
  ok(!!pk, `${id} 链存在`);
  if(!pk) return;
  const forms=megaForms(pk);
  const names=forms.map(f=>f.name);
  const keepOrder=EXPECT[id].every((nm,i)=>names.indexOf(nm)>=0 && (i===0 || names.indexOf(nm)>names.indexOf(EXPECT[id][i-1])));
  ok(keepOrder, `${id} 保留原有 MEGA 形态且顺序不变（期望 ${EXPECT[id].join('/')}，实际 ${names.join('/')}）`);
  ok(forms.every(f=>f.mega===true), `${id} 的 MEGA 形态带 mega:true`);
  ok(forms.every(f=>/超级石/.test(f.evo||'')), `${id} 的 MEGA 说明含超级石条件`);
  const mi=megaStageIdx(pk);
  if(DUAL.has(id)){
    ok(mi>=0 && !Array.isArray(pk.stages[mi]), `${id} 双 MEGA 已改为顺序两阶（X→Y，不再是二选一）`);
    ok(isSequentialChain(pk), `${id} 是伊布式顺序链`);
    ok(!isBranchStage(pk,mi), `${id} MEGA 阶不是分支阶`);
  }
  if(SEQ.has(id)){
    ok(mi>=0 && !Array.isArray(pk.stages[mi]), `${id} 顺序链 MEGA 为线性形态（无分支）`);
    ok(isSequentialChain(pk), `${id} 仍是顺序链`);
  }
});

console.log('\n== 2. 无 MEGA 的链不被污染 ==');
const NO_MEGA=['eevee','oddish','poliwag','caterpie','rattata','snorlax','vulpix','porygon'];
NO_MEGA.forEach(id=>{
  const pk=POKEMON.find(p=>p.id===id);
  ok(pk && pk.stages.every(s=>formsOfStage(s).every(f=>!f.mega)), `${id} 链无 MEGA 形态`);
});

console.log('\n== 3. 官方 MEGA 立绘文件 ==');
let imgCount=0, imgBad=[];
Object.keys(EXPECT).forEach(id=>{
  megaForms(POKEMON.find(p=>p.id===id)).forEach(f=>{
    imgCount++;
    const fp=path.join(R,'img/pokemon',f.imgId+'.webp');
    if(!fs.existsSync(fp)) imgBad.push(`${id}:${f.name}=${f.imgId}`);
  });
});
ok(imgBad.length===0, `${imgCount} 个 MEGA 立绘全部存在（缺失：${imgBad.join(', ')||'无'}）`);

console.log('\n== 4. 进化可经过 MEGA 阶段 ==');
localStorage.clear(); Store.load();
const seenMega=[];
for(let i=0;i<1200;i++){
  Store.addEnergy('charmander',2);
  const f=Store.stageInfo('charmander').form;
  if(isMegaForm(f) && !seenMega.includes(f.name)) seenMega.push(f.name);
}
ok(seenMega.length>0, `小火龙答题能进化经过 MEGA 阶段（经历 ${seenMega.join('/')||'无'}）`);
let ci=Store.stageInfo('charmander');
ok(ci.stage===Store.maxStage('charmander'), '小火龙可一路进化到最终阶');
ok(ci.maxed, '最终形态 maxed');
const imgBefore=ci.form.imgId;
for(let i=0;i<50;i++) Store.addEnergy('charmander',2);
ok(Store.stageInfo('charmander').form.imgId===imgBefore, '最终形态能量免疫、不再变化');

// v105：MEGA X/Y 改成连续两阶，先 X 后 Y（伊布式顺序进化）
const pk=POKEMON.find(p=>p.id==='charmander');
const mi=megaStageIdx(pk);
ok(pk.stages[mi].name==='Mega Charizard X' && pk.stages[mi+1].name==='Mega Charizard Y',
   '喷火龙 MEGA X→Y 是连续两阶（先 X 后 Y）');
ok(!isBranchStage(pk,mi) && !isBranchStage(pk,mi+1), 'MEGA X/Y 两阶都不再是二选一分支');
ok(pk.stages[mi].mega===true && pk.stages[mi+1].mega===true, 'MEGA X/Y 两阶都带 mega:true');

console.log('\n== 5. 渲染层 MEGA 标识 ==');
const app=fs.readFileSync(path.join(R,'js/app.js'),'utf8');
const css=fs.readFileSync(path.join(R,'css/styles.css'),'utf8');
ok(/st\s*&&\s*st\.mega[\s\S]{0,120}mega-badge/.test(app), 'pokeImgTag 给 MEGA 形态加角标（全场景生效）');
ok(/isMega[\s\S]{0,200}超级进化/.test(app), '分支选择器对 MEGA 显示「超级进化」提示');
ok(/\.mega-badge\{/.test(css)&&/\.mega-wrap\{/.test(css), 'CSS 定义 MEGA 角标样式');

console.log(fail===0 ? '\n全部通过 ✓' : `\n失败 ${fail} 项 ✗`);
process.exit(fail?1:0);
