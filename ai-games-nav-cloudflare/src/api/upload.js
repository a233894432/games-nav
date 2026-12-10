import { requireAuth, json } from '../lib/auth.js';

// 只允许常见图片格式；扩展名由服务端按文件头判定，绝不信任客户端文件名/MIME。
export const ALLOWED = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
export const MAX_BYTES = 5 * 1024 * 1024; // 5MB

/** 按 magic bytes 判断真实类型；不认识就返回 ''。 */
export function sniffType(bytes) {
  const b = bytes;
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
      b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'image/png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'image/gif';
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  return '';
}

/** 对外地址：配了 MEDIA_BASE_URL 就用自定义域名，否则走本站 /media/ 路由。 */
export function publicUrl(env, key) {
  const base = String(env.MEDIA_BASE_URL || '').replace(/\/+$/, '');
  return base ? `${base}/${key}` : `/media/${key}`;
}

/**
 * POST /api/upload  multipart/form-data，字段 file
 * 仅管理员可用（Bearer token）。返回 { url, key, size, type }。
 */
export async function onRequestPost({ request, env }) {
  if (!(await requireAuth(request, env))) return json({ error: '需要登录' }, 401);
  if (!env.MEDIA) return json({ error: '未配置图片存储（R2 绑定 MEDIA）' }, 500);

  let file;
  try {
    const form = await request.formData();
    file = form.get('file');
  } catch {
    return json({ error: '请求体必须是 multipart/form-data' }, 400);
  }
  if (!file || typeof file.arrayBuffer !== 'function') return json({ error: '缺少文件字段 file' }, 400);
  if (file.size > MAX_BYTES) return json({ error: `图片不能超过 ${MAX_BYTES / 1024 / 1024}MB` }, 413);

  const buf = new Uint8Array(await file.arrayBuffer());
  const type = sniffType(buf);
  if (!ALLOWED[type]) return json({ error: '只支持 PNG / JPEG / WEBP / GIF 图片' }, 415);

  const ext = ALLOWED[type];
  const key = `works/${crypto.randomUUID()}.${ext}`;
  try {
    await env.MEDIA.put(key, buf, {
      httpMetadata: { contentType: type, cacheControl: 'public, max-age=31536000, immutable' },
    });
  } catch (e) {
    return json({ error: '上传失败：' + e.message }, 500);
  }
  return json({ ok: true, key, url: publicUrl(env, key), size: buf.length, type }, 201);
}

/**
 * GET /media/<key>  —— 未绑定自定义域名时由 Worker 代理 R2 对象。
 * 只读、公开；带 ETag 与长缓存。
 */
export async function onRequestMediaGet({ request, env, params }) {
  if (!env.MEDIA) return new Response('not found', { status: 404 });
  const key = String(params?.key || '');
  if (!key || key.includes('..') || key.startsWith('/')) return new Response('bad key', { status: 400 });

  const obj = await env.MEDIA.get(key);
  if (!obj) return new Response('not found', { status: 404 });

  const etag = obj.httpEtag;
  if (etag && request.headers.get('if-none-match') === etag) {
    return new Response(null, { status: 304, headers: { etag } });
  }
  const headers = {
    'content-type': obj.httpMetadata?.contentType || 'application/octet-stream',
    'cache-control': obj.httpMetadata?.cacheControl || 'public, max-age=31536000, immutable',
    'access-control-allow-origin': '*',
  };
  if (etag) headers.etag = etag;
  return new Response(obj.body, { headers });
}
