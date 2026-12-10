// 幂等同步：把源仓库 works.json 合并进 D1。
// 规则：
//   1. 以 source_id 为唯一键；不存在就插入。
//   2. 已存在且 manual_override=0 → 逐字段比对，有差异才 UPDATE（第二次跑就是 0 改动）。
//   3. 已存在且 manual_override=1 → 只更新热度/媒体这类客观字段，名称描述链接不动。
//   4. 源里消失的行 → published=0（下架），绝不物理删除。
//   5. 后台手工新增的行（source_id IS NULL）完全不动。

import { normalizeWork, SYNC_FIELDS, METRIC_FIELDS } from './normalize.js';

export const DEFAULT_SOURCES = [
  'https://raw.githubusercontent.com/fengyiqicoder/awesome-fable-5.2/main/data/works.json',
  'https://cdn.jsdelivr.net/gh/fengyiqicoder/awesome-fable-5.2@main/data/works.json',
];

export async function fetchWorks(fetchImpl, sources = DEFAULT_SOURCES) {
  const errors = [];
  for (const url of sources) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetchImpl(url, { headers: { accept: 'application/json', 'user-agent': 'ai-games-nav-sync' } });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        if (!Array.isArray(data) || !data.length) throw new Error('返回的不是非空数组');
        return { works: data, source: url };
      } catch (e) {
        errors.push(`${url} #${attempt + 1}: ${e.message}`);
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }
  throw new Error('所有数据源都拉取失败：\n' + errors.join('\n'));
}

export async function syncWorks(db, rawWorks, opts = {}) {
  const started = Date.now();
  const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const dryRun = !!opts.dryRun;
  const gifBase = opts.gifBase ?? 'https://raw.githubusercontent.com/fengyiqicoder/awesome-fable-5.2/main/';

  const remote = rawWorks.map((w) => normalizeWork(w, { gifBase }));
  const remoteById = new Map(remote.filter((w) => w.source_id != null).map((w) => [w.source_id, w]));

  const existingRows = (await db.prepare('SELECT * FROM works WHERE source_id IS NOT NULL').all()).results ?? [];
  const existingById = new Map(existingRows.map((r) => [r.source_id, r]));

  const report = { remote: remote.length, inserted: 0, updated: 0, skipped: 0, manualProtected: 0, unpublished: 0, dryRun, at: nowIso };
  const stmts = [];

  const insertSql = `INSERT INTO works
    (source_id, name, name_en, desc, desc_en, author, category, play_url, repo_url, post_url, likes,
     video_only, preview_gif, thumb_url, video_url, video_duration_s, added_at, published, manual_override, synced_at, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,0,?,?)`;

  for (const w of remote) {
    const row = w.source_id != null ? existingById.get(w.source_id) : undefined;

    if (!row) {
      report.inserted++;
      if (!dryRun) {
        stmts.push(
          db.prepare(insertSql).bind(
            w.source_id, w.name, w.name_en, w.desc, w.desc_en, w.author, w.category, w.play_url, w.repo_url, w.post_url,
            w.likes, w.video_only, w.preview_gif, w.thumb_url, w.video_url, w.video_duration_s, w.added_at, nowIso, nowIso
          )
        );
      }
      continue;
    }

    const fields = row.manual_override ? METRIC_FIELDS : SYNC_FIELDS;
    const changed = [];
    for (const f of fields) {
      const a = w[f] === undefined ? '' : w[f];
      const b = row[f] === undefined || row[f] === null ? '' : row[f];
      if (String(a) !== String(b)) changed.push(f);
    }
    // 下架过的作品如果源里还在，自动恢复上架
    const needRepublish = row.published === 0;

    if (!changed.length && !needRepublish) {
      report.skipped++;
      if (row.manual_override) report.manualProtected++;
      continue;
    }

    if (row.manual_override) report.manualProtected++;
    report.updated++;

    if (!dryRun) {
      const sets = changed.map((f) => `${f} = ?`);
      const args = changed.map((f) => w[f]);
      if (needRepublish) sets.push('published = 1');
      sets.push('synced_at = ?');
      args.push(nowIso, row.id);
      stmts.push(db.prepare(`UPDATE works SET ${sets.join(', ')} WHERE id = ?`).bind(...args));
    }
  }

  // 源里消失的 → 下架
  const goneIds = existingRows.filter((r) => r.published === 1 && !remoteById.has(r.source_id));
  for (const r of goneIds) {
    report.unpublished++;
    if (!dryRun) {
      stmts.push(db.prepare('UPDATE works SET published = 0, synced_at = ? WHERE id = ?').bind(nowIso, r.id));
    }
  }

  // D1 没有事务 API，但 batch 是原子的
  if (!dryRun && stmts.length) {
    for (let i = 0; i < stmts.length; i += 100) {
      await db.batch(stmts.slice(i, i + 100));
    }
  }

  report.durationMs = Date.now() - started;
  report.total = report.inserted + report.updated + report.skipped;
  return report;
}
