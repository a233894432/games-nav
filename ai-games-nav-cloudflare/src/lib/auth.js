// 极简鉴权：HMAC-SHA256 签名的无状态 token，密钥是环境变量 ADMIN_PASSWORD。
// 不存 session 表；改密码即所有已签发的 token 立刻失效。

const enc = new TextEncoder();

function b64url(bytes) {
  const arr = new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64url(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

export const TOKEN_TTL = 12 * 60 * 60; // 12 小时

export async function issueToken(password, ttl = TOKEN_TTL) {
  const payload = b64url(enc.encode(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + ttl })));
  return payload + '.' + b64url(await hmac(password, payload));
}

export async function verifyToken(token, password) {
  if (!token || !password) return false;
  const [payload, sig] = String(token).split('.');
  if (!payload || !sig) return false;
  const expected = b64url(await hmac(password, payload));
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return false;
  try {
    const { exp } = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    return typeof exp === 'number' && exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export function bearer(request) {
  const h = request.headers.get('Authorization') || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

export async function requireAuth(request, env) {
  return verifyToken(bearer(request), env.ADMIN_PASSWORD);
}

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });
}

export const CATEGORIES = ['游戏', '3D 世界', '网页工具', '动画', '仅视频'];
