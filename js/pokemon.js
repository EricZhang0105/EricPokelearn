/* =========================================================
   宝可梦图库 · v3
   - 每只都是完整的官方进化链（影视 / 图鉴设定）
   - stages[i] 可以是单个形态，也可以是「分支形态数组」
     例：伊布 stages[1] 是 8 种伊布进化；臭臭花、奇鲁莉安也有分支
   - 分支由小朋友在进化那一刻自己选，选完写入存档
   ========================================================= */

const ENERGY_PER_STAGE = 100;   // 每阶所需能量（攒满进化一阶）
const ENERGY_PER_LESSON = 10;   // 每完成一套题获得能量（旧规则，仅部分文案还在用）
const ENERGY_PER_ANSWER = 2;    // 每道题：答对 +2，答错 −2

/* 官方高清精灵图（已本地化，见 img/pokemon/） */
function pokeImg(id){ return 'img/pokemon/'+id+'.webp'; }

/* evo = 官方进化条件（石頭 / 亲密度 / 时间…），只用于给孩子看的说明 */
const S = (name,cn,emoji,imgId,evo,opt)=>({name,cn,emoji,imgId,evo,...(opt||{})});
/* MEGA 超级进化形态：opt.mega=true，用官方 MEGA 立绘（PokeAPI id → img/pokemon/<id>.webp） */
const C = (id,name,cn,color,emoji,stages,opt)=>({id,name,cn,color,emoji,stages,...(opt||{})});

/* 分支形态：伊布 8 种进化（官方：全部由「进化石 / 亲密度 + 时间 / 地点 / 妖精招」决定） */
const EEVEELUTIONS = [
  S('Vaporeon','水伊布','💧',134,'水之石'),
  S('Jolteon','雷伊布','⚡',135,'雷之石'),
  S('Flareon','火伊布','🔥',136,'火之石'),
  S('Espeon','太阳伊布','☀️',196,'白天 · 高亲密度'),
  S('Umbreon','月亮伊布','🌙',197,'夜晚 · 高亲密度'),
  S('Leafeon','叶伊布','🍃',470,'苔藓岩石'),
  S('Glaceon','冰伊布','❄️',471,'冰之石'),
  S('Sylveon','仙子伊布','🎀',700,'妖精招 + 高亲密度')
];
/* 伊布的进化路线和普通宝可梦不一样：
   普通宝可梦是「1 条固定链，分支阶选 1 种」；伊布是「按固定顺序一颗一颗拿石头，
   每满 100 能量就变身成下一种，变过的不再出现」。所以这里把它摊平成 9 个连续阶段，
   stage=0 是伊布本身，stage=1..8 对应 EEVEELUTIONS[0..7]。 */
const EEVEE_CHAIN = [S('Eevee','伊布','⭐',133), ...EEVEELUTIONS];

const POKEMON = [
  /* ---------- 关都 Kanto ---------- */
  C('bulbasaur','Bulbasaur','妙蛙种子','#6FCF57','🌱',[
    S('Bulbasaur','妙蛙种子','🌱',1), S('Ivysaur','妙蛙草','🌿',2), S('Venusaur','妙蛙花','🌳',3)]),
  /* v105 · 小火龙改成伊布式顺序链：喷火龙 → Mega X → Mega Y → G-Max 依次进化 */
  C('charmander','Charmander','小火龙','#FF7B29','🔥',[
    S('Charmander','小火龙','🔥',4), S('Charmeleon','火恐龙','🌟',5), S('Charizard','喷火龙','🐉',6)],
    { sequential:true }),
  C('squirtle','Squirtle','杰尼龟','#3DA5FF','💧',[
    S('Squirtle','杰尼龟','💧',7), S('Wartortle','卡咪龟','🐢',8), S('Blastoise','水箭龟','🌊',9)]),
  C('caterpie','Caterpie','绿毛虫','#8DC65A','🐛',[
    S('Caterpie','绿毛虫','🐛',10), S('Metapod','铁甲蛹','🛡️',11), S('Butterfree','巴大蝶','🦋',12)]),
  C('pidgey','Pidgey','波波','#C6A97B','🕊️',[
    S('Pidgey','波波','🕊️',16), S('Pidgeotto','比比鸟','🦅',17), S('Pidgeot','大比鸟','🪽',18)]),
  C('rattata','Rattata','小拉达','#B49B84','🐭',[
    S('Rattata','小拉达','🐭',19), S('Raticate','拉达','🐀',20)]),
  /* ★ 阿柏怪（动画里火箭队詹姆斯的爱宠） */
  C('ekans','Ekans','阿柏蛇','#9B7FD4','🐍',[
    S('Ekans','阿柏蛇','🐍',23), S('Arbok','阿柏怪','🐍',24)]),
  /* v105 · 皮卡丘改成伊布式顺序链：雷丘 → Mega X → Mega Y → G-Max 依次进化 */
  C('pikachu','Pikachu','皮卡丘','#FFD93D','⚡',[
    S('Pichu','皮丘','⚡',172), S('Pikachu','皮卡丘','⚡',25), S('Raichu','雷丘','🔋',26)],
    { sequential:true }),
  C('sandshrew','Sandshrew','穿山鼠','#D8B271','🦔',[
    S('Sandshrew','穿山鼠','🦔',27), S('Sandslash','穿山王','⚔️',28)]),
  C('cleffa','Cleffa','皮宝宝','#F2B6CF','⭐',[
    S('Cleffa','皮宝宝','⭐',173), S('Clefairy','皮皮','🌙',35), S('Clefable','皮可西','✨',36)]),
  C('vulpix','Vulpix','六尾','#FF9E62','🦊',[
    S('Vulpix','六尾','🦊',37), S('Ninetales','九尾','🦊',38)]),
  C('jigglypuff','Jigglypuff','胖丁','#FFB6D5','🎈',[
    S('Igglybuff','宝宝丁','🎀',174), S('Jigglypuff','胖丁','🎈',39), S('Wigglytuff','胖可丁','🌸',40)]),
  C('zubat','Zubat','超音蝠','#8E8BC4','🦇',[
    S('Zubat','超音蝠','🦇',41), S('Golbat','大嘴蝠','🦇',42), S('Crobat','叉字蝠','💜',169)]),
  /* 走路草 / 蚊香蝌蚪 / 拉鲁拉丝：和伊布一样按固定顺序拿石头进化，
     摊平成连续链，变过的形态不再出现、答错也不回头。 */
  C('oddish','Oddish','走路草','#79C77A','🌱',[
    S('Oddish','走路草','🌱',43), S('Gloom','臭臭花','🌼',44),
    S('Vileplume','霸王花','🌺',45,'叶之石'), S('Bellossom','美丽花','💃',182,'日之石')], { sequential:true }),
  C('diglett','Diglett','地鼠','#C69B6D','🕳️',[
    S('Diglett','地鼠','🕳️',50), S('Dugtrio','三地鼠','🕳️',51)]),
  /* ★ 喵喵（火箭队那只） */
  C('meowth','Meowth','喵喵','#E8C46A','🐱',[
    S('Meowth','喵喵','🐱',52), S('Persian','猫老大','💰',53)]),
  C('psyduck','Psyduck','可达鸭','#FFC94D','🦆',[
    S('Psyduck','可达鸭','🦆',54), S('Golduck','哥达鸭','🐧',55)]),
  C('growlithe','Growlithe','卡蒂狗','#F3974C','🐶',[
    S('Growlithe','卡蒂狗','🐶',58), S('Arcanine','风速狗','🔥',59)]),
  C('poliwag','Poliwag','蚊香蝌蚪','#6FA8DC','💧',[
    S('Poliwag','蚊香蝌蚪','💧',60), S('Poliwhirl','蚊香君','🌀',61),
    S('Poliwrath','蚊香泳士','🥊',62,'水之石'), S('Politoed','蚊香蛙皇','👑',186,'王者之证')], { sequential:true }),
  C('abra','Abra','凯西','#E3B36B','🧘',[
    S('Abra','凯西','🧘',63), S('Kadabra','勇基拉','🥄',64), S('Alakazam','胡地','🔮',65)]),
  C('machop','Machop','腕力','#C98C6B','💪',[
    S('Machop','腕力','💪',66), S('Machoke','豪力','🦾',67), S('Machamp','怪力','🏋️',68)]),
  C('geodude','Geodude','小拳石','#A89A7C','🪨',[
    S('Geodude','小拳石','🪨',74), S('Graveler','隆隆石','⛰️',75), S('Golem','隆隆岩','🗿',76)]),
  C('ponyta','Ponyta','小火马','#FFAE7B','🐴',[
    S('Ponyta','小火马','🐴',77), S('Rapidash','烈焰马','🔥',78)]),
  C('magnemite','Magnemite','小磁怪','#B7C6D6','🧲',[
    S('Magnemite','小磁怪','🧲',81), S('Magneton','三合一磁怪','🧲',82), S('Magnezone','自爆磁怪','⚙️',462)]),
  C('shellder','Shellder','大舌贝','#8FD3E8','🐚',[
    S('Shellder','大舌贝','🐚',90), S('Cloyster','刺甲贝','🛡️',91)]),
  C('gastly','Gastly','鬼斯','#9B6BD6','👻',[
    S('Gastly','鬼斯','👻',92), S('Haunter','鬼斯通','💜',93), S('Gengar','耿鬼','🟣',94)]),
  C('koffing','Koffing','瓦斯弹','#A98BD6','💨',[
    S('Koffing','瓦斯弹','💨',109), S('Weezing','双弹瓦斯','☁️',110)]),
  C('horsea','Horsea','墨海马','#6FA8DC','🌊',[
    S('Horsea','墨海马','🌊',116), S('Seadra','海刺龙','🐉',117), S('Kingdra','刺龙王','👑',230)]),
  C('magikarp','Magikarp','鲤鱼王','#F19A5C','🐟',[
    S('Magikarp','鲤鱼王','🐟',129), S('Gyarados','暴鲤龙','🐲',130)]),
  /* ★ 伊布：独立的「能量石顺序进化」链，不走下方 select-one 分支逻辑 */
  C('eevee','Eevee','伊布','#C9A66B','⭐',EEVEE_CHAIN.slice(),{ sequential:true }),
  C('porygon','Porygon','多边兽','#E28AA8','💠',[
    S('Porygon','多边兽','💠',137), S('Porygon2','多边兽Ⅱ','🔷',233), S('Porygon-Z','多边兽Ｚ','🟣',474)]),
  C('dratini','Dratini','迷你龙','#F2A65A','🐉',[
    S('Dratini','迷你龙','🐉',147), S('Dragonair','哈克龙','💎',148), S('Dragonite','快龙','🐲',149)]),
  C('snorlax','Snorlax','卡比兽','#B7A98C','😴',[
    S('Munchlax','小卡比兽','🍯',446), S('Snorlax','卡比兽','😴',143)]),
  C('togepi','Togepi','波克比','#FFE08A','🥚',[
    S('Togepi','波克比','🥚',175), S('Togetic','波克基古','🌟',176), S('Togekiss','波克基斯','💫',468)]),
  C('happiny','Happiny','小福蛋','#F6B6C8','🥚',[
    S('Happiny','小福蛋','🥚',440), S('Chansey','吉利蛋','💗',113), S('Blissey','幸福蛋','🤍',242)]),
  /* v107 · 阿罗拉地区形态涉及的关都宝可梦：补齐基础链（下面再追加阿罗拉形态） */
  C('grimer','Grimer','臭泥','#8FBF6B','🟢',[
    S('Grimer','臭泥','🟢',88), S('Muk','臭臭泥','🟣',89)]),
  C('exeggcute','Exeggcute','蛋蛋','#C9DB74','🥚',[
    S('Exeggcute','蛋蛋','🥚',102), S('Exeggutor','椰蛋树','🌴',103)]),
  C('cubone','Cubone','卡拉卡拉','#B89A72','🦴',[
    S('Cubone','卡拉卡拉','🦴',104), S('Marowak','嘎啦嘎啦','🔥',105)]),

  /* ---------- 城都 Johto ---------- */
  C('chikorita','Chikorita','菊草叶','#8DC65A','🍃',[
    S('Chikorita','菊草叶','🍃',152), S('Bayleef','月桂叶','🌿',153), S('Meganium','大竺葵','🌸',154)]),
  C('cyndaquil','Cyndaquil','火球鼠','#F3974C','🔥',[
    S('Cyndaquil','火球鼠','🔥',155), S('Quilava','火岩鼠','🌋',156), S('Typhlosion','火爆兽','🔥',157)]),
  C('totodile','Totodile','小锯鳄','#5FA8D6','🐊',[
    S('Totodile','小锯鳄','🐊',158), S('Croconaw','蓝鳄','🦷',159), S('Feraligatr','大力鳄','🌊',160)]),
  C('mareep','Mareep','咩利羊','#E8D17A','🐑',[
    S('Mareep','咩利羊','🐑',179), S('Flaaffy','绵绵','⚡',180), S('Ampharos','电龙','💡',181)]),
  C('azurill','Azurill','露力丽','#8FD3E8','💧',[
    S('Azurill','露力丽','💧',298), S('Marill','玛力露','💦',183), S('Azumarill','玛力露丽','🌊',184)]),
  /* ★ 索南斯（ソーナンス / 果然翁，火箭队武藏的爱宠） */
  C('wynaut','Wynaut','小果然','#6FC5C9','🟦',[
    S('Wynaut','小果然','🟦',360), S('Wobbuffet','果然翁 · 索南斯','🙆',202)]),
  C('larvitar','Larvitar','幼基拉斯','#8FB36B','🦖',[
    S('Larvitar','幼基拉斯','🦖',246), S('Pupitar','沙基拉斯','🛡️',247), S('Tyranitar','班基拉斯','⛰️',248)]),

  /* ---------- 丰缘 Hoenn ---------- */
  C('treecko','Treecko','木守宫','#5DBB63','🦎',[
    S('Treecko','木守宫','🦎',252), S('Grovyle','森林蜥蜴','🌿',253), S('Sceptile','蜥蜴王','🌳',254)]),
  C('torchic','Torchic','火稚鸡','#FF9E62','🐤',[
    S('Torchic','火稚鸡','🐤',255), S('Combusken','力壮鸡','🥊',256), S('Blaziken','火焰鸡','🔥',257)]),
  C('mudkip','Mudkip','水跃鱼','#5FA8D6','💧',[
    S('Mudkip','水跃鱼','💧',258), S('Marshtomp','沼跃鱼','🌊',259), S('Swampert','巨沼怪','🏞️',260)]),
  C('ralts','Ralts','拉鲁拉丝','#A7D7C5','🌸',[
    S('Ralts','拉鲁拉丝','🌸',280), S('Kirlia','奇鲁莉安','💃',281),
    S('Gardevoir','沙奈朵','✨',282,'等级 30'), S('Gallade','艾路雷朵','⚔️',475,'觉醒之石（雄性）')], { sequential:true }),
  C('beldum','Beldum','铁哑铃','#8FA8BF','🔩',[
    S('Beldum','铁哑铃','🔩',374), S('Metang','金属怪','⚙️',375), S('Metagross','巨金怪','🤖',376)]),
  C('bagon','Bagon','宝贝龙','#7BA7D0','🐲',[
    S('Bagon','宝贝龙','🐲',371), S('Shelgon','甲壳龙','🛡️',372), S('Salamence','暴飞龙','🐉',373)]),

  /* ---------- 神奥 Sinnoh ---------- */
  C('turtwig','Turtwig','草苗龟','#8BC34A','🌱',[
    S('Turtwig','草苗龟','🌱',387), S('Grotle','树林龟','🌿',388), S('Torterra','土台龟','🌳',389)]),
  C('chimchar','Chimchar','小火焰猴','#E8773A','🔥',[
    S('Chimchar','小火焰猴','🔥',390), S('Monferno','猛火猴','🔥',391), S('Infernape','烈焰猴','🐵',392)]),
  C('piplup','Piplup','波加曼','#2E9BD6','🐧',[
    S('Piplup','波加曼','🐧',393), S('Prinplup','双刃丸','💧',394), S('Empoleon','帝王拿波','⚓',395)]),
  C('shinx','Shinx','小猫怪','#5C8FD6','⚡',[
    S('Shinx','小猫怪','⚡',403), S('Luxio','勒克猫','🔋',404), S('Luxray','伦琴猫','👁️',405)]),
  C('gible','Gible','圆陆鲨','#4FA3D1','🦈',[
    S('Gible','圆陆鲨','🦈',443), S('Gabite','尖牙陆鲨','🌊',444), S('Garchomp','烈咬陆鲨','🗡️',445)]),
  C('lucario','Lucario','路卡利欧','#3A6EA5','🥊',[
    S('Riolu','利欧路','🥋',447), S('Lucario','路卡利欧','🥊',448)]),

  /* ---------- 卡洛斯 Kalos ---------- */
  C('chespin','Chespin','哈力栗','#9BB96A','🌰',[
    S('Chespin','哈力栗','🌰',650), S('Quilladin','胖胖哈力','🛡️',651), S('Chesnaught','布里卡隆','🌳',652)]),
  C('fennekin','Fennekin','火狐狸','#F2A05A','🦊',[
    S('Fennekin','火狐狸','🦊',653), S('Braixen','长尾火狐','🔥',654), S('Delphox','妖火红狐','🔮',655)]),
  C('froakie','Froakie','呱呱泡蛙','#5FA8D6','🐸',[
    S('Froakie','呱呱泡蛙','🐸',656), S('Frogadier','呱头蛙','💧',657), S('Greninja','甲贺忍蛙','🥷',658)]),

  /* ---------- 阿罗拉 Alola ---------- */
  C('rowlet','Rowlet','木木枭','#8DC65A','🦉',[
    S('Rowlet','木木枭','🦉',722), S('Dartrix','投羽枭','🏹',723), S('Decidueye','狙射树枭','🦉',724)]),
  C('litten','Litten','火斑喵','#E8773A','🐱',[
    S('Litten','火斑喵','🐱',725), S('Torracat','炎热喵','🔥',726), S('Incineroar','炽焰咆哮虎','🐯',727)]),
  C('popplio','Popplio','球球海狮','#6FC5C9','🦭',[
    S('Popplio','球球海狮','🦭',728), S('Brionne','花漾海狮','🎵',729), S('Primarina','西狮海壬','🌊',730)]),

  /* ---------- 伽勒尔 Galar ---------- */
  C('grookey','Grookey','敲音猴','#5DBB63','🐵',[
    S('Grookey','敲音猴','🐵',810), S('Thwackey','啪咚猴','🥁',811), S('Rillaboom','轰擂金刚猩','🥁',812)]),
  C('scorbunny','Scorbunny','炎兔儿','#F3974C','🐰',[
    S('Scorbunny','炎兔儿','🐰',813), S('Raboot','腾蹴小将','⚽',814), S('Cinderace','闪焰王牌','🔥',815)]),
  C('sobble','Sobble','泪眼蜥','#6FA8DC','🦎',[
    S('Sobble','泪眼蜥','🦎',816), S('Drizzile','变涩蜥','💧',817), S('Inteleon','千面避役','🕵️',818)]),

  /* ---------- v146 · 补齐关都 151 + 全部 MEGA/G-Max 对应链 ---------- */
  C('weedle','Weedle','独角虫','#9BC65A','🐛',[S('Weedle','独角虫','🐛',13), S('Kakuna','铁壳蛹','🐛',14), S('Beedrill','大针蜂','🐛',15)]),
  C('spearow','Spearow','烈雀','#C6A97B','⭐',[S('Spearow','烈雀','⭐',21), S('Fearow','大嘴雀','⭐',22)]),
  C('nidoran-f','Nidoran♀','尼多兰','#A77BD6','☠️',[S('Nidoran♀','尼多兰','☠️',29), S('Nidorina','尼多娜','☠️',30), S('Nidoqueen','尼多后','☠️',31)]),
  C('nidoran-m','Nidoran♂','尼多朗','#A77BD6','☠️',[S('Nidoran♂','尼多朗','☠️',32), S('Nidorino','尼多力诺','☠️',33), S('Nidoking','尼多王','☠️',34)]),
  C('paras','Paras','派拉斯','#9BC65A','🐛',[S('Paras','派拉斯','🐛',46), S('Parasect','派拉斯特','🐛',47)]),
  C('venonat','Venonat','毛球','#9BC65A','🐛',[S('Venonat','毛球','🐛',48), S('Venomoth','摩鲁蛾','🐛',49)]),
  C('mankey','Mankey','猴怪','#D8795B','🥊',[S('Mankey','猴怪','🥊',56), S('Primeape','火暴猴','🥊',57), S('Annihilape','弃世猴','🥊',979)]),
  C('bellsprout','Bellsprout','喇叭芽','#6FCF57','🌿',[S('Bellsprout','喇叭芽','🌿',69), S('Weepinbell','口呆花','🌿',70), S('Victreebel','大食花','🌿',71)]),
  C('tentacool','Tentacool','玛瑙水母','#3DA5FF','💧',[S('Tentacool','玛瑙水母','💧',72), S('Tentacruel','毒刺水母','💧',73)]),
  C('slowpoke','Slowpoke','呆呆兽','#3DA5FF','💧',[S('Slowpoke','呆呆兽','💧',79), S('Slowbro','呆壳兽','💧',80), S('Slowking','呆呆王','💧',199)]),
  C('farfetchd','Farfetch\'d','大葱鸭','#C6A97B','⭐',[S('Farfetch\'d','大葱鸭','⭐',83), S('Sirfetch\'d','葱游兵','🥊',865)]),
  C('doduo','Doduo','嘟嘟','#C6A97B','⭐',[S('Doduo','嘟嘟','⭐',84), S('Dodrio','嘟嘟利','⭐',85)]),
  C('seel','Seel','小海狮','#3DA5FF','💧',[S('Seel','小海狮','💧',86), S('Dewgong','白海狮','💧',87)]),
  C('onix','Onix','大岩蛇','#A89A7C','🪨',[S('Onix','大岩蛇','🪨',95), S('Steelix','大钢蛇','⚙️',208)]),
  C('drowzee','Drowzee','催眠貘','#F28BA8','🔮',[S('Drowzee','催眠貘','🔮',96), S('Hypno','引梦貘人','🔮',97)]),
  C('krabby','Krabby','大钳蟹','#3DA5FF','💧',[S('Krabby','大钳蟹','💧',98), S('Kingler','巨钳蟹','💧',99)]),
  C('voltorb','Voltorb','霹雳电球','#FFD93D','⚡',[S('Voltorb','霹雳电球','⚡',100), S('Electrode','顽皮雷弹','⚡',101)]),
  C('tyrogue','Tyrogue','无畏小子','#D8795B','🥊',[S('Tyrogue','无畏小子','🥊',236), S('Hitmonlee','飞腿郎','🥊',106), S('Hitmonchan','快拳郎','🥊',107), S('Hitmontop','战舞郎','🥊',237)]),
  C('lickitung','Lickitung','大舌头','#C6A97B','⭐',[S('Lickitung','大舌头','⭐',108), S('Lickilicky','大舌舔','⭐',463)]),
  C('rhyhorn','Rhyhorn','独角犀牛','#D8B271','🕳️',[S('Rhyhorn','独角犀牛','🕳️',111), S('Rhydon','钻角犀兽','🕳️',112), S('Rhyperior','超甲狂犀','🕳️',464)]),
  C('tangela','Tangela','蔓藤怪','#6FCF57','🌿',[S('Tangela','蔓藤怪','🌿',114), S('Tangrowth','巨蔓藤','🌿',465)]),
  C('kangaskhan','Kangaskhan','袋兽','#C6A97B','⭐',[S('Kangaskhan','袋兽','⭐',115)]),
  C('goldeen','Goldeen','角金鱼','#3DA5FF','💧',[S('Goldeen','角金鱼','💧',118), S('Seaking','金鱼王','💧',119)]),
  C('staryu','Staryu','海星星','#3DA5FF','💧',[S('Staryu','海星星','💧',120), S('Starmie','宝石海星','💧',121)]),
  C('mime-jr','Mime Jr.','魔尼尼','#F28BA8','🔮',[S('Mime Jr.','魔尼尼','🔮',439), S('Mr. Mime','魔墙人偶','🔮',122), S('Mr. Rime','踏冰人偶','❄️',866)]),
  C('scyther','Scyther','飞天螳螂','#9BC65A','🐛',[S('Scyther','飞天螳螂','🐛',123), S('Scizor','巨钳螳螂','🐛',212), S('Kleavor','劈斧螳螂','🐛',900)]),
  C('smoochum','Smoochum','迷唇娃','#8FD3E8','❄️',[S('Smoochum','迷唇娃','❄️',238), S('Jynx','迷唇姐','❄️',124)]),
  C('elekid','Elekid','电击怪','#FFD93D','⚡',[S('Elekid','电击怪','⚡',239), S('Electabuzz','电击兽','⚡',125), S('Electivire','电击魔兽','⚡',466)]),
  C('magby','Magby','鸭嘴宝宝','#FF7B29','🔥',[S('Magby','鸭嘴宝宝','🔥',240), S('Magmar','鸭嘴火兽','🔥',126), S('Magmortar','鸭嘴炎兽','🔥',467)]),
  C('pinsir','Pinsir','凯罗斯','#9BC65A','🐛',[S('Pinsir','凯罗斯','🐛',127)]),
  C('tauros','Tauros','肯泰罗','#C6A97B','⭐',[S('Tauros','肯泰罗','⭐',128)]),
  C('lapras','Lapras','拉普拉斯','#3DA5FF','💧',[S('Lapras','拉普拉斯','💧',131)]),
  C('ditto','Ditto','百变怪','#C6A97B','⭐',[S('Ditto','百变怪','⭐',132)]),
  C('omanyte','Omanyte','菊石兽','#A89A7C','🪨',[S('Omanyte','菊石兽','🪨',138), S('Omastar','多刺菊石兽','🪨',139)]),
  C('kabuto','Kabuto','化石盔','#A89A7C','🪨',[S('Kabuto','化石盔','🪨',140), S('Kabutops','镰刀盔','🪨',141)]),
  C('aerodactyl','Aerodactyl','化石翼龙','#A89A7C','🪨',[S('Aerodactyl','化石翼龙','🪨',142)]),
  C('articuno','Articuno','急冻鸟','#8FD3E8','❄️',[S('Articuno','急冻鸟','❄️',144)]),
  C('zapdos','Zapdos','闪电鸟','#FFD93D','⚡',[S('Zapdos','闪电鸟','⚡',145)]),
  C('moltres','Moltres','火焰鸟','#FF7B29','🔥',[S('Moltres','火焰鸟','🔥',146)]),
  C('mewtwo','Mewtwo','超梦','#F28BA8','🔮',[S('Mewtwo','超梦','🔮',150)]),
  C('mew','Mew','梦幻','#F28BA8','🔮',[S('Mew','梦幻','🔮',151)]),
  C('yanma','Yanma','蜻蜻蜓','#9BC65A','🐛',[S('Yanma','蜻蜻蜓','🐛',193), S('Yanmega','远古巨蜓','🐛',469)]),
  C('heracross','Heracross','赫拉克罗斯','#9BC65A','🐛',[S('Heracross','赫拉克罗斯','🐛',214)]),
  C('skarmory','Skarmory','盔甲鸟','#B7C6D6','⚙️',[S('Skarmory','盔甲鸟','⚙️',227)]),
  C('houndour','Houndour','戴鲁比','#6B6580','🌑',[S('Houndour','戴鲁比','🌑',228), S('Houndoom','黑鲁加','🌑',229)]),
  C('sableye','Sableye','勾魂眼','#6B6580','🌑',[S('Sableye','勾魂眼','🌑',302)]),
  C('mawile','Mawile','大嘴娃','#B7C6D6','⚙️',[S('Mawile','大嘴娃','⚙️',303)]),
  C('aron','Aron','可可多拉','#B7C6D6','⚙️',[S('Aron','可可多拉','⚙️',304), S('Lairon','可多拉','⚙️',305), S('Aggron','波士可多拉','⚙️',306)]),
  C('meditite','Meditite','玛沙那','#D8795B','🥊',[S('Meditite','玛沙那','🥊',307), S('Medicham','恰雷姆','🥊',308)]),
  C('electrike','Electrike','落雷兽','#FFD93D','⚡',[S('Electrike','落雷兽','⚡',309), S('Manectric','雷电兽','⚡',310)]),
  C('carvanha','Carvanha','利牙鱼','#3DA5FF','💧',[S('Carvanha','利牙鱼','💧',318), S('Sharpedo','巨牙鲨','💧',319)]),
  C('numel','Numel','呆火驼','#FF7B29','🔥',[S('Numel','呆火驼','🔥',322), S('Camerupt','喷火驼','🔥',323)]),
  C('swablu','Swablu','青绵鸟','#C6A97B','⭐',[S('Swablu','青绵鸟','⭐',333), S('Altaria','七夕青鸟','🐉',334)]),
  C('shuppet','Shuppet','怨影娃娃','#9B6BD6','👻',[S('Shuppet','怨影娃娃','👻',353), S('Banette','诅咒娃娃','👻',354)]),
  C('chingling','Chingling','铃铛响','#F28BA8','🔮',[S('Chingling','铃铛响','🔮',433), S('Chimecho','风铃铃','🔮',358)]),
  C('absol','Absol','阿勃梭鲁','#6B6580','🌑',[S('Absol','阿勃梭鲁','🌑',359)]),
  C('snorunt','Snorunt','雪童子','#8FD3E8','❄️',[S('Snorunt','雪童子','❄️',361), S('Glalie','冰鬼护','❄️',362), S('Froslass','雪妖女','❄️',478)]),
  C('latias','Latias','拉帝亚斯','#7BA7D0','🐉',[S('Latias','拉帝亚斯','🐉',380)]),
  C('latios','Latios','拉帝欧斯','#7BA7D0','🐉',[S('Latios','拉帝欧斯','🐉',381)]),
  C('rayquaza','Rayquaza','烈空坐','#7BA7D0','🐉',[S('Rayquaza','烈空坐','🐉',384)]),
  C('starly','Starly','姆克儿','#C6A97B','⭐',[S('Starly','姆克儿','⭐',396), S('Staravia','姆克鸟','⭐',397), S('Staraptor','姆克鹰','⭐',398)]),
  C('buneary','Buneary','卷卷耳','#C6A97B','⭐',[S('Buneary','卷卷耳','⭐',427), S('Lopunny','长耳兔','⭐',428)]),
  C('snover','Snover','雪笠怪','#6FCF57','🌿',[S('Snover','雪笠怪','🌿',459), S('Abomasnow','暴雪王','🌿',460)]),
  C('heatran','Heatran','席多蓝恩','#FF7B29','🔥',[S('Heatran','席多蓝恩','🔥',485)]),
  C('darkrai','Darkrai','达克莱伊','#6B6580','🌑',[S('Darkrai','达克莱伊','🌑',491)]),
  C('tepig','Tepig','暖暖猪','#FF7B29','🔥',[S('Tepig','暖暖猪','🔥',498), S('Pignite','炒炒猪','🔥',499), S('Emboar','炎武王','🔥',500)]),
  C('drilbur','Drilbur','螺钉地鼠','#D8B271','🕳️',[S('Drilbur','螺钉地鼠','🕳️',529), S('Excadrill','龙头地鼠','🕳️',530)]),
  C('audino','Audino','差不多娃娃','#C6A97B','⭐',[S('Audino','差不多娃娃','⭐',531)]),
  C('venipede','Venipede','百足蜈蚣','#9BC65A','🐛',[S('Venipede','百足蜈蚣','🐛',543), S('Whirlipede','车轮球','🐛',544), S('Scolipede','蜈蚣王','🐛',545)]),
  C('scraggy','Scraggy','滑滑小子','#6B6580','🌑',[S('Scraggy','滑滑小子','🌑',559), S('Scrafty','头巾混混','🌑',560)]),
  C('trubbish','Trubbish','破破袋','#A77BD6','☠️',[S('Trubbish','破破袋','☠️',568), S('Garbodor','灰尘山','☠️',569)]),
  C('tynamo','Tynamo','麻麻小鱼','#FFD93D','⚡',[S('Tynamo','麻麻小鱼','⚡',602), S('Eelektrik','麻麻鳗','⚡',603), S('Eelektross','麻麻鳗鱼王','⚡',604)]),
  C('litwick','Litwick','烛光灵','#9B6BD6','👻',[S('Litwick','烛光灵','👻',607), S('Lampent','灯火幽灵','👻',608), S('Chandelure','水晶灯火灵','👻',609)]),
  C('golett','Golett','泥偶小人','#D8B271','🕳️',[S('Golett','泥偶小人','🕳️',622), S('Golurk','泥偶巨人','🕳️',623)]),
  C('litleo','Litleo','小狮狮','#FF7B29','🔥',[S('Litleo','小狮狮','🔥',667), S('Pyroar','火炎狮','🔥',668)]),
  C('flabebe','Flabébé','花蓓蓓','#F2B6CF','🎀',[S('Flabébé','花蓓蓓','🎀',669), S('Floette','花叶蒂','🎀',670), S('Florges','花洁夫人','🎀',671)]),
  C('espurr','Espurr','妙喵','#F28BA8','🔮',[S('Espurr','妙喵','🔮',677), S('Meowstic','超能妙喵','🔮',678)]),
  C('inkay','Inkay','好啦鱿','#6B6580','🌑',[S('Inkay','好啦鱿','🌑',686), S('Malamar','乌贼王','🌑',687)]),
  C('binacle','Binacle','龟脚脚','#A89A7C','🪨',[S('Binacle','龟脚脚','🪨',688), S('Barbaracle','龟足巨铠','🪨',689)]),
  C('skrelp','Skrelp','垃垃藻','#A77BD6','☠️',[S('Skrelp','垃垃藻','☠️',690), S('Dragalge','毒藻龙','☠️',691)]),
  C('hawlucha','Hawlucha','摔角鹰人','#D8795B','🥊',[S('Hawlucha','摔角鹰人','🥊',701)]),
  C('zygarde','Zygarde','基格尔德','#7BA7D0','🐉',[S('Zygarde','基格尔德','🐉',718)]),
  C('diancie','Diancie','蒂安希','#A89A7C','🪨',[S('Diancie','蒂安希','🪨',719)]),
  C('crabrawler','Crabrawler','好胜蟹','#D8795B','🥊',[S('Crabrawler','好胜蟹','🥊',739), S('Crabominable','好胜毛蟹','🥊',740)]),
  C('wimpod','Wimpod','胆小虫','#9BC65A','🐛',[S('Wimpod','胆小虫','🐛',767), S('Golisopod','具甲武者','🐛',768)]),
  C('drampa','Drampa','老翁龙','#C6A97B','⭐',[S('Drampa','老翁龙','⭐',780)]),
  C('magearna','Magearna','玛机雅娜','#B7C6D6','⚙️',[S('Magearna','玛机雅娜','⚙️',801)]),
  C('zeraora','Zeraora','捷拉奥拉','#FFD93D','⚡',[S('Zeraora','捷拉奥拉','⚡',807)]),
  C('meltan','Meltan','美录坦','#B7C6D6','⚙️',[S('Meltan','美录坦','⚙️',808), S('Melmetal','美录梅塔','⚙️',809)]),
  C('rookidee','Rookidee','稚山雀','#B7C6E8','🕊️',[S('Rookidee','稚山雀','🕊️',821), S('Corvisquire','蓝鸦','🕊️',822), S('Corviknight','钢铠鸦','🕊️',823)]),
  C('blipbug','Blipbug','索侦虫','#9BC65A','🐛',[S('Blipbug','索侦虫','🐛',824), S('Dottler','天罩虫','🐛',825), S('Orbeetle','以欧路普','🐛',826)]),
  C('chewtle','Chewtle','咬咬龟','#3DA5FF','💧',[S('Chewtle','咬咬龟','💧',833), S('Drednaw','暴噬龟','💧',834)]),
  C('rolycoly','Rolycoly','小炭仔','#A89A7C','🪨',[S('Rolycoly','小炭仔','🪨',837), S('Carkol','大炭车','🪨',838), S('Coalossal','巨炭山','🪨',839)]),
  C('applin','Applin','啃果虫','#6FCF57','🌿',[S('Applin','啃果虫','🌿',840), S('Flapple','苹裹龙','🌿',841), S('Appletun','丰蜜龙','🌿',842), S('Dipplin','裹蜜虫','🌿',1011), S('Hydrapple','蜜集大蛇','🌿',1019)]),
  C('silicobra','Silicobra','沙包蛇','#D8B271','🕳️',[S('Silicobra','沙包蛇','🕳️',843), S('Sandaconda','沙螺蟒','🕳️',844)]),
  C('toxel','Toxel','电音婴','#FFD93D','⚡',[S('Toxel','电音婴','⚡',848), S('Toxtricity','颤弦蝾螈','⚡',849)]),
  C('sizzlipede','Sizzlipede','烧火蚣','#FF7B29','🔥',[S('Sizzlipede','烧火蚣','🔥',850), S('Centiskorch','焚焰蚣','🔥',851)]),
  C('hatenna','Hatenna','迷布莉姆','#F28BA8','🔮',[S('Hatenna','迷布莉姆','🔮',856), S('Hattrem','提布莉姆','🔮',857), S('Hatterene','布莉姆温','🔮',858)]),
  C('impidimp','Impidimp','捣蛋小妖','#6B6580','🌑',[S('Impidimp','捣蛋小妖','🌑',859), S('Morgrem','诈唬魔','🌑',860), S('Grimmsnarl','长毛巨魔','🌑',861)]),
  C('milcery','Milcery','小仙奶','#F2B6CF','🎀',[S('Milcery','小仙奶','🎀',868), S('Alcremie','霜奶仙','🎀',869)]),
  C('falinks','Falinks','列阵兵','#D8795B','🥊',[S('Falinks','列阵兵','🥊',870)]),
  C('cufant','Cufant','铜象','#B7C6D6','⚙️',[S('Cufant','铜象','⚙️',878), S('Copperajah','大王铜象','⚙️',879)]),
  C('duraludon','Duraludon','铝钢龙','#B7C6D6','⚙️',[S('Duraludon','铝钢龙','⚙️',884), S('Archaludon','铝钢桥龙','⚙️',1018)]),
  C('kubfu','Kubfu','熊徒弟','#D8795B','🥊',[S('Kubfu','熊徒弟','🥊',891), S('Urshifu','武道熊师','🥊',892)]),
  C('capsakid','Capsakid','热辣娃','#6FCF57','🌿',[S('Capsakid','热辣娃','🌿',951), S('Scovillain','狠辣椒','🌿',952)]),
  C('glimmet','Glimmet','晶光芽','#A89A7C','🪨',[S('Glimmet','晶光芽','🪨',969), S('Glimmora','晶光花','🪨',970)]),
  C('tatsugiri','Tatsugiri','米立龙','#7BA7D0','🐉',[S('Tatsugiri','米立龙','🐉',978)]),
  C('frigibax','Frigibax','凉脊龙','#7BA7D0','🐉',[S('Frigibax','凉脊龙','🐉',996), S('Arctibax','冻脊龙','🐉',997), S('Baxcalibur','戟脊龙','🐉',998)]),
  /* ---------- v147 · 全国图鉴补全：官方 1–1025 全部物种 ----------
  （新链沿用原有进化规则：每满 100 能量进化一阶，普通链答错退化一阶、最终形态免疫；进化条件为中文官方说明） */
  C('perrserker','Perrserker','喵头目','#B98A5B','🪨',[S('Perrserker','喵头目','🪨',863,'等级 28')]),
  C('sentret','Sentret','尾立','#B98A5B','🪨',[S('Sentret','尾立','🪨',161), S('Furret','大尾立','🪨',162,'等级 15')]),
  C('hoothoot','Hoothoot','咕咕','#B98A5B','🐱',[S('Hoothoot','咕咕','🐱',163), S('Noctowl','猫头夜鹰','🐱',164,'等级 20')]),
  C('ledyba','Ledyba','芭瓢虫','#FF6B6B','🔥',[S('Ledyba','芭瓢虫','🔥',165), S('Ledian','安瓢虫','🔥',166,'等级 18')]),
  C('spinarak','Spinarak','圆丝蛛','#6FCF57','🌿',[S('Spinarak','圆丝蛛','🌿',167), S('Ariados','阿利多斯','🔥',168,'等级 22')]),
  C('chinchou','Chinchou','灯笼鱼','#3DA5FF','🐟',[S('Chinchou','灯笼鱼','🐟',170), S('Lanturn','电灯怪','💧',171,'等级 27')]),
  C('natu','Natu','天然雀','#6FCF57','🕊️',[S('Natu','天然雀','🕊️',177), S('Xatu','天然鸟','🌿',178,'等级 25')]),
  C('bonsly','Bonsly','盆才怪','#B98A5B','🪨',[S('Bonsly','盆才怪','🪨',438), S('Sudowoodo','树才怪','🪨',185,'学会指定招式')]),
  C('hoppip','Hoppip','毽子草','#F28BA8','🌱',[S('Hoppip','毽子草','🌱',187), S('Skiploom','毽子花','🌱',188,'等级 18'), S('Jumpluff','毽子棉','🌱',189,'等级 27')]),
  C('aipom','Aipom','长尾怪手','#B07BE8','🟣',[S('Aipom','长尾怪手','🟣',190), S('Ambipom','双尾怪手','🟣',424,'学会指定招式')]),
  C('sunkern','Sunkern','向日种子','#FFD93D','⚡',[S('Sunkern','向日种子','⚡',191), S('Sunflora','向日花怪','⚡',192,'日之石')]),
  C('wooper','Wooper','乌波','#3DA5FF','💧',[S('Wooper','乌波','💧',194), [S('Quagsire','沼王','💧',195,'等级 20'), S('Clodsire','土王','🐟',980,'等级 20')]]),
  C('murkrow','Murkrow','黑暗鸦','#5C5C6E','🌑',[S('Murkrow','黑暗鸦','🌑',198), S('Honchkrow','乌鸦头头','🌑',430,'暗之石')]),
  C('misdreavus','Misdreavus','梦妖','#8E8BC4','⭐',[S('Misdreavus','梦妖','⭐',200), S('Mismagius','梦妖魔','🟣',429,'暗之石')]),
  C('unown','Unown','未知图腾','#5C5C6E','🌑',[S('Unown','未知图腾','🌑',201)]),
  C('girafarig','Girafarig','麒麟奇','#FFD93D','⚡',[S('Girafarig','麒麟奇','⚡',203), S('Farigiraf','奇麒麟','🪨',981,'学会指定招式')]),
  C('pineco','Pineco','榛果球','#8E8BC4','🐛',[S('Pineco','榛果球','🐛',204), S('Forretress','佛烈托斯','🐛',205,'等级 31')]),
  C('dunsparce','Dunsparce','土龙弟弟','#FFD93D','🐍',[S('Dunsparce','土龙弟弟','🐍',206), S('Dudunsparce','土龙节节','🐍',982,'学会指定招式')]),
  C('gligar','Gligar','天蝎','#B07BE8','🟣',[S('Gligar','天蝎','🟣',207), S('Gliscor','天蝎王','🟣',472,'携带锐利之牙 · 夜晚')]),
  C('snubbull','Snubbull','布鲁','#F28BA8','🧚',[S('Snubbull','布鲁','🧚',209), S('Granbull','布鲁皇','🧚',210,'等级 23')]),
  C('qwilfish','Qwilfish','千针鱼','#8E8BC4','⚽',[S('Qwilfish','千针鱼','⚽',211), S('Overqwil','万针鱼','🌑',904,'学会指定招式')]),
  C('shuckle','Shuckle','壶壶','#FFD93D','⚡',[S('Shuckle','壶壶','⚡',213)]),
  C('sneasel','Sneasel','狃拉','#5C5C6E','🌑',[S('Sneasel','狃拉','🌑',215), [S('Weavile','玛狃拉','🌑',461,'携带锐利之爪 · 夜晚'), S('Sneasler','大狃拉','⭐',903,'锐利之爪 · 白天')]]),
  C('teddiursa','Teddiursa','熊宝宝','#B98A5B','🪨',[S('Teddiursa','熊宝宝','🪨',216), S('Ursaring','圈圈熊','🪨',217,'等级 30'), S('Ursaluna','月月熊','🪨',901,'泥炭块')]),
  C('slugma','Slugma','熔岩虫','#FF6B6B','🔥',[S('Slugma','熔岩虫','🔥',218), S('Magcargo','熔岩蜗牛','🔥',219,'等级 38')]),
  C('swinub','Swinub','小山猪','#B98A5B','🪨',[S('Swinub','小山猪','🪨',220), S('Piloswine','长毛猪','🪨',221,'等级 33'), S('Mamoswine','象牙猪','🪨',473,'学会指定招式')]),
  C('corsola','Corsola','太阳珊瑚','#F28BA8','🌸',[S('Corsola','太阳珊瑚','🌸',222), S('Cursola','魔灵珊瑚','✨',864,'等级 38')]),
  C('remoraid','Remoraid','铁炮鱼','#8E8BC4','⭐',[S('Remoraid','铁炮鱼','⭐',223), S('Octillery','章鱼桶','🔥',224,'等级 25')]),
  C('delibird','Delibird','信使鸟','#FF6B6B','🔥',[S('Delibird','信使鸟','🔥',225)]),
  C('mantyke','Mantyke','小球飞鱼','#3DA5FF','💧',[S('Mantyke','小球飞鱼','💧',458), S('Mantine','巨翅飞鱼','🟣',226,'特殊条件进化')]),
  C('phanpy','Phanpy','小小象','#3DA5FF','💧',[S('Phanpy','小小象','💧',231), S('Donphan','顿甲','⭐',232,'等级 25')]),
  C('stantler','Stantler','惊角鹿','#B98A5B','🪨',[S('Stantler','惊角鹿','🪨',234), S('Wyrdeer','诡角鹿','⭐',899,'学会指定招式')]),
  C('smeargle','Smeargle','图图犬','#EDF0F5','✨',[S('Smeargle','图图犬','✨',235)]),
  C('miltank','Miltank','大奶罐','#F28BA8','🌸',[S('Miltank','大奶罐','🌸',241)]),
  C('raikou','Raikou','雷公','#FFD93D','⚡',[S('Raikou','雷公','⚡',243)]),
  C('entei','Entei','炎帝','#B98A5B','🔥',[S('Entei','炎帝','🔥',244)]),
  C('suicune','Suicune','水君','#3DA5FF','💧',[S('Suicune','水君','💧',245)]),
  C('lugia','Lugia','洛奇亚','#EDF0F5','💧',[S('Lugia','洛奇亚','💧',249)]),
  C('ho-oh','Ho-Oh','凤王','#FF6B6B','🔥',[S('Ho-Oh','凤王','🔥',250)]),
  C('celebi','Celebi','时拉比','#6FCF57','🌿',[S('Celebi','时拉比','🌿',251)]),
  C('poochyena','Poochyena','土狼犬','#8E8BC4','⭐',[S('Poochyena','土狼犬','⭐',261), S('Mightyena','大狼犬','⭐',262,'等级 18')]),
  C('zigzagoon','Zigzagoon','蛇纹熊','#B98A5B','🪨',[S('Zigzagoon','蛇纹熊','🪨',263), S('Linoone','直冲熊','✨',264,'等级 20'), S('Obstagoon','堵拦熊','⭐',862,'等级 35 · 夜晚')]),
  C('wurmple','Wurmple','刺尾虫','#FF6B6B','🐛',[S('Wurmple','刺尾虫','🐛',265), [S('Silcoon','甲壳茧','✨',266,'等级 7'), S('Cascoon','盾甲茧','🟣',268,'等级 7')], [S('Beautifly','狩猎凤蝶','🦋',267,'等级 10'), S('Dustox','毒粉蛾','☠️',269,'等级 10')]]),
  C('lotad','Lotad','莲叶童子','#6FCF57','🌿',[S('Lotad','莲叶童子','🌿',270), S('Lombre','莲帽小童','🌿',271,'等级 14'), S('Ludicolo','乐天河童','🌿',272,'水之石')]),
  C('seedot','Seedot','橡实果','#B98A5B','🪨',[S('Seedot','橡实果','🪨',273), S('Nuzleaf','长鼻叶','🪨',274,'等级 14'), S('Shiftry','狡猾天狗','🌑',275,'叶之石')]),
  C('taillow','Taillow','傲骨燕','#3DA5FF','💧',[S('Taillow','傲骨燕','💧',276), S('Swellow','大王燕','💧',277,'等级 22')]),
  C('wingull','Wingull','长翅鸥','#EDF0F5','✨',[S('Wingull','长翅鸥','✨',278), S('Pelipper','大嘴鸥','💧',279,'等级 25')]),
  C('surskit','Surskit','溜溜糖球','#3DA5FF','💧',[S('Surskit','溜溜糖球','💧',283), S('Masquerain','雨翅蛾','💧',284,'等级 22')]),
  C('shroomish','Shroomish','蘑蘑菇','#B98A5B','🪨',[S('Shroomish','蘑蘑菇','🪨',285), S('Breloom','斗笠菇','🌿',286,'等级 23')]),
  C('slakoth','Slakoth','懒人獭','#B98A5B','🪨',[S('Slakoth','懒人獭','🪨',287), S('Vigoroth','过动猿','✨',288,'等级 18'), S('Slaking','请假王','🪨',289,'等级 36')]),
  C('nincada','Nincada','土居忍士','#8E8BC4','⭐',[S('Nincada','土居忍士','⭐',290), [S('Ninjask','铁面忍者','⚡',291,'等级 20'), S('Shedinja','脱壳忍者','🪨',292,'蜕皮')]]),
  C('whismur','Whismur','咕妞妞','#F28BA8','🌸',[S('Whismur','咕妞妞','🌸',293), S('Loudred','吼爆弹','💧',294,'等级 20'), S('Exploud','爆音怪','💧',295,'等级 40')]),
  C('makuhita','Makuhita','幕下力士','#FFD93D','⚡',[S('Makuhita','幕下力士','⚡',296), S('Hariyama','铁掌力士','🪨',297,'等级 24')]),
  C('nosepass','Nosepass','朝北鼻','#8E8BC4','⭐',[S('Nosepass','朝北鼻','⭐',299), S('Probopass','大朝北鼻','⭐',476,'特定地点')]),
  C('skitty','Skitty','向尾喵','#F28BA8','🐱',[S('Skitty','向尾喵','🐱',300), S('Delcatty','优雅猫','🟣',301,'月之石')]),
  C('plusle','Plusle','正电拍拍','#FFD93D','⚡',[S('Plusle','正电拍拍','⚡',311)]),
  C('minun','Minun','负电拍拍','#FFD93D','⚡',[S('Minun','负电拍拍','⚡',312)]),
  C('volbeat','Volbeat','电萤虫','#8E8BC4','🔥',[S('Volbeat','电萤虫','🔥',313)]),
  C('illumise','Illumise','甜甜萤','#B07BE8','🔥',[S('Illumise','甜甜萤','🔥',314)]),
  C('budew','Budew','含羞苞','#6FCF57','🌸',[S('Budew','含羞苞','🌸',406), S('Roselia','毒蔷薇','🌿',315,'高亲密度 · 白天'), S('Roserade','罗丝雷朵','🌸',407,'光之石')]),
  C('gulpin','Gulpin','溶食兽','#6FCF57','🌿',[S('Gulpin','溶食兽','🌿',316), S('Swalot','吞食兽','☠️',317,'等级 26')]),
  C('wailmer','Wailmer','吼吼鲸','#3DA5FF','⚽',[S('Wailmer','吼吼鲸','⚽',320), S('Wailord','吼鲸王','💧',321,'等级 40')]),
  C('torkoal','Torkoal','煤炭龟','#B98A5B','🪨',[S('Torkoal','煤炭龟','🪨',324)]),
  C('spoink','Spoink','跳跳猪','#5C5C6E','🌑',[S('Spoink','跳跳猪','🌑',325), S('Grumpig','噗噗猪','🟣',326,'等级 32')]),
  C('spinda','Spinda','晃晃斑','#B98A5B','🐱',[S('Spinda','晃晃斑','🐱',327)]),
  C('trapinch','Trapinch','大颚蚁','#B98A5B','🐜',[S('Trapinch','大颚蚁','🐜',328), S('Vibrava','超音波幼虫','🌿',329,'等级 35'), S('Flygon','沙漠蜻蜓','🌿',330,'等级 45')]),
  C('cacnea','Cacnea','刺球仙人掌','#6FCF57','🌿',[S('Cacnea','刺球仙人掌','🌿',331), S('Cacturne','梦歌仙人掌','🌱',332,'等级 32')]),
  C('zangoose','Zangoose','猫鼬斩','#EDF0F5','🐱',[S('Zangoose','猫鼬斩','🐱',335)]),
  C('seviper','Seviper','饭匙蛇','#5C5C6E','🐍',[S('Seviper','饭匙蛇','🐍',336)]),
  C('lunatone','Lunatone','月石','#FFD93D','⚡',[S('Lunatone','月石','⚡',337)]),
  C('solrock','Solrock','太阳岩','#FF6B6B','🔥',[S('Solrock','太阳岩','🔥',338)]),
  C('barboach','Barboach','泥泥鳅','#8E8BC4','🐟',[S('Barboach','泥泥鳅','🐟',339), S('Whiscash','鲶鱼王','🐟',340,'等级 30')]),
  C('corphish','Corphish','龙虾小兵','#FF6B6B','🔥',[S('Corphish','龙虾小兵','🔥',341), S('Crawdaunt','铁螯龙虾','🔥',342,'等级 30')]),
  C('baltoy','Baltoy','天秤偶','#B98A5B','🪨',[S('Baltoy','天秤偶','🪨',343), S('Claydol','念力土偶','🌑',344,'等级 36')]),
  C('lileep','Lileep','触手百合','#B07BE8','🟣',[S('Lileep','触手百合','🟣',345), S('Cradily','摇篮百合','🌿',346,'等级 40')]),
  C('anorith','Anorith','太古羽虫','#8E8BC4','⭐',[S('Anorith','太古羽虫','⭐',347), S('Armaldo','太古盔甲','⭐',348,'等级 40')]),
  C('feebas','Feebas','丑丑鱼','#B98A5B','🐟',[S('Feebas','丑丑鱼','🐟',349), S('Milotic','美纳斯','🌸',350,'高美丽度')]),
  C('castform','Castform','飘浮泡泡','#8E8BC4','⭐',[S('Castform','飘浮泡泡','⭐',351)]),
  C('kecleon','Kecleon','变隐龙','#6FCF57','🌿',[S('Kecleon','变隐龙','🌿',352)]),
  C('duskull','Duskull','夜巡灵','#5C5C6E','🌑',[S('Duskull','夜巡灵','🌑',355), S('Dusclops','彷徨夜灵','🌑',356,'等级 37'), S('Dusknoir','黑夜魔灵','🌑',477,'携带灵界之布 · 通信交换')]),
  C('tropius','Tropius','热带龙','#6FCF57','💧',[S('Tropius','热带龙','💧',357)]),
  C('spheal','Spheal','海豹球','#3DA5FF','💧',[S('Spheal','海豹球','💧',363), S('Sealeo','海魔狮','⚽',364,'等级 32'), S('Walrein','帝牙海狮','❄️',365,'等级 44')]),
  C('clamperl','Clamperl','珍珠贝','#3DA5FF','💧',[S('Clamperl','珍珠贝','💧',366), [S('Huntail','猎斑鱼','💧',367,'携带深海之牙 · 通信交换'), S('Gorebyss','樱花鱼','🌸',368,'携带深海鳞片 · 通信交换')]]),
  C('relicanth','Relicanth','古空棘鱼','#8E8BC4','⭐',[S('Relicanth','古空棘鱼','⭐',369)]),
  C('luvdisc','Luvdisc','爱心鱼','#F28BA8','🌸',[S('Luvdisc','爱心鱼','🌸',370)]),
  C('regirock','Regirock','雷吉洛克','#B98A5B','🪨',[S('Regirock','雷吉洛克','🪨',377)]),
  C('regice','Regice','雷吉艾斯','#3DA5FF','❄️',[S('Regice','雷吉艾斯','❄️',378)]),
  C('registeel','Registeel','雷吉斯奇鲁','#8E8BC4','⭐',[S('Registeel','雷吉斯奇鲁','⭐',379)]),
  C('kyogre','Kyogre','盖欧卡','#3DA5FF','💧',[S('Kyogre','盖欧卡','💧',382)]),
  C('groudon','Groudon','固拉多','#FF6B6B','🔥',[S('Groudon','固拉多','🔥',383)]),
  C('jirachi','Jirachi','基拉祈','#FFD93D','⚡',[S('Jirachi','基拉祈','⚡',385)]),
  C('deoxys','Deoxys','代欧奇希斯','#FF6B6B','🔥',[S('Deoxys','代欧奇希斯','🔥',386)]),
  C('bidoof','Bidoof','大牙狸','#B98A5B','🐭',[S('Bidoof','大牙狸','🐭',399), S('Bibarel','大尾狸','🪨',400,'等级 15')]),
  C('kricketot','Kricketot','圆法师','#FF6B6B','🔥',[S('Kricketot','圆法师','🔥',401), S('Kricketune','音箱蟀','🔥',402,'等级 10')]),
  C('cranidos','Cranidos','头盖龙','#3DA5FF','💧',[S('Cranidos','头盖龙','💧',408), S('Rampardos','战槌龙','💧',409,'等级 30')]),
  C('shieldon','Shieldon','盾甲龙','#8E8BC4','⭐',[S('Shieldon','盾甲龙','⭐',410), S('Bastiodon','护城龙','⭐',411,'等级 30')]),
  C('burmy','Burmy','结草儿','#6FCF57','🐛',[S('Burmy','结草儿','🐛',412), [S('Wormadam','结草贵妇','🐛',413,'等级 20 · 指定性别'), S('Mothim','绅士蛾','⚡',414,'等级 20 · 指定性别')]]),
  C('combee','Combee','三蜜蜂','#FFD93D','⚡',[S('Combee','三蜜蜂','⚡',415), S('Vespiquen','蜂女王','⚡',416,'等级 21 · 指定性别')]),
  C('pachirisu','Pachirisu','帕奇利兹','#EDF0F5','🐭',[S('Pachirisu','帕奇利兹','🐭',417)]),
  C('buizel','Buizel','泳圈鼬','#B98A5B','🪨',[S('Buizel','泳圈鼬','🪨',418), S('Floatzel','浮潜鼬','🪨',419,'等级 26')]),
  C('cherubi','Cherubi','樱花宝','#F28BA8','🌸',[S('Cherubi','樱花宝','🌸',420), S('Cherrim','樱花儿','🌸',421,'等级 25')]),
  C('shellos','Shellos','无壳海兔','#B07BE8','🟣',[S('Shellos','无壳海兔','🟣',422), S('Gastrodon','海兔兽','🟣',423,'等级 30')]),
  C('drifloon','Drifloon','飘飘球','#B07BE8','⚽',[S('Drifloon','飘飘球','⚽',425), S('Drifblim','随风球','⚽',426,'等级 28')]),
  C('glameow','Glameow','魅力喵','#8E8BC4','⭐',[S('Glameow','魅力喵','⭐',431), S('Purugly','东施喵','🐱',432,'等级 38')]),
  C('stunky','Stunky','臭鼬噗','#B07BE8','🟣',[S('Stunky','臭鼬噗','🟣',434), S('Skuntank','坦克臭鼬','🟣',435,'等级 34')]),
  C('bronzor','Bronzor','铜镜怪','#6FCF57','🌿',[S('Bronzor','铜镜怪','🌿',436), S('Bronzong','青铜钟','🌿',437,'等级 33')]),
  C('chatot','Chatot','聒噪鸟','#5C5C6E','🌑',[S('Chatot','聒噪鸟','🌑',441)]),
  C('spiritomb','Spiritomb','花岩怪','#B07BE8','🟣',[S('Spiritomb','花岩怪','🟣',442)]),
  C('hippopotas','Hippopotas','沙河马','#B98A5B','🐴',[S('Hippopotas','沙河马','🐴',449), S('Hippowdon','河马兽','🪨',450,'等级 34')]),
  C('skorupi','Skorupi','钳尾蝎','#B07BE8','🟣',[S('Skorupi','钳尾蝎','🟣',451), S('Drapion','龙王蝎','🟣',452,'等级 40')]),
  C('croagunk','Croagunk','不良蛙','#3DA5FF','☠️',[S('Croagunk','不良蛙','☠️',453), S('Toxicroak','毒骷蛙','☠️',454,'等级 37')]),
  C('carnivine','Carnivine','尖牙笼','#6FCF57','🐛',[S('Carnivine','尖牙笼','🐛',455)]),
  C('finneon','Finneon','荧光鱼','#3DA5FF','🐟',[S('Finneon','荧光鱼','🐟',456), S('Lumineon','霓虹鱼','💧',457,'等级 31')]),
  C('rotom','Rotom','洛托姆','#FF6B6B','🔥',[S('Rotom','洛托姆','🔥',479)]),
  C('uxie','Uxie','由克希','#FFD93D','⚡',[S('Uxie','由克希','⚡',480)]),
  C('mesprit','Mesprit','艾姆利多','#F28BA8','🌸',[S('Mesprit','艾姆利多','🌸',481)]),
  C('azelf','Azelf','亚克诺姆','#3DA5FF','💧',[S('Azelf','亚克诺姆','💧',482)]),
  C('dialga','Dialga','帝牙卢卡','#EDF0F5','✨',[S('Dialga','帝牙卢卡','✨',483)]),
  C('palkia','Palkia','帕路奇亚','#B07BE8','🟣',[S('Palkia','帕路奇亚','🟣',484)]),
  C('regigigas','Regigigas','雷吉奇卡斯','#EDF0F5','✨',[S('Regigigas','雷吉奇卡斯','✨',486)]),
  C('giratina','Giratina','骑拉帝纳','#5C5C6E','🌑',[S('Giratina','骑拉帝纳','🌑',487)]),
  C('cresselia','Cresselia','克雷色利亚','#FFD93D','⚡',[S('Cresselia','克雷色利亚','⚡',488)]),
  C('phione','Phione','霏欧纳','#3DA5FF','💧',[S('Phione','霏欧纳','💧',489), S('Manaphy','玛纳霏','💧',490)]),
  C('shaymin','Shaymin','谢米','#6FCF57','🌿',[S('Shaymin','谢米','🌿',492)]),
  C('arceus','Arceus','阿尔宙斯','#EDF0F5','✨',[S('Arceus','阿尔宙斯','✨',493)]),
  C('victini','Victini','比克提尼','#FFD93D','⚡',[S('Victini','比克提尼','⚡',494)]),
  C('snivy','Snivy','藤藤蛇','#6FCF57','🌱',[S('Snivy','藤藤蛇','🌱',495), S('Servine','青藤蛇','🌱',496,'等级 17'), S('Serperior','君主蛇','🌿',497,'等级 36')]),
  C('oshawott','Oshawott','水水獭','#3DA5FF','💧',[S('Oshawott','水水獭','💧',501), S('Dewott','双刃丸','💧',502,'等级 17'), S('Samurott','大剑鬼','💧',503,'等级 36')]),
  C('patrat','Patrat','探探鼠','#B98A5B','🪨',[S('Patrat','探探鼠','🪨',504), S('Watchog','步哨鼠','🪨',505,'等级 20')]),
  C('lillipup','Lillipup','小约克','#B98A5B','🪨',[S('Lillipup','小约克','🪨',506), S('Herdier','哈约克','🐶',507,'等级 16'), S('Stoutland','长毛狗','⭐',508,'等级 32')]),
  C('purrloin','Purrloin','扒手猫','#B07BE8','🟣',[S('Purrloin','扒手猫','🟣',509), S('Liepard','酷豹','🟣',510,'等级 20')]),
  C('pansage','Pansage','花椰猴','#6FCF57','🌱',[S('Pansage','花椰猴','🌱',511), S('Simisage','花椰猿','🌿',512,'叶之石')]),
  C('pansear','Pansear','爆香猴','#FF6B6B','🔥',[S('Pansear','爆香猴','🔥',513), S('Simisear','爆香猿','🔥',514,'火之石')]),
  C('panpour','Panpour','冷水猴','#3DA5FF','💧',[S('Panpour','冷水猴','💧',515), S('Simipour','冷水猿','💧',516,'水之石')]),
  C('munna','Munna','食梦梦','#F28BA8','🌸',[S('Munna','食梦梦','🌸',517), S('Musharna','梦梦蚀','🌸',518,'月之石')]),
  C('pidove','Pidove','豆豆鸽','#8E8BC4','⭐',[S('Pidove','豆豆鸽','⭐',519), S('Tranquill','咕咕鸽','⭐',520,'等级 21'), S('Unfezant','高傲雉鸡','⭐',521,'等级 32')]),
  C('blitzle','Blitzle','斑斑马','#5C5C6E','⚡',[S('Blitzle','斑斑马','⚡',522), S('Zebstrika','雷电斑马','⚡',523,'等级 27')]),
  C('roggenrola','Roggenrola','石丸子','#3DA5FF','💧',[S('Roggenrola','石丸子','💧',524), S('Boldore','地幔岩','💧',525,'等级 25'), S('Gigalith','庞岩怪','💧',526,'通信交换')]),
  C('woobat','Woobat','滚滚蝙蝠','#3DA5FF','💧',[S('Woobat','滚滚蝙蝠','💧',527), S('Swoobat','心蝙蝠','💧',528,'高亲密度')]),
  C('timburr','Timburr','搬运小匠','#8E8BC4','⭐',[S('Timburr','搬运小匠','⭐',532), S('Gurdurr','铁骨土人','⭐',533,'等级 25'), S('Conkeldurr','修建老匠','🪨',534,'通信交换')]),
  C('tympole','Tympole','圆蝌蚪','#3DA5FF','💧',[S('Tympole','圆蝌蚪','💧',535), S('Palpitoad','蓝蟾蜍','💧',536,'等级 25'), S('Seismitoad','蟾蜍王','💧',537,'等级 36')]),
  C('throh','Throh','投摔鬼','#FF6B6B','🔥',[S('Throh','投摔鬼','🔥',538)]),
  C('sawk','Sawk','打击鬼','#3DA5FF','💧',[S('Sawk','打击鬼','💧',539)]),
  C('sewaddle','Sewaddle','虫宝包','#FFD93D','⚡',[S('Sewaddle','虫宝包','⚡',540), S('Swadloon','宝包茧','🌿',541,'等级 20'), S('Leavanny','保姆虫','⚡',542,'高亲密度')]),
  C('cottonee','Cottonee','木棉球','#6FCF57','⚽',[S('Cottonee','木棉球','⚽',546), S('Whimsicott','风妖精','🌿',547,'日之石')]),
  C('petilil','Petilil','百合根娃娃','#6FCF57','🌿',[S('Petilil','百合根娃娃','🌿',548), S('Lilligant','裙儿小姐','🌸',549,'日之石')]),
  C('basculin','Basculin','野蛮鲈鱼','#6FCF57','🌿',[S('Basculin','野蛮鲈鱼','🌿',550), S('Basculegion','幽尾玄鱼','🐟',902,'指定性别 · 受到伤害')]),
  C('sandile','Sandile','黑眼鳄','#B98A5B','🐟',[S('Sandile','黑眼鳄','🐟',551), S('Krokorok','混混鳄','🐟',552,'等级 29'), S('Krookodile','流氓鳄','🔥',553,'等级 40')]),
  C('darumaka','Darumaka','火红不倒翁','#FF6B6B','🔥',[S('Darumaka','火红不倒翁','🔥',554), S('Darmanitan','达摩狒狒','🔥',555,'等级 35')]),
  C('maractus','Maractus','沙铃仙人掌','#6FCF57','🌿',[S('Maractus','沙铃仙人掌','🌿',556)]),
  C('dwebble','Dwebble','石居蟹','#FF6B6B','🔥',[S('Dwebble','石居蟹','🔥',557), S('Crustle','岩殿居蟹','🔥',558,'等级 34')]),
  C('sigilyph','Sigilyph','象征鸟','#5C5C6E','🕊️',[S('Sigilyph','象征鸟','🕊️',561)]),
  C('yamask','Yamask','哭哭面具','#5C5C6E','🌑',[S('Yamask','哭哭面具','🌑',562), [S('Cofagrigus','迭失棺','⚡',563,'等级 34'), S('Runerigus','迭失板','⭐',867,'特定地点 · 受到伤害')]]),
  C('tirtouga','Tirtouga','原盖海龟','#3DA5FF','🐢',[S('Tirtouga','原盖海龟','🐢',564), S('Carracosta','肋骨海龟','🐢',565,'等级 37')]),
  C('archen','Archen','始祖小鸟','#FFD93D','🕊️',[S('Archen','始祖小鸟','🕊️',566), S('Archeops','始祖大鸟','🕊️',567,'等级 37')]),
  C('zorua','Zorua','索罗亚','#8E8BC4','🦊',[S('Zorua','索罗亚','🦊',570), S('Zoroark','索罗亚克','🦊',571,'等级 30')]),
  C('minccino','Minccino','泡沫栗鼠','#8E8BC4','🐭',[S('Minccino','泡沫栗鼠','🐭',572), S('Cinccino','奇诺栗鼠','⭐',573,'光之石')]),
  C('gothita','Gothita','哥德宝宝','#B07BE8','🟣',[S('Gothita','哥德宝宝','🟣',574), S('Gothorita','哥德小童','🟣',575,'等级 32'), S('Gothitelle','哥德小姐','🟣',576,'等级 41')]),
  C('solosis','Solosis','单卵细胞球','#6FCF57','🌿',[S('Solosis','单卵细胞球','🌿',577), S('Duosion','双卵细胞球','🌿',578,'等级 32'), S('Reuniclus','人造细胞卵','🌿',579,'等级 41')]),
  C('ducklett','Ducklett','鸭宝宝','#3DA5FF','💧',[S('Ducklett','鸭宝宝','💧',580), S('Swanna','舞天鹅','🕊️',581,'等级 35')]),
  C('vanillite','Vanillite','迷你冰','#EDF0F5','✨',[S('Vanillite','迷你冰','✨',582), S('Vanillish','多多冰','❄️',583,'等级 35'), S('Vanilluxe','双倍多多冰','✨',584,'等级 47')]),
  C('deerling','Deerling','四季鹿','#F28BA8','🌸',[S('Deerling','四季鹿','🌸',585), S('Sawsbuck','萌芽鹿','🪨',586,'等级 34')]),
  C('emolga','Emolga','电飞鼠','#EDF0F5','🐭',[S('Emolga','电飞鼠','🐭',587)]),
  C('karrablast','Karrablast','盖盖虫','#3DA5FF','💧',[S('Karrablast','盖盖虫','💧',588), S('Escavalier','骑士蜗牛','⭐',589,'通信交换')]),
  C('foongus','Foongus','哎呀球菇','#EDF0F5','✨',[S('Foongus','哎呀球菇','✨',590), S('Amoonguss','败露球菇','✨',591,'等级 39')]),
  C('frillish','Frillish','轻飘飘','#EDF0F5','✨',[S('Frillish','轻飘飘','✨',592), S('Jellicent','胖嘟嘟','✨',593,'等级 40')]),
  C('alomomola','Alomomola','保姆曼波','#F28BA8','🌸',[S('Alomomola','保姆曼波','🌸',594)]),
  C('joltik','Joltik','电电虫','#FFD93D','⚡',[S('Joltik','电电虫','⚡',595), S('Galvantula','电蜘蛛','⚡',596,'等级 36')]),
  C('ferroseed','Ferroseed','种子铁球','#8E8BC4','⭐',[S('Ferroseed','种子铁球','⭐',597), S('Ferrothorn','坚果哑铃','⚽',598,'等级 40')]),
  C('klink','Klink','齿轮儿','#8E8BC4','⭐',[S('Klink','齿轮儿','⭐',599), S('Klang','齿轮组','⭐',600,'等级 38'), S('Klinklang','齿轮怪','⭐',601,'等级 49')]),
  C('elgyem','Elgyem','小灰怪','#3DA5FF','💧',[S('Elgyem','小灰怪','💧',605), S('Beheeyem','大宇怪','🪨',606,'等级 42')]),
  C('axew','Axew','牙牙','#6FCF57','🌿',[S('Axew','牙牙','🌿',610), S('Fraxure','斧牙龙','🌿',611,'等级 38'), S('Haxorus','双斧战龙','⚡',612,'等级 48')]),
  C('cubchoo','Cubchoo','喷嚏熊','#EDF0F5','❄️',[S('Cubchoo','喷嚏熊','❄️',613), S('Beartic','冻原熊','✨',614,'等级 37')]),
  C('cryogonal','Cryogonal','几何雪花','#3DA5FF','💧',[S('Cryogonal','几何雪花','💧',615)]),
  C('shelmet','Shelmet','小嘴蜗','#FF6B6B','🔥',[S('Shelmet','小嘴蜗','🔥',616), S('Accelgor','敏捷虫','🔥',617,'通信交换')]),
  C('stunfisk','Stunfisk','泥巴鱼','#B98A5B','🪨',[S('Stunfisk','泥巴鱼','🪨',618)]),
  C('mienfoo','Mienfoo','功夫鼬','#FFD93D','⚡',[S('Mienfoo','功夫鼬','⚡',619), S('Mienshao','师父鼬','🟣',620,'等级 50')]),
  C('druddigon','Druddigon','赤面龙','#FF6B6B','🔥',[S('Druddigon','赤面龙','🔥',621)]),
  C('pawniard','Pawniard','驹刀小兵','#FF6B6B','🔥',[S('Pawniard','驹刀小兵','🔥',624), S('Bisharp','劈斩司令','🔥',625,'等级 52'), S('Kingambit','仆刀将军','🌑',983,'特殊条件进化')]),
  C('bouffalant','Bouffalant','爆炸头水牛','#B98A5B','🪨',[S('Bouffalant','爆炸头水牛','🪨',626)]),
  C('rufflet','Rufflet','毛头小鹰','#EDF0F5','✨',[S('Rufflet','毛头小鹰','✨',627), S('Braviary','勇士雄鹰','🔥',628,'等级 54')]),
  C('vullaby','Vullaby','秃鹰丫头','#B98A5B','🪨',[S('Vullaby','秃鹰丫头','🪨',629), S('Mandibuzz','秃鹰娜','🪨',630,'等级 54')]),
  C('heatmor','Heatmor','熔蚁兽','#FF6B6B','🐜',[S('Heatmor','熔蚁兽','🐜',631)]),
  C('durant','Durant','铁蚁','#8E8BC4','🐜',[S('Durant','铁蚁','🐜',632)]),
  C('deino','Deino','单首龙','#3DA5FF','💧',[S('Deino','单首龙','💧',633), S('Zweilous','双首暴龙','💧',634,'等级 50'), S('Hydreigon','三首恶龙','💧',635,'等级 64')]),
  C('larvesta','Larvesta','燃烧虫','#EDF0F5','🔥',[S('Larvesta','燃烧虫','🔥',636), S('Volcarona','火神蛾','✨',637,'等级 59')]),
  C('cobalion','Cobalion','勾帕路翁','#3DA5FF','💧',[S('Cobalion','勾帕路翁','💧',638)]),
  C('terrakion','Terrakion','代拉基翁','#8E8BC4','⭐',[S('Terrakion','代拉基翁','⭐',639)]),
  C('virizion','Virizion','毕力吉翁','#6FCF57','🌱',[S('Virizion','毕力吉翁','🌱',640)]),
  C('tornadus','Tornadus','龙卷云','#6FCF57','🌿',[S('Tornadus','龙卷云','🌿',641)]),
  C('thundurus','Thundurus','雷电云','#3DA5FF','💧',[S('Thundurus','雷电云','💧',642)]),
  C('reshiram','Reshiram','莱希拉姆','#EDF0F5','✨',[S('Reshiram','莱希拉姆','✨',643)]),
  C('zekrom','Zekrom','捷克罗姆','#5C5C6E','🌑',[S('Zekrom','捷克罗姆','🌑',644)]),
  C('landorus','Landorus','土地云','#B98A5B','🪨',[S('Landorus','土地云','🪨',645)]),
  C('kyurem','Kyurem','酋雷姆','#8E8BC4','⭐',[S('Kyurem','酋雷姆','⭐',646)]),
  C('keldeo','Keldeo','凯路迪欧','#FFD93D','🐴',[S('Keldeo','凯路迪欧','🐴',647)]),
  C('meloetta','Meloetta','美洛耶塔','#EDF0F5','✨',[S('Meloetta','美洛耶塔','✨',648)]),
  C('genesect','Genesect','盖诺赛克特','#B07BE8','🟣',[S('Genesect','盖诺赛克特','🟣',649)]),
  C('bunnelby','Bunnelby','掘掘兔','#B98A5B','🪨',[S('Bunnelby','掘掘兔','🪨',659), S('Diggersby','掘地兔','🪨',660,'等级 20')]),
  C('fletchling','Fletchling','小箭雀','#FF6B6B','🕊️',[S('Fletchling','小箭雀','🕊️',661), S('Fletchinder','火箭雀','🔥',662,'等级 17'), S('Talonflame','烈箭鹰','🔥',663,'等级 35')]),
  C('scatterbug','Scatterbug','粉蝶虫','#5C5C6E','🌑',[S('Scatterbug','粉蝶虫','🌑',664), S('Spewpa','粉蝶蛹','🌑',665,'等级 9'), S('Vivillon','彩粉蝶','✨',666,'等级 12')]),
  C('skiddo','Skiddo','坐骑小羊','#B98A5B','🪨',[S('Skiddo','坐骑小羊','🪨',672), S('Gogoat','坐骑山羊','🪨',673,'等级 32')]),
  C('pancham','Pancham','顽皮熊猫','#EDF0F5','✨',[S('Pancham','顽皮熊猫','✨',674), S('Pangoro','霸道熊猫','🌑',675,'等级 32')]),
  C('furfrou','Furfrou','多丽米亚','#EDF0F5','🐶',[S('Furfrou','多丽米亚','🐶',676)]),
  C('honedge','Honedge','独剑鞘','#B98A5B','🪨',[S('Honedge','独剑鞘','🪨',679), S('Doublade','双剑鞘','🪨',680,'等级 35'), S('Aegislash','坚盾剑怪','🪨',681,'暗之石')]),
  C('spritzee','Spritzee','粉香香','#F28BA8','💧',[S('Spritzee','粉香香','💧',682), S('Aromatisse','芳香精','🌸',683,'携带香袋 · 通信交换')]),
  C('swirlix','Swirlix','绵绵泡芙','#EDF0F5','🌸',[S('Swirlix','绵绵泡芙','🌸',684), S('Slurpuff','胖甜妮','✨',685,'携带泡沫奶油 · 通信交换')]),
  C('clauncher','Clauncher','铁臂枪虾','#3DA5FF','💧',[S('Clauncher','铁臂枪虾','💧',692), S('Clawitzer','钢炮臂虾','💧',693,'等级 37')]),
  C('helioptile','Helioptile','伞电蜥','#FFD93D','⚡',[S('Helioptile','伞电蜥','⚡',694), S('Heliolisk','光电伞蜥','⚡',695,'日之石')]),
  C('tyrunt','Tyrunt','宝宝暴龙','#B98A5B','🪨',[S('Tyrunt','宝宝暴龙','🪨',696), S('Tyrantrum','怪颚龙','🔥',697,'等级 39 · 白天')]),
  C('amaura','Amaura','冰雪龙','#3DA5FF','💧',[S('Amaura','冰雪龙','💧',698), S('Aurorus','冰雪巨龙','💧',699,'等级 39 · 夜晚')]),
  C('dedenne','Dedenne','咚咚鼠','#FFD93D','⚡',[S('Dedenne','咚咚鼠','⚡',702)]),
  C('carbink','Carbink','小碎钻','#8E8BC4','⭐',[S('Carbink','小碎钻','⭐',703)]),
  C('goomy','Goomy','黏黏宝','#B07BE8','🟣',[S('Goomy','黏黏宝','🟣',704), S('Sliggoo','黏美儿','🟣',705,'等级 40'), S('Goodra','黏美龙','🐉',706,'等级 50 · 下雨时')]),
  C('klefki','Klefki','钥圈儿','#8E8BC4','⭐',[S('Klefki','钥圈儿','⭐',707)]),
  C('phantump','Phantump','小木灵','#B98A5B','🌳',[S('Phantump','小木灵','🌳',708), S('Trevenant','朽木妖','🌳',709,'通信交换')]),
  C('pumpkaboo','Pumpkaboo','南瓜精','#B98A5B','🪨',[S('Pumpkaboo','南瓜精','🪨',710), S('Gourgeist','南瓜怪人','🪨',711,'通信交换')]),
  C('bergmite','Bergmite','冰宝','#3DA5FF','❄️',[S('Bergmite','冰宝','❄️',712), S('Avalugg','冰岩怪','❄️',713,'等级 37')]),
  C('noibat','Noibat','嗡蝠','#B07BE8','🟣',[S('Noibat','嗡蝠','🟣',714), S('Noivern','音波龙','🟣',715,'等级 48')]),
  C('xerneas','Xerneas','哲尔尼亚斯','#3DA5FF','💧',[S('Xerneas','哲尔尼亚斯','💧',716)]),
  C('yveltal','Yveltal','伊裴尔塔尔','#FF6B6B','🔥',[S('Yveltal','伊裴尔塔尔','🔥',717)]),
  C('hoopa','Hoopa','胡帕','#B07BE8','🟣',[S('Hoopa','胡帕','🟣',720)]),
  C('volcanion','Volcanion','波尔凯尼恩','#B98A5B','🪨',[S('Volcanion','波尔凯尼恩','🪨',721)]),
  C('pikipek','Pikipek','小笃儿','#5C5C6E','🕊️',[S('Pikipek','小笃儿','🕊️',731), S('Trumbeak','喇叭啄鸟','🌑',732,'等级 14'), S('Toucannon','铳嘴大鸟','🌑',733,'等级 28')]),
  C('yungoos','Yungoos','猫鼬少','#B98A5B','🪨',[S('Yungoos','猫鼬少','🪨',734), S('Gumshoos','猫鼬探长','🪨',735,'等级 20 · 白天')]),
  C('grubbin','Grubbin','强颚鸡母虫','#8E8BC4','🐛',[S('Grubbin','强颚鸡母虫','🐛',736), S('Charjabug','虫电宝','⚡',737,'等级 20'), S('Vikavolt','锹农炮虫','🐛',738,'特定地点')]),
  C('oricorio','Oricorio','花舞鸟','#FF6B6B','🔥',[S('Oricorio','花舞鸟','🔥',741)]),
  C('cutiefly','Cutiefly','萌虻','#FFD93D','⚡',[S('Cutiefly','萌虻','⚡',742), S('Ribombee','蝶结萌虻','⚡',743,'等级 25')]),
  C('rockruff','Rockruff','岩狗狗','#B98A5B','🪨',[S('Rockruff','岩狗狗','🪨',744), S('Lycanroc','鬃岩狼人','🪨',745,'等级 25 · 白天')]),
  C('wishiwashi','Wishiwashi','弱丁鱼','#3DA5FF','🐟',[S('Wishiwashi','弱丁鱼','🐟',746)]),
  C('mareanie','Mareanie','好坏星','#3DA5FF','💧',[S('Mareanie','好坏星','💧',747), S('Toxapex','超坏星','💧',748,'等级 38')]),
  C('mudbray','Mudbray','泥驴仔','#B98A5B','🪨',[S('Mudbray','泥驴仔','🪨',749), S('Mudsdale','重泥挽马','🐴',750,'等级 30')]),
  C('dewpider','Dewpider','滴蛛','#6FCF57','💧',[S('Dewpider','滴蛛','💧',751), S('Araquanid','滴蛛霸','💧',752,'等级 22')]),
  C('fomantis','Fomantis','伪螳草','#F28BA8','🌱',[S('Fomantis','伪螳草','🌱',753), S('Lurantis','兰螳花','🌸',754,'等级 34 · 白天')]),
  C('morelull','Morelull','睡睡菇','#B07BE8','🟣',[S('Morelull','睡睡菇','🟣',755), S('Shiinotic','灯罩夜菇','🟣',756,'等级 24')]),
  C('salandit','Salandit','夜盗火蜥','#5C5C6E','☠️',[S('Salandit','夜盗火蜥','☠️',757), S('Salazzle','焰后蜥','☠️',758,'等级 33 · 指定性别')]),
  C('stufful','Stufful','童偶熊','#F28BA8','🌸',[S('Stufful','童偶熊','🌸',759), S('Bewear','穿着熊','🌸',760,'等级 27')]),
  C('bounsweet','Bounsweet','甜竹竹','#B07BE8','💧',[S('Bounsweet','甜竹竹','💧',761), S('Steenee','甜舞妮','💧',762,'等级 18'), S('Tsareena','甜冷美后','💧',763,'学会指定招式')]),
  C('comfey','Comfey','花疗环环','#6FCF57','🌸',[S('Comfey','花疗环环','🌸',764)]),
  C('oranguru','Oranguru','智挥猩','#EDF0F5','✨',[S('Oranguru','智挥猩','✨',765)]),
  C('passimian','Passimian','投掷猴','#EDF0F5','✨',[S('Passimian','投掷猴','✨',766)]),
  C('sandygast','Sandygast','沙丘娃','#B98A5B','🪨',[S('Sandygast','沙丘娃','🪨',769), S('Palossand','噬沙堡爷','🪨',770,'等级 42')]),
  C('pyukumuku','Pyukumuku','拳海参','#5C5C6E','🌑',[S('Pyukumuku','拳海参','🌑',771)]),
  C('type-null','Type: Null','属性：空','#8E8BC4','⭐',[S('Type: Null','属性：空','⭐',772), S('Silvally','银伴战兽','⭐',773,'高亲密度')]),
  C('minior','Minior','小陨星','#B98A5B','🪨',[S('Minior','小陨星','🪨',774)]),
  C('komala','Komala','树枕尾熊','#3DA5FF','💧',[S('Komala','树枕尾熊','💧',775)]),
  C('turtonator','Turtonator','爆焰龟兽','#FF6B6B','🐢',[S('Turtonator','爆焰龟兽','🐢',776)]),
  C('togedemaru','Togedemaru','托戈德玛尔','#8E8BC4','⭐',[S('Togedemaru','托戈德玛尔','⭐',777)]),
  C('mimikyu','Mimikyu','谜拟丘','#FFD93D','⚡',[S('Mimikyu','谜拟丘','⚡',778)]),
  C('bruxish','Bruxish','磨牙彩皮鱼','#F28BA8','🌸',[S('Bruxish','磨牙彩皮鱼','🌸',779)]),
  C('dhelmise','Dhelmise','破破舵轮','#6FCF57','🌿',[S('Dhelmise','破破舵轮','🌿',781)]),
  C('jangmo-o','Jangmo-o','心鳞宝','#8E8BC4','⭐',[S('Jangmo-o','心鳞宝','⭐',782), S('Hakamo-o','鳞甲龙','⭐',783,'等级 35'), S('Kommo-o','杖尾鳞甲龙','⭐',784,'等级 45')]),
  C('tapu-koko','Tapu Koko','卡璞・鸣鸣','#FFD93D','⚡',[S('Tapu Koko','卡璞・鸣鸣','⚡',785)]),
  C('tapu-lele','Tapu Lele','卡璞・蝶蝶','#F28BA8','🌸',[S('Tapu Lele','卡璞・蝶蝶','🌸',786)]),
  C('tapu-bulu','Tapu Bulu','卡璞・哞哞','#FF6B6B','🔥',[S('Tapu Bulu','卡璞・哞哞','🔥',787)]),
  C('tapu-fini','Tapu Fini','卡璞・鳍鳍','#B07BE8','🟣',[S('Tapu Fini','卡璞・鳍鳍','🟣',788)]),
  C('cosmog','Cosmog','科斯莫古','#3DA5FF','💧',[S('Cosmog','科斯莫古','💧',789), S('Cosmoem','科斯莫姆','💧',790,'等级 43'), [S('Solgaleo','索尔迦雷欧','✨',791,'等级 53'), S('Lunala','露奈雅拉','🟣',792,'等级 53')]]),
  C('nihilego','Nihilego','虚吾伊德','#EDF0F5','✨',[S('Nihilego','虚吾伊德','✨',793)]),
  C('buzzwole','Buzzwole','爆肌蚊','#FF6B6B','🔥',[S('Buzzwole','爆肌蚊','🔥',794)]),
  C('pheromosa','Pheromosa','费洛美螂','#EDF0F5','✨',[S('Pheromosa','费洛美螂','✨',795)]),
  C('xurkitree','Xurkitree','电束木','#5C5C6E','🌑',[S('Xurkitree','电束木','🌑',796)]),
  C('celesteela','Celesteela','铁火辉夜','#6FCF57','🌿',[S('Celesteela','铁火辉夜','🌿',797)]),
  C('kartana','Kartana','纸御剑','#EDF0F5','✨',[S('Kartana','纸御剑','✨',798)]),
  C('guzzlord','Guzzlord','恶食大王','#5C5C6E','🌑',[S('Guzzlord','恶食大王','🌑',799)]),
  C('necrozma','Necrozma','奈克洛兹玛','#5C5C6E','🌑',[S('Necrozma','奈克洛兹玛','🌑',800)]),
  C('marshadow','Marshadow','玛夏多','#8E8BC4','⭐',[S('Marshadow','玛夏多','⭐',802)]),
  C('poipole','Poipole','毒贝比','#B07BE8','☠️',[S('Poipole','毒贝比','☠️',803), S('Naganadel','四颚针龙','☠️',804,'学会指定招式')]),
  C('stakataka','Stakataka','垒磊石','#8E8BC4','⭐',[S('Stakataka','垒磊石','⭐',805)]),
  C('blacephalon','Blacephalon','砰头小丑','#EDF0F5','🔥',[S('Blacephalon','砰头小丑','🔥',806)]),
  C('skwovet','Skwovet','贪心栗鼠','#B98A5B','🪨',[S('Skwovet','贪心栗鼠','🪨',819), S('Greedent','藏饱栗鼠','🪨',820,'等级 24')]),
  C('nickit','Nickit','狡小狐','#B98A5B','🦊',[S('Nickit','狡小狐','🦊',827), S('Thievul','猾大狐','🦊',828,'等级 18')]),
  C('gossifleur','Gossifleur','幼棉棉','#6FCF57','🌸',[S('Gossifleur','幼棉棉','🌸',829), S('Eldegoss','白蓬蓬','🌿',830,'等级 20')]),
  C('wooloo','Wooloo','毛辫羊','#EDF0F5','🐑',[S('Wooloo','毛辫羊','🐑',831), S('Dubwool','毛毛角羊','🐑',832,'等级 24')]),
  C('yamper','Yamper','来电汪','#FFD93D','⚡',[S('Yamper','来电汪','⚡',835), S('Boltund','逐电犬','⚡',836,'等级 25')]),
  C('cramorant','Cramorant','古月鸟','#3DA5FF','💧',[S('Cramorant','古月鸟','💧',845)]),
  C('arrokuda','Arrokuda','刺梭鱼','#B98A5B','🪨',[S('Arrokuda','刺梭鱼','🪨',846), S('Barraskewda','戽斗尖梭','🪨',847,'等级 26')]),
  C('clobbopus','Clobbopus','拳拳蛸','#B98A5B','🪨',[S('Clobbopus','拳拳蛸','🪨',852), S('Grapploct','八爪武师','💧',853,'学会指定招式')]),
  C('sinistea','Sinistea','来悲茶','#B07BE8','🟣',[S('Sinistea','来悲茶','🟣',854), S('Polteageist','怖思壶','🟣',855,'破裂的茶壶')]),
  C('pincurchin','Pincurchin','啪嚓海胆','#B07BE8','🟣',[S('Pincurchin','啪嚓海胆','🟣',871)]),
  C('snom','Snom','雪吞虫','#EDF0F5','🐛',[S('Snom','雪吞虫','🐛',872), S('Frosmoth','雪绒蛾','❄️',873,'高亲密度 · 夜晚')]),
  C('stonjourner','Stonjourner','巨石丁','#8E8BC4','⭐',[S('Stonjourner','巨石丁','⭐',874)]),
  C('eiscue','Eiscue','冰砌鹅','#3DA5FF','💧',[S('Eiscue','冰砌鹅','💧',875)]),
  C('indeedee','Indeedee','爱管侍','#B07BE8','🟣',[S('Indeedee','爱管侍','🟣',876)]),
  C('morpeko','Morpeko','莫鲁贝可','#FFD93D','⚡',[S('Morpeko','莫鲁贝可','⚡',877)]),
  C('dracozolt','Dracozolt','雷鸟龙','#6FCF57','🌿',[S('Dracozolt','雷鸟龙','🌿',880)]),
  C('arctozolt','Arctozolt','雷鸟海兽','#3DA5FF','💧',[S('Arctozolt','雷鸟海兽','💧',881)]),
  C('dracovish','Dracovish','鳃鱼龙','#6FCF57','🌿',[S('Dracovish','鳃鱼龙','🌿',882)]),
  C('arctovish','Arctovish','鳃鱼海兽','#3DA5FF','💧',[S('Arctovish','鳃鱼海兽','💧',883)]),
  C('dreepy','Dreepy','多龙梅西亚','#6FCF57','🌿',[S('Dreepy','多龙梅西亚','🌿',885), S('Drakloak','多龙奇','🌿',886,'等级 50'), S('Dragapult','多龙巴鲁托','🌿',887,'等级 60')]),
  C('zacian','Zacian','苍响','#3DA5FF','💧',[S('Zacian','苍响','💧',888)]),
  C('zamazenta','Zamazenta','藏玛然特','#FF6B6B','🔥',[S('Zamazenta','藏玛然特','🔥',889)]),
  C('eternatus','Eternatus','无极汰那','#B07BE8','🟣',[S('Eternatus','无极汰那','🟣',890)]),
  C('zarude','Zarude','萨戮德','#6FCF57','🌑',[S('Zarude','萨戮德','🌑',893)]),
  C('regieleki','Regieleki','雷吉艾勒奇','#FFD93D','⚡',[S('Regieleki','雷吉艾勒奇','⚡',894)]),
  C('regidrago','Regidrago','雷吉铎拉戈','#6FCF57','🐉',[S('Regidrago','雷吉铎拉戈','🐉',895)]),
  C('glastrier','Glastrier','雪暴马','#EDF0F5','🐴',[S('Glastrier','雪暴马','🐴',896)]),
  C('spectrier','Spectrier','灵幽马','#5C5C6E','🐴',[S('Spectrier','灵幽马','🐴',897)]),
  C('calyrex','Calyrex','蕾冠王','#6FCF57','🌿',[S('Calyrex','蕾冠王','🌿',898)]),
  C('enamorus','Enamorus','眷恋云','#F28BA8','🌸',[S('Enamorus','眷恋云','🌸',905)]),
  C('sprigatito','Sprigatito','新叶喵','#6FCF57','🐱',[S('Sprigatito','新叶喵','🐱',906), S('Floragato','蒂蕾喵','🐱',907,'等级 16'), S('Meowscarada','魔幻假面喵','🌿',908,'等级 36')]),
  C('fuecoco','Fuecoco','呆火鳄','#FF6B6B','🔥',[S('Fuecoco','呆火鳄','🔥',909), S('Crocalor','炙烫鳄','🔥',910,'等级 16'), S('Skeledirge','骨纹巨声鳄','🔥',911,'等级 36')]),
  C('quaxly','Quaxly','润水鸭','#EDF0F5','🦆',[S('Quaxly','润水鸭','🦆',912), S('Quaxwell','涌跃鸭','💧',913,'等级 16'), S('Quaquaval','狂欢浪舞鸭','💧',914,'等级 36')]),
  C('lechonk','Lechonk','爱吃豚','#8E8BC4','⭐',[S('Lechonk','爱吃豚','⭐',915), S('Oinkologne','飘香豚','⭐',916,'等级 18 · 指定性别')]),
  C('tarountula','Tarountula','团珠蛛','#EDF0F5','⚽',[S('Tarountula','团珠蛛','⚽',917), S('Spidops','操陷蛛','🌿',918,'等级 15')]),
  C('nymble','Nymble','豆蟋蟀','#8E8BC4','🐛',[S('Nymble','豆蟋蟀','🐛',919), S('Lokix','烈腿蝗','🐛',920,'等级 24')]),
  C('pawmi','Pawmi','布拨','#FFD93D','🐭',[S('Pawmi','布拨','🐭',921), S('Pawmo','布土拨','🐭',922,'等级 18'), S('Pawmot','巴布土拨','⚡',923,'行走步数')]),
  C('tandemaus','Tandemaus','一对鼠','#EDF0F5','✨',[S('Tandemaus','一对鼠','✨',924), S('Maushold','一家鼠','✨',925,'等级 25')]),
  C('fidough','Fidough','狗仔包','#FFD93D','⚡',[S('Fidough','狗仔包','⚡',926), S('Dachsbun','麻花犬','🪨',927,'等级 26')]),
  C('smoliv','Smoliv','迷你芙','#6FCF57','🌿',[S('Smoliv','迷你芙','🌿',928), S('Dolliv','奥利纽','🌿',929,'等级 25'), S('Arboliva','奥利瓦','🌿',930,'等级 35')]),
  C('squawkabilly','Squawkabilly','怒鹦哥','#6FCF57','🌿',[S('Squawkabilly','怒鹦哥','🌿',931)]),
  C('nacli','Nacli','盐石宝','#B98A5B','🪨',[S('Nacli','盐石宝','🪨',932), S('Naclstack','盐石垒','🪨',933,'等级 24'), S('Garganacl','盐石巨灵','🪨',934,'等级 38')]),
  C('charcadet','Charcadet','炭小侍','#FF6B6B','🔥',[S('Charcadet','炭小侍','🔥',935), [S('Armarouge','红莲铠骑','🔥',936,'庆祝之铠'), S('Ceruledge','苍炎刃鬼','🔥',937,'咒术之铠')]]),
  C('tadbulb','Tadbulb','光蚪仔','#FFD93D','⚡',[S('Tadbulb','光蚪仔','⚡',938), S('Bellibolt','电肚蛙','⚡',939,'雷之石')]),
  C('wattrel','Wattrel','电海燕','#5C5C6E','🌑',[S('Wattrel','电海燕','🌑',940), S('Kilowattrel','大电海燕','🕊️',941,'等级 25')]),
  C('maschiff','Maschiff','偶叫獒','#B98A5B','🪨',[S('Maschiff','偶叫獒','🪨',942), S('Mabosstiff','獒教父','⭐',943,'等级 30')]),
  C('shroodle','Shroodle','滋汁鼹','#8E8BC4','🐭',[S('Shroodle','滋汁鼹','🐭',944), S('Grafaiai','涂标客','☠️',945,'等级 28')]),
  C('bramblin','Bramblin','纳噬草','#B98A5B','🌱',[S('Bramblin','纳噬草','🌱',946), S('Brambleghast','怖纳噬草','🌱',947,'行走步数')]),
  C('toedscool','Toedscool','原野水母','#FFD93D','⚡',[S('Toedscool','原野水母','⚡',948), S('Toedscruel','陆地水母','🌑',949,'等级 30')]),
  C('klawf','Klawf','毛崖蟹','#FF6B6B','🔥',[S('Klawf','毛崖蟹','🔥',950)]),
  C('rellor','Rellor','虫滚泥','#B98A5B','🪨',[S('Rellor','虫滚泥','🪨',953), S('Rabsca','虫甲圣','🌿',954,'行走步数')]),
  C('flittle','Flittle','飘飘雏','#FFD93D','⚡',[S('Flittle','飘飘雏','⚡',955), S('Espathra','超能艳鸵','🕊️',956,'等级 35')]),
  C('tinkatink','Tinkatink','小锻匠','#F28BA8','🌸',[S('Tinkatink','小锻匠','🌸',957), S('Tinkatuff','巧锻匠','🌸',958,'等级 24'), S('Tinkaton','巨锻匠','🌸',959,'等级 38')]),
  C('wiglett','Wiglett','海地鼠','#EDF0F5','✨',[S('Wiglett','海地鼠','✨',960), S('Wugtrio','三海地鼠','🔥',961,'等级 26')]),
  C('bombirdier','Bombirdier','下石鸟','#EDF0F5','✨',[S('Bombirdier','下石鸟','✨',962)]),
  C('finizen','Finizen','波普海豚','#3DA5FF','💧',[S('Finizen','波普海豚','💧',963), S('Palafin','海豚侠','💧',964,'等级 38')]),
  C('varoom','Varoom','噗隆隆','#8E8BC4','⭐',[S('Varoom','噗隆隆','⭐',965), S('Revavroom','普隆隆姆','⭐',966,'等级 40')]),
  C('cyclizar','Cyclizar','摩托蜥','#6FCF57','🌿',[S('Cyclizar','摩托蜥','🌿',967)]),
  C('orthworm','Orthworm','拖拖蚓','#F28BA8','🌸',[S('Orthworm','拖拖蚓','🌸',968)]),
  C('greavard','Greavard','墓仔狗','#EDF0F5','🐶',[S('Greavard','墓仔狗','🐶',971), S('Houndstone','墓扬犬','🐶',972,'等级 30 · 夜晚')]),
  C('flamigo','Flamigo','缠红鹤','#F28BA8','🌸',[S('Flamigo','缠红鹤','🌸',973)]),
  C('cetoddle','Cetoddle','走鲸','#EDF0F5','✨',[S('Cetoddle','走鲸','✨',974), S('Cetitan','浩大鲸','✨',975,'冰之石')]),
  C('veluza','Veluza','轻身鳕','#8E8BC4','⭐',[S('Veluza','轻身鳕','⭐',976)]),
  C('dondozo','Dondozo','吃吼霸','#3DA5FF','💧',[S('Dondozo','吃吼霸','💧',977)]),
  C('great-tusk','Great Tusk','雄伟牙','#B07BE8','🟣',[S('Great Tusk','雄伟牙','🟣',984)]),
  C('scream-tail','Scream Tail','吼叫尾','#F28BA8','🌸',[S('Scream Tail','吼叫尾','🌸',985)]),
  C('brute-bonnet','Brute Bonnet','猛恶菇','#8E8BC4','⭐',[S('Brute Bonnet','猛恶菇','⭐',986)]),
  C('flutter-mane','Flutter Mane','振翼发','#8E8BC4','⭐',[S('Flutter Mane','振翼发','⭐',987)]),
  C('slither-wing','Slither Wing','爬地翅','#FF6B6B','🔥',[S('Slither Wing','爬地翅','🔥',988)]),
  C('sandy-shocks','Sandy Shocks','沙铁皮','#8E8BC4','⭐',[S('Sandy Shocks','沙铁皮','⭐',989)]),
  C('iron-treads','Iron Treads','铁辙迹','#8E8BC4','⭐',[S('Iron Treads','铁辙迹','⭐',990)]),
  C('iron-bundle','Iron Bundle','铁包袱','#FF6B6B','🔥',[S('Iron Bundle','铁包袱','🔥',991)]),
  C('iron-hands','Iron Hands','铁臂膀','#8E8BC4','⭐',[S('Iron Hands','铁臂膀','⭐',992)]),
  C('iron-jugulis','Iron Jugulis','铁脖颈','#3DA5FF','💧',[S('Iron Jugulis','铁脖颈','💧',993)]),
  C('iron-moth','Iron Moth','铁毒蛾','#FFD93D','⚡',[S('Iron Moth','铁毒蛾','⚡',994)]),
  C('iron-thorns','Iron Thorns','铁荆棘','#6FCF57','🌿',[S('Iron Thorns','铁荆棘','🌿',995)]),
  C('gimmighoul','Gimmighoul','索财灵','#B98A5B','🪨',[S('Gimmighoul','索财灵','🪨',999), S('Gholdengo','赛富豪','⚡',1000,'收集 coins')]),
  C('wo-chien','Wo-Chien','古简蜗','#B98A5B','🪨',[S('Wo-Chien','古简蜗','🪨',1001)]),
  C('chien-pao','Chien-Pao','古剑豹','#EDF0F5','✨',[S('Chien-Pao','古剑豹','✨',1002)]),
  C('ting-lu','Ting-Lu','古鼎鹿','#B98A5B','🪨',[S('Ting-Lu','古鼎鹿','🪨',1003)]),
  C('chi-yu','Chi-Yu','古玉鱼','#FF6B6B','🔥',[S('Chi-Yu','古玉鱼','🔥',1004)]),
  C('roaring-moon','Roaring Moon','轰鸣月','#6FCF57','🌿',[S('Roaring Moon','轰鸣月','🌿',1005)]),
  C('iron-valiant','Iron Valiant','铁武者','#EDF0F5','✨',[S('Iron Valiant','铁武者','✨',1006)]),
  C('koraidon','Koraidon','故勒顿','#FF6B6B','🔥',[S('Koraidon','故勒顿','🔥',1007)]),
  C('miraidon','Miraidon','密勒顿','#3DA5FF','💧',[S('Miraidon','密勒顿','💧',1008)]),
  C('walking-wake','Walking Wake','波荡水','#3DA5FF','💧',[S('Walking Wake','波荡水','💧',1009)]),
  C('iron-leaves','Iron Leaves','铁斑叶','#6FCF57','🌿',[S('Iron Leaves','铁斑叶','🌿',1010)]),
  C('poltchageist','Poltchageist','斯魔茶','#6FCF57','🌿',[S('Poltchageist','斯魔茶','🌿',1012), S('Sinistcha','来悲粗茶','🌿',1013,'凡作茶碗')]),
  C('okidogi','Okidogi','够赞狗','#5C5C6E','🌑',[S('Okidogi','够赞狗','🌑',1014)]),
  C('munkidori','Munkidori','愿增猿','#5C5C6E','🌑',[S('Munkidori','愿增猿','🌑',1015)]),
  C('fezandipiti','Fezandipiti','吉雉鸡','#5C5C6E','🌑',[S('Fezandipiti','吉雉鸡','🌑',1016)]),
  C('ogerpon','Ogerpon','厄诡椪','#6FCF57','🌿',[S('Ogerpon','厄诡椪','🌿',1017)]),
  C('gouging-fire','Gouging Fire','破空焰','#B98A5B','🪨',[S('Gouging Fire','破空焰','🪨',1020)]),
  C('raging-bolt','Raging Bolt','猛雷鼓','#FFD93D','⚡',[S('Raging Bolt','猛雷鼓','⚡',1021)]),
  C('iron-crown','Iron Crown','铁头壳','#3DA5FF','💧',[S('Iron Crown','铁头壳','💧',1023)]),
  C('iron-boulder','Iron Boulder','铁磐岩','#8E8BC4','⭐',[S('Iron Boulder','铁磐岩','⭐',1022)]),
  C('terapagos','Terapagos','太乐巴戈斯','#3DA5FF','💧',[S('Terapagos','太乐巴戈斯','💧',1024)]),
  C('pecharunt','Pecharunt','桃歹郎','#B07BE8','🟣',[S('Pecharunt','桃歹郎','🟣',1025)]),
];

/* =========================================================
   MEGA 超级进化 · 官方确认的进化链追加（v103）
   - 普通链：在链尾追加 MEGA 阶段；双形态（喷火龙/雷丘 X·Y）用数组做「多选一」
   - 顺序链（拉鲁拉丝）：追加两个线性 MEGA 阶段，保持「变过的不重复」
   - 形态带 mega:true 标记，evo 写官方超级石条件，imgId 指向官方 MEGA 立绘
   资料：Bulbapedia Mega Evolution / MEdex（截至 Z-A + Mega Dimension，93 形态）
   ========================================================= */
const MEGA = {
  bulbasaur:[S('Mega Venusaur','超级妙蛙花','🌺',10033,'超级石 · 妙蛙花超级进化',{mega:true})],
  /* v105 · X/Y 改成伊布式顺序两阶：先 X、继续攒能量再 Y（不再是二选一分支） */
  charmander:[S('Mega Charizard X','超级喷火龙X','🐉',10034,'火/龙 · 喷火龙超级石X',{mega:true}),
              S('Mega Charizard Y','超级喷火龙Y','🔥',10035,'火/飞行 · 喷火龙超级石Y',{mega:true})],
  squirtle:[S('Mega Blastoise','超级水箭龟','🌊',10036,'超级石 · 水箭龟超级进化',{mega:true})],
  pidgey:[S('Mega Pidgeot','超级大比鸟','🪽',10073,'超级石 · 大比鸟超级进化',{mega:true})],
  pikachu:[S('Mega Raichu X','超级雷丘X','⚡',10304,'超级石X · 雷丘超级进化',{mega:true}),
           S('Mega Raichu Y','超级雷丘Y','🔋',10305,'超级石Y · 雷丘超级进化',{mega:true})],
  cleffa:[S('Mega Clefable','超级皮可西','✨',10278,'超级石 · 皮可西超级进化',{mega:true})],
  abra:[S('Mega Alakazam','超级胡地','🔮',10037,'超级石 · 胡地超级进化',{mega:true})],
  gastly:[S('Mega Gengar','超级耿鬼','🟣',10038,'超级石 · 耿鬼超级进化',{mega:true})],
  magikarp:[S('Mega Gyarados','超级暴鲤龙','🐲',10041,'超级石 · 暴鲤龙超级进化',{mega:true})],
  dratini:[S('Mega Dragonite','超级快龙','🐉',10281,'超级石 · 快龙超级进化',{mega:true})],
  chikorita:[S('Mega Meganium','超级大竺葵','🌸',10282,'超级石 · 大竺葵超级进化',{mega:true})],
  totodile:[S('Mega Feraligatr','超级大力鳄','🌊',10283,'超级石 · 大力鳄超级进化',{mega:true})],
  larvitar:[S('Mega Tyranitar','超级班基拉斯','⛰️',10049,'超级石 · 班基拉斯超级进化',{mega:true})],
  mareep:[S('Mega Ampharos','超级电龙','💡',10045,'超级石 · 电龙超级进化',{mega:true})],
  ralts:[S('Mega Gardevoir','超级沙奈朵','💫',10051,'超级石 · 沙奈朵超级进化',{mega:true}),
         S('Mega Gallade','超级艾路雷朵','⚔️',10068,'超级石 · 艾路雷朵超级进化',{mega:true})],
  treecko:[S('Mega Sceptile','超级蜥蜴王','🌳',10065,'超级石 · 蜥蜴王超级进化',{mega:true})],
  torchic:[S('Mega Blaziken','超级火焰鸡','🔥',10050,'超级石 · 火焰鸡超级进化',{mega:true})],
  mudkip:[S('Mega Swampert','超级巨沼怪','🏞️',10064,'超级石 · 巨沼怪超级进化',{mega:true})],
  beldum:[S('Mega Metagross','超级巨金怪','🤖',10076,'超级石 · 巨金怪超级进化',{mega:true})],
  bagon:[S('Mega Salamence','超级暴飞龙','🐉',10089,'超级石 · 暴飞龙超级进化',{mega:true})],
  chespin:[S('Mega Chesnaught','超级布里卡隆','🌳',10292,'超级石 · 布里卡隆超级进化',{mega:true})],
  fennekin:[S('Mega Delphox','超级妖火红狐','🔮',10293,'超级石 · 妖火红狐超级进化',{mega:true})],
  froakie:[S('Mega Greninja','超级甲贺忍蛙','🥷',10294,'超级石 · 甲贺忍蛙超级进化',{mega:true})],

  /* v146 · 补齐其余官方 MEGA 形态 */
  absol:[S('Mega Absol','超级阿勃梭鲁','🌑',10057,'超级石 · 阿勃梭鲁超级进化',{mega:true}), S('Mega Absol Z','超级阿勃梭鲁Z','🌑',10307,'超级石 · 阿勃梭鲁超级进化',{mega:true})],
  aerodactyl:[S('Mega Aerodactyl','超级化石翼龙','🪨',10042,'超级石 · 化石翼龙超级进化',{mega:true})],
  aron:[S('Mega Aggron','超级波士可多拉','⚙️',10053,'超级石 · 波士可多拉超级进化',{mega:true})],
  audino:[S('Mega Audino','超级差不多娃娃','⭐',10069,'超级石 · 差不多娃娃超级进化',{mega:true})],
  bellsprout:[S('Mega Victreebel','超级大食花','🌿',10279,'超级石 · 大食花超级进化',{mega:true})],
  binacle:[S('Mega Barbaracle','超级龟足巨铠','🪨',10298,'超级石 · 龟足巨铠超级进化',{mega:true})],
  buneary:[S('Mega Lopunny','超级长耳兔','⭐',10088,'超级石 · 长耳兔超级进化',{mega:true})],
  capsakid:[S('Mega Scovillain','超级狠辣椒','🌿',10320,'超级石 · 狠辣椒超级进化',{mega:true})],
  carvanha:[S('Mega Sharpedo','超级巨牙鲨','💧',10070,'超级石 · 巨牙鲨超级进化',{mega:true})],
  chingling:[S('Mega Chimecho','超级风铃铃','🔮',10306,'超级石 · 风铃铃超级进化',{mega:true})],
  crabrawler:[S('Mega Crabominable','超级好胜毛蟹','🥊',10315,'超级石 · 好胜毛蟹超级进化',{mega:true})],
  darkrai:[S('Mega Darkrai','超级达克莱伊','🌑',10312,'超级石 · 达克莱伊超级进化',{mega:true})],
  diancie:[S('Mega Diancie','超级蒂安希','🪨',10075,'超级石 · 蒂安希超级进化',{mega:true})],
  drampa:[S('Mega Drampa','超级老翁龙','⭐',10302,'超级石 · 老翁龙超级进化',{mega:true})],
  drilbur:[S('Mega Excadrill','超级龙头地鼠','🕳️',10287,'超级石 · 龙头地鼠超级进化',{mega:true})],
  electrike:[S('Mega Manectric','超级雷电兽','⚡',10055,'超级石 · 雷电兽超级进化',{mega:true})],
  espurr:[S('Mega Meowstic Male','超级超能妙喵（雄性）','🔮',10314,'超级石 · 超能妙喵超级进化',{mega:true}), S('Mega Meowstic Female','超级超能妙喵（雌性）','🔮',10326,'超级石 · 超能妙喵超级进化',{mega:true})],
  falinks:[S('Mega Falinks','超级列阵兵','🥊',10303,'超级石 · 列阵兵超级进化',{mega:true})],
  flabebe:[S('Mega Floette','超级花叶蒂','🎀',10296,'超级石 · 花叶蒂超级进化',{mega:true})],
  frigibax:[S('Mega Baxcalibur','超级戟脊龙','🐉',10325,'超级石 · 戟脊龙超级进化',{mega:true})],
  gible:[S('Mega Garchomp','超级烈咬陆鲨','🗡️',10058,'超级石 · 烈咬陆鲨超级进化',{mega:true}),
         S('Mega Garchomp Z','超级烈咬陆鲨Z','⭐',10309,'超级石 · 烈咬陆鲨超级进化',{mega:true})],
  glimmet:[S('Mega Glimmora','超级晶光花','🪨',10321,'超级石 · 晶光花超级进化',{mega:true})],
  golett:[S('Mega Golurk','超级泥偶巨人','🕳️',10313,'超级石 · 泥偶巨人超级进化',{mega:true})],
  hawlucha:[S('Mega Hawlucha','超级摔角鹰人','🥊',10300,'超级石 · 摔角鹰人超级进化',{mega:true})],
  heatran:[S('Mega Heatran','超级席多蓝恩','🔥',10311,'超级石 · 席多蓝恩超级进化',{mega:true})],
  heracross:[S('Mega Heracross','超级赫拉克罗斯','🐛',10047,'超级石 · 赫拉克罗斯超级进化',{mega:true})],
  houndour:[S('Mega Houndoom','超级黑鲁加','🌑',10048,'超级石 · 黑鲁加超级进化',{mega:true})],
  inkay:[S('Mega Malamar','超级乌贼王','🌑',10297,'超级石 · 乌贼王超级进化',{mega:true})],
  kangaskhan:[S('Mega Kangaskhan','超级袋兽','⭐',10039,'超级石 · 袋兽超级进化',{mega:true})],
  latias:[S('Mega Latias','超级拉帝亚斯','🐉',10062,'超级石 · 拉帝亚斯超级进化',{mega:true})],
  latios:[S('Mega Latios','超级拉帝欧斯','🐉',10063,'超级石 · 拉帝欧斯超级进化',{mega:true})],
  litleo:[S('Mega Pyroar','超级火炎狮','🔥',10295,'超级石 · 火炎狮超级进化',{mega:true})],
  litwick:[S('Mega Chandelure','超级水晶灯火灵','👻',10291,'超级石 · 水晶灯火灵超级进化',{mega:true})],
  lucario:[S('Mega Lucario','超级路卡利欧','🥊',10059,'超级石 · 路卡利欧超级进化',{mega:true}),
           S('Mega Lucario Z','超级路卡利欧Z','⭐',10310,'超级石 · 路卡利欧超级进化',{mega:true})],
  magearna:[S('Mega Magearna Original','超级玛机雅娜（原始）','⚙️',10318,'超级石 · 玛机雅娜超级进化',{mega:true}), S('Mega Magearna','超级玛机雅娜','⚙️',10317,'超级石 · 玛机雅娜超级进化',{mega:true})],
  mawile:[S('Mega Mawile','超级大嘴娃','⚙️',10052,'超级石 · 大嘴娃超级进化',{mega:true})],
  meditite:[S('Mega Medicham','超级恰雷姆','🥊',10054,'超级石 · 恰雷姆超级进化',{mega:true})],
  mewtwo:[S('Mega Mewtwo X','超级超梦X','🔮',10043,'超级石 · 超梦超级进化',{mega:true}), S('Mega Mewtwo Y','超级超梦Y','🔮',10044,'超级石 · 超梦超级进化',{mega:true})],
  numel:[S('Mega Camerupt','超级喷火驼','🔥',10087,'超级石 · 喷火驼超级进化',{mega:true})],
  onix:[S('Mega Steelix','超级大钢蛇','⚙️',10072,'超级石 · 大钢蛇超级进化',{mega:true})],
  pinsir:[S('Mega Pinsir','超级凯罗斯','🐛',10040,'超级石 · 凯罗斯超级进化',{mega:true})],
  rayquaza:[S('Mega Rayquaza','超级烈空坐','🐉',10079,'超级石 · 烈空坐超级进化',{mega:true})],
  sableye:[S('Mega Sableye','超级勾魂眼','🌑',10066,'超级石 · 勾魂眼超级进化',{mega:true})],
  scraggy:[S('Mega Scrafty','超级头巾混混','🌑',10289,'超级石 · 头巾混混超级进化',{mega:true})],
  scyther:[S('Mega Scizor','超级巨钳螳螂','🐛',10046,'超级石 · 巨钳螳螂超级进化',{mega:true})],
  shuppet:[S('Mega Banette','超级诅咒娃娃','👻',10056,'超级石 · 诅咒娃娃超级进化',{mega:true})],
  skarmory:[S('Mega Skarmory','超级盔甲鸟','⚙️',10284,'超级石 · 盔甲鸟超级进化',{mega:true})],
  skrelp:[S('Mega Dragalge','超级毒藻龙','☠️',10299,'超级石 · 毒藻龙超级进化',{mega:true})],
  slowpoke:[S('Mega Slowbro','超级呆壳兽','💧',10071,'超级石 · 呆壳兽超级进化',{mega:true})],
  snorunt:[S('Mega Froslass','超级雪妖女','❄️',10285,'超级石 · 雪妖女超级进化',{mega:true}), S('Mega Glalie','超级冰鬼护','❄️',10074,'超级石 · 冰鬼护超级进化',{mega:true})],
  snover:[S('Mega Abomasnow','超级暴雪王','🌿',10060,'超级石 · 暴雪王超级进化',{mega:true})],
  starly:[S('Mega Staraptor','超级姆克鹰','⭐',10308,'超级石 · 姆克鹰超级进化',{mega:true})],
  staryu:[S('Mega Starmie','超级宝石海星','💧',10280,'超级石 · 宝石海星超级进化',{mega:true})],
  swablu:[S('Mega Altaria','超级七夕青鸟','🐉',10067,'超级石 · 七夕青鸟超级进化',{mega:true})],
  tatsugiri:[S('Mega Tatsugiri Curly','超级米立龙（卷曲）','🐉',10322,'超级石 · 米立龙超级进化',{mega:true}), S('Mega Tatsugiri Droopy','超级米立龙（垂坠）','🐉',10323,'超级石 · 米立龙超级进化',{mega:true}), S('Mega Tatsugiri Stretchy','超级米立龙（伸展）','🐉',10324,'超级石 · 米立龙超级进化',{mega:true})],
  tepig:[S('Mega Emboar','超级炎武王','🔥',10286,'超级石 · 炎武王超级进化',{mega:true})],
  tynamo:[S('Mega Eelektross','超级麻麻鳗鱼王','⚡',10290,'超级石 · 麻麻鳗鱼王超级进化',{mega:true})],
  venipede:[S('Mega Scolipede','超级蜈蚣王','🐛',10288,'超级石 · 蜈蚣王超级进化',{mega:true})],
  weedle:[S('Mega Beedrill','超级大针蜂','🐛',10090,'超级石 · 大针蜂超级进化',{mega:true})],
  wimpod:[S('Mega Golisopod','超级具甲武者','🐛',10316,'超级石 · 具甲武者超级进化',{mega:true})],
  zeraora:[S('Mega Zeraora','超级捷拉奥拉','⚡',10319,'超级石 · 捷拉奥拉超级进化',{mega:true})],
  zygarde:[S('Mega Zygarde','超级基格尔德','🐉',10301,'超级石 · 基格尔德超级进化',{mega:true})],
};
/* 把 MEGA 阶段接到对应进化链末端：普通单形态直接 push，双形态作为「多选一」分支阶 */
Object.keys(MEGA).forEach(id=>{
  const pk=POKEMON.find(p=>p.id===id);
  if(!pk) return;
  const add=MEGA[id];
  if(isSequentialChain(pk) || pk.sequential){
    // 顺序链：摊平成线性 MEGA 阶段（拉鲁拉丝 → 沙奈朵 → 艾路雷朵 → 超级沙奈朵 → 超级艾路雷朵）
    add.forEach(f=>pk.stages.push(f));
  }else if(Array.isArray(add[0])){
    pk.stages.push(add[0]);   // 双形态：一个数组 = 一个多选一分支阶
  }else{
    add.forEach(f=>pk.stages.push(f));
  }
});
function isMegaForm(f){ return !!(f && f.mega); }

/* =========================================================
   GIGANTAMAX 超极巨化 · 官方确认（v104）
   - 剑/盾世代共 32 种可超极巨化，现有进化链中有 13 种对应
   - 在链尾追加 G-Max 阶段（MEGA 之后）；伊布顺序链摊平成线性一阶
   - 形态带 gmax:true 标记，imgId 指向官方 G-Max 立绘（PokeAPI id）
   资料：Bulbapedia Gigantamax（Sword/Shield + The Isle of Armor）
   ========================================================= */
const GMAX_NOTE='极巨化 · 战斗中才会出现的巨大形态';
const GMAX = {
  bulbasaur:[S('G-Max Venusaur','超极巨化妙蛙花','🌺',10195,GMAX_NOTE,{gmax:true})],
  charmander:[S('G-Max Charizard','超极巨化喷火龙','🔥',10196,GMAX_NOTE,{gmax:true})],
  squirtle:[S('G-Max Blastoise','超极巨化水箭龟','🌊',10197,GMAX_NOTE,{gmax:true})],
  caterpie:[S('G-Max Butterfree','超极巨化巴大蝶','🦋',10198,GMAX_NOTE,{gmax:true})],
  pikachu:[S('G-Max Pikachu','超极巨化皮卡丘','⚡',10199,GMAX_NOTE,{gmax:true})],
  meowth:[S('G-Max Meowth','超极巨化喵喵','🪙',10200,GMAX_NOTE,{gmax:true})],
  machop:[S('G-Max Machamp','超极巨化怪力','💪',10201,GMAX_NOTE,{gmax:true})],
  gastly:[S('G-Max Gengar','超极巨化耿鬼','👻',10202,GMAX_NOTE,{gmax:true})],
  eevee:[S('G-Max Eevee','超极巨化伊布','⭐',10205,GMAX_NOTE,{gmax:true})],
  snorlax:[S('G-Max Snorlax','超极巨化卡比兽','😴',10206,GMAX_NOTE,{gmax:true})],
  grookey:[S('G-Max Rillaboom','超极巨化轰擂金刚猩','🥁',10209,GMAX_NOTE,{gmax:true})],
  scorbunny:[S('G-Max Cinderace','超极巨化闪焰王牌','⚽',10210,GMAX_NOTE,{gmax:true})],
  sobble:[S('G-Max Inteleon','超极巨化千面避役','🎯',10211,GMAX_NOTE,{gmax:true})],

  /* v146 · 补齐其余官方 G-Max 形态 */
  applin:[S('G-Max Flapple','超极巨化苹裹龙','🌿',10216,GMAX_NOTE,{gmax:true}), S('G-Max Appletun','超极巨化丰蜜龙','🌿',10217,GMAX_NOTE,{gmax:true})],
  blipbug:[S('G-Max Orbeetle','超极巨化以欧路普','🐛',10213,GMAX_NOTE,{gmax:true})],
  chewtle:[S('G-Max Drednaw','超极巨化暴噬龟','💧',10214,GMAX_NOTE,{gmax:true})],
  cufant:[S('G-Max Copperajah','超极巨化大王铜象','⚙️',10224,GMAX_NOTE,{gmax:true})],
  duraludon:[S('G-Max Duraludon','超极巨化铝钢龙','⚙️',10225,GMAX_NOTE,{gmax:true})],
  hatenna:[S('G-Max Hatterene','超极巨化布莉姆温','🔮',10221,GMAX_NOTE,{gmax:true})],
  impidimp:[S('G-Max Grimmsnarl','超极巨化长毛巨魔','🌑',10222,GMAX_NOTE,{gmax:true})],
  krabby:[S('G-Max Kingler','超极巨化巨钳蟹','💧',10203,GMAX_NOTE,{gmax:true})],
  kubfu:[S('G-Max Urshifu (Single Strike)','超极巨化武道熊师（一击）','🥊',10226,GMAX_NOTE,{gmax:true}), S('G-Max Urshifu (Rapid Strike)','超极巨化武道熊师（连击）','🥊',10227,GMAX_NOTE,{gmax:true})],
  lapras:[S('G-Max Lapras','超极巨化拉普拉斯','💧',10204,GMAX_NOTE,{gmax:true})],
  meltan:[S('G-Max Melmetal','超极巨化美录梅塔','⚙️',10208,GMAX_NOTE,{gmax:true})],
  milcery:[S('G-Max Alcremie','超极巨化霜奶仙','🎀',10223,GMAX_NOTE,{gmax:true})],
  rolycoly:[S('G-Max Coalossal','超极巨化巨炭山','🪨',10215,GMAX_NOTE,{gmax:true})],
  rookidee:[S('G-Max Corviknight','超极巨化钢铠鸦','🕊️',10212,GMAX_NOTE,{gmax:true})],
  silicobra:[S('G-Max Sandaconda','超极巨化沙螺蟒','🕳️',10218,GMAX_NOTE,{gmax:true})],
  sizzlipede:[S('G-Max Centiskorch','超极巨化焚焰蚣','🔥',10220,GMAX_NOTE,{gmax:true})],
  toxel:[S('G-Max Toxtricity (Amped)','超极巨化颤弦蝾螈（高调）','⚡',10219,GMAX_NOTE,{gmax:true}), S('G-Max Toxtricity (Low Key)','超极巨化颤弦蝾螈（低调）','⚡',10228,GMAX_NOTE,{gmax:true})],
  trubbish:[S('G-Max Garbodor','超极巨化灰尘山','☠️',10207,GMAX_NOTE,{gmax:true})],
};
Object.keys(GMAX).forEach(id=>{
  const pk=POKEMON.find(p=>p.id===id);
  if(!pk) return;
  GMAX[id].forEach(f=>pk.stages.push(f));
});
function isGmaxForm(f){ return !!(f && f.gmax); }

/* =========================================================
   ALOLA 阿罗拉地区形态 · 官方确认（v107）
   - 第七世代《太阳/月亮》共 18 种地区形态；同一物种在阿罗拉
     因气候 / 饮食 / 环境演化出的样子，属性与外形都不同
   - 按 MEGA / G-MAX 同样的规则：在链尾按顺序追加新阶段，孩子
     攒满能量就能一路进化体验（如 拉达 → 阿罗拉拉达）
   - 形态带 alola:true 标记，evo 写官方地区进化条件，imgId 指向
     官方立绘（PokeAPI pokemon 端点 id → img/pokemon/<id>.webp）
   资料：Bulbapedia Alolan form / pokemon-france Alolan Forms（18 种）
   ========================================================= */
const ALOLA = {
  rattata:[
    S('Alolan Rattata','阿罗拉小拉达','🐭',10091,'阿罗拉地区 · 夜晚活动',{alola:true}),
    S('Alolan Raticate','阿罗拉拉达','🐀',10092,'阿罗拉地区 · 夜晚升级',{alola:true})],
  pikachu:[
    S('Alolan Raichu','阿罗拉雷丘','🛹',10100,'阿罗拉地区 · 雷之石',{alola:true})],
  sandshrew:[
    S('Alolan Sandshrew','阿罗拉穿山鼠','❄️',10101,'阿罗拉地区 · 冰之石',{alola:true}),
    S('Alolan Sandslash','阿罗拉穿山王','🛡️',10102,'阿罗拉地区 · 冰之石',{alola:true})],
  vulpix:[
    S('Alolan Vulpix','阿罗拉六尾','❄️',10103,'阿罗拉地区 · 冰之石',{alola:true}),
    S('Alolan Ninetales','阿罗拉九尾','🦊',10104,'阿罗拉地区 · 冰之石',{alola:true})],
  diglett:[
    S('Alolan Diglett','阿罗拉地鼠','🕳️',10105,'阿罗拉地区 · 等级 26',{alola:true}),
    S('Alolan Dugtrio','阿罗拉三地鼠','🕳️',10106,'阿罗拉地区 · 等级 26',{alola:true})],
  meowth:[
    S('Alolan Meowth','阿罗拉喵喵','🐱',10107,'阿罗拉地区 · 高亲密度',{alola:true}),
    S('Alolan Persian','阿罗拉猫老大','💰',10108,'阿罗拉地区 · 高亲密度',{alola:true})],
  geodude:[
    S('Alolan Geodude','阿罗拉小拳石','🪨',10109,'阿罗拉地区 · 等级 25',{alola:true}),
    S('Alolan Graveler','阿罗拉隆隆石','⛰️',10110,'阿罗拉地区 · 通信交换',{alola:true}),
    S('Alolan Golem','阿罗拉隆隆岩','🗿',10111,'阿罗拉地区 · 通信交换',{alola:true})],
  grimer:[
    S('Alolan Grimer','阿罗拉臭泥','🟢',10112,'阿罗拉地区 · 等级 38',{alola:true}),
    S('Alolan Muk','阿罗拉臭臭泥','🟣',10113,'阿罗拉地区 · 等级 38',{alola:true})],
  exeggcute:[
    S('Alolan Exeggutor','阿罗拉椰蛋树','🌴',10114,'阿罗拉地区 · 叶之石',{alola:true})],
  cubone:[
    S('Alolan Marowak','阿罗拉嘎啦嘎啦','🔥',10115,'阿罗拉地区 · 夜晚升级',{alola:true})]
};
Object.keys(ALOLA).forEach(id=>{
  const pk=POKEMON.find(p=>p.id===id);
  if(!pk) return;
  ALOLA[id].forEach(f=>pk.stages.push(f));
});
function isAlolaForm(f){ return !!(f && f.alola); }


/* 取某一阶的形态（考虑分支） */
function formOf(pk, stage, branch){
  const s = pk.stages[Math.max(0, Math.min(stage, pk.stages.length-1))];
  if(!Array.isArray(s)) return s;
  return s[Math.max(0, Math.min(branch||0, s.length-1))];
}
/* 伊布：按顺序解锁、变过的形态不再出现，和普通「多选一分支」是两套逻辑 */
function isSequentialChain(pk){ return !!(pk && pk.sequential); }
/* 这一阶是否有多个可选进化形态 */
function isBranchStage(pk, stage){ return Array.isArray(pk.stages[stage]); }
function branchOptions(pk, stage){ return isBranchStage(pk,stage) ? pk.stages[stage] : []; }
/* 这条进化链里哪些阶是「多选一」的分支阶 */
function branchStages(pk){ return pk.stages.map((s,i)=>Array.isArray(s)?i:-1).filter(i=>i>=0); }
/* 整条链里最多的分支形态数（伊布 8、臭臭花 2…），用于头像角标 */
function chainBranchCount(pk){
  if(isSequentialChain(pk)) return Math.max(0, pk.stages.length-1);
  return branchStages(pk).reduce((m,i)=>Math.max(m, branchOptions(pk,i).length), 0);
}
