import { json } from '../lib/auth.js';

/** GET /api/stats —— 全站统计（顶部数字 + 分区 chip 计数） */
export async function onRequestGet({ env }) {
  try {
    const [cat, agg] = await Promise.all([
      env.DB.prepare('SELECT category, COUNT(*) AS n FROM works WHERE published = 1 GROUP BY category').all(),
      env.DB.prepare(
        `SELECT COUNT(*) AS total,
                SUM(CASE WHEN video_only = 0 THEN 1 ELSE 0 END) AS live,
                SUM(CASE WHEN video_only = 1 THEN 1 ELSE 0 END) AS video,
                SUM(CASE WHEN repo_url <> '' THEN 1 ELSE 0 END) AS with_repo,
                COUNT(DISTINCT LOWER(author)) AS authors,
                SUM(CASE WHEN published = 1 THEN 1 ELSE 0 END) AS published,
                SUM(clicks_play + clicks_repo + clicks_post) AS clicks
         FROM works`
      ).first(),
    ]);
    return json({
      byCategory: Object.fromEntries((cat.results ?? []).map((r) => [r.category, r.n])),
      total: agg?.total ?? 0,
      live: agg?.live ?? 0,
      video: agg?.video ?? 0,
      withRepo: agg?.with_repo ?? 0,
      authors: agg?.authors ?? 0,
      published: agg?.published ?? 0,
      clicks: agg?.clicks ?? 0,
    });
  } catch (e) {
    return json({ error: '统计失败：' + e.message }, 500);
  }
}
