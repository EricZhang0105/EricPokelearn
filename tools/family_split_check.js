#!/usr/bin/env node
/* v146 · 10 以内加减法拆分（4 门课）回归
 *   node tools/family_split_check.js
 * 验证：加法课只出加法、减法课只出减法；每屏稳定 2 式；
 *       图解档蓝框计数图方向正确；速算档纯数字 + 缺数题；家族范围与选项正确。
 */
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = path.resolve(__dirname, '..');
const F = f => fs.readFileSync(path.join(R, f), 'utf8');
let fail = 0;
const ok = (c, m) => { if (c) console.log('  ✓ ' + m); else { fail++; console.log('  ✗ ' + m); } };
const ctx = { console, Math, JSON, Date, Set, Map, Array, String, Number, Object, RegExp,
  document: { querySelectorAll: () => [] }, window: {} };
ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['js/pokemon.js','js/zh-phonics.js','js/phonics-sounds.js', 'js/fact-family.js', 'js/math-v2.js', 'js/data.js'])
  vm.runInContext(F(f), ctx);
ctx.FactFamily = ctx.window.FactFamily;
const MATH = vm.runInContext('MATH', ctx);
const FF = vm.runInContext('window.FactFamily', ctx);

console.log('== 1. 四门课注册 ==');
const SPECS = [
  ['m-family-easy', 'add', 'easy', /Add within 10/i],
  ['m-family-sub-easy', 'sub', 'easy', /Subtract within 10/i],
  ['m-family-hard', 'add', 'hard', /Add within 10/i],
  ['m-family-sub-hard', 'sub', 'hard', /Subtract within 10/i],
];
SPECS.forEach(([id]) => {
  const l = MATH.find(x => x.id === id);
  ok(!!l && typeof l.make === 'function', `${id} 存在且有 make()`);
});
SPECS.forEach(([id, , , re]) => {
  const l = MATH.find(x => x.id === id);
  ok(!!l && re.test(l.title), `${id} 标题表达加减区分：${l && l.title}`);
});
const order = SPECS.map(x => MATH.findIndex(l => l.id === x[0]));
ok(order.every((v, i) => i === 0 || v > order[i - 1]), '课程顺序：加图解 → 减图解 → 加时序 → 减时序');

console.log('== 2. 每门课连续 6 套真实出题 ==');
SPECS.forEach(([id, op, tier]) => {
  const l = MATH.find(x => x.id === id);
  let qs = [];
  for (let k = 0; k < 6; k++) qs.push(...l.make(10, { level: tier === 'hard' ? 4 : 1, spread: k }));
  ok(qs.length === 60, `${id} 6 套共 ${qs.length} 题`);
  const wrongOp = qs.filter(q => q.items.some(it => it.kind !== op));
  ok(wrongOp.length === 0, `${id} 所有子式都是 ${op}（混入 ${wrongOp.length}）`);
  const wrongSym = qs.filter(q => q.items.some(it => op === 'add' ? !it.txt.includes('+') || it.txt.includes('−') : !it.txt.includes('−') || it.txt.includes('+')));
  ok(wrongSym.length === 0, `${id} 题面运算符纯净`);
  const count2 = qs.every(q => q.items.length === 2);
  ok(count2, `${id} 每题恰好 2 式同屏`);
  const optOk = qs.every(q => q.items.every(it => it.options.includes(it.answer) && /^\d+$/.test(it.answer) && +it.answer >= 0 && +it.answer <= 10));
  ok(optOk, `${id} 选项含正确答案且答案在 0–10`);
  const eqOk = qs.every(q => q.items.every(it => (it.txt.match(/=/g) || []).length <= 1));
  ok(eqOk, `${id} 题面最多一个等号`);
  const speak = qs.every(q => !q.speak.text.includes('=') && q.speak.noAuto === true);
  ok(speak, `${id} 朗读不泄露答案且不自动播报`);
  if (tier === 'easy') {
    const viz = qs.every(q => q.items.every(it => it.visual && (op === 'add' ? /count on/.test(it.visual) : /count back/.test(it.visual))));
    ok(viz, `${id} 图解档蓝框计数图方向正确`);
  } else {
    const noViz = qs.every(q => q.items.every(it => !it.visual));
    ok(noViz, `${id} 速算档无教学图`);
    const famOk = qs.every(q => q.family.n >= 5 && q.family.n <= 10 && q.family.a > 0);
    ok(famOk, `${id} 速算档家族 5–10、不含 0 组`);
    const parts = qs.filter(q => q.family.variant === 'parts');
    ok(parts.length > 0, `${id} 含缺数题（${parts.length} 道）`);
    const partOk = parts.every(q => q.items.every(it => {
      const m = /^(\d+) ([+−]) □ = (\d+)$/.exec(it.txt);
      if (!m) return true;
      const a = +m[1], r = +m[3];
      return String(op === 'add' ? r - a : a - r) === String(it.answer);
    }));
    ok(partOk, `${id} 缺数题答案正确`);
  }
  const expOk = qs.every(q => q.explain && (op === 'add' ? /Addition/.test(q.explain) : /Subtraction/.test(q.explain)));
  ok(expOk, `${id} 解题文案对应当前运算`);
});

console.log('== 3. 默认 genFamily 仍兼容四式（综合复习） ==');
const all = FF.genFamily(10, { level: 4 });
ok(all.length === 10 && all.every(q => (q.items.length === 2 || q.items.length === 4) && q.family.op === 'all'), '未传 op 时保持原四式/两式混合');

console.log(fail ? `\n✗ ${fail} 项未通过` : '\n✅ 全部通过');
process.exit(fail ? 1 : 0);
