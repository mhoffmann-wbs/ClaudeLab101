// Cases from github-actions (#interactive-and-automation-modes, #who-can-trigger-runs,
// #respond-to-@claude-mentions, #claude-not-responding-to-@claude-commands,
// #ci-not-running-on-claude’s-commits, #run-a-skill).

import { describe, expect, it } from 'vitest';
import {
	hasTriggerPhrase,
	runAction,
	workflowYaml,
	type GhEvent,
	type Workflow
} from './action.ts';

/** The docs' @claude workflow. */
const docs: Workflow = {
	on: ['issue_comment', 'pull_request_review_comment'],
	ifContains: '@claude',
	idTokenWrite: true,
	apiKeySecret: true,
	allowedBots: [],
	allowedNonWriteUsers: [],
	githubToken: false
};
const comment = (body: string, extra: Partial<GhEvent> = {}): GhEvent => ({
	name: 'issue_comment',
	actor: 'mara',
	access: 'write',
	body,
	...extra
});

describe('the trigger phrase (#claude-not-responding-to-@claude-commands)', () => {
	it('@claude as a complete word, not /claude or @claude-bot', () => {
		expect(hasTriggerPhrase('@claude fix the TypeError in the user dashboard component')).toBe(
			true
		);
		expect(hasTriggerPhrase('please, @claude: have a look')).toBe(true);
		expect(hasTriggerPhrase('/claude fix it')).toBe(false);
		expect(hasTriggerPhrase('@claude-bot fix it')).toBe(false);
	});
});

describe('the docs’ @claude workflow', () => {
	it('a maintainer’s mention runs Claude in interactive mode, and CI runs on its commits', () => {
		expect(
			runAction(docs, comment('@claude implement this feature based on the issue description'))
		).toEqual({
			job: 'starts',
			action: 'runs',
			mode: 'interactive',
			ciOnCommits: true
		});
	});

	it('the if keeps the runner from starting on other comments; GitHub’s contains ignores case', () => {
		expect(runAction(docs, comment('/claude fix it')).job).toBe('skippedByIf');
		expect(runAction(docs, comment('@Claude fix it')).job).toBe('starts');
	});

	it('@claude-bot passes the if, but the action finds no trigger phrase', () => {
		expect(runAction(docs, comment('@claude-bot fix it'))).toMatchObject({
			job: 'starts',
			action: 'noTriggerPhrase'
		});
	});

	it('events not under on: don’t start the job; with the if, non-comment events skip it', () => {
		expect(
			runAction(docs, { name: 'issues', actor: 'mara', access: 'write', title: '@claude x' }).job
		).toBe('notTriggered');
		const withIssues = { ...docs, on: [...docs.on, 'issues' as const] };
		expect(
			runAction(withIssues, { name: 'issues', actor: 'mara', access: 'write', title: '@claude x' })
				.job
		).toBe('skippedByIf');
		expect(
			runAction(
				{ ...withIssues, ifContains: undefined },
				{ name: 'issues', actor: 'mara', access: 'write', title: '@claude x' }
			).action
		).toBe('runs');
	});
});

describe('who can trigger runs (#who-can-trigger-runs)', () => {
	it('without write access: rejected, unless allowed_non_write_users with your own github_token', () => {
		const lena = comment('@claude add my station', { actor: 'lena', access: 'read' });
		expect(runAction(docs, lena).action).toBe('rejectedWriteAccess');
		expect(runAction({ ...docs, allowedNonWriteUsers: ['lena'] }, lena).action).toBe(
			'rejectedWriteAccess'
		);
		expect(
			runAction({ ...docs, allowedNonWriteUsers: ['lena'], githubToken: true }, lena).action
		).toBe('runs');
	});

	it('a bot is rejected unless allowed_bots lists it', () => {
		const bot = comment('@claude update the lockfile', { actor: 'renovate[bot]', bot: true });
		expect(runAction(docs, bot).action).toBe('rejectedBot');
		expect(runAction({ ...docs, allowedBots: ['renovate[bot]'] }, bot).action).toBe('runs');
	});

	it('a schedule skips the write-access check, and automation mode needs no mention', () => {
		const daily: Workflow = {
			...docs,
			on: ['schedule'],
			ifContains: undefined,
			prompt: 'Summarize yesterday'
		};
		expect(runAction(daily, { name: 'schedule', actor: 'mara' })).toMatchObject({
			action: 'runs',
			mode: 'automation'
		});
	});
});

describe('authentication and CI', () => {
	it('no secret, or a fork pull request on a public repo: no API key', () => {
		expect(runAction({ ...docs, apiKeySecret: false }, comment('@claude x')).action).toBe(
			'noApiKey'
		);
		expect(runAction(docs, comment('@claude x', { fromFork: true })).action).toBe('noApiKey');
	});

	it('the default app authentication needs id-token: write', () => {
		expect(runAction({ ...docs, idTokenWrite: false }, comment('@claude x')).action).toBe(
			'noIdToken'
		);
		expect(
			runAction({ ...docs, idTokenWrite: false, githubToken: true }, comment('@claude x')).action
		).toBe('runs');
	});

	it('with the default GITHUB_TOKEN, CI doesn’t run on Claude’s commits', () => {
		expect(runAction({ ...docs, githubToken: true }, comment('@claude x')).ciOnCommits).toBe(false);
	});
});

describe('workflowYaml', () => {
	it('writes the docs’ example for the docs’ settings', () => {
		const y = workflowYaml(docs);
		expect(y).toContain("    if: contains(github.event.comment.body, '@claude')");
		expect(y).toContain('      id-token: write');
		expect(y).toContain('      - uses: anthropics/claude-code-action@v1');
		expect(y).toContain('          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}');
		expect(y).not.toContain('github_token');
		expect(workflowYaml({ ...docs, allowedBots: ['renovate[bot]'] })).toContain(
			'allowed_bots: "renovate[bot]"'
		);
	});
});
