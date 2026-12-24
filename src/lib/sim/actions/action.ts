// The Claude Code GitHub Action (`anthropics/claude-code-action@v1`) in a workflow: for a GitHub
// event, does the job start, does the action let Claude run, in which mode, and does CI run on the
// commits Claude pushes?
//
// Docs (Claude Code, see CC_VERSION in sim/version.ts):
// - github-actions#interactive-and-automation-modes: no `prompt` input → interactive: Claude responds
//   to the trigger phrase (`@claude`, `trigger_phrase`) in an issue or PR comment, a PR review, or
//   the body or title of a newly opened issue. A `prompt` → automation: runs without a mention.
// - github-actions#who-can-trigger-runs: on issue and pull request events the actor needs write
//   access, unless listed in `allowed_non_write_users` with your own `github_token`; events no user
//   authors (`schedule`) skip that check. A bot actor is rejected on every event unless listed in
//   `allowed_bots`. Either check failing fails the run.
// - github-actions#respond-to-@claude-mentions (the example workflow): `id-token: write` is required for
//   the default GitHub App authentication; the job's `if: contains(github.event.comment.body,
//   '@claude')` keeps runners from starting on other comments; the action checks the phrase itself.
// - github-actions#claude-not-responding-to-@claude-commands: the comment must contain `@claude` as a
//   complete word, not `/claude` or `@claude-bot`; the API key or OAuth token must be in the secrets.
// - github-actions#ci-not-running-on-claude’s-commits: GitHub doesn't trigger workflows on commits
//   made with the default `GITHUB_TOKEN`; without `github_token` the action authenticates as the
//   Claude GitHub App, and CI runs if its triggers include the events Claude's pushes produce.
// - github-actions#run-a-skill: on public repositories GitHub withholds secrets from runs that
//   fork pull requests trigger.
// - GitHub's `contains()` compares strings without regard to case
//   (docs.github.com/actions/reference/workflows-and-actions/expressions#contains).
//
// Left out: the cloud providers and workload identity federation, `plugins`, `settings`,
// `claude_args` (sim/headless reads those), what Claude does once it runs, whether the trigger
// phrase match ignores case (the docs don't say; matched as written), events other than those
// below, and the schedule's own rules (default branch, the user who last changed the cron).

export type EventName =
	'issue_comment' | 'pull_request_review_comment' | 'issues' | 'pull_request' | 'schedule';

export interface Workflow {
	/** The events under `on:`. */
	on: EventName[];
	/** The job's `if: contains(github.event.comment.body, '<text>')`, if it has one. */
	ifContains?: string;
	/** `permissions: id-token: write`. */
	idTokenWrite: boolean;
	/** `anthropic_api_key` (or the OAuth token) is set from the repository secrets. */
	apiKeySecret: boolean;
	prompt?: string;
	triggerPhrase?: string;
	allowedBots: string[];
	allowedNonWriteUsers: string[];
	/** `github_token: ${{ secrets.GITHUB_TOKEN }}`; without it the action uses the Claude GitHub App. */
	githubToken: boolean;
}

export interface GhEvent {
	name: EventName;
	actor: string;
	bot?: boolean;
	/** The actor's access to the repository. */
	access?: 'write' | 'read';
	/** The comment or review body, or the new issue's body. */
	body?: string;
	/** A new issue's title. */
	title?: string;
	/** A pull request from a fork of a public repository. */
	fromFork?: boolean;
}

export type JobStatus = 'notTriggered' | 'skippedByIf' | 'starts';
export type ActionStatus =
	| 'runs'
	| 'rejectedWriteAccess'
	| 'rejectedBot'
	| 'noApiKey' // no secret, or GitHub withheld it (fork PR)
	| 'noIdToken' // the default app authentication needs id-token: write
	| 'noTriggerPhrase'; // interactive mode, no trigger phrase as a whole word

export interface ActionResult {
	job: JobStatus;
	action?: ActionStatus;
	mode?: 'interactive' | 'automation';
	/** For a run: do the commits Claude pushes trigger the repo's other workflows? */
	ciOnCommits?: boolean;
}

export const DEFAULT_TRIGGER = '@claude';
const COMMENT_EVENTS = new Set<EventName>(['issue_comment', 'pull_request_review_comment']);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Is the phrase in the text as a complete word (`@claude`, not `/claude` or `@claude-bot`)? */
export function hasTriggerPhrase(text: string, phrase = DEFAULT_TRIGGER): boolean {
	return new RegExp(`(^|[\\s(])${escape(phrase)}(?![\\w-])`).test(text);
}

export function runAction(w: Workflow, e: GhEvent): ActionResult {
	if (!w.on.includes(e.name)) return { job: 'notTriggered' };
	if (w.ifContains !== undefined) {
		// Only comment events have a comment body; elsewhere the expression is false.
		const body = COMMENT_EVENTS.has(e.name) ? (e.body ?? '').toLowerCase() : '';
		if (!body.includes(w.ifContains.toLowerCase())) return { job: 'skippedByIf' };
	}
	const mode = w.prompt ? 'automation' : 'interactive';
	const fail = (action: ActionStatus): ActionResult => ({ job: 'starts', action, mode });

	if (e.name !== 'schedule' && e.access !== 'write') {
		const listed = w.allowedNonWriteUsers.includes(e.actor) && w.githubToken;
		if (!listed) return fail('rejectedWriteAccess');
	}
	if (e.bot && !w.allowedBots.includes(e.actor)) return fail('rejectedBot');
	if (!w.apiKeySecret || e.fromFork) return fail('noApiKey');
	if (!w.githubToken && !w.idTokenWrite) return fail('noIdToken');
	if (mode === 'interactive') {
		const phrase = w.triggerPhrase || DEFAULT_TRIGGER;
		const texts =
			e.name === 'issues'
				? [e.title ?? '', e.body ?? '']
				: COMMENT_EVENTS.has(e.name)
					? [e.body ?? '']
					: [];
		if (!texts.some((t) => hasTriggerPhrase(t, phrase))) return fail('noTriggerPhrase');
	}
	return { job: 'starts', action: 'runs', mode, ciOnCommits: !w.githubToken };
}

/** The workflow file for these settings, in the docs' layout. */
export function workflowYaml(w: Workflow): string {
	const on = w.on
		.map((n) =>
			n === 'schedule'
				? '  schedule:\n    - cron: "0 9 * * *"'
				: `  ${n}:\n    types: [${n === 'issues' || n === 'pull_request' ? 'opened' : 'created'}]`
		)
		.join('\n');
	const perms = [
		'contents: write',
		'pull-requests: write',
		'issues: write',
		...(w.idTokenWrite ? ['id-token: write'] : []),
		'actions: read'
	];
	const withLines = [
		'anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}',
		...(w.prompt ? [`prompt: ${JSON.stringify(w.prompt)}`] : []),
		...(w.triggerPhrase && w.triggerPhrase !== DEFAULT_TRIGGER
			? [`trigger_phrase: ${JSON.stringify(w.triggerPhrase)}`]
			: []),
		...(w.allowedBots.length ? [`allowed_bots: ${JSON.stringify(w.allowedBots.join(','))}`] : []),
		...(w.allowedNonWriteUsers.length
			? [`allowed_non_write_users: ${JSON.stringify(w.allowedNonWriteUsers.join(','))}`]
			: []),
		...(w.githubToken ? ['github_token: ${{ secrets.GITHUB_TOKEN }}'] : [])
	];
	return [
		'name: Claude Code',
		'on:',
		on,
		'jobs:',
		'  claude:',
		...(w.ifContains !== undefined
			? [`    if: contains(github.event.comment.body, '${w.ifContains}')`]
			: []),
		'    runs-on: ubuntu-latest',
		'    permissions:',
		...perms.map((p) => `      ${p}`),
		'    steps:',
		'      - uses: actions/checkout@v6',
		'        with:',
		'          fetch-depth: 1',
		'      - uses: anthropics/claude-code-action@v1',
		'        with:',
		...withLines.map((l) => `          ${l}`),
		''
	].join('\n');
}
