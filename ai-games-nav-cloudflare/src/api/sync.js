import { requireAuth, json } from '../lib/auth.js';
import { syncWorks, fetchWorks, DEFAULT_SOURCES } from '../lib/sync.js';

/**
 * POST /api/sync —— 手动触发同步（定时任务也走这一套逻辑）
 * 需要 Authorization: Bearer <ADMIN_PASSWORD>
 * 可选 ?dry=1 只算不写
 */
export async function onRequestPost({ request, env }) {
  if (!(await requireAuth(request, env))) return json({ error: '需要登录' }, 401);
  const dryRun = new URL(request.url).searchParams.get('dry') === '1';
  const sources = env.WORKS_URL ? [env.WORKS_URL, ...DEFAULT_SOURCES] : DEFAULT_SOURCES;
  try {
    const { works, source } = await fetchWorks(fetch, sources);
    const report = await syncWorks(env.DB, works, { dryRun, gifBase: env.GIF_BASE });
    return json({ ok: true, source, ...report });
  } catch (e) {
    return json({ ok: false, error: e.message }, 502);
  }
}
