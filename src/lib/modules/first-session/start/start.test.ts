// Pins what the module's text claims about a first session in Manual mode, through sim/permissions.

import { describe, expect, it } from 'vitest';
import { decide } from '#lib/sim/permissions/decide.ts';
import type { ToolCall } from '#lib/sim/permissions/types.ts';
import { resolveSettings, valueAt } from '#lib/sim/settings/resolve.ts';
import { callLabel, parseCall } from '#lib/sim/permissions/call.ts';
import { env, task, turns } from './examples.ts';

const run = (call: ToolCall) => decide(call, [], 'default', env);
const bash = (command: string): ToolCall => ({ tool: 'Bash', command });
const parse = (text: string) => parseCall(text, env);
const turn = (id: string) => turns.find((t) => t.id === id)!;

describe('first-session/start', () => {
	it('decides every call of both prompts as the text says', () => {
		for (const t of turns)
			for (const st of t.steps) expect(run(st.call).decision, callLabel(st.call)).toBe(st.expect);
	});

	it('prompt 1 only reads: every call runs as a read or a read-only command', () => {
		for (const st of turn('explore').steps)
			expect(run(st.call), callLabel(st.call)).toMatchObject({
				decision: 'allow',
				reason: 'readOnly'
			});
	});

	it('prompt 2: the search, the read and git diff run; the edit and npm test ask', () => {
		const asks = turn('change')
			.steps.filter((st) => run(st.call).decision === 'ask')
			.map((st) => callLabel(st.call));
		expect(asks).toEqual(['Edit(src/cabins.ts)', 'Bash(npm test)']);
		for (const st of turn('change').steps)
			if (st.expect === 'ask') expect(run(st.call).reason).toBe('prompt');
	});

	it('the Manual-mode table: writes, commands and web fetches ask without a rule', () => {
		expect(run({ tool: 'Write', path: 'src/berths.ts' }).decision).toBe('ask');
		expect(run({ tool: 'WebFetch', url: 'https://example.com/fares' }).decision).toBe('ask');
		expect(run(bash('npm run seatmap -- 4')).decision).toBe('ask');
	});

	it('terminal task: started in default, reads run and npm test asks', () => {
		expect(task.start).toContain('--permission-mode default');
		expect(run(bash('npm test'))).toMatchObject({ decision: 'ask', reason: 'prompt' });
	});

	it('a project settings file can’t start the session in auto (the reason for the flag)', () => {
		const file = JSON.stringify({ permissions: { defaultMode: 'auto' } });
		expect(valueAt(resolveSettings({ project: file }), 'permissions.defaultMode')).toBeUndefined();
	});

	it('parses calls as the session shows them, and plain commands as Bash', () => {
		expect(parse('Read(~/.ssh/config)')).toEqual({ tool: 'Read', path: '/home/you/.ssh/config' });
		expect(parse('git push')).toEqual({ tool: 'Bash', command: 'git push' });
		expect(parse('Bash(npm test)')).toEqual({ tool: 'Bash', command: 'npm test' });
		expect(parse('WebFetch(https://x.dev)')).toEqual({ tool: 'WebFetch', url: 'https://x.dev' });
		expect(parse('  ')).toBeUndefined();
	});

	it('try 1: Read(.env) runs: a read inside the repo needs no rule, only a deny rule stops it', () => {
		expect(run(parse('Read(.env)')!)).toMatchObject({ decision: 'allow', reason: 'readOnly' });
		expect(run(bash('cat .env')).decision).toBe('allow');
	});

	it('try 2: find with a quoted glob runs, with an unquoted glob it asks', () => {
		expect(run(parse('find src -name "*.ts"')!).decision).toBe('allow');
		expect(run(parse('find src -name *.ts')!).decision).toBe('ask');
		expect(run(parse('ls src/*.ts')!).decision).toBe('allow');
	});

	it('try 3: reads outside the repo ask, whether by Read or by cat', () => {
		expect(run(parse('Read(~/.ssh/config)')!).decision).toBe('ask');
		expect(run(parse('cat ../notes.md')!).decision).toBe('ask');
	});

	it('try 4: git log runs, git commit and git push ask', () => {
		expect(run(bash('git log --oneline -5')).decision).toBe('allow');
		expect(run(bash('git commit -m "Count places"')).decision).toBe('ask');
		expect(run(bash('git push')).decision).toBe('ask');
	});
});
