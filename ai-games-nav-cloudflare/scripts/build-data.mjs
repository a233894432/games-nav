// 从源仓库 works.json 生成站内 data/works.json（字段已规整）
import { readFileSync, writeFileSync } from 'node:fs';
import { normalizeWork } from '../src/lib/normalize.js';

const SRC = process.argv[2] ?? new URL('../data/raw_works.json', import.meta.url).pathname;
const OUT = new URL('../data/works.json', import.meta.url).pathname;
const GIF_BASE = 'https://raw.githubusercontent.com/fengyiqicoder/awesome-fable-5.2/main/';

const raw = JSON.parse(readFileSync(SRC, 'utf8'));
const works = raw.map((w, i) => ({ id: i + 1, ...normalizeWork(w, { gifBase: GIF_BASE, thumbBase: '/thumbs/' }) }));

const byCat = {};
for (const w of works) byCat[w.category] = (byCat[w.category] || 0) + 1;

writeFileSync(OUT, JSON.stringify(works), 'utf8');
console.log(`✅ ${works.length} 条 → ${OUT}`);
console.log('   分区：', JSON.stringify(byCat));
console.log('   仅视频：', works.filter((w) => w.video_only).length);
console.log('   有源码：', works.filter((w) => w.repo_url).length);
console.log('   有动图：', works.filter((w) => w.preview_gif).length);
