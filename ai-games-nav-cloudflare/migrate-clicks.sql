-- 给已有库增加点击统计列（新库直接跑 schema.sql 即可，不需要这个文件）
-- 用法：
--   npx wrangler d1 execute ai_games_nav --local  --file=./migrate-clicks.sql
--   npx wrangler d1 execute ai_games_nav --remote --file=./migrate-clicks.sql
-- 注意：每列只能加一次，重复执行会报 duplicate column，属正常。

ALTER TABLE works ADD COLUMN clicks_play INTEGER NOT NULL DEFAULT 0;
ALTER TABLE works ADD COLUMN clicks_repo INTEGER NOT NULL DEFAULT 0;
ALTER TABLE works ADD COLUMN clicks_post INTEGER NOT NULL DEFAULT 0;