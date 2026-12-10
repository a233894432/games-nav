-- 给已有库增加英文描述列（新库直接跑 schema.sql 即可，不需要这个文件）
-- 用法：
--   npx wrangler d1 execute ai_games_nav --local  --file=./migrate-desc-en.sql
--   npx wrangler d1 execute ai_games_nav --remote --file=./migrate-desc-en.sql
-- 注意：每列只能加一次，重复执行会报 duplicate column，属正常。
-- 加完后跑一次同步（后台「立即同步源仓库」或 POST /api/sync）即可回填 desc_en。

ALTER TABLE works ADD COLUMN desc_en TEXT DEFAULT '';