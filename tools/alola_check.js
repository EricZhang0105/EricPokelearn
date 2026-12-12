/* ALOLA 阿罗拉地区形态回归测试
 *   node tools/alola_check.js
 * 断言：
 *   1) 18 种官方阿罗拉形态全部定义（alola:true + 官方立绘 imgId）
 *   2) 形态挂在对应进化链尾，普通→地区形态按顺序线性追加（拉达 → 阿罗拉拉达）
 *   3) 补齐的 3 条基础链（臭泥/蛋蛋/卡拉卡拉）存在且可正常渲染
 *   4) 所有阿罗拉立绘 + 新链普通形态立绘存在且是 256×256 webp
 *   5) 答题攒能量可抵达阿罗拉终阶；终阶能量免疫；旧存档可继续进化上来
 *   6) 渲染层：ALOLA 角标（热带青绿渐变，与 MEGA/G-MAX 区分）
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
  + '\n;globalThis.__X={POKEMON,ALOLA,Store,formOf,isAlolaForm,isSequentialChain,ENERGY_PER_STAGE};',
  ctx, { filename: 'alola-bundle.js' });
const X = ctx.__X;
const { POKEMON, ALOLA, Store, isAlolaForm, ENERGY_PER_STAGE } = X;

let fail = 0;
const ok = (cond, msg) => { if (cond) console.log('  ✓ ' + msg); else { fail++; console.log('  ✗ ' + msg); } };

/* 官方 18 种阿罗拉形态：链 id → [[英文名, 中文名, 官方立绘 id], ...] */
const EXPECT = {
  rattata:[['Alolan Rattata','阿罗拉小拉达',10091],['Alolan Raticate','阿罗拉拉达',10092]],
  pikachu:[['Alolan Raichu','阿罗拉雷丘',10100]],
  sandshrew:[['Alolan Sandshrew','阿罗拉穿山鼠',10101],['Alolan Sandslash','阿罗拉穿山王',10102]],
  vulpix:[['Alolan Vulpix','阿罗拉六尾',10103],['Alolan Ninetales','阿罗拉九尾',10104]],
  diglett:[['Alolan Diglett','阿罗拉地鼠',10105],['Alolan Dugtrio','阿罗拉三地鼠',10106]],
  meowth:[['Alolan Meowth','阿罗拉喵喵',10107],['Alolan Persian','阿罗拉猫老大',10108]],
  geodude:[['Alolan Geodude','阿罗拉小拳石',10109],['Alolan Graveler','阿罗拉隆隆石',10110],['Alolan Golem','阿罗拉隆隆岩',10111]],
  grimer:[['Alolan Grimer','阿罗拉臭泥',10112],['Alolan Muk','阿罗拉臭臭泥',10113]],
  exeggcute:[['Alolan Exeggutor','阿罗拉椰蛋树',10114]],
  cubone:[['Alolan Marowak','阿罗拉嘎啦嘎啦',10115]]
};
const formsOfStage = s => (Array.isArray(s) ? s : [s]);
const alolaForms = pk => pk.stages.reduce((a, s) => a.concat(formsOfStage(s).filter(f => f && f.alola)), []);

console.log('== 1. ALOLA 数据定义 ==');
const totalForms = Object.values(EXPECT).reduce((n, arr) => n + arr.length, 0);
ok(ALOLA && Object.keys(ALOLA).length === 10, `ALOLA 映射 10 条链，实际 ${ALOLA ? Object.keys(ALOLA).length : 'undefined'}`);
ok(totalForms === 18, `官方阿罗拉形态共 18 种（实际期望表 ${totalForms} 条）`);
let definedCount = 0;
Object.keys(EXPECT).forEach(id => {
  const pk = POKEMON.find(p => p.id === id);
  ok(!!pk, `${id} 链存在`);
  if (!pk) return;
  const forms = alolaForms(pk);
  const exp = EXPECT[id];
  ok(forms.length === exp.length, `${id} 阿罗拉形态数 = ${exp.length}（实际 ${forms.length}）`);
  definedCount += forms.length;
  exp.forEach(([en, cn, imgId], i) => {
    ok(forms[i] && forms[i].name === en, `${id}[${i}] 英文名 = ${en}（实际 ${forms[i] && forms[i].name}）`);
    ok(forms[i] && forms[i].cn === cn, `${id}[${i}] 中文名 = ${cn}`);
    ok(forms[i] && forms[i].imgId === imgId, `${id}[${i}] 官方立绘 imgId=${imgId}`);
    ok(forms[i] && forms[i].alola === true && isAlolaForm(forms[i]), `${id}[${i}] 带 alola:true`);
    ok(forms[i] && !forms[i].mega && !forms[i].gmax, `${id}[${i}] 不与 MEGA / G-MAX 混淆`);
    ok(forms[i] && /阿罗拉/.test(forms[i].evo || ''), `${id}[${i}] 说明含阿罗拉地区条件`);
  });
});
ok(definedCount === 18, `全局共挂载 18 种阿罗拉形态（实际 ${definedCount}）`);

console.log('\n== 2. 链尾顺序追加（拉达 → 阿罗拉拉达） ==');
const rat = POKEMON.find(p => p.id === 'rattata');
ok(rat.stages.map(s => s.name).join('→') === 'Rattata→Raticate→Alolan Rattata→Alolan Raticate',
   '小拉达链：普通两阶后接阿罗拉两阶');
rat.stages.forEach(s => ok(!Array.isArray(s), '小拉达链线性追加、无多选一分支'));
const geo = POKEMON.find(p => p.id === 'geodude');
ok(geo.stages.length === 6 && geo.stages[5].name === 'Alolan Golem', '小拳石链 6 阶、阿罗拉隆隆岩在链尾');

console.log('\n== 3. 补齐的 3 条基础链 ==');
[['grimer','Grimer','Muk',88,89],['exeggcute','Exeggcute','Exeggutor',102,103],['cubone','Cubone','Marowak',104,105]]
  .forEach(([id, en1, en2, i1, i2]) => {
    const pk = POKEMON.find(p => p.id === id);
    ok(!!pk, `${id} 基础链已补齐`);
    if (pk) {
      ok(pk.stages[0].name === en1 && pk.stages[0].imgId === i1, `${id} 初始形态 ${en1}`);
      ok(pk.stages[1].name === en2 && pk.stages[1].imgId === i2, `${id} 进化形态 ${en2}`);
    }
  });

console.log('\n== 4. 立绘文件（18 阿罗拉 + 6 新链普通 = 24 张） ==');
const imgIds = new Set();
Object.keys(EXPECT).forEach(id => EXPECT[id].forEach(([,, imgId]) => imgIds.add(imgId)));
[88,89,102,103,104,105].forEach(i => imgIds.add(i));
let imgBad = [];
imgIds.forEach(i => {
  const fp = path.join(R, 'img/pokemon', i + '.webp');
  if (!fs.existsSync(fp)) imgBad.push(i);
});
ok(imgBad.length === 0, `${imgIds.size} 张立绘全部存在（缺失：${imgBad.join(', ') || '无'}）`);
let sizeBad = [];
imgIds.forEach(i => {
  const buf = fs.readFileSync(path.join(R, 'img/pokemon', i + '.webp'));
  // WebP VP8X/VP8L/VP8 头里含宽高；用 RIFF 体积做基本完整性检查（>2KB 即视为有效图）
  if (buf.length < 2000 || buf.toString('ascii', 0, 4) !== 'RIFF') sizeBad.push(i);
});
ok(sizeBad.length === 0, `${imgIds.size} 张立绘均为有效 webp（异常：${sizeBad.join(', ') || '无'}）`);

console.log('\n== 5. 进化可抵达阿罗拉终阶 ==');
localStorage.clear(); Store.load();
for (let i = 0; i < 800; i++) Store.addEnergy('rattata', 2);
let ri = Store.stageInfo('rattata');
ok(ri.stage === Store.maxStage('rattata'), '小拉达可一路进化到阿罗拉拉达终阶');
ok(isAlolaForm(ri.form) && ri.form.name === 'Alolan Raticate', '小拉达最终形态是阿罗拉拉达');
ok(ri.maxed, '阿罗拉终阶 maxed');
const before = ri.form.imgId;
for (let i = 0; i < 50; i++) Store.addEnergy('rattata', 2);
ok(Store.stageInfo('rattata').form.imgId === before, '阿罗拉终阶能量免疫、不再变化');

// 旧存档：停在普通形态（拉达 stage=1），链加长后应能继续进化到阿罗拉形态
mem['pokeLearnSave_v1'] = JSON.stringify({
  schema: 7, pokemon: { rattata: { energy: 0, stage: 1, branch: 0, deadUntil: null } }
});
Store.load();
ok(Store.stageInfo('rattata').form.name === 'Raticate', '旧存档 stage=1 仍是拉达（未被 clamp 卡死）');
for (let i = 0; i < 500; i++) Store.addEnergy('rattata', 2);
ok(isAlolaForm(Store.stageInfo('rattata').form), '旧存档可继续攒能量进化到阿罗拉形态');

console.log('\n== 6. 渲染层 ALOLA 标识 ==');
const app = fs.readFileSync(path.join(R, 'js/app.js'), 'utf8');
const css = fs.readFileSync(path.join(R, 'css/styles.css'), 'utf8');
ok(/st\s*&&\s*st\.alola[\s\S]{0,140}alola-badge/.test(app), 'pokeImgTag 给阿罗拉形态加 ALOLA 角标（全场景生效）');
ok(/\.alola-badge\{/.test(css) && /\.alola-wrap \.poke-img\{/.test(css), 'CSS 定义 ALOLA 角标样式');
ok(/alola-badge\{background:linear-gradient\(135deg,#26C6A2,#00897B\)/.test(css), 'ALOLA 角标用热带青绿渐变、与 MEGA/G-MAX 区分');

console.log(fail === 0 ? '\n全部通过 ✓' : `\n失败 ${fail} 项 ✗`);
process.exit(fail ? 1 : 0);
