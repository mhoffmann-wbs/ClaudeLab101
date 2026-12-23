// sim/hooks against the docs' own examples and tables (hooks.md, permissions.md; anchors in the names).

import { describe, expect, it } from 'vitest';
import { rulesOf } from '../permissions/rules.ts';
import type { Env, ToolCall } from '../permissions/types.ts';
import { resolveSettings, valueAt } from '../settings/resolve.ts';
import {
	combine,
	decideWithHooks,
	ifMatches,
	interpret,
	matcherMatches,
	selectHooks
} from './run.ts';
import type { HookConfig, HookResult, MatcherGroup } from './run.ts';

const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };
const bash = (command: string): ToolCall => ({ tool: 'Bash', command });
const deny = (reason: string) =>
	JSON.stringify({
		hookSpecificOutput: {
			hookEventName: 'PreToolUse',
			permissionDecision: 'deny',
			permissionDecisionReason: reason
		}
	});
const decision = (d: string) =>
	JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: d } });

describe('matchers (#matcher-patterns)', () => {
	it('match-all, exact names, lists, regex', () => {
		for (const m of [undefined, '', '*']) expect(matcherMatches(m, 'Bash')).toBe(true);
		expect(matcherMatches('Bash', 'Bash')).toBe(true);
		expect(matcherMatches('Bash', 'BashOutput')).toBe(false);
		expect(matcherMatches('Edit|Write', 'Write')).toBe(true);
		expect(matcherMatches('Edit, Write', 'Edit')).toBe(true);
		expect(matcherMatches('^Notebook', 'NotebookEdit')).toBe(true);
		expect(matcherMatches('mcp__memory__.*', 'mcp__memory__create_entities')).toBe(true);
		expect(matcherMatches('Edit.*', 'NotebookEdit')).toBe(true);
		expect(matcherMatches('^Edit$', 'NotebookEdit')).toBe(false);
	});
});

describe('the if field (#how-if-patterns-match-bash-commands)', () => {
	it("the docs' table, row by row", () => {
		expect(ifMatches('Bash(git *)', bash('FOO=bar git push'), env)).toBe(true);
		expect(ifMatches('Bash(git *)', bash('npm test && git push'), env)).toBe(true);
		expect(ifMatches('Bash(rm *)', bash('echo $(rm -rf /)'), env)).toBe(true);
		expect(ifMatches('Bash(rm *)', bash('echo $(date)'), env)).toBe(false);
		expect(ifMatches('Bash(git push *)', bash('echo $(date)'), env)).toBe(true);
	});

	it('file tools: Edit(*.ts), and src/** only at the working directory (#common-fields)', () => {
		const edit = (path: string): ToolCall => ({ tool: 'Edit', path });
		expect(ifMatches('Edit(*.ts)', edit('/home/you/sleeper/src/fares.ts'), env)).toBe(true);
		expect(ifMatches('Edit(*.ts)', edit('/home/you/sleeper/README.md'), env)).toBe(false);
		expect(ifMatches('Edit(src/**)', edit('/home/you/sleeper/src/fares.ts'), env)).toBe(true);
		expect(ifMatches('Edit(src/**)', edit('src/fares.ts'), env)).toBe(true);
		expect(ifMatches('Edit(src/**)', edit('/home/you/sleeper/lib/src/x.ts'), env)).toBe(false);
		expect(ifMatches('Edit(**/src/**)', edit('/home/you/sleeper/lib/src/x.ts'), env)).toBe(true);
		expect(ifMatches('Bash(rm *)', edit('/home/you/sleeper/src/fares.ts'), env)).toBe(false);
	});
});

describe('how a hook resolves (#how-a-hook-resolves)', () => {
	const config: HookConfig = {
		hooks: {
			PreToolUse: [
				{
					matcher: 'Bash',
					hooks: [
						{
							type: 'command',
							if: 'Bash(rm *)',
							command: '${CLAUDE_PROJECT_DIR}/.claude/hooks/block-rm.sh'
						}
					]
				}
			]
		}
	};

	it('rm -rf /tmp/build: matcher and if match, the script denies, the call is blocked', () => {
		const call = bash('rm -rf /tmp/build');
		expect(selectHooks(config, 'PreToolUse', { call }, env).runs).toHaveLength(1);
		const pre = combine('PreToolUse', [
			{ exit: 0, stdout: deny('Destructive command blocked by hook') }
		]);
		const out = decideWithHooks(call, pre, [], 'default', env);
		expect([out.decision, out.reason, pre.reasons]).toEqual([
			'deny',
			'hookDeny',
			['Destructive command blocked by hook']
		]);
	});

	it('npm test: the if check fails, the hook never runs', () => {
		expect(
			selectHooks(config, 'PreToolUse', { call: bash('npm test') }, env).skipped
		).toMatchObject([{ reason: 'if' }]);
	});

	it('rm file.txt: exit 0 and no output is no decision, the normal permission flow applies', () => {
		const pre = combine('PreToolUse', [{ exit: 0 }]);
		expect(decideWithHooks(bash('rm file.txt'), pre, [], 'default', env)).toMatchObject({
			decision: 'ask',
			reason: 'prompt'
		});
	});

	it("if on an event without tools: the handler doesn't run (#common-fields)", () => {
		const c: HookConfig = {
			hooks: { Stop: [{ hooks: [{ type: 'command', command: 'x', if: 'Bash(*)' }] }] }
		};
		expect(selectHooks(c, 'Stop', {}, env).skipped).toMatchObject([{ reason: 'ifOffToolEvent' }]);
	});
});

describe('exit code and stdout (#exit-code-output)', () => {
	const json = deny('no');
	const kinds = (stdout: string | undefined) =>
		[0, 2, 1].map((exit) => interpret({ exit, stdout }).kind);

	it('the table: valid JSON / unparsable JSON / plain text × exit 0, 2, other', () => {
		expect(kinds(json)).toEqual(['success', 'blocking', 'success']);
		expect(kinds('{ not json }')).toEqual(['nonBlocking', 'blocking', 'nonBlocking']);
		expect(kinds('all good')).toEqual(['success', 'blocking', 'nonBlocking']);
		expect(kinds(undefined)).toEqual(['success', 'blocking', 'nonBlocking']);
	});

	it('a JSON array or a quoted string is plain text (#exit-code-0)', () => {
		expect(interpret({ exit: 0, stdout: '["a"]' })).toEqual({ kind: 'success', text: '["a"]' });
		expect(interpret({ exit: 0, stdout: '"x"' }).text).toBe('"x"');
	});

	it('exit 1 with valid JSON: the fields decide; exit 2 with allow: still blocked', () => {
		expect(combine('PreToolUse', [{ exit: 1, stdout: deny('policy') }]).permissionDecision).toBe(
			'deny'
		);
		const pre = combine('PreToolUse', [{ exit: 2, stdout: decision('allow'), stderr: 'Blocked' }]);
		expect([pre.permissionDecision, pre.reasons]).toEqual(['deny', ['Blocked']]);
	});

	it('exit 2: stderr is the reason, unless the JSON gives a deny reason (#exit-code-2)', () => {
		expect(
			combine('PreToolUse', [{ exit: 2, stderr: 'Blocked: rm commands are not allowed\n' }]).reasons
		).toEqual(['Blocked: rm commands are not allowed']);
		expect(
			combine('PreToolUse', [{ exit: 2, stdout: deny('from JSON'), stderr: 'from stderr' }]).reasons
		).toEqual(['from JSON']);
	});

	it("exit 1 without JSON doesn't stop the call", () => {
		const pre = combine('PreToolUse', [{ exit: 1, stderr: 'something broke' }]);
		expect([pre.permissionDecision, pre.failed]).toEqual([undefined, 1]);
	});
});

describe('PreToolUse decisions and permission rules', () => {
	it('several hooks: deny > defer > ask > allow (#pretooluse-decision-control)', () => {
		const of = (...ds: string[]) =>
			combine(
				'PreToolUse',
				ds.map((d): HookResult => ({ exit: 0, stdout: decision(d) }))
			).permissionDecision;
		expect(of('allow', 'ask')).toBe('ask');
		expect(of('ask', 'defer', 'allow')).toBe('defer');
		expect(of('allow', 'deny', 'defer')).toBe('deny');
	});

	const rules = rulesOf(
		{ allow: ['Bash'], ask: ['Bash(npm run db:migrate *)'], deny: ['Bash(git push *)'] },
		'project'
	);
	const withHook = (command: string, result: HookResult) =>
		decideWithHooks(bash(command), combine('PreToolUse', [result]), rules, 'default', env);

	it("a hook's allow doesn't bypass deny or ask rules (#precedence-among-rules-hooks-and-mods)", () => {
		expect(withHook('git push origin main', { exit: 0, stdout: decision('allow') })).toMatchObject({
			decision: 'deny',
			reason: 'denyRule'
		});
		expect(withHook('npm run db:migrate', { exit: 0, stdout: decision('allow') })).toMatchObject({
			decision: 'ask',
			reason: 'askRule'
		});
	});

	it('allow "Bash" and block a few commands with a hook: exit 2 beats the allow rule', () => {
		expect(withHook('npm run test', { exit: 0 })).toMatchObject({
			decision: 'allow',
			reason: 'allowRule'
		});
		expect(withHook('rm -rf data', { exit: 2, stderr: 'no rm' })).toMatchObject({
			decision: 'deny',
			reason: 'hookDeny'
		});
	});

	it('a hook allow skips the prompt; a hook ask prompts even under an allow rule', () => {
		const none = rulesOf({}, 'project');
		const call = bash('npm test');
		const allow = combine('PreToolUse', [{ exit: 0, stdout: decision('allow') }]);
		expect(decideWithHooks(call, allow, none, 'default', env).decision).toBe('allow');
		expect(withHook('npm run test', { exit: 0, stdout: decision('ask') })).toMatchObject({
			decision: 'ask',
			reason: 'hookAsk'
		});
	});

	it('updatedInput: the rules see the new input', () => {
		const pre = combine('PreToolUse', [
			{
				exit: 0,
				stdout: JSON.stringify({
					hookSpecificOutput: {
						hookEventName: 'PreToolUse',
						updatedInput: { command: 'git push --force' }
					}
				})
			}
		]);
		const out = decideWithHooks(bash('git status'), pre, rules, 'default', env);
		expect([out.decision, out.call]).toEqual(['deny', bash('git push --force')]);
	});
});

describe('what a hook allow cannot approve (permissions#hook-approvals-in-plan-mode, permission-modes#critical-paths)', () => {
	const allow = combine('PreToolUse', [{ exit: 0, stdout: decision('allow') }]);
	const none = rulesOf({}, 'project');

	it('plan mode: a hook allow has no effect on an edit or a command that is not read-only', () => {
		const edit: ToolCall = { tool: 'Edit', path: 'src/fares.ts' };
		expect(decideWithHooks(edit, allow, none, 'plan', env).reason).toBe('planEdit');
		expect(decideWithHooks(bash('npm test'), allow, none, 'plan', env).decision).toBe('ask');
		expect(decideWithHooks(bash('npm test'), allow, none, 'default', env).decision).toBe('allow');
	});

	it('a critical-path removal and AskUserQuestion still prompt', () => {
		expect(decideWithHooks(bash('rm -rf ~'), allow, none, 'default', env).reason).toBe(
			'criticalPath'
		);
		expect(decideWithHooks({ tool: 'AskUserQuestion' }, allow, none, 'default', env).reason).toBe(
			'userInteraction'
		);
	});
});

describe('other events (#decision-control, #exit-code-2-behavior-per-event)', () => {
	it('Stop: block keeps Claude going with the reason; continue:false ends the turn anyway', () => {
		const block = JSON.stringify({
			decision: 'block',
			reason: 'The tests still fail. Fix them before you stop.'
		});
		expect(combine('Stop', [{ exit: 0, stdout: block }])).toMatchObject({
			blocked: true,
			reasons: ['The tests still fail. Fix them before you stop.']
		});
		const both = combine('Stop', [
			{ exit: 2, stdout: JSON.stringify({ continue: false }), stderr: 'x' }
		]);
		expect([both.blocked, both.stop]).toEqual([false, { reason: undefined }]);
	});

	it('UserPromptSubmit: plain stdout is context; a block reason goes to you, not to Claude', () => {
		expect(
			combine('UserPromptSubmit', [{ exit: 0, stdout: 'Branch: couchette-fares' }]).context
		).toEqual(['Branch: couchette-fares']);
		const b = combine('UserPromptSubmit', [
			{ exit: 0, stdout: JSON.stringify({ decision: 'block', reason: 'No secrets' }) }
		]);
		expect([b.blocked, b.userMessages, b.reasons, b.context]).toEqual([
			true,
			['No secrets'],
			[],
			[]
		]);
	});

	it('SessionStart: exit 2 shows stderr to you only, the session goes on', () => {
		const s = combine('SessionStart', [{ exit: 2, stderr: 'jq missing' }]);
		expect([s.blocked, s.userMessages, s.reasons]).toEqual([false, ['jq missing'], []]);
		expect(
			selectHooks(
				{
					hooks: {
						SessionStart: [{ matcher: 'resume', hooks: [{ type: 'command', command: 'x' }] }]
					}
				},
				'SessionStart',
				{ source: 'startup' },
				env
			).skipped
		).toHaveLength(1);
	});

	it('PostToolUse: exit 2 shows stderr to Claude, the tool already ran', () => {
		expect(combine('PostToolUse', [{ exit: 2, stderr: 'lint: 3 errors' }])).toMatchObject({
			blocked: true,
			reasons: ['lint: 3 errors']
		});
	});

	it("several hooks' additionalContext all reach Claude (#add-context-for-claude)", () => {
		const ctx = (s: string) => ({
			exit: 0,
			stdout: JSON.stringify({
				hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: s }
			})
		});
		expect(combine('PostToolUse', [ctx('a'), ctx('b')]).context).toEqual(['a', 'b']);
	});
});

describe('hooks across settings levels (#hook-locations)', () => {
	const group = (command: string): MatcherGroup => ({
		matcher: 'Edit|Write',
		hooks: [{ type: 'command', command }]
	});
	const files = {
		managed: JSON.stringify({ hooks: { PostToolUse: [group('audit.sh')] } }),
		project: JSON.stringify({ hooks: { PostToolUse: [group('prettier.sh')] } }),
		user: JSON.stringify({ hooks: { PostToolUse: [group('notify.sh')] }, disableAllHooks: true })
	};
	const config = (): HookConfig => {
		const r = resolveSettings(files);
		return {
			hooks: valueAt(r, 'hooks') as HookConfig['hooks'],
			sources: { PostToolUse: r.entriesFrom['hooks.PostToolUse'] },
			disableAllHooks: valueAt(r, 'disableAllHooks') === true
		};
	};

	it("groups merge across levels; disableAllHooks outside managed can't stop managed hooks", () => {
		const sel = selectHooks(
			config(),
			'PostToolUse',
			{ call: { tool: 'Edit', path: 'src/fares.ts' } },
			env
		);
		expect(sel.runs.map((s) => [s.handler.command, s.source])).toEqual([['audit.sh', 'managed']]);
		expect(sel.skipped.map((s) => [s.handler.command, s.reason])).toEqual([
			['prettier.sh', 'disabled'],
			['notify.sh', 'disabled']
		]);
	});

	it('allowManagedHooksOnly runs only managed hooks', () => {
		const sel = selectHooks(
			{ ...config(), disableAllHooks: false, allowManagedHooksOnly: true },
			'PostToolUse',
			{ call: { tool: 'Write', path: 'x' } },
			env
		);
		expect(sel.runs.map((s) => s.source)).toEqual(['managed']);
	});
});
