#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""绘本逐页朗读音频生成器（v129）

    python3 tools/book_audio_build.py                 # 只补缺失
    python3 tools/book_audio_build.py --force         # 全部重录（换音色/改语速后）
    python3 tools/book_audio_build.py --only zh-k1-ant-rice

产物
    audio/books/<bookId>/p01.m4a ... pNN.m4a
    js/book-audio.js   ← { ext, ver, books:{ bookId: 页数 } }
    路径约定：audio/books/<id>/p<两位页码>.<ext>?b=N

为什么要有它
    旧版绘本「自动播报」走 speechSynthesis：iPad 上的中文嗓子是机器音，
    长句还会一段一段卡。今天验证过的做法（demo/story-preview）是预先合成
    微软神经语音，播放时只是 <audio> 播文件 —— 音色自然、绝不卡顿。
    这里把同一把嗓子铺到全库每一页，音色仍守「全库唯一」的规矩：
      中文 zh-CN-XiaoxiaoNeural（-6%），英文 en-US-JennyNeural（-8%）。

依赖：edge-tts（pip install edge-tts）；转码优先用 macOS 自带 afconvert，
没有则保留 edge-tts 原生的 mp3（iOS/Safari 同样能播）。
"""
import asyncio, io, json, os, subprocess, sys, shutil, tempfile

import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOOKS_JS = os.path.join(ROOT, 'js', 'books.js')
OUTROOT = os.path.join(ROOT, 'audio', 'books')
MAPJS = os.path.join(ROOT, 'js', 'book-audio.js')
AUDIO_VER = 'b=3'                     # 改录音就 +1（顶掉设备旧缓存；v133 修「首页仍是机器音」）

VOICE = {
    'zh': ('zh-CN-XiaoxiaoNeural', '-6%', '+0Hz'),
    'en': ('en-US-JennyNeural', '-8%', '+0Hz'),
}
CONCURRENCY = 5
RETRY = 4


def have(cmd):
    return shutil.which(cmd) is not None


def load_books():
    """用 node 读 js/books.js（它是浏览器脚本，直接 require 不行）"""
    js = ("const fs=require('fs'),vm=require('vm');const c={console};c.globalThis=c;vm.createContext(c);"
          "vm.runInContext(fs.readFileSync(%r,'utf8')+';globalThis.B=BOOKS;',c);"
          "process.stdout.write(JSON.stringify(c.B.map(b=>({id:b.id,lang:b.lang,pages:b.pages.map(p=>p.t)}))));"
          % BOOKS_JS)
    out = subprocess.check_output(['node', '-e', js])
    return json.loads(out.decode('utf-8'))


async def synth(text, lang, dst_mp3):
    voice, rate, pitch = VOICE[lang]
    last = None
    for i in range(RETRY):
        try:
            c = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch)
            await c.save(dst_mp3)
            if os.path.getsize(dst_mp3) > 800:
                return
            last = RuntimeError('音频过小')
        except Exception as e:                       # noqa: BLE001
            last = e
        await asyncio.sleep(1.2 * (i + 1))
    raise RuntimeError('合成失败: %s' % last)


def ffmpeg_bin():
    """找一个可用的 ffmpeg：系统 PATH → imageio_ffmpeg（Windows 本机也有）。"""
    if have('ffmpeg'):
        return 'ffmpeg'
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:                                  # noqa: BLE001
        return None


def to_m4a(mp3, m4a):
    """mp3 → 32kbps 单声道 AAC(m4a)。优先 macOS afconvert，其次 ffmpeg。
       32k 对语音足够，与仓库里 audio/words/*.m4a 一致。"""
    if have('afconvert'):
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '32000', '-c', '1',
                        '-q', '127', mp3, m4a], check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return
    ff = ffmpeg_bin()
    if not ff:
        raise RuntimeError('没有 afconvert / ffmpeg，无法转 m4a')
    subprocess.run([ff, '-y', '-i', mp3, '-vn', '-ac', '1', '-b:a', '32k',
                    '-movflags', '+faststart', m4a], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


async def main():
    force = '--force' in sys.argv
    only = None
    if '--only' in sys.argv:
        only = sys.argv[sys.argv.index('--only') + 1]

    books = load_books()
    if only:
        books = [b for b in books if b['id'] == only]
    ext = 'm4a' if (have('afconvert') or ffmpeg_bin()) else 'mp3'
    sem = asyncio.Semaphore(CONCURRENCY)
    done = skip = 0
    fail = []
    tips = tempfile.mkdtemp(prefix='booktts_')

    async def one(b, idx, text):
        nonlocal done, skip
        d = os.path.join(OUTROOT, b['id'])
        os.makedirs(d, exist_ok=True)
        name = 'p%02d' % (idx + 1)
        dst = os.path.join(d, name + '.' + ext)
        if not force and os.path.exists(dst) and os.path.getsize(dst) > 800:
            skip += 1
            return
        async with sem:
            mp3 = os.path.join(tips, '%s_%s.mp3' % (b['id'], name))
            try:
                await synth(text, b['lang'], mp3)
                if ext == 'm4a':
                    to_m4a(mp3, dst)
                else:
                    shutil.move(mp3, dst)
                done += 1
                if done % 25 == 0:
                    print('  …已生成 %d 页' % done, flush=True)
            except Exception as e:                    # noqa: BLE001
                fail.append('%s %s: %s' % (b['id'], name, e))
            finally:
                if os.path.exists(mp3):
                    os.remove(mp3)

    tasks = []
    for b in books:
        for i, t in enumerate(b['pages']):
            t = (t or '').strip()
            if not t:
                continue
            tasks.append(one(b, i, t))
    print('共 %d 本 / %d 页待处理（并发 %d，格式 %s）' % (len(books), len(tasks), CONCURRENCY, ext), flush=True)
    await asyncio.gather(*tasks)
    shutil.rmtree(tips, ignore_errors=True)

    # 清单：只写「整本齐了」的书，缺页的书宁可回退 TTS 也不放半本
    books_map = {}
    for b in load_books():
        d = os.path.join(OUTROOT, b['id'])
        files = ['p%02d.%s' % (i + 1, ext) for i in range(len(b['pages']))]
        if all(os.path.exists(os.path.join(d, f)) and os.path.getsize(os.path.join(d, f)) > 800
               for f in files):
            books_map[b['id']] = len(b['pages'])
    with io.open(MAPJS, 'w', encoding='utf-8', newline='') as f:
        f.write('/* 由 tools/book_audio_build.py 生成，勿手工编辑\n'
                ' * 绘本逐页朗读音频清单：audio/books/<bookId>/p<NN>.<ext>?%s\n'
                ' * 只收录「整本每页都有音频」的书；缺页的书由 app 回退 speechSynthesis。 */\n' % AUDIO_VER)
        f.write('const BOOK_AUDIO = ')
        f.write(json.dumps({'ext': ext, 'ver': AUDIO_VER, 'books': books_map},
                           ensure_ascii=False, separators=(',', ':')))
        f.write(';\n')

    total = 0
    for dirpath, _, fs in os.walk(OUTROOT):
        for x in fs:
            total += os.path.getsize(os.path.join(dirpath, x))
    print('\n新生成 %d 页，已存在跳过 %d 页，失败 %d 页' % (done, skip, len(fail)))
    for x in fail[:8]:
        print('  ✗ ' + x)
    print('清单：%d 本齐全 → %s（%.1f MB 音频）'
          % (len(books_map), MAPJS, total / 1048576))
    sys.exit(1 if fail else 0)


if __name__ == '__main__':
    asyncio.run(main())
