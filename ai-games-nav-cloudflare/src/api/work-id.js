import { requireAuth, json } from '../lib/auth.js';
import { WRITABLE, normalizeField, validate } from './works.js';

/** PUT /api/works/:id —— 局部更新；改过就自动打上 manual_override */
export async function onRequestPut({ request, env, params }) {
  if (!(await requireAuth(request, env))) return json({ error: '需要登录' }, 401);
  const id = Number.parseInt(params.id, 10);
  if (!Number.isFinite(id)) return json({ error: 'id 不合法' }, 400);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: '请求体不是合法 JSON' }, 400);
  }

  const sets = [];
  const args = [];
  for (const f of WRITABLE) {
    if (Object.prototype.hasOwnProperty.call(body, f)) {
      sets.push(`${f} = ?`);
      args.push(normalizeField(f, body[f]));
    }
  }
  if (!sets.length) return json({ error: '没有要更新的字段' }, 400);
  if (body.manual_override === undefined) sets.push('manual_override = 1');

  const err = validate({ name: 'x', video_only: 0, play_url: 'https://x.y', ...body });
  if (err) return json({ error: err }, 400);

  try {
    const res = await env.DB.prepare(`UPDATE works SET ${sets.join(', ')} WHERE id = ?`).bind(...args, id).run();
    if (!res.meta?.changes) return json({ error: '没找到这条作品' }, 404);
    return json({ ok: true, id });
  } catch (e) {
    return json({ error: '更新失败：' + e.message }, 500);
  }
}

/** DELETE /api/works/:id —— 真删；想保留下架就用 PUT published=0 */
export async function onRequestDelete({ request, env, params }) {
  if (!(await requireAuth(request, env))) return json({ error: '需要登录' }, 401);
  const id = Number.parseInt(params.id, 10);
  if (!Number.isFinite(id)) return json({ error: 'id 不合法' }, 400);
  try {
    const res = await env.DB.prepare('DELETE FROM works WHERE id = ?').bind(id).run();
    if (!res.meta?.changes) return json({ error: '没找到这条作品' }, 404);
    return json({ ok: true, id });
  } catch (e) {
    return json({ error: '删除失败：' + e.message }, 500);
  }
}
