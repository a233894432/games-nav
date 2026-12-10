#!/usr/bin/env node
// 接口层测试：用 node:sqlite 跑 D1 兼容层，直接调用 src/api/* 的处理函数
import assert from 'node:assert/strict';
import { createD1 } from './d1-shim.mjs';

const env = { DB: createD1(), ADMIN_PASSWORD: 'test-pass-123' };
const base = 'http://localhost';

const works = await import('../src/api/works.js');
const workId = await import('../src/api/work-id.js');
const login = await import('../src/api/login.js');
const stats = await import('../src/api/stats.js');
const click = await import('../src/api/click.js');
const modelSites = await import('../src/api/model-sites.js');
const modelSiteId = await import('../src/api/model-site-id.js');

const results = [];
async function check(name, fn) {
  try { await fn(); results.push(['PASS', name]); }
  catch (e) { results.push(['FAIL', name + ' → ' + e.message]); }
}
const body = async (r) => JSON.parse(await r.text());
const get = (qs = '') => works.onRequestGet({ request: new Request(base + '/api/works' + qs), env });
const getAs = (qs, token) => works.onRequestGet({ request: new Request(base + '/api/works' + qs, { headers: { Authorization: 'Bearer ' + token } }), env });
const post = (payload, token) => works.onRequestPost({
  request: new Request(base + '/api/works', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(payload),
  }),
  env,
});
const put = (id, payload, token) => workId.onRequestPut({
  request: new Request(base + '/api/works/' + id, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(payload),
  }),
  env, params: { id: String(id) },
});
const del = (id, token) => workId.onRequestDelete({
  request: new Request(base + '/api/works/' + id, { method: 'DELETE', headers: token ? { Authorization: 'Bearer ' + token } : {} }),
  env, params: { id: String(id) },
});

let token = '';

// ---------- 登录 ----------
await check('错密码 → 401', async () => {
  const r = await login.onRequestPost({ request: new Request(base + '/api/login', { method: 'POST', body: JSON.stringify({ password: 'nope' }) }), env });
  assert.equal(r.status, 401);
});
await check('对密码 → 拿到 token', async () => {
  const r = await login.onRequestPost({ request: new Request(base + '/api/login', { method: 'POST', body: JSON.stringify({ password: 'test-pass-123' }) }), env });
  assert.equal(r.status, 200);
  const d = await body(r);
  assert.ok(d.token.includes('.'));
  assert.equal(d.expiresIn, 43200);
  token = d.token;
});

// ---------- 列表 ----------
await check('默认只返回可试玩作品，首屏 48 条', async () => {
  const d = await body(await get());
  assert.equal(d.total, 304);
  assert.equal(d.items.length, 48);
  assert.ok(d.items.every((i) => i.video_only === 0 && i.published === 1));
});
await check('分页：第 7 页 16 条', async () => {
  const d = await body(await get('?page=7&pageSize=48'));
  assert.equal(d.items.length, 16);
  assert.equal(d.totalPages, 7);
});
await check('分页越界返回空数组而不是报错', async () => {
  const d = await body(await get('?page=99'));
  assert.equal(d.items.length, 0);
  assert.equal(d.total, 304);
});
await check('搜索 pong 命中 1 条', async () => {
  const d = await body(await get('?q=pong'));
  assert.equal(d.total, 1);
});
await check('搜索「赛车」命中 8 条', async () => {
  const d = await body(await get('?q=' + encodeURIComponent('赛车')));
  assert.equal(d.total, 8);
});
await check('分区 3D 世界 = 65', async () => {
  const d = await body(await get('?cat=' + encodeURIComponent('3D 世界')));
  assert.equal(d.total, 65);
});
await check('只看有源码 = 73', async () => {
  const d = await body(await get('?repo=1&pageSize=100'));
  assert.equal(d.total, 73);
  assert.ok(d.items.every((i) => i.repo_url));
});
await check('含仅视频 = 479', async () => {
  const d = await body(await get('?video=1'));
  assert.equal(d.total, 479);
  assert.ok(d.items.some((i) => i.video_only === 1));
});
await check('按名称排序，首条以数字/字母开头且有序', async () => {
  const d = await body(await get('?sort=name&pageSize=100'));
  const names = d.items.map((i) => i.name);
  // SQLite 默认按 UTF-8 字节序排，这里用同样口径比对
  const sorted = [...names].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  assert.deepEqual(names, sorted, '名称未按升序');
});
await check('按热度排序，首条点赞最高', async () => {
  const d = await body(await get('?sort=likes&pageSize=5'));
  const likes = d.items.map((i) => i.likes);
  assert.equal(likes[0], Math.max(...likes));
  const all = await body(await get('?sort=likes&pageSize=100&page=1'));
  assert.ok(all.items[0].likes >= all.items[99].likes);
});
await check('媒体字段齐全（preview_gif / thumb_url / video_url）', async () => {
  const d = await body(await get('?pageSize=5'));
  for (const it of d.items) {
    assert.match(it.preview_gif, /^https:\/\/raw\.githubusercontent\.com\/.+\/assets\/gifs\/\d+\.gif$/);
    assert.match(it.thumb_url, /^\/thumbs\/\d+\.webp$/);
    assert.ok('video_url' in it && 'video_duration_s' in it);
  }
});
await check('SQL 注入式搜索不会放大结果', async () => {
  const d = await body(await get("?q=" + encodeURIComponent("' OR 1=1 --")));
  assert.equal(d.total, 0);
});

// ---------- 统计 ----------
await check('统计：304/175/479/73 位作者口径一致', async () => {
  const d = await body(await stats.onRequestGet({ env }));
  assert.equal(d.total, 479);
  assert.equal(d.live, 304);
  assert.equal(d.video, 175);
  assert.equal(d.published, 479);
  assert.equal(d.withRepo, 73);
  assert.equal(d.byCategory['游戏'], 148);
  assert.equal(d.byCategory['仅视频'], 175);
  assert.equal(d.authors, 287);
});

// ---------- 点击统计 ----------
const track = (payload) => click.onRequestPost({
  request: new Request(base + '/api/click', { method: 'POST', body: JSON.stringify(payload) }),
  env,
});
let clickId = 0, clickBase = {};
await check('取一条已上架作品用于点击测试', async () => {
  const d = await body(await get('?pageSize=1'));
  clickId = d.items[0].id;
  clickBase = await env.DB.prepare('SELECT clicks_play, clicks_repo, published FROM works WHERE id = ?').bind(clickId).first();
  assert.ok(clickId > 0);
  assert.equal(clickBase.published, 1);
});
await check('play 上报 → clicks_play +1', async () => {
  const r = await track({ id: clickId, kind: 'play' });
  assert.equal(r.status, 200);
  const row = await env.DB.prepare('SELECT clicks_play FROM works WHERE id = ?').bind(clickId).first();
  assert.equal(row.clicks_play, clickBase.clicks_play + 1);
});
await check('repo 上报只加 clicks_repo', async () => {
  await track({ id: clickId, kind: 'repo' });
  const row = await env.DB.prepare('SELECT clicks_play, clicks_repo FROM works WHERE id = ?').bind(clickId).first();
  assert.equal(row.clicks_repo, clickBase.clicks_repo + 1);
  assert.equal(row.clicks_play, clickBase.clicks_play + 1);
});
await check('非法 kind → 400', async () => {
  const r = await track({ id: clickId, kind: 'hack' });
  assert.equal(r.status, 400);
});
await check('id 不合法 → 400', async () => {
  const r = await track({ id: 'abc', kind: 'play' });
  assert.equal(r.status, 400);
});
await check('不存在的 id → 404', async () => {
  const r = await track({ id: 999999, kind: 'play' });
  assert.equal(r.status, 404);
});
await check('下架作品不计数', async () => {
  await env.DB.prepare('UPDATE works SET published = 0 WHERE id = ?').bind(clickId).run();
  const r = await track({ id: clickId, kind: 'play' });
  assert.equal(r.status, 404);
  const row = await env.DB.prepare('SELECT clicks_play FROM works WHERE id = ?').bind(clickId).first();
  assert.equal(row.clicks_play, clickBase.clicks_play + 1, '下架的也不该计数');
  await env.DB.prepare('UPDATE works SET published = 1 WHERE id = ?').bind(clickId).run();
});
await check('sort=hot 按点击总量降序', async () => {
  const d = await body(await get('?sort=hot&pageSize=5'));
  const hot = d.items.map((i) => (i.clicks_play || 0) + (i.clicks_repo || 0) + (i.clicks_post || 0));
  assert.ok(hot[0] >= hot[hot.length - 1]);
  assert.ok(hot[0] >= 2);
});
await check('stats 汇总总点击', async () => {
  const d = await body(await stats.onRequestGet({ env }));
  assert.ok(d.clicks >= 2);
});

// ---------- 公益 Model 站 ----------
const mGet = (qs = '') => modelSites.onRequestGet({ request: new Request(base + '/api/model-sites' + qs), env });
const mGetAs = (qs, tk) => modelSites.onRequestGet({ request: new Request(base + '/api/model-sites' + qs, { headers: { Authorization: 'Bearer ' + tk } }), env });
const mPost = (payload, tk) => modelSites.onRequestPost({
  request: new Request(base + '/api/model-sites', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(tk ? { Authorization: 'Bearer ' + tk } : {}) },
    body: JSON.stringify(payload),
  }),
  env,
});
const mPut = (id, payload, tk) => modelSiteId.onRequestPut({
  request: new Request(base + '/api/model-sites/' + id, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', ...(tk ? { Authorization: 'Bearer ' + tk } : {}) },
    body: JSON.stringify(payload),
  }),
  env, params: { id: String(id) },
});
const mDel = (id, tk) => modelSiteId.onRequestDelete({
  request: new Request(base + '/api/model-sites/' + id, { method: 'DELETE', headers: tk ? { Authorization: 'Bearer ' + tk } : {} }),
  env, params: { id: String(id) },
});
const mClick = (id) => modelSiteId.onClickPost({ env, params: { id: String(id) } });

let siteId = 0;
await check('model-sites 初始为空', async () => {
  assert.equal((await body(await mGet())).total, 0);
});
await check('model-sites 未登录新增 → 401', async () => {
  const r = await mPost({ name: 'X', url: 'https://example.com/i/1' });
  assert.equal(r.status, 401);
});
await check('model-sites 缺邀请链接 → 400', async () => {
  const r = await mPost({ name: 'X' }, token);
  assert.equal(r.status, 400);
});
await check('model-sites 非法链接 → 400', async () => {
  const r = await mPost({ name: 'X', url: 'javascript:alert(1)' }, token);
  assert.equal(r.status, 400);
});
await check('model-sites 新增 → 201', async () => {
  const r = await mPost({ name: '公益测试站', url: 'https://example.com/invite/abc', provider: 'tester', tags: '免费,GPT', desc: '测试描述', note: '注册送额度', sort_order: 5 }, token);
  assert.equal(r.status, 201);
  const d = await body(r);
  assert.ok(d.id > 0);
  siteId = d.id;
});
await check('model-sites 列表字段正确', async () => {
  const d = await body(await mGet());
  assert.equal(d.total, 1);
  const m = d.items[0];
  assert.equal(m.name, '公益测试站');
  assert.equal(m.provider, 'tester');
  assert.equal(m.tags, '免费,GPT');
  assert.equal(m.published, 1);
  assert.equal(m.clicks, 0);
});
await check('model-sites 搜索命中标签', async () => {
  assert.equal((await body(await mGet('?q=' + encodeURIComponent('免费')))).total, 1);
  assert.equal((await body(await mGet('?q=nope'))).total, 0);
});
await check('model-sites 点击 → clicks +1', async () => {
  const r = await mClick(siteId);
  assert.equal(r.status, 200);
  assert.equal((await body(await mGet())).items[0].clicks, 1);
});
await check('model-sites 下架后公开不可见、all=1 可见', async () => {
  await mPut(siteId, { published: 0 }, token);
  assert.equal((await body(await mGet())).total, 0);
  const all = await body(await mGetAs('?all=1', token));
  assert.equal(all.total, 1);
  assert.equal(all.items[0].published, 0);
});
await check('model-sites 下架点击 → 404', async () => {
  assert.equal((await mClick(siteId)).status, 404);
});
await check('model-sites 更新名称并重新上架', async () => {
  const r = await mPut(siteId, { name: '改名后的站点', published: 1 }, token);
  assert.equal(r.status, 200);
  const m = (await body(await mGet())).items[0];
  assert.equal(m.name, '改名后的站点');
  assert.equal(m.clicks, 1, '点击量不应被更新覆盖');
});
await check('model-sites PUT 不存在 → 404', async () => {
  assert.equal((await mPut(999999, { name: 'X' }, token)).status, 404);
});
await check('model-sites 删除', async () => {
  assert.equal((await mDel(siteId, token)).status, 200);
  assert.equal((await body(await mGet())).total, 0);
  assert.equal((await mDel(siteId, token)).status, 404);
});

// ---------- 鉴权 ----------
await check('无 token 新增 → 401', async () => {
  const r = await post({ name: 'x' });
  assert.equal(r.status, 401);
});
await check('伪造 token → 401', async () => {
  const r = await post({ name: 'x' }, 'abc.def');
  assert.equal(r.status, 401);
});
await check('无 token 的 all=1 也拿不到下架作品', async () => {
  const r = await get('?all=1');
  const d = await body(r);
  assert.equal(d.total, 304);
});

// ---------- 写入 ----------
let newId = 0;
await check('新增一条 → 201', async () => {
  const r = await post({ name: '测试作品', desc: '一句话描述', play_url: 'https://example.com/game', author: 'tester', category: '游戏', likes: 42 }, token);
  assert.equal(r.status, 201);
  const d = await body(r);
  assert.ok(d.id > 0);
  newId = d.id;
});
await check('新增后总数 +1', async () => {
  const d = await body(await get('?video=1'));
  assert.equal(d.total, 480);
});
await check('缺 name → 400', async () => {
  const r = await post({ desc: 'x' }, token);
  assert.equal(r.status, 400);
});
await check('非视频却缺 play_url → 400', async () => {
  const r = await post({ name: 'x', video_only: 0 }, token);
  assert.equal(r.status, 400);
});
await check('非法链接 → 400', async () => {
  const r = await post({ name: 'x', play_url: 'javascript:alert(1)' }, token);
  assert.equal(r.status, 400);
});
await check('非法分区回落到「游戏」', async () => {
  const r = await post({ name: '分区兜底', play_url: 'https://a.b', category: '瞎写' }, token);
  const d = await body(r);
  const row = await body(await (async () => get('?q=' + encodeURIComponent('分区兜底')))());
  assert.equal(row.items[0].category, '游戏');
  await del(d.id, token);
});
await check('局部更新只改传了的字段', async () => {
  const r = await put(newId, { likes: 999 }, token);
  assert.equal(r.status, 200);
  const d = await body(await get('?q=' + encodeURIComponent('测试作品')));
  assert.equal(d.items[0].likes, 999);
  assert.equal(d.items[0].name, '测试作品');
});
await check('PUT 自动打 manual_override=1', async () => {
  const d = await body(await get('?q=' + encodeURIComponent('测试作品')));
  assert.equal(d.items[0].manual_override, 1);
});
await check('PUT 不存在的 id → 404', async () => {
  const r = await put(999999, { likes: 1 }, token);
  assert.equal(r.status, 404);
});
await check('下架后默认列表看不到', async () => {
  await put(newId, { published: 0 }, token);
  const d = await body(await get('?q=' + encodeURIComponent('测试作品')));
  assert.equal(d.total, 0);
});
await check('带 token 的 all=1 能看到下架的', async () => {
  const d = await body(await getAs('?q=' + encodeURIComponent('测试作品') + '&all=1', token));
  assert.equal(d.total, 1);
  assert.equal(d.items[0].published, 0);
});
await check('删除 → 剩 0 条', async () => {
  const r = await del(newId, token);
  assert.equal(r.status, 200);
  const d = await body(await get('?q=' + encodeURIComponent('测试作品')));
  assert.equal(d.total, 0);
});
await check('删除不存在的 id → 404', async () => {
  const r = await del(999999, token);
  assert.equal(r.status, 404);
});
await check('删除后总数回到 479', async () => {
  const d = await body(await get('?video=1'));
  assert.equal(d.total, 479);
});

// ---------- 图片上传（admin 专用，R2 用内存桶模拟） ----------
const upload = await import('../src/api/upload.js');
function makeMedia() {
  const store = new Map();
  return {
    store,
    async put(key, buf, opts) { store.set(key, { buf, opts }); },
    async get(key) {
      const it = store.get(key);
      if (!it) return null;
      return { body: it.buf, httpMetadata: it.opts?.httpMetadata, httpEtag: '"e-' + key + '"' };
    },
  };
}
const uploadEnv = { ...env, MEDIA: makeMedia() };
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
async function uploadFile(bytes, name, token) {
  const fd = new FormData();
  fd.append('file', new File([bytes], name, { type: 'image/png' }));
  return upload.onRequestPost({
    request: new Request(base + '/api/upload', { method: 'POST', headers: token ? { Authorization: 'Bearer ' + token } : {}, body: fd }),
    env: uploadEnv,
  });
}

await check('上传：未登录 → 401', async () => {
  const r = await uploadFile(PNG, 'a.png');
  assert.equal(r.status, 401);
});
await check('上传：非图片内容 → 415', async () => {
  const r = await uploadFile(new Uint8Array([1, 2, 3, 4]), 'a.txt', token);
  assert.equal(r.status, 415);
});
let uploadedKey = '';
await check('上传：合法 PNG → 201 且返回 /media/ URL', async () => {
  const r = await uploadFile(PNG, 'a.png', token);
  assert.equal(r.status, 201);
  const d = await body(r);
  assert.match(d.key, /^works\/[0-9a-f-]+\.png$/);
  assert.equal(d.url, '/media/' + d.key);
  assert.equal(d.type, 'image/png');
  uploadedKey = d.key;
});
await check('媒体读取：GET /media/<key> 返回图片', async () => {
  const r = await upload.onRequestMediaGet({ request: new Request(base + '/media/' + uploadedKey), env: uploadEnv, params: { key: uploadedKey } });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/png');
});
await check('媒体读取：不存在的 key → 404', async () => {
  const r = await upload.onRequestMediaGet({ request: new Request(base + '/media/works/none.png'), env: uploadEnv, params: { key: 'works/none.png' } });
  assert.equal(r.status, 404);
});

// ---------- 输出 ----------
const fail = results.filter((r) => r[0] === 'FAIL');
for (const [s, n] of results) console.log(`${s === 'PASS' ? '✅' : '❌'} ${n}`);
console.log(`\n${results.length - fail.length}/${results.length} 通过`);
process.exit(fail.length ? 1 : 0);
