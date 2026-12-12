/* v96 回归：iPad 主屏书签划掉后台后免登录 + 最新进度自动补同步
 *   node tools/cloud_persist_check.js
 *
 * 用 VM 模拟真实 cloud-sync.js 运行环境（localStorage / cookie / SDK / DOM），
 * 覆盖：① 登录快照写三处；② SDK 误报 SIGNED_OUT 不清快照；③ 冷启动从快照
 * 恢复登录；④ 回前台补同步；⑤ 划后台立即上传；⑥ 显式退出才清快照。 */
const fs=require('fs'),vm=require('vm'),path=require('path');
const ROOT=path.join(__dirname,'..');
const F=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
let pass=0,fail=0;
const ok=(n,c,extra)=>{ if(c){pass++;console.log('  PASS',n);}else{fail++;console.log('  FAIL',n,extra===undefined?'':extra);} };
const tick=async(n=6)=>{ for(let i=0;i<n;i++) await new Promise(r=>setTimeout(r,0)); };
const waitFor=async(fn,n=60)=>{ for(let i=0;i<n;i++){ if(fn()) return true; await new Promise(r=>setTimeout(r,0)); } return !!fn(); };
/* 用真实 SDK 的驼峰字段（parseSession 输出），不能用下划线假字段，
   否则测不出 v98 那个「真实会话被判无效」的 bug。 */
const SAVE_SESSION={user:{id:'u1',email:'kid@example.com',name:'Kid'},
  accessToken:'access-1',refreshToken:'refresh-1',expiresAt:Date.now()+3600000};

/* ---------- 构造一个隔离的 App 运行环境 ---------- */
function makeCtx(seed){
  const LS=Object.assign({},seed && seed.ls || {});
  const cookieBox={value:(seed && seed.cookie)||''};
  const docL={},winL={},els={};
  const mkEl=()=>({innerHTML:'',textContent:'',value:'',className:'',id:'',
    classList:{toggle(){},add(){},remove(){}},onclick:null,appendChild(){},focus(){}});
  const state={sdkSession:null,pushCount:0,pullCount:0,authHandler:null,modalCreated:false};
  const ctx={
    console,Math,JSON,Date,Set,Map,Array,Object,String,Number,Boolean,
    setTimeout,clearTimeout,setInterval,clearInterval,URL,
    localStorage:{ getItem:k=>(k in LS?LS[k]:null), setItem:(k,v)=>{LS[k]=String(v)},
      removeItem:k=>{delete LS[k]}, clear:()=>{Object.keys(LS).forEach(k=>delete LS[k]);} },
    document:{
      readyState:'complete', visibilityState:'visible',
      get cookie(){return cookieBox.value}, set cookie(v){ cookieBox.value=String(v); },
      querySelector(sel){
        if(sel==='#cloudModal') return state.modalCreated ? (els[sel]||(els[sel]=mkEl())) : null;
        return els[sel]||(els[sel]=mkEl());
      },
      createElement(){ return mkEl(); },
      addEventListener(t,fn){ (docL[t]||(docL[t]=[])).push(fn); },
      body:{appendChild(){ state.modalCreated=true; }},
      head:{appendChild(){}},
    },
    location:{ hostname:'wbapp-test.app.workbuddy.host',
      href:'https://wbapp-test.app.workbuddy.host/?sharecode=ABC',
      pathname:'/', searchParams:new URL('https://wbapp-test.app.workbuddy.host/?sharecode=ABC').searchParams,
      assign(){},replace(){} },
    history:{replaceState(){}},
    navigator:{userAgent:'node'},
    addEventListener(t,fn){ (winL[t]||(winL[t]=[])).push(fn); },
    toastMsg(){},
    Store:{ data:{pokemon:{},lessonDone:{}}, mergeSave(){ return null; } },
  };
  ctx.window=ctx; ctx.globalThis=ctx;
  ctx.WorkBuddyCloud={ createWorkBuddyCloud(){
    return {
      auth:{
        sessions:{ store:{ read:()=>state.sdkSession, write:s=>{state.sdkSession=s;} } },
        async getSession(){ return state.forceSignedOut
          ? {data:null,error:{message:'refresh fail'}}
          : {data:state.sdkSession,error:state.sdkSession?null:{message:'no session'}}; },
        async refreshSession(){ return state.forceSignedOut
          ? {data:null,error:{message:'refresh fail'}}
          : {data:state.sdkSession,error:state.sdkSession?null:{message:'refresh fail'}}; },
        onAuthStateChange(fn){ state.authHandler=fn; },
        async signOut(){ state.sdkSession=null; if(state.authHandler) state.authHandler('SIGNED_OUT',null); return {error:null}; },
        async sendOtp(){ return {data:{verificationId:'v'},error:null}; },
        async verifyOtp(){ return {data:SAVE_SESSION,error:null}; },
        async signInWithOAuth(){ return {data:{url:''},error:null}; },
      },
      database:{ from(){
        return {
          select(cols){ return {
            async maybeSingle(){
              if(cols && cols.indexOf('save_json')>=0){ state.pullCount++; return {data:null,error:null}; }
              return {data:{id:'row1'},error:null};
            },
            eq(){ return { select:async()=>({error:null,data:[{id:'row1'}]}) }; },
          }; },
          async update(){ state.pushCount++; return { eq:()=>({ select:async()=>({error:null,data:[{id:'row1'}]}) }) }; },
          async insert(){ state.pushCount++; return { select:async()=>({error:null,data:[{id:'row1'}]}) }; },
        };
      } },
    };
  }};
  vm.createContext(ctx);
  for(const f of ['js/cloud-config.js','js/cloud-sync.js'])
    vm.runInContext(F(f),ctx,{filename:f});
  ctx.__state=state; ctx.__docL=docL; ctx.__winL=winL; ctx.__LS=LS; ctx.__cookie=cookieBox;
  ctx.__fire=(where,type)=>{ const L=(where==='doc'?docL:winL)[type]||[]; L.forEach(fn=>fn()); };
  return ctx;
}

(async()=>{
  /* ---------- ① 登录快照写三处 ---------- */
  const c1=makeCtx();
  await tick();
  c1.__state.authHandler('SIGNED_IN',SAVE_SESSION);
  await tick();
  const snap=JSON.parse(c1.__LS['pokelearn.cloud.session.v1']||'null');
  ok('登录后写入 localStorage 快照', !!snap && snap.user.email==='kid@example.com');
  ok('快照带时间戳 _plSavedAt', !!snap && Number(snap._plSavedAt)>0);
  ok('同时写入 cookie 快照', /pokelearn_device=/.test(c1.__cookie.value));

  /* ---------- ② SDK 误报 SIGNED_OUT 不清快照 ---------- */
  c1.__state.authHandler('SIGNED_OUT',null);
  await tick();
  ok('SDK 误报 SIGNED_OUT 后 localStorage 快照仍在', !!c1.__LS['pokelearn.cloud.session.v1']);
  ok('SDK 误报 SIGNED_OUT 后 cookie 快照仍在', /pokelearn_device=/.test(c1.__cookie.value));

  /* ---------- ③ 冷启动从快照恢复登录 ---------- */
  const c2=makeCtx({ls:Object.assign({},c1.__LS),cookie:c1.__cookie.value});
  await tick(10);
  ok('划掉后台再打开仍显示已登录（status.signedIn）', c2.CloudSync.status().signedIn===true);
  ok('快照被补回 SDK store', c2.__state.sdkSession && c2.__state.sdkSession.user.id==='u1');

  /* ---------- ④ 回到前台补同步 ---------- */
  await waitFor(()=>c2.__state.pullCount>0 && c2.__state.pushCount>0);  // 冷启动自身的首次同步先跑完
  const beforePull=c2.__state.pullCount, beforePush=c2.__state.pushCount;
  c2.document.visibilityState='visible';
  c2.__fire('doc','visibilitychange');
  await waitFor(()=>c2.__state.pullCount>beforePull && c2.__state.pushCount>beforePush);
  ok('回前台触发云端拉取合并', c2.__state.pullCount>beforePull, `${beforePull}->${c2.__state.pullCount}`);
  ok('回前台触发进度推回云端', c2.__state.pushCount>beforePush, `${beforePush}->${c2.__state.pushCount}`);

  /* ---------- ⑤ 划到后台立即上传 ---------- */
  const beforeHide=c2.__state.pushCount;
  c2.document.visibilityState='hidden';
  c2.__fire('doc','visibilitychange');
  await waitFor(()=>c2.__state.pushCount>beforeHide);
  ok('划后台立即上传挂起进度', c2.__state.pushCount>beforeHide, `${beforeHide}->${c2.__state.pushCount}`);
  ok('注册了 pagehide 立即上传钩子', (c2.__winL['pagehide']||[]).length>0);
  ok('注册了 beforeunload 立即上传钩子', (c2.__winL['beforeunload']||[]).length>0);

  /* ---------- ⑥ 显式退出才清快照 ---------- */
  c2.document.visibilityState='visible';
  const logoutEl=c2.document.querySelector('#cloudLogout');
  ok('退出按钮已绑定', typeof logoutEl.onclick==='function');
  if(typeof logoutEl.onclick==='function') await logoutEl.onclick();
  await tick();
  ok('显式退出清掉 localStorage 快照', !c2.__LS['pokelearn.cloud.session.v1']);
  ok('显式退出清掉 cookie 快照', !/pokelearn_device=.*kid/.test(c2.__cookie.value));
  ok('显式退出后状态变未登录', c2.CloudSync.status().signedIn===false);

  /* ---------- ⑦ 同步时 SDK 误报 SIGNED_OUT 不能踢回登录页（v97 bug） ---------- */
  const c3=makeCtx();
  await tick();
  c3.__state.authHandler('SIGNED_IN',SAVE_SESSION);
  await tick();
  c3.__state.forceSignedOut=true;
  c3.__state.sdkSession=null;
  c3.__state.authHandler('SIGNED_OUT',null);   // SDK 刷新失败误报
  await tick(10);
  ok('误报 SIGNED_OUT 后仍保持已登录', c3.CloudSync.status().signedIn===true);
  const syncBtn=c3.document.querySelector('#cloudSyncNow');
  ok('「立即同步」按钮仍在', typeof syncBtn.onclick==='function');
  if(typeof syncBtn.onclick==='function') await syncBtn.onclick();
  await tick(10);
  ok('点同步后没有被踢回登录界面', c3.CloudSync.status().signedIn===true
    && /立即同步/.test(c3.document.querySelector('#cloudBody').innerHTML));
  ok('误报 SIGNED_OUT 不重入递归', c3.CloudSync.status().signedIn===true);

  /* ---------- ⑧ 静态接线断言 ---------- */
  const cs=F('js/cloud-sync.js'), sw=F('sw.js'), cc=F('js/cloud-config.js'), pkg=JSON.parse(F('package.json'));
  const ver=String(pkg.version).split('.')[0];
  ok('三处快照：localStorage + cookie + IndexedDB 均在源码中',
    /SESSION_BACKUP_KEY/.test(cs) && /document\.cookie/.test(cs) && /indexedDB\.open/.test(cs));
  ok('freshestSession 取最新快照', /function freshestSession/.test(cs) && /_plSavedAt/.test(cs));
  ok('SIGNED_OUT 误报不清快照', /SIGNED_OUT' && !userLoggedOut/.test(cs));
  ok('resolveSession 刷新失败回退快照', /usableSession\(cached\) \? cached : null/.test(cs));
  ok('usableSession 认 SDK 驼峰字段（v98 关键）', /s\.accessToken \|\| s\.refreshToken/.test(cs));
  ok('onVisibility 回前台补同步', /function onVisibility/.test(cs) && /await syncNow\(false\)/.test(cs));
  ok('push 成功清待同步标记', /lastSyncAt=Date\.now\(\); clearPending\(\)/.test(cs));
  ok('sw 预缓存 cloud-sync.js', /'\.\/js\/cloud-sync\.js(\?v=\d+)?'/.test(sw));
  ok('sw 缓存版本 v'+ver, new RegExp('pokelearn-v'+ver).test(sw));
  ok('cloud-config 版本 v'+ver, new RegExp('v'+ver+' · ').test(cc));

  console.log(`\n========== ${pass} PASS / ${fail} FAIL ==========`);
  process.exit(fail?1:0);
})().catch(e=>{ console.log('TEST ERROR',e && e.stack || e); process.exit(1); });
