// automation/github-actions: the sleeper repo adds the docs' @claude workflow. Six comments arrive;
// the workflow's inputs are switches. github-actions.test.ts pins what the text claims through
// sim/actions, and that the starter's CI runs on pull requests.
// Docs: github-actions#interactive-and-automation-modes, #who-can-trigger-runs (cited in sim/actions).

import type { GhEvent, Workflow } from '#lib/sim/actions/action.ts';

/** The docs' workflow for @claude mentions. */
export const workflow: Workflow = {
	on: ['issue_comment', 'pull_request_review_comment'],
	ifContains: '@claude',
	idTokenWrite: true,
	apiKeySecret: true,
	allowedBots: [],
	allowedNonWriteUsers: [],
	githubToken: false
};

export interface Arrival {
	id: string;
	/** Where it was posted, as GitHub shows it. */
	where: string;
	event: GhEvent;
}

export const arrivals: Arrival[] = [
	{
		id: 'fix',
		where: 'issue #12',
		event: {
			name: 'issue_comment',
			actor: 'mara',
			access: 'write',
			body: '@claude children under 12 pay no couchette surcharge on NT401. Fix calcFare and open a PR.'
		}
	},
	{
		id: 'review',
		where: 'PR #31, src/seatmap.ts',
		event: {
			name: 'pull_request_review_comment',
			actor: 'mara',
			access: 'write',
			body: '@claude rename seatsLeft to placesLeft in this file.'
		}
	},
	{
		id: 'contributor',
		where: 'issue #14',
		event: {
			name: 'issue_comment',
			actor: 'lena',
			access: 'read',
			body: '@claude please add Linz as a stop on NT401.'
		}
	},
	{
		id: 'slash',
		where: 'issue #15',
		event: {
			name: 'issue_comment',
			actor: 'jonas',
			access: 'write',
			body: '/claude fix the typo in the README.'
		}
	},
	{
		id: 'suffix',
		where: 'PR #33',
		event: {
			name: 'issue_comment',
			actor: 'jonas',
			access: 'write',
			body: '@claude-bot what does migration 004 do?'
		}
	},
	{
		id: 'bot',
		where: 'PR #34',
		event: {
			name: 'issue_comment',
			actor: 'renovate[bot]',
			bot: true,
			access: 'write',
			body: '@claude update the lockfile and rerun the tests.'
		}
	}
];

/** The prompt the third TryThis sets. */
export const automationPrompt = 'Answer the comment that triggered this run.';

export const terminalPrompt =
	'Write .github/workflows/claude.yml so that an @claude comment on an issue or a pull request review runs the Claude Code GitHub Action, as in the docs’ example. Then tell me who can trigger it and whether our CI workflow runs on the commits Claude pushes.';
