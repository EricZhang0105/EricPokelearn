#!/usr/bin/env node
/* v133 · Fact Family「Speed」题库回归（真实 Chrome + CDP）
 *
 *   node tools/fact_family_speed_check.js
 *
 * 症状（用户报）：十以内加法 speed 模式，题目都是 1+0、2+0 这样的。
 * 根因：速算档只有 9 个家族 / 29 组四式，两套题就见底；
 *      引擎「绝不重做已出题」→ 最后只剩最不起眼的 1+0 / 2+0 零组可挑。
 * 本脚本验证：
 *   1) 速算档只出 5–10 的家族，没有 0+数 / 数+0；
 *   2) 一套 10 题、题面完整（不会出现「2 + □ = 6 = ?」双重等号）；
 *   3) 缺数题（2 + □ = 6）答案正确、选项里含正确数；
 *   4) 把题库刷穿（全部标已见）之后，仍能凑满 10 道、且不是零组凑数；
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
    '--remote-debugging-port=' + DBG, '--user-data-dir=' + TMP + '/pl_ff_' + Date.now(),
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

    console.log('== 连续 5 套速算 ==');
    const sets = await cdp.eval(`(()=>{
      localStorage.clear(); Store.load();
      const out=[];
      for(let k=0;k<5;k++){
        beginSession('math','m-family-hard','hard');
        const qs=state.questions.map(it=>it.q);
        out.push(qs.map(q=>({
          n:q.family&&q.family.n, variant:q.family&&q.family.variant,
          items:(q.items||[]).map(x=>({txt:x.txt,ans:x.answer,opts:x.options,sol:x.sol||''}))
        })));
        /* 模拟真实上课：每题渲染即标记已出 */
        state.questions.forEach(it=>{ try{ QEngine.markShown(it.q); }catch(e){} });
      }
      return out;
    })()`);
    sets.forEach((qs, i) => {
      ok(qs.length === 10, `第 ${i + 1} 套 10 题（${qs.length}）`);
      const bad = qs.filter(q => !q.n || q.n < 5 || q.n > 10);
      ok(bad.length === 0, `第 ${i + 1} 套家族都在 5–10（异常 ${bad.length}）`);
      const zero = qs.flatMap(q => q.items).filter(it => /^0 \+ | \+ 0$/.test(it.txt));
      ok(zero.length === 0, `第 ${i + 1} 套没有 0+数 / 数+0（${zero.length}）`);
      const size = qs.every(q => q.items.length === 2 || q.items.length === 4);
      ok(size, `第 ${i + 1} 套每题 2/4 个子式`);
      const sorted = qs.every(q => q.items.every(it => it.opts.includes(it.ans)));
      ok(sorted, `第 ${i + 1} 套每个子式选项都含正确答案`);
    });

    console.log('== 题面渲染 ==');
    const dom = await cdp.eval(`(()=>{
      const cards=[...document.querySelectorAll('#questionArea .ff-card')];
      return cards.map(c=>({
        q:(c.querySelector('.ff-q')||{}).textContent||'',
        opts:c.querySelectorAll('.ff-opt').length
      }));
    })()`);
    ok(dom.length >= 2, `当前这题渲染出 ${dom.length} 个子式`);
    ok(dom.every(x => (x.q.match(/=/g) || []).length <= 1), `题面最多一个等号：${dom.map(x => x.q.trim()).join(' / ')}`);
    ok(dom.every(x => x.opts >= 2), '每个子式都有可点的数字选项');

    console.log('== 缺数题的答案与解题卡 ==');
    const part = await cdp.eval(`(()=>{
      const qs=[]; for(let i=0;i<12;i++) qs.push(...FactFamily.genFamily(10,{level:4,spread:0}));
      const p=qs.find(q=>q.family.variant==='parts');
      if(!p) return null;
      return {sub:p.sub, items:p.items.map(x=>({txt:x.txt,ans:x.answer,sol:x.sol})),
        say:p.speak.text};
    })()`);
    ok(!!part, '能生成缺数题');
    if (part) {
      const allRight = part.items.every(it => {
        const m = /^(\d+) ([+−]) □ = (\d+)$/.exec(it.txt);
        if (!m) return true;
        const a = +m[1], op = m[2], r = +m[3];
        return String(op === '+' ? r - a : a - r) === String(it.ans);
      });
      ok(allRight, `缺数题答案正确：${part.items.map(x => x.txt + '→' + x.ans).join('，')}`);
      ok(part.items.every(x => x.sol && !/□/.test(x.sol)), '每题都有完整算式（解题卡不再拼出「… = 6 = 4」）');
      ok(!/□/.test(part.say.replace(/what/g, '')), '朗读文本把 □ 读成 what');
    }

    console.log('== 刷穿题库后仍凑满 10 题 ==');
    const burned = await cdp.eval(`(()=>{
      /* 把 5–10 家族、两种变体的全部组合都标成已见（模拟连续刷了很多套） */
      const fake=(n,a,b,variant)=>FactFamily.makeFamily(n,[a,b],'hard',variant);
      let seen=0;
      for(let n=5;n<=10;n++) for(let a=0;a<=Math.floor(n/2);a++){
        const b=n-a; if(a===0) continue;
        ['facts','parts'].forEach(v=>{ try{ QEngine.markShown(fake(n,a,b,v)); seen++; }catch(e){} });
      }
      beginSession('math','m-family-hard','hard');
      return {seen, n:state.questions.length, fams:state.questions.map(it=>it.q.family.n),
        zero:state.questions.flatMap(it=>it.q.items).filter(it=>/^0 \\+ | \\+ 0$/.test(it.txt)).length};
    })()`);
    ok(burned.n === 10, `题库刷穿后仍出 10 题（${burned.n} / 已标 ${burned.seen} 种组合）`);
    ok(burned.zero === 0, '刷穿后也没有拿零组凑数（0+数）');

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
