#!/usr/bin/env node
/* 绘本正文重写（v129）· 把每周 cron 用同一句型生成的模板书改成各自的故事
 *
 *   node tools/book_rewrite_apply.js --dry
 *   node tools/book_rewrite_apply.js
 *
 * 输入 tools/book_rewrite_v129.json：{ bookId: {title, titleEn, pages:[正文...]} }
 * 只替换 title / titleEn / 每页正文，**插画键原样保留**（页数必须与现有一致，
 * 否则抛错不写文件）——这样插画不会因为改文字而错位。
 */
const fs = require('fs'), path = require('path'), vm = require('vm');

const ROOT = path.join(__dirname, '..');
const BOOKS_JS = path.join(ROOT, 'js', 'books.js');
const DATA = path.join(__dirname, 'book_rewrite_v129.json');
const DRY = process.argv.includes('--dry');

const plan = JSON.parse(fs.readFileSync(DATA, 'utf8'));
let src = fs.readFileSync(BOOKS_JS, 'utf8');

/* 当前书数据：页数与插画键 */
const ctx0 = { console }; ctx0.globalThis = ctx0; vm.createContext(ctx0);
vm.runInContext(src + ';globalThis.__B=RAW_BOOKS;', ctx0);
const CUR = {};
ctx0.__B.forEach(b => { CUR[b.id] = b; });

function blockRange(text, id) {
  const marks = ['"id": "' + id + '"', "id: '" + id + "'", 'id:"' + id + '"'];
  let at = -1;
  for (const m of marks) { at = text.indexOf(m); if (at >= 0) break; }
  if (at < 0) return null;
  const start = text.lastIndexOf('{', at);
  if (start < 0) return null;
  let depth = 0, i = start, inQ = false, q = '';
  for (; i < text.length; i++) {
    const c = text[i];
    if (inQ) { if (c === '\\') { i++; continue; } if (c === q) inQ = false; continue; }
    if (c === '"' || c === "'") { inQ = true; q = c; continue; }
    if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') { depth--; if (depth === 0) { i++; break; } }
  }
  return [start, i];
}

/* 在块内找 "pages": [ ... ] 并整体替换 */
function replacePages(block, texts, arts, indent) {
  const at = block.search(/(["']?)pages\1\s*:\s*\[/);
  if (at < 0) throw new Error('找不到 pages 字段');
  const open = block.indexOf('[', at);
  let depth = 0, i = open, inQ = false, q = '';
  for (; i < block.length; i++) {
    const c = block[i];
    if (inQ) { if (c === '\\') { i++; continue; } if (c === q) inQ = false; continue; }
    if (c === '"' || c === "'") { inQ = true; q = c; continue; }
    if (c === '[') depth++;
    else if (c === ']') { depth--; if (depth === 0) { i++; break; } }
  }
  const pad = indent + '  ', pad2 = pad + '  ', pad3 = pad2 + '  ';
  const body = texts.map((t, k) =>
    pad2 + '[\n' +
    pad3 + JSON.stringify(t) + ',\n' +
    pad3 + JSON.stringify(arts[k]) + '\n' +
    pad2 + ']'
  ).join(',\n');
  const out = '"pages": [\n' + body + '\n' + pad + ']';
  return block.slice(0, at) + out + block.slice(i);
}

const done = [], problems = [];
for (const [id, item] of Object.entries(plan)) {
  const cur = CUR[id];
  if (!cur) { problems.push(id + ' 不存在（可能已删）'); continue; }
  const arts = cur.pages.map(p => p[1]);
  if (item.pages.length !== arts.length) {
    problems.push(`${id} 页数不一致：现有 ${arts.length}，新稿 ${item.pages.length}`);
    continue;
  }
  const r = blockRange(src, id);
  if (!r) { problems.push(id + ' 找不到对象块'); continue; }
  let block = src.slice(r[0], r[1]);
  const lineStart = src.lastIndexOf('\n', r[0]) + 1;
  const indent = (src.slice(lineStart, r[0]).match(/^\s*/) || ['  '])[0] || '  ';

  block = block.replace(/("title":\s*")(?:[^"\\]|\\.)*(")/, (m, a, c) => a + JSON.stringify(item.title).slice(1, -1) + c);
  block = block.replace(/("titleEn":\s*")(?:[^"\\]|\\.)*(")/, (m, a, c) => a + JSON.stringify(item.titleEn).slice(1, -1) + c);
  block = replacePages(block, item.pages, arts, indent);

  src = src.slice(0, r[0]) + block + src.slice(r[1]);
  done.push(`${id} → 《${item.title}》 ${item.pages.length} 页`);
}

if (problems.length) {
  console.log('✗ 中止，未写入：\n  ' + problems.join('\n  '));
  process.exit(1);
}
if (!DRY) fs.writeFileSync(BOOKS_JS, src);

/* ---- 复核：页数、标题唯一、近似重复 ---- */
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
  if (jac >= 0.75) near.push(jac.toFixed(3) + '  ' + B[i].id + ' || ' + B[j].id);
}
const t = {}; B.forEach(b => { (t[b.title] = t[b.title] || []).push(b.id); });
const dupTitle = Object.entries(t).filter(([, v]) => v.length > 1);

console.log('重写 ' + done.length + ' 本：\n  ' + done.join('\n  '));
console.log('\n全库 ' + B.length + ' 本；近似重复 ≥0.75：' + (near.length ? '\n  ' + near.join('\n  ') : '无'));
console.log('同名：' + (dupTitle.length ? '\n  ' + dupTitle.map(([k, v]) => k + ' → ' + v.join(',')).join('\n  ') : '无'));
if (DRY) console.log('\n（--dry 预览，未写入）');
process.exit(near.length || dupTitle.length ? 1 : 0);
