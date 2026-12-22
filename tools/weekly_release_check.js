#!/usr/bin/env node
/* =========================================================
   周更流水线回归（weekly_release / weekly_poke_books）
   ---------------------------------------------------------
   1) 单测 findBooksEnd：兼容 `\n];` 与 `\n  ];` 两种数组结尾
   2) 端到端：在临时副本上跑完整 weekly_release.js
      · 追加 5 篇短文 + 8 本绘本
      · sw / package / cloud-config 三处版本同步 +1
      · read_check / book_check 通过、语法正确
      · 二次运行幂等跳过，文件不再变化
   背景：2026-12-21 GitHub Actions 因 books.js 结尾带缩进找不到
   RAW_BOOKS 而失败（邮件：Run failed: PokeLearn weekly release）。
   ========================================================= */
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const { findBooksEnd, weekTag } = require(path.join(ROOT, 'tools', 'weekly_poke_books.js'));

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; console.log('  ❌ ' + name + (extra ? ' → ' + extra : '')); }
}
function read(p) { return fs.readFileSync(p, 'utf8'); }
function versionOf(sw) { const m = sw.match(/pokelearn-v(\d+)/); return m ? Number(m[1]) : -1; }

/* ---------- 1. 单测数组结束标记 ---------- */
console.log('【1】RAW_BOOKS 结束标记定位');
const PLAIN = 'const RAW_BOOKS = [\n  { id:"a" }\n];\nconst BOOKS = RAW_BOOKS;';
const INDENT = 'const RAW_BOOKS = [\n  { id:"a" }\n  ];\nconst BOOKS = RAW_BOOKS;';
const TAB = 'const RAW_BOOKS = [\n  { id:"a" }\n\t];\nconst BOOKS = RAW_BOOKS;';
ok('无缩进结尾 \\n]; 可定位', findBooksEnd(PLAIN) > 0 && PLAIN[findBooksEnd(PLAIN)] === '\n');
ok('两空格结尾 \\n  ]; 可定位（GitHub Actions 失败原因）',
  findBooksEnd(INDENT) > 0 && INDENT.slice(findBooksEnd(INDENT)).startsWith('\n  ];'));
ok('Tab 缩进结尾可定位', findBooksEnd(TAB) > 0 && TAB.slice(findBooksEnd(TAB)).startsWith('\n\t];'));
ok('缺结束标记返回 -1', findBooksEnd('const RAW_BOOKS = [\n  { id:"a" }\n') === -1);
ok('缺数组声明返回 -1', findBooksEnd('const BOOKS = [];') === -1);
const real = read(path.join(ROOT, 'js', 'books.js'));
const realClose = findBooksEnd(real);
ok('真实 books.js 能定位且确实指向 ];',
  realClose > 0 && real.slice(realClose).trimStart().startsWith('];'),
  'close=' + realClose);
ok('真实 books.js 结尾为带缩进写法（回归样本）', /\n[ \t]*\];/.test(real.slice(realClose)));

/* ---------- 2. 端到端：临时副本跑完整周更 ---------- */
console.log('【2】端到端周更（临时副本）');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pokelearn_weekly_'));
const IGNORE = new Set(['.git', 'node_modules', 'desktop', 'audio', 'img', 'PokeLearnCloud', '.workbuddy']);
fs.cpSync(ROOT, tmp, {
  recursive: true,
  filter: src => {
    if (src === ROOT) return true;
    const first = path.relative(ROOT, src).split(path.sep)[0];
    return !IGNORE.has(first);
  }
});
const run = (args, cwd) => execFileSync(process.execPath, args, { cwd: cwd || tmp, encoding: 'utf8' });
const TAG = weekTag(new Date());
/* 从 git 历史取「当周内容入库前」的版本作为测试基线：
   周更成功后仓库里已经有当周条目，直接跑会命中幂等跳过，测不到真正的追加与查重。 */
function baseVersion(rel, tag) {
  const commits = execFileSync('git', ['log', '--format=%H', '--', rel], { cwd: ROOT, encoding: 'utf8' })
    .trim().split('\n').filter(Boolean);
  for (const c of commits) {
    const content = execFileSync('git', ['show', `${c}:${rel}`],
      { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    if (!content.includes(tag)) return content;
  }
  throw new Error(`找不到 ${rel} 在 ${tag} 入库前的基线版本`);
}
fs.writeFileSync(path.join(tmp, 'js', 'books.js'), baseVersion('js/books.js', `-${TAG}-`), 'utf8');
fs.writeFileSync(path.join(tmp, 'js', 'read-passages.js'), baseVersion('js/read-passages.js', `rp-${TAG}-`), 'utf8');
const beforeV = versionOf(read(path.join(tmp, 'sw.js')));
const firstOut = run(['tools/weekly_release.js']);
ok('weekly_release.js 首次运行成功', /云端上新完成/.test(firstOut), firstOut.slice(-300));
const books1 = read(path.join(tmp, 'js', 'books.js'));
const read1 = read(path.join(tmp, 'js', 'read-passages.js'));
ok(`新增 8 本周更绘本（${TAG}）`, (books1.match(new RegExp('-' + TAG + '-', 'g')) || []).length === 8);
ok(`新增 5 篇短文（${TAG}）`, (read1.match(new RegExp('rp-' + TAG + '-', 'g')) || []).length === 5);
ok('sw / package / cloud-config 版本同步 +1',
  versionOf(read(path.join(tmp, 'sw.js'))) === beforeV + 1 &&
  new RegExp('"version":\\s*"' + (beforeV + 1) + '\\.0\\.0"').test(read(path.join(tmp, 'package.json'))) &&
  new RegExp("POKELEARN_BUILD\\s*=\\s*'v" + (beforeV + 1) + "\\b").test(read(path.join(tmp, 'js', 'cloud-config.js'))));
ok('新 books.js 语法正确', (() => { try { run(['--check', 'js/books.js']); return true; } catch (e) { return false; } })());
ok('新 read-passages.js 语法正确', (() => { try { run(['--check', 'js/read-passages.js']); return true; } catch (e) { return false; } })());
ok('read_check 通过', /全部通过/.test(run(['tools/read_check.js'])));
ok('book_check 通过', /全部通过/.test(run(['tools/book_check.js'])));
const secondOut = run(['tools/weekly_release.js']);
ok('二次运行幂等跳过，不重复追加', /已上新，跳过（幂等）/.test(secondOut) &&
  read(path.join(tmp, 'js', 'books.js')) === books1 &&
  read(path.join(tmp, 'js', 'read-passages.js')) === read1);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n周更回归：${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
