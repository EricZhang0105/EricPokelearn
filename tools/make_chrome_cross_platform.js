#!/usr/bin/env node
/* 一次性把浏览器回归脚本改成跨平台（Mac/Windows 双机通用）。
 * 1) CHROME 常量：自动探测本机 Chrome（env CHROME > 平台常见路径 > 兜底）
 * 2) profile 路径：/tmp/pl_... → TMP + '/pl_...'（TMP 取自环境变量，跨平台）
 * 幂等：已是跨平台的脚本跳过对应部分。 */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname);

const FILES = [
  'book_voice_check.js', 'book_voice_fix_check.js', 'e_build_dedupe_check.js',
  'fact_family_speed_check.js', 'landscape_bar_check.js', 'mistake_delete_check.js',
  'mistake_kb_tone_check.js', 'rare_en_spell_check.js', 'rare_quiz_kb_check.js',
  'rare_zh_missing_check.js', 'scribble_bar_v135_check.js'
];

const CHROME_SNIPPET = `const CHROME = (function(){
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
/* 跨平台临时目录：Windows 用 TEMP，Mac/Linux 用 TMPDIR，兜底 /tmp */
const TMP = process.env.TEMP || process.env.TMPDIR || '/tmp';`;

let changed = 0;
for(const name of FILES){
  const f = path.join(ROOT, name);
  if(!fs.existsSync(f)){ console.log('跳过（不存在）', name); continue; }
  let src = fs.readFileSync(f, 'utf8');
  const before = src;

  /* ① CHROME 常量 */
  if(/const CHROME\s*=\s*'\/Applications\/Google Chrome\.app/.test(src)){
    src = src.replace(/const CHROME\s*=\s*'\/Applications\/Google Chrome\.app\/Contents\/MacOS\/Google Chrome';/, CHROME_SNIPPET);
  } else if(/const CHROME\s*=\s*process\.platform === 'darwin'/.test(src)){
    /* v135/v125 旧跨平台写法 → 升级为探测版并注入 TMP */
    src = src.replace(/const CHROME\s*=\s*process\.platform === 'darwin'[\s\S]*?;\s*(?=\n)/, CHROME_SNIPPET);
  }
  /* 若之前已注入过探测版但没 TMP，补上 TMP */
  if(/const CHROME\s*=\s*\(function/.test(src) && !/\bconst TMP\s*=/.test(src)){
    src = src.replace(/(const CHROME\s*=\s*\(function[\s\S]*?\n\}\)\(\);)/, '$1\nconst TMP = process.env.TEMP || process.env.TMPDIR || \'/tmp\';');
  }

  /* ② profile 路径：把 '/tmp/pl_xxx' 字面量替换为 TMP + '/pl_xxx' */
  src = src.replace(/'\/tmp\/(pl_[^']+)'/g, (m, rest) => `TMP + '/${rest}'`);
  src = src.replace(/"\/tmp\/(pl_[^"]+)"/g, (m, rest) => `TMP + '/${rest}'`);

  if(src !== before){
    fs.writeFileSync(f, src, 'utf8');
    changed++;
    console.log('已改', name);
  } else {
    console.log('跳过（已是跨平台）', name);
  }
}
console.log(`完成：改 ${changed} 个 / 共 ${FILES.length} 个`);
