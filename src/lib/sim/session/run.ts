// A whole session, step by step: `runSession(script, config) → Trace`. The script fixes what you type
// and what Claude tries (its tool calls, what each returns, its texts); the setup decides what
// happens to it. Pure, and built only from the other simulators, like ETLLab's runPipeline: the UI
// only renders traces.
//
// Docs (Claude Code, see CC_VERSION in sim/version.ts):
// - how-claude-code-works#the-agentic-loop: a prompt, then tool calls until Claude answers.
// - hooks#hook-lifecycle: SessionStart once, UserPromptSubmit and Stop per turn, PreToolUse and
//   PostToolUse (PostToolUseFailure) per tool call; hooks#exit-code-2-behavior-per-event (a blocked
//   prompt never reaches Claude; a Stop block keeps Claude going); hooks#stop (Stop doesn't run when
//   you interrupt); hooks#posttooluse-decision-control (a block adds its reason next to the result:
//   feedback Claude reacts to with the step's `ifFeedback` steps).
// - permissions#precedence-among-rules-hooks-and-mods (sim/hooks → decideWithHooks), then
//   permissions#permission-system: the prompt, your answer (sim/permissions/prompt.ts), "don't ask
//   again" saved to `.claude/settings.local.json`, a file-modification approval until session end.
// - memory#how-claude-md-files-load and #path-specific-rules: instruction files at launch, the rest
//   when Claude reads, writes or edits a file (sim/memory).
// - context-window#what-the-timeline-shows, #what-survives-compaction, #when-your-context-fills-up:
//   what each step adds; auto-compaction as the context reaches the trigger (sim/context); files
//   loaded on demand load again on the next touch; SessionStart hooks with the `compact` source run.
//
// Assumed or left out:
// - Compaction is checked before each of Claude's steps (each model request). The summary's size is
//   the script's. PreCompact/PostCompact, `/compact`, the five re-attached file paths, idle compaction.
// - A Stop hook's block runs the turn's `ifStopBlocked` steps once, then the turn ends: the hook is
//   assumed to check `stop_hook_active` (the docs advise it); the 8-continuation cap isn't reached.
// - No without a comment and Esc end the turn like an interrupt: no Stop hooks (Interrupt not modelled).
// - A file-modification approval "until session end" covers that same file for the rest of the
//   session (the docs don't say more; sim/permissions/prompt.ts).
// - Auto mode, subagents, skills, parallel tool calls, PostToolBatch, PermissionRequest hooks, the
//   tool output caps. Tool calls with `ifRefused` steps stand for Claude reacting to a refusal; what
//   it would really do instead isn't simulated.
// - A denied or refused call adds its reason (or a fixed size) as the tool result.
// - Hooks don't run: the setup says what each returns, per run if `hookSequences` gives a list.
// - `interject` (Esc or a queued message) happens at one tool step that runs. A canceled call writes
//   nothing and adds a refusal-sized result. A queued message runs no UserPromptSubmit hook (the docs
//   don't say) and replaces the rest of the turn's steps; a message queued into a turn that you stop
//   (the next turn) isn't modelled.
// - `@` mentions in a prompt (the turn's `mentions`) are resolved by sim/mentions against
//   `config.files`; each adds its contents, listing or path to the prompt, and a file mention loads
//   its folders' CLAUDE.md files (a `Mention` touch). No hooks run for them.

import { compact, compactWindow, estimateTokens, usage } from '../context/budget.ts';
import type { CompactWindow, ContextItem, Usage } from '../context/budget.ts';
import { hookConfig } from '../hooks/config.ts';
import {
	combine,
	decideWithHooks,
	selectHooks,
	type EventOutcome,
	type HookEvent,
	type HookResult,
	type HookedOutcome,
	type Selection,
	type Trigger
} from '../hooks/run.ts';
import {
	DISABLE_VAR as DISABLE,
	mentionsDisabled,
	resolveMention,
	type Mention
} from '../mentions/mentions.ts';
import { loadMemory, type LoadedMemory, type SkippedMemory, type Touch } from '../memory/load.ts';
import { resolvePath } from '../permissions/paths.ts';
import {
	effectOf,
	promptFor,
	saveToLocal,
	type Answer,
	type Effect,
	type Prompt
} from '../permissions/prompt.ts';
import type { Env, Mode, Rule, ToolCall } from '../permissions/types.ts';
import { startingMode, type StartingMode } from '../settings/mode.ts';
import {
	permissionRules,
	resolveSettings,
	sessionEnv,
	valueAt,
	type Resolved
} from '../settings/resolve.ts';
import type { Change, Conversation } from './checkpoints.ts';
import { hookResult, type Setup } from './setup.ts';

/** One of Claude's steps: a tool call, or text. */
export type ClaudeStep = ToolStep | SayStep;

export interface ToolStep {
	kind: 'tool';
	/** Unique in the script: the UI words the step by it. */
	id: string;
	call: ToolCall;
	/** What the call returns if it runs (tokens), and whether it fails (PostToolUseFailure). */
	result: { tokens: number; fails?: boolean };
	/** Files the call changes if it runs (absolute path → new content, null deletes). */
	writes?: Record<string, string | null>;
	/** What Claude does instead when the call is denied or you refuse it with a comment. */
	ifRefused?: ClaudeStep[];
	/** What Claude does when a PostToolUse (or PostToolUseFailure) hook blocks: its reason is feedback. */
	ifFeedback?: ClaudeStep[];
}

export interface SayStep {
	kind: 'say';
	id: string;
	tokens: number;
}

export interface ScriptTurn {
	id: string;
	/** Your prompt's size in tokens. */
	tokens: number;
	/** Shift+Tab to this mode before you send the prompt. */
	mode?: Mode;
	/** The `@` references in your prompt, as typed without the `@` (sim/mentions). */
	mentions?: string[];
	steps: ClaudeStep[];
	/** What Claude does when a Stop hook blocks it from ending the turn. */
	ifStopBlocked?: ClaudeStep[];
}

export interface Script {
	/** What loads before you type, other than instruction files and hooks: system prompt, tools … */
	startup: ContextItem[];
	turns: ScriptTurn[];
	/** The size of a compaction summary. */
	summaryTokens: number;
}

export interface SessionConfig {
	setup: Setup;
	model: string;
	/** Your answer per prompt, by the tool step's id. Not listed, or not offered: Yes. */
	answers?: Record<string, Answer>;
	/** You step in while the tool step `at` runs: Esc, or a message you type and queue. */
	interject?: Interject;
	/** The repo's files (absolute path → text), for `@` mentions. */
	files?: Record<string, string>;
	/** Variables exported in your shell (CLAUDE_CODE_DISABLE_FILE_MENTIONS). */
	shellEnv?: Record<string, string>;
}

/**
 * interactive-mode#general-controls: Esc stops the running tool call, Claude keeps the work done so
 * far, and the turn ends (no Stop hooks, hooks#stop). #queue-messages-while-claude-works: a message
 * queued while Claude runs tool calls reaches Claude as soon as those calls finish, within the same
 * turn; `steps` are what Claude does after reading it.
 */
export type Interject =
	{ at: string; kind: 'esc' } | { at: string; kind: 'queue'; tokens: number; steps: ClaudeStep[] };

/** An event's hooks: which run and which don't, what each returned, what they decide together. */
export interface HookRun {
	selection: Selection;
	results: HookResult[];
	effect: EventOutcome;
}

/**
 * What happened to a tool call:
 * ran (allowed without asking) · approved (you said yes) · denied (by a rule, a hook or the mode) ·
 * refused (you said no) · canceled (you pressed Esc while it ran) · failed (it ran and failed).
 */
export type ToolStatus = 'ran' | 'approved' | 'denied' | 'refused' | 'canceled';

interface Base {
	/** The step or turn id (`start` for the launch). */
	id: string;
	/** The turn index, -1 for the launch. */
	turn: number;
	mode: Mode;
	/** The context after this event. */
	items: ContextItem[];
	context: Usage;
}

export type TraceEvent = Base &
	(
		| ({
				kind: 'start';
				hooks: HookRun;
				memory: LoadedMemory[];
				skipped: SkippedMemory[];
		  } & StartingMode)
		| {
				kind: 'prompt';
				hooks: HookRun;
				/** A UserPromptSubmit hook blocked the prompt: it never reached Claude. */
				blocked: boolean;
				/** Shift+Tab before sending: the mode before. */
				switchedFrom?: Mode;
				/** What each `@` brought in, and the instruction files the mentions loaded. */
				mentions: Mention[];
				memory: LoadedMemory[];
		  }
		| {
				kind: 'tool';
				call: ToolCall;
				pre: HookRun;
				outcome: HookedOutcome;
				/** A file you approved for the session earlier: no prompt this time. */
				sessionApproved?: boolean;
				prompt?: Prompt;
				answer?: Answer;
				/** The answer the config asked for wasn't offered: Yes instead. */
				answerNotOffered?: Answer;
				effect?: Effect;
				status: ToolStatus;
				failed?: boolean;
				/** PostToolUse or PostToolUseFailure, when the call ran. */
				post?: HookRun;
				/** Instruction files this call loaded. */
				memory: LoadedMemory[];
				/** Rules "don't ask again" wrote, and the local file afterwards. */
				saved: string[];
				localFile?: string;
				/** The call stopped the turn (No without a comment, Esc). */
				endsTurn?: boolean;
				/** Part of a step's `ifRefused`/`ifFeedback` or a turn's `ifStopBlocked`: what Claude did instead. */
				instead?: string;
		  }
		| { kind: 'say'; instead?: string }
		| {
				/** Your queued message reaches Claude after the tool call `after` finished. */
				kind: 'queued';
				after: string;
				tokens: number;
		  }
		| {
				kind: 'compact';
				tokensBefore: number;
				/** The labels of the items summarized away. */
				dropped: string[];
				/** SessionStart hooks with the `compact` source. */
				hooks: HookRun;
		  }
		| {
				kind: 'stop';
				/** Claude ended the turn (Stop hooks ran), or you stopped it (they didn't). */
				by: 'claude' | 'you';
				hooks?: HookRun;
				/** A Stop hook blocked: Claude goes on with the turn's `ifStopBlocked` steps. */
				continues: boolean;
		  }
	);

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
/** An event as the runner writes it: the turn, mode and context are added. */
type EventBody = DistributiveOmit<TraceEvent, Exclude<keyof Base, 'id'>>;

export interface Trace {
	events: TraceEvent[];
	window: CompactWindow;
	/** The mode the session ended in (what `--continue` starts from, sim/session/resume.ts). */
	endedIn: Mode;
	/** The settings files at the end: "don't ask again" may have written the local one. */
	settings: Setup['settings'];
}

const CALL_TOKENS = 60;
const REFUSAL_TOKENS = 30;

export function runSession(script: Script, config: SessionConfig): Trace {
	const { setup } = config;
	const settings = { ...setup.settings };
	let resolved: Resolved;
	let rules: Rule[];
	let env: Env;
	const load = () => {
		resolved = resolveSettings(settings, { trusted: setup.trusted });
		rules = permissionRules(resolved);
		env = sessionEnv(resolved, { cwd: setup.cwd, home: setup.home });
	};
	load();
	const start = startingMode(resolved!, setup.mode);
	let mode = start.mode;
	const setting = valueAt(resolved!, 'autoCompactWindow');
	const window = compactWindow({
		model: config.model,
		setting: typeof setting === 'number' ? setting : undefined
	});

	const events: TraceEvent[] = [];
	/** How often each hook command has run, for `hookSequences`. */
	const runs = new Map<string, number>();
	let items: ContextItem[] = [];
	let turn = -1;
	/** Files the session's tool calls touched since the last compaction (for on-demand memory). */
	let touched: Touch[] = [];
	const inContext = new Set<string>();
	const sessionFiles = new Set<string>();
	const vfs = new Map(Object.entries(setup.memory));
	const excludes = () => {
		const v = valueAt(resolved, 'claudeMdExcludes');
		return Array.isArray(v) ? v.map(String) : [];
	};
	const memoryEnv = { cwd: setup.cwd, home: setup.home };

	const add = (...more: ContextItem[]) => (items = [...items, ...more.filter((i) => i.tokens > 0)]);
	const emit = (e: EventBody) => {
		events.push({ turn, mode, items, context: usage(items), ...e } as TraceEvent);
	};
	const hooks = (event: HookEvent, trigger: Trigger): HookRun => {
		const selection = selectHooks(hookConfig(resolved), event, trigger, env);
		const results = selection.runs.map((s) => {
			const n = runs.get(s.handler.command) ?? 0;
			runs.set(s.handler.command, n + 1);
			return hookResult(setup, s.handler.command, n);
		});
		return { selection, results, effect: combine(event, results) };
	};
	/** What hooks give Claude (context, and reasons where Claude sees them) as one context item. */
	const hookItem = (label: string, run: HookRun, withReasons = true): ContextItem => ({
		label,
		part: 'hook',
		tokens: estimateTokens(
			[...run.effect.context, ...(withReasons ? run.effect.reasons : [])].join('\n')
		)
	});

	// Launch: SessionStart hooks, then what loads before you type.
	const startHooks = hooks('SessionStart', { source: 'startup' });
	const launch = loadMemory(vfs, memoryEnv, { excludes: excludes() });
	for (const m of launch.loaded) inContext.add(m.path);
	add(
		...script.startup.map((i) => ({ ...i, startup: true })),
		...launch.loaded.map((m) => memoryItem(m, true)),
		hookItem('SessionStart', startHooks)
	);
	emit({
		kind: 'start',
		id: 'start',
		hooks: startHooks,
		memory: launch.loaded,
		skipped: launch.skipped,
		...start
	});

	const maybeCompact = (id: string) => {
		if (usage(items).total < window.triggerAt) return;
		const before = items;
		items = compact(items, script.summaryTokens);
		const run = hooks('SessionStart', { source: 'compact' });
		add(hookItem('SessionStart compact', run));
		// Files loaded on demand are gone with the conversation; they load again on the next touch.
		touched = [];
		inContext.clear();
		for (const i of items) if (i.part === 'memory') inContext.add(i.label);
		emit({
			kind: 'compact',
			id: `${id}:compact`,
			tokensBefore: usage(before).total,
			dropped: before.filter((i) => !i.startup && i.part !== 'skill').map((i) => i.label),
			hooks: run
		});
	};

	/** Runs Claude's steps; false when you stopped the turn. */
	const runSteps = (steps: ClaudeStep[], instead?: string): boolean => {
		for (const step of steps) {
			maybeCompact(step.id);
			if (step.kind === 'say') {
				add({ label: step.id, part: 'response', tokens: step.tokens });
				emit({ kind: 'say', id: step.id, instead });
				continue;
			}
			const r = runTool(step, instead);
			if (r === 'stop') return false;
			const q = config.interject;
			if (q?.kind === 'queue' && q.at === step.id) {
				const id = `${step.id}:queued`;
				add({ label: id, part: 'prompt', tokens: q.tokens });
				emit({ kind: 'queued', id, after: step.id, tokens: q.tokens });
				return runSteps(q.steps, id);
			}
			if (r === 'refused' && step.ifRefused && !runSteps(step.ifRefused, step.id)) return false;
			if (r === 'feedback' && step.ifFeedback && !runSteps(step.ifFeedback, step.id)) return false;
		}
		return true;
	};

	const runTool = (step: ToolStep, instead?: string): 'ok' | 'refused' | 'feedback' | 'stop' => {
		const pre = hooks('PreToolUse', { call: step.call });
		const outcome = decideWithHooks(step.call, pre.effect, rules, mode, env);
		const call = outcome.call;
		const path = 'path' in call ? resolvePath(setup.cwd, call.path) : undefined;
		add({ label: step.id, part: 'toolCall', tokens: CALL_TOKENS });
		// PreToolUse context reaches Claude whatever the decision.
		add(hookItem(`${step.id}:PreToolUse`, pre, false));

		let status: ToolStatus;
		let prompt: Prompt | undefined;
		let answer: Answer | undefined;
		let answerNotOffered: Answer | undefined;
		let effect: Effect | undefined;
		let sessionApproved = false;
		let saved: string[] = [];
		let localFile: string | undefined;

		const promptable =
			outcome.decision === 'ask' && outcome.reason !== 'askRule' && outcome.reason !== 'hookAsk';
		if (outcome.decision === 'allow') status = 'ran';
		else if (outcome.decision === 'deny') status = 'denied';
		else if (promptable && path && sessionFiles.has(path)) {
			status = 'ran';
			sessionApproved = true;
		} else {
			prompt = promptFor(
				call,
				{ ...outcome.rules, decision: 'ask' },
				{ mode, autoAvailable: false }
			)!;
			const wanted = config.answers?.[step.id] ?? 'yes';
			answer = prompt.answers.includes(wanted) ? wanted : 'yes';
			if (answer !== wanted) answerNotOffered = wanted;
			effect = effectOf(answer, prompt);
			status = effect.runs ? 'approved' : 'refused';
			if (effect.session && path) sessionFiles.add(path);
			if (effect.saved.length) {
				saved = effect.saved;
				localFile = settings.local = saveToLocal(settings.local, saved);
				load();
			}
		}

		if (
			(status === 'ran' || status === 'approved') &&
			config.interject?.kind === 'esc' &&
			config.interject.at === step.id
		)
			status = 'canceled';
		const ran = status === 'ran' || status === 'approved';
		let post: HookRun | undefined;
		let memory: LoadedMemory[] = [];
		if (ran) {
			const failed = step.result.fails === true;
			add({ label: `${step.id}:result`, part: 'toolResult', tokens: step.result.tokens });
			post = hooks(failed ? 'PostToolUseFailure' : 'PostToolUse', { call });
			add(hookItem(`${step.id}:${post.effect.event}`, post));
			if (path && (call.tool === 'Read' || call.tool === 'Edit' || call.tool === 'Write'))
				memory = touch({ tool: call.tool, path });
		} else {
			const reason = [...pre.effect.reasons].join('\n');
			add({
				label: `${step.id}:result`,
				part: 'toolResult',
				tokens: reason ? estimateTokens(reason) : REFUSAL_TOKENS
			});
		}
		const endsTurn = status === 'canceled' || (effect ? !effect.continues : false);
		emit({
			kind: 'tool',
			id: step.id,
			call,
			pre,
			outcome,
			sessionApproved: sessionApproved || undefined,
			prompt,
			answer,
			answerNotOffered,
			effect,
			status,
			failed: ran && step.result.fails ? true : undefined,
			post,
			memory,
			saved,
			localFile,
			endsTurn: endsTurn || undefined,
			instead
		});
		if (endsTurn) return 'stop';
		if (!ran) return 'refused';
		return post?.effect.blocked ? 'feedback' : 'ok';
	};

	/** A file tool's touch (or a mention): the instruction files it loads that aren't in context yet. */
	const touch = (t: Touch): LoadedMemory[] => {
		touched = [...touched, t];
		const now = loadMemory(vfs, memoryEnv, { touched, excludes: excludes() });
		const fresh = now.loaded.filter((m) => !inContext.has(m.path));
		for (const m of fresh) inContext.add(m.path);
		add(...fresh.map((m) => memoryItem(m, false)));
		return fresh;
	};

	script.turns.forEach((t, i) => {
		turn = i;
		const switchedFrom = t.mode && t.mode !== mode ? mode : undefined;
		if (t.mode) mode = t.mode;
		const submit = hooks('UserPromptSubmit', {});
		const blocked = submit.effect.blocked;
		if (!blocked) {
			add({ label: t.id, part: 'prompt', tokens: t.tokens });
			add(hookItem(`${t.id}:UserPromptSubmit`, submit, false));
		}
		let mentions: Mention[] = [];
		const memory: LoadedMemory[] = [];
		if (!blocked && t.mentions?.length) {
			const files = new Map(Object.entries(config.files ?? {}));
			const disabled = mentionsDisabled(setup.settings, config.shellEnv?.[DISABLE]).disabled;
			mentions = t.mentions.map((as) =>
				resolveMention(as, { cwd: setup.cwd, files, rules, mode, env, disabled })
			);
			add(
				...mentions.map((m) => ({ label: `@${m.as}`, part: 'prompt' as const, tokens: m.tokens }))
			);
			for (const m of mentions)
				if (m.kind === 'file') memory.push(...touch({ tool: 'Mention', path: m.path }));
		}
		emit({ kind: 'prompt', id: t.id, hooks: submit, blocked, switchedFrom, mentions, memory });
		if (blocked) return;

		if (!runSteps(t.steps)) {
			emit({ kind: 'stop', id: `${t.id}:stop`, by: 'you', continues: false });
			return;
		}
		const stop = hooks('Stop', {});
		const continues = stop.effect.blocked && !!t.ifStopBlocked?.length;
		if (stop.effect.blocked) add(hookItem(`${t.id}:Stop`, stop));
		emit({ kind: 'stop', id: `${t.id}:stop`, by: 'claude', hooks: stop, continues });
		if (continues && !runSteps(t.ifStopBlocked!, `${t.id}:stop`))
			emit({ kind: 'stop', id: `${t.id}:stop2`, by: 'you', continues: false });
	});

	return { events, window, endedIn: mode, settings };
}

function memoryItem(m: LoadedMemory, startup: boolean): ContextItem {
	return { label: m.path, part: 'memory', tokens: estimateTokens(m.text), startup };
}

/**
 * The trace as checkpoints.ts reads it: one turn per prompt that reached Claude, with the changes of
 * the calls that ran (Claude's file tools as `edit`, Bash as `bash`). `start` holds the files before
 * the first prompt.
 */
export function toConversation(
	script: Script,
	trace: Trace,
	start: Record<string, string>
): Conversation {
	const steps = new Map<string, ToolStep>();
	const collect = (list: ClaudeStep[]) =>
		list.forEach((s) => {
			if (s.kind !== 'tool') return;
			steps.set(s.id, s);
			if (s.ifRefused) collect(s.ifRefused);
			if (s.ifFeedback) collect(s.ifFeedback);
		});
	script.turns.forEach((t) => (collect(t.steps), collect(t.ifStopBlocked ?? [])));

	const turns: Conversation['turns'] = [];
	for (const e of trace.events) {
		if (e.kind === 'prompt' && !e.blocked) turns.push({ prompt: e.id, changes: [] });
		if (e.kind !== 'tool' || (e.status !== 'ran' && e.status !== 'approved')) continue;
		const writes = steps.get(e.id)?.writes ?? {};
		const by: Change['by'] = e.call.tool === 'Bash' ? 'bash' : 'edit';
		for (const [path, content] of Object.entries(writes))
			turns.at(-1)!.changes.push({ path, by, content });
	}
	return { start, turns };
}
