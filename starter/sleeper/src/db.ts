// The bookings database: SQLite through node:sqlite, so there is nothing to install.

import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function openDb(path = process.env.DATABASE_PATH ?? 'data/sleeper.db'): DatabaseSync {
	mkdirSync(dirname(path), { recursive: true });
	return new DatabaseSync(path);
}
