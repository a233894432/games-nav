import { json } from './lib/auth.js';
import * as works from './api/works.js';
import * as workId from './api/work-id.js';
import * as login from './api/login.js';
import * as stats from './api/stats.js';
import * as sync from './api/sync.js';
import * as click from './api/click.js';
import * as modelSites from './api/model-sites.js';
import * as modelSiteId from './api/model-site-id.js';
import * as upload from './api/upload.js';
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
  if (path === '/api/upload' && method === 'POST') return upload.onRequestPost({ request, env });
  if (path === '/api/login' && method === 'POST') return login.onRequestPost({ request, env });
  if (path === '/api/stats' && method === 'GET') return stats.onRequestGet({ request, env });
  if (path === '/api/sync' && method === 'POST') return sync.onRequestPost({ request, env });
  if (path === '/api/click' && method === 'POST') return click.onRequestPost({ request, env });
  if (path === '/api/health') return json({ ok: true, at: new Date().toISOString() });

  return json({ error: '接口不存在', path }, 404);
}

const SUPPORTED_LANGS = ['zh', 'en', 'ja', 'ko', 'es'];

/** 按优先级取语言：?lang= → cookie nav-lang → Accept-Language → 默认 en */
export function detectLang(request) {
  const url = new URL(request.url);
  const norm = (v) => {
    v = String(v || '').toLowerCase();
    if (v.indexOf('zh') === 0) return 'zh';
    if (v.indexOf('ja') === 0) return 'ja';
    if (v.indexOf('ko') === 0) return 'ko';
    if (v.indexOf('es') === 0) return 'es';
    if (v.indexOf('en') === 0) return 'en';
    return '';
  };
  const fromQuery = norm(url.searchParams.get('lang'));
  if (fromQuery) return fromQuery;
  const cookie = request.headers.get('cookie') || '';
  const m = cookie.match(/(?:^|;\s*)nav-lang=([^;]+)/);
  const fromCookie = m ? norm(decodeURIComponent(m[1])) : '';
  if (fromCookie) return fromCookie;
  // Accept-Language: 按权重解析，如 "ja-JP,ja;q=0.9,en;q=0.8"
  const al = request.headers.get('accept-language') || '';
  const ranked = al.split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.map((s) => s.trim()).find((s) => s.startsWith('q='));
      return { tag, q: q ? Number(q.slice(2)) || 0 : 1 };
    })
    .filter((x) => x.tag)
    .sort((a, b) => b.q - a.q);
  for (const { tag } of ranked) {
    const lg = norm(tag);
    if (lg) return lg;
  }
  return 'en';
}

function htmlLang(lang) {
  return lang === 'zh' ? 'zh-CN' : lang;
}

function setLangCookie(res, lang) {
  if (!SUPPORTED_LANGS.includes(lang)) return res;
  const h = new Headers(res.headers);
  // 让后续请求（含 /api）都记住这个语言，1 年有效
  h.append('set-cookie', `nav-lang=${encodeURIComponent(lang)}; Path=/; Max-Age=31536000; SameSite=Lax`);
  return new Response(res.body, { status: res.status, headers: h });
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
    // 本地图片：未绑自定义域名时由 Worker 代理 R2（GET /media/<key>）
    if (url.pathname.startsWith('/media/') && request.method === 'GET') {
      return upload.onRequestMediaGet({ request, env, params: { key: url.pathname.slice('/media/'.length) } });
    }
    // 静态资源交给 assets
    const res = await env.ASSETS.fetch(request);

    // 只处理 HTML 文档：按语言改 <html lang>，让前端首屏就用对语言
    const ctype = res.headers.get('content-type') || '';
    if (request.method === 'GET' && ctype.includes('text/html')) {
      const lang = detectLang(request);
      const html = (await res.text()).replace(/<html ([^>]*)lang="[^"]*"/i, `<html $1lang="${htmlLang(lang)}" data-lang="${lang}"`);
      const out = new Response(html, { status: res.status, headers: res.headers });
      out.headers.set('content-type', 'text/html; charset=utf-8');
      out.headers.set('vary', 'Accept-Language, Cookie');
      // 响应内容随语言变化：必须去掉资源层的 ETag/Last-Modified，否则浏览器会用同一个
      // 304 校验值复用到别的语言版本上（不同语言会互相串）
      out.headers.delete('etag');
      out.headers.delete('last-modified');
      return setLangCookie(out, lang);
    }
    return res;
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
