#!/usr/bin/env python3
"""拉取全国图鉴 1–1025 的官方物种资料与全部进化链（PokeAPI），缓存到 /tmp/pkapi_national/。
供 tools/pokedex_national_build.py 生成 js/pokemon.js 的缺失链使用。
"""
import concurrent.futures as cf
import json
import os
import sys
import time

import requests

CACHE = '/tmp/pkapi_national'
os.makedirs(CACHE, exist_ok=True)
S = requests.Session()
S.headers.update({'User-Agent': 'PokeLearn/1.0 (educational app)'})
MAX_ID = 1025


def get_json(url, tries=4):
    for i in range(tries):
        try:
            r = S.get(url, timeout=25)
            if r.status_code == 200:
                return r.json()
            if r.status_code == 404:
                return None
        except Exception:
            pass
        time.sleep(0.4 * (i + 1))
    return None


def fetch_sp(i):
    p = f'{CACHE}/sp_{i}.json'
    if os.path.exists(p):
        return i, True
    d = get_json(f'https://pokeapi.co/api/v2/pokemon-species/{i}')
    if not d:
        return i, False
    names = {n['language']['name']: n['name'] for n in d.get('names', [])}
    genus = {g['language']['name']: g['genus'] for g in d.get('genera', [])}
    out = {
        'id': d['id'],
        'name': d['name'],
        'zh': names.get('zh-hans') or names.get('zh-hant') or d['name'],
        'genus': genus.get('zh-hans') or '',
        'color': (d.get('color') or {}).get('name', 'grey'),
        'chain': int(d['evolution_chain']['url'].rstrip('/').split('/')[-1]),
        'evolves_from': int(d['evolves_from_species']['url'].rstrip('/').split('/')[-1])
        if d.get('evolves_from_species') else None,
        'is_baby': d.get('is_baby', False),
        'is_legendary': d.get('is_legendary', False),
        'is_mythical': d.get('is_mythical', False),
    }
    with open(p, 'w', encoding='utf8') as f:
        json.dump(out, f, ensure_ascii=False)
    return i, True


def fetch_chain_list():
    p = f'{CACHE}/chain_list.json'
    if os.path.exists(p):
        return json.load(open(p))
    d = get_json('https://pokeapi.co/api/v2/evolution-chain?limit=1000')
    if not d:
        raise SystemExit('无法拉取进化链列表')
    ids = [int(x['url'].rstrip('/').split('/')[-1]) for x in d['results']]
    json.dump(ids, open(p, 'w'))
    return ids


def fetch_chain(i):
    p = f'{CACHE}/ch_{i}.json'
    if os.path.exists(p):
        return i, True
    d = get_json(f'https://pokeapi.co/api/v2/evolution-chain/{i}')
    if not d:
        return i, False
    json.dump(d, open(p, 'w', encoding='utf8'), ensure_ascii=False)
    return i, True


def main():
    print('1/3 拉取物种资料 1–1025 ...', flush=True)
    with cf.ThreadPoolExecutor(max_workers=24) as ex:
        res = list(ex.map(fetch_sp, range(1, MAX_ID + 1)))
    bad = [i for i, ok in res if not ok]
    print(f'   物种完成：{len(res)-len(bad)}/{len(res)}，失败 {bad}', flush=True)

    print('2/3 拉取进化链 ...', flush=True)
    chains = fetch_chain_list()
    with cf.ThreadPoolExecutor(max_workers=24) as ex:
        cres = list(ex.map(fetch_chain, chains))
    cbad = [i for i, ok in cres if not ok]
    print(f'   进化链完成：{len(cres)-len(cbad)}/{len(cres)}，失败 {cbad}', flush=True)

    print('3/3 汇总 ...', flush=True)
    sp = {}
    for i in range(1, MAX_ID + 1):
        p = f'{CACHE}/sp_{i}.json'
        if os.path.exists(p):
            sp[i] = json.load(open(p, encoding='utf8'))
    miss_zh = [i for i, v in sp.items() if v['zh'] == v['name']]
    print(f'   物种 {len(sp)}，缺中文名 {len(miss_zh)}：{miss_zh[:20]}', flush=True)
    for n in ['sprigatito', 'fuecoco', 'quaxly', 'trapinch']:
        v = next((x for x in sp.values() if x['name'] == n), None)
        print(f'   {n}: {v["zh"] if v else "缺失"}', flush=True)
    print('完成')


if __name__ == '__main__':
    main()
