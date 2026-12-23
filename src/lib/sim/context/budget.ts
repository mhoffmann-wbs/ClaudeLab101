// The context window: what fills it, when auto-compaction runs and what a compaction keeps.
//
// Docs (Claude Code, see CC_VERSION in sim/version.ts):
// - context-window#what-the-timeline-shows: what loads before you type (system prompt, auto memory,
//   environment, MCP tool names, skill descriptions, CLAUDE.md files) and what each step adds; its
//   illustrative token table is pinned in context.test.ts.
// - context-window#what-survives-compaction: startup content reloads; path-scoped rules, nested
//   CLAUDE.md files and hook context loaded during the conversation are summarized away; invoked
//   skill bodies come back within sim/skills' caps (`reattach`: 5K per skill, 25K in all, newest
//   first; an item's label names its skill).
// - model-config#set-the-auto-compact-window: CLAUDE_CODE_AUTO_COMPACT_WINDOW > `--autocompact` >
//   `/autocompact` (modelSettings) > `autoCompactWindow` > default; command and flag take 100K or more,
//   `k`/`M` suffixes and bare 100–1000 as thousands; capped at the model's window.
// - model-config#values-and-warnings-for-claude_code_auto_compact_window: a bare env number is tokens;
//   below 100K it becomes the 100K minimum.
// - model-config#default-auto-compact-thresholds, #compaction-near-400k-on-a-1m-model: native-1M models
//   default to `auto` = 400K (compaction at about 367K; at 1M about 967K, so ~33K below the window);
//   4.6 models without extended context and CLAUDE_CODE_DISABLE_1M_CONTEXT compact at 200K.
//
// Left out: idle compaction, cloud sessions, gateways and unknown model IDs, sessions that run past
// 400K on auto, subagent windows, managed modelSettings, the prompt cache. Token counts are inputs:
// `estimateTokens` is a rough rule of thumb for display, not Claude's tokenizer.

import { reattach } from '#lib/sim/skills/lifecycle.ts';

export type Part =
	| 'system' // system prompt, environment info, output style
	| 'memory' // CLAUDE.md, rules, auto memory
	| 'tools' // MCP tool names, skill descriptions
	| 'prompt' // your prompts
	| 'response' // Claude's text
	| 'toolCall' // Claude's tool calls
	| 'toolResult' // what tools return
	| 'hook' // hook output and context
	| 'skill' // an invoked skill's body
	| 'summary'; // a compaction summary

export interface ContextItem {
	label: string;
	part: Part;
	tokens: number;
	/** Loaded before you type: reloads after compaction. */
	startup?: boolean;
}

export const BEFORE_COMPACTION_BUFFER = 33_000;
export const MIN_WINDOW = 100_000;

export interface ModelInfo {
	/** The model's context window in tokens. */
	contextWindow: number;
	/** Native 1M window: `auto` is 400K. */
	native1M: boolean;
}

/** The models the lessons use (model-config#default-auto-compact-thresholds, #extended-context). */
export const models: Record<string, ModelInfo> = {
	'claude-opus-5-5': { contextWindow: 1_000_000, native1M: true },
	'claude-sonnet-5-5': { contextWindow: 1_000_000, native1M: true },
	'claude-haiku-5-5': { contextWindow: 1_000_000, native1M: true },
	'claude-fable-5-2': { contextWindow: 1_000_000, native1M: true },
	'claude-sonnet-4-6': { contextWindow: 200_000, native1M: false },
	'claude-sonnet-4-6[1m]': { contextWindow: 1_000_000, native1M: false },
	'claude-opus-4-6': { contextWindow: 200_000, native1M: false },
	'claude-opus-4-6[1m]': { contextWindow: 1_000_000, native1M: false }
};

/** A size as `/autocompact` and `--autocompact` read it: tokens, `k`/`M`, or bare 100–1000 = thousands. */
export function parseWindow(value: string): number | undefined {
	const m = /^\s*(\d+(?:\.\d+)?)\s*([kKmM]?)\s*$/.exec(value);
	if (!m) return undefined;
	const n = Number(m[1]);
	const unit = m[2].toLowerCase();
	const tokens =
		unit === 'k' ? n * 1e3 : unit === 'm' ? n * 1e6 : n >= 100 && n <= 1000 ? n * 1e3 : n;
	return tokens >= MIN_WINDOW ? Math.round(tokens) : undefined;
}

/** CLAUDE_CODE_AUTO_COMPACT_WINDOW: a bare number is tokens; `k`/`M` allowed; below 100K → 100K. */
export function parseEnvWindow(value: string): number | undefined {
	const m = /^\s*(\d+(?:\.\d+)?)\s*([kKmM]?)\s*$/.exec(value);
	if (!m) return undefined;
	const unit = m[2].toLowerCase();
	const tokens = Number(m[1]) * (unit === 'k' ? 1e3 : unit === 'm' ? 1e6 : 1);
	return tokens > 0 ? Math.max(MIN_WINDOW, Math.round(tokens)) : undefined;
}

export interface WindowInput {
	model: string;
	/** `CLAUDE_CODE_AUTO_COMPACT_WINDOW` */
	env?: string;
	/** `--autocompact <size>` */
	flag?: string;
	/** What `/autocompact` saved for this model (modelSettings). */
	perModel?: number;
	/** `autoCompactWindow` from the effective settings. */
	setting?: number;
	/** `CLAUDE_CODE_DISABLE_1M_CONTEXT=1` */
	disable1M?: boolean;
}

export type WindowSource =
	'env' | 'flag' | 'perModel' | 'setting' | 'auto' | 'default200K' | 'modelLimit';

export interface CompactWindow {
	/** The auto-compact window in tokens. */
	window: number;
	/** Roughly where compaction runs. */
	triggerAt: number;
	source: WindowSource;
}

export function compactWindow(input: WindowInput): CompactWindow {
	const info = models[input.model] ?? { contextWindow: 200_000, native1M: false };
	const limit = input.disable1M && info.native1M ? 200_000 : info.contextWindow;
	const chosen: [number | undefined, WindowSource][] = [
		[input.env !== undefined ? parseEnvWindow(input.env) : undefined, 'env'],
		[input.flag !== undefined ? parseWindow(input.flag) : undefined, 'flag'],
		[input.perModel, 'perModel'],
		[input.setting, 'setting']
	];
	const set = chosen.find(([v]) => v !== undefined);
	let window: number;
	let source: WindowSource;
	if (set) [window, source] = [Math.min(set[0]!, limit), set[1]];
	else if (input.disable1M && info.native1M) [window, source] = [200_000, 'default200K'];
	else if (info.native1M) [window, source] = [400_000, 'auto'];
	else [window, source] = [limit, 'modelLimit'];
	return { window, triggerAt: window - BEFORE_COMPACTION_BUFFER, source };
}

export interface Usage {
	total: number;
	byPart: Partial<Record<Part, number>>;
}

export function usage(items: readonly ContextItem[]): Usage {
	const byPart: Partial<Record<Part, number>> = {};
	let total = 0;
	for (const item of items) {
		total += item.tokens;
		byPart[item.part] = (byPart[item.part] ?? 0) + item.tokens;
	}
	return { total, byPart };
}

/** Does the next request compact first? */
export function wouldCompact(items: readonly ContextItem[], win: CompactWindow): boolean {
	return usage(items).total >= win.triggerAt;
}

/**
 * The context after a compaction: startup items reload, the conversation becomes one summary, and
 * invoked skill bodies are added back, newest first, within their caps
 * (context-window#what-survives-compaction, skills#skill-content-lifecycle).
 */
export function compact(items: readonly ContextItem[], summaryTokens: number): ContextItem[] {
	const skills = items.filter((i) => !i.startup && i.part === 'skill');
	const back = reattach(skills.map((i) => ({ skill: i.label, tokens: i.tokens })))
		.filter((r) => r.kept > 0)
		.reverse();
	return [
		...items.filter((i) => i.startup),
		{ label: 'Conversation summary', part: 'summary', tokens: summaryTokens },
		...back.map((r) => ({ label: r.skill, part: 'skill' as const, tokens: r.kept }))
	];
}

/** About four characters per token: for display only. */
export function estimateTokens(text: string): number {
	return Math.ceil(text.length / 4);
}
