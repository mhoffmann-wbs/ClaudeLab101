// Pins what the module's text claims about the permission modes, through the simulator.

import { describe, expect, it } from 'vitest';
import { decide } from '#lib/sim/permissions/decide.ts';
import { rulesOf } from '#lib/sim/permissions/rules.ts';
import type { Env, Mode, ToolCall } from '#lib/sim/permissions/types.ts';
import { resolveSettings, valueAt } from '#lib/sim/settings/resolve.ts';
import { matrixModes, rows, settings } from './examples.ts';

const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
const rules = rulesOf(JSON.parse(settings).permissions, 'project');
const run = (call: ToolCall, mode: Mode) => decide(call, rules, mode, env);
const bash = (command: string): ToolCall => ({ tool: 'Bash', command });
const column = (mode: Mode) => rows.map((r) => [r.id, run(r.call, mode).decision] as const);
const ids = (mode: Mode, decision: string) =>
	column(mode)
		.filter(([, d]) => d === decision)
		.map(([id]) => id);

describe('permissions/modes', () => {
	it('decides every cell of the matrix as the text says', () => {
		for (const r of rows) {
			expect(
				matrixModes.map((m) => run(r.call, m).decision),
				r.id
			).toEqual(r.expect);
		}
	});

	it('default: reads, read-only commands and allow rules run; the rest asks unless denied', () => {
		expect(ids('default', 'allow')).toEqual(['read', 'test']);
		expect(ids('default', 'deny')).toEqual(['env']);
		expect(run(bash('git status'), 'default').reason).toBe('readOnly');
	});

	it('acceptEdits: edits and filesystem commands run, npm install still asks', () => {
		for (const command of [
			'mkdir src/couchette',
			'touch src/couchette.ts',
			'rm -rf src/legacy',
			'mv src/a.ts src/b.ts',
			'cp src/a.ts src/b.ts',
			'rmdir src/couchette',
			"sed -i 's/9/10/' src/fares.ts"
		])
			expect(run(bash(command), 'acceptEdits'), command).toMatchObject({
				decision: 'allow',
				reason: 'acceptEdits'
			});
		expect(run(bash('npm install left-pad'), 'acceptEdits').decision).toBe('ask');
	});

	it('plan: edits wait for you', () => {
		expect(run({ tool: 'Edit', path: 'src/fares.ts' }, 'plan')).toMatchObject({
			decision: 'ask',
			reason: 'planEdit'
		});
	});

	it('dontAsk: never asks; only reads, read-only commands and allow rules get through', () => {
		expect(ids('dontAsk', 'ask')).toEqual([]);
		expect(ids('dontAsk', 'allow')).toEqual(['read', 'test']);
	});

	it('bypassPermissions: protected writes run; deny refuses, the ask rule and the critical path ask', () => {
		const settingsEdit = rows.find((r) => r.id === 'settings')!.call;
		expect(run(settingsEdit, 'bypassPermissions').reason).toBe('protectedPathBypass');
		expect(ids('bypassPermissions', 'deny')).toEqual(['env']);
		expect(ids('bypassPermissions', 'ask')).toEqual(['migrate', 'rm-home']);
		expect(run(bash('rm -rf ~'), 'bypassPermissions').reason).toBe('criticalPath');
	});

	it('the protected path gets each mode’s own answer, whatever the rules say', () => {
		const call: ToolCall = { tool: 'Edit', path: '.claude/settings.json' };
		const withAllow = rulesOf({ allow: ['Edit(.claude/**)'] }, 'project');
		for (const m of ['default', 'acceptEdits', 'plan'] as Mode[])
			expect(decide(call, withAllow, m, env).reason, m).toBe('protectedPath');
		expect(decide(call, withAllow, 'dontAsk', env).decision).toBe('deny');
	});

	it('a project settings file can’t start you in auto or bypassPermissions', () => {
		for (const mode of ['auto', 'bypassPermissions']) {
			const file = JSON.stringify({ permissions: { defaultMode: mode } });
			expect(
				valueAt(resolveSettings({ project: file }), 'permissions.defaultMode')
			).toBeUndefined();
		}
		const plan = JSON.stringify({ permissions: { defaultMode: 'plan' } });
		expect(valueAt(resolveSettings({ project: plan }), 'permissions.defaultMode')).toBe('plan');
	});

	it('terminal task: acceptEdits edits the fares and their test, npm test asks', () => {
		for (const path of ['src/fares.ts', 'test/fares.test.ts'])
			expect(run({ tool: 'Edit', path }, 'acceptEdits').decision, path).toBe('allow');
		expect(run(bash('npm test'), 'acceptEdits')).toMatchObject({
			decision: 'ask',
			reason: 'prompt'
		});
	});

	it('try 1: touch runs in acceptEdits, but not behind a wrapper', () => {
		expect(run(bash('touch src/couchette.ts'), 'acceptEdits').decision).toBe('allow');
		expect(run(bash('timeout 5 touch src/couchette.ts'), 'acceptEdits').decision).toBe('ask');
	});

	it('try 2: mkdir outside the working directory only runs in bypassPermissions', () => {
		const runsIn = matrixModes.filter(
			(m) => run(bash('mkdir ../elsewhere'), m).decision === 'allow'
		);
		expect(runsIn).toEqual(['bypassPermissions']);
	});
});
