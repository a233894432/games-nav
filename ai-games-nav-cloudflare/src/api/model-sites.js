import { requireAuth, json } from '../lib/auth.js';

const SORTS = {
  new: 'sort_order ASC, id DESC',
  clicks: 'clicks DESC, id ASC',
  name: 'name ASC',
};

export const WRITABLE = [
  'name', 'url', 'home_url', 'provider', 'desc', 'tags', 'note', 'sort_order', 'published',
];

function str(v, max = 500) {
  return String(v ?? '').trim().slice(0, max);
}
function int(v, dflt = 0) {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : dflt;
}

export function normalizeField(field, value) {
  switch (field) {
    case 'published':
      return value ? 1 : 0;
    case 'sort_order':
      return int(value, 0);
    case 'name':
      return str(value, 120);
    case 'desc':
      return str(value, 1000);
    case 'note':
      return str(value, 300);
    case 'tags':
      return str(value, 200);
    case 'url':
    case 'home_url':
      return str(value, 800);
    default:
      return str(value, 200);
  }
}

export function validate(row) {
  if (!row.name) return '名称必填';
  if (!row.url) return '邀请链接必填';
  for (const f of ['url', 'home_url']) {
    if (row[f] && !/^https?:\/\/[^\s]+$/i.test(row[f])) {
      return (f === 'url' ? '邀请链接' : '站点主页') + '必须是 http(s) 地址';
    }
  }
  return '';
}

/** GET /api/model-sites?q=&sort=new|clicks|name&all=1&page=&pageSize= */
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const isAdmin = url.searchParams.get('all') === '1' && (await requireAuth(request, env));

  const q = str(url.searchParams.get('q'), 100);
  const sortKey = str(url.searchParams.get('sort'), 10);
  const sort = SORTS[sortKey] ? sortKey : 'new';
  const page = Math.max(1, int(url.searchParams.get('page'), 1));
  const pageSize = Math.min(500, Math.max(1, int(url.searchParams.get('pageSize'), 100)));

  const where = [];
  const args = [];
  if (!isAdmin) where.push('published = 1');
  if (q) {
    where.push('(name LIKE ? OR desc LIKE ? OR provider LIKE ? OR tags LIKE ?)');
    const like = `%${q}%`;
    args.push(like, like, like, like);
  }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';

  try {
    const [rows, total] = await Promise.all([
      env.DB.prepare(`SELECT * FROM model_sites ${whereSql} ORDER BY ${SORTS[sort]} LIMIT ? OFFSET ?`)
        .bind(...args, pageSize, (page - 1) * pageSize)
        .all(),
      env.DB.prepare(`SELECT COUNT(*) AS n FROM model_sites ${whereSql}`).bind(...args).first(),
    ]);
    const totalCount = total?.n ?? 0;
    return json({
      items: rows.results ?? [],
      total: totalCount,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    });
  } catch (e) {
    return json({ error: '查询失败：' + e.message }, 500);
  }
}

/** POST /api/model-sites —— 需要 Bearer token */
export async function onRequestPost({ request, env }) {
  if (!(await requireAuth(request, env))) return json({ error: '需要登录' }, 401);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: '请求体不是合法 JSON' }, 400);
  }

  const row = {};
  for (const f of WRITABLE) if (Object.prototype.hasOwnProperty.call(body, f)) row[f] = normalizeField(f, body[f]);
  row.name = row.name || '';
  row.url = row.url || '';
  row.published = row.published ?? 1;
  row.sort_order = row.sort_order ?? 0;

  const err = validate(row);
  if (err) return json({ error: err }, 400);

  const cols = Object.keys(row);
  try {
    const res = await env.DB.prepare(
      `INSERT INTO model_sites (${cols.join(', ')}, created_at) VALUES (${cols.map(() => '?').join(', ')}, datetime('now'))`
    )
      .bind(...cols.map((c) => row[c]))
      .run();
    return json({ ok: true, id: res.meta?.last_row_id ?? null }, 201);
  } catch (e) {
    return json({ error: '写入失败：' + e.message }, 500);
  }
}