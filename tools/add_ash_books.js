#!/usr/bin/env node
/* =========================================================
   v122 · 小智冒险系列绘本（中英各 4 本）
   ---------------------------------------------------------
   故事线：森林冒险 → 火箭队设陷阱抓皮卡丘 → 伙伴协作 →
           火箭队被打飞，留下经典台词「好讨厌的感觉！我们还会回来的！」
   全部 always:true：上线即可读，不等每周解锁。
   幂等：按 id 判断，重复运行不会重复追加。
   用法：node tools/add_ash_books.js
   ========================================================= */
const fs = require('fs'), path = require('path');
const FILE = path.resolve(__dirname, '..', 'js', 'books.js');

const BOOKS = [
  {
    id: 'zh-k2-ash-forest', lang: 'zh', level: 'k2', title: '小智和皮卡丘的森林冒险',
    titleEn: 'Ash and Pikachu in the Forest', tag: '冒险 · 友情', always: true, __EXP: true,
    pages: [
      ['小智带着皮卡丘走进森林。阳光从树叶间照下来，小鸟在枝头唱歌。小智说：“今天我们要一起去冒险！”皮卡丘开心地跳了起来。', 'day|child,pika,tree,bird'],
      ['他们看见一条小河。河水清清的，小鱼在水里游来游去。皮卡丘指着河对岸，轻轻叫了一声。小智说：“我们去找一座小桥吧。”', 'day|child,pika,bridge,fish'],
      ['他们走到大树下，看见一只小兔躲在叶子后面。小智蹲下来，小声说：“别怕，我们是朋友。”皮卡丘也眨了眨眼睛。', 'garden|child,pika,rabbit,tree'],
      ['忽然，天空暗了下来。风吹过大树，树叶沙沙地响。小智抬头一看，一朵乌云慢慢飘过来。他说：“要下雨了，我们快找地方躲一躲。”', 'rain|child,pika,tree,cloud'],
      ['小智和皮卡丘跑到一个小山洞里。山洞外面下起了大雨，噼里啪啦地打在石头上。皮卡丘靠在小智身边，一点也不害怕。', 'night|child,pika,star,cloud'],
      ['雨停了，天边出现一道彩虹。小智笑着说：“只要有你在，哪里都是好朋友的冒险。”皮卡丘也开心地叫起来，他们一起走出了森林。', 'day|child,pika,rainbow,bird']
    ]
  },
  {
    id: 'zh-k2-ash-rocket-trap', lang: 'zh', level: 'k2', title: '火箭队的圈套',
    titleEn: 'Team Rocket\'s Trap', tag: '勇气 · 保护朋友', always: true, __EXP: true,
    pages: [
      ['小智和皮卡丘走在小路上。路边的草丛里，有两个黑影悄悄跟着他们。那是火箭队！他们想抓住皮卡丘。', 'day|child,pika,tree,cloud'],
      ['火箭队在城市边搭起一个大大的红白气球。气球下面挂着一条绳子，正好挡在小路中间。小智没有看见，继续向前走。', 'day|child,pika,rocket,cloud'],
      ['忽然，一张大网从天而降！皮卡丘被网住了。小智吓了一跳，马上喊道：“快放开我的朋友！”皮卡丘在网里用力挣扎。', 'rain|child,pika,rocket,cloud'],
      ['火箭队哈哈大笑，说：“这只皮卡丘，我们要带走啦！”小智握紧拳头，想了想，从背包里拿出一个小球。', 'day|child,pika,rocket,box'],
      ['小智大声说：“皮卡丘，我们一起上！”皮卡丘发出一道亮亮的电光，把大网烧出了一个洞。小智趁机拉开了网绳。', 'day|child,pika,bolt,rocket'],
      ['皮卡丘跳到小智肩膀上。火箭队气得跺脚，红白气球慢慢升起来了。小智挥挥手说：“想抓我的伙伴，没那么容易！”', 'day|child,pika,rocket,cloud']
    ]
  },
  {
    id: 'zh-p1-ash-teamwork', lang: 'zh', level: 'p1', title: '伙伴们一起想办法',
    titleEn: 'Friends Work Together', tag: '合作 · 团队', always: true, __EXP: true,
    pages: [
      ['第二天，火箭队又来了。这一次，他们开着一辆红色小车，车上装着一个大大的笼子。小智说：“我们要一起想办法。”', 'day|child,pika,car,box'],
      ['小智请妙蛙种子用藤蔓把小路两边的树连起来。妙蛙种子点点头，绿色的藤蔓弯弯地绕在大树之间。', 'garden|child,pika,tree,leaf'],
      ['小火龙喷出一团暖暖的火焰，把笼子的门烤得热热的。杰尼龟吐出凉凉的水，把火箭队的车轮冲得打滑。', 'day|child,pika,sun,cloud'],
      ['皮卡丘跑到最前面，小智跟在后面。大家一起喊：“一、二、三！”皮卡丘放出亮亮的电光，正好打在笼子的锁上。', 'day|child,pika,bolt,star'],
      ['锁开了！笼门“啪”的一声弹开。火箭队你看看我，我看看你，不知道该怎么办。小智笑着说：“伙伴多，力量就大。”', 'day|child,pika,box,bird'],
      ['小鸟飞过来，围着皮卡丘唱歌。小智抱起皮卡丘，轻轻说：“谢谢你，我的好朋友。”他们一起向森林深处走去。', 'garden|child,pika,bird,flower']
    ]
  },
  {
    id: 'zh-p1-ash-blast-off', lang: 'zh', level: 'p1', title: '火箭队被打飞啦',
    titleEn: 'Team Rocket Blasts Off', tag: '经典场景 · 大团结', always: true, __EXP: true,
    pages: [
      ['火箭队不甘心，最后一次设下陷阱。他们在山顶放了一个大网，还把红白气球系在旁边。小智抬头说：“这是最后一场冒险啦。”', 'day|child,pika,rocket,cloud'],
      ['火箭队喊道：“小智，这次你逃不掉了！”小智一点也不慌。他回头看看身边的伙伴：皮卡丘、妙蛙种子、小火龙，还有杰尼龟。', 'day|child,pika,cat,dog,rabbit'],
      ['小智举起手，大声说：“大家一起来！”妙蛙种子抛出藤蔓，小火龙喷出火焰，杰尼龟冲出水流，皮卡丘放出最强的电光。', 'day|child,pika,bolt,star'],
      ['四道光亮聚在一起，像一道彩虹冲向天空。大网被炸开了，红白气球也被电得晃来晃去。火箭队站都站不稳了。', 'day|child,pika,bolt,rocket'],
      ['“轰”的一声，火箭队连同红白气球一起飞上了天。他们越飞越高，变成一个小小的黑点。小智和伙伴们仰头看着，哈哈大笑。', 'day|child,pika,rocket,cloud,star'],
      ['天上飘来一句大声的话：“好讨厌的感觉！我们还会回来的！”皮卡丘也跟着叫了一声。小智挥挥手：“随时欢迎，不过下次要先把网收好哦！”', 'day|child,pika,rainbow,rocket,cloud']
    ]
  },
  {
    id: 'en-k2-ash-forest-adventure', lang: 'en', level: 'k2', title: 'Ash and Pikachu in the Forest',
    titleEn: '小智和皮卡丘的森林冒险', tag: 'Adventure · Friends', always: true, __EXP: true,
    pages: [
      ['Ash and Pikachu walk into the forest. The sun shines through the trees. A little bird sings on a branch. Ash says, "Today we will have a big adventure!" Pikachu jumps up and down with joy.', 'day|child,pika,tree,bird'],
      ['They come to a small river. The water is clear and cool. Little fish swim here and there. Pikachu points to the other side. "Let us find a bridge," says Ash.', 'day|child,pika,bridge,fish'],
      ['Under a big tree, they see a shy rabbit. Ash bends down and speaks softly. "Do not be afraid. We are your friends." Pikachu blinks at the little rabbit.', 'garden|child,pika,rabbit,tree'],
      ['Suddenly the sky turns dark. The wind blows through the leaves. A big gray cloud moves over the forest. "It will rain soon," says Ash. "Let us find a safe place."', 'rain|child,pika,tree,cloud'],
      ['Ash and Pikachu run into a little cave. Outside, the rain falls on the rocks. Pikachu sits close to Ash. The cave is warm and dry, and they are not afraid at all.', 'night|child,pika,star,cloud'],
      ['When the rain stops, a bright rainbow fills the sky. Ash smiles and says, "With you by my side, every day is an adventure." Pikachu calls out happily, and they walk home together.', 'day|child,pika,rainbow,bird']
    ]
  },
  {
    id: 'en-k2-rocket-trap', lang: 'en', level: 'k2', title: 'Team Rocket\'s Trap',
    titleEn: '火箭队的圈套', tag: 'Courage · Brave friends', always: true, __EXP: true,
    pages: [
      ['Ash and Pikachu walk along a quiet road. In the grass, two dark shadows follow them. It is Team Rocket! They want to catch Pikachu.', 'day|child,pika,tree,cloud'],
      ['Near the town, Team Rocket builds a big red and white balloon. A long rope hangs down across the road. Ash does not see it. He keeps walking with Pikachu.', 'day|child,pika,rocket,cloud'],
      ['All at once, a big net falls from the sky! Pikachu is caught inside. Ash jumps back and shouts, "Let my friend go!" Pikachu pushes against the net.', 'rain|child,pika,rocket,cloud'],
      ['Team Rocket laughs out loud. "This Pikachu is coming with us!" Ash holds his little ball tight. Then he has an idea. He reaches into his bag.', 'day|child,pika,rocket,box'],
      ['Ash calls out, "Pikachu, now!" A bright bolt of light jumps from Pikachu. The net opens with a small hole. Ash pulls the rope and the net flies away.', 'day|child,pika,bolt,rocket'],
      ['Pikachu leans onto Ash\'s shoulder. Team Rocket stamps their feet. The balloon begins to rise. Ash waves and says, "My friends are not for sale!"', 'day|child,pika,rocket,cloud']
    ]
  },
  {
    id: 'en-p1-ash-teamwork', lang: 'en', level: 'p1', title: 'Friends Work Together',
    titleEn: '伙伴们一起想办法', tag: 'Teamwork · Friends', always: true, __EXP: true,
    pages: [
      ['The next day, Team Rocket comes back. This time they drive a little red car. A big cage sits on the back. Ash says, "We must work together."', 'day|child,pika,car,box'],
      ['Ash asks Bulbasaur to tie the trees with green vines. Bulbasaur nods and the vines bend between the trees. The friends are ready now.', 'garden|child,pika,tree,leaf'],
      ['Charmander breathes a warm puff of fire at the cage door. Squirtle shoots cool water at the car wheels. The red car begins to slide and spin.', 'day|child,pika,sun,cloud'],
      ['Pikachu runs to the front. Ash runs right behind him. "One, two, three!" they shout together. A bright bolt hits the lock, and the lock clicks open.', 'day|child,pika,bolt,star'],
      ['The cage door pops open. Team Rocket looks at each other and does not know what to do. Ash smiles and says, "When friends work together, we are strong."', 'day|child,pika,box,bird'],
      ['A little bird flies down and sings above Pikachu. Ash lifts his friend up and says, "Thank you, my good friend." They walk into the forest, side by side.', 'garden|child,pika,bird,flower']
    ]
  },
  {
    id: 'en-p1-rocket-blast-off', lang: 'en', level: 'p1', title: 'Team Rocket Blasts Off',
    titleEn: '火箭队被打飞啦', tag: 'Classic scene · Big finish', always: true, __EXP: true,
    pages: [
      ['Team Rocket does not give up. On the hill, they set one last big net. The red and white balloon waits beside it. Ash says, "This is our last adventure."', 'day|child,pika,rocket,cloud'],
      ['Team Rocket shouts, "Ash, you cannot run away this time!" Ash is not afraid. He looks at his friends: Pikachu, Bulbasaur, Charmander and Squirtle.', 'day|child,pika,cat,dog,rabbit'],
      ['Ash raises his hand and calls out, "Friends, together now!" Green vines fly out. Warm fire glows. Cool water rushes forward. Pikachu lets out a bright bolt.', 'day|child,pika,bolt,star'],
      ['Four bright lights join in the air. They shine like a rainbow and rush toward the net. The net breaks apart. The balloon shakes and spins in the wind.', 'day|child,pika,bolt,rocket'],
      ['With a loud boom, Team Rocket and the balloon fly up into the sky. They go higher and higher, until they are a tiny dot. Ash and his friends laugh and wave.', 'day|child,pika,rocket,cloud,star'],
      ['From far above comes a loud cry: "We will be back! We are blasting off again!" Pikachu calls out, too. Ash waves and smiles. "Come back any time, but bring a smaller net!"', 'day|child,pika,rainbow,rocket,cloud']
    ]
  }
];

/* ---- 追加到 RAW_BOOKS 末尾 ---- */
let src = fs.readFileSync(FILE, 'utf8');
const start = src.indexOf('const RAW_BOOKS = [');
const close = src.indexOf('\n];', start);
if (start < 0 || close < 0) throw new Error('找不到 RAW_BOOKS');
const already = BOOKS.filter(b => src.includes(`"id": "${b.id}"`) || src.includes(`id:'${b.id}'`));
if (already.length === BOOKS.length) {
  console.log('小智冒险系列已存在，跳过（幂等）');
  process.exit(0);
}
const add = BOOKS.filter(b => !already.some(x => x.id === b.id));
const toJs = o => '  ' + JSON.stringify(o, null, 2).split('\n').join('\n  ') + ',\n';
let head = src.slice(0, close + 1);
head = head.replace(/}(\s*)$/, '},$1');
const tail = '\n  /* ---------- v122 小智冒险系列（上线即读） ---------- */\n'
  + add.map(toJs).join('');
fs.writeFileSync(FILE, head + tail + src.slice(close + 1), 'utf8');
console.log(`✅ 新增 ${add.length} 本小智冒险绘本（中文 ${add.filter(b => b.lang === 'zh').length} / 英文 ${add.filter(b => b.lang === 'en').length}）`);
