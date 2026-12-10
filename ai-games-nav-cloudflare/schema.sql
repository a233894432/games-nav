-- AI 游戏导航站 · D1 表结构（v2：带预览媒体 + 同步字段）
DROP TABLE IF EXISTS works;

CREATE TABLE works (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id         INTEGER UNIQUE,              -- 源仓库 works.json 里的 id，同步的唯一键
  name              TEXT    NOT NULL,
  name_en           TEXT    DEFAULT '',
  desc              TEXT    DEFAULT '',         -- 中文描述（description_zh）
  desc_en           TEXT    DEFAULT '',         -- 英文描述（description）
  play_url          TEXT    DEFAULT '',
  repo_url          TEXT    DEFAULT '',
  post_url          TEXT    DEFAULT '',
  author            TEXT    DEFAULT '',
  category          TEXT    NOT NULL DEFAULT '游戏',
  video_only        INTEGER NOT NULL DEFAULT 0,
  likes             INTEGER NOT NULL DEFAULT 0,
  -- 媒体
  preview_gif       TEXT    DEFAULT '',          -- 动图原始地址（works.json 的 preview 字段）
  thumb_url         TEXT    DEFAULT '',          -- 静态首帧（构建时从 GIF 抽的 webp）
  video_url         TEXT    DEFAULT '',          -- works.json 的 videos[0].url
  video_duration_s  REAL    NOT NULL DEFAULT 0,  -- videos[0].duration_s
  -- 点击统计（前台上报，同步任务不覆盖）
  clicks_play       INTEGER NOT NULL DEFAULT 0,  -- 试玩/观看按钮
  clicks_repo       INTEGER NOT NULL DEFAULT 0,  -- 源码按钮
  clicks_post       INTEGER NOT NULL DEFAULT 0,  -- 原帖按钮
  -- 状态
  published         INTEGER NOT NULL DEFAULT 1,
  manual_override   INTEGER NOT NULL DEFAULT 0,  -- 1 = 手工改过，同步时不覆盖正文
  added_at          TEXT    DEFAULT '',          -- 源清单标注的收录日期
  created_at        TEXT    NOT NULL DEFAULT (datetime('now')),
  synced_at         TEXT    DEFAULT ''
);

CREATE INDEX idx_works_pub_cat  ON works(published, category);
CREATE INDEX idx_works_likes    ON works(published, likes DESC);
CREATE INDEX idx_works_created  ON works(published, created_at DESC);
CREATE INDEX idx_works_source   ON works(source_id);

-- 公益 Model 站（后台手工维护，无上游同步）
DROP TABLE IF EXISTS model_sites;

CREATE TABLE model_sites (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  url         TEXT    NOT NULL DEFAULT '',      -- 邀请链接
  home_url    TEXT    DEFAULT '',               -- 站点主页（可选）
  provider    TEXT    DEFAULT '',               -- 运营方/社区
  desc        TEXT    DEFAULT '',
  tags        TEXT    DEFAULT '',               -- 逗号分隔，前台拆开显示
  note        TEXT    DEFAULT '',               -- 邀请说明/额度提示
  clicks      INTEGER NOT NULL DEFAULT 0,
  sort_order  INTEGER NOT NULL DEFAULT 0,       -- 越小越靠前
  published   INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    DEFAULT ''
);

CREATE INDEX idx_model_sites_pub ON model_sites(published, sort_order, id);
