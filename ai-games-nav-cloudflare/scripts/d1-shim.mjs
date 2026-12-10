// 用 node:sqlite 模拟 Cloudflare D1 的最小兼容层，供本地测试使用
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export function createD1(file = ':memory:', { withSeed = true } = {}) {
  const db = new DatabaseSync(file);
  db.exec(readFileSync(join(root, 'schema.sql'), 'utf8'));
  if (withSeed) db.exec(readFileSync(join(root, 'seed.sql'), 'utf8'));

  const wrap = (sql) => {
    const stmt = db.prepare(sql);
    let args = [];
    const api = {
      bind(...a) { args = a; return api; },
      async all() { return { results: stmt.all(...args), success: true }; },
      async first() { return stmt.get(...args) ?? null; },
      async run() {
        const r = stmt.run(...args);
        return { success: true, meta: { changes: r.changes, last_row_id: Number(r.lastInsertRowid) } };
      },
    };
    return api;
  };

  return {
    raw: db,
    prepare: wrap,
    async batch(stmts) {
      db.exec('BEGIN');
      const out = [];
      try {
        for (const s of stmts) out.push(await s.run());
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
}
