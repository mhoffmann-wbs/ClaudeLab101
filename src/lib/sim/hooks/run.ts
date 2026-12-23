// Which hooks fire for an event, what each one's exit code and output mean, and what the event's
// hooks decide together. The hooks themselves don't run: the caller says what each handler returns
// (exit code, stdout, stderr), as a scenario in the Config Lab does.
//
// Docs (Claude Code, see CC_VERSION in sim/version.ts):
// - hooks#configuration: event → matcher groups → handlers; hooks merge across settings levels
//   (sim/settings gives each group its level).
// - hooks#matcher-patterns: `*`, `""` or none match all; only letters, digits, `_`, `-`, spaces, `,`
//   and `|` = exact names split at `|` or `,`; anything else = unanchored JavaScript regex. Tool
//   events match the tool name, SessionStart the source; UserPromptSubmit and Stop ignore matchers.
// - hooks#common-fields, #how-if-patterns-match-bash-commands: `if` holds one permission rule, only on
//   tool events (elsewhere a handler with `if` doesn't run); Bash: leading assignments stripped, every
//   subcommand and `$()`/backtick command checked, a pattern naming more than the command runs anyway
//   on `$()`, backticks or `$VAR`, an unsplittable command runs; `Edit(src/**)` only at the cwd.
// - hooks#exit-code-output (the stdout × exit-code table), #exit-code-0 (what counts as JSON),
//   #exit-code-2, #exit-code-2-behavior-per-event, #json-output (`continue`, `stopReason`,
//   `systemMessage`), #add-context-for-claude, #decision-control.
// - hooks#pretooluse-decision-control: deny > defer > ask > allow across hooks; exit 2 routes like deny;
//   `updatedInput` replaces the input and the rules see the new input.
// - permissions#precedence-among-rules-hooks-and-mods: deny and ask rules hold whatever a hook says;
//   a blocking hook stops the call before allow rules.
// - hooks#disable-or-remove-hooks / settings-reference#allowmanagedhooksonly: `disableAllHooks`,
//   managed-only hooks.
//
// Modelled events: SessionStart, UserPromptSubmit, PreToolUse, PostToolUse, PostToolUseFailure, Stop.
// Left out: other events, HTTP/MCP/prompt/agent handlers, timeouts, async hooks, `onFailure`,
// `once`, plugins and skill/agent hooks, the missing-script rule for Stop, the 10,000-character cap,
// `defer` (needs -p), Monitor commands, auto mode, mods. Assumed: a hook's `ask` becomes a
// denial in dontAsk mode, like any other prompt.

import { bashPatternMatches, splitCommand } from '../permissions/bash.ts';
import { decide } from '../permissions/decide.ts';
import { pathMatches, resolvePath } from '../permissions/paths.ts';
import { parseRule } from '../permissions/rules.ts';
import type { Env, Mode, Outcome, Rule, Source, ToolCall } from '../permissions/types.ts';

export const hookEvents = [
	'SessionStart',
	'UserPromptSubmit',
	'PreToolUse',
	'PostToolUse',
	'PostToolUseFailure',
	'Stop'
] as const;
export type HookEvent = (typeof hookEvents)[number];

const TOOL_EVENTS = new Set<HookEvent>(['PreToolUse', 'PostToolUse', 'PostToolUseFailure']);
const NO_MATCHER = new Set<HookEvent>(['UserPromptSubmit', 'Stop']);

export interface Handler {
	type: 'command';
	command: string;
	if?: string;
	timeout?: number;
}

export interface MatcherGroup {
	matcher?: string;
	hooks: Handler[];
}

/** The `hooks` key of the effective settings, with the level of each group (see sim/settings). */
export interface HookConfig {
	hooks: Partial<Record<HookEvent, MatcherGroup[]>>;
	sources?: Partial<Record<HookEvent, Source[]>>;
	disableAllHooks?: boolean;
	/** `disableAllHooks: true` set in managed settings (the only place it also stops managed hooks). */
	disableAllHooksManaged?: boolean;
	allowManagedHooksOnly?: boolean;
}

/** What fires the event: a tool call for tool events, the session source for SessionStart. */
export type Trigger =
	{ call: ToolCall } | { source: 'startup' | 'resume' | 'clear' | 'compact' | 'fork' } | object;

export type SkipReason = 'matcher' | 'if' | 'ifOffToolEvent' | 'disabled' | 'managedOnly';

export interface Selected {
	handler: Handler;
	group: number;
	source?: Source;
}

export interface Selection {
	runs: Selected[];
	skipped: (Selected & { reason: SkipReason })[];
}

/** Does a matcher accept this value? (hooks#matcher-patterns) */
export function matcherMatches(matcher: string | undefined, value: string): boolean {
	if (matcher === undefined || matcher === '' || matcher === '*') return true;
	if (/^[A-Za-z0-9_\-\s,|]+$/.test(matcher))
		return matcher
			.split(/[|,]/)
			.map((s) => s.trim())
			.includes(value);
	try {
		return new RegExp(matcher).test(value);
	} catch {
		return false;
	}
}

/** Does a handler's `if` rule let it run for this call? (hooks#how-if-patterns-match-bash-commands) */
export function ifMatches(rule: string, call: ToolCall, env: Env): boolean {
	const parsed = parseRule(rule, 'allow', 'project');
	if (!parsed || parsed.tool !== call.tool) return false;
	if (parsed.specifier === undefined) return true;
	if (call.tool === 'Bash' && 'command' in call) {
		const split = splitCommand(call.command);
		if (split.unparseable) return true;
		const strip = (c: string) => c.replace(/^\s*(?:[A-Za-z_]\w*=\S*\s+)+/, '').trim();
		if (
			[...split.parts, ...split.nested].some((c) => bashPatternMatches(parsed.specifier!, strip(c)))
		)
			return true;
		const beforeStar = parsed.specifier.split('*')[0].trim().split(/\s+/).filter(Boolean);
		return beforeStar.length > 1 && /\$\(|`|\$[A-Za-z_{]/.test(call.command);
	}
	if ('path' in call)
		return pathMatches(parsed.specifier, 'allow', 'project', resolvePath(env.cwd, call.path), env);
	return false;
}

/** The value an event's matcher is tested against. */
function matchValue(event: HookEvent, trigger: Trigger): string | undefined {
	if (TOOL_EVENTS.has(event) && 'call' in trigger) return trigger.call.tool;
	if (event === 'SessionStart' && 'source' in trigger) return trigger.source;
	return undefined;
}

/** The handlers that run for one event, in configuration order, and the ones that don't, with why. */
export function selectHooks(
	config: HookConfig,
	event: HookEvent,
	trigger: Trigger,
	env: Env
): Selection {
	const out: Selection = { runs: [], skipped: [] };
	(config.hooks[event] ?? []).forEach((group, i) => {
		const source = config.sources?.[event]?.[i];
		for (const handler of group.hooks) {
			const sel: Selected = { handler, group: i, source };
			const skip = (reason: SkipReason) => out.skipped.push({ ...sel, reason });
			if (config.disableAllHooksManaged || (config.disableAllHooks && source !== 'managed'))
				skip('disabled');
			else if (config.allowManagedHooksOnly && source !== 'managed') skip('managedOnly');
			else if (
				!NO_MATCHER.has(event) &&
				!matcherMatches(group.matcher, matchValue(event, trigger) ?? '')
			)
				skip('matcher');
			else if (handler.if !== undefined && !TOOL_EVENTS.has(event)) skip('ifOffToolEvent');
			else if (
				handler.if !== undefined &&
				'call' in trigger &&
				!ifMatches(handler.if, trigger.call, env)
			)
				skip('if');
			else out.runs.push(sel);
		}
	});
	return out;
}

/** What a handler returned. */
export interface HookResult {
	exit: number;
	stdout?: string;
	stderr?: string;
}

export type ResultKind = 'success' | 'blocking' | 'nonBlocking';

export interface Interpreted {
	kind: ResultKind;
	/** The JSON object, when stdout is one and it was read. */
	json?: Record<string, unknown>;
	/** Plain-text stdout (not JSON). */
	text?: string;
	/** Why the output didn't count: a parse failure. */
	parseError?: boolean;
}

/** Read stdout as the docs say (hooks#exit-code-0) and classify the run (hooks#exit-code-output). */
export function interpret(result: HookResult): Interpreted {
	const out = (result.stdout ?? '').trim();
	let json: Record<string, unknown> | undefined;
	let parseError = false;
	let text: string | undefined;
	if (out.startsWith('{') && out.endsWith('}')) {
		try {
			const v = JSON.parse(out);
			if (typeof v === 'object' && v && !Array.isArray(v)) json = v;
			else parseError = true;
		} catch {
			parseError = true;
		}
	} else if (out) text = out;
	if (result.exit === 2) return { kind: 'blocking', json, text };
	if (json) return { kind: 'success', json };
	if (parseError) return { kind: 'nonBlocking', parseError };
	return {
		kind: result.exit === 0 ? 'success' : 'nonBlocking',
		text: result.exit === 0 ? text : undefined
	};
}

export type PermissionDecision = 'allow' | 'deny' | 'ask' | 'defer';
const RANK: PermissionDecision[] = ['allow', 'ask', 'defer', 'deny'];

/** What all hooks of one event decide together. */
export interface EventOutcome {
	event: HookEvent;
	/** PreToolUse: the strongest decision of all hooks (exit 2 counts as deny). */
	permissionDecision?: PermissionDecision;
	/** UserPromptSubmit: the prompt is rejected. PostToolUse: feedback next to the result. Stop: Claude keeps going. */
	blocked: boolean;
	/** Text for Claude (deny reason, block reason, stderr of exit 2 where Claude sees it). */
	reasons: string[];
	/** Text shown to you only (UserPromptSubmit block reason, SessionStart exit-2 stderr, systemMessage). */
	userMessages: string[];
	/** additionalContext values and plain stdout that reach Claude. */
	context: string[];
	/** PreToolUse: the input the call runs with. */
	updatedInput?: Record<string, unknown>;
	/** `continue: false`: Claude ends its turn. */
	stop?: { reason?: string };
	/** Hooks that failed without blocking (exit 1, bad JSON): the action goes ahead. */
	failed: number;
}

/** Combine the results of an event's hooks (in run order). */
export function combine(event: HookEvent, results: HookResult[]): EventOutcome {
	const o: EventOutcome = {
		event,
		blocked: false,
		reasons: [],
		userMessages: [],
		context: [],
		failed: 0
	};
	for (const result of results) {
		const r = interpret(result);
		const j = r.json ?? {};
		const specific = (j.hookSpecificOutput ?? {}) as Record<string, unknown>;
		const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
		if (r.kind === 'nonBlocking') o.failed++;
		if (j.continue === false) o.stop = { reason: str(j.stopReason) };
		if (str(j.systemMessage)) o.userMessages.push(j.systemMessage as string);
		const ctx = str(specific.additionalContext);
		const stderr = str(result.stderr?.trim());

		if (event === 'PreToolUse') {
			let d = specific.permissionDecision as PermissionDecision | undefined;
			let reason = str(specific.permissionDecisionReason);
			if (r.kind === 'blocking') {
				d = 'deny';
				reason = d === specific.permissionDecision ? (reason ?? stderr) : stderr;
			}
			if (d && RANK.includes(d)) {
				if (!o.permissionDecision || RANK.indexOf(d) > RANK.indexOf(o.permissionDecision))
					o.permissionDecision = d;
				if (d === 'deny' && reason) o.reasons.push(reason);
			}
			if (
				r.kind !== 'blocking' &&
				specific.updatedInput &&
				typeof specific.updatedInput === 'object'
			)
				o.updatedInput = specific.updatedInput as Record<string, unknown>;
			if (ctx) o.context.push(ctx);
			continue;
		}
		const block = j.decision === 'block' || r.kind === 'blocking';
		const reason =
			j.decision === 'block' ? str(j.reason) : r.kind === 'blocking' ? stderr : undefined;
		if (event === 'SessionStart') {
			if (r.kind === 'blocking' && stderr) o.userMessages.push(stderr);
			if (r.kind === 'success' && r.text) o.context.push(r.text);
			if (ctx) o.context.push(ctx);
		} else if (event === 'UserPromptSubmit') {
			if (block) {
				o.blocked = true;
				if (reason) o.userMessages.push(reason);
			}
			if (r.kind === 'success' && r.text) o.context.push(r.text);
			if (ctx) o.context.push(ctx);
		} else {
			// PostToolUse, PostToolUseFailure, Stop: the reason goes to Claude.
			if (block) {
				o.blocked = true;
				if (reason) o.reasons.push(reason);
			}
			if (ctx) o.context.push(ctx);
		}
	}
	// `continue: false` ends the turn even when a Stop hook blocks (hooks#exit-code-2).
	if (event === 'Stop' && o.stop) o.blocked = false;
	return o;
}

export type HookedReason = Outcome['reason'] | 'hookDeny' | 'hookAsk' | 'hookAllow';

export interface HookedOutcome {
	decision: 'allow' | 'ask' | 'deny';
	reason: HookedReason;
	rule?: Rule;
	/** The call that was checked: the hook's updatedInput if it gave one. */
	call: ToolCall;
	/** What the permission rules alone say about `call`. */
	rules: Outcome;
}

/**
 * The permission decision for a tool call once its PreToolUse hooks have answered
 * (permissions#precedence-among-rules-hooks-and-mods, hooks#pretooluse-decision-control).
 */
export function decideWithHooks(
	call: ToolCall,
	pre: EventOutcome,
	rules: Rule[],
	mode: Mode,
	env: Env
): HookedOutcome {
	const checked = pre.updatedInput ? applyInput(call, pre.updatedInput) : call;
	const byRules = decide(checked, rules, mode, env);
	const done = (decision: HookedOutcome['decision'], reason: HookedReason, rule?: Rule) => ({
		decision,
		reason,
		rule,
		call: checked,
		rules: byRules
	});
	// A blocking hook stops the call before any rule; a deny rule holds whatever the hook says.
	if (pre.permissionDecision === 'deny' || pre.permissionDecision === 'defer')
		return done('deny', 'hookDeny');
	if (byRules.decision === 'deny') return done('deny', byRules.reason, byRules.rule);
	// An ask rule still prompts after a hook's allow; so do the actions no mode auto-approves
	// (critical-path removals, AskUserQuestion, protected paths).
	if (
		byRules.reason === 'askRule' ||
		byRules.reason.startsWith('protectedPath') ||
		byRules.reason.startsWith('criticalPath') ||
		byRules.reason.startsWith('userInteraction') ||
		byRules.reason === 'outsideBlocked'
	)
		return done(byRules.decision, byRules.reason, byRules.rule);
	if (pre.permissionDecision === 'ask') return done(mode === 'dontAsk' ? 'deny' : 'ask', 'hookAsk');
	// In plan mode a hook's allow has no effect on a call that isn't read-only
	// (permissions#hook-approvals-in-plan-mode): it gets what it would get with no hook.
	if (pre.permissionDecision === 'allow' && (mode !== 'plan' || byRules.decision === 'allow'))
		return done('allow', 'hookAllow');
	return done(byRules.decision, byRules.reason, byRules.rule);
}

function applyInput(call: ToolCall, input: Record<string, unknown>): ToolCall {
	if (call.tool === 'Bash' && typeof input.command === 'string')
		return { tool: 'Bash', command: input.command };
	if ('path' in call && typeof input.file_path === 'string')
		return { tool: call.tool as 'Read' | 'Edit' | 'Write', path: input.file_path };
	return call;
}
