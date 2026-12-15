#!/usr/bin/env node
/* v135 回归：转文字的控制件全部并到下面那条手写工具带
 *
 * 用户诉求（2026-12-15）：
 *   ① 把上悬浮面板上的「撤销 / 前进」做到下面的悬浮面板上，上悬浮面板隐藏掉；
 *   ② 下面那条的删除键，也要能一次删掉触控笔写出来、转成文字的内容；
 *   ③ 画长横线时，转出来的还是短横线 —— 要按画多长给多长。
 *
 * 这里用真实 Chrome + CDP：点真实按钮、发真实笔事件，量真实 DOM / 像素。
 */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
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
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };

const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log(`  ✓ ${name}${extra ? '  ' + extra : ''}`); }
  else { fail++; console.log(`  ✗ ${name}${extra ? '  ' + extra : ''}`); }
}

const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.wait = new Map(); this.errors = [];
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.id && this.wait.has(m.id)) { const cb = this.wait.get(m.id); this.wait.delete(m.id); cb(m); return; }
      if (m.method === 'Runtime.exceptionThrown') this.errors.push(m.params.exceptionDetails.text || '');
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.wait.set(id, m => (m.error ? rej(new Error(m.error.message)) : res(m.result || {})));
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('页面异常: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result && r.result.value;
  }
  async shot(file) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  }
}

/* 在页面里画一笔（模拟触控笔：window 捕获阶段直接收） */
const PEN = (x1, y1, x2, y2, steps) => `(()=>{
  const send=(t,x,y)=>window.dispatchEvent(new PointerEvent(t,{pointerType:'pen',pointerId:7,isPrimary:true,
    clientX:x,clientY:y,bubbles:true,cancelable:true,buttons:t==='pointerup'?0:1}));
  send('pointerdown',${x1},${y1});
  const n=${steps || 24};
  for(let i=1;i<=n;i++){
    send('pointermove', ${x1}+(${x2}-${x1})*i/n, ${y1}+(${y2}-${y1})*i/n);
  }
  send('pointerup',${x2},${y2});
  return 1;
})()`;

(async () => {
  const WATCH = setTimeout(() => { console.log('  ✗ 超时退出（150s）'); process.exit(1); }, 150000);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const PORT = srv.address().port, DBG = 20000 + Math.floor(Math.random() * 8000);
  const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--remote-debugging-port=' + DBG, '--user-data-dir=' + TMP + '/pl_v135_' + Date.now(),
    '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required',
    '--window-size=1024,768', 'about:blank'], { stdio: 'ignore' });

  let cdp;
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

    console.log('== ① 上方悬浮面板消失，控制件在工具带上 ==');
    const dom = await cdp.eval(`(()=>{
      const bar=document.querySelector('.ink-tools');
      const q=s=>bar?bar.querySelector(s):null;
      return {
        mini:!!document.querySelector('.scribble-mini'),
        symsPanel:!!document.querySelector('.scribble-syms'),
        inBar:['.ink-txt-undo','.ink-txt-redo','.ink-shape','.ink-symtoggle','.ink-clear','.ink-scribble-toggle']
          .map(s=>({s,has:!!q(s)})),
        strip:!!document.querySelector('.ink-syms')
      };
    })()`);
    ok('页面里已经没有 .scribble-mini（旧的上悬浮面板）', !dom.mini);
    ok('旧的符号面板 .scribble-syms 也没有了', !dom.symsPanel);
    ok('四个控件都在 .ink-tools 里', dom.inBar.every(x => x.has),
      dom.inBar.filter(x => !x.has).map(x => x.s).join(',') || '全在');
    ok('符号条 .ink-syms 独立成一条（挂在工具带上沿）', dom.strip);

    const css = fs.readFileSync(path.join(ROOT, 'css/styles.css'), 'utf8');
    ok('CSS 里没有 .scribble-mini 规则残留', !/\.scribble-mini\s*\{/.test(css));
    ok('工具带上的转文字那组只在开启时出现',
      /\.ink-tools \.ink-txt-only\{display:none;\}/.test(css) &&
      /\.ink-tools\.ink-txt-on \.ink-txt-only\{[^}]*display:inline-flex/.test(css));

    console.log('== ② 进答题页：转文字那组按钮露出 ==');
    await cdp.eval(`(()=>{ localStorage.clear(); Store.load(); beginSession('math','m-family-hard','hard'); return 1; })()`);
    await sleep(900);
    const vis = await cdp.eval(`(()=>{
      const bar=document.querySelector('.ink-tools');
      const d=s=>{ const el=bar.querySelector(s); return el?getComputedStyle(el).display:'none'; };
      return { on:bar.classList.contains('ink-txt-on'), undo:d('.ink-txt-undo'), redo:d('.ink-txt-redo'),
               shape:d('.ink-shape'), sym:d('.ink-symtoggle') };
    })()`);
    ok('工具带挂了 ink-txt-on', vis.on);
    ok('撤销/前进/形状/符号四个按钮都露出来了',
      [vis.undo, vis.redo, vis.shape, vis.sym].every(x => x !== 'none'),
      JSON.stringify(vis));

    console.log('== ③ 撤销 / 前进 真的能回退转出来的字 ==');
    const undoFlow = await cdp.eval(`(async()=>{
      const q=s=>document.querySelector(s);
      const txt=()=>{ const p=q('.scribble-surface'); return (p.textContent||'').replace(/\\u200b/g,'').trim(); };
      ScribbleText.insertSymbol('7');
      await new Promise(r=>setTimeout(r,500));
      const a=txt();
      const u=q('.ink-tools .ink-txt-undo'), r=q('.ink-tools .ink-txt-redo');
      const before={u:u.disabled,r:r.disabled};
      u.click();
      await new Promise(r=>setTimeout(r,120));
      const b=txt();
      const mid={u:u.disabled,r:r.disabled};
      r.click();
      await new Promise(r=>setTimeout(r,120));
      const c=txt();
      return {a,b,c,before,mid};
    })()`);
    ok('先写下一个 7', undoFlow.a === '7', `"${undoFlow.a}"`);
    ok('点「撤销」→ 文字回退掉', undoFlow.b === '', `"${undoFlow.b}"`);
    ok('撤销后「撤销」置灰、「前进」可点', undoFlow.mid.u === true && undoFlow.mid.r === false);
    ok('点「前进」→ 字又回来', undoFlow.c === '7', `"${undoFlow.c}"`);

    console.log('== ④ 删除键一次清掉「笔迹 + 转出来的字」 ==');
    const clearFlow = await cdp.eval(`(async()=>{
      const q=s=>document.querySelector(s);
      const txt=()=>{ const p=q('.scribble-surface'); return (p.textContent||'').replace(/\\u200b/g,'').trim(); };
      ScribbleText.insertSymbol('9');
      ScribbleText.insertSymbol('+');
      await new Promise(r=>setTimeout(r,500));
      const before={txt:txt(), n:PencilInk.strokeCount()};
      q('.ink-tools .ink-clear').click();
      await new Promise(r=>setTimeout(r,300));
      return {before, after:{txt:txt(), n:PencilInk.strokeCount()}};
    })()`);
    ok('清空前有字', clearFlow.before.txt.length > 0, `"${clearFlow.before.txt}"`);
    ok('删除键 → 转出来的字清干净', clearFlow.after.txt === '', `"${clearFlow.after.txt}"`);
    ok('删除键 → 画布笔迹也清干净', clearFlow.after.n === 0, `n=${clearFlow.after.n}`);

    console.log('== ⑤ 长横线按长度给「——」，短横仍是「−」 ==');
    const cls = await cdp.eval(`(()=>{
      const P=(a,b,c,d)=>({pts:[{x:a,y:b},{x:(a+c)/2,y:(b+d)/2},{x:c,y:d}]});
      return {
        short:ScribbleText.classify([P(100,200,240,200)]),
        mid:ScribbleText.classify([P(100,200,300,200)]),
        long:ScribbleText.classify([P(60,300,420,300)]),
        unit:(window.GlyphRec&&GlyphRec.dashFor)?GlyphRec.dashFor(300,96):null
      };
    })()`);
    ok('140px 横线仍是减号 −', cls.short === '−', `"${cls.short}"`);
    ok('200px 横线 → ——', cls.mid === '——', `"${cls.mid}"`);
    ok('360px 横线 → 按字宽给 4 个破折号', cls.long === '————', `"${cls.long}"`);
    ok('dashFor 与字号挂钩（300px @96 → 3 个）', cls.unit === '———', `"${cls.unit}"`);

    console.log('== ⑥ 真画一笔长横线（形状模式）→ 纸上落下长横 ==');
    const drew = await cdp.eval(`(async()=>{
      const q=s=>document.querySelector(s);
      const txt=()=>{ const p=q('.scribble-surface'); return (p.textContent||'').replace(/\\u200b/g,'').trim(); };
      ScribbleText.setShapeMode(true);
      await new Promise(r=>setTimeout(r,120));
      ${PEN(120, 520, 420, 520, 30)}
      await new Promise(r=>setTimeout(r,900));
      const long=txt();
      ScribbleText.clearAll();
      await new Promise(r=>setTimeout(r,200));
      ${PEN(120, 520, 250, 520, 18)}
      await new Promise(r=>setTimeout(r,900));
      const short=txt();
      ScribbleText.setShapeMode(false);
      return {long, short, strokes:PencilInk.strokeCount()};
    })()`);
    ok('画 300px 长横 → 纸上是一串破折号', /—{2,}/.test(drew.long), `"${drew.long}"`);
    ok('画 130px 短横 → 纸上仍是减号', drew.short === '−', `"${drew.short}"`);
    ok('认出来的符号不吃掉笔迹（回删干净）', drew.strokes === 0, `n=${drew.strokes}`);
    await cdp.shot(TMP + '/v135_long_dash.png');

    console.log('== ⑦ 符号条还能展开、点一个符号能落字 ==');
    const symFlow = await cdp.eval(`(async()=>{
      const q=s=>document.querySelector(s);
      const strip=q('.ink-syms'), tg=q('.ink-tools .ink-symtoggle');
      const hidden0=strip.classList.contains('hidden');
      tg.click();
      await new Promise(r=>setTimeout(r,250));
      const shown=!strip.classList.contains('hidden');
      const r=strip.getBoundingClientRect(), bar=q('.ink-tools').getBoundingClientRect();
      const varH=getComputedStyle(document.documentElement).getPropertyValue('--scribble-h').trim();
      const sym=strip.querySelector('.ink-sym[data-s="÷"]');
      sym.click();
      await new Promise(r=>setTimeout(r,300));
      const txt=(q('.scribble-surface').textContent||'').replace(/\\u200b/g,'').trim();
      const syms=[...strip.querySelectorAll('.ink-sym')].map(b=>b.getAttribute('data-s'));
      tg.click();
      await new Promise(r=>setTimeout(r,250));
      const hiddenAgain=strip.classList.contains('hidden');
      const varH2=getComputedStyle(document.documentElement).getPropertyValue('--scribble-h').trim();
      return {hidden0, shown, gap:Math.round(bar.top-r.bottom), varH, txt, syms, hiddenAgain, varH2,
              overlaps: r.bottom > bar.top};
    })()`);
    ok('默认收起', symFlow.hidden0);
    ok('点 ± 展开', symFlow.shown && !symFlow.overlaps, `与工具条间距 ${symFlow.gap}px`);
    ok('展开高度写进 --scribble-h', parseInt(symFlow.varH, 10) > 20, symFlow.varH);
    ok('符号条里有长横线 —', symFlow.syms.indexOf('—') >= 0, symFlow.syms.join(''));
    ok('点 ÷ 能落字', symFlow.txt.indexOf('÷') >= 0, `"${symFlow.txt}"`);
    ok('再点 ± 收起，留位归零', symFlow.hiddenAgain && parseInt(symFlow.varH2, 10) === 0, symFlow.varH2);
    await cdp.shot(TMP + '/v135_syms_open.png');

    console.log('== ⑧ 关掉转文字：那组按钮要让开 ==');
    const offFlow = await cdp.eval(`(async()=>{
      const q=s=>document.querySelector(s);
      const tg=q('.ink-tools .ink-scribble-toggle');
      tg.click();
      await new Promise(r=>setTimeout(r,300));
      const bar=q('.ink-tools');
      const d=s=>{ const el=bar.querySelector(s); return el?getComputedStyle(el).display:'none'; };
      const res={on:bar.classList.contains('ink-txt-on'), undo:d('.ink-txt-undo'), shape:d('.ink-shape'),
                 strip:q('.ink-syms').classList.contains('hidden'), h:Math.round(bar.getBoundingClientRect().height)};
      tg.click();
      await new Promise(r=>setTimeout(r,300));
      res.backOn=bar.classList.contains('ink-txt-on');
      return res;
    })()`);
    ok('关掉后 ink-txt-on 摘掉', !offFlow.on);
    ok('撤销/形状按钮隐藏', offFlow.undo === 'none' && offFlow.shape === 'none');
    ok('符号条一并收起', offFlow.strip);
    ok('重新打开后回来', offFlow.backOn);

    ok(cdp.errors.length === 0, `全程 0 个页面异常（${cdp.errors.slice(0, 2).join(' | ')}）`);
  } catch (e) {
    fail++;
    console.log('  ✗ ' + e.message);
  }
  clearTimeout(WATCH);
  try { proc.kill('SIGKILL'); } catch (_) { }
  srv.close();
  console.log(fail ? `\n✗ ${fail} 项未通过` : '\n✅ 全部通过');
  process.exit(fail ? 1 : 0);
})();
