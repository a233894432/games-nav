// 生成 seed.sql（本地/远程 D1 批量导入）
// D1 单条 SQL 有长度上限，按 50 行切一批
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../data/works.json', import.meta.url).pathname;
const OUT = new URL('../seed.sql', import.meta.url).pathname;
const BATCH = 50;

const works = JSON.parse(readFileSync(FILE, 'utf8'));
const COLS = [
  'source_id', 'name', 'name_en', 'desc', 'desc_en', 'author', 'category', 'play_url', 'repo_url', 'post_url',
  'likes', 'video_only', 'preview_gif', 'thumb_url', 'video_url', 'video_duration_s', 'added_at', 'published',
];
const q = (v) => (v === null || v === undefined || v === '' ? "''" : `'${String(v).replace(/'/g, "''")}'`);
const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

const lines = [
  '-- AI 游戏导航站 · 种子数据',
  `-- 来源：fengyiqicoder/awesome-fable-5.2  works.json（${works.length} 条）`,
  '-- 用法：npx wrangler d1 execute ai_games_nav --local --file=./seed.sql',
  '-- 幂等：先清空再插入（不会产生重复 source_id）',
  'PRAGMA foreign_keys = OFF;',
  'DELETE FROM works;',
  'DELETE FROM sqlite_sequence WHERE name = \'works\';',
  '',
];

for (let i = 0; i < works.length; i += BATCH) {
  const chunk = works.slice(i, i + BATCH);
  const values = chunk
    .map((w) => '(' + [
      n(w.source_id), q(w.name), q(w.name_en), q(w.desc), q(w.desc_en), q(w.author), q(w.category),
      q(w.play_url), q(w.repo_url), q(w.post_url), n(w.likes), n(w.video_only),
      q(w.preview_gif), q(w.thumb_url), q(w.video_url), n(w.video_duration_s), q(w.added_at), 1,
    ].join(',') + ')')
    .join(',\n  ');
  lines.push(`INSERT INTO works (${COLS.join(',')}) VALUES\n  ${values};`, '');
}

lines.push('-- 自检');
lines.push("SELECT COUNT(*) AS total, SUM(video_only) AS video_only FROM works;");
writeFileSync(OUT, lines.join('\n'), 'utf8');
console.log(`✅ seed.sql：${works.length} 行 / ${Math.ceil(works.length / BATCH)} 批，${lines.join('\n').length} 字节`);
