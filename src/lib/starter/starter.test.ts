// The starter repo (starter/sleeper/) works and has what the terminal tasks point at: its tests
// pass (except the flaky one, which fails now and then on purpose), its migrations run, and every
// `lab/<module>.json` a TerminalTask starts Claude Code with exists and parses.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dotFiles } from './files.ts';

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
	it('imports every dot-file by name (the production glob skips them)', () => {
		const walk = (dir: string, rel = ''): string[] =>
			readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
				const path = rel ? `${rel}/${e.name}` : e.name;
				if (e.isDirectory())
					return ['node_modules', 'data'].includes(e.name) ? [] : walk(join(dir, e.name), path);
				return e.name === '.DS_Store' ? [] : [path];
			});
		const onDisk = walk(repo).filter((p) => p.split('/').some((seg) => seg.startsWith('.')));
		expect(Object.keys(dotFiles).sort()).toEqual(onDisk.sort());
		for (const p of onDisk) expect(dotFiles[p], p).toBe(readFileSync(join(repo, p), 'utf8'));
	});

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

	it('its hook scripts block what they say, with exit code 2 and a reason (hooks#exit-code-2)', () => {
		const hook = (script: string, input: object) => {
			try {
				execFileSync(process.execPath, [`.claude/hooks/${script}`], {
					cwd: repo,
					input: JSON.stringify(input),
					stdio: ['pipe', 'pipe', 'pipe']
				});
				return { exit: 0, stderr: '' };
			} catch (e) {
				const err = e as { status: number; stderr: Buffer };
				return { exit: err.status, stderr: err.stderr.toString() };
			}
		};
		const edit = (file_path: string) => ({ tool_name: 'Edit', tool_input: { file_path } });
		const bash = (command: string) => ({ tool_name: 'Bash', tool_input: { command } });
		expect(hook('protect-legacy.ts', edit(`${repo}/src/legacy/tariff.cjs`))).toMatchObject({
			exit: 2,
			stderr: expect.stringMatching(/src\/legacy\//)
		});
		expect(hook('protect-legacy.ts', edit(`${repo}/src/fares.ts`)).exit).toBe(0);
		expect(hook('no-push.ts', bash('npm test && git push origin main')).exit).toBe(2);
		expect(hook('no-push.ts', bash('git status')).exit).toBe(0);
	});

	it('its timetable MCP server answers initialize, tools/list and tools/call over stdio', () => {
		const lines = [
			{ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25' } },
			{ jsonrpc: '2.0', method: 'notifications/initialized' },
			{ jsonrpc: '2.0', id: 2, method: 'tools/list' },
			{
				jsonrpc: '2.0',
				id: 3,
				method: 'tools/call',
				params: { name: 'departures', arguments: { city: 'Zurich' } }
			}
		];
		const out = execFileSync(process.execPath, ['tools/timetable-mcp.ts'], {
			cwd: repo,
			input: lines.map((l) => JSON.stringify(l)).join('\n') + '\n',
			encoding: 'utf8'
		})
			.trim()
			.split('\n')
			.map((l) => JSON.parse(l));
		expect(out.map((m) => m.id)).toEqual([1, 2, 3]); // no answer to the notification
		expect(out[0].result.protocolVersion).toBe('2025-11-25');
		expect(out[1].result.tools.map((t: { name: string }) => t.name)).toEqual([
			'departures',
			'route'
		]);
		expect(out[2].result.content[0].text).toBe('NT432 Zurich 21:40 → Rome 09:15 (+1)');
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
			[...readFileSync(f, 'utf8').matchAll(/--(?:settings|mcp-config) (lab\/[\w-]+\.json)/g)].map(
				(m) => m[1]
			)
		);
		expect(labs.length).toBeGreaterThan(0);
		for (const lab of labs) {
			const path = join(repo, lab);
			expect(existsSync(path), lab).toBe(true);
			expect(() => JSON.parse(readFileSync(path, 'utf8')), lab).not.toThrow();
		}
	});

	it('starts every prompt task in a named permission mode (the built-in default is auto)', () => {
		// permission-modes#which-mode-a-session-starts-in: since v2.1.283 an interactive session starts
		// in auto mode, where a classifier answers instead of the prompts the texts describe.
		for (const f of contentFiles(modules)) {
			for (const [tag] of readFileSync(f, 'utf8').matchAll(/<TerminalTask[\s\S]*?\/>/g)) {
				if (/\scommand=/.test(tag)) continue;
				expect(tag.match(/\sstart="([^"]*)"/)?.[1] ?? 'claude', f).toMatch(/--permission-mode \w+/);
			}
		}
	});
});

describe('starterVfs', () => {
	it('holds every file of the repo except logs/, dotfiles included', async () => {
		const { starterFiles, starterVfs } = await import('./files.ts');
		const names = Object.keys(starterFiles).sort();
		expect(names).toContain('.env');
		expect(names).toContain('.github/workflows/ci.yml');
		expect(names).toContain('src/fares.ts');
		expect(names).toContain('lab/allow-deny.json');
		expect(starterVfs().get('/home/you/sleeper/.env')).toMatch(/PAYMENT_API_KEY=/);
		const onDisk = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
			cwd: repo,
			encoding: 'utf8'
		})
			.split('\n')
			.filter((p) => p && !p.startsWith('logs/'));
		expect(names).toEqual([...new Set([...onDisk, '.env'])].sort());
	});
});
