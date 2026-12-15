#!/usr/bin/env node
/* v136 · 错题库「每条后面加删除」真机验证（真实 Chrome + CDP）
 *
 *   node tools/mistake_delete_check.js
 *
 * 场景：错题本里有些题是题目/答案本身出错（老版本漏拼音的「守」、口误录音），
 * 或系统误判 —— 家长要能就地删掉，而不是只能整套重置。
 *
 * 验证：
 *   1) 每条错题（中/英文生词题都算）末尾都有「删除」按钮，且排在 Practice again 之后
 *   2) 第一次点只是「预备」：按钮变红字「确认删除？」、条数不变、不跳页
 *   3) 3.5 秒不点自动退回「🗑️ 删除」，不误删
 *   4) 点了 A 预备、又去点 B 预备 → A 自动退出预备态（同时只有一条在等确认）
 *   5) 第二次点才真删：卡片消失、Store 少一条、首页徽标数字同步
 *   6) 删到最后一条 → 出现空态 No mistakes yet 🎉，再进来还是空态
 *   7) 剩一条时 Practice again 仍能从剩下的那道开始
 *   8) 全流程 0 个未捕获异常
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
      else if (m.method === 'Runtime.exceptionThrown') {
        const d = m.params.exceptionDetails || {};
        this.errors.push((d.exception && d.exception.description) || d.text || '');
      }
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

/* 按索引点第 i 个匹配元素（真实鼠标事件，和手指点一样） */
async function clickAt(sel, i) {
  const c = await cdp.eval(`(()=>{const a=[...document.querySelectorAll(${JSON.stringify(sel)})];
    const e=a[${i}||0]; if(!e) return null; const r=e.getBoundingClientRect();
    return {x:r.left+r.width/2, y:r.top+r.height/2, t:(e.textContent||'').trim()};})()`);
  if (!c) throw new Error(`找不到元素 ${sel}[${i || 0}]`);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await cdp.send('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1, pointerType: 'mouse' });
  }
  await sleep(140);
  return c;
}
const nItems = () => cdp.eval(`document.querySelectorAll('#mistakeList .mistake-item').length`);
const nStore = () => cdp.eval(`Store.allMistakes().length`);
const delText = i => cdp.eval(`(()=>{const e=document.querySelectorAll('#mistakeList .mi-del')[${i}];
  return e? {txt:(e.textContent||'').trim(), armed:e.classList.contains('armed'), attr:e.getAttribute('data-armed')} : null;})()`);
const onScreen = () => cdp.eval(`(()=>{const s=[...document.querySelectorAll('.screen')].find(x=>!x.classList.contains('hidden'));
  return s? s.id : '';})()`);
const prompts = () => cdp.eval(`[...document.querySelectorAll('#mistakeList .mistake-item .mi-q')].map(e=>e.textContent.trim())`);

(async () => {
  const WATCH = setTimeout(() => { console.log('  ✗ 超时退出（120s）'); process.exit(1); }, 120000);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const PORT = srv.address().port, DBG = 20000 + Math.floor(Math.random() * 8000);
  const profile = TMP + '/pl_mistake136_' + Date.now();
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

    const tab = await (await fetch(`http://127.0.0.1:${DBG}/json/new?url=about:blank`, { method: 'PUT' })).json();
    cdp = new CDP(new WebSocket(tab.webSocketDebuggerUrl));
    await new Promise((res, rej) => {
      if (cdp.ws.readyState === 1) return res();
      cdp.ws.addEventListener('open', res, { once: true });
      cdp.ws.addEventListener('error', () => rej(new Error('WS 连接失败')), { once: true });
      setTimeout(() => rej(new Error('WS 连接超时')), 8000);
    });
    await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Log.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: true });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html` });
    await sleep(2600);

    console.log('== 造 3 条错题并进错题本 ==');
    const seeded = await cdp.eval(`(()=>{
      try{ localStorage.removeItem('pokelearn_v1'); }catch(e){}
      if(typeof Store!=='object' || typeof openMistakes!=='function') return 'app 未就绪';
      Store.load();
      Store.data.mistakes.length=0;
      Store.addMistake('chinese','math','.1',
        {type:'fill', prompt:'3 + 4 = ?', answer:'7'}, '8');
      Store.addMistake('english','e-read',
        {type:'type', prompt:'Listen and spell the word 🔊', answer:'apple'}, 'apl');
      Store.addMistake('chinese','rare-quiz',
        {type:'type', kind:'rare-zh', key:'守', prompt:'写出拼音：守', answer:'shǒu'}, 'shou');
      Store.save();
      openMistakes();
      return document.querySelectorAll('#mistakeList .mistake-item').length;
    })()`);
    ok(Number(seeded) === 3, `错题库已就绪（${seeded} 条）`);

    console.log('== 每条都有删除按钮，位置在 Practice again 后面 ==');
    const layout = await cdp.eval(`(()=>{
      const items=[...document.querySelectorAll('#mistakeList .mistake-item')];
      return items.map(it=>{
        const act=it.querySelector('.mi-actions');
        const del=it.querySelector('.mi-del');
        return { has:!!del, last: act? act.lastElementChild===del : false,
          afterPractice: !!(del && it.querySelector('.practiceBtn') &&
            (it.querySelector('.practiceBtn').compareDocumentPosition(del) & Node.DOCUMENT_POSITION_FOLLOWING)),
          label:(del?del.textContent:'').trim() };
      });
    })()`);
    ok(layout.length === 3 && layout.every(x => x.has), '3 条错题每条都有 .mi-del');
    ok(layout.every(x => x.last), '删除排在 .mi-actions 最后（Practice again 之后）');
    ok(layout.every(x => x.afterPractice), 'DOM 顺序：Practice again → 删除');
    ok(layout.every(x => /删除/.test(x.label)), `按钮文案带「删除」（${layout[0].label}）`);

    console.log('== 点一次只是预备，不删也不跳页 ==');
    const before = (await prompts())[0];
    await clickAt('#mistakeList .mi-del', 0);
    const d1 = await delText(0);
    ok(d1 && d1.armed && /确认删除/.test(d1.txt), `第一次点 → 「${d1 && d1.txt}」`);
    ok((await nItems()) === 3, '条数没变（仍是 3）');
    ok((await nStore()) === 3, 'Store 里也没少');
    ok((await onScreen()) === 'screen-mistakes', '没有误跳进做题页');
    ok(((await prompts())[0]) === before, '第一条还留在原位');

    console.log('== 3.5 秒不点自动退回 ==');
    await sleep(3900);
    const d2 = await delText(0);
    ok(d2 && !d2.armed && /删除/.test(d2.txt) && !/确认/.test(d2.txt), `超时自动恢复「${d2 && d2.txt}」`);
    ok((await nStore()) === 3, '超时后也没删');

    console.log('== 同时只有一条在等确认 ==');
    await clickAt('#mistakeList .mi-del', 0);
    await clickAt('#mistakeList .mi-del', 1);
    const a = await delText(0), b = await delText(1);
    ok(b && b.armed, '第 2 条进入预备态');
    ok(a && !a.armed, '第 1 条自动退出预备态');

    console.log('== 再点一次才真删 ==');
    const dropPrompt = (await prompts())[1];
    await clickAt('#mistakeList .mi-del', 1);
    await sleep(400);
    ok((await nItems()) === 2, `列表剩 2 条（删掉「${dropPrompt.slice(0, 16)}」）`);
    ok((await nStore()) === 2, 'Store 同步少一条');
    ok(!(await prompts()).includes(dropPrompt), '被删的那条确实不在了');
    const toast = await cdp.eval(`(()=>{const t=document.querySelector('#toast');
      return {txt:(t.textContent||'').trim(), shown:t.classList.contains('show')};})()`);
    ok(/已删除/.test(toast.txt) && toast.shown, `有提示「${toast.txt}」`);

    console.log('== 剩一条时 Practice again 仍能用 ==');
    const left = (await prompts())[0];
    await clickAt('#mistakeList .practiceBtn', 0);
    ok((await onScreen()) === 'screen-lesson', `进入做题页（当前 ${await onScreen()}）`);
    const qPrompt = await cdp.eval(`(()=>{const q=document.querySelector('#questionArea .q-prompt');
      return q? q.textContent.trim() : '';})()`);
    ok(!!qPrompt, `复习题已渲染「${String(qPrompt).slice(0, 20)}」`);
    await cdp.eval(`(()=>{state.idx=state.total;show('screen-mistakes');return 1;})()`);
    await sleep(300);

    console.log('== 删到空 → 空态提示 ==');
    await cdp.eval(`(()=>{openMistakes();return 1;})()`);
    await sleep(300);
    /* 前面删掉的是英文那条，此时还剩 math 与「守」两条 */
    ok((await nItems()) === 2, `回错题本剩 2 条（含待练「${String(left).slice(0, 12)}」）`);
    ok((await prompts()).some(t => t.includes('守')), '「守」那条还在（练习用的是它，没被连带删掉）');
    await clickAt('#mistakeList .mi-del', 0);
    await clickAt('#mistakeList .mi-del', 0);
    await sleep(400);
    ok((await nItems()) === 1, '删掉一条后剩 1 条');
    await clickAt('#mistakeList .mi-del', 0);
    await clickAt('#mistakeList .mi-del', 0);
    await sleep(400);
    ok((await nItems()) === 0, '最后一条删除后列表为空');
    ok((await nStore()) === 0, 'Store 里也清空了');
    const empty = await cdp.eval(`(()=>{const e=document.querySelector('#mistakeList .mi-empty');
      return e? e.textContent.trim() : '';})()`);
    ok(/No mistakes yet/.test(empty), `空态出现「${empty}」`);

    console.log('== 首页徽标同步 ==');
    await cdp.eval(`(()=>{show('screen-home');return 1;})()`);
    await sleep(400);
    const fab = await cdp.eval(`(()=>{const f=document.querySelector('#mistakeFab');
      return {hidden:f.classList.contains('hidden'), ok:f.classList.contains('ok'),
        cnt:(document.querySelector('#fabCount').textContent||'').trim(),
        mark:(document.querySelector('#fabAlertMark').textContent||'').trim()};})()`);
    ok(fab.ok && fab.mark === '✓', `徽标变绿勾（mark=${fab.mark}）`);
    ok(fab.cnt === '0' || fab.cnt === '', `徽标数字归零（${fab.cnt || '隐藏'}）`);

    console.log('== 再进错题本还是空态 ==');
    await cdp.eval(`(()=>{openMistakes();return 1;})()`);
    await sleep(300);
    ok((await nItems()) === 0 && /No mistakes yet/.test(await cdp.eval(
      `(()=>{const e=document.querySelector('#mistakeList .mi-empty');return e?e.textContent:'';})()`)),
      '重进错题本仍显示空态，没有残留卡片');

    ok(cdp.errors.length === 0, `0 个未捕获异常${cdp.errors.length ? '：' + cdp.errors.slice(0, 2).join(' | ') : ''}`);
  } catch (e) {
    fail++; console.log('  ✗ ' + e.message);
  }
  clearTimeout(WATCH);
  try { proc.kill('SIGKILL'); } catch (_) { }
  srv.close();
  console.log(fail ? `\n========== 结果: ${fail} FAIL ==========` : '\n========== 结果: 全部通过 ==========');
  process.exit(fail ? 1 : 0);
})();
