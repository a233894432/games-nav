# PLAYMORA 宣传 + SEO/GEO 收录计划

> 目标站：https://games.playmora.app/（另含 /models、/cheatsheet）
> 两条主线：**① 让搜索引擎和 AI 看见并收录**（技术 + 内容）；**② 让人进来看**（社区宣传）。
> 建议顺序：先做第 1、2 阶段（收录基建），再做第 3 阶段（宣传引流）——宣传带来的爬虫访问才有东西可爬。

---

## 阶段 1 · 收录基建（1~2 天，一次性做完）

### 1.1 robots.txt（新建 `public/robots.txt`）

明确**允许**所有 AI 爬虫（目标是让 AI 收录，不要误挡）：

```
User-agent: *
Allow: /
Disallow: /admin.html
Disallow: /models-admin.html
Disallow: /api/

Sitemap: https://games.playmora.app/sitemap.xml
```

显式点名主要 AI 爬虫也是允许（部分引擎只认显式规则）：GPTBot、OAI-SearchBot、ChatGPT-User、ClaudeBot、Claude-SearchBot、PerplexityBot、Google-Extended、Applebot-Extended、Bytespider、Meta-ExternalAgent。

### 1.2 sitemap.xml（新增脚本 `scripts/build-sitemap.mjs` + `npm run sitemap`）

- 从 `data/works.json` 生成，收录：`/`、`/models`、`/cheatsheet`，以及阶段 2 产出的每个作品详情页 `/works/<id>/`。
- `<lastmod>` 用同步时间；作品页按各自更新时间。
- 生成到 `public/sitemap.xml`，随静态资源一起部署。
- 做成 build 步骤而不是运行时接口，理由：纯静态、免鉴权、缓存友好。

### 1.3 llms.txt（新建 `public/llms.txt` + `public/llms-full.txt`）

这是「让 AI 收录」的核心交付物，目前完全缺失：

- `llms.txt`：站点是什么、收录规模（479 部 / 304 可玩 / 73 开源 / 287 作者）、三个页面的简介与链接、数据来源（awesome-fable-5.2）、更新频率（每日同步）。
- `llms-full.txt`：全量作品清单（名称、作者、一句话描述、试玩/源码链接），让 AI 一次抓走整个数据集——导航站天然适合这种「被引用」的形态。
- 同样由脚本从 `data/works.json` 生成，加进 `npm run sitemap` 同一条链路。

### 1.4 给 AI 爬虫可读的内容（最关键的架构问题）

现状：作品列表靠前端 `fetch('/api/works')` 渲染，Google 能执行 JS（收录会慢但可行），**AI 爬虫不执行 JS，什么都看不到**。两个方案：

- **方案 A（推荐）**：构建时生成静态作品详情页 `public/works/<id>/index.html`（479 个），每页含完整 SSR 内容 + JSON-LD `VideoGame`/`WebPage` + canonical + 返回列表链接。一次性解决「AI 可见」和「长尾 SEO」（每款游戏名都是可被搜的查询词）。改动点：`build-sitemap.mjs` 顺带生成、首页/列表卡片链接指向详情页、sitemap 收录。
- **方案 B（最小改动）**：只加 `/api/works` 的静态快照 JSON（如 `public/works.json`，已在 llms-full.txt 覆盖）。成本低但没有落地页，SEO 价值小。

### 1.5 搜索引擎站长平台（手动注册，半小时）

| 平台 | 为什么 |
|---|---|
| Google Search Console | 提交 sitemap、看收录与搜索词 |
| Bing Webmaster Tools | **ChatGPT search 的网页索引来自 Bing**，必做；可从 GSC 一键导入 |
| Bing IndexNow | 提交一个 key 文件，内容更新时主动推送（有每日 cron，可在同步后顺手 ping） |
| 百度搜索资源平台 | 中文站必做；普通收录 + sitemap 提交（百度抓取海外站慢，靠推送补偿） |
| Yandex（可选） | 免费，顺带 |

### 1.6 多语言与收录的坑（检查项）

- Worker 按 `Accept-Language` 对同一 URL 返回不同语言内容，但 canonical 固定指向中文版——需要确认响应带 `Vary: Accept-Language`，否则 Google 可能收录到错误语言版本。
- 语言切换目前靠 localStorage，URL 不变 → 搜索引擎只有一个语言版本可收。可接受（zh 是主力），如后续要做英文 SEO，再加 `?lang=en` + `hreflang`。

---

## 阶段 2 · GEO（AI 引用优化，与阶段 1 部分重叠）

AI 助手引用站点时看的不是排名，是**可提取的事实**。导航站的天然优势：清单型、结构化、可验证。

1. **llms.txt / llms-full.txt**（1.3，最高优先级）。
2. **JSON-LD 补齐**：
   - 作品详情页：`VideoGame`（name、author、playMode、url）+ `BreadcrumbList`。
   - 首页已有 WebSite+SearchAction ✓；models 页可加 `ItemList`、cheatsheet 已有 ✓。
3. **事实页自证**：首页 stats 已展示数字 ✓；在 llms.txt 里重复同一口径（与 promo.md 的「479/304/73/287」严格一致，避免 AI 引用时数字打架）。
4. **问答型内容**（第二批，可选）：cheatsheet 已经是「术语→解释」结构，非常适合 AI 检索；后续可加一篇「AI 做游戏现在什么水平」的简短事实页，命中 AI 对话里最常见的提问。
5. **被上游反链**：数据来自 [fengyiqicoder/awesome-fable-5.2](https://github.com/fengyiqicoder/awesome-fable-5.2)，给上游 README 提 PR 加一行「在线浏览：PLAYMORA」——这是最自然的一条外链，也是 AI 了解数据来源时的路径。

---

## 阶段 3 · 社区宣传（上线基建后启动，用 docs/promo.md 的文案）

### 节奏建议

- **首发周**：选 2~3 个最可能给反馈的渠道先发，根据反馈修文案，再扩大。
- **持续期**：每周固定 1~2 个渠道；每次同步有新亮点作品时，挑 1 款做单品宣传（比发全站更有传播力）。

### 渠道清单（按优先级）

**英文社区（目标用户密度最高）**

| 渠道 | 做法 |
|---|---|
| Hacker News（Show HN） | 标题用英文极客版文案「Show HN: 479 AI-generated games you can play in one click」；周二~周四早上（美东）发 |
| Reddit | r/IndieGaming、r/WebGames、r/aigamedev、r/ProceduralGeneration——先看各版规，以「合集分享」口吻发，别发广告腔 |
| X / Twitter | 文案包 Version A；@ 到相关 AI 游戏创作者（287 位作者里找有 X 的） |
| Product Hunt | 等作品页 + 详情页就绪后再上，配 hunters 帮推 |
| Indie Hackers / lobste.rs | 次选 |

**中文社区**

| 渠道 | 做法 |
|---|---|
| 即刻 / 微博 | 文案包直接用，配 1~2 张 GIF |
| V2EX（分享创造节点） | 中文极客版文案 |
| 阮一峰《科技爱好者周刊》 | 在 ruanyf/weekly 仓库提 issue 自荐——被收录后是稳定长尾流量 |
| HelloGitHub | 提交上游 awesome-fable-5.2 或本站 |
| 少数派 / 小众软件 | 投稿「AI 游戏现在能玩到什么程度」长文（公众号文案改写） |
| B 站 / 小红书（可选） | 「我玩了 10 个 AI 做的游戏」体验向内容，比导流帖有效 |

**关系链（零成本高价值）**

- 上游 awesome-fable-5.2 仓库提 PR 反链（同 2.5）。
- 给 gamedev-cheatsheet.com 作者发邮件/issue：速查页给对方导了流，礼貌请求互链。
- 287 位作者逐个通知「你的作品被收录了」——作者自己转发的转化率最高，作品页有作者署名后这条尤其值得做。

---

## 阶段 4 · 度量与迭代

1. **Cloudflare Web Analytics**（免费、无 Cookie）：Worker 注入 snippet，看真实流量来源。不建议上重统计。
2. **GSC / Bing**：每周看一次收录量、曝光查询词——查询词反过来指导 cheat sheet 和宣传选题。
3. **站内点击**：`/api/click` 已有 ✓，宣传期看各分区点击变化验证渠道质量。
4. **里程碑**：
   - [ ] GSC 收录首页 + cheatsheet
   - [ ] 作品详情页开始出现在收录里
   - [ ] 在 ChatGPT/Perplexity 问「AI 做的游戏有哪些」「AI generated games list」能被引用（GEO 的北极星指标）
   - [ ] 任一渠道单帖带来 >500 UV

---

## 执行顺序总览

```
第 1 步  robots.txt + sitemap + llms.txt 脚本      ← 纯新增，无风险
第 2 步  作品详情页静态生成（方案 A）               ← 改动最大，做完再宣传
第 3 步  GSC / Bing / 百度注册 + 提交 sitemap
第 4 步  上游 PR 反链 + 作者通知
第 5 步  Show HN / Reddit / 即刻 首发轮
第 6 步  Cloudflare Web Analytics + 每周复盘
```
