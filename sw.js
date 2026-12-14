/* PokeLearn service worker — offline-capable PWA
 * 缓存策略（v130）：
 * v130（2026-12-14）：生词测试改成「独立页面 + 屏幕键盘」——
 *   ① 不再赌 iPad 系统软键盘（手势栈内同步 focus 那条链实测有光标、键盘不弹）。
 *      测试是独立页面 #screen-rare-quiz，进来就铺开 app 自绘键盘，输入框 inputmode="none"；
 *      键盘展开时卡片收紧、隐藏重复按钮，并把输入框滚到键盘上方。
 *   ② 中文题在字母行之上加一排声调键 ā á ǎ à（1–4 声）：先敲声母韵母，再点声调，
 *      声调按《汉语拼音方案》标到韵母上（mao + ǎ → mǎo），另加 ü 键（lǜ / nǚ）。
 *   ③ 题面不再提示声母/韵母/第几声（那等于半个答案），只留「听一听」。
 *   ④ sw 预缓存沿用 v129 清单，仅资源版本参数升到 ?v=130。
 * v129（2026-12-14）：三件事——
 *   ① 生词测试不再逼孩子用触控笔：输入框常驻 DOM，在「测试」按钮的手势栈里同步 focus
 *      （iOS 只认同一手势内的 focus 才弹系统键盘），并配 ⌨️ 键盘兜底 + visualViewport 让卡片
 *      避开键盘；答对/关闭时收起键盘。
 *   ② 绘本去重：删掉 7 本与同组正文 0.76–0.98 相同的「同书两封面」（含《火箭队又来了》
 *      《Team Rocket Strikes Again》各两本），并把每周 cron 用同一句型生成的 20 本改成各自
 *      的故事（标题与正文对齐）；book_check.js 新增查重项，≥0.75 或同名直接禁止发布。
 *   ③ 绘本自动播报换成预生成的微软神经语音（zh-CN-XiaoxiaoNeural / en-US-JennyNeural），
 *      逐页 audio/books/<id>/pNN.m4a，播放走 <audio> 不再走 speechSynthesis ——
 *      机器音和「一句一卡」都消失；novel 书缺音频仍回退 TTS。
 *   ④ sw 预缓存补 js/book-audio.js；audio/books/* 单独走缓存优先（翻回上一页秒出、断网可读）。
 * v128（2026-12-14）：绘本阅读体验修复——
 *   ① 拼音不再用 <ruby>：Safari 对 display:inline-block 的 ruby 会把 rt 排成行内甚至不显示，
 *      改成每个字一个 inline-flex 竖排盒子（上拼音下汉字），各引擎一致。
 *   ② 正文/插画超出屏幕被裁掉：插画限高并按「贴底」裁切（只裁天空、角色完整），
 *      正文可滚动，竖屏再收一档，正文与底部按钮都在屏内。
 *   ③ 圈词没反馈：新增彩色笔迹层（#FF5A3C，收笔转金色），笔尖划过就能看见；
 *      指针捕获保证笔滑出正文区也能正常收笔。
 *   ④ 「圈了却说没圈完整」：判定改为量汉字字形盒（不含拼音），
 *      四角允许 14px 容差，闭合度按「画满整圈的比例」算（≥84% 即算一圈）。
 *   ⑤ sw 预缓存补 js/book-pinyin.js。
 * v127（2026-12-14）：合并两条线——远端 v124–v126（宝可梦故事书 + 生词学习 + 家长录音库
 *   分区）与本地 v119–v120（手写识别换模板匹配、多笔字不出字的修复）。两边改的是不同
 *   模块，手写相关 js（glyph-recognizer / scribble-text / pencil-ink）远端未动，完整保留。
 * v120（2026-12-14）：修「写 8 完全不出字」——8 是两笔写的，第一笔落下时建的空文字块
 *   还在等系统插入，第二笔落下时被 pruneEmpty() 当垃圾清掉，系统待插入的目标节点消失，
 *   整笔识别结果直接丢。现在：① 光标所在的/刚建 8 秒内的空块一律不清；② 上一笔还没出字
 *   时落笔视为「同一个字的后半笔」，不换块也不重设光标；③ 上下两圈被系统分两次各给成 0
 *   时当场合成 8（并排的 00 绝不动）。单笔字（2/3/5/7）不受影响。
 * v119（2026-12-13）：识别引擎换成模板匹配——v118 的数字规则里没有任何一条路径能产出 2，
 *   写 2 只会被硬塞成 3。现在每字符多套手写变体（含带底圈的 2、窄体 3、带横 7），笔迹按
 *   弧长重采样 48 点 + 等比归一，再做倾斜(±12°)/切变(±0.22)/宽窄(±16%) 搜索取最优；
 *   闭合笔画（0/o）相位归一，任何起点、顺逆方向都认得出；叠加底横/收笔位置/收笔方向/
 *   顶底带弯曲度等结构特征。判定保持「没把握就不动」：系统结果参与比较，数字改数字要有
 *   压倒性证据（系统认对 1000 次，误改 0 次）。
 * v118（2026-12-13）：识别准确度 + 定位 + 斜杠角度——
 *   新增 js/glyph-recognizer.js（RDP 分段 → 横/竖/斜结构 → 数字/符号）；答题纸被动
 *   采集笔迹，随手写给错（3→z、7→>、0→O、5→s）时在 input 里就地改正，只在数学题改
 *   数字；单根斜线按倾斜角判定（≥68°→|，22°~68°→/ 或 \，≤22°→−）；定位改为
 *   「首字真实字形盒中心对齐笔尖」，横纵双向居中，消掉系统性偏移；无笔迹时按上下文兜底。
 * v117（2026-12-13）：转文字定位重做——坐标一律换算成「纸面局部坐标」，删掉
 *   scrollIntoView / 会自动滚动的 focus，并加滚动锁（书写期间页面绝不跟笔尖滚），
 *   输入后用真实盒子反算把文字块钉回笔尖；字号再放大一倍（96px）；撤销/前进按钮
 *   放大到 74×60；清空按钮同时清文字与画布笔迹；v115 旧格式存档不再渲染并清除。
 * v116（2026-12-13）：转文字改为【任意位置文字块】——笔尖处新建绝对定位文字块，
 *   随手写转出的文字/符号长在书写原位（写在 7 下面就在 7 下面），不再按行/列对齐；
 *   字号加大 5 号（48px）；符号栏新增 ↶ 后退 / ↷ 前进（快照栈撤销重做）。
 * v115（2026-12-13）：手写转文字——转出内容固定落右侧空白列（不再压题目）；
 *   新增形状识别（‖ // × + − = ○）与符号面板，系统认错的形状改为本地几何判定；
 *   转文字开关默认打开；pencil-ink 暴露笔迹接口 strokeCount/strokesSince/dropSince。
 * v114（2026-12-13）：手写转文字改为【全屏就地转换】——去掉独立小输入框，
 *   整个答题视口做成一张看不见的可编辑纸（contenteditable + 预铺空行），
 *   笔落在第几行、哪个 x，就把插入符放过去（行内 padding-left），iPadOS 随手写
 *   就地转成系统字体文字；触摸/鼠标点击透传底层按钮，单指滑动透传滚动。
 * * v113（2026-12-13）：手写转文字——新增「🅰 转文字」输入框，借 iPadOS 随手写把
 *   笔迹实时转成系统字体文字（字号 = 基准 20px + 2 号 = 28px）；pencil-ink 对框内
 *   笔事件放行、打开时解除整屏 touch-action:none；文字按题目指纹持久化。
 * v112（2026-12-13）：凑十/破十困难模式——困难档去掉 fill 方框拆分与图解，
 *   直接出口算式选择题（数字仍 20 以内）；m-cpa-add/sub 加入困难白名单。
 * v111（2026-12-13）：根治跨区断笔——答题页手写时给 html/body 整屏
 *   touch-action:none(.ink-active)，黄色背景(section 外)落笔不再触发
 *   pointercancel；用 MutationObserver 随答题页显隐精确开关作用域。
 * v110（2026-12-13）：手写整屏重写——canvas fixed 铺满视口、监听挂 window 捕获，
 *   笔落黄色背景(section 外)也能写；手掌期间明确 preventDefault 阻止滚动/点按。
 * v109（2026-12-13）：答题区 section 撑满视口，黄色背景空白纳入手写 canvas，整屏可写。
 * v108（2026-12-13）：手写防误触——笔书写期间/抬笔宽限期内忽略手掌 touch，
 *   只有当前笔自身抬起才结束笔迹，解决手掌贴屏时写不出字的问题。
 * v107（2026-12-12）：新增 18 种阿罗拉地区形态 + ALOLA 角标；补齐臭泥/蛋蛋/卡拉卡拉链。
 * v106（2026-12-12）：静态资源引用统一加 ?v=130 破除 iPad 主屏 PWA 旧缓存锁死；
 *   新增 ?fresh=1 自救参数：清全部缓存+注销旧 SW 后重载，家长端可一键强制刷新。
 * v105（2026-12-11）：
 *   喷火龙/雷丘的 MEGA X·Y 从「二选一分支」改成伊布式顺序进化：
 *   喷火龙 → Mega X → 继续攒能量 → Mega Y → G-Max，两阶线性推进、答错不退化；
 *   存档 schema 7→8 做旧档迁移（旧 branch 选择/旧 G-Max 阶映射到新阶）；
 *   家族图鉴对这两条链改用能量石路线样式。
 * v104（2026-12-11）：
 *   宝可梦进化模块新增 GIGANTAMAX 超极巨化阶段：13 条官方进化链末端（MEGA 之后）
 *   追加 G-Max 形态（妙蛙花/喷火龙/水箭龟/巴大蝶/皮卡丘/喵喵/怪力/耿鬼/伊布/
 *   卡比兽/轰擂金刚猩/闪焰王牌/千面避役），伊布顺序链摊平为线性第 10 阶；
 *   新增 13 张官方 G-Max 立绘（256×256 webp）与紫红 G-MAX 角标样式。
 * v103（2026-12-11）：
 *   宝可梦进化模块新增 MEGA 超级进化阶段：25 条官方进化链末端追加 MEGA 形态，
 *   喷火龙/雷丘 X·Y 做多选一分支，拉鲁拉丝顺序链摊平超级沙奈朵/超级艾路雷朵；
 *   新增 28 张官方 MEGA 立绘（PokeAPI id 命名，256×256 webp）与 MEGA 角标样式。
 * v102（2026-12-10）：
 *   困难变体范围收敛：结构固定专项课（凑十/破十/找不同/找规律/空间/成组计数/
 *   倍数/连线/fact family）维持自动档不变；只有普通计算类 + 词汇类吃 hard 档。
 *   修 englishExpand 词池硬编码 wordPool(5)→wordPool(level)，进阶词真正生效。
 * v101（2026-12-10）：
 *   简单/困难两档题库：课程入口默认 easy（1 档基础库），答完在结果页点
 *   「Try Hard Mode」切 hard（4 档挑战库：数字≤50/进阶词），可退回 easy。
 *   引擎 freshQuestions 支持 opts.forceLevel 覆盖自动升级档，不传则行为不变。
 * v100（2026-12-09）：
 * v96（2026-12-09）：
 *   触控笔手写：答题页任意空白处可用 Apple Pencil 写画（笔写禁滚、手指照常滚/
 *   点按钮），笔迹按「科目|课程|题干」指纹存 localStorage，翻页与重进保留。
 *   新增 pencil-ink.js + 工具栏样式；canvas 用 pointer-events:none 不挡题目按钮。
 * v95（2026-12-09）：
 *   iPad 主屏书签免登录：登录快照写 localStorage + cookie + IndexedDB 三处，
 *   取最新一份补回 SDK；SDK 误报 SIGNED_OUT 不再清快照；刷新失败回退快照，
 *   只有显式退出才清。回到前台自动补同步，划到后台/pagehide 立即抢传最新进度。
 * v94（2026-12-09）：
 *   数学题库重构：删 Number Bonds to 10 / Subtraction within 10 / Mixed Practice，
 *   新增 Fact Family 事实族题库（家族1-9、四式同屏、初级蓝框图解+高级纯数字速算、
 *   含0组与相等组）；课程按易→难重排（专注力→数数→10以内加减→凑十破十→倍数
 *   →排序/空间/时间/逻辑/金钱混合→行列/成组计数→应用题→综合复习）；
 *   数数图改为每行5个(>10每行10个)；成组计数新增「2s最后一组只1个」陷阱。
 *   旧独立模块真正并入阶段课：Compare/Match→Look Carefully；Ordinal/Space/
 *   Time/Logic/Money/Pattern→Think & Solve；Word Problems Plus→Word Problems。
 *   数学课由 21 门精简为 13 门，课程列表不再出现重复模块。
 * v93（2026-12-07）：
 *   三科题库整体扩容：统一题库上限 150→600，CPA/倍数/英文分类课参数空间加宽；
 *   引擎扩容档位 3→24，工厂补题改为确定性轮换与 12 种全新问法，
 *   40 轮 × 每课 10 题的压测成为长期护栏。
 * v92（2026-12-07）：
 *   分组数数步长扩展到 2~10；行列题去重改为「忽略图案的结构指纹」，
 *   新增逆向、加一行、减一列、行列比较、双阵列等 8 种问法。
 * v91（2026-12-06）：
 *   数学新增「按 2/5/10 分组数数」与「行与列」两类题；空间课混入行列题，
 *   综合训练覆盖 20 类题型；新题型配套图形与样式。
 * v90（2026-12-04）：
 *   题库不够时不再重做旧题：新增 question-forge.js，三科所有课程按新参数、
 *   新问法持续生成新题；家长录音也只复用同一段真人音频造新问法。
 * v89（2026-12-04）：
 *   修复跨课串题：题库耗尽时引擎返回空题集导致 renderQuestion 崩溃，
 *   屏幕上残留上一课最后一题。现在进入答题页先清场、空题有兜底文案；
 *   中文题库刷完现场造新题，家长录音池耗尽只重做本课录音并标为复习。
 * v88（2026-11-30）：
 *   题库不足时自动造新题：noPool 专项课题库去重后不够时，逐级 spread
 *   扩大参数空间生成从未出现过的新题（凑十 22→36、倍数 16→28、
 *   找规律 16→程序化近 500），全部合法题出过才回退重做。
 * v87（2026-11-30）：
 *   修复「CPA · Add with Make-10」空白页：noPool 专项课题库耗尽（qSeen
 *   记满 22 道）后允许重做旧题，不再出 0 题；同时 beginSession 的错题
 *   复习只复习同一节课的错题，不再把上一课的题串进凑十法。
 * v86（2026-11-30）：
 *   Subtraction within 10 照 Eric 手写样例重做：以被减数为蓝框锚点（最右），
 *   往回数几步画几个可填方框（count 1 紧邻锚点、整行反向排列），答后揭示
 *   「所以=」+ 所有差相同的减法式子（本题高亮）。同时删除 20 以内的三门
 *   重复/超纲课：Addition within 20 (Make 10) / Number Bonds to 20 /
 *   Subtraction within 20，综合训练题型 21→18。
 * v85（2026-11-30）：
 *   Number Bonds to 10 照 Eric 定稿样例重做：题目区去掉全部宝可梦图形；
 *   大数放蓝色 START 方框，往后数几步画几个可点方框（虚线框围住、上方大括号
 *   标 count on N），点框弹数字条填入（过程辅助不判分）；答后才揭示所以=、
 *   交换律对照图、该数全部拆法（本题那对高亮）。删除重复的 m-add10 课程。
 * v84（2026-11-30）：
 *   重做 Number Bonds to 10（照 Eric 手写步骤）：题目区只给「判断大数 → 以大数为
 *   锚点接着数（数1/数2…）」，答案格留 ? 不泄露；答对后才揭示 ③所以= ④同理交换式
 *   ⑤该数的全部拆法。删除 v83 临时新增的 m-bonds/m-counton 两门课。
 * v83（2026-11-30）：
 *   新增：10 以内「分与合 · Flip」（m-bonds，点🔄交换左右看 3+4=4+3）
 *         与「接着数 · Big Number First」（m-counton，先记住大数再 count on），
 *         均用宝可梦图形；加入综合题组。
 * v82（2026-11-26）：
 *   重做：凑十 / 破十严格照手绘作业本——SVG 连线 + 方位方框；
 *         下方常驻 0–10 数字条（0–9 一行，10/清空一行），点框选数字填入；
 *         答案框可连点两次输入两位数（1 → 7 = 17）。
 * v81（2026-11-26）：
 *   新增：凑十 / 破十填空题；破十法按手绘图改为拆被减数
 *         （13 = 3 + 10 → 10−5=5 → 3+5=8）。
 * v80（2026-11-25）：
 *   修复：① 错题复习回归测试适配 v76/v77 的 showFeedback(good, explain) 两参数
 *         + 翻页导航（gotoQuestion），不再按旧的 6 参数签名断言；
 *         ② 综合训练 genCombo 加内容指纹去重，杜绝一套里抽到两道本质相同的题。
 * v79（2026-11-25）：
 *   新增 Money（花钱/找零/总价/还差）与 Time（醒来/经过/前后推算）两类应用题，
 *   加入综合题组。
 * v78（2026-11-25）：
 *   序数/专注力位置题新增「从右数」双向考察，训练方向与专注力。
 * v77（2026-11-25）：
 *   减法破十法解题图（拆减数→退回十→再减，如 16−9 拆成 6+3），与加法凑十同源。
 * v76（2026-11-25）：
 *   凑十法答后图文解题图（拆小数→凑十→合并）；
 *   所有题目答完不再自动跳题，改由孩子点「上一题/下一题」自己控制节奏。
 * - HTML / JS / CSS / manifest：网络优先，断网回退缓存 → 改版后孩子设备立刻拿到新版本
 * - 图片（精灵图、图标）：缓存优先 → 秒开且省流量
 * - 中文音频：安装时预缓存（173 段 / 3.7MB，Tingting 高清语音，含四声示范音），第一次打开就能离线听
 * 改了静态文件后请把 CACHE 里的版本号 +1，强制刷新图片缓存。
 * v74（2026-11-24）：
 *   数学逻辑/空间/连线大扩展（传递推理·排除·找规律 / 相邻·之间·镜像 / 图形计数·数字分解），
 *   新增 Pattern·Compare·Ordinal 三门课；
 *   英语新增 Word Groups·Opposites·Where Is It·Rhyming Words·First&Last + English Mixed Review 综合题组。
 *   新增 js/english-v2.js 并预缓存。
 * v73（2026-11-23）：
 *   数学新增「综合训练 Mixed Review · All Skills」：一套里打乱抽取数学模块全部
 *   17 类题型（数数 / 数墙 / 加减 / 应用题 / CPA / 倍数 / 逻辑 / 空间 / 专注力 / 连线），
 *   复用原课程 make() 出题、noPool 保留 circle/match 交互（tools/combo_check.js 校验）。
 *   同时把每周定时任务遗留的 sw v72 / cloud-config v71 版本号对齐到 v73。
 * v72（2026-11-23）：每周自动补 5 篇短文 + 5 本绘本。
 * v71（2026-11-23）：CPA 数学 8 门课（圈选/连线触屏交互）+ 专注力题宝可梦互不重复。
 * v69（2026-11-18）：
 *   ① 造句语料重写：旧版把 268 词整池当宾语，造出 "I read a hat." "I read a red."
 *      这类病句；改为「动词→可搭配名词」白名单 + 冠词/三单/过去时全部按语法生成，
 *      六个句型 tier 1–5，覆盖到小学三、四年级（tools/writing_check.js 逐句校验）。
 *   ② 英文难度：语法模板新增过去时/比较级/进行时/将来时/疑问词/所有格等 G3-4 句型；
 *      拼写与 Sight Words 按 level 分级（高阶启用 SPELL_ADV / SIGHT_ADV）。
 *   ③ 中文难度：新增 c-word 词语专项（反义词/近义词/量词/同音字/成语，224 道）。
 *   ④ 绘本：新增 P3–P6 四个年级共 24 本（always:true 上线即可读），总数 40→64 本。
 * v68（2026-11-18）：
 *   Sight Words 中文补全：题库扩容用的 question-bank.js WORDS（268 词 + 派生共 536）
 *   之前只覆盖旧 100 词，导致大部分选项只有英文。EN_ZH 补全全部词 + sightZh 词根
 *   回溯（books/walking/unhappy）。修正 sight_zh_check.js 用对真实词表自测。
 * v67（2026-11-18）：
 *   错题本「Practice again」改为连续复习：点一道后把全部错题排成队列（点击那道打头），
 *   答完直接进下一道（答错显示「下一道」按钮、答对自动），不用退出重进错题本。
 * v66（2026-11-18）：
 *   四声辨调音频 tone_<base>_<t> 单独升 a=9（其余中文仍 a=8）。旧音频由 edge-tts
 *   裸读单字、句尾掉 50-70Hz：一声「屋」听成降调、三声「晚」偏平像一声。已用
 *   tools/zh_tone_fix.py 以 Praat PSOLA 按目标调型重塑全部 32 段（报告 zh_tone_report.json），
 *   Praat 复核 32/32 达标。独立版本号使 iPad 只重新缓存这 32 段。
 * v65（2026-11-18）：
 *   Sight Words 选项显示「英文 + 中文」（cat 猫），仅显示层，判题/语音仍用英文原词。
 * v53（2026-11-17）：
 *   1) 第③部分字母卡改为读【字母名】（A=ei、B=bi…），不再是音素；26 段 letter_A..Z 由
 *      全 App 同一把 Jenny 女声合成（tools/letters_build.py），音视频版本 a=9。
 *   2) 中文拼读第4步改为「声母拉长 + 带调韵母」的拼读过渡音 py_<syl>（tools/zh_pinyin_blend.py），
 *      让孩子听到 h~~~~áng 的拼读过程；63 段已加入预缓存，中文音频 a=5。
 *   3) háng 题的示范字「行」是多音字被 TTS 读成 xíng → 改用读音明确的「航」并已重录。
 * v52（2026-11-17）：
 *   音标 audio/ipa 换 a=8：按用户指定参考 B 站「48个英语音标标准美音发音」BV1sb411L78w，
 *   43 个音素改用视频里的标准美音外教真人录音（每音标读两遍取第 1 遍），同一发音人、
 *   音色一致。此前 Commons 音节虽是真人但拼读口音/音节感仍不被认可。/ɚ/ /ɔr/ 视频无，
 *   保留 Commons。只去静音+响度归一，不改音高/不变速/不拼接。②③连带修好。
 * v50（2026-11-17）：
 *   1) 数学/语法答题讲解改为「读完再切下一题」，不再用固定 3 秒定时器 ——
 *      长句会和下一题自动读题叠在一起；切题/退出课程时统一取消上一段语音。
 *   2) 伊布改为独立的能量石顺序进化链（9 阶），每满 100 能量按 水→雷→火→日→月→叶→冰→仙
 *      顺序变身、变过的不重复；家族图鉴单独展示整条路线，首页形象同步更新。
 *   3) 音标 audio/ipa 换 a=6：θ ð ʃ ʒ tʃ dʒ w j 原先截到了「辅音+a」里的元音，
 *      现在改取录音开头 140–180ms 的纯辅音段（实测 ʃ/tʃ 高频能量 0.87/0.89）。
 * v49（2026-11-16 音标改用公开真人录音，停止自合成）：
 *   前几版用 TTS 自制音素（放慢 / 拉伸 / 拼接 / 加「uh」尾音），实机仍听不清：
 *   短元音含糊、长元音拖成平音、辅音干脆读错。这一版彻底不再合成，改为抓取
 *   公开免费的真人孤立音素录音直接配对（audio/ipa 换 a=5）：
 *   - 元音 / 单音节：Wikimedia Commons 的孤立 IPA 音素录音；
 *   - /ɝ/ /eɪ/ /oʊ/ /ɔɪ/ 与塞音：University of Iowa「Sounds of Speech」美音孤立音素；
 *   - /θ ð ʃ ʒ tʃ dʒ w j/：从 Commons「辅音 + 元音」录音里截元音前的辅音段。
 *   只做去静音 / 取有效段 / 响度归一 / 转 AAC，不改音高、不变速、不拼接、不循环。
 *   同时把音标卡与字母卡的 data-say 全部清空：录音失败时保持安静，
 *   不再退回设备 TTS 去念 "zhh" / "ng" 这类拼法（设备念出来就是乱码音）。
 * v48（2026-11-16 音标「听不清 / 太急促」+ 自动保存跳首页）：
 *   1) 音素片段整体放慢加长（audio/ipa 换 a=4）：合成语速 -8% → -18%、元音 -25%，
 *      塞音从 0.14–0.22s 拉到 0.34–0.40s，擦音 / 鼻音 0.44–0.55s，元音 0.45–0.60s，
 *      每段前后再留 70ms / 100ms 静音 —— 上一版片尾贴边，听着「刚一响就没了」；
 *      响度 -20 → -18dBFS。
 *   2) 字母卡（A a / B b …）以前点下去读的是 apple / bag 这类例词，
 *      现在读该字母的音素（A a → /æ/ /eɪ/），与上面的音标格一致；
 *      音素格录音失败时的兜底也改成读「念法」而不是例词。
 *   3) 去掉 controllerchange 自动 location.reload()：
 *      以前切回前台碰上发版，孩子答到一半会被刷回首页。
 *      现在只更新缓存，下次打开即最新（HTML/JS 本来就走网络优先）。
 * v47（2026-11-16 音标发音可听性重做，audio/ipa 换 a=3）：
 *   上一版辅音是「词首到元音起音后 35ms」切出来的，实测 /b/ 55ms、/d/ 65ms、
 *   /m/ 55ms、/f/ 105ms 且前面还有 66ms 静音 —— 在 iPad 上就是「读不出来 / 卡住」。
 *   这次按音的物理性质分三类重做：持续音（擦音 / 鼻音 / 近音）让 TTS 直接拉长，
 *   塞音 / 塞擦音 / 半元音用「辅音 + 极短元音」（buh / duh / guh …），
 *   元音从真实单词切、必要时 WSOLA 拉伸（不循环拼接，避免接缝抖动）；
 *   全部按 RMS 归一到 -20dBFS，首尾静音清干净，最短 0.13s。
 * v46（2026-11-16 英文全美音）：
 *   1) 音标库换成美式 GA：45 个音素（21 元音 + 24 辅音），/ɒ/→/ɑ/、/əʊ/→/oʊ/、
 *      /ɜː/→/ɝ/、/ɑː/→/ɑr/、/ɪə/→/ɪr/、/eə/→/ɛr/、/ʊə/→/ʊr/，新增 /ɚ/；
 *      录音从英式女声换成与全 App 同一把 en-US-JennyNeural；
 *   2) 英文用词统一美式：mom / color / favorite / apartment / vacation；
 *      改动的句子重新录音（615 段词库重建成新清单）。
 * v45（2026-11-16 音标发音 + 语速修复）：
 *   1) 英语音素单独录了发音（audio/ipa/*.m4a），
 *      点音标卡读的是音素本身，不再读例词；
 *   2) 英文词库 615 段全部裁掉首尾静音（最长一段 1.5s→0.43s），
 *      数学算式拼接朗读从 8.7 秒回到 3 秒，恢复正常语速。
 * v44（2026-11-16 拼音表按人教版 24 韵母修正 + 声母/韵母去句尾降调）
 * v41（2026-11-16 阅读题库重写）：周更模板短文（w46/w47）全部重写为不同主题与题型。
 * v43（2026-11-16 汇总页）：新增 js/ref-pages.js（拼音全景 / 音标全景 / 10 以内口诀），
 *   中文新增 29 段 fin2_* 韵母呼读音，英文本地词库补 81 个音标例词。
 * v40（2026-11-16 语音统一）：所有音频 URL 带 ?a=2 版本参数，旧缓存（Flo 时代发闷的
 *   录音 + 63 只宝可梦的多音色鼓励语）不会再被复用；鼓励语改为统一女声 TTS。
 */
const CACHE = 'pokelearn-v130';
const SHELL = [
  './',
  './index.html',
  './css/styles.css?v=130',
  './js/pokemon.js?v=130',
  './js/zh-phonics.js?v=130',
  './js/phonics-sounds.js?v=130',
  './js/ref-pages.js?v=130',
  './js/fact-family.js?v=130',
  './js/math-v2.js?v=130',
  './js/data.js?v=130',
  './js/english-v2.js?v=130',
  './js/audio-denoise.js?v=130',
  './js/parent-blend.js?v=130',
  './js/blend-cloud.js?v=130',
  './js/question-bank.js?v=130',
  './js/question-forge.js?v=130',
  './js/question-engine.js?v=130',
  './js/read-passages.js?v=130',
  './js/books.js?v=130',
  './js/book-pinyin.js?v=130',
  './js/book-audio.js?v=130',
  './js/moves.js?v=130',
  './js/pencil-ink.js?v=130',
  './js/glyph-recognizer.js?v=130',
  './js/scribble-text.js?v=130',
  './js/storage.js?v=130',
  './js/audio-map.js?v=130',
  './js/zh-audio-list.js?v=130',
  './js/ipa-audio-list.js?v=130',
  './js/app.js?v=130',
  './js/cloud-config.js?v=130',
  './js/cloud-sync.js?v=130',
  './audio/sfx/rocket_line.m4a',
  './manifest.webmanifest'
];
try { importScripts('./js/zh-audio-list.js?v=130'); } catch (e) {}
try { importScripts('./js/ipa-audio-list.js?v=130'); } catch (e) {}
const ZH_AUDIO_FILES = self.ZH_AUDIO_LIST || [];
const IPA_AUDIO_FILES = self.IPA_AUDIO_LIST || [];
const IMG_EXT = /\.(png|jpe?g|svg|webp|gif)$/i;

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(async c => {
      try { await c.addAll(SHELL); } catch (err) {}
      // 逐条写入，单条失败不影响其余音频
      await Promise.all(ZH_AUDIO_FILES.map(p => c.add('./' + p).catch(() => {})));
      await Promise.all(IPA_AUDIO_FILES.map(p => c.add('./' + p).catch(() => {})));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // 精灵图已本地化，跨域请求基本不再出现

  // 图片：缓存优先（内容不变，改版靠版本号清理）
  if (IMG_EXT.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(r =>
        r || fetch(req).then(res => {
          if(res && res.status===200){
            const cp = res.clone();
            caches.open(CACHE).then(c => c.put(req, cp)).catch(()=>{});
          }
          return res;
        })
      )
    );
    return;
  }

  // 绘本逐页朗读音频：缓存优先（同一页内容永不变，翻回上一页要秒出、断网也要能读）
  if (/^\/audio\/books\//.test(url.pathname)) {
    const hit = req => caches.match(req, { ignoreSearch: true });
    e.respondWith(
      hit(req).then(r => r || fetch(req).then(res => {
        // 音频可能返回 206 分片，只有完整 200 才写缓存，否则存进去是坏文件
        if (res && res.status === 200 && res.ok) {
          const cp = res.clone();
          caches.open(CACHE).then(c => c.put(req, cp)).catch(() => {});
        }
        return res;
      }).catch(() => hit(req).then(r => r || caches.match('./index.html'))))
    );
    return;
  }

  // 其余（HTML/JS/CSS/音频/manifest）：网络优先，断网回退缓存
  e.respondWith(
    fetch(req).then(res => {
      // 音频可能返回 206 分片，不写缓存避免损坏
      if(res && res.status===200 && res.ok){
        const cp = res.clone();
        caches.open(CACHE).then(c => c.put(req, cp)).catch(()=>{});
      }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
  );
});
