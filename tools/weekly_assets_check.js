#!/usr/bin/env node
/* =========================================================
   周更「新增绘本自动配套音频 + 拼音」链路回归
   ---------------------------------------------------------
   守护目标：以后只要有新增绘本，就必须自动有逐页神经语音音频
   和逐字拼音，不再回退机器音 / 空拼音。
   校验：
     1) workflow 含 Python 依赖安装 + 词表/拼音/音频构建 + 提交产物
     2) 周更生成器内联拼音覆盖全部页（纯 Node 兜底）
     3) bump_version.js 同步 ?v= 资源版本（破 iPad PWA 缓存）
     4) 全库中文书 100% 在 BOOK_PINYIN、全库书 100% 在 BOOK_AUDIO
     5) app 拼音优先级：BOOK_PINYIN 优先、内联兜底
   ========================================================= */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
const ok = (name, cond) => {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; console.log('  ❌ ' + name); }
};

console.log('【1】GitHub Actions 周更配套链路');
const wf = read('.github/workflows/weekly-release.yml');
ok('安装 edge-tts / pypinyin / imageio-ffmpeg',
  /pip install[^\n]*edge-tts[^\n]*pypinyin[^\n]*imageio-ffmpeg/.test(wf));
ok('生成词表 book_vocab.js', wf.includes('node tools/book_vocab.js'));
ok('重建拼音 book_pinyin_build.py', wf.includes('python3 tools/book_pinyin_build.py'));
ok('补音频 book_audio_build.py', wf.includes('python3 tools/book_audio_build.py'));
ok('提交拼音/音频清单与音频目录',
  /git add[^\n]*js\/book-pinyin\.js[^\n]*js\/book-audio\.js/.test(wf) && wf.includes('audio/books'));

console.log('【2】周更生成器内联拼音覆盖全部页（纯 Node 兜底）');
const gen = require(path.join(ROOT, 'tools', 'weekly_poke_books.js'));
const books = gen.generate('2026w52');
const zhBooks = books.filter(b => b.lang === 'zh');
ok(`生成 8 本（中文 ${zhBooks.length} + 英文 ${books.length - zhBooks.length}）`, books.length === 8 && zhBooks.length === 4);
ok('每本中文书内联拼音页数 == 正文页数',
  zhBooks.every(b => Array.isArray(b.pinyin) && b.pinyin.length === b.pages.length));
ok('每页拼音数 == 汉字/字符数', zhBooks.every(b =>
  b.pinyin.every((pg, i) => Array.isArray(pg) && pg.length === Array.from(b.pages[i][0]).length)));

console.log('【3】版本同步 ?v=');
const bump = read('tools/bump_version.js');
ok('bump_version.js 同步 index.html / sw.js 的 ?v=',
  bump.includes("'index.html'") && bump.includes("?v='+from") && bump.includes("'?v='+from"));

console.log('【4】全库配套覆盖');
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(read('js/books.js') + ';globalThis.B=BOOKS;', ctx);
vm.runInContext(read('js/book-pinyin.js') + ';globalThis.P=BOOK_PINYIN;', ctx);
vm.runInContext(read('js/book-audio.js') + ';globalThis.A=BOOK_AUDIO;', ctx);
const B = ctx.B, P = ctx.P, A = ctx.A;
const zh = B.filter(b => b.lang === 'zh');
ok(`中文书拼音 ${zh.filter(b => P[b.id] && P[b.id].length === b.pages.length).length}/${zh.length}`,
  zh.every(b => P[b.id] && P[b.id].length === b.pages.length));
ok(`全库音频清单 ${B.filter(b => A.books[b.id] === b.pages.length).length}/${B.length}`,
  B.every(b => A.books[b.id] === b.pages.length));

console.log('【5】app 拼音优先级');
const app = read('js/app.js');
ok('BOOK_PINYIN 优先于内联 b.pinyin',
  app.indexOf("BOOK_PINYIN!=='undefined' && BOOK_PINYIN[b.id]") < app.indexOf('b.pinyin && Array.isArray(b.pinyin[reader.page])'));

console.log(`\n周更配套回归：${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
