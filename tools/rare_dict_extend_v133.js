#!/usr/bin/env node
/* 生僻词库中文补充条目（v133）· 绘本里能圈到的汉字必须都有拼音、释义、例句
 *
 *   node tools/rare_dict_extend_v133.js
 *
 * 背景：v133 之前，词典覆盖检查把「云周更 / 宝可梦故事书」整批豁免掉了，
 * 于是这些书里新出现的 14 个字（守、鬼、斯、察 …）没有进词典。
 * 孩子在《火箭队又来了》里圈到「守」，生词卡只显示「拼音 —」，
 * 测试题的标准答案还是空字符串 —— 怎么拼都判错。
 * 这里按同一套字段 {py,def,ex} 补齐，例句取绘本原句（孩子读过、有语境）。
 * 追加在 rare-word-dict.js 末尾（Object.assign 合并），idempotent、可重复运行。
 */
const fs = require('fs'), path = require('path'), vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const DICT = path.join(ROOT, 'js', 'rare-word-dict.js');
const MARK = '/* ==== v133 中文补录（tools/rare_dict_extend_v133.js 生成，勿手工编辑） ==== */';

/* 字 -> [拼音(带调), 儿童向释义, 例句] */
const ZH = {
  交: ['jiāo', '把东西给别人；结交朋友', '小智说：“今天一定能交到新朋友！”'],
  鬼: ['guǐ', '故事里说的怪物', '一只鬼斯正睁着圆圆的大眼睛。'],
  斯: ['sī', '用在名字里（鬼斯、小次郎）', '鬼斯看了看小智，笑着点了点头。'],
  睁: ['zhēng', '把眼睛张开', '一只鬼斯正睁着圆圆的大眼睛。'],
  厉: ['lì', '厉害，本领很大', '鬼斯的影子真厉害，皮卡丘差点招架不住。'],
  架: ['jià', '招架，挡住别人的力气', '皮卡丘差点招架不住。'],
  观: ['guān', '看；观察就是仔细地看', '小智赶紧让大家退后，仔细观察。'],
  察: ['chá', '仔细地看，弄清楚', '小智赶紧让大家退后，仔细观察。'],
  并: ['bìng', '并不是：表示否定', '小智发现鬼斯并不是生气。'],
  守: ['shǒu', '看守、保护，不让它受伤害', '它只是想守住自己的小家。'],
  整: ['zhěng', '整理：把东西收拾整齐', '大家一起把散落的东西整理好。'],
  理: ['lǐ', '整理、收拾', '大家一起把散落的东西整理好。'],
  丁: ['dīng', '用在名字里（胖丁）', '胖丁看了看小智，笑着点了点头。'],
  救: ['jiù', '帮助别人脱离危险', '我们一起用力，一定能救出妙蛙种子。'],
};

/* 全库汉字（含云周更书与宝可梦故事书）——和 tools/rare_words_check.js 用同一口径 */
const ctx0 = { console }; ctx0.globalThis = ctx0; vm.createContext(ctx0);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'books.js'), 'utf8') + ';globalThis.X={BOOKS};', ctx0);
const BOOKS = ctx0.X.BOOKS;
const allChars = new Set();
for (const b of BOOKS) {
  if (b.lang !== 'zh') continue;
  for (const p of b.pages) for (const ch of String(p.t || '')) if (/[\u3400-\u9fff]/.test(ch)) allChars.add(ch);
}

/* 只裁掉「本段」：MARK 行 + 紧跟的 Object.assign 行（与 v132 工具同一套裁法） */
let src = fs.readFileSync(DICT, 'utf8');
const at = src.indexOf(MARK);
if (at >= 0) {
  const head = src.slice(0, at), rest = src.slice(at).split('\n');
  let i = 1;
  while (i < rest.length && /^Object\.assign\(RARE_(ZH|EN)_DICT/.test(rest[i])) i++;
  src = (head + rest.slice(i).join('\n')).trimEnd() + '\n';
}

const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(src + ';globalThis.X={RARE_ZH_DICT};', ctx);
const has = ctx.X.RARE_ZH_DICT;

const add = {};
for (const [ch, [py, def, ex]] of Object.entries(ZH)) {
  if (has[ch] && String(has[ch].py || '').trim()) continue;   // 已有拼音：不覆盖
  add[ch] = { py, def, ex };
}

if (!Object.keys(add).length) {
  console.log('✅ 无需补充（中文词典已覆盖这些字）');
  fs.writeFileSync(DICT, src, 'utf8');
  process.exit(0);
}
fs.writeFileSync(DICT, src + '\n' + MARK + '\n' +
  'Object.assign(RARE_ZH_DICT, ' + JSON.stringify(add, null, 0) + ');\n', 'utf8');

/* 复核：全库汉字一个都不能缺拼音 */
const ctx2 = { console }; ctx2.globalThis = ctx2; vm.createContext(ctx2);
vm.runInContext(fs.readFileSync(DICT, 'utf8') + ';globalThis.X={RARE_ZH_DICT};', ctx2);
const D = ctx2.X.RARE_ZH_DICT;
const miss = [...allChars].filter(c => !D[c] || !String(D[c].py || '').trim());
console.log(`补充中文 ${Object.keys(add).length} 字：` + Object.keys(add).join(' '));
console.log(`中文词典现有 ${Object.keys(D).length} 字；绘本全库 ${allChars.size} 字`);
console.log(miss.length ? '✗ 仍缺拼音：' + miss.join(' ') : '✅ 绘本全库汉字拼音已全覆盖');
process.exit(miss.length ? 1 : 0);
