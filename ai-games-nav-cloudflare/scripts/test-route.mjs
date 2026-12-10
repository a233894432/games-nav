#!/usr/bin/env node
// 路由/语言协商测试：直接调用 worker.fetch，ASSETS 用真实 public/ 目录模拟
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker, { detectLang } from '../src/index.js';
import { createD1 } from './d1-shim.mjs';

const ROOT = new URL('..', import.meta.url);
const results = [];
async function check(name, fn) {
  try { await fn(); results.push(['PASS', name]); }
  catch (e) { results.push(['FAIL', name + ' → ' + e.message]); }
}

function makeEnv() {
  return {
    ASSETS: {
      async fetch(req) {
        const url = new URL(req.url);
        const path = url.pathname === '/' ? '/index.html' : url.pathname;
        try {
          const buf = await readFile(new URL('public' + path, ROOT));
          const type = path.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream';
          return new Response(buf, { status: 200, headers: { 'content-type': type } });
        } catch {
          return new Response('not found', { status: 404, headers: { 'content-type': 'text/plain' } });
        }
      },
    },
    ADMIN_PASSWORD: 'test-pass-123',
    DB: createD1(),
  };
}
const env = makeEnv();
const get = (path, headers = {}) => worker.fetch(new Request('https://games.playmora.app' + path, { headers }), env, {});
const htmlLangOf = async (r) => ((await r.text()).match(/<html lang="([^"]*)"/i) || [])[1];

// ---------- detectLang ----------
await check('Accept-Language: ja 优先', () => {
  assert.equal(detectLang(new Request('https://x/', { headers: { 'accept-language': 'ja-JP,ja;q=0.9,en;q=0.8' } })), 'ja');
});
await check('q 权重：en;q=1 压过 ja;q=0.5', () => {
  assert.equal(detectLang(new Request('https://x/', { headers: { 'accept-language': 'ja;q=0.5,en;q=1' } })), 'en');
});
await check('?lang=ko 覆盖 Accept-Language', () => {
  assert.equal(detectLang(new Request('https://x/?lang=ko', { headers: { 'accept-language': 'ja' } })), 'ko');
});
await check('cookie nav-lang=es 次优先', () => {
  assert.equal(detectLang(new Request('https://x/', { headers: { 'accept-language': 'ja', cookie: 'a=1; nav-lang=es' } })), 'es');
});
await check('不支持的语言回落到 en', () => {
  assert.equal(detectLang(new Request('https://x/', { headers: { 'accept-language': 'fr-FR,de;q=0.8' } })), 'en');
});
await check('无任何头 → en', () => {
  assert.equal(detectLang(new Request('https://x/')), 'en');
});

// ---------- fetch 集成 ----------
await check('ja 用户访问 / → html lang="ja"', async () => {
  const r = await get('/', { 'accept-language': 'ja-JP,ja;q=0.9' });
  assert.equal(r.status, 200);
  assert.equal(await htmlLangOf(r), 'ja');
});
await check('zh 用户 → html lang="zh-CN"', async () => {
  const r = await get('/', { 'accept-language': 'zh-CN,zh;q=0.9' });
  assert.equal(await htmlLangOf(r), 'zh-CN');
});
await check('?lang=es → html lang="es" 且下发 cookie', async () => {
  const r = await get('/?lang=es', { 'accept-language': 'ja' });
  assert.equal(await htmlLangOf(r), 'es');
  assert.match(r.headers.get('set-cookie') || '', /nav-lang=es/);
});
await check('HTML 响应带 Vary: Accept-Language, Cookie', async () => {
  const r = await get('/', { 'accept-language': 'ja' });
  assert.match(r.headers.get('vary') || '', /Accept-Language/);
  assert.match(r.headers.get('vary') || '', /Cookie/);
});
await check('models.html 也按语言处理', async () => {
  const r = await get('/models.html', { 'accept-language': 'ko-KR' });
  assert.equal(await htmlLangOf(r), 'ko');
});
await check('非 HTML 资源原样返回', async () => {
  const r = await get('/app.css', { 'accept-language': 'ja' });
  assert.equal(r.headers.get('content-type'), 'application/octet-stream');
  assert.equal(r.headers.get('vary'), null);
});
await check('404 原样透传', async () => {
  const r = await get('/nope.html', { 'accept-language': 'ja' });
  assert.equal(r.status, 404);
});
await check('/api/health 不走语言逻辑', async () => {
  const r = await get('/api/health', { 'accept-language': 'ja' });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('vary'), null);
  assert.equal((await r.json()).ok, true);
});
await check('/api/works 返回 JSON 且带 CORS', async () => {
  const r = await get('/api/works?pageSize=1', { 'accept-language': 'ja' });
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  assert.equal(r.status, 200);
});

const fail = results.filter((x) => x[0] === 'FAIL');
for (const [s, n] of results) console.log(`${s === 'PASS' ? '✅' : '❌'} ${n}`);
console.log(`\n${results.length - fail.length}/${results.length} 通过`);
process.exit(fail.length ? 1 : 0);
