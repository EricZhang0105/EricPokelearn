#!/usr/bin/env node
/* 生僻词库补充条目（v129）· 为「重写/新增绘本」里出现、但静态词典没有的字词补定义
 *
 *   node tools/rare_dict_extend.js
 *
 * 背景：js/rare-word-dict.js 由 tools/rare_dict_build.py 用 CC-CEDICT / WordNet 批量生成，
 * 那条管线需要 nltk/wordnet/cedict 一整套离线语料（本机没装）。绘本重写后新出现了
 * 31 个汉字、20 个英文词，缺条目就意味着孩子点字看不到释义、生词本也存不进去。
 * 这里按同一套字段（中文 {py,def,ex}，英文 {ipa,def,zh,ex}）补一份增量，
 * 附在 rare-word-dict.js 末尾（Object.assign 合并），idempotent、可重复运行。
 *
 * 例句一律取绘本原句，保证孩子读过、看得懂。
 */
const fs = require('fs'), path = require('path'), vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const DICT = path.join(ROOT, 'js', 'rare-word-dict.js');
const MARK = '/* ==== v129 绘本重写补录（tools/rare_dict_extend.js 生成，勿手工编辑） ==== */';

/* 中文：字 -> [拼音, 释义, 例句] */
const ZH = {
  踢: ['tī', '用脚碰（球等）', '小朋友在花园里踢球。'],
  柄: ['bǐng', '东西上可以用手拿的部分', '两个小家伙一起抓住伞柄。'],
  院: ['yuàn', '房子周围围起来的地方', '晚上，院子里很安静。'],
  静: ['jìng', '没有声音，不吵闹', '晚上，院子里很安静。'],
  浑: ['hún', '整个、全（浑身＝全身）', '草丛里蹲着一只小兔，浑身发抖。'],
  巾: ['jīn', '用来擦手、围脖子的布', '小朋友把自己的围巾解下来。'],
  解: ['jiě', '把系好的东西打开', '小朋友把自己的围巾解下来。'],
  味: ['wèi', '鼻子闻到的感觉（味道）', '小狗闻着味道一直往前走。'],
  雪: ['xuě', '天上落下来的白色小冰花', '下雪了。院子里白白的。'],
  鼻: ['bí', '脸上用来闻味道、呼吸的地方', '雪落在它的鼻子上，凉凉的。'],
  指: ['zhǐ', '用手指着一个方向', '小朋友指着天空说：“你看！”'],
  露: ['lù', '从里面显现出来', '太阳从云后面露出来。'],
  阴: ['yīn', '天上有云，看不见太阳', '天阴了，云朵压得很低。'],
  压: ['yā', '从上往下用力', '云朵压得很低。'],
  赶: ['gǎn', '赶紧＝马上、快一点', '小朋友赶紧躲到大树下面。'],
  遮: ['zhē', '挡住，不让看见或淋到', '大树把小朋友遮得干干的。'],
  珠: ['zhū', '圆圆的小水点（水珠）', '小朋友接住一颗水珠。'],
  屋: ['wū', '房子、房间', '屋里的桌上，放着一把小雨伞。'],
  桌: ['zhuō', '放东西的家具，有四条腿', '屋里的桌上，放着一把小雨伞。'],
  缸: ['gāng', '装水的大口容器（鱼缸）', '鱼缸里的小鱼游过来。'],
  池: ['chí', '装满水的小坑（池塘）', '小朋友在池塘边玩。'],
  塘: ['táng', '池塘＝小水池', '小朋友在池塘边玩。'],
  衔: ['xián', '用嘴叼着', '小鸟衔来一片树叶。'],
  戴: ['dài', '把东西放在头上或身上', '小鱼像戴了一顶小帽子。'],
  半: ['bàn', '一半，不是全部', '云把月亮挡住了一半。'],
  怀: ['huái', '胸口前面（怀里）', '小狗往小朋友怀里挤了挤。'],
  挤: ['jǐ', '用力往一起靠', '小狗往小朋友怀里挤了挤。'],
  嘴: ['zuǐ', '用来吃东西、说话的地方', '它用嘴碰了碰花瓣。'],
  瓣: ['bàn', '花瓣＝花的一片', '它用嘴碰了碰花瓣。'],
  灰: ['huī', '黑和白混在一起的颜色', '云是灰的，慢慢遮住了星星。'],
  冷: ['lěng', '温度低，不暖和', '小鸟想：“星星会不会冷？”'],
};

/* 英文：词 -> [IPA, 释义, 中文, 例句] */
const EN = {
  hides: ['/haɪdz/', 'goes where it cannot be seen', '躲起来', 'A cloud goes by. The moon hides.'],
  good: ['/ɡʊd/', 'fine; as it should be', '好的', '"Good night, moon," says Ben.'],
  floats: ['/floʊts/', 'stays on top of the water', '漂着', 'The ball floats on the water!'],
  leaf: ['/lif/', 'a flat green part of a plant', '叶子', 'A little bug sits on a leaf.'],
  move: ['/muv/', 'go from one place to another', '移动', 'Ella watches and does not move.'],
  flies: ['/flaɪz/', 'goes through the air', '飞', 'The bug flies away.'],
  soon: ['/sun/', 'in a short time', '很快', '"Come back soon!" says Ella.'],
  peels: ['/pilz/', 'takes the skin off a fruit', '剥皮', 'Ella sits down and peels the banana.'],
  sit: ['/sɪt/', 'rest on the ground or a chair', '坐', 'They sit under a tree.'],
  share: ['/ʃɛr/', 'give part of it to others', '分享', 'They share the rest.'],
  yellow: ['/ˈjɛloʊ/', 'the colour of the sun', '黄色', 'Tom has a kite. It is red and yellow.'],
  pulls: ['/pʊlz/', 'moves it towards you', '拉', 'Nina pulls the seaweed out.'],
  crab: ['/kræb/', 'a small sea animal with ten legs', '螃蟹', 'A little crab is inside!'],
  bye: ['/baɪ/', 'a word you say when you leave', '再见', '"Bye, crab," says Nina.'],
  sails: ['/seɪlz/', 'moves on the water', '航行', 'The boat sails away.'],
  bread: ['/brɛd/', 'food made from flour', '面包', 'There is bread in the box.'],
  were: ['/wɜr/', 'past of "are"', '是（过去）', '"You were hungry!" says Sue.'],
  hungry: ['/ˈhʌŋɡri/', 'wanting to eat', '饿了', '"You were hungry!" says Sue.'],
  gone: ['/ɡɔn/', 'not here any more', '不见了', 'A cloud comes. The star is gone.'],
  sleep: ['/slip/', 'rest with your eyes closed', '睡觉', 'Lily goes to sleep.'],
};

/* 只补「确实缺」的条目，已经有的不覆盖（保留原词典更权威的释义） */
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(DICT, 'utf8') + ';globalThis.X={RARE_ZH_DICT,RARE_EN_DICT};', ctx);
const hasZh = ctx.X.RARE_ZH_DICT, hasEn = ctx.X.RARE_EN_DICT;

const FORCE = process.argv.includes('--force');
const zhAdd = {}, enAdd = {};
for (const [c, [py, def, ex]] of Object.entries(ZH)) {
  /* 缺条目要补；已有但读音/格式明显是我们上一版写的坏数据（拼音空、IPA 无斜杠）也重写 */
  const cur = hasZh[c];
  if (!cur || FORCE || cur.py === py) zhAdd[c] = { py, def, ex };
}
for (const [w, [ipa, def, zh, ex]] of Object.entries(EN)) {
  const cur = hasEn[w];
  if (!cur || FORCE || cur.ipa === ipa || !/^\/.*\/$/.test(cur.ipa || '')) enAdd[w] = { ipa, def, zh, ex };
}

if (!Object.keys(zhAdd).length && !Object.keys(enAdd).length) {
  console.log('✅ 无需补充（词典已覆盖全部字词）');
  process.exit(0);
}

let src = fs.readFileSync(DICT, 'utf8');
/* 去掉上一次生成的补录块，保证可重复运行。
   v132 起词典里有多段补录（每版一段 MARK），这里只裁掉「本段」——
   本段 = MARK 行 + 紧跟的两行 Object.assign。不能按「到下一个 MARK 为止」裁：
   段的先后顺序会随生成时间变，那样会把别人的段一起删掉。 */
const at = src.indexOf(MARK);
if (at >= 0) {
  const head = src.slice(0, at), rest = src.slice(at).split('\n');
  let i = 1;
  while (i < rest.length && /^Object\.assign\(RARE_(ZH|EN)_DICT/.test(rest[i])) i++;
  src = (head + rest.slice(i).join('\n')).trimEnd() + '\n';
}

const block = '\n' + MARK + '\n' +
  'Object.assign(RARE_ZH_DICT, ' + JSON.stringify(zhAdd, null, 0) + ');\n' +
  'Object.assign(RARE_EN_DICT, ' + JSON.stringify(enAdd, null, 0) + ');\n';
fs.writeFileSync(DICT, src + block, 'utf8');

/* 复核 */
const ctx2 = { console }; ctx2.globalThis = ctx2; vm.createContext(ctx2);
vm.runInContext(fs.readFileSync(DICT, 'utf8') + ';globalThis.X={RARE_ZH_DICT,RARE_EN_DICT};', ctx2);
const miss = (list, dict) => list.filter(x => !dict[x]);
console.log(`补充中文 ${Object.keys(zhAdd).length} 字：` + Object.keys(zhAdd).join(''));
console.log(`补充英文 ${Object.keys(enAdd).length} 词：` + Object.keys(enAdd).join(' '));
console.log(`现有词典：中文 ${Object.keys(ctx2.X.RARE_ZH_DICT).length} 字 / 英文 ${Object.keys(ctx2.X.RARE_EN_DICT).length} 词`);
console.log(miss(Object.keys(ZH), ctx2.X.RARE_ZH_DICT).length === 0 ? '✅ 中文补录全部生效' : '✗ 中文仍有缺失');
console.log(miss(Object.keys(EN), ctx2.X.RARE_EN_DICT).length === 0 ? '✅ 英文补录全部生效' : '✗ 英文仍有缺失');
