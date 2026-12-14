#!/usr/bin/env node
/* 绘本去重（v129）· 一次性修数据 + 可复查
 *
 *   node tools/book_dedupe.js --dry    # 只报告，不改文件
 *   node tools/book_dedupe.js          # 写入 js/books.js
 *
 * 为什么要有这一步：
 *   每周云端 cron 往 RAW_BOOKS 里 +5 本，用的是同一套句型模板，
 *   结果清单里出现了「同一本书两个封面」和「标题写小熊、正文是小猫」。
 *   这里做三件事：
 *     1) 删掉正文几乎相同（4-gram Jaccard ≥0.80）的重复本，每组留一本；
 *     2) 把标题改成与正文一致（标题写小熊/正文写小猫这类）；
 *     3) 打印删改清单，便于对照 —— 之后由 book_check.js 的查重项守住不再回流。
 */
const fs = require('fs'), path = require('path'), vm = require('vm');

const ROOT = path.join(__dirname, '..');
const BOOKS_JS = path.join(ROOT, 'js', 'books.js');
const DRY = process.argv.includes('--dry');

/* ---- 1. 去重：每组保留一本，删掉其余 ---- */
/* 依据：正文 4-gram Jaccard ≥0.80（实测这 7 组都 ≥0.76，组内其余组合 <0.6），
   保留哪本按「先上架（seq 小）/ 页数更全 / 级别合适」取。 */
const REMOVE = [
  'zh-p2-2026w48-5',   // 与 zh-k2-2026w46-3 同题《小猫的小发现》，正文 0.85 相同
  'zh-k2-2026w49-3',   // 与 zh-k2-2026w47-3 同题《小熊的小发现》，正文 0.76 相同
  'en-p1-2026w48-4',   // 与 en-p1-2026w47-4 同题《Ben's Sunny Walk》，正文 0.91 相同
  'zh-k1-2026w49-1',   // 与 zh-k2-2026w48-3 同题《小兔子的小发现》，正文 0.81 相同
  'zh-p2-2026w50-5',   // 与 zh-p2-2026w49-5 同题《小熊的一天》，正文 0.85 相同
  'zh-p1-b-gastly-2026w51-4',    // 与 zh-p1-b-bulbasaur-2026w51-3 同题《火箭队又来了》，正文 0.98 相同
  'en-p1-b-rattata-2026w51-8',   // 与 en-p1-b-squirtle-2026w51-7 同题《Team Rocket Strikes Again》，正文 0.92 相同
];

/* ---- 2. 改标题：标题与正文主角/物件对齐（正文不动） ---- */
const RETITLE = {
  'zh-k1-2026w46-1': ['小猫和球', 'The Cat and the Ball'],
  'zh-k2-2026w46-3': ['小猫和雨伞', 'The Cat and the Umbrella'],
  'zh-p2-2026w46-5': ['小狗和小兔', 'The Dog and the Rabbit'],
  'zh-k1-2026w47-1': ['雪天的小猫', 'The Cat in the Snow'],
  'zh-k2-2026w47-3': ['云朵和小兔', 'The Cloud and the Rabbit'],
  'zh-p2-2026w47-5': ['雨天的大树', 'The Big Tree in the Rain'],
  'zh-k1-2026w48-1': ['雨伞和小鱼', 'The Umbrella and the Fish'],
  'zh-k2-2026w48-3': ['小鸟和小鱼', 'The Bird and the Fish'],
  'zh-p2-2026w49-5': ['晚上的小狗', 'The Dog at Night'],
  'zh-k1-2026w50-1': ['花朵和小鸟', 'The Flower and the Bird'],
  'zh-k2-2026w50-3': ['夜里的小鸟', 'The Bird at Night'],
  'en-k1-2026w46-2': ['Ben and the Moon', '本和月亮'],
  'en-p1-2026w46-4': ['Rex and the Red Ball', '雷克斯和红球'],
  'en-k1-2026w47-2': ['Ella and the Little Bug', '艾拉和小虫子'],
  'en-p1-2026w47-4': ['Ella and the Rabbit', '艾拉和小兔'],
  'en-k1-2026w48-2': ['Nina and the Little Car', '妮娜和小汽车'],
  'en-k1-2026w49-2': ['Tom and the Kite', '汤姆和风筝'],
  'en-p1-2026w49-4': ['Nina at the Sea', '妮娜在海边'],
  'en-k1-2026w50-2': ['Sue and the Duck', '苏和小鸭'],
  'en-p1-2026w50-4': ['Lily and the Star', '莉莉和星星'],
};

/* ---------------------------------------------------------------
   文本级手术：按 id 定位对象块（大括号配对），整块删除或改字段。
   不做全文件重新序列化 —— 保住注释、缩进和人工排版。
   --------------------------------------------------------------- */
let src = fs.readFileSync(BOOKS_JS, 'utf8');

function blockRange(id) {
  const marks = ['"id": "' + id + '"', "id: '" + id + "'", 'id:"' + id + '"'];
  let at = -1;
  for (const m of marks) { at = src.indexOf(m); if (at >= 0) break; }
  if (at < 0) return null;
  // 往回找这一项的起始 '{'
  let start = src.lastIndexOf('{', at);
  if (start < 0) return null;
  // 从 start 做大括号配对（跳过字符串内的括号）
  let depth = 0, i = start, inQ = false, q = '';
  for (; i < src.length; i++) {
    const c = src[i];
    if (inQ) {
      if (c === '\\') { i++; continue; }
      if (c === q) inQ = false;
      continue;
    }
    if (c === '"' || c === "'") { inQ = true; q = c; continue; }
    if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') { depth--; if (depth === 0) { i++; break; } }
  }
  let end = i;
  // 连同行尾逗号和空白一起吞掉
  while (end < src.length && /[\s,]/.test(src[end])) end++;
  return [start, end];
}

const removed = [];
for (const id of REMOVE) {
  const r = blockRange(id);
  if (!r) { console.log('  ⚠ 找不到 ' + id + '（可能已删过）'); continue; }
  removed.push(id);
  if (!DRY) src = src.slice(0, r[0]) + src.slice(r[1]);
}

const retitled = [];
for (const [id, [zhTitle, enTitle]] of Object.entries(RETITLE)) {
  const r = blockRange(id);
  if (!r) { console.log('  ⚠ 找不到 ' + id); continue; }
  let block = src.slice(r[0], r[1]);
  const zhRe = /("title":\s*")([^"]*)(")/;
  const enRe = /("titleEn":\s*")([^"]*)(")/;
  if (!zhRe.test(block) || !enRe.test(block)) { console.log('  ⚠ ' + id + ' 标题字段格式非预期，跳过'); continue; }
  block = block.replace(zhRe, (m, a, _o, c) => a + zhTitle + c)
               .replace(enRe, (m, a, _o, c) => a + enTitle + c);
  retitled.push(id + ' → ' + zhTitle);
  if (!DRY) src = src.slice(0, r[0]) + block + src.slice(r[1]);
}

if (!DRY) fs.writeFileSync(BOOKS_JS, src);

/* ---- 3. 复核 ---- */
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(BOOKS_JS, 'utf8') + ';globalThis.__B=BOOKS;', ctx);
const B = ctx.__B;

function shingles(s, n) {
  const out = new Set(), t = s.replace(/[\s，。、“”？！：；…—'"]/g, '');
  for (let i = 0; i + n <= t.length; i++) out.add(t.slice(i, i + n));
  return out;
}
const S = B.map(b => shingles(b.pages.map(p => p.t).join(''), 4));
const near = [];
for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
  if (B[i].lang !== B[j].lang) continue;
  let n = 0; for (const x of S[i]) if (S[j].has(x)) n++;
  const jac = n / (S[i].size + S[j].size - n);
  if (jac >= 0.75) near.push(jac.toFixed(3) + '  ' + B[i].id + '  ||  ' + B[j].id);
}
const titleDup = {};
B.forEach(b => { (titleDup[b.title] = titleDup[b.title] || []).push(b.id); });

console.log(`\n删除 ${removed.length} 本：\n  ` + removed.join('\n  '));
console.log(`\n改标题 ${retitled.length} 本：\n  ` + retitled.join('\n  '));
console.log(`\n现存 ${B.length} 本（中文 ${B.filter(b => b.lang === 'zh').length} / 英文 ${B.filter(b => b.lang === 'en').length}）`);
console.log('残留 ≥0.75 近似重复：' + (near.length ? '\n  ' + near.join('\n  ') : '无'));
const td = Object.entries(titleDup).filter(([, v]) => v.length > 1);
console.log('残留同名：' + (td.length ? '\n  ' + td.map(([t, v]) => t + ' → ' + v.join(',')).join('\n  ') : '无'));
if (DRY) console.log('\n（--dry 预览，未写入）');
process.exit(near.length || td.length ? 1 : 0);
