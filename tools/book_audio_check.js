#!/usr/bin/env node
/* 绘本朗读音频校验（v129）· 发布前必跑
 *
 *   node tools/book_audio_check.js
 *
 * 校验项：
 *   1) js/book-audio.js 的清单能被解析，ext / ver 合法
 *   2) 清单里每本：页数 == BOOKS 页数，且每页文件存在、大小 > 800 字节
 *   3) 清单外的书（缺音频）会被 app 回退 TTS —— 打印覆盖率，不当作失败
 *   4) audio/books 下没有多余目录（删掉的书留下的孤儿目录要清）
 *   5) 抽一页用文件头判断格式真的是 m4a（ftyp）而不是 0 字节/HTML 错误页
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = path.resolve(__dirname, '..');

const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(
  fs.readFileSync(path.join(R, 'js', 'books.js'), 'utf8') + ';globalThis.B=BOOKS;', ctx);
vm.runInContext(
  fs.readFileSync(path.join(R, 'js', 'book-audio.js'), 'utf8') + ';globalThis.A=BOOK_AUDIO;', ctx);
const BOOKS = ctx.B, A = ctx.A;

let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('  ✗ ' + m); } else console.log('  ✓ ' + m); };

ok(A && typeof A === 'object', 'book-audio.js 可解析');
ok(['m4a', 'mp3'].includes(A.ext), `音频格式合法（${A.ext}）`);
ok(/^b=\d+$/.test(A.ver || ''), `版本参数合法（${A.ver}）`);
ok(Object.keys(A.books || {}).length > 0, `清单收录 ${Object.keys(A.books || {}).length} 本`);

const byId = {};
BOOKS.forEach(b => { byId[b.id] = b; });
let files = 0, bytes = 0;
for (const [id, n] of Object.entries(A.books || {})) {
  const b = byId[id];
  if (!b) { bad++; console.log(`  ✗ 清单里的 ${id} 已不在绘本库（请重跑 book_audio_build.py）`); continue; }
  if (n !== b.pages.length) { bad++; console.log(`  ✗ ${id} 清单页数 ${n} ≠ 实际 ${b.pages.length}`); continue; }
  for (let i = 0; i < n; i++) {
    const f = path.join(R, 'audio', 'books', id, `p${String(i + 1).padStart(2, '0')}.${A.ext}`);
    if (!fs.existsSync(f)) { bad++; console.log(`  ✗ 缺文件 ${path.relative(R, f)}`); continue; }
    const sz = fs.statSync(f).size;
    if (sz < 800) { bad++; console.log(`  ✗ 文件过小 ${path.relative(R, f)}（${sz}B）`); continue; }
    files++; bytes += sz;
  }
}
ok(files > 0, `音频文件 ${files} 个 / ${(bytes / 1048576).toFixed(1)} MB`);

/* 文件头：m4a 前 4 字节是 box 长度，第 5–8 字节为 'ftyp' */
if (A.ext === 'm4a' && files) {
  const sampleDir = path.join(R, 'audio', 'books', Object.keys(A.books)[0]);
  const f = fs.readdirSync(sampleDir).filter(x => x.endsWith('.m4a'))[0];
  const buf = fs.readFileSync(path.join(sampleDir, f)).slice(0, 12);
  ok(buf.slice(4, 8).toString('ascii') === 'ftyp', `抽检 ${f} 是真正的 m4a（ftyp）`);
}

/* 覆盖率：没音频的书会回退 speechSynthesis，属于可接受降级 */
const zh = BOOKS.filter(b => b.lang === 'zh'), en = BOOKS.filter(b => b.lang === 'en');
const has = b => !!(A.books || {})[b.id];
console.log(`  覆盖率：中文 ${zh.filter(has).length}/${zh.length}，英文 ${en.filter(has).length}/${en.length}` +
  (zh.filter(has).length === zh.length && en.filter(has).length === en.length ? '（全库齐全）' : '（其余回退 TTS）'));

/* 孤儿目录 */
const dir = path.join(R, 'audio', 'books');
if (fs.existsSync(dir)) {
  const orphans = fs.readdirSync(dir).filter(d => fs.statSync(path.join(dir, d)).isDirectory() && !byId[d]);
  ok(orphans.length === 0, orphans.length ? `存在孤儿目录（已删的书）：${orphans.join(', ')}` : '无孤儿目录');
}

console.log(bad ? `\n✗ ${bad} 处问题，禁止发布` : '\n✅ 绘本朗读音频校验通过');
process.exit(bad ? 1 : 0);
