#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成生僻词库静态词典（构建期，离线随 App 发布）
  输入 tools/_dict_src/vocab.json / cedict.txt / xinhua_word.json + js/data.js(EN_ZH)
  输出 js/rare-word-dict.js
    RARE_EN_DICT : 词 -> {ipa, def, zh, ex}
    RARE_ZH_DICT : 字 -> {py, def, ex}
  选择策略：
    英文 IPA 走 CMUdict(GA)→IPA；释义用 WordNet 最短义项，削掉从句；
    中文释义用《新华字典》现代义项首条，去掉例句符号 ～ 后内容；
    造句一律取孩子读过的绘本原句，保证看得懂。
"""
import io, json, os, re, subprocess
import pronouncing
from nltk.corpus import wordnet as wn

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'tools', '_dict_src')
OUT = os.path.join(ROOT, 'js', 'rare-word-dict.js')
NODE = r'C:\Users\10426\.workbuddy\binaries\node\versions\22.22.2-3\node.exe'

with io.open(os.path.join(SRC, 'vocab.json'), encoding='utf-8') as f:
    V = json.load(f)

# ---------- 现有中文释义表（项目自带，覆盖 sight words） ----------
en_zh_raw = subprocess.check_output(
    [NODE, '-e', "const fs=require('fs'),vm=require('vm');"
     "const c={};c.globalThis=c;vm.createContext(c);"
     "vm.runInContext(fs.readFileSync('js/zh-phonics.js','utf8')+'\\n'+"
     "fs.readFileSync('js/data.js','utf8')+';globalThis.X=EN_ZH;',c);"
     "process.stdout.write(JSON.stringify(c.X));"],
    cwd=ROOT).decode('utf-8')
EN_ZH = json.loads(en_zh_raw)

# ---------- 从 CC-CEDICT 反查中文释义（补项目词表没覆盖的词） ----------
REV = {}  # token -> {中文词: 出现次数}
cedict = os.path.join(SRC, 'cedict.txt')
if os.path.exists(cedict):
    with io.open(cedict, encoding='utf-8') as f:
        for line in f:
            if line.startswith('#'):
                continue
            # 该仓库提供的是简体版：简体 重复 [拼音] /释义1/释义2/
            m = re.match(r'^(\S+)\s+\S+\s+\[[^\]]*\]\s+(/.*)$', line.rstrip('\n'))
            if not m:
                continue
            zh_s = m.group(1)
            if len(zh_s) > 4 or not re.match(r'^[\u4e00-\u9fff]+$', zh_s):
                continue
            gloss = m.group(2)
            for g in re.findall(r'/([^/]+)/', gloss):
                for token in re.findall(r"[a-zA-Z']+", g.lower()):
                    if len(token) < 2:
                        continue
                    d = REV.setdefault(token, {})
                    d[zh_s] = d.get(zh_s, 0) + 1


def pick_rev(token):
    cands = REV.get(token)
    if not cands:
        return ''
    # 双字常用词优先（月亮/汽车），其次单字，再长词；同长度看词典出现频次
    ranked = sorted(cands.items(), key=lambda kv: (
        -(2 if len(kv[0]) == 2 else 1 if len(kv[0]) == 1 else 0),
        -min(kv[1], 20), len(kv[0])))
    return ranked[0][0]

ZH_FIX = {
    'they':'他们', 'them':'他们', 'their':'他们的', 'then':'然后', 'there':'那里',
    'are':'是', 'was':'是（过去）', 'were':'是（过去）', 'has':'有', 'have':'有',
    'do':'做', 'does':'做', 'not':'不', 'very':'很', 'so':'所以', 'too':'也',
    'one':'一', 'two':'二', 'three':'三', 'from':'从', 'with':'和…一起',
    'over':'在…上方', 'under':'在…下面', 'up':'向上', 'down':'向下',
    'out':'在外面', 'here':'这里', 'all':'全部', 'some':'一些',
    'more':'更多', 'little':'小的', 'says':'说', 'said':'说（过去）',
    'new':'新的', 'old':'旧的', 'nice':'好的', 'warm':'温暖的',
    'sky':'天空', 'sun':'太阳', 'cloud':'云', 'day':'白天',
    'morning':'早上', 'evening':'傍晚', 'friend':'朋友',
    'again':'再一次', 'together':'一起', 'goes':'去', 'runs':'跑',
    'walks':'走路', 'comes':'来', 'waves':'挥手', 'stops':'停下',
    'laugh':'笑', 'suddenly':'突然', 'something':'某样东西',
    'hurry':'赶快', 'early':'早的', 'then':'然后', 'comes':'来',
    'little':'小的', 'more':'更多', 'says':'说', 'warm':'温暖的',
    'sky':'天空', 'so':'这么', 'day':'白天', 'from':'从',
    'nice':'好的', 'away':'离开', 'far':'远的', 'waves':'挥手',
    'over':'越过', 'runs':'跑', 'too':'太', 'very':'很',
    'new':'新的', 'stop':'停', 'laugh':'笑', 'birds':'鸟',
    'all':'都', 'are':'是', 'star':'星星', 'plant':'植物',
    'down':'向下', 'goes':'去', 'kite':'风筝', 'of':'…的',
    'with':'和', 'boat':'小船', 'early':'早的',
    # 以下为绘本高频词人工释义（反查词典常给出冷僻词，不适合孩子）
    'ben':'本','ella':'艾拉','nina':'妮娜','meg':'梅格','mia':'米娅','amy':'艾米',
    'sam':'山姆','tom':'汤姆','sue':'苏','lily':'莉莉','nan':'南','lee':'李',
    'wang':'王','chen':'陈','mr':'先生','may':'梅',
    'moon':'月亮','bright':'明亮的','wakes':'醒来','seaweed':'海草',
    'every':'每一个','tap':'轻拍','car':'汽车','night':'夜晚','back':'回来',
    'for':'为了','opens':'打开','this':'这个','come':'来','his':'他的',
    'man':'男人','pea':'豌豆','seed':'种子','wind':'风','her':'她的',
    'home':'家','lights':'灯光','next':'下一个','our':'我们的','way':'路',
    'an':'一个','bubble':'泡泡','cold':'冷的','find':'找到','finds':'找到',
    'gets':'得到','hands':'手','high':'高的','inside':'在里面','into':'进入',
    'long':'长的','make':'做','makes':'做','now':'现在','pan':'平底锅',
    'takes':'拿','tick':'滴答','wheel':'轮子','will':'将要','wish':'愿望',
    'boy':'男孩','builds':'搭建','but':'但是','cannot':'不能','carry':'搬运',
    'city':'城市','climbs':'爬','drum':'鼓','falls':'落下','field':'田野',
    'first':'第一','flew':'飞（过去）','fly':'飞','food':'食物','girl':'女孩',
    'gives':'给','grandpa':'爷爷','grows':'长大','heavy':'重的','him':'他',
    'hundreds':'几百','its':'它的','key':'钥匙','lantern':'灯笼','made':'做（过去）',
    'miss':'想念','model':'模型','monday':'星期一','naps':'打盹','near':'附近',
    'no':'不','only':'只有','own':'自己的','path':'小路','people':'人们',
    'photo':'照片','poor':'可怜的','pot':'锅','ran':'跑（过去）','rocks':'石头',
    'sand':'沙子','saturday':'星期六','shoot':'发射','six':'六','snowman':'雪人',
    'sprout':'嫩芽','starts':'开始','stones':'石块','swim':'游泳','swims':'游泳',
    'tall':'高的','that':'那个','time':'时间','treasure':'宝藏','turn':'转动',
    'turns':'转动','uncle':'叔叔','voice':'声音','week':'星期','what':'什么',
    'afternoon':'下午','ago':'以前','any':'任何','arrives':'到达','as':'像',
    'asks':'问','attic':'阁楼','autumn':'秋天','be':'是','becomes':'变成',
    'best':'最好的','better':'更好','black':'黑色的','blows':'吹','breaks':'打破',
    'building':'建筑物','buy':'买','called':'叫作','carried':'搬着','castle':'城堡',
    'caught':'抓住','change':'改变','child':'孩子','children':'孩子们',
    'class':'班级','clean':'干净的','cleans':'打扫','cloth':'布','coast':'海岸',
    'dark':'黑暗的','days':'日子','deep':'深的','dig':'挖','dinner':'晚餐',
    'dirty':'脏的','disappears':'消失','dragon':'龙','drink':'喝','earth':'泥土',
    'eat':'吃','eight':'八','farm':'农场','feed':'喂','feel':'感觉',
    'fills':'装满','finish':'完成','follow':'跟随','forever':'永远','friday':'星期五',
    'front':'前面','full':'满的','get':'得到','ground':'地面','group':'小组',
    'grow':'生长','half':'一半','hope':'希望','horn':'角','hugs':'拥抱',
    'idea':'主意','joy':'快乐','kicks':'踢','knows':'知道','land':'陆地',
    'last':'最后','late':'迟的','laughs':'笑','learn':'学习','lighthouse':'灯塔',
    'lived':'住过','love':'爱','machine':'机器','mail':'邮件','making':'制作',
    'mat':'垫子','means':'意思是','miles':'英里','money':'钱','moves':'移动',
    'moving':'移动中','music':'音乐','must':'必须','name':'名字','named':'名叫',
    'nap':'小睡','narrow':'窄的','news':'新闻','nobody':'没有人','nose':'鼻子',
    'oil':'油','oldest':'最老的','once':'一次','open':'打开','or':'或者',
    'outside':'在外面','past':'过去','person\'s':'人的','plants':'植物',
    'pots':'花盆','pull':'拉','put':'放','puts':'放','repairs':'修理',
    'rest':'休息','robot':'机器人','rock':'石头','rug':'地毯','saw':'看见（过去）',
    'second':'第二','seeds':'种子','separated':'分开的','seven':'七','shaking':'摇晃',
    'shape':'形状','shell':'贝壳','shines':'发光','should':'应该','silence':'安静',
    'silly':'傻乎乎的','slowly':'慢慢地','smell':'闻','smile':'微笑','snow':'雪',
    'snowing':'下雪','soft':'柔软的','soil':'泥土','son':'儿子','sound':'声音',
    'sounds':'声音','south':'南方','spring':'春天','stick':'棍子','still':'仍然',
    'storm':'暴风雨','stormy':'有暴风雨的','street':'街道','string':'绳子',
    'sugar':'糖','sunrise':'日出','sweet':'甜的','ten-year-old':'十岁的',
    'things':'东西','thinks':'想','third':'第三','thirty':'三十','today':'今天',
    'took':'拿（过去）','travel':'旅行','twenty':'二十','use':'使用','wait':'等待',
    'waiting':'等待','waits':'等待','want':'想要','wanted':'想要','wash':'洗',
    'white':'白色的','who':'谁','wife':'妻子','wishes':'愿望','women':'女人们',
    'wood':'木头','works':'工作',    'would':'会','year':'年','years':'年',
    'yourself':'你自己',
    # ---- 小智冒险绘本：宝可梦专名 + 反查错译校正（覆盖上文同名键）----
    'ash':'小智', "ash's":'小智的', 'pikachu':'皮卡丘',
    'bulbasaur':'妙蛙种子', 'charmander':'小火龙', 'squirtle':'杰尼龟',
    'rocket':'火箭队', 'team':'队伍', 'blasting':'飞走了', 'blast':'爆炸',
    'trap':'圈套', 'teamwork':'团队合作',
    'when':'什么时候', 'against':'对抗', 'onto':'到…上面',
    'your':'你的', 'toward':'朝向', 'without':'没有', 'everything':'一切',
    'until':'直到', 'we':'我们', 'you':'你', 'she':'她', 'my':'我的',
    'and':'和', 'him':'他', 'what':'什么', 'that':'那个', 'their':'他们的',
    'our':'我们的', 'into':'进入', 'for':'为了', 'of':'…的',
    'cannot':'不能', 'should':'应该', 'would':'会', "person's":'人的',
    'ten-year-old':'十岁的',
    'pok':'宝可梦', 'pika':'皮卡（皮卡丘的叫声）',
    'jessie':'武藏', 'james':'小次郎', 'meowth':'喵喵',
    'wobbuffet':'果然翁', 'giovanni':'坂木老大',
    'charmander\'s':'小火龙的', 'bulbasaur\'s':'妙蛙种子的',
    'pikachu\'s':'皮卡丘的', 'meowth\'s':'喵喵的',
    'friends\'':'朋友们的', 'today\'s':'今天的',
    'red-and-white':'红白相间的',
    'everyone':'大家', 'whoever':'无论谁', 'itself':'它自己',
    'if':'如果', 'hey':'嘿', 'shyly':'害羞地',
    'scatters':'散开', 'squints':'眯着眼', 'steadies':'稳住',
    'wobbles':'摇晃', 'crouches':'蹲下',
    'eevee':'伊布', "eevee's":'伊布的', 'anytime':'任何时候'
}


def zh_for_en(word):
    if word in ZH_FIX:
        return ZH_FIX[word]
    # 词形还原：comes/comING/waved 先查原形，覆盖绘本里大量屈折词
    forms = [word]
    if word.endswith('ies') and len(word) > 4:
        forms.append(word[:-3] + 'y')
    if word.endswith('es') and len(word) > 3:
        forms.append(word[:-2])
    if word.endswith('s') and len(word) > 3:
        forms.append(word[:-1])
    if word.endswith('ing') and len(word) > 5:
        forms.append(word[:-3])
        forms.append(word[:-3] + 'e')
    if word.endswith('ed') and len(word) > 4:
        forms.append(word[:-2])
        forms.append(word[:-1])
    for w in forms:
        if w in EN_ZH:
            return EN_ZH[w]
    for w in forms:
        r = pick_rev(w)
        if 1 <= len(r) <= 4:
            return r
    return ''

# ---------- 英文 IPA（CMU ARPAbet → GA IPA） ----------
ARP = {
    'IY':'i','IH':'ɪ','EY':'eɪ','EH':'ɛ','AE':'æ','AA':'ɑ','AO':'ɔ','UH':'ʊ','UW':'u',
    'AH':'ʌ','ER':'ɚ','AX':'ə','AXR':'ɚ','AY':'aɪ','AW':'aʊ','OY':'ɔɪ','OW':'oʊ',
    'B':'b','D':'d','F':'f','G':'ɡ','H':'h','J':'dʒ','K':'k','L':'l','M':'m','N':'n',
    'NG':'ŋ','P':'p','R':'r','S':'s','SH':'ʃ','T':'t','TH':'θ','DH':'ð','V':'v',
    'W':'w','Y':'j','Z':'z','ZH':'ʒ','CH':'tʃ','DX':'ɾ','NX':'ŋ','Q':'ʔ'
}
VOWELS = {'IY','IH','EY','EH','AE','AA','AO','UH','UW','AH','ER','AX','AXR','AY','AW','OY','OW'}


def arp_to_ipa(phones):
    toks, out, pending = phones.split(), [], ''
    # 单音节词不标重音：/kæt/ 而不是 /kˈæt/
    nvow = sum(1 for t in toks if re.match(r'^([A-Z]+)[0-2]?$', t)
               and re.match(r'^([A-Z]+)', t).group(1) in VOWELS)
    for t in toks:
        m = re.match(r'^([A-Z]+)([0-2]?)$', t)
        if not m:
            continue
        sym, num = m.group(1), m.group(2)
        if nvow <= 1:
            num = ''
        if num == '1':
            pending = 'ˈ'
        elif num == '2' and not pending:
            pending = 'ˌ'
        if sym not in ARP:
            continue
        v = ARP[sym]
        if sym in VOWELS:
            # 弱读 a/the 的 AH0 → ə；重读音节前的重音符号标在元音上
            if sym == 'AH' and num == '0':
                v = 'ə'
            if sym == 'ER' and num == '0':
                v = 'ɚ'
            if sym == 'UW' and num == '1':
                v = 'uː'
            out.append(pending + v)
            pending = ''
        else:
            out.append(v)
    return '/' + ''.join(out) + '/'


# CMU 不收的部分功能词/儿童高频词，手工给美式读法
IPA_FIX = {
    'they':'/ðeɪ/', 'them':'/ðem/', 'their':'/ðer/', 'the':'/ðə/', 'a':'/ə/',
    'is':'/ɪz/', 'are':'/ɑr/', 'was':'/wəz/', 'were':'/wər/', 'has':'/hæz/',
    'have':'/hæv/', 'do':'/du/', 'does':'/dʌz/', 'said':'/sed/', 'says':'/sez/',
    'come':'/kʌm/', 'comes':'/kʌmz/', 'one':'/wʌn/', 'once':'/wʌns/',
    'two':'/tu/', 'to':'/tə/', 'of':'/əv/', 'for':'/fər/', 'from':'/frəm/',
    'with':'/wɪð/', 'over':'/ˈoʊvər/', 'very':'/ˈveri/', 'today':'/təˈdeɪ/',
    'yes':'/jes/', 'you':'/ju/', 'your':'/jʊr/', 'we':'/wi/', 'our':'/ˈaʊər/',
    'little':'/ˈlɪtl/', 'people':'/ˈpipl/', 'friend':'/frend/', 'friends':'/frendz/',
    'bird':'/bɜrd/', 'birds':'/bɜrdz/', 'word':'/wɜrd/', 'world':'/wɜrld/',
    'music':'/ˈmjuzɪk/', 'moon':'/muːn/', 'snow':'/snoʊ/', 'yellow':'/ˈjeloʊ/',
    'window':'/ˈwɪndoʊ/', 'flower':'/ˈflaʊər/', 'house':'/haʊs/',
    'friend':'/frend/', 'school':'/skuːl/', 'blue':'/bluː/',
    # 小智冒险绘本专名（CMU 不收）
    'ash':'/æʃ/', "ash's":'/ˈæʃɪz/', 'pikachu':'/ˌpiːkɑːˈtʃuː/',
    'bulbasaur':'/bʌlˈbɑːsɔːr/', 'charmander':'/tʃɑːrˈmændər/',
    'squirtle':'/ˈskwɜːrtəl/', 'rocket':'/ˈrɑːkɪt/',
    'blasting':'/ˈblæstɪŋ/', 'blast':'/blæst/',
    'trap':'/træp/', 'teamwork':'/ˈtiːmwɜːrk/',
    'ten-year-old':'/ˌten jɪr ˈoʊld/',
    'pok':'/pɑːk/', 'pika':'/ˈpiːkɑː/',
    'jessie':'/ˈdʒesi/', 'james':'/dʒeɪmz/',
    'meowth':'/miːaʊθ/', 'wobbuffet':'/ˈwɑːbəfet/',
    'giovanni':'/ˌdʒiːəˈvɑːni/',
    'charmander\'s':'/tʃɑːrˈmændərz/', 'bulbasaur\'s':'/bʌlˈbɑːsɔːrz/',
    'pikachu\'s':'/ˌpiːkɑːˈtʃuːz/', 'meowth\'s':'/miːaʊθs/',
    'friends\'':'/frendz/', 'today\'s':'/təˈdeɪz/',
    'red-and-white':'/ˌred ən ˈwaɪt/',
    'scatters':'/ˈskætərz/', 'squints':'/skwɪnts/',
    'steadies':'/ˈstediz/', 'wobbles':'/ˈwɑːbəlz/',
    'crouches':'/ˈkraʊtʃɪz/',
    'eevee':'/ˈiːvi/', "eevee's":'/ˈiːviz/'
}


def en_ipa(word):
    if word in IPA_FIX:
        return IPA_FIX[word]
    ph = pronouncing.phones_for_word(word)
    return arp_to_ipa(ph[0]) if ph else ''


DEF_FIX = {
    'the':'used before a noun when you are talking about a particular person or thing',
    'a':'one; used before a noun that is not a particular one',
    'they':'the people or things you are talking about',
    'then':'at that time; after that', 'there':'in that place',
    'are':'the plural form of "be" in the present tense',
    'is':'the form of "be" for one person or thing',
    'was':'the past form of "be" for one person or thing',
    'were':'the past form of "be" for more than one',
    'has':'owns or holds something', 'have':'own or hold something',
    'do':'perform an action', 'does':'performs an action',
    'can':'be able to', 'will':'shows that something is going to happen',
    'not':'used to say that something is not true',
    'very':'used to make an adjective or adverb stronger',
    'so':'in this way; because of that', 'too':'also; more than is good',
    'one':'the number 1', 'two':'the number 2', 'three':'the number 3',
    'from':'starting at a place or time', 'with':'together with',
    'over':'above something', 'under':'below something',
    'up':'towards a higher place', 'down':'towards a lower place',
    'out':'away from the inside', 'here':'in this place',
    'all':'every one of a group', 'some':'a few; not all',
    'more':'a greater amount', 'little':'small in size or amount',
    'says':'speaks words', 'said':'spoke words',
    'new':'not old; made or found recently', 'old':'not new; from a long time ago',
    'nice':'pleasant and kind', 'warm':'a little hot, in a pleasant way',
    'sky':'the space above the earth', 'sun':'the star that gives us light',
    'cloud':'a white shape in the sky made of tiny water drops',
    'day':'the time when it is light, from morning to evening',
    'morning':'the early part of the day', 'evening':'the later part of the day',
    'friend':'a person you like and know well',
    'again':'one more time', 'together':'with each other',
    'goes':'moves from one place to another', 'runs':'moves fast on foot',
    'walks':'moves on foot', 'comes':'moves towards the speaker',
    'waves':'moves your hand up and down to say hello',
    'stops':'ends an action', 'laugh':'make sounds because something is funny',
    'suddenly':'very quickly and without warning',
    'something':'a thing, but you do not say exactly which',
    'hurry':'move or do things quickly', 'early':'near the beginning of a period of time',
    'see':'to use your eyes to look at something',
    'find':'to discover something you are looking for',
    'make':'to build or create something',
    'get':'to receive or obtain something',
    'play':'to do something fun with friends or toys',
    'like':'to enjoy something', 'want':'to wish for something',
    'go':'to move from one place to another', 'run':'to move fast on foot',
    'walk':'to move on foot', 'open':'to move something so it is not closed',
    'take':'to pick up and carry something', 'give':'to hand something to someone',
    'grow':'to become bigger over time', 'learn':'to get new knowledge or skill',
    'smell':'to use your nose to notice something',
    'feel':'to notice something with your body or mind',
    'wash':'to clean something with water', 'eat':'to put food in your mouth',
    'drink':'to swallow a liquid', 'sleep':'to rest with your eyes closed',
    'on':'in or at a place, above something and touching it',
    'in':'inside a place or a container', 'at':'at a particular place or time',
    'to':'towards a place or person', 'by':'next to something',
    'near':'not far away from something', 'under':'below something',
    'behind':'at the back of something', 'beside':'next to something',
    # ---- 缺释义的虚词/专名（WordNet 无释义或反查错义）----
    'and':'used to join two words or parts of a sentence',
    'we':'the people speaking; myself and others',
    'of':'belonging to; made from',
    'until':'up to the time that something happens',
    'you':'the person or people being spoken to',
    'his':'belonging to a boy or man',
    'she':'the female person or animal being talked about',
    'my':'belonging to me',
    'into':'to the inside of something',
    'for':'in order to help or because of',
    'our':'belonging to us',
    'her':'belonging to a girl or woman',
    'cannot':'not able to; can not',
    'him':'the male person or animal being talked about',
    'what':'used to ask about a thing or idea',
    'that':'used to point to a particular thing',
    'their':'belonging to them',
    'when':'at what time; at the time that',
    'without':'not having something',
    'against':'opposing or fighting something',
    'everything':'all things; every thing',
    'onto':'to a position on top of something',
    "person's":'belonging to a person',
    'should':'used to say what is the right thing to do',
    'ten-year-old':'being ten years of age',
    'toward':'in the direction of something',
    'would':'used to talk about what might happen',
    'your':'belonging to you',
    'yourself':'your own self',
    'ash':'a boy trainer in a Pokémon adventure story',
    "ash's":'belonging to Ash',
    'pikachu':'a small yellow electric Pokémon, Ash’s best friend',
    'bulbasaur':'a green Pokémon with a plant bulb on its back',
    'charmander':'a small orange Pokémon with a flame on its tail',
    'squirtle':'a small blue water Pokémon that shoots water',
    'rocket':'the villains who try to catch Pokémon',
    'blasting':'flying away with a loud bang',
    'blast':'a sudden loud bang or burst',
    'trap':'a trick to catch someone',
    'teamwork':'working together as a team',
    'this':'used to point to something near you',
    'them':'the people or things you are talking about',
    # 绘本人名：WordNet 常无义或错义（may=五月），统一标注为人名
    'ben':"a person's name", 'ella':"a person's name",
    'nina':"a person's name", 'meg':"a person's name",
    'mia':"a person's name", 'amy':"a person's name",
    'sam':"a person's name", 'tom':"a person's name",
    'sue':"a person's name", 'lily':"a person's name",
    'nan':"a person's name", 'lee':"a person's name",
    'wang':"a person's name", 'chen':"a person's name",
    'may':"a person's name",
    'pok':'short for Pokemon', 'pika':'the sound Pikachu makes',
    'jessie':"a person's name, a Team Rocket member",
    'james':"a person's name, a Team Rocket member",
    'meowth':'a cat-like Pokemon', 'wobbuffet':'a Pokemon with big eyes',
    'giovanni':"the boss of Team Rocket",
    'everyone':'every person', 'whoever':'no matter who',
    'itself':'by itself', 'if':'on the condition that',
    'hey':'a sound to call attention',
    'charmander\'s':'belonging to Charmander',
    'bulbasaur\'s':'belonging to Bulbasaur',
    'pikachu\'s':'belonging to Pikachu', 'meowth\'s':'belonging to Meowth',
    'friends\'':'belonging to friends', 'today\'s':'of today',
    'red-and-white':'red and white in color',
    'because':'for the reason that',
    'eevee':"a small fox-like Pokemon that can change into many forms",
    "eevee's":'belonging to Eevee',
    'anytime':'at any time'
}


def simple_def(word):
    if word in DEF_FIX:
        return DEF_FIX[word]
    syn = wn.synsets(word)
    if not syn:
        return ''
    # WordNet synsets 按使用频率排序：取首选义项，避免「cat=爱说闲话的女人」这类冷僻义
    cand = [s for s in syn if s.pos() in ('n', 'v')] or syn
    d = (cand[0] if cand else syn[0]).definition().strip()
    d = re.split(r';|,| \(', d)[0].strip().rstrip('.')
    return d if 2 <= len(d) <= 90 else d[:90].rstrip('.')


def best_example(word, examples):
    # 绘本页里有多个句子；只挑含该词的最短整句，别把整页塞进例句
    cand = []
    for page in examples:
        for s in re.split(r'(?<=[.!?。！？])\s*', page):
            s = s.strip()
            if s and re.search(r'\b' + re.escape(word) + r'\b', s, re.I):
                cand.append(s)
    if not cand:
        return ''
    cand.sort(key=lambda s: (len(s) > 95, len(s)))
    s = cand[0]
    if s and s[-1] not in '.!?"':
        s += '.'
    return s


EN = {}
for w, info in V['en'].items():
    EN[w] = {
        'ipa': en_ipa(w),
        'def': simple_def(w),
        'zh': zh_for_en(w),
        'ex': best_example(w, info['examples'])
    }

# ---------- 中文释义 ----------
with io.open(os.path.join(SRC, 'xinhua_word.json'), encoding='utf-8') as f:
    XH = {x['word']: x for x in json.load(f) if len(x['word']) == 1}

# 高频字人工校正：字典首义偏古义/多音字，换成孩子最容易懂的说法
OVERRIDE = {
    '猫':'一种会捉老鼠的小动物', '里':'在里面，不是外面', '天':'天空，也指一天',
    '大':'跟「小」相对，表示体积或数量多', '红':'像血一样的颜色',
    '说':'用嘴讲出话来', '它':'指动物或东西', '看':'用眼睛看东西',
    '风':'流动的空气', '玩':'做游戏、玩乐', '球':'圆圆的、可以拍着玩的东西',
    '妈':'妈妈', '它':'指动物或东西', '找':'寻求、想要得到',
    '下':'位置在低处，跟「上」相对', '上':'位置在高处，跟「下」相对',
    '小':'跟「大」相对，表示体积或数量少', '了':'表示动作已经完成',
    '的':'用在名词前面，表示所属', '和':'跟、与，表示一起',
    '一':'数字 1', '二':'数字 2', '三':'数字 3',
    '不':'表示否定', '有':'拥有、存在', '在':'处于某个地方',
    '我':'自己', '你':'对方', '他':'别的男孩子', '她':'别的女孩子',
    '们':'表示很多人', '这':'指近处的东西', '那':'指远处的东西',
    '个':'量词，如「一个」', '只':'量词，如「一只猫」',
    '好':'优点多，让人喜欢', '很':'表示程度高', '也':'表示同样',
    '都':'表示全部', '要':'需要、想要', '会':'能够、懂得',
    '去':'离开这里到别处', '来':'从这里到说话的地方',
    '走':'用脚走路', '跑':'很快地移动双脚', '飞':'在天上移动',
    '吃':'把食物放进嘴里', '喝':'把饮料咽下去',
    '叫':'大声喊', '听':'用耳朵听', '见':'看到',
    '开':'打开', '关':'合上', '家':'住的地方',
    '早':'时间靠前', '晚':'时间靠后', '快':'速度高', '慢':'速度低',
    '多':'数量大', '少':'数量小', '新':'刚出现的', '旧':'用了很久的',
    '白':'像雪一样的颜色', '黑':'像夜晚一样的颜色',
    '爷':'爸爸的父亲', '奶':'爸爸或妈妈的母亲',
    '手':'身体的一部分，能拿东西', '头':'身体最上面的部分',
    '心':'身体里跳动的部分，也指想法', '花':'植物开出的漂亮部分',
    '树':'有树干和叶子的植物', '草':'地上小小的绿色植物',
    '水':'透明的液体', '火':'会发光发热的东西',
    '日':'太阳，也指一天', '月':'晚上的月亮', '星':'夜空里的小亮点',
    '云':'天上白色的水汽', '雨':'从云里落下的水',
    '鸟':'会飞的动物', '鱼':'水里游的动物', '虫':'小小的动物',
    ' dog':'狗', '朋':'朋友', '友':'朋友',
    # 绘本新字：字典首义偏古/缺义，补孩子易懂说法
    '伴':'陪着一起的人', '啦':'表示事情已经这样了，语气词',
    '吧':'表示提议或请求的语气词', '蛋':'鸡蛋一类的东西',
    '躲':'藏起来不让人找到', '鸭':'会游泳、扁嘴巴的鸟',
    '蚂':'蚂蚁的「蚂」', '冬':'一年里最冷的季节',
    '包':'装东西的小袋,也指包起来', '啪':'东西弹开或拍打的声音',
    '茧':'虫子变成蛾之前住的小壳', '萄':'葡萄的「萄」',
    '葡':'葡萄的「葡」', '锁':'把门或箱子锁住的东西',
    '凹':'中间低下去', '哦':'表示明白了的语气词',
    '圾':'垃圾的「圾」', '垃':'垃圾的「垃」',
    '屉':'抽屉,可以拉开的格子', '猬':'刺猬的「猬」',
    '玻':'玻璃的「玻」', '璃':'玻璃的「璃」',
    '背':'用背驮东西,也指身体后面', '跺':'用脚用力踏地',
    '蹲':'两腿弯下、身子往下', '辆':'量词,如「一辆车」',
    '喵':'猫咪叫的声音', '蹦':'双脚离地跳起来',
    '传':'把东西从这里送到那里', '咕':'吞东西或肚子叫的声音',
    '哎':'表示惊讶或疼痛的叹词', '噜':'「咕噜」里形容滚动或吞咽的声音',
    '掰':'用手把东西分开或折断', '滋':'东西受热或导电时发出的声音',
    '瞪':'用力睁大眼睛看', '跤':'「摔跤」里指跌倒',
    '踩':'用脚踩踏', '重':'分量大、不轻',
    '嗖':'形容东西飞快穿过的声音', '参':'加入、参加',
    '隆':'「轰隆」里形容打雷或爆炸的声音', '扩':'把声音或范围放大',
    '砰':'形容撞击或爆炸的声音', '踢':'用脚去撞、打球'
}


def zh_gloss(ch):
    if ch in OVERRIDE:
        return OVERRIDE[ch]
    x = XH.get(ch)
    if not x:
        return ''
    t = x.get('explanation', '')
    cands = []
    for pat in [r'⒈\s*([^。；;\n]{2,32})', r'⑴\s*([^。；;\n]{2,32})',
                r'本义[:：]?\s*([^。；;\n]{2,30})']:
        for m in re.finditer(pat, t):
            cands.append(m.group(1))
    for c in cands:
        c = re.split(r'[～~]', c)[0]
        c = re.sub(r'[〈〈].*?[〉〉]', '', c)
        c = re.sub(r'["“”]', '', c)
        c = c.strip(' \u3000,，。;；:：()（）')
        c = c.rstrip(')）')
        if 2 <= len(c) <= 24 and not c.startswith(('见', '另见', '〈古', '古同')):
            return c
    return ''


def zh_example(ch, examples):
    # 只取含这个字的最短整句，不把整页塞进造句
    sents = []
    for page in examples:
        for s in re.split(r'(?<=[。！？])', page):
            s = s.strip()
            if s and ch in s:
                sents.append(s)
    if not sents:
        return ''
    sents.sort(key=lambda s: (len(s) > 40, len(s)))
    s = sents[0]
    return s if s.endswith(('。', '！', '？', '”')) else s + '。'


ZH = {}
for ch, info in V['zh'].items():
    ZH[ch] = {'py': '', 'def': zh_gloss(ch), 'ex': zh_example(ch, info['examples'])}

# 拼音用项目已生成的字典；缺失留空，UI 会显示「—」而不是乱读
with io.open(os.path.join(ROOT, 'js', 'book-pinyin.js'), encoding='utf-8') as f:
    py_src = f.read()
m = re.search(r'const ZH_CHAR_PINYIN = (\{.*?\});', py_src, re.S)
char_pin = json.loads(m.group(1)) if m else {}
for ch in ZH:
    ZH[ch]['py'] = char_pin.get(ch, '')

# ---------- 合并旧词典：绘本改版后旧词不再出现在正文，但不能把历史词条弄丢 ----------
# 回归脚本与老存档会用到 apple/farm/person 等旧词；词典必须是累积的。
if os.path.exists(OUT):
    with io.open(OUT, 'r', encoding='utf-8') as f:
        old_src = f.read()
    m_en = re.search(r'const RARE_EN_DICT = (\{.*?\});', old_src, re.S)
    m_zh = re.search(r'const RARE_ZH_DICT = (\{.*?\});', old_src, re.S)
    if m_en:
        for k, v in json.loads(m_en.group(1)).items():
            EN.setdefault(k, v)          # 新生成的优先，旧词条只补缺
    if m_zh:
        for k, v in json.loads(m_zh.group(1)).items():
            ZH.setdefault(k, v)

header = """/* 由 tools/rare_dict_build.py 生成，勿手工编辑
 * 生僻词库静态词典（离线）；IPA 为美式 GA，中文释义面向儿童简化。
 * RARE_EN_DICT: word -> {ipa, def, zh, ex}
 * RARE_ZH_DICT: 字  -> {py, def, ex}
 */
"""
with io.open(OUT, 'w', encoding='utf-8', newline='') as f:
    f.write(header)
    f.write('const RARE_EN_DICT = ')
    f.write(json.dumps(EN, ensure_ascii=False, separators=(',', ':')))
    f.write(';\nconst RARE_ZH_DICT = ')
    f.write(json.dumps(ZH, ensure_ascii=False, separators=(',', ':')))
    f.write(';\n')

en_full = sum(1 for x in EN.values() if x['ipa'] and x['def'] and x['zh'] and x['ex'])
zh_full = sum(1 for x in ZH.values() if x['py'] and x['def'] and x['ex'])
print('✅ 英文 %d 词（四项齐全 %d）/ 中文 %d 字（三项齐全 %d）→ %s'
      % (len(EN), en_full, len(ZH), zh_full, OUT))
