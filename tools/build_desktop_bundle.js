#!/usr/bin/env node
/* PokeLearn 桌面版一键构建（随线上版本走）
 *
 *   node tools/build_desktop_bundle.js
 *
 * 从当前仓库源码（vN）重建 Electron 桌面版 arm64 + x64 两个 .app，
 * 输出到 desktop/dist-vN/{mac-arm64,mac}/PokeLearn.app。
 * 构建后自动核对：内置 sw.js 版本、关键网页文件与源码逐字节一致。
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DESKTOP = path.join(ROOT, 'desktop');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const md5 = file => crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex');

const sw = read('sw.js');
const cc = read('js/cloud-config.js');
const vSw = (sw.match(/pokelearn-v(\d+)/) || [])[1];
const vCc = (cc.match(/POKELEARN_BUILD\s*=\s*'v(\d+)/) || [])[1];
if (!vSw || !vCc || vSw !== vCc) {
  throw new Error(`版本号不一致：sw=v${vSw} cloud-config=v${vCc}`);
}
const V = Number(vSw);
const OUT = path.join(DESKTOP, `dist-v${V}`);
const BUILDER = path.join(DESKTOP, 'node_modules', '.bin', 'electron-builder');
if (!fs.existsSync(BUILDER)) throw new Error('桌面版依赖未安装：请在 desktop/ 执行 npm install');

const TARGETS = [
  { arch: 'arm64', dir: 'mac-arm64', native: true },
  { arch: 'x64', dir: 'mac', native: false }
];

const VERIFY_ONLY = process.argv.includes('--verify-only');
for (const t of (VERIFY_ONLY ? [] : TARGETS)) {
  /* electron-builder 会在 output 后再追加架构目录，所以用临时输出目录，最后规整到 dist-vN/<arch>/ */
  const tmp = `.tmp-desktop-v${V}-${t.arch}`;
  console.log(`\n== 构建 v${V} ${t.arch} ==`);
  execFileSync(BUILDER, [
    '--mac', `--${t.arch}`, '--dir', `--config.directories.output=${tmp}`
  ], {
    cwd: DESKTOP,
    env: Object.assign({}, process.env, { CSC_IDENTITY_AUTO_DISCOVERY: 'false' }),
    stdio: 'inherit'
  });
  const src = path.join(DESKTOP, tmp, t.dir, 'PokeLearn.app');
  const dst = path.join(OUT, t.dir, 'PokeLearn.app');
  if (!fs.existsSync(src)) throw new Error(`构建产物缺失：${src}`);
  if (fs.existsSync(dst)) throw new Error(`目标已存在，先人工确认再重建：${dst}`);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.renameSync(src, dst);
  console.log(`产物：${dst}`);
}

const KEY = ['index.html', 'sw.js', 'js/app.js', 'js/math-v2.js', 'js/pokemon.js', 'css/styles.css'];
for (const t of TARGETS) {
  const app = path.join(OUT, t.dir, 'PokeLearn.app', 'Contents', 'Resources', 'app-static');
  const builtSw = fs.readFileSync(path.join(app, 'sw.js'), 'utf8');
  if (!new RegExp(`pokelearn-v${V}`).test(builtSw)) {
    throw new Error(`${t.arch} 内置版本不是 v${V}`);
  }
  for (const rel of KEY) {
    const a = md5(path.join(ROOT, rel));
    const b = md5(path.join(app, rel));
    if (a !== b) throw new Error(`${t.arch} 内置文件与源码不一致：${rel}`);
  }
  console.log(`${t.arch}：内置版本 v${V}，${KEY.length} 个关键文件逐字节一致`);
}
console.log(`\n桌面版 v${V} ${VERIFY_ONLY ? '校验' : '构建'}完成：${OUT}`);
