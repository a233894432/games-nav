#!/usr/bin/env node
// 同步逻辑测试：验证幂等、手工覆盖保护、下架、手工行不受影响
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createD1 } from './d1-shim.mjs';
import { syncWorks } from '../src/lib/sync.js';
import { normalizeWork } from '../src/lib/normalize.js';

const raw = JSON.parse(readFileSync(new URL('../data/raw_works.json', import.meta.url), 'utf8'));
const results = [];
async function check(name, fn) {
  try { await fn(); results.push(['PASS', name]); }
  catch (e) { results.push(['FAIL', name + ' → ' + e.message]); }
}

const db = createD1(':memory:', { withSeed: false });
const count = async (where = '1') => (await db.prepare(`SELECT COUNT(*) n FROM works WHERE ${where}`).first()).n;

// ---------- 第一次：全量插入 ----------
let r1;
await check('首次同步：479 条全部新增', async () => {
  r1 = await syncWorks(db, raw);
  assert.equal(r1.inserted, 479);
  assert.equal(r1.updated, 0);
  assert.equal(r1.skipped, 0);
  assert.equal(await count(), 479);
});

await check('字段落库正确（含媒体与 source_id）', async () => {
  const row = await db.prepare('SELECT * FROM works WHERE source_id = 6').first();
  assert.equal(row.name, 'Portals 无尽传送门世界');
  assert.equal(row.author, 'emollick');
  assert.ok(row.desc, '中文描述应落库');
  assert.ok(row.desc_en, '英文描述应落库');
  assert.notEqual(row.desc, row.desc_en, '中英描述应分别存储');
  assert.equal(row.category, '游戏');
  assert.match(row.preview_gif, /assets\/gifs\/006\.gif$/);
  assert.match(row.thumb_url, /^\/thumbs\/006\.webp$/);
  assert.match(row.video_url, /^https:\/\/video\.twimg\.com\//);
  assert.ok(row.video_duration_s > 0);
  assert.equal(row.published, 1);
  assert.equal(row.manual_override, 0);
  assert.match(row.repo_url, /github\.com\/emollick/);
});

// ---------- 第二次：幂等 ----------
await check('二次同步：0 新增 0 更新 479 跳过（幂等）', async () => {
  const r = await syncWorks(db, raw);
  assert.equal(r.inserted, 0);
  assert.equal(r.updated, 0);
  assert.equal(r.skipped, 479);
  assert.equal(await count(), 479);
});

// ---------- 手工改过描述 + 改热度 ----------
const target = raw.find((w) => w.id === 6);
await check('手工改描述后打 manual_override', async () => {
  await db.prepare("UPDATE works SET desc = '我自己写的描述', manual_override = 1 WHERE source_id = 6").run();
  const row = await db.prepare('SELECT desc FROM works WHERE source_id = 6').first();
  assert.equal(row.desc, '我自己写的描述');
});

await check('同步不覆盖手工描述，但仍更新热度/媒体', async () => {
  const changed = raw.map((w) => (w.id === 6 ? { ...w, likes: 999999, description_zh: '上游又改了描述' } : w));
  const r = await syncWorks(db, changed);
  const row = await db.prepare('SELECT desc, likes, manual_override FROM works WHERE source_id = 6').first();
  assert.equal(row.desc, '我自己写的描述', '手工描述被覆盖了');
  assert.equal(row.likes, 999999, '热度没有同步');
  assert.equal(row.manual_override, 1);
  assert.equal(r.manualProtected, 1);
  assert.equal(r.updated, 1);
  assert.equal(r.inserted, 0);
  assert.equal(r.skipped, 478);
});

// ---------- 远端新增 ----------
await check('远端多出一条 → 新增 1 条', async () => {
  const extra = { ...target, id: 90001, title_zh: '同步新作品', title: 'Sync New', url: 'https://example.com/new' };
  const r = await syncWorks(db, [...raw, extra]);
  assert.equal(r.inserted, 1);
  assert.equal(await count(), 480);
  const row = await db.prepare('SELECT * FROM works WHERE source_id = 90001').first();
  assert.equal(row.name, '同步新作品');
  assert.equal(row.published, 1);
});

// ---------- 远端删除 → 下架 ----------
await check('远端删掉一条 → 标为下架，不物理删除', async () => {
  const r = await syncWorks(db, raw.filter((w) => w.id !== 90001));
  assert.equal(r.unpublished, 1);
  const row = await db.prepare('SELECT published FROM works WHERE source_id = 90001').first();
  assert.equal(row.published, 0, '应该下架');
  assert.equal(await count(), 480, '行数应该还是 480');
  assert.equal(await count('published = 1'), 479);
});

await check('下架作品回归远端 → 自动重新上架', async () => {
  const extra = { ...target, id: 90001, title_zh: '同步新作品', title: 'Sync New', url: 'https://example.com/new' };
  const r = await syncWorks(db, [...raw, extra]);
  const row = await db.prepare('SELECT published FROM works WHERE source_id = 90001').first();
  assert.equal(row.published, 1);
  assert.ok(r.updated >= 1);
});

// ---------- 手工新增的行完全不受影响 ----------
await check('后台手工新增（source_id 为空）不被同步碰', async () => {
  await db.prepare(
    "INSERT INTO works (source_id, name, desc, category, play_url, published) VALUES (NULL, '手工作品', '手工描述', '游戏', 'https://example.com/manual', 1)"
  ).run();
  const before = await db.prepare("SELECT * FROM works WHERE name = '手工作品'").first();
  await syncWorks(db, raw);
  const after = await db.prepare("SELECT * FROM works WHERE name = '手工作品'").first();
  assert.equal(after.desc, '手工描述');
  assert.equal(after.published, 1);
  assert.equal(after.id, before.id);
});

// ---------- dry run ----------
await check('dry=1 只算不写', async () => {
  const before = await count();
  const r = await syncWorks(db, [...raw, { ...target, id: 90002, title_zh: 'DryRun' }], { dryRun: true });
  assert.equal(r.inserted, 1);
  assert.equal(r.dryRun, true);
  assert.equal(await count(), before, 'dry run 不应该写库');
});

// ---------- 归一化 ----------
await check('normalizeWork：分区映射与视频判定', async () => {
  const a = normalizeWork({ id: 1, section: 'video-only', title: 'X', title_zh: '某视频', url: '', preview: 'assets/gifs/001.gif', likes: 3 });
  assert.equal(a.category, '仅视频');
  assert.equal(a.video_only, 1);
  const b = normalizeWork({ id: 2, section: '3D 场景', title: 'Y', url: 'https://a.b', extra_links: ['源码 https://github.com/x/y'], likes: '7' });
  assert.equal(b.category, '3D 世界');
  assert.equal(b.video_only, 0);
  assert.equal(b.repo_url, 'https://github.com/x/y');
  assert.equal(b.likes, 7);
  const c = normalizeWork({ id: 3, section: '游戏', title: 'Z', url: 'https://github.com/z/z' });
  assert.equal(c.repo_url, 'https://github.com/z/z', 'url 本身是 github 时应作为源码链接');
});

// ---------- 输出 ----------
const fail = results.filter((x) => x[0] === 'FAIL');
for (const [s, n] of results) console.log(`${s === 'PASS' ? '✅' : '❌'} ${n}`);
console.log(`\n${results.length - fail.length}/${results.length} 通过`);
process.exit(fail.length ? 1 : 0);
