// runSession against the docs: the hook lifecycle (hooks#hook-lifecycle), prompts and answers
// (permissions#permission-system), instruction files on demand (memory#path-specific-rules) and
// compaction (context-window#what-survives-compaction).

import { describe, expect, it } from 'vitest';
import type { Answer } from '../permissions/prompt.ts';
import type { ToolCall } from '../permissions/types.ts';
import { rewind } from './checkpoints.ts';
import {
	runSession,
	toConversation,
	type ClaudeStep,
	type Script,
	type ScriptTurn,
	type TraceEvent
} from './run.ts';
import type { Setup } from './setup.ts';

const ROOT = '/home/you/sleeper';
const bash = (command: string): ToolCall => ({ tool: 'Bash', command });
const tool = (id: string, call: ToolCall, tokens = 500, more: object = {}): ClaudeStep => ({
	kind: 'tool',
	id,
	call,
	result: { tokens },
	...more
});
const say = (id: string, tokens = 200): ClaudeStep => ({ kind: 'say', id, tokens });
const turn = (id: string, steps: ClaudeStep[], more: Partial<ScriptTurn> = {}): ScriptTurn => ({
	id,
	tokens: 40,
	steps,
	...more
});

const project = (extra = '') => String.raw`{
  "permissions": {
    "allow": ["Bash(npm test)", "Edit(src/**)"],
    "ask": ["Bash(npm run db:migrate)"],
    "deny": ["Read(./.env)"]
  }${extra}
}`;

const hooks = (json: string) => `,\n  "hooks": ${json}`;

function setup(change: (s: Setup) => void = () => {}): Setup {
	const s: Setup = {
		settings: { project: project() },
		hookResults: {},
		cwd: ROOT,
		home: '/home/you',
		trusted: true,
		memory: {
			[`${ROOT}/CLAUDE.md`]: '# sleeper\n\nPrices are integer cents.',
			[`${ROOT}/.claude/rules/fares.md`]:
				"---\npaths:\n  - 'src/fares.ts'\n---\n\n# Fares\n\nRound once.",
			[`${ROOT}/migrations/CLAUDE.md`]: '# Migrations\n\nNever edit an applied migration.'
		}
	};
	change(s);
	return s;
}

const script = (turns: ScriptTurn[], summaryTokens = 2_000): Script => ({
	startup: [{ label: 'system', part: 'system', tokens: 4_200 }],
	turns,
	summaryTokens
});

const run = (
	turns: ScriptTurn[],
	change?: (s: Setup) => void,
	answers: Record<string, Answer> = {}
) => runSession(script(turns), { setup: setup(change), model: 'claude-opus-5-5', answers });

type Of<K extends TraceEvent['kind']> = Extract<TraceEvent, { kind: K }>;
const ev = <K extends TraceEvent['kind']>(events: TraceEvent[], kind: K, id?: string) =>
	events.find((e) => e.kind === kind && (id === undefined || e.id === id)) as Of<K>;
const tools = (events: TraceEvent[]) =>
	events.filter((e): e is Of<'tool'> => e.kind === 'tool').map((e) => [e.id, e.status]);

describe('launch (context-window#what-the-timeline-shows, hooks#sessionstart)', () => {
	it('loads the project CLAUDE.md and unscoped rules before you type, not the path-scoped ones', () => {
		const start = ev(run([]).events, 'start');
		expect(start.memory.map((m) => m.path)).toEqual([`${ROOT}/CLAUDE.md`]);
		expect(start.items.filter((i) => i.startup).map((i) => i.label)).toEqual([
			'system',
			`${ROOT}/CLAUDE.md`
		]);
		expect(start.mode).toBe('default');
	});

	it('a SessionStart hook adds its stdout to the context (hooks#sessionstart)', () => {
		const cmd = 'date-hook';
		const t = run([], (s) => {
			s.settings.project = project(
				hooks(`{"SessionStart": [{"hooks": [{"type": "command", "command": "${cmd}"}]}]}`)
			);
			s.hookResults[cmd] = { exit: 0, stdout: 'Today is a timetable change day.' };
		});
		const start = ev(t.events, 'start');
		expect(start.hooks.effect.context).toEqual(['Today is a timetable change day.']);
		expect(start.context.byPart.hook).toBeGreaterThan(0);
	});

	it('starts in permissions.defaultMode, or --permission-mode over it', () => {
		const acc = (s: Setup) => (s.settings.user = '{"permissions": {"defaultMode": "acceptEdits"}}');
		expect(ev(run([], acc).events, 'start').mode).toBe('acceptEdits');
		const flag = run([], (s) => (acc(s), (s.mode = 'plan')));
		expect([ev(flag.events, 'start').mode, ev(flag.events, 'start').modeFrom]).toEqual([
			'plan',
			'flag'
		]);
	});
});

describe('tool calls and your answers (permissions#permission-system)', () => {
	it('an allowed call runs without a prompt; an unmatched one asks and Yes runs it', () => {
		const t = run([
			turn('t1', [tool('test', bash('npm test')), tool('push', bash('git push origin main'))])
		]);
		expect(tools(t.events)).toEqual([
			['test', 'ran'],
			['push', 'approved']
		]);
		expect(ev(t.events, 'tool', 'push').prompt?.answers).toContain('yesSave');
	});

	it('"don\'t ask again" writes the local file, and the same command runs without asking later', () => {
		const push = bash('git push origin main');
		const t = run(
			[turn('t1', [tool('push1', push)]), turn('t2', [tool('push2', push)])],
			undefined,
			{
				push1: 'yesSave'
			}
		);
		const first = ev(t.events, 'tool', 'push1');
		expect(first.saved).toEqual(['Bash(git push origin main *)']);
		expect(JSON.parse(t.settings.local!).permissions.allow).toEqual([
			'Bash(git push origin main *)'
		]);
		const second = ev(t.events, 'tool', 'push2');
		expect([second.status, second.outcome.reason, second.outcome.rule?.source]).toEqual([
			'ran',
			'allowRule',
			'local'
		]);
	});

	it('an ask rule keeps asking after "don\'t ask again" (ask beats allow)', () => {
		const migrate = bash('npm run db:migrate');
		const t = run(
			[turn('t1', [tool('m1', migrate)]), turn('t2', [tool('m2', migrate)])],
			undefined,
			{ m1: 'yesSave' }
		);
		expect(ev(t.events, 'tool', 'm1').saved).toEqual(['Bash(npm run db:migrate *)']);
		const second = ev(t.events, 'tool', 'm2');
		expect([second.status, second.outcome.reason]).toEqual(['approved', 'askRule']);
	});

	it('a file approval holds for that file until the session ends; nothing is saved', () => {
		const readme = { tool: 'Edit', path: 'README.md' } as ToolCall;
		const t = run([turn('t1', [tool('e1', readme)]), turn('t2', [tool('e2', readme)])], undefined, {
			e1: 'yesSession'
		});
		expect(ev(t.events, 'tool', 'e1').saved).toEqual([]);
		expect(t.settings.local).toBeUndefined();
		const second = ev(t.events, 'tool', 'e2');
		expect([second.status, second.sessionApproved]).toEqual(['ran', true]);
	});

	it('an answer the prompt does not offer falls back to Yes', () => {
		const t = run([turn('t1', [tool('e1', { tool: 'Edit', path: 'README.md' })])], undefined, {
			e1: 'yesSave'
		});
		const e = ev(t.events, 'tool', 'e1');
		expect([e.answer, e.answerNotOffered]).toEqual(['yes', 'yesSave']);
	});

	it('No stops the turn: the later steps are not made and Stop hooks do not run', () => {
		const cmd = 'stop-hook';
		const t = run(
			[
				turn('t1', [tool('push', bash('git push origin main')), say('done')]),
				turn('t2', [tool('test', bash('npm test'))])
			],
			(s) => {
				s.settings.project = project(
					hooks(`{"Stop": [{"hooks": [{"type": "command", "command": "${cmd}"}]}]}`)
				);
			},
			{ push: 'no' }
		);
		expect(ev(t.events, 'tool', 'push').endsTurn).toBe(true);
		expect(ev(t.events, 'say', 'done')).toBeUndefined();
		const stop = ev(t.events, 'stop', 't1:stop');
		expect([stop.by, stop.hooks]).toEqual(['you', undefined]);
		expect(tools(t.events)).toEqual([
			['push', 'refused'],
			['test', 'ran']
		]);
		expect(ev(t.events, 'stop', 't2:stop').hooks?.selection.runs).toHaveLength(1);
	});

	it('No with a comment, or a denial: Claude goes on with what it does instead', () => {
		const t = run(
			[
				turn('t1', [
					tool('push', bash('git push origin main'), 50, { ifRefused: [say('askFirst')] }),
					tool('env', { tool: 'Read', path: '.env' }, 50, { ifRefused: [say('noEnv')] }),
					say('done')
				])
			],
			undefined,
			{ push: 'noComment' }
		);
		expect(tools(t.events)).toEqual([
			['push', 'refused'],
			['env', 'denied']
		]);
		expect(ev(t.events, 'tool', 'env').outcome.reason).toBe('denyRule');
		expect(
			t.events.filter((e) => e.kind === 'say').map((e) => [e.id, e.kind === 'say' && e.instead])
		).toEqual([
			['askFirst', 'push'],
			['noEnv', 'env'],
			['done', undefined]
		]);
	});
});

describe('hooks per turn and per call (hooks#hook-lifecycle)', () => {
	const legacy = '"$CLAUDE_PROJECT_DIR"/.claude/hooks/protect-legacy.sh';
	const withLegacyHook = (s: Setup) => {
		s.settings.project = project(
			hooks(
				String.raw`{"PreToolUse": [{"matcher": "Edit", "hooks": [{"type": "command", "if": "Edit(src/legacy/**)", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/protect-legacy.sh"}]}]}`
			)
		);
		s.hookResults[legacy] = { exit: 2, stderr: "Don't edit src/legacy/." };
	};

	it('a PreToolUse hook that exits 2 denies the call, and Claude sees its stderr', () => {
		const t = run(
			[
				turn('t1', [
					tool('legacy', { tool: 'Edit', path: 'src/legacy/tariff.cjs' }),
					tool('fares', { tool: 'Edit', path: 'src/fares.ts' })
				])
			],
			withLegacyHook
		);
		const e = ev(t.events, 'tool', 'legacy');
		expect([e.status, e.outcome.reason]).toEqual(['denied', 'hookDeny']);
		expect(e.pre.effect.reasons).toEqual(["Don't edit src/legacy/."]);
		expect(ev(t.events, 'tool', 'fares').status).toBe('ran');
	});

	it("a PostToolUse hook's additionalContext reaches Claude after the call", () => {
		const cmd = 'prettier-hook';
		const t = run([turn('t1', [tool('fares', { tool: 'Edit', path: 'src/fares.ts' })])], (s) => {
			s.settings.project = project(
				hooks(
					`{"PostToolUse": [{"matcher": "Edit", "hooks": [{"type": "command", "command": "${cmd}"}]}]}`
				)
			);
			s.hookResults[cmd] = {
				exit: 0,
				stdout:
					'{"hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": "Formatted src/fares.ts."}}'
			};
		});
		const e = ev(t.events, 'tool', 'fares');
		expect(e.post?.effect.context).toEqual(['Formatted src/fares.ts.']);
		expect(e.items.some((i) => i.label === 'fares:PostToolUse' && i.part === 'hook')).toBe(true);
	});

	it('a call that fails fires PostToolUseFailure instead', () => {
		const t = run([
			turn('t1', [tool('test', bash('npm test'), 900, { result: { tokens: 900, fails: true } })])
		]);
		const e = ev(t.events, 'tool', 'test');
		expect([e.failed, e.post?.effect.event]).toEqual([true, 'PostToolUseFailure']);
	});

	it('a UserPromptSubmit block drops the prompt: Claude never sees it, no Stop', () => {
		const cmd = 'no-secrets';
		const t = run([turn('t1', [say('answer')])], (s) => {
			s.settings.project = project(
				hooks(`{"UserPromptSubmit": [{"hooks": [{"type": "command", "command": "${cmd}"}]}]}`)
			);
			s.hookResults[cmd] = { exit: 2, stderr: 'That prompt holds a password.' };
		});
		const p = ev(t.events, 'prompt', 't1');
		expect(p.blocked).toBe(true);
		expect(p.hooks.effect.userMessages).toEqual(['That prompt holds a password.']);
		expect(p.context.byPart.prompt).toBeUndefined();
		expect(t.events.map((e) => e.kind)).toEqual(['start', 'prompt']);
	});

	it("a Stop hook that blocks keeps Claude going with the turn's ifStopBlocked steps", () => {
		const cmd = 'tests-pass';
		const t = run(
			[
				turn('t1', [say('done')], { ifStopBlocked: [tool('test', bash('npm test')), say('fixed')] })
			],
			(s) => {
				s.settings.project = project(
					hooks(`{"Stop": [{"hooks": [{"type": "command", "command": "${cmd}"}]}]}`)
				);
				s.hookResults[cmd] = { exit: 2, stderr: 'Run npm test before you stop.' };
			}
		);
		const stop = ev(t.events, 'stop', 't1:stop');
		expect([stop.by, stop.continues, stop.hooks?.effect.reasons]).toEqual([
			'claude',
			true,
			['Run npm test before you stop.']
		]);
		expect(t.events.slice(-2).map((e) => e.id)).toEqual(['test', 'fixed']);
	});
});

describe('instruction files and the mode during the session', () => {
	it('a path-scoped rule loads with the first touch of a matching file, once (memory#path-specific-rules)', () => {
		const t = run([
			turn('t1', [
				tool('read', { tool: 'Read', path: 'src/fares.ts' }),
				tool('edit', { tool: 'Edit', path: 'src/fares.ts' })
			])
		]);
		expect(ev(t.events, 'tool', 'read').memory.map((m) => m.path)).toEqual([
			`${ROOT}/.claude/rules/fares.md`
		]);
		expect(ev(t.events, 'tool', 'edit').memory).toEqual([]);
	});

	it('a subdirectory CLAUDE.md loads when Claude reads a file there (memory#how-claude-md-files-load)', () => {
		const t = run([
			turn('t1', [tool('read', { tool: 'Read', path: 'migrations/002_bookings.sql' })])
		]);
		expect(ev(t.events, 'tool', 'read').memory.map((m) => m.path)).toEqual([
			`${ROOT}/migrations/CLAUDE.md`
		]);
	});

	it('Shift+Tab to acceptEdits before a prompt: the edit no longer asks; the session ends in it', () => {
		const readme = { tool: 'Edit', path: 'README.md' } as ToolCall;
		const t = run([
			turn('t1', [tool('e1', readme)]),
			turn('t2', [tool('e2', readme)], { mode: 'acceptEdits' })
		]);
		expect(tools(t.events)).toEqual([
			['e1', 'approved'],
			['e2', 'ran']
		]);
		expect(ev(t.events, 'prompt', 't2').switchedFrom).toBe('default');
		expect(t.endedIn).toBe('acceptEdits');
	});
});

describe('auto-compaction (context-window#what-survives-compaction)', () => {
	const small = (s: Setup) => (s.settings.user = '{"autoCompactWindow": 100000}');
	const turns = [
		turn('t1', [
			tool('fares', { tool: 'Read', path: 'src/fares.ts' }, 2_000),
			tool('logs', bash('cat logs/*.log'), 70_000),
			say('found'),
			tool('fares2', { tool: 'Read', path: 'src/fares.ts' }, 2_000)
		])
	];

	it('autoCompactWindow sets the window; compaction runs before the next request past the trigger', () => {
		const t = run(turns, small);
		expect(t.window).toMatchObject({ window: 100_000, triggerAt: 67_000, source: 'setting' });
		const c = ev(t.events, 'compact');
		expect(c.id).toBe('found:compact');
		expect(c.tokensBefore).toBeGreaterThanOrEqual(67_000);
	});

	it('startup content reloads; the path-scoped rule is summarized away and loads again on the next touch', () => {
		const t = run(turns, small);
		const c = ev(t.events, 'compact');
		expect(c.items.map((i) => i.label)).toEqual([
			'system',
			`${ROOT}/CLAUDE.md`,
			'Conversation summary'
		]);
		expect(c.dropped).toContain(`${ROOT}/.claude/rules/fares.md`);
		expect(ev(t.events, 'tool', 'fares2').memory.map((m) => m.path)).toEqual([
			`${ROOT}/.claude/rules/fares.md`
		]);
	});

	it('SessionStart hooks with the compact matcher run and add their output', () => {
		const cmd = 'reinject';
		const t = run(turns, (s) => {
			small(s);
			s.settings.project = project(
				hooks(
					`{"SessionStart": [{"matcher": "compact", "hooks": [{"type": "command", "command": "${cmd}"}]}]}`
				)
			);
			s.hookResults[cmd] = { exit: 0, stdout: 'Remember: prices in cents.' };
		});
		expect(ev(t.events, 'start').hooks.selection.runs).toEqual([]);
		const c = ev(t.events, 'compact');
		expect(c.hooks.effect.context).toEqual(['Remember: prices in cents.']);
	});

	it('on the default window (auto, 400K on a 1M model) the same session does not compact', () => {
		const t = run(turns);
		expect(t.window.source).toBe('auto');
		expect(ev(t.events, 'compact')).toBeUndefined();
	});
});

describe('toConversation → checkpoints', () => {
	it('each prompt that reached Claude is a checkpoint; changes of calls that ran are recorded', () => {
		const fares = `${ROOT}/src/fares.ts`;
		const s = script([
			turn('t1', [
				tool('edit', { tool: 'Edit', path: 'src/fares.ts' }, 100, { writes: { [fares]: 'v1' } }),
				tool('legacy', { tool: 'Edit', path: 'README.md' }, 100, {
					writes: { [`${ROOT}/README.md`]: 'x' }
				})
			]),
			turn('t2', [
				tool('edit2', { tool: 'Edit', path: 'src/fares.ts' }, 100, { writes: { [fares]: 'v2' } })
			])
		]);
		const t = runSession(s, {
			setup: setup(),
			model: 'claude-opus-5-5',
			answers: { legacy: 'noComment' }
		});
		const conv = toConversation(s, t, { [fares]: 'v0' });
		expect(conv.turns.map((c) => [c.prompt, c.changes.map((ch) => ch.content)])).toEqual([
			['t1', ['v1']],
			['t2', ['v2']]
		]);
		expect(rewind(conv, 1, 'code').files[fares]).toBe('v1');
	});
});

describe('hooks whose answer changes, and feedback (hooks#posttooluse-decision-control)', () => {
	const cmd = 'run-tests';
	const post = (s: Setup) => {
		s.settings.project = project(
			hooks(
				`{"PostToolUse": [{"matcher": "Edit", "hooks": [{"type": "command", "command": "${cmd}"}]}]}`
			)
		);
		s.hookSequences = { [cmd]: [{ exit: 2, stderr: '1 test failed' }, { exit: 0 }] };
	};
	const turns = [
		turn('t1', [
			tool('edit', { tool: 'Edit', path: 'src/fares.ts' }, 100, {
				ifFeedback: [tool('fix', { tool: 'Edit', path: 'src/fares.ts' }, 100)]
			}),
			say('done')
		])
	];

	it('a PostToolUse block is feedback: Claude runs the ifFeedback steps, and the next run passes', () => {
		const t = run(turns, post);
		expect(t.events.filter((e) => e.kind !== 'start').map((e) => e.id)).toEqual([
			't1',
			'edit',
			'fix',
			'done',
			't1:stop'
		]);
		expect(ev(t.events, 'tool', 'edit').post?.effect.reasons).toEqual(['1 test failed']);
		expect(ev(t.events, 'tool', 'fix').post?.effect.blocked).toBe(false);
		expect(ev(t.events, 'tool', 'fix').instead).toBe('edit');
	});

	it('without the hook there is no feedback, and Claude goes straight on', () => {
		const t = run(turns);
		expect(ev(t.events, 'tool', 'fix')).toBeUndefined();
	});

	it('the last result of a sequence repeats', () => {
		const t = run(
			[
				turn('t1', [
					tool('a', { tool: 'Edit', path: 'src/a.ts' }),
					tool('b', { tool: 'Edit', path: 'src/b.ts' }),
					tool('c', { tool: 'Edit', path: 'src/c.ts' })
				])
			],
			(s) => (post(s), (s.hookSequences![cmd] = [{ exit: 0 }, { exit: 2, stderr: 'x' }]))
		);
		expect(['a', 'b', 'c'].map((id) => ev(t.events, 'tool', id).post?.results[0].exit)).toEqual([
			0, 2, 2
		]);
	});
});

describe('stepping in while Claude works (interactive-mode#queue-messages-while-claude-works)', () => {
	const fix = turn('fix', [
		tool('test1', bash('npm test'), 800),
		tool('read', { tool: 'Read', path: 'src/booking.ts' }, 900),
		tool('edit', { tool: 'Edit', path: 'src/booking.ts' }, 60, {
			writes: { [`${ROOT}/src/booking.ts`]: 'fixed' }
		}),
		tool('test2', bash('npm test'), 300),
		say('done')
	]);
	const stopHook = hooks(
		`{ "Stop": [{ "hooks": [{ "type": "command", "command": "node stop.ts" }] }] }`
	);
	const withStop = (s: Setup) => (s.settings.project = project(stopHook));
	const interjected = (interject: Parameters<typeof runSession>[1]['interject']) =>
		runSession(script([fix]), {
			setup: setup(withStop),
			model: 'claude-opus-5-5',
			interject
		});

	it('Esc: the running call is canceled, the work before it stays, the turn ends without Stop hooks', () => {
		const { events } = interjected({ at: 'edit', kind: 'esc' });
		expect(tools(events)).toEqual([
			['test1', 'ran'],
			['read', 'ran'],
			['edit', 'canceled']
		]);
		expect(ev(events, 'tool', 'edit')).toMatchObject({ endsTurn: true });
		expect(ev(events, 'stop')).toMatchObject({ by: 'you' });
		expect(ev(events, 'stop').hooks).toBeUndefined();
		const conv = toConversation(script([fix]), { events } as never, {});
		expect(conv.turns[0].changes).toEqual([]);
	});

	it('a queued message: the call finishes, Claude reads the message in the same turn and goes on from it', () => {
		const { events } = interjected({
			at: 'read',
			kind: 'queue',
			tokens: 20,
			steps: [tool('edit2', { tool: 'Edit', path: 'src/booking.ts' }, 60), say('done2')]
		});
		expect(tools(events)).toEqual([
			['test1', 'ran'],
			['read', 'ran'],
			['edit2', 'ran']
		]);
		const kinds = events.map((e) => e.kind);
		expect(kinds.indexOf('queued')).toBe(kinds.lastIndexOf('tool') - 1);
		expect(ev(events, 'queued')).toMatchObject({ after: 'read', tokens: 20, turn: 0 });
		expect(ev(events, 'queued').items.at(-1)).toMatchObject({ part: 'prompt', tokens: 20 });
		// The turn ends as Claude's: Stop hooks run.
		expect(ev(events, 'stop')).toMatchObject({ by: 'claude' });
		expect(ev(events, 'stop').hooks?.selection.runs).toHaveLength(1);
	});
});
