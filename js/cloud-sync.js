/* =========================================================
   账号登录 + 跨设备进度同步（v28）
   ---------------------------------------------------------
   · 邮箱验证码登录/注册（Email OTP）或「使用 WorkBuddy 登录」
   · 登录后自动把本地进度上传到云端；换设备登录同一账号自动拉回
   · 两端进度按「更高的一方 + 记录并集」合并，绝不倒退
   · 登录状态跨次打开保持：SDK 会话 + 自有 localStorage 备份双保险
   · 云端表 pokelearn_saves 有 owner_id DEFAULT auth.uid() + RLS，
     前端从不传 owner_id，一个账号只能读写自己的那一行
   ---------------------------------------------------------
   注意：云服务按 Origin 精确校验，只有发布在云同步版域名下才可用。
   GitHub Pages / 本地 / 桌面版会明确提示，不做假的「已同步」。
   ========================================================= */
(function(){
'use strict';
const CFG = (typeof CLOUD_CONFIG!=='undefined') ? CLOUD_CONFIG : null;
const ON_CLOUD_HOST = location.hostname.endsWith('app.workbuddy.host');
let cloud=null, session=null, pendingOtp=null, pushTimer=null, suppressPush=false, busy=false;
let lastSyncAt=0, lastError='';
let authRestoring=false;      // 防止 SDK 回调与 resolveSession 互相递归

/* ---------------- 登录状态持久化（v95 · iPad 后台划掉免登录） ----------------
   SDK 默认把会话写进 localStorage；iPad 主屏 Web Clip 从后台划掉后，
   WebKit 有时清掉脚本存储，或刷新令牌失败时 SDK 主动 abandon() 会话、
   误报 SIGNED_OUT 把快照删掉——孩子下次打开就要重新收验证码。
   这里把同一份会话快照写进三处，启动时取「最新的一份」补回 SDK：
     · localStorage（快，冷启动即可读）
     · document.cookie（max-age 一年，Web Clip 比 localStorage 更不易被清）
     · IndexedDB（容量大、ITP 清理策略与 localStorage 不同）
   只有用户点「退出登录」才清空；SDK 偶发的 SIGNED_OUT 不再抹掉快照。 */
const SESSION_BACKUP_KEY='pokelearn.cloud.session.v1';
const DEVICE_COOKIE='pokelearn_device';
const PENDING_KEY='pokelearn.cloud.pendingSync.v1';
const IDB_DB='pokelearn_cloud', IDB_STORE='sessions';
let cachedSnap=null;          // 内存里最新的会话快照
let resolving=false;          // 防止回到前台重复恢复
let userLoggedOut=false;      // 仅显式退出才清快照

function stamp(s){ return (s && s._plSavedAt) ? (Number(s._plSavedAt)||0) : 0; }
function snapOf(s){
  if(!s) return null;
  const c=Object.assign({},s); c._plSavedAt=Date.now(); return c;
}
/* SDK 的会话是驼峰字段（accessToken / refreshToken / expiresAt / user），
   parseSession() 把服务端的 access_token 转成驼峰后才存进 store。
   v98 修复：之前只认下划线字段，导致真实会话全被判为无效、
   resolveSession() 返回 null，一点「立即同步」就被清成未登录。 */
function usableSession(s){
  if(!s || !s.user || typeof s.user!=='object') return false;
  return !!(s.accessToken || s.refreshToken || s.access_token || s.refresh_token);
}

/* localStorage 快照（旧 key，兼容 v94 之前已登录的设备） */
function lsSession(){
  try{ const raw=localStorage.getItem(SESSION_BACKUP_KEY); return raw?JSON.parse(raw):null; }
  catch(e){ return null; }
}
/* cookie 快照：完整 JSON（<3.6KB）；超出则只留邮箱标记，供界面识别设备 */
function writeCookie(s){
  try{
    let val=s?JSON.stringify(s):'';
    if(val.length>3600 && s && s.user)
      val=JSON.stringify({user:{email:s.user.email,name:s.user.name,id:s.user.id},_plSavedAt:stamp(s)});
    document.cookie=DEVICE_COOKIE+'='+encodeURIComponent(val)+'; path=/; max-age=31536000; SameSite=Lax';
  }catch(e){}
}
function cookieSession(){
  try{
    const parts=String(document.cookie||'').split(';').map(x=>x.trim());
    const hit=parts.find(x=>x.indexOf(DEVICE_COOKIE+'=')===0);
    if(!hit) return null;
    const raw=decodeURIComponent(hit.slice(DEVICE_COOKIE.length+1));
    return raw?JSON.parse(raw):null;
  }catch(e){ return null; }
}
/* IndexedDB 快照：异步读写，失败不影响其它两处 */
function idbOpen(){
  return new Promise((resolve,reject)=>{
    try{
      const req=indexedDB.open(IDB_DB,1);
      req.onupgradeneeded=()=>{ const db=req.result;
        if(!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE); };
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    }catch(e){ reject(e); }
  });
}
async function idbWrite(s){
  try{
    const db=await idbOpen();
    await new Promise((res,rej)=>{
      const tx=db.transaction(IDB_STORE,'readwrite');
      if(s) tx.objectStore(IDB_STORE).put(s,'current');
      else tx.objectStore(IDB_STORE).delete('current');
      tx.oncomplete=res; tx.onerror=()=>rej(tx.error);
    });
    db.close();
  }catch(e){}
}
async function idbRead(){
  try{
    const db=await idbOpen();
    const s=await new Promise((res,rej)=>{
      const rq=db.transaction(IDB_STORE,'readonly').objectStore(IDB_STORE).get('current');
      rq.onsuccess=()=>res(rq.result||null); rq.onerror=()=>rej(rq.error);
    });
    db.close(); return s;
  }catch(e){ return null; }
}
function backupSession(s){
  const snap=snapOf(s);
  cachedSnap=snap;
  try{
    if(!snap) localStorage.removeItem(SESSION_BACKUP_KEY);
    else localStorage.setItem(SESSION_BACKUP_KEY,JSON.stringify(snap));
  }catch(e){}
  writeCookie(snap);
  idbWrite(snap);                       // 异步，失败静默
}
async function freshestSession(){
  const list=[lsSession(),cookieSession(),cachedSnap,await idbRead()];
  let best=null,bestAt=-1;
  for(const s of list){
    if(!s) continue;
    const at=stamp(s);
    if(at>bestAt){ best=s; bestAt=at; }
  }
  return best;
}
function cachedSession(){ return cachedSnap || lsSession(); }  // 同步版，供 boot 乐观恢复
function seedSdkSession(s,force){
  try{
    const store=cloud && cloud.auth && cloud.auth.sessions && cloud.auth.sessions.store;
    if(!store || !s || typeof store.write!=='function') return false;
    const cur=(typeof store.read==='function')?store.read():null;
    if(force || !cur){ store.write(s); return true; }
    return false;
  }catch(e){ return false; }
}
function safeStorage(){
  try{
    const s=window.localStorage;
    s.setItem('__pl_probe__','1'); s.removeItem('__pl_probe__');
    return s;
  }catch(e){ return null; }
}
async function resolveSession(){
  /* SDK 在 getSession / refreshSession 失败时会同步回调 SIGNED_OUT；
     那个回调也会调用 resolveSession，这里必须挡住重入，否则会互相套娃。 */
  if(authRestoring) return cachedSnap || null;
  authRestoring=true;
  try{
    const cached=await freshestSession();
    if(usableSession(cached)){ cachedSnap=cached; seedSdkSession(cached); }
    let r=null;
    try{ r=await cloud.auth.getSession(); }catch(e){ r=null; }
    if(!usableSession(r && r.data) && cached){
      seedSdkSession(cached,true);        // SDK 里是过期/残缺会话时强制覆盖
      try{ r=await cloud.auth.refreshSession(); }catch(e){ r=null; }
    }
    if(usableSession(r && r.data)){ const s=r.data; cachedSnap=s; backupSession(s); return s; }
    /* 刷新失败（iPad 划掉后短暂离线很常见）不能立刻把孩子踢回登录页。
       快照里还有 refresh_token 就继续按「已登录」处理，联网后再补同步；
       只有用户显式退出才会清掉快照，那时这里自然返回 null。 */
    return usableSession(cached) ? cached : null;
  }finally{ authRestoring=false; }
}
/* v95 · 待同步标记：划掉 App 前没来得及上传的进度，下次打开必补传 */
function markPending(){ try{ localStorage.setItem(PENDING_KEY,String(Date.now())); }catch(e){} }
function clearPending(){ try{ localStorage.removeItem(PENDING_KEY); }catch(e){} }

function $(s){ return document.querySelector(s); }
function toast(m){ if(typeof window.toastMsg==='function') window.toastMsg(m); }
function esc(s){ return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function when(ts){ if(!ts) return '尚未同步'; const d=new Date(ts);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')
    +' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }

/* ---------------- 界面 ---------------- */
function buildUI(){
  if($('#cloudModal')) return;
  const bar=$('.archive-bar');
  if(bar){
    const b=document.createElement('button');
    b.className='btn-load cloud-entry'; b.id='cloudOpenBtn'; b.textContent='👤 登录 / 注册';
    bar.appendChild(b);
    b.onclick=openModal;
  }
  const m=document.createElement('div');
  m.id='cloudModal'; m.className='modal hidden';
  m.innerHTML=`<div class="modal-card cloud-card">
    <button class="modal-x" id="cloudCloseBtn" aria-label="关闭">✕</button>
    <h2>👤 登录 / 注册账号</h2>
    <div class="cloud-note">用一个账号登录，iPad、电脑、手机上的进化进度会自动打通。<br>
      <b>不需要单独注册</b>：第一次用邮箱收验证码登录，账号就自动建好了。<br>
      <b>登录状态会保留</b>：下次打开不用再收验证码。</div>
    <div id="cloudBody"></div>
  </div>`;
  document.body.appendChild(m);
  $('#cloudCloseBtn').onclick=()=>m.classList.add('hidden');
  m.onclick=e=>{ if(e.target===m) m.classList.add('hidden'); };
  render();
}
function openModal(){ render(); $('#cloudModal').classList.remove('hidden'); }
function setBody(html){ const b=$('#cloudBody'); if(b) b.innerHTML=html; }

function render(){
  const b=$('#cloudBody');
  if(!b) return;
  const btn=$('#cloudOpenBtn');
  if(btn){
    btn.textContent = session ? '👤 已登录' : '👤 登录 / 注册';
    btn.classList.toggle('logged-in', !!session);
  }
  if(!ON_CLOUD_HOST){
    setBody(`<div class="cloud-warn">这里是<b>网页版 / 桌面版 / 安卓离线版</b>，只能使用本机存档，
      没有账号登录界面。<br>登录与跨设备同步请打开<b>云同步版</b>：</div>
      <div class="cloud-actions">
        <button class="btn-save" id="cloudGoCloud" type="button">👉 打开云同步版去登录 / 注册</button>
      </div>
      <div class="cloud-steps">
        <div>① 点上面的按钮打开云同步版（网址会变，是同一个 App）</div>
        <div>② 输入邮箱 → 点「发送验证码」</div>
        <div>③ 填入邮箱里的 6 位数字 → 点「登录 / 注册」</div>
        <div>④ 在其他设备用<b>同一个邮箱</b>再登录一次，进度自动合并</div>
      </div>
      <div class="cloud-tip">已有进度可先在「👨‍👩‍👧 Parents → Export save file」导出，
      再在云同步版里导入一次即可接续。云同步版链接必须完整保留 <code>?sharecode=...</code>。</div>
      ${lastError?'<div class="cloud-err">'+esc(lastError)+'</div>':''}`);
    const go=$('#cloudGoCloud');
    if(go) go.onclick=()=>{ location.href=(typeof CLOUD_APP_URL!=='undefined')?CLOUD_APP_URL:CLOUD_CONFIG.endpoint; };
    return;
  }
  if(!cloud){
    setBody('<div class="cloud-warn">云同步组件加载失败，请检查网络后重新打开页面。本地存档不受影响。</div>');
    return;
  }
  if(session){
    const u=session.user||{};
    const name=u.name||u.email||'已登录账号';
    setBody(`<div class="cloud-user">✅ ${esc(name)}</div>
      <div class="cloud-tip">上次同步：${when(lastSyncAt)}</div>
      <div class="cloud-actions">
        <button class="btn-save" id="cloudSyncNow">🔄 立即同步</button>
        <button class="btn-load" id="cloudLogout">退出登录</button>
      </div>
      ${lastError?'<div class="cloud-err">'+esc(lastError)+'</div>':''}
      <div class="cloud-tip">答题后会自动上传进度；打开页面时自动拉取云端存档并合并，
        两边都不会倒退。登录状态会保留在本机，下次打开无需重新登录。</div>`);
    const s=$('#cloudSyncNow'); if(s) s.onclick=()=>syncNow(true);
    const o=$('#cloudLogout'); if(o) o.onclick=async()=>{
      userLoggedOut=true;                    // 显式退出：这次才真正清三处快照
      try{ await cloud.auth.signOut(); }catch(e){}
      session=null; cachedSnap=null; lastSyncAt=0; backupSession(null);
      writeCookie(null); idbWrite(null); clearPending();
      render(); toast('已退出登录');
    };
    return;
  }
  setBody(`<div class="cloud-tabs">
      <div class="cloud-steps">
        <div><b>① 注册 / 登录是同一件事</b>：填常用邮箱，第一次登录会自动创建账号</div>
        <div>② 点「发送验证码」，去邮箱收 6 位数字（没收到可查垃圾邮件）</div>
        <div>③ 填验证码后点「登录 / 注册」即完成，下次打开免登录</div>
      </div>
      <label class="cloud-label">① 邮箱 Email</label>
      <input id="cloudEmail" class="cloud-input" type="email" placeholder="you@example.com" autocomplete="email">
      <div class="cloud-actions">
        <button class="btn-load" id="cloudSendCode" type="button">② 发送验证码</button>
      </div>
      <label class="cloud-label">验证码（邮箱里的 6 位数字）</label>
      <input id="cloudCode" class="cloud-input" inputmode="numeric" placeholder="例如 483921" autocomplete="one-time-code">
      <div class="cloud-actions">
        <button class="btn-save" id="cloudVerify" type="button">③ 登录 / 注册</button>
      </div>
      <div class="cloud-or">或者使用已有账号</div>
      <button class="btn-load cloud-wb" id="cloudWorkBuddy">使用 WorkBuddy 登录</button>
      ${lastError?'<div class="cloud-err">'+esc(lastError)+'</div>':''}
      <div class="cloud-tip">同一个账号在任何设备登录都会取回同一份进度；答题后自动上传，
        两边取并集，进度不会倒退。忘记设备也不用单独「注册」。</div>
    </div>`);
  $('#cloudSendCode').onclick=sendCode;
  $('#cloudVerify').onclick=verifyCode;
  $('#cloudWorkBuddy').onclick=workBuddyLogin;
}

/* ---------------- 登录 ---------------- */
/* 后端偶尔会把 gRPC 原始串（%!(EXTRA string=rpc error: code = ...)）直接带回，
   家长界面不能显示这种东西；统一翻译成看得懂的一句话。 */
function friendly(msg){
  let s=String(msg||'操作失败，请稍后再试');
  s=s.replace(/%!\(EXTRA[\s\S]*$/,'').trim();     // 去掉 Go 格式化残留
  const low=s.toLowerCase();
  if(/verification code does not match|invalid.*code|验证码.*(不正确|错误)/.test(low))
    return '验证码不正确，请重试（不用重新发送）';
  if(/expired|过期|失效/.test(low)) return '验证码已过期，请重新获取';
  if(/too many|rate|429|频繁/.test(low)) return '操作太频繁了，请稍等一分钟再试';
  if(/origin|不允许|forbidden|403/.test(low)) return '这个网址不能登录，请使用云同步版链接打开';
  if(/network|fetch|timeout|econn|网络/.test(low)) return '网络异常，请检查网络后重试';
  if(/未打开|not enabled|disabled/.test(low)) return s;   // 平台开关提示本身是中文，保留
  if(/rpc error|code = |sqlstate|stack|at object\./i.test(s)) return '服务暂时不可用，请稍后再试';
  return s.length>90 ? s.slice(0,90)+'…' : s;
}
function fail(msg){ lastError=friendly(msg); render(); }
async function sendCode(){
  if(busy) return;
  const email=String($('#cloudEmail').value||'').trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){ fail('请输入正确的邮箱地址'); return; }
  busy=true; lastError='';
  try{
    const r=await cloud.auth.sendOtp({email});
    if(r.error){ fail(r.error.message||'验证码发送失败，请稍后再试'); return; }
    pendingOtp={ email, verificationId:r.data.verificationId, isExistingUser:r.data.isExistingUser };
    toast('📮 验证码已发送，请查收邮箱');
    const el=$('#cloudCode'); if(el) el.focus();
  }catch(e){ fail('网络异常，验证码未发送'); }
  finally{ busy=false; }
}
async function verifyCode(){
  if(busy) return;
  const token=String($('#cloudCode').value||'').trim();
  if(!pendingOtp){ fail('请先点击「发送验证码」'); return; }
  if(!token){ fail('请输入邮箱里收到的验证码'); return; }
  const email=String($('#cloudEmail').value||'').trim();
  if(email!==pendingOtp.email){ fail('邮箱改过了，请重新获取验证码'); return; }
  busy=true;
  try{
    const r=await cloud.auth.verifyOtp({
      email:pendingOtp.email, verificationId:pendingOtp.verificationId,
      isExistingUser:pendingOtp.isExistingUser, token
    });
    if(r.error){ fail(r.error.message||'验证码不正确，请重试（不用重新发送）'); return; }
    pendingOtp=null; lastError='';
    session=r.data || (await cloud.auth.getSession()).data;
    backupSession(session);
    render(); await afterLogin(true);
  }catch(e){ fail('网络异常，请重试'); }
  finally{ busy=false; }
}
async function workBuddyLogin(){
  if(busy) return;
  busy=true; lastError='';
  try{
    const back=new URL(location.href);
    back.pathname='/';
    ['code','state','provider'].forEach(k=>back.searchParams.delete(k));
    const r=await cloud.auth.signInWithOAuth({provider:'workbuddy',redirectTo:back.toString()});
    if(r.error){ fail(r.error.message||'暂时无法使用 WorkBuddy 登录'); return; }
    location.assign(r.data.url);          // 必须同标签页跳转，PKCE verifier 存在 sessionStorage
  }catch(e){ fail('网络异常，请重试'); }
  finally{ busy=false; }
}

/* 启动时的 OAuth 回调分发（必须在任何登录判断之前） */
async function restoreAuth(){
  const u=new URL(location.href);
  if(!u.searchParams.has('code') && !u.searchParams.has('error')){
    const s=await resolveSession();
    session=s;
    if(s) backupSession(s);
    render();
    if(session) await afterLogin(false);
    return;
  }
  const provider=u.searchParams.get('provider');
  if(provider!=='workbuddy'){ fail('授权回调缺少有效的登录方式，请重新登录'); return; }
  const fn=cloud.auth.handleWorkBuddyCallback;
  if(typeof fn!=='function'){ fail('SDK 版本不支持此登录方式'); return; }
  const r=await fn.call(cloud.auth);
  if(r.error){ fail(r.error.message||'登录未完成，请重试'); return; }
  if(r.data){
    ['code','state','provider'].forEach(k=>u.searchParams.delete(k));
    history.replaceState(null,'',`${u.pathname}${u.search}${u.hash}`);
    session=r.data; backupSession(session); render(); await afterLogin(true);
    openModal();
  }else{
    session=await resolveSession();
    if(session) backupSession(session);
    render();
    if(session) await afterLogin(false);
  }
}

/* ---------------- 同步 ---------------- */
async function sessionGate(){
  const s=await resolveSession();
  if(!s){ session=null; render(); return null; }
  session=s; backupSession(s); return s;
}
async function pull(){
  const {data,error}=await cloud.database.from('pokelearn_saves')
    .select('save_json,updated_at').maybeSingle();
  if(error){ throw new Error(error.message||'读取云端存档失败'); }
  if(!data || !data.save_json) return {found:false};
  let remote=null;
  try{ remote=JSON.parse(data.save_json); }catch(e){ return {found:false}; }
  const merged=Store.mergeSave(remote);
  lastSyncAt=Date.now();
  return {found:true, merged};
}
async function push(){
  if(!(await sessionGate())) return;
  const json=JSON.stringify(Store.data);
  const name=(session.user && (session.user.name||session.user.email)) || null;
  const {data:rows,error:readErr}=await cloud.database.from('pokelearn_saves')
    .select('id').maybeSingle();
  if(readErr) throw new Error(readErr.message||'云端存档读取失败');
  let r;
  if(rows && rows.id){
    r=await cloud.database.from('pokelearn_saves')
      .update({save_json:json, updated_at:new Date().toISOString()})
      .eq('id',rows.id).select('id');
    if(!r.error && Array.isArray(r.data) && r.data.length===0)
      throw new Error('这条存档不属于当前账号');
  }else{
    r=await cloud.database.from('pokelearn_saves')
      .insert({save_json:json, owner_name:name, updated_at:new Date().toISOString()})
      .select('id');
  }
  if(r.error) throw new Error(r.error.message||'上传失败');
  lastSyncAt=Date.now(); clearPending();
}
async function syncNow(manual){
  if(!ON_CLOUD_HOST || !cloud || busy) return;
  busy=true; lastError='';
  try{
    if(!(await sessionGate())){ if(manual) fail('请先登录'); return; }
    await pull();                       // 先拉云端并合并
    await push();                       // 再把合并结果写回
    if(typeof window.renderHome==='function') window.renderHome();
    if(typeof window.updateCompanion==='function') window.updateCompanion();
    render();
    if(manual) toast('✅ 进度已同步');
  }catch(e){
    const msg=friendly(e.message||'同步失败，请稍后再试');
    fail(msg);
    if(manual) toast('❌ '+msg);
  }finally{ busy=false; }
}
async function afterLogin(showModal){
  await syncNow(false);
  if(showModal) toast('☁️ 已登录，进度自动同步');
  /* 家长拼读录音的跨设备同步（BlendCloud），失败不影响进度同步 */
  try{ if(typeof window.__blendCloudPull==='function') window.__blendCloudPull(); }catch(e){}
}
function schedulePush(){
  if(suppressPush || !ON_CLOUD_HOST || !cloud || !session) return;
  markPending();
  clearTimeout(pushTimer);
  pushTimer=setTimeout(()=>{ pushTimer=null; flushPush(); },5000);
}
/* 立刻上传：清掉节流定时器，把挂起的进度马上写云端（不等 5 秒）。
   页面被划到后台 / 关闭前调用，尽量让最后一次作答同步上去。 */
function flushPush(){
  clearTimeout(pushTimer); pushTimer=null;
  if(suppressPush || !ON_CLOUD_HOST || !cloud || !session) return;
  push().then(()=>{ clearPending(); })
        .catch(e=>{ lastError=friendly(e.message||'自动同步失败'); });
}
/* 回到前台：先恢复登录（会话可能已失活），再把本地最新进度与云端合并；
   切到后台：抢在页面冻结前把挂起的一次上传做完。 */
function onVisibility(){
  if(document.visibilityState==='hidden'){ flushPush(); return; }
  if(document.visibilityState!=='visible' || !ON_CLOUD_HOST || !cloud || resolving) return;
  resolving=true;
  (async()=>{
    try{
      const s=await resolveSession();
      if(s){
        const changed=(!session) || !session.user || s.user.id!==session.user.id;
        session=s; backupSession(s);
        if(changed) render();
        await syncNow(false);          // 先拉云端合并，再把合并结果推回
      }
    }catch(e){ /* 后台恢复失败不影响本机存档，下次再试 */ }
    finally{ resolving=false; }
  })();
}

/* ---------------- 启动 ---------------- */
function startCloud(){
  try{
    cloud=WorkBuddyCloud.createWorkBuddyCloud({
      endpoint:CFG.endpoint,
      oauthRelayBaseUrl:CFG.oauthRelayBaseUrl,
      publishableKey:CFG.publishableKey,
      storage:safeStorage()
    });
  }catch(e){ lastError='云服务初始化失败'; render(); return; }
  if(cloud.auth.onAuthStateChange){
    cloud.auth.onAuthStateChange((ev,s)=>{
      /* v97 · SDK 刷新令牌失败时也会发 SIGNED_OUT，但三处快照里还有可用会话。
         绝不能立刻 render() 把界面踢回登录页（用户点了「立即同步」就中招）：
         先用快照异步恢复；只有恢复不出来才显示登录界面。
         只有点「退出登录」（userLoggedOut=true）才真正清快照。 */
      if(ev==='SIGNED_OUT' && !userLoggedOut){
        lastSyncAt=0;
        (async()=>{
          const s=await resolveSession();
          session=s||null;
          if(s) backupSession(s);
          render();
        })();
        return;
      }
      userLoggedOut=false;
      session=s||null;
      if(session) backupSession(session);
      render();
    });
  }
  window.__onCloudSave=schedulePush;     // storage.save() 会调用它（节流 5 秒）
  /* v95 · 回到前台 / 划掉后台时：立即补同步 + 恢复登录，不等节流定时器。
     iPad Web Clip 从后台划掉时 visibilitychange/pagehide 会先触发，
     趁页面还活着把最新进度抢先上传。 */
  document.addEventListener('visibilitychange',onVisibility);
  window.addEventListener('pagehide',flushPush);
  window.addEventListener('beforeunload',flushPush);
  restoreAuth().catch(e=>{ fail('登录状态恢复失败：'+(e.message||'网络异常')); });
}
function boot(){
  // 先用本机备份乐观恢复「已登录」界面，避免每次打开都闪一下登录框
  if(ON_CLOUD_HOST){ const c=cachedSession(); if(c) session=c; }
  buildUI();
  if(!CFG || !ON_CLOUD_HOST){ render(); return; }   // 本地版不加载云 SDK，零网络开销
  if(typeof WorkBuddyCloud!=='undefined'){ startCloud(); return; }
  // 动态加载 CDN SDK：加载失败也只是云同步不可用，本地存档照常工作、页面不阻塞
  const sc=document.createElement('script');
  sc.src='https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@dev/lib/index.global.js';
  sc.onload=()=>{
    if(typeof WorkBuddyCloud!=='undefined') startCloud();
    else { lastError='云同步组件加载失败'; render(); }
  };
  sc.onerror=()=>{ lastError='云同步组件加载失败，请检查网络'; render(); };
  document.head.appendChild(sc);
}

if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot);
else boot();

/* 供首页「📂 读取存档」查看云端最后一次存档的摘要（不合并、不改动本地）。
   返回 {found, updatedAt, evolved, stages, savedAt}；未登录/非云域名返回 null。 */
async function peekRemoteArchive(){
  if(!ON_CLOUD_HOST || !cloud || !(await sessionGate())) return null;
  try{
    const {data,error}=await cloud.database.from('pokelearn_saves')
      .select('save_json,updated_at').maybeSingle();
    if(error || !data || !data.save_json) return null;
    const save=JSON.parse(data.save_json);
    let evolved=0, stages=0;
    Object.keys(save.pokemon||{}).forEach(id=>{
      const m=save.pokemon[id]||{};
      const st=Math.max(0, Number(m.stage)||0);
      stages+=st; if(st>0) evolved++;
    });
    return { found:true, updatedAt:data.updated_at||null,
             savedAt:save.savedAt||null, evolved, stages };
  }catch(e){ return null; }
}

window.CloudSync={ syncNow, openModal, peekRemoteArchive,
  /* BlendCloud 用：拿共享 cloud 客户端与当前会话（未登录/非云域名时 session 为 null） */
  client:()=>({ cloud, session:session||null }),
  status:()=>({onCloudHost:ON_CLOUD_HOST, signedIn:!!session, lastSyncAt}) };
})();
