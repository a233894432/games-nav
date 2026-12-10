import { json } from './lib/auth.js';
import * as works from './api/works.js';
import * as workId from './api/work-id.js';
import * as login from './api/login.js';
import * as stats from './api/stats.js';
import * as sync from './api/sync.js';
import * as click from './api/click.js';
import * as modelSites from './api/model-sites.js';
import * as modelSiteId from './api/model-site-id.js';
import { syncWorks, fetchWorks, DEFAULT_SOURCES } from './lib/sync.js';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
  'access-control-allow-headers': 'Authorization,Content-Type',
  'access-control-max-age': '86400',
};

function withCors(res) {
  if (!res || !res.headers) return res;
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) h.set(k, v);
  return new Response(res.body, { status: res.status, headers: h });
}

async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method;

  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

  if (path === '/api/works') {
    if (method === 'GET') return works.onRequestGet({ request, env });
    if (method === 'POST') return works.onRequestPost({ request, env });
    return json({ error: '方法不允许' }, 405);
  }
  const m = path.match(/^\/api\/works\/(\d+)$/);
  if (m) {
    const params = { id: m[1] };
    if (method === 'PUT') return workId.onRequestPut({ request, env, params });
    if (method === 'DELETE') return workId.onRequestDelete({ request, env, params });
    if (method === 'GET') {
      const row = await env.DB.prepare('SELECT * FROM works WHERE id = ?').bind(Number(m[1])).first();
      return row ? json(row) : json({ error: '没找到' }, 404);
    }
    return json({ error: '方法不允许' }, 405);
  }
  if (path === '/api/model-sites') {
    if (method === 'GET') return modelSites.onRequestGet({ request, env });
    if (method === 'POST') return modelSites.onRequestPost({ request, env });
    return json({ error: '方法不允许' }, 405);
  }
  const mc = path.match(/^\/api\/model-sites\/(\d+)\/click$/);
  if (mc && method === 'POST') return modelSiteId.onClickPost({ env, params: { id: mc[1] } });
  const ms = path.match(/^\/api\/model-sites\/(\d+)$/);
  if (ms) {
    const params = { id: ms[1] };
    if (method === 'PUT') return modelSiteId.onRequestPut({ request, env, params });
    if (method === 'DELETE') return modelSiteId.onRequestDelete({ request, env, params });
    return json({ error: '方法不允许' }, 405);
  }
  if (path === '/api/login' && method === 'POST') return login.onRequestPost({ request, env });
  if (path === '/api/stats' && method === 'GET') return stats.onRequestGet({ request, env });
  if (path === '/api/sync' && method === 'POST') return sync.onRequestPost({ request, env });
  if (path === '/api/click' && method === 'POST') return click.onRequestPost({ request, env });
  if (path === '/api/health') return json({ ok: true, at: new Date().toISOString() });

  return json({ error: '接口不存在', path }, 404);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return withCors(await route(request, env));
      } catch (e) {
        return withCors(json({ error: '服务端异常：' + e.message }, 500));
      }
    }
    // 静态资源交给 assets
    return env.ASSETS.fetch(request);
  },

  // Cloudflare Cron Triggers 入口：每天跑一次同步
  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      (async () => {
        const sources = env.WORKS_URL ? [env.WORKS_URL, ...DEFAULT_SOURCES] : DEFAULT_SOURCES;
        try {
          const { works: rawWorks, source } = await fetchWorks(fetch, sources);
          const report = await syncWorks(env.DB, rawWorks, { gifBase: env.GIF_BASE });
          console.log('[cron] sync ok', JSON.stringify({ source, ...report }));
        } catch (e) {
          console.error('[cron] sync failed', e.message);
          throw e;
        }
      })()
    );
  },
};
