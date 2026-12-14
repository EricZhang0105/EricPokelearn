# -*- coding: utf-8 -*-
"""测试页专用：多角色神经配音样片生成器（不进主 App，不升版本）

用法：
    python tools/story_demo_build.py

说明：
  - 动画原声是版权音频，无法合法使用。这里用 edge-tts 神经音色「扮演」角色，
    只用于风格测试，让 Eric 判断「多角色 + 预录 clip」是否比现有的单一实时 TTS 更自然。
  - 每句台词单独出 m4a（首尾静音已裁），测试页按 onend 顺序串联播放 —— 这正是
    消除「机器人感 + 卡顿」的关键：预录音频 + 逐句衔接，而不是设备实时朗读整段。
  - 输出 demo/audio/*.m4a 与 demo/story-data.js。
"""
import asyncio, json, os, subprocess
import edge_tts, imageio_ffmpeg

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "demo", "audio")
DATA = os.path.join(ROOT, "demo", "story-data.js")
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
os.makedirs(OUT, exist_ok=True)

TRIM = ("silenceremove=start_periods=1:start_duration=0.02:start_threshold=-45dB:detection=peak,"
        "areverse,"
        "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-45dB:detection=peak,"
        "areverse,"
        "adelay=delays=60:all=1,apad=pad_dur=0.08")

# 角色 → 音色/参数（神经音色扮演，非动画原声）
ROLES = {
    "narrator": {"voice": "zh-CN-XiaoxiaoNeural", "rate": "-5%",  "pitch": "+0Hz",  "name": "旁白", "color": "#6366f1"},
    "ash":      {"voice": "zh-CN-YunxiaNeural",   "rate": "+6%",  "pitch": "+10Hz", "name": "小智", "color": "#e64545"},
    "jessie":   {"voice": "zh-CN-XiaoyiNeural",   "rate": "+2%",  "pitch": "-25Hz", "name": "武藏", "color": "#d946a8"},
    "james":    {"voice": "zh-CN-YunxiNeural",    "rate": "+2%",  "pitch": "+12Hz", "name": "小次郎", "color": "#2563eb"},
    "meowth":   {"voice": "zh-CN-YunxiaNeural",   "rate": "+12%", "pitch": "+45Hz", "name": "喵喵", "color": "#e0a325"},
    "boss":     {"voice": "zh-CN-YunjianNeural",  "rate": "-8%",  "pitch": "-18Hz", "name": "坂木老大", "color": "#4b5563"},
}

# 完整示范故事（模板B：火箭队设陷阱 → 解救 → 打飞 → 经典收尾）
STORY = [
    ("narrator", "火箭队在山顶设下最后一张大网，想把皮卡丘抓走。"),
    ("jessie",   "小智，这次你逃不掉了！"),
    ("james",    "皮卡丘是我们的啦！"),
    ("meowth",   "喵！我们又要成功啦！"),
    ("narrator", "小智一点也不慌，他回头看看身边的伙伴。"),
    ("ash",      "皮卡丘、妙蛙种子、小火龙、杰尼龟，大家一起来！"),
    ("narrator", "四道光亮聚在一起，像一道彩虹冲向天空，大网被炸开了！"),
    ("jessie",   "好讨厌的感觉！"),
    ("james",    "我们还会回来的！"),
    ("meowth",   "喵——"),
    ("narrator", "火箭队越飞越高，变成一个小小的黑点。小智和伙伴们哈哈大笑。"),
]

# 角色试听：各一句代表性台词
SAMPLES = [
    ("narrator", "小智和皮卡丘走进森林，今天要一起去冒险。"),
    ("ash",      "皮卡丘，我们一起上！"),
    ("jessie",   "这只皮卡丘，我们要带走啦！"),
    ("james",    "没错，这次一定成功！"),
    ("meowth",   "喵！我想到一个好办法啦！"),
    ("boss",     "这一次，一定要把皮卡丘抓回来。"),
]

# 英文角色试听（展示英文也能多角色化）
EN_SAMPLES = [
    ("en-narrator", "en-US-JennyNeural",   "-5%",  "+0Hz",  "Narrator", "#6366f1", "Ash and Pikachu walk into the forest."),
    ("en-ash",      "en-US-AndrewNeural",  "+5%",  "+0Hz",  "Ash",      "#e64545", "Pikachu, now! Let's go together!"),
    ("en-jessie",   "en-US-AnaNeural",     "+2%",  "-10Hz", "Jessie",   "#d946a8", "That Pikachu is coming with us!"),
    ("en-meowth",   "en-US-AnaNeural",     "+14%", "+30Hz", "Meowth",   "#e0a325", "Meow! We're gonna get it this time!"),
]


async def synth(text, voice, rate, pitch, outname):
    tmp_mp3 = os.path.join(OUT, outname + ".tmp.mp3")
    out_m4a = os.path.join(OUT, outname + ".m4a")
    comm = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch)
    await comm.save(tmp_mp3)
    af = TRIM
    cmd = [FFMPEG, "-y", "-loglevel", "error", "-i", tmp_mp3,
           "-af", af, "-c:a", "aac", "-b:a", "96k", "-ar", "44100", "-ac", "1", out_m4a]
    subprocess.run(cmd, check=True)
    os.remove(tmp_mp3)
    return outname + ".m4a"


async def main():
    jobs = []          # (outname, text, roleKey or en meta)
    names = []

    for i, (role, text) in enumerate(STORY, 1):
        r = ROLES[role]
        nm = "s%02d_%s" % (i, role)
        jobs.append((nm, text, r["voice"], r["rate"], r["pitch"]))
        names.append({"file": nm + ".m4a", "role": role, "text": text})

    for role, text in SAMPLES:
        r = ROLES[role]
        nm = "v_" + role
        jobs.append((nm, text, r["voice"], r["rate"], r["pitch"]))

    for key, voice, rate, pitch, _name, _color, text in EN_SAMPLES:
        jobs.append(("v_" + key, text, voice, rate, pitch))

    # 串行合成，避免微软限流
    for idx, (nm, text, voice, rate, pitch) in enumerate(jobs, 1):
        await synth(text, voice, rate, pitch, nm)
        print("[%d/%d] %s" % (idx, len(jobs), nm), flush=True)

    data = {
        "roles": ROLES,
        "story": names,
        "samples": [{"role": r, "text": t, "file": "v_" + r + ".m4a"} for r, t in SAMPLES],
        "enSamples": [
            {"key": k, "name": n, "color": c, "text": t, "file": "v_" + k + ".m4a"}
            for k, _v, _r, _p, n, c, t in EN_SAMPLES
        ],
    }
    with open(DATA, "w", encoding="utf-8") as f:
        f.write("window.STORY_DATA = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n")
    print("OK: %d 段音频 -> demo/audio/ ; 数据 -> demo/story-data.js" % len(jobs))


if __name__ == "__main__":
    asyncio.run(main())
