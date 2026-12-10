import { requireAuth, json } from '../lib/auth.js';
import { WRITABLE, normalizeField, validate } from './model-sites.js';

function parseId(params) {
  const id = Number.parseInt(params.id, 10);
  return Number.isFinite(id) ? id : null;
}

/** PUT /api/model-sites/:id —— 局部更新 */
export async function onRequestPut({ request, env, params }) {
  if (!(await requireAuth(request, env))) return json({ error: '需要登录' }, 401);
  const id = parseId(params);
  if (id === null) return json({ error: 'id 不合法' }, 400);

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

  const err = validate({ name: 'x', url: 'https://x.y', ...body });
  if (err) return json({ error: err }, 400);

  sets.push("updated_at = datetime('now')");
  try {
    const res = await env.DB.prepare(`UPDATE model_sites SET ${sets.join(', ')} WHERE id = ?`).bind(...args, id).run();
    if (!res.meta?.changes) return json({ error: '没找到这条站点' }, 404);
    return json({ ok: true, id });
  } catch (e) {
    return json({ error: '更新失败：' + e.message }, 500);
  }
}

/** DELETE /api/model-sites/:id —— 真删 */
export async function onRequestDelete({ request, env, params }) {
  if (!(await requireAuth(request, env))) return json({ error: '需要登录' }, 401);
  const id = parseId(params);
  if (id === null) return json({ error: 'id 不合法' }, 400);
  try {
    const res = await env.DB.prepare('DELETE FROM model_sites WHERE id = ?').bind(id).run();
    if (!res.meta?.changes) return json({ error: '没找到这条站点' }, 404);
    return json({ ok: true, id });
  } catch (e) {
    return json({ error: '删除失败：' + e.message }, 500);
  }
}

/** POST /api/model-sites/:id/click —— 前台邀请链接点击 +1，无需登录 */
export async function onClickPost({ env, params }) {
  const id = parseId(params);
  if (id === null) return json({ error: 'id 不合法' }, 400);
  try {
    const res = await env.DB.prepare(
      'UPDATE model_sites SET clicks = clicks + 1 WHERE id = ? AND published = 1'
    )
      .bind(id)
      .run();
    if (!res.meta?.changes) return json({ error: '没找到' }, 404);
    return json({ ok: true });
  } catch (e) {
    return json({ error: '计数失败：' + e.message }, 500);
  }
}