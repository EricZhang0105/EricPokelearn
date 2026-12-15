/* v138：把《Pokémon Bedtime Adventures》Season 1 的 4 个英文故事做成英文绘本，加入书架。
 * 原文逐句保留，按情节切成每本 12 页；每页配真实立绘 art key。
 * 幂等：已存在 __BEDTIME_EN 标记的 id 会跳过。
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, 'js', 'books.js');
const MARK = '__BEDTIME_EN';
let src = fs.readFileSync(FILE, 'utf8');

/* 每本：id / level / 英文标题 / 中文译名(titleEn) / tag / 12 页 [英文正文, art] */
const BOOKS = [
  {
    id: 'en-k2-pikachu-missing-stars', level: 'k2', title: 'Pikachu and the Missing Stars',
    titleEn: '皮卡丘和消失的星星', tag: 'Bedtime · Adventure',
    pages: [
      ['One beautiful night, Ash and Pikachu were camping in a quiet forest. The sky was full of stars.', 'night|ash,pikachu,star'],
      ['Pikachu looked up. "Pi? Pika?" Ash smiled. "Yes, Pikachu! The stars are beautiful!"', 'night|ash,pikachu,star'],
      ['Suddenly, one star disappeared. Then another star disappeared. And another!', 'night|pikachu,star'],
      ['"Oh no!" said Ash. "Where are all the stars going?" Pikachu pointed to a small mountain. "PIKA!"', 'night|ash,pikachu'],
      ['Ash and Pikachu climbed the mountain. At the top, they found a little Clefairy.', 'night|ash,pikachu,clefairy'],
      ['Clefairy was holding a shiny crystal. The crystal was glowing. But Clefairy looked sad. "Clefairy, clefairy..."', 'night|clefairy,star'],
      ['Ash asked, "What happened?" Clefairy pointed to the sky. The crystal was stealing the light from the stars!', 'night|ash,clefairy,star'],
      ['Ash looked at the crystal. "Maybe it is too powerful!" Suddenly, Team Rocket appeared! "Prepare for trouble!" shouted Jessie.', 'night|ash,jessie,james,meowth'],
      ['"And make it double!" shouted James. Meowth jumped forward. "That crystal belongs to us now!"', 'night|jessie,james,meowth'],
      ['They tried to grab the crystal. But the crystal became brighter and brighter! BOOM! A huge flash of light filled the mountain.', 'night|jessie,james,meowth,bolt'],
      ['Pikachu used Thunderbolt. Clefairy used Moonblast. The crystal finally floated into the sky. All the stars began to shine again!', 'night|pikachu,clefairy,bolt,star'],
      ['Jessie, James, Meowth and Wobbuffet flew high into the air. "We\'re blasting off again!" "Wobbuffet!" Ash laughed. "Good job, Pikachu!" "Pika pika!" And that night, Ash and Pikachu slept under a beautiful sky full of stars. The End.', 'night|jessie,james,meowth,wobbuffet,ash,pikachu,star']
    ]
  },
  {
    id: 'en-k2-pokemon-afraid-water', level: 'k2', title: 'The Little Pokemon Who Was Afraid of Water',
    titleEn: '怕水的小宝可梦', tag: 'Bedtime · Bravery',
    pages: [
      ['One sunny morning, Ash and Pikachu visited a beautiful beach. There were many Pokemon playing in the water.', 'sea|ash,pikachu'],
      ['Squirtle was swimming. Psyduck was splashing. And Lapras was singing a lovely song.', 'sea|squirtle,psyduck,lapras'],
      ['But there was one little Pokemon sitting alone. It was an Eevee. Ash walked over. "Hello, Eevee! Why are you sitting here?"', 'sea|ash,eevee'],
      ['Eevee looked at the water. "Eevee..." Pikachu tilted its head. "Pi?" Ash understood. Eevee was afraid of water!', 'sea|pikachu,eevee,ash'],
      ['"Don\'t worry," said Ash. "You don\'t have to swim today." Suddenly, a little Pichu fell into the shallow water. "Pichu! Pichu!"', 'sea|ash,pichu'],
      ['Everyone was worried. Eevee looked at Pichu. It was still afraid of water. But Pichu needed help!', 'sea|eevee,pichu'],
      ['Eevee took a deep breath. One step. Two steps. Three steps! Eevee ran into the water and helped Pichu reach the beach.', 'sea|eevee,pichu'],
      ['"Great job!" shouted Ash. Pikachu clapped its little paws. "Pika pika!" Eevee smiled.', 'sea|ash,pikachu,eevee'],
      ['Being brave did not mean having no fear. Being brave meant helping someone, even when you were scared.', 'sea|eevee'],
      ['Suddenly, Team Rocket appeared in a submarine! Jessie shouted, "We want that brave little Eevee!" James pulled a big net.', 'sea|jessie,james,meowth,eevee'],
      ['But Squirtle used Water Gun. Lapras pushed the submarine with its tail. Pikachu used Thunderbolt! The submarine spun around and shot straight into the sky!', 'sea|squirtle,lapras,pikachu,bolt,jessie,james,meowth'],
      ['"We\'re blasting off again!" "Wobbuffet!" Ash hugged Eevee. "You were amazing today!" Eevee wagged its tail. The End.', 'night|jessie,james,meowth,wobbuffet,ash,eevee']
    ]
  },
  {
    id: 'en-p1-great-pokemon-picnic', level: 'p1', title: 'The Great Pokemon Picnic',
    titleEn: '宝可梦大野餐', tag: 'Bedtime · Sharing',
    pages: [
      ['Ash, Pikachu and their friends decided to have a big picnic. "Today is a special day!" said Ash. "We are going to make the biggest Pokemon picnic ever!"', 'day|ash,pikachu'],
      ['Pikachu brought apples. Bulbasaur brought berries. Squirtle brought water.', 'day|pikachu,apple,bulbasaur,squirtle'],
      ['And Snorlax brought... Nothing. Snorlax was sleeping under a big tree. Ash laughed. "Snorlax! Wake up! It is picnic time!"', 'day|snorlax,tree,ash'],
      ['Snorlax opened one eye. "Snor..." Everyone started preparing the food. But something strange happened.', 'day|snorlax,food'],
      ['The apples disappeared! Then the berries disappeared! And finally, the sandwiches disappeared!', 'day|apple,food'],
      ['"Who ate our food?" asked Ash. Pikachu looked around. "Pi?" Suddenly, they heard a funny sound. "Munch! Munch! Munch!"', 'day|ash,pikachu'],
      ['Behind a bush was a hungry Munchlax! It was eating everything! Ash smiled. "Oh! You must be very hungry!"', 'day|munchlax,tree,ash'],
      ['Munchlax looked embarrassed. Then it gave Ash one little berry. Everyone laughed. "Let\'s share our food!" said Ash.', 'day|ash,munchlax'],
      ['They made a huge table. Soon, everyone was eating together. But Team Rocket was watching from behind a tree.', 'day|food,jessie,james,meowth'],
      ['"We want that delicious food!" said Jessie. They brought a giant vacuum machine. WHOOSH! All the food started flying into the machine!', 'day|jessie,james,meowth,food'],
      ['Pikachu jumped up. "PIKACHU!" Thunderbolt! The machine stopped. Snorlax woke up. It was very angry. "SNORLAX!" Snorlax used Body Slam!', 'day|pikachu,bolt,snorlax'],
      ['BOOM! The machine exploded. Team Rocket flew high into the sky. "We\'re blasting off again!" "Wobbuffet!" Everyone laughed. Snorlax sat down and ate the last sandwich. "That was the best picnic ever!" The End.', 'night|jessie,james,meowth,wobbuffet,snorlax,ash']
    ]
  },
  {
    id: 'en-p1-pokemon-sleepover', level: 'p1', title: 'The Pokemon Sleepover Party',
    titleEn: '宝可梦睡衣派对', tag: 'Bedtime · Friends',
    pages: [
      ['One evening, Ash decided to have a sleepover party. "Pikachu! Tonight, we are going to have lots of fun!" Pikachu jumped happily. "Pika pika!"', 'night|ash,pikachu'],
      ['Bulbasaur brought a soft blanket. Squirtle brought a pillow. And Charmander brought a little lantern. Everyone was ready!', 'night|bulbasaur,squirtle,charmander'],
      ['First, they played hide-and-seek. Pikachu hid behind a tree. Squirtle hid inside a big box. Bulbasaur hid behind a bush.', 'night|pikachu,squirtle,box'],
      ['But where was Charmander? Ash looked everywhere. "Charmander? Where are you?" Suddenly... "CHAAAR!"', 'night|ash,charmander'],
      ['A little light appeared inside the tent. Charmander was making funny shadows on the tent wall! Everyone laughed.', 'night|charmander,fire'],
      ['Next, they told scary stories. Squirtle said: "Once upon a time, there was a giant ghost!" Pikachu jumped. "PIKA?!"', 'night|squirtle,pikachu'],
      ['Then Bulbasaur told a story about a friendly ghost who loved flowers. Everyone felt happy.', 'night|bulbasaur,flower'],
      ['Finally, it was bedtime. But Pikachu could not sleep. "Pi... pika..." Ash gently patted Pikachu. "Are you worried about tomorrow?" Pikachu nodded.', 'night|ash,pikachu'],
      ['Ash smiled. "Don\'t worry. We will always be together." Just then, a strange noise came from outside. "Who is there?" asked Ash.', 'night|ash,pikachu'],
      ['It was Team Rocket! They had sneaked into the camp to steal everyone\'s Pokemon. Jessie opened a giant sleeping bag. James held a big net.', 'night|jessie,james,meowth'],
      ['But Charmander woke up! It used Ember. Pikachu used Thunderbolt. Bulbasaur used Vine Whip. Squirtle used Water Gun. The four attacks hit Team Rocket\'s machine! BOOM!', 'night|charmander,pikachu,bulbasaur,squirtle,fire,bolt'],
      ['Jessie, James, Meowth and Wobbuffet flew into the night sky. "We\'re blasting off again!" "Wobbuffet!" Ash and his friends climbed into their sleeping bags. Pikachu snuggled next to Ash. "Good night, Pikachu," whispered Ash. "Pika... good night!" And everyone fell asleep under the moonlight. The End.', 'night|jessie,james,meowth,wobbuffet,ash,pikachu,moon']
    ]
  },
];

function ser(book){
  const lines = book.pages.map(p => `        ${JSON.stringify(p)}`).join(',\n');
  return `  {
    "id": "${book.id}",
    "lang": "en",
    "level": "${book.level}",
    "title": ${JSON.stringify(book.title)},
    "titleEn": ${JSON.stringify(book.titleEn)},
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
if (!toAdd.length) { console.log('4 本英文绘本已全部存在，幂等跳过'); process.exit(0); }

const startIdx = src.indexOf('const RAW_BOOKS = [');
if (startIdx < 0) { console.error('找不到 RAW_BOOKS 起点'); process.exit(1); }
const endIdx = src.indexOf('\n  ];', startIdx);
if (endIdx < 0) { console.error('找不到 RAW_BOOKS 数组结尾'); process.exit(1); }
const before = src.slice(0, endIdx);
const after = src.slice(endIdx);
if (!/\},\s*$/.test(before)) { console.error('RAW_BOOKS 结尾前不是对象结束'); process.exit(1); }
src = before + '  /* ' + MARK + ' Pokémon Bedtime Adventures · Season 1 (4 english books) */\n' +
  toAdd.map(ser).join(',\n') + ',\n' + after;
fs.writeFileSync(FILE, src, 'utf8');
console.log(`追加 ${toAdd.length} 本：${toAdd.map(b => b.id).join(' ')}`);
console.log(`跳过已存在 ${already.length} 本`);
