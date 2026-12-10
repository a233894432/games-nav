import { json } from '../lib/auth.js';

// 点击类型 → 计数列。列名来自白名单常量，不存在拼接注入。
const KINDS = { play: 'clicks_play', repo: 'clicks_repo', post: 'clicks_post' };

/** POST /api/click  body: { id, kind } —— 前台埋点，无需登录 */
export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: '请求体不是合法 JSON' }, 400);
  }

  const col = KINDS[body?.kind];
  const id = Number.parseInt(body?.id, 10);
  if (!col || !Number.isFinite(id)) return json({ error: '参数不合法' }, 400);

  try {
    // 只统计上架作品；下架/不存在的 id 不计数
    const res = await env.DB.prepare(
      `UPDATE works SET ${col} = ${col} + 1 WHERE id = ? AND published = 1`
    )
      .bind(id)
      .run();
    if (!res.meta?.changes) return json({ error: '没找到' }, 404);
    return json({ ok: true });
  } catch (e) {
    return json({ error: '计数失败：' + e.message }, 500);
  }
}