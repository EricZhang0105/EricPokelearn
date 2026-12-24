#!/usr/bin/env node
/* v147 · 宝可梦库完整性 + 进化规则回归
 *   node tools/pokedex_full_check.js
 * 覆盖：全国图鉴 1–1025 全收录（每物种恰好一次）、官方全部 MEGA(97) / G-Max(34) /
 *       阿罗拉(18) 形态、0 缺图、MEGA/GMAX 表无重复键、
 *       新链（含新叶喵/呆火鳄/润水鸭/大颚蚁）能量进化与退化规则不变。
 */
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = path.resolve(__dirname, '..');
const F = f => fs.readFileSync(path.join(R, f), 'utf8');
let fail = 0;
const ok = (c, m) => { if (c) console.log('  ✓ ' + m); else { fail++; console.log('  ✗ ' + m); } };
const ctx = { console, Math, JSON, Date, Set, Array, String, Number, Object, RegExp, localStorage: {
  _d: {}, clear(){ this._d = {}; }, getItem(k){ return this._d[k] || null; }, setItem(k,v){ this._d[k]=String(v); }, removeItem(k){ delete this._d[k]; }
} };
ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['js/pokemon.js', 'js/storage.js']) vm.runInContext(F(f), ctx);
const POKEMON = vm.runInContext('POKEMON', ctx);
const MEGA = vm.runInContext('MEGA', ctx);
const GMAX = vm.runInContext('GMAX', ctx);
const Store = vm.runInContext('Store', ctx);
const forms = POKEMON.flatMap(p => p.stages.flatMap(s => Array.isArray(s) ? s : [s]));
const imgIds = new Set(forms.map(f => f.imgId));
const chainIds = POKEMON.map(p => p.id);

console.log('== 1. 图库规模与完整性 ==');
ok(POKEMON.length === 541, `进化链 541 条（实际 ${POKEMON.length}）`);
ok(forms.length === 1174, `形态 1174 个（实际 ${forms.length}）`);
ok(new Set(chainIds).size === chainIds.length, '链 id 无重复');
ok(imgIds.size === forms.length, '形态 imgId 无重复');
const missImg = forms.filter(f => !fs.existsSync(path.join(R, 'img/pokemon', f.imgId + '.webp')));
ok(missImg.length === 0, `1174 张官方立绘全部存在（缺 ${missImg.length}）`);
const natMissing = [];
for (let i = 1; i <= 1025; i++) if (!imgIds.has(i)) natMissing.push(i);
ok(natMissing.length === 0, `全国图鉴 1–1025 全覆盖（缺 ${natMissing.join(',') || '无'}）`);
const nationalForms = forms.filter(f => f.imgId >= 1 && f.imgId <= 1025);
ok(nationalForms.length === 1025, `全国图鉴物种恰好各出现一次（实际 ${nationalForms.length}）`);
for (const [id, cn, chain] of [
  ['sprigatito', '新叶喵', '新叶喵 → 蒂蕾喵 → 魔幻假面喵'],
  ['fuecoco', '呆火鳄', '呆火鳄 → 炙烫鳄 → 骨纹巨声鳄'],
  ['quaxly', '润水鸭', '润水鸭 → 涌跃鸭 → 狂欢浪舞鸭'],
  ['trapinch', '大颚蚁', '大颚蚁 → 超音波幼虫 → 沙漠蜻蜓'],
]) {
  const pk = POKEMON.find(p => p.id === id);
  const names = pk ? pk.stages.map(s => Array.isArray(s) ? s[0].cn : s.cn).join(' → ') : '';
  ok(!!pk && pk.cn === cn && names === chain, `${cn} 链完整：${names}`);
}

console.log('== 2. 全部 MEGA / G-Max 形态 ==');
const mega = forms.filter(f => f.mega), gmax = forms.filter(f => f.gmax);
const api = JSON.parse(fs.readFileSync('/tmp/pkapi/base3.json', 'utf8'));
const sp = Object.fromEntries(Object.entries(api.sp).map(([k, v]) => [+k, v]));
const apiMega = api.forms.filter(f => f.name.startsWith(sp[f.spid].name + '-') && f.name.includes('-mega'));
const apiGmax = api.forms.filter(f => f.name.startsWith(sp[f.spid].name + '-') && f.name.endsWith('-gmax'));
ok(mega.length === apiMega.length && apiMega.every(f => imgIds.has(f.id)),
  `官方 ${apiMega.length} 个 MEGA 形态全收录（实际 ${mega.length}）`);
ok(gmax.length === apiGmax.length && apiGmax.every(f => imgIds.has(f.id)),
  `官方 ${apiGmax.length} 个 G-Max 形态全收录（实际 ${gmax.length}）`);
ok(forms.filter(f => f.alola).length === 18, '阿罗拉 18 形态保持不变');
ok(mega.every(f => /超级石/.test(f.evo || '')), '所有 MEGA 形态带超级石说明');
ok(gmax.every(f => /极巨化/.test(f.evo || '')), '所有 G-Max 形态带极巨化说明');

console.log('== 3. MEGA / GMAX 映射表 ==');
const src = F('js/pokemon.js');
for (const nm of ['MEGA', 'GMAX']) {
  const m = src.match(new RegExp('const ' + nm + ' = \\{([\\s\\S]*?)\\n\\};'));
  const keys = [...m[1].matchAll(/^  ([a-z0-9-]+):\[/gm)].map(x => x[1]);
  ok(new Set(keys).size === keys.length, `${nm} 表 ${keys.length} 个键无重复`);
  ok(keys.every(k => chainIds.includes(k)), `${nm} 表所有键都指向存在的进化链`);
}

console.log('== 4. 新链能量进化规则不变 ==');
const NEW = ['weedle', 'spearow', 'onix', 'kangaskhan', 'lapras', 'mewtwo', 'scyther', 'tyrogue', 'applin',
             'sprigatito', 'fuecoco', 'quaxly', 'trapinch'];
ctx.localStorage.clear(); Store.load();
NEW.forEach(id => {
  const pk = POKEMON.find(p => p.id === id);
  if (!pk) { ok(false, `${id} 链存在`); return; }
  const max = Store.maxStage(id);
  for (let i = 0; i < (max + 2) * 60; i++) Store.addEnergy(id, 2);
  const info = Store.stageInfo(id);
  ok(info.stage === max && info.maxed, `${id} 可一路进化到最终阶 ${max}：${info.form.name}`);
  Store.addEnergy(id, -2);
  ok(Store.stageInfo(id).form.imgId === info.form.imgId, `${id} 最终形态免疫退化`);
});
/* 普通链：中途答错退化一阶 */
ctx.localStorage.clear(); Store.load();
for (let i = 0; i < 50; i++) Store.addEnergy('onix', 2);
const before = Store.stageInfo('onix').stage;
Store.addEnergy('onix', -2);
ok(before >= 1 && Store.stageInfo('onix').stage === before - 1, '普通新链答错退化一阶（与原规则一致）');
/* 顺序链：答错不退化 */
ctx.localStorage.clear(); Store.load();
for (let i = 0; i < 110; i++) Store.addEnergy('charmander', 2);
const seqBefore = Store.stageInfo('charmander').stage;
Store.addEnergy('charmander', -2);
ok(seqBefore >= 1 && Store.stageInfo('charmander').stage === seqBefore, '顺序链答错不退化（与原规则一致）');

console.log(fail ? `\n✗ ${fail} 项未通过` : '\n✅ 全部通过');
process.exit(fail ? 1 : 0);
