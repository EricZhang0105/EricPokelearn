#!/usr/bin/env node
/* v134 · 底部工具带 / 横屏四式布局回归（真实 Chrome + CDP + 截图）
 *
 *   node tools/landscape_bar_check.js
 *
 * 用户报（横屏平板）：「10 以内 speed 第四张卡底部 671，手写工具条横在卡片中间」。
 * 根因两条：
 *   ① .ink-tools 用 left:50% + translateX(-50%) 居中 → fixed 元素收缩宽度只到视口一半
 *      （512px），内容折成两行、高 115px；#screen-lesson 却只写死预留 86px。
 *   ② 转文字面板固定吊在右上角，1024×768 下正好盖住题头「Fact family · speed」。
 * 本脚本断言：
 *   A) 横屏 1024×768 工具条单行（高 ≤ 72），--ink-bar-h / --scribble-h 与实测一致；
 *   B) 横屏四式首屏 4 张卡全部落在工具带之上（不遮），答题出解题卡后仍不遮；
 *   C) 转文字面板不再覆盖题头（横屏）；
 *   D) 图解档（卡更高）虽有滚动，滚到底时没有卡被工具带压住；
 *   E) iPhone 竖屏工具条 ≤ 120px（旧代码折三行 166px），底部留位 ≥ 工具条高；
 *   F) 全程 0 个页面异常。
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
  async shot(file) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  }
}
/* 一次量清：两条固定工具条、工具带上沿、哪些卡 / 控件落在带内 */
const MEASURE = `(()=>{
  const rr=el=>{ if(!el) return null; const b=el.getBoundingClientRect();
    return {t:Math.round(b.top),b:Math.round(b.bottom),l:Math.round(b.left),r:Math.round(b.right),w:Math.round(b.width),h:Math.round(b.height)}; };
  const barEl=document.querySelector('.ink-tools'), symEl=document.querySelector('.ink-syms');
  const bar=rr(barEl), mini=symEl&&!symEl.classList.contains('hidden')?rr(symEl):null;
  const bandTop=Math.min(bar?bar.t:1e9, mini?mini.t:1e9);
  const cards=[...document.querySelectorAll('#questionArea .ff-card')].map(rr);
  const ctrls=[...document.querySelectorAll('#questionArea .ff-opt,#questionArea .check-btn,#questionArea .option-btn')];
  const de=document.documentElement;
  return {
    vw:innerWidth, vh:innerHeight,
    bar, mini, bandTop,
    barVar:getComputedStyle(de).getPropertyValue('--ink-bar-h').trim(),
    miniVar:getComputedStyle(de).getPropertyValue('--scribble-h').trim(),
    secPad:parseInt(getComputedStyle(document.getElementById('screen-lesson')).paddingBottom,10)||0,
    cards, cardCount:cards.length,
    covered:cards.map((c,i)=>[i,c]).filter(([i,c])=>c.b>bandTop&&c.t<innerHeight).map(([i,c])=>'card'+i+'(b='+c.b+')'),
    overCtrls:ctrls.filter(c=>{const b=c.getBoundingClientRect();return b.bottom>bandTop&&b.top<innerHeight;}).length,
    prompt:rr(document.querySelector('#questionArea .q-prompt')),
    panelGone:!document.querySelector('.scribble-mini'),
    miniOverPrompt:(function(){ const p=rr(document.querySelector('#questionArea .q-prompt'));
      return !!(mini&&p&&mini.l<p.r&&p.l<mini.r&&mini.t<p.b&&p.t<mini.b); })(),
    slack:de.scrollHeight-de.clientHeight, scrollY:Math.round(scrollY)
  };
})()`;

(async () => {
  const WATCH = setTimeout(() => { console.log('  ✗ 超时退出（140s）'); process.exit(1); }, 140000);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const PORT = srv.address().port, DBG = 20000 + Math.floor(Math.random() * 8000);
  const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--remote-debugging-port=' + DBG, '--user-data-dir=' + TMP + '/pl_lbc_' + Date.now(),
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

    /* ---------- A/B/C：横屏速算档 ---------- */
    console.log('== 横屏 1024×768 · 速算档（m-family-hard） ==');
    /* 速算档会按几率出「缺数版」（只有两式）或「四式版」（四张卡）。四式版纵向压力更大，
       所以这里先连抽到四式版再断言，避免断言跟着题型随机抖。 */
    const drew4 = await cdp.eval(`(()=>{
      localStorage.clear(); Store.load();
      for(let i=0;i<10;i++){
        beginSession('math','m-family-hard','hard');
        if(document.querySelectorAll('#questionArea .ff-card').length===4) return i+1;
      }
      return 0;
    })()`);
    await sleep(900);
    ok(drew4 > 0, `抽到四式版（第 ${drew4} 次组题，缺数版只有两式是正常的）`);
    const h0 = await cdp.eval(MEASURE);
    ok(h0.bar && h0.bar.h <= 72, `工具条单行：高 ${h0.bar && h0.bar.h}px（旧代码固定定位收缩成 512px 宽 → 折两行 115px）`);
    ok(h0.bar && h0.bar.w > 600, `工具条按内容展开：宽 ${h0.bar && h0.bar.w}px`);
    ok(h0.barVar === (h0.bar.h + 'px'), `--ink-bar-h 与实测一致（${h0.barVar} / ${h0.bar.h}px）`);
    ok(h0.miniVar === (h0.mini ? h0.mini.h + 'px' : '0px'), `--scribble-h 与实测一致（${h0.miniVar} / ${h0.mini ? h0.mini.h : 0}px）`);
    ok(h0.secPad >= (h0.bar.h + (h0.mini ? h0.mini.h : 0)), `底部留位够两层工具带（pad ${h0.secPad} ≥ ${h0.bar.h}+${h0.mini ? h0.mini.h : 0}）`);
    ok(h0.cardCount === 4, `四式同屏 4 张卡（${h0.cardCount}）`);
    ok(h0.covered.length === 0, `首屏 4 张卡都在工具带之上（带沿 ${h0.bandTop}，末排 b=${h0.cards.length ? h0.cards[h0.cards.length - 1].b : '-'}）`);
    ok(h0.overCtrls === 0, `没有选项按钮落在工具带内（${h0.overCtrls}）`);
    ok(h0.panelGone, '上方那块悬浮面板已经不存在（控制件全在底部工具带）');
    await cdp.shot(TMP + '/lbc_land_hard.png');

    /* ---------- B2：答题出解题卡后仍不遮 ---------- */
    console.log('== 答题后（点错选项 → 解题卡 + 汇总卡） ==');
    await cdp.eval(`(()=>{
      const card=document.querySelector('#questionArea .ff-card');
      const opts=[...card.querySelectorAll('.ff-opt')];
      const ans=String(state.questions[0].q.items[0].answer);
      (opts.find(o=>o.textContent.trim()!==ans)||opts[0]).click();
      return 1;
    })()`);
    await sleep(1200);
    const h1 = await cdp.eval(MEASURE);
    ok(h1.covered.length === 0, `解题卡撑高后仍不遮（带沿 ${h1.bandTop}，末排 b=${h1.cards[h1.cards.length - 1].b}）`);
    ok(h1.overCtrls === 0, `答题后选项按钮也没被压住（${h1.overCtrls}）`);
    await cdp.shot(TMP + '/lbc_land_answered.png');

    /* ---------- D：图解档滚到底 ---------- */
    console.log('== 横屏 1024×768 · 图解档（m-family-easy，卡更高需要滚动） ==');
    await cdp.eval(`(()=>{ localStorage.clear(); Store.load(); beginSession('math','m-family-easy','easy'); return 1; })()`);
    await sleep(900);
    const e0 = await cdp.eval(MEASURE);
    ok(e0.panelGone, '图解档同样没有上方悬浮面板');
    await cdp.eval(`(()=>{ window.scrollTo(0, document.documentElement.scrollHeight); return 1; })()`);
    await sleep(400);
    const e1 = await cdp.eval(MEASURE);
    ok(e0.slack > 0, `图解档确实可滚动（slack ${e0.slack}px）`);
    ok(e1.covered.length === 0, `滚到底没有卡被工具带压住（带沿 ${e1.bandTop}）`);
    await cdp.shot(TMP + '/lbc_land_easy_bottom.png');

    /* ---------- E：iPhone 竖屏 ---------- */
    console.log('== iPhone 竖屏 390×844 ==');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await sleep(700);
    await cdp.eval(`(()=>{ localStorage.clear(); Store.load(); beginSession('math','m-family-hard','hard'); return 1; })()`);
    await sleep(900);
    const p0 = await cdp.eval(MEASURE);
    ok(p0.bar.h <= 120, `手机竖屏工具条 ≤ 120px（实测 ${p0.bar.h}px，旧代码 166px）`);
    ok(p0.barVar === (p0.bar.h + 'px'), `竖屏 --ink-bar-h 同步（${p0.barVar}）`);
    ok(p0.secPad >= p0.bar.h, `竖屏底部留位 ≥ 工具条高（pad ${p0.secPad} ≥ ${p0.bar.h}）`);
    ok(p0.bar.w <= p0.vw, `工具条不超出视口（${p0.bar.w} ≤ ${p0.vw}）`);
    await cdp.shot(TMP + '/lbc_phone_portrait.png');

    /* ---------- iPad 竖屏不回归 ---------- */
    console.log('== iPad 竖屏 768×1024 ==');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 768, height: 1024, deviceScaleFactor: 1, mobile: true });
    await sleep(700);
    await cdp.eval(`(()=>{ localStorage.clear(); Store.load(); beginSession('math','m-family-hard','hard'); return 1; })()`);
    await sleep(900);
    const t0 = await cdp.eval(MEASURE);
    /* v135：工具带上多了撤销/前进/形状/符号/删除五个控件，768 宽要两行（约 115px）；
       但原来吊在右上角那块面板（约 130px）整个没了，首屏反而更空。 */
    ok(t0.bar.h <= 120, `iPad 竖屏工具条两行内（${t0.bar.h}px ≤ 120）`);
    ok(t0.cards[t0.cards.length - 1].b <= t0.bar.t,
      `iPad 竖屏四张卡不被底部工具条压住（末排 b=${t0.cards[t0.cards.length - 1].b} ≤ ${t0.bar.t}）`);
    ok(t0.panelGone, 'iPad 竖屏同样没有上方悬浮面板');
    await cdp.shot(TMP + '/lbc_ipad_portrait.png');

    ok(cdp.errors.length === 0, `全程 0 个页面异常（${cdp.errors.slice(0, 2).join(' | ')}）`);
  } catch (e) {
    fail++;
    console.log('  ✗ ' + e.message);
  }
  clearTimeout(WATCH);
  try { proc.kill('SIGKILL'); } catch (_) {}
  srv.close();
  console.log(fail ? `\n✗ ${fail} 项未通过` : '\n✅ 全部通过');
  process.exit(fail ? 1 : 0);
})();
