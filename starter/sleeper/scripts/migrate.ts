// npm run db:migrate: applies the SQL files in migrations/ that haven't run yet, in name order.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { openDb } from '../src/db.ts';

if (existsSync('.env')) process.loadEnvFile('.env');

const dir = 'migrations';
const db = openDb();
db.exec(
	'CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)'
);
const applied = new Set(
	db
		.prepare('SELECT name FROM schema_migrations')
		.all()
		.map((row) => row.name as string)
);

let count = 0;
for (const name of readdirSync(dir)
	.filter((f) => f.endsWith('.sql'))
	.sort()) {
	if (applied.has(name)) continue;
	db.exec('BEGIN');
	db.exec(readFileSync(join(dir, name), 'utf8'));
	db.prepare('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(
		name,
		new Date().toISOString()
	);
	db.exec('COMMIT');
	console.log(`applied ${name}`);
	count++;
}
console.log(count ? `${count} migration(s) applied.` : 'Database is up to date.');
