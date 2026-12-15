#!/usr/bin/env node
/* v133 · Sentence Building 困难模式去重回归（真实 Chrome + CDP）
 *
 *   node tools/e_build_dedupe_check.js
 *
 * 症状（用户报）：英文 Sentence Building 困难模式有重复题目。
 * 复现到的两种「重复」：
 *   ① 同一句话在一套题里出现两次 —— 上局错题被塞回复习区时，
 *      与本次新题撞了同一句（错题库里同一条还被记过多次）；
 *   ② 「看起来重复」—— 同一主语 + 同一宾语名词换个时态再出一次
 *      （I washed a shirt last week. / I wash a shirt and feed a cat.）。
 * 本脚本连续走 4 套困难题（每套都把一半题答错写进错题库），验证：
 *   1) 每套 10 题；
 *   2) 套内没有两句完全相同的句子；
 *   3) 套内没有「同主语 + 同宾语名词」的两句；
 *   4) 复习题确实进得来（否则等于把错题复习功能删了），且不和新题重复；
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
(async () => {
  const WATCH = setTimeout(() => { console.log('  ✗ 超时退出（110s）'); process.exit(1); }, 110000);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const PORT = srv.address().port, DBG = 20000 + Math.floor(Math.random() * 8000);
  const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--remote-debugging-port=' + DBG, '--user-data-dir=' + TMP + '/pl_ebuild_' + Date.now(),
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

    const sets = await cdp.eval(`(()=>{
      localStorage.clear(); Store.load();
      const out=[];
      for(let k=0;k<4;k++){
        beginSession('english','e-build','hard');
        const items=state.questions.slice();
        out.push(items.map(it=>({a:it.q.answer, rev:!!it.isReview})));
        /* 模拟真实上课：渲染即标记已出 */
        items.forEach(it=>{ if(!it.isReview){ try{ QEngine.markShown(it.q); }catch(e){} } });
        /* 一半答错 → 进错题库，下一套会作为复习题回来 */
        items.forEach((it,i)=>{ if(i%2===0){ try{ Store.addMistake('english','e-build',it.q,'wrong'); }catch(e){} } });
      }
      return out;
    })()`);

    const norm = s => String(s || '').replace(/\s*\.\s*$/, '').trim();
    const bkey = s => {
      const w = norm(s).toLowerCase().split(/\s+/);
      const i = w.findIndex(x => /^(a|an|the)$/.test(x));
      return i >= 0 && w[i + 1] ? w[0] + '|' + w[i + 1] : '';
    };
    let reviews = 0;
    sets.forEach((set, i) => {
      const sents = set.map(x => norm(x.a));
      const m = new Map(); sents.forEach(s => m.set(s, (m.get(s) || 0) + 1));
      const dup = [...m].filter(([, c]) => c > 1);
      const bm = new Map();
      sents.forEach(s => { const k = bkey(s); if (k) bm.set(k, (bm.get(k) || 0) + 1); });
      const near = [...bm].filter(([, c]) => c > 1);
      const rev = set.filter(x => x.rev).length; reviews += rev;
      ok(set.length === 10, `第 ${i + 1} 套 10 题（${set.length}）`);
      ok(dup.length === 0, `第 ${i + 1} 套没有完全相同的句子${dup.length ? '：' + dup.map(x => x[0]).join(' / ') : ''}`);
      ok(near.length === 0, `第 ${i + 1} 套没有「同主语 + 同宾语」的近似句${near.length ? '：' + near.map(x => x[0]).join(' / ') : ''}`);
      console.log(`     复习题 ${rev} 道 | ${sents.slice(0, 3).join(' / ')}`);
    });
    ok(reviews > 0, `错题复习仍然生效（4 套共 ${reviews} 道复习题）`);

    /* 跨套只查新题：复习题本来就是「重做上局错的那句」，重复是功能不是 bug */
    const all = sets.flat().filter(x => !x.rev).map(x => norm(x.a));
    ok(new Set(all).size === all.length, `4 套共 ${all.length} 道新题，跨套没有重复（${new Set(all).size} 句不同）`);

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
