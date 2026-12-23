// Pins what the module claims about a PreToolUse hook's replies, the per-event table and the
// terminal task, through sim/hooks (interpret, combine, decideWithHooks) and sim/settings.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
	combine,
	decideWithHooks,
	interpret,
	type HookEvent,
	type HookResult
} from '#lib/sim/hooks/run.ts';
import type { Env, ToolCall } from '#lib/sim/permissions/types.ts';
import { permissionRules, resolveSettings } from '#lib/sim/settings/resolve.ts';
import { calls, replies, settings, task } from './examples.ts';
import { eventRows } from './events.ts';

const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
const rules = permissionRules(resolveSettings({ cli: settings }));
const run = (call: ToolCall, result: HookResult) =>
	decideWithHooks(call, combine('PreToolUse', [result]), rules, 'default', env);
const repo = resolve(import.meta.dirname, '../../../../../starter/sleeper');

describe('hooks/exit-codes', () => {
	it('starts the terminal task with the same settings as the lesson', () => {
		const lab = JSON.parse(readFileSync(resolve(repo, 'lab/exit-codes.json'), 'utf8'));
		expect(lab).toEqual(JSON.parse(settings));
	});

	it.each(replies.map((r) => [r.id, r] as const))(
		'%s: each call ends as the matrix says',
		(_, r) => {
			expect(calls.map((c) => run(c.call, r.result).decision)).toEqual(r.expect);
			expect(run(calls[2].call, r.result).reason).toBe(r.pushReason);
		}
	);

	it('exit 1 and broken JSON are non-blocking errors: the call goes ahead', () => {
		const by = (id: string) => replies.find((r) => r.id === id)!.result;
		expect(interpret(by('exit1')).kind).toBe('nonBlocking');
		expect(interpret(by('brokenJson'))).toMatchObject({ kind: 'nonBlocking', parseError: true });
		expect(combine('PreToolUse', [by('exit1')]).failed).toBe(1);
	});

	it('exit 2: the stderr is the reason Claude sees; a JSON deny gives its own reason', () => {
		const by = (id: string) => replies.find((r) => r.id === id)!.result;
		expect(combine('PreToolUse', [by('exit2')]).reasons).toEqual([
			'Not now: the release freeze runs until Friday.'
		]);
		expect(combine('PreToolUse', [by('jsonDeny')]).reasons).toEqual([
			'Not now: the release freeze runs until Friday.'
		]);
	});

	it('additionalContext reaches Claude and changes no decision', () => {
		const r = replies.find((x) => x.id === 'context')!.result;
		expect(combine('PreToolUse', [r]).context).toEqual([
			'main is protected: open a pull request instead.'
		]);
	});

	it('the per-event table: what exit 2 with a stderr does on each event', () => {
		for (const row of eventRows) {
			const o = combine(row.event as HookEvent, [{ exit: 2, stderr: 'why' }]);
			const goesTo = o.reasons.length ? 'claude' : o.userMessages.length ? 'you' : 'nobody';
			// On PostToolUse `blocked` is feedback next to the result: the tool has already run.
			const stops =
				row.event === 'PreToolUse'
					? o.permissionDecision === 'deny'
					: row.event === 'PostToolUse'
						? false
						: o.blocked;
			if (row.event === 'PostToolUse') expect(o.blocked).toBe(true);
			expect({ stops, goesTo }, row.event).toEqual({ stops: row.stops, goesTo: row.goesTo });
		}
	});

	it('try: updatedInput changes what the rules check (a dry run)', () => {
		const r: HookResult = {
			exit: 0,
			stdout: JSON.stringify({
				hookSpecificOutput: {
					hookEventName: 'PreToolUse',
					updatedInput: { command: 'npm test' }
				}
			})
		};
		expect(run(calls[2].call, r)).toMatchObject({ decision: 'allow', reason: 'allowRule' });
	});

	it('terminal task: with HOOK_REPLY=allow the seat map runs, the migration still asks', () => {
		const allow = (() => {
			const out = execFileSync(process.execPath, ['.claude/hooks/reply.ts'], {
				cwd: repo,
				input: '{}',
				env: { ...process.env, HOOK_REPLY: 'allow' },
				encoding: 'utf8'
			});
			return { exit: 0, stdout: out };
		})();
		const [seatmap, migrate] = task.calls.map((c) => run(c, allow));
		expect([seatmap.decision, seatmap.reason]).toEqual(['allow', 'hookAllow']);
		expect([migrate.decision, migrate.reason]).toEqual(['ask', 'askRule']);
	});
});
