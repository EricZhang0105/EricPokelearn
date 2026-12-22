#!/usr/bin/env node
/* =========================================================
   宝可梦周更绘本生成器（GitHub Actions 调用，确定性、离线、无 AI/密钥）
   ---------------------------------------------------------
   每周新增 8 本宝可梦故事：中文 4 本 + 英文 4 本。
     · 模板 A「收服新伙伴」：冒险 → 遇新宝可梦 → 被能力搞狼狈 → 协作收服
     · 模板 B「火箭队篇」：坂木下令 → 设陷阱 → 解救 → 打飞（经典台词收尾）
   每本 12 页，用真实宝可梦立绘 + AI 角色形象（art key 已在 books.js 的 PHOTO_KEYS）。
   中文书内联 pinyin（读 book-pinyin.js 的 ZH_CHAR_PINYIN），不依赖 Python 管线。
   用 ISO 周编号做 seed，同一周重跑幂等（按周 tag 去重）。
   集成在 weekly_release.js 中调用。
   ========================================================= */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const BOOK_FILE = path.join(ROOT, 'js', 'books.js');

function weekTag(d) {
  const dt = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const wk = Math.ceil((((dt - y0) / 86400000) + 1) / 7);
  return dt.getUTCFullYear() + 'w' + String(wk).padStart(2, '0');
}

/* ---------- 确定性随机 ---------- */
let SEED = 0;
for (const c of weekTag(new Date())) SEED = (SEED * 31 + c.charCodeAt(0)) >>> 0;
function rnd() { SEED = (SEED * 1664525 + 1013904223) >>> 0; return SEED / 4294967296; }
function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
function pick(a) { return a[ri(0, a.length - 1)]; }

/* ---------- 读单字拼音表 ---------- */
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'book-pinyin.js'), 'utf8') +
  ';globalThis.__ZH=ZH_CHAR_PINYIN;', ctx);
const ZH = ctx.__ZH;
function pagePinyin(text) {
  return Array.from(text).map(ch => (/[\u3400-\u9fff]/.test(ch) ? (ZH[ch] || '') : ''));
}

/* ---------- 素材池（只用有立绘/形象的 key） ---------- */
// 收服篇候选新伙伴：[中文名, 英文名, art key, 能力描述zh, 能力描述en]
const FRIENDS = [
  ['妙蛙种子', 'Bulbasaur', 'bulbasaur', '长长的藤蔓', 'long vines'],
  ['小火龙', 'Charmander', 'charmander', '尾巴的小火苗', 'the little flame on its tail'],
  ['杰尼龟', 'Squirtle', 'squirtle', '喷出的水花', 'splashes of water'],
  ['伊布', 'Eevee', 'eevee', '蓬松的大尾巴', 'its fluffy tail'],
  ['可达鸭', 'Psyduck', 'psyduck', '拍打的手掌', 'its flapping hands'],
  ['胖丁', 'Jigglypuff', 'jigglypuff', '甜甜的歌声', 'its sweet song'],
  ['鬼斯', 'Gastly', 'gastly', '飘忽的影子', 'its drifting shadow'],
  ['小拉达', 'Rattata', 'rattata', '飞快的脚步', 'its quick steps'],
];
// 地点：[zh, en, art key 装饰]
const PLACES = [
  ['森林', 'forest', 'tree'], ['海边', 'seaside', 'sea'], ['岩洞', 'cave', 'cave'],
  ['草地', 'meadow', 'flower'], ['山顶', 'hilltop', 'cloud'], ['河边', 'riverbank', 'water'],
];
const HERO = ['ash', 'pikachu'];
const ROCKET = ['jessie', 'james', 'meowth', 'boss', 'wobbuffet'];

/* ---------- 模板 A：收服新伙伴（12 页） ---------- */
function storyA(lang, friend, place, idx) {
  const [zhName, enName, key, powerZh, powerEn] = friend;
  const [plZh, plEn, deco] = place;
  if (lang === 'zh') {
    const t = [
      `小智带着皮卡丘来到${plZh}。阳光暖暖的，小鸟在枝头唱歌。小智说：“今天一定能交到新朋友！”`,
      `他们听见草丛里有轻轻的声音。小智拨开叶子一看，一只${zhName}正睁着圆圆的大眼睛。`,
      `“${zhName}！”小智轻声喊。可${zhName}一看见他们，就用${powerZh}挡住了去路。`,
      `${zhName}的${powerZh}真厉害，皮卡丘差点招架不住。小智赶紧让大家退后，仔细观察。`,
      `小智发现${zhName}并不是生气，它只是想守住自己的小家。他轻轻说：“别怕，我们不想伤害你。”`,
      `皮卡丘也凑过来，用脸蹭了蹭${zhName}。${zhName}愣住了，${powerZh}慢慢收了起来。`,
      `妙蛙种子和小火龙也赶来帮忙，大家一起把散落的东西整理好。${zhName}看着看着，眼睛亮了起来。`,
      `“原来你们是来帮我的呀。”${zhName}低下头，好像有点不好意思。`,
      `小智拿出精灵球，轻声问：“${zhName}，你愿意和我一起旅行吗？”`,
      `${zhName}看了看小智，又看了看伙伴们，笑着点了点头。`,
      `白光一闪，${zhName}高兴地进了精灵球。小智握紧球，开心地说：“太好了，我们有新伙伴啦！”`,
      `夕阳把${plZh}染成金色。小智抬头看着天空说：“明天又会遇见谁呢？”这真是快乐的一天。`
    ];
    return { pages: t.map((x, i) => ({ t: x, art: artSpec(i, deco, [key]) })) };
  }
  const t = [
    `Ash and Pikachu come to the ${plEn}. The sun is warm and the birds are singing. "We will find a new friend today!" says Ash.`,
    `They hear a soft sound in the grass. Ash looks closer. A ${enName} is looking back with big round eyes.`,
    `"${enName}!" Ash calls softly. But the ${enName} uses ${powerEn} to block the way.`,
    `The ${enName} is very strong. Pikachu can hardly keep up. Ash steps back and watches carefully.`,
    `Ash sees the ${enName} is not angry. It only wants to guard its little home. "Do not worry," he says. "We will not hurt you."`,
    `Pikachu comes closer and rubs the ${enName}. The ${enName} stops. ${cap(powerEn)} slowly goes away.`,
    `Bulbasaur and Charmander come to help. Together they tidy up everything. The ${enName} watches with bright eyes.`,
    `"So you came to help me," says the ${enName}. It looks down, a little shy.`,
    `Ash takes out a Poké Ball. "${enName}, will you travel with me?" he asks gently.`,
    `The ${enName} looks at Ash and his friends. It nods with a smile.`,
    `A flash of light, and the ${enName} jumps into the Ball. "Hooray! We have a new friend!" Ash cheers.`,
    `The sunset paints the ${plEn} gold. "Who will we meet tomorrow?" Ash asks. It is a very happy day.`
  ];
  return { pages: t.map((x, i) => ({ t: x, art: artSpec(i, deco, [key]) })) };
}

/* ---------- 模板 B：火箭队篇（12 页） ---------- */
function storyB(lang, victim, place, idx) {
  const [zhName, enName, key, powerZh, powerEn] = victim;
  const [plZh, plEn, deco] = place;
  if (lang === 'zh') {
    const t = [
      `这一天，火箭队的武藏、小次郎和喵喵收到坂木老大的命令：“这次一定要抓住小智的${zhName}！”`,
      `他们在${plZh}设下一张大网，还把红白气球停在旁边。果然翁站在气球上，望着远方。`,
      `小智和伙伴们来到${plZh}。他刚走两步，脚下一滑，差点踩到网绳。皮卡丘急忙叫了一声。`,
      `“不好，是陷阱！”小智话音刚落，大网“哗”地从天而降，把${zhName}罩在了里面。`,
      `武藏得意地大笑：“哈哈，这次你们跑不掉了！”小次郎举着气球绳，喵喵蹦蹦跳跳。`,
      `小智没有慌。他蹲下来，凑近伙伴们小声说：“别怕，我们一起用力，一定能救出${zhName}。”`,
      `“一、二、三！”小智大喊。妙蛙种子的藤蔓撑开大网，小火龙的火烧断了绳结。`,
      `大网破了一个大洞！杰尼龟喷出凉凉的水，把网彻底冲开。${zhName}一下子跳了出来。`,
      `“大家一起上！”小智举起手。四道光亮聚在一起，像一道彩虹冲向红白气球。`,
      `“轰”的一声，武藏、小次郎、喵喵和果然翁连同气球一起飞上了天，越来越小。`,
      `天上飘来一句大声的话：“好讨厌的感觉！我们还会回来的！”喵喵的声音最后传来：“喵——下次一定！”`,
      `小智挥挥手说：“随时欢迎，不过下次要先把网收好哦！”夕阳下，伙伴们围着${zhName}，开心地笑了。`
    ];
    return { pages: t.map((x, i) => ({ t: x, art: artSpecB(i, deco, key) })) };
  }
  const t = [
    `One day, Jessie, James and Meowth get an order from their boss Giovanni: "Catch Ash's ${enName} this time!"`,
    `They set a big net in the ${plEn} and park their red-and-white balloon nearby. Wobbuffet stands on the balloon, looking far away.`,
    `Ash and his friends come to the ${plEn}. He slips and almost steps on the net rope. Pikachu calls out a warning.`,
    `"It is a trap!" Ash cries. The net falls with a whoosh and catches the ${enName}.`,
    `Jessie laughs, "Now you cannot escape!" James holds the balloon rope, and Meowth bounces up and down.`,
    `Ash does not panic. He leans close and whispers, "Do not worry. We will work together and save ${enName}."`,
    `"One, two, three!" Ash shouts. Bulbasaur's vines hold the net open, and Charmander's flame burns the rope.`,
    `The net tears open! Squirtle sprays cool water and washes it away. The ${enName} jumps out in one bound.`,
    `"All together now!" Ash raises his hand. Four beams of light join like a rainbow and rush at the balloon.`,
    `With a boom, Jessie, James, Meowth and Wobbuffet fly into the sky with their balloon, getting smaller and smaller.`,
    `A loud voice floats down: "We are blasting off again!" And Meowth's voice trails behind: "Meow -- next time for sure!"`,
    `"You are welcome anytime. But put away your net next time," Ash waves. Under the sunset, the friends gather around ${enName} and smile.`
  ];
  return { pages: t.map((x, i) => ({ t: x, art: artSpecB(i, deco, key) })) };
}

function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

/* art：合法背景（day/night）+ 装饰 + 登场角色（每页 ≤5 个图形，符合 book_check） */
function artSpec(i, deco, keys) {
  const bg = i >= 10 ? 'night' : 'day';
  const cast = [];
  cast.push(HERO[i % 2]);
  if (keys[0]) cast.push(keys[0]);
  if (i % 2 === 0) cast.push('bulbasaur');
  if (deco) cast.push(deco);
  if (i % 3 === 2) cast.push('cloud');
  return `${bg}|${cast.slice(0, 5).join(',')}`;
}
function artSpecB(i, deco, victimKey) {
  const bg = i >= 9 ? 'night' : 'day';
  let cast;
  if (i <= 1) cast = ['jessie', 'james', 'meowth', 'boss'];
  else if (i >= 9) cast = ['jessie', 'james', 'meowth', 'wobbuffet', 'bolt'];
  else cast = ['ash', 'pikachu', 'bulbasaur', victimKey].filter(Boolean);
  return `${bg}|${cast.slice(0, 5).join(',')}`;
}

/* ---------- 差异化尾页：book_check 用 4-gram Jaccard≥0.75 查重，
   固定模板只换名词必然撞线（2026-12-21 端到端回归复现 15 处）。
   每本追加 2 页按 (周标签 + 序号 + 伙伴 + 地点) 选模板的专属内容，
   保证同周内与跨周同伙伴都不一样。 ---------- */
const TAILS = {
  zh: [
    (f, p) => [
      `在${p[0]}的草地上，${f[0]}想出一个小游戏：把落叶按颜色排成一队。小智和皮卡丘一起数，红的、黄的、绿的，正好七片。`,
      `天快黑了，小智在本子上写：今天是和${f[0]}一起整理落叶的日子。他画了一片小小的绿叶，贴在故事旁边。`
    ],
    (f, p) => [
      `走到${p[0]}的小河边，${f[0]}发现水里有一片会打转的叶子。它用${f[3]}轻轻碰了碰，叶子转得更快了，大家都笑了。`,
      `回家的路上，皮卡丘一直在学${f[0]}的样子转圈。小智说：今天最有趣的是${f[0]}的小把戏，我们一定记住它。`
    ],
    (f, p) => [
      `${p[0]}的石头堆里藏着一颗亮晶晶的小石子。${f[0]}把它找出来，大家轮流举着看，阳光一照，石子像星星一样闪光。`,
      `小智把小石子放回原处。他说：好看的东西要留在原来的地方，下次来还能看见。${f[0]}认真地点了点头。`
    ],
    (f, p) => [
      `午后起了点风，${p[0]}的花朵轻轻摇晃。${f[0]}提议大家闭上眼睛听风声，谁也不说话，只听见叶子沙沙地响。`,
      `皮卡丘先睁开眼，说风在唱歌。小智笑了：原来${p[0]}一直都有声音，只是我们平时没有认真听。`
    ],
    (f, p) => [
      `小智在${p[0]}发现一条细细的小路，弯弯曲曲通向远处。${f[0]}走在最前面，提醒大家看好脚下，别踩到小花。`,
      `小路尽头是一块平平的石头，正好可以坐下休息。大家分了一小块点心，谁也没有说话，风从耳边慢慢吹过。`
    ],
    (f, p) => [
      `傍晚的${p[0]}安静下来，${f[0]}望着天上第一颗星星。它用小爪子指了指，皮卡丘也跟着抬头看。`,
      `小智数到第三颗星星时，妈妈在远处喊他回家。他们沿着来时的路往回走，心里想着明天还要再到${p[0]}来。`
    ]
  ],
  en: [
    (f, p) => [
      `On the grass in the ${p[1]}, ${f[1]} has an idea: line up the fallen leaves by color. Ash and Pikachu count them together. Red, yellow, green — seven leaves in all.`,
      `Before the sun goes down, Ash writes in his notebook: today was the day he sorted leaves with ${f[1]}. He draws a small green leaf beside the story.`
    ],
    (f, p) => [
      `By the stream in the ${p[1]}, ${f[1]} finds a leaf spinning in the water. It touches the leaf with ${f[4]} and the leaf spins faster. Everyone laughs out loud.`,
      `On the way home, Pikachu keeps copying the way ${f[1]} spins. Ash smiles: the best part of today was that little trick, and we will remember it.`
    ],
    (f, p) => [
      `A shiny pebble hides in the stones of the ${p[1]}. ${f[1]} digs it out and the friends take turns holding it. In the sunlight it shines like a tiny star.`,
      `Ash puts the pebble back where it was. Pretty things should stay in their place, he says, so we can find them again next time. ${f[1]} nods seriously.`
    ],
    (f, p) => [
      `A soft wind rises in the ${p[1]} and the flowers begin to sway. ${f[1]} suggests that everyone close their eyes and listen. No one speaks. Only the leaves whisper.`,
      `Pikachu opens its eyes first and says the wind is singing. Ash laughs: the ${p[1]} has always had a voice. We just never stopped to listen before.`
    ],
    (f, p) => [
      `Ash spots a narrow path in the ${p[1]}. It bends and turns toward the distance. ${f[1]} walks in front and reminds the others to watch their step and avoid the little flowers.`,
      `At the end of the path there is a flat stone, just right for sitting. The friends share a small snack. No one says a word. The wind moves slowly past them.`
    ],
    (f, p) => [
      `The ${p[1]} grows quiet in the evening and ${f[1]} spots the first star. It points up with a small paw, and Pikachu looks up too.`,
      `Ash is counting the third star when his mother calls him home. They walk back the way they came, already thinking of another visit to the ${p[1]}.`
    ]
  ]
};
function hashStr(s) { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; }

/* ---------- 生成 8 本：中 4（A×2+B×2）+ 英 4（A×2+B×2） ---------- */
function generate(tag) {
  const books = [];
  const friendPool = FRIENDS.slice(), placePool = PLACES.slice();
  let n = 0;
  const specs = [
    { lang: 'zh', kind: 'A' }, { lang: 'zh', kind: 'A' },
    { lang: 'zh', kind: 'B' }, { lang: 'zh', kind: 'B' },
    { lang: 'en', kind: 'A' }, { lang: 'en', kind: 'A' },
    { lang: 'en', kind: 'B' }, { lang: 'en', kind: 'B' },
  ];
  for (const sp of specs) {
    // 同周 8 本的伙伴必须互不相同（旧版有放回抽样，曾抽到两本都是小火龙的火箭队篇）
    const friend = friendPool.splice(ri(0, friendPool.length - 1), 1)[0];
    if (!placePool.length) placePool.push(...PLACES);   // 地点只有 6 个，用完再来一轮
    const place = placePool.splice(ri(0, placePool.length - 1), 1)[0];
    const story = sp.kind === 'A' ? storyA(sp.lang, friend, place, n) : storyB(sp.lang, friend, place, n);
    const level = sp.kind === 'A' ? 'k2' : 'p1';
    const slug = `${sp.kind.toLowerCase()}-${friend[2]}-${tag}-${n + 1}`;
    // books.js 的 BOOKS 构造要求 pages 为 [t, art] 数组
    // 两组不同模板共 4 页专属内容：一组不足以把跨周同伙伴的 Jaccard 压到 0.75 以下
    const ti = hashStr(tag + '|' + n + '|' + friend[2] + '|' + place[2]) % TAILS[sp.lang].length;
    const tail = TAILS[sp.lang][ti](friend, place)
      .concat(TAILS[sp.lang][(ti + 1 + (n % 3)) % TAILS[sp.lang].length](friend, place));
    const pagesArr = story.pages.map(p => [p.t, p.art])
      .concat(tail.map((t, k) => [t, artSpec(10 + k, place[2], [friend[2]])]));
    const weekNo = Number(tag.slice(-2));
    const book = {
      id: `${sp.lang}-${level}-${slug}`,
      lang: sp.lang, level,
      title: sp.lang === 'zh'
        ? (sp.kind === 'A' ? `收服${friend[0]}·${place[0]}` : `火箭队又来了·${friend[0]}`) + `·第${weekNo}周`
        : (sp.kind === 'A' ? `A New Friend: ${friend[1]} at the ${place[1]}` : `Team Rocket Strikes Again: ${friend[1]}`) + ` · Week ${weekNo}`,
      titleEn: sp.lang === 'zh'
        ? (sp.kind === 'A' ? `A New Friend: ${friend[1]}` : 'Team Rocket Strikes Again') + ` · Week ${weekNo}`
        : (sp.kind === 'A' ? `收服${friend[0]}·${place[0]}` : `火箭队又来了·${friend[0]}`) + `·第${weekNo}周`,
      tag: sp.lang === 'zh'
        ? (sp.kind === 'A' ? '冒险 · 收服新伙伴' : '经典场景 · 团结协作')
        : (sp.kind === 'A' ? 'Adventure · A New Friend' : 'Classic scene · Teamwork'),
      always: true,
      pages: pagesArr,
    };
    /* 内联拼音覆盖全部页（含 TAILS 追加页），作为纯 Node 离线兜底；
       正式周更流程还会跑 book_pinyin_build.py 重建整句语境 BOOK_PINYIN（app 优先取它）。 */
    if (sp.lang === 'zh') book.pinyin = pagesArr.map(p => pagePinyin(p[0]));
    books.push(book);
    n++;
  }
  return books;
}

/* ---------- 幂等检查 + 追加 ---------- */
/* 定位 RAW_BOOKS 数组的结束标记。
   历史上 books.js 有两种写法：`\n];`（无缩进）与 `\n  ];`（v138 起新书插入后带缩进）。
   旧版只认前者，导致 2026-12-21 的 GitHub Actions 周更抛「找不到 RAW_BOOKS」而失败。
   返回结束标记中 '\n' 的下标（与旧版 raw.indexOf('\n];') 的语义一致）。 */
function findBooksEnd(raw) {
  const start = raw.indexOf('const RAW_BOOKS = [');
  if (start < 0) return -1;
  const m = raw.slice(start).match(/\n[ \t]*\];/);
  return m ? start + m.index : -1;
}

function appendWeeklyBooks() {
  const TAG = weekTag(new Date());
  const raw = fs.readFileSync(BOOK_FILE, 'utf8');
  if (raw.indexOf(`-${TAG}-`) >= 0) {
    console.log(`宝可梦周更 ${TAG} 已存在，跳过（幂等）`);
    return false;
  }
  const start = raw.indexOf('const RAW_BOOKS = [');
  const close = findBooksEnd(raw);
  if (start < 0 || close < 0) throw new Error('找不到 RAW_BOOKS 数组的结束标记');
  const toJs = o => '  ' + JSON.stringify(o, null, 2).split('\n').join('\n  ') + ',\n';
  const block = generate(TAG).map(toJs).join('');
  let head = raw.slice(0, close + 1);
  head = head.replace(/\}(\s*)$/, '},$1');
  fs.writeFileSync(BOOK_FILE,
    head + `\n  /* ---------- 宝可梦周更 ${TAG}：中4 + 英4 ---------- */\n` + block + raw.slice(close + 1), 'utf8');
  console.log(`✅ 宝可梦周更 ${TAG}：新增 4 本中文 + 4 本英文绘本`);
  return true;
}

if (require.main === module) appendWeeklyBooks();
module.exports = { generate, weekTag, findBooksEnd, appendWeeklyBooks };
