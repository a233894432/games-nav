import { issueToken, json } from '../lib/auth.js';

export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PASSWORD) return json({ error: '服务端未配置 ADMIN_PASSWORD' }, 500);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: '请求体不是合法 JSON' }, 400);
  }
  const password = String(body?.password ?? '');
  if (!password) return json({ error: '请输入密码' }, 400);
  if (password !== env.ADMIN_PASSWORD) return json({ error: '密码不对' }, 401);
  return json({ token: await issueToken(env.ADMIN_PASSWORD), expiresIn: 43200 });
}
