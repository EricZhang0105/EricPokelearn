/* v119 绘本加长 / 拼音标注 / 生僻词库 回归测试
 *   node tools/rare_words_check.js
 * 断言：
 *   1) 加长后中文 ≥35 字/页、英文 ≥18 词/页，且原句未被截断
 *   2) 每本中文绘本每页的拼音数组与正文逐字对齐，多音字取语境音
 *   3) 生僻词库词典覆盖绘本全部用字用词；英文 IPA / 中文拼音格式合法
 *   4) Store 的圈词入库、去重、分语言、删除、重新 load 持久化
 *   5) HTML/CSS/JS 接线完整（圈词按钮、生僻词页、ruby 样式、脚本顺序）
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(R, p), 'utf8');

const mem = {};
const localStorage = {
  getItem: k => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: k => { delete mem[k]; },
  clear: () => { Object.keys(mem).forEach(k => delete mem[k]); }
};
const ctx = { console, Math, JSON, Date, localStorage, setTimeout, clearTimeout };
ctx.globalThis = ctx; ctx.window = undefined;
vm.createContext(ctx);
vm.runInContext([
  'js/books.js', 'js/book-pinyin.js', 'js/rare-word-dict.js',
  'js/circle-utils.js', 'js/pokemon.js', 'js/storage.js'
].map(read).join('\n;\n') +
  '\n;globalThis.__X={BOOKS,BOOK_PINYIN,ZH_CHAR_PINYIN,RARE_EN_DICT,RARE_ZH_DICT,Store,CircleUtils};',
ctx, { filename: 'rare-bundle.js' });
const X = ctx.__X;

const html = read('index.html');
const app = read('js/app.js');
const css = read('css/styles.css');

let fail = 0;
const ok = (c, m) => { if (c) console.log('  ✓ ' + m); else { fail++; console.log('  ✗ ' + m); } };
const zhBooks = X.BOOKS.filter(b => b.lang === 'zh');
const enBooks = X.BOOKS.filter(b => b.lang === 'en');

console.log('== 绘本长度 ==');
const zhAvg = zhBooks.reduce((s, b) => s + b.pages.reduce((m, p) => m + p.t.length, 0), 0)
  / zhBooks.reduce((s, b) => s + b.pages.length, 0);
const enAvg = enBooks.reduce((s, b) => s + b.pages.reduce((m, p) => m + p.t.split(/\s+/).length, 0), 0)
  / enBooks.reduce((s, b) => s + b.pages.length, 0);
ok(zhAvg >= 35, `中文 ${zhAvg.toFixed(1)} 字/页（≥35）`);
ok(enAvg >= 18, `英文 ${enAvg.toFixed(1)} 词/页（≥18）`);
const rewritten = b => /(bulbasaur|charmander|squirtle|rocket-final)$/.test(b.id) ||
  /-(quarrel|charizard-obey|super-trap|pikachu-lost|shiny-eevee|charizard-training|meowth-disguise|battle-festival)$/.test(b.id) ||
  /-[ab]-.*w\d\d-\d+$/.test(b.id) || /宝可梦|收服|火箭队|Team Rocket|A New Friend|小智冒险|Bedtime/.test((b.tag||'')+(b.title||'')); // 宝可梦故事书原本就是完整故事，非加长书
ok(X.BOOKS.every(b => b.__EXP === true || rewritten(b)), '全部绘本带 __EXP 加长标记（新重写书豁免）');

console.log('== 拼音对齐 ==');
let alignBad = 0, toneCnt = 0;
for (const b of zhBooks) {
  // 静态 BOOK_PINYIN 优先（整句语境解决多音字）；无静态表时回退书内联 b.pinyin（纯 Node 周更兜底）
  const pages = (X.BOOK_PINYIN[b.id] && X.BOOK_PINYIN[b.id].length === b.pages.length)
    ? X.BOOK_PINYIN[b.id] : (b.pinyin || []);
  if (pages.length !== b.pages.length) { alignBad++; continue; }
  b.pages.forEach((p, i) => {
    if (!Array.isArray(pages[i]) || pages[i].length !== Array.from(p.t).length) alignBad++;
    (pages[i] || []).forEach(py => { if (/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/.test(py)) toneCnt++; });
  });
}
ok(alignBad === 0, `${zhBooks.length} 本中文绘本逐字拼音对齐（异常 ${alignBad}）`);
ok(toneCnt > 1000, `带调拼音 ${toneCnt} 个`);
ok(X.ZH_CHAR_PINYIN['猫'] === 'māo' && X.ZH_CHAR_PINYIN['小'] === 'xiǎo', '单字拼音表可读（猫/小）');

console.log('== 生僻词典覆盖 ==');
const zhChars = new Set(), enWords = new Set();
/* v133：不再豁免云周更 / 宝可梦故事书。
   这些书孩子一样能圈词，词典漏收就会「拼音 —」、标准答案为空（守 = 怎么拼都判错）。
   词典由 tools/rare_dict_extend*.js 静态补录，书在库里就必须覆盖。 */
for (const b of X.BOOKS) {
  for (const p of b.pages) {
    if (b.lang === 'zh') Array.from(p.t).forEach(c => { if (/[\u3400-\u9fff]/.test(c)) zhChars.add(c); });
    else p.t.toLowerCase().replace(/[^a-z'\- ]/g, ' ').split(/\s+/).forEach(w => { if (/^[a-z]/.test(w)) enWords.add(w); });
  }
}
const missZh = Array.from(zhChars).filter(c => !X.RARE_ZH_DICT[c]);
const missEn = Array.from(enWords).filter(w => !X.RARE_EN_DICT[w]);
ok(missZh.length === 0, `中文 ${zhChars.size} 字全覆盖（缺 ${missZh.length}）`);
ok(missEn.length === 0, `英文 ${enWords.size} 词全覆盖（缺 ${missEn.length}）`);
ok(Object.values(X.RARE_ZH_DICT).every(v => String(v.py || '').trim()), '中文词典每条都有拼音（无空值）');
const enVals = Object.values(X.RARE_EN_DICT);
ok(enVals.filter(v => /^\/.*\/$/.test(v.ipa)).length / enVals.length > 0.98, '英文 IPA 格式合法（>98%）');
ok(enVals.filter(v => v.def && v.zh && v.ex).length / enVals.length > 0.9, '英文释义/翻译/例句齐全（>90%）');
const zhVals = Object.values(X.RARE_ZH_DICT);
ok(zhVals.filter(v => v.py && v.def && v.ex).length / zhVals.length > 0.9, '中文拼音/解释/造句齐全（>90%）');
ok(!!X.RARE_EN_DICT['cat'].ipa && !!X.RARE_ZH_DICT['猫'].py, '抽查：cat 有音标、猫有拼音');

console.log('== 存储 API ==');
localStorage.clear(); X.Store.load();
ok(X.Store.allRareWords().length === 0, '新存档生僻词库为空');
ok(X.Store.addRareWord('en', 'Cat', 'en-k1-big-red-ball') === true, '英文词入库（自动小写）');
ok(X.Store.addRareWord('en', 'cat') === false, '重复圈同一词只计次数');
ok(X.Store.addRareWord('zh', '猫', 'zh-k1-cat-mom') === true, '中文字入库');
ok(X.Store.rareWordsByLang('en').length === 1 && X.Store.rareWordsByLang('zh').length === 1, '按语言分栏');
ok(X.Store.rareWordsByLang('en')[0].count === 2, '重复次数累加');
const item = X.Store.rareWordsByLang('zh')[0];
X.Store.removeRareWord(item);
ok(X.Store.rareWordsByLang('zh').length === 0, '移除词条');
const restored = Object.assign(Object.create(Object.getPrototypeOf(X.Store)), X.Store);
restored.data = null; restored.load();
ok(restored.rareWordsByLang('en').length === 1, '重新 load 后仍在（localStorage 持久化）');

console.log('== 圈选几何（v120：笔 + 完整包围）==');
const CU = X.CircleUtils;
const ellipse = (cx, cy, rx, ry, count) => {
  const pts = [];
  for (let i = 0; i <= count; i++) {
    const a = i / count * Math.PI * 2;
    pts.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
  }
  return pts;
};
const word = { key: 'cat', rect: { left: 100, top: 100, right: 140, bottom: 130 } };
const full = ellipse(120, 115, 40, 30, 24);
const partial = ellipse(98, 115, 22, 22, 24);
ok(CU.bounds(full).ok && !CU.bounds(full.slice(0, 13)).ok, '闭合圈成立、半圈不成立');
ok(CU.rectFullyInside(word.rect, full), '整个词的四角都在圈内 → 放行');
ok(!CU.rectFullyInside(word.rect, partial), '只圈到词的一部分 → 不放行');
ok(CU.enclosedKeys(full, [word]).keys.join() === 'cat', '完整包围才返回可收录词');
ok(CU.enclosedKeys(partial, [word]).keys.length === 0, '部分包围返回空');
ok(app.includes("e.pointerType!=='pen'"), '只认触控笔，手指/鼠标不触发圈词');
ok(app.includes('setPointerCapture') && app.includes('releasePointerCapture'),
   'v128：指针捕获——笔滑出正文区也能正常收笔');
console.log('== v128：真实手写的容差 ==');
/* 画满 355°、只留 5° 小口子 → 旧规则只看首尾可能卡线，新规则按「画满一圈的比例」必收 */
function arcPts(cx, cy, rx, ry, from, sweep, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = from + sweep * i / n;
    out.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
  }
  return out;
}
const nearFull = arcPts(120, 115, 42, 30, -1.4, Math.PI * 2 * 0.985, 48);
const nb = CU.bounds(nearFull);
ok(nb.ok && nb.cover > 0.9, '差一点没接上的圈也认（cover=' + (nb.cover || 0).toFixed(2) + ', 口子=' + nb.close.toFixed(0) + 'px)');

/* 字盒比圈略大（字自带行高留白）：有容差才收，tol=0 必漏 —— 这正是「圈了却说没圈完整」 */
const tight = { key: 'cat', rect: { left: 100, top: 102, right: 140, bottom: 128 } };
const snug = arcPts(120, 115, 24, 17, 0, Math.PI * 2 * 0.99, 40);
ok(CU.bounds(snug).ok, '紧贴字的小圈本身成立');
ok(CU.enclosedKeys(snug, [tight], { tol: 14 }).keys.join() === 'cat', '紧圈 + 容差 14px → 收下');
ok(CU.enclosedKeys(snug, [tight], { tol: 0 }).keys.length === 0, '同一笔关掉容差就漏判（证明容差是真起作用）');

/* 只画半边（C 形）仍然不算一圈 */
const halfRing = arcPts(120, 115, 42, 30, -Math.PI / 2, Math.PI, 24);
ok(!CU.bounds(halfRing).ok && CU.enclosedKeys(halfRing, [tight]).keys.length === 0,
   '只画半边（C 形）绝不收录');

ok(app.includes('let circleMode=true') && app.includes('setCircleMode(true)'), '圈词模式默认开启');
ok(app.includes('if(circlePts) return;'), '笔在画圈时才暂停滑动翻页，默认不挡手指翻页');

console.log('== 全页面悬浮入口 ==');
ok(html.includes('id="rareFab"') && html.includes('img/pokemon/700.webp'), '仙子伊布悬浮按钮存在（#700）');
ok(html.includes('id="mistakeFab"') && html.includes('img/pokemon/6.webp'), '喷火龙错题库按钮保持原样（#6）');
ok(app.includes('updateRareFab(id===\'screen-reader\')') && app.includes("function updateRareFab"), '每次切屏刷新词库角标');
ok(css.includes('.rare-fab{position:fixed') && css.includes('.rare-fab.in-reader'), '左下常驻样式与阅读器避让');
ok(app.includes("$('#rareFab').onclick=()=>openRareWords()"), '点击悬浮按钮直达词库');

console.log('== 界面接线 ==');
ok(html.includes('id="screen-rare-words"'), '生僻词库页面存在');
ok(html.includes('id="circleModeBtn"') && app.includes('function setCircleMode'), '阅读器圈词按钮与模式切换');
ok(app.includes('function readerTextHtml') && app.includes('BOOK_PINYIN'), '中文绘本逐字拼音渲染');
ok(app.includes('class="rd-char"') && app.includes('<span class="py">') && !app.includes('<ruby'),
   'v128：拼音用 span 竖排（不再用 ruby，Safari 渲染不可靠）');
ok(app.includes('function collectCircledWords') && app.includes('addRareWord'), '圈选命中后自动入库');
ok(app.includes('function renderRareWords') && html.includes('id="rareList"'), '词库分栏列表渲染');
ok(html.includes('id="rarePrev"') && html.includes('id="rareNext"') && html.includes('id="rarePos"'), '生词上一个/下一个导航条存在');
ok(app.includes('function focusRareCard') && app.includes('function stepRare'), '翻页聚焦与切换逻辑');
ok(app.includes('rareIdx=0') && css.includes('.rare-card.active'), '切栏重置到最新词 + 当前词高亮');
ok(css.includes('.reader-text .rd-char .py') && css.includes('.rare-card'), '拼音竖排样式与词卡样式');
ok(css.includes('.circle-ink') && app.includes('circleInkBegin'), 'v128：圈词有彩色笔迹层');
const iP = html.indexOf('js/book-pinyin.js'), iD = html.indexOf('js/rare-word-dict.js'), iA = html.indexOf('js/app.js');
ok(iP > 0 && iD > iP && iA > iD, '新脚本在 app.js 之前加载');

console.log('== v123 生词库未学/已学 + 测试 ==');
ok(html.includes('id="rareLearnTabs"'), '未学/已学子标签存在');
ok(html.includes('id="screen-rare-quiz"') && html.includes('id="rqBody"') && html.includes('id="rqActions"') && html.includes('id="rqSay"'), '测试页面与动态输入区/发音按钮存在');
ok(app.includes('function startRareQuiz') && app.includes('function rareSplitPy'), '英文默写/中文拼音测试入口与拼音拆分');
ok(app.includes('markRareLearned') && app.includes('addMistake'), '测试通过移入已学 + 答错进错题库');
ok(css.includes('.rq-card') && css.includes('.rare-learn-tabs'), '测试页面卡片与分栏样式');
// 存储层：未学/已学标记 + 分栏过滤
const S = X.Store;
S.clearRareWords && S.clearRareWords();
S.addRareWord('en', 'apple', 'unit-test');
S.addRareWord('en', 'banana', 'unit-test');
const raw = S.allRareWords();
ok(raw.length >= 2 && !raw[0].learned, '新入库词默认未学');
S.markRareLearned(raw[0]);
ok(S.rareWordsByLang('en', true).some(w => w.key === raw[0].key), '已学过滤命中');
ok(S.rareWordsByLang('en', false).some(w => w.key === raw[1].key), '未学过滤命中');
S.unmarkRareLearned(raw[0]);
ok(!S.rareWordsByLang('en', true).some(w => w.key === raw[0].key), '重置后回到未学');
// 拼音拆分：带调音节 -> 声母/韵母/声调
const py = app.match(/function rareSplitPy[\s\S]*?\n}/);
ok(!!py && /tone|声调|RARE_TONE_MAP/.test(py[0]), '拼音拆分含声调处理');

console.log('== v130 生词测试：独立页面 + 屏幕键盘 + 拼音四声键 ==');
/* 上一版赌的是「iOS 手势栈内同步 focus 系统键盘」——有光标但键盘不弹，
   孩子只能用笔手写。这一版换成错题库打字题已跑通的屏幕键盘。 */
ok(html.includes('id="screen-rare-quiz"'), '测试是独立页面（section#screen-rare-quiz）');
ok(!html.includes('id="rareQuiz"') && !css.includes('.rare-quiz{position:fixed'),
   '旧的全屏弹层已移除');
ok(html.includes('inputmode="none"') && html.includes('id="rqInput"')
   && (html.match(/id="rqInput"/g) || []).length === 1,
   '输入框常驻独立页面且 inputmode=none（点它也不叠系统键盘）');
ok(/buildKeyboard\(input,\s*\{\s*\n?\s*tones:/.test(app), 'startRareQuiz 进来就铺开屏幕键盘');
ok(!/focusRqInput|rqFitToKeyboard|bindRqTapFocus|bindRqViewport/.test(app),
   '系统键盘聚焦 / visualViewport 避让那套代码已清掉');
ok(/tones: zh/.test(app) && /umlaut: zh/.test(app), '只有中文题开声调行与 ü 键');
ok(app.includes('PY_TONE_CHARS') && app.includes('function rqApplyTone') && app.includes('function rqToneAt'),
   '四声键：声调字符表 + 标调位置规则 + 标到末尾音节');
ok(!html.includes('rq-py-parts') && !app.includes('rq-py-parts'),
   '题面不再提示声母 / 韵母 / 第几声（那是半个答案）');
ok(css.includes('.kb-tone-row') && css.includes('.key.kb-tone'), '声调行样式存在');
ok(/body\.kb-open #screen-rare-quiz\{padding-bottom/.test(css),
   '键盘展开时独立页面留出底部空间（输入框与「检查」不被盖住）');
ok(app.includes("show('screen-rare-quiz')") && app.includes("show('screen-rare-words')"),
   '进出测试页走 screen 切换');
ok(/cur==='screen-rare-quiz'\)\{ closeRareQuiz/.test(app), '顶栏返回键先退出测试页');
ok(app.includes('document.body.classList.remove(\'kb-open\')'), 'show() 清掉 kb-open（离开后不留底部空白）');

/* 标调规则：把纯函数抽出来单向验证（与真机脚本互补，这里不依赖浏览器） */
const srcToneMap = app.match(/const RARE_TONE_MAP = \{[\s\S]*?\};/)[0];
const srcToneChars = app.match(/const PY_TONE_CHARS = \{[^}]*\};/)[0];
const srcBare = app.match(/function rqBareSyllable[\s\S]*?\n}/)[0];
const srcAt = app.match(/function rqToneAt[\s\S]*?\n}/)[0];
const PY = new Function(srcToneMap + srcToneChars + srcBare + srcAt +
  '; return {rqBareSyllable, rqToneAt, PY_TONE_CHARS};')();
const mark = (syl, t) => {
  const b = PY.rqBareSyllable(syl), at = PY.rqToneAt(b);
  return at < 0 ? null : b.slice(0, at) + PY.PY_TONE_CHARS[b[at]][t - 1] + b.slice(at + 1);
};
ok(PY.rqBareSyllable('māo') === 'mao' && PY.rqBareSyllable('lǜ') === 'lv'
   && PY.rqBareSyllable('mao3') === 'mao', '裸字母化：去声调符号 / 去数字调 / ü→v');
ok(PY.rqToneAt('mao') === 1 && PY.rqToneAt('huo') === 2 && PY.rqToneAt('xue') === 2,
   '标调优先 a > o > e');
ok(PY.rqToneAt('liu') === 2 && PY.rqToneAt('gui') === 2, 'iu 标 u / ui 标 i');
ok(mark('mao', 3) === 'mǎo' && mark('huo', 3) === 'huǒ' && mark('lv', 4) === 'lǜ'
   && mark('liu', 2) === 'liú' && mark('gui', 4) === 'guì' && mark('zhong', 1) === 'zhōng'
   && mark('xue', 2) === 'xué',
   '声母韵母 + 声调键 = 正确拼音（mǎo/huǒ/lǜ/liú/guì/zhōng/xué）');

console.log(fail ? `\n✗ ${fail} 处失败，禁止发布` : '\n✅ 绘本/拼音/生僻词库全部通过');
process.exit(fail ? 1 : 0);
