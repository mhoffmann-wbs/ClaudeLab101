// The starter repo (starter/sleeper/) works and has what the terminal tasks point at: its tests
// pass (except the flaky one, which fails now and then on purpose), its migrations run, and every
// `lab/<module>.json` a TerminalTask starts Claude Code with exists and parses.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const repo = resolve(import.meta.dirname, '../../../starter/sleeper');
const modules = resolve(import.meta.dirname, '../modules');

function contentFiles(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
		e.isDirectory()
			? contentFiles(join(dir, e.name))
			: /^content\.(en|de)\.md$/.test(e.name)
				? [join(dir, e.name)]
				: []
	);
}

describe('starter/sleeper', () => {
	it('passes its tests (without the flaky upgrade test)', () => {
		const files = readdirSync(join(repo, 'test'))
			.filter((f) => f.endsWith('.test.ts') && f !== 'upgrade.test.ts')
			.map((f) => join('test', f));
		const out = execFileSync(process.execPath, ['--test', ...files], {
			cwd: repo,
			encoding: 'utf8'
		});
		expect(out).toMatch(/ℹ fail 0/);
	});

	it('runs its migrations', () => {
		const tmp = mkdtempSync(join(tmpdir(), 'sleeper-db-'));
		try {
			const run = () =>
				execFileSync(process.execPath, ['scripts/migrate.ts'], {
					cwd: repo,
					encoding: 'utf8',
					env: { ...process.env, DATABASE_PATH: join(tmp, 'sleeper.db') },
					stdio: ['ignore', 'pipe', 'ignore']
				});
			expect(run()).toMatch(/2 migration\(s\) applied/);
			expect(run()).toMatch(/up to date/);
		} finally {
			rmSync(tmp, { recursive: true, force: true });
		}
	});

	it('has the lab settings every terminal task starts with', () => {
		const labs = contentFiles(modules).flatMap((f) =>
			[...readFileSync(f, 'utf8').matchAll(/--settings (lab\/[\w-]+\.json)/g)].map((m) => m[1])
		);
		expect(labs.length).toBeGreaterThan(0);
		for (const lab of labs) {
			const path = join(repo, lab);
			expect(existsSync(path), lab).toBe(true);
			expect(() => JSON.parse(readFileSync(path, 'utf8')), lab).not.toThrow();
		}
	});
});
