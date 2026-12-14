# -*- coding: utf-8 -*-
"""把 demo/story-preview-src.html 的所有相对资源（图片/音频/数据）内联，
输出自包含单文件 demo/story-preview.html，保证在任意静态预览面板里都能看能听。

页面内所有资源都通过 asset() 取（音频 src / 立绘 img / 数据），
因此这里只需注入 window.__ASSETS 与 asset() 函数即可，无需改写页面逻辑。"""
import base64, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEMO = os.path.join(ROOT, "demo")
SRC = os.path.join(DEMO, "story-preview-src.html")
OUT = os.path.join(DEMO, "story-preview.html")

html = open(SRC, encoding="utf-8").read()
data_js = open(os.path.join(DEMO, "story-data.js"), encoding="utf-8").read()

assets = {}
audio_dir = os.path.join(DEMO, "audio")
for fn in sorted(os.listdir(audio_dir)):
    if fn.endswith(".m4a"):
        b64 = base64.b64encode(open(os.path.join(audio_dir, fn), "rb").read()).decode("ascii")
        assets["audio/" + fn] = "data:audio/mp4;base64," + b64
# 宝可梦官方立绘（页面 IMG + id 引用）
for pid in [25, 1, 4, 7, 52]:
    p = os.path.join(ROOT, "img", "pokemon", "%d.webp" % pid)
    if os.path.exists(p):
        b64 = base64.b64encode(open(p, "rb").read()).decode("ascii")
        assets["../img/pokemon/%d.webp" % pid] = "data:image/webp;base64," + b64
# 人类角色 AI 形象（页面 HUMAN + file 引用）
for nm in ["ash", "jessie", "james", "meowth", "boss"]:
    p = os.path.join(DEMO, "img", nm + ".webp")
    if os.path.exists(p):
        b64 = base64.b64encode(open(p, "rb").read()).decode("ascii")
        assets["img/%s.webp" % nm] = "data:image/webp;base64," + b64

# 音频用 MP3 blob URL（内嵌 webview 对 data:audio/m4a 元数据支持差，blob: 可靠）
mp3_dir = os.path.join(DEMO, "audio_mp3")
for fn in sorted(os.listdir(mp3_dir)):
    if fn.endswith(".mp3"):
        key = "audio/" + fn.replace(".mp3", ".m4a")  # 页面仍按 .m4a key 请求
        b64 = base64.b64encode(open(os.path.join(mp3_dir, fn), "rb").read()).decode("ascii")
        assets[key] = "MP3:" + b64  # 标记，注入时转 blob

inject = (
    "<script>window.__RAW=" + json.dumps(assets, ensure_ascii=False) + ";"
    "window.__ASSETS={};"
    "function __blob(b64,mime){try{var bin=atob(b64),n=bin.length,u8=new Uint8Array(n);"
    "for(var i=0;i<n;i++)u8[i]=bin.charCodeAt(i);"
    "return URL.createObjectURL(new Blob([u8],{type:mime}));}catch(e){return '';}}"
    "for(var k in window.__RAW){var v=window.__RAW[k];"
    "if(v.indexOf('MP3:')===0){window.__ASSETS[k]=__blob(v.slice(4),'audio/mpeg');}"
    "else{window.__ASSETS[k]=v;}}"
    "function asset(p){return (window.__ASSETS||{})[p]||p;}</script>\n")
html = html.replace('<script src="story-data.js"></script>',
                    inject + "<script>" + data_js + "</script>")

open(OUT, "w", encoding="utf-8").write(html)
print("自包含页面已生成:", OUT, "(%.1f KB)" % (len(html.encode("utf-8")) / 1024))
print("内联音频 %d 段, 宝可梦立绘 %d 张, 人类角色 %d 张" %
      (sum(1 for k in assets if k.startswith("audio/")),
       sum(1 for k in assets if k.startswith("../img/")),
       sum(1 for k in assets if k.startswith("img/"))))
