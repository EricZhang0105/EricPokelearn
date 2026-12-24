/* v145 回归：Sight Words 困难档只出真实英文词 + 准确读音/中文
 *   node tools/sight_words_valid_check.js
 *
 * 背景：旧版 extraWords 把任意词机械加 -s/-ing/-ed/-er/un-/y，
 *   造出 smalled / appled / quartered / teachered 等不存在的词，
 *   TTS 照拼念、sightZh 反推词根配「小的 / 苹果 / 四分之一 / 老师」。
 * 断言：
 *   1) wordPool(0..20) 全部为人工校对词表，无机械伪词
 *   2) 每个词在 EN_ZH 有精确释义，sightZh 不再靠词尾猜中文
 *   3) e-sight / e-spell 各 spread 的题干、选项、答案、朗读文本全为真实词
 *   4) e-grammar 名词槽只放单数具体名词，不混入 -ing/-ed/形容词
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
const ok = (n, c, extra) => { if (c) { pass++; } else { fail++; console.log('  ✗ ' + n, extra === undefined ? '' : extra); } };
const F = rel => fs.readFileSync(path.join(R, rel), 'utf8');

const stub = 'function ri(){return 0} function pick(a){return a[0]} function shuffle(a){return a.slice()}\n';
const ctx = { console, Math, JSON, Date, setTimeout, clearTimeout,
  localStorage: { getItem:()=>null, setItem:()=>{}, removeItem:()=>{}, clear:()=>{} } };
ctx.globalThis = ctx; vm.createContext(ctx);
const FILES = ['js/pokemon.js', 'js/zh-phonics.js', 'js/ref-pages.js', 'js/data.js', 'js/audio-map.js', 'js/question-bank.js'];
vm.runInContext(stub + FILES.map(f => F(f)).join('\n;\n') + '\n;\n' +
  'globalThis.__D=Object.assign({EN_ZH},Bank._internal,{words:Bank._internal.wordPool(0)});', ctx,
  { filename: 'valid-bundle.js' });
const D = ctx.__D;

const appSrc = F('js/app.js');
const fnMatch = appSrc.match(/function sightZh\(word\)\{[\s\S]*?\r?\n\}\r?\nfunction sightLabel\(o\)\{[\s\S]*?\r?\n\}/);
ok('app.js 找得到 sightZh/sightLabel', !!fnMatch);
const appCtx = { console, Math, String, EN_ZH: D.EN_ZH, state: { lessonId: 'e-sight' } };
vm.createContext(appCtx);
vm.runInContext(fnMatch[0] + '\n;globalThis.sightZh=sightZh;globalThis.sightLabel=sightLabel;', appCtx, { filename: 'sightLabel.js' });
const sightZh = appCtx.sightZh;

const pool = [...new Set([].concat(...Array.from({length:21}, (_,s)=>D.wordPool(s))))];
const allow = new Set([...D.words, ...D.EXTRA_WORDS]);
const fake = ['smalled','appled','quartered','teachered','smalls','applesed','happyed','biged','reded','quartered'];
ok('扩展词表规模足够（≥350 个真实词）', D.EXTRA_WORDS.length >= 350, D.EXTRA_WORDS.length);
ok('pool(0..20) 全部在人工校对词表内', pool.every(w => allow.has(w)),
   pool.filter(w => !allow.has(w)).slice(0, 20).join(','));
ok('无机械伪词 smalled / appled / quartered / teachered', fake.every(w => !pool.includes(w)),
   fake.filter(w => pool.includes(w)).join(','));
ok('extraWords 不会无限机械造词（spread 6 与 20 相同）',
   JSON.stringify(D.extraWords(6)) === JSON.stringify(D.extraWords(20)));
const noZh = pool.filter(w => !D.EN_ZH[w]);
ok(`全部 ${pool.length} 词都有精确中文释义（缺 ${noZh.length}）`, noZh.length === 0, noZh.slice(0, 20).join(','));
ok('sightZh 只做精确查表，无词尾反推', pool.every(w => sightZh(w) === D.EN_ZH[w]));
ok('sightZh 不再把 smalled 猜成「小的」', sightZh('smalled') === null && sightZh('teachered') === null);

let badSpeak = 0, badOpt = 0, badAns = 0, badGrammar = 0;
for (let s = 0; s <= 10; s++) {
  const p = new Set(D.wordPool(s));
  for (const id of ['e-sight', 'e-spell']) {
    D.englishBank(id, 4, s).forEach(q => {
      if (q.speak && !p.has(q.speak.text)) badSpeak++;
      if (q.answer && !p.has(q.answer)) badAns++;
      (q.options || []).forEach(o => { if (!p.has(o)) badOpt++; });
    });
  }
  D.englishBank('e-grammar', 4, s).forEach(q => {
    const sub = String(q.sub || '');
    const m = sub.match(/a (?:<b>)?([a-z]+)/);
    if (m && /(ing|ed|ly|un|happy|small|quiet|danger|beautiful)$/.test(m[1]) && !D.EXTRA_NOUNS.includes(m[1])) badGrammar++;
  });
}
ok('e-sight / e-spell 朗读文本全部来自真实词池', badSpeak === 0, badSpeak);
ok('e-sight 选项全部来自真实词池（不再出现伪词干扰项）', badOpt === 0, badOpt);
ok('e-sight / e-spell 答案全部来自真实词池', badAns === 0, badAns);
ok('e-grammar 名词槽未混入 -ing/-ed/形容词', badGrammar === 0, badGrammar);
const verbAdj = new Set([1,2,3,5].flatMap(i => (D.EXTRA_WORD_GROUPS[i] || []).map(p => p[0])));
ok('EXTRA_NOUNS 全部是单数具体名词（不混入 -ing/-ed 动词与形容词）',
   D.EXTRA_NOUNS.length > 100 && D.EXTRA_NOUNS.every(w => !verbAdj.has(w)),
   D.EXTRA_NOUNS.filter(w => verbAdj.has(w)).join(','));

console.log(`\n结果：PASS ${pass} / FAIL ${fail}（词池 ${pool.length} 词，扩展 ${D.EXTRA_WORDS.length} 词）`);
process.exit(fail ? 1 : 0);
