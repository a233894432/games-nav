# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概览

AI 游戏导航站：Cloudflare Workers + D1 + 静态资源。数据来自开源清单 [fengyiqicoder/awesome-fable-5.2](https://github.com/fengyiqicoder/awesome-fable-5.2) 的 `works.json`，通过定时 Cron 同步进 D1，前端 `/` 展示、`/admin.html` 后台管理。纯原生 JS，无框架、无构建步骤。

## 常用命令

所有命令在 `ai-games-nav-cloudflare/` 目录下执行（Node ≥ 22，测试用 `node:sqlite`）。

```bash
npm run dev              # 本地开发 :8788（wrangler dev）
npm run dev:scheduled    # 带 --test-scheduled，可手动触发 cron
npm test                 # = test:api + test:sync + test:route（全部测试）
npm run test:api         # 只跑接口层测试
npm run test:sync        # 只跑同步逻辑测试
npm run test:route       # 只跑路由/多语言协商测试
npm run data             # 从 data/raw_works.json 重新生成 data/works.json
npm run cheatsheet       # 生成 public/cheatsheet.html（术语速查页，含 39 张 SVG 示意图）
npm run seo              # 生成 public/sitemap.xml、llms.txt、llms-full.txt（收录基建，数据变更后重跑）
npm run seed             # 生成 seed.sql 并导入本地 D1
npm run seed:remote      # 同上，导入远程 D1
npm run db:clicks        # 已有库补点击统计列（本地）
npm run db:clicks:remote # 同上（远程）
npm run db:models        # 已有库补公益 Model 站表（本地）
npm run db:models:remote # 同上（远程）
npx wrangler d1 execute ai_games_nav --local --file=./migrate-desc-en.sql  # 补英文描述列（再加 --remote 跑线上）
npm run deploy           # wrangler deploy

# 图片上传用的 R2 桶（只需建一次）
npx wrangler r2 bucket create ai-games-nav-media
```

本地环境变量（`ADMIN_PASSWORD`）放在 `.dev.vars`（参考 `.dev.vars.example`）；线上用 `npx wrangler secret put ADMIN_PASSWORD`。

## 架构与数据流

```
raw_works.json ──build-data.mjs──▶ data/works.json ──build-seed.mjs──▶ seed.sql ──▶ D1
上游 GitHub works.json ──Cron(每天 04:00 UTC)/POST /api/sync──▶ lib/sync.js ──▶ D1
```

- **入口** [src/index.js](src/index.js)：手写路由（非 Pages Functions）。`/api/*` 走 `route()` 并统一加 CORS，其余请求交给 `ASSETS` 静态资源绑定。`scheduled()` 是 Cron 入口，与 `/api/sync` 共用 `lib/sync.js`。
- **API 处理函数** 在 [src/api/](src/api/)，每个文件导出 `onRequestGet/Post/Put/Delete({ request, env, params })`，签名刻意对齐 Cloudflare Pages Functions 风格。新增路由需同时改 `src/index.js` 的 `route()`。
- **鉴权** [src/lib/auth.js](src/lib/auth.js)：无状态 HMAC-SHA256 token，密钥就是 `ADMIN_PASSWORD`（改密码即吊销全部 token）；`requireAuth(request, env)` 校验 `Authorization: Bearer`。
- **字段归一化** [src/lib/normalize.js](src/lib/normalize.js) 是构建脚本和线上同步共用的唯一口径（分区映射、只取首个 URL、GIF→webp 缩略图路径）。改字段规则只改这里，构建与同步自动一致。
- **前端** [public/index.html](public/index.html) 双模式：若存在 `window.__WORKS__`（单文件预览版）就用内联数据，否则 `fetch('/api/works')` 分页拉取；[public/admin.html](public/admin.html) 用 `sessionStorage` 存 token 调管理接口。
- **点击统计** [src/api/click.js](src/api/click.js)：无鉴权的 `POST /api/click`（`{id, kind: play|repo|post}`）直接给 `works` 的 `clicks_*` 列 +1，仅统计上架作品。前端用 `sendBeacon` 上报并按「作品+类型」同页去重；`sort=hot` 按点击总量排序。计数列不在同步字段内，定时任务不会覆盖。
- **本地图片上传** [src/api/upload.js](src/api/upload.js)：admin 专用 `POST /api/upload`（Bearer token，multipart `file`）写入 R2 绑定 `MEDIA`，服务端按 magic bytes 判定类型、限 5MB、key 用 `works/<uuid>.<ext>`。对外地址由 `MEDIA_BASE_URL` 决定，未配置时走 Worker 的 `GET /media/<key>` 代理。后台 [public/admin.html](public/admin.html) 缩略图字段旁有「上传图片」按钮，上传后把 URL 填进 `thumb_url`。
- **游戏开发术语速查** [public/cheatsheet.html](public/cheatsheet.html)：纯静态页，39 个游戏开发概念分 7 章做成中文索引卡片，每张卡片配一张手绘 SVG 示意图，支持搜索与章节筛选（`#feel` 这类 hash 记录状态），卡片直接外链 gamedev-cheatsheet.com 原站看动画与 prompt。本站不转载其动画和 prompt 原文，无接口、无数据表。页面由 [scripts/build-cheatsheet.mjs](scripts/build-cheatsheet.mjs) 生成：概念文案、章节、39 张缩略图都在这个脚本里，改完跑 `npm run cheatsheet`，不要直接手改 HTML。
- **公益 Model 站** 独立于作品同步体系，纯后台手工维护：表 `model_sites`（邀请链接、运营方、标签、说明、排序、点击数），接口 [src/api/model-sites.js](src/api/model-sites.js) 与 [src/api/model-site-id.js](src/api/model-site-id.js)，前台 [public/models.html](public/models.html)、管理页 [public/models-admin.html](public/models-admin.html)。两个后台页共用 [public/admin.css](public/admin.css) 和同一个 `sessionStorage` token 键 `nav_admin_token`，登录状态互通。
- **SEO / AI 收录** [public/robots.txt](public/robots.txt)（允许全部 AI 爬虫，禁 admin/api/media）+ [scripts/build-seo.mjs](scripts/build-seo.mjs)：从 `data/works.json` 生成 `public/sitemap.xml`、`public/llms.txt`（AI 导读）与 `public/llms-full.txt`（全量作品清单，AI 引用的主要数据源）。数字口径与 [docs/promo.md](docs/promo.md) 一致（479/304/73/287）。数据变更后随 `npm run data` 自动重跑；脚本会校验 robots.txt 的 Sitemap 行与站点地址一致。

## 同步语义（改 `lib/sync.js` 前必读）

以 `source_id` 为唯一键的幂等合并，规则见 [src/lib/sync.js](src/lib/sync.js) 顶部注释：
1. 不存在则插入；已存在只在字段有差异时 UPDATE（二次同步应为 0 改动）。
2. `manual_override=1`（后台改过的行）只同步 `METRIC_FIELDS`（热度/媒体），正文类字段不动；手工新增（`source_id IS NULL`）的行完全不动。
3. 源里消失的行 → `published=0` 下架，**绝不物理删除**；回归后自动重新上架。
4. D1 无事务 API，写入用 `db.batch()`（每 100 条一批）保证原子性。

## 注意

- 变更记录写在仓库根目录 [CHANGELOG.md](../CHANGELOG.md)，按日期倒序，新条目在最上面。功能、路由、表结构或构建命令改动后顺手补一条（带文件路径或迁移文件名，方便回查）。
- `schema.sql` 以 `DROP TABLE IF EXISTS works` / `model_sites` 开头——`npm run db:schema` 会清空这两张表，慎用于远程。已有库的结构变更走单独迁移文件（`migrate-clicks.sql`、`migrate-models.sql`），不要重跑 schema。
- `data/works.json`、`seed.sql`、`public/thumbs/*.webp` 是生成产物；数据或归一化规则变更后需重跑 `npm run data && npm run seed`。
- `npm test` 断言了基于当前 seed 的精确条数（如 total=479 / live=304）；改动 `data/works.json` 后这些断言需同步更新。
- `scripts/d1-shim.mjs` 用 `node:sqlite` 模拟 D1 的最小 API，测试不依赖 wrangler 或 Miniflare。
- `scripts/build-preview.mjs` 生成离线单文件 HTML，依赖系统 `convert`（ImageMagick）转缩略图。
- `package.json` 里的 `sync:remote` 脚本指向的 `scripts/sync-remote.mjs` 当前不存在。