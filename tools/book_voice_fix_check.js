#!/usr/bin/env node
/* v133 · 绘本朗读「第一页是机器音」回归（真实 Chrome + CDP）
 *
 *   node tools/book_voice_fix_check.js
 *
 * 症状（用户报）：中文绘本《火箭队又来了》第 1 页还是旧机器人女声，第 2 页起正常。
 * 根因链：
 *   ① 旧版 sw.js 对 audio/books/* 用 caches.match(req,{ignoreSearch:true})，
 *      只按路径命中 —— 改了录音、把 ?b=1 升到 ?b=3 也照样吐设备里的旧 p01；
 *   ② readBookPage 在 play() 失败时 `if(force) sayText(...)` 回退系统 TTS，
 *      于是那一页变成 Ting-Ting 机器音。
 * 本脚本验证：
 *   1) 每页音频 URL 都带本次的版本号（b=3），12 页齐全；
 *   2) 进书自动读第 1 页走的是 <audio> + p01，不是 speechSynthesis；
 *   3) 翻到第 2 页走 p02；
 *   4) 人为让 play() 失败：只做一次 cache-buster 重试，绝不调用 speechSynthesis；
 *   5) sw.js 的音频分支不再 ignoreSearch（版本号能真顶掉缓存）；
 *   6) 全程 0 个未捕获异常 / console error。
 */
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const R = path.resolve(__dirname, '..');
const CHROME = (function(){
  if(process.env.CHROME) return process.env.CHROME;
  const cands = process.platform === 'win32' ? [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    (process.env.LOCALAPPDATA||'') + '/Google/Chrome/Application/chrome.exe'
  ] : [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium'
  ];
  for(const p of cands){ try{ if(p && fs.existsSync(p)) return p; }catch(e){} }
  return process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome';
})();
const TMP = process.env.TEMP || process.env.TMPDIR || '/tmp';
const BOOK = 'zh-p1-b-bulbasaur-2026w51-3';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
let fail = 0;
const ok = (c, m) => { if (c) console.log('  ✓ ' + m); else { fail++; console.log('  ✗ ' + m); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(R, p);
  if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.wait = new Map(); this.errors = [];
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.id && this.wait.has(m.id)) { const cb = this.wait.get(m.id); this.wait.delete(m.id); cb(m); }
      else if (m.method === 'Runtime.exceptionThrown') this.errors.push(m.params.exceptionDetails.text || 'exception');
      else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
        this.errors.push((m.params.args || []).map(a => a.value || a.description || '').join(' '));
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.wait.set(id, m => (m.error ? rej(new Error(method + ' → ' + m.error.message)) : res(m.result || {})));
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('页面异常: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result && r.result.value;
  }
}
let cdp;
async function click(sel) {
  const c = await cdp.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});
    if(!e) return null; e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect();
    return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
  if (!c) throw new Error('找不到元素 ' + sel);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
    await cdp.send('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1, pointerType: 'mouse' });
  await sleep(150);
}
(async () => {
  const WATCH = setTimeout(() => { console.log('  ✗ 超时退出（110s）'); process.exit(1); }, 110000);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const PORT = srv.address().port, DBG = 20000 + Math.floor(Math.random() * 8000);
  const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--remote-debugging-port=' + DBG, '--user-data-dir=' + TMP + '/pl_bookvoice_' + Date.now(),
    '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required',
    '--window-size=1024,768', 'about:blank'], { stdio: 'ignore' });
  try {
    let ver = null;
    for (let i = 0; i < 60 && !ver; i++) {
      try { ver = await (await fetch(`http://127.0.0.1:${DBG}/json/version`)).json(); } catch (_) { await sleep(200); }
    }
    if (!ver) throw new Error('Chrome 调试端口未就绪');
    const tgt = await (await fetch(`http://127.0.0.1:${DBG}/json/new?about:blank`, { method: 'PUT' })).json();
    const ws = new WebSocket(tgt.webSocketDebuggerUrl);
    await new Promise(r => ws.readyState === 1 ? r() : ws.addEventListener('open', r));
    cdp = new CDP(ws);
    await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: true });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html` });
    await sleep(2600);

    console.log('== 数据层 ==');
    const meta = await cdp.eval(`(()=>{
      const n=(typeof BOOK_AUDIO!=='undefined'&&BOOK_AUDIO.books)?BOOK_AUDIO.books['${BOOK}']:0;
      return {ver:BOOK_AUDIO.ver, ext:BOOK_AUDIO.ext, pages:n, urls:
        Array.from({length:n||0},(_,i)=>bookAudioUrl({id:'${BOOK}',pages:new Array(n)},i))};
    })()`);
    ok(meta.ver === 'b=3', `音频版本号已升级（${meta.ver}）`);
    ok(meta.pages === 12, `《火箭队又来了》12 页全部有音频（${meta.pages}）`);
    ok(meta.urls.every(u => /\?b=3$/.test(u)), '每页音频 URL 都带 ?b=3');
    ok(/p01\.m4a\?b=3$/.test(meta.urls[0]), '第 1 页指向 p01.m4a?b=3');

    console.log('== 播放路径 ==');
    await cdp.eval(`openLibrary(); renderLibrary();`);
    await sleep(400);
    await cdp.eval(`(()=>{const t=[...document.querySelectorAll('#libTabs .lib-tab')].find(x=>x.dataset.lang==='zh'); if(t) t.click();})()`);
    await sleep(500);
    await cdp.eval(`(()=>{ window.__tts=[]; if(window.speechSynthesis){
      const s=window.speechSynthesis.speak.bind(window.speechSynthesis);
      window.speechSynthesis.speak=function(u){ window.__tts.push(String(u&&u.text||'')); return s(u); };
    }})()`);
    await click(`#bookGrid .book-card[data-id="${BOOK}"]`);
    await sleep(2200);
    const first = await cdp.eval(`(()=>({
      src:(window._bookVoice&&(window._bookVoice.currentSrc||window._bookVoice.src))||'',
      tts:(window.__tts||[]).filter(t=>t && t.trim().length>1)
    }))()`);
    ok(/p01\.m4a\?b=3/.test(first.src), `第 1 页走 <audio> p01（${first.src.replace(/^.*\//, '')}）`);
    ok(first.tts.length === 0, '第 1 页没有调用系统语音合成（不会出机器音）');

    await cdp.eval(`window.__tts=[]`);
    await click('#nextPage');
    await sleep(1800);
    const second = await cdp.eval(`(()=>({
      src:(window._bookVoice&&(window._bookVoice.currentSrc||window._bookVoice.src))||'',
      tts:(window.__tts||[]).filter(t=>t && t.trim().length>1)
    }))()`);
    ok(/p02\.m4a\?b=3/.test(second.src), `第 2 页走 <audio> p02（${second.src.replace(/^.*\//, '')}）`);
    ok(second.tts.length === 0, '第 2 页同样不调用系统语音合成');

    console.log('== 播放失败时的兜底 ==');
    const fb = await cdp.eval(`(async()=>{
      window.__tts=[]; window.__tries=[];
      const _play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){ window.__tries.push(this.src||''); return Promise.reject(new Error('NotAllowedError')); };
      try{ readBookPage(reader.book, true); }catch(e){}
      await new Promise(r=>setTimeout(r,600));
      HTMLMediaElement.prototype.play=_play;
      return {tts:(window.__tts||[]).filter(t=>t&&t.trim().length>1), tries:window.__tries};
    })()`);
    ok(fb.tts.length === 0, '播放被拦时不回退系统 TTS（0 次机器音）');
    ok(fb.tries.length >= 2 && /[?&]b=3/.test(fb.tries[fb.tries.length - 1]) && /&r=\d+/.test(fb.tries[fb.tries.length - 1]),
      `失败后带 cache-buster 重试一次（${fb.tries.length} 次请求）`);

    console.log('== Service Worker ==');
    const sw = fs.readFileSync(path.join(R, 'sw.js'), 'utf8');
    ok(/caches\.match\(req\)/.test(sw) && !/ignoreSearch:\s*true/.test(sw), '音频缓存按完整 URL（含 ?b=3）命中，版本号能顶掉旧缓存');
    ok(/audio\\\/books/.test(sw), 'SW 仍有 audio/books 缓存优先分支');

    ok(cdp.errors.length === 0, `全程 0 个页面异常（${cdp.errors.slice(0, 2).join(' | ')}）`);
  } catch (e) {
    fail++;
    console.log('  ✗ ' + e.message);
  }
  clearTimeout(WATCH);
  try { proc.kill(); } catch (_) {}
  srv.close();
  console.log(fail ? `\n✗ ${fail} 项未通过` : '\n✅ 全部通过');
  process.exit(fail ? 1 : 0);
})();
