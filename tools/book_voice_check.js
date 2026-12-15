#!/usr/bin/env node
/* v129 · 绘本自动播报改「预生成神经语音」的真机验证（真实 Chrome + CDP）
 *
 *   node tools/book_voice_check.js
 *
 * 验证的事（静态断言测不出来）：
 *   1) js/book-audio.js 清单与 BOOKS 对得上，路径约定能拼出来
 *   2) 打开一本书，会把该页音频真的拉下来（200 + audio/mp4），不是拼错路径 404
 *   3) 点「再读一遍」→ 播的是文件（currentTime 在走），而 speechSynthesis 一次都没被调用
 *   4) 翻页后播的是下一页文件（p02），不是上一页
 *   5) 清单里没有的书仍然回退 TTS（不会变哑）——把清单临时删一本模拟云端新书
 *   6) 全程 0 个未捕获异常 / console error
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
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };

let fail = 0;
const ok = (c, m) => { if (c) console.log('  ✓ ' + m); else { fail++; console.log('  ✗ ' + m); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* 记录被请求过的音频路径，用来断言「真的去拿文件了」 */
const hits = [];
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  if (p.startsWith('/audio/books/')) hits.push(p);
  const f = path.join(R, p);
  if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  const stat = fs.statSync(f);
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Content-Length': stat.size });
  fs.createReadStream(f).pipe(res);
});

class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.wait = new Map(); this.events = [];
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.id && this.wait.has(m.id)) { const cb = this.wait.get(m.id); this.wait.delete(m.id); cb(m); }
      else if (m.method) this.events.push(m);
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
    if (r.exceptionDetails) throw new Error('页面异常: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result && r.result.value;
  }
}

let cdp;
async function click(sel) {
  const c = await cdp.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});
    if(!e) return null; const r=e.getBoundingClientRect(); return {x:r.left+r.width/2, y:r.top+r.height/2};})()`);
  if (!c) throw new Error('找不到元素 ' + sel);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
    await cdp.send('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1, pointerType: 'mouse' });
  await sleep(160);
}

(async () => {
  const WATCH = setTimeout(() => { console.log('  ✗ 超时退出（100s）'); process.exit(1); }, 100000);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const PORT = srv.address().port, DBG = 26000 + Math.floor(Math.random() * 6000);
  const profile = TMP + '/pl_bv_' + Date.now();
  const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--remote-debugging-port=' + DBG, '--user-data-dir=' + profile,
    '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required',
    '--window-size=1024,768', 'about:blank'], { stdio: 'ignore' });

  try {
    let ver = null;
    for (let i = 0; i < 60 && !ver; i++) {
      try { ver = await (await fetch(`http://127.0.0.1:${DBG}/json/version`)).json(); } catch (_) { await sleep(200); }
    }
    if (!ver) throw new Error('Chrome 调试端口未就绪');
    const tab = await (await fetch(`http://127.0.0.1:${DBG}/json/new?url=about:blank`, { method: 'PUT' })).json();
    cdp = new CDP(new WebSocket(tab.webSocketDebuggerUrl));
    await new Promise((res, rej) => {
      if (cdp.ws.readyState === 1) return res();
      cdp.ws.addEventListener('open', res, { once: true });
      cdp.ws.addEventListener('error', () => rej(new Error('WS 连接失败')), { once: true });
      setTimeout(() => rej(new Error('WS 连接超时')), 8000);
    });
    await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Log.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html` });
    await sleep(2600);

    console.log('== 清单与书库一致 ==');
    const info = await cdp.eval(`(()=>{
      if(typeof BOOK_AUDIO==='undefined' || typeof BOOKS==='undefined') return 'app 未就绪';
      const ids=Object.keys(BOOK_AUDIO.books);
      const missing=BOOKS.filter(b=>!BOOK_AUDIO.books[b.id]).map(b=>b.id);
      const badCount=BOOKS.filter(b=>BOOK_AUDIO.books[b.id] && BOOK_AUDIO.books[b.id]!==b.pages.length).map(b=>b.id);
      return {books:BOOKS.length, listed:ids.length, missing, badCount, ext:BOOK_AUDIO.ext, ver:BOOK_AUDIO.ver};
    })()`);
    ok(typeof info === 'object', `App 已就绪（${JSON.stringify(info).slice(0, 120)}）`);
    ok(info.listed > 0 && info.badCount.length === 0, `清单 ${info.listed}/${info.books} 本，页数全部对得上`);
    ok(info.ext === 'm4a' && /^b=\d+$/.test(info.ver), `格式 m4a / 版本参数 ${info.ver}`);

    const bookId = 'zh-k1-2026w46-1';
    const expectPrefix = `/audio/books/${bookId}/p01.${info.ext}`;

    console.log('== 打开书：真的去拉音频文件 ==');
    await cdp.eval(`(()=>{ try{localStorage.removeItem('pokelearn_v1');}catch(e){} Store.load(); openBook(${JSON.stringify(bookId)}); return 1; })()`);
    await sleep(1200);
    const p01 = hits.filter(h => h === expectPrefix || h.endsWith(`/${bookId}/p01.${info.ext}`));
    ok(p01.length > 0, `请求了 ${bookId} 第 1 页音频（${p01[0] || '无'}）`);

    console.log('== 点「再读一遍」：播文件，不走 TTS ==');
    /* 把 TTS 出口钉住：一旦走了 speechSynthesis 就能抓到 */
    await cdp.eval(`(()=>{ window.__tts=0; const sp=window.speechSynthesis;
      if(sp){ const orig=sp.speak.bind(sp); sp.speak=(u)=>{ window.__tts++; return orig(u); }; }
      window.__stacks=[];
      if(sp){ const orig2=sp.speak; sp.speak=function(u){ window.__tts++; (window.__ttsTexts=window.__ttsTexts||[]).push(String(u&&u.text||'')); window.__stacks.push(String(new Error().stack).split(String.fromCharCode(10)).slice(1,4).join(' | ')); return orig2.apply(sp, arguments); }; }
      window.__played=[]; const P=window.Audio.prototype.play;
      Audio.prototype.play=function(){ window.__played.push(this.src); return P.apply(this, arguments); };
      return 1; })()`);
    await click('#readAloud');
    await sleep(900);
    const st = await cdp.eval(`(()=>{ const a=window.__bookVoice||_bookVoice; return {
      has:!!a, src:a?a.src:'', t:a?Number(a.currentTime||0):0, paused:a?a.paused:true,
      tts:window.__tts, played:window.__played.map(s=>s.split('/').slice(-2).join('/')) };})()`);
    ok(st.has && /audio\/books/.test(st.src), `播放的是音频文件（${st.src.split('/').slice(-2).join('/')}）`);
    ok(st.t > 0 && !st.paused, `音频确实在播（currentTime=${st.t.toFixed(2)}s，paused=${st.paused}）`);
    /* 首次触摸时 App 会用 speechSynthesis 播一个空格「热身」以解锁 iOS 音频，
       那不是绘本朗读；这里只断言「没有一句正文被交给 TTS」。 */
    const vocab = await cdp.eval('(window.__ttsTexts||[]).filter(t=>t.replace(/\\s/g,\'\').length>0)');
    ok(vocab.length === 0, `正文没有一句走 TTS（TTS 调用 ${st.tts} 次，全是解锁热身：${JSON.stringify(vocab).slice(0, 80)}）`);

    console.log('== 翻页：换成下一页文件 ==');
    await cdp.eval(`(()=>{ window.__bookVoice && window.__bookVoice.pause(); turnPage(1); return 1; })()`);
    await sleep(1000);
    const st2 = await cdp.eval(`(()=>{ const a=_bookVoice; return {src:a?a.src:'', t:a?Number(a.currentTime||0):0}; })()`);
    ok(/p02\./.test(st2.src), `翻页后播第 2 页（${st2.src.split('/').slice(-2).join('/')}）`);
    ok(st2.t > 0, `第 2 页音频也在播（currentTime=${st2.t.toFixed(2)}s）`);

    console.log('== 清单外的书（云端新书）回退 TTS，不会变哑 ==');
    const fb = await cdp.eval(`(()=>{ const id='zh-k1-2026w46-1'; const save=BOOK_AUDIO.books[id];
      delete BOOK_AUDIO.books[id]; window.__tts=0;
      reader.page=0; readBookPage(reader.book);
      if(save) BOOK_AUDIO.books[id]=save;
      return window.__tts; })()`);
    await sleep(900);                       // TTS 可能要等一次 voiceschanged（600ms）才真播
    const fbAfter = await cdp.eval('window.__tts');
    ok(fbAfter > fb, `缺音频的书回退到 TTS（speak 调用 ${fbAfter} 次）`);

    console.log('== 全程无异常 ==');
    const errs = cdp.events.filter(e => e.method === 'Runtime.exceptionThrown' ||
      (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'));
    ok(errs.length === 0, `0 个未捕获异常 / console error（实际 ${errs.length}）`);
    if (errs.length) console.log('    ' + JSON.stringify(errs.slice(0, 3)).slice(0, 700));
  } catch (e) {
    fail++; console.log('  ✗ 运行失败: ' + e.message);
  } finally {
    try { cdp && cdp.ws.close(); } catch (_) {}
    try { proc.kill('SIGKILL'); } catch (_) {}
    srv.close();
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (_) {}
  }
  clearTimeout(WATCH);
  console.log(fail ? `\n✗ ${fail} 处失败` : '\n✅ 绘本朗读语音：全部通过');
  process.exit(fail ? 1 : 0);
})();
