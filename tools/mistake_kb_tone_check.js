#!/usr/bin/env node
/* v131 · 错题库打字题「拼音四声键」真机验证（真实 Chrome + CDP）
 *
 *   node tools/mistake_kb_tone_check.js
 *
 * 场景：孩子从生词库测试答错 → 题目带着正确答案（māo）进了错题库 → 在错题库里点
 * 「Practice again」，题目区出现打字题 + 屏幕键盘。验证：
 *   1) 拼音错题：键盘自动展开且带 4 个声调键 + ü 键（和生词测试同一套键盘）
 *   2) 敲 mao 再点 ˉ → māo；改点 ˇ → mǎo（同音节重标，不叠加）
 *   3) 点 ˇ 标成 mǎo 后改回 ˉ 再 Check → 判对、该错题从错题库移除
 *   4) 键盘收起再打开（题目区的开关）→ 声调键还在（参数记在输入框上）
 *   5) 输入框不被键盘遮住（多一排声调键后仍成立）
 *   6) 英文拼写错题：键盘没有声调行，提示文案保持原样（不给英文题添乱）
 *   7) 全流程 0 个未捕获异常 / console error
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
    if (r.exceptionDetails) throw new Error('页面异常: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result && r.result.value;
  }
}
let cdp;
async function click(sel) {
  const c = await cdp.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});
    if(!e) return null; const r=e.getBoundingClientRect();
    return {x:r.left+r.width/2, y:r.top+r.height/2};})()`);
  if (!c) throw new Error('找不到元素 ' + sel);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await cdp.send('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1, pointerType: 'mouse' });
  }
  await sleep(130);
}
const key = ch => click(`#keyboard .key[data-key="${ch}"]`);
const tapTone = n => click(`#keyboard .kb-tone[data-tone="${n}"]`);
const val = () => cdp.eval(`document.querySelector('#typeInput').value`);
const kbOpen = () => cdp.eval(`(()=>{const kb=document.querySelector('#keyboard');
  return !!kb && !kb.classList.contains('hidden');})()`);
const onScreen = () => cdp.eval(`(()=>{const s=[...document.querySelectorAll('.screen')].find(x=>!x.classList.contains('hidden'));
  return s? s.id : '';})()`);

(async () => {
  const WATCH = setTimeout(() => { console.log('  ✗ 超时退出（110s）'); process.exit(1); }, 110000);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const PORT = srv.address().port, DBG = 20000 + Math.floor(Math.random() * 8000);
  const profile = TMP + '/pl_mistake131_' + Date.now();
  const proc = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--remote-debugging-port=' + DBG, '--user-data-dir=' + profile,
    '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required',
    '--window-size=1024,768', 'about:blank'
  ], { stdio: 'ignore' });

  try {
    let ver = null;
    for (let i = 0; i < 60 && !ver; i++) {
      try { ver = await (await fetch(`http://127.0.0.1:${DBG}/json/version`)).json(); } catch (_) { await sleep(200); }
    }
    if (!ver) throw new Error('Chrome 调试端口未就绪');
    console.log('  · 调试端口就绪 ' + ver.Browser);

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

    /* 造两条错题：先英文后中文 → 列表最新在前，中文排第一 */
    const seeded = await cdp.eval(`(()=>{
      try{ localStorage.removeItem('pokelearn_v1'); }catch(e){}
      if(typeof Store!=='object' || typeof openMistakes!=='function') return 'app 未就绪';
      Store.load();
      Store.data.mistakes.length=0;
      Store.addMistake('english','e-read',
        {type:'type', prompt:'Listen and spell the word 🔊', answer:'apple'}, 'apl');
      Store.addMistake('chinese','rare-quiz',
        {type:'type', kind:'rare-zh', key:'猫', prompt:'写出拼音：猫', answer:'māo'}, 'mao');
      Store.save();
      openMistakes();
      return document.querySelectorAll('#mistakeList .mistake-item').length;
    })()`);
    ok(Number(seeded) === 2, `错题库已就绪（${seeded} 条）`);

    console.log('== 拼音错题：键盘带四声键 ==');
    await click('#mistakeList .mistake-item .practiceBtn');   // 最新的一条 = 拼音题
    ok((await onScreen()) === 'screen-lesson', `进入做题页（当前 ${await onScreen()}）`);
    ok(await kbOpen(), '屏幕键盘自动展开');
    ok((await cdp.eval(`document.querySelectorAll('#keyboard .kb-tone').length`)) === 4, '键盘上有 4 个声调键');
    ok(await cdp.eval(`!!document.querySelector('#keyboard .key[data-key="umlaut"]')`), '有 ü 键（lǜ / nǚ 用得上）');
    ok(await cdp.eval(`document.body.classList.contains('kb-tones')`), 'body 带 kb-tones（底部留位加一档）');
    const tip = await cdp.eval(`document.querySelector('#screen-lesson .type-tip').textContent`);
    ok(/声调/.test(tip), `提示告诉孩子声调键在哪（${tip.trim().slice(0, 22)}）`);

    await key('m'); await key('a'); await key('o');
    ok((await val()) === 'mao', `声母+韵母（${await val()}）`);
    await tapTone(1);
    ok((await val()) === 'māo', `点 ˉ 声 → ${await val()}`);
    await tapTone(3);
    ok((await val()) === 'mǎo', `改点 ˇ 声 → ${await val()}（同音节重标，不叠加）`);
    ok((await cdp.eval(`rareNormPy(document.querySelector('#typeInput').value)`)) === 'mao3',
      '带调字母归一成 mao3（与生词测试同一把尺）');

    /* 收起再打开：键盘参数记在输入框上，声调行不能丢 */
    await click('#kbToggleBtn');
    ok(!(await kbOpen()), '「收起键盘」生效');
    await click('#kbToggleBtn');
    ok(await kbOpen(), '「打开键盘」重新展开');
    ok((await cdp.eval(`document.querySelectorAll('#keyboard .kb-tone').length`)) === 4, '重开键盘后声调键还在');

    const geo = await cdp.eval(`(()=>{const i=document.querySelector('#typeInput').getBoundingClientRect();
      const k=document.querySelector('#keyboard').getBoundingClientRect();
      return {inBottom:Math.round(i.bottom), kbTop:Math.round(k.top), kbH:Math.round(k.height)};})()`);
    ok(geo.inBottom <= geo.kbTop, `输入框 ${geo.inBottom} ≤ 键盘顶 ${geo.kbTop}（不被遮挡，键盘高 ${geo.kbH}）`);

    await tapTone(1);                          // 字典读音是 māo（1 声），改回 1 声
    ok((await val()) === 'māo', `改回 ˉ 声 → ${await val()}`);
    const beforeM = await cdp.eval(`Store.allMistakes().length`);
    await click('#checkBtn');
    const fb = await cdp.eval(`document.querySelector('#feedback').textContent`);
    ok(/Awesome/.test(fb), `拼音判对（输入 ${await val()}，反馈 ${fb.trim().slice(0, 16)}）`);
    ok((await cdp.eval(`Store.allMistakes().length`)) === beforeM - 1, '答对的拼音错题已从错题库移除');
    ok(!(await kbOpen()), '答对后键盘收起');

    console.log('== 英文拼写错题：不给英文题加声调行 ==');
    await click('#navNext');
    await sleep(500);
    ok((await cdp.eval(`/Listen and spell/.test(document.querySelector('#questionArea').textContent)`)), '切到英文拼写题');
    ok(await kbOpen(), '英文题键盘照常自动展开');
    ok((await cdp.eval(`!document.querySelector('#keyboard .kb-tone')`)), '英文题没有声调行');
    ok(await cdp.eval(`!document.body.classList.contains('kb-tones')`), '英文题不带 kb-tones');
    const tipEn = await cdp.eval(`document.querySelector('#screen-lesson .type-tip').textContent`);
    ok(/Enter|回车/.test(tipEn), `英文题提示保持原样（${tipEn.trim().slice(0, 22)}）`);
    for (const ch of ['a', 'p', 'p', 'l', 'e']) await key(ch);
    ok((await val()) === 'apple', `英文逐键输入（${await val()}）`);
    await click('#checkBtn');
    ok(/Awesome/.test(await cdp.eval(`document.querySelector('#feedback').textContent`)), '英文拼写判对');

    console.log('== 全程无异常 ==');
    const errs = cdp.events.filter(e => e.method === 'Runtime.exceptionThrown' ||
      (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'));
    ok(errs.length === 0, `0 个未捕获异常 / console error（实际 ${errs.length}）`);
    if (errs.length) console.log('    ' + JSON.stringify(errs.slice(0, 3)).slice(0, 800));
  } catch (e) {
    fail++; console.log('  ✗ 运行失败: ' + e.message);
  } finally {
    try { cdp && cdp.ws.close(); } catch (_) {}
    try { proc.kill('SIGKILL'); } catch (_) {}
    srv.close();
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (_) {}
  }
  clearTimeout(WATCH);
  console.log(fail ? `\n✗ ${fail} 处失败` : '\n✅ 错题库打字题：拼音四声键可用，英文题不受影响，全部通过');
  process.exit(fail ? 1 : 0);
})();
