import { readFile, readdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createDatabase } from './db.js';
export async function migrate(db) {
  await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  const dir = new URL('./migrations/', import.meta.url);
  for (const name of (await readdir(dir)).filter(n => n.endsWith('.sql')).sort()) {
    if ((await db.query('SELECT name FROM schema_migrations WHERE name=$1', [name])).length) continue;
    const statements = (await readFile(new URL(name, dir), 'utf8')).split(';').map(s => s.trim()).filter(Boolean);
    await db.transaction(async tx => {
      for (const sql of statements) await tx.query(sql);
      await tx.query('INSERT INTO schema_migrations(name,applied_at) VALUES($1,$2)', [name, new Date().toISOString()]);
    });
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = createDatabase(); await migrate(db); await db.close(); console.log('Migrations applied.');
}
