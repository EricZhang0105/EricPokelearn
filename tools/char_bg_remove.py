#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 AI 生成的角色图里「假透明」的灰白棋盘格背景抠成真透明。
ImageGen 的 transparent 未生效，返回的是棋盘格预览图（alpha 全 255）。
做法：从四边做 flood-fill，把颜色落在「中性浅灰/近白且低饱和」的连通像素置为透明，
角色内部的白（帽子、手套）因被彩色轮廓包围，不会被四边连通到，得以保留。
用法：python tools/char_bg_remove.py [目录]  (默认 img/characters)
"""
import os, sys
from collections import deque
from PIL import Image

DIR = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'img', 'characters')


def is_bg(r, g, b):
    # 棋盘格两色：浅灰 (~228,226,222) 与近白 (~250,248,244)；共同特征：亮、低饱和、偏中性暖灰
    if r < 205 or g < 200 or b < 195:
        return False
    mx, mn = max(r, g, b), min(r, g, b)
    if mx - mn > 22:          # 低饱和（灰白），排除彩色衣服
        return False
    return True


def remove(im):
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()
    seen = [[False] * w for _ in range(h)]
    q = deque()
    # 从四条边所有像素出发
    for x in range(w):
        for y in (0, h - 1):
            q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            q.append((x, y))
    cnt = 0
    while q:
        x, y = q.popleft()
        if x < 0 or x >= w or y < 0 or y >= h or seen[y][x]:
            continue
        seen[y][x] = True
        r, g, b, a = px[x, y]
        if not is_bg(r, g, b):
            continue
        px[x, y] = (r, g, b, 0)
        cnt += 1
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return im, cnt


for fn in sorted(os.listdir(DIR)):
    if not fn.lower().endswith(('.png', '.webp')):
        continue
    p = os.path.join(DIR, fn)
    im = Image.open(p)
    out, cnt = remove(im)
    out.save(p, 'WEBP', quality=90)
    print('%s: 抠除 %d 像素 (%.1f%%)' % (fn, cnt, cnt * 100.0 / (im.width * im.height)))
