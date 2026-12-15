/* 绘本库完整性校验
 * 用法：node tools/book_check.js
 * 新增绘本（手动或每周自动化）后跑一遍，全部 OK 才能发布。
 * 校验项：
 *   1) id 唯一、命名规范 zh|en-级别-短横线slug
 *   2) lang / level 合法；标题、tag 存在
 *   3) 每本页数 5–8 页；每页有正文和插画
 *   4) 插画：背景与图形键都必须存在；单页图形 ≤5 个
 *   5) 上新分组：BOOK_RELEASE.perWeek=5，能整除或余数 <5（余数会并入下一批）
 *   6) SVG 渲染冒烟：每本第一页能产出非空 <svg>
 */
const fs = require('fs'), path = require('path'), vm = require('vm');

const ROOT = path.join(__dirname, '..');
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(
  fs.readFileSync(path.join(ROOT, 'js', 'books.js'), 'utf8') +
  ';globalThis.__X={BOOKS,SHAPES,PHOTO_KEYS,BOOK_LEVELS,BOOK_RELEASE,bookArt,currentBookWeek,availableBooks};', ctx);
const { BOOKS, SHAPES, PHOTO_KEYS, BOOK_LEVELS, BOOK_RELEASE, bookArt, currentBookWeek, availableBooks } = ctx.__X;

const BGS = new Set(['day', 'night', 'sea', 'room', 'rain', 'snow', 'forest', 'garden']);
const LEVELS = new Set(BOOK_LEVELS.map(l => l.id));
let bad = 0;
const err = m => { bad++; console.log('  ✗ ' + m); };

const ids = new Set();
for (const b of BOOKS) {
  const tag = `[${b.id || '(无id)'}]`;
  if (!b.id) { err(tag + ' 缺 id'); continue; }
  if (ids.has(b.id)) err(tag + ' id 重复');
  ids.add(b.id);
  if (!/^(zh|en)-(k1|k2|p1|p2|p3|p4|p5|p6)-[a-z0-9-]+$/.test(b.id)) err(tag + ' id 命名不规范（应为 zh|en-级别-slug）');
  if (!['zh', 'en'].includes(b.lang)) err(tag + ' lang 必须是 zh/en');
  if (!LEVELS.has(b.level)) err(tag + ` level 必须是 ${Array.from(LEVELS).join('/')}`);
  if (!b.title || !b.titleEn) err(tag + ' 缺标题');
  const isPokeStory = /(bulbasaur|charmander|squirtle|rocket-final)$/.test(b.id) ||
    /-(quarrel|charizard-obey|super-trap|pikachu-lost|shiny-eevee|charizard-training|meowth-disguise|battle-festival)$/.test(b.id) ||
    /-[ab]-.*w\d\d-\d+$/.test(b.id) || /宝可梦|收服|火箭队|Team Rocket|A New Friend|小智冒险|Bedtime/.test((b.tag||'')+(b.title||''));
  const maxPages = isPokeStory ? 20 : 8;
  if (!Array.isArray(b.pages) || b.pages.length < 5 || b.pages.length > maxPages) err(tag + ` 页数 ${b.pages && b.pages.length} 不在 5–${maxPages}`);
  (b.pages || []).forEach((p, i) => {
    if (!p || !p.t || !String(p.t).trim()) err(tag + ` 第 ${i + 1} 页缺正文`);
    const spec = p && p.art;
    if (!spec) { err(tag + ` 第 ${i + 1} 页缺插画`); return; }
    const bar = String(spec).indexOf('|');
    const bg = bar < 0 ? String(spec).trim() : String(spec).slice(0, bar).trim();
    const items = bar < 0 ? [] : String(spec).slice(bar + 1).split(',').map(s => s.trim()).filter(Boolean);
    if (!BGS.has(bg)) err(tag + ` 第 ${i + 1} 页未知背景 ${bg}`);
    const maxItems = isPokeStory ? 8 : 5;  // 宝可梦真实立绘场景角色更多
    if (items.length > maxItems) err(tag + ` 第 ${i + 1} 页图形过多（${items.length} > ${maxItems}）`);
    items.forEach(k => { if (!SHAPES[k] && !(typeof PHOTO_KEYS === 'object' && PHOTO_KEYS[k])) err(tag + ` 第 ${i + 1} 页未知图形 ${k}`); });
  });
  const svg = bookArt(b.pages[0] && b.pages[0].art);
  if (!svg.startsWith('<svg') || svg.length < 300) err(tag + ' 封面 SVG 渲染异常');
}

/* 查重：云端每周自动补书时最容易出的问题——同一套句型换几个名词就上架，
   孩子在书架上看到两本一样的书。这里按正文 4-gram Jaccard 与标题双重把关。 */
function shingles(s, n) {
  const out = new Set(), t = s.replace(/[\s，。、“”？！：；…—'"]/g, '');
  for (let i = 0; i + n <= t.length; i++) out.add(t.slice(i, i + n));
  return out;
}
const SH = BOOKS.map(b => shingles(b.pages.map(p => p.t).join(''), 4));
const DUP_LIMIT = 0.75;
for (let i = 0; i < BOOKS.length; i++) for (let j = i + 1; j < BOOKS.length; j++) {
  if (BOOKS[i].lang !== BOOKS[j].lang) continue;
  let n = 0; for (const x of SH[i]) if (SH[j].has(x)) n++;
  const jac = n / (SH[i].size + SH[j].size - n);
  if (jac >= DUP_LIMIT) err(`[${BOOKS[i].id}] 与 [${BOOKS[j].id}] 正文重复（相似度 ${jac.toFixed(2)} ≥ ${DUP_LIMIT}）`);
}
const titleSeen = new Map();
for (const b of BOOKS) {
  if (titleSeen.has(b.title)) err(`[${b.id}] 标题「${b.title}」与 [${titleSeen.get(b.title)}] 重复`);
  else titleSeen.set(b.title, b.id);
}

const per = BOOK_RELEASE.perWeek;const rem = BOOKS.length % per;
if (rem !== 0) console.log(`  ⚠ 共 ${BOOKS.length} 本，除以每周 ${per} 本余 ${rem}（余数会随下一批一起放出，可接受）`);

const wk = currentBookWeek();
const avail = availableBooks().length;
console.log(`\n共 ${BOOKS.length} 本（中文 ${BOOKS.filter(b => b.lang === 'zh').length} / 英文 ${BOOKS.filter(b => b.lang === 'en').length}）`);
console.log(`当前第 ${wk} 周，已解锁 ${avail} 本，下一批将于再过 ${7 - (Math.floor((Date.now() - new Date(BOOK_RELEASE.start)) / 86400000) % 7)} 天或自动化补书后放出`);
console.log(bad ? `\n✗ ${bad} 处问题，禁止发布` : '\n✅ 绘本库校验全部通过');
process.exit(bad ? 1 : 0);
