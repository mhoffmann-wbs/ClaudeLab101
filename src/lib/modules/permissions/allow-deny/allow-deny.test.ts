// Pins what the module's text claims about its example settings, through the simulator.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decide } from '#lib/sim/permissions/decide.ts';
import { rulesOf } from '#lib/sim/permissions/rules.ts';
import type { Env, Mode, ToolCall } from '#lib/sim/permissions/types.ts';
import { scenarios, settings } from './examples.ts';

const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
type Perms = { allow: string[]; ask: string[]; deny: string[] };
const base = (JSON.parse(settings) as { permissions: Perms }).permissions;
const run = (call: ToolCall, perms: Perms = base, mode: Mode = 'default') =>
	decide(call, rulesOf(perms, 'project'), mode, env);
const byId = (id: string) => scenarios.find((s) => s.id === id)!.call;

describe('permissions/allow-deny', () => {
	it('starts the terminal task with the same settings as the lesson', () => {
		const lab = resolve(import.meta.dirname, '../../../../../starter/sleeper/lab/allow-deny.json');
		expect(JSON.parse(readFileSync(lab, 'utf8'))).toEqual(JSON.parse(settings));
	});

	it('decides every call as the text says', () => {
		for (const s of scenarios) {
			const out = run(s.call);
			expect({ decision: out.decision, reason: out.reason, rule: out.rule?.text }, s.id).toEqual({
				rule: undefined,
				...s.expect
			});
		}
	});

	it('try 1: allowing Bash(npm test) changes only npm test', () => {
		const perms = { ...base, allow: [...base.allow, 'Bash(npm test)'] };
		for (const s of scenarios) {
			const out = run(s.call, perms);
			if (s.id === 'npm-test')
				expect(out).toMatchObject({ decision: 'allow', reason: 'allowRule' });
			else expect(out.decision, s.id).toBe(s.expect.decision);
		}
	});

	it('try 2: with git push allowed, the compound command runs', () => {
		const perms = {
			allow: [...base.allow, 'Bash(git push *)'],
			ask: base.ask,
			deny: base.deny.filter((r) => r !== 'Bash(git push *)')
		};
		expect(run(byId('test-and-push'), perms).decision).toBe('allow');
	});

	it('try 3: dontAsk refuses every call that asked; bypassPermissions still asks for the ask rule and refuses the denied ones', () => {
		for (const s of scenarios) {
			const out = run(s.call, base, 'dontAsk');
			expect(out.decision, s.id).toBe(s.expect.decision === 'ask' ? 'deny' : s.expect.decision);
		}
		const bypass = scenarios.map((s) => [s.id, run(s.call, base, 'bypassPermissions').decision]);
		expect(bypass.filter(([, d]) => d === 'ask').map(([id]) => id)).toEqual(['migrate']);
		expect(bypass.filter(([, d]) => d === 'deny').map(([id]) => id)).toEqual([
			'push',
			'test-and-push',
			'read-env'
		]);
	});

	it('try 4: timeout is stripped, so the allow rule matches', () => {
		expect(run({ tool: 'Bash', command: 'timeout 60 npm run test' })).toMatchObject({
			decision: 'allow',
			rule: { text: 'Bash(npm run *)' }
		});
	});
});
