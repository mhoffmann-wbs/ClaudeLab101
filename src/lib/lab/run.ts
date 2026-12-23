// One Config Lab scenario: a setup and a tool call in, a ScenarioRecord of what decides the call and why out.
// Pure, and built only from the simulators (the lab adds no behaviour of its own):
//   resolveSettings → permissionRules + sessionEnv + the starting mode,
//   the PreToolUse hooks (selectHooks → hookResults → combine) → decideWithHooks,
//   and the instruction files in context once Claude has touched the call's file (loadMemory).
//
// The starting mode (permission-modes#switch-permission-modes): `--permission-mode` if given, else
// `permissions.defaultMode` from the effective settings, else default. A defaultMode the permission
// simulator doesn't model (`auto`) starts in default here, and the record says so.

import {
	combine,
	decideWithHooks,
	hookEvents,
	selectHooks,
	type EventOutcome,
	type Handler,
	type HookResult,
	type HookConfig,
	type HookedOutcome,
	type Selection
} from '#lib/sim/hooks/run.ts';
import { loadMemory, type MemoryResult, type Touch } from '#lib/sim/memory/load.ts';
import { decide } from '#lib/sim/permissions/decide.ts';
import { resolvePath } from '#lib/sim/permissions/paths.ts';
import { parseRule } from '#lib/sim/permissions/rules.ts';
import {
	modes,
	type Env,
	type Mode,
	type Rule,
	type RuleKind,
	type Source,
	type ToolCall
} from '#lib/sim/permissions/types.ts';
import {
	levelFile,
	permissionRules,
	resolveSettings,
	sessionEnv,
	valueAt,
	type Ignored,
	type Json,
	type Overridden,
	type Resolved
} from '#lib/sim/settings/resolve.ts';
import type { Setup } from './setup.ts';

export interface ScenarioRecord {
	call: ToolCall;
	decision: HookedOutcome['decision'];
	reason: HookedOutcome['reason'];
	/** The rule that decided, with the file it is written in. */
	rule?: Rule & { file: string };
	/** The full outcome: the call after a hook's updatedInput, and what the rules alone say. */
	outcome: HookedOutcome;
	mode: Mode;
	/** Where the mode came from. `unmodelled`: defaultMode names a mode the simulator leaves out. */
	modeFrom: 'flag' | Source | 'default';
	modeUnmodelled?: string;
	/** The PreToolUse hooks: which run and which don't, and what they decide together. */
	hooks: Selection;
	/** What each hook in `hooks.runs` returned, in the same order. */
	hookResults: HookResult[];
	hookEffect: EventOutcome;
	/** Ignored and overridden values that touch this call: broken files, rules that would match it, the mode. */
	ignored: Ignored[];
	overridden: Overridden[];
	/**
	 * The instruction files in context once the call has run: its file counts as touched (Read, Edit,
	 * Write) unless the call is refused; a prompt is taken as approved.
	 */
	memory: MemoryResult;
	resolved: Resolved;
	env: Env;
}

/** The starting mode and where it came from. */
function startMode(setup: Setup, resolved: Resolved) {
	if (setup.mode) return { mode: setup.mode, modeFrom: 'flag' as const };
	const value = valueAt(resolved, 'permissions.defaultMode');
	if (typeof value !== 'string') return { mode: 'default' as Mode, modeFrom: 'default' as const };
	const from = resolved.from['permissions.defaultMode'];
	if ((modes as string[]).includes(value)) return { mode: value as Mode, modeFrom: from };
	return { mode: 'default' as Mode, modeFrom: from, modeUnmodelled: value };
}

const isObject = (v: Json | undefined): v is { [key: string]: Json } =>
	typeof v === 'object' && v !== null && !Array.isArray(v);

/** The `hooks` of the effective settings as sim/hooks reads them, each group with its level. */
export function hookConfig(resolved: Resolved): HookConfig {
	const raw = valueAt(resolved, 'hooks');
	const hooks: HookConfig['hooks'] = {};
	const sources: HookConfig['sources'] = {};
	if (isObject(raw))
		for (const event of hookEvents) {
			const groups = raw[event];
			if (!Array.isArray(groups)) continue;
			// A group without a `hooks` list has nothing to run.
			hooks[event] = groups.map((g) => ({
				matcher: isObject(g) && typeof g.matcher === 'string' ? g.matcher : undefined,
				hooks: (isObject(g) && Array.isArray(g.hooks)
					? g.hooks.filter((h) => isObject(h) && typeof h.command === 'string')
					: []) as unknown as Handler[]
			}));
			sources[event] = resolved.entriesFrom[`hooks.${event}`];
		}
	const managed = (path: string) =>
		valueAt(resolved, path) === true && resolved.from[path] === 'managed';
	return {
		hooks,
		sources,
		disableAllHooks: valueAt(resolved, 'disableAllHooks') === true,
		disableAllHooksManaged: managed('disableAllHooks'),
		allowManagedHooksOnly: managed('allowManagedHooksOnly')
	};
}

/** Would this rule, on its own, match the call? (Used to tell which dropped rules mattered.) */
function ruleMatches(rule: Rule, call: ToolCall, env: Env): boolean {
	const o = decide(call, [rule], 'default', env);
	return o.rule === rule || (o.parts ?? []).some((p) => p.allowedBy === rule);
}

/** The rule texts of an ignored or overridden permission list entry (a whole list counts entry by entry). */
function droppedRules(path: string, value: Json | undefined): [RuleKind, string][] {
	const m = /^permissions\.(allow|ask|deny)$/.exec(path);
	if (!m) return [];
	const list = Array.isArray(value) ? value : [value];
	return list.filter((v) => typeof v === 'string').map((v) => [m[1] as RuleKind, v as string]);
}

function matters(
	entry: { path: string; value?: Json; source: Source },
	call: ToolCall,
	env: Env
): boolean {
	if (entry.path === '' || entry.path === 'permissions.defaultMode') return true;
	return droppedRules(entry.path, entry.value).some(([kind, text]) => {
		const rule = parseRule(text, kind, entry.source);
		return rule !== undefined && ruleMatches(rule, call, env);
	});
}

/** A whole dropped rule list (waitsForTrust, managedRulesOnly) narrowed to the rules that match the call. */
function narrow<T extends { path: string; value?: Json; source: Source }>(
	entry: T,
	call: ToolCall,
	env: Env
): T {
	if (!Array.isArray(entry.value)) return entry;
	const value = entry.value.filter((v) => matters({ ...entry, value: v }, call, env));
	return { ...entry, value };
}

/** The file a file tool touches, for sim/memory. */
function touchOf(call: ToolCall, cwd: string): Touch | undefined {
	if ((call.tool === 'Read' || call.tool === 'Edit' || call.tool === 'Write') && 'path' in call)
		return { tool: call.tool, path: resolvePath(cwd, call.path) };
	return undefined;
}

export function runScenario(setup: Setup, call: ToolCall): ScenarioRecord {
	const resolved = resolveSettings(setup.settings, { trusted: setup.trusted });
	const rules = permissionRules(resolved);
	const env = sessionEnv(resolved, { cwd: setup.cwd, home: setup.home });
	const { mode, modeFrom, modeUnmodelled } = startMode(setup, resolved);

	const hooks = selectHooks(hookConfig(resolved), 'PreToolUse', { call }, env);
	const hookResults = hooks.runs.map((s) => setup.hookResults[s.handler.command] ?? { exit: 0 });
	const hookEffect = combine('PreToolUse', hookResults);
	const outcome = decideWithHooks(call, hookEffect, rules, mode, env);

	const excludes = valueAt(resolved, 'claudeMdExcludes');
	const touch = touchOf(outcome.call, setup.cwd);
	const memory = loadMemory(
		new Map(Object.entries(setup.memory)),
		{ cwd: setup.cwd, home: setup.home },
		{
			touched: touch && outcome.decision !== 'deny' ? [touch] : [],
			excludes: Array.isArray(excludes) ? excludes.map(String) : []
		}
	);

	return {
		call,
		decision: outcome.decision,
		reason: outcome.reason,
		rule: outcome.rule && { ...outcome.rule, file: levelFile[outcome.rule.source] },
		outcome,
		mode,
		modeFrom,
		modeUnmodelled,
		hooks,
		hookResults,
		hookEffect,
		ignored: resolved.ignored.filter((e) => matters(e, call, env)).map((e) => narrow(e, call, env)),
		overridden: resolved.overridden.filter((e) => matters(e, call, env)),
		memory,
		resolved,
		env
	};
}
