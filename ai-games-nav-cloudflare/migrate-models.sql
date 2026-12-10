-- 给已有库增加「公益 Model 站」表（不删除 works，可反复执行）
-- 用法：
--   npx wrangler d1 execute ai_games_nav --local  --file=./migrate-models.sql
--   npx wrangler d1 execute ai_games_nav --remote --file=./migrate-models.sql

CREATE TABLE IF NOT EXISTS model_sites (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  url         TEXT    NOT NULL DEFAULT '',
  home_url    TEXT    DEFAULT '',
  provider    TEXT    DEFAULT '',
  desc        TEXT    DEFAULT '',
  tags        TEXT    DEFAULT '',
  note        TEXT    DEFAULT '',
  clicks      INTEGER NOT NULL DEFAULT 0,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  published   INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_model_sites_pub ON model_sites(published, sort_order, id);