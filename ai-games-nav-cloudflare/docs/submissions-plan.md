# 用户投稿 + 后台审核 · 方案规划

> 状态：规划中（P1 未实现）
> 目标：普通用户无需登录即可提交作品，管理员在后台审核，通过后展示在前台。

## 总体思路

投稿与作品表分离，做成一条审核流水线，不碰现有的上游同步逻辑：

```
普通用户 → POST /api/submissions（无需登录）→ submissions 表(status=pending)
                                                      ↓
                              admin 后台审核（通过 / 拒绝 / 改完再通过）
                                                      ↓
                                     通过 → 写入 works 表 → 前台展示
```

关键原则：**投稿永远不直接进 `works`**，只有审核通过才写入。即使被灌垃圾，最坏情况也只是后台多几条待审记录，不会污染前台。

## 1. 数据模型（新表，不动 works）

新增 `migrate-submissions.sql`：

```sql
CREATE TABLE submissions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  kind          TEXT NOT NULL DEFAULT 'work',   -- work | model_site（以后复用）
  name          TEXT NOT NULL,
  name_en       TEXT DEFAULT '',
  desc          TEXT DEFAULT '',
  play_url      TEXT DEFAULT '',
  repo_url      TEXT DEFAULT '',
  post_url      TEXT DEFAULT '',
  author        TEXT DEFAULT '',
  category      TEXT DEFAULT '游戏',
  video_only    INTEGER NOT NULL DEFAULT 0,
  preview_gif   TEXT DEFAULT '',
  thumb_url     TEXT DEFAULT '',
  video_url     TEXT DEFAULT '',
  contact       TEXT DEFAULT '',                -- 可选：投稿人邮箱/主页，便于有问题时联系
  status        TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected
  reject_reason TEXT DEFAULT '',
  work_id       INTEGER,                        -- 通过后关联的作品 id
  ip_hash       TEXT DEFAULT '',                -- 只存哈希，用于限流，不留原始 IP
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  reviewed_at   TEXT DEFAULT ''
);

CREATE INDEX idx_submissions_status ON submissions(status, created_at DESC);
```

## 2. 接口

| 方法 | ��径 | 权限 | 说明 |
|---|---|---|---|
| POST | `/api/submissions` | 公开 | 创建投稿，校验 + 防滥用后入库为 `pending` |
| GET | `/api/submissions?status=pending` | 管理员 | 审核列表（分页） |
| PUT | `/api/submissions/:id` | 管理员 | 通过 / 拒绝；可通过时顺带修改字段 |
| DELETE | `/api/submissions/:id` | 管理员 | 删除垃圾投稿 |

实现要点：

- 校验复用 [works.js](../src/api/works.js) 的 `normalizeField()` / `validate()`，口径不分叉。
- 审核通过时写入 `works`：`source_id = NULL`、`published = 1`、`manual_override = 1`，并回填 `submissions.work_id`。
  `manual_override = 1` 保证每日同步不会覆盖用户提交的内容。
- 「插 works + 更新 submission」用 `db.batch()` 放进同一批次，避免半成功。
- 路由注册在 [src/index.js](../src/index.js) 的 `route()` 中，与现有 `/api/*` 一致。

## 3. 前端

- **投稿页** `public/submit.html`：复用后台表单样式，字段精简——名称、描述、试玩/源码链接、作者、分区、可选动图/缩略图、联系方式。提交成功后提示「已收到，审核后上架」。
- **后台审核**：在 [admin.html](../public/admin.html) 增加「投稿审核」区块，或单独 `submissions-admin.html`（与 models-admin 一样共用 `nav_admin_token`）。每条显示预览图、字段、通过/拒绝/删除按钮，通过前可先编辑；顶部显示待审数量。
- **入口**：前台 [index.html](../public/index.html) 加「提交作品」按钮。

## 4. 防滥用（无登录的核心代价）

从便宜到贵分层：

1. **审核队列本身**就是第一道防线（不自动上架）。
2. **Cloudflare Turnstile**（免费）：投稿页放 widget，服务端调用 `siteverify` 校验。需要 `TURNSTILE_SECRET`（secret）与 site key（前端可公开）。
3. **蜜罐字段 + 最短停留时间**：表单里藏一个不可见 input，填了就直接丢弃。
4. **D1 限流**：按 `CF-Connecting-IP` 哈希统计近 1 小时/1 天的投稿数，超限返回 429；不存原始 IP。
5. **字段限制**：长度上限、只允许 `http(s)` 链接（现有 validate 已做）、不渲染任何用户 HTML。
6. 可选：Cloudflare WAF 的 rate limiting 规则作为最外层。

## 4.5 本地图片上传（仅 admin，先做）

需求：后台可以上传本地图片作为作品缩略图，而不是只填 URL。

### 存哪里：R2

| 方案 | 结论 |
|---|---|
| **R2**（对象存储） | ✅ 推荐。二进制友好、便宜、出网流量免费额度高，可对外公开访问 |
| Worker 静态资源（`public/`） | ❌ 属于部署产物，每传一张图都要重新 deploy |
| D1 | ❌ 不是存 blob 的地方 |
| KV | ❌ 单值上限 25MB 且为文本友好设计，还要 base64 膨胀，无法直接当图片服务 |

### 配置

```bash
npx wrangler r2 bucket create ai-games-nav-media
```

`wrangler.toml`：

```toml
[[r2_buckets]]
binding = "MEDIA"
bucket_name = "ai-games-nav-media"
```

对外访问有两种方式：

1. **自定义域名 + 缓存规则**（推荐，生产用）：给桶绑 `media.<你的域名>`，图片由 R2 直接出，不占 Worker 请求。
2. **Worker 路由**（先跑起来最省事）：在 `src/index.js` 加 `GET /media/*`，从 `env.MEDIA` 读对象返回。仍然只有 Worker 一处部署，但每张图都会经过 Worker。

> `r2.dev` 公共地址只适合临时调试，有速率限制，不建议线上用。

### 接口与流程

- `POST /api/upload`（需要 Bearer token，admin 专用）
  - `multipart/form-data`，字段 `file`
  - 校验：白名单 `image/png|jpeg|webp|gif`、大小上限（如 5MB）、按 MIME 决定扩展名（不信文件名）
  - key 形如 `works/<uuid>.<ext>`，`env.MEDIA.put(key, body, { httpMetadata: { contentType } })`
  - 返回 `{ url: 'https://media.example.com/works/xxx.webp' }`
- 后台 [admin.html](../public/admin.html)：缩略图字段旁加「上传本地图片」按钮，文件选择后先调上传接口，再把返回的 URL 填进 `thumb_url`（现在是纯文本输入框，兼容原有手填 URL）。
- 前台无需改动：`thumb_url` 本来就是全字段透传。

### 安全要点

- 仅 admin 可传（`requireAuth`）。
- 服务端校验 MIME 与文件头 magic bytes，大小上限，错误信息不回显。
- key 用随机 UUID，不用用户文件名，避免路径穿越和覆盖。
- GET 公开读时设置 `cache-control` 与 ETag。

## 5. 分阶段落地

- **P1（最小可用）**：submissions 表 + 公开 POST（蜜罐 + 限流）+ 后台审核 UI。不做 Turnstile。
- **P1.5（admin 图片上传）**：R2 桶 + `POST /api/upload` + 后台缩略图上传按钮（见 4.5）。仅 admin。
- **P2**：接入 Turnstile，完成投稿页。
- **P3**：拒绝原因展示、待审数徽标、Model 站投稿（`kind` 已预留）、R2 存用户上传缩略图。

## 6. 待定项

1. **图片**：admin 端支持本地图片上传到 R2（见 4.5）；普通用户投稿仍只收 URL，投稿人上传留到以后。
2. **通过后是否自动上架**：建议「通过即上架」；如需二次确认可做成「通过 → 仍下架，手动上架」。
3. **投稿人反馈**：无登录无法查询自己的投稿。可选：提交后返回回执码，另做按回执码查询状态的页面（建议 P3）。
4. **公益 Model 站投稿**：表里预留 `kind`，接口与审核 UI 可共用，但字段不同，需单独表单。
