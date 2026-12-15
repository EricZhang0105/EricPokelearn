#!/usr/bin/env node
/* v132 · 英文生词测试「只听发音 + 音标，单词不上屏」真机行为验证（真实 Chrome + CDP）
 *
 *   node tools/rare_en_spell_check.js
 *
 * 这一版修的是「拼写题把单词写在题面上」——孩子照着抄，等于没测。本脚本验证：
 *   1) 英文生词测试页：大字单词区隐藏，只剩音标 + 发音按钮；整页文本里没有单词
 *   2) 键盘逐键拼对 → 判对、词进「已学习」
 *   3) 同音词放行：see 题面拼 sea 也算对（音标同为 /si/）
 *   4) 答错入错题库：题面不带单词、带音标、带 speak（进题自动播报）
 *   5) 错题本列表同样不摆单词，正确答案收在「看答案」后面
 *   6) 「Practice again」复习页与测试页同一套题面（单词不上屏、有音标、有 Listen）
 *   7) 老存档「Spell: apple」读取时改写成新题面
 *   8) 全程 0 个未捕获异常 / console error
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
async function center(sel) {
  return await cdp.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});
    if(!e) return null; const r=e.getBoundingClientRect();
    return {x:r.left+r.width/2, y:r.top+r.height/2, w:Math.round(r.width), h:Math.round(r.height)};})()`);
}
async function click(sel) {
  /* 先把目标滚到视口中间：生词是追加在列表末尾的，直接按原坐标点会落到屏幕外 */
  await cdp.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});
    if(e && e.scrollIntoView) e.scrollIntoView({block:'center'});})()`);
  await sleep(160);
  const c = await center(sel);
  if (!c) throw new Error('找不到元素 ' + sel);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await cdp.send('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1, pointerType: 'mouse' });
  }
  await sleep(140);
}
const key = ch => click(`#keyboard .key[data-key="${ch}"]`);
const typeWord = async w => { for (const ch of w) await key(ch); };
const onScreen = () => cdp.eval(`(()=>{const s=[...document.querySelectorAll('.screen')].find(x=>!x.classList.contains('hidden'));
  return s? s.id : '';})()`);
const txt = sel => cdp.eval(`((document.querySelector(${JSON.stringify(sel)})||{}).textContent||'')`);

(async () => {
  const WATCH = setTimeout(() => { console.log('  ✗ 超时退出（110s）'); process.exit(1); }, 110000);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const PORT = srv.address().port, DBG = 20000 + Math.floor(Math.random() * 8000);
  const profile = TMP + '/pl_en132_' + Date.now();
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

    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html` });
    await sleep(2600);

    const seeded = await cdp.eval(`(()=>{
      try{ localStorage.removeItem('pokelearn_v1'); }catch(e){}
      if(typeof Store!=='object' || typeof openRareWords!=='function') return 'app 未就绪';
      Store.load();
      Store.addRareWord('en','apple','v132-test');
      Store.addRareWord('en','see','v132-test');
      Store.addRareWord('en','banana','v132-test');
      openRareWords();
      return 'cards='+document.querySelectorAll('#rareList .rare-card').length;
    })()`);
    ok(/cards=3/.test(String(seeded)), `生词库已就绪（${seeded}）`);

    console.log('== 题目页：只有发音 + 音标，没有单词 ==');
    await click('#rareList .rare-card[data-key="apple"] .rare-test');
    ok((await onScreen()) === 'screen-rare-quiz', `进入独立测试页（${await onScreen()}）`);
    ok(await cdp.eval(`document.querySelector('#rqWord').classList.contains('hidden')`), '大字单词区已隐藏');
    const ipa = await txt('#rqIpa');
    ok(/\/ˈæpəl\//.test(ipa), `题面给出音标（${ipa.trim().replace(/\s+/g, ' ')}）`);
    ok(!/apple/i.test(await txt('#screen-rare-quiz')), '整页文本里没有 apple（不能照抄）');
    ok(await cdp.eval(`document.querySelector('#rqInput').getAttribute('inputmode')==='none'`), '输入框仍 inputmode="none"（不弹系统键盘）');

    await typeWord('apple');
    await key('enter');
    const fbOk = await txt('#rqFeedback');
    ok(/✅/.test(fbOk), '拼对判定通过');
    ok(!/apple/i.test(fbOk), `答对反馈也不回显单词（${fbOk.trim().slice(0, 22)}）`);
    ok(await cdp.eval(`Store.rareWordsByLang('en',true).some(w=>w.key==='apple')`), 'apple 移入「已学习」');
    await click('#rqDone');

    console.log('== 同音词放行：see 的题面拼 sea ==');
    await click('#rareList .rare-card[data-key="see"] .rare-test');
    ok(/\/si\//.test(await txt('#rqIpa')), 'see 题面音标 /si/');
    await typeWord('sea');
    await key('enter');
    ok(/✅/.test(await txt('#rqFeedback')), 'sea 与 see 同音，判对（不逼孩子猜字母）');
    await click('#rqDone');

    console.log('== 答错：入错题库，且题面不带单词 ==');
    await click('#rareList .rare-card[data-key="banana"] .rare-test');
    await typeWord('bnana');
    await key('enter');
    ok(/❌/.test(await txt('#rqFeedback')), '答错有反馈');
    const mk = await cdp.eval(`(()=>{const m=Store.allMistakes().slice(-1)[0];
      return {kind:m.q.kind, prompt:m.q.prompt, sub:m.q.sub||'', speak:m.q.speak||null, ans:m.q.answer, ua:m.userAnswer};})()`);
    ok(mk.kind === 'rare-en', `错题 kind=${mk.kind}`);
    ok(!/banana/i.test(mk.prompt), `题面不含单词（${mk.prompt}）`);
    ok(/音标\s*\/[^\/]+\//.test(mk.sub), `题面带音标（${mk.sub}）`);
    ok(mk.speak && mk.speak.text === 'banana' && mk.speak.forceAuto === true, '挂了 speak（进题自动播报）');
    await cdp.eval(`window.scrollTo(0,0)`); await sleep(200);
    await click('#rqClose');

    console.log('== 错题本列表：不摆单词，答案收在「看答案」后面 ==');
    await cdp.eval(`Store.addMistake('english','rare-quiz',
      {type:'type',kind:'rare-en',key:'apple',prompt:'Spell: apple',answer:'apple'},'aple')`);
    await cdp.eval(`openMistakes()`);
    await sleep(320);
    const listInfo = await cdp.eval(`(()=>{const it=[...document.querySelectorAll('#mistakeList .mistake-item')];
      return {n:it.length, firstText:it[0].textContent, firstIpa:(it[0].querySelector('.mi-ipa')||{}).textContent||'',
        hasReveal:!!it[0].querySelector('.mi-reveal'), allText:it.map(x=>x.textContent).join('|')};})()`);
    ok(listInfo.n === 2, `错题本 2 条（实际 ${listInfo.n}）`);
    ok(!/apple|banana/i.test(listInfo.allText), '列表里没有 apple / banana');
    ok(/音标/.test(listInfo.firstIpa), `列表显示音标（${String(listInfo.firstIpa).trim()}）`);
    ok(listInfo.hasReveal, '正确答案默认收起（「看答案」）');
    await click('#mistakeList .mistake-item .mi-reveal');
    ok(/apple/i.test(await cdp.eval(`document.querySelector('#mistakeList .mistake-item').textContent`)), '点「看答案」才显示 apple');

    console.log('== Practice again：与测试页同一套题面 ==');
    await click('#mistakeList .mistake-item .practiceBtn');
    ok((await onScreen()) === 'screen-lesson', `进入复习页（${await onScreen()}）`);
    const qp = await cdp.eval(`(()=>{const s=document.querySelector('#screen-lesson');
      return {prompt:(document.querySelector('#questionArea .q-prompt')||{}).textContent||'',
        sub:(document.querySelector('#questionArea .q-sub')||{}).textContent||'',
        hasListen:!!document.querySelector('#speakBtn'),
        mode:(document.querySelector('#typeInput')||{}).getAttribute ? document.querySelector('#typeInput').getAttribute('inputmode') : '',
        qprompt:(state.questions[state.idx].q.prompt||''), qans:state.questions[state.idx].q.answer};})()`);
    ok(!/apple/i.test(qp.prompt), `复习题面不含单词（${qp.prompt.trim()}）`);
    ok(/音标\s*\/ˈæpəl\//.test(qp.sub), `复习题面带音标（${qp.sub.trim()}）`);
    ok(qp.hasListen, '有 🔊 Listen 按钮');
    ok(qp.mode === 'none', '复习输入框 inputmode="none"（不叠系统键盘）');
    await typeWord('apple');
    await click('#checkBtn');
    ok(/Awesome|🎉/.test(await txt('#feedback')), '复习页拼对判定通过');
    ok((await cdp.eval(`Store.allMistakes().length`)) === 1, '答对后从错题本移除（剩 1 条）');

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
  console.log(fail ? `\n✗ ${fail} 处失败` : '\n✅ 英文生词测试：只听发音 + 音标，错题库同题面');
  process.exit(fail ? 1 : 0);
})();
