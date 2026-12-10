import { requireAuth, json, CATEGORIES } from '../lib/auth.js';

const SORTS = {
  likes: 'likes DESC, id ASC',
  name: 'name ASC',
  new: 'created_at DESC, id DESC',
  hot: '(clicks_play + clicks_repo + clicks_post) DESC, likes DESC, id ASC',
};

export const WRITABLE = [
  'source_id', 'name', 'name_en', 'desc', 'desc_en', 'play_url', 'repo_url', 'post_url', 'author',
  'category', 'video_only', 'likes', 'preview_gif', 'thumb_url', 'video_url', 'video_duration_s',
  'published', 'manual_override',
];

function str(v, max = 2000) {
  return String(v ?? '').trim().slice(0, max);
}
function int(v, dflt = 0) {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : dflt;
}
function num(v, dflt = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : dflt;
}

export function normalizeField(field, value) {
  switch (field) {
    case 'video_only':
    case 'published':
    case 'manual_override':
      return value ? 1 : 0;
    case 'likes': {
      const n = Number.parseInt(value, 10);
      return Number.isFinite(n) ? Math.max(0, n) : 0;
    }
    case 'source_id': {
      if (value === '' || value === null || value === undefined) return null;
      const n = Number.parseInt(value, 10);
      return Number.isFinite(n) ? n : null;
    }
    case 'video_duration_s':
      return Math.max(0, num(value, 0));
    case 'category':
      return CATEGORIES.includes(String(value)) ? String(value) : '游戏';
    case 'desc':
    case 'desc_en':
      return str(value, 1000);
    case 'name':
      return str(value, 200);
    default:
      return str(value, 800);
  }
}

export function validate(row) {
  if (!row.name) return '名称必填';
  if (!row.video_only && !row.play_url) return '非视频类作品必须填试玩链接';
  for (const f of ['play_url', 'repo_url', 'post_url', 'preview_gif', 'thumb_url', 'video_url']) {
    if (row[f] && !/^(https?:\/\/|\/)/i.test(row[f])) return `${f} 必须是 http(s) 链接或站内路径`;
  }
  return '';
}

/** GET /api/works?q=&cat=&sort=&page=&pageSize=&video=1&all=1 */
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const isAdmin = url.searchParams.get('all') === '1' && (await requireAuth(request, env));

  const q = str(url.searchParams.get('q'), 100);
  const cat = str(url.searchParams.get('cat'), 20);
  const sortKey = str(url.searchParams.get('sort'), 10);
  const sort = SORTS[sortKey] ? sortKey : 'likes';
  const page = Math.max(1, int(url.searchParams.get('page'), 1));
  const pageSize = Math.min(100, Math.max(1, int(url.searchParams.get('pageSize'), 48)));
  const video = url.searchParams.get('video') === '1';
  const repo = url.searchParams.get('repo') === '1';

  const where = [];
  const args = [];
  if (!isAdmin) where.push('published = 1');
  if (!video) where.push('video_only = 0');
  if (repo) where.push("repo_url <> ''");
  if (cat && cat !== '全部' && CATEGORIES.includes(cat)) {
    where.push('category = ?');
    args.push(cat);
  }
  if (q) {
    where.push('(name LIKE ? OR name_en LIKE ? OR desc LIKE ? OR author LIKE ?)');
    const like = `%${q}%`;
    args.push(like, like, like, like);
  }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';

  try {
    const [rows, total] = await Promise.all([
      env.DB.prepare(`SELECT * FROM works ${whereSql} ORDER BY ${SORTS[sort]} LIMIT ? OFFSET ?`)
        .bind(...args, pageSize, (page - 1) * pageSize)
        .all(),
      env.DB.prepare(`SELECT COUNT(*) AS n FROM works ${whereSql}`).bind(...args).first(),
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

/** POST /api/works —— 需要 Bearer token */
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
  row.video_only = row.video_only ?? 0;
  row.published = row.published ?? 1;
  row.likes = row.likes ?? 0;
  row.category = row.category || '游戏';
  // 后台手填的默认锁定，避免被下一次自动同步抹掉
  row.manual_override = row.manual_override ?? 1;

  const err = validate(row);
  if (err) return json({ error: err }, 400);

  const cols = Object.keys(row);
  try {
    const res = await env.DB.prepare(
      `INSERT INTO works (${cols.join(', ')}, created_at, synced_at) VALUES (${cols.map(() => '?').join(', ')}, datetime('now'), datetime('now'))`
    )
      .bind(...cols.map((c) => row[c]))
      .run();
    return json({ ok: true, id: res.meta?.last_row_id ?? null }, 201);
  } catch (e) {
    if (/UNIQUE/i.test(e.message)) return json({ error: 'source_id 已存在，换一个' }, 409);
    return json({ error: '写入失败：' + e.message }, 500);
  }
}
