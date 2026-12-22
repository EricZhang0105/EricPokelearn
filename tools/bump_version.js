#!/usr/bin/env node
/* 升 Service Worker 缓存版本 + package.json 版本。
   每次云端上新后必须调用：iPad 主屏书签重开时会清掉旧缓存、拿到新题库。 */
const fs=require('fs'), path=require('path');
const ROOT=path.resolve(__dirname,'..');
const swPath=path.join(ROOT,'sw.js'), pjPath=path.join(ROOT,'package.json');
const ccPath=path.join(ROOT,'js','cloud-config.js');
let sw=fs.readFileSync(swPath,'utf8');
const m=sw.match(/pokelearn-v(\d+)/);
if(!m) throw new Error('sw.js 里找不到 pokelearn-vN');
const from=Number(m[1]), to=from+1;
sw=sw.replace('pokelearn-v'+from,'pokelearn-v'+to);
sw=sw.replace(/缓存策略（v\d+）/, '缓存策略（v'+to+'）');
fs.writeFileSync(swPath,sw,'utf8');
let pj=fs.readFileSync(pjPath,'utf8');
pj=pj.replace(/"version":\s*"\d+\.0\.0"/, '"version": "'+to+'.0.0"');
fs.writeFileSync(pjPath,pj,'utf8');
// 同步云端构建号（保留日期部分），避免周更后 cloud-config 落后导致回归脚本版本断言失败
let cc=fs.readFileSync(ccPath,'utf8');
cc=cc.replace(/(POKELEARN_BUILD\s*=\s*')v\d+(\s*·\s*[^']*')/, '$1v'+to+'$2');
fs.writeFileSync(ccPath,cc,'utf8');
// 同步静态资源 ?v= 版本（index.html + sw.js 非注释行），破 iPad 主屏 PWA 旧缓存锁死；
// 周更自动升这一档后，新绘本的拼音/音频清单不会被设备旧缓存挡住。
const idxPath=path.join(ROOT,'index.html');
let idx=fs.readFileSync(idxPath,'utf8');
idx=idx.split('?v='+from).join('?v='+to);
fs.writeFileSync(idxPath,idx,'utf8');
sw=sw.split('\n').map(line=>line.trimStart().startsWith('*')?line:line.split('?v='+from).join('?v='+to)).join('\n');
fs.writeFileSync(swPath,sw,'utf8');
console.log(`版本 v${from} → v${to}（sw / package / cloud-config / ?v= 同步）`);
