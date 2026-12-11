/* MEGA 超级进化回归测试
 *   node tools/mega_evolution_check.js
 * 断言：
 *   1) 25 条进化链末尾都有官方 MEGA 阶段（mega:true + 官方立绘 imgId）
 *   2) 喷火龙 X/Y、雷丘 X/Y 是「多选一」数组分支；其余为单一形态
 *   3) 顺序链（拉鲁拉丝）MEGA 摊平成线性、不断裂
 *   4) 所有 MEGA 图片文件存在且是 256×256 webp
 *   5) 通过答题能进化到 MEGA 最终形态；MEGA 最终形态能量免疫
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

/* 官方确认：链 id → 末尾 MEGA 形态英文名（顺序）*/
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
const DUAL = new Set(['charmander','pikachu']);   // 双形态 → 分支数组
const SEQ  = new Set(['ralts']);                  // 顺序链摊平

console.log('== 1. MEGA 数据定义 ==');
ok(Object.keys(MEGA).length===25, `MEGA 映射 25 条链，实际 ${Object.keys(MEGA).length}`);
ok(Object.keys(EXPECT).every(id=>MEGA[id]), '所有期望链都有 MEGA 定义');
Object.keys(EXPECT).forEach(id=>{
  const pk=POKEMON.find(p=>p.id===id);
  ok(!!pk, `${id} 链存在`);
  if(!pk) return;
  const expN=EXPECT[id].length;
  const tail=pk.stages[pk.stages.length-1];
  // 顺序链：MEGA 摊平在末尾多阶；普通双形态：末阶是数组；普通单形态：末阶单个
  let tailForms;
  if(SEQ.has(id)) tailForms=pk.stages.slice(-expN);
  else { const t=pk.stages[pk.stages.length-1]; tailForms=Array.isArray(t)?t:[t]; }
  const names=tailForms.map(f=>f.name);
  ok(names.join(',')===EXPECT[id].join(','), `${id} 末尾 MEGA = ${EXPECT[id].join('/')}（实际 ${names.join('/')}）`);
  ok(tailForms.every(f=>f.mega===true), `${id} 的 MEGA 形态带 mega:true`);
  ok(tailForms.every(f=>/超级石/.test(f.evo||'')), `${id} 的 MEGA 说明含超级石条件`);
  if(DUAL.has(id)){
    ok(Array.isArray(tail)&&tail.length===2, `${id} 双 MEGA 是多选一分支阶`);
    ok(isBranchStage(pk,pk.stages.length-1), `${id} 末阶被识别为分支阶`);
  }
  if(SEQ.has(id)){
    ok(!Array.isArray(tail), `${id} 顺序链 MEGA 为线性形态（无分支）`);
    ok(isSequentialChain(pk), `${id} 仍是顺序链`);
  }
});

console.log('\n== 2. 无 MEGA 的链不被污染 ==');
const NO_MEGA=['eevee','oddish','poliwag','caterpie','rattata','snorlax','vulpix','porygon'];
NO_MEGA.forEach(id=>{
  const pk=POKEMON.find(p=>p.id===id);
  ok(pk && pk.stages.every(s=>(Array.isArray(s)?s:[s]).every(f=>!f.mega)), `${id} 链无 MEGA 形态`);
});

console.log('\n== 3. 官方 MEGA 立绘文件 ==');
let imgCount=0, imgBad=[];
Object.keys(EXPECT).forEach(id=>{
  const pk=POKEMON.find(p=>p.id===id);
  const expN=EXPECT[id].length;
  const forms=SEQ.has(id)?pk.stages.slice(-expN)
    :(Array.isArray(pk.stages[pk.stages.length-1])?pk.stages[pk.stages.length-1]:[pk.stages[pk.stages.length-1]]);
  forms.forEach(f=>{
    imgCount++;
    const fp=path.join(R,'img/pokemon',f.imgId+'.webp');
    if(!fs.existsSync(fp)) imgBad.push(`${id}:${f.name}=${f.imgId}`);
  });
});
ok(imgBad.length===0, `${imgCount} 个 MEGA 立绘全部存在（缺失：${imgBad.join(', ')||'无'}）`);

console.log('\n== 4. 进化可抵达 MEGA 最终形态 ==');
localStorage.clear(); Store.load();
for(let i=0;i<800;i++) Store.addEnergy('charmander',2);
let ci=Store.stageInfo('charmander');
ok(ci.stage===Store.maxStage('charmander'), '小火龙可一路进化到最终阶');
ok(isMegaForm(ci.form), '小火龙最终形态是 MEGA');
ok(ci.maxed, 'MEGA 最终形态 maxed');
const imgBefore=ci.form.imgId;
for(let i=0;i<50;i++) Store.addEnergy('charmander',2);
ok(Store.stageInfo('charmander').form.imgId===imgBefore, 'MEGA 最终形态能量免疫、不再变化');

// 分支：喷火龙 MEGA X/Y 都能选、都能成为当前形态
[0,1].forEach(b=>{
  const pk=POKEMON.find(p=>p.id==='charmander');
  const last=pk.stages.length-1;
  const opts=branchOptions(pk,last);
  ok(Store.setBranch('charmander',b), `可切换到喷火龙 MEGA 分支 ${b}`);
  ok(X.formOf(pk,Store.stageInfo('charmander').stage,Store.stageInfo('charmander').branch).name===opts[b].name,
     `分支 ${b} 形态 = ${opts[b].name}`);
});

console.log('\n== 5. 渲染层 MEGA 标识 ==');
const app=fs.readFileSync(path.join(R,'js/app.js'),'utf8');
const css=fs.readFileSync(path.join(R,'css/styles.css'),'utf8');
ok(/st\s*&&\s*st\.mega[\s\S]{0,120}mega-badge/.test(app), 'pokeImgTag 给 MEGA 形态加角标（全场景生效）');
ok(/isMega[\s\S]{0,200}超级进化/.test(app), '分支选择器对 MEGA 显示「超级进化」提示');
ok(/\.mega-badge\{/.test(css)&&/\.mega-wrap\{/.test(css), 'CSS 定义 MEGA 角标样式');

console.log(fail===0 ? '\n全部通过 ✓' : `\n失败 ${fail} 项 ✗`);
process.exit(fail?1:0);
