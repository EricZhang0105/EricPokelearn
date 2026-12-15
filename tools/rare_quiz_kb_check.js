#!/usr/bin/env node
/* v130 · 生词测试「独立页面 + 屏幕键盘」真机行为验证（真实 Chrome + CDP）
 *
 *   node tools/rare_quiz_kb_check.js
 *
 * 上一版（v129）赌的是「iOS 手势栈内同步 focus 系统键盘」——实测有光标、键盘不弹，
 * 孩子只能拿笔手写。这一版改成错题库打字题已经跑通的屏幕键盘，本脚本验证的是：
 *   1) 点「✏️ 测试」→ 切进独立页面（#screen-rare-quiz），不是覆盖列表的弹层
 *   2) 页面一出来屏幕键盘就展开（不需要焦点、不碰系统软键盘）
 *   3) 中文题：4 个声调键在，敲 mao + ˇ → mǎo，判分通过
 *   4) 英文题：键盘敲 apple → 判对、键盘收起、词移入「已学习」
 *   5) 题面不再提示声母/韵母/第几声
 *   6) 键盘不遮输入框；退出后键盘收起、页面不留底部空白
 *   7) 全流程 0 个未捕获异常 / console error
 */
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const R = path.resolve(__dirname, '..');
const PORT = 0;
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

async function center(sel) {
  return await cdp.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});
    if(!e) return null; const r=e.getBoundingClientRect();
    return {x:r.left+r.width/2, y:r.top+r.height/2, w:Math.round(r.width), h:Math.round(r.height)};})()`);
}
let cdp;
async function click(sel) {
  const c = await center(sel);
  if (!c) throw new Error('找不到元素 ' + sel);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await cdp.send('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1, pointerType: 'mouse' });
  }
  await sleep(120);
}
/* 屏幕键盘的键：点它的真实坐标（与孩子手指同路径） */
const key = ch => click(`#keyboard .key[data-key="${ch}"]`);
const tapTone = n => click(`#keyboard .kb-tone[data-tone="${n}"]`);
const val = () => cdp.eval(`document.querySelector('#rqInput').value`);
const kbOpen = () => cdp.eval(`(()=>{const kb=document.querySelector('#keyboard');
  return !!kb && !kb.classList.contains('hidden') && kb.querySelectorAll('.key').length>20;})()`);
const onScreen = () => cdp.eval(`(()=>{const s=[...document.querySelectorAll('.screen')].find(x=>!x.classList.contains('hidden'));
  return s? s.id : '';})()`);

(async () => {
  const WATCH = setTimeout(() => { console.log('  ✗ 超时退出（110s）'); process.exit(1); }, 110000);
  await new Promise(r => srv.listen(PORT, '127.0.0.1', r));
  const PORT_ = srv.address().port, DBG_ = 20000 + Math.floor(Math.random() * 8000);
  const profile = TMP + '/pl_kb130_' + Date.now();
  const proc = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--remote-debugging-port=' + DBG_, '--user-data-dir=' + profile,
    '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required',
    '--window-size=1024,768', 'about:blank'
  ], { stdio: 'ignore' });

  try {
    let ver = null;
    for (let i = 0; i < 60 && !ver; i++) {
      try { ver = await (await fetch(`http://127.0.0.1:${DBG_}/json/version`)).json(); } catch (_) { await sleep(200); }
    }
    if (!ver) throw new Error('Chrome 调试端口未就绪');
    console.log('  · 调试端口就绪 ' + ver.Browser);

    const tab = await (await fetch(`http://127.0.0.1:${DBG_}/json/new?url=about:blank`, { method: 'PUT' })).json();
    cdp = new CDP(new WebSocket(tab.webSocketDebuggerUrl));
    /* 不能只写 ws.onopen：本机回环上连接可能在赋值前就已经 open，回调永不触发 */
    await new Promise((res, rej) => {
      if (cdp.ws.readyState === 1) return res();
      cdp.ws.addEventListener('open', res, { once: true });
      cdp.ws.addEventListener('error', () => rej(new Error('WS 连接失败')), { once: true });
      setTimeout(() => rej(new Error('WS 连接超时')), 8000);
    });
    console.log('  · CDP 已连接');
    await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Log.enable');

    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT_}/index.html` });
    await sleep(2600);

    const seeded = await cdp.eval(`(()=>{
      try{ localStorage.removeItem('pokelearn_v1'); }catch(e){}
      if(typeof Store!=='object' || typeof openRareWords!=='function') return 'app 未就绪';
      Store.load();
      Store.addRareWord('en','apple','kb-test');
      Store.addRareWord('zh','猫','kb-test');
      openRareWords();
      return 'cards='+document.querySelectorAll('#rareList .rare-card').length;
    })()`);
    ok(/cards=[1-9]/.test(String(seeded)), `生词库已就绪（${seeded}）`);

    console.log('== 英文题：独立页面 + 键盘随页面出现 ==');
    await click('#rareList .rare-card .rare-test');
    ok((await onScreen()) === 'screen-rare-quiz', `进入独立页面（当前 ${await onScreen()}）`);
    ok(!(await cdp.eval(`!!document.querySelector('#screen-rare-words:not(.hidden)')`)), '生词库列表已切走（不是覆盖在列表上的弹层）');
    ok(await kbOpen(), '屏幕键盘已自动展开（无需焦点、不依赖系统软键盘）');
    ok(await cdp.eval(`document.querySelectorAll('#keyboard .key[data-key]').length >= 27`), '字母键齐（≥26 个字母 + 功能键）');
    /* v132：英文题题面只留发音 + 音标，单词不上屏（原来把 apple 大字写出来，等于照抄） */
    ok(await cdp.eval(`document.querySelector('#rqWord').classList.contains('hidden')`), '英文题不把单词写在题面上');
    ok(/音标/.test(await cdp.eval(`document.querySelector('#rqIpa').textContent`)), '英文题给出音标');
    ok(!(await cdp.eval(`!!document.querySelector('#keyboard .kb-tone-row')`)), '英文题不带声调行');
    ok(await cdp.eval(`document.activeElement.id!=='rqInput'`), '输入框不抢焦点（系统软键盘不会弹出来叠一层）');
    ok(await cdp.eval(`document.querySelector('#rqInput').getAttribute('inputmode')==='none'`), '输入框 inputmode="none"');
    const bodyEn = await cdp.eval(`document.querySelector('#rqBody').textContent`);
    ok(!/声母|韵母/.test(bodyEn), `题面没有声母/韵母提示（${bodyEn.trim().slice(0, 24)}）`);

    for (const ch of ['a', 'p', 'p', 'l', 'e']) await key(ch);
    ok((await val()) === 'apple', `键盘逐键输入落进输入框（${await val()}）`);
    await key('backspace');
    ok((await val()) === 'appl', '⌫ 退格生效');
    await key('e');
    await key('clear');
    ok((await val()) === '', 'Clear 清空生效');
    for (const ch of ['a', 'p', 'p', 'l', 'e']) await key(ch);
    await key('enter');                       // ⏎ 检查
    ok(/✅/.test(await cdp.eval(`document.querySelector('#rqFeedback').textContent`)), '拼对判定通过');
    ok(!(await kbOpen()), '答对后键盘收起（不挡「完成」）');
    ok(await cdp.eval(`Store.rareWordsByLang('en',true).some(w=>w.key==='apple')`), '答对的词移入「已学习」');
    await click('#rqDone');
    ok((await onScreen()) === 'screen-rare-words', '「完成」回生词库列表');
    ok(!(await kbOpen()), '离开测试页键盘已收起');
    ok(!(await cdp.eval(`document.body.classList.contains('kb-open')`)), '离开后 body 不留 kb-open（无底部空白）');

    console.log('== 中文题：键盘输声母韵母 + 四声键组合出完整拼音 ==');
    await cdp.eval(`(()=>{ const t=[...document.querySelectorAll('#rareTabs .lib-tab')].find(x=>x.dataset.lang==='zh'); t&&t.click(); })()`);
    await sleep(320);
    const py = await cdp.eval(`(RARE_ZH_DICT['猫']||{}).py||''`);
    await click('#rareList .rare-card .rare-test');
    ok((await onScreen()) === 'screen-rare-quiz' && await kbOpen(), '中文题同样：独立页面 + 键盘自动展开');
    ok((await cdp.eval(`document.querySelectorAll('#keyboard .kb-tone').length`)) === 4, '键盘上有 4 个声调键');
    ok(await cdp.eval(`!!document.querySelector('#keyboard .key[data-key="umlaut"]')`), '有 ü 键（lǜ / nǚ 用得上）');
    const bodyZh = await cdp.eval(`document.querySelector('#rqBody').textContent`);
    ok(!/声母|韵母|第\s*\d\s*声/.test(bodyZh), `题面不再泄露声母/韵母/声调（${bodyZh.trim().slice(0, 24)}）`);

    /* 键盘不遮输入框：输入框底边必须高于键盘顶边 */
    const geo = await cdp.eval(`(()=>{const i=document.querySelector('#rqInput').getBoundingClientRect();
      const k=document.querySelector('#keyboard').getBoundingClientRect();
      return {inBottom:Math.round(i.bottom), kbTop:Math.round(k.top), vh:Math.round(innerHeight)};})()`);
    const diag = await cdp.eval(`(()=>{const k=document.querySelector('#keyboard');const r=k.getBoundingClientRect();
      return {kbTop:Math.round(r.top), kbH:Math.round(r.height), rows:k.children.length,
        rowH:[...k.children].map(c=>Math.round(c.getBoundingClientRect().height)),
        inputTop:Math.round(document.querySelector('#rqInput').getBoundingClientRect().top),
        cardH:Math.round(document.querySelector('.rq-card').getBoundingClientRect().height), vh:innerHeight};})()`);
    console.log('    [诊断] ' + JSON.stringify(diag));
    ok(geo.inBottom <= geo.kbTop, `输入框 ${geo.inBottom} ≤ 键盘顶 ${geo.kbTop}（不被遮挡）`);

    await key('m'); await key('a'); await key('o');
    ok((await val()) === 'mao', `声母+韵母（${await val()}）`);
    await tapTone(1);
    ok((await val()) === 'māo', `点 ˉ 声 → ${await val()}`);
    await tapTone(3);
    ok((await val()) === 'mǎo', `改点 ˇ 声 → ${await val()}（同音节重标，不叠加）`);
    ok((await cdp.eval(`rareNormPy(document.querySelector('#rqInput').value)`)) === 'mao3',
      '带调字母归一成 mao3（与字典读音同一口径）');
    await tapTone(1);                        // 字典读音是 māo（1 声），点回 1 声再提交
    await key('enter');
    const fb = await cdp.eval(`document.querySelector('#rqFeedback').textContent`);
    ok(/✅/.test(fb), `声调键组合出的拼音判对（字典读音 ${py}，输入 ${await val()}，反馈 ${fb.slice(0, 26)}）`);

    console.log('== 答错分支：反馈 + 入错题库 + 键盘留着自己改 ==');
    await cdp.eval(`openRareWords()`);
    await sleep(240);
    await cdp.eval(`(()=>{ const t=[...document.querySelectorAll('#rareTabs .lib-tab')].find(x=>x.dataset.lang==='en'); t&&t.click(); })()`);
    await sleep(300);
    await cdp.eval(`Store.addRareWord('en','banana','kb-test')`);
    await cdp.eval(`renderRareWords()`);
    await sleep(200);
    const beforeM = await cdp.eval(`Store.allMistakes().length`);
    await click('#rareList .rare-card .rare-test');
    for (const ch of ['b', 'a', 'n']) await key(ch);
    await key('enter');
    ok(/❌/.test(await cdp.eval(`document.querySelector('#rqFeedback').textContent`)), '答错有反馈并给出正确答案');
    ok(await kbOpen(), '答错后键盘仍展开（改一改就能再检查）');
    ok((await cdp.eval(`Store.allMistakes().length`)) > beforeM, '答错已进错题库');
    ok(await cdp.eval(`!!document.querySelector('#rqRecheck')`), '有「再检查」按钮');
    /* 键盘展开时页面会为输入框滚动，✕ 在顶部可能滚出视口：先回到顶部再点（真机可直接点顶栏 Back） */
    await cdp.eval(`window.scrollTo(0,0)`);
    await sleep(220);
    await click('#rqClose');
    ok((await onScreen()) === 'screen-rare-words', '✕ 直接退出测试页回列表');
    ok(await cdp.eval(`!document.querySelector('#rareFab').classList.contains('hidden')`), '退出后生词悬浮球恢复');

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
  console.log(fail ? `\n✗ ${fail} 处失败` : '\n✅ 生词测试：独立页面 + 屏幕键盘 + 四声键，全部通过');
  process.exit(fail ? 1 : 0);
})();
