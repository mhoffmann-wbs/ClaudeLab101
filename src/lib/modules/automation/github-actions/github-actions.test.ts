// Pins what automation/github-actions claims, through sim/actions (play.ts), and that the starter's
// CI runs on the pull requests Claude opens.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Workflow } from '#lib/sim/actions/action.ts';
import { automationPrompt, terminalPrompt, workflow } from './examples.ts';
import { play } from './play.ts';

const outcomes = (w: Workflow) =>
	Object.fromEntries(play(w).results.map((r) => [r.id, r.result.action ?? r.result.job]));

describe('automation/github-actions', () => {
	it('as set up: Mara’s two mentions run; Lena, /claude, @claude-bot and the bot don’t', () => {
		expect(outcomes(workflow)).toEqual({
			fix: 'runs',
			review: 'runs',
			contributor: 'rejectedWriteAccess',
			slash: 'skippedByIf',
			suffix: 'noTriggerPhrase',
			bot: 'rejectedBot'
		});
		const fix = play(workflow).results[0].result;
		expect(fix).toMatchObject({ mode: 'interactive', ciOnCommits: true });
	});

	it('try 1: Lena needs allowed_non_write_users and a github_token; with GITHUB_TOKEN, CI skips Claude’s commits', () => {
		expect(outcomes({ ...workflow, allowedNonWriteUsers: ['lena'] }).contributor).toBe(
			'rejectedWriteAccess'
		);
		const w = { ...workflow, allowedNonWriteUsers: ['lena'], githubToken: true };
		expect(outcomes(w).contributor).toBe('runs');
		expect(play(w).results.every((r) => r.result.ciOnCommits !== true)).toBe(true);
		expect(play(w).yaml).toContain('github_token: ${{ secrets.GITHUB_TOKEN }}');
	});

	it('try 2: allowed_bots lets renovate[bot] in', () => {
		expect(outcomes({ ...workflow, allowedBots: ['renovate[bot]'] }).bot).toBe('runs');
	});

	it('try 3: with a prompt, @claude-bot runs too; /claude only once the if is gone', () => {
		const auto = { ...workflow, prompt: automationPrompt };
		expect(outcomes(auto)).toMatchObject({ suffix: 'runs', slash: 'skippedByIf' });
		expect(play(auto).results[0].result.mode).toBe('automation');
		expect(outcomes({ ...auto, ifContains: undefined }).slash).toBe('runs');
	});

	it('without id-token: write the default app authentication fails', () => {
		expect(outcomes({ ...workflow, idTokenWrite: false }).fix).toBe('noIdToken');
	});
});

describe('automation/github-actions starter and terminal task', () => {
	it('the starter’s CI runs on pull_request, so Claude’s PRs get tested', () => {
		const ci = readFileSync(
			resolve(import.meta.dirname, '../../../../../starter/sleeper/.github/workflows/ci.yml'),
			'utf8'
		);
		expect(ci).toMatch(/^ {2}pull_request:/m);
	});

	it('the content uses the prompt examples.ts names', () => {
		for (const lang of ['en', 'de']) {
			const text = readFileSync(`${import.meta.dirname}/content.${lang}.md`, 'utf8');
			expect(text).toContain('prompt={terminalPrompt}');
			expect(text).toContain('start="claude --permission-mode default"');
		}
		expect(terminalPrompt).toContain('.github/workflows/claude.yml');
	});
});
