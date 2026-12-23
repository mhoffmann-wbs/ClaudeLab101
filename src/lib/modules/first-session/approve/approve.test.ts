// Pins what the module's text claims about answering permission prompts, through sim/permissions
// (decide, prompt) and sim/settings.

import { describe, expect, it } from 'vitest';
import { decide } from '#lib/sim/permissions/decide.ts';
import { promptFor } from '#lib/sim/permissions/prompt.ts';
import type { ToolCall } from '#lib/sim/permissions/types.ts';
import { calls, defaultAnswers, env, nextSession } from './examples.ts';
import { localRules, play } from './play.ts';

const bash = (command: string): ToolCall => ({ tool: 'Bash', command });
const statuses = (p: ReturnType<typeof play>) => p.steps.map((s) => s.status);

describe('first-session/approve', () => {
	it('the session: the read and git diff run, the edit and the test run ask', () => {
		expect(calls.map((c) => decide(c, [], 'default', env).decision)).toEqual([
			'allow',
			'ask',
			'ask',
			'allow'
		]);
	});

	it('the edit prompt offers the rest of the session, the Bash prompt "don’t ask again"', () => {
		const p = play(calls, defaultAnswers, env, false);
		expect(p.steps[1].prompt!.answers).toEqual(['yes', 'yesSession', 'no', 'noComment', 'esc']);
		expect(p.steps[2].prompt!.answers).toEqual(['yes', 'yesSave', 'no', 'noComment', 'esc']);
	});

	it('the pipe to tail needs no rule: the saved rule is Bash(npm test *) alone', () => {
		expect(play(calls, defaultAnswers, env, false).steps[2].prompt!.saves).toEqual([
			'Bash(npm test *)'
		]);
	});

	it('default answers: everything runs, the local file holds one allow rule', () => {
		const p = play(calls, defaultAnswers, env, false);
		expect(statuses(p)).toEqual(['ran', 'approved', 'approved', 'ran']);
		expect(JSON.parse(p.localFile!)).toEqual({ permissions: { allow: ['Bash(npm test *)'] } });
	});

	it('next session: npm test runs in any form, other scripts and the edit ask again', () => {
		const rules = localRules(play(calls, defaultAnswers, env, false).localFile);
		for (const probe of nextSession)
			expect(decide(probe.call, rules, 'default', env).decision, JSON.stringify(probe.call)).toBe(
				probe.expect
			);
	});

	it('the rest-of-session answer on the edit saves nothing', () => {
		const p = play(calls, { 1: 'yesSession', 2: 'yes' }, env, false);
		expect(p.steps[1].effect).toMatchObject({ session: true, saved: [] });
		expect(p.localFile).toBeUndefined();
	});

	it('Esc (or No) on the edit stops the turn: the tests are never run', () => {
		for (const a of ['esc', 'no'] as const) {
			const p = play(calls, { 1: a }, env, false);
			expect(statuses(p), a).toEqual(['ran', 'refused', 'notMade', 'notMade']);
			expect(p.stoppedAt).toBe(1);
		}
	});

	it('No with a comment: the edit doesn’t happen, Claude continues to the tests', () => {
		const p = play(calls, { 1: 'noComment', 2: 'yes' }, env, false);
		expect(statuses(p)).toEqual(['ran', 'refused', 'approved', 'ran']);
	});

	it('switch to auto mode appears only when auto mode is available, and switches the session', () => {
		expect(play(calls, defaultAnswers, env, false).steps[2].prompt!.answers).not.toContain(
			'yesAuto'
		);
		const p = play(calls, { 1: 'yes', 2: 'yesAuto' }, env, true);
		expect(p.steps[1].prompt!.answers).not.toContain('yesAuto');
		expect(p.steps[2].prompt!.answers).toContain('yesAuto');
		expect(p.auto).toBe(true);
		expect(p.localFile).toBeUndefined();
	});

	it('terminal task: npm test asks, offers Bash(npm test *), and runs without a prompt afterwards', () => {
		const out = decide(bash('npm test'), [], 'default', env);
		const prompt = promptFor(bash('npm test'), out, { mode: 'default', autoAvailable: false })!;
		expect(prompt.saves).toEqual(['Bash(npm test *)']);
		const rules = localRules(JSON.stringify({ permissions: { allow: prompt.saves } }));
		expect(decide(bash('npm test'), rules, 'default', env).decision).toBe('allow');
	});

	it('try: watch npm test offers only a one-time Yes', () => {
		const out = decide(bash('watch npm test'), [], 'default', env);
		const p = promptFor(bash('watch npm test'), out, { mode: 'default', autoAvailable: false })!;
		expect(p.answers).not.toContain('yesSave');
	});

	it('try: npm run test is a different command: Bash(npm test *) doesn’t cover it', () => {
		const rules = localRules(play(calls, defaultAnswers, env, false).localFile);
		expect(decide(bash('npm run test'), rules, 'default', env).decision).toBe('ask');
	});
});
