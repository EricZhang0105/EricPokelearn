/* 模板可视化：把每个字符的模板变体画成 SVG 拼版，人工核对形状
 *   node tools/glyph_tpl_svg.js > /tmp/tpl.html
 */
const fs=require('fs'), vm=require('vm'), path=require('path');
const ROOT=path.join(__dirname,'..');
const sandbox={ console, Math, JSON, Date, Array, Object, String, Number, Boolean, parseFloat, parseInt, isNaN };
sandbox.window=sandbox; sandbox.globalThis=sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT,'js/glyph-recognizer.js'),'utf8'),sandbox,{filename:'glyph-recognizer.js'});
const GR=sandbox.window.GlyphRec;
/* 从模块里拿不到 TPL，改用 recognize 反推不现实 → 直接从源码里取 TPL 对象 */
const src=fs.readFileSync(path.join(ROOT,'js/glyph-recognizer.js'),'utf8');
const m=src.match(/var TPL=\{[\s\S]*?\n\};/);
const TPL=vm.runInNewContext('(function(){'+src.match(/function pth\(x,y\)\{[\s\S]*?\n\}/)[0]+'\n'+m[0]+'\nreturn TPL;})()');

const CELL=90, PAD=8, COLS=8;
const chars=Object.keys(TPL);
const rows=Math.ceil(chars.length/COLS);
let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${COLS*CELL}" height="${rows*CELL+20}" style="background:#fff">`;
svg+=`<style>text{font:12px monospace;fill:#333}</style>`;
chars.forEach((ch,ci)=>{
  const cx=(ci%COLS)*CELL, cy=Math.floor(ci/COLS)*CELL;
  svg+=`<rect x="${cx}" y="${cy}" width="${CELL}" height="${CELL}" fill="none" stroke="#ddd"/>`;
  TPL[ch].forEach((strokes,vi)=>{
    const s=(CELL-PAD*2)/110, ox=cx+PAD, oy=cy+PAD;
    strokes.forEach(st=>{
      const d=st.map((p,i)=>`${i?'L':'M'}${(ox+p[0]*s).toFixed(1)},${(oy+p[1]*s*0.8).toFixed(1)}`).join(' ');
      svg+=`<path d="${d}" fill="none" stroke="${vi?'#c00':'#06c'}" stroke-width="2" stroke-linecap="round"/>`;
    });
  });
  svg+=`<text x="${cx+4}" y="${cy+CELL-4}">${ch}</text>`;
});
svg+='</svg>';
fs.writeFileSync('/tmp/tpl.html','<body style="margin:0">'+svg+'</body>');
console.log('ok', chars.join(' '));
