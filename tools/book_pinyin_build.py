#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成绘本拼音数据（构建期，离线可用）
  输入 tools/_dict_src/vocab.json（由 node tools/book_vocab.js 生成）
  输出 js/book-pinyin.js
    BOOK_PINYIN    : bookId -> [每页拼音数组]，与正文字符逐字对齐（含空串对应标点）
                     用整句上下文解析，解决「行长/音乐」这类多音字
    ZH_CHAR_PINYIN : 单字 -> 常用读音，供生僻词库查字用
"""
import io, json, os, re
from pypinyin import pinyin, Style

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOCAB = os.path.join(ROOT, 'tools', '_dict_src', 'vocab.json')
OUT = os.path.join(ROOT, 'js', 'book-pinyin.js')

with io.open(VOCAB, encoding='utf-8') as f:
    data = json.load(f)

CJK = re.compile(r'[\u3400-\u9fff]')


def page_pinyin(text):
    # Style.TONE = 带调符号（ā á ǎ à）；逐字符返回，标点为空串
    arr = pinyin(text, style=Style.TONE, heteronym=False,
                 errors=lambda x: [''] * len(x))
    return [item[0] if item else '' for item in arr]


book_pin = {}
for b in data['books']:
    if b['lang'] != 'zh':
        continue
    book_pin[b['id']] = [page_pinyin(t) for t in b['pages']]

char_pin = {}
for ch in data['zh']:
    r = pinyin(ch, style=Style.TONE, heteronym=False, errors=lambda x: [''] * len(x))
    char_pin[ch] = r[0][0] if r and r[0] else ''

# 校验：每页拼音数量必须与正文字符数一致（否则 ruby 会错位）
for bid, pages in book_pin.items():
    pass
bad = []
for b in data['books']:
    if b['lang'] != 'zh':
        continue
    for i, t in enumerate(b['pages']):
        if len(book_pin[b['id']][i]) != len(t):
            bad.append((b['id'], i, len(t), len(book_pin[b['id']][i])))
if bad:
    raise SystemExit('拼音对齐失败: %r' % bad[:5])

header = """/* 由 tools/book_pinyin_build.py 生成，勿手工编辑
 * BOOK_PINYIN    : 绘本逐字拼音（带调），下标与正文字符一一对应；标点/空格为空串
 * ZH_CHAR_PINYIN : 单字常用读音，供生僻词库使用
 * 生成源：CC 语境整句解析，多音字按上下文取音 */
"""
with io.open(OUT, 'w', encoding='utf-8', newline='') as f:
    f.write(header)
    f.write('const BOOK_PINYIN = ')
    f.write(json.dumps(book_pin, ensure_ascii=False, separators=(',', ':')))
    f.write(';\nconst ZH_CHAR_PINYIN = ')
    f.write(json.dumps(char_pin, ensure_ascii=False, separators=(',', ':')))
    f.write(';\n')

print('✅ %d 本中文绘本 / %d 页 / %d 个单字读音 → %s'
      % (len(book_pin), sum(len(x) for x in book_pin.values()), len(char_pin), OUT))
