#!/usr/bin/env node
/* 生僻词库补充条目（v132）· 英文拼写题要给「音标」，所以每个能圈到的英文词都必须有 IPA
 *
 *   node tools/rare_dict_extend_v132.js
 *
 * 背景：v132 起英文生词测试不再把单词写在题面上（写了就是照抄），
 * 题面只留「🔊 发音 + 音标」。音标来自 js/rare-word-dict.js，
 * 而绘本正文里还有 45 个词没被那条批量管线（WordNet/CC-CEDICT）收进去，
 * 孩子在书里圈到它们时题面就只有发音、没有音标 —— 拼写难度落差太大。
 * 这里按同一套字段 {ipa,def,zh,ex} 补齐；例句一律现取绘本原句，孩子读过、看得懂。
 * 追加在 rare-word-dict.js 末尾（Object.assign 合并），idempotent、可重复运行。
 */
const fs = require('fs'), path = require('path'), vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const DICT = path.join(ROOT, 'js', 'rare-word-dict.js');
const MARK = '/* ==== v132 英文音标补录（tools/rare_dict_extend_v132.js 生成，勿手工编辑） ==== */';

/* 词 -> [IPA(GA), 英文释义, 中文, 是否专属名词] */
const EN = {
  apple:       ['/ˈæpəl/', 'a round fruit with red or green skin', '苹果'],
  across:      ['/əˈkrɔs/', 'from one side to the other', '穿过'],
  anytime:     ['/ˈɛniˌtaɪm/', 'at any time', '任何时候'],
  arm:         ['/ɑrm/', 'the long part of your body next to your shoulder', '手臂'],
  beams:       ['/bimz/', 'long lines of light', '光束'],
  between:     ['/bɪˈtwin/', 'in the space in the middle of two things', '在…之间'],
  block:       ['/blɑk/', 'to stop something from going past', '挡住'],
  bound:       ['/baʊnd/', 'one big jump forward', '一蹦'],
  branch:      ['/bræntʃ/', 'a part of a tree that grows out from the trunk', '树枝'],
  brown:       ['/braʊn/', 'the colour of chocolate or wood', '棕色'],
  carefully:   ['/ˈkɛrfəli/', 'with care, so that nothing goes wrong', '小心地'],
  catches:     ['/ˈkætʃɪz/', 'takes hold of something that is moving', '接住／抓住'],
  clear:       ['/klɪr/', 'with nothing in the way', '畅通的／清楚的'],
  eevee:       ['/ˈiˌvi/', 'a small fox-like Pokémon', '伊布（宝可梦）'],
  "eevee's":   ['/ˈiˌviz/', 'belonging to Eevee', '伊布的'],
  fur:         ['/fɜr/', 'the soft hair on an animal', '毛'],
  getting:     ['/ˈɡɛtɪŋ/', 'becoming', '变得'],
  guard:       ['/ɡɑrd/', 'to keep watch and keep something safe', '守护'],
  hardly:      ['/ˈhɑrdli/', 'almost not at all', '几乎不'],
  hello:       ['/həˈloʊ/', 'a word you say when you meet someone', '你好'],
  hiding:      ['/ˈhaɪdɪŋ/', 'staying where no one can see you', '躲藏'],
  hooray:      ['/hʊˈreɪ/', 'a shout you make when you are happy', '好耶'],
  keep:        ['/kip/', 'to stay with someone; to go on doing something', '跟上／保持'],
  leans:       ['/linz/', 'bends towards something', '靠过去'],
  lifts:       ['/lɪfts/', 'raises something up', '举起'],
  light:       ['/laɪt/', 'the brightness that lets you see', '光'],
  looking:     ['/ˈlʊkɪŋ/', 'using your eyes to see', '看'],
  meadow:      ['/ˈmɛdoʊ/', 'a field of grass', '草地'],
  nearby:      ['/ˌnɪrˈbaɪ/', 'not far away', '在附近'],
  paints:      ['/peɪnts/', 'puts colour on something', '涂上颜色'],
  peeks:       ['/piks/', 'looks quickly and quietly', '偷看'],
  save:        ['/seɪv/', 'to keep someone safe from danger', '救'],
  shy:         ['/ʃaɪ/', 'afraid to talk to people you do not know', '害羞的'],
  singing:     ['/ˈsɪŋɪŋ/', 'making music with your voice', '唱歌'],
  slips:       ['/slɪps/', 'slides and loses your footing', '滑了一下'],
  smaller:     ['/ˈsmɔlər/', 'less big', '更小'],
  someone:     ['/ˈsʌmˌwʌn/', 'a person you do not name', '有人'],
  stands:      ['/stændz/', 'is on its feet; points up', '站着／竖起'],
  strangers:   ['/ˈstreɪndʒərz/', 'people you do not know', '陌生人'],
  sure:        ['/ʃʊr/', 'with no doubt', '确定的'],
  tidy:        ['/ˈtaɪdi/', 'to put everything in its place', '收拾整洁'],
  trapped:     ['/træpt/', 'kept in a place and not able to get out', '被困住'],
  uses:        ['/ˈjuːzɪz/', 'does something with a thing', '使用'],
  welcome:     ['/ˈwɛlkəm/', 'a friendly word for someone who comes', '欢迎'],
  whoosh:      ['/wʊʃ/', 'the sound of something moving fast', '呼的一声'],
  work:        ['/wɜrk/', 'to do something together with others', '合作／干活'],
  /* 第二批：绘本正文里出现、上一版词典漏收的常用词。只放 v129 补录块里没有的
     （hides / good / sit 那 20 个已由 tools/rare_dict_extend.js 提供，别写两遍） */
  ten:         ['/tɛn/', 'the number after nine', '十'],
  person:      ['/ˈpɜrsən/', 'a man, a woman or a child', '人'],
};

/* 例句从绘本正文里现取（第一处出现该词的整页文字） */
const ctx0 = { console }; ctx0.globalThis = ctx0; vm.createContext(ctx0);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'books.js'), 'utf8') + ';globalThis.X={BOOKS};', ctx0);
const BOOKS = ctx0.X.BOOKS;
function bookSentence(word) {
  const re = new RegExp('\\b' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
  for (const b of BOOKS) {
    if (b.lang !== 'en') continue;
    for (const p of b.pages) {
      const t = String(p.t || '').trim();
      if (t && re.test(t)) return t;
    }
  }
  return '';
}

/* 只补「确实缺」的条目，已有条目不覆盖 */
/* 先裁掉上一版自己的补录块，再判断「谁缺」——
   否则块里已有的词会被算成「已有」，重写时又把它删掉（apple 就这样丢过一次）。 */
let src = fs.readFileSync(DICT, 'utf8');
/* 只裁掉「本段」：MARK 行 + 紧跟的 Object.assign 行。
   不能按「到下一个 MARK 为止」裁 —— 词典里还有 v129 的补录段，顺序会随生成时间变，
   按 MARK 裁会把它一起删掉（曾把 31 个汉字吃没）。 */
const at = src.indexOf(MARK);
if (at >= 0) {
  const head = src.slice(0, at), rest = src.slice(at).split('\n');
  let i = 1;
  while (i < rest.length && /^Object\.assign\(RARE_(ZH|EN)_DICT/.test(rest[i])) i++;
  src = (head + rest.slice(i).join('\n')).trimEnd() + '\n';
}

const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(src + ';globalThis.X={RARE_EN_DICT};', ctx);
const has = ctx.X.RARE_EN_DICT;

const enAdd = {};
for (const [w, [ipa, def, zh]] of Object.entries(EN)) {
  const cur = has[w];
  if (cur && /^\/.*\/$/.test(cur.ipa || '')) continue;   // 已有正规 IPA：不覆盖
  enAdd[w] = { ipa, def, zh, ex: bookSentence(w) };
}

if (!Object.keys(enAdd).length) {
  console.log('✅ 无需补充（英文词典已覆盖全部音标）');
  /* 块可能刚被裁掉又没内容要补：把裁过的正文写回，保证文件不被留空块 */
  fs.writeFileSync(DICT, src, 'utf8');
  process.exit(0);
}
fs.writeFileSync(DICT, src + '\n' + MARK + '\n' +
  'Object.assign(RARE_EN_DICT, ' + JSON.stringify(enAdd, null, 0) + ');\n', 'utf8');

/* 复核 */
const ctx2 = { console }; ctx2.globalThis = ctx2; vm.createContext(ctx2);
vm.runInContext(fs.readFileSync(DICT, 'utf8') + ';globalThis.X={RARE_EN_DICT};', ctx2);
const D = ctx2.X.RARE_EN_DICT;
const bad = Object.keys(EN).filter(w => !D[w] || !/^\/.*\/$/.test(D[w].ipa || ''));
console.log(`补充英文 ${Object.keys(enAdd).length} 词：` + Object.keys(enAdd).join(' '));
console.log(`英文词典现有 ${Object.keys(D).length} 词`);
console.log(bad.length ? '✗ 仍缺或 IPA 格式不对：' + bad.join(' ')
  : '✅ ' + Object.keys(EN).length + ' 词音标全部生效（IPA 带斜杠）');
