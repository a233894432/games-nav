// 生成收录基建产物：public/sitemap.xml、public/llms.txt、public/llms-full.txt
// 数据口径与 data/works.json 一致（build-data.mjs 的产物）。数据变更后重跑本脚本。
//
//   npm run seo        （或 npm run data && npm run seo）
//
// 同时会校验 public/robots.txt 里的 Sitemap 行与本脚本输出一致，防止改域名后忘了同步。
import { readFileSync, writeFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const SITE = 'https://games.playmora.app';
const works = JSON.parse(readFileSync(`${ROOT}data/works.json`, 'utf8'));

const live = works.filter((w) => w.play_url);
const repo = works.filter((w) => w.repo_url);
const authors = new Set(works.map((w) => w.author).filter(Boolean)).size;
const today = new Date().toISOString().slice(0, 10);

// ---------- sitemap.xml ----------
// 只有可索引的页面：首页 + models + cheatsheet。admin 页不进 sitemap（robots.txt 已 Disallow）。
const staticPages = [
  { loc: `${SITE}/`, lastmod: today, priority: '1.0', changefreq: 'daily' },
  { loc: `${SITE}/models`, lastmod: today, priority: '0.8', changefreq: 'weekly' },
  { loc: `${SITE}/cheatsheet`, lastmod: today, priority: '0.8', changefreq: 'weekly' },
];

const xmlEscape = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const sitemap =
  `<?xml version="1.0" encoding="UTF-8"?>\n` +
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  staticPages
    .map(
      (p) =>
        `  <url>\n    <loc>${p.loc}</loc>\n    <lastmod>${p.lastmod}</lastmod>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>`
    )
    .join('\n') +
  `\n</urlset>\n`;

// ---------- llms.txt（ humans 面向 AI 的站点导读，llmstxt.org 规范） ----------
// 数字口径与 docs/promo.md 保持一致，AI 引用时不会打架。
const llms = `# PLAYMORA — AI 游戏展厅 / AI Game Gallery

> AI 生成的浏览器游戏、3D 世界与动画，点开就能玩。Games made by AI. Playable in one click.

PLAYMORA 收录 AI 生成的作品并逐条实测：浏览器游戏、可漫游的 3D 世界、动画短片与实验工具。每条都附作者、试玩链接与源码链接（如有）。数据来自开源清单 awesome-fable-5.2，每日同步，链接逐条验证。

站内数据（${today} 快照）：
- 收录作品：${works.length} 部
- 可试玩：${live.length} 款
- 开源：${repo.length} 个开源项目
- 作者：${authors} 位
- 多语言：中文（zh）默认，支持 en / ja / ko / es

## 站点页面

- [游戏作品](https://games.playmora.app/)：全站作品列表，支持搜索、按分区/热度筛选，可试玩的作品带一键试玩链接
- [公益 Model 站](https://games.playmora.app/models)：公益可用的 AI 模型站清单，含邀请链接与说明
- [游戏开发术语速查](https://games.playmora.app/cheatsheet)：39 个游戏开发概念的中文索引，每个概念一句话解释并外链实时动画示例

## 数据

- 全量作品清单（机器可读）：${SITE}/llms-full.txt —— 每部作品的名称、作者、描述、试玩与源码链接
- 上游数据源：https://github.com/fengyiqicoder/awesome-fable-5.2 （works.json，每日同步到本站数据库）
- 引用本站时请使用上述页面地址；数字快照随同步变化，建议写「约 500 部」或以抓取当日为准
`;

// ---------- llms-full.txt（全量清单，一行一部） ----------
const clean = (s, n = 300) =>
  String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

const full = [
  `# PLAYMORA 全量作品清单 / Full works list`,
  ``,
  `> ${works.length} 部 AI 生成作品，抓取于 ${today}。完整浏览：${SITE}/`,
  `> 字段：名称（中/英）｜分区｜作者｜描述（中/英）｜试玩｜源码｜收录日期`,
  ``,
  ...works.map((w) => {
    const name = [w.name, w.name_en && w.name_en !== w.name ? `(${w.name_en})` : '']
      .filter(Boolean)
      .join(' ');
    const cat = w.video_only ? `${w.category}/仅视频` : w.category;
    const desc = [clean(w.desc, 200), w.desc_en && w.desc_en !== w.desc ? ` / ${clean(w.desc_en, 200)}` : '']
      .filter(Boolean)
      .join('');
    const links = [
      w.play_url && !w.video_only ? `试玩: ${w.play_url}` : '',
      w.repo_url ? `源码: ${w.repo_url}` : '',
      w.post_url ? `介绍: ${w.post_url}` : '',
    ]
      .filter(Boolean)
      .join(' | ');
    return `## ${w.id}. ${name}\n- 分区: ${cat}  作者: ${w.author || '佚名'}  收录: ${w.added_at || '未知'}\n- 简介: ${desc || '（无）'}\n- 链接: ${links || '（无）'}`;
  }),
].join('\n');

writeFileSync(`${ROOT}public/sitemap.xml`, sitemap, 'utf8');
writeFileSync(`${ROOT}public/llms.txt`, llms, 'utf8');
writeFileSync(`${ROOT}public/llms-full.txt`, full, 'utf8');

console.log(`✅ sitemap.xml（${staticPages.length} 页）→ public/sitemap.xml`);
console.log(`✅ llms.txt → public/llms.txt`);
console.log(`✅ llms-full.txt（${works.length} 部）→ public/llms-full.txt`);

// robots.txt 里的 Sitemap 行与站点地址一致性检查
const robots = readFileSync(`${ROOT}public/robots.txt`, 'utf8');
const inRobots = robots.match(/^Sitemap: (.+)$/m)?.[1];
if (inRobots !== `${SITE}/sitemap.xml`) {
  console.error(`⚠️  robots.txt 的 Sitemap 行（${inRobots}）与本脚本 SITE=${SITE} 不一致，请同步修改`);
  process.exitCode = 1;
}
