#!/usr/bin/env node
/* v133 · 生词库「汉字有拼音、能判对」回归（真实 Chrome + CDP）
 *
 *   node tools/rare_zh_missing_check.js
 *
 * 症状（用户报）：在绘本里圈了「守」，生词库没有拼音，测试怎么拼都不对。
 * 根因：词典覆盖检查把云周更 / 宝可梦故事书整批豁免，这 14 个字没进 RARE_ZH_DICT；
 *      answer 取自 dict.py（空串）→ 任何输入都判错，卡片显示「拼音 —」。
 * 本脚本验证：
 *   1) 绘本全库 754 个汉字，词典里都有拼音（静态）；
 *   2) 词典缺条目时 rareZhPy 仍能从绘本拼音表拿到拼音（运行时兜底）；
 *   3) 「守」的生词卡显示 shǒu；
 *   4) 进入测试页，敲 shou + 三声 → 判对并移到「已学习」；
 *   5) 0 个页面异常。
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
  await sleep(140);
}
const key = ch => click(`#keyboard .key[data-key="${ch}"]`);
const tapTone = n => click(`#keyboard .kb-tone[data-tone="${n}"]`);
(async () => {
  const WATCH = setTimeout(() => { console.log('  ✗ 超时退出（110s）'); process.exit(1); }, 110000);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const PORT = srv.address().port, DBG = 20000 + Math.floor(Math.random() * 8000);
  const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--remote-debugging-port=' + DBG, '--user-data-dir=' + TMP + '/pl_rarez_' + Date.now(),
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

    console.log('== 静态覆盖 ==');
    const cov = await cdp.eval(`(()=>{
      const chars=new Set();
      BOOKS.filter(b=>b.lang==='zh').forEach(b=>b.pages.forEach(p=>{
        for(const ch of String(p.t||'')) if(/[\\u3400-\\u9fff]/.test(ch)) chars.add(ch);
      }));
      const miss=[...chars].filter(c=>!RARE_ZH_DICT[c] || !String(RARE_ZH_DICT[c].py||'').trim());
      return {total:chars.size, miss, shou:RARE_ZH_DICT['守']&&RARE_ZH_DICT['守'].py,
        fallback:rareZhPy('守'), pinyinTable:!!(typeof ZH_CHAR_PINYIN!=='undefined')};
    })()`);
    ok(cov.miss.length === 0, `绘本全库 ${cov.total} 个汉字都有词典拼音（缺 ${cov.miss.length}）`);
    ok(cov.shou === 'shǒu', `词典里「守」= ${cov.shou}`);
    ok(cov.fallback === 'shǒu', `rareZhPy('守') 兜底返回 shǒu（拼音表可用 ${cov.pinyinTable}）`);

    console.log('== 生词卡 ==');
    await cdp.eval(`(()=>{ localStorage.clear(); Store.load();
      Store.addRareWord('zh','守','绘本：火箭队又来了'); return true; })()`);
    await cdp.eval(`(()=>{ rareLang='zh'; rareLearned=false; openRareWords(); })()`);
    await sleep(500);
    const card = await cdp.eval(`(()=>{
      const c=document.querySelector('#rareList .rare-card[data-key="守"]')||document.querySelector('.rare-card[data-key="守"]');
      if(!c) return null;
      return {pron:(c.querySelector('.rare-pron')||{}).textContent||'', word:(c.querySelector('.rare-word')||{}).textContent||''};
    })()`);
    ok(!!card, '生词卡已渲染「守」');
    ok(card && /shǒu/.test(card.pron), `卡片显示拼音（${card && card.pron}）`);

    console.log('== 测试判分 ==');
    await click('.rare-card[data-key="守"] .rare-test');
    await sleep(500);
    ok(await cdp.eval(`!document.querySelector('#screen-rare-quiz').classList.contains('hidden')`), '进入独立测试页');
    ok(await cdp.eval(`document.querySelectorAll('#keyboard .key[data-key]').length >= 27`), '屏幕键盘已展开');
    for (const ch of ['s', 'h', 'o', 'u']) await key(ch);
    await tapTone(3);
    const typed = await cdp.eval(`document.querySelector('#rqInput').value`);
    ok(/shǒu/.test(typed), `敲 shou + 三声 → ${typed}`);
    await click('#keyboard .key[data-key="enter"]');   // 键盘弹出时「检查」在键盘上
    await sleep(500);
    const fb = await cdp.eval(`document.querySelector('#rqFeedback').textContent`);
    ok(/答对/.test(fb), `判分通过（${fb.slice(0, 20)}）`);
    ok(await cdp.eval(`(Store.rareWordsByLang('zh').find(x=>x.key==='守')||{}).learned===true`), '「守」已移到已学习');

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
