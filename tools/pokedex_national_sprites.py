#!/usr/bin/env python3
"""补下载全国图鉴缺失的官方立绘并转 256px WebP（与 tools/make_webp.py 同参数）。"""
import concurrent.futures as cf
import io
import json
import os
import subprocess
import time

import requests
from PIL import Image

ROOT = '/Users/eric.zhang/WorkBuddy/PokeLearn'
OUT = os.path.join(ROOT, 'img', 'pokemon')
BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/'
S = requests.Session()
S.headers.update({'User-Agent': 'PokeLearn/1.0 (educational app)'})


def needed_ids():
    code = (
        "const fs=require('fs'),vm=require('vm');"
        "const c={console};c.globalThis=c;vm.createContext(c);"
        "vm.runInContext(fs.readFileSync(process.argv[1],'utf8'),c);"
        "const P=vm.runInContext('POKEMON',c);"
        "const f=P.flatMap(p=>p.stages.flatMap(s=>Array.isArray(s)?s:[s]));"
        "console.log(JSON.stringify([...new Set(f.map(x=>x.imgId))]));"
    )
    ids = json.loads(subprocess.check_output(
        ['node', '-e', code, os.path.join(ROOT, 'js', 'pokemon.js')], text=True))
    return sorted(i for i in ids if not os.path.exists(os.path.join(OUT, f'{i}.webp')))


def dl(i):
    dst = os.path.join(OUT, f'{i}.webp')
    for k in range(4):
        try:
            r = S.get(f'{BASE}{i}.png', timeout=30)
            if r.status_code == 404:
                return i, '404'
            if r.status_code == 200:
                im = Image.open(io.BytesIO(r.content)).convert('RGBA')
                im.thumbnail((256, 256), Image.LANCZOS)
                tmp = dst + '.tmp'
                im.save(tmp, 'WEBP', quality=82, method=5)
                os.replace(tmp, dst)
                return i, 'ok'
        except Exception as e:
            err = str(e)
        time.sleep(0.5 * (k + 1))
    return i, 'fail'


def main():
    ids = needed_ids()
    print(f'缺失立绘 {len(ids)} 张，开始并发下载…', flush=True)
    bad = []
    with cf.ThreadPoolExecutor(max_workers=20) as ex:
        for n, (i, st) in enumerate(ex.map(dl, ids), 1):
            if st != 'ok':
                bad.append((i, st))
            if n % 100 == 0:
                print(f'  进度 {n}/{len(ids)}，失败 {len(bad)}', flush=True)
    print(f'完成：下载 {len(ids)-len(bad)}，失败 {len(bad)} {bad[:20]}', flush=True)
    files = os.listdir(OUT)
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in files)
    print(f'目录共 {len(files)} 个文件，{total/1024/1024:.2f} MB', flush=True)
    if bad:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
