/* =========================================================
   PokeLearn · 绘本库（Picture Book Library）
   ---------------------------------------------------------
   1) 插画引擎：纯内联 SVG，无外部图片依赖，离线可用、体积极小
   2) 绘本数据：中文 / English 两库，K1 / K2 / P1 / P2 四档
   3) 上新机制：按数组顺序每 5 本为一周，从 BOOK_RELEASE.start 起
      每周一自动解锁下一批 5 本；旧绘本永不下架，持续累积
   ========================================================= */

/* ---------------- 分级 ---------------- */
const BOOK_LEVELS = [
  { id:'k1', label:'K1', cn:'幼儿园低班', age:'4–5 岁', color:'#FF8A3D' },
  { id:'k2', label:'K2', cn:'幼儿园高班', age:'5–6 岁', color:'#3DA5FF' },
  { id:'p1', label:'P1', cn:'小学一年级', age:'6–7 岁', color:'#7A6EF0' },
  { id:'p2', label:'P2', cn:'小学二年级', age:'7–8 岁', color:'#46C98B' },
  /* v69：补齐小学三–六年级，高年级不用再和 K1 混在一个书架上找书 */
  { id:'p3', label:'P3', cn:'小学三年级', age:'8–9 岁', color:'#E0A32E' },
  { id:'p4', label:'P4', cn:'小学四年级', age:'9–10 岁', color:'#E2739B' },
  { id:'p5', label:'P5', cn:'小学五年级', age:'10–11 岁', color:'#3FA9A0' },
  { id:'p6', label:'P6', cn:'小学六年级', age:'11–12 岁', color:'#8A6FD1' }
];
const BOOK_LANGS = [
  { id:'zh', label:'中文绘本', flag:'🇨🇳', color:'#FF5C8A' },
  { id:'en', label:'English', flag:'🔤', color:'#3DA5FF' }
];

/* 第一批绘本上线的那个周一；之后每周一自动 +5 本
   （起始周已往前推，让书架一开始就有积累；新书按周一批批放出） */
const BOOK_RELEASE = { start:'2026-10-12', perWeek:5 };

/* =========================================================
   一、SVG 插画引擎
   viewBox 400 × 260，地平线 y=210
   ========================================================= */
const ART_W = 400, ART_H = 260, GROUND = 210;

const SKY_KEYS = { sun:1, moon:1, star:1, cloud:1, bird:1, kite:1, rainbow:1, bolt:1 };

/* v123 真实立绘：宝可梦/角色直接用官方图与 AI 形象图渲染，不再画 SVG 简笔。
    art spec 里写这些 key 即出真图；图片本地离线可用。 */
const PHOTO_KEYS = {
  pikachu:'img/pokemon/25.webp', bulbasaur:'img/pokemon/1.webp',
  charmander:'img/pokemon/4.webp', squirtle:'img/pokemon/7.webp',
  meowth:'img/pokemon/52.webp', wobbuffet:'img/pokemon/202.webp',
  eevee:'img/pokemon/133.webp', psyduck:'img/pokemon/54.webp',
  jigglypuff:'img/pokemon/39.webp', gastly:'img/pokemon/92.webp',
  rattata:'img/pokemon/129.webp',
  /* v137 小智8集故事新增宝可梦 */
  charizard:'img/pokemon/6.webp', pidgey:'img/pokemon/16.webp',
  emolga:'img/pokemon/587.webp', machoke:'img/pokemon/67.webp',
  onix:'img/pokemon/95.webp', arbok:'img/pokemon/24.webp',
  koffing:'img/pokemon/109.webp',
  /* v138 英文睡前故事新增宝可梦 */
  clefairy:'img/pokemon/35.webp', lapras:'img/pokemon/131.webp',
  pichu:'img/pokemon/172.webp', snorlax:'img/pokemon/143.webp',
  munchlax:'img/pokemon/446.webp',
  ash:'img/characters/ash.webp', jessie:'img/characters/jessie.webp',
  james:'img/characters/james.webp', boss:'img/characters/boss.webp'
};
function photoShape(key,x,y,s){
  const src = PHOTO_KEYS[key];
  if(!src) return '';
  const size = Math.round(80*s);
  return `<image href="${src}" x="${x-size/2}" y="${y-size}" width="${size}" height="${size}" preserveAspectRatio="xMidYMax meet"/>`;
}

const ITEM_SCALE = {
  tree:1.35, house:1.35, castle:1.3, bridge:1.05, car:1.1, boat:1.05, rainbow:1.5,
  apple:0.78, banana:0.78, watermelon:0.8, grapes:0.78, flower:0.75,
  ball:0.8, seed:0.7, leaf:0.7, bug:0.7, box:0.85, hat:0.8, cake:0.9,
  book:0.8, umbrella:0.95, pan:0.95, drum:0.95, cat:1, dog:1, rabbit:1, bear:1, duck:1,
  bird:0.9, fish:0.95, child:1, sprout:0.85, plant:0.85, seaweed:0.9,
  moon:1, sun:1, star:1, cloud:1, kite:1,
  /* v122 小智冒险系列 */
  pika:1.05, rocket:1.2, bolt:1,
  /* v123 故事场景 */
  cave:1.6, fire:0.9, tail:0.8, food:0.8, shell:0.8, sea:1.5, water:1.1
};

const SHAPES = {
  /* ---- 天空 ---- */
  sun:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <circle r="27" fill="#FFCE4A"/><circle r="20" fill="#FFDA6B"/>
      ${Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;
        return `<line x1="${(Math.cos(a)*34).toFixed(1)}" y1="${(Math.sin(a)*34).toFixed(1)}"
          x2="${(Math.cos(a)*44).toFixed(1)}" y2="${(Math.sin(a)*44).toFixed(1)}"
          stroke="#FFCE4A" stroke-width="5" stroke-linecap="round"/>`;}).join('')}
    </g>`,
  moon:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M10,-28 A28,28 0 1,0 10,28 A22,22 0 1,1 10,-28 Z" fill="#FFF0BF"/>
      <circle cx="-4" cy="-6" r="4" fill="#F3DFA0" opacity=".7"/>
      <circle cx="2" cy="10" r="3" fill="#F3DFA0" opacity=".7"/>
    </g>`,
  star:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <polygon points="0,-13 4,-4 13,-4 6,2 8,11 0,6 -8,11 -6,2 -13,-4 -4,-4" fill="#FFE066"/>
    </g>`,
  cloud:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})" opacity=".95">
      <ellipse cx="-16" cy="2" rx="18" ry="14" fill="#fff"/>
      <ellipse cx="4" cy="-4" rx="22" ry="18" fill="#fff"/>
      <ellipse cx="24" cy="4" rx="15" ry="12" fill="#fff"/>
      <rect x="-16" y="2" width="40" height="14" rx="7" fill="#fff"/>
    </g>`,
  rainbow:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})" fill="none" stroke-linecap="round">
      <path d="M-90,30 A90,90 0 0,1 90,30" stroke="#FF7A7A" stroke-width="9"/>
      <path d="M-78,30 A78,78 0 0,1 78,30" stroke="#FFC15E" stroke-width="9"/>
      <path d="M-66,30 A66,66 0 0,1 66,30" stroke="#8FE08F" stroke-width="9"/>
      <path d="M-54,30 A54,54 0 0,1 54,30" stroke="#7EC8FF" stroke-width="9"/>
      <path d="M-42,30 A42,42 0 0,1 42,30" stroke="#B79BFF" stroke-width="9"/>
    </g>`,
  kite:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <polygon points="0,-26 20,0 0,30 -20,0" fill="#FF6B6B"/>
      <line x1="0" y1="-26" x2="0" y2="30" stroke="#fff" stroke-width="2" opacity=".8"/>
      <line x1="-20" y1="0" x2="20" y2="0" stroke="#fff" stroke-width="2" opacity=".8"/>
      <path d="M0,30 q10,14 -4,22 q12,6 2,20" stroke="#FF9A9A" stroke-width="3" fill="none"/>
    </g>`,

  /* ---- 自然 ---- */
  tree:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <rect x="-9" y="-46" width="18" height="48" rx="6" fill="#B57A46"/>
      <circle cx="0" cy="-72" r="40" fill="#5FC46E"/>
      <circle cx="-26" cy="-56" r="26" fill="#71D07E"/>
      <circle cx="26" cy="-56" r="26" fill="#4FB761"/>
      <circle cx="0" cy="-88" r="24" fill="#7BD98A"/>
    </g>`,
  flower:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M0,0 L0,-26" stroke="#4FAE5A" stroke-width="4" stroke-linecap="round"/>
      <path d="M0,-14 q-12,-6 -14,4 q12,4 14,-4" fill="#6FCB78"/>
      ${[0,72,144,216,288].map(d=>{
        const a=d*Math.PI/180;
        return `<circle cx="${(Math.cos(a)*11).toFixed(1)}" cy="${(-30+Math.sin(a)*11).toFixed(1)}" r="9" fill="#FF9AC0"/>`;
      }).join('')}
      <circle cx="0" cy="-30" r="7" fill="#FFD34E"/>
    </g>`,
  seed:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <ellipse cx="0" cy="-8" rx="10" ry="13" fill="#A9724A"/>
      <ellipse cx="-3" cy="-11" rx="3" ry="5" fill="#C99567"/>
    </g>`,
  sprout:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M0,0 L0,-30" stroke="#5FBF6B" stroke-width="5" stroke-linecap="round"/>
      <path d="M0,-24 q-16,-14 -24,-2 q12,12 24,2" fill="#6FD07C"/>
      <path d="M0,-18 q16,-14 24,-2 q-12,12 -24,2" fill="#58BE68"/>
    </g>`,
  plant:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M0,0 L0,-42" stroke="#4FAE5A" stroke-width="5" stroke-linecap="round"/>
      <path d="M0,-16 q-18,-8 -22,4 q16,8 22,-4" fill="#6FCB78"/>
      <path d="M0,-26 q18,-8 22,4 q-16,8 -22,-4" fill="#57B968"/>
      <path d="M0,-40 q-14,-10 -20,-2 q12,10 20,2" fill="#7BD98A"/>
    </g>`,
  leaf:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M0,0 q-14,-16 0,-30 q14,14 0,30" fill="#E5A93D"/>
      <path d="M0,0 L0,-28" stroke="#C98B2A" stroke-width="2"/>
    </g>`,
  seaweed:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})" stroke="#3FA86B" stroke-width="7"
      fill="none" stroke-linecap="round">
      <path d="M-10,0 q10,-18 -2,-34 q-12,-16 2,-30"/>
      <path d="M10,0 q-10,-16 2,-30 q12,-14 -2,-26"/>
    </g>`,

  /* ---- 建筑与物品 ---- */
  house:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <rect x="-46" y="-56" width="92" height="58" fill="#FFE0B2"/>
      <polygon points="-56,-56 0,-96 56,-56" fill="#E2603F"/>
      <rect x="-12" y="-30" width="24" height="32" rx="3" fill="#B5723F"/>
      <rect x="-38" y="-44" width="20" height="18" rx="3" fill="#8FD3F4"/>
      <rect x="18" y="-44" width="20" height="18" rx="3" fill="#8FD3F4"/>
      <circle cx="38" cy="-84" r="5" fill="#FFF3C4"/>
    </g>`,
  castle:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <rect x="-44" y="-52" width="88" height="54" fill="#F3D9A4"/>
      <rect x="-44" y="-64" width="88" height="14" fill="#E4C489"/>
      <rect x="-38" y="-86" width="20" height="26" fill="#F3D9A4"/>
      <rect x="18" y="-86" width="20" height="26" fill="#F3D9A4"/>
      <polygon points="-38,-86 -28,-104 -18,-86" fill="#E2603F"/>
      <polygon points="18,-86 28,-104 38,-86" fill="#E2603F"/>
      <rect x="-10" y="-30" width="20" height="32" rx="9" fill="#B5723F"/>
    </g>`,
  boat:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M-56,0 q56,20 112,0 l-10,-14 h-92 z" fill="#E2603F"/>
      <rect x="-4" y="-70" width="5" height="58" fill="#B5723F"/>
      <path d="M1,-66 l42,44 h-42 z" fill="#FFF6E0"/>
      <path d="M-6,-60 l-26,38 h26 z" fill="#FFD9A8"/>
    </g>`,
  car:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <rect x="-52" y="-38" width="104" height="30" rx="12" fill="#5AA9F0"/>
      <path d="M-28,-38 q10,-22 28,-22 q18,0 26,22 z" fill="#8FC7F7"/>
      <circle cx="-28" cy="-6" r="12" fill="#3B3B3B"/><circle cx="-28" cy="-6" r="5" fill="#CFCFCF"/>
      <circle cx="30" cy="-6" r="12" fill="#3B3B3B"/><circle cx="30" cy="-6" r="5" fill="#CFCFCF"/>
      <rect x="44" y="-32" width="8" height="6" rx="3" fill="#FFE066"/>
    </g>`,
  /* v69：石拱桥（P3–P6 的「村口的老桥」等故事要用） */
  bridge:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M-64,4 q64,-52 128,0" fill="none" stroke="#B99B73" stroke-width="9" stroke-linecap="round"/>
      <rect x="-70" y="-6" width="140" height="8" rx="4" fill="#9A7B57"/>
      <rect x="-58" y="0" width="9" height="30" fill="#A98A66"/>
      <rect x="49" y="0" width="9" height="30" fill="#A98A66"/>
      <path d="M-70,26 q70,10 140,0" fill="none" stroke="#8CD24C" stroke-width="6" stroke-linecap="round"/>
    </g>`,
  cake:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <ellipse cx="0" cy="0" rx="40" ry="7" fill="#EADFD0"/>
      <rect x="-34" y="-26" width="68" height="26" rx="6" fill="#FFC7DA"/>
      <rect x="-28" y="-44" width="56" height="20" rx="6" fill="#FFE1EC"/>
      <path d="M-34,-26 q34,10 68,0" fill="none" stroke="#FF9AC0" stroke-width="5"/>
      <rect x="-2" y="-62" width="4" height="18" fill="#7EC8FF"/>
      <path d="M0,-64 q6,-10 0,-14 q-6,4 0,14" fill="#FFB43D"/>
      ${[-20,0,20].map(x=>`<circle cx="${x}" cy="-32" r="3" fill="#FF6B9A"/>`).join('')}
    </g>`,
  ball:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <circle cx="0" cy="-20" r="20" fill="#FF6B6B"/>
      <path d="M-20,-20 q20,-14 40,0 q-20,14 -40,0" fill="#FFE1E1"/>
      <circle cx="0" cy="-20" r="20" fill="none" stroke="#E14C4C" stroke-width="2"/>
    </g>`,
  box:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <rect x="-24" y="-30" width="48" height="30" fill="#D9A96C"/>
      <rect x="-26" y="-36" width="52" height="8" fill="#E8BE84"/>
      <line x1="0" y1="-36" x2="0" y2="0" stroke="#C08F55" stroke-width="3"/>
    </g>`,
  hat:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <ellipse cx="0" cy="-4" rx="30" ry="8" fill="#E14C4C"/>
      <path d="M-16,-4 q0,-26 16,-26 q16,0 16,26 z" fill="#FF6B6B"/>
      <rect x="-16" y="-10" width="32" height="6" fill="#FFE1E1"/>
    </g>`,
  umbrella:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M-42,-34 q42,-46 84,0 q-21,-10 -42,0 q-21,-10 -42,0 z" fill="#FF7A9A"/>
      <line x1="0" y1="-34" x2="0" y2="6" stroke="#8A6A3A" stroke-width="4"/>
      <path d="M0,6 q10,0 10,-10" stroke="#8A6A3A" stroke-width="4" fill="none" stroke-linecap="round"/>
    </g>`,
  book:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <rect x="-26" y="-32" width="52" height="32" rx="4" fill="#5AA9F0"/>
      <rect x="-26" y="-32" width="10" height="32" fill="#3D8FD8"/>
      <rect x="-12" y="-26" width="32" height="4" fill="#fff" opacity=".85"/>
      <rect x="-12" y="-18" width="22" height="4" fill="#fff" opacity=".6"/>
    </g>`,
  pan:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <rect x="-30" y="-14" width="44" height="10" rx="5" fill="#7E8C99"/>
      <ellipse cx="-6" cy="-9" rx="26" ry="8" fill="#A9B6C1"/>
      <rect x="12" y="-18" width="34" height="7" rx="3.5" fill="#5C6670"/>
    </g>`,
  drum:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <rect x="-24" y="-40" width="48" height="40" rx="6" fill="#E2603F"/>
      <ellipse cx="0" cy="-40" rx="24" ry="9" fill="#FFE9C7"/>
      <ellipse cx="0" cy="-40" rx="24" ry="9" fill="none" stroke="#C24E30" stroke-width="3"/>
      <path d="M-14,-20 l28,0 M-14,-8 l28,0" stroke="#FFE9C7" stroke-width="3"/>
    </g>`,
  apple:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <circle cx="0" cy="-18" r="17" fill="#E14C4C"/>
      <path d="M0,-34 q2,-8 10,-10" stroke="#7A5230" stroke-width="3" fill="none"/>
      <path d="M2,-40 q12,-8 16,2 q-12,8 -16,-2" fill="#5FC46E"/>
    </g>`,
  banana:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M-20,-30 q6,26 30,24 q14,-2 8,-8 q-26,2 -30,-20 z" fill="#FFD93D"/>
      <path d="M-20,-30 q6,26 30,24" fill="none" stroke="#E8B81F" stroke-width="2"/>
    </g>`,
  watermelon:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M-26,-6 a26,26 0 0,0 52,0 z" fill="#EF5B5B"/>
      <path d="M-26,-6 a26,26 0 0,0 52,0" fill="none" stroke="#5FC46E" stroke-width="6"/>
      <circle cx="-10" cy="-8" r="2.6" fill="#3B2B20"/>
      <circle cx="4" cy="-12" r="2.6" fill="#3B2B20"/>
      <circle cx="14" cy="-6" r="2.6" fill="#3B2B20"/>
    </g>`,
  grapes:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      ${[[-10,-10],[6,-12],[-16,-22],[0,-24],[14,-24],[-8,-34],[8,-36]].map(([cx,cy])=>
        `<circle cx="${cx}" cy="${cy}" r="8" fill="#9B6BD6"/>`).join('')}
      <path d="M0,-42 q6,-10 16,-10" stroke="#5FA84A" stroke-width="3" fill="none"/>
    </g>`,
  bug:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <ellipse cx="0" cy="-8" rx="12" ry="9" fill="#6B4A2F"/>
      <circle cx="-12" cy="-12" r="6" fill="#4A3220"/>
      <path d="M-16,-18 l-6,-8 M-8,-20 l-2,-10 M0,-8 l-10,6 M0,-8 l10,6" stroke="#4A3220" stroke-width="2"/>
    </g>`,

  /* ---- 动物 ---- */
  cat:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M30,-40 q28,-14 20,16" fill="none" stroke="#F2A45C" stroke-width="11" stroke-linecap="round"/>
      <ellipse cx="0" cy="-28" rx="34" ry="28" fill="#F2A45C"/>
      <circle cx="-14" cy="-70" r="26" fill="#F7B472"/>
      <path d="M-34,-86 l-3,-22 20,12 z" fill="#F7B472"/>
      <path d="M4,-86 l3,-22 -20,12 z" fill="#F7B472"/>
      <circle cx="-22" cy="-72" r="3.4" fill="#3B2B20"/>
      <circle cx="-6" cy="-72" r="3.4" fill="#3B2B20"/>
      <path d="M-16,-62 q2.5,4 5,0" fill="none" stroke="#3B2B20" stroke-width="2.4" stroke-linecap="round"/>
      <line x1="-26" y1="-64" x2="-42" y2="-68" stroke="#C98B4A" stroke-width="1.6"/>
      <line x1="-26" y1="-60" x2="-42" y2="-58" stroke="#C98B4A" stroke-width="1.6"/>
      <ellipse cx="-24" cy="-40" rx="12" ry="9" fill="#FFD9B0" opacity=".55"/>
    </g>`,
  dog:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M32,-38 q26,-16 18,10" fill="none" stroke="#C98A57" stroke-width="10" stroke-linecap="round"/>
      <ellipse cx="0" cy="-28" rx="32" ry="26" fill="#C98A57"/>
      <circle cx="-14" cy="-66" r="24" fill="#E0A46C"/>
      <ellipse cx="-32" cy="-64" rx="9" ry="17" fill="#A96F42" transform="rotate(-12 -32 -64)"/>
      <ellipse cx="-2" cy="-62" rx="13" ry="10" fill="#F3D3B0"/>
      <circle cx="-20" cy="-68" r="3.2" fill="#3B2B20"/>
      <circle cx="-8" cy="-68" r="3.2" fill="#3B2B20"/>
      <ellipse cx="-6" cy="-60" rx="5" ry="4" fill="#3B2B20"/>
      <path d="M-6,-56 q0,6 -6,8" stroke="#A96F42" stroke-width="2" fill="none"/>
    </g>`,
  rabbit:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <ellipse cx="0" cy="-24" rx="26" ry="23" fill="#F7F4EF"/>
      <circle cx="-6" cy="-58" r="20" fill="#FFFFFF"/>
      <ellipse cx="-14" cy="-92" rx="7" ry="22" fill="#FFFFFF"/>
      <ellipse cx="-14" cy="-92" rx="3" ry="15" fill="#FFC6D8"/>
      <ellipse cx="2" cy="-94" rx="7" ry="21" fill="#FFFFFF"/>
      <ellipse cx="2" cy="-94" rx="3" ry="14" fill="#FFC6D8"/>
      <circle cx="-13" cy="-60" r="2.8" fill="#3B2B20"/>
      <circle cx="1" cy="-60" r="2.8" fill="#3B2B20"/>
      <path d="M-8,-53 q2,3 4,0" stroke="#E58AA8" stroke-width="2" fill="none"/>
      <circle cx="20" cy="-18" r="6" fill="#F1EDE4"/>
    </g>`,
  bear:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <ellipse cx="0" cy="-30" rx="32" ry="27" fill="#C08F63"/>
      <circle cx="-14" cy="-70" r="23" fill="#D2A377"/>
      <circle cx="-32" cy="-86" r="9" fill="#D2A377"/>
      <circle cx="2" cy="-88" r="9" fill="#D2A377"/>
      <ellipse cx="-14" cy="-64" rx="11" ry="8" fill="#F0D7B4"/>
      <circle cx="-20" cy="-72" r="2.8" fill="#3B2B20"/>
      <circle cx="-6" cy="-72" r="2.8" fill="#3B2B20"/>
      <ellipse cx="-14" cy="-64" rx="4" ry="3" fill="#3B2B20"/>
      <ellipse cx="-26" cy="-34" rx="11" ry="8" fill="#E3CBA8" opacity=".6"/>
    </g>`,
  duck:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <ellipse cx="4" cy="-20" rx="30" ry="19" fill="#FFD93D"/>
      <path d="M-8,-18 q14,-6 20,4 q-14,8 -20,-4" fill="#F0C42A"/>
      <circle cx="-18" cy="-48" r="16" fill="#FFE066"/>
      <path d="M-32,-46 l-16,4 l16,6 z" fill="#FF9A3D"/>
      <circle cx="-22" cy="-52" r="2.6" fill="#3B2B20"/>
      <path d="M-2,-4 l0,4 M12,-4 l0,4" stroke="#FF9A3D" stroke-width="3"/>
    </g>`,
  bird:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <ellipse cx="0" cy="-18" rx="22" ry="16" fill="#5BB8F0"/>
      <circle cx="-16" cy="-38" r="12" fill="#7ECBF7"/>
      <path d="M-27,-38 l-12,4 l12,5 z" fill="#FFB43D"/>
      <circle cx="-19" cy="-40" r="2.4" fill="#2A3B4A"/>
      <path d="M-2,-24 q14,-6 16,4 q-12,6 -16,-4" fill="#3D9CD8"/>
      <path d="M-6,-2 l-4,4 M4,-2 l4,4" stroke="#FFB43D" stroke-width="2.4"/>
    </g>`,
  fish:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <ellipse cx="0" cy="-34" rx="32" ry="21" fill="#FF9A5C"/>
      <path d="M30,-34 l20,-14 v28 z" fill="#F5873F"/>
      <path d="M-6,-52 q12,-14 22,-4 q-10,10 -22,4" fill="#FFB47F"/>
      <circle cx="-18" cy="-38" r="3.4" fill="#3B2B20"/>
      <path d="M-14,-26 q10,4 18,0" stroke="#F5873F" stroke-width="2" fill="none"/>
    </g>`,
  child:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M-8,0 l0,-26 M8,0 l0,-26" stroke="#5B6BB5" stroke-width="9" stroke-linecap="round"/>
      <rect x="-16" y="-58" width="32" height="34" rx="12" fill="#6BA8FF"/>
      <path d="M-16,-50 l-12,16 M16,-50 l12,16" stroke="#6BA8FF" stroke-width="8" stroke-linecap="round"/>
      <circle cx="0" cy="-72" r="17" fill="#FFD9B0"/>
      <path d="M-17,-76 q4,-20 17,-20 q13,0 17,20 q-17,-8 -34,0" fill="#4A3A2A"/>
      <circle cx="-6" cy="-72" r="2.4" fill="#3B2B20"/>
      <circle cx="6" cy="-72" r="2.4" fill="#3B2B20"/>
      <path d="M-4,-65 q4,4 8,0" stroke="#C9755A" stroke-width="2" fill="none"/>
    </g>`,
  /* v122 小智冒险系列专用插画 */
  pika:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M14,-30 q22,-16 18,-36 q-12,12 -24,16" fill="#FFD84A" stroke="#E8A93B" stroke-width="2"/>
      <ellipse cx="0" cy="-22" rx="19" ry="24" fill="#FFE45C"/>
      <circle cx="-9" cy="-42" r="6" fill="#FFE45C"/><circle cx="9" cy="-42" r="6" fill="#FFE45C"/>
      <circle cx="-9" cy="-42" r="2.4" fill="#3B2B20"/><circle cx="9" cy="-42" r="2.4" fill="#3B2B20"/>
      <circle cx="-13" cy="-24" r="5" fill="#FF7A6B"/><circle cx="13" cy="-24" r="5" fill="#FF7A6B"/>
      <circle cx="-5" cy="-31" r="2.2" fill="#3B2B20"/><circle cx="5" cy="-31" r="2.2" fill="#3B2B20"/>
      <path d="M-4,-23 q4,4 8,0" stroke="#B4642A" stroke-width="2" fill="none"/>
    </g>`,
  rocket:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M-34,-118 q34,-30 68,0 l-12,40 q-22,12 -44,0 z" fill="#FF6B6B" stroke="#D94242" stroke-width="3"/>
      <path d="M-22,-78 q22,10 44,0 l-6,16 q-16,8 -32,0 z" fill="#FFF4F4"/>
      <circle cx="0" cy="-103" r="15" fill="#fff"/>
      <text x="0" y="-96" font-size="21" font-weight="900" fill="#D94242" text-anchor="middle">R</text>
      <path d="M-13,-62 l-6,18 M13,-62 l6,18" stroke="#FFC15E" stroke-width="5" stroke-linecap="round"/>
    </g>`,
  bolt:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M6,-84 l-26,40 h18 l-10,32 l34,-46 h-18 z" fill="#FFE066" stroke="#E0A93B" stroke-width="2"/>
    </g>`,
  /* v123 故事场景形状 */
  cave:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M-70,0 a70,80 0 0,1 140,0 z" fill="#6B5B4A"/>
      <path d="M-54,0 a54,62 0 0,1 108,0 z" fill="#2E2820"/>
    </g>`,
  fire:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M0,-24 q14,10 12,22 q-2,12 -12,12 q-12,0 -12,-12 q0,-8 6,-14 q-2,8 4,10 q2,-10 2,-18 z" fill="#FF8A3D" stroke="#E5621B" stroke-width="1.5"/>
    </g>`,
  tail:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M-14,6 q14,-16 26,-4 q-18,-2 -22,8 z" fill="#FF9A4A"/>
      <path d="M8,-6 q8,-12 14,-6 q-6,0 -8,8 z" fill="#FFD34A"/>
    </g>`,
  food:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <ellipse cx="0" cy="0" rx="22" ry="9" fill="#FFF4DE" stroke="#E8C98A" stroke-width="2"/>
      <ellipse cx="0" cy="-2" rx="16" ry="6" fill="#F2B457"/>
    </g>`,
  shell:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M0,10 q-22,-4 -18,-20 q4,-14 18,-14 q14,0 18,14 q4,16 -18,20 z" fill="#FFD9E0" stroke="#E88BA0" stroke-width="2"/>
      <path d="M0,10 L0,-22 M0,10 L-12,-16 M0,10 L12,-16" stroke="#E88BA0" stroke-width="1.5"/>
    </g>`,
  sea:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M-120,0 q20,-14 40,0 t40,0 t40,0 t40,0 v40 h-160 z" fill="#8FD3F4" opacity=".9"/>
    </g>`,
  water:(x,y,s)=>`<g transform="translate(${x},${y}) scale(${s})">
      <path d="M0,-26 q16,18 16,28 a16,16 0 0,1 -32,0 q0,-10 16,-28 z" fill="#7EC8FF" stroke="#4FA3E3" stroke-width="2"/>
    </g>`
};

function artBg(kind){
  const defs = `<defs>
    <linearGradient id="skyDay" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#CFEFFF"/><stop offset="1" stop-color="#EAF9FF"/></linearGradient>
    <linearGradient id="skyNight" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1E2A5A"/><stop offset="1" stop-color="#46538F"/></linearGradient>
    <linearGradient id="skyRain" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#B9C9D8"/><stop offset="1" stop-color="#DDE7EF"/></linearGradient>
  </defs>`;

  if(kind==='night'){
    let stars='';
    const pts=[[40,44],[92,30],[150,54],[210,26],[268,48],[330,32],[372,62],[64,84],[240,74],[300,88]];
    pts.forEach(([x,y],i)=>{ stars+=`<circle cx="${x}" cy="${y}" r="${i%3===0?2:1.4}" fill="#FFF8D8" opacity=".9"/>`; });
    return defs+`<rect width="400" height="260" fill="url(#skyNight)"/>${stars}
      <path d="M0,206 q100,-28 200,-6 q100,22 200,-4 v64 H0 z" fill="#2B3668"/>
      <path d="M0,222 q120,-16 220,2 q90,16 180,-2 v38 H0 z" fill="#20294F"/>`;
  }
  if(kind==='sea'){
    return defs+`<rect width="400" height="260" fill="url(#skyDay)"/>
      <rect y="168" width="400" height="92" fill="#6FD3EC"/>
      <path d="M0,168 q26,-9 52,0 q26,9 52,0 q26,-9 52,0 q26,9 52,0 q26,-9 52,0 q26,9 52,0 q26,-9 52,0 v10 H0 z" fill="#8FE0F4"/>
      <path d="M0,206 q30,-8 60,0 q30,8 60,0 q30,-8 60,0 q30,8 60,0 q30,-8 60,0 q30,8 40,0 v60 H0 z" fill="#57C3E3" opacity=".75"/>`;
  }
  if(kind==='room'){
    return defs+`<rect width="400" height="260" fill="#FFE9C9"/>
      <rect y="196" width="400" height="64" fill="#EBC79B"/>
      <rect y="192" width="400" height="6" fill="#D9AF7C"/>
      <rect x="286" y="34" width="78" height="66" rx="6" fill="#8FD3F4" stroke="#fff" stroke-width="6"/>
      <line x1="325" y1="34" x2="325" y2="100" stroke="#fff" stroke-width="5"/>
      <line x1="286" y1="67" x2="364" y2="67" stroke="#fff" stroke-width="5"/>`;
  }
  if(kind==='rain'){
    let rain='';
    for(let i=0;i<26;i++){
      const x=(i*37)%400, y=20+((i*53)%150);
      rain+=`<line x1="${x}" y1="${y}" x2="${x-6}" y2="${y+16}" stroke="#9FB8CE" stroke-width="2.4" opacity=".7"/>`;
    }
    return defs+`<rect width="400" height="260" fill="url(#skyRain)"/>${rain}
      <rect y="204" width="400" height="56" fill="#A8D5A2"/>
      <ellipse cx="120" cy="228" rx="46" ry="9" fill="#8FC9E0" opacity=".8"/>
      <ellipse cx="300" cy="240" rx="36" ry="7" fill="#8FC9E0" opacity=".8"/>`;
  }
  if(kind==='snow'){
    let flakes='';
    for(let i=0;i<24;i++){
      const x=(i*61)%400, y=16+((i*47)%170);
      flakes+=`<circle cx="${x}" cy="${y}" r="${i%2?2:2.8}" fill="#fff" opacity=".9"/>`;
    }
    return defs+`<rect width="400" height="260" fill="#E6F2FF"/>${flakes}
      <path d="M0,204 q100,-26 200,-4 q100,22 200,-6 v66 H0 z" fill="#FFFFFF"/>
      <path d="M0,228 q120,-14 220,4 q90,14 180,-4 v32 H0 z" fill="#F2FAFF"/>`;
  }
  if(kind==='forest'){
    return defs+`<rect width="400" height="260" fill="#DCF3E2"/>
      <circle cx="60" cy="150" r="46" fill="#A8DDB2" opacity=".7"/>
      <circle cx="180" cy="140" r="54" fill="#A8DDB2" opacity=".6"/>
      <circle cx="320" cy="152" r="44" fill="#A8DDB2" opacity=".7"/>
      <path d="M0,200 q100,-22 200,-2 q100,20 200,-6 v68 H0 z" fill="#8FD06F"/>
      <path d="M0,224 q120,-16 220,0 q90,14 180,-2 v38 H0 z" fill="#79BF5B"/>`;
  }
  if(kind==='garden'){
    return defs+`<rect width="400" height="260" fill="url(#skyDay)"/>
      <path d="M0,196 q100,-24 200,-4 q100,20 200,-6 v74 H0 z" fill="#B7E884"/>
      <path d="M0,220 q120,-12 220,4 q90,12 180,-4 v40 H0 z" fill="#9FDB6B"/>
      ${[[46,206],[92,214],[330,212],[368,204]].map(([x,y])=>
        `<circle cx="${x}" cy="${y}" r="4" fill="#fff" opacity=".8"/>`).join('')}`;
  }
  /* day 默认 */
  return defs+`<rect width="400" height="260" fill="url(#skyDay)"/>
    <path d="M0,200 q100,-26 200,-6 q100,22 200,-8 v74 H0 z" fill="#A8E063"/>
    <path d="M0,222 q120,-14 220,2 q90,14 180,-4 v40 H0 z" fill="#8CD24C"/>`;
}

function parseArt(spec){
  if(!spec) return { bg:'day', items:[] };
  const bar = String(spec).indexOf('|');
  const bg = bar<0 ? String(spec).trim() : String(spec).slice(0,bar).trim();
  const rest = bar<0 ? '' : String(spec).slice(bar+1);
  const items = rest.split(',').map(s=>s.trim()).filter(Boolean);
  return { bg: bg || 'day', items };
}

const SKY_SLOTS = [[322,74],[78,66],[200,48],[286,112],[112,108],[352,120],[40,110]];

/* 生成一张插图 SVG */
function bookArt(spec){
  const { bg, items } = parseArt(spec);
  const sky = [], ground = [];
  items.forEach(k=>(SKY_KEYS[k] ? sky : ground).push(k));

  let out = artBg(bg);

  // 天空元素：从后往前铺，避免挡住地面主体
  sky.slice().reverse().forEach(()=>{});
  sky.forEach((k,i)=>{
    if(PHOTO_KEYS[k]) return;   /* 真实立绘不放天空 */
    const fn = SHAPES[k]; if(!fn) return;
    let [x,y] = SKY_SLOTS[i % SKY_SLOTS.length];
    if(k==='star'){ x = 40 + ((i*67)%320); y = 26 + ((i*37)%70); }
    if(k==='cloud'){ y = 46 + ((i%2)*18); }
    if(k==='bird'){ y = 100 + ((i%2)*14); }
    const s = ITEM_SCALE[k] || 1;
    out += fn(x,y,s);
  });

  // 地面元素：沿地平线均匀排开
  const n = ground.length;
  ground.forEach((k,i)=>{
    const x = n===1 ? 200 : 62 + (276 * (i/(n-1)));
    const s = ITEM_SCALE[k] || 1;
    const jitter = (i%2 ? 6 : 0);            // 轻微错位，避免一排太呆板
    if(PHOTO_KEYS[k]){ out += photoShape(k, x, GROUND+jitter, s*1.25); return; }
    const fn = SHAPES[k]; if(!fn) return;
    out += fn(x, GROUND + jitter, s);
  });

  return `<svg class="book-svg" viewBox="0 0 ${ART_W} ${ART_H}" preserveAspectRatio="xMidYMid slice"
    role="img" aria-hidden="true">${out}</svg>`;
}

/* =========================================================
   二、绘本内容（每页 = [正文, 插画]）
   顺序决定上新批次：每 5 本一周
   ========================================================= */
const RAW_BOOKS = [
  /* v119：正文加长约 3 倍；原句全部保留，续句用 __EXP 标记 */
  {
    "id": "zh-k1-cat-mom",
    "lang": "zh",
    "level": "k1",
    "title": "小猫找妈妈",
    "titleEn": "Little Cat Finds Mom",
    "tag": "亲情 · 重复句",
    "pages": [
      [
        "小猫醒了。妈妈不见了。它们又看见了房子，它停下来仔细看了看，心里很喜欢。小伙伴也跟着跑过来，它们玩了一会儿，一点都不想回家。",
        "day|house,cat"
      ],
      [
        "小猫问小鸟：“你看见我妈妈吗？”它们又往前走了几步，它停下来仔细看了看，心里很喜欢。小伙伴也跟着跑过来，“你看，就在这里！”它轻轻地说。",
        "day|bird,cat"
      ],
      [
        "小鸟说：“妈妈在那边。”它们又看见了大树，路边的小花也点头，好像在说你好。它们又看见了小猫，它们向前走，又看见了新东西。",
        "day|tree,bird,cat"
      ],
      [
        "小猫跑过去。妈妈在树下等他。它们又看见了大树，大家一起数了数，都很惊喜。小伙伴也跟着跑过来，它们向前走，又看见了新东西。",
        "day|tree,cat,cat"
      ],
      [
        "小猫说：“妈妈，我找到你了！”它们又看见了大树，“你看，就在这里！”它轻轻地说。小伙伴也跟着跑过来，它停下来仔细看了看，心里很喜欢。",
        "day|tree,cat,cat"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-k1-big-red-ball",
    "lang": "en",
    "level": "k1",
    "title": "The Big Red Ball",
    "titleEn": "大红球",
    "tag": "CVC · sight words",
    "pages": [
      [
        "I see a big red ball. They walk on a little more. They laugh and play together. A friend comes to play. They look up and see a big cloud.",
        "day|child,ball"
      ],
      [
        "The ball is in the box. They walk on a little more. \"I like it!\" says the little one. A friend comes to play. The sun is warm and the sky is blue.",
        "room|ball,box"
      ],
      [
        "The dog can get the ball. They walk on a little more. They laugh and play together. A friend comes to play. They look up and see a big cloud.",
        "garden|dog,ball"
      ],
      [
        "The dog runs with the ball. They walk on a little more. The birds sing in the tree. A friend comes to play. The little friend runs over, too.",
        "garden|dog,ball"
      ],
      [
        "We play with the ball. Then they see a dog. The sun is warm and the sky is blue. A friend comes to play. \"I like it!\" says the little one.",
        "garden|child,dog,ball"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k2-red-balloon",
    "lang": "zh",
    "level": "k2",
    "title": "小兔子的红气球",
    "titleEn": "Rabbit's Red Balloon",
    "tag": "情绪 · 友谊",
    "pages": [
      [
        "小兔子有一个红气球。它们又往前走了几步，它停下来仔细看了看，心里很喜欢。小伙伴也跟着跑过来，它们玩了一会儿，一点都不想回家。",
        "garden|rabbit,ball"
      ],
      [
        "风一吹，气球飞走了。它们又看见了小兔，它们向前走，又看见了新东西。它们又看见了云朵，路边的小花也点头，好像在说你好。",
        "garden|rabbit,ball,cloud"
      ],
      [
        "气球飞到大树上。它们又看见了小兔，它停下来仔细看了看，心里很喜欢。小伙伴也跟着跑过来，这真是一个快乐的早上。",
        "garden|tree,ball,rabbit"
      ],
      [
        "小鸟帮小兔子拿气球。它们又看见了大树，它们玩了一会儿，一点都不想回家。小伙伴也跟着跑过来，小伙伴也跑过来，一起看得认真。",
        "garden|bird,tree,ball,rabbit"
      ],
      [
        "气球破了，小兔子哭了。它们又看见了小鸟，它把看到的事情记在心里。小伙伴也跟着跑过来，“你看，就在这里！”它轻轻地说。",
        "garden|rabbit,bird"
      ],
      [
        "小鸟说：“别哭，我送你一朵云。”它们又看见了云朵，“你看，就在这里！”它轻轻地说。它们又看见了小兔，它把看到的事情记在心里。",
        "garden|cloud,bird,rabbit"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-k1-sam-cat",
    "lang": "en",
    "level": "k1",
    "title": "Sam and the Cat",
    "titleEn": "山姆和小猫",
    "tag": "CVC · 方位词",
    "pages": [
      [
        "Sam has a cat. They walk on a little more. Mom waves from far away. A friend comes to play. The sun is warm and the sky is blue.",
        "room|child,cat"
      ],
      [
        "The cat is on the mat. They walk on a little more. The little friend runs over, too. A friend comes to play. Look! It is so nice.",
        "room|cat"
      ],
      [
        "The cat can jump. They walk on a little more. The little friend runs over, too. A friend comes to play. The birds sing in the tree.",
        "room|cat"
      ],
      [
        "The cat is on the bed. They walk on a little more. It is a very happy day. A friend comes to play. They are not in a hurry at all.",
        "room|cat"
      ],
      [
        "Sam hugs the cat. They walk on a little more. They look up and see a big cloud. A friend comes to play. They stop and look at it.",
        "room|child,cat"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k1-fruit",
    "lang": "zh",
    "level": "k1",
    "title": "我爱吃水果",
    "titleEn": "I Like Fruit",
    "tag": "颜色 · 叠词",
    "pages": [
      [
        "我喜欢吃苹果。苹果红红的。它们又看见了小朋友，它停下来仔细看了看，心里很喜欢。小伙伴也跟着跑过来，这真是一个快乐的早上。",
        "day|apple,child"
      ],
      [
        "我喜欢吃香蕉。香蕉黄黄的。它们又看见了小朋友，它们玩了一会儿，一点都不想回家。小伙伴也跟着跑过来，小伙伴也跑过来，一起看得认真。",
        "day|banana,child"
      ],
      [
        "我喜欢吃西瓜。西瓜甜甜的。它们又看见了小朋友，它们向前走，又看见了新东西。小伙伴也跟着跑过来，大家一起数了数，都很惊喜。",
        "day|watermelon,child"
      ],
      [
        "我喜欢吃葡萄。葡萄一串一串。它们又看见了小朋友，它们向前走，又看见了新东西。小伙伴也跟着跑过来，路边的小花也点头，好像在说你好。",
        "day|grapes,child"
      ],
      [
        "水果真好吃！它们又看见了苹果，小伙伴也跑过来，一起看得认真。它们又看见了香蕉，妈妈在远处招手，它们高兴地跑过去。",
        "day|apple,banana,watermelon,child"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-k2-lost-hat",
    "lang": "en",
    "level": "k2",
    "title": "The Lost Hat",
    "titleEn": "帽子不见了",
    "tag": "长元音 · 解决问题",
    "pages": [
      [
        "Meg has a red hat. They walk on a little more. The sun is warm and the sky is blue. A friend comes to play. Mom waves from far away.",
        "day|child,hat"
      ],
      [
        "The wind takes the hat. Then they see a cloud. They walk on and see something new. A friend comes to play. They are not in a hurry at all.",
        "day|child,hat,cloud"
      ],
      [
        "The hat is in the tree. They walk on a little more. They laugh and play together. A friend comes to play. The birds sing in the tree.",
        "day|tree,hat"
      ],
      [
        "A bird sits on the hat. Then they see a tree. Mom waves from far away. A friend comes to play. The sun is warm and the sky is blue.",
        "day|bird,tree,hat"
      ],
      [
        "Meg gets a long stick. Then they see a tree. \"I like it!\" says the little one. Then they see a hat. The sun is warm and the sky is blue.",
        "day|child,tree,hat"
      ],
      [
        "Meg has her hat again! Then they see a bird. They laugh and play together. A friend comes to play. They look up and see a big cloud.",
        "day|child,hat,bird"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k2-flying-fish",
    "lang": "zh",
    "level": "k2",
    "title": "会飞的鱼",
    "titleEn": "The Fish Who Wanted to Fly",
    "tag": "想象 · 回家",
    "pages": [
      [
        "小鱼住在海里。它们又往前走了几步，它把看到的事情记在心里。小伙伴也跟着跑过来，它们向前走，又看见了新东西。",
        "sea|fish,fish"
      ],
      [
        "它想飞到天上去。它们又看见了小鱼，它们玩了一会儿，一点都不想回家。它们又看见了云朵，小伙伴也跑过来，一起看得认真。",
        "sea|fish,cloud"
      ],
      [
        "它用力跳出水面。它们又看见了小鱼，大家一起数了数，都很惊喜。小伙伴也跟着跑过来，它们向前走，又看见了新东西。",
        "sea|fish"
      ],
      [
        "它看见了一条大船。它们又看见了小船，它们玩了一会儿，一点都不想回家。它们又看见了小鱼，风吹过来，它们开心地笑呀笑。",
        "sea|boat,fish"
      ],
      [
        "它看见了大海鸥。它们又看见了小鸟，它们向前走，又看见了新东西。它们又看见了小船，路边的小花也点头，好像在说你好。",
        "sea|bird,boat,fish"
      ],
      [
        "小鱼说：“海里也很好，我回家了。”它们又往前走了几步，妈妈在远处招手，它们高兴地跑过去。小伙伴也跟着跑过来，太阳照在身上，暖暖的，真舒服。",
        "sea|fish,fish"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-k1-i-can-see",
    "lang": "en",
    "level": "k1",
    "title": "I Can See",
    "titleEn": "我看见了",
    "tag": "高频句 · 自然",
    "pages": [
      [
        "I can see a sun. They walk on a little more. Look! It is so nice. A friend comes to play. They walk on and see something new.",
        "day|sun,child"
      ],
      [
        "I can see a tree. They walk on a little more. They stop and look at it. A friend comes to play. \"I like it!\" says the little one.",
        "day|tree,child"
      ],
      [
        "I can see a bird. Then they see a tree. Mom waves from far away. A friend comes to play. The sun is warm and the sky is blue.",
        "day|bird,tree,child"
      ],
      [
        "I can see a dog. They walk on a little more. Mom waves from far away. A friend comes to play. It is a very happy day.",
        "garden|dog,child"
      ],
      [
        "I can see my mom. They walk on a little more. The sun is warm and the sky is blue. A friend comes to play. \"I like it!\" says the little one.",
        "day|child,child"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k1-rain",
    "lang": "zh",
    "level": "k1",
    "title": "下雨了",
    "titleEn": "It Is Raining",
    "tag": "拟声词 · 天气",
    "pages": [
      [
        "天空黑了，要下雨了。它们又看见了云朵，它停下来仔细看了看，心里很喜欢。小伙伴也跟着跑过来，它们玩了一会儿，一点都不想回家。",
        "rain|cloud"
      ],
      [
        "滴答，滴答，下雨了。它们又看见了云朵，太阳照在身上，暖暖的，真舒服。它们又看见了小朋友，妈妈在远处招手，它们高兴地跑过去。",
        "rain|cloud,child"
      ],
      [
        "我打开小雨伞。它们又看见了小朋友，它们玩了一会儿，一点都不想回家。小伙伴也跟着跑过来，风吹过来，它们开心地笑呀笑。",
        "rain|umbrella,child"
      ],
      [
        "小蚂蚁躲到伞下面。它们又看见了雨伞，大家一起数了数，都很惊喜。它们又看见了小朋友，它们向前走，又看见了新东西。",
        "rain|umbrella,child,bug"
      ],
      [
        "雨停了，太阳出来了。它们又看见了彩虹，它把看到的事情记在心里。它们又看见了小朋友，“你看，就在这里！”它轻轻地说。",
        "day|sun,rainbow,child"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-k2-six-fish",
    "lang": "en",
    "level": "k2",
    "title": "Six Little Fish",
    "titleEn": "六条小鱼",
    "tag": "数数 · 海洋",
    "pages": [
      [
        "Six little fish swim in the sea. They walk on a little more. Look! It is so nice. A friend comes to play. The little friend runs over, too.",
        "sea|fish,fish,fish"
      ],
      [
        "One fish sees a big rock. They walk on a little more. It is a very happy day. A friend comes to play. They are not in a hurry at all.",
        "sea|fish"
      ],
      [
        "Two fish see green seaweed. They walk on a little more. They look up and see a big cloud. A friend comes to play. They stop and look at it.",
        "sea|fish,fish,seaweed"
      ],
      [
        "Three fish see a boat. They walk on a little more. Mom waves from far away. A friend comes to play. It is a very happy day.",
        "sea|boat,fish,fish"
      ],
      [
        "The boat goes away. Then they see a fish. They walk on and see something new. A friend comes to play. Look! It is so nice.",
        "sea|fish,fish"
      ],
      [
        "Six little fish swim home. They walk on a little more. They laugh and play together. A friend comes to play. Mom waves from far away.",
        "sea|fish,fish,fish,fish"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k1-birthday",
    "lang": "zh",
    "level": "k1",
    "title": "小熊的生日",
    "titleEn": "Bear's Birthday",
    "tag": "社交 · 礼貌用语",
    "pages": [
      [
        "今天是小熊的生日。它们又看见了蛋糕，它停下来仔细看了看，心里很喜欢。小伙伴也跟着跑过来，“你看，就在这里！”它轻轻地说。",
        "room|cake,bear"
      ],
      [
        "小兔来了，带来一朵花。它们又看见了蛋糕，它们玩了一会儿，一点都不想回家。它们又看见了小熊，风吹过来，它们开心地笑呀笑。",
        "room|cake,bear,rabbit,flower"
      ],
      [
        "小狗来了，带来一个球。它们又看见了蛋糕，它停下来仔细看了看，心里很喜欢。它们又看见了小熊，“你看，就在这里！”它轻轻地说。",
        "room|cake,bear,dog,ball"
      ],
      [
        "大家一起唱生日歌。它们又看见了蛋糕，妈妈在远处招手，它们高兴地跑过去。它们又看见了小熊，太阳照在身上，暖暖的，真舒服。",
        "room|cake,bear,rabbit,dog"
      ],
      [
        "小熊说：“谢谢你们！”它们又看见了蛋糕，风吹过来，它们开心地笑呀笑。它们又看见了小兔，它们玩了一会儿，一点都不想回家。",
        "room|cake,bear,rabbit,dog"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-k1-my-dog-ben",
    "lang": "en",
    "level": "k1",
    "title": "My Dog Ben",
    "titleEn": "我的狗 Ben",
    "tag": "CVC · can 句型",
    "pages": [
      [
        "This is my dog Ben. They walk on a little more. They laugh and play together. A friend comes to play. The birds sing in the tree.",
        "garden|dog,child"
      ],
      [
        "Ben can run fast. Then they see a dog. \"I like it!\" says the little one. A friend comes to play. Look! It is so nice.",
        "garden|dog"
      ],
      [
        "Ben can jump high. Then they see a dog. It is a very happy day. Then they see a ball. They are not in a hurry at all.",
        "garden|dog,ball"
      ],
      [
        "Ben likes the ball. Then they see a dog. \"I like it!\" says the little one. A friend comes to play. Look! It is so nice.",
        "garden|dog,ball"
      ],
      [
        "I love Ben. Then they see a dog. The birds sing in the tree. A friend comes to play. It is a very happy day.",
        "garden|child,dog"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p1-moon-rabbit",
    "lang": "zh",
    "level": "p1",
    "title": "月亮上的兔子",
    "titleEn": "The Rabbit on the Moon",
    "tag": "民间故事 · 中秋",
    "pages": [
      [
        "很久很久以前，月亮上住着一只兔子。它们又看见了小兔，小伙伴也跑过来，一起看得认真。小伙伴也跟着跑过来，这真是一个快乐的早上。",
        "night|moon,rabbit"
      ],
      [
        "兔子往下面看，看见一个老爷爷。它们又看见了月亮，这真是一个快乐的早上。它们又看见了小兔，小伙伴也跑过来，一起看得认真。",
        "night|moon,rabbit,star"
      ],
      [
        "老爷爷没有饭吃。它们又看见了房子，“你看，就在这里！”它轻轻地说。它们又看见了小朋友，它把看到的事情记在心里。",
        "night|house,child,star"
      ],
      [
        "兔子想做一点吃的给他。它们又看见了小兔，路边的小花也点头，好像在说你好。它们又看见了月亮，它们向前走，又看见了新东西。",
        "night|rabbit,moon"
      ],
      [
        "兔子用月光做了月饼。它们又看见了小兔，它停下来仔细看了看，心里很喜欢。它们又看见了蛋糕，“你看，就在这里！”它轻轻地说。",
        "night|rabbit,cake"
      ],
      [
        "老爷爷吃得很开心。它们又看见了小朋友，妈妈在远处招手，它们高兴地跑过去。它们又看见了蛋糕，太阳照在身上，暖暖的，真舒服。",
        "night|child,cake,rabbit"
      ],
      [
        "每到月圆的时候，我们抬头看看月亮。它们又看见了小兔，太阳照在身上，暖暖的，真舒服。它们又看见了星星，路边的小花也点头，好像在说你好。",
        "night|moon,rabbit,star"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-k2-trip-sea",
    "lang": "en",
    "level": "k2",
    "title": "A Trip to the Sea",
    "titleEn": "去海边",
    "tag": "叙事顺序 · 家庭",
    "pages": [
      [
        "We go to the sea in a car. They walk on a little more. Mom waves from far away. A friend comes to play. The sun is warm and the sky is blue.",
        "day|car,child"
      ],
      [
        "The sand is hot. Then they see a sun. They stop and look at it. A friend comes to play. They look up and see a big cloud.",
        "sea|sun,child"
      ],
      [
        "We make a big sand house. Then they see a castle. The little friend runs over, too. A friend comes to play. The birds sing in the tree.",
        "sea|castle,child"
      ],
      [
        "Dad swims in the water. Then they see a fish. It is a very happy day. A friend comes to play. They are not in a hurry at all.",
        "sea|child,fish"
      ],
      [
        "I find a shell. Then they see a star. They look up and see a big cloud. A friend comes to play. They stop and look at it.",
        "sea|star,child"
      ],
      [
        "We go home at night. Then they see a car. Look! It is so nice. Then they see a moon. \"I like it!\" says the little one.",
        "night|car,moon"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k2-seaside",
    "lang": "zh",
    "level": "k2",
    "title": "一起去海边",
    "titleEn": "Let Us Go to the Sea",
    "tag": "生活经验 · 家人",
    "pages": [
      [
        "今天我们去海边。它们又看见了小车，它们向前走，又看见了新东西。它们又看见了小朋友，它把看到的事情记在心里。",
        "day|car,child"
      ],
      [
        "海边有好多沙子。它们又看见了小朋友，路边的小花也点头，好像在说你好。它们又看见了雨伞，太阳照在身上，暖暖的，真舒服。",
        "sea|child,umbrella"
      ],
      [
        "我堆了一个沙堡。它们又看见了城堡，小伙伴也跑过来，一起看得认真。它们又看见了小朋友，这真是一个快乐的早上。",
        "sea|castle,child"
      ],
      [
        "爸爸在海里游泳。它们又看见了小朋友，小伙伴也跑过来，一起看得认真。它们又看见了小鱼，妈妈在远处招手，它们高兴地跑过去。",
        "sea|child,child,fish"
      ],
      [
        "我们捡了很多贝壳。它们又看见了星星，它把看到的事情记在心里。它们又看见了小朋友，太阳照在身上，暖暖的，真舒服。",
        "sea|star,star,child"
      ],
      [
        "太阳下山了，我们回家。它们又看见了小车，风吹过来，它们开心地笑呀笑。它们又看见了小朋友，路边的小花也点头，好像在说你好。",
        "day|car,child,sun"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p1-little-seed",
    "lang": "en",
    "level": "p1",
    "title": "The Little Seed",
    "titleEn": "小种子",
    "tag": "科学 · 植物生长",
    "pages": [
      [
        "A little seed sits in the dark soil. They walk on a little more. Mom waves from far away. A friend comes to play. It is a very happy day.",
        "garden|seed"
      ],
      [
        "Rain falls on the seed. Then they see a cloud. They stop and look at it. A friend comes to play. They walk on and see something new.",
        "rain|cloud"
      ],
      [
        "The sun is warm. They walk on a little more. They look up and see a big cloud. A friend comes to play. They laugh and play together.",
        "day|sun"
      ],
      [
        "A small green shoot comes up. Then they see a sprout. Mom waves from far away. A friend comes to play. The sun is warm and the sky is blue.",
        "garden|sprout"
      ],
      [
        "The shoot grows into a plant. They walk on a little more. It is a very happy day. A friend comes to play. They are not in a hurry at all.",
        "garden|plant"
      ],
      [
        "A flower opens. They walk on a little more. Look! It is so nice. A friend comes to play. The little friend runs over, too.",
        "garden|flower"
      ],
      [
        "The flower makes new seeds. They walk on a little more. They stop and look at it. A friend comes to play. They look up and see a big cloud.",
        "garden|flower,flower"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k1-goodnight-dog",
    "lang": "zh",
    "level": "k1",
    "title": "晚安，小狗",
    "titleEn": "Goodnight, Little Dog",
    "tag": "睡前 · 仪式感",
    "pages": [
      [
        "天黑了。小狗要睡觉了。它们又看见了月亮，风吹过来，它们开心地笑呀笑。小伙伴也跟着跑过来，路边的小花也点头，好像在说你好。",
        "night|moon,dog"
      ],
      [
        "小狗说：“月亮，晚安。”它们又看见了星星，这真是一个快乐的早上。小伙伴也跟着跑过来，大家一起数了数，都很惊喜。",
        "night|moon,star,dog"
      ],
      [
        "小狗说：“星星，晚安。”它们又往前走了几步，太阳照在身上，暖暖的，真舒服。小伙伴也跟着跑过来，它把看到的事情记在心里。",
        "night|star,star,dog"
      ],
      [
        "妈妈关上了灯。它们又看见了房子，路边的小花也点头，好像在说你好。它们又看见了月亮，风吹过来，它们开心地笑呀笑。",
        "night|house,moon,dog"
      ],
      [
        "晚安，小狗。做个好梦。它们又看见了月亮，它们玩了一会儿，一点都不想回家。它们又看见了星星，风吹过来，它们开心地笑呀笑。",
        "night|moon,star,dog"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-k1-nan-nap",
    "lang": "en",
    "level": "k1",
    "title": "Nan Can Nap",
    "titleEn": "Nan 会打盹",
    "tag": "短元音 a · 日常",
    "pages": [
      [
        "Nan can nap. They walk on a little more. They are not in a hurry at all. A friend comes to play. They walk on and see something new.",
        "room|child"
      ],
      [
        "Nan naps on the rug. They walk on a little more. It is a very happy day. A friend comes to play. Mom waves from far away.",
        "room|child"
      ],
      [
        "The cat naps too. They walk on a little more. It is a very happy day. A friend comes to play. They are not in a hurry at all.",
        "room|child,cat"
      ],
      [
        "The sun is up. Then they see a cat. They look up and see a big cloud. A friend comes to play. They stop and look at it.",
        "day|sun,child,cat"
      ],
      [
        "Nan can run and play! Then they see a cat. It is a very happy day. Then they see a ball. They are not in a hurry at all.",
        "garden|child,cat,ball"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p2-seed-journey",
    "lang": "zh",
    "level": "p2",
    "title": "小种子的大旅行",
    "titleEn": "The Seed’s Long Journey",
    "tag": "科学 · 因果",
    "pages": [
      [
        "一颗小种子躺在泥土里。它们又往前走了几步，这真是一个快乐的早上。小伙伴也跟着跑过来，小伙伴也跑过来，一起看得认真。",
        "garden|seed"
      ],
      [
        "下雨了，种子喝饱了水。它们又看见了云朵，它停下来仔细看了看，心里很喜欢。小伙伴也跟着跑过来，“你看，就在这里！”它轻轻地说。",
        "rain|cloud"
      ],
      [
        "太阳出来了，种子醒了。它们又往前走了几步，小伙伴也跑过来，一起看得认真。小伙伴也跟着跑过来，妈妈在远处招手，它们高兴地跑过去。",
        "day|sun"
      ],
      [
        "它长出小小的芽。它们又看见了嫩芽，路边的小花也点头，好像在说你好。小伙伴也跟着跑过来，风吹过来，它们开心地笑呀笑。",
        "garden|sprout"
      ],
      [
        "风把它吹到很远的地方。它们又看见了云朵，“你看，就在这里！”它轻轻地说。它们又看见了嫩芽，它停下来仔细看了看，心里很喜欢。",
        "day|cloud,sprout"
      ],
      [
        "它在新的地方住下来。它们又看见了植物，它把看到的事情记在心里。小伙伴也跟着跑过来，太阳照在身上，暖暖的，真舒服。",
        "garden|plant"
      ],
      [
        "第二年春天，它开出了花。它们又看见了花朵，风吹过来，它们开心地笑呀笑。小伙伴也跟着跑过来，路边的小花也点头，好像在说你好。",
        "garden|flower"
      ],
      [
        "花里又有很多很多小种子。它们又看见了花朵，它把看到的事情记在心里。小伙伴也跟着跑过来，太阳照在身上，暖暖的，真舒服。",
        "garden|flower,flower"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p1-new-friend",
    "lang": "en",
    "level": "p1",
    "title": "Ben's New Friend",
    "titleEn": "Ben 的新朋友",
    "tag": "社交 · 对话",
    "pages": [
      [
        "Ben moves to a new house. They walk on a little more. \"I like it!\" says the little one. A friend comes to play. Look! It is so nice.",
        "day|house,child"
      ],
      [
        "He has no friends here. Then they see a house. They laugh and play together. A friend comes to play. The birds sing in the tree.",
        "day|child,house"
      ],
      [
        "A girl kicks a ball to him. They walk on a little more. They walk on and see something new. A friend comes to play. Look! It is so nice.",
        "garden|child,ball,child"
      ],
      [
        "“Do you want to play?” she asks. Then they see a ball. They laugh and play together. A friend comes to play. Mom waves from far away.",
        "garden|child,ball"
      ],
      [
        "They play until the sun goes down. Then they see a ball. They look up and see a big cloud. A friend comes to play. They stop and look at it.",
        "garden|child,child,ball,sun"
      ],
      [
        "“Come back tomorrow,” says Ben. They walk on a little more. The little friend runs over, too. A friend comes to play. Look! It is so nice.",
        "garden|child,child"
      ],
      [
        "Ben has a new friend. Then they see a ball. They look up and see a big cloud. A friend comes to play. They stop and look at it.",
        "garden|child,child,ball"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k1-duck-swim",
    "lang": "zh",
    "level": "k1",
    "title": "小鸭学游泳",
    "titleEn": "Little Duck Learns to Swim",
    "tag": "勇气 · 重复句",
    "pages": [
      [
        "小鸭想去游泳。它们又往前走了几步，它停下来仔细看了看，心里很喜欢。小伙伴也跟着跑过来，它们玩了一会儿，一点都不想回家。",
        "day|duck"
      ],
      [
        "妈妈说：“跟我来。”它们又看见了小鸭，小伙伴也跑过来，一起看得认真。小伙伴也跟着跑过来，这真是一个快乐的早上。",
        "day|duck,duck"
      ],
      [
        "小鸭跳进水里。它们又往前走了几步，路边的小花也点头，好像在说你好。小伙伴也跟着跑过来，它们向前走，又看见了新东西。",
        "sea|duck"
      ],
      [
        "水花好大呀！它们又看见了小鸭，“你看，就在这里！”它轻轻地说。它们又看见了小鱼，它把看到的事情记在心里。",
        "sea|duck,fish"
      ],
      [
        "小鸭会游泳了！它们又看见了小鱼，小伙伴也跑过来，一起看得认真。小伙伴也跟着跑过来，妈妈在远处招手，它们高兴地跑过去。",
        "sea|duck,fish,duck"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p2-moon-rabbit",
    "lang": "en",
    "level": "p2",
    "title": "The Moon Rabbit",
    "titleEn": "月亮上的兔子",
    "tag": "民间故事 · 长句",
    "pages": [
      [
        "Long ago, a rabbit lived on the moon. They walk on a little more. The sun is warm and the sky is blue. A friend comes to play. \"I like it!\" says the little one.",
        "night|moon,rabbit"
      ],
      [
        "The rabbit looked down at the Earth. Then they see a moon. The sun is warm and the sky is blue. Then they see a star. Mom waves from far away.",
        "night|moon,rabbit,star"
      ],
      [
        "It saw a poor old man. Then they see a house. The birds sing in the tree. Then they see a star. They laugh and play together.",
        "night|house,child,star"
      ],
      [
        "The rabbit wanted to help him. Then they see a moon. Mom waves from far away. A friend comes to play. It is a very happy day.",
        "night|rabbit,moon"
      ],
      [
        "It made rice cakes with moonlight. Then they see a rabbit. They stop and look at it. Then they see a cake. They walk on and see something new.",
        "night|rabbit,cake"
      ],
      [
        "The old man was happy. Then they see a cake. The little friend runs over, too. Then they see a rabbit. Look! It is so nice.",
        "night|child,cake,rabbit"
      ],
      [
        "Every full moon, look up. Then they see a rabbit. It is a very happy day. Then they see a star. Mom waves from far away.",
        "night|moon,rabbit,star"
      ],
      [
        "You may see the rabbit making cakes. Then they see a moon. The birds sing in the tree. Then they see a cake. The little friend runs over, too.",
        "night|moon,rabbit,cake"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p2-old-tree",
    "lang": "zh",
    "level": "p2",
    "title": "老树和小鸟",
    "titleEn": "The Old Tree and the Bird",
    "tag": "四季 · 约定",
    "pages": [
      [
        "山坡上有一棵老树。它们又看见了大树，这真是一个快乐的早上。小伙伴也跟着跑过来，小伙伴也跑过来，一起看得认真。",
        "forest|tree"
      ],
      [
        "春天，一只小鸟飞来。它们又看见了大树，它停下来仔细看了看，心里很喜欢。小伙伴也跟着跑过来，“你看，就在这里！”它轻轻地说。",
        "forest|tree,bird"
      ],
      [
        "小鸟在树上做了一个窝。它们又看见了大树，小伙伴也跑过来，一起看得认真。小伙伴也跟着跑过来，妈妈在远处招手，它们高兴地跑过去。",
        "forest|tree,bird"
      ],
      [
        "夏天，小鸟唱好听的歌。它们又看见了大树，路边的小花也点头，好像在说你好。它们又看见了太阳，风吹过来，它们开心地笑呀笑。",
        "forest|tree,bird,sun"
      ],
      [
        "秋天，叶子黄了。它们又看见了大树，“你看，就在这里！”它轻轻地说。小伙伴也跟着跑过来，它停下来仔细看了看，心里很喜欢。",
        "forest|tree,leaf"
      ],
      [
        "冬天，小鸟要走了。它们又看见了大树，它把看到的事情记在心里。小伙伴也跟着跑过来，太阳照在身上，暖暖的，真舒服。",
        "snow|tree,bird"
      ],
      [
        "老树说：“明年春天，你要回来。”它们又看见了大树，风吹过来，它们开心地笑呀笑。它们又看见了小鸟，路边的小花也点头，好像在说你好。",
        "snow|tree,bird"
      ],
      [
        "春天又来了，小鸟回来了。它们又看见了大树，它把看到的事情记在心里。它们又看见了花朵，太阳照在身上，暖暖的，真舒服。",
        "forest|tree,bird,flower"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p2-kite-away",
    "lang": "en",
    "level": "p2",
    "title": "The Kite That Flew Away",
    "titleEn": "飞走的风筝",
    "tag": "冒险 · 因果",
    "pages": [
      [
        "Mia made a kite with red paper. They walk on a little more. They laugh and play together. A friend comes to play. They look up and see a big cloud.",
        "garden|child,kite"
      ],
      [
        "She ran up the hill. Then they see a kite. \"I like it!\" says the little one. A friend comes to play. The sun is warm and the sky is blue.",
        "garden|child,kite"
      ],
      [
        "The wind took the kite high. Then they see a cloud. The sun is warm and the sky is blue. A friend comes to play. \"I like it!\" says the little one.",
        "day|kite,cloud,child"
      ],
      [
        "The kite flew over the trees. Then they see a tree. Look! It is so nice. A friend comes to play. \"I like it!\" says the little one.",
        "day|tree,kite"
      ],
      [
        "It flew over the river. Then they see a kite. Look! It is so nice. Then they see a boat. The little friend runs over, too.",
        "day|kite,boat"
      ],
      [
        "Mia ran after it. Then they see a tree. They look up and see a big cloud. Then they see a kite. They laugh and play together.",
        "day|child,tree,kite"
      ],
      [
        "A boy caught the kite. They walk on a little more. Look! It is so nice. A friend comes to play. The little friend runs over, too.",
        "day|child,child,kite"
      ],
      [
        "Now they fly the kite together. They walk on a little more. \"I like it!\" says the little one. A friend comes to play. The sun is warm and the sky is blue.",
        "day|child,child,kite"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p2-who-took-moon",
    "lang": "zh",
    "level": "p2",
    "title": "谁偷走了月亮？",
    "titleEn": "Who Took the Moon?",
    "tag": "推理 · 对话",
    "pages": [
      [
        "晚上，月亮不见了。它们又看见了星星，大家一起数了数，都很惊喜。小伙伴也跟着跑过来，这真是一个快乐的早上。",
        "night|star,star"
      ],
      [
        "小猫说：“不是我。”它们又往前走了几步，太阳照在身上，暖暖的，真舒服。小伙伴也跟着跑过来，妈妈在远处招手，它们高兴地跑过去。",
        "night|cat"
      ],
      [
        "小狗说：“不是我。”它们又往前走了几步，它们玩了一会儿，一点都不想回家。小伙伴也跟着跑过来，小伙伴也跑过来，一起看得认真。",
        "night|dog"
      ],
      [
        "小鱼说：“水里也没有。”它们又往前走了几步，风吹过来，它们开心地笑呀笑。小伙伴也跟着跑过来，妈妈在远处招手，它们高兴地跑过去。",
        "sea|fish"
      ],
      [
        "小鸟飞到天上找。它们又看见了星星，小伙伴也跑过来，一起看得认真。小伙伴也跟着跑过来，妈妈在远处招手，它们高兴地跑过去。",
        "night|bird,star"
      ],
      [
        "原来月亮躲在云后面。它们又看见了云朵，它们向前走，又看见了新东西。小伙伴也跟着跑过来，路边的小花也点头，好像在说你好。",
        "night|cloud,moon"
      ],
      [
        "风一吹，云走了。它们又看见了云朵，它停下来仔细看了看，心里很喜欢。它们又看见了月亮，它们玩了一会儿，一点都不想回家。",
        "night|cloud,moon,star"
      ],
      [
        "月亮又亮了。它们又看见了星星，它们向前走，又看见了新东西。它们又看见了小鸟，路边的小花也点头，好像在说你好。",
        "night|moon,star,bird"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-k1-tap-pan",
    "lang": "en",
    "level": "k1",
    "title": "Tap the Pan",
    "titleEn": "敲敲小锅",
    "tag": "short a · 押韵",
    "pages": [
      [
        "Tap, tap, tap the pan. They walk on a little more. The birds sing in the tree. A friend comes to play. The little friend runs over, too.",
        "room|child,pan"
      ],
      [
        "Nan can tap the pan. They walk on a little more. It is a very happy day. A friend comes to play. Mom waves from far away.",
        "room|child,pan"
      ],
      [
        "The cat can tap too. Then they see a pan. The little friend runs over, too. A friend comes to play. Look! It is so nice.",
        "room|child,cat,pan"
      ],
      [
        "Tap, tap, tap the drum. They walk on a little more. They stop and look at it. A friend comes to play. They walk on and see something new.",
        "room|child,drum"
      ],
      [
        "What a happy sound! Then they see a cat. Mom waves from far away. Then they see a drum. It is a very happy day.",
        "room|child,cat,drum"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k1-ant-rice",
    "lang": "zh",
    "level": "k1",
    "title": "小蚂蚁搬米粒",
    "titleEn": "The Ant and the Rice",
    "tag": "合作 · 数量",
    "pages": [
      [
        "一只小蚂蚁看见一粒米。它们又看见了小虫，它们玩了一会儿，一点都不想回家。它们又看见了种子，它停下来仔细看了看，心里很喜欢。",
        "garden|bug,seed"
      ],
      [
        "它搬不动。它们又看见了小虫，太阳照在身上，暖暖的，真舒服。它们又看见了种子，它把看到的事情记在心里。",
        "garden|bug,seed"
      ],
      [
        "它去叫来好朋友。它们又看见了小虫，风吹过来，它们开心地笑呀笑。它们又看见了种子，妈妈在远处招手，它们高兴地跑过去。",
        "garden|bug,bug,seed"
      ],
      [
        "两只蚂蚁一起搬。它们又看见了小虫，大家一起数了数，都很惊喜。它们又看见了种子，“你看，就在这里！”它轻轻地说。",
        "garden|bug,bug,seed"
      ],
      [
        "米粒回家了，大家真开心。它们又看见了小虫，妈妈在远处招手，它们高兴地跑过去。它们又看见了房子，小伙伴也跑过来，一起看得认真。",
        "garden|bug,bug,house"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-k2-snowman",
    "lang": "en",
    "level": "k2",
    "title": "The Snowman",
    "titleEn": "雪人",
    "tag": "冬天 · 描述",
    "pages": [
      [
        "It is snowing. Everything is white. Then they see a cloud. Mom waves from far away. A friend comes to play. The sun is warm and the sky is blue.",
        "snow|cloud"
      ],
      [
        "We make a big snowman. They walk on a little more. They laugh and play together. A friend comes to play. The birds sing in the tree.",
        "snow|child,child"
      ],
      [
        "He has a hat and a long nose. They walk on a little more. They walk on and see something new. A friend comes to play. They are not in a hurry at all.",
        "snow|child,hat"
      ],
      [
        "The sun comes out. They walk on a little more. The sun is warm and the sky is blue. A friend comes to play. Mom waves from far away.",
        "snow|sun"
      ],
      [
        "The snowman gets small. They walk on a little more. They laugh and play together. A friend comes to play. They look up and see a big cloud.",
        "snow|child,child"
      ],
      [
        "We will make a new one next year. Then they see a cloud. The birds sing in the tree. A friend comes to play. The little friend runs over, too.",
        "snow|child,cloud"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k2-hedgehog-umbrella",
    "lang": "zh",
    "level": "k2",
    "title": "小刺猬的雨伞",
    "titleEn": "Hedgehog's Umbrella",
    "tag": "分享 · 天气",
    "pages": [
      [
        "下雨了，小刺猬撑开一把小伞。它们又看见了小虫，妈妈在远处招手，它们高兴地跑过去。它们又看见了雨伞，小伙伴也跑过来，一起看得认真。",
        "rain|bug,umbrella"
      ],
      [
        "小兔子跑过来：“我可以躲一下吗？”它们又看见了雨伞，它停下来仔细看了看，心里很喜欢。小伙伴也跟着跑过来，它们玩了一会儿，一点都不想回家。",
        "rain|rabbit,umbrella"
      ],
      [
        "小老鼠也跑过来。它们又看见了小虫，它们向前走，又看见了新东西。它们又看见了小兔，路边的小花也点头，好像在说你好。",
        "rain|bug,rabbit,umbrella"
      ],
      [
        "伞太小了，大家都淋湿了。它们又看见了小兔，小伙伴也跑过来，一起看得认真。它们又看见了小虫，妈妈在远处招手，它们高兴地跑过去。",
        "rain|rabbit,bug,child"
      ],
      [
        "雨停了，太阳出来了。它们又看见了彩虹，风吹过来，它们开心地笑呀笑。小伙伴也跟着跑过来，妈妈在远处招手，它们高兴地跑过去。",
        "day|sun,rainbow"
      ],
      [
        "大家一起晒太阳，真暖和。它们又看见了小兔，大家一起数了数，都很惊喜。它们又看见了小虫，“你看，就在这里！”它轻轻地说。",
        "day|sun,rabbit,bug"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p1-where-cat",
    "lang": "en",
    "level": "p1",
    "title": "Where Is My Cat?",
    "titleEn": "我的猫在哪里？",
    "tag": "问句 · 方位",
    "pages": [
      [
        "I cannot find my cat. They walk on a little more. They are not in a hurry at all. A friend comes to play. They walk on and see something new.",
        "room|child"
      ],
      [
        "Is she under the bed? Then they see a cat. \"I like it!\" says the little one. A friend comes to play. Look! It is so nice.",
        "room|cat"
      ],
      [
        "Is she in the box? Then they see a cat. The sun is warm and the sky is blue. A friend comes to play. Mom waves from far away.",
        "room|cat,box"
      ],
      [
        "Is she behind the door? Then they see a cat. \"I like it!\" says the little one. A friend comes to play. Look! It is so nice.",
        "room|cat"
      ],
      [
        "I look in the garden. Then they see a tree. The sun is warm and the sky is blue. A friend comes to play. Mom waves from far away.",
        "garden|child,tree"
      ],
      [
        "She is up in the tree! Then they see a cat. They walk on and see something new. A friend comes to play. They are not in a hurry at all.",
        "garden|tree,cat"
      ],
      [
        "“Come down, silly cat!” Then they see a tree. \"I like it!\" says the little one. A friend comes to play. The sun is warm and the sky is blue.",
        "garden|child,tree,cat"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k1-2026w46-1",
    "lang": "zh",
    "level": "k1",
    "title": "小猫和球",
    "titleEn": "The Cat and the Ball",
    "tag": "生活 · 重复句",
    "pages": [
      [
        "小朋友在花园里踢球。球是红的，圆圆的。",
        "garden|ball,bird,child,cloud"
      ],
      [
        "小鸟飞下来，落在球上。“咕咕，这是什么？”",
        "garden|ball,bird,child,sun"
      ],
      [
        "小朋友把球轻轻一推，小鸟跟着飞起来。",
        "garden|ball,bird,child,cloud"
      ],
      [
        "太阳暖暖的，它们一起滚球，笑个不停。",
        "garden|ball,bird,child,sun"
      ],
      [
        "天上有云，风轻轻吹。小朋友抱着球回家啦。",
        "garden|ball,bird,child,cloud"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-k1-2026w46-2",
    "lang": "en",
    "level": "k1",
    "title": "Ben and the Moon",
    "titleEn": "本和月亮",
    "tag": "Sight words · CVC",
    "pages": [
      [
        "Ben looks up. The moon is big and round.",
        "day|moon,tree,child"
      ],
      [
        "He sits under the tree and looks at it.",
        "day|moon,tree,child,sun"
      ],
      [
        "A cloud goes by. The moon hides.",
        "day|moon,tree,child"
      ],
      [
        "Ben waits and waits.",
        "day|moon,tree,child,sun"
      ],
      [
        "The moon comes back. \"Good night, moon,\" says Ben.",
        "day|moon,tree,child"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k2-2026w46-3",
    "lang": "zh",
    "level": "k2",
    "title": "小猫和雨伞",
    "titleEn": "The Cat and the Umbrella",
    "tag": "自然 · 观察",
    "pages": [
      [
        "小朋友在花园里发现一把雨伞。雨伞是蓝的，上面有小花。",
        "garden|umbrella,sun,child,cloud"
      ],
      [
        "他把雨伞撑开，举过头顶。",
        "garden|umbrella,sun,child"
      ],
      [
        "太阳很亮，伞下有一块圆圆的小影子。",
        "garden|umbrella,sun,child,cloud"
      ],
      [
        "一只小猫跑过来，躲进影子底下。",
        "garden|umbrella,sun,child"
      ],
      [
        "天上飘来一朵云，风把伞吹歪了，两个小家伙一起抓住伞柄。",
        "garden|umbrella,sun,child,cloud"
      ],
      [
        "妈妈说：“把伞收好，明天再用。”小朋友点点头。",
        "garden|umbrella,sun,child"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p1-2026w46-4",
    "lang": "en",
    "level": "p1",
    "title": "Rex and the Red Ball",
    "titleEn": "雷克斯和红球",
    "tag": "Short sentences",
    "pages": [
      [
        "Rex finds a box by the sea.",
        "sea|box,ball,child,tree"
      ],
      [
        "He opens the box. A red ball rolls out.",
        "sea|box,ball,child,sun"
      ],
      [
        "The ball rolls down the sand and stops at the water.",
        "sea|box,ball,child,tree"
      ],
      [
        "A wave comes. The ball floats on the water!",
        "sea|box,ball,child,sun"
      ],
      [
        "Rex runs after it and picks it up.",
        "sea|box,ball,child,tree"
      ],
      [
        "\"You are my best ball,\" says Rex, and he takes it home.",
        "sea|box,ball,child,sun"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p2-2026w46-5",
    "lang": "zh",
    "level": "p2",
    "title": "小狗和小兔",
    "titleEn": "The Dog and the Rabbit",
    "tag": "友谊 · 小故事",
    "pages": [
      [
        "晚上，院子里很安静。小朋友听见草丛里有一点声音。",
        "night|dog,rabbit,child,cloud"
      ],
      [
        "小狗先跑过去，尾巴摇个不停。",
        "night|dog,rabbit,child,sun"
      ],
      [
        "草丛里蹲着一只小兔，浑身发抖。",
        "night|dog,rabbit,child,cloud"
      ],
      [
        "小朋友把自己的围巾解下来，给小兔围上。",
        "night|dog,rabbit,child,sun"
      ],
      [
        "小兔说：“我和妈妈走散了，找不到家。”",
        "night|dog,rabbit,child,cloud"
      ],
      [
        "小狗闻着味道一直往前走。路灯下，兔妈妈正在找它。",
        "night|dog,rabbit,child,sun"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k1-2026w47-1",
    "lang": "zh",
    "level": "k1",
    "title": "雪天的小猫",
    "titleEn": "The Cat in the Snow",
    "tag": "生活 · 重复句",
    "pages": [
      [
        "下雪了。院子里白白的，很安静。",
        "snow|cat,dog,child,cloud"
      ],
      [
        "小猫趴在窗台上，看雪一片一片落下来。",
        "snow|cat,dog,child,sun"
      ],
      [
        "小狗跑出去，雪地上留下一串脚印。",
        "snow|cat,dog,child,cloud"
      ],
      [
        "小朋友也跑出去，和小狗一起滚雪球。",
        "snow|cat,dog,child,sun"
      ],
      [
        "小猫也出来了，雪落在它的鼻子上，凉凉的。",
        "snow|cat,dog,child,cloud"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-k1-2026w47-2",
    "lang": "en",
    "level": "k1",
    "title": "Ella and the Little Bug",
    "titleEn": "艾拉和小虫子",
    "tag": "Sight words · CVC",
    "pages": [
      [
        "Ella sees a small plant. It has two green leaves.",
        "day|plant,bug,child,tree"
      ],
      [
        "A little bug sits on a leaf. It is red with black spots.",
        "day|plant,bug,child,sun"
      ],
      [
        "The bug walks up and down the leaf.",
        "day|plant,bug,child,tree"
      ],
      [
        "Ella watches and does not move.",
        "day|plant,bug,child,sun"
      ],
      [
        "The bug flies away. \"Come back soon!\" says Ella.",
        "day|plant,bug,child,tree"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k2-2026w47-3",
    "lang": "zh",
    "level": "k2",
    "title": "云朵和小兔",
    "titleEn": "The Cloud and the Rabbit",
    "tag": "自然 · 观察",
    "pages": [
      [
        "天上的云朵慢慢飘，像一只大白兔。",
        "day|cloud,rabbit,child"
      ],
      [
        "小朋友指着天空说：“你看，那只兔子在跑！”",
        "day|cloud,rabbit,child,sun"
      ],
      [
        "小兔抬起头，也看见了那朵云。",
        "day|cloud,rabbit,child"
      ],
      [
        "云朵变了样子，变成一条小船。",
        "day|cloud,rabbit,child,sun"
      ],
      [
        "太阳从云后面露出来，地上亮亮的。",
        "day|cloud,rabbit,child"
      ],
      [
        "小兔跟着云朵走，一直走到山坡上。",
        "day|cloud,rabbit,child,sun"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p1-2026w47-4",
    "lang": "en",
    "level": "p1",
    "title": "Ella and the Rabbit",
    "titleEn": "艾拉和小兔",
    "tag": "Short sentences",
    "pages": [
      [
        "Ella walks in the forest. She has a banana in her bag.",
        "forest|rabbit,banana,child,tree"
      ],
      [
        "A rabbit hops out and looks at the banana.",
        "forest|rabbit,banana,child,sun"
      ],
      [
        "Ella sits down and peels the banana.",
        "forest|rabbit,banana,child,tree"
      ],
      [
        "She gives the rabbit a small piece.",
        "forest|rabbit,banana,child,sun"
      ],
      [
        "The rabbit eats it and hops closer.",
        "forest|rabbit,banana,child,tree"
      ],
      [
        "They sit under a tree and share the rest.",
        "forest|rabbit,banana,child,sun"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p2-2026w47-5",
    "lang": "zh",
    "level": "p2",
    "title": "雨天的大树",
    "titleEn": "The Big Tree in the Rain",
    "tag": "友谊 · 小故事",
    "pages": [
      [
        "天阴了，云朵压得很低。",
        "rain|cloud,tree,child"
      ],
      [
        "风把树叶吹得哗哗响，小朋友赶紧躲到大树下面。",
        "rain|cloud,tree,child,sun"
      ],
      [
        "雨点落下来，打在叶子上，滴滴答答。",
        "rain|cloud,tree,child"
      ],
      [
        "大树像一把大伞，把小朋友遮得干干的。",
        "rain|cloud,tree,child,sun"
      ],
      [
        "雨小了，小朋友从树下伸出手，接住一颗水珠。",
        "rain|cloud,tree,child"
      ],
      [
        "云散开了，太阳出来，树叶上的水珠亮闪闪的。",
        "rain|cloud,tree,child,sun"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p3-lost-kite",
    "lang": "zh",
    "level": "p3",
    "always": true,
    "title": "断线的风筝",
    "titleEn": "The Kite That Got Away",
    "tag": "友情 · 意外",
    "pages": [
      [
        "星期天下午，风很大，小明带着新风筝去公园。它们又看见了小朋友，这真是一个快乐的早上。它们又看见了太阳，大家一起数了数，都很惊喜。",
        "garden|kite,child,sun"
      ],
      [
        "风筝越飞越高，像一只蓝色的小鸟。它们又看见了云朵，这真是一个快乐的早上。小伙伴也跟着跑过来，小伙伴也跑过来，一起看得认真。",
        "day|kite,cloud"
      ],
      [
        "忽然，线断了，风筝摇摇晃晃地飞走了。它们又看见了云朵，“你看，就在这里！”它轻轻地说。小伙伴也跟着跑过来，大家一起数了数，都很惊喜。",
        "day|kite,cloud"
      ],
      [
        "小明追着风筝跑，一直跑到小河边。它们又看见了小朋友，风吹过来，它们开心地笑呀笑。它们又看见了大树，妈妈在远处招手，它们高兴地跑过去。",
        "garden|child,tree"
      ],
      [
        "一位老爷爷把风筝从树上取了下来。它们又看见了大树，大家一起数了数，都很惊喜。它们又看见了小朋友，它们向前走，又看见了新东西。",
        "garden|tree,child"
      ],
      [
        "“线断了没关系，人没事就好。”老爷爷笑着说。它们又看见了大树，妈妈在远处招手，它们高兴地跑过去。它们又看见了小朋友，太阳照在身上，暖暖的，真舒服。",
        "garden|tree,child,flower"
      ],
      [
        "回家的路上，小明给风筝换上了更结实的线。它们又看见了小朋友，它们玩了一会儿，一点都不想回家。小伙伴也跟着跑过来，它停下来仔细看了看，心里很喜欢。",
        "day|child,kite"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p3-rainy-morning",
    "lang": "zh",
    "level": "p3",
    "always": true,
    "title": "雨天的早晨",
    "titleEn": "A Rainy Morning",
    "tag": "观察 · 家庭",
    "pages": [
      [
        "早上醒来，窗外下着小雨。它们又看见了云朵，它们向前走，又看见了新东西。它们又看见了房子，路边的小花也点头，好像在说你好。",
        "rain|cloud,house"
      ],
      [
        "雨点打在玻璃上，像有人在轻轻敲门。它们又看见了房子，妈妈在远处招手，它们高兴地跑过去。它们又看见了云朵，太阳照在身上，暖暖的，真舒服。",
        "rain|house,cloud"
      ],
      [
        "我趴在窗边数雨滴，数到一百就忘了。它们又看见了小朋友，它们玩了一会儿，一点都不想回家。它们又看见了房子，它停下来仔细看了看，心里很喜欢。",
        "rain|child,house"
      ],
      [
        "妈妈说：“雨停了，我们出去走一走。”它们又看见了小朋友，“你看，就在这里！”它轻轻地说。它们又看见了雨伞，它停下来仔细看了看，心里很喜欢。",
        "rain|child,umbrella"
      ],
      [
        "路上有好多小水洼，我跳过去，又跳回来。它们又看见了小朋友，“你看，就在这里！”它轻轻地说。它们又看见了花朵，它把看到的事情记在心里。",
        "garden|child,flower"
      ],
      [
        "雨后的天空挂着一道彩虹。它们又看见了太阳，小伙伴也跑过来，一起看得认真。小伙伴也跟着跑过来，妈妈在远处招手，它们高兴地跑过去。",
        "day|rainbow,sun"
      ],
      [
        "原来下雨天也可以很好玩。它们又看见了彩虹，“你看，就在这里！”它轻轻地说。它们又看见了小朋友，它把看到的事情记在心里。",
        "day|rainbow,child"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p3-little-gardener",
    "lang": "zh",
    "level": "p3",
    "always": true,
    "title": "小园丁",
    "titleEn": "The Little Gardener",
    "tag": "种植 · 耐心",
    "pages": [
      [
        "奶奶给了我一小包种子。它们又看见了小朋友，路边的小花也点头，好像在说你好。小伙伴也跟着跑过来，它们向前走，又看见了新东西。",
        "garden|seed,child"
      ],
      [
        "我把种子埋进土里，轻轻浇了一点水。它们又看见了小朋友，路边的小花也点头，好像在说你好。小伙伴也跟着跑过来，风吹过来，它们开心地笑呀笑。",
        "garden|seed,child"
      ],
      [
        "一天、两天，土里什么也没有。它们又看见了嫩芽，“你看，就在这里！”它轻轻地说。小伙伴也跟着跑过来，大家一起数了数，都很惊喜。",
        "garden|sprout"
      ],
      [
        "我有点着急，奶奶说：“别急，种子在睡觉。”它们又看见了嫩芽，它停下来仔细看了看，心里很喜欢。它们又看见了小朋友，这真是一个快乐的早上。",
        "garden|sprout,child"
      ],
      [
        "第五天，土里冒出两片小叶子。它们又看见了嫩芽，太阳照在身上，暖暖的，真舒服。它们又看见了太阳，它把看到的事情记在心里。",
        "garden|sprout,sun"
      ],
      [
        "我每天早上都去看它，给它浇水。它们又看见了植物，风吹过来，它们开心地笑呀笑。它们又看见了小朋友，它们玩了一会儿，一点都不想回家。",
        "garden|plant,child"
      ],
      [
        "一个月后，它开出了小小的黄花。它们又看见了花朵，这真是一个快乐的早上。它们又看见了植物，小伙伴也跑过来，一起看得认真。",
        "garden|flower,plant"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p3-treasure-map",
    "lang": "en",
    "level": "p3",
    "always": true,
    "title": "The Treasure Map",
    "titleEn": "地图上的宝藏",
    "tag": "Family · discovery",
    "pages": [
      [
        "Grandpa finds an old map in the attic. Then they see a book. They are not in a hurry at all. A friend comes to play. They walk on and see something new.",
        "room|book"
      ],
      [
        "\"There is a treasure near the big tree,\" he says. Then they see a book. They laugh and play together. A friend comes to play. They look up and see a big cloud.",
        "room|book,child"
      ],
      [
        "We walk to the park and look at the map again. Then they see a tree. Look! It is so nice. A friend comes to play. \"I like it!\" says the little one.",
        "garden|child,tree"
      ],
      [
        "We dig under the tree, but we find only a box. They walk on a little more. They walk on and see something new. A friend comes to play. They are not in a hurry at all.",
        "garden|child,tree,box"
      ],
      [
        "Inside the box there is a photo of Grandpa as a boy. They walk on a little more. Look! It is so nice. A friend comes to play. \"I like it!\" says the little one.",
        "room|box,child"
      ],
      [
        "\"This is the best treasure of all,\" he says. Then they see a box. It is a very happy day. A friend comes to play. Mom waves from far away.",
        "room|box,child"
      ],
      [
        "We put the photo on the wall next to the map. Then they see a house. \"I like it!\" says the little one. A friend comes to play. The sun is warm and the sky is blue.",
        "room|house"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p3-class-pet",
    "lang": "en",
    "level": "p3",
    "always": true,
    "title": "Our Class Pet",
    "titleEn": "班级宠物",
    "tag": "Responsibility · school",
    "pages": [
      [
        "Our class has a small fish called Bubble. They walk on a little more. They stop and look at it. A friend comes to play. They look up and see a big cloud.",
        "room|fish"
      ],
      [
        "Every week one child takes it home. Then they see a fish. The little friend runs over, too. A friend comes to play. The birds sing in the tree.",
        "room|fish,child"
      ],
      [
        "This week it is my turn. Then they see a fish. Look! It is so nice. A friend comes to play. \"I like it!\" says the little one.",
        "room|fish,child"
      ],
      [
        "I feed it and clean the water every day. Then they see a fish. The little friend runs over, too. A friend comes to play. The birds sing in the tree.",
        "room|fish"
      ],
      [
        "On Friday the water looks dirty and Bubble swims slowly. Then they see a fish. They look up and see a big cloud. A friend comes to play. They laugh and play together.",
        "room|fish"
      ],
      [
        "Dad helps me change the water and wash the stones. Then they see a fish. It is a very happy day. A friend comes to play. Mom waves from far away.",
        "room|fish,child"
      ],
      [
        "On Monday Bubble is fast and happy again. Then they see a fish. The little friend runs over, too. A friend comes to play. Look! It is so nice.",
        "room|fish"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p3-night-market",
    "lang": "en",
    "level": "p3",
    "always": true,
    "title": "The Night Market",
    "titleEn": "夜市",
    "tag": "Culture · family",
    "pages": [
      [
        "On Saturday night Mom takes me to the night market. Then they see a house. Look! It is so nice. A friend comes to play. The little friend runs over, too.",
        "night|child,house"
      ],
      [
        "There are lights, music and hundreds of people. Then they see a star. It is a very happy day. A friend comes to play. They are not in a hurry at all.",
        "night|child,star"
      ],
      [
        "We eat hot noodles and sweet cakes. Then they see a cake. They laugh and play together. A friend comes to play. They look up and see a big cloud.",
        "night|child,cake"
      ],
      [
        "A man makes a dragon out of sugar. Then they see a star. Mom waves from far away. A friend comes to play. It is a very happy day.",
        "night|child,star"
      ],
      [
        "I buy a small lantern with my own money. Then they see a star. They stop and look at it. A friend comes to play. They walk on and see something new.",
        "night|child,star"
      ],
      [
        "On the way home the lantern lights up our street. Then they see a star. The little friend runs over, too. Then they see a house. Look! It is so nice.",
        "night|star,house"
      ],
      [
        "I hope we come again next Saturday. Then they see a star. Mom waves from far away. A friend comes to play. The sun is warm and the sky is blue.",
        "night|star,child"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p4-bamboo-flute",
    "lang": "zh",
    "level": "p4",
    "always": true,
    "title": "爷爷的竹笛",
    "titleEn": "Grandpa's Bamboo Flute",
    "tag": "传承 · 耐心",
    "pages": [
      [
        "爷爷的抽屉里有一支竹笛，颜色黄黄的，已经用了很多年。它们又看见了盒子，妈妈在远处招手，它们高兴地跑过去。小伙伴也跟着跑过来，风吹过来，它们开心地笑呀笑。",
        "room|box"
      ],
      [
        "我拿起来吹了一下，只听见“呼”的一声。它们又看见了小朋友，小伙伴也跑过来，一起看得认真。它们又看见了盒子，它们玩了一会儿，一点都不想回家。",
        "room|child,box"
      ],
      [
        "爷爷笑了：“别急，先学会把气吹稳。”它们又看见了小朋友，“你看，就在这里！”它轻轻地说。小伙伴也跟着跑过来，它把看到的事情记在心里。",
        "room|child"
      ],
      [
        "他教我按住第一个孔，慢慢地吐气，不要用力。它们又看见了小朋友，“你看，就在这里！”它轻轻地说。它们又看见了大树，它停下来仔细看了看，心里很喜欢。",
        "garden|child,tree"
      ],
      [
        "一个星期后，我能吹出短短的一个音。它们又看见了小朋友，它把看到的事情记在心里。它们又看见了花朵，太阳照在身上，暖暖的，真舒服。",
        "garden|child,flower"
      ],
      [
        "一个月后，我吹出了爷爷最爱的那首曲子。它们又看见了小朋友，风吹过来，它们开心地笑呀笑。它们又看见了太阳，路边的小花也点头，好像在说你好。",
        "garden|child,sun"
      ],
      [
        "爷爷闭上眼睛听着，眼角的皱纹也笑了。它们又看见了小朋友，它把看到的事情记在心里。它们又看见了大树，太阳照在身上，暖暖的，真舒服。",
        "garden|child,tree"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p4-two-seeds",
    "lang": "zh",
    "level": "p4",
    "always": true,
    "title": "两颗种子",
    "titleEn": "Two Seeds",
    "tag": "寓言 · 勇气",
    "pages": [
      [
        "春天，两颗种子一起躺在松软的土里。它们又往前走了几步，这真是一个快乐的早上。小伙伴也跟着跑过来，它停下来仔细看了看，心里很喜欢。",
        "garden|seed,seed"
      ],
      [
        "第一颗说：“我要钻出去，看看太阳。”它们又看见了种子，太阳照在身上，暖暖的，真舒服。小伙伴也跟着跑过来，路边的小花也点头，好像在说你好。",
        "garden|seed,sun"
      ],
      [
        "它用力顶开泥土，长出了嫩嫩的芽。它们又看见了嫩芽，它们玩了一会儿，一点都不想回家。它们又看见了太阳，它停下来仔细看了看，心里很喜欢。",
        "garden|sprout,sun"
      ],
      [
        "第二颗说：“外面太危险，我留在土里更安全。”它们又看见了种子，太阳照在身上，暖暖的，真舒服。小伙伴也跟着跑过来，它把看到的事情记在心里。",
        "garden|seed"
      ],
      [
        "一只小鸟走过来，把土里的种子吃掉了。它们又往前走了几步，它停下来仔细看了看，心里很喜欢。小伙伴也跟着跑过来，“你看，就在这里！”它轻轻地说。",
        "garden|bird,seed"
      ],
      [
        "嫩芽一天天长高，风吹过来也不怕。它们又看见了大树，它们向前走，又看见了新东西。它们又看见了太阳，大家一起数了数，都很惊喜。",
        "garden|tree,sun"
      ],
      [
        "有些路，只有勇敢往前走的人才看得见。它们又看见了大树，妈妈在远处招手，它们高兴地跑过去。它们又看见了花朵，小伙伴也跑过来，一起看得认真。",
        "garden|tree,flower"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p4-old-bridge",
    "lang": "zh",
    "level": "p4",
    "always": true,
    "title": "村口的老桥",
    "titleEn": "The Old Bridge",
    "tag": "家乡 · 记忆",
    "pages": [
      [
        "村口有一座石桥，桥面被走了几百年，亮亮的。它们又看见了小桥，它们玩了一会儿，一点都不想回家。它们又看见了大树，它停下来仔细看了看，心里很喜欢。",
        "day|bridge,tree"
      ],
      [
        "爷爷说，他小时候就在这座桥上玩。它们又看见了小桥，太阳照在身上，暖暖的，真舒服。它们又看见了小朋友，它把看到的事情记在心里。",
        "day|bridge,child"
      ],
      [
        "桥下的水很清，能看见小鱼游来游去。它们又看见了小桥，这真是一个快乐的早上。小伙伴也跟着跑过来，它停下来仔细看了看，心里很喜欢。",
        "day|bridge,fish"
      ],
      [
        "后来新修了公路，走桥的人越来越少。它们又看见了小桥，大家一起数了数，都很惊喜。它们又看见了小车，“你看，就在这里！”它轻轻地说。",
        "day|bridge,car"
      ],
      [
        "有一天，桥缝里长出了一丛小草。它们又看见了小桥，妈妈在远处招手，它们高兴地跑过去。它们又看见了植物，小伙伴也跑过来，一起看得认真。",
        "day|bridge,plant"
      ],
      [
        "村里人商量了很久，决定把老桥留下来。它们又看见了小桥，“你看，就在这里！”它轻轻地说。它们又看见了小朋友，它停下来仔细看了看，心里很喜欢。",
        "day|bridge,child"
      ],
      [
        "现在，老桥成了大家傍晚散步的地方。它们又看见了小桥，妈妈在远处招手，它们高兴地跑过去。它们又看见了小朋友，小伙伴也跑过来，一起看得认真。",
        "day|bridge,child,sun"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p4-water-cycle",
    "lang": "en",
    "level": "p4",
    "always": true,
    "title": "Where the Rain Comes From",
    "titleEn": "雨从哪里来",
    "tag": "Science · water cycle",
    "pages": [
      [
        "The sun shines on the sea and the water becomes warm. Then they see a seaweed. The little friend runs over, too. A friend comes to play. The birds sing in the tree.",
        "sea|sun,seaweed"
      ],
      [
        "Some of the water goes up into the sky. Then they see a cloud. It is a very happy day. Then they see a sun. They are not in a hurry at all.",
        "sea|cloud,sun"
      ],
      [
        "High in the sky it gets cold and makes a cloud. They walk on a little more. Mom waves from far away. A friend comes to play. The sun is warm and the sky is blue.",
        "day|cloud"
      ],
      [
        "The cloud grows heavy, and the rain falls down. They walk on a little more. They stop and look at it. A friend comes to play. They look up and see a big cloud.",
        "rain|cloud"
      ],
      [
        "The rain runs into rivers and under the ground. Then they see a tree. \"I like it!\" says the little one. A friend comes to play. Look! It is so nice.",
        "rain|tree"
      ],
      [
        "Plants drink the water and grow tall and green. Then they see a plant. The little friend runs over, too. Then they see a flower. Look! It is so nice.",
        "garden|plant,flower"
      ],
      [
        "Then the water finds its way back to the sea. Then they see a fish. They look up and see a big cloud. Then they see a seaweed. They stop and look at it.",
        "sea|fish,seaweed"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p4-broken-clock",
    "lang": "en",
    "level": "p4",
    "always": true,
    "title": "The Clock That Stopped",
    "titleEn": "停住的钟",
    "tag": "Problem solving · family",
    "pages": [
      [
        "Our kitchen clock stops at half past seven. They walk on a little more. It is a very happy day. A friend comes to play. Mom waves from far away.",
        "room|child"
      ],
      [
        "Dad opens the back and looks inside. Then they see a box. They look up and see a big cloud. A friend comes to play. They laugh and play together.",
        "room|child,box"
      ],
      [
        "\"There is a small wheel that will not turn,\" he says. Then they see a box. They laugh and play together. A friend comes to play. They look up and see a big cloud.",
        "room|box"
      ],
      [
        "We carry the clock to Mr Lee, who repairs old things. They walk on a little more. They stop and look at it. A friend comes to play. They look up and see a big cloud.",
        "room|child"
      ],
      [
        "Mr Lee cleans the wheel with a soft cloth and a little oil. They walk on a little more. The little friend runs over, too. A friend comes to play. The birds sing in the tree.",
        "room|child"
      ],
      [
        "The clock starts again: tick, tick, tick. They walk on a little more. Mom waves from far away. A friend comes to play. It is a very happy day.",
        "room|child"
      ],
      [
        "Now nobody in our house is late for school. They walk on a little more. They stop and look at it. A friend comes to play. They walk on and see something new.",
        "room|child,house"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p4-lighthouse",
    "lang": "en",
    "level": "p4",
    "always": true,
    "title": "The Lighthouse Keeper",
    "titleEn": "灯塔守护人",
    "tag": "Courage · sea",
    "pages": [
      [
        "Every night the old man climbs the stairs of the lighthouse. Then they see a star. They are not in a hurry at all. Then they see a house. It is a very happy day.",
        "night|star,house"
      ],
      [
        "He lights the lamp so that ships can see the rocks. Then they see a star. \"I like it!\" says the little one. A friend comes to play. The sun is warm and the sky is blue.",
        "night|star"
      ],
      [
        "One stormy night the wind blows the door open. Then they see a house. They walk on and see something new. Then they see a cloud. Look! It is so nice.",
        "rain|house,cloud"
      ],
      [
        "The lamp goes out and the sea turns black. Then they see a cloud. They laugh and play together. A friend comes to play. Mom waves from far away.",
        "rain|cloud"
      ],
      [
        "The old man lights it again with shaking hands. Then they see a star. They look up and see a big cloud. A friend comes to play. They stop and look at it.",
        "rain|star"
      ],
      [
        "A ship turns away from the rocks and sounds its horn. Then they see a star. Mom waves from far away. Then they see a boat. It is a very happy day.",
        "night|star,boat"
      ],
      [
        "In the morning the sea is quiet and blue again. Then they see a boat. Look! It is so nice. Then they see a sun. The little friend runs over, too.",
        "sea|boat,sun"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p5-paper-boat",
    "lang": "zh",
    "level": "p5",
    "always": true,
    "title": "纸船与远方",
    "titleEn": "A Paper Boat Goes Far",
    "tag": "想象 · 心愿",
    "pages": [
      [
        "我从作业本上撕下一角，折成一只小小的纸船。它们又看见了小朋友，太阳照在身上，暖暖的，真舒服。它们又看见了书，它把看到的事情记在心里。",
        "room|child,book"
      ],
      [
        "我把它放进雨后的水沟，看它慢慢漂走。它们又看见了小船，风吹过来，它们开心地笑呀笑。它们又看见了小朋友，它们玩了一会儿，一点都不想回家。",
        "rain|boat,child"
      ],
      [
        "水沟连着河，河又连着很远很远的海。它们又看见了小船，这真是一个快乐的早上。小伙伴也跟着跑过来，小伙伴也跑过来，一起看得认真。",
        "day|boat"
      ],
      [
        "我在船身里写了一个愿望：希望它到得了大海。它们又看见了小船，风吹过来，它们开心地笑呀笑。它们又看见了书，它们玩了一会儿，一点都不想回家。",
        "room|boat,book"
      ],
      [
        "第二天，水沟干了，纸船卡在石缝里。它们又看见了小船，路边的小花也点头，好像在说你好。它们又看见了大树，它们向前走，又看见了新东西。",
        "day|boat,tree"
      ],
      [
        "我没有生气，又折了一只，放进河里。它们又看见了小船，路边的小花也点头，好像在说你好。它们又看见了太阳，风吹过来，它们开心地笑呀笑。",
        "day|boat,sun"
      ],
      [
        "有些愿望不一定要到岸，漂过就已经很好。它们又看见了小船，“你看，就在这里！”它轻轻地说。它们又看见了云朵，大家一起数了数，都很惊喜。",
        "day|boat,cloud"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p5-silkworm",
    "lang": "zh",
    "level": "p5",
    "always": true,
    "title": "养蚕记",
    "titleEn": "My Silkworms",
    "tag": "观察日记 · 生命",
    "pages": [
      [
        "春天，妈妈带回来一小盒蚕卵。它们又看见了盒子，这真是一个快乐的早上。它们又看见了小朋友，大家一起数了数，都很惊喜。",
        "room|box,child"
      ],
      [
        "过了一个星期，卵里爬出黑黑的小蚕。它们又看见了盒子，风吹过来，它们开心地笑呀笑。小伙伴也跟着跑过来，路边的小花也点头，好像在说你好。",
        "room|box"
      ],
      [
        "我每天给它们换新鲜的桑叶。它们又看见了叶子，路边的小花也点头，好像在说你好。它们又看见了小朋友，风吹过来，它们开心地笑呀笑。",
        "garden|leaf,child"
      ],
      [
        "蚕一天天变白、变胖，吃叶子时沙沙作响。它们又往前走了几步，太阳照在身上，暖暖的，真舒服。小伙伴也跟着跑过来，它把看到的事情记在心里。",
        "garden|leaf"
      ],
      [
        "有一天，它们不吃也不动了。它们又看见了叶子，它们玩了一会儿，一点都不想回家。它们又看见了小朋友，它停下来仔细看了看，心里很喜欢。",
        "garden|leaf,child"
      ],
      [
        "妈妈说：“别担心，它们要吐丝结茧了。”它们又看见了盒子，大家一起数了数，都很惊喜。小伙伴也跟着跑过来，这真是一个快乐的早上。",
        "room|box"
      ],
      [
        "三个星期后，茧里飞出了白色的蛾子。它们又看见了盒子，它们玩了一会儿，一点都不想回家。它们又看见了小朋友，它停下来仔细看了看，心里很喜欢。",
        "room|box,child"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p5-city-wall",
    "lang": "zh",
    "level": "p5",
    "always": true,
    "title": "城墙上的风",
    "titleEn": "Wind on the Old Wall",
    "tag": "历史 · 家国",
    "pages": [
      [
        "假期里，我们一家人去爬一座古老的城墙。它们又看见了城堡，这真是一个快乐的早上。它们又看见了小朋友，大家一起数了数，都很惊喜。",
        "day|castle,child"
      ],
      [
        "城墙很高，砖缝里长着细小的草。它们又看见了城堡，它把看到的事情记在心里。它们又看见了植物，“你看，就在这里！”它轻轻地说。",
        "day|castle,plant"
      ],
      [
        "风从远处吹来，带着一点点水汽。它们又看见了云朵，这真是一个快乐的早上。它们又看见了城堡，大家一起数了数，都很惊喜。",
        "day|cloud,castle"
      ],
      [
        "爸爸说，这些砖已经在这里站了六百年。它们又看见了城堡，小伙伴也跑过来，一起看得认真。它们又看见了小朋友，妈妈在远处招手，它们高兴地跑过去。",
        "day|castle,child"
      ],
      [
        "我摸着砖上的凹痕，像摸到很久以前的手。它们又看见了城堡，“你看，就在这里！”它轻轻地说。小伙伴也跟着跑过来，它把看到的事情记在心里。",
        "day|castle"
      ],
      [
        "夕阳把城墙的影子拉得很长很长。它们又看见了太阳，路边的小花也点头，好像在说你好。它们又看见了城堡，它们向前走，又看见了新东西。",
        "day|sun,castle"
      ],
      [
        "我想，风会一直吹，城墙也会一直站着。它们又看见了城堡，妈妈在远处招手，它们高兴地跑过去。它们又看见了云朵，小伙伴也跑过来，一起看得认真。",
        "day|castle,cloud"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p5-young-inventor",
    "lang": "en",
    "level": "p5",
    "always": true,
    "title": "The Boy Who Built a Machine",
    "titleEn": "一个男孩的发明",
    "tag": "Invention · perseverance",
    "pages": [
      [
        "Ten-year-old Ben walks to the river every morning. Then they see a tree. It is a very happy day. A friend comes to play. They are not in a hurry at all.",
        "day|child,tree"
      ],
      [
        "He watches women carry heavy water pots for miles. They walk on a little more. The little friend runs over, too. A friend comes to play. The birds sing in the tree.",
        "day|child"
      ],
      [
        "\"There must be a better way,\" he thinks. They walk on a little more. The little friend runs over, too. A friend comes to play. Look! It is so nice.",
        "day|child"
      ],
      [
        "He builds a small model with wood, string and an old wheel. Then they see a box. Mom waves from far away. A friend comes to play. The sun is warm and the sky is blue.",
        "room|child,box"
      ],
      [
        "The first model breaks, so he builds a second one. Then they see a box. Mom waves from far away. A friend comes to play. It is a very happy day.",
        "room|child,box"
      ],
      [
        "His new machine can pull a pot without any hands. They walk on a little more. They are not in a hurry at all. A friend comes to play. It is a very happy day.",
        "day|child"
      ],
      [
        "People in the village still use his idea today. Then they see a house. Look! It is so nice. A friend comes to play. \"I like it!\" says the little one.",
        "day|child,house"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p5-migration",
    "lang": "en",
    "level": "p5",
    "always": true,
    "title": "The Long Journey South",
    "titleEn": "候鸟的旅程",
    "tag": "Nature · migration",
    "pages": [
      [
        "Every autumn the birds fly south together. Then they see a bird. Look! It is so nice. Then they see a cloud. \"I like it!\" says the little one.",
        "day|bird,cloud"
      ],
      [
        "They travel hundreds of kilometres over land and sea. Then they see a bird. They stop and look at it. Then they see a cloud. They walk on and see something new.",
        "sea|bird,cloud"
      ],
      [
        "The young birds follow the old ones and learn the way. Then they see a bird. They stop and look at it. A friend comes to play. They look up and see a big cloud.",
        "day|bird"
      ],
      [
        "At night they rest in the tall trees near the water. Then they see a tree. The little friend runs over, too. Then they see a bird. The birds sing in the tree.",
        "night|tree,bird"
      ],
      [
        "One day a storm comes and the group is separated. Then they see a bird. The little friend runs over, too. Then they see a cloud. Look! It is so nice.",
        "rain|bird,cloud"
      ],
      [
        "The oldest bird remembers the shape of the coast. Then they see a sun. \"I like it!\" says the little one. A friend comes to play. Look! It is so nice.",
        "day|bird,sun"
      ],
      [
        "Next spring they will come back to this very tree. Then they see a bird. They look up and see a big cloud. Then they see a flower. They laugh and play together.",
        "day|tree,bird,flower"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p5-library-key",
    "lang": "en",
    "level": "p5",
    "always": true,
    "title": "The Key to the Library",
    "titleEn": "图书馆的钥匙",
    "tag": "Friendship · honesty",
    "pages": [
      [
        "Miss Chen opens the library at eight every morning. Then they see a book. They look up and see a big cloud. A friend comes to play. They stop and look at it.",
        "room|book"
      ],
      [
        "One Monday the key is not in her bag. Then they see a book. Look! It is so nice. Then they see a box. \"I like it!\" says the little one.",
        "room|book,box"
      ],
      [
        "The children wait outside in the cold wind. Then they see a cloud. They are not in a hurry at all. A friend comes to play. It is a very happy day.",
        "day|child,cloud"
      ],
      [
        "Amy remembers a small window at the back of the building. They walk on a little more. The little friend runs over, too. A friend comes to play. Look! It is so nice.",
        "room|child"
      ],
      [
        "She climbs in and opens the front door from inside. Then they see a book. Mom waves from far away. A friend comes to play. The sun is warm and the sky is blue.",
        "room|book,child"
      ],
      [
        "Miss Chen gives her a key of her own. Then they see a book. They stop and look at it. A friend comes to play. They look up and see a big cloud.",
        "room|book,child"
      ],
      [
        "\"Come early tomorrow,\" she says with a smile. Then they see a book. The little friend runs over, too. A friend comes to play. The birds sing in the tree.",
        "room|book"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p6-last-lantern",
    "lang": "zh",
    "level": "p6",
    "always": true,
    "title": "最后一盏灯",
    "titleEn": "The Last Lamp",
    "tag": "城市 · 温情",
    "pages": [
      [
        "小城的老街要拆了，路灯一盏一盏地熄了。它们又看见了房子，它们玩了一会儿，一点都不想回家。它们又看见了星星，它停下来仔细看了看，心里很喜欢。",
        "night|house,star"
      ],
      [
        "只有拐角那盏还亮着，照着修鞋的小摊。它们又看见了星星，太阳照在身上，暖暖的，真舒服。它们又看见了房子，它把看到的事情记在心里。",
        "night|star,house"
      ],
      [
        "修鞋的老人说，这盏灯已经陪了他四十年。它们又看见了星星，它们玩了一会儿，一点都不想回家。它们又看见了小朋友，它停下来仔细看了看，心里很喜欢。",
        "night|star,child"
      ],
      [
        "孩子们在灯下写作业，写完就结伴回家。它们又看见了星星，它们向前走，又看见了新东西。它们又看见了小朋友，大家一起数了数，都很惊喜。",
        "night|star,child"
      ],
      [
        "新街装上了更亮的灯，老人却没有搬过去。它们又看见了房子，“你看，就在这里！”它轻轻地说。它们又看见了星星，大家一起数了数，都很惊喜。",
        "night|house,star"
      ],
      [
        "一个冬天的夜里，那盏灯忽然坏了。它们又看见了房子，它把看到的事情记在心里。小伙伴也跟着跑过来，它们向前走，又看见了新东西。",
        "night|house"
      ],
      [
        "第二天早上，台阶上放着一盏新的小灯。它们又看见了太阳，这真是一个快乐的早上。它们又看见了房子，大家一起数了数，都很惊喜。",
        "day|sun,house"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p6-river-letter",
    "lang": "zh",
    "level": "p6",
    "always": true,
    "title": "河流的信",
    "titleEn": "A Letter from the River",
    "tag": "环保 · 责任",
    "pages": [
      [
        "河边立着一块旧木牌，上面的字已经看不清了。它们又看见了大树，妈妈在远处招手，它们高兴地跑过去。小伙伴也跟着跑过来，小伙伴也跑过来，一起看得认真。",
        "day|tree"
      ],
      [
        "爷爷说，从前这里的水清得能照出云。它们又看见了小船，它停下来仔细看了看，心里很喜欢。它们又看见了云朵，它们玩了一会儿，一点都不想回家。",
        "day|boat,cloud"
      ],
      [
        "后来工厂把水排进河里，鱼一条一条不见了。它们又看见了小船，它们向前走，又看见了新东西。小伙伴也跟着跑过来，路边的小花也点头，好像在说你好。",
        "day|boat"
      ],
      [
        "那年夏天，河面上浮着一层白色的泡沫。它们又看见了小船，“你看，就在这里！”它轻轻地说。它们又看见了云朵，它停下来仔细看了看，心里很喜欢。",
        "day|boat,cloud"
      ],
      [
        "镇上的人开始捡垃圾、种树，给工厂写信。它们又看见了小朋友，风吹过来，它们开心地笑呀笑。它们又看见了大树，妈妈在远处招手，它们高兴地跑过去。",
        "day|child,tree"
      ],
      [
        "三年以后，第一批小鱼回到了河里。它们又看见了小船，大家一起数了数，都很惊喜。小伙伴也跟着跑过来，“你看，就在这里！”它轻轻地说。",
        "day|fish,boat"
      ],
      [
        "河不会说话，但它会用自己的方式回答。它们又看见了小鱼，它们玩了一会儿，一点都不想回家。它们又看见了太阳，它停下来仔细看了看，心里很喜欢。",
        "day|fish,sun"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p6-time-capsule",
    "lang": "zh",
    "level": "p6",
    "always": true,
    "title": "时间胶囊",
    "titleEn": "The Time Capsule",
    "tag": "成长 · 记忆",
    "pages": [
      [
        "毕业前，老师让我们做一个时间胶囊。它们又看见了盒子，它把看到的事情记在心里。它们又看见了小朋友，太阳照在身上，暖暖的，真舒服。",
        "room|box,child"
      ],
      [
        "每个人写一封信，写给十年后的自己。它们又看见了书，它把看到的事情记在心里。它们又看见了小朋友，“你看，就在这里！”它轻轻地说。",
        "room|book,child"
      ],
      [
        "有人写想当医生，有人写想去很远的地方。它们又看见了书，路边的小花也点头，好像在说你好。小伙伴也跟着跑过来，太阳照在身上，暖暖的，真舒服。",
        "room|book"
      ],
      [
        "我把一张画和一颗小石头放进了铁盒。它们又看见了盒子，这真是一个快乐的早上。小伙伴也跟着跑过来，它停下来仔细看了看，心里很喜欢。",
        "room|box"
      ],
      [
        "我们在操场那棵大树下挖了一个坑。它们又看见了小朋友，太阳照在身上，暖暖的，真舒服。小伙伴也跟着跑过来，妈妈在远处招手，它们高兴地跑过去。",
        "garden|tree,child"
      ],
      [
        "盒子慢慢埋下去的时候，谁也没有说话。它们又看见了大树，它停下来仔细看了看，心里很喜欢。它们又看见了小朋友，它们玩了一会儿，一点都不想回家。",
        "garden|tree,child"
      ],
      [
        "十年后再打开，也许我们都已经变了吧。它们又看见了大树，大家一起数了数，都很惊喜。它们又看见了太阳，它们向前走，又看见了新东西。",
        "garden|tree,sun"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p6-robot-garden",
    "lang": "en",
    "level": "p6",
    "always": true,
    "title": "The Robot in the Garden",
    "titleEn": "会种花的机器人",
    "tag": "Science fiction · time",
    "pages": [
      [
        "In 2040 a robot named Pea works in a city garden. Then they see a plant. Look! It is so nice. A friend comes to play. The little friend runs over, too.",
        "garden|plant"
      ],
      [
        "Pea knows the name of every flower and the day it opens. They walk on a little more. Mom waves from far away. A friend comes to play. It is a very happy day.",
        "garden|flower"
      ],
      [
        "But it cannot feel the wind or smell the rain. Then they see a cloud. Look! It is so nice. A friend comes to play. The little friend runs over, too.",
        "rain|cloud"
      ],
      [
        "One afternoon a girl gives Pea a small seed. They walk on a little more. They look up and see a big cloud. A friend comes to play. They laugh and play together.",
        "garden|seed,child"
      ],
      [
        "\"You should plant it yourself,\" she says. Then they see a seed. They are not in a hurry at all. A friend comes to play. It is a very happy day.",
        "garden|seed,child"
      ],
      [
        "Pea waits thirty days without moving, and the seed opens. Then they see a sprout. \"I like it!\" says the little one. Then they see a sun. The sun is warm and the sky is blue.",
        "garden|sprout,sun"
      ],
      [
        "For the first time, Pea understands what time means. Then they see a flower. They walk on and see something new. A friend comes to play. Look! It is so nice.",
        "garden|flower,child"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p6-mountain-mail",
    "lang": "en",
    "level": "p6",
    "always": true,
    "title": "The Mountain Postman",
    "titleEn": "山里的邮递员",
    "tag": "Duty · people",
    "pages": [
      [
        "Uncle Wang has carried mail up this mountain for twenty years. Then they see a tree. \"I like it!\" says the little one. Then they see a house. The sun is warm and the sky is blue.",
        "day|tree,house"
      ],
      [
        "There is no road, only a narrow path of stones. Then they see a tree. They stop and look at it. A friend comes to play. They walk on and see something new.",
        "day|tree"
      ],
      [
        "In winter the path disappears under deep snow. Then they see a tree. The sun is warm and the sky is blue. A friend comes to play. Mom waves from far away.",
        "snow|tree"
      ],
      [
        "He puts the letters in his bag and starts before sunrise. Then they see a tree. They walk on and see something new. A friend comes to play. They are not in a hurry at all.",
        "snow|tree"
      ],
      [
        "One family is waiting for a letter from their son in the city. Then they see a house. The sun is warm and the sky is blue. A friend comes to play. Mom waves from far away.",
        "snow|house"
      ],
      [
        "Uncle Wang arrives at night with cold hands and warm news. Then they see a house. \"I like it!\" says the little one. Then they see a star. Look! It is so nice.",
        "snow|house,star"
      ],
      [
        "\"A letter is a person's voice,\" he says. Then they see a house. They are not in a hurry at all. Then they see a star. They walk on and see something new.",
        "night|house,star"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p6-three-wishes",
    "lang": "en",
    "level": "p6",
    "always": true,
    "title": "Three Wishes",
    "titleEn": "三个愿望",
    "tag": "Fable · wisdom",
    "pages": [
      [
        "A poor farmer finds an old pot in his field. Then they see a box. They stop and look at it. A friend comes to play. \"I like it!\" says the little one.",
        "garden|box"
      ],
      [
        "A voice says, \"You may have three wishes.\" Then they see a box. The birds sing in the tree. A friend comes to play. It is a very happy day.",
        "room|box"
      ],
      [
        "\"I wish for a big dinner,\" says the farmer at once. Then they see a cake. The sun is warm and the sky is blue. A friend comes to play. \"I like it!\" says the little one.",
        "room|cake"
      ],
      [
        "The table fills with food, and his wife laughs with joy. Then they see a cake. The sun is warm and the sky is blue. A friend comes to play. Mom waves from far away.",
        "room|cake"
      ],
      [
        "\"I wish this food would last forever,\" she says. Then they see a cake. They laugh and play together. A friend comes to play. They look up and see a big cloud.",
        "room|cake"
      ],
      [
        "Now they can never finish it, and they never plant again. Then they see a box. They are not in a hurry at all. A friend comes to play. They walk on and see something new.",
        "garden|box"
      ],
      [
        "The third wish is silence, and they walk back to the field. Then they see a plant. \"I like it!\" says the little one. A friend comes to play. Look! It is so nice.",
        "garden|plant,child"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k1-2026w48-1",
    "lang": "zh",
    "level": "k1",
    "title": "雨伞和小鱼",
    "titleEn": "The Umbrella and the Fish",
    "tag": "生活 · 重复句",
    "pages": [
      [
        "屋里的桌上，放着一把小雨伞。",
        "room|umbrella,fish,child,cloud"
      ],
      [
        "鱼缸里的小鱼游过来，看着伞上的小圆点。",
        "room|umbrella,fish,child,sun"
      ],
      [
        "小朋友把伞撑开，立在鱼缸旁边。",
        "room|umbrella,fish,child,cloud"
      ],
      [
        "小鱼游到伞的影子下面，慢慢摆尾巴。",
        "room|umbrella,fish,child,sun"
      ],
      [
        "小朋友说：“这是你的小房子。”小鱼吐了一个泡泡。",
        "room|umbrella,fish,child,cloud"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-k1-2026w48-2",
    "lang": "en",
    "level": "k1",
    "title": "Nina and the Little Car",
    "titleEn": "妮娜和小汽车",
    "tag": "Sight words · CVC",
    "pages": [
      [
        "Nina has a little blue car.",
        "day|bug,car,child,tree"
      ],
      [
        "She pushes it along the path. It goes fast.",
        "day|bug,car,child,sun"
      ],
      [
        "A bug is on the path. Nina stops the car.",
        "day|bug,car,child,tree"
      ],
      [
        "The bug walks away into the grass.",
        "day|bug,car,child,sun"
      ],
      [
        "\"Go, little car!\" says Nina, and off it goes.",
        "day|bug,car,child,tree"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k2-2026w48-3",
    "lang": "zh",
    "level": "k2",
    "title": "小鸟和小鱼",
    "titleEn": "The Bird and the Fish",
    "tag": "自然 · 观察",
    "pages": [
      [
        "小朋友在池塘边玩。水里有一条小鱼。",
        "day|bird,fish,child,cloud"
      ],
      [
        "小鸟落在池边，低头看水里的小鱼。",
        "day|bird,fish,child,sun"
      ],
      [
        "“你上来玩吧！”小鸟说。小鱼摇摇头：“我上不去。”",
        "day|bird,fish,child,cloud"
      ],
      [
        "小鸟衔来一片树叶，放在水面上。",
        "day|bird,fish,child,sun"
      ],
      [
        "小鱼顶着树叶游，像戴了一顶小帽子。",
        "day|bird,fish,child,cloud"
      ],
      [
        "太阳照在水面上，亮亮的，两个朋友一起笑。",
        "day|bird,fish,child,sun"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-k1-2026w49-2",
    "lang": "en",
    "level": "k1",
    "title": "Tom and the Kite",
    "titleEn": "汤姆和风筝",
    "tag": "Sight words · CVC",
    "pages": [
      [
        "Tom has a kite. It is red and yellow.",
        "day|sun,kite,child,tree"
      ],
      [
        "He runs and runs, and the kite goes up.",
        "day|sun,kite,child"
      ],
      [
        "The sun is bright. The kite flies high.",
        "day|sun,kite,child,tree"
      ],
      [
        "The wind stops. The kite comes down.",
        "day|sun,kite,child"
      ],
      [
        "Tom picks it up and smiles. \"Again tomorrow.\"",
        "day|sun,kite,child,tree"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p1-2026w49-4",
    "lang": "en",
    "level": "p1",
    "title": "Nina at the Sea",
    "titleEn": "妮娜在海边",
    "tag": "Short sentences",
    "pages": [
      [
        "Nina goes to the sea with Dad.",
        "day|boat,seaweed,child,tree"
      ],
      [
        "She sees a small white boat.",
        "day|boat,seaweed,child,sun"
      ],
      [
        "Something green is in the water. It is seaweed.",
        "day|boat,seaweed,child,tree"
      ],
      [
        "Nina pulls the seaweed out. A little crab is inside!",
        "day|boat,seaweed,child,sun"
      ],
      [
        "She puts it back in the water.",
        "day|boat,seaweed,child,tree"
      ],
      [
        "\"Bye, crab,\" says Nina. The boat sails away.",
        "day|boat,seaweed,child,sun"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-p2-2026w49-5",
    "lang": "zh",
    "level": "p2",
    "title": "晚上的小狗",
    "titleEn": "The Dog at Night",
    "tag": "友谊 · 小故事",
    "pages": [
      [
        "晚上，小朋友睡不着，抱着小狗坐在门口。",
        "night|dog,cloud,child"
      ],
      [
        "一片云慢慢飘过来，把月亮挡住了一半。",
        "night|dog,cloud,child,sun"
      ],
      [
        "院子暗下来，小狗往小朋友怀里挤了挤。",
        "night|dog,cloud,child"
      ],
      [
        "小朋友想起妈妈说过：“云走了，月亮还会出来。”",
        "night|dog,cloud,child,sun"
      ],
      [
        "他数着自己的呼吸，一、二、三……",
        "night|dog,cloud,child"
      ],
      [
        "云真的走了，月光照在他们身上，两个都睡着了。",
        "night|dog,cloud,child,sun"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k1-2026w50-1",
    "lang": "zh",
    "level": "k1",
    "title": "花朵和小鸟",
    "titleEn": "The Flower and the Bird",
    "tag": "生活 · 重复句",
    "pages": [
      [
        "夜里，花园里开了一朵小白花。",
        "night|flower,bird,child,cloud"
      ],
      [
        "小鸟睡在树枝上，听见了花开的声音。",
        "night|flower,bird,child,sun"
      ],
      [
        "它飞下来，用嘴碰了碰花瓣。",
        "night|flower,bird,child,cloud"
      ],
      [
        "花瓣上有露水，凉凉的，亮亮的。",
        "night|flower,bird,child,sun"
      ],
      [
        "小鸟又飞回树上，陪着小花一起睡。",
        "night|flower,bird,child,cloud"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-k1-2026w50-2",
    "lang": "en",
    "level": "k1",
    "title": "Sue and the Duck",
    "titleEn": "苏和小鸭",
    "tag": "Sight words · CVC",
    "pages": [
      [
        "Sue sees a duck by the tree.",
        "day|duck,box,child,tree"
      ],
      [
        "The duck looks into a box.",
        "day|duck,box,child,sun"
      ],
      [
        "There is bread in the box.",
        "day|duck,box,child,tree"
      ],
      [
        "The duck eats the bread.",
        "day|duck,box,child,sun"
      ],
      [
        "\"You were hungry!\" says Sue, and she laughs.",
        "day|duck,box,child,tree"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "zh-k2-2026w50-3",
    "lang": "zh",
    "level": "k2",
    "title": "夜里的小鸟",
    "titleEn": "The Bird at Night",
    "tag": "自然 · 观察",
    "pages": [
      [
        "夜里，小朋友站在窗边，看天上的云。",
        "night|bird,cloud,child"
      ],
      [
        "一只小鸟也站在窗台上，抬头看。",
        "night|bird,cloud,child,sun"
      ],
      [
        "云是灰的，慢慢遮住了星星。",
        "night|bird,cloud,child"
      ],
      [
        "小鸟想：“星星会不会冷？”",
        "night|bird,cloud,child,sun"
      ],
      [
        "云飘走了，星星又出来了，一闪一闪。",
        "night|bird,cloud,child"
      ],
      [
        "小朋友笑了：“原来星星不怕冷。”",
        "night|bird,cloud,child,sun"
      ]
    ],
    "__EXP": true
  },
  {
    "id": "en-p1-2026w50-4",
    "lang": "en",
    "level": "p1",
    "title": "Lily and the Star",
    "titleEn": "莉莉和星星",
    "tag": "Short sentences",
    "pages": [
      [
        "It is night. Lily looks out of the window.",
        "room|star,cloud,child,tree"
      ],
      [
        "She can see one star. It is very small.",
        "room|star,cloud,child,sun"
      ],
      [
        "A cloud comes. The star is gone.",
        "room|star,cloud,child,tree"
      ],
      [
        "Lily waits by the window.",
        "room|star,cloud,child,sun"
      ],
      [
        "The cloud moves away. The star is back.",
        "room|star,cloud,child,tree"
      ],
      [
        "\"You came back,\" says Lily, and she goes to sleep.",
        "room|star,cloud,child,sun"
      ]
    ],
    "__EXP": true
  },
  /* ---------- v123 小智冒险系列（上线即读 · 真实立绘 + 完整故事） ---------- */
  /* __REWRITE123 */
  {
    "id":"zh-k2-bulbasaur",
    "lang":"zh",
    "level":"k2",
    "title":"森林里的妙蛙种子",
    "titleEn":"Bulbasaur in the Forest",
    "tag":"冒险 · 收服新伙伴",
    "always": true,
    "pages":[
      ["小智带着皮卡丘走进森林。阳光从树叶间照下来，小鸟在枝头唱歌。小智说：“今天我们要去找新的朋友！”皮卡丘开心地跳了起来。", "day|ash,pikachu,tree,bird"],
      ["他们听见草丛里有轻轻的声音。小智拨开叶子一看，一只绿色的小宝可梦正趴在地上，背上还有一个小小的花苞。“你是妙蛙种子吗？”小智轻声问。", "garden|ash,pikachu,bulbasaur,leaf"],
      ["小智拿出精灵球，轻轻一扔。妙蛙种子摇摇尾巴，突然甩出长长的藤蔓，把小智的帽子卷了起来！“哎呀！”小智伸手去够帽子，差点摔了一跤。", "day|ash,bulbasaur,tree"],
      ["妙蛙种子又用藤蔓把皮卡丘轻轻缠住。皮卡丘挣扎着，放出一道小小的电光，可藤蔓越缠越紧。小智急得团团转：“这样下去不行！”", "day|ash,pikachu,bulbasaur,bolt"],
      ["小智忽然想到一个办法。“皮卡丘，别用力挣了！我们跟它做朋友吧。”他慢慢蹲下来，伸出手，微笑着说：“我们不会伤害你的。”", "garden|ash,bulbasaur,flower"],
      ["妙蛙种子歪着脑袋看了看小智，藤蔓一点点松开了。小智的帽子掉在地上，妙蛙种子还帮他把帽子捡了回来，轻轻放在他手上。", "garden|ash,bulbasaur,hat"],
      ["小智高兴地说：“原来你只是想跟我们玩呀！”他从背包里拿出一块水果，掰开递给妙蛙种子。妙蛙种子闻了闻，小口小口地吃了起来。", "day|ash,bulbasaur,apple"],
      ["皮卡丘也凑过来，用脸蹭了蹭妙蛙种子。妙蛙种子害羞地低下头，背上的花苞轻轻晃了晃。三个小伙伴围坐在一起，笑成一团。", "garden|ash,pikachu,bulbasaur,flower"],
      ["小智轻声说：“妙蛙种子，你愿意跟我一起冒险吗？如果你愿意，就进这个球里来吧。”他把精灵球放在草地上，球上的按钮闪闪发亮。", "day|ash,bulbasaur,box"],
      ["妙蛙种子看了看小智，又看了看皮卡丘，慢慢走到精灵球前，用小爪子碰了一下按钮。一道白光闪过，妙蛙种子笑着消失了。", "day|ash,pikachu,box,star"],
      ["小智捡起精灵球，紧紧握在手里。“太好了，我们有新伙伴啦！”皮卡丘围着他跳来跳去，两个朋友一起高高兴兴地往前走。", "day|ash,pikachu,tree,rainbow"],
      ["夕阳把森林染成金色。小智抬头看着天空说：“明天又会遇见谁呢？”皮卡丘“皮卡”叫了一声，好像在说：“不管是谁，我们都不怕！”", "day|ash,pikachu,sun,tree"]
    ]
  },
  /* __REWRITE123 */
  {
    "id":"zh-k2-charmander",
    "lang":"zh",
    "level":"k2",
    "title":"岩洞里的小火龙",
    "titleEn":"Charmander in the Cave",
    "tag":"勇气 · 收服新伙伴",
    "always": true,
    "pages":[
      ["小智、皮卡丘和妙蛙种子来到山边的岩洞。洞里黑黑的，小智点亮手电筒，一道小小的光柱照在湿漉漉的石头上。", "night|ash,pikachu,bulbasaur,cave"],
      ["他们往里走了几步，忽然看见一簇暖暖的火光。火光旁边，一只橙色的小宝可梦正低着头，尾巴上的火焰一跳一跳的。", "night|ash,charmander,fire"],
      ["“小火龙！”小智轻声喊。可小火龙一看见他们，尾巴的火苗“呼”地变大，热浪扑面而来。小智连忙后退，眯起眼睛。", "night|ash,charmander,bolt,fire"],
      ["小火龙喷出一团火，挡住了去路。皮卡丘想冲过去，被小智一把拉住。“别急，它只是害怕了。”小智擦了擦额头的汗。", "night|ash,pikachu,charmander,fire"],
      ["小智发现小火龙的尾巴有点抖。“你的尾巴是不是受伤了？”他慢慢走近一步，温柔地说，“我们是来帮你的，不是来抓你的。”", "night|ash,charmander,tail"],
      ["小火龙愣住了，火苗慢慢变小。它轻轻叫了一声，尾巴垂下来。小智这才发现，尾巴上的火焰忽明忽暗，好像快灭了。", "night|ash,charmander,cave"],
      ["妙蛙种子走上前，用藤蔓从岩壁边采来几片湿润的叶子，轻轻盖在小火龙尾巴旁。小火龙舒服地眯起眼睛，火苗又稳了下来。", "night|ash,bulbasaur,charmander,leaf"],
      ["皮卡丘也凑过来，放出一点点暖暖的电光，像个小太阳。小火龙终于抬起头，对着他们轻轻叫了一声，好像在说“谢谢”。", "night|ash,pikachu,charmander,bolt"],
      ["小智坐下来，从小背包里拿出食物和水，放在小火龙面前。小火龙犹豫了一下，低下头大口大口地吃了起来，尾巴的火焰变得亮亮的。", "night|ash,charmander,food"],
      ["吃完东西，小火龙精神多了。它走到小智身边，用脑袋轻轻蹭了蹭他的手。小智心里一暖：“你愿意跟我一起走吗？”", "night|ash,charmander,cave"],
      ["小智拿出精灵球。小火龙看了看球，又看了看小智，笑着点了点头，自己跳了进去。白光一闪，精灵球轻轻合上了。", "night|ash,charmander,box,star"],
      ["走出岩洞，天已经亮了。小智把三只宝可梦的精灵球排在一起，开心地说：“我们又多了一个伙伴！”阳光照在他们脸上，暖洋洋的。", "day|ash,pikachu,bulbasaur,sun"]
    ]
  },
  /* __REWRITE123 */
  {
    "id":"zh-p1-squirtle",
    "lang":"zh",
    "level":"p1",
    "title":"海边的杰尼龟",
    "titleEn":"Squirtle at the Sea",
    "tag":"合作 · 收服新伙伴",
    "always": true,
    "pages":[
      ["小智和伙伴们来到海边。蓝蓝的大海一望无际，浪花轻轻拍着沙滩。皮卡丘在沙滩上奔跑，身后留下一串小脚印。", "day|ash,pikachu,sea"],
      ["忽然，一个大浪打来，把海边的一堆木箱冲散了。一只蓝色的宝可梦从水里钻出来，瞪着圆圆的大眼睛——是杰尼龟！", "day|ash,squirtle,sea,box"],
      ["杰尼龟以为是有人弄乱了它的家，生气地吸了一大口水，“哗”地喷出一道水柱，把小智他们淋成了落汤鸡。", "day|ash,pikachu,squirtle,water"],
      ["皮卡丘不甘示弱，放出电光，可电光一碰到水花就“滋”地散开了。妙蛙种子的藤蔓也被水冲得东倒西歪。大家有点懵了。", "day|ash,pikachu,bulbasaur,squirtle,water"],
      ["小智抹了把脸上的水，忽然明白了。“它是怕我们把箱子冲走，才生气的！”他抬起双手，示意大家停下，“我们先不抢，先帮他。”", "day|ash,squirtle,box"],
      ["小智和妙蛙种子一起把漂远的木箱一个个推回岸边。皮卡丘用小爪子帮忙搬小箱子。杰尼龟歪着头看着，眼睛里没了怒气。", "day|ash,pikachu,bulbasaur,squirtle,box"],
      ["可一个大箱子太重了，怎么也推不动。杰尼龟游过来，用头使劲一顶，箱子“咕噜”一下滚回了原处。大家欢呼起来。", "day|ash,squirtle,box,sea"],
      ["小智笑着说：“原来你力气这么大！”杰尼龟不好意思地低下头，用爪子挠了挠脑袋，尾巴轻轻摆了摆。", "day|ash,squirtle,sea"],
      ["为了庆祝箱子都归位，小智把一颗海滩上捡到的漂亮贝壳送给了杰尼龟。杰尼龟接过来，开心地在沙滩上转了个圈。", "day|ash,squirtle,shell"],
      ["“杰尼龟，你要不要跟我们一起旅行？”小智拿出精灵球，轻声问。海风吹过来，杰尼龟看了看大海，又看了看伙伴们。", "day|ash,squirtle,sea,box"],
      ["杰尼龟笑着点点头，伸出爪子碰了一下精灵球。白光闪过，它高兴地进了球。皮卡丘围着他跳，妙蛙种子也晃了晃藤蔓。", "day|ash,pikachu,bulbasaur,box,star"],
      ["夕阳下，四个伙伴沿着沙滩往回走。小智数着精灵球：“妙蛙种子、小火龙、杰尼龟……还有皮卡丘，我们是最好朋友啦！”", "day|ash,pikachu,squirtle,sun"]
    ]
  },
  /* __REWRITE123 */
  {
    "id":"zh-p1-rocket-final",
    "lang":"zh",
    "level":"p1",
    "title":"火箭队被打飞啦",
    "titleEn":"Team Rocket Blasts Off",
    "tag":"经典场景 · 团结协作",
    "always": true,
    "pages":[
      ["这一天，火箭队的武藏、小次郎和喵喵收到坂木老大的命令：“这次一定要抓住小智的宝可梦！”武藏握紧拳头，信心满满。", "day|jessie,james,meowth,boss"],
      ["他们在山顶设下一张大网，还把红白气球停在旁边。果然翁站在气球下，悄悄把网绳系好。四个坏蛋躲在一边，等着小智上钩。", "day|jessie,james,meowth,wobbuffet,rocket"],
      ["小智和伙伴们爬上山来。他刚走两步，脚下一滑，差点踩到网绳。皮卡丘眼尖，急忙叫了一声，提醒大家小心。", "day|ash,pikachu,bulbasaur,charmander"],
      ["“不好，是陷阱！”小智话音刚落，大网“哗”地从天而降，把皮卡丘、妙蛙种子和小火龙都罩住了。杰尼龟在网外，急得直转圈。", "day|ash,pikachu,bulbasaur,charmander,rocket"],
      ["武藏得意地大笑：“哈哈，这次你们跑不掉了！”小次郎举着气球绳，喵喵蹦蹦跳跳：“喵，我们就要成功啦！”", "day|jessie,james,meowth,rocket"],
      ["小智没有慌。他蹲下来，凑近伙伴们小声说：“别怕，我们一起用力。”妙蛙种子伸出藤蔓，小火龙点起火焰，皮卡丘蓄起电光。", "day|ash,pikachu,bulbasaur,charmander,bolt"],
      ["“一、二、三！”小智大喊。妙蛙种子的藤蔓撑开大网，小火龙的火焰烧断网绳，皮卡丘的电光“啪”地打在网扣上。", "day|ash,pikachu,bulbasaur,charmander,bolt,fire"],
      ["大网破了一个大洞！杰尼龟趁机冲进来，喷出凉凉的水把网彻底冲开。三个伙伴从网里跳了出来，小智一把抱住皮卡丘。", "day|ash,pikachu,squirtle,water"],
      ["“大家一起上！”小智举起手。四道光亮聚在一起，像一道彩虹冲向气球。红白气球被电得晃来晃去，火箭队站都站不稳了。", "day|ash,pikachu,bulbasaur,charmander,rocket,bolt"],
      ["“轰”的一声，武藏、小次郎、喵喵和果然翁连同气球一起飞上了天，越飞越高，最后变成一个小小的黑点。", "day|jessie,james,meowth,wobbuffet,rocket,cloud"],
      ["天上飘来一句大声的话：“好讨厌的感觉！我们还会回来的！”喵喵的声音最后传来：“喵——下次一定！”小智和伙伴们仰头哈哈大笑。", "day|ash,pikachu,rocket,cloud,rainbow"],
      ["小智挥挥手说：“随时欢迎，不过下次要先把网收好哦！”夕阳下，伙伴们围在一起，皮卡丘“皮卡”地叫着，今天的冒险圆满结束。", "day|ash,pikachu,bulbasaur,squirtle,sun"]
    ]
  },
  /* __REWRITE123 */
  {
    "id":"en-k2-bulbasaur",
    "lang":"en",
    "level":"k2",
    "title":"Bulbasaur in the Forest",
    "titleEn":"Bulbasaur in the Forest",
    "tag":"Adventure · A New Friend",
    "always": true,
    "pages":[
      ["Ash and Pikachu walk into the forest. The sun shines through the trees and a little bird sings. Ash says, \"Today we will find a new friend!\" Pikachu jumps up and down with joy.", "day|ash,pikachu,tree,bird"],
      ["They hear a soft sound in the grass. Ash looks closely. A small green Pokémon is lying there, with a little bulb on its back. \"Are you Bulbasaur?\" Ash asks gently.", "garden|ash,pikachu,bulbasaur,leaf"],
      ["Ash throws his Poké Ball. Bulbasaur swishes its tail and suddenly a long vine grabs Ash's hat. \"Hey!\" Ash reaches for his hat and almost falls over.", "day|ash,bulbasaur,tree"],
      ["Bulbasaur wraps another vine around Pikachu. Pikachu sends a tiny spark, but the vine only tightens. Ash thinks hard. \"This is not working!\"", "day|ash,pikachu,bulbasaur,bolt"],
      ["Then Ash has an idea. \"Pikachu, stop pushing! Let us make friends.\" He sits down slowly, holds out his hand, and smiles. \"We will not hurt you.\"", "garden|ash,bulbasaur,flower"],
      ["Bulbasaur tilts its head. The vines loosen little by little. Ash's hat falls to the ground, and Bulbasaur picks it up and puts it back in his hand.", "garden|ash,bulbasaur,hat"],
      ["\"So you just wanted to play!\" Ash says. He breaks a piece of fruit and offers it. Bulbasaur sniffs it and takes small, happy bites.", "day|ash,bulbasaur,apple"],
      ["Pikachu comes closer and rubs its cheek on Bulbasaur. Bulbasaur looks down shyly, and the little bulb on its back wobbles. The three friends laugh together.", "garden|ash,pikachu,bulbasaur,flower"],
      ["\"Bulbasaur, will you come with us?\" Ash asks softly. He places the Poké Ball on the grass. The button on top shines in the sun.", "day|ash,bulbasaur,box"],
      ["Bulbasaur looks at Ash, then at Pikachu. It walks up and taps the button with one small paw. A white flash, and Bulbasaur is inside.", "day|ash,pikachu,box,star"],
      ["Ash picks up the ball and holds it tight. \"We have a new friend!\" Pikachu dances around him, and the two happy friends walk on together.", "day|ash,pikachu,tree,rainbow"],
      ["The sunset turns the forest gold. Ash looks up and says, \"Who will we meet tomorrow?\" Pikachu calls out, as if to say, \"Whoever it is, we are ready!\"", "day|ash,pikachu,sun,tree"]
    ]
  },
  /* __REWRITE123 */
  {
    "id":"en-k2-charmander",
    "lang":"en",
    "level":"k2",
    "title":"Charmander in the Cave",
    "titleEn":"Charmander in the Cave",
    "tag":"Courage · A New Friend",
    "always": true,
    "pages":[
      ["Ash, Pikachu and Bulbasaur come to a cave by the mountain. It is dark inside. Ash turns on his flashlight, and a small beam shines on the wet rocks.", "night|ash,pikachu,bulbasaur,cave"],
      ["A few steps in, they see a warm glow. Beside the glow, a small orange Pokémon hangs its head. The flame on its tail flickers up and down.", "night|ash,charmander,fire"],
      ["\"Charmander!\" Ash whispers. But when Charmander sees them, the flame on its tail flares up. A wave of heat pushes them back. Ash squints and steps away.", "night|ash,charmander,bolt,fire"],
      ["Charmander shoots a puff of fire that blocks the path. Pikachu wants to rush forward, but Ash holds him back. \"Wait. It is only scared,\" Ash says, wiping his brow.", "night|ash,pikachu,charmander,fire"],
      ["Ash notices Charmander's tail is shaking. \"Is your tail hurt?\" He takes one slow step closer and says kindly, \"We came to help, not to catch you.\"", "night|ash,charmander,tail"],
      ["Charmander freezes. The flame grows small. It gives a soft cry and lowers its tail. Ash can see the flame fading in and out, like it might go out.", "night|ash,charmander,cave"],
      ["Bulbasaur steps up. Its vines pick a few wet leaves near the rock and lay them gently by Charmander's tail. Charmander closes its eyes, and the flame steadies.", "night|ash,bulbasaur,charmander,leaf"],
      ["Pikachu comes close and sends a little warm spark, like a tiny sun. Charmander finally looks up and gives a small cry, as if to say \"thank you\".", "night|ash,pikachu,charmander,bolt"],
      ["Ash sits down and takes food and water from his bag. Charmander hesitates, then eats big happy bites. The flame on its tail burns bright again.", "night|ash,charmander,food"],
      ["Now Charmander feels much better. It walks over and rubs its head on Ash's hand. Ash smiles. \"Will you travel with me?\"", "night|ash,charmander,cave"],
      ["Ash holds out a Poké Ball. Charmander looks at the ball, then at Ash, and nods with a smile. It hops in by itself. The ball clicks shut in a flash of white.", "night|ash,charmander,box,star"],
      ["They leave the cave at sunrise. Ash lines up his friends' Poké Balls. \"One more friend!\" he cheers. The morning sun warms their happy faces.", "day|ash,pikachu,bulbasaur,sun"]
    ]
  },
  /* __REWRITE123 */
  {
    "id":"en-p1-squirtle",
    "lang":"en",
    "level":"p1",
    "title":"Squirtle at the Sea",
    "titleEn":"Squirtle at the Sea",
    "tag":"Teamwork · A New Friend",
    "always": true,
    "pages":[
      ["Ash and his friends come to the sea. The blue water stretches far away, and little waves tap the sand. Pikachu runs along the beach, leaving tiny footprints.", "day|ash,pikachu,sea"],
      ["Suddenly a big wave scatters a pile of wooden boxes. A small blue Pokémon pops out of the water, with big round eyes. It is Squirtle!", "day|ash,squirtle,sea,box"],
      ["Squirtle thinks they messed up its home. It takes a big breath of water and sprays a jet that soaks everyone. Ash and his friends are dripping wet.", "day|ash,pikachu,squirtle,water"],
      ["Pikachu sends a spark, but it fizzles out in the water. Bulbasaur's vines get pushed this way and that. Everyone stops and thinks.", "day|ash,pikachu,bulbasaur,squirtle,water"],
      ["Ash wipes his face and understands. \"It is angry because we scattered its boxes!\" He raises both hands. \"Let us stop and help first.\"", "day|ash,squirtle,box"],
      ["Ash and Bulbasaur push the floating boxes back to shore, one by one. Pikachu helps with the small ones. Squirtle watches, and the anger leaves its eyes.", "day|ash,pikachu,bulbasaur,squirtle,box"],
      ["One big box is too heavy. Squirtle swims over and butts it with its head. The box rolls right back to its place. Everyone cheers!", "day|ash,squirtle,box,sea"],
      ["\"You are so strong!\" Ash laughs. Squirtle looks down shyly, scratches its head with a paw, and swishes its tail.", "day|ash,squirtle,sea"],
      ["To celebrate, Ash gives Squirtle a pretty shell he found on the beach. Squirtle takes it and spins around on the sand, very happy.", "day|ash,squirtle,shell"],
      ["\"Squirtle, will you travel with us?\" Ash asks, holding out a Poké Ball. The sea breeze blows. Squirtle looks at the ocean, then at the friends.", "day|ash,squirtle,sea,box"],
      ["Squirtle nods and taps the ball with a paw. A white flash, and it is inside. Pikachu hops around, and Bulbasaur waves its vines.", "day|ash,pikachu,bulbasaur,box,star"],
      ["At sunset the four friends walk back along the beach. Ash counts his Poké Balls. \"Bulbasaur, Charmander, Squirtle… and Pikachu. We are the best friends!\"", "day|ash,pikachu,squirtle,sun"]
    ]
  },
  /* __REWRITE123 */
  {
    "id":"en-p1-rocket-final",
    "lang":"en",
    "level":"p1",
    "title":"Team Rocket Blasts Off",
    "titleEn":"Team Rocket Blasts Off",
    "tag":"Classic scene · Big finish",
    "always": true,
    "pages":[
      ["One day, Jessie, James and Meowth get an order from their boss Giovanni. \"Catch Ash's Pokémon this time!\" Jessie clenches her fist, full of confidence.", "day|jessie,james,meowth,boss"],
      ["On a hilltop they set a big net and park their red-and-white balloon. Wobbuffet ties the net rope. The four villains hide and wait for Ash to walk by.", "day|jessie,james,meowth,wobbuffet,rocket"],
      ["Ash and his friends climb up. Ash takes a step and almost trips on the rope. Pikachu spots it and calls out a warning just in time.", "day|ash,pikachu,bulbasaur,charmander"],
      ["\"It is a trap!\" Ash cries. The net drops from the sky and covers Pikachu, Bulbasaur and Charmander. Squirtle is outside and spins in a panic.", "day|ash,pikachu,bulbasaur,charmander,rocket"],
      ["Jessie laughs out loud. \"Now you cannot escape!\" James holds the balloon rope, and Meowth bounces up and down. \"Meow, we did it this time!\"", "day|jessie,james,meowth,rocket"],
      ["Ash does not panic. He crouches down and whispers to his friends. \"Do not worry. We push together.\" Bulbasaur stretches its vines, Charmander lights its flame, and Pikachu gathers a spark.", "day|ash,pikachu,bulbasaur,charmander,bolt"],
      ["\"One, two, three!\" Ash shouts. Bulbasaur's vines hold the net open, Charmander's flame burns the rope, and Pikachu's bolt strikes the net clip with a crack.", "day|ash,pikachu,bulbasaur,charmander,bolt,fire"],
      ["The net tears open! Squirtle rushes in and sprays cool water that washes the net away. The three friends leap out, and Ash hugs Pikachu tight.", "day|ash,pikachu,squirtle,water"],
      ["\"All together now!\" Ash raises his hand. Four bright lights join like a rainbow and rush at the balloon. It shakes and spins, and the villains cannot stand up.", "day|ash,pikachu,bulbasaur,charmander,rocket,bolt"],
      ["With a loud boom, Jessie, James, Meowth and Wobbuffet fly up with the balloon. Higher and higher they go, until they are a tiny dot in the sky.", "day|jessie,james,meowth,wobbuffet,rocket,cloud"],
      ["From far above comes a loud cry. \"We are blasting off again! We will be back!\" Meowth's voice trails behind. Ash and his friends look up and laugh.", "day|ash,pikachu,rocket,cloud,rainbow"],
      ["Ash waves and calls, \"Come any time, but put the net away first!\" At sunset the friends gather close, Pikachu calling \"Pika!\" Today's adventure has a happy ending.", "day|ash,pikachu,bulbasaur,squirtle,sun"]
    ]
  },

  /* ---------- 宝可梦周更 2026w51：中4 + 英4 ---------- */
  {
    "id": "zh-k2-a-gastly-2026w51-1",
    "lang": "zh",
    "level": "k2",
    "title": "收服鬼斯",
    "titleEn": "A New Friend: Gastly",
    "tag": "冒险 · 收服新伙伴",
    "always": true,
    "pages": [
      [
        "小智带着皮卡丘来到草地。阳光暖暖的，小鸟在枝头唱歌。小智说：“今天一定能交到新朋友！”",
        "day|ash,gastly,bulbasaur,flower"
      ],
      [
        "他们听见草丛里有轻轻的声音。小智拨开叶子一看，一只鬼斯正睁着圆圆的大眼睛。",
        "day|pikachu,gastly,flower"
      ],
      [
        "“鬼斯！”小智轻声喊。可鬼斯一看见他们，就用飘忽的影子挡住了去路。",
        "day|ash,gastly,bulbasaur,flower,cloud"
      ],
      [
        "鬼斯的飘忽的影子真厉害，皮卡丘差点招架不住。小智赶紧让大家退后，仔细观察。",
        "day|pikachu,gastly,flower"
      ],
      [
        "小智发现鬼斯并不是生气，它只是想守住自己的小家。他轻轻说：“别怕，我们不想伤害你。”",
        "day|ash,gastly,bulbasaur,flower"
      ],
      [
        "皮卡丘也凑过来，用脸蹭了蹭鬼斯。鬼斯愣住了，飘忽的影子慢慢收了起来。",
        "day|pikachu,gastly,flower,cloud"
      ],
      [
        "妙蛙种子和小火龙也赶来帮忙，大家一起把散落的东西整理好。鬼斯看着看着，眼睛亮了起来。",
        "day|ash,gastly,bulbasaur,flower"
      ],
      [
        "“原来你们是来帮我的呀。”鬼斯低下头，好像有点不好意思。",
        "day|pikachu,gastly,flower"
      ],
      [
        "小智拿出精灵球，轻声问：“鬼斯，你愿意和我一起旅行吗？”",
        "day|ash,gastly,bulbasaur,flower,cloud"
      ],
      [
        "鬼斯看了看小智，又看了看伙伴们，笑着点了点头。",
        "day|pikachu,gastly,flower"
      ],
      [
        "白光一闪，鬼斯高兴地进了精灵球。小智握紧球，开心地说：“太好了，我们有新伙伴啦！”",
        "night|ash,gastly,bulbasaur,flower"
      ],
      [
        "夕阳把草地染成金色。小智抬头看着天空说：“明天又会遇见谁呢？”这真是快乐的一天。",
        "night|pikachu,gastly,flower,cloud"
      ]
    ],
    "pinyin": [
      [
        "xiǎo",
        "zhì",
        "dài",
        "zhe",
        "pí",
        "kǎ",
        "qiū",
        "lái",
        "dào",
        "cǎo",
        "dì",
        "",
        "yáng",
        "guāng",
        "nuǎn",
        "nuǎn",
        "de",
        "",
        "xiǎo",
        "niǎo",
        "zài",
        "zhī",
        "tóu",
        "chàng",
        "gē",
        "",
        "xiǎo",
        "zhì",
        "shuō",
        "",
        "",
        "jīn",
        "tiān",
        "yī",
        "dìng",
        "néng",
        "",
        "dào",
        "xīn",
        "péng",
        "yǒu",
        "",
        ""
      ],
      [
        "tā",
        "men",
        "tīng",
        "jiàn",
        "cǎo",
        "cóng",
        "lǐ",
        "yǒu",
        "qīng",
        "qīng",
        "de",
        "shēng",
        "yīn",
        "",
        "xiǎo",
        "zhì",
        "bō",
        "kāi",
        "yè",
        "zi",
        "yī",
        "kàn",
        "",
        "yī",
        "zhǐ",
        "",
        "",
        "zhèng",
        "",
        "zhe",
        "yuán",
        "yuán",
        "de",
        "dà",
        "yǎn",
        "jīng",
        ""
      ],
      [
        "",
        "",
        "",
        "",
        "",
        "xiǎo",
        "zhì",
        "qīng",
        "shēng",
        "hǎn",
        "",
        "kě",
        "",
        "",
        "yī",
        "kàn",
        "jiàn",
        "tā",
        "men",
        "",
        "jiù",
        "yòng",
        "piāo",
        "hū",
        "de",
        "yǐng",
        "zi",
        "dǎng",
        "zhù",
        "le",
        "qù",
        "lù",
        ""
      ],
      [
        "",
        "",
        "de",
        "piāo",
        "hū",
        "de",
        "yǐng",
        "zi",
        "zhēn",
        "",
        "hài",
        "",
        "pí",
        "kǎ",
        "qiū",
        "chà",
        "diǎn",
        "zhāo",
        "",
        "bù",
        "zhù",
        "",
        "xiǎo",
        "zhì",
        "",
        "jǐn",
        "ràng",
        "dà",
        "jiā",
        "tuì",
        "hòu",
        "",
        "zǎi",
        "xì",
        "",
        "",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "fā",
        "xiàn",
        "",
        "",
        "",
        "bù",
        "shì",
        "shēng",
        "qì",
        "",
        "tā",
        "zhǐ",
        "shì",
        "xiǎng",
        "",
        "zhù",
        "zì",
        "jǐ",
        "de",
        "xiǎo",
        "jiā",
        "",
        "tā",
        "qīng",
        "qīng",
        "shuō",
        "",
        "",
        "bié",
        "pà",
        "",
        "wǒ",
        "men",
        "bù",
        "xiǎng",
        "shāng",
        "hài",
        "nǐ",
        "",
        ""
      ],
      [
        "pí",
        "kǎ",
        "qiū",
        "yě",
        "còu",
        "guò",
        "lái",
        "",
        "yòng",
        "liǎn",
        "cèng",
        "le",
        "cèng",
        "",
        "",
        "",
        "",
        "",
        "lèng",
        "zhù",
        "le",
        "",
        "piāo",
        "hū",
        "de",
        "yǐng",
        "zi",
        "màn",
        "màn",
        "shōu",
        "le",
        "qǐ",
        "lái",
        ""
      ],
      [
        "miào",
        "wā",
        "zhǒng",
        "zi",
        "hé",
        "xiǎo",
        "huǒ",
        "lóng",
        "yě",
        "",
        "lái",
        "bāng",
        "máng",
        "",
        "dà",
        "jiā",
        "yī",
        "qǐ",
        "bǎ",
        "sàn",
        "luò",
        "de",
        "dōng",
        "xī",
        "",
        "",
        "hǎo",
        "",
        "",
        "",
        "kàn",
        "zhe",
        "kàn",
        "zhe",
        "",
        "yǎn",
        "jīng",
        "liàng",
        "le",
        "qǐ",
        "lái",
        ""
      ],
      [
        "",
        "yuán",
        "lái",
        "nǐ",
        "men",
        "shì",
        "lái",
        "bāng",
        "wǒ",
        "de",
        "ya",
        "",
        "",
        "",
        "",
        "dī",
        "xià",
        "tóu",
        "",
        "hǎo",
        "xiàng",
        "yǒu",
        "diǎn",
        "bù",
        "hǎo",
        "yì",
        "sī",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "ná",
        "chū",
        "jīng",
        "líng",
        "qiú",
        "",
        "qīng",
        "shēng",
        "wèn",
        "",
        "",
        "",
        "",
        "",
        "nǐ",
        "yuàn",
        "yì",
        "hé",
        "wǒ",
        "yī",
        "qǐ",
        "lǚ",
        "xíng",
        "ma",
        "",
        ""
      ],
      [
        "",
        "",
        "kàn",
        "le",
        "kàn",
        "xiǎo",
        "zhì",
        "",
        "yòu",
        "kàn",
        "le",
        "kàn",
        "huǒ",
        "bàn",
        "men",
        "",
        "xiào",
        "zhe",
        "diǎn",
        "le",
        "diǎn",
        "tóu",
        ""
      ],
      [
        "bái",
        "guāng",
        "yī",
        "shǎn",
        "",
        "",
        "",
        "gāo",
        "xīng",
        "dì",
        "jìn",
        "le",
        "jīng",
        "líng",
        "qiú",
        "",
        "xiǎo",
        "zhì",
        "wò",
        "jǐn",
        "qiú",
        "",
        "kāi",
        "xīn",
        "dì",
        "shuō",
        "",
        "",
        "tài",
        "hǎo",
        "le",
        "",
        "wǒ",
        "men",
        "yǒu",
        "xīn",
        "huǒ",
        "bàn",
        "la",
        "",
        ""
      ],
      [
        "xī",
        "yáng",
        "bǎ",
        "cǎo",
        "dì",
        "rǎn",
        "chéng",
        "jīn",
        "sè",
        "",
        "xiǎo",
        "zhì",
        "tái",
        "tóu",
        "kàn",
        "zhe",
        "tiān",
        "kōng",
        "shuō",
        "",
        "",
        "míng",
        "tiān",
        "yòu",
        "huì",
        "yù",
        "jiàn",
        "shuí",
        "ne",
        "",
        "",
        "zhè",
        "zhēn",
        "shì",
        "kuài",
        "lè",
        "de",
        "yī",
        "tiān",
        ""
      ]
    ]
  },
  {
    "id": "zh-k2-a-jigglypuff-2026w51-2",
    "lang": "zh",
    "level": "k2",
    "title": "收服胖丁",
    "titleEn": "A New Friend: Jigglypuff",
    "tag": "冒险 · 收服新伙伴",
    "always": true,
    "pages": [
      [
        "小智带着皮卡丘来到森林。阳光暖暖的，小鸟在枝头唱歌。小智说：“今天一定能交到新朋友！”",
        "day|ash,jigglypuff,bulbasaur,tree"
      ],
      [
        "他们听见草丛里有轻轻的声音。小智拨开叶子一看，一只胖丁正睁着圆圆的大眼睛。",
        "day|pikachu,jigglypuff,tree"
      ],
      [
        "“胖丁！”小智轻声喊。可胖丁一看见他们，就用甜甜的歌声挡住了去路。",
        "day|ash,jigglypuff,bulbasaur,tree,cloud"
      ],
      [
        "胖丁的甜甜的歌声真厉害，皮卡丘差点招架不住。小智赶紧让大家退后，仔细观察。",
        "day|pikachu,jigglypuff,tree"
      ],
      [
        "小智发现胖丁并不是生气，它只是想守住自己的小家。他轻轻说：“别怕，我们不想伤害你。”",
        "day|ash,jigglypuff,bulbasaur,tree"
      ],
      [
        "皮卡丘也凑过来，用脸蹭了蹭胖丁。胖丁愣住了，甜甜的歌声慢慢收了起来。",
        "day|pikachu,jigglypuff,tree,cloud"
      ],
      [
        "妙蛙种子和小火龙也赶来帮忙，大家一起把散落的东西整理好。胖丁看着看着，眼睛亮了起来。",
        "day|ash,jigglypuff,bulbasaur,tree"
      ],
      [
        "“原来你们是来帮我的呀。”胖丁低下头，好像有点不好意思。",
        "day|pikachu,jigglypuff,tree"
      ],
      [
        "小智拿出精灵球，轻声问：“胖丁，你愿意和我一起旅行吗？”",
        "day|ash,jigglypuff,bulbasaur,tree,cloud"
      ],
      [
        "胖丁看了看小智，又看了看伙伴们，笑着点了点头。",
        "day|pikachu,jigglypuff,tree"
      ],
      [
        "白光一闪，胖丁高兴地进了精灵球。小智握紧球，开心地说：“太好了，我们有新伙伴啦！”",
        "night|ash,jigglypuff,bulbasaur,tree"
      ],
      [
        "夕阳把森林染成金色。小智抬头看着天空说：“明天又会遇见谁呢？”这真是快乐的一天。",
        "night|pikachu,jigglypuff,tree,cloud"
      ]
    ],
    "pinyin": [
      [
        "xiǎo",
        "zhì",
        "dài",
        "zhe",
        "pí",
        "kǎ",
        "qiū",
        "lái",
        "dào",
        "sēn",
        "lín",
        "",
        "yáng",
        "guāng",
        "nuǎn",
        "nuǎn",
        "de",
        "",
        "xiǎo",
        "niǎo",
        "zài",
        "zhī",
        "tóu",
        "chàng",
        "gē",
        "",
        "xiǎo",
        "zhì",
        "shuō",
        "",
        "",
        "jīn",
        "tiān",
        "yī",
        "dìng",
        "néng",
        "",
        "dào",
        "xīn",
        "péng",
        "yǒu",
        "",
        ""
      ],
      [
        "tā",
        "men",
        "tīng",
        "jiàn",
        "cǎo",
        "cóng",
        "lǐ",
        "yǒu",
        "qīng",
        "qīng",
        "de",
        "shēng",
        "yīn",
        "",
        "xiǎo",
        "zhì",
        "bō",
        "kāi",
        "yè",
        "zi",
        "yī",
        "kàn",
        "",
        "yī",
        "zhǐ",
        "pàng",
        "",
        "zhèng",
        "",
        "zhe",
        "yuán",
        "yuán",
        "de",
        "dà",
        "yǎn",
        "jīng",
        ""
      ],
      [
        "",
        "pàng",
        "",
        "",
        "",
        "xiǎo",
        "zhì",
        "qīng",
        "shēng",
        "hǎn",
        "",
        "kě",
        "pàng",
        "",
        "yī",
        "kàn",
        "jiàn",
        "tā",
        "men",
        "",
        "jiù",
        "yòng",
        "tián",
        "tián",
        "de",
        "gē",
        "shēng",
        "dǎng",
        "zhù",
        "le",
        "qù",
        "lù",
        ""
      ],
      [
        "pàng",
        "",
        "de",
        "tián",
        "tián",
        "de",
        "gē",
        "shēng",
        "zhēn",
        "",
        "hài",
        "",
        "pí",
        "kǎ",
        "qiū",
        "chà",
        "diǎn",
        "zhāo",
        "",
        "bù",
        "zhù",
        "",
        "xiǎo",
        "zhì",
        "",
        "jǐn",
        "ràng",
        "dà",
        "jiā",
        "tuì",
        "hòu",
        "",
        "zǎi",
        "xì",
        "",
        "",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "fā",
        "xiàn",
        "pàng",
        "",
        "",
        "bù",
        "shì",
        "shēng",
        "qì",
        "",
        "tā",
        "zhǐ",
        "shì",
        "xiǎng",
        "",
        "zhù",
        "zì",
        "jǐ",
        "de",
        "xiǎo",
        "jiā",
        "",
        "tā",
        "qīng",
        "qīng",
        "shuō",
        "",
        "",
        "bié",
        "pà",
        "",
        "wǒ",
        "men",
        "bù",
        "xiǎng",
        "shāng",
        "hài",
        "nǐ",
        "",
        ""
      ],
      [
        "pí",
        "kǎ",
        "qiū",
        "yě",
        "còu",
        "guò",
        "lái",
        "",
        "yòng",
        "liǎn",
        "cèng",
        "le",
        "cèng",
        "pàng",
        "",
        "",
        "pàng",
        "",
        "lèng",
        "zhù",
        "le",
        "",
        "tián",
        "tián",
        "de",
        "gē",
        "shēng",
        "màn",
        "màn",
        "shōu",
        "le",
        "qǐ",
        "lái",
        ""
      ],
      [
        "miào",
        "wā",
        "zhǒng",
        "zi",
        "hé",
        "xiǎo",
        "huǒ",
        "lóng",
        "yě",
        "",
        "lái",
        "bāng",
        "máng",
        "",
        "dà",
        "jiā",
        "yī",
        "qǐ",
        "bǎ",
        "sàn",
        "luò",
        "de",
        "dōng",
        "xī",
        "",
        "",
        "hǎo",
        "",
        "pàng",
        "",
        "kàn",
        "zhe",
        "kàn",
        "zhe",
        "",
        "yǎn",
        "jīng",
        "liàng",
        "le",
        "qǐ",
        "lái",
        ""
      ],
      [
        "",
        "yuán",
        "lái",
        "nǐ",
        "men",
        "shì",
        "lái",
        "bāng",
        "wǒ",
        "de",
        "ya",
        "",
        "",
        "pàng",
        "",
        "dī",
        "xià",
        "tóu",
        "",
        "hǎo",
        "xiàng",
        "yǒu",
        "diǎn",
        "bù",
        "hǎo",
        "yì",
        "sī",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "ná",
        "chū",
        "jīng",
        "líng",
        "qiú",
        "",
        "qīng",
        "shēng",
        "wèn",
        "",
        "",
        "pàng",
        "",
        "",
        "nǐ",
        "yuàn",
        "yì",
        "hé",
        "wǒ",
        "yī",
        "qǐ",
        "lǚ",
        "xíng",
        "ma",
        "",
        ""
      ],
      [
        "pàng",
        "",
        "kàn",
        "le",
        "kàn",
        "xiǎo",
        "zhì",
        "",
        "yòu",
        "kàn",
        "le",
        "kàn",
        "huǒ",
        "bàn",
        "men",
        "",
        "xiào",
        "zhe",
        "diǎn",
        "le",
        "diǎn",
        "tóu",
        ""
      ],
      [
        "bái",
        "guāng",
        "yī",
        "shǎn",
        "",
        "pàng",
        "",
        "gāo",
        "xīng",
        "dì",
        "jìn",
        "le",
        "jīng",
        "líng",
        "qiú",
        "",
        "xiǎo",
        "zhì",
        "wò",
        "jǐn",
        "qiú",
        "",
        "kāi",
        "xīn",
        "dì",
        "shuō",
        "",
        "",
        "tài",
        "hǎo",
        "le",
        "",
        "wǒ",
        "men",
        "yǒu",
        "xīn",
        "huǒ",
        "bàn",
        "la",
        "",
        ""
      ],
      [
        "xī",
        "yáng",
        "bǎ",
        "sēn",
        "lín",
        "rǎn",
        "chéng",
        "jīn",
        "sè",
        "",
        "xiǎo",
        "zhì",
        "tái",
        "tóu",
        "kàn",
        "zhe",
        "tiān",
        "kōng",
        "shuō",
        "",
        "",
        "míng",
        "tiān",
        "yòu",
        "huì",
        "yù",
        "jiàn",
        "shuí",
        "ne",
        "",
        "",
        "zhè",
        "zhēn",
        "shì",
        "kuài",
        "lè",
        "de",
        "yī",
        "tiān",
        ""
      ]
    ]
  },
  {
    "id": "zh-p1-b-bulbasaur-2026w51-3",
    "lang": "zh",
    "level": "p1",
    "title": "火箭队又来了",
    "titleEn": "Team Rocket Strikes Again",
    "tag": "经典场景 · 团结协作",
    "always": true,
    "pages": [
      [
        "这一天，火箭队的武藏、小次郎和喵喵收到坂木老大的命令：“这次一定要抓住小智的妙蛙种子！”",
        "day|jessie,james,meowth,boss"
      ],
      [
        "他们在河边设下一张大网，还把红白气球停在旁边。果然翁站在气球上，望着远方。",
        "day|jessie,james,meowth,boss"
      ],
      [
        "小智和伙伴们来到河边。他刚走两步，脚下一滑，差点踩到网绳。皮卡丘急忙叫了一声。",
        "day|ash,pikachu,bulbasaur,bulbasaur"
      ],
      [
        "“不好，是陷阱！”小智话音刚落，大网“哗”地从天而降，把妙蛙种子罩在了里面。",
        "day|ash,pikachu,bulbasaur,bulbasaur"
      ],
      [
        "武藏得意地大笑：“哈哈，这次你们跑不掉了！”小次郎举着气球绳，喵喵蹦蹦跳跳。",
        "day|ash,pikachu,bulbasaur,bulbasaur"
      ],
      [
        "小智没有慌。他蹲下来，凑近伙伴们小声说：“别怕，我们一起用力，一定能救出妙蛙种子。”",
        "day|ash,pikachu,bulbasaur,bulbasaur"
      ],
      [
        "“一、二、三！”小智大喊。妙蛙种子的藤蔓撑开大网，小火龙的火烧断了绳结。",
        "day|ash,pikachu,bulbasaur,bulbasaur"
      ],
      [
        "大网破了一个大洞！杰尼龟喷出凉凉的水，把网彻底冲开。妙蛙种子一下子跳了出来。",
        "day|ash,pikachu,bulbasaur,bulbasaur"
      ],
      [
        "“大家一起上！”小智举起手。四道光亮聚在一起，像一道彩虹冲向红白气球。",
        "day|ash,pikachu,bulbasaur,bulbasaur"
      ],
      [
        "“轰”的一声，武藏、小次郎、喵喵和果然翁连同气球一起飞上了天，越来越小。",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "天上飘来一句大声的话：“好讨厌的感觉！我们还会回来的！”喵喵的声音最后传来：“喵——下次一定！”",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "小智挥挥手说：“随时欢迎，不过下次要先把网收好哦！”夕阳下，伙伴们围着妙蛙种子，开心地笑了。",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ]
    ],
    "pinyin": [
      [
        "zhè",
        "yī",
        "tiān",
        "",
        "huǒ",
        "jiàn",
        "duì",
        "de",
        "wǔ",
        "cáng",
        "",
        "xiǎo",
        "cì",
        "láng",
        "hé",
        "miāo",
        "miāo",
        "shōu",
        "dào",
        "bǎn",
        "mù",
        "lǎo",
        "dà",
        "de",
        "mìng",
        "lìng",
        "",
        "",
        "zhè",
        "cì",
        "yī",
        "dìng",
        "yào",
        "zhuā",
        "zhù",
        "xiǎo",
        "zhì",
        "de",
        "miào",
        "wā",
        "zhǒng",
        "zi",
        "",
        ""
      ],
      [
        "tā",
        "men",
        "zài",
        "hé",
        "biān",
        "shè",
        "xià",
        "yī",
        "zhāng",
        "dà",
        "wǎng",
        "",
        "hái",
        "bǎ",
        "hóng",
        "bái",
        "qì",
        "qiú",
        "tíng",
        "zài",
        "páng",
        "biān",
        "",
        "guǒ",
        "rán",
        "wēng",
        "zhàn",
        "zài",
        "qì",
        "qiú",
        "shàng",
        "",
        "wàng",
        "zhe",
        "yuǎn",
        "fāng",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "hé",
        "huǒ",
        "bàn",
        "men",
        "lái",
        "dào",
        "hé",
        "biān",
        "",
        "tā",
        "gāng",
        "zǒu",
        "liǎng",
        "bù",
        "",
        "jiǎo",
        "xià",
        "yī",
        "huá",
        "",
        "chà",
        "diǎn",
        "cǎi",
        "dào",
        "wǎng",
        "shéng",
        "",
        "pí",
        "kǎ",
        "qiū",
        "jí",
        "máng",
        "jiào",
        "le",
        "yī",
        "shēng",
        ""
      ],
      [
        "",
        "bù",
        "hǎo",
        "",
        "shì",
        "xiàn",
        "jǐng",
        "",
        "",
        "xiǎo",
        "zhì",
        "huà",
        "yīn",
        "gāng",
        "luò",
        "",
        "dà",
        "wǎng",
        "",
        "huā",
        "",
        "dì",
        "cóng",
        "tiān",
        "ér",
        "jiàng",
        "",
        "bǎ",
        "miào",
        "wā",
        "zhǒng",
        "zi",
        "zhào",
        "zài",
        "le",
        "lǐ",
        "miàn",
        ""
      ],
      [
        "wǔ",
        "cáng",
        "dé",
        "yì",
        "dì",
        "dà",
        "xiào",
        "",
        "",
        "hā",
        "hā",
        "",
        "zhè",
        "cì",
        "nǐ",
        "men",
        "pǎo",
        "bù",
        "diào",
        "le",
        "",
        "",
        "xiǎo",
        "cì",
        "láng",
        "jǔ",
        "zhe",
        "qì",
        "qiú",
        "shéng",
        "",
        "miāo",
        "miāo",
        "bèng",
        "bèng",
        "tiào",
        "tiào",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "méi",
        "yǒu",
        "huāng",
        "",
        "tā",
        "dūn",
        "xià",
        "lái",
        "",
        "còu",
        "jìn",
        "huǒ",
        "bàn",
        "men",
        "xiǎo",
        "shēng",
        "shuō",
        "",
        "",
        "bié",
        "pà",
        "",
        "wǒ",
        "men",
        "yī",
        "qǐ",
        "yòng",
        "lì",
        "",
        "yī",
        "dìng",
        "néng",
        "",
        "chū",
        "miào",
        "wā",
        "zhǒng",
        "zi",
        "",
        ""
      ],
      [
        "",
        "yī",
        "",
        "èr",
        "",
        "sān",
        "",
        "",
        "xiǎo",
        "zhì",
        "dà",
        "hǎn",
        "",
        "miào",
        "wā",
        "zhǒng",
        "zi",
        "de",
        "téng",
        "màn",
        "chēng",
        "kāi",
        "dà",
        "wǎng",
        "",
        "xiǎo",
        "huǒ",
        "lóng",
        "de",
        "huǒ",
        "shāo",
        "duàn",
        "le",
        "shéng",
        "jié",
        ""
      ],
      [
        "dà",
        "wǎng",
        "pò",
        "le",
        "yī",
        "gè",
        "dà",
        "dòng",
        "",
        "jié",
        "ní",
        "guī",
        "pēn",
        "chū",
        "liáng",
        "liáng",
        "de",
        "shuǐ",
        "",
        "bǎ",
        "wǎng",
        "chè",
        "dǐ",
        "chōng",
        "kāi",
        "",
        "miào",
        "wā",
        "zhǒng",
        "zi",
        "yī",
        "xià",
        "zi",
        "tiào",
        "le",
        "chū",
        "lái",
        ""
      ],
      [
        "",
        "dà",
        "jiā",
        "yī",
        "qǐ",
        "shàng",
        "",
        "",
        "xiǎo",
        "zhì",
        "jǔ",
        "qǐ",
        "shǒu",
        "",
        "sì",
        "dào",
        "guāng",
        "liàng",
        "jù",
        "zài",
        "yī",
        "qǐ",
        "",
        "xiàng",
        "yī",
        "dào",
        "cǎi",
        "hóng",
        "chōng",
        "xiàng",
        "hóng",
        "bái",
        "qì",
        "qiú",
        ""
      ],
      [
        "",
        "hōng",
        "",
        "de",
        "yī",
        "shēng",
        "",
        "wǔ",
        "cáng",
        "",
        "xiǎo",
        "cì",
        "láng",
        "",
        "miāo",
        "miāo",
        "hé",
        "guǒ",
        "rán",
        "wēng",
        "lián",
        "tóng",
        "qì",
        "qiú",
        "yī",
        "qǐ",
        "fēi",
        "shàng",
        "le",
        "tiān",
        "",
        "yuè",
        "lái",
        "yuè",
        "xiǎo",
        ""
      ],
      [
        "tiān",
        "shàng",
        "piāo",
        "lái",
        "yī",
        "jù",
        "dà",
        "shēng",
        "de",
        "huà",
        "",
        "",
        "hǎo",
        "tǎo",
        "yàn",
        "de",
        "gǎn",
        "jué",
        "",
        "wǒ",
        "men",
        "hái",
        "huì",
        "huí",
        "lái",
        "de",
        "",
        "",
        "miāo",
        "miāo",
        "de",
        "shēng",
        "yīn",
        "zuì",
        "hòu",
        "chuán",
        "lái",
        "",
        "",
        "miāo",
        "",
        "",
        "xià",
        "cì",
        "yī",
        "dìng",
        "",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "huī",
        "huī",
        "shǒu",
        "shuō",
        "",
        "",
        "suí",
        "shí",
        "huān",
        "yíng",
        "",
        "bù",
        "guò",
        "xià",
        "cì",
        "yào",
        "xiān",
        "bǎ",
        "wǎng",
        "shōu",
        "hǎo",
        "ó",
        "",
        "",
        "xī",
        "yáng",
        "xià",
        "",
        "huǒ",
        "bàn",
        "men",
        "wéi",
        "zhe",
        "miào",
        "wā",
        "zhǒng",
        "zi",
        "",
        "kāi",
        "xīn",
        "dì",
        "xiào",
        "le",
        ""
      ]
    ]
  },
  {
    "id": "en-k2-a-bulbasaur-2026w51-5",
    "lang": "en",
    "level": "k2",
    "title": "A New Friend: Bulbasaur",
    "titleEn": "收服妙蛙种子",
    "tag": "Adventure · A New Friend",
    "always": true,
    "pages": [
      [
        "Ash and Pikachu come to the meadow. The sun is warm and the birds are singing. \"We will find a new friend today!\" says Ash.",
        "day|ash,bulbasaur,bulbasaur,flower"
      ],
      [
        "They hear a soft sound in the grass. Ash looks closer. A Bulbasaur is looking back with big round eyes.",
        "day|pikachu,bulbasaur,flower"
      ],
      [
        "\"Bulbasaur!\" Ash calls softly. But the Bulbasaur uses long vines to block the way.",
        "day|ash,bulbasaur,bulbasaur,flower,cloud"
      ],
      [
        "The Bulbasaur is very strong. Pikachu can hardly keep up. Ash steps back and watches carefully.",
        "day|pikachu,bulbasaur,flower"
      ],
      [
        "Ash sees the Bulbasaur is not angry. It only wants to guard its little home. \"Do not worry,\" he says. \"We will not hurt you.\"",
        "day|ash,bulbasaur,bulbasaur,flower"
      ],
      [
        "Pikachu comes closer and rubs the Bulbasaur. The Bulbasaur stops. Long vines slowly goes away.",
        "day|pikachu,bulbasaur,flower,cloud"
      ],
      [
        "Bulbasaur and Charmander come to help. Together they tidy up everything. The Bulbasaur watches with bright eyes.",
        "day|ash,bulbasaur,bulbasaur,flower"
      ],
      [
        "\"So you came to help me,\" says the Bulbasaur. It looks down, a little shy.",
        "day|pikachu,bulbasaur,flower"
      ],
      [
        "Ash takes out a Poké Ball. \"Bulbasaur, will you travel with me?\" he asks gently.",
        "day|ash,bulbasaur,bulbasaur,flower,cloud"
      ],
      [
        "The Bulbasaur looks at Ash and his friends. It nods with a smile.",
        "day|pikachu,bulbasaur,flower"
      ],
      [
        "A flash of light, and the Bulbasaur jumps into the Ball. \"Hooray! We have a new friend!\" Ash cheers.",
        "night|ash,bulbasaur,bulbasaur,flower"
      ],
      [
        "The sunset paints the meadow gold. \"Who will we meet tomorrow?\" Ash asks. It is a very happy day.",
        "night|pikachu,bulbasaur,flower,cloud"
      ]
    ]
  },
  {
    "id": "en-k2-a-eevee-2026w51-6",
    "lang": "en",
    "level": "k2",
    "title": "A New Friend: Eevee",
    "titleEn": "收服伊布",
    "tag": "Adventure · A New Friend",
    "always": true,
    "pages": [
      [
        "Ash and Pikachu walk into a quiet forest. \"Someone is hiding here,\" says Ash.",
        "day|ash,eevee,bulbasaur,tree"
      ],
      [
        "Something small and brown peeks out from behind a tree. It is an Eevee!",
        "day|pikachu,eevee,tree"
      ],
      [
        "Eevee's fur stands up. It is scared of the two strangers.",
        "day|ash,eevee,bulbasaur,tree,cloud"
      ],
      [
        "Pikachu steps forward slowly and says hello in a soft voice.",
        "day|pikachu,eevee,tree"
      ],
      [
        "Eevee takes one step, then another. Its tail is shaking.",
        "day|ash,eevee,bulbasaur,tree"
      ],
      [
        "A loud crack! A branch falls across the path.",
        "day|pikachu,eevee,tree,cloud"
      ],
      [
        "Eevee is trapped between the branch and the tree. It cries out.",
        "day|ash,eevee,bulbasaur,tree"
      ],
      [
        "Ash lifts the branch with both hands. Bulbasaur holds it with two vines.",
        "day|pikachu,eevee,tree"
      ],
      [
        "The path is clear. Eevee looks at Ash, then at Pikachu.",
        "day|ash,eevee,bulbasaur,tree,cloud"
      ],
      [
        "Eevee rubs its cheek on Pikachu's arm. They are friends now.",
        "day|pikachu,eevee,tree"
      ],
      [
        "Ash holds out a ball. \"Will you come with us?\" Eevee nods.",
        "night|ash,eevee,bulbasaur,tree"
      ],
      [
        "The sun goes down. Ash looks at the ball and smiles. \"A new friend!\"",
        "night|pikachu,eevee,tree,cloud"
      ]
    ]
  },
  {
    "id": "en-p1-b-squirtle-2026w51-7",
    "lang": "en",
    "level": "p1",
    "title": "Team Rocket Strikes Again",
    "titleEn": "火箭队又来了",
    "tag": "Classic scene · Teamwork",
    "always": true,
    "pages": [
      [
        "One day, Jessie, James and Meowth get an order from their boss Giovanni: \"Catch Ash's Squirtle this time!\"",
        "day|jessie,james,meowth,boss"
      ],
      [
        "They set a big net in the hilltop and park their red-and-white balloon nearby. Wobbuffet stands on the balloon, looking far away.",
        "day|jessie,james,meowth,boss"
      ],
      [
        "Ash and his friends come to the hilltop. He slips and almost steps on the net rope. Pikachu calls out a warning.",
        "day|ash,pikachu,bulbasaur,squirtle"
      ],
      [
        "\"It is a trap!\" Ash cries. The net falls with a whoosh and catches the Squirtle.",
        "day|ash,pikachu,bulbasaur,squirtle"
      ],
      [
        "Jessie laughs, \"Now you cannot escape!\" James holds the balloon rope, and Meowth bounces up and down.",
        "day|ash,pikachu,bulbasaur,squirtle"
      ],
      [
        "Ash does not panic. He leans close and whispers, \"Do not worry. We will work together and save Squirtle.\"",
        "day|ash,pikachu,bulbasaur,squirtle"
      ],
      [
        "\"One, two, three!\" Ash shouts. Bulbasaur's vines hold the net open, and Charmander's flame burns the rope.",
        "day|ash,pikachu,bulbasaur,squirtle"
      ],
      [
        "The net tears open! Squirtle sprays cool water and washes it away. The Squirtle jumps out in one bound.",
        "day|ash,pikachu,bulbasaur,squirtle"
      ],
      [
        "\"All together now!\" Ash raises his hand. Four beams of light join like a rainbow and rush at the balloon.",
        "day|ash,pikachu,bulbasaur,squirtle"
      ],
      [
        "With a boom, Jessie, James, Meowth and Wobbuffet fly into the sky with their balloon, getting smaller and smaller.",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "A loud voice floats down: \"We are blasting off again!\" And Meowth's voice trails behind: \"Meow -- next time for sure!\"",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "\"You are welcome anytime. But put away your net next time,\" Ash waves. Under the sunset, the friends gather around Squirtle and smile.",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ]
    ]
  },  /* __ASH_S1 小智和皮卡丘的冒险之旅 · 第一季 8 集 */
  {
    "id": "zh-k2-ash-quarrel",
    "lang": "zh",
    "level": "k2",
    "title": "皮卡丘和喷火龙的大吵架",
    "titleEn": "Pikachu and Charizard's Big Fight",
    "tag": "小智冒险 · 友谊",
    "always": true,
    "pages": [
        ["一天，小智带着皮卡丘、喷火龙、杰尼龟和妙蛙种子来到了一片美丽的草原。","day|ash,pikachu,charizard,squirtle"],
        ["小智宣布：「今天我们要举行宝可梦跑步比赛！第一名可以获得一大袋宝可梦能量方块！」","day|ash,pikachu,bulbasaur"],
        ["皮卡丘兴奋地跳了起来。「皮卡皮卡！」喷火龙却不屑地说：「吼！」它觉得自己会飞，根本不需要参加跑步比赛。","day|pikachu,charizard"],
        ["比赛开始了！皮卡丘跑得飞快，杰尼龟在后面慢慢爬，妙蛙种子则利用藤鞭荡过障碍物。","day|pikachu,squirtle,bulbasaur"],
        ["喷火龙偷偷飞到了终点。小智发现后，严肃地说：「喷火龙！比赛规定是跑步，不是飞行！」","day|ash,charizard"],
        ["喷火龙生气了，认为小智偏心。皮卡丘也不服气，觉得喷火龙总是欺负其他伙伴。两个宝可梦开始吵架。","day|pikachu,charizard"],
        ["喷火龙故意喷出一团火焰，把皮卡丘吓了一跳。皮卡丘马上使出十万伏特，把喷火龙电得浑身发麻。","day|pikachu,charizard,bolt"],
        ["就在这时，草原旁边突然出现了一辆奇怪的机器。原来是火箭队！武藏大喊：「趁着你们吵架，我们终于可以抓走皮卡丘了！」","day|jessie,james,meowth"],
        ["小次郎启动捕捉机器，喵喵拿出一个巨大的磁铁。皮卡丘被吸了起来！","day|pikachu,meowth,jessie"],
        ["喷火龙看到皮卡丘有危险，马上冲了过去。它用翅膀挡住磁铁，然后喷出火焰。可是火箭队又放出了第二个捕捉网。","day|charizard,pikachu,bolt"],
        ["小智大喊：「喷火龙！皮卡丘！你们必须合作！」皮卡丘跳到喷火龙的背上，使出十万伏特；喷火龙紧接着使出喷射火焰。轰！机器冒出浓烟。","day|ash,pikachu,charizard,bolt"],
        ["火箭队被打飞到天上：「好讨厌的感觉，我们还会回来的！」喷火龙和皮卡丘终于和好了。小智笑着说：「真正的伙伴不是永远不吵架，而是朋友遇到危险时愿意挺身而出！」","night|jessie,james,meowth,wobbuffet,ash,pikachu,charizard"]
    ]
  },
  {
    "id": "zh-k2-ash-charizard-obey",
    "lang": "zh",
    "level": "k2",
    "title": "喷火龙不听话了",
    "titleEn": "Charizard Does Not Listen",
    "tag": "小智冒险 · 帮助",
    "always": true,
    "pages": [
        ["一天，小智带着伙伴们来到了一座火山附近。喷火龙非常兴奋，觉得自己是队伍里最强大的宝可梦，决定独自去火山顶上探险。","day|ash,charizard"],
        ["小智喊道：「喷火龙，等等我们！」可是喷火龙头也不回地飞走了。皮卡丘摇摇头：「皮卡皮卡……」","day|ash,pikachu,charizard"],
        ["与此同时，喷火龙发现了一只受伤的小火龙。小火龙的脚被石头压住了，怎么也挣脱不开。","day|charmander"],
        ["喷火龙尝试用爪子搬开石头，但石头太重了。它开始着急。","day|charizard,charmander"],
        ["突然，喷火龙听到了一个熟悉的声音。「皮卡！皮卡！」皮卡丘、小智和其他伙伴终于赶到了。","day|ash,pikachu,charizard"],
        ["小智说：「我们一起来帮助它！」杰尼龟用水枪冲洗石头周围的泥土。","day|ash,squirtle,charmander"],
        ["妙蛙种子伸出藤鞭，把石头慢慢拉开。喷火龙则小心翼翼地抱起小火龙。大家终于救出了它！","day|bulbasaur,charizard,charmander"],
        ["就在这时，天空中出现了火箭队的热气球。武藏拿着扩音器大喊：「我们发现了稀有的小火龙！这次一定要带回去交给坂木老大！」","day|jessie,james,meowth,boss"],
        ["火箭队放下一个巨大的捕捉笼。小智大喊：「喷火龙，保护小火龙！」喷火龙立刻挡在小火龙前面。","day|ash,charizard,charmander"],
        ["皮卡丘跳上树枝，发动十万伏特；杰尼龟用水枪打湿了火箭队的机器；喷火龙再使出喷射火焰。","day|pikachu,squirtle,charizard,bolt"],
        ["机器瞬间失灵，火箭队的热气球开始旋转。「不好了！又要出事了！」砰！四个人一起飞上天空。","night|jessie,james,meowth,wobbuffet"],
        ["「好讨厌的感觉，我们还会回来的！」喷火龙终于明白，真正的强大不是一个人什么都能做到，而是知道什么时候需要伙伴。","night|charizard,charmander,ash"]
    ]
  },
  {
    "id": "zh-p1-ash-super-trap",
    "lang": "zh",
    "level": "p1",
    "title": "火箭队的超级捕捉计划",
    "titleEn": "Team Rocket's Super Trap",
    "tag": "小智冒险 · 齐心",
    "always": true,
    "pages": [
        ["这一天，小智一行人来到了一座科技城市。皮卡丘正在街上开心地吃着宝可梦专用的水果。","day|ash,pikachu"],
        ["突然，一辆黑色卡车停在了路边。车上跳下来三个熟悉的身影——武藏、小次郎和喵喵！","day|jessie,james,meowth"],
        ["喵喵拿出一张坂木老大交给他们的任务书，上面写着：「抓住皮卡丘和小智最强大的宝可梦！」","day|meowth,boss,jessie"],
        ["武藏得意地笑了：「这次我们准备了超级捕捉机器！」他们按下按钮，城市上空出现了一个巨大的机械章鱼。","day|jessie,james"],
        ["章鱼伸出八条机械手臂。嗖！嗖！嗖！皮卡丘、喷火龙和杰尼龟全部被抓住了。","day|pikachu,charizard,squirtle"],
        ["小智急得大喊：「放开我的伙伴！」可是火箭队已经启动了机器，把宝可梦们关进了一个透明的能量球。","day|ash,pikachu,charizard"],
        ["小智没有放弃，他偷偷让妙蛙种子躲进机器下面。妙蛙种子用藤鞭缠住了机械章鱼的电线，机器突然停止工作！","day|ash,bulbasaur"],
        ["皮卡丘趁机发动十万伏特；喷火龙用喷射火焰烧断了捕捉网；杰尼龟则用水枪把火箭队冲得东倒西歪。","day|pikachu,charizard,squirtle,bolt"],
        ["喵喵抱住武藏：「救命喵！机器要爆炸了！」","day|meowth,jessie,james"],
        ["果然翁突然出现：「索南斯！」它使出了镜面反射，所有攻击反弹到了火箭队的机器上。","day|wobbuffet,bolt"],
        ["轰隆！机器爆炸了，火箭队被炸上了天空。武藏、小次郎和喵喵大喊：「好讨厌的感觉，我们还会回来的！」","night|jessie,james,meowth,wobbuffet"],
        ["小智摸摸大家的脑袋：「只要大家齐心协力，就没有解决不了的困难！」","night|ash,pikachu,charizard,squirtle,bulbasaur"]
    ]
  },
  {
    "id": "zh-p1-ash-pikachu-lost",
    "lang": "zh",
    "level": "p1",
    "title": "皮卡丘失踪了",
    "titleEn": "Pikachu Is Missing",
    "tag": "小智冒险 · 寻找",
    "always": true,
    "pages": [
        ["一天早上，小智醒来后发现一件奇怪的事情——皮卡丘不见了！","day|ash"],
        ["「皮卡丘？皮卡丘！」小智找遍了帐篷、树林和河边，都没有找到它。小智非常担心。","day|ash"],
        ["喷火龙说：「吼！」它决定飞到天空中寻找皮卡丘。","day|charizard"],
        ["杰尼龟跑到河边寻找，妙蛙种子则利用藤鞭检查树上的鸟巢。","day|squirtle,bulbasaur"],
        ["终于，喷火龙发现了一条奇怪的黄色尾巴。它降落下来。","day|charizard,pikachu"],
        ["原来皮卡丘被困在一个山洞里，它正在帮助一群受伤的小波波。","day|pikachu,pidgey"],
        ["皮卡丘为了保护小波波，不小心被落下的石头挡住了出口。小智赶紧跑过去：「皮卡丘！我们来救你了！」","day|ash,pikachu,pidgey"],
        ["可是就在大家准备搬开石头时，火箭队出现了。武藏笑着说：「原来皮卡丘在这里！真是踏破铁鞋无觅处！」","day|jessie,james,meowth"],
        ["小次郎拿出一个大网枪，喵喵启动了捕捉装置。小智大喊：「大家保护皮卡丘！」","day|pikachu,meowth"],
        ["杰尼龟使出水枪冲坏捕捉装置；妙蛙种子用藤鞭把武藏和小次郎绑在一起；喷火龙一口气喷出巨大的火焰；皮卡丘也使出了十万伏特！","day|squirtle,bulbasaur,charizard,pikachu,bolt"],
        ["火箭队的机器瞬间爆炸。武藏、小次郎、喵喵和果然翁飞上了天空：「好讨厌的感觉，我们还会回来的！」","night|jessie,james,meowth,wobbuffet"],
        ["小智抱起皮卡丘：「以后不要一个人冒险了，好吗？」皮卡丘点点头。他知道，真正的朋友即使暂时分开，也一定会努力找到彼此。","night|ash,pikachu"]
    ]
  },
  {
    "id": "zh-p2-ash-shiny-eevee",
    "lang": "zh",
    "level": "p2",
    "title": "神秘的闪光宝可梦",
    "titleEn": "The Shiny Pokemon",
    "tag": "小智冒险 · 相遇",
    "always": true,
    "pages": [
        ["一天晚上，小智和伙伴们在森林里露营。突然，天空中闪过一道彩色的光芒。","night|ash,pikachu"],
        ["皮卡丘兴奋地指着天空：「皮卡皮卡！」小智拿出宝可梦图鉴，可是图鉴竟然没有任何资料！","night|pikachu,ash"],
        ["第二天，小智发现森林里出现了一只闪闪发光的伊布。它的毛发在阳光下会变成七种不同的颜色。","day|eevee,rainbow"],
        ["小智惊讶地说：「这是一只闪光伊布！」可小智刚准备上前打招呼，伊布就跑进了树林。","day|ash,eevee"],
        ["原来伊布非常害羞。小智决定不追赶它，而是每天在森林里放一些树果。","day|eevee,apple"],
        ["几天后，伊布终于主动走到了小智面前。可是火箭队也发现了这只特别的宝可梦。","day|ash,eevee,jessie"],
        ["他们偷偷搭建了一个巨大的捕捉陷阱。伊布刚走到树果旁边，就掉进了陷阱。","day|eevee,james,meowth"],
        ["小智立刻喊道：「伊布！别害怕！」皮卡丘跳到陷阱旁边，使出十万伏特。","day|ash,pikachu,eevee,bolt"],
        ["喷火龙从天空中俯冲下来，喷射火焰烧断了捕捉网。伊布终于逃了出来。","day|charizard,eevee"],
        ["火箭队气得直跺脚。武藏大喊：「为什么每次都是你们！」机器突然发生爆炸，火箭队被炸飞了。","night|jessie,james,meowth,wobbuffet"],
        ["「好讨厌的感觉，我们还会回来的！」伊布开心地跳到了小智怀里。","night|ash,eevee"],
        ["小智决定让伊布自由地生活在森林里。虽然没有收服它，但他获得了一位特别的朋友。","day|ash,eevee,flower"]
    ]
  },
  {
    "id": "zh-p2-ash-charizard-training",
    "lang": "zh",
    "level": "p2",
    "title": "喷火龙的神秘训练",
    "titleEn": "Charizard's Secret Training",
    "tag": "小智冒险 · 努力",
    "always": true,
    "pages": [
        ["喷火龙最近变得非常奇怪。每天清晨，它都会偷偷离开营地。","day|charizard"],
        ["小智觉得很奇怪：「喷火龙到底在做什么呢？」","day|ash,pikachu"],
        ["有一天，小智和皮卡丘偷偷跟了上去。他们发现喷火龙正在瀑布下面训练。","day|ash,pikachu,charizard"],
        ["它不断练习喷射火焰，可是每次都不能准确击中远处的目标。喷火龙有些沮丧。","day|charizard"],
        ["小智走出来：「原来你在这里训练呀！」喷火龙不好意思地转过头。","day|ash,charizard"],
        ["小智说：「你已经很厉害了，不需要因为失败而难过。」","day|ash,charizard,pikachu"],
        ["就在这时，火箭队乘坐着一架巨大的机械鸟飞了过来。武藏大喊：「今天我们要抓走喷火龙！」","day|jessie,james,meowth"],
        ["机械鸟发射了捕捉绳索。喷火龙躲开了第一条，却被第二条缠住了翅膀。","day|charizard,jessie"],
        ["皮卡丘马上发动十万伏特，可是机械鸟有绝缘保护，电流没有起作用。","day|pikachu,bolt"],
        ["小智想了想：「喷火龙！使用你的新绝招！」喷火龙深吸一口气，这一次它没有着急，而是集中全部注意力。","day|ash,charizard"],
        ["一道巨大的火焰准确击中了机械鸟的发动机。轰！火箭队连人带机器飞向天空：「好讨厌的感觉，我们还会回来的！」","night|jessie,james,meowth,wobbuffet,charizard"],
        ["喷火龙终于掌握了新的火焰技巧。小智高兴地说：「太棒了！努力训练一定会有收获！」","night|ash,charizard"]
    ]
  },
  {
    "id": "zh-p2-ash-meowth-disguise",
    "lang": "zh",
    "level": "p2",
    "title": "喵喵假扮成皮卡丘",
    "titleEn": "Meowth Pretends to Be Pikachu",
    "tag": "小智冒险 · 机智",
    "always": true,
    "pages": [
        ["这一天，小智正在森林里休息。突然，一只皮卡丘从树林里跑了出来。","day|ash,pikachu"],
        ["「皮卡皮卡！」小智高兴地抱起它。可是皮卡丘今天怎么有点奇怪？","day|ash,meowth"],
        ["它不会十万伏特，也不喜欢吃树果，甚至还会说话！小智觉得不对劲。","day|meowth"],
        ["原来，这是喵喵穿上了皮卡丘服装！真正的皮卡丘则被关在火箭队的秘密基地里。","day|meowth,pikachu,jessie"],
        ["喵喵一边假装可爱，一边偷偷把小智的宝可梦带进捕捉房间。","day|meowth,ash"],
        ["终于，喵喵露出了真面目：「哈哈哈！你们都上当了喵！」武藏和小次郎从树林里跳了出来。","day|jessie,james,meowth"],
        ["他们启动了捕捉机器。小智大喊：「原来你们一直在骗我们！」","day|ash,jessie,james"],
        ["这时，真正的皮卡丘突然从机器里挣脱出来，跳到小智肩膀上。「皮卡丘！」","day|pikachu,ash"],
        ["小智命令喷火龙发动喷射火焰，杰尼龟使用水枪，妙蛙种子使用藤鞭，皮卡丘则使出最强的十万伏特！","day|charizard,squirtle,bulbasaur,pikachu,bolt"],
        ["火箭队的机器被彻底摧毁。武藏、小次郎、喵喵和果然翁飞向天空。","night|jessie,james,meowth,wobbuffet"],
        ["「好讨厌的感觉，我们还会回来的！」喵喵一边飞一边大喊：「下次我一定要变得更像皮卡丘喵！」","night|jessie,james,meowth,wobbuffet"],
        ["小智和皮卡丘哈哈大笑。","night|ash,pikachu"]
    ]
  },
  {
    "id": "zh-p2-ash-battle-festival",
    "lang": "zh",
    "level": "p2",
    "title": "宝可梦大乱斗",
    "titleEn": "The Great Pokemon Battle",
    "tag": "小智冒险 · 比赛",
    "always": true,
    "pages": [
        ["小智来到了一座宝可梦训练比赛场，这里将举行一场特别的宝可梦团队比赛。参赛队伍必须由三只宝可梦组成。","day|ash"],
        ["小智决定派出皮卡丘、喷火龙和杰尼龟。比赛开始！","day|ash,pikachu,charizard,squirtle"],
        ["第一场，皮卡丘对战一只速度极快的电飞鼠。皮卡丘利用灵活的身手赢得了比赛。","day|pikachu,emolga"],
        ["第二场，喷火龙对战一只强壮的怪力。喷火龙使用喷射火焰，漂亮地取得了胜利。","day|charizard,machoke"],
        ["第三场，杰尼龟对战一只大岩蛇。杰尼龟使用水枪，让大岩蛇失去了战斗能力。","day|squirtle,onix"],
        ["小智的队伍成功进入决赛！可是火箭队也偷偷报名了，他们穿上了奇怪的宝可梦训练家服装。","day|ash,jessie,james,meowth"],
        ["武藏派出阿柏怪，小次郎派出瓦斯弹，喵喵亲自上场，果然翁则站在旁边不断喊：「索南斯！」","day|arbok,koffing,meowth,wobbuffet"],
        ["比赛一开始，火箭队就偷偷启动了秘密捕捉机器，把皮卡丘、喷火龙和杰尼龟全部吸了进去。","day|pikachu,charizard,squirtle"],
        ["小智大喊：「大家不要放弃！」皮卡丘在笼子里发动十万伏特；喷火龙用喷射火焰烧坏了控制器；杰尼龟用水枪冲开了笼门。","day|pikachu,charizard,squirtle,bolt"],
        ["三只宝可梦终于重获自由，它们一起发动攻击。轰隆！火箭队的捕捉机器爆炸了。","day|pikachu,charizard,squirtle,bolt"],
        ["武藏、小次郎、喵喵和果然翁被打飞到了天空：「好讨厌的感觉，我们还会回来的！」","night|jessie,james,meowth,wobbuffet"],
        ["小智的队伍获得了比赛冠军！大家一起举起奖杯。小智说：「今天的胜利属于每一个伙伴！」第一季八个故事，圆满结束！","night|ash,pikachu,charizard,squirtle"]
    ]
  },
  /* __BEDTIME_EN Pokémon Bedtime Adventures · Season 1 (4 english books) */
  {
    "id": "en-k2-pikachu-missing-stars",
    "lang": "en",
    "level": "k2",
    "title": "Pikachu and the Missing Stars",
    "titleEn": "皮卡丘和消失的星星",
    "tag": "Bedtime · Adventure",
    "always": true,
    "pages": [
        ["One beautiful night, Ash and Pikachu were camping in a quiet forest. The sky was full of stars.","night|ash,pikachu,star"],
        ["Pikachu looked up. \"Pi? Pika?\" Ash smiled. \"Yes, Pikachu! The stars are beautiful!\"","night|ash,pikachu,star"],
        ["Suddenly, one star disappeared. Then another star disappeared. And another!","night|pikachu,star"],
        ["\"Oh no!\" said Ash. \"Where are all the stars going?\" Pikachu pointed to a small mountain. \"PIKA!\"","night|ash,pikachu"],
        ["Ash and Pikachu climbed the mountain. At the top, they found a little Clefairy.","night|ash,pikachu,clefairy"],
        ["Clefairy was holding a shiny crystal. The crystal was glowing. But Clefairy looked sad. \"Clefairy, clefairy...\"","night|clefairy,star"],
        ["Ash asked, \"What happened?\" Clefairy pointed to the sky. The crystal was stealing the light from the stars!","night|ash,clefairy,star"],
        ["Ash looked at the crystal. \"Maybe it is too powerful!\" Suddenly, Team Rocket appeared! \"Prepare for trouble!\" shouted Jessie.","night|ash,jessie,james,meowth"],
        ["\"And make it double!\" shouted James. Meowth jumped forward. \"That crystal belongs to us now!\"","night|jessie,james,meowth"],
        ["They tried to grab the crystal. But the crystal became brighter and brighter! BOOM! A huge flash of light filled the mountain.","night|jessie,james,meowth,bolt"],
        ["Pikachu used Thunderbolt. Clefairy used Moonblast. The crystal finally floated into the sky. All the stars began to shine again!","night|pikachu,clefairy,bolt,star"],
        ["Jessie, James, Meowth and Wobbuffet flew high into the air. \"We're blasting off again!\" \"Wobbuffet!\" Ash laughed. \"Good job, Pikachu!\" \"Pika pika!\" And that night, Ash and Pikachu slept under a beautiful sky full of stars. The End.","night|jessie,james,meowth,wobbuffet,ash,pikachu,star"]
    ]
  },
  {
    "id": "en-k2-pokemon-afraid-water",
    "lang": "en",
    "level": "k2",
    "title": "The Little Pokemon Who Was Afraid of Water",
    "titleEn": "怕水的小宝可梦",
    "tag": "Bedtime · Bravery",
    "always": true,
    "pages": [
        ["One sunny morning, Ash and Pikachu visited a beautiful beach. There were many Pokemon playing in the water.","sea|ash,pikachu"],
        ["Squirtle was swimming. Psyduck was splashing. And Lapras was singing a lovely song.","sea|squirtle,psyduck,lapras"],
        ["But there was one little Pokemon sitting alone. It was an Eevee. Ash walked over. \"Hello, Eevee! Why are you sitting here?\"","sea|ash,eevee"],
        ["Eevee looked at the water. \"Eevee...\" Pikachu tilted its head. \"Pi?\" Ash understood. Eevee was afraid of water!","sea|pikachu,eevee,ash"],
        ["\"Don't worry,\" said Ash. \"You don't have to swim today.\" Suddenly, a little Pichu fell into the shallow water. \"Pichu! Pichu!\"","sea|ash,pichu"],
        ["Everyone was worried. Eevee looked at Pichu. It was still afraid of water. But Pichu needed help!","sea|eevee,pichu"],
        ["Eevee took a deep breath. One step. Two steps. Three steps! Eevee ran into the water and helped Pichu reach the beach.","sea|eevee,pichu"],
        ["\"Great job!\" shouted Ash. Pikachu clapped its little paws. \"Pika pika!\" Eevee smiled.","sea|ash,pikachu,eevee"],
        ["Being brave did not mean having no fear. Being brave meant helping someone, even when you were scared.","sea|eevee"],
        ["Suddenly, Team Rocket appeared in a submarine! Jessie shouted, \"We want that brave little Eevee!\" James pulled a big net.","sea|jessie,james,meowth,eevee"],
        ["But Squirtle used Water Gun. Lapras pushed the submarine with its tail. Pikachu used Thunderbolt! The submarine spun around and shot straight into the sky!","sea|squirtle,lapras,pikachu,bolt,jessie,james,meowth"],
        ["\"We're blasting off again!\" \"Wobbuffet!\" Ash hugged Eevee. \"You were amazing today!\" Eevee wagged its tail. The End.","night|jessie,james,meowth,wobbuffet,ash,eevee"]
    ]
  },
  {
    "id": "en-p1-great-pokemon-picnic",
    "lang": "en",
    "level": "p1",
    "title": "The Great Pokemon Picnic",
    "titleEn": "宝可梦大野餐",
    "tag": "Bedtime · Sharing",
    "always": true,
    "pages": [
        ["Ash, Pikachu and their friends decided to have a big picnic. \"Today is a special day!\" said Ash. \"We are going to make the biggest Pokemon picnic ever!\"","day|ash,pikachu"],
        ["Pikachu brought apples. Bulbasaur brought berries. Squirtle brought water.","day|pikachu,apple,bulbasaur,squirtle"],
        ["And Snorlax brought... Nothing. Snorlax was sleeping under a big tree. Ash laughed. \"Snorlax! Wake up! It is picnic time!\"","day|snorlax,tree,ash"],
        ["Snorlax opened one eye. \"Snor...\" Everyone started preparing the food. But something strange happened.","day|snorlax,food"],
        ["The apples disappeared! Then the berries disappeared! And finally, the sandwiches disappeared!","day|apple,food"],
        ["\"Who ate our food?\" asked Ash. Pikachu looked around. \"Pi?\" Suddenly, they heard a funny sound. \"Munch! Munch! Munch!\"","day|ash,pikachu"],
        ["Behind a bush was a hungry Munchlax! It was eating everything! Ash smiled. \"Oh! You must be very hungry!\"","day|munchlax,tree,ash"],
        ["Munchlax looked embarrassed. Then it gave Ash one little berry. Everyone laughed. \"Let's share our food!\" said Ash.","day|ash,munchlax"],
        ["They made a huge table. Soon, everyone was eating together. But Team Rocket was watching from behind a tree.","day|food,jessie,james,meowth"],
        ["\"We want that delicious food!\" said Jessie. They brought a giant vacuum machine. WHOOSH! All the food started flying into the machine!","day|jessie,james,meowth,food"],
        ["Pikachu jumped up. \"PIKACHU!\" Thunderbolt! The machine stopped. Snorlax woke up. It was very angry. \"SNORLAX!\" Snorlax used Body Slam!","day|pikachu,bolt,snorlax"],
        ["BOOM! The machine exploded. Team Rocket flew high into the sky. \"We're blasting off again!\" \"Wobbuffet!\" Everyone laughed. Snorlax sat down and ate the last sandwich. \"That was the best picnic ever!\" The End.","night|jessie,james,meowth,wobbuffet,snorlax,ash"]
    ]
  },
  {
    "id": "en-p1-pokemon-sleepover",
    "lang": "en",
    "level": "p1",
    "title": "The Pokemon Sleepover Party",
    "titleEn": "宝可梦睡衣派对",
    "tag": "Bedtime · Friends",
    "always": true,
    "pages": [
        ["One evening, Ash decided to have a sleepover party. \"Pikachu! Tonight, we are going to have lots of fun!\" Pikachu jumped happily. \"Pika pika!\"","night|ash,pikachu"],
        ["Bulbasaur brought a soft blanket. Squirtle brought a pillow. And Charmander brought a little lantern. Everyone was ready!","night|bulbasaur,squirtle,charmander"],
        ["First, they played hide-and-seek. Pikachu hid behind a tree. Squirtle hid inside a big box. Bulbasaur hid behind a bush.","night|pikachu,squirtle,box"],
        ["But where was Charmander? Ash looked everywhere. \"Charmander? Where are you?\" Suddenly... \"CHAAAR!\"","night|ash,charmander"],
        ["A little light appeared inside the tent. Charmander was making funny shadows on the tent wall! Everyone laughed.","night|charmander,fire"],
        ["Next, they told scary stories. Squirtle said: \"Once upon a time, there was a giant ghost!\" Pikachu jumped. \"PIKA?!\"","night|squirtle,pikachu"],
        ["Then Bulbasaur told a story about a friendly ghost who loved flowers. Everyone felt happy.","night|bulbasaur,flower"],
        ["Finally, it was bedtime. But Pikachu could not sleep. \"Pi... pika...\" Ash gently patted Pikachu. \"Are you worried about tomorrow?\" Pikachu nodded.","night|ash,pikachu"],
        ["Ash smiled. \"Don't worry. We will always be together.\" Just then, a strange noise came from outside. \"Who is there?\" asked Ash.","night|ash,pikachu"],
        ["It was Team Rocket! They had sneaked into the camp to steal everyone's Pokemon. Jessie opened a giant sleeping bag. James held a big net.","night|jessie,james,meowth"],
        ["But Charmander woke up! It used Ember. Pikachu used Thunderbolt. Bulbasaur used Vine Whip. Squirtle used Water Gun. The four attacks hit Team Rocket's machine! BOOM!","night|charmander,pikachu,bulbasaur,squirtle,fire,bolt"],
        ["Jessie, James, Meowth and Wobbuffet flew into the night sky. \"We're blasting off again!\" \"Wobbuffet!\" Ash and his friends climbed into their sleeping bags. Pikachu snuggled next to Ash. \"Good night, Pikachu,\" whispered Ash. \"Pika... good night!\" And everyone fell asleep under the moonlight. The End.","night|jessie,james,meowth,wobbuffet,ash,pikachu,moon"]
    ]
  },


  /* ---------- 宝可梦周更 2026w52：中4 + 英4 ---------- */
  {
    "id": "zh-k2-a-gastly-2026w52-1",
    "lang": "zh",
    "level": "k2",
    "title": "收服鬼斯·山顶·第52周",
    "titleEn": "A New Friend: Gastly · Week 52",
    "tag": "冒险 · 收服新伙伴",
    "always": true,
    "pages": [
      [
        "小智带着皮卡丘来到山顶。阳光暖暖的，小鸟在枝头唱歌。小智说：“今天一定能交到新朋友！”",
        "day|ash,gastly,bulbasaur,cloud"
      ],
      [
        "他们听见草丛里有轻轻的声音。小智拨开叶子一看，一只鬼斯正睁着圆圆的大眼睛。",
        "day|pikachu,gastly,cloud"
      ],
      [
        "“鬼斯！”小智轻声喊。可鬼斯一看见他们，就用飘忽的影子挡住了去路。",
        "day|ash,gastly,bulbasaur,cloud,cloud"
      ],
      [
        "鬼斯的飘忽的影子真厉害，皮卡丘差点招架不住。小智赶紧让大家退后，仔细观察。",
        "day|pikachu,gastly,cloud"
      ],
      [
        "小智发现鬼斯并不是生气，它只是想守住自己的小家。他轻轻说：“别怕，我们不想伤害你。”",
        "day|ash,gastly,bulbasaur,cloud"
      ],
      [
        "皮卡丘也凑过来，用脸蹭了蹭鬼斯。鬼斯愣住了，飘忽的影子慢慢收了起来。",
        "day|pikachu,gastly,cloud,cloud"
      ],
      [
        "妙蛙种子和小火龙也赶来帮忙，大家一起把散落的东西整理好。鬼斯看着看着，眼睛亮了起来。",
        "day|ash,gastly,bulbasaur,cloud"
      ],
      [
        "“原来你们是来帮我的呀。”鬼斯低下头，好像有点不好意思。",
        "day|pikachu,gastly,cloud"
      ],
      [
        "小智拿出精灵球，轻声问：“鬼斯，你愿意和我一起旅行吗？”",
        "day|ash,gastly,bulbasaur,cloud,cloud"
      ],
      [
        "鬼斯看了看小智，又看了看伙伴们，笑着点了点头。",
        "day|pikachu,gastly,cloud"
      ],
      [
        "白光一闪，鬼斯高兴地进了精灵球。小智握紧球，开心地说：“太好了，我们有新伙伴啦！”",
        "night|ash,gastly,bulbasaur,cloud"
      ],
      [
        "夕阳把山顶染成金色。小智抬头看着天空说：“明天又会遇见谁呢？”这真是快乐的一天。",
        "night|pikachu,gastly,cloud,cloud"
      ],
      [
        "傍晚的山顶安静下来，鬼斯望着天上第一颗星星。它用小爪子指了指，皮卡丘也跟着抬头看。",
        "night|ash,gastly,bulbasaur,cloud"
      ],
      [
        "小智数到第三颗星星时，妈妈在远处喊他回家。他们沿着来时的路往回走，心里想着明天还要再到山顶来。",
        "night|pikachu,gastly,cloud,cloud"
      ],
      [
        "在山顶的草地上，鬼斯想出一个小游戏：把落叶按颜色排成一队。小智和皮卡丘一起数，红的、黄的、绿的，正好七片。",
        "night|ash,gastly,bulbasaur,cloud"
      ],
      [
        "天快黑了，小智在本子上写：今天是和鬼斯一起整理落叶的日子。他画了一片小小的绿叶，贴在故事旁边。",
        "night|pikachu,gastly,cloud"
      ]
    ],
    "pinyin": [
      [
        "xiǎo",
        "zhì",
        "dài",
        "zhe",
        "pí",
        "kǎ",
        "qiū",
        "lái",
        "dào",
        "shān",
        "dǐng",
        "",
        "yáng",
        "guāng",
        "nuǎn",
        "nuǎn",
        "de",
        "",
        "xiǎo",
        "niǎo",
        "zài",
        "zhī",
        "tóu",
        "chàng",
        "gē",
        "",
        "xiǎo",
        "zhì",
        "shuō",
        "",
        "",
        "jīn",
        "tiān",
        "yī",
        "dìng",
        "néng",
        "jiāo",
        "dào",
        "xīn",
        "péng",
        "yǒu",
        "",
        ""
      ],
      [
        "tā",
        "men",
        "tīng",
        "jiàn",
        "cǎo",
        "cóng",
        "lǐ",
        "yǒu",
        "qīng",
        "qīng",
        "de",
        "shēng",
        "yīn",
        "",
        "xiǎo",
        "zhì",
        "bō",
        "kāi",
        "yè",
        "zi",
        "yī",
        "kàn",
        "",
        "yī",
        "zhǐ",
        "guǐ",
        "sī",
        "zhèng",
        "zhēng",
        "zhe",
        "yuán",
        "yuán",
        "de",
        "dà",
        "yǎn",
        "jīng",
        ""
      ],
      [
        "",
        "guǐ",
        "sī",
        "",
        "",
        "xiǎo",
        "zhì",
        "qīng",
        "shēng",
        "hǎn",
        "",
        "kě",
        "guǐ",
        "sī",
        "yī",
        "kàn",
        "jiàn",
        "tā",
        "men",
        "",
        "jiù",
        "yòng",
        "piāo",
        "hū",
        "de",
        "yǐng",
        "zi",
        "dǎng",
        "zhù",
        "le",
        "qù",
        "lù",
        ""
      ],
      [
        "guǐ",
        "sī",
        "de",
        "piāo",
        "hū",
        "de",
        "yǐng",
        "zi",
        "zhēn",
        "lì",
        "hài",
        "",
        "pí",
        "kǎ",
        "qiū",
        "chà",
        "diǎn",
        "zhāo",
        "jià",
        "bù",
        "zhù",
        "",
        "xiǎo",
        "zhì",
        "gǎn",
        "jǐn",
        "ràng",
        "dà",
        "jiā",
        "tuì",
        "hòu",
        "",
        "zǎi",
        "xì",
        "guān",
        "chá",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "fā",
        "xiàn",
        "guǐ",
        "sī",
        "bìng",
        "bù",
        "shì",
        "shēng",
        "qì",
        "",
        "tā",
        "zhǐ",
        "shì",
        "xiǎng",
        "shǒu",
        "zhù",
        "zì",
        "jǐ",
        "de",
        "xiǎo",
        "jiā",
        "",
        "tā",
        "qīng",
        "qīng",
        "shuō",
        "",
        "",
        "bié",
        "pà",
        "",
        "wǒ",
        "men",
        "bù",
        "xiǎng",
        "shāng",
        "hài",
        "nǐ",
        "",
        ""
      ],
      [
        "pí",
        "kǎ",
        "qiū",
        "yě",
        "còu",
        "guò",
        "lái",
        "",
        "yòng",
        "liǎn",
        "cèng",
        "le",
        "cèng",
        "guǐ",
        "sī",
        "",
        "guǐ",
        "sī",
        "lèng",
        "zhù",
        "le",
        "",
        "piāo",
        "hū",
        "de",
        "yǐng",
        "zi",
        "màn",
        "màn",
        "shōu",
        "le",
        "qǐ",
        "lái",
        ""
      ],
      [
        "miào",
        "wā",
        "zhǒng",
        "zi",
        "hé",
        "xiǎo",
        "huǒ",
        "lóng",
        "yě",
        "gǎn",
        "lái",
        "bāng",
        "máng",
        "",
        "dà",
        "jiā",
        "yī",
        "qǐ",
        "bǎ",
        "sàn",
        "luò",
        "de",
        "dōng",
        "xī",
        "zhěng",
        "lǐ",
        "hǎo",
        "",
        "guǐ",
        "sī",
        "kàn",
        "zhe",
        "kàn",
        "zhe",
        "",
        "yǎn",
        "jīng",
        "liàng",
        "le",
        "qǐ",
        "lái",
        ""
      ],
      [
        "",
        "yuán",
        "lái",
        "nǐ",
        "men",
        "shì",
        "lái",
        "bāng",
        "wǒ",
        "de",
        "ya",
        "",
        "",
        "guǐ",
        "sī",
        "dī",
        "xià",
        "tóu",
        "",
        "hǎo",
        "xiàng",
        "yǒu",
        "diǎn",
        "bù",
        "hǎo",
        "yì",
        "sī",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "ná",
        "chū",
        "jīng",
        "líng",
        "qiú",
        "",
        "qīng",
        "shēng",
        "wèn",
        "",
        "",
        "guǐ",
        "sī",
        "",
        "nǐ",
        "yuàn",
        "yì",
        "hé",
        "wǒ",
        "yī",
        "qǐ",
        "lǚ",
        "xíng",
        "ma",
        "",
        ""
      ],
      [
        "guǐ",
        "sī",
        "kàn",
        "le",
        "kàn",
        "xiǎo",
        "zhì",
        "",
        "yòu",
        "kàn",
        "le",
        "kàn",
        "huǒ",
        "bàn",
        "men",
        "",
        "xiào",
        "zhe",
        "diǎn",
        "le",
        "diǎn",
        "tóu",
        ""
      ],
      [
        "bái",
        "guāng",
        "yī",
        "shǎn",
        "",
        "guǐ",
        "sī",
        "gāo",
        "xīng",
        "dì",
        "jìn",
        "le",
        "jīng",
        "líng",
        "qiú",
        "",
        "xiǎo",
        "zhì",
        "wò",
        "jǐn",
        "qiú",
        "",
        "kāi",
        "xīn",
        "dì",
        "shuō",
        "",
        "",
        "tài",
        "hǎo",
        "le",
        "",
        "wǒ",
        "men",
        "yǒu",
        "xīn",
        "huǒ",
        "bàn",
        "la",
        "",
        ""
      ],
      [
        "xī",
        "yáng",
        "bǎ",
        "shān",
        "dǐng",
        "rǎn",
        "chéng",
        "jīn",
        "sè",
        "",
        "xiǎo",
        "zhì",
        "tái",
        "tóu",
        "kàn",
        "zhe",
        "tiān",
        "kōng",
        "shuō",
        "",
        "",
        "míng",
        "tiān",
        "yòu",
        "huì",
        "yù",
        "jiàn",
        "shuí",
        "ne",
        "",
        "",
        "zhè",
        "zhēn",
        "shì",
        "kuài",
        "lè",
        "de",
        "yī",
        "tiān",
        ""
      ]
    ]
  },
  {
    "id": "zh-k2-a-squirtle-2026w52-2",
    "lang": "zh",
    "level": "k2",
    "title": "收服杰尼龟·森林·第52周",
    "titleEn": "A New Friend: Squirtle · Week 52",
    "tag": "冒险 · 收服新伙伴",
    "always": true,
    "pages": [
      [
        "小智带着皮卡丘来到森林。阳光暖暖的，小鸟在枝头唱歌。小智说：“今天一定能交到新朋友！”",
        "day|ash,squirtle,bulbasaur,tree"
      ],
      [
        "他们听见草丛里有轻轻的声音。小智拨开叶子一看，一只杰尼龟正睁着圆圆的大眼睛。",
        "day|pikachu,squirtle,tree"
      ],
      [
        "“杰尼龟！”小智轻声喊。可杰尼龟一看见他们，就用喷出的水花挡住了去路。",
        "day|ash,squirtle,bulbasaur,tree,cloud"
      ],
      [
        "杰尼龟的喷出的水花真厉害，皮卡丘差点招架不住。小智赶紧让大家退后，仔细观察。",
        "day|pikachu,squirtle,tree"
      ],
      [
        "小智发现杰尼龟并不是生气，它只是想守住自己的小家。他轻轻说：“别怕，我们不想伤害你。”",
        "day|ash,squirtle,bulbasaur,tree"
      ],
      [
        "皮卡丘也凑过来，用脸蹭了蹭杰尼龟。杰尼龟愣住了，喷出的水花慢慢收了起来。",
        "day|pikachu,squirtle,tree,cloud"
      ],
      [
        "妙蛙种子和小火龙也赶来帮忙，大家一起把散落的东西整理好。杰尼龟看着看着，眼睛亮了起来。",
        "day|ash,squirtle,bulbasaur,tree"
      ],
      [
        "“原来你们是来帮我的呀。”杰尼龟低下头，好像有点不好意思。",
        "day|pikachu,squirtle,tree"
      ],
      [
        "小智拿出精灵球，轻声问：“杰尼龟，你愿意和我一起旅行吗？”",
        "day|ash,squirtle,bulbasaur,tree,cloud"
      ],
      [
        "杰尼龟看了看小智，又看了看伙伴们，笑着点了点头。",
        "day|pikachu,squirtle,tree"
      ],
      [
        "白光一闪，杰尼龟高兴地进了精灵球。小智握紧球，开心地说：“太好了，我们有新伙伴啦！”",
        "night|ash,squirtle,bulbasaur,tree"
      ],
      [
        "夕阳把森林染成金色。小智抬头看着天空说：“明天又会遇见谁呢？”这真是快乐的一天。",
        "night|pikachu,squirtle,tree,cloud"
      ],
      [
        "小智在森林发现一条细细的小路，弯弯曲曲通向远处。杰尼龟走在最前面，提醒大家看好脚下，别踩到小花。",
        "night|ash,squirtle,bulbasaur,tree"
      ],
      [
        "小路尽头是一块平平的石头，正好可以坐下休息。大家分了一小块点心，谁也没有说话，风从耳边慢慢吹过。",
        "night|pikachu,squirtle,tree,cloud"
      ],
      [
        "在森林的草地上，杰尼龟想出一个小游戏：把落叶按颜色排成一队。小智和皮卡丘一起数，红的、黄的、绿的，正好七片。",
        "night|ash,squirtle,bulbasaur,tree"
      ],
      [
        "天快黑了，小智在本子上写：今天是和杰尼龟一起整理落叶的日子。他画了一片小小的绿叶，贴在故事旁边。",
        "night|pikachu,squirtle,tree"
      ]
    ],
    "pinyin": [
      [
        "xiǎo",
        "zhì",
        "dài",
        "zhe",
        "pí",
        "kǎ",
        "qiū",
        "lái",
        "dào",
        "sēn",
        "lín",
        "",
        "yáng",
        "guāng",
        "nuǎn",
        "nuǎn",
        "de",
        "",
        "xiǎo",
        "niǎo",
        "zài",
        "zhī",
        "tóu",
        "chàng",
        "gē",
        "",
        "xiǎo",
        "zhì",
        "shuō",
        "",
        "",
        "jīn",
        "tiān",
        "yī",
        "dìng",
        "néng",
        "jiāo",
        "dào",
        "xīn",
        "péng",
        "yǒu",
        "",
        ""
      ],
      [
        "tā",
        "men",
        "tīng",
        "jiàn",
        "cǎo",
        "cóng",
        "lǐ",
        "yǒu",
        "qīng",
        "qīng",
        "de",
        "shēng",
        "yīn",
        "",
        "xiǎo",
        "zhì",
        "bō",
        "kāi",
        "yè",
        "zi",
        "yī",
        "kàn",
        "",
        "yī",
        "zhǐ",
        "jié",
        "ní",
        "guī",
        "zhèng",
        "zhēng",
        "zhe",
        "yuán",
        "yuán",
        "de",
        "dà",
        "yǎn",
        "jīng",
        ""
      ],
      [
        "",
        "jié",
        "ní",
        "guī",
        "",
        "",
        "xiǎo",
        "zhì",
        "qīng",
        "shēng",
        "hǎn",
        "",
        "kě",
        "jié",
        "ní",
        "guī",
        "yī",
        "kàn",
        "jiàn",
        "tā",
        "men",
        "",
        "jiù",
        "yòng",
        "pēn",
        "chū",
        "de",
        "shuǐ",
        "huā",
        "dǎng",
        "zhù",
        "le",
        "qù",
        "lù",
        ""
      ],
      [
        "jié",
        "ní",
        "guī",
        "de",
        "pēn",
        "chū",
        "de",
        "shuǐ",
        "huā",
        "zhēn",
        "lì",
        "hài",
        "",
        "pí",
        "kǎ",
        "qiū",
        "chà",
        "diǎn",
        "zhāo",
        "jià",
        "bù",
        "zhù",
        "",
        "xiǎo",
        "zhì",
        "gǎn",
        "jǐn",
        "ràng",
        "dà",
        "jiā",
        "tuì",
        "hòu",
        "",
        "zǎi",
        "xì",
        "guān",
        "chá",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "fā",
        "xiàn",
        "jié",
        "ní",
        "guī",
        "bìng",
        "bù",
        "shì",
        "shēng",
        "qì",
        "",
        "tā",
        "zhǐ",
        "shì",
        "xiǎng",
        "shǒu",
        "zhù",
        "zì",
        "jǐ",
        "de",
        "xiǎo",
        "jiā",
        "",
        "tā",
        "qīng",
        "qīng",
        "shuō",
        "",
        "",
        "bié",
        "pà",
        "",
        "wǒ",
        "men",
        "bù",
        "xiǎng",
        "shāng",
        "hài",
        "nǐ",
        "",
        ""
      ],
      [
        "pí",
        "kǎ",
        "qiū",
        "yě",
        "còu",
        "guò",
        "lái",
        "",
        "yòng",
        "liǎn",
        "cèng",
        "le",
        "cèng",
        "jié",
        "ní",
        "guī",
        "",
        "jié",
        "ní",
        "guī",
        "lèng",
        "zhù",
        "le",
        "",
        "pēn",
        "chū",
        "de",
        "shuǐ",
        "huā",
        "màn",
        "màn",
        "shōu",
        "le",
        "qǐ",
        "lái",
        ""
      ],
      [
        "miào",
        "wā",
        "zhǒng",
        "zi",
        "hé",
        "xiǎo",
        "huǒ",
        "lóng",
        "yě",
        "gǎn",
        "lái",
        "bāng",
        "máng",
        "",
        "dà",
        "jiā",
        "yī",
        "qǐ",
        "bǎ",
        "sàn",
        "luò",
        "de",
        "dōng",
        "xī",
        "zhěng",
        "lǐ",
        "hǎo",
        "",
        "jié",
        "ní",
        "guī",
        "kàn",
        "zhe",
        "kàn",
        "zhe",
        "",
        "yǎn",
        "jīng",
        "liàng",
        "le",
        "qǐ",
        "lái",
        ""
      ],
      [
        "",
        "yuán",
        "lái",
        "nǐ",
        "men",
        "shì",
        "lái",
        "bāng",
        "wǒ",
        "de",
        "ya",
        "",
        "",
        "jié",
        "ní",
        "guī",
        "dī",
        "xià",
        "tóu",
        "",
        "hǎo",
        "xiàng",
        "yǒu",
        "diǎn",
        "bù",
        "hǎo",
        "yì",
        "sī",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "ná",
        "chū",
        "jīng",
        "líng",
        "qiú",
        "",
        "qīng",
        "shēng",
        "wèn",
        "",
        "",
        "jié",
        "ní",
        "guī",
        "",
        "nǐ",
        "yuàn",
        "yì",
        "hé",
        "wǒ",
        "yī",
        "qǐ",
        "lǚ",
        "xíng",
        "ma",
        "",
        ""
      ],
      [
        "jié",
        "ní",
        "guī",
        "kàn",
        "le",
        "kàn",
        "xiǎo",
        "zhì",
        "",
        "yòu",
        "kàn",
        "le",
        "kàn",
        "huǒ",
        "bàn",
        "men",
        "",
        "xiào",
        "zhe",
        "diǎn",
        "le",
        "diǎn",
        "tóu",
        ""
      ],
      [
        "bái",
        "guāng",
        "yī",
        "shǎn",
        "",
        "jié",
        "ní",
        "guī",
        "gāo",
        "xīng",
        "dì",
        "jìn",
        "le",
        "jīng",
        "líng",
        "qiú",
        "",
        "xiǎo",
        "zhì",
        "wò",
        "jǐn",
        "qiú",
        "",
        "kāi",
        "xīn",
        "dì",
        "shuō",
        "",
        "",
        "tài",
        "hǎo",
        "le",
        "",
        "wǒ",
        "men",
        "yǒu",
        "xīn",
        "huǒ",
        "bàn",
        "la",
        "",
        ""
      ],
      [
        "xī",
        "yáng",
        "bǎ",
        "sēn",
        "lín",
        "rǎn",
        "chéng",
        "jīn",
        "sè",
        "",
        "xiǎo",
        "zhì",
        "tái",
        "tóu",
        "kàn",
        "zhe",
        "tiān",
        "kōng",
        "shuō",
        "",
        "",
        "míng",
        "tiān",
        "yòu",
        "huì",
        "yù",
        "jiàn",
        "shuí",
        "ne",
        "",
        "",
        "zhè",
        "zhēn",
        "shì",
        "kuài",
        "lè",
        "de",
        "yī",
        "tiān",
        ""
      ]
    ]
  },
  {
    "id": "zh-p1-b-jigglypuff-2026w52-3",
    "lang": "zh",
    "level": "p1",
    "title": "火箭队又来了·胖丁·第52周",
    "titleEn": "Team Rocket Strikes Again · Week 52",
    "tag": "经典场景 · 团结协作",
    "always": true,
    "pages": [
      [
        "这一天，火箭队的武藏、小次郎和喵喵收到坂木老大的命令：“这次一定要抓住小智的胖丁！”",
        "day|jessie,james,meowth,boss"
      ],
      [
        "他们在草地设下一张大网，还把红白气球停在旁边。果然翁站在气球上，望着远方。",
        "day|jessie,james,meowth,boss"
      ],
      [
        "小智和伙伴们来到草地。他刚走两步，脚下一滑，差点踩到网绳。皮卡丘急忙叫了一声。",
        "day|ash,pikachu,bulbasaur,jigglypuff"
      ],
      [
        "“不好，是陷阱！”小智话音刚落，大网“哗”地从天而降，把胖丁罩在了里面。",
        "day|ash,pikachu,bulbasaur,jigglypuff"
      ],
      [
        "武藏得意地大笑：“哈哈，这次你们跑不掉了！”小次郎举着气球绳，喵喵蹦蹦跳跳。",
        "day|ash,pikachu,bulbasaur,jigglypuff"
      ],
      [
        "小智没有慌。他蹲下来，凑近伙伴们小声说：“别怕，我们一起用力，一定能救出胖丁。”",
        "day|ash,pikachu,bulbasaur,jigglypuff"
      ],
      [
        "“一、二、三！”小智大喊。妙蛙种子的藤蔓撑开大网，小火龙的火烧断了绳结。",
        "day|ash,pikachu,bulbasaur,jigglypuff"
      ],
      [
        "大网破了一个大洞！杰尼龟喷出凉凉的水，把网彻底冲开。胖丁一下子跳了出来。",
        "day|ash,pikachu,bulbasaur,jigglypuff"
      ],
      [
        "“大家一起上！”小智举起手。四道光亮聚在一起，像一道彩虹冲向红白气球。",
        "day|ash,pikachu,bulbasaur,jigglypuff"
      ],
      [
        "“轰”的一声，武藏、小次郎、喵喵和果然翁连同气球一起飞上了天，越来越小。",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "天上飘来一句大声的话：“好讨厌的感觉！我们还会回来的！”喵喵的声音最后传来：“喵——下次一定！”",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "小智挥挥手说：“随时欢迎，不过下次要先把网收好哦！”夕阳下，伙伴们围着胖丁，开心地笑了。",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "草地的石头堆里藏着一颗亮晶晶的小石子。胖丁把它找出来，大家轮流举着看，阳光一照，石子像星星一样闪光。",
        "night|ash,jigglypuff,bulbasaur,flower"
      ],
      [
        "小智把小石子放回原处。他说：好看的东西要留在原来的地方，下次来还能看见。胖丁认真地点了点头。",
        "night|pikachu,jigglypuff,flower,cloud"
      ],
      [
        "傍晚的草地安静下来，胖丁望着天上第一颗星星。它用小爪子指了指，皮卡丘也跟着抬头看。",
        "night|ash,jigglypuff,bulbasaur,flower"
      ],
      [
        "小智数到第三颗星星时，妈妈在远处喊他回家。他们沿着来时的路往回走，心里想着明天还要再到草地来。",
        "night|pikachu,jigglypuff,flower"
      ]
    ],
    "pinyin": [
      [
        "zhè",
        "yī",
        "tiān",
        "",
        "huǒ",
        "jiàn",
        "duì",
        "de",
        "wǔ",
        "cáng",
        "",
        "xiǎo",
        "cì",
        "láng",
        "hé",
        "miāo",
        "miāo",
        "shōu",
        "dào",
        "bǎn",
        "mù",
        "lǎo",
        "dà",
        "de",
        "mìng",
        "lìng",
        "",
        "",
        "zhè",
        "cì",
        "yī",
        "dìng",
        "yào",
        "zhuā",
        "zhù",
        "xiǎo",
        "zhì",
        "de",
        "pàng",
        "dīng",
        "",
        ""
      ],
      [
        "tā",
        "men",
        "zài",
        "cǎo",
        "dì",
        "shè",
        "xià",
        "yī",
        "zhāng",
        "dà",
        "wǎng",
        "",
        "hái",
        "bǎ",
        "hóng",
        "bái",
        "qì",
        "qiú",
        "tíng",
        "zài",
        "páng",
        "biān",
        "",
        "guǒ",
        "rán",
        "wēng",
        "zhàn",
        "zài",
        "qì",
        "qiú",
        "shàng",
        "",
        "wàng",
        "zhe",
        "yuǎn",
        "fāng",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "hé",
        "huǒ",
        "bàn",
        "men",
        "lái",
        "dào",
        "cǎo",
        "dì",
        "",
        "tā",
        "gāng",
        "zǒu",
        "liǎng",
        "bù",
        "",
        "jiǎo",
        "xià",
        "yī",
        "huá",
        "",
        "chà",
        "diǎn",
        "cǎi",
        "dào",
        "wǎng",
        "shéng",
        "",
        "pí",
        "kǎ",
        "qiū",
        "jí",
        "máng",
        "jiào",
        "le",
        "yī",
        "shēng",
        ""
      ],
      [
        "",
        "bù",
        "hǎo",
        "",
        "shì",
        "xiàn",
        "jǐng",
        "",
        "",
        "xiǎo",
        "zhì",
        "huà",
        "yīn",
        "gāng",
        "luò",
        "",
        "dà",
        "wǎng",
        "",
        "huā",
        "",
        "dì",
        "cóng",
        "tiān",
        "ér",
        "jiàng",
        "",
        "bǎ",
        "pàng",
        "dīng",
        "zhào",
        "zài",
        "le",
        "lǐ",
        "miàn",
        ""
      ],
      [
        "wǔ",
        "cáng",
        "dé",
        "yì",
        "dì",
        "dà",
        "xiào",
        "",
        "",
        "hā",
        "hā",
        "",
        "zhè",
        "cì",
        "nǐ",
        "men",
        "pǎo",
        "bù",
        "diào",
        "le",
        "",
        "",
        "xiǎo",
        "cì",
        "láng",
        "jǔ",
        "zhe",
        "qì",
        "qiú",
        "shéng",
        "",
        "miāo",
        "miāo",
        "bèng",
        "bèng",
        "tiào",
        "tiào",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "méi",
        "yǒu",
        "huāng",
        "",
        "tā",
        "dūn",
        "xià",
        "lái",
        "",
        "còu",
        "jìn",
        "huǒ",
        "bàn",
        "men",
        "xiǎo",
        "shēng",
        "shuō",
        "",
        "",
        "bié",
        "pà",
        "",
        "wǒ",
        "men",
        "yī",
        "qǐ",
        "yòng",
        "lì",
        "",
        "yī",
        "dìng",
        "néng",
        "jiù",
        "chū",
        "pàng",
        "dīng",
        "",
        ""
      ],
      [
        "",
        "yī",
        "",
        "èr",
        "",
        "sān",
        "",
        "",
        "xiǎo",
        "zhì",
        "dà",
        "hǎn",
        "",
        "miào",
        "wā",
        "zhǒng",
        "zi",
        "de",
        "téng",
        "màn",
        "chēng",
        "kāi",
        "dà",
        "wǎng",
        "",
        "xiǎo",
        "huǒ",
        "lóng",
        "de",
        "huǒ",
        "shāo",
        "duàn",
        "le",
        "shéng",
        "jié",
        ""
      ],
      [
        "dà",
        "wǎng",
        "pò",
        "le",
        "yī",
        "gè",
        "dà",
        "dòng",
        "",
        "jié",
        "ní",
        "guī",
        "pēn",
        "chū",
        "liáng",
        "liáng",
        "de",
        "shuǐ",
        "",
        "bǎ",
        "wǎng",
        "chè",
        "dǐ",
        "chōng",
        "kāi",
        "",
        "pàng",
        "dīng",
        "yī",
        "xià",
        "zi",
        "tiào",
        "le",
        "chū",
        "lái",
        ""
      ],
      [
        "",
        "dà",
        "jiā",
        "yī",
        "qǐ",
        "shàng",
        "",
        "",
        "xiǎo",
        "zhì",
        "jǔ",
        "qǐ",
        "shǒu",
        "",
        "sì",
        "dào",
        "guāng",
        "liàng",
        "jù",
        "zài",
        "yī",
        "qǐ",
        "",
        "xiàng",
        "yī",
        "dào",
        "cǎi",
        "hóng",
        "chōng",
        "xiàng",
        "hóng",
        "bái",
        "qì",
        "qiú",
        ""
      ],
      [
        "",
        "hōng",
        "",
        "de",
        "yī",
        "shēng",
        "",
        "wǔ",
        "cáng",
        "",
        "xiǎo",
        "cì",
        "láng",
        "",
        "miāo",
        "miāo",
        "hé",
        "guǒ",
        "rán",
        "wēng",
        "lián",
        "tóng",
        "qì",
        "qiú",
        "yī",
        "qǐ",
        "fēi",
        "shàng",
        "le",
        "tiān",
        "",
        "yuè",
        "lái",
        "yuè",
        "xiǎo",
        ""
      ],
      [
        "tiān",
        "shàng",
        "piāo",
        "lái",
        "yī",
        "jù",
        "dà",
        "shēng",
        "de",
        "huà",
        "",
        "",
        "hǎo",
        "tǎo",
        "yàn",
        "de",
        "gǎn",
        "jué",
        "",
        "wǒ",
        "men",
        "hái",
        "huì",
        "huí",
        "lái",
        "de",
        "",
        "",
        "miāo",
        "miāo",
        "de",
        "shēng",
        "yīn",
        "zuì",
        "hòu",
        "chuán",
        "lái",
        "",
        "",
        "miāo",
        "",
        "",
        "xià",
        "cì",
        "yī",
        "dìng",
        "",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "huī",
        "huī",
        "shǒu",
        "shuō",
        "",
        "",
        "suí",
        "shí",
        "huān",
        "yíng",
        "",
        "bù",
        "guò",
        "xià",
        "cì",
        "yào",
        "xiān",
        "bǎ",
        "wǎng",
        "shōu",
        "hǎo",
        "ó",
        "",
        "",
        "xī",
        "yáng",
        "xià",
        "",
        "huǒ",
        "bàn",
        "men",
        "wéi",
        "zhe",
        "pàng",
        "dīng",
        "",
        "kāi",
        "xīn",
        "dì",
        "xiào",
        "le",
        ""
      ]
    ]
  },
  {
    "id": "zh-p1-b-charmander-2026w52-4",
    "lang": "zh",
    "level": "p1",
    "title": "火箭队又来了·小火龙·第52周",
    "titleEn": "Team Rocket Strikes Again · Week 52",
    "tag": "经典场景 · 团结协作",
    "always": true,
    "pages": [
      [
        "这一天，火箭队的武藏、小次郎和喵喵收到坂木老大的命令：“这次一定要抓住小智的小火龙！”",
        "day|jessie,james,meowth,boss"
      ],
      [
        "他们在岩洞设下一张大网，还把红白气球停在旁边。果然翁站在气球上，望着远方。",
        "day|jessie,james,meowth,boss"
      ],
      [
        "小智和伙伴们来到岩洞。他刚走两步，脚下一滑，差点踩到网绳。皮卡丘急忙叫了一声。",
        "day|ash,pikachu,bulbasaur,charmander"
      ],
      [
        "“不好，是陷阱！”小智话音刚落，大网“哗”地从天而降，把小火龙罩在了里面。",
        "day|ash,pikachu,bulbasaur,charmander"
      ],
      [
        "武藏得意地大笑：“哈哈，这次你们跑不掉了！”小次郎举着气球绳，喵喵蹦蹦跳跳。",
        "day|ash,pikachu,bulbasaur,charmander"
      ],
      [
        "小智没有慌。他蹲下来，凑近伙伴们小声说：“别怕，我们一起用力，一定能救出小火龙。”",
        "day|ash,pikachu,bulbasaur,charmander"
      ],
      [
        "“一、二、三！”小智大喊。妙蛙种子的藤蔓撑开大网，小火龙的火烧断了绳结。",
        "day|ash,pikachu,bulbasaur,charmander"
      ],
      [
        "大网破了一个大洞！杰尼龟喷出凉凉的水，把网彻底冲开。小火龙一下子跳了出来。",
        "day|ash,pikachu,bulbasaur,charmander"
      ],
      [
        "“大家一起上！”小智举起手。四道光亮聚在一起，像一道彩虹冲向红白气球。",
        "day|ash,pikachu,bulbasaur,charmander"
      ],
      [
        "“轰”的一声，武藏、小次郎、喵喵和果然翁连同气球一起飞上了天，越来越小。",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "天上飘来一句大声的话：“好讨厌的感觉！我们还会回来的！”喵喵的声音最后传来：“喵——下次一定！”",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "小智挥挥手说：“随时欢迎，不过下次要先把网收好哦！”夕阳下，伙伴们围着小火龙，开心地笑了。",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "午后起了点风，岩洞的花朵轻轻摇晃。小火龙提议大家闭上眼睛听风声，谁也不说话，只听见叶子沙沙地响。",
        "night|ash,charmander,bulbasaur,cave"
      ],
      [
        "皮卡丘先睁开眼，说风在唱歌。小智笑了：原来岩洞一直都有声音，只是我们平时没有认真听。",
        "night|pikachu,charmander,cave,cloud"
      ],
      [
        "小智在岩洞发现一条细细的小路，弯弯曲曲通向远处。小火龙走在最前面，提醒大家看好脚下，别踩到小花。",
        "night|ash,charmander,bulbasaur,cave"
      ],
      [
        "小路尽头是一块平平的石头，正好可以坐下休息。大家分了一小块点心，谁也没有说话，风从耳边慢慢吹过。",
        "night|pikachu,charmander,cave"
      ]
    ],
    "pinyin": [
      [
        "zhè",
        "yī",
        "tiān",
        "",
        "huǒ",
        "jiàn",
        "duì",
        "de",
        "wǔ",
        "cáng",
        "",
        "xiǎo",
        "cì",
        "láng",
        "hé",
        "miāo",
        "miāo",
        "shōu",
        "dào",
        "bǎn",
        "mù",
        "lǎo",
        "dà",
        "de",
        "mìng",
        "lìng",
        "",
        "",
        "zhè",
        "cì",
        "yī",
        "dìng",
        "yào",
        "zhuā",
        "zhù",
        "xiǎo",
        "zhì",
        "de",
        "xiǎo",
        "huǒ",
        "lóng",
        "",
        ""
      ],
      [
        "tā",
        "men",
        "zài",
        "yán",
        "dòng",
        "shè",
        "xià",
        "yī",
        "zhāng",
        "dà",
        "wǎng",
        "",
        "hái",
        "bǎ",
        "hóng",
        "bái",
        "qì",
        "qiú",
        "tíng",
        "zài",
        "páng",
        "biān",
        "",
        "guǒ",
        "rán",
        "wēng",
        "zhàn",
        "zài",
        "qì",
        "qiú",
        "shàng",
        "",
        "wàng",
        "zhe",
        "yuǎn",
        "fāng",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "hé",
        "huǒ",
        "bàn",
        "men",
        "lái",
        "dào",
        "yán",
        "dòng",
        "",
        "tā",
        "gāng",
        "zǒu",
        "liǎng",
        "bù",
        "",
        "jiǎo",
        "xià",
        "yī",
        "huá",
        "",
        "chà",
        "diǎn",
        "cǎi",
        "dào",
        "wǎng",
        "shéng",
        "",
        "pí",
        "kǎ",
        "qiū",
        "jí",
        "máng",
        "jiào",
        "le",
        "yī",
        "shēng",
        ""
      ],
      [
        "",
        "bù",
        "hǎo",
        "",
        "shì",
        "xiàn",
        "jǐng",
        "",
        "",
        "xiǎo",
        "zhì",
        "huà",
        "yīn",
        "gāng",
        "luò",
        "",
        "dà",
        "wǎng",
        "",
        "huā",
        "",
        "dì",
        "cóng",
        "tiān",
        "ér",
        "jiàng",
        "",
        "bǎ",
        "xiǎo",
        "huǒ",
        "lóng",
        "zhào",
        "zài",
        "le",
        "lǐ",
        "miàn",
        ""
      ],
      [
        "wǔ",
        "cáng",
        "dé",
        "yì",
        "dì",
        "dà",
        "xiào",
        "",
        "",
        "hā",
        "hā",
        "",
        "zhè",
        "cì",
        "nǐ",
        "men",
        "pǎo",
        "bù",
        "diào",
        "le",
        "",
        "",
        "xiǎo",
        "cì",
        "láng",
        "jǔ",
        "zhe",
        "qì",
        "qiú",
        "shéng",
        "",
        "miāo",
        "miāo",
        "bèng",
        "bèng",
        "tiào",
        "tiào",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "méi",
        "yǒu",
        "huāng",
        "",
        "tā",
        "dūn",
        "xià",
        "lái",
        "",
        "còu",
        "jìn",
        "huǒ",
        "bàn",
        "men",
        "xiǎo",
        "shēng",
        "shuō",
        "",
        "",
        "bié",
        "pà",
        "",
        "wǒ",
        "men",
        "yī",
        "qǐ",
        "yòng",
        "lì",
        "",
        "yī",
        "dìng",
        "néng",
        "jiù",
        "chū",
        "xiǎo",
        "huǒ",
        "lóng",
        "",
        ""
      ],
      [
        "",
        "yī",
        "",
        "èr",
        "",
        "sān",
        "",
        "",
        "xiǎo",
        "zhì",
        "dà",
        "hǎn",
        "",
        "miào",
        "wā",
        "zhǒng",
        "zi",
        "de",
        "téng",
        "màn",
        "chēng",
        "kāi",
        "dà",
        "wǎng",
        "",
        "xiǎo",
        "huǒ",
        "lóng",
        "de",
        "huǒ",
        "shāo",
        "duàn",
        "le",
        "shéng",
        "jié",
        ""
      ],
      [
        "dà",
        "wǎng",
        "pò",
        "le",
        "yī",
        "gè",
        "dà",
        "dòng",
        "",
        "jié",
        "ní",
        "guī",
        "pēn",
        "chū",
        "liáng",
        "liáng",
        "de",
        "shuǐ",
        "",
        "bǎ",
        "wǎng",
        "chè",
        "dǐ",
        "chōng",
        "kāi",
        "",
        "xiǎo",
        "huǒ",
        "lóng",
        "yī",
        "xià",
        "zi",
        "tiào",
        "le",
        "chū",
        "lái",
        ""
      ],
      [
        "",
        "dà",
        "jiā",
        "yī",
        "qǐ",
        "shàng",
        "",
        "",
        "xiǎo",
        "zhì",
        "jǔ",
        "qǐ",
        "shǒu",
        "",
        "sì",
        "dào",
        "guāng",
        "liàng",
        "jù",
        "zài",
        "yī",
        "qǐ",
        "",
        "xiàng",
        "yī",
        "dào",
        "cǎi",
        "hóng",
        "chōng",
        "xiàng",
        "hóng",
        "bái",
        "qì",
        "qiú",
        ""
      ],
      [
        "",
        "hōng",
        "",
        "de",
        "yī",
        "shēng",
        "",
        "wǔ",
        "cáng",
        "",
        "xiǎo",
        "cì",
        "láng",
        "",
        "miāo",
        "miāo",
        "hé",
        "guǒ",
        "rán",
        "wēng",
        "lián",
        "tóng",
        "qì",
        "qiú",
        "yī",
        "qǐ",
        "fēi",
        "shàng",
        "le",
        "tiān",
        "",
        "yuè",
        "lái",
        "yuè",
        "xiǎo",
        ""
      ],
      [
        "tiān",
        "shàng",
        "piāo",
        "lái",
        "yī",
        "jù",
        "dà",
        "shēng",
        "de",
        "huà",
        "",
        "",
        "hǎo",
        "tǎo",
        "yàn",
        "de",
        "gǎn",
        "jué",
        "",
        "wǒ",
        "men",
        "hái",
        "huì",
        "huí",
        "lái",
        "de",
        "",
        "",
        "miāo",
        "miāo",
        "de",
        "shēng",
        "yīn",
        "zuì",
        "hòu",
        "chuán",
        "lái",
        "",
        "",
        "miāo",
        "",
        "",
        "xià",
        "cì",
        "yī",
        "dìng",
        "",
        ""
      ],
      [
        "xiǎo",
        "zhì",
        "huī",
        "huī",
        "shǒu",
        "shuō",
        "",
        "",
        "suí",
        "shí",
        "huān",
        "yíng",
        "",
        "bù",
        "guò",
        "xià",
        "cì",
        "yào",
        "xiān",
        "bǎ",
        "wǎng",
        "shōu",
        "hǎo",
        "ó",
        "",
        "",
        "xī",
        "yáng",
        "xià",
        "",
        "huǒ",
        "bàn",
        "men",
        "wéi",
        "zhe",
        "xiǎo",
        "huǒ",
        "lóng",
        "",
        "kāi",
        "xīn",
        "dì",
        "xiào",
        "le",
        ""
      ]
    ]
  },
  {
    "id": "en-k2-a-psyduck-2026w52-5",
    "lang": "en",
    "level": "k2",
    "title": "A New Friend: Psyduck at the riverbank · Week 52",
    "titleEn": "收服可达鸭·河边·第52周",
    "tag": "Adventure · A New Friend",
    "always": true,
    "pages": [
      [
        "Ash and Pikachu come to the riverbank. The sun is warm and the birds are singing. \"We will find a new friend today!\" says Ash.",
        "day|ash,psyduck,bulbasaur,water"
      ],
      [
        "They hear a soft sound in the grass. Ash looks closer. A Psyduck is looking back with big round eyes.",
        "day|pikachu,psyduck,water"
      ],
      [
        "\"Psyduck!\" Ash calls softly. But the Psyduck uses its flapping hands to block the way.",
        "day|ash,psyduck,bulbasaur,water,cloud"
      ],
      [
        "The Psyduck is very strong. Pikachu can hardly keep up. Ash steps back and watches carefully.",
        "day|pikachu,psyduck,water"
      ],
      [
        "Ash sees the Psyduck is not angry. It only wants to guard its little home. \"Do not worry,\" he says. \"We will not hurt you.\"",
        "day|ash,psyduck,bulbasaur,water"
      ],
      [
        "Pikachu comes closer and rubs the Psyduck. The Psyduck stops. Its flapping hands slowly goes away.",
        "day|pikachu,psyduck,water,cloud"
      ],
      [
        "Bulbasaur and Charmander come to help. Together they tidy up everything. The Psyduck watches with bright eyes.",
        "day|ash,psyduck,bulbasaur,water"
      ],
      [
        "\"So you came to help me,\" says the Psyduck. It looks down, a little shy.",
        "day|pikachu,psyduck,water"
      ],
      [
        "Ash takes out a Poké Ball. \"Psyduck, will you travel with me?\" he asks gently.",
        "day|ash,psyduck,bulbasaur,water,cloud"
      ],
      [
        "The Psyduck looks at Ash and his friends. It nods with a smile.",
        "day|pikachu,psyduck,water"
      ],
      [
        "A flash of light, and the Psyduck jumps into the Ball. \"Hooray! We have a new friend!\" Ash cheers.",
        "night|ash,psyduck,bulbasaur,water"
      ],
      [
        "The sunset paints the riverbank gold. \"Who will we meet tomorrow?\" Ash asks. It is a very happy day.",
        "night|pikachu,psyduck,water,cloud"
      ],
      [
        "A shiny pebble hides in the stones of the riverbank. Psyduck digs it out and the friends take turns holding it. In the sunlight it shines like a tiny star.",
        "night|ash,psyduck,bulbasaur,water"
      ],
      [
        "Ash puts the pebble back where it was. Pretty things should stay in their place, he says, so we can find them again next time. Psyduck nods seriously.",
        "night|pikachu,psyduck,water,cloud"
      ],
      [
        "Ash spots a narrow path in the riverbank. It bends and turns toward the distance. Psyduck walks in front and reminds the others to watch their step and avoid the little flowers.",
        "night|ash,psyduck,bulbasaur,water"
      ],
      [
        "At the end of the path there is a flat stone, just right for sitting. The friends share a small snack. No one says a word. The wind moves slowly past them.",
        "night|pikachu,psyduck,water"
      ]
    ]
  },
  {
    "id": "en-k2-a-rattata-2026w52-6",
    "lang": "en",
    "level": "k2",
    "title": "A New Friend: Rattata at the seaside · Week 52",
    "titleEn": "收服小拉达·海边·第52周",
    "tag": "Adventure · A New Friend",
    "always": true,
    "pages": [
      [
        "Ash and Pikachu come to the seaside. The sun is warm and the birds are singing. \"We will find a new friend today!\" says Ash.",
        "day|ash,rattata,bulbasaur,sea"
      ],
      [
        "They hear a soft sound in the grass. Ash looks closer. A Rattata is looking back with big round eyes.",
        "day|pikachu,rattata,sea"
      ],
      [
        "\"Rattata!\" Ash calls softly. But the Rattata uses its quick steps to block the way.",
        "day|ash,rattata,bulbasaur,sea,cloud"
      ],
      [
        "The Rattata is very strong. Pikachu can hardly keep up. Ash steps back and watches carefully.",
        "day|pikachu,rattata,sea"
      ],
      [
        "Ash sees the Rattata is not angry. It only wants to guard its little home. \"Do not worry,\" he says. \"We will not hurt you.\"",
        "day|ash,rattata,bulbasaur,sea"
      ],
      [
        "Pikachu comes closer and rubs the Rattata. The Rattata stops. Its quick steps slowly goes away.",
        "day|pikachu,rattata,sea,cloud"
      ],
      [
        "Bulbasaur and Charmander come to help. Together they tidy up everything. The Rattata watches with bright eyes.",
        "day|ash,rattata,bulbasaur,sea"
      ],
      [
        "\"So you came to help me,\" says the Rattata. It looks down, a little shy.",
        "day|pikachu,rattata,sea"
      ],
      [
        "Ash takes out a Poké Ball. \"Rattata, will you travel with me?\" he asks gently.",
        "day|ash,rattata,bulbasaur,sea,cloud"
      ],
      [
        "The Rattata looks at Ash and his friends. It nods with a smile.",
        "day|pikachu,rattata,sea"
      ],
      [
        "A flash of light, and the Rattata jumps into the Ball. \"Hooray! We have a new friend!\" Ash cheers.",
        "night|ash,rattata,bulbasaur,sea"
      ],
      [
        "The sunset paints the seaside gold. \"Who will we meet tomorrow?\" Ash asks. It is a very happy day.",
        "night|pikachu,rattata,sea,cloud"
      ],
      [
        "A soft wind rises in the seaside and the flowers begin to sway. Rattata suggests that everyone close their eyes and listen. No one speaks. Only the leaves whisper.",
        "night|ash,rattata,bulbasaur,sea"
      ],
      [
        "Pikachu opens its eyes first and says the wind is singing. Ash laughs: the seaside has always had a voice. We just never stopped to listen before.",
        "night|pikachu,rattata,sea,cloud"
      ],
      [
        "On the grass in the seaside, Rattata has an idea: line up the fallen leaves by color. Ash and Pikachu count them together. Red, yellow, green — seven leaves in all.",
        "night|ash,rattata,bulbasaur,sea"
      ],
      [
        "Before the sun goes down, Ash writes in his notebook: today was the day he sorted leaves with Rattata. He draws a small green leaf beside the story.",
        "night|pikachu,rattata,sea"
      ]
    ]
  },
  {
    "id": "en-p1-b-bulbasaur-2026w52-7",
    "lang": "en",
    "level": "p1",
    "title": "Team Rocket Strikes Again: Bulbasaur · Week 52",
    "titleEn": "火箭队又来了·妙蛙种子·第52周",
    "tag": "Classic scene · Teamwork",
    "always": true,
    "pages": [
      [
        "One day, Jessie, James and Meowth get an order from their boss Giovanni: \"Catch Ash's Bulbasaur this time!\"",
        "day|jessie,james,meowth,boss"
      ],
      [
        "They set a big net in the hilltop and park their red-and-white balloon nearby. Wobbuffet stands on the balloon, looking far away.",
        "day|jessie,james,meowth,boss"
      ],
      [
        "Ash and his friends come to the hilltop. He slips and almost steps on the net rope. Pikachu calls out a warning.",
        "day|ash,pikachu,bulbasaur,bulbasaur"
      ],
      [
        "\"It is a trap!\" Ash cries. The net falls with a whoosh and catches the Bulbasaur.",
        "day|ash,pikachu,bulbasaur,bulbasaur"
      ],
      [
        "Jessie laughs, \"Now you cannot escape!\" James holds the balloon rope, and Meowth bounces up and down.",
        "day|ash,pikachu,bulbasaur,bulbasaur"
      ],
      [
        "Ash does not panic. He leans close and whispers, \"Do not worry. We will work together and save Bulbasaur.\"",
        "day|ash,pikachu,bulbasaur,bulbasaur"
      ],
      [
        "\"One, two, three!\" Ash shouts. Bulbasaur's vines hold the net open, and Charmander's flame burns the rope.",
        "day|ash,pikachu,bulbasaur,bulbasaur"
      ],
      [
        "The net tears open! Squirtle sprays cool water and washes it away. The Bulbasaur jumps out in one bound.",
        "day|ash,pikachu,bulbasaur,bulbasaur"
      ],
      [
        "\"All together now!\" Ash raises his hand. Four beams of light join like a rainbow and rush at the balloon.",
        "day|ash,pikachu,bulbasaur,bulbasaur"
      ],
      [
        "With a boom, Jessie, James, Meowth and Wobbuffet fly into the sky with their balloon, getting smaller and smaller.",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "A loud voice floats down: \"We are blasting off again!\" And Meowth's voice trails behind: \"Meow -- next time for sure!\"",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "\"You are welcome anytime. But put away your net next time,\" Ash waves. Under the sunset, the friends gather around Bulbasaur and smile.",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "Ash spots a narrow path in the hilltop. It bends and turns toward the distance. Bulbasaur walks in front and reminds the others to watch their step and avoid the little flowers.",
        "night|ash,bulbasaur,bulbasaur,cloud"
      ],
      [
        "At the end of the path there is a flat stone, just right for sitting. The friends share a small snack. No one says a word. The wind moves slowly past them.",
        "night|pikachu,bulbasaur,cloud,cloud"
      ],
      [
        "The hilltop grows quiet in the evening and Bulbasaur spots the first star. It points up with a small paw, and Pikachu looks up too.",
        "night|ash,bulbasaur,bulbasaur,cloud"
      ],
      [
        "Ash is counting the third star when his mother calls him home. They walk back the way they came, already thinking of another visit to the hilltop.",
        "night|pikachu,bulbasaur,cloud"
      ]
    ]
  },
  {
    "id": "en-p1-b-eevee-2026w52-8",
    "lang": "en",
    "level": "p1",
    "title": "Team Rocket Strikes Again: Eevee · Week 52",
    "titleEn": "火箭队又来了·伊布·第52周",
    "tag": "Classic scene · Teamwork",
    "always": true,
    "pages": [
      [
        "One day, Jessie, James and Meowth get an order from their boss Giovanni: \"Catch Ash's Eevee this time!\"",
        "day|jessie,james,meowth,boss"
      ],
      [
        "They set a big net in the riverbank and park their red-and-white balloon nearby. Wobbuffet stands on the balloon, looking far away.",
        "day|jessie,james,meowth,boss"
      ],
      [
        "Ash and his friends come to the riverbank. He slips and almost steps on the net rope. Pikachu calls out a warning.",
        "day|ash,pikachu,bulbasaur,eevee"
      ],
      [
        "\"It is a trap!\" Ash cries. The net falls with a whoosh and catches the Eevee.",
        "day|ash,pikachu,bulbasaur,eevee"
      ],
      [
        "Jessie laughs, \"Now you cannot escape!\" James holds the balloon rope, and Meowth bounces up and down.",
        "day|ash,pikachu,bulbasaur,eevee"
      ],
      [
        "Ash does not panic. He leans close and whispers, \"Do not worry. We will work together and save Eevee.\"",
        "day|ash,pikachu,bulbasaur,eevee"
      ],
      [
        "\"One, two, three!\" Ash shouts. Bulbasaur's vines hold the net open, and Charmander's flame burns the rope.",
        "day|ash,pikachu,bulbasaur,eevee"
      ],
      [
        "The net tears open! Squirtle sprays cool water and washes it away. The Eevee jumps out in one bound.",
        "day|ash,pikachu,bulbasaur,eevee"
      ],
      [
        "\"All together now!\" Ash raises his hand. Four beams of light join like a rainbow and rush at the balloon.",
        "day|ash,pikachu,bulbasaur,eevee"
      ],
      [
        "With a boom, Jessie, James, Meowth and Wobbuffet fly into the sky with their balloon, getting smaller and smaller.",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "A loud voice floats down: \"We are blasting off again!\" And Meowth's voice trails behind: \"Meow -- next time for sure!\"",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "\"You are welcome anytime. But put away your net next time,\" Ash waves. Under the sunset, the friends gather around Eevee and smile.",
        "night|jessie,james,meowth,wobbuffet,bolt"
      ],
      [
        "A shiny pebble hides in the stones of the riverbank. Eevee digs it out and the friends take turns holding it. In the sunlight it shines like a tiny star.",
        "night|ash,eevee,bulbasaur,water"
      ],
      [
        "Ash puts the pebble back where it was. Pretty things should stay in their place, he says, so we can find them again next time. Eevee nods seriously.",
        "night|pikachu,eevee,water,cloud"
      ],
      [
        "Ash spots a narrow path in the riverbank. It bends and turns toward the distance. Eevee walks in front and reminds the others to watch their step and avoid the little flowers.",
        "night|ash,eevee,bulbasaur,water"
      ],
      [
        "At the end of the path there is a flat stone, just right for sitting. The friends share a small snack. No one says a word. The wind moves slowly past them.",
        "night|pikachu,eevee,water"
      ]
    ]
  },
  ];

/* 规范化：pages 由 [text, art] 转成对象，并补上顺序号 */
const BOOKS = RAW_BOOKS.map((b,i)=>({
  ...b,
  seq:i,
  pages:b.pages.map(([t,art])=>({ t, art })),
  words:b.pages.reduce((n,p)=>n+p[0].replace(/\s+/g,' ').split(' ').length,0)
}));

/* =========================================================
   三、按周解锁
   ========================================================= */
function weekIndexOfBook(seq){ return Math.floor(seq / BOOK_RELEASE.perWeek); }

/* 从起始周一起算，过了几个周一（0 = 起始周） */
function currentBookWeek(){
  const parse = s=>{ const [y,m,d]=s.split('-').map(Number);
    return Date.UTC(y,m-1,d); };
  const start = parse(BOOK_RELEASE.start);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.floor((today - start) / 86400000);
  return Math.max(0, Math.floor(diff / 7));
}

/* 已解锁（可阅读）的绘本；旧书永远保留。
   always:true 的书（v69 新增的 P3–P6）不受「每周 5 本」的队列限制，
   上线即可读，否则高年级要等十几周才轮得到。 */
function availableBooks(){
  const wk = currentBookWeek();
  return BOOKS.filter(b=>b.always || weekIndexOfBook(b.seq) <= wk);
}
/* 下一批解锁的日期（下周一），返回本地日期字符串 */
function nextBookUnlockDate(){
  const wk = currentBookWeek();
  const [y,m,d] = BOOK_RELEASE.start.split('-').map(Number);
  const dt = new Date(y, m-1, d);
  dt.setDate(dt.getDate() + (wk+1)*7);
  return dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');
}
/* 本周上新（当前周次对应的那 5 本） */
function thisWeekBooks(){
  const wk = currentBookWeek();
  return BOOKS.filter(b=>weekIndexOfBook(b.seq) === wk);
}
