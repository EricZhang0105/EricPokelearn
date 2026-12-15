/* v137：把《小智和皮卡丘的冒险之旅》第一季 8 集做成中文绘本，加入书架。
 * 原文逐段保留，按情节切成每集 12 页；每页配真实立绘 art key。
 * 幂等：已存在 __S1 标记的集数会跳过。
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, 'js', 'books.js');
const MARK = '__ASH_S1';
let src = fs.readFileSync(FILE, 'utf8');

/* 每集：id / level / 标题 / tag / 12 页 [正文, art] */
const BOOKS = [
  {
    id: 'zh-k2-ash-quarrel', level: 'k2', title: '皮卡丘和喷火龙的大吵架',
    tag: '小智冒险 · 友谊',
    pages: [
      ['一天，小智带着皮卡丘、喷火龙、杰尼龟和妙蛙种子来到了一片美丽的草原。', 'day|ash,pikachu,charizard,squirtle'],
      ['小智宣布：「今天我们要举行宝可梦跑步比赛！第一名可以获得一大袋宝可梦能量方块！」', 'day|ash,pikachu,bulbasaur'],
      ['皮卡丘兴奋地跳了起来。「皮卡皮卡！」喷火龙却不屑地说：「吼！」它觉得自己会飞，根本不需要参加跑步比赛。', 'day|pikachu,charizard'],
      ['比赛开始了！皮卡丘跑得飞快，杰尼龟在后面慢慢爬，妙蛙种子则利用藤鞭荡过障碍物。', 'day|pikachu,squirtle,bulbasaur'],
      ['喷火龙偷偷飞到了终点。小智发现后，严肃地说：「喷火龙！比赛规定是跑步，不是飞行！」', 'day|ash,charizard'],
      ['喷火龙生气了，认为小智偏心。皮卡丘也不服气，觉得喷火龙总是欺负其他伙伴。两个宝可梦开始吵架。', 'day|pikachu,charizard'],
      ['喷火龙故意喷出一团火焰，把皮卡丘吓了一跳。皮卡丘马上使出十万伏特，把喷火龙电得浑身发麻。', 'day|pikachu,charizard,bolt'],
      ['就在这时，草原旁边突然出现了一辆奇怪的机器。原来是火箭队！武藏大喊：「趁着你们吵架，我们终于可以抓走皮卡丘了！」', 'day|jessie,james,meowth'],
      ['小次郎启动捕捉机器，喵喵拿出一个巨大的磁铁。皮卡丘被吸了起来！', 'day|pikachu,meowth,jessie'],
      ['喷火龙看到皮卡丘有危险，马上冲了过去。它用翅膀挡住磁铁，然后喷出火焰。可是火箭队又放出了第二个捕捉网。', 'day|charizard,pikachu,bolt'],
      ['小智大喊：「喷火龙！皮卡丘！你们必须合作！」皮卡丘跳到喷火龙的背上，使出十万伏特；喷火龙紧接着使出喷射火焰。轰！机器冒出浓烟。', 'day|ash,pikachu,charizard,bolt'],
      ['火箭队被打飞到天上：「好讨厌的感觉，我们还会回来的！」喷火龙和皮卡丘终于和好了。小智笑着说：「真正的伙伴不是永远不吵架，而是朋友遇到危险时愿意挺身而出！」', 'night|jessie,james,meowth,wobbuffet,ash,pikachu,charizard'],
    ]
  },
  {
    id: 'zh-k2-ash-charizard-obey', level: 'k2', title: '喷火龙不听话了',
    tag: '小智冒险 · 帮助',
    pages: [
      ['一天，小智带着伙伴们来到了一座火山附近。喷火龙非常兴奋，觉得自己是队伍里最强大的宝可梦，决定独自去火山顶上探险。', 'day|ash,charizard'],
      ['小智喊道：「喷火龙，等等我们！」可是喷火龙头也不回地飞走了。皮卡丘摇摇头：「皮卡皮卡……」', 'day|ash,pikachu,charizard'],
      ['与此同时，喷火龙发现了一只受伤的小火龙。小火龙的脚被石头压住了，怎么也挣脱不开。', 'day|charmander'],
      ['喷火龙尝试用爪子搬开石头，但石头太重了。它开始着急。', 'day|charizard,charmander'],
      ['突然，喷火龙听到了一个熟悉的声音。「皮卡！皮卡！」皮卡丘、小智和其他伙伴终于赶到了。', 'day|ash,pikachu,charizard'],
      ['小智说：「我们一起来帮助它！」杰尼龟用水枪冲洗石头周围的泥土。', 'day|ash,squirtle,charmander'],
      ['妙蛙种子伸出藤鞭，把石头慢慢拉开。喷火龙则小心翼翼地抱起小火龙。大家终于救出了它！', 'day|bulbasaur,charizard,charmander'],
      ['就在这时，天空中出现了火箭队的热气球。武藏拿着扩音器大喊：「我们发现了稀有的小火龙！这次一定要带回去交给坂木老大！」', 'day|jessie,james,meowth,boss'],
      ['火箭队放下一个巨大的捕捉笼。小智大喊：「喷火龙，保护小火龙！」喷火龙立刻挡在小火龙前面。', 'day|ash,charizard,charmander'],
      ['皮卡丘跳上树枝，发动十万伏特；杰尼龟用水枪打湿了火箭队的机器；喷火龙再使出喷射火焰。', 'day|pikachu,squirtle,charizard,bolt'],
      ['机器瞬间失灵，火箭队的热气球开始旋转。「不好了！又要出事了！」砰！四个人一起飞上天空。', 'night|jessie,james,meowth,wobbuffet'],
      ['「好讨厌的感觉，我们还会回来的！」喷火龙终于明白，真正的强大不是一个人什么都能做到，而是知道什么时候需要伙伴。', 'night|charizard,charmander,ash'],
    ]
  },
  {
    id: 'zh-p1-ash-super-trap', level: 'p1', title: '火箭队的超级捕捉计划',
    tag: '小智冒险 · 齐心',
    pages: [
      ['这一天，小智一行人来到了一座科技城市。皮卡丘正在街上开心地吃着宝可梦专用的水果。', 'day|ash,pikachu'],
      ['突然，一辆黑色卡车停在了路边。车上跳下来三个熟悉的身影——武藏、小次郎和喵喵！', 'day|jessie,james,meowth'],
      ['喵喵拿出一张坂木老大交给他们的任务书，上面写着：「抓住皮卡丘和小智最强大的宝可梦！」', 'day|meowth,boss,jessie'],
      ['武藏得意地笑了：「这次我们准备了超级捕捉机器！」他们按下按钮，城市上空出现了一个巨大的机械章鱼。', 'day|jessie,james'],
      ['章鱼伸出八条机械手臂。嗖！嗖！嗖！皮卡丘、喷火龙和杰尼龟全部被抓住了。', 'day|pikachu,charizard,squirtle'],
      ['小智急得大喊：「放开我的伙伴！」可是火箭队已经启动了机器，把宝可梦们关进了一个透明的能量球。', 'day|ash,pikachu,charizard'],
      ['小智没有放弃，他偷偷让妙蛙种子躲进机器下面。妙蛙种子用藤鞭缠住了机械章鱼的电线，机器突然停止工作！', 'day|ash,bulbasaur'],
      ['皮卡丘趁机发动十万伏特；喷火龙用喷射火焰烧断了捕捉网；杰尼龟则用水枪把火箭队冲得东倒西歪。', 'day|pikachu,charizard,squirtle,bolt'],
      ['喵喵抱住武藏：「救命喵！机器要爆炸了！」', 'day|meowth,jessie,james'],
      ['果然翁突然出现：「索南斯！」它使出了镜面反射，所有攻击反弹到了火箭队的机器上。', 'day|wobbuffet,bolt'],
      ['轰隆！机器爆炸了，火箭队被炸上了天空。武藏、小次郎和喵喵大喊：「好讨厌的感觉，我们还会回来的！」', 'night|jessie,james,meowth,wobbuffet'],
      ['小智摸摸大家的脑袋：「只要大家齐心协力，就没有解决不了的困难！」', 'night|ash,pikachu,charizard,squirtle,bulbasaur'],
    ]
  },
  {
    id: 'zh-p1-ash-pikachu-lost', level: 'p1', title: '皮卡丘失踪了',
    tag: '小智冒险 · 寻找',
    pages: [
      ['一天早上，小智醒来后发现一件奇怪的事情——皮卡丘不见了！', 'day|ash'],
      ['「皮卡丘？皮卡丘！」小智找遍了帐篷、树林和河边，都没有找到它。小智非常担心。', 'day|ash'],
      ['喷火龙说：「吼！」它决定飞到天空中寻找皮卡丘。', 'day|charizard'],
      ['杰尼龟跑到河边寻找，妙蛙种子则利用藤鞭检查树上的鸟巢。', 'day|squirtle,bulbasaur'],
      ['终于，喷火龙发现了一条奇怪的黄色尾巴。它降落下来。', 'day|charizard,pikachu'],
      ['原来皮卡丘被困在一个山洞里，它正在帮助一群受伤的小波波。', 'day|pikachu,pidgey'],
      ['皮卡丘为了保护小波波，不小心被落下的石头挡住了出口。小智赶紧跑过去：「皮卡丘！我们来救你了！」', 'day|ash,pikachu,pidgey'],
      ['可是就在大家准备搬开石头时，火箭队出现了。武藏笑着说：「原来皮卡丘在这里！真是踏破铁鞋无觅处！」', 'day|jessie,james,meowth'],
      ['小次郎拿出一个大网枪，喵喵启动了捕捉装置。小智大喊：「大家保护皮卡丘！」', 'day|pikachu,meowth'],
      ['杰尼龟使出水枪冲坏捕捉装置；妙蛙种子用藤鞭把武藏和小次郎绑在一起；喷火龙一口气喷出巨大的火焰；皮卡丘也使出了十万伏特！', 'day|squirtle,bulbasaur,charizard,pikachu,bolt'],
      ['火箭队的机器瞬间爆炸。武藏、小次郎、喵喵和果然翁飞上了天空：「好讨厌的感觉，我们还会回来的！」', 'night|jessie,james,meowth,wobbuffet'],
      ['小智抱起皮卡丘：「以后不要一个人冒险了，好吗？」皮卡丘点点头。他知道，真正的朋友即使暂时分开，也一定会努力找到彼此。', 'night|ash,pikachu'],
    ]
  },
  {
    id: 'zh-p2-ash-shiny-eevee', level: 'p2', title: '神秘的闪光宝可梦',
    tag: '小智冒险 · 相遇',
    pages: [
      ['一天晚上，小智和伙伴们在森林里露营。突然，天空中闪过一道彩色的光芒。', 'night|ash,pikachu'],
      ['皮卡丘兴奋地指着天空：「皮卡皮卡！」小智拿出宝可梦图鉴，可是图鉴竟然没有任何资料！', 'night|pikachu,ash'],
      ['第二天，小智发现森林里出现了一只闪闪发光的伊布。它的毛发在阳光下会变成七种不同的颜色。', 'day|eevee,rainbow'],
      ['小智惊讶地说：「这是一只闪光伊布！」可小智刚准备上前打招呼，伊布就跑进了树林。', 'day|ash,eevee'],
      ['原来伊布非常害羞。小智决定不追赶它，而是每天在森林里放一些树果。', 'day|eevee,apple'],
      ['几天后，伊布终于主动走到了小智面前。可是火箭队也发现了这只特别的宝可梦。', 'day|ash,eevee,jessie'],
      ['他们偷偷搭建了一个巨大的捕捉陷阱。伊布刚走到树果旁边，就掉进了陷阱。', 'day|eevee,james,meowth'],
      ['小智立刻喊道：「伊布！别害怕！」皮卡丘跳到陷阱旁边，使出十万伏特。', 'day|ash,pikachu,eevee,bolt'],
      ['喷火龙从天空中俯冲下来，喷射火焰烧断了捕捉网。伊布终于逃了出来。', 'day|charizard,eevee'],
      ['火箭队气得直跺脚。武藏大喊：「为什么每次都是你们！」机器突然发生爆炸，火箭队被炸飞了。', 'night|jessie,james,meowth,wobbuffet'],
      ['「好讨厌的感觉，我们还会回来的！」伊布开心地跳到了小智怀里。', 'night|ash,eevee'],
      ['小智决定让伊布自由地生活在森林里。虽然没有收服它，但他获得了一位特别的朋友。', 'day|ash,eevee,flower'],
    ]
  },
  {
    id: 'zh-p2-ash-charizard-training', level: 'p2', title: '喷火龙的神秘训练',
    tag: '小智冒险 · 努力',
    pages: [
      ['喷火龙最近变得非常奇怪。每天清晨，它都会偷偷离开营地。', 'day|charizard'],
      ['小智觉得很奇怪：「喷火龙到底在做什么呢？」', 'day|ash,pikachu'],
      ['有一天，小智和皮卡丘偷偷跟了上去。他们发现喷火龙正在瀑布下面训练。', 'day|ash,pikachu,charizard'],
      ['它不断练习喷射火焰，可是每次都不能准确击中远处的目标。喷火龙有些沮丧。', 'day|charizard'],
      ['小智走出来：「原来你在这里训练呀！」喷火龙不好意思地转过头。', 'day|ash,charizard'],
      ['小智说：「你已经很厉害了，不需要因为失败而难过。」', 'day|ash,charizard,pikachu'],
      ['就在这时，火箭队乘坐着一架巨大的机械鸟飞了过来。武藏大喊：「今天我们要抓走喷火龙！」', 'day|jessie,james,meowth'],
      ['机械鸟发射了捕捉绳索。喷火龙躲开了第一条，却被第二条缠住了翅膀。', 'day|charizard,jessie'],
      ['皮卡丘马上发动十万伏特，可是机械鸟有绝缘保护，电流没有起作用。', 'day|pikachu,bolt'],
      ['小智想了想：「喷火龙！使用你的新绝招！」喷火龙深吸一口气，这一次它没有着急，而是集中全部注意力。', 'day|ash,charizard'],
      ['一道巨大的火焰准确击中了机械鸟的发动机。轰！火箭队连人带机器飞向天空：「好讨厌的感觉，我们还会回来的！」', 'night|jessie,james,meowth,wobbuffet,charizard'],
      ['喷火龙终于掌握了新的火焰技巧。小智高兴地说：「太棒了！努力训练一定会有收获！」', 'night|ash,charizard'],
    ]
  },
  {
    id: 'zh-p2-ash-meowth-disguise', level: 'p2', title: '喵喵假扮成皮卡丘',
    tag: '小智冒险 · 机智',
    pages: [
      ['这一天，小智正在森林里休息。突然，一只皮卡丘从树林里跑了出来。', 'day|ash,pikachu'],
      ['「皮卡皮卡！」小智高兴地抱起它。可是皮卡丘今天怎么有点奇怪？', 'day|ash,meowth'],
      ['它不会十万伏特，也不喜欢吃树果，甚至还会说话！小智觉得不对劲。', 'day|meowth'],
      ['原来，这是喵喵穿上了皮卡丘服装！真正的皮卡丘则被关在火箭队的秘密基地里。', 'day|meowth,pikachu,jessie'],
      ['喵喵一边假装可爱，一边偷偷把小智的宝可梦带进捕捉房间。', 'day|meowth,ash'],
      ['终于，喵喵露出了真面目：「哈哈哈！你们都上当了喵！」武藏和小次郎从树林里跳了出来。', 'day|jessie,james,meowth'],
      ['他们启动了捕捉机器。小智大喊：「原来你们一直在骗我们！」', 'day|ash,jessie,james'],
      ['这时，真正的皮卡丘突然从机器里挣脱出来，跳到小智肩膀上。「皮卡丘！」', 'day|pikachu,ash'],
      ['小智命令喷火龙发动喷射火焰，杰尼龟使用水枪，妙蛙种子使用藤鞭，皮卡丘则使出最强的十万伏特！', 'day|charizard,squirtle,bulbasaur,pikachu,bolt'],
      ['火箭队的机器被彻底摧毁。武藏、小次郎、喵喵和果然翁飞向天空。', 'night|jessie,james,meowth,wobbuffet'],
      ['「好讨厌的感觉，我们还会回来的！」喵喵一边飞一边大喊：「下次我一定要变得更像皮卡丘喵！」', 'night|jessie,james,meowth,wobbuffet'],
      ['小智和皮卡丘哈哈大笑。', 'night|ash,pikachu'],
    ]
  },
  {
    id: 'zh-p2-ash-battle-festival', level: 'p2', title: '宝可梦大乱斗',
    tag: '小智冒险 · 比赛',
    pages: [
      ['小智来到了一座宝可梦训练比赛场，这里将举行一场特别的宝可梦团队比赛。参赛队伍必须由三只宝可梦组成。', 'day|ash'],
      ['小智决定派出皮卡丘、喷火龙和杰尼龟。比赛开始！', 'day|ash,pikachu,charizard,squirtle'],
      ['第一场，皮卡丘对战一只速度极快的电飞鼠。皮卡丘利用灵活的身手赢得了比赛。', 'day|pikachu,emolga'],
      ['第二场，喷火龙对战一只强壮的怪力。喷火龙使用喷射火焰，漂亮地取得了胜利。', 'day|charizard,machoke'],
      ['第三场，杰尼龟对战一只大岩蛇。杰尼龟使用水枪，让大岩蛇失去了战斗能力。', 'day|squirtle,onix'],
      ['小智的队伍成功进入决赛！可是火箭队也偷偷报名了，他们穿上了奇怪的宝可梦训练家服装。', 'day|ash,jessie,james,meowth'],
      ['武藏派出阿柏怪，小次郎派出瓦斯弹，喵喵亲自上场，果然翁则站在旁边不断喊：「索南斯！」', 'day|arbok,koffing,meowth,wobbuffet'],
      ['比赛一开始，火箭队就偷偷启动了秘密捕捉机器，把皮卡丘、喷火龙和杰尼龟全部吸了进去。', 'day|pikachu,charizard,squirtle'],
      ['小智大喊：「大家不要放弃！」皮卡丘在笼子里发动十万伏特；喷火龙用喷射火焰烧坏了控制器；杰尼龟用水枪冲开了笼门。', 'day|pikachu,charizard,squirtle,bolt'],
      ['三只宝可梦终于重获自由，它们一起发动攻击。轰隆！火箭队的捕捉机器爆炸了。', 'day|pikachu,charizard,squirtle,bolt'],
      ['武藏、小次郎、喵喵和果然翁被打飞到了天空：「好讨厌的感觉，我们还会回来的！」', 'night|jessie,james,meowth,wobbuffet'],
      ['小智的队伍获得了比赛冠军！大家一起举起奖杯。小智说：「今天的胜利属于每一个伙伴！」第一季八个故事，圆满结束！', 'night|ash,pikachu,charizard,squirtle'],
    ]
  },
];

const TITLE_EN = {
  'zh-k2-ash-quarrel': "Pikachu and Charizard's Big Fight",
  'zh-k2-ash-charizard-obey': 'Charizard Does Not Listen',
  'zh-p1-ash-super-trap': "Team Rocket's Super Trap",
  'zh-p1-ash-pikachu-lost': 'Pikachu Is Missing',
  'zh-p2-ash-shiny-eevee': 'The Shiny Pokemon',
  'zh-p2-ash-charizard-training': "Charizard's Secret Training",
  'zh-p2-ash-meowth-disguise': 'Meowth Pretends to Be Pikachu',
  'zh-p2-ash-battle-festival': 'The Great Pokemon Battle'
};

function ser(book){
  const lines = book.pages.map(p => `        ${JSON.stringify(p)}`).join(',\n');
  return `  {
    "id": "${book.id}",
    "lang": "zh",
    "level": "${book.level}",
    "title": ${JSON.stringify(book.title)},
    "titleEn": ${JSON.stringify(TITLE_EN[book.id] || '')},
    "tag": ${JSON.stringify(book.tag)},
    "always": true,
    "pages": [
${lines}
    ]
  }`;
}

const existing = new Set(BOOKS.map(b => b.id));
const already = [...existing].filter(id => src.includes(`"id": "${id}"`));
const toAdd = BOOKS.filter(b => !already.includes(b.id));
if (!toAdd.length) { console.log('8 集已全部存在，幂等跳过'); process.exit(0); }

const startIdx = src.indexOf('const RAW_BOOKS = [');
if (startIdx < 0) { console.error('找不到 RAW_BOOKS 起点'); process.exit(1); }
const endIdx = src.indexOf('\n  ];', startIdx);
if (endIdx < 0) { console.error('找不到 RAW_BOOKS 数组结尾'); process.exit(1); }
/* 结尾前已有 "  }," 尾逗号——直接插入本批（逗号分隔），保留原有 ]; */
const before = src.slice(0, endIdx);
const after = src.slice(endIdx);
if (!/\},\s*$/.test(before)) { console.error('RAW_BOOKS 结尾前不是对象结束'); process.exit(1); }
src = before + '  /* ' + MARK + ' 小智和皮卡丘的冒险之旅 · 第一季 8 集 */\n' +
  toAdd.map(ser).join(',\n') + ',\n' + after;
fs.writeFileSync(FILE, src, 'utf8');
console.log(`追加 ${toAdd.length} 集：${toAdd.map(b => b.id).join(' ')}`);
console.log(`跳过已存在 ${already.length} 集`);
