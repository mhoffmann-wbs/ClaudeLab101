// What a subagent starts with, and what delegating costs the main conversation
// (sub-agents#what-loads-at-startup, #isolate-high-volume-operations).
//
// A non-fork subagent starts fresh: its own system prompt, the task message Claude writes, every
// CLAUDE.md level the main conversation loads (not for Explore and Plan, nor with `omitClaudeMd`),
// a git status snapshot (not for Explore and Plan), and the skills its `skills` field preloads
// (built-ins preload none). It doesn't see your conversation, the skills you invoked or the files
// Claude read. Its window is sized by its own model. The main conversation gets the Agent call
// (the task message) and the subagent's final report.
//
// Left out: forks (they inherit the conversation), the sibling roster, managed policy files,
// subdirectory CLAUDE.md files and path rules that load while the subagent works, output styles.

import type { ContextItem } from '../context/budget.ts';
import type { AgentDef } from './define.ts';

export interface StartupInput {
	systemTokens: number;
	taskTokens: number;
	claudeMdTokens: number;
	gitStatusTokens: number;
	/** Preloadable skills by name → tokens. */
	skills?: Record<string, number>;
}

export type LeftOut = 'claudeMdBuiltin' | 'claudeMdOmitted' | 'gitStatusBuiltin';

const explorePlan = (d: AgentDef) =>
	d.source === 'builtin' && (d.name === 'Explore' || d.name === 'Plan');

export function subagentStartup(
	def: AgentDef,
	input: StartupInput
): { items: ContextItem[]; leftOut: LeftOut[] } {
	const items: ContextItem[] = [
		{ label: 'system', part: 'system', tokens: input.systemTokens, startup: true },
		{ label: 'task', part: 'prompt', tokens: input.taskTokens, startup: true }
	];
	const leftOut: LeftOut[] = [];
	if (explorePlan(def)) leftOut.push('claudeMdBuiltin');
	else if (def.omitClaudeMd) leftOut.push('claudeMdOmitted');
	else
		items.push({ label: 'CLAUDE.md', part: 'memory', tokens: input.claudeMdTokens, startup: true });
	if (explorePlan(def)) leftOut.push('gitStatusBuiltin');
	else
		items.push({
			label: 'git status',
			part: 'system',
			tokens: input.gitStatusTokens,
			startup: true
		});
	if (def.source !== 'builtin')
		for (const s of def.skills ?? [])
			if (input.skills?.[s] !== undefined)
				items.push({ label: `skill ${s}`, part: 'skill', tokens: input.skills[s], startup: true });
	return { items, leftOut };
}

/** What the main conversation adds for one piece of work, done inline or delegated. */
export function mainCost(
	work: { outputs: number[]; calls: number; callTokens: number },
	delegated?: {
		taskTokens: number;
		reportTokens: number;
	}
): number {
	if (delegated) return delegated.taskTokens + delegated.reportTokens;
	return work.outputs.reduce((a, b) => a + b, 0) + work.calls * work.callTokens;
}
