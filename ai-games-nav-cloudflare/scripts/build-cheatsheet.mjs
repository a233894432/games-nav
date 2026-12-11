// 生成 public/cheatsheet.html：39 个游戏开发术语的中文索引页。
// 每张卡片带一张手绘 SVG 小图，点击外链 gamedev-cheatsheet.com 原站看动画与 prompt。
// 改概念、文案或配图都在这个文件里改，然后 `npm run cheatsheet`。
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://gamedev-cheatsheet.com';

const chapters = [
  { id: '3d',        zh: '3D 基础',      en: '3D basics' },
  { id: 'feel',      zh: '游戏手感',     en: 'Game feel' },
  { id: 'time',      zh: '主循环与时间', en: 'Game loop & time' },
  { id: 'collision', zh: '碰撞与查询',   en: 'Collisions & queries' },
  { id: 'systems',   zh: '游戏系统',     en: 'Systems' },
  { id: 'textures',  zh: '贴图与材质',   en: 'Textures & materials' },
  { id: 'perf',      zh: '少画一点',     en: 'Drawing less' },
];

const concepts = [
  ['z-fighting', 'Z 冲突', 'Z-fighting', '3d', '两个面贴得太近，像素互相抢着显示，闪成条纹。'],
  ['fragment-shader', '片元着色器', 'Fragment shader', '3d', '每个像素跑一小段程序，决定它最终是什么颜色。'],
  ['billboarding', '广告牌朝向', 'Billboarding', '3d', '不管相机转到哪，平面永远正对着它。'],
  ['normals', '法线', 'Normals', '3d', '表面朝哪个方向，决定了它怎么受光。'],
  ['hit-stop', '命中停顿', 'Hit stop', 'feel', '打中的瞬间双方定格几帧，打击感立刻变重。'],
  ['coyote-time', '土狼时间', 'Coyote time', 'feel', '刚走出平台边缘的一小会儿，起跳仍然算数。'],
  ['screen-shake', '屏幕震动', 'Screen shake', 'feel', '一个「创伤值」驱动整屏晃动，越重震得越狠。'],
  ['input-buffering', '输入缓冲', 'Input buffering', 'feel', '提前按下的键会被记住，条件满足时立刻生效。'],
  ['invincibility-frames', '无敌帧', 'Invincibility frames', 'feel', '受击后短暂无敌，避免连续掉血。'],
  ['acceleration-and-friction', '加速度与摩擦', 'Acceleration and friction', 'feel', '速度慢慢加起来，也会慢慢泄掉，而不是瞬间启停。'],
  ['easing', '缓动', 'Easing', 'feel', '把匀速直线运动掰成有快慢节奏的曲线。'],
  ['camera-deadzone', '相机死区', 'Camera deadzone', 'feel', '先让角色在框内走，相机再跟上来。'],
  ['squash-and-stretch', '挤压与拉伸', 'Squash and stretch', 'feel', '用形状变化表达速度和冲击力。'],
  ['delta-time', '增量时间', 'Delta time', 'time', '按秒移动，而不是按帧移动，帧率变了速度也不变。'],
  ['frame-budget', '帧预算', 'Frame budget', 'time', '一帧只有 16.67ms，算清楚时间都花在了哪。'],
  ['time-slicing', '时间分片', 'Time slicing', 'time', '把重活拆到多帧里慢慢做，避免单帧卡顿。'],
  ['fixed-timestep', '固定时间步', 'Fixed timestep', 'time', '让物理跑在稳定时钟上，结果可复现。'],
  ['tunneling', '穿透', 'Tunneling', 'collision', '太快的东西一帧跨过整面墙，碰撞检测直接漏掉。'],
  ['spatial-partitioning', '空间划分', 'Spatial partitioning', 'collision', '只检测离得近的物体，而不是两两全测。'],
  ['raycasting', '射线检测', 'Raycasting', 'collision', '发一条线出去，问它撞到了什么、撞在哪。'],
  ['hitbox-hurtbox', '攻击框与受击框', 'Hitbox and hurtbox', 'collision', '谁负责打人，谁负责挨打，分开定义。'],
  ['chunk-streaming', '区块流式加载', 'Chunk streaming', 'systems', '只加载玩家附近的区块，远处的先不建。'],
  ['steering-behaviors', '转向行为', 'Steering behaviors', 'systems', '每帧把速度往目标方向推一点，组合出自然移动。'],
  ['particle-system', '粒子系统', 'Particle system', 'systems', '一个发射器，生成很多短暂的小生命。'],
  ['state-machine', '有限状态机', 'Finite state machine', 'systems', '同一时间只处于一个状态，切换条件写清楚。'],
  ['pathfinding', 'A* 寻路', 'A* pathfinding', 'systems', '带着目标方向去搜索，而不是盲目遍历。'],
  ['object-pooling', '对象池', 'Object pooling', 'systems', '只创建一次，之后反复复用，别让 GC 忙个不停。'],
  ['seeded-noise', '种子噪声', 'Seeded noise', 'systems', '同一个种子，生成同一个世界，可复现。'],
  ['texture-atlas', '贴图集', 'Texture atlas', 'textures', '多张小图拼成一张大图，少一次 draw call。'],
  ['uv-mapping', 'UV 映射', 'UV mapping', 'textures', '一张平面图片，怎么准确地包到模型表面。'],
  ['texture-filtering', '纹理过滤', 'Texture filtering', 'textures', '要硬朗的像素，还是平滑的过渡，由过滤方式决定。'],
  ['mipmaps', '多级渐远纹理', 'Mipmaps', 'textures', '远处的物体换用更小的贴图副本，减少闪烁和带宽。'],
  ['sprite-sheet-animation', '序列帧动画', 'Sprite sheet animation', 'textures', '一张网格图，按顺序播放每一格就是动画。'],
  ['normal-map', '法线贴图', 'Normal map', 'textures', '在平面上伪造凹凸，光照看起来像有细节。'],
  ['pbr-maps', 'PBR 贴图', 'PBR maps', 'textures', '反照率、粗糙度、金属度各一张，拼出真实材质。'],
  ['draw-calls', 'Draw call', 'Draw calls', 'perf', '一次调用画 400 个箱子，比 400 次调用快得多。'],
  ['overdraw', '过度绘制', 'Overdraw', 'perf', '同一个像素被反复上色，看不见的地方也在烧 GPU。'],
  ['frustum-culling', '视锥剔除', 'Frustum culling', 'perf', '相机看不见的物体直接跳过，不画。'],
  ['level-of-detail', '细节层级', 'Level of detail', 'perf', '离得远就换低模，省下的面数还给帧率。'],
];

const chapterZh = Object.fromEntries(chapters.map((c) => [c.id, c.zh]));
const ACCENT = {
  '3d': '#8b5cf6',
  feel: '#ff7a59',
  time: '#22d3ee',
  collision: '#37d39b',
  systems: '#5aa9ff',
  textures: '#ffb84d',
  perf: '#ff78be',
};
const DIM = '#6b7284';
const LINE = '#2c3050';
const MONO = 'ui-monospace,SFMono-Regular,Menlo,monospace';

/* 每张缩略图都是 320×180 的简单示意图，配色跟随章节。 */
const THUMBS = {
  'z-fighting': `
    <path d="M52 120 L160 84 L268 120 L160 156 Z" fill="rgba(255,255,255,.025)" stroke="${LINE}"/>
    <path d="M52 110 L160 74 L268 110 L160 146 Z" fill="rgba(255,184,77,.08)" stroke="#ffb84d" stroke-width="1.8"/>
    <g stroke="#ffb84d" stroke-width="2" opacity=".85" stroke-linecap="round">
      <path d="M112 94l9-3.1"/><path d="M132 87l9-3.1"/><path d="M152 80.5l9-3.1"/>
      <path d="M178 80.5l9 3.1"/><path d="M198 87l9 3.1"/><path d="M218 94l9 3.1"/>
    </g>`,
  'fragment-shader': `
    <g stroke="${LINE}" stroke-width="1">
      <rect x="64" y="48" width="192" height="84" rx="6" fill="rgba(255,255,255,.02)"/>
      <path d="M88 48v84M112 48v84M136 48v84M160 48v84M184 48v84M208 48v84M232 48v84"/>
      <path d="M64 69h192M64 90h192M64 111h192"/>
    </g>
    <g fill="${ACCENT['3d']}" opacity=".65">
      <rect x="89" y="49" width="22" height="19"/><rect x="137" y="70" width="22" height="19"/>
      <rect x="185" y="49" width="22" height="19"/><rect x="209" y="91" width="22" height="19"/>
    </g>
    <g fill="#22d3ee" opacity=".5"><rect x="65" y="91" width="22" height="19"/><rect x="161" y="112" width="22" height="19"/></g>
    <g fill="#ff7a59" opacity=".45"><rect x="113" y="49" width="22" height="19"/><rect x="209" y="70" width="22" height="19"/></g>`,
  billboarding: `
    <path d="M58 90 L106 60 L106 120 Z" fill="rgba(139,92,246,.12)" stroke="${ACCENT['3d']}" stroke-width="1.8"/>
    <circle cx="64" cy="90" r="4" fill="${ACCENT['3d']}"/>
    <g transform="rotate(-9 228 90)">
      <rect x="204" y="50" width="48" height="80" rx="5" fill="rgba(139,92,246,.14)" stroke="${ACCENT['3d']}" stroke-width="2"/>
      <path d="M214 62h28M214 76h28M214 90h20" stroke="rgba(200,190,255,.5)"/>
    </g>
    <path d="M150 90 C176 56 190 56 200 66" stroke="${DIM}" stroke-dasharray="4 5" stroke-width="1.6" fill="none"/>
    <path d="M198 60l7 7-9 2z" fill="${DIM}"/>`,
  normals: `
    <path d="M42 130 L278 74" stroke="#3a4066" stroke-width="2"/>
    <g stroke="${ACCENT['3d']}" stroke-width="2" stroke-linecap="round">
      <path d="M96 118 L82 76"/><path d="M160 104 L146 62"/><path d="M224 90 L210 48"/>
    </g>
    <g fill="${ACCENT['3d']}">
      <path d="M82 76l-6 10 12-3z"/><path d="M146 62l-6 10 12-3z"/><path d="M210 48l-6 10 12-3z"/>
    </g>`,
  'hit-stop': `
    <rect x="58" y="66" width="46" height="50" rx="9" fill="rgba(255,122,89,.13)" stroke="#ff7a59" stroke-width="2"/>
    <rect x="216" y="66" width="46" height="50" rx="9" fill="rgba(34,211,238,.11)" stroke="#22d3ee" stroke-width="2"/>
    <g stroke="#ffd27a" stroke-width="2.4" stroke-linecap="round">
      <path d="M160 68v-14M160 112v14M136 90h-14M184 90h14M143 73l-10-10M177 107l10 10M177 73l10-10M143 107l-10 10"/>
    </g>
    <circle cx="160" cy="90" r="7" fill="#ffd27a"/>
    <g fill="#e8ecff"><rect x="146" y="28" width="5" height="15" rx="2"/><rect x="169" y="28" width="5" height="15" rx="2"/></g>`,
  'coyote-time': `
    <path d="M34 128h116v40H34z" fill="rgba(255,122,89,.10)" stroke="#ff7a59" stroke-width="2"/>
    <circle cx="186" cy="84" r="11" fill="rgba(255,122,89,.18)" stroke="#ff7a59" stroke-width="2"/>
    <path d="M150 112 C170 74 196 66 208 44" stroke="${DIM}" stroke-dasharray="4 5" stroke-width="1.6" fill="none"/>
    <path d="M203 50l8-2-2 9z" fill="${DIM}"/>
    <g transform="translate(226 128)">
      <rect x="0" y="0" width="64" height="10" rx="5" fill="rgba(255,255,255,.06)" stroke="${LINE}"/>
      <rect x="0" y="0" width="25" height="10" rx="5" fill="#ff7a59"/>
    </g>
    <text x="226" y="156" fill="${DIM}" font-family="${MONO}" font-size="9">jump window</text>`,
  'screen-shake': `
    <rect x="84" y="52" width="152" height="76" rx="8" stroke="rgba(255,122,89,.25)" stroke-width="1.5"/>
    <rect x="90" y="58" width="152" height="76" rx="8" stroke="rgba(255,122,89,.5)" stroke-width="1.5"/>
    <rect x="96" y="64" width="152" height="76" rx="8" stroke="#ff7a59" stroke-width="2" fill="rgba(255,122,89,.06)"/>
    <g stroke="${DIM}" stroke-width="1.6" fill="none">
      <path d="M60 60c-8 6-8 18 0 24M260 120c8-6 8-18 0-24"/>
    </g>
    <path d="M54 66l-6 6 8 2M266 114l6-6-8-2" fill="${DIM}"/>`,
  'input-buffering': `
    <rect x="132" y="38" width="56" height="52" rx="9" fill="rgba(255,122,89,.10)" stroke="#ff7a59" stroke-width="2"/>
    <text x="160" y="72" fill="#ffb3a0" font-family="${MONO}" font-size="20" text-anchor="middle">Z</text>
    <rect x="72" y="116" width="176" height="10" rx="5" fill="rgba(255,255,255,.05)" stroke="${LINE}"/>
    <rect x="118" y="116" width="58" height="10" rx="5" fill="#ff7a59"/>
    <g stroke="${DIM}" stroke-width="1.4">
      <path d="M160 92v16M160 116v-4"/>
    </g>
    <text x="72" y="152" fill="${DIM}" font-family="${MONO}" font-size="9">press early · buffered</text>`,
  'invincibility-frames': `
    <circle cx="160" cy="88" r="26" fill="rgba(255,122,89,.12)" stroke="#ff7a59" stroke-width="2"/>
    <circle cx="160" cy="88" r="38" stroke="rgba(255,122,89,.5)" stroke-dasharray="4 7" stroke-width="1.6"/>
    <circle cx="160" cy="88" r="50" stroke="rgba(255,122,89,.22)" stroke-dasharray="2 9" stroke-width="1.4"/>
    <path d="M160 50a38 38 0 0 1 33 20" stroke="#ffd27a" stroke-width="3" stroke-linecap="round"/>
    <g fill="#ffd27a"><circle cx="160" cy="88" r="4"/><circle cx="188" cy="72" r="2.5"/><circle cx="132" cy="72" r="2.5"/></g>`,
  'acceleration-and-friction': `
    <path d="M56 136h212M56 136V36" stroke="${LINE}" stroke-width="1.6"/>
    <path d="M56 132 C92 132 104 64 150 58 C192 53 210 112 256 124" stroke="#ff7a59" stroke-width="2.6" fill="none"/>
    <circle cx="150" cy="58" r="5" fill="#ff7a59"/>
    <g stroke="${DIM}" stroke-width="1.4" stroke-dasharray="3 5"><path d="M150 58V136"/></g>
    <text x="58" y="30" fill="${DIM}" font-family="${MONO}" font-size="9">speed</text>
    <text x="252" y="152" fill="${DIM}" font-family="${MONO}" font-size="9">time</text>`,
  easing: `
    <path d="M56 136h212M56 136V36" stroke="${LINE}" stroke-width="1.6"/>
    <path d="M56 136L256 48" stroke="${DIM}" stroke-dasharray="4 5" stroke-width="1.4"/>
    <path d="M56 136 C112 136 152 48 256 48" stroke="#ff7a59" stroke-width="2.6" fill="none"/>
    <circle cx="56" cy="136" r="4" fill="#ff7a59"/><circle cx="256" cy="48" r="4" fill="#ff7a59"/>
    <text x="216" y="150" fill="${DIM}" font-family="${MONO}" font-size="9">ease</text>`,
  'camera-deadzone': `
    <rect x="46" y="44" width="228" height="92" rx="10" stroke="${LINE}" stroke-width="1.6" fill="rgba(255,255,255,.02)"/>
    <rect x="122" y="72" width="76" height="36" rx="5" stroke="#ff7a59" stroke-dasharray="5 5" stroke-width="1.5"/>
    <circle cx="176" cy="96" r="9" fill="rgba(255,122,89,.2)" stroke="#ff7a59" stroke-width="2"/>
    <path d="M160 90h-14M160 102h-14" stroke="${DIM}" stroke-width="1.4"/>
    <g stroke="${DIM}" stroke-width="1.4"><path d="M160 86v-8M160 106v8M154 90h-12M166 90h12"/></g>`,
  'squash-and-stretch': `
    <ellipse cx="100" cy="66" rx="13" ry="28" fill="rgba(255,122,89,.15)" stroke="#ff7a59" stroke-width="2"/>
    <g stroke="${DIM}" stroke-width="1.5" stroke-linecap="round"><path d="M76 54h10M74 66h10M76 78h10"/></g>
    <ellipse cx="208" cy="130" rx="34" ry="11" fill="rgba(255,122,89,.2)" stroke="#ff7a59" stroke-width="2"/>
    <g stroke="#ff7a59" stroke-width="2" stroke-linecap="round"><path d="M164 130h-12M252 130h12M176 116l-8-8M240 116l8-8"/></g>`,
  'delta-time': `
    <path d="M40 100h240" stroke="${LINE}" stroke-width="1.8"/>
    <g fill="${ACCENT.time}">
      <circle cx="60" cy="100" r="4"/><circle cx="100" cy="100" r="4"/><circle cx="176" cy="100" r="4"/><circle cx="264" cy="100" r="4"/>
    </g>
    <g stroke="rgba(34,211,238,.25)" stroke-width="1.2"><path d="M60 88v24M100 88v24M176 88v24M264 88v24"/></g>
    <g fill="${DIM}" font-family="${MONO}" font-size="9">
      <text x="47" y="78">16ms</text><text x="88" y="78">32ms</text><text x="165" y="78">58ms</text><text x="252" y="78">70ms</text>
    </g>
    <text x="40" y="132" fill="${DIM}" font-family="${MONO}" font-size="9">Δt 每帧不同，位移 = 速度 × Δt</text>`,
  'frame-budget': `
    <text x="52" y="62" fill="${DIM}" font-family="${MONO}" font-size="10">16.67 ms / frame</text>
    <rect x="52" y="74" width="216" height="18" rx="6" fill="rgba(255,255,255,.04)" stroke="${LINE}"/>
    <rect x="52" y="74" width="58" height="18" rx="6" fill="rgba(34,211,238,.75)"/>
    <rect x="112" y="74" width="92" height="18" fill="rgba(139,92,246,.7)"/>
    <rect x="206" y="74" width="62" height="18" rx="6" fill="rgba(255,122,89,.7)"/>
    <g fill="${DIM}" font-family="${MONO}" font-size="9">
      <text x="58" y="112">update</text><text x="132" y="112">draw</text><text x="212" y="112">physics</text>
    </g>
    <path d="M52 128h216" stroke="${LINE}" stroke-dasharray="3 4"/>`,
  'time-slicing': `
    <g font-family="${MONO}" font-size="8" fill="${DIM}">
      <text x="28" y="52">f1</text><text x="28" y="92">f2</text><text x="28" y="132">f3</text>
    </g>
    <g stroke="${LINE}" fill="rgba(255,255,255,.03)">
      <rect x="46" y="40" width="216" height="16" rx="4"/><rect x="46" y="80" width="216" height="16" rx="4"/><rect x="46" y="120" width="216" height="16" rx="4"/>
    </g>
    <rect x="46" y="40" width="80" height="16" rx="4" fill="rgba(34,211,238,.55)"/>
    <rect x="46" y="80" width="64" height="16" rx="4" fill="rgba(34,211,238,.55)"/>
    <rect x="46" y="120" width="52" height="16" rx="4" fill="rgba(34,211,238,.55)"/>
    <path d="M128 48h24M148 88h24M166 128h24" stroke="${DIM}" stroke-dasharray="3 3"/>
    <text x="190" y="152" fill="${DIM}" font-family="${MONO}" font-size="9">同一任务拆到多帧</text>`,
  'fixed-timestep': `
    <path d="M40 112h240" stroke="${LINE}" stroke-width="1.8"/>
    <g fill="${ACCENT.time}">
      <circle cx="64" cy="112" r="4"/><circle cx="96" cy="112" r="4"/><circle cx="128" cy="112" r="4"/>
      <circle cx="160" cy="112" r="4"/><circle cx="192" cy="112" r="4"/><circle cx="224" cy="112" r="4"/><circle cx="256" cy="112" r="4"/>
    </g>
    <g stroke="${DIM}" stroke-width="1.4" stroke-dasharray="3 4"><path d="M64 72h24M112 72h40M176 72h52M244 72h20"/></g>
    <g fill="${DIM}"><circle cx="64" cy="72" r="3"/><circle cx="88" cy="72" r="3"/><circle cx="152" cy="72" r="3"/><circle cx="228" cy="72" r="3"/><circle cx="264" cy="72" r="3"/></g>
    <text x="40" y="146" fill="${DIM}" font-family="${MONO}" font-size="9">渲染帧忽快忽慢</text>
    <text x="40" y="40" fill="${DIM}" font-family="${MONO}" font-size="9">物理步长固定</text>`,
  tunneling: `
    <rect x="192" y="46" width="12" height="88" rx="3" fill="rgba(55,211,155,.18)" stroke="#37d39b"/>
    <circle cx="58" cy="90" r="10" fill="rgba(55,211,155,.2)" stroke="#37d39b" stroke-width="2"/>
    <path d="M58 90h196" stroke="#37d39b" stroke-width="1.6" stroke-dasharray="6 6"/>
    <g fill="rgba(55,211,155,.35)"><circle cx="116" cy="90" r="6"/><circle cx="162" cy="90" r="6"/></g>
    <g stroke="#ff7a59" stroke-width="2.4"><path d="M190 84l16 12M206 84l-16 12"/></g>
    <text x="212" y="154" fill="${DIM}" font-family="${MONO}" font-size="9">这一帧直接跨过去了</text>`,
  'spatial-partitioning': `
    <g stroke="${LINE}" stroke-width="1">
      <rect x="56" y="40" width="208" height="108" rx="6" fill="rgba(255,255,255,.02)"/>
      <path d="M90.6 40v108M125.3 40v108M160 40v108M194.6 40v108M229.3 40v108"/>
      <path d="M56 67h208M56 94h208M56 121h208"/>
    </g>
    <rect x="125.3" y="67" width="69.3" height="54" fill="rgba(55,211,155,.12)" stroke="#37d39b" stroke-width="1.6"/>
    <g fill="#a8f0d3">
      <circle cx="142" cy="80" r="3"/><circle cx="168" cy="88" r="3"/><circle cx="155" cy="104" r="3"/><circle cx="182" cy="98" r="3"/>
    </g>
    <g fill="#3c4664">
      <circle cx="76" cy="56" r="2.5"/><circle cx="108" cy="108" r="2.5"/><circle cx="210" cy="56" r="2.5"/><circle cx="240" cy="120" r="2.5"/><circle cx="76" cy="130" r="2.5"/>
    </g>
    <text x="238" y="160" fill="${DIM}" font-family="${MONO}" font-size="9">只测这一格</text>`,
  raycasting: `
    <circle cx="60" cy="132" r="5" fill="#37d39b"/>
    <path d="M60 132L238 58" stroke="#37d39b" stroke-width="1.8" stroke-dasharray="5 4"/>
    <path d="M246 36v108" stroke="#3a4066" stroke-width="2"/>
    <g stroke="#37d39b" stroke-width="2"><path d="M232 58h12M238 52v12"/></g>
    <path d="M92 132a58 58 0 0 0-18-40" stroke="${DIM}" stroke-width="1.2" fill="none" stroke-dasharray="3 4"/>
    <g fill="${DIM}" font-family="${MONO}" font-size="9"><text x="66" y="148">origin</text><text x="214" y="160">hit</text></g>`,
  'hitbox-hurtbox': `
    <rect x="78" y="52" width="112" height="76" rx="10" fill="rgba(90,169,255,.12)" stroke="#5aa9ff" stroke-width="2"/>
    <rect x="162" y="72" width="76" height="44" rx="8" fill="rgba(255,122,89,.16)" stroke="#ff7a59" stroke-width="2"/>
    <path d="M162 78l76 32M238 78l-76 32" stroke="rgba(255,190,170,.35)"/>
    <g font-family="${MONO}" font-size="9">
      <text x="86" y="44" fill="#8fc2ff">hurtbox</text><text x="196" y="132" fill="#ffb3a0">hitbox</text>
    </g>`,
  'chunk-streaming': `
    <g stroke="${LINE}" fill="rgba(255,255,255,.02)">
      <rect x="56" y="34" width="208" height="112" rx="6"/>
    </g>
    <g stroke="#5aa9ff" stroke-width="1.4" fill="rgba(90,169,255,.10)">
      <rect x="125" y="52" width="70" height="38" rx="3"/><rect x="125" y="92" width="70" height="38" rx="3"/>
      <rect x="90" y="52" width="33" height="38" rx="3"/><rect x="90" y="92" width="33" height="38" rx="3"/>
      <rect x="197" y="52" width="33" height="38" rx="3"/><rect x="197" y="92" width="33" height="38" rx="3"/>
      <rect x="125" y="34" width="70" height="16" rx="3" opacity=".5"/><rect x="125" y="132" width="70" height="14" rx="3" opacity=".5"/>
    </g>
    <g fill="rgba(255,255,255,.05)" stroke="${LINE}">
      <rect x="56" y="34" width="32" height="112"/><rect x="232" y="34" width="32" height="112"/>
    </g>
    <circle cx="160" cy="90" r="6" fill="#fff"/>
    <text x="56" y="164" fill="${DIM}" font-family="${MONO}" font-size="9">玩家周围的区块才加载</text>`,
  'steering-behaviors': `
    <path d="M74 104 L112 122 L74 140 Z" fill="rgba(90,169,255,.2)" stroke="#5aa9ff" stroke-width="2"/>
    <circle cx="244" cy="66" r="12" stroke="#5aa9ff" stroke-dasharray="4 4" stroke-width="1.6"/>
    <circle cx="244" cy="66" r="3" fill="#5aa9ff"/>
    <path d="M116 112 L232 72" stroke="#5aa9ff" stroke-width="2" stroke-dasharray="6 4"/>
    <path d="M226 65l10 4-7 9z" fill="#5aa9ff"/>
    <path d="M120 108 C150 72 190 62 224 66" stroke="${DIM}" stroke-width="1.4" fill="none" stroke-dasharray="3 5"/>
    <text x="60" y="156" fill="${DIM}" font-family="${MONO}" font-size="9">seek · 每帧推一点</text>`,
  'particle-system': `
    <circle cx="66" cy="90" r="9" fill="rgba(90,169,255,.2)" stroke="#5aa9ff" stroke-width="2"/>
    <g fill="#8fc2ff">
      <circle cx="104" cy="70" r="3.5" opacity=".9"/><circle cx="126" cy="94" r="4.5" opacity=".85"/>
      <circle cx="150" cy="64" r="3" opacity=".8"/><circle cx="172" cy="88" r="5" opacity=".7"/>
      <circle cx="198" cy="60" r="2.5" opacity=".6"/><circle cx="214" cy="104" r="4" opacity=".5"/>
      <circle cx="238" cy="76" r="3" opacity=".4"/><circle cx="252" cy="112" r="2" opacity=".35"/>
      <circle cx="142" cy="116" r="3" opacity=".6"/><circle cx="186" cy="126" r="2.5" opacity=".45"/>
    </g>
    <g stroke="rgba(143,194,255,.35)" stroke-width="1.2">
      <path d="M76 88l22-14M76 92l42 4M76 90l70-24M76 90l94 16"/>
    </g>`,
  'state-machine': `
    <g fill="rgba(90,169,255,.10)" stroke="#5aa9ff" stroke-width="1.8">
      <circle cx="88" cy="84" r="26"/><circle cx="196" cy="62" r="24"/><circle cx="214" cy="128" r="22"/>
    </g>
    <g stroke="${DIM}" stroke-width="1.5" fill="none">
      <path d="M112 76 C136 64 148 62 168 62"/><path d="M190 86 C200 96 206 104 210 108"/><path d="M196 118 C160 130 130 112 112 96"/>
    </g>
    <g fill="${DIM}"><path d="M168 56l10 6-10 6z"/><path d="M212 106l6 10-11 1z"/><path d="M114 98l-10-8 12-4z"/></g>
    <circle cx="88" cy="84" r="7" fill="#5aa9ff"/>
    <g fill="${DIM}" font-family="${MONO}" font-size="8">
      <text x="66" y="120">idle</text><text x="176" y="94">run</text><text x="204" y="164">hit</text>
    </g>`,
  pathfinding: `
    <g stroke="${LINE}" stroke-width="1">
      <rect x="52" y="40" width="216" height="104" rx="6" fill="rgba(255,255,255,.02)"/>
      <path d="M88 40v104M124 40v104M160 40v104M196 40v104M232 40v104"/>
      <path d="M52 66h216M52 92h216M52 118h216"/>
    </g>
    <g fill="rgba(255,255,255,.10)" stroke="${LINE}">
      <rect x="88" y="66" width="36" height="26"/><rect x="160" y="40" width="36" height="26"/>
      <rect x="196" y="92" width="36" height="26"/><rect x="124" y="118" width="36" height="26"/>
    </g>
    <path d="M70 132 L106 132 L106 106 L142 106 L142 80 L178 80 L178 54 L214 54 L214 80 L250 80"
      stroke="#ffd27a" stroke-width="2.4" fill="none" stroke-linejoin="round"/>
    <g fill="#ffd27a"><circle cx="70" cy="132" r="4"/><path d="M250 72l10 8-10 8z"/></g>
    <text x="52" y="160" fill="${DIM}" font-family="${MONO}" font-size="9">朝目标搜索，不走冤枉路</text>`,
  'object-pooling': `
    <g stroke="${LINE}" fill="rgba(255,255,255,.03)">
      <rect x="42" y="72" width="28" height="34" rx="5"/><rect x="76" y="72" width="28" height="34" rx="5"/>
      <rect x="110" y="72" width="28" height="34" rx="5"/><rect x="144" y="72" width="28" height="34" rx="5"/>
      <rect x="178" y="72" width="28" height="34" rx="5"/><rect x="212" y="72" width="28" height="34" rx="5"/>
      <rect x="246" y="72" width="28" height="34" rx="5"/>
    </g>
    <g fill="rgba(90,169,255,.45)" stroke="#5aa9ff">
      <rect x="42" y="72" width="28" height="34" rx="5"/><rect x="76" y="72" width="28" height="34" rx="5"/><rect x="110" y="72" width="28" height="34" rx="5"/>
    </g>
    <path d="M246 118 C238 146 160 150 128 140" stroke="${DIM}" stroke-width="1.5" fill="none" stroke-dasharray="4 4"/>
    <path d="M134 134l-9 6 10 4z" fill="${DIM}"/>
    <text x="42" y="166" fill="${DIM}" font-family="${MONO}" font-size="9">回收 · 复用，而不是新建</text>`,
  'seeded-noise': `
    <path d="M40 92 L76 66 L108 84 L142 54 L176 80 L212 58 L248 82 L284 64" stroke="#5aa9ff" stroke-width="2" fill="none"/>
    <path d="M40 148 L76 122 L108 140 L142 110 L176 136 L212 114 L248 138 L284 120" stroke="rgba(90,169,255,.5)" stroke-width="2" fill="none"/>
    <g fill="${DIM}" font-family="${MONO}" font-size="9"><text x="40" y="44">seed 42</text><text x="40" y="176">seed 42</text></g>
    <g stroke="${DIM}" stroke-width="1.2"><path d="M292 60v20M292 116v20"/></g>`,
  'texture-atlas': `
    <rect x="48" y="44" width="132" height="100" rx="6" fill="rgba(255,184,77,.05)" stroke="#ffb84d" stroke-width="1.8"/>
    <g stroke="${LINE}">
      <path d="M92 44v100M136 44v100M48 77h132M48 110h132"/>
    </g>
    <g opacity=".7">
      <rect x="48" y="44" width="44" height="33" fill="rgba(139,92,246,.5)"/><rect x="92" y="44" width="44" height="33" fill="rgba(34,211,238,.5)"/>
      <rect x="136" y="44" width="44" height="33" fill="rgba(255,122,89,.5)"/><rect x="48" y="77" width="44" height="33" fill="rgba(55,211,155,.5)"/>
      <rect x="92" y="77" width="44" height="33" fill="rgba(255,184,77,.65)"/><rect x="136" y="77" width="44" height="33" fill="rgba(90,169,255,.5)"/>
      <rect x="48" y="110" width="44" height="34" fill="rgba(255,120,190,.5)"/><rect x="92" y="110" width="44" height="34" fill="rgba(255,255,255,.12)"/>
      <rect x="136" y="110" width="44" height="34" fill="rgba(90,169,255,.25)"/>
    </g>
    <path d="M192 94h30" stroke="${DIM}" stroke-width="1.6" stroke-dasharray="4 4"/><path d="M220 88l8 6-8 6z" fill="${DIM}"/>
    <rect x="236" y="74" width="40" height="40" rx="5" fill="rgba(255,184,77,.25)" stroke="#ffb84d" stroke-width="2"/>
    <text x="48" y="164" fill="${DIM}" font-family="${MONO}" font-size="9">多张小图拼成一张</text>`,
  'uv-mapping': `
    <g stroke="${LINE}" stroke-width="1">
      <rect x="46" y="52" width="84" height="76" rx="4" fill="rgba(255,255,255,.03)"/>
      <path d="M74 52v76M102 52v76M46 77h84M46 103h84"/>
    </g>
    <path d="M148 90h24" stroke="${DIM}" stroke-dasharray="4 4"/><path d="M170 84l8 6-8 6z" fill="${DIM}"/>
    <path d="M202 58 L270 44 L270 128 L202 142 Z" fill="rgba(255,184,77,.08)" stroke="#ffb84d" stroke-width="2"/>
    <g stroke="rgba(255,184,77,.4)"><path d="M224.7 59.3v85.4M247.3 53.7v85.4M202 79.3l68-13.3M202 107.3l68-13.3"/></g>`,
  'texture-filtering': `
    <rect x="44" y="46" width="108" height="88" rx="5" fill="rgba(255,184,77,.06)" stroke="${LINE}"/>
    <g>
      <rect x="56" y="58" width="20" height="20" fill="rgba(255,184,77,.75)"/><rect x="76" y="58" width="20" height="20" fill="rgba(255,184,77,.25)"/>
      <rect x="96" y="58" width="20" height="20" fill="rgba(255,184,77,.55)"/><rect x="116" y="58" width="20" height="20" fill="rgba(255,184,77,.15)"/>
      <rect x="56" y="78" width="20" height="20" fill="rgba(255,184,77,.2)"/><rect x="76" y="78" width="20" height="20" fill="rgba(255,184,77,.85)"/>
      <rect x="96" y="78" width="20" height="20" fill="rgba(255,184,77,.3)"/><rect x="116" y="78" width="20" height="20" fill="rgba(255,184,77,.6)"/>
      <rect x="56" y="98" width="20" height="20" fill="rgba(255,184,77,.6)"/><rect x="76" y="98" width="20" height="20" fill="rgba(255,184,77,.15)"/>
      <rect x="96" y="98" width="20" height="20" fill="rgba(255,184,77,.8)"/><rect x="116" y="98" width="20" height="20" fill="rgba(255,184,77,.35)"/>
    </g>
    <rect x="168" y="46" width="108" height="88" rx="5" fill="rgba(255,184,77,.06)" stroke="${LINE}"/>
    <g fill="#ffb84d">
      <rect x="180" y="58" width="12" height="60" opacity=".15"/><rect x="193" y="58" width="12" height="60" opacity=".26"/>
      <rect x="206" y="58" width="12" height="60" opacity=".37"/><rect x="219" y="58" width="12" height="60" opacity=".48"/>
      <rect x="232" y="58" width="12" height="60" opacity=".6"/><rect x="245" y="58" width="12" height="60" opacity=".72"/>
      <rect x="258" y="58" width="12" height="60" opacity=".84"/>
    </g>
    <g font-family="${MONO}" font-size="8" fill="${DIM}"><text x="44" y="150">nearest</text><text x="168" y="150">linear</text></g>`,
  mipmaps: `
    <g stroke="#ffb84d" fill="rgba(255,184,77,.10)">
      <rect x="42" y="52" width="66" height="66" rx="4"/><rect x="122" y="62" width="48" height="48" rx="3"/>
      <rect x="184" y="70" width="34" height="34" rx="3"/><rect x="232" y="76" width="24" height="24" rx="2"/>
    </g>
    <g stroke="${DIM}" stroke-width="1.4"><path d="M108 88h10M170 88h10M218 88h10"/></g>
    <g fill="${DIM}"><path d="M116 84l6 4-6 4z"/><path d="M178 84l6 4-6 4z"/><path d="M226 84l6 4-6 4z"/></g>
    <g font-family="${MONO}" font-size="8" fill="${DIM}">
      <text x="42" y="136">256</text><text x="122" y="122">128</text><text x="184" y="114">64</text><text x="232" y="108">32</text>
    </g>
    <text x="42" y="160" fill="${DIM}" font-family="${MONO}" font-size="9">远处用更小的副本</text>`,
  'sprite-sheet-animation': `
    <g stroke="${LINE}" fill="rgba(255,255,255,.025)">
      <rect x="42" y="56" width="44" height="56" rx="3"/><rect x="90" y="56" width="44" height="56" rx="3"/>
      <rect x="138" y="56" width="44" height="56" rx="3"/><rect x="186" y="56" width="44" height="56" rx="3"/>
      <rect x="234" y="56" width="44" height="56" rx="3"/>
    </g>
    <g fill="#ffb84d">
      <circle cx="64" cy="96" r="8"/><circle cx="112" cy="84" r="8"/><circle cx="160" cy="74" r="8"/><circle cx="208" cy="84" r="8"/><circle cx="256" cy="96" r="8"/>
    </g>
    <rect x="138" y="56" width="44" height="56" rx="3" stroke="#ffb84d" stroke-width="2.4" fill="rgba(255,184,77,.10)"/>
    <path d="M158 76v16l13-8z" fill="#fff" opacity=".9"/>
    <text x="42" y="142" fill="${DIM}" font-family="${MONO}" font-size="9">一格一帧，按顺序播放</text>`,
  'normal-map': `
    <path d="M44 124 C74 124 82 92 112 92 C142 92 150 124 180 124 C210 124 218 92 248 92 C266 92 274 106 282 112"
      stroke="#5aa9ff" stroke-width="2" fill="none"/>
    <path d="M44 134h238" stroke="${LINE}" stroke-width="1.6"/>
    <g stroke="#ffb84d" stroke-width="2" stroke-linecap="round"><path d="M112 92V64"/><path d="M248 92V64"/></g>
    <g fill="#ffb84d"><path d="M112 64l-6 10 12 0z"/><path d="M248 64l-6 10 12 0z"/></g>
    <g font-family="${MONO}" font-size="9" fill="${DIM}"><text x="44" y="44">平面 + 法线贴图</text><text x="220" y="158">凹凸只是光照</text></g>`,
  'pbr-maps': `
    <g>
      <rect x="46" y="48" width="64" height="64" rx="6" fill="rgba(255,122,89,.55)" stroke="#ff7a59"/>
      <rect x="128" y="48" width="64" height="64" rx="6" fill="rgba(160,160,175,.35)" stroke="${DIM}"/>
      <rect x="210" y="48" width="64" height="64" rx="6" fill="rgba(255,184,77,.5)" stroke="#ffb84d"/>
    </g>
    <g fill="rgba(255,255,255,.35)">
      <circle cx="150" cy="66" r="2"/><circle cx="168" cy="80" r="2"/><circle cx="142" cy="94" r="2"/><circle cx="172" cy="100" r="2"/>
    </g>
    <g font-family="${MONO}" font-size="9" fill="${DIM}">
      <text x="46" y="134">albedo</text><text x="128" y="134">roughness</text><text x="210" y="134">metallic</text>
    </g>`,
  'draw-calls': `
    <g fill="rgba(255,120,190,.10)" stroke="#ff78be">
      <rect x="42" y="52" width="26" height="26" rx="3"/><rect x="76" y="52" width="26" height="26" rx="3"/><rect x="42" y="86" width="26" height="26" rx="3"/>
      <rect x="76" y="86" width="26" height="26" rx="3"/><rect x="42" y="120" width="26" height="26" rx="3"/>
    </g>
    <path d="M112 46 C126 46 126 46 126 60 V126 C126 140 126 140 140 140" stroke="${DIM}" stroke-width="1.6" fill="none"/>
    <path d="M140 136l8 4-8 4z" fill="${DIM}"/>
    <rect x="156" y="80" width="66" height="24" rx="6" fill="rgba(255,120,190,.12)" stroke="#ff78be" stroke-width="1.8"/>
    <text x="189" y="96" fill="#ffb8dc" font-family="${MONO}" font-size="10" text-anchor="middle">1 call</text>
    <path d="M230 92h16" stroke="${DIM}" stroke-width="1.6"/><path d="M244 86l8 6-8 6z" fill="${DIM}"/>
    <rect x="258" y="78" width="30" height="28" rx="5" stroke="${LINE}" fill="rgba(255,255,255,.04)"/>
    <text x="273" y="96" fill="${DIM}" font-family="${MONO}" font-size="8" text-anchor="middle">GPU</text>`,
  overdraw: `
    <g fill="rgba(255,120,190,.10)" stroke="rgba(255,120,190,.5)">
      <rect x="84" y="46" width="120" height="80" rx="6" transform="rotate(-6 144 86)"/>
      <rect x="96" y="52" width="120" height="80" rx="6" transform="rotate(3 156 92)"/>
      <rect x="108" y="58" width="120" height="80" rx="6" transform="rotate(-2 168 98)"/>
    </g>
    <rect x="120" y="72" width="72" height="52" rx="4" fill="rgba(255,120,190,.24)" stroke="#ff78be" stroke-width="1.6"/>
    <g stroke="#fff" stroke-width="1.4"><path d="M156 88v20M146 98h20"/></g>
    <text x="42" y="156" fill="${DIM}" font-family="${MONO}" font-size="9">同一像素反复上色</text>`,
  'frustum-culling': `
    <path d="M50 90 L128 50 L128 130 Z" fill="rgba(255,120,190,.10)" stroke="#ff78be" stroke-width="1.8"/>
    <path d="M128 50 L252 34 M128 130 L252 146" stroke="rgba(255,120,190,.45)" stroke-dasharray="5 5"/>
    <g fill="rgba(255,255,255,.08)" stroke="${LINE}">
      <rect x="72" y="40" width="20" height="18" rx="2"/><rect x="226" y="58" width="20" height="18" rx="2"/>
    </g>
    <g fill="rgba(255,120,190,.20)" stroke="#ff78be">
      <rect x="158" y="72" width="22" height="20" rx="2"/><rect x="196" y="92" width="22" height="20" rx="2"/><rect x="166" y="106" width="22" height="20" rx="2"/>
    </g>
    <circle cx="56" cy="90" r="4" fill="#ff78be"/>
    <text x="30" y="164" fill="${DIM}" font-family="${MONO}" font-size="9">只画锥体内的</text>`,
  'level-of-detail': `
    <g stroke="#ff78be" fill="rgba(255,120,190,.08)">
      <circle cx="94" cy="88" r="42"/>
      <path d="M94 46 L94 130 M52 88 L136 88 M64 58 L124 118 M124 58 L64 118 M94 46 L64 88 L94 130 L124 88 Z"/>
    </g>
    <g stroke="${DIM}" stroke-width="1.4"><path d="M150 88h18"/></g><path d="M166 82l8 6-8 6z" fill="${DIM}"/>
    <path d="M196 116 L228 50 L260 116 Z" fill="rgba(255,120,190,.10)" stroke="#ff78be" stroke-width="2"/>
    <g font-family="${MONO}" font-size="9" fill="${DIM}"><text x="66" y="152">near · 高模</text><text x="198" y="152">far · 低模</text></g>`,
};

function thumb(slug) {
  const body = THUMBS[slug];
  if (!body) throw new Error('missing thumb: ' + slug);
  return `        <div class="gl-thumb" aria-hidden="true">
          <svg class="gl-art" viewBox="0 0 320 180" fill="none" xmlns="http://www.w3.org/2000/svg">${body}
          </svg>
        </div>`;
}

let n = 0;
const cards = concepts.map(([slug, zh, en, cat, desc]) => {
  n += 1;
  const num = String(n).padStart(2, '0');
  const text = `${zh} ${en} ${desc} ${chapterZh[cat]}`.toLowerCase();
  return `      <a class="card gl-card" href="${BASE}/concepts/${slug}/" target="_blank" rel="noopener" data-cat="${cat}" data-text="${text.replace(/"/g, '&quot;')}">
${thumb(slug)}
        <div class="gl-head">
          <span class="gl-num">${num}</span>
          <div class="gl-titles">
            <h3 class="gl-title">${zh}</h3>
            <p class="gl-en">${en}</p>
          </div>
          <span class="tag gl-cat c-${cat}">${chapterZh[cat]}</span>
        </div>
        <p class="gl-desc">${desc}</p>
        <div class="gl-foot">
          <span class="tag ghost">动画 + prompt</span>
          <span class="gl-go">原站查看 ↗</span>
        </div>
      </a>`;
}).join('\n');

const counts = Object.fromEntries(chapters.map((c) => [c.id, concepts.filter((x) => x[3] === c.id).length]));
const chips = [
  `      <button class="chip" type="button" data-cat="" aria-pressed="true">全部 <span class="c">${concepts.length}</span></button>`,
  ...chapters.map((c) => `      <button class="chip" type="button" data-cat="${c.id}" aria-pressed="false">${c.zh} <span class="c">${counts[c.id]}</span></button>`),
].join('\n');

const stats = [
  ['39', '个概念'],
  ['7', '个章节'],
  ['39', '句 prompt'],
].map(([v, l]) => `      <div class="stat"><div class="n">${v}</div><div class="l">${l}</div></div>`).join('\n');

const itemList = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: '游戏开发术语速查',
  description: '39 个游戏开发概念的中文索引，每个概念都链接到实时动画与可直接用于 AI 提示词的原文。',
  numberOfItems: concepts.length,
  itemListElement: concepts.map(([slug, zh, en], i) => ({
    '@type': 'ListItem', position: i + 1, name: `${zh}（${en}）`, url: `${BASE}/concepts/${slug}/`,
  })),
});

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>游戏开发术语速查 · 39 个概念 — PLAYMORA</title>
<meta name="description" content="做 AI 游戏常用的 39 个游戏开发术语：Z 冲突、土狼时间、无敌帧、对象池、视锥剔除……每个概念一句话解释，并附原站实时动画与可直接粘贴的 prompt。">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<meta name="theme-color" content="#07080D">
<link rel="canonical" href="https://games.playmora.app/cheatsheet">
<meta property="og:type" content="website">
<meta property="og:site_name" content="PLAYMORA">
<meta property="og:title" content="游戏开发术语速查 · 39 个概念">
<meta property="og:description" content="39 个游戏开发术语的中文索引，每个都链接到实时动画和可粘贴进 AI 提示词的一句话。">
<meta property="og:url" content="https://games.playmora.app/cheatsheet">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%237c5cff'/%3E%3Cpath d='M9 22V10l7 8 7-8v12' fill='none' stroke='%23fff' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E">
<script>/* 主题在 CSS 之前定好，避免闪白 */
(function(){var d=document.documentElement;try{
  var m=localStorage.getItem("nav-theme")||"auto";
  var dark=m==="dark"||(m==="auto"&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);
  d.setAttribute("data-theme",dark?"dark":"light");d.setAttribute("data-theme-mode",m);
  d.style.colorScheme=dark?"dark":"light";
}catch(e){d.setAttribute("data-theme","dark");}})();</script>
<link rel="stylesheet" href="app.css">
<script type="application/ld+json">${itemList}</script>
</head>
<body>
<div class="wrap">
  <nav class="topnav" aria-label="主导航">
    <div class="navleft">
      <a class="brand" href="index.html">PLAYMORA<span class="brand-dot"></span></a>
      <div class="navlinks">
        <a href="index.html">游戏作品</a>
        <a href="models.html">公益 Model 站</a>
        <a href="cheatsheet.html" class="active" aria-current="page">游戏开发术语</a>
      </div>
    </div>
    <div class="prefs">
      <button class="pbtn" id="themeBtn" type="button" aria-label="切换主题"><span id="themeIco"></span><span id="themeLbl">自动</span></button>
    </div>
  </nav>
  <header>
    <div class="eyebrow"><i></i> 术语速查 · 持续对照 <span class="beta-tag">NEW</span></div>
    <h1>游戏开发<span class="g">术语速查</span></h1>
    <p class="lede">
      用 AI 做游戏时，提示词里用对术语，生成结果会好很多。这里把
      <b>39 个游戏开发概念</b>按 7 个章节整理成中文索引：每个概念配一张示意图和一句话说明，
      点开可以到原站看<b>实时动画</b>和那句可以直接粘贴的 prompt。
    </p>
    <div class="stats">
${stats}
    </div>
  </header>
</div>

<div class="toolbar">
  <div class="wrap">
    <div class="tb-row">
      <div class="search" id="searchBox">
        <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input id="q" type="search" placeholder="搜术语，如「土狼时间」「LOD」…" autocomplete="off" spellcheck="false" aria-label="搜索术语">
        <kbd>/</kbd>
        <button class="clr" id="clr" aria-label="清空搜索">×</button>
      </div>
      <button class="btn btn-ghost" id="randomBtn" type="button">随机来一个</button>
    </div>
    <div class="chips" id="chips" role="group" aria-label="按章节筛选">
${chips}
    </div>
    <div class="tb-meta">
      <div>已显示 <b id="count">39</b> / 39 个概念</div>
      <span>示意图为本站绘制，动画与 prompt 版权归原作者</span>
    </div>
  </div>
</div>

<main class="wrap">
  <div class="grid" id="grid">
${cards}
  </div>
  <div id="empty" class="empty" hidden>
    <div class="big">🔍</div>
    <h3>没有匹配的术语</h3>
    <p>换个关键词，或者切回「全部」</p>
    <button type="button" id="resetBtn">重置筛选</button>
  </div>
</main>

<div class="wrap">
  <footer>
    <div class="src">
      术语解释、动画与 prompt 内容来自
      <a href="${BASE}/" target="_blank" rel="noopener">Game Dev Cheat Sheet</a>（作者 Nicolas Zullo）。
      本站配图与中文说明为原创整理，只做索引与外链，内容版权归原作者所有。
    </div>
    <div><a href="index.html">游戏作品</a> · <a href="models.html">公益 Model 站</a></div>
  </footer>
</div>

<script>
(function(){
  "use strict";
  var grid = document.getElementById('grid');
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.gl-card'));
  var qEl = document.getElementById('q');
  var searchBox = document.getElementById('searchBox');
  var countEl = document.getElementById('count');
  var empty = document.getElementById('empty');
  var chips = Array.prototype.slice.call(document.querySelectorAll('#chips .chip'));
  var state = { q: '', cat: '' };

  function norm(s){
    return String(s || '').toLowerCase().replace(/\\s+/g, ' ');
  }
  function render(){
    var q = norm(state.q);
    var shown = 0;
    cards.forEach(function(card){
      var okCat = !state.cat || card.getAttribute('data-cat') === state.cat;
      var okQ = !q || norm(card.getAttribute('data-text')).indexOf(q) !== -1;
      var on = okCat && okQ;
      card.hidden = !on;
      if (on) shown++;
    });
    countEl.textContent = shown;
    empty.hidden = shown !== 0;
    chips.forEach(function(ch){
      var on = (ch.getAttribute('data-cat') || '') === state.cat;
      ch.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  qEl.addEventListener('input', function(){
    state.q = qEl.value;
    searchBox.classList.toggle('has', !!state.q);
    render();
  });
  document.getElementById('clr').addEventListener('click', function(){
    qEl.value = ''; state.q = ''; searchBox.classList.remove('has'); render(); qEl.focus();
  });
  var chapterIds = chips.map(function(ch){ return ch.getAttribute('data-cat') || ''; });
  chips.forEach(function(ch){
    ch.addEventListener('click', function(){
      state.cat = ch.getAttribute('data-cat') || '';
      if (state.cat) {
        history.replaceState(null, '', '#' + state.cat);
      } else {
        history.replaceState(null, '', location.pathname + location.search);
      }
      render();
    });
  });
  function catFromHash(){
    var h = (location.hash || '').replace(/^#/, '');
    return chapterIds.indexOf(h) > -1 ? h : '';
  }
  window.addEventListener('hashchange', function(){
    state.cat = catFromHash();
    render();
  });
  document.getElementById('resetBtn').addEventListener('click', function(){
    qEl.value = ''; state.q = ''; state.cat = '';
    history.replaceState(null, '', location.pathname + location.search);
    searchBox.classList.remove('has'); render(); qEl.focus();
  });
  document.getElementById('randomBtn').addEventListener('click', function(){
    var pool = cards.filter(function(c){ return !c.hidden; });
    if (!pool.length) return;
    var pick = pool[Math.floor(Math.random() * pool.length)];
    window.open(pick.href, '_blank', 'noopener');
  });
  document.addEventListener('keydown', function(e){
    if (e.key === '/' && document.activeElement !== qEl){ e.preventDefault(); qEl.focus(); qEl.select(); }
    if (e.key === 'Escape' && document.activeElement === qEl){
      qEl.value = ''; state.q = ''; searchBox.classList.remove('has'); render();
    }
  });

  /* ---------- 主题切换 ---------- */
  var ICON_AUTO = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/></svg>';
  var ICON_SUN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.4v2.2M12 19.4v2.2M2.4 12h2.2M19.4 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>';
  var ICON_MOON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a8.6 8.6 0 1 0 10.8 10.8z"/></svg>';
  var THEME_KEY = 'nav-theme';
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function themeMode(){ try { return localStorage.getItem(THEME_KEY) || 'auto'; } catch(e){ return 'auto'; } }
  function paintTheme(){
    var m = themeMode();
    var r = m === 'dark' ? 'dark' : (m === 'light' ? 'light' : ((mq && mq.matches) ? 'dark' : 'light'));
    var el = document.documentElement;
    el.setAttribute('data-theme', r);
    el.setAttribute('data-theme-mode', m);
    el.style.colorScheme = r;
    document.getElementById('themeLbl').textContent = m === 'auto' ? '自动' : (m === 'light' ? '浅色' : '深色');
    document.getElementById('themeIco').innerHTML = m === 'auto' ? ICON_AUTO : (m === 'light' ? ICON_SUN : ICON_MOON);
  }
  document.getElementById('themeBtn').addEventListener('click', function(){
    var order = ['auto', 'light', 'dark'], m = themeMode();
    var next = order[(order.indexOf(m) + 1) % order.length];
    try { localStorage.setItem(THEME_KEY, next); } catch(e){}
    paintTheme();
  });

  paintTheme();
  state.cat = catFromHash();
  render();
})();
</script>
</body>
</html>
`;

writeFileSync(join(ROOT, 'public/cheatsheet.html'), html);
console.log('public/cheatsheet.html written:', html.length, 'bytes');