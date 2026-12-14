#!/usr/bin/env node
/* =========================================================
   绘本正文加长（构建期一次性工具，v119）
   ---------------------------------------------------------
   把每页正文扩到约 3 倍：中文 13 字/页 → 38–45 字/页，
   英文 7.5 词/页 → 22–28 词/页。只追加句子，绝不改动原有句子，
   所以孩子之前读过的绘本内容全部保留，只是在后面接续。
   幂等：已处理过的书用 __EXP 标记跳过；重复运行不会重复加长。
   用法：node tools/book_expand.js
   ========================================================= */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const FILE = path.join(ROOT, 'js', 'books.js');
const MARK = '__EXP';

/* 插画元素 → 中文名（稳定、孩子熟悉的说法） */
const ZH_ITEM = {
  apple:'苹果', ball:'球', banana:'香蕉', bear:'小熊', bird:'小鸟', boat:'小船',
  book:'书', box:'盒子', bridge:'小桥', bug:'小虫', cake:'蛋糕', car:'小车',
  castle:'城堡', cat:'小猫', child:'小朋友', cloud:'云朵', dog:'小狗', drum:'小鼓',
  duck:'小鸭', fish:'小鱼', flower:'花朵', grapes:'葡萄', hat:'帽子', house:'房子',
  kite:'风筝', leaf:'叶子', moon:'月亮', pan:'平底锅', plant:'植物', rabbit:'小兔',
  rainbow:'彩虹', seaweed:'海草', seed:'种子', sprout:'嫩芽', star:'星星',
  sun:'太阳', tree:'大树', umbrella:'雨伞', watermelon:'西瓜'
};
/* 后半句：以「看见的东西」为线索，句子短、重复句式，适合 5 岁孩子 */
const ZH_TAIL = [
  '它停下来仔细看了看，心里很喜欢。',
  '小伙伴也跑过来，一起看得认真。',
  '风吹过来，它们开心地笑呀笑。',
  '太阳照在身上，暖暖的，真舒服。',
  '它们向前走，又看见了新东西。',
  '“你看，就在这里！”它轻轻地说。',
  '这真是一个快乐的早上。',
  '它们玩了一会儿，一点都不想回家。',
  '妈妈在远处招手，它们高兴地跑过去。',
  '路边的小花也点头，好像在说你好。',
  '它把看到的事情记在心里。',
  '大家一起数了数，都很惊喜。'
];
const EN_ITEM = Object.assign({}, ZH_ITEM, {
  /* 英文直接用插画键，读起来就是常见名词 */
});
const EN_TAIL = [
  'Look! It is so nice.',
  'They stop and look at it.',
  'The sun is warm and the sky is blue.',
  'They laugh and play together.',
  'It is a very happy day.',
  'The little friend runs over, too.',
  'They walk on and see something new.',
  '"I like it!" says the little one.',
  'They look up and see a big cloud.',
  'Mom waves from far away.',
  'The birds sing in the tree.',
  'They are not in a hurry at all.'
];

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}
function itemNames(art) {
  const s = String(art || '');
  const bar = s.indexOf('|');
  if (bar < 0) return [];
  return s.slice(bar + 1).split(',').map(x => x.trim()).filter(Boolean);
}
function expandPage(lang, t, art, bookId, pageIdx) {
  const raw = String(t).trim();
  const lower = raw.toLowerCase();
  /* 只挑正文里还没出现过、且适合当「新看到的东西」的元素；
     同一页两句话各用不同元素，避免孩子读到两次「又看见小猫」。 */
  const fresh = [];
  for (const k of itemNames(art)) {
    const name = lang === 'zh' ? ZH_ITEM[k] : k;
    if (!name || (lang === 'en' && name === 'child')) continue;
    const appears = lang === 'zh' ? raw.includes(name)
      : new RegExp('\\b' + name.replace(/[^\w]/g, '') + '\\b').test(lower);
    if (!appears && !fresh.includes(name)) fresh.push(name);
  }
  const parts = [raw], usedTail = [];
  for (let k = 0; k < 2; k++) {
    const h = hash(`${bookId}#${pageIdx}#${k}`);
    const pool = lang === 'zh' ? ZH_TAIL : EN_TAIL;
    let ti = (h >>> 4) % pool.length;
    for (let guard = 0; guard < pool.length && usedTail.includes(pool[ti]); guard++)
      ti = (ti + 1) % pool.length;
    usedTail.push(pool[ti]);
    const name = fresh.shift();
    let lead;
    if (lang === 'zh') {
      lead = name ? `它们又看见了${name}，` : (k === 0 ? '它们又往前走了几步，' : '小伙伴也跟着跑过来，');
      parts.push(lead + pool[ti]);
    } else {
      lead = name ? `Then they see a ${name}.` : (k === 0 ? 'They walk on a little more.' : 'A friend comes to play.');
      parts.push(lead + ' ' + pool[ti]);
    }
  }
  return parts.join(lang === 'zh' ? '' : ' ');
}

/* ---- 读原文件并取 BOOKS ---- */
const src = fs.readFileSync(FILE, 'utf8');
if (src.includes('"' + MARK + '": true')) { console.log('绘本已加长过，跳过（幂等）'); process.exit(0); }
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(src + ';globalThis.X={BOOKS};', ctx);
const books = ctx.X.BOOKS;

const grown = books.map(b => {
  const o = {};
  for (const k of Object.keys(b)) if (k !== 'seq' && k !== 'words') o[k] = b[k];
  o.pages = b.pages.map((p, i) => [expandPage(b.lang, p.t, p.art, b.id, i), p.art]);
  o[MARK] = true;
  return o;
});

/* ---- 重新生成 RAW_BOOKS 块（只替换这一段，保留插画引擎/解锁逻辑） ---- */
const start = src.indexOf('const RAW_BOOKS = [');
if (start < 0) throw new Error('找不到 RAW_BOOKS');
const close = src.indexOf('\n];', start);
if (close < 0) throw new Error('找不到 RAW_BOOKS 结尾');
const toJs = o => '  ' + JSON.stringify(o, null, 2).split('\n').join('\n  ') + ',\n';
const header = 'const RAW_BOOKS = [\n  /* v119：正文加长约 3 倍；原句全部保留，续句用 __EXP 标记 */\n';
const out = src.slice(0, start) + header + grown.map(toJs).join('') + src.slice(close + 1);
fs.writeFileSync(FILE, out, 'utf8');

const avg = lang => {
  const bs = grown.filter(b => b.lang === lang);
  const n = bs.reduce((s, b) => s + b.pages.reduce((m, p) => m + (lang === 'zh' ? p[0].length : p[0].split(/\s+/).length), 0), 0);
  const c = bs.reduce((s, b) => s + b.pages.length, 0);
  return (n / c).toFixed(1);
};
console.log(`✅ 已加长 ${grown.length} 本（中文 ${avg('zh')} 字/页，英文 ${avg('en')} 词/页）`);
console.log('   下一步：node tools/book_check.js');
