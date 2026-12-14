#!/usr/bin/env node
/* v129 · 生词测试「键盘优先」真机行为验证（真实 Chrome + CDP，非静态断言）
 *
 *   node tools/rare_quiz_kb_check.js
 *
 * 验证的事（这些静态断言测不出来）：
 *   1) 点卡片上的「✏️ 测试」→ 输入框必须成为 activeElement（证明 focus 在手势栈内同步生效）
 *   2) 键盘输进来的文字确实落在 #rqInput 里
 *   3) Enter 直接提交，答错后键盘保持（不丢焦点）、答对后收起（不许挡「完成」）
 *   4) 「⌨️ 键盘」兜底按钮点一下就把焦点还给输入框
 *   5) 可视区被键盘压缩时，卡片被抬到键盘上方（visualViewport 适配）
 *   6) 全流程 0 个未捕获异常 / console error
 */
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const R = path.resolve(__dirname, '..');
const PORT = 0, DBG = 0;   // 0 = 系统分配，避免上一次异常退出的残留进程占端口
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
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

async function center(sel) {
  const box = await cdp.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});
    if(!e) return null; const r=e.getBoundingClientRect();
    return {x:r.left+r.width/2, y:r.top+r.height/2, w:r.width};})()`);
  return box;
}
let cdp;
async function click(sel) {
  const c = await center(sel);
  if (!c) throw new Error('找不到元素 ' + sel);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await cdp.send('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1, pointerType: 'mouse' });
  }
  await sleep(160);
}
async function tapPen(sel) {
  /* 触控笔点击：验证笔落在输入框上也算真实手势（与鼠标同路径，但 pointerType=pen） */
  const c = await center(sel);
  if (!c) throw new Error('找不到元素 ' + sel);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: c.x, y: c.y, button: 'left', clickCount: 1, pointerType: 'pen' });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: c.x, y: c.y, button: 'left', clickCount: 1, pointerType: 'pen' });
  await sleep(160);
}
async function enter() {
  for (const type of ['rawKeyDown', 'keyUp']) {
    await cdp.send('Input.dispatchKeyEvent', {
      type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, text: type === 'rawKeyDown' ? '\r' : ''
    });
  }
  await sleep(200);
}

(async () => {
  const WATCH = setTimeout(() => { console.log('  ✗ 超时退出（100s）'); process.exit(1); }, 100000);
  await new Promise(r => srv.listen(PORT, '127.0.0.1', r));
  console.log('  · 本地服务已起');
  const PORT_ = srv.address().port, DBG_ = 20000 + Math.floor(Math.random()*8000);
  const profile = '/tmp/pl_kb_' + Date.now();
  const proc = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--remote-debugging-port=' + DBG_, '--user-data-dir=' + profile,
    '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required',
    '--window-size=1024,768', 'about:blank'
  ], { stdio: 'ignore' });

  try {
    /* 等调试端口起来 */
    let ver = null;
    for (let i = 0; i < 60 && !ver; i++) {
      try { ver = await (await fetch(`http://127.0.0.1:${DBG_}/json/version`)).json(); } catch (_) { await sleep(200); }
    }
    if (!ver) throw new Error('Chrome 调试端口未就绪');
    console.log('  · 调试端口就绪 ' + ver.Browser);

    const tab = await (await fetch(`http://127.0.0.1:${DBG_}/json/new?url=about:blank`, { method: 'PUT' })).json();
    cdp = new CDP(new WebSocket(tab.webSocketDebuggerUrl));
    /* 不能只写 ws.onopen：本机回环上连接可能在赋值前就已经 open，
       回调永不触发 → 整个脚本卡死（踩过，2 分钟不出字）。 */
    await new Promise((res, rej) => {
      if (cdp.ws.readyState === 1) return res();
      cdp.ws.addEventListener('open', res, { once: true });
      cdp.ws.addEventListener('error', () => rej(new Error('WS 连接失败')), { once: true });
      setTimeout(() => rej(new Error('WS 连接超时')), 8000);
    });
    console.log('  · CDP 已连接');
    await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Log.enable');
    console.log('  · 域已启用');

    const url = `http://127.0.0.1:${PORT_}/index.html`;
    await cdp.send('Page.navigate', { url });
    console.log('  · 已导航');
    await sleep(2600);

    /* 造数据：一个英文词 + 一个中文字，直接调站点自己的 Store */
    const seeded = await cdp.eval(`(()=>{
      try{ localStorage.removeItem('pokelearn_v1'); }catch(e){}
      if(typeof Store!=='object' || typeof openRareWords!=='function') return 'app 未就绪';
      Store.load();
      Store.addRareWord('en','apple','kb-test');
      Store.addRareWord('zh','猫','kb-test');
      openRareWords();
      const n=document.querySelectorAll('#rareList .rare-card').length;
      return 'cards='+n;
    })()`);
    ok(/cards=[1-9]/.test(String(seeded)), `生词库已就绪（${seeded}）`);

    console.log('== 英文拼写：点「测试」是否自动聚焦（决定键盘弹不弹）==');
    await click('#rareList .rare-card .rare-test');
    ok(await cdp.eval(`!!document.querySelector('#rareQuiz:not(.hidden)')`), '测试弹层已打开');
    ok(await cdp.eval(`document.activeElement && document.activeElement.id==='rqInput'`),
       '点「测试」后焦点已在 #rqInput（手势栈内同步 focus → iOS 才会弹键盘）');

    await cdp.send('Input.insertText', { text: 'appl' });
    await sleep(120);
    ok(await cdp.eval(`document.querySelector('#rqInput').value==='appl'`), '键盘输入写入输入框（appl）');

    await enter();
    ok(await cdp.eval(`/❌/.test(document.querySelector('#rqFeedback').textContent)`), 'Enter 直接提交，判错有反馈');
    ok(await cdp.eval(`!!document.querySelector('#rqRecheck')`), '答错后出现「再检查」（可改答案）');
    ok(await cdp.eval(`document.activeElement && document.activeElement.id==='rqInput'`),
       '答错后焦点仍在输入框（键盘不消失，能接着改）');

    console.log('== 兜底：⌨️ 键盘按钮 / 点卡片空白处 ==');
    await cdp.eval(`document.querySelector('#rqInput').blur()`);
    ok(await cdp.eval(`document.activeElement.id!=='rqInput'`), '先手动失焦（模拟键盘被系统收起）');
    await click('#rqKb');
    ok(await cdp.eval(`document.activeElement.id==='rqInput'`), '点「⌨️ 键盘」→ 焦点回到输入框');
    await cdp.eval(`document.querySelector('#rqInput').blur()`);
    await click('#rareQuiz .rq-word');
    ok(await cdp.eval(`document.activeElement.id==='rqInput'`), '点卡片空白处 → 焦点回到输入框');

    console.log('== 触控笔点输入框也要弹键盘 ==');
    await cdp.eval(`document.querySelector('#rqInput').blur()`);
    await tapPen('#rqInput');
    ok(await cdp.eval(`document.activeElement.id==='rqInput'`), '用笔点输入框 → 正常聚焦（不再被手写层吞掉）');

    console.log('== 答对后必须收起键盘 ==');
    await cdp.eval(`document.querySelector('#rqInput').value=''`);
    await cdp.send('Input.insertText', { text: 'apple' });
    await enter();
    ok(await cdp.eval(`/✅/.test(document.querySelector('#rqFeedback').textContent)`), '拼对判定通过');
    ok(await cdp.eval(`document.activeElement.id!=='rqInput'`), '答对后自动失焦（键盘收起，不挡「完成」）');
    ok(await cdp.eval(`!document.querySelector('#rareQuiz .rq-box').style.transform`), '答对后卡片位移已复位');
    await click('#rqDone');

    console.log('== 键盘压缩可视区时卡片上移 ==');
    /* 上一段结尾点了「完成」，弹层已关，且答对的英文词已移出「未学习」；
       切到中文页签重新开一题再压缩可视区 */
    await cdp.eval('openRareWords()');
    await sleep(200);
    await cdp.eval(`(()=>{ const t=[...document.querySelectorAll('#rareTabs .lib-tab')].find(x=>x.dataset.lang==='zh'); t&&t.click(); })()`);
    await sleep(300);
    await click('#rareList .rare-card .rare-test');
    ok(await cdp.eval(`!!document.querySelector('#rareQuiz:not(.hidden)')`), '重新开题成功');
    const before = await cdp.eval(`(()=>{const r=document.querySelector('#rareQuiz .rq-box').getBoundingClientRect(); return Math.round(r.bottom);})()`);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 420, deviceScaleFactor: 1, mobile: false });
    /* 覆盖视口是异步生效的：先等一帧让布局真正变矮，再派 resize，
       否则量到的还是旧视口高度（会让断言假失败）。 */
    await sleep(350);
    await cdp.eval(`window.dispatchEvent(new Event('resize'))`);
    await sleep(400);
    const after = await cdp.eval(`(()=>{const b=document.querySelector('#rareQuiz .rq-box');
      return {bottom:Math.round(b.getBoundingClientRect().bottom), tf:b.style.transform||'', vh:Math.round(window.visualViewport.height)};})()`);
    ok(after.vh <= 430, `可视区已压缩到 ${after.vh}px（模拟键盘占位）`);
    const diag = await cdp.eval(`(()=>{const b=document.querySelector('#rareQuiz .rq-box');const r=b.getBoundingClientRect();
      let manual=''; try{ rqFitToKeyboard(); manual=b.style.transform; }catch(e){ manual='throw:'+e.message; }
      const q=document.querySelector('#rareQuiz');
      return {bound:rqVvBound, vv:Math.round(visualViewport.height), off:visualViewport.offsetTop,
              top:Math.round(r.top), bottom:Math.round(r.bottom), hidden:q.classList.contains('hidden'),
              manual, tf:b.style.transform, maxH:b.style.maxHeight};})()`);
    /* 键盘占掉半屏时，卡片可能比可视区还高：允许「上移」或「限高+内部滚动」两条路，
       只要不再被键盘遮住即可 */
    ok(/translateY\(-\d+/.test(diag.manual || after.tf) || /\d+px/.test(diag.maxH || ''),
       `卡片避开键盘（transform=${diag.manual || after.tf || '无'} / maxHeight=${diag.maxH || '无'}）`);
    ok(after.bottom <= after.vh, `卡片底部 ${after.bottom} ≤ 可视区 ${after.vh}，不再被键盘遮住`);
    await cdp.send('Emulation.clearDeviceMetricsOverride');

    console.log('== 中文拼音题：同样键盘优先 ==');
    await cdp.eval(`(()=>{ const t=[...document.querySelectorAll('#rareTabs .lib-tab')].find(x=>x.dataset.lang==='zh'); t&&t.click(); })()`);
    await sleep(300);
    await click('#rareList .rare-card .rare-test');
    ok(await cdp.eval(`document.activeElement.id==='rqInput'`), '中文题点「测试」同样自动聚焦');
    ok(await cdp.eval(`/huo3|拼音/.test(document.querySelector('#rqInput').placeholder+document.querySelector('#rqTip').textContent)`),
       '中文题提示带数字调示例');
    await cdp.eval(`document.querySelector('#rqInput').value=''`);
    await cdp.send('Input.insertText', { text: 'mao1' });
    await enter();
    const zhFb = await cdp.eval(`document.querySelector('#rqFeedback').textContent.replace(/\\s+/g,' ')`);
    const zhVal = await cdp.eval(`document.querySelector('#rqInput').value`);
    ok(/✅/.test(zhFb), `拼音 mao1 判对（数字调等价带调字母）[输入=${JSON.stringify(zhVal)} 反馈=${zhFb.slice(0, 60)}]`);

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
    try { fs.rmSync('/tmp/pl_kb_' + 0, { recursive: true, force: true }); } catch (_) {}
  }
  clearTimeout(WATCH);
  console.log(fail ? `\n✗ ${fail} 处失败` : '\n✅ 生词测试键盘优先：全部通过');
  process.exit(fail ? 1 : 0);
})();
