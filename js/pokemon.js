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
