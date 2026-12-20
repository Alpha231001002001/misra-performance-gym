import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { mkdirSync } from 'node:fs';

export function createDatabase(url = process.env.DATABASE_URL, filename = 'data/copperline.sqlite') {
  if (url) {
    const pool = new pg.Pool({ connectionString: url });
    return {
      kind: 'postgres', query: (sql, args = []) => pool.query(sql, args).then(r => r.rows),
      async transaction(fn) {
        const client = await pool.connect();
        try { await client.query('BEGIN'); const result = await fn({ query: (sql, args = []) => client.query(sql, args).then(r => r.rows) }); await client.query('COMMIT'); return result; }
        catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
      }, close: () => pool.end(),
    };
  }
  if (filename !== ':memory:') mkdirSync('data', { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA foreign_keys = ON');
  let tail = Promise.resolve();
  function enqueue(fn) { const result = tail.then(fn); tail = result.catch(() => {}); return result; }
  function direct(sql, args = []) {
    const ordered = [];
    const statement = sql.replace(/\$(\d+)/g, (_, n) => { ordered.push(args[Number(n)-1] ?? null); return '?'; });
    return db.prepare(statement).all(...ordered);
  }
  return {
    kind: 'sqlite', query: (sql, args = []) => enqueue(() => direct(sql, args)),
    transaction: fn => enqueue(async () => {
      db.exec('BEGIN IMMEDIATE');
      try { const result = await fn({ query: async (sql, args = []) => direct(sql, args) }); db.exec('COMMIT'); return result; }
      catch (error) { db.exec('ROLLBACK'); throw error; }
    }), close: () => enqueue(() => db.close()),
  };
}
