// The permission prompt, pinned from the docs: permissions#permission-system (P#…),
// permission-modes#switch-permission-modes (M#…), and the examples they give.

import { describe, expect, it } from 'vitest';
import { decide } from './decide.ts';
import { effectOf, promptFor, saveToLocal, type PromptContext } from './prompt.ts';
import { rulesOf } from './rules.ts';
import type { Env, Rule, ToolCall } from './types.ts';

const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
const manual: PromptContext = { mode: 'default', autoAvailable: false };
const prompt = (call: ToolCall, ctx = manual, rules: Rule[] = []) =>
	promptFor(call, decide(call, rules, ctx.mode, env), ctx);
const bash = (command: string): ToolCall => ({ tool: 'Bash', command });

describe('the permission prompt (P#permission-system)', () => {
	it('only a call that asks gets a prompt', () => {
		expect(prompt(bash('git status'))).toBeUndefined();
		expect(prompt(bash('npm test'))).toBeDefined();
	});

	it('the docs’ Bash prompt: Yes; don’t ask again for npm test *; switch to auto; No', () => {
		const p = prompt(bash('npm test'), { mode: 'default', autoAvailable: true })!;
		expect(p.answers.filter((a) => a !== 'noComment' && a !== 'esc')).toEqual([
			'yes',
			'yesSave',
			'yesAuto',
			'no'
		]);
		expect(p.saves).toEqual(['Bash(npm test *)']);
	});

	it('switch to auto mode only appears when auto mode is available (M#switch-permission-modes)', () => {
		expect(prompt(bash('npm test'))!.answers).not.toContain('yesAuto');
		const acceptEdits = { mode: 'acceptEdits', autoAvailable: true } as const;
		expect(prompt(bash('npm test'), acceptEdits)!.answers).toContain('yesAuto');
	});

	it('… and not on a prompt an ask rule forces; that prompt still offers don’t ask again', () => {
		const rules = rulesOf({ ask: ['Bash(npm run db:migrate *)'] }, 'project');
		const p = prompt(bash('npm run db:migrate'), { mode: 'default', autoAvailable: true }, rules)!;
		expect(p.answers).not.toContain('yesAuto');
		expect(p.saves).toEqual(['Bash(npm run db:migrate *)']);
	});

	it('a local allow saved from that prompt doesn’t outrank the project ask rule (settings#troubleshoot)', () => {
		const rules = [
			...rulesOf({ ask: ['Bash(npm run db:migrate *)'] }, 'project'),
			...rulesOf({ allow: ['Bash(npm run db:migrate *)'] }, 'local')
		];
		expect(decide(bash('npm run db:migrate'), rules, 'default', env).decision).toBe('ask');
	});

	it('a compound command saves a rule per subcommand that needs approval (P#compound-commands)', () => {
		expect(prompt(bash('git status && npm test'))!.saves).toEqual(['Bash(npm test *)']);
		expect(prompt(bash('npm test 2>&1 | tail -20'))!.saves).toEqual(['Bash(npm test *)']);
		expect(prompt(bash('npm install && npm run build && npm test'))!.saves).toHaveLength(3);
	});

	it('… up to 5 rules', () => {
		const command = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((x) => `make ${x}`).join(' && ');
		expect(prompt(bash(command))!.saves).toHaveLength(5);
	});

	it('the saved rule approves the command afterwards, whatever precedes the &&', () => {
		const saved = rulesOf({ allow: prompt(bash('git status && npm test'))!.saves }, 'local');
		for (const c of ['npm test', 'ls && npm test', 'npm test -- test/cabins.test.ts'])
			expect(decide(bash(c), saved, 'default', env).decision, c).toBe('allow');
	});

	it('exec wrappers and find actions offer only a one-time Yes (P#exec-wrappers-and-find-actions)', () => {
		for (const c of ['watch npm test', 'find build -type f -delete']) {
			const p = prompt(bash(c))!;
			expect(p.answers, c).not.toContain('yesSave');
			expect(p.oneTimeOnly, c).toBe('execOrFindAction');
		}
	});

	it('file prompts: the approval lasts until the session ends and is never saved', () => {
		const p = prompt({ tool: 'Edit', path: 'src/cabins.ts' })!;
		expect(p.answers).toContain('yesSession');
		expect(p.answers).not.toContain('yesSave');
		expect(effectOf('yesSession', p)).toMatchObject({ runs: true, session: true, saved: [] });
	});

	it('WebFetch saves per domain and takes no comment', () => {
		const p = prompt({ tool: 'WebFetch', url: 'https://www.oebb.at/fahrplan' })!;
		expect(p.saves).toEqual(['WebFetch(domain:www.oebb.at)']);
		expect(p.answers).not.toContain('noComment');
	});
});

describe('answering (P#add-a-comment-when-you-answer-a-permission-prompt)', () => {
	const p = prompt(bash('npm test'))!;

	it('No with a comment: the call doesn’t run, Claude gets the reason and continues', () => {
		expect(effectOf('noComment', p)).toMatchObject({ runs: false, continues: true });
	});

	it('No without a comment, and Esc, stop the turn', () => {
		for (const a of ['no', 'esc'] as const)
			expect(effectOf(a, p), a).toMatchObject({ runs: false, continues: false });
	});

	it('don’t ask again writes allow rules to .claude/settings.local.json, merged and deduplicated', () => {
		const once = saveToLocal(undefined, effectOf('yesSave', p).saved);
		expect(JSON.parse(once)).toEqual({ permissions: { allow: ['Bash(npm test *)'] } });
		const twice = saveToLocal(once, ['Bash(npm test *)', 'WebFetch(domain:example.com)']);
		expect(JSON.parse(twice).permissions.allow).toEqual([
			'Bash(npm test *)',
			'WebFetch(domain:example.com)'
		]);
	});
});
