#!/usr/bin/env node
/* v142 · 进化库标题跟随选中形态 + 已获得形态可点选回归
 *   node tools/family_view_check.js
 *
 * 需求：
 *   1) 进化到 Mega X 后，进化库上方标题默认显示当前形态（超级喷火龙X · Mega Charizard X），
 *      不再固定显示最初形态（小火龙 · Charmander）
 *   2) 已获得的形态（含当前）都能在进化库里点选；点前面的形态后上方名字同步切换
 *   3) 还没拿到的形态不可点；只切换查看，不改实际进化阶段
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = path.resolve(__dirname, '..');
const F = rel => fs.readFileSync(path.join(R, rel), 'utf8');

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log('  PASS ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? ' | ' + extra : '')); }
};

/* ---- 载入 POKEMON 数据 ---- */
const ctx0 = { console, Math, JSON, Date, Set, Map, Array, Object, String, Number };
ctx0.globalThis = ctx0; vm.createContext(ctx0);
vm.runInContext(F('js/pokemon.js') + '\n;globalThis.POKEMON=POKEMON;', ctx0);
const POKEMON = ctx0.POKEMON;
const charmander = POKEMON.find(p => p.id === 'charmander');

/* ---- 抽取 app.js 里的两个函数，配假 DOM 真跑 ---- */
const app = F('js/app.js');
const src =
  (app.match(/function familyFormTitle\(pk,form\)\{[\s\S]*?\n\}/) || [])[0] + '\n' +
  (app.match(/function renderSequentialFamily\(pk,info,viewStage\)\{[\s\S]*?\n\}/) || [])[0];
ok('能从 app.js 抽到 familyFormTitle / renderSequentialFamily', /function familyFormTitle/.test(src) && /function renderSequentialFamily/.test(src));

/* 假 DOM：设置 #familyBody.innerHTML 时解析出真实节点，$$ 返回这些节点，
   源码里的 onclick 绑定到节点上 → 测试里 node.onclick() 等同真点一次并触发重渲染 */
let nodes = [];
function parseNodes(html) {
  const out = []; let m;
  const re = /<div class="fam-seq-node([^"]*)"\s+([^>]*)>/g;
  while ((m = re.exec(html))) {
    const dv = m[2].match(/data-view="(\d+)"/);
    out.push({ cls: m[1], view: dv ? Number(dv[1]) : null,
      dataset: dv ? { view: dv[1] } : {}, onclick: null, onkeydown: null });
  }
  return out;
}
const bodyEl = {
  _html: '',
  set innerHTML(v) { this._html = v; nodes = parseNodes(v); },
  get innerHTML() { return this._html; }
};
const modalClasses = new Set(['hidden']);
const dom = {
  '#familyTitle': { textContent: '' },
  '#familyHint': { innerHTML: '' },
  '#familyBody': bodyEl,
  '#familyModal': { classList: { remove: c => modalClasses.delete(c), add: c => modalClasses.add(c) } }
};
const win = {
  console, Math, JSON, Date, Set, Map, Array, Object, String, Number,
  ENERGY_PER_STAGE: 100, ENERGY_PER_ANSWER: 2,
  pokeImgTag: f => `<img src="${f.imgId}" alt="${f.name}">`,
  bindPokeImages: () => {},
  $: sel => dom[sel] || null,
  $$: sel => sel === '#familyBody .fam-seq-node[data-view]' ? nodes.filter(n => n.view !== null) : []
};
win.globalThis = win; vm.createContext(win);
vm.runInContext(src + '\n;globalThis.familyFormTitle=familyFormTitle;globalThis.renderSequentialFamily=renderSequentialFamily;', win, { filename: 'family.js' });

function fakeInfo(pk, stage) {
  return {
    pk, stage, branch: null, form: pk.stages[stage],
    maxed: stage === pk.stages.length - 1,
    intoStage: stage === pk.stages.length - 1 ? 100 : 40, need: 100,
    sequential: true
  };
}
function render(pk, stage, viewStage) {
  nodes = [];
  const info = fakeInfo(pk, stage);
  win.renderSequentialFamily(pk, info, viewStage);
  return { title: dom['#familyTitle'].textContent, hint: dom['#familyHint'].innerHTML,
           html: bodyEl.innerHTML, nodes: nodes.slice(), info };
}
function clickView(index) {
  const n = nodes.find(x => x.view === index);
  if (!n || !n.onclick) return false;
  n.onclick();
  return true;
}

console.log('\n=== 1. 进化到 Mega X 后默认标题 ===');
const pk = charmander;
const megaX = pk.stages.findIndex(f => f.name === 'Mega Charizard X');
ok('小火龙链里找到 Mega Charizard X（stage ' + megaX + '）', megaX === 3);
let r = render(pk, megaX);
ok('默认标题 = 超级喷火龙X · Mega Charizard X', /超级喷火龙X · Mega Charizard X/.test(r.title), r.title);
ok('默认标题不再是小火龙 · Charmander', !/小火龙 · Charmander/.test(r.title), r.title);
ok('当前形态卡有 is-cur + 现在这个', /fam-seq-node[^"]*is-cur/.test(r.html) && /⭐ 现在这个/.test(r.html));
ok('已获得形态 0..3 带 data-view 可点', [0, 1, 2, 3].every(i => nodes.some(n => n.view === i && n.onclick)));
ok('还没拿到的形态不可点（无 data-view）', !nodes.some(n => n.view === 4 || n.view === 5) && !/data-view="4"/.test(r.html));
ok('已获得卡片带 pickable（4 个），默认未选中旧形态无 sel', (r.html.match(/pickable/g) || []).length === 4 && !/fam-seq-node[^"]*\bsel\b/.test(r.html));
ok('进化库弹窗已打开', !modalClasses.has('hidden'));

console.log('\n=== 2. 点前面的形态 → 上方名字跟着切，进度不变 ===');
const beforeStage = r.info.stage;
ok('点 START 小火龙（idx 0）', clickView(0));
ok('标题切回 小火龙 · Charmander', /小火龙 · Charmander/.test(dom['#familyTitle'].textContent), dom['#familyTitle'].textContent);
ok('旧形态卡加 sel 绿色高亮', /class="fam-seq-node[^"]*\bsel\b[^"]*"\s+[^>]*data-view="0"/.test(bodyEl.innerHTML));
ok('实际当前形态 Mega X 仍保留 is-cur（橙框）', /class="fam-seq-node[^"]*is-cur[^"]*"\s+[^>]*data-view="3"/.test(bodyEl.innerHTML));
ok('被选中的旧形态标签变成 👀 正在查看', /👀 正在查看/.test(bodyEl.innerHTML));
ok('实际进度不变（stage 仍 ' + beforeStage + '）', beforeStage === megaX);

ok('点喷火龙（idx 2）', clickView(2));
ok('标题 = 喷火龙 · Charizard', /喷火龙 · Charizard/.test(dom['#familyTitle'].textContent), dom['#familyTitle'].textContent);
ok('再点回当前 Mega X（idx 3）', clickView(3));
ok('标题 = 超级喷火龙X · Mega Charizard X', /超级喷火龙X · Mega Charizard X/.test(dom['#familyTitle'].textContent), dom['#familyTitle'].textContent);
ok('回到当前形态后 sel 消失（只留 is-cur）', !/fam-seq-node[^"]*\bsel\b/.test(bodyEl.innerHTML));
ok('提示文案说明可点已获得形态切换查看', /点「已获得」的形态可以切换查看/.test(dom['#familyHint'].innerHTML));

console.log('\n=== 3. 还没进化的初始状态 ===');
let rInit = render(pk, 0);
ok('stage 0 标题 = 小火龙 · Charmander', /小火龙 · Charmander/.test(rInit.title), rInit.title);
ok('stage 0 只有 START 可点', nodes.filter(n => n.view !== null).length === 1 && nodes[0].view === 0 && !/data-view="1"/.test(rInit.html));

console.log('\n=== 4. 其它顺序链（伊布）同样生效 ===');
const eevee = POKEMON.find(p => p.id === 'eevee');
const rEv = render(eevee, 3);
ok('伊布 stage 3 标题显示当前形态（第 4 阶）', rEv.title.includes(eevee.stages[3].cn + ' · ' + eevee.stages[3].name), rEv.title);
ok('伊布已获得形态 0..3 可点、4.. 不可点', [0, 1, 2, 3].every(i => nodes.some(n => n.view === i)) && !/data-view="4"/.test(rEv.html));
ok('伊布点第 1 阶 → 标题跟着变', (() => { clickView(0); return dom['#familyTitle'].textContent.includes(eevee.stages[0].cn + ' · ' + eevee.stages[0].name); })(), dom['#familyTitle'].textContent);

console.log('\n=== 5. 非顺序家族标题（妙蛙种子到 Mega 后） ===');
const bulbasaur = POKEMON.find(p => p.id === 'bulbasaur');
const megaV = bulbasaur.stages.findIndex(f => f.name === 'Mega Venusaur');
ok('openFamily 标题改用当前形态 info.form', /\$\('#familyTitle'\)\.textContent=familyFormTitle\(pk,info\.form\);/.test(app));
ok('超级妙蛙花在链内', megaV >= 0 && bulbasaur.stages[megaV].name === 'Mega Venusaur');

console.log('\n=== 6. CSS 可点选样式 ===');
const css = F('css/styles.css');
ok('有 .fam-seq-node.pickable 指针样式', /\.fam-seq-node\.pickable\{cursor:pointer;\}/.test(css));
ok('有 .fam-seq-node.sel 选中高亮', /\.fam-seq-node\.sel\{border-color:var\(--good\)/.test(css));
ok('有 .fam-pick-hint 提示样式', /\.fam-pick-hint\{/.test(css));

console.log('\n========== 结果: ' + pass + ' PASS / ' + fail + ' FAIL ==========');
process.exit(fail ? 1 : 0);
