// 生成单文件预览版 ai-games-nav.html：
//   - 内联 CSS
//   - 内联数据 window.__WORKS__
//   - 缩略图转成 base64 data URI（离线可看）
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = process.argv[2] ?? join(ROOT, '..', 'ai-games-nav.html');
const THUMB_DIR = join(ROOT, 'public', 'thumbs');
const Q = process.env.THUMB_Q ?? '45';

const works = JSON.parse(readFileSync(join(ROOT, 'data', 'works.json'), 'utf8'));
let html = readFileSync(join(ROOT, 'public', 'index.html'), 'utf8');
const css = readFileSync(join(ROOT, 'public', 'app.css'), 'utf8');

// 1) 把外链 CSS 换成内联
html = html.replace('<link rel="stylesheet" href="app.css">', `<style>\n${css}\n</style>`);
// 2) 单文件版没有后台入口
html = html.replace(/\s*· <a href="admin\.html">后台<\/a>/, '');

// 3) 缩略图 base64 内联（原图 q62 → 重压 q45 省体积）
let hit = 0, miss = 0, bytes = 0;
const tmp = join(tmpdir(), 'thumb-q.webp');
for (const w of works) {
  const file = (w.thumb_url || '').split('/').pop();
  if (!file) continue;
  const src = join(THUMB_DIR, file);
  if (!existsSync(src)) { miss++; w.thumb_url = ''; continue; }
  execFileSync('convert', [src, '-quality', Q, tmp]);
  const buf = readFileSync(tmp);
  bytes += buf.length;
  w.thumb_url = 'data:image/webp;base64,' + buf.toString('base64');
  hit++;
}

// 4) 注入数据
const injected = `<script>window.__WORKS__=${JSON.stringify(works)};</script>`;
html = html.replace('<script>\n(function(){', injected + '\n<script>\n(function(){');

writeFileSync(OUT, html, 'utf8');
const kb = (n) => (n / 1024).toFixed(0) + 'KB';
console.log(`✅ ${OUT}`);
console.log(`   作品 ${works.length} 条 · 缩略图 ${hit} 张（缺 ${miss}）· 图片 ${kb(bytes)} · 文件 ${kb(Buffer.byteLength(html))}`);
