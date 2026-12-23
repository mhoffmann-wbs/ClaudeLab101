// Pins sim/skills to the docs' own tables and examples (skills, context-window).

import { describe, expect, it } from 'vitest';
import { compact, type ContextItem } from '#lib/sim/context/budget.ts';
import { rulesOf } from '#lib/sim/permissions/rules.ts';
import type { Env } from '#lib/sim/permissions/types.ts';
import { injectedCheck } from './check.ts';
import { listingEntry, MAX_DESC_CHARS, menuEntry, parseSkill, type Override } from './define.ts';
import { render, splitArgs, whoInvokes, type RenderInput } from './invoke.ts';
import { addInvocation, reattach } from './lifecycle.ts';

const env: Env = { cwd: '/home/you/app', home: '/home/you' };
const text = (r: ReturnType<typeof render>) => (r.ok ? r.text : `ABORT ${r.reason}`);

describe('frontmatter (skills#frontmatter-reference)', () => {
	it('the deploy example: name, description, both flags; the directory name also invokes it', () => {
		const def = parseSkill(
			'---\nname: deploy\ndescription: Deploy the application to production\ncontext: fork\ndisable-model-invocation: true\n---\n\nDeploy the application:\n1. Run the test suite',
			'deploy-staging'
		);
		expect(def.name).toBe('deploy');
		expect(def.names).toEqual(['deploy', 'deploy-staging']);
		expect(def.disableModelInvocation).toBe(true);
		expect(def.context).toBe('fork');
		expect(def.body).toBe('Deploy the application:\n1. Run the test suite');
	});

	it('without description, the first non-empty line of the content; without name, the directory', () => {
		const def = parseSkill(
			'---\nuser-invocable: no\n---\n\n\nRun the checks first.\nThen …',
			'checks'
		);
		expect(def.name).toBe('checks');
		expect(def.description).toBe('Run the checks first.');
		expect(def.descriptionFrom).toBe('content');
		expect(def.userInvocable).toBe(false);
	});

	it('booleans take yes/no/on/off/1/0 in any case', () => {
		for (const [v, b] of [
			['yes', true],
			['On', true],
			['1', true],
			['TRUE', true],
			['no', false],
			['OFF', false],
			['0', false]
		] as const)
			expect(
				parseSkill(`---\ndisable-model-invocation: ${v}\n---\nx`, 'x').disableModelInvocation
			).toBe(b);
	});

	it('an unknown field is ignored without an error', () => {
		const def = parseSkill('---\ndescription: d\nallowed_tools: Read\n---\nx', 'x');
		expect(def.unknown).toEqual(['allowed_tools']);
		expect(def.allowedTools).toEqual([]);
	});

	it('`---` not on the first line: the whole file is content', () => {
		const def = parseSkill('\n---\ndescription: d\n---\nBody', 'x');
		expect(def.frontmatter).toBe('none');
		expect(def.description).toBe('---');
		expect(def.body).toBe('---\ndescription: d\n---\nBody');
	});

	it('YAML that doesn’t parse: the skill loads with no fields set', () => {
		const def = parseSkill('---\nname: deploy\ndescription: "unclosed\n---\nDeploy it.', 'ship-it');
		expect(def.frontmatter).toBe('yamlError');
		expect(def.name).toBe('ship-it');
		expect(def.descriptionFrom).toBe('content');
		expect(def.body).toBe('Deploy it.');
	});

	it('allowed-tools as a space-separated string keeps each rule whole', () => {
		const def = parseSkill(
			'---\nallowed-tools: Bash(git add *) Bash(git commit *) Bash(git status *)\n---\n',
			'commit'
		);
		expect(def.allowedTools).toEqual([
			'Bash(git add *)',
			'Bash(git commit *)',
			'Bash(git status *)'
		]);
		expect(parseSkill('---\nallowed-tools: Read, Grep\n---\n', 'r').allowedTools).toEqual([
			'Read',
			'Grep'
		]);
		expect(parseSkill('---\narguments: [issue, branch]\n---\n', 'r').arguments).toEqual([
			'issue',
			'branch'
		]);
	});
});

describe('who sees and invokes it (skills#control-who-invokes-a-skill)', () => {
	const base = '---\nname: deploy\ndescription: Deploy the application to production\n';
	const def = (extra = '') => parseSkill(`${base}${extra}---\nDeploy $ARGUMENTS`, 'deploy');

	it('the docs’ table: default, disable-model-invocation, user-invocable: false', () => {
		expect(listingEntry(def()).shown).toBe('full');
		expect(whoInvokes(def(), '/deploy').refused).toBeUndefined();
		expect(whoInvokes(def(), 'ship it to production').refused).toBeUndefined();

		const manual = def('disable-model-invocation: true\n');
		expect(listingEntry(manual)).toMatchObject({ shown: 'hidden', why: 'disableModelInvocation' });
		expect(whoInvokes(manual, '/deploy').refused).toBeUndefined();
		expect(whoInvokes(manual, 'ship it to production').refused).toBe('notForClaude');

		const background = def('user-invocable: false\n');
		expect(listingEntry(background).shown).toBe('full');
		expect(menuEntry(background).listed).toBe(false);
		expect(whoInvokes(background, '/deploy').refused).toBe('notUserInvocable');
		expect(whoInvokes(background, 'ship it to production').refused).toBeUndefined();
	});

	it('where you write the name (#where-you-write-the-skills-name)', () => {
		const manual = def('disable-model-invocation: true\n');
		expect(whoInvokes(manual, '/deploy staging')).toEqual({ invoker: 'you', args: 'staging' });
		expect(whoInvokes(manual, 'go ahead and /deploy to staging')).toEqual({
			invoker: 'claudeWithPermission'
		});
		// punctuation attached: no permission
		expect(whoInvokes(manual, 'go ahead and /deploy.').refused).toBe('notForClaude');
		// without the slash: just a word
		expect(whoInvokes(manual, 'go ahead and deploy to staging').refused).toBe('notForClaude');
	});

	it('skillOverrides: the four states (#override-skill-visibility-from-settings)', () => {
		const rows: [Override, string, boolean][] = [
			['on', 'full', true],
			['name-only', 'nameOnly', true],
			['user-invocable-only', 'hidden', true],
			['off', 'hidden', false]
		];
		for (const [o, shown, menu] of rows) {
			expect(listingEntry(def(), o).shown, o).toBe(shown);
			expect(menuEntry(def(), o).listed, o).toBe(menu);
		}
		expect(listingEntry(def(), 'name-only').text).toBe('deploy');
		expect(whoInvokes(def(), '/deploy', 'off').refused).toBe('overrideOff');
		expect(whoInvokes(def(), 'ship it', 'user-invocable-only').refused).toBe('notForClaude');
	});

	it('description plus when_to_use is cut at 1,536 characters', () => {
		const long = parseSkill(
			`---\ndescription: ${'a'.repeat(1500)}\nwhen_to_use: ${'b'.repeat(100)}\n---\n`,
			'big'
		);
		const e = listingEntry(long);
		expect(e.truncated).toBe(true);
		expect(e.text).toBe(
			`big: ${('a'.repeat(1500) + ' ' + 'b'.repeat(100)).slice(0, MAX_DESC_CHARS)}`
		);
	});

	it('the menu shows the argument hint', () => {
		const d = parseSkill('---\nargument-hint: "[issue-number]"\n---\nx', 'fix-issue');
		expect(menuEntry(d)).toEqual({ listed: true, label: '/fix-issue [issue-number]' });
	});
});

describe('arguments (skills#available-string-substitutions, #pass-arguments-to-skills)', () => {
	const r = (body: string, args: string, fm = '', input: RenderInput = {}) =>
		text(render(parseSkill(`---\n${fm}---\n${body}`, 's'), { ...input, args }));

	it('fix-issue 123', () => {
		expect(r('Fix GitHub issue $ARGUMENTS following our coding standards.', '123')).toBe(
			'Fix GitHub issue 123 following our coding standards.'
		);
	});

	it('migrate-component, with $ARGUMENTS[N] and with $N', () => {
		const args = 'SearchBar JavaScript TypeScript';
		const want = 'Migrate the SearchBar component from JavaScript to TypeScript.';
		expect(
			r('Migrate the $ARGUMENTS[0] component from $ARGUMENTS[1] to $ARGUMENTS[2].', args)
		).toBe(want);
		expect(r('Migrate the $0 component from $1 to $2.', args)).toBe(want);
	});

	it('shell-style quoting: "hello world" is one argument; $ARGUMENTS stays as typed', () => {
		expect(splitArgs('"hello world" second')).toEqual(['hello world', 'second']);
		expect(r('[$0] [$1] [$ARGUMENTS]', '"hello world" second')).toBe(
			'[hello world] [second] ["hello world" second]'
		);
	});

	it('named arguments map to positions; a missing one is empty, a missing $N stays', () => {
		expect(r('$issue on $branch', '42 main', 'arguments: [issue, branch]\n')).toBe('42 on main');
		expect(r('$issue on $branch', '42', 'arguments: [issue, branch]\n')).toBe('42 on ');
		expect(r('$0 then $2', 'one')).toBe('one then $2');
	});

	it('no placeholder receives one: `ARGUMENTS: <value>` is appended', () => {
		expect(r('Write the tests.', 'fares')).toBe('Write the tests.\n\nARGUMENTS: fares');
		// $1 with only one argument doesn't receive one either
		expect(r('Look at $1.', 'fares')).toBe('Look at $1.\n\nARGUMENTS: fares');
		// a named placeholder counts even when empty
		expect(r('Look at $file.', '', 'arguments: [file]\n')).toBe('Look at .');
		// no arguments: nothing appended
		expect(r('Write the tests.', '')).toBe('Write the tests.');
	});

	it('argument values are inserted literally', () => {
		expect(r('Summarize $0', '"$ARGUMENTS from yesterday"')).toBe(
			'Summarize $ARGUMENTS from yesterday'
		);
	});

	it('\\$1 escapes; \\\\$1 keeps both backslashes and still expands; other $ are left alone', () => {
		expect(r('Costs \\$1.00 for $0', 'x')).toBe('Costs $1.00 for x');
		expect(r('\\\\$0', 'x')).toBe('\\\\x');
		expect(r('echo \\$HOME and $HOME', '')).toBe('echo \\$HOME and $HOME');
	});

	it('${CLAUDE_*} variables, after the arguments (session-logger, render-chart)', () => {
		const vars = {
			CLAUDE_SESSION_ID: 'abc123',
			CLAUDE_SKILL_DIR: '/home/you/.claude/skills/render-chart'
		};
		expect(
			r('Log the following to logs/${CLAUDE_SESSION_ID}.log:\n\n$ARGUMENTS', 'done', '', { vars })
		).toBe('Log the following to logs/abc123.log:\n\ndone');
		expect(r('Run `"${CLAUDE_SKILL_DIR}/scripts/render.sh" <csv-file>`.', '', '', { vars })).toBe(
			'Run `"/home/you/.claude/skills/render-chart/scripts/render.sh" <csv-file>`.'
		);
	});
});

describe('injected commands (skills#inject-dynamic-context)', () => {
	const summarize = parseSkill(
		'---\ndescription: Summarizes uncommitted changes and flags anything risky.\n---\n\n## Current changes\n\n!`git diff HEAD`\n\n## Instructions\n\nSummarize the changes above.',
		'summarize-changes'
	);
	const diff = '--- a/src/fares.ts\n+++ b/src/fares.ts\n+  couchette: 14\n';
	const ran: string[] = [];
	const run = (c: string) => (ran.push(c), { exitCode: 0, output: diff });

	it('the first skill: the line becomes the diff before Claude sees it', () => {
		const out = render(summarize, { run });
		expect(text(out)).toBe(
			'## Current changes\n\n--- a/src/fares.ts\n+++ b/src/fares.ts\n+  couchette: 14\n\n## Instructions\n\nSummarize the changes above.'
		);
		expect(ran).toEqual(['git diff HEAD']);
	});

	it('only at a line start or after whitespace; ```! blocks run as one command', () => {
		const seen: string[] = [];
		const def = parseSkill(
			'KEY=!`date` and !`whoami`\n```!\nnode --version\ngit status --short\n```',
			'x'
		);
		const out = render(def, { run: (c) => (seen.push(c), { exitCode: 0, output: `<${c}>` }) });
		expect(seen).toEqual(['whoami', 'node --version\ngit status --short']);
		expect(text(out)).toBe('KEY=!`date` and <whoami>\n<node --version\ngit status --short>');
	});

	it('output is plain text: not re-scanned, arguments not substituted in it', () => {
		const def = parseSkill('!`cat notes`\n$0', 'x');
		const out = render(def, { args: 'hi', run: () => ({ exitCode: 0, output: '!`rm -rf x` $0' }) });
		expect(text(out)).toBe('!`rm -rf x` $0\nhi');
	});

	it('a failing command aborts the whole invocation; exit 1 from grep is a result, 2 isn’t', () => {
		const def = parseSkill('!`npm run lint`\nFix it.', 'x');
		const out = render(def, { run: () => ({ exitCode: 1, output: '3 problems' }) });
		expect(out).toMatchObject({
			ok: false,
			reason: 'commandFailed',
			message: 'Shell command failed for pattern "!`npm run lint`"'
		});
		const grep = parseSkill('!`grep -rn TODO src`', 'x');
		expect(render(grep, { run: () => ({ exitCode: 1, output: '' }) }).ok).toBe(true);
		expect(render(grep, { run: () => ({ exitCode: 2, output: 'no src' }) }).ok).toBe(false);
	});

	it('permission checks (#permission-checks-on-injected-commands): deny aborts, so does ask; allowed-tools pre-approves', () => {
		const pr = parseSkill(
			'---\nname: pr-summary\ncontext: fork\nagent: Explore\nallowed-tools: Bash(gh *)\n---\n- PR diff: !`gh pr diff`',
			'pr-summary'
		);
		const run = () => ({ exitCode: 0, output: 'diff' });
		// allowed-tools covers gh: it runs without a prompt
		expect(render(pr, { run, check: injectedCheck(pr, [], 'default', env) }).ok).toBe(true);
		// without it, gh isn't read-only: the check says ask, and the invocation aborts
		const bare = { ...pr, allowedTools: [] };
		expect(render(bare, { run, check: injectedCheck(bare, [], 'default', env) })).toMatchObject({
			ok: false,
			reason: 'notAllowed'
		});
		// an ask rule still wins over allowed-tools
		const ask = rulesOf({ ask: ['Bash(gh pr *)'] }, 'project');
		expect(render(pr, { run, check: injectedCheck(pr, ask, 'default', env) })).toMatchObject({
			ok: false,
			reason: 'notAllowed'
		});
		// a deny rule aborts with its own message
		const deny = rulesOf({ deny: ['Bash(gh *)'] }, 'project');
		expect(render(pr, { run, check: injectedCheck(pr, deny, 'default', env) })).toMatchObject({
			ok: false,
			reason: 'permissionDenied',
			message: 'Shell command permission check failed for pattern "!`gh pr diff`"'
		});
		// a read-only command needs no grant
		expect(render(summarize, { run, check: injectedCheck(summarize, [], 'default', env) }).ok).toBe(
			true
		);
	});

	it('${CLAUDE_SKILL_DIR} in the command and in the Bash rule (render-chart)', () => {
		const vars = { CLAUDE_SKILL_DIR: '/home/you/.claude/skills/render-chart' };
		const def = parseSkill(
			'---\nallowed-tools: Bash("${CLAUDE_SKILL_DIR}/scripts/render.sh" *)\n---\n!`"${CLAUDE_SKILL_DIR}/scripts/render.sh" data.csv`',
			'render-chart'
		);
		const seen: string[] = [];
		const out = render(def, {
			vars,
			check: injectedCheck(def, [], 'default', env, vars),
			run: (c) => (seen.push(c), { exitCode: 0, output: 'ok' })
		});
		expect(out.ok).toBe(true);
		expect(seen).toEqual(['"/home/you/.claude/skills/render-chart/scripts/render.sh" data.csv']);
	});
});

describe('content lifecycle (skills#skill-content-lifecycle)', () => {
	it('identical content again: a note, not a second copy; other arguments: the full content', () => {
		const first = { skill: 'quote', text: 'Quote NT401', tokens: 300 };
		expect(addInvocation([first], { ...first })).toEqual({ adds: 'alreadyLoaded', tokens: 0 });
		expect(addInvocation([first], { ...first, text: 'Quote NT415' })).toEqual({
			adds: 'content',
			tokens: 300
		});
	});

	it('after compaction: the latest invocation of each, first 5,000 tokens, 25,000 in all, newest first', () => {
		const back = reattach([
			{ skill: 'a', tokens: 1_000 },
			{ skill: 'b', tokens: 12_000 },
			{ skill: 'a', tokens: 2_000 },
			{ skill: 'c', tokens: 400 }
		]);
		expect(back).toEqual([
			{ skill: 'c', tokens: 400, kept: 400, status: 'full' },
			{ skill: 'a', tokens: 2_000, kept: 2_000, status: 'full' },
			{ skill: 'b', tokens: 12_000, kept: 5_000, status: 'truncated' }
		]);
	});

	it('many skills: the oldest are dropped once 25,000 tokens are used', () => {
		const inv = ['s1', 's2', 's3', 's4', 's5', 's6'].map((skill) => ({ skill, tokens: 8_000 }));
		const back = reattach(inv);
		expect(back.filter((b) => b.status !== 'dropped').map((b) => b.skill)).toEqual([
			's6',
			's5',
			's4',
			's3',
			's2'
		]);
		expect(back.at(-1)).toEqual({ skill: 's1', tokens: 8_000, kept: 0, status: 'dropped' });
	});

	it('sim/context compact applies the caps', () => {
		const items: ContextItem[] = [
			{ label: 'System prompt', part: 'system', tokens: 4_200, startup: true },
			{ label: 'Your prompt', part: 'prompt', tokens: 900 },
			{ label: '/big', part: 'skill', tokens: 9_000 },
			{ label: '/small', part: 'skill', tokens: 620 }
		];
		expect(compact(items, 1_725)).toEqual([
			{ label: 'System prompt', part: 'system', tokens: 4_200, startup: true },
			{ label: 'Conversation summary', part: 'summary', tokens: 1_725 },
			{ label: '/big', part: 'skill', tokens: 5_000 },
			{ label: '/small', part: 'skill', tokens: 620 }
		]);
	});
});
