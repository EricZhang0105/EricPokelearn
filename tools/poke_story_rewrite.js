/* v123 宝可梦系列全量重写：8 本（中英各 4），每本 12 页
 * 模板 A = 收服新伙伴：冒险 → 遇新宝可梦 → 被能力搞狼狈 → 通力协作 → 收服
 * 模板 B = 火箭队篇：坂木下令 → 设陷阱抓宝可梦 → 解救 → 打飞 → 经典收尾
 * 角色/宝可梦用真实立绘（books.js PHOTO_KEYS），设为上线即读。
 * 幂等：以 __REWRITE123 标记，重复运行先移除旧的这 8 本再追加。
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const FILE = path.join(ROOT, 'js', 'books.js');
let src = fs.readFileSync(FILE, 'utf8');
const MARK = '__REWRITE123';

/* 从 BOOKS 数据里移除上次重写的书（用 id 精确匹配） */
const IDS = [
  'zh-k2-bulbasaur','zh-k2-charmander','zh-p1-squirtle','zh-p1-rocket-final',
  'en-k2-bulbasaur','en-k2-charmander','en-p1-squirtle','en-p1-rocket-final',
  'zh-k2-ash-forest','zh-k2-ash-rocket-trap','zh-p1-ash-teamwork','zh-p1-ash-blast-off',
  'en-k2-ash-forest-adventure','en-k2-rocket-trap','en-p1-ash-teamwork','en-p1-rocket-blast-off'
];
/* 用 vm 取出 BOOKS，过滤掉旧书，重新序列化 RAW_BOOKS 太复杂；
   改用正则逐个删除含目标 id 的整本书对象（ books.js 里每本书是一个 {...} 块）。 */
/* 逐本定位：从含 "id":"<id>" 的那一行向前找最近的 "  {" 起点，向后找配平的 "  }" 结束。
   旧书在 RAW_BOOKS 里都是「  {」开头、「  },」或「  }」结尾的规整块。 */
function removeBookById(text, id){
  const idRe = new RegExp('"id"\\s*:\\s*"' + id + '"');
  const m = idRe.exec(text);
  if(!m) return text;
  const before = text.slice(0, m.index);
  const start = before.lastIndexOf('\n  {');
  if(start < 0) return text;
  // 从 start 起找第一个 "\n  }" 后跟 , 或 \n 的行，视为对象结束
  const rest = text.slice(start);
  const endM = /\n  \}(,?)\s*\n/.exec(rest);
  if(!endM) return text;
  const end = start + endM.index + endM[0].length;
  return text.slice(0, start) + '\n' + text.slice(end);
}
for (const id of IDS) src = removeBookById(src, id);

const BOOKS = [
  /* ============ 模板 A：收服新伙伴 ============ */
  {
    id:'zh-k2-bulbasaur', lang:'zh', level:'k2', title:'森林里的妙蛙种子', titleEn:'Bulbasaur in the Forest',
    tag:'冒险 · 收服新伙伴', mark:MARK,
    pages:[
      {t:'小智带着皮卡丘走进森林。阳光从树叶间照下来，小鸟在枝头唱歌。小智说：“今天我们要去找新的朋友！”皮卡丘开心地跳了起来。',art:'day|ash,pikachu,tree,bird'},
      {t:'他们听见草丛里有轻轻的声音。小智拨开叶子一看，一只绿色的小宝可梦正趴在地上，背上还有一个小小的花苞。“你是妙蛙种子吗？”小智轻声问。',art:'garden|ash,pikachu,bulbasaur,leaf'},
      {t:'小智拿出精灵球，轻轻一扔。妙蛙种子摇摇尾巴，突然甩出长长的藤蔓，把小智的帽子卷了起来！“哎呀！”小智伸手去够帽子，差点摔了一跤。',art:'day|ash,bulbasaur,tree'},
      {t:'妙蛙种子又用藤蔓把皮卡丘轻轻缠住。皮卡丘挣扎着，放出一道小小的电光，可藤蔓越缠越紧。小智急得团团转：“这样下去不行！”',art:'day|ash,pikachu,bulbasaur,bolt'},
      {t:'小智忽然想到一个办法。“皮卡丘，别用力挣了！我们跟它做朋友吧。”他慢慢蹲下来，伸出手，微笑着说：“我们不会伤害你的。”',art:'garden|ash,bulbasaur,flower'},
      {t:'妙蛙种子歪着脑袋看了看小智，藤蔓一点点松开了。小智的帽子掉在地上，妙蛙种子还帮他把帽子捡了回来，轻轻放在他手上。',art:'garden|ash,bulbasaur,hat'},
      {t:'小智高兴地说：“原来你只是想跟我们玩呀！”他从背包里拿出一块水果，掰开递给妙蛙种子。妙蛙种子闻了闻，小口小口地吃了起来。',art:'day|ash,bulbasaur,apple'},
      {t:'皮卡丘也凑过来，用脸蹭了蹭妙蛙种子。妙蛙种子害羞地低下头，背上的花苞轻轻晃了晃。三个小伙伴围坐在一起，笑成一团。',art:'garden|ash,pikachu,bulbasaur,flower'},
      {t:'小智轻声说：“妙蛙种子，你愿意跟我一起冒险吗？如果你愿意，就进这个球里来吧。”他把精灵球放在草地上，球上的按钮闪闪发亮。',art:'day|ash,bulbasaur,box'},
      {t:'妙蛙种子看了看小智，又看了看皮卡丘，慢慢走到精灵球前，用小爪子碰了一下按钮。一道白光闪过，妙蛙种子笑着消失了。',art:'day|ash,pikachu,box,star'},
      {t:'小智捡起精灵球，紧紧握在手里。“太好了，我们有新伙伴啦！”皮卡丘围着他跳来跳去，两个朋友一起高高兴兴地往前走。',art:'day|ash,pikachu,tree,rainbow'},
      {t:'夕阳把森林染成金色。小智抬头看着天空说：“明天又会遇见谁呢？”皮卡丘“皮卡”叫了一声，好像在说：“不管是谁，我们都不怕！”',art:'day|ash,pikachu,sun,tree'}
    ]
  },
  {
    id:'zh-k2-charmander', lang:'zh', level:'k2', title:'岩洞里的小火龙', titleEn:'Charmander in the Cave',
    tag:'勇气 · 收服新伙伴', mark:MARK,
    pages:[
      {t:'小智、皮卡丘和妙蛙种子来到山边的岩洞。洞里黑黑的，小智点亮手电筒，一道小小的光柱照在湿漉漉的石头上。',art:'night|ash,pikachu,bulbasaur,cave'},
      {t:'他们往里走了几步，忽然看见一簇暖暖的火光。火光旁边，一只橙色的小宝可梦正低着头，尾巴上的火焰一跳一跳的。',art:'night|ash,charmander,fire'},
      {t:'“小火龙！”小智轻声喊。可小火龙一看见他们，尾巴的火苗“呼”地变大，热浪扑面而来。小智连忙后退，眯起眼睛。',art:'night|ash,charmander,bolt,fire'},
      {t:'小火龙喷出一团火，挡住了去路。皮卡丘想冲过去，被小智一把拉住。“别急，它只是害怕了。”小智擦了擦额头的汗。',art:'night|ash,pikachu,charmander,fire'},
      {t:'小智发现小火龙的尾巴有点抖。“你的尾巴是不是受伤了？”他慢慢走近一步，温柔地说，“我们是来帮你的，不是来抓你的。”',art:'night|ash,charmander,tail'},
      {t:'小火龙愣住了，火苗慢慢变小。它轻轻叫了一声，尾巴垂下来。小智这才发现，尾巴上的火焰忽明忽暗，好像快灭了。',art:'night|ash,charmander,cave'},
      {t:'妙蛙种子走上前，用藤蔓从岩壁边采来几片湿润的叶子，轻轻盖在小火龙尾巴旁。小火龙舒服地眯起眼睛，火苗又稳了下来。',art:'night|ash,bulbasaur,charmander,leaf'},
      {t:'皮卡丘也凑过来，放出一点点暖暖的电光，像个小太阳。小火龙终于抬起头，对着他们轻轻叫了一声，好像在说“谢谢”。',art:'night|ash,pikachu,charmander,bolt'},
      {t:'小智坐下来，从小背包里拿出食物和水，放在小火龙面前。小火龙犹豫了一下，低下头大口大口地吃了起来，尾巴的火焰变得亮亮的。',art:'night|ash,charmander,food'},
      {t:'吃完东西，小火龙精神多了。它走到小智身边，用脑袋轻轻蹭了蹭他的手。小智心里一暖：“你愿意跟我一起走吗？”',art:'night|ash,charmander,cave'},
      {t:'小智拿出精灵球。小火龙看了看球，又看了看小智，笑着点了点头，自己跳了进去。白光一闪，精灵球轻轻合上了。',art:'night|ash,charmander,box,star'},
      {t:'走出岩洞，天已经亮了。小智把三只宝可梦的精灵球排在一起，开心地说：“我们又多了一个伙伴！”阳光照在他们脸上，暖洋洋的。',art:'day|ash,pikachu,bulbasaur,sun'}
    ]
  },
  {
    id:'zh-p1-squirtle', lang:'zh', level:'p1', title:'海边的杰尼龟', titleEn:'Squirtle at the Sea',
    tag:'合作 · 收服新伙伴', mark:MARK,
    pages:[
      {t:'小智和伙伴们来到海边。蓝蓝的大海一望无际，浪花轻轻拍着沙滩。皮卡丘在沙滩上奔跑，身后留下一串小脚印。',art:'day|ash,pikachu,sea'},
      {t:'忽然，一个大浪打来，把海边的一堆木箱冲散了。一只蓝色的宝可梦从水里钻出来，瞪着圆圆的大眼睛——是杰尼龟！',art:'day|ash,squirtle,sea,box'},
      {t:'杰尼龟以为是有人弄乱了它的家，生气地吸了一大口水，“哗”地喷出一道水柱，把小智他们淋成了落汤鸡。',art:'day|ash,pikachu,squirtle,water'},
      {t:'皮卡丘不甘示弱，放出电光，可电光一碰到水花就“滋”地散开了。妙蛙种子的藤蔓也被水冲得东倒西歪。大家有点懵了。',art:'day|ash,pikachu,bulbasaur,squirtle,water'},
      {t:'小智抹了把脸上的水，忽然明白了。“它是怕我们把箱子冲走，才生气的！”他抬起双手，示意大家停下，“我们先不抢，先帮他。”',art:'day|ash,squirtle,box'},
      {t:'小智和妙蛙种子一起把漂远的木箱一个个推回岸边。皮卡丘用小爪子帮忙搬小箱子。杰尼龟歪着头看着，眼睛里没了怒气。',art:'day|ash,pikachu,bulbasaur,squirtle,box'},
      {t:'可一个大箱子太重了，怎么也推不动。杰尼龟游过来，用头使劲一顶，箱子“咕噜”一下滚回了原处。大家欢呼起来。',art:'day|ash,squirtle,box,sea'},
      {t:'小智笑着说：“原来你力气这么大！”杰尼龟不好意思地低下头，用爪子挠了挠脑袋，尾巴轻轻摆了摆。',art:'day|ash,squirtle,sea'},
      {t:'为了庆祝箱子都归位，小智把一颗海滩上捡到的漂亮贝壳送给了杰尼龟。杰尼龟接过来，开心地在沙滩上转了个圈。',art:'day|ash,squirtle,shell'},
      {t:'“杰尼龟，你要不要跟我们一起旅行？”小智拿出精灵球，轻声问。海风吹过来，杰尼龟看了看大海，又看了看伙伴们。',art:'day|ash,squirtle,sea,box'},
      {t:'杰尼龟笑着点点头，伸出爪子碰了一下精灵球。白光闪过，它高兴地进了球。皮卡丘围着他跳，妙蛙种子也晃了晃藤蔓。',art:'day|ash,pikachu,bulbasaur,box,star'},
      {t:'夕阳下，四个伙伴沿着沙滩往回走。小智数着精灵球：“妙蛙种子、小火龙、杰尼龟……还有皮卡丘，我们是最好朋友啦！”',art:'day|ash,pikachu,squirtle,sun'}
    ]
  },
  {
    id:'zh-p1-rocket-final', lang:'zh', level:'p1', title:'火箭队被打飞啦', titleEn:'Team Rocket Blasts Off',
    tag:'经典场景 · 团结协作', mark:MARK,
    pages:[
      {t:'这一天，火箭队的武藏、小次郎和喵喵收到坂木老大的命令：“这次一定要抓住小智的宝可梦！”武藏握紧拳头，信心满满。',art:'day|jessie,james,meowth,boss'},
      {t:'他们在山顶设下一张大网，还把红白气球停在旁边。果然翁站在气球下，悄悄把网绳系好。四个坏蛋躲在一边，等着小智上钩。',art:'day|jessie,james,meowth,wobbuffet,rocket'},
      {t:'小智和伙伴们爬上山来。他刚走两步，脚下一滑，差点踩到网绳。皮卡丘眼尖，急忙叫了一声，提醒大家小心。',art:'day|ash,pikachu,bulbasaur,charmander'},
      {t:'“不好，是陷阱！”小智话音刚落，大网“哗”地从天而降，把皮卡丘、妙蛙种子和小火龙都罩住了。杰尼龟在网外，急得直转圈。',art:'day|ash,pikachu,bulbasaur,charmander,rocket'},
      {t:'武藏得意地大笑：“哈哈，这次你们跑不掉了！”小次郎举着气球绳，喵喵蹦蹦跳跳：“喵，我们就要成功啦！”',art:'day|jessie,james,meowth,rocket'},
      {t:'小智没有慌。他蹲下来，凑近伙伴们小声说：“别怕，我们一起用力。”妙蛙种子伸出藤蔓，小火龙点起火焰，皮卡丘蓄起电光。',art:'day|ash,pikachu,bulbasaur,charmander,bolt'},
      {t:'“一、二、三！”小智大喊。妙蛙种子的藤蔓撑开大网，小火龙的火焰烧断网绳，皮卡丘的电光“啪”地打在网扣上。',art:'day|ash,pikachu,bulbasaur,charmander,bolt,fire'},
      {t:'大网破了一个大洞！杰尼龟趁机冲进来，喷出凉凉的水把网彻底冲开。三个伙伴从网里跳了出来，小智一把抱住皮卡丘。',art:'day|ash,pikachu,squirtle,water'},
      {t:'“大家一起上！”小智举起手。四道光亮聚在一起，像一道彩虹冲向气球。红白气球被电得晃来晃去，火箭队站都站不稳了。',art:'day|ash,pikachu,bulbasaur,charmander,rocket,bolt'},
      {t:'“轰”的一声，武藏、小次郎、喵喵和果然翁连同气球一起飞上了天，越飞越高，最后变成一个小小的黑点。',art:'day|jessie,james,meowth,wobbuffet,rocket,cloud'},
      {t:'天上飘来一句大声的话：“好讨厌的感觉！我们还会回来的！”喵喵的声音最后传来：“喵——下次一定！”小智和伙伴们仰头哈哈大笑。',art:'day|ash,pikachu,rocket,cloud,rainbow'},
      {t:'小智挥挥手说：“随时欢迎，不过下次要先把网收好哦！”夕阳下，伙伴们围在一起，皮卡丘“皮卡”地叫着，今天的冒险圆满结束。',art:'day|ash,pikachu,bulbasaur,squirtle,sun'}
    ]
  },

  /* ============ 英文：与中文一一对应 ============ */
  {
    id:'en-k2-bulbasaur', lang:'en', level:'k2', title:'Bulbasaur in the Forest', titleEn:'Bulbasaur in the Forest',
    tag:'Adventure · A New Friend', mark:MARK,
    pages:[
      {t:'Ash and Pikachu walk into the forest. The sun shines through the trees and a little bird sings. Ash says, "Today we will find a new friend!" Pikachu jumps up and down with joy.',art:'day|ash,pikachu,tree,bird'},
      {t:'They hear a soft sound in the grass. Ash looks closely. A small green Pokémon is lying there, with a little bulb on its back. "Are you Bulbasaur?" Ash asks gently.',art:'garden|ash,pikachu,bulbasaur,leaf'},
      {t:'Ash throws his Poké Ball. Bulbasaur swishes its tail and suddenly a long vine grabs Ash\'s hat. "Hey!" Ash reaches for his hat and almost falls over.',art:'day|ash,bulbasaur,tree'},
      {t:'Bulbasaur wraps another vine around Pikachu. Pikachu sends a tiny spark, but the vine only tightens. Ash thinks hard. "This is not working!"',art:'day|ash,pikachu,bulbasaur,bolt'},
      {t:'Then Ash has an idea. "Pikachu, stop pushing! Let us make friends." He sits down slowly, holds out his hand, and smiles. "We will not hurt you."',art:'garden|ash,bulbasaur,flower'},
      {t:'Bulbasaur tilts its head. The vines loosen little by little. Ash\'s hat falls to the ground, and Bulbasaur picks it up and puts it back in his hand.',art:'garden|ash,bulbasaur,hat'},
      {t:'"So you just wanted to play!" Ash says. He breaks a piece of fruit and offers it. Bulbasaur sniffs it and takes small, happy bites.',art:'day|ash,bulbasaur,apple'},
      {t:'Pikachu comes closer and rubs its cheek on Bulbasaur. Bulbasaur looks down shyly, and the little bulb on its back wobbles. The three friends laugh together.',art:'garden|ash,pikachu,bulbasaur,flower'},
      {t:'"Bulbasaur, will you come with us?" Ash asks softly. He places the Poké Ball on the grass. The button on top shines in the sun.',art:'day|ash,bulbasaur,box'},
      {t:'Bulbasaur looks at Ash, then at Pikachu. It walks up and taps the button with one small paw. A white flash, and Bulbasaur is inside.',art:'day|ash,pikachu,box,star'},
      {t:'Ash picks up the ball and holds it tight. "We have a new friend!" Pikachu dances around him, and the two happy friends walk on together.',art:'day|ash,pikachu,tree,rainbow'},
      {t:'The sunset turns the forest gold. Ash looks up and says, "Who will we meet tomorrow?" Pikachu calls out, as if to say, "Whoever it is, we are ready!"',art:'day|ash,pikachu,sun,tree'}
    ]
  },
  {
    id:'en-k2-charmander', lang:'en', level:'k2', title:'Charmander in the Cave', titleEn:'Charmander in the Cave',
    tag:'Courage · A New Friend', mark:MARK,
    pages:[
      {t:'Ash, Pikachu and Bulbasaur come to a cave by the mountain. It is dark inside. Ash turns on his flashlight, and a small beam shines on the wet rocks.',art:'night|ash,pikachu,bulbasaur,cave'},
      {t:'A few steps in, they see a warm glow. Beside the glow, a small orange Pokémon hangs its head. The flame on its tail flickers up and down.',art:'night|ash,charmander,fire'},
      {t:'"Charmander!" Ash whispers. But when Charmander sees them, the flame on its tail flares up. A wave of heat pushes them back. Ash squints and steps away.',art:'night|ash,charmander,bolt,fire'},
      {t:'Charmander shoots a puff of fire that blocks the path. Pikachu wants to rush forward, but Ash holds him back. "Wait. It is only scared," Ash says, wiping his brow.',art:'night|ash,pikachu,charmander,fire'},
      {t:'Ash notices Charmander\'s tail is shaking. "Is your tail hurt?" He takes one slow step closer and says kindly, "We came to help, not to catch you."',art:'night|ash,charmander,tail'},
      {t:'Charmander freezes. The flame grows small. It gives a soft cry and lowers its tail. Ash can see the flame fading in and out, like it might go out.',art:'night|ash,charmander,cave'},
      {t:'Bulbasaur steps up. Its vines pick a few wet leaves near the rock and lay them gently by Charmander\'s tail. Charmander closes its eyes, and the flame steadies.',art:'night|ash,bulbasaur,charmander,leaf'},
      {t:'Pikachu comes close and sends a little warm spark, like a tiny sun. Charmander finally looks up and gives a small cry, as if to say "thank you".',art:'night|ash,pikachu,charmander,bolt'},
      {t:'Ash sits down and takes food and water from his bag. Charmander hesitates, then eats big happy bites. The flame on its tail burns bright again.',art:'night|ash,charmander,food'},
      {t:'Now Charmander feels much better. It walks over and rubs its head on Ash\'s hand. Ash smiles. "Will you travel with me?"',art:'night|ash,charmander,cave'},
      {t:'Ash holds out a Poké Ball. Charmander looks at the ball, then at Ash, and nods with a smile. It hops in by itself. The ball clicks shut in a flash of white.',art:'night|ash,charmander,box,star'},
      {t:'They leave the cave at sunrise. Ash lines up his friends\' Poké Balls. "One more friend!" he cheers. The morning sun warms their happy faces.',art:'day|ash,pikachu,bulbasaur,sun'}
    ]
  },
  {
    id:'en-p1-squirtle', lang:'en', level:'p1', title:'Squirtle at the Sea', titleEn:'Squirtle at the Sea',
    tag:'Teamwork · A New Friend', mark:MARK,
    pages:[
      {t:'Ash and his friends come to the sea. The blue water stretches far away, and little waves tap the sand. Pikachu runs along the beach, leaving tiny footprints.',art:'day|ash,pikachu,sea'},
      {t:'Suddenly a big wave scatters a pile of wooden boxes. A small blue Pokémon pops out of the water, with big round eyes. It is Squirtle!',art:'day|ash,squirtle,sea,box'},
      {t:'Squirtle thinks they messed up its home. It takes a big breath of water and sprays a jet that soaks everyone. Ash and his friends are dripping wet.',art:'day|ash,pikachu,squirtle,water'},
      {t:'Pikachu sends a spark, but it fizzles out in the water. Bulbasaur\'s vines get pushed this way and that. Everyone stops and thinks.',art:'day|ash,pikachu,bulbasaur,squirtle,water'},
      {t:'Ash wipes his face and understands. "It is angry because we scattered its boxes!" He raises both hands. "Let us stop and help first."',art:'day|ash,squirtle,box'},
      {t:'Ash and Bulbasaur push the floating boxes back to shore, one by one. Pikachu helps with the small ones. Squirtle watches, and the anger leaves its eyes.',art:'day|ash,pikachu,bulbasaur,squirtle,box'},
      {t:'One big box is too heavy. Squirtle swims over and butts it with its head. The box rolls right back to its place. Everyone cheers!',art:'day|ash,squirtle,box,sea'},
      {t:'"You are so strong!" Ash laughs. Squirtle looks down shyly, scratches its head with a paw, and swishes its tail.',art:'day|ash,squirtle,sea'},
      {t:'To celebrate, Ash gives Squirtle a pretty shell he found on the beach. Squirtle takes it and spins around on the sand, very happy.',art:'day|ash,squirtle,shell'},
      {t:'"Squirtle, will you travel with us?" Ash asks, holding out a Poké Ball. The sea breeze blows. Squirtle looks at the ocean, then at the friends.',art:'day|ash,squirtle,sea,box'},
      {t:'Squirtle nods and taps the ball with a paw. A white flash, and it is inside. Pikachu hops around, and Bulbasaur waves its vines.',art:'day|ash,pikachu,bulbasaur,box,star'},
      {t:'At sunset the four friends walk back along the beach. Ash counts his Poké Balls. "Bulbasaur, Charmander, Squirtle… and Pikachu. We are the best friends!"',art:'day|ash,pikachu,squirtle,sun'}
    ]
  },
  {
    id:'en-p1-rocket-final', lang:'en', level:'p1', title:'Team Rocket Blasts Off', titleEn:'Team Rocket Blasts Off',
    tag:'Classic scene · Big finish', mark:MARK,
    pages:[
      {t:'One day, Jessie, James and Meowth get an order from their boss Giovanni. "Catch Ash\'s Pokémon this time!" Jessie clenches her fist, full of confidence.',art:'day|jessie,james,meowth,boss'},
      {t:'On a hilltop they set a big net and park their red-and-white balloon. Wobbuffet ties the net rope. The four villains hide and wait for Ash to walk by.',art:'day|jessie,james,meowth,wobbuffet,rocket'},
      {t:'Ash and his friends climb up. Ash takes a step and almost trips on the rope. Pikachu spots it and calls out a warning just in time.',art:'day|ash,pikachu,bulbasaur,charmander'},
      {t:'"It is a trap!" Ash cries. The net drops from the sky and covers Pikachu, Bulbasaur and Charmander. Squirtle is outside and spins in a panic.',art:'day|ash,pikachu,bulbasaur,charmander,rocket'},
      {t:'Jessie laughs out loud. "Now you cannot escape!" James holds the balloon rope, and Meowth bounces up and down. "Meow, we did it this time!"',art:'day|jessie,james,meowth,rocket'},
      {t:'Ash does not panic. He crouches down and whispers to his friends. "Do not worry. We push together." Bulbasaur stretches its vines, Charmander lights its flame, and Pikachu gathers a spark.',art:'day|ash,pikachu,bulbasaur,charmander,bolt'},
      {t:'"One, two, three!" Ash shouts. Bulbasaur\'s vines hold the net open, Charmander\'s flame burns the rope, and Pikachu\'s bolt strikes the net clip with a crack.',art:'day|ash,pikachu,bulbasaur,charmander,bolt,fire'},
      {t:'The net tears open! Squirtle rushes in and sprays cool water that washes the net away. The three friends leap out, and Ash hugs Pikachu tight.',art:'day|ash,pikachu,squirtle,water'},
      {t:'"All together now!" Ash raises his hand. Four bright lights join like a rainbow and rush at the balloon. It shakes and spins, and the villains cannot stand up.',art:'day|ash,pikachu,bulbasaur,charmander,rocket,bolt'},
      {t:'With a loud boom, Jessie, James, Meowth and Wobbuffet fly up with the balloon. Higher and higher they go, until they are a tiny dot in the sky.',art:'day|jessie,james,meowth,wobbuffet,rocket,cloud'},
      {t:'From far above comes a loud cry. "We are blasting off again! We will be back!" Meowth\'s voice trails behind. Ash and his friends look up and laugh.',art:'day|ash,pikachu,rocket,cloud,rainbow'},
      {t:'Ash waves and calls, "Come any time, but put the net away first!" At sunset the friends gather close, Pikachu calling "Pika!" Today\'s adventure has a happy ending.',art:'day|ash,pikachu,bulbasaur,squirtle,sun'}
    ]
  }
];

/* 序列化成 books.js 的对象字面量并追加到 RAW_BOOKS 数组末尾（在 ]; 前） */
function ser(book){
  const lines = book.pages.map(p => `      [${JSON.stringify(p.t)}, ${JSON.stringify(p.art)}]`).join(',\n');
  return `  /* ${MARK} */\n  {\n    "id":${JSON.stringify(book.id)},\n    "lang":${JSON.stringify(book.lang)},\n    "level":${JSON.stringify(book.level)},\n    "title":${JSON.stringify(book.title)},\n    "titleEn":${JSON.stringify(book.titleEn)},\n    "tag":${JSON.stringify(book.tag)},\n    "always": true,\n    "pages":[\n${lines}\n    ]\n  }`;
}
const block = BOOKS.map(ser).join(',\n');
/* 找到 RAW_BOOKS 的结束 ]; —— 用最后一个独立的 \n];（RAW_BOOKS 是全文件最后的大数组）。
   删除旧书后末尾元素后可能留逗号，先规整 trailing comma。 */
const lastEnd = src.lastIndexOf('\n];');
if(lastEnd < 0){ console.error('找不到 RAW_BOOKS 结束标记'); process.exit(1); }
let head = src.slice(0, lastEnd);
let tail = src.slice(lastEnd);
head = head.replace(/,\s*$/, '');           // 去掉末尾多余逗号
src = head + ',\n' + block + tail;
fs.writeFileSync(FILE, src, 'utf8');
console.log(`重写完成：${BOOKS.length} 本，每本 ${BOOKS[0].pages.length} 页 -> js/books.js`);
