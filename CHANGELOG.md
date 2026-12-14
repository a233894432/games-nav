# 更新日志

本仓库的变更记录，新条目写在最上面、按日期倒序。每条尽量带上路由、文件和命令，方便日后按关键词（如 `cheatsheet`、`/api/click`、`migrate-`）搜索回查。

## 2026-12-14

### 修复

- 统一公益 Model 站的 canonical 与 Open Graph URL 为 `/models`，与 sitemap 和站内导读保持一致（`public/models.html`）。
- 忽略 `ai-games-nav-cloudflare/.wrangler/` 本地状态目录，并从 Git 跟踪中移除现有运行文件，保留本地文件供 Wrangler 使用。

## 2026-12-11

### 新增

- **SEO / AI 收录基建**：[public/robots.txt](ai-games-nav-cloudflare/public/robots.txt) + [scripts/build-seo.mjs](ai-games-nav-cloudflare/scripts/build-seo.mjs)（`npm run seo`，已并入 `npm run data` 链路）
  - robots.txt：允许全部搜索引擎与 AI 爬虫（GPTBot、ClaudeBot、PerplexityBot 等逐个显式允许），禁 `/admin.html`、`/models-admin.html`、`/api/`、`/media/`
  - `public/sitemap.xml`：首页 + /models + /cheatsheet 三个可索引页
  - `public/llms.txt`：面向 AI 的站点导读，数字口径与 docs/promo.md 一致（479/304/73/287）
  - `public/llms-full.txt`：全量 479 部作品的机器可读清单（名称/作者/描述/试玩/源码），供 AI 一次抓取
  - 脚本自带校验：robots.txt 的 Sitemap 行与生成站点地址不一致时退出码置 1
  - 宣传计划文档：[docs/promotion-seo-plan.md](ai-games-nav-cloudflare/docs/promotion-seo-plan.md)（收录基建 / GEO / 社区宣传 / 度量四阶段）
- **游戏开发术语速查页** `/cheatsheet`：[public/cheatsheet.html](ai-games-nav-cloudflare/public/cheatsheet.html)
  - 收录 39 个游戏开发概念，按 3D 基础 / 游戏手感 / 主循环与时间 / 碰撞与查询 / 游戏系统 / 贴图与材质 / 少画一点 7 章分组
  - 每个概念一张手绘 SVG 示意图 + 一句中文解释，卡片外链 gamedev-cheatsheet.com 原站看实时动画与 prompt
  - 支持关键词搜索、章节筛选（状态写入 hash，如 `/cheatsheet#feel`）、随机打开一个、深浅色主题
  - 纯静态页，无接口、无数据表，不转载原站动画和 prompt 原文
- **生成脚本** [scripts/build-cheatsheet.mjs](ai-games-nav-cloudflare/scripts/build-cheatsheet.mjs) + `npm run cheatsheet`
  - 概念文案、章节划分、39 张缩略图都集中在脚本里；此后改内容跑脚本重新生成，不手改 HTML
- **导航入口**：首页（index.html，含 zh/en/ja/ko/es 五种语言文案）和公益 Model 站（models.html）顶部导航都加了「游戏开发术语」

### 变更

- [public/app.css](ai-games-nav-cloudflare/public/app.css)：新增术语速查页样式（`.gl-*`、章节配色标签、缩略图舞台与悬停缩放）
- [package.json](ai-games-nav-cloudflare/package.json)：新增 `cheatsheet` 脚本
- [CLAUDE.md](ai-games-nav-cloudflare/CLAUDE.md)：补充速查页架构说明与生成命令

## 2026-12-10

### 新增

- 初始化 Cloudflare Workers 版 AI 游戏导航站：Workers + D1 + 静态资源，作品数据从 `awesome-fable-5.2` 同步（`f8e9c87`）
- 作品点击统计与按热度排序：`POST /api/click`、`clicks_*` 列、`sort=hot`（`857e8fe`）
- 公益 Model 站：`model_sites` 表、`/api/model-sites`、前台 `models.html` 与后台 `models-admin.html`（`cf80178`）
- Cloudflare Worker 可观测性日志配置：`observability.logs`（`7e28fcf`）
- `run_worker_first` 配置，让 HTML 请求先经过 Worker 做多语言协商（`10f2ca2`）
- `works` 表新增英文描述字段 `desc_en`，迁移文件 `migrate-desc-en.sql`（`476c317`）
- 基于 R2 的本地图片上传：后台 `POST /api/upload`、`MEDIA` 绑定、`/media/` 代理（`d4f0c91`）

### 维护

- 清理本地开发临时文件与 `.wrangler` 状态数据（`6074cfc`）

---

## 写法约定

```
## YYYY-MM-DD

### 新增 / 变更 / 修复 / 维护

- **一句话标题**：涉及的文件或路由
  - 补充说明（行为、边界、命令）
```

- 同一天多次改动合并在同一个日期下，不重复开小节。
- 纯格式化、依赖升级这类无关行为的改动归到「维护」。
- 数据库结构变更要写明迁移文件（`migrate-*.sql`）和执行方式（local / remote）。
