// Pins what the module's text claims about settings files, through sim/settings and sim/permissions.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decide } from '#lib/sim/permissions/decide.ts';
import type { Env, Source, ToolCall } from '#lib/sim/permissions/types.ts';
import { permissionRules, resolveSettings, valueAt } from '#lib/sim/settings/resolve.ts';
import { files, rows, task } from './examples.ts';
import { startMode } from './mode.ts';

const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
const session = (f: Partial<Record<Source, string>>, trusted = true) => {
	const r = resolveSettings(f, { trusted });
	const rules = permissionRules(r);
	return { r, run: (call: ToolCall) => decide(call, rules, startMode(r), env) };
};
const bash = (command: string): ToolCall => ({ tool: 'Bash', command });
const j = (v: unknown) => JSON.stringify(v);

describe('permissions/settings-files', () => {
	it('decides every call as the text says, trusted and not', () => {
		for (const trusted of [true, false]) {
			const { run } = session(files, trusted);
			for (const r of rows)
				expect(run(r.call).decision, `${r.id} trusted=${trusted}`).toBe(
					trusted ? r.expect.trusted : r.expect.untrusted
				);
		}
	});

	it('names the level of the rule that decides', () => {
		const { run } = session(files);
		for (const r of rows) expect(run(r.call).rule?.source, r.id).toBe(r.ruleFrom);
	});

	it('a single value: local beats project beats user', () => {
		const { r } = session(files);
		expect(valueAt(r, 'spinnerTipsEnabled')).toBe(false);
		expect(r.from.spinnerTipsEnabled).toBe('local');
		expect(
			r.overridden.filter((o) => o.path === 'spinnerTipsEnabled').map((o) => [o.source, o.by])
		).toEqual([
			['user', 'project'],
			['project', 'local']
		]);
	});

	it('lists merge: every allow rule stays, each with its file', () => {
		const { r } = session(files);
		expect(valueAt(r, 'permissions.allow')).toEqual([
			'Bash(npm run db:migrate)',
			'Bash(npm test)',
			'Bash(git push *)'
		]);
		expect(r.entriesFrom['permissions.allow']).toEqual(['local', 'project', 'user']);
	});

	it('a deny beats an allow from any level, an ask beats an allow from any level', () => {
		const { run } = session(files);
		expect(run(bash('git push origin main'))).toMatchObject({
			decision: 'deny',
			reason: 'denyRule'
		});
		expect(run(bash('npm run db:migrate'))).toMatchObject({ decision: 'ask', reason: 'askRule' });
	});

	it('the local defaultMode bypassPermissions is ignored; the session starts in default', () => {
		const { r } = session(files);
		expect(r.ignored).toContainEqual({
			source: 'local',
			path: 'permissions.defaultMode',
			value: 'bypassPermissions',
			reason: 'notFromProject'
		});
		expect(startMode(r)).toBe('default');
	});

	it('before you trust the folder, only the project allow rule waits', () => {
		const { r } = session(files, false);
		expect(r.ignored.map((i) => [i.source, i.path, i.reason])).toContainEqual([
			'project',
			'permissions.allow',
			'waitsForTrust'
		]);
		expect(valueAt(r, 'permissions.allow')).toEqual([
			'Bash(npm run db:migrate)',
			'Bash(git push *)'
		]);
	});

	it('terminal task: lab file matches; a command-line deny beats your local allow', () => {
		const lab = resolve(
			import.meta.dirname,
			'../../../../../starter/sleeper/lab/settings-files.json'
		);
		expect(JSON.parse(readFileSync(lab, 'utf8'))).toEqual(JSON.parse(task.cli));
		const alone = session({ local: task.local });
		expect(alone.run(bash('npm test')).decision).toBe('allow');
		const both = session({ local: task.local, cli: task.cli });
		expect(both.run(bash('npm test'))).toMatchObject({ decision: 'deny', reason: 'denyRule' });
		expect(both.run(bash('npm test')).rule?.source).toBe('cli');
	});

	it('try 1: bypassPermissions from the user file applies; push still refused, migrate still asks', () => {
		const user = j({
			spinnerTipsEnabled: false,
			permissions: { allow: ['Bash(git push *)'], defaultMode: 'bypassPermissions' }
		});
		const { r, run } = session({ ...files, user });
		expect(startMode(r)).toBe('bypassPermissions');
		expect(run(bash('git push origin main')).decision).toBe('deny');
		expect(run(bash('npm run db:migrate')).decision).toBe('ask');
		expect(run({ tool: 'Edit', path: 'src/fares.ts' }).decision).toBe('allow');
	});

	it('try 2: managed allowManagedPermissionRulesOnly drops every other rule; .env becomes readable', () => {
		const { run } = session({ ...files, managed: j({ allowManagedPermissionRulesOnly: true }) });
		expect(run(bash('git push origin main')).decision).toBe('ask');
		expect(run({ tool: 'Read', path: '.env' })).toMatchObject({
			decision: 'allow',
			reason: 'readOnly'
		});
		expect(run(bash('npm test')).decision).toBe('ask');
	});

	it('try 3: a trailing comma skips the whole local file; migrate still asks, bypass still off', () => {
		const broken = files.local!.replace(
			'"Bash(npm run db:migrate)"]',
			'"Bash(npm run db:migrate)",]'
		);
		const { r, run } = session({ ...files, local: broken });
		expect(r.ignored.map((i) => [i.source, i.reason])).toEqual([['local', 'brokenFile']]);
		expect(r.from.spinnerTipsEnabled).toBe('project');
		expect(valueAt(r, 'spinnerTipsEnabled')).toBe(true);
		expect(run(bash('npm run db:migrate')).decision).toBe('ask');
	});
});
