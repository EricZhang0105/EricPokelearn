#!/usr/bin/env node
/* 绘本字表 / 词表提取（构建期用，不进 App）
 * 用法：node tools/book_vocab.js > tools/_dict_src/vocab.json
 * 输出：{ zh:{char:{n,books,examples}}, en:{word:{n,books,examples}}, books:[...] }
 * 只统计「孩子会在绘本里圈到」的正文，标题/tag 不计入。
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'books.js'), 'utf8') +
  ';globalThis.X={BOOKS};', ctx);
const BOOKS = ctx.X.BOOKS;

const zh = new Map(), en = new Map();
const bump = (map, k, b, ex) => {
  let e = map.get(k);
  if (!e) { e = { n: 0, books: [], examples: [] }; map.set(k, e); }
  e.n++;
  if (!e.books.includes(b)) e.books.push(b);
  if (e.examples.length < 12 && !e.examples.includes(ex)) e.examples.push(ex);
};
for (const b of BOOKS) {
  for (const p of b.pages) {
    const t = String(p.t || '').trim();
    if (b.lang === 'zh') {
      const chars = Array.from(t).filter(c => /[\u3400-\u9fff]/.test(c));
      for (const c of chars) bump(zh, c, b.id, t);
    } else {
      const words = t.toLowerCase().replace(/[^a-z'\- ]/g, ' ').split(/\s+/)
        .filter(w => w && /^[a-z]/.test(w));
      for (const w of words) bump(en, w, b.id, t);
    }
  }
}
const toObj = m => Object.fromEntries([...m].sort((a, b) =>
  b[1].n - a[1].n || (a[0] < b[0] ? -1 : 1)));
const out = {
  generated: 'book_vocab.js',
  books: BOOKS.map(b => ({ id: b.id, lang: b.lang, level: b.level, title: b.title,
    pages: b.pages.map(p => p.t) })),
  zh: toObj(zh), en: toObj(en)
};
process.stdout.write(JSON.stringify(out, null, 2));
