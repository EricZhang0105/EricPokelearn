#!/usr/bin/env python3
"""把全国图鉴 1–1025 中缺失的宝可梦进化链补全进 js/pokemon.js。
- 保留现有全部手工链（含顺序链、分支链、MEGA / G-Max / 阿罗拉形态）不动；
- 以物种 id 为唯一性标准，保证 1–1025 每个物种恰好出现一次；
- 进化规则沿用现有引擎（每 100 能量进化一阶，普通链答错退化一阶，最终形态免疫）。
用法：
  python tools/pokedex_national_build.py --dry-run
  python tools/pokedex_national_build.py
"""
import argparse
import collections
import glob
import json
import os
import re
import subprocess
import sys

import requests

ROOT = '/Users/eric.zhang/WorkBuddy/PokeLearn'
CACHE = '/tmp/pkapi_national'
PK_FILE = os.path.join(ROOT, 'js', 'pokemon.js')

COLOR_HEX = {
    'black': '#5C5C6E', 'blue': '#3DA5FF', 'brown': '#B98A5B', 'grey': '#A8B0BC',
    'green': '#6FCF57', 'pink': '#F28BA8', 'purple': '#B07BE8', 'red': '#FF6B6B',
    'white': '#EDF0F5', 'yellow': '#FFD93D',
}
COLOR_EMOJI = {
    'black': '🌑', 'blue': '💧', 'brown': '🪨', 'grey': '⚙️', 'green': '🌿',
    'pink': '🌸', 'purple': '🟣', 'red': '🔥', 'white': '✨', 'yellow': '⚡',
}
GENUS_EMOJI = [
    ('草猫', '🐱'), ('火猫', '🐱'), ('水猫', '🐱'), ('草', '🌱'), ('火', '🔥'), ('水', '💧'),
    ('鸟', '🕊️'), ('虫', '🐛'), ('鱼', '🐟'), ('鼠', '🐭'), ('犬', '🐶'), ('狐', '🦊'),
    ('恐龙', '🦖'), ('龙', '🐉'), ('岩石', '🪨'), ('妖精', '🧚'), ('幽灵', '👻'),
    ('超能力', '🔮'), ('格斗', '🥊'), ('恶', '🌑'), ('钢', '⚙️'), ('冰', '❄️'),
    ('电', '⚡'), ('地面', '🕳️'), ('飞行', '🪽'), ('毒', '☠️'), ('猫', '🐱'),
    ('蚁', '🐜'), ('鸭', '🦆'), ('鳄', '🐊'),
    ('龟', '🐢'), ('蛙', '🐸'), ('蛇', '🐍'), ('马', '🐴'), ('羊', '🐑'),
    ('蟹', '🦀'), ('蝴蝶', '🦋'), ('花', '🌸'), ('树', '🌳'), ('球', '⚽'),
]
SPECIAL_EN = {
    'ho-oh': 'Ho-Oh', 'type-null': 'Type: Null', 'jangmo-o': 'Jangmo-o',
    'hakamo-o': 'Hakamo-o', 'kommo-o': 'Kommo-o',
    'wo-chien': 'Wo-Chien', 'chien-pao': 'Chien-Pao', 'ting-lu': 'Ting-Lu',
    'chi-yu': 'Chi-Yu', 'tapu-koko': 'Tapu Koko', 'tapu-lele': 'Tapu Lele',
    'tapu-bulu': 'Tapu Bulu', 'tapu-fini': 'Tapu Fini',
    'mr-mime': 'Mr. Mime', 'mime-jr': 'Mime Jr.', 'nidoran-f': 'Nidoran♀',
    'nidoran-m': 'Nidoran♂', 'farfetchd': "Farfetch'd", 'sirfetchd': "Sirfetch'd",
}


def display_name(name):
    if name in SPECIAL_EN:
        return SPECIAL_EN[name]
    return ' '.join(w[:1].upper() + w[1:] for w in name.split('-'))


def esc(s):
    return s.replace('\\', '\\\\').replace("'", "\\'")


def load_sp():
    sp = {}
    for f in glob.glob(f'{CACHE}/sp_*.json'):
        d = json.load(open(f, encoding='utf8'))
        sp[d['id']] = d
    return sp


def load_items():
    p = f'{CACHE}/items.json'
    if os.path.exists(p):
        return json.load(open(p, encoding='utf8'))
    names = set()
    for f in glob.glob(f'{CACHE}/ch_*.json'):
        d = json.load(open(f))
        def walk(n):
            for det in n['evolution_details']:
                for k in ('item', 'held_item'):
                    if det.get(k):
                        names.add(det[k]['name'])
            for c in n['evolves_to']:
                walk(c)
        walk(d['chain'])
    out = {}
    s = requests.Session()
    s.headers.update({'User-Agent': 'PokeLearn/1.0 (educational app)'})
    for nm in sorted(names):
        try:
            r = s.get(f'https://pokeapi.co/api/v2/item/{nm}', timeout=20)
            if r.status_code == 200:
                d = r.json()
                zh = next((x['name'] for x in d.get('names', []) if x['language']['name'] == 'zh-hans'), None)
                out[nm] = zh or nm
        except Exception:
            pass
    json.dump(out, open(p, 'w', encoding='utf8'), ensure_ascii=False)
    return out


def sid(url):
    return int(url.rstrip('/').split('/')[-1])


def evo_text(det, items):
    if not det:
        return ''
    parts = []
    trig = det.get('trigger', {}).get('name', '')
    it = det.get('item')
    held = det.get('held_item')
    if trig == 'use-item' and it:
        parts.append(items.get(it['name'], it['name']))
    if held:
        parts.append('携带' + items.get(held['name'], held['name']))
    if trig == 'trade':
        parts.append('通信交换')
    elif trig == 'spin':
        parts.append('转动')
    elif trig in ('level-up', 'in-battle-level-up'):
        if det.get('min_level'):
            parts.append('等级 ' + str(det['min_level']))
    if det.get('min_happiness') or det.get('min_affection'):
        parts.append('高亲密度')
    tod = det.get('time_of_day')
    if tod == 'day':
        parts.append('白天')
    elif tod == 'night':
        parts.append('夜晚')
    if det.get('min_level') and trig not in ('level-up', 'in-battle-level-up'):
        parts.append('等级 ' + str(det['min_level']))
    if det.get('known_move') or det.get('used_move'):
        parts.append('学会指定招式')
    if det.get('location'):
        parts.append('特定地点')
    if det.get('gender'):
        parts.append('指定性别')
    if det.get('needs_overworld_rain'):
        parts.append('下雨时')
    if det.get('min_steps'):
        parts.append('行走步数')
    if det.get('min_beauty'):
        parts.append('高美丽度')
    if det.get('min_damage_taken') or trig in ('recoil-damage', 'take-damage'):
        parts.append('受到伤害')
    if det.get('three_critical_hits') or trig == 'three-critical-hits':
        parts.append('击中要害 3 次')
    if trig in ('tower-of-darkness', 'tower-of-waters'):
        parts.append('挑战特定塔')
    if trig == 'shed':
        parts.append('蜕皮')
    if trig == 'gimmighoul-coins':
        parts.append('收集 coins')
    if not parts:
        parts.append('特殊条件进化')
    return ' · '.join(parts)


def emoji_for(sp):
    genus = sp.get('genus', '')
    for kw, em in GENUS_EMOJI:
        if kw in genus:
            return em
    return COLOR_EMOJI.get(sp.get('color', 'grey'), '⭐')


def parse_existing():
    """用 Node 执行现有 pokemon.js，读出链 id 与已覆盖 species id。"""
    code = (
        "const fs=require('fs'),vm=require('vm');"
        "const c={console};c.globalThis=c;vm.createContext(c);"
        "vm.runInContext(fs.readFileSync(process.argv[1],'utf8'),c);"
        "const P=vm.runInContext('POKEMON',c);"
        "const f=P.flatMap(p=>p.stages.flatMap(s=>Array.isArray(s)?s:[s]));"
        "console.log(JSON.stringify({ids:P.map(p=>p.id),covered:[...new Set(f.map(x=>x.imgId).filter(x=>x<=1025))]}));"
    )
    out = subprocess.check_output(['node', '-e', code, PK_FILE], text=True)
    return json.loads(out)


def missing_trees(node, covered):
    """把官方链拆成若干「根未覆盖」的缺失形态树；已覆盖节点被跳过，其缺失后代提升。"""
    if node['id'] in covered:
        out = []
        for c in node['children']:
            out.extend(missing_trees(c, covered))
        return out
    return [{
        'id': node['id'],
        'det': node['det'],
        'children': [t for c in node['children'] for t in missing_trees(c, covered)],
    }]


def tree_to_node(chain_json):
    def walk(n):
        return {
            'id': sid(n['species']['url']),
            'det': n['evolution_details'][0] if n.get('evolution_details') else None,
            'children': [walk(c) for c in n.get('evolves_to', [])],
        }
    return walk(chain_json['chain'])


def make_s(t, sp, items):
    p = sp[t['id']]
    evo = evo_text(t['det'], items) if t['det'] else ''
    em = emoji_for(p)
    args = ["'" + esc(display_name(p['name'])) + "'", "'" + esc(p['zh']) + "'", "'" + em + "'", str(t['id'])]
    if evo:
        args.append("'" + esc(evo) + "'")
    return 'S(' + ','.join(args) + ')'


def stages_from_tree(t, sp, items):
    """把缺失形态树转成 S(...) 阶段数组；等深分支用同阶数组，非等深摊平。"""
    if not t['children']:
        return [make_s(t, sp, items)]
    child_stages = [stages_from_tree(c, sp, items) for c in t['children']]
    lens = {len(x) for x in child_stages}
    if len(lens) == 1 and len(child_stages) > 1:
        # 对称等深分支：第 j 阶放所有分支的第 j 个形态
        return [make_s(t, sp, items)] + [
            '[' + ', '.join(cs[j] for cs in child_stages) + ']'
            for j in range(next(iter(lens)))
        ]
    # 单分支或不等深：线性展开，按 imgId 去重
    seen = {t['id']}
    out = [make_s(t, sp, items)]
    for cs in child_stages:
        for code in cs:
            m = re.search(r",(\d+)(?:,'|\)|$)", code)
            num = int(m.group(1)) if m else -1
            if num not in seen:
                seen.add(num)
                out.append(code)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry-run', action='store_true')
    args = ap.parse_args()

    sp = load_sp()
    items = load_items()
    state = parse_existing()
    covered = set(state['covered'])
    used_ids = set(state['ids'])
    all_national = set(range(1, 1026))
    missing = sorted(all_national - covered)
    print(f'现有 {len(state["ids"])} 条链 / 覆盖 {len(covered)} 个全国图鉴物种；缺失 {len(missing)} 个')

    new_chains = []
    for f in sorted(glob.glob(f'{CACHE}/ch_*.json'), key=lambda x: int(os.path.basename(x)[3:-5])):
        d = json.load(open(f))
        root = tree_to_node(d)
        for t in missing_trees(root, covered):
            first = sp[t['id']]
            if first['name'] in used_ids:
                # 链 id 已被现有链占用（极少见），加后缀避免冲突
                cid = first['name'] + '-national'
            else:
                cid = first['name']
                used_ids.add(cid)
            stages = stages_from_tree(t, sp, items)
            color = COLOR_HEX.get(first['color'], '#8E8BC4')
            em = emoji_for(first)
            new_chains.append(
                f"  C('{cid}','{esc(display_name(first['name']))}','{esc(first['zh'])}','{color}','{em}',["
                + ', '.join(stages) + ']),'
            )

    special_keys = set()
    for nm in ('MEGA', 'GMAX', 'ALOLA'):
        special_keys |= set(open(f'{CACHE}/keys_{nm}.txt').read().split())
    new_ids = [int(x) for x in re.findall(r",(\d+)(?:,'|\)|$)", '\n'.join(new_chains))]
    overlap = sorted({c.split("'")[1] for c in new_chains} & special_keys)
    if overlap:
        print('⚠ 新增链 id 与 MEGA/GMAX/ALOLA 键重叠：', overlap)

    # 校验覆盖：新链里所有 species id 与现有合并后应覆盖 1–1025
    all_codes = '\n'.join(new_chains)
    new_ids = [int(x) for x in re.findall(r",(\d+)(?:,'|\)|$)", all_codes)]
    final_cov = covered | set(new_ids)
    still = sorted(all_national - final_cov)
    dup = [x for x, n in collections.Counter(new_ids).items() if n > 1]
    print(f'新增 {len(new_chains)} 条链 / {len(new_ids)} 个形态节点；合并覆盖 {len(final_cov)}/1025；缺 {still}；新链内重复 {dup}')

    for n in ('sprigatito', 'fuecoco', 'quaxly', 'trapinch'):
        hit = [c for c in new_chains if c.startswith(f"  C('{n}',")]
        print(f'  {n}: {hit[0][:170] if hit else "未新增"}')

    if args.dry_run:
        return
    if still or dup:
        raise SystemExit('校验未通过，未写入文件')

    src = open(PK_FILE, encoding='utf8').read()
    marker = '  /* ---------- v146'
    if marker not in src:
        # 插到 POKEMON 数组结尾（MEGA 定义之前）
        idx = src.index('\n];\n', src.index('const POKEMON = ['))
    else:
        idx = src.index('\n];\n', src.index('const POKEMON = ['))
    block = ('\n  /* ---------- v147 · 全国图鉴补全：官方 1–1025 全部物种 ----------'
             '\n  （新链沿用原有进化规则：每满 100 能量进化一阶，普通链答错退化一阶、'
             '最终形态免疫；进化条件为中文官方说明） */\n'
             + '\n'.join(new_chains))
    out = src[:idx] + block + src[idx:]
    open(PK_FILE, 'w', encoding='utf8').write(out)
    print(f'已写入 {PK_FILE}（{len(state["ids"])} → {len(state["ids"])+len(new_chains)} 条链）')


if __name__ == '__main__':
    main()
