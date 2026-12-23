// Pins which hooks run at each moment of the lesson, and the answers its TryThis tasks lead to,
// through sim/hooks (selectHooks over the settings as sim/settings resolves them).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hookConfig } from '#lib/sim/hooks/config.ts';
import { selectHooks, type HookEvent, type Trigger } from '#lib/sim/hooks/run.ts';
import type { Env } from '#lib/sim/permissions/types.ts';
import { resolveSettings } from '#lib/sim/settings/resolve.ts';
import { handlerIds, moments, settings } from './examples.ts';

const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };

function fire(text: string, event: HookEvent, trigger: Trigger) {
	const sel = selectHooks(hookConfig(resolveSettings({ cli: text })), event, trigger, env);
	return {
		runs: sel.runs.map((s) => handlerIds[s.handler.command] ?? s.handler.command),
		skipped: Object.fromEntries(
			sel.skipped.map((s) => [handlerIds[s.handler.command] ?? s.handler.command, s.reason])
		)
	};
}
const at = (text: string, id: string, event: HookEvent) => {
	const f = moments.find((m) => m.id === id)!.fires.find((x) => x.event === event)!;
	return fire(text, event, f.trigger);
};
const edit = (from: string, to: string) => {
	if (!settings.includes(from)) throw new Error(from);
	return settings.replace(from, to);
};

describe('hooks/events', () => {
	it('starts the terminal task with the same hooks as the lesson', () => {
		const lab = resolve(import.meta.dirname, '../../../../../starter/sleeper/lab/hooks.json');
		expect(JSON.parse(readFileSync(lab, 'utf8'))).toEqual(JSON.parse(settings));
	});

	it('names every handler of the settings', () => {
		const cfg = hookConfig(resolveSettings({ cli: settings }));
		const commands = Object.values(cfg.hooks).flatMap((g) =>
			g!.flatMap((x) => x.hooks.map((h) => h.command))
		);
		expect(commands.map((c) => handlerIds[c])).not.toContain(undefined);
	});

	it.each(moments.flatMap((m) => m.fires.map((f) => [m.id, f.event, f] as const)))(
		'%s → %s runs and skips as the lesson says',
		(_, event, f) => {
			expect(fire(settings, event, f.trigger)).toEqual({ runs: f.runs, skipped: f.skipped });
		}
	);

	it('try 1: `if` Bash(git *) also runs the push hook for git status', () => {
		const text = edit('"if": "Bash(git push *)"', '"if": "Bash(git *)"');
		expect(at(text, 'status', 'PreToolUse').runs).toEqual(['push']);
		expect(at(text, 'testAndPush', 'PreToolUse').runs).toEqual(['push']);
	});

	it('try 2: a matcher on Stop changes nothing (Stop has no matcher support)', () => {
		const text = edit(
			'"Stop": [\n      {\n        "hooks"',
			'"Stop": [\n      {\n        "matcher": "Bash",\n        "hooks"'
		);
		expect(at(text, 'stop', 'Stop').runs).toEqual(['status']);
	});

	it('try 3: an `if` on the Stop handler stops it from running at all', () => {
		const text = edit(
			'{ "type": "command", "command": "git status --short" }',
			'{ "type": "command", "if": "Bash(git *)", "command": "git status --short" }'
		);
		expect(at(text, 'stop', 'Stop')).toEqual({ runs: [], skipped: { status: 'ifOffToolEvent' } });
	});

	it('try 4: a second handler with if Write(src/fares.ts) is what covers Write', () => {
		const text = edit(
			'"if": "Edit(src/fares.ts)",\n            "command": "node --test test/fares.test.ts"\n          }',
			'"if": "Edit(src/fares.ts)",\n            "command": "node --test test/fares.test.ts"\n          },\n          {\n            "type": "command",\n            "if": "Write(src/fares.ts)",\n            "command": "node --test test/fares.test.ts"\n          }'
		);
		const call = { tool: 'Write', path: 'src/fares.ts' } as const;
		expect(fire(text, 'PostToolUse', { call }).runs).toEqual(['faresTest']);
	});
});

describe('hooks/events: the terminal task', () => {
	it('both blocks happen before any permission check, in acceptEdits too (hooks#pretooluse-decision-control)', async () => {
		const { combine, decideWithHooks } = await import('#lib/sim/hooks/run.ts');
		const blocked = combine('PreToolUse', [{ exit: 2, stderr: 'no' }]);
		for (const call of [
			{ tool: 'Edit', path: 'src/legacy/tariff.cjs' },
			{ tool: 'Bash', command: 'git push origin main' }
		] as const)
			expect(decideWithHooks(call, blocked, [], 'acceptEdits', env)).toMatchObject({
				decision: 'deny',
				reason: 'hookDeny'
			});
	});
});
