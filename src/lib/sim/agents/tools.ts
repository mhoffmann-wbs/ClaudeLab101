// Which tools a subagent gets (sub-agents#available-tools, #restrict-which-tools-a-subagent-can-use).
//
// Order, as the docs give it:
//   1. the parent's tools (here: the main conversation's, `MAIN_TOOLS` unless given);
//   2. the first filter: AskUserQuestion, EnterPlanMode, ExitPlanMode (unless permissionMode is
//      `plan`), Agent at the depth limit, and the other tools the docs list, even when `tools` names them;
//   3. the background filter (the default for subagents Claude spawns from the main conversation):
//      only the built-in tools the docs list stay, plus every MCP tool, Agent and ExitPlanMode as step 2
//      left them;
//   4. a built-in agent's own exclusions (Explore and Plan: no Edit, Write, NotebookEdit);
//   5. `disallowedTools`, applied first: an entry with a specifier (`Bash(git push *)`) still removes
//      the whole tool; `mcp__server` or `mcp__server__*` removes that server's tools, `mcp__*` all MCP tools;
//   6. `tools`, resolved against what is left: `mcp__server__*` takes a whole server; an entry that
//      resolves to nothing is reported; if nothing resolves, the subagent fails to launch
//      (errors#agent-would-be-spawned-with-zero-tools).
//
// Left out: forks (they keep the parent's exact pool), Glob/Grep added on macOS/Linux, teammates'
// task and cron tools, the web-fetch subagent's WebFetch rules, `Agent(name)` entries that restrict
// which subagents it can spawn (read here as `Agent`), MCP server names that contain `__`.

import type { AgentDef } from './define.ts';

/** The main conversation's tools in the lessons: built-ins and one MCP server, `tickets`. */
export const MAIN_TOOLS = [
	'Agent',
	'AskUserQuestion',
	'Bash',
	'CronCreate',
	'Edit',
	'EnterPlanMode',
	'ExitPlanMode',
	'Glob',
	'Grep',
	'NotebookEdit',
	'Read',
	'Skill',
	'TodoWrite',
	'WebFetch',
	'WebSearch',
	'Write',
	'mcp__tickets__search',
	'mcp__tickets__comment'
];

/** Removed from every subagent (the first filter, as far as MAIN_TOOLS has them). */
const FIRST_FILTER = [
	'AskUserQuestion',
	'CodeHost',
	'EndConversation',
	'EnterPlanMode',
	'propose_skills',
	'ScheduleWakeup',
	'WaitForMcpServers',
	'Workflow'
];

/** Built-in tools a background subagent keeps. */
export const BACKGROUND_KEEPS = [
	'Read',
	'Grep',
	'Glob',
	'LSP',
	'Bash',
	'PowerShell',
	'Edit',
	'Write',
	'NotebookEdit',
	'WebFetch',
	'WebSearch',
	'TodoWrite',
	'Skill',
	'ToolSearch',
	'EnterWorktree',
	'ExitWorktree',
	'Monitor',
	'TaskStop',
	'SendMessage',
	'Artifact',
	'ListPlugins',
	'ListSkills',
	'SearchPlugins',
	'SearchSkills',
	'REPL'
];

export type RemovedBy =
	| 'everySubagent' // the first filter
	| 'background' // not on the background list
	| 'builtin' // the built-in agent's own exclusions
	| 'disallowed' // a disallowedTools entry
	| 'notListed'; // `tools` is set and doesn't name it

export interface ToolPool {
	tools: string[];
	removed: { tool: string; by: RemovedBy; entry?: string }[];
	/** `tools` entries that matched nothing left in the pool. */
	unresolved: string[];
	/** `tools` was set and nothing in it resolved: the subagent doesn't launch. */
	zeroTools: boolean;
}

export interface PoolOptions {
	background?: boolean;
	atDepthLimit?: boolean;
	parent?: string[];
}

const isMcp = (t: string) => t.startsWith('mcp__');
const toolName = (entry: string) => entry.replace(/\(.*\)$/, '').trim();

/**
 * Does an entry cover this tool? A whole server is `mcp__server__*` in both fields; `disallowedTools`
 * also takes `mcp__server` (the docs' table shows only `__*` for `tools`).
 */
export function entryCovers(entry: string, tool: string, field: 'tools' | 'disallowed'): boolean {
	const e = toolName(entry);
	if (e === 'mcp__*') return isMcp(tool);
	const server = /^mcp__([^_]+(?:_[^_]+)*)(__\*)?$/.exec(e);
	if (server && (server[2] || field === 'disallowed'))
		return tool.startsWith(`mcp__${server[1]}__`);
	return e === tool;
}

export function toolPool(def: AgentDef, opts: PoolOptions = {}): ToolPool {
	const removed: ToolPool['removed'] = [];
	let pool = [...(opts.parent ?? MAIN_TOOLS)];
	const drop = (pred: (t: string) => boolean, by: RemovedBy, entry?: string) => {
		for (const t of pool.filter(pred)) removed.push({ tool: t, by, entry });
		pool = pool.filter((t) => !pred(t));
	};
	drop(
		(t) =>
			FIRST_FILTER.includes(t) ||
			(t === 'ExitPlanMode' && def.permissionMode !== 'plan') ||
			(t === 'Agent' && opts.atDepthLimit === true),
		'everySubagent'
	);
	if (opts.background)
		drop(
			(t) => !isMcp(t) && t !== 'Agent' && t !== 'ExitPlanMode' && !BACKGROUND_KEEPS.includes(t),
			'background'
		);
	if (def.source === 'builtin')
		for (const e of def.disallowedTools ?? [])
			drop((t) => entryCovers(e, t, 'disallowed'), 'builtin', e);
	else
		for (const e of def.disallowedTools ?? [])
			drop((t) => entryCovers(e, t, 'disallowed'), 'disallowed', e);

	const unresolved: string[] = [];
	let zeroTools = false;
	if (def.tools) {
		const keep = new Set<string>();
		for (const e of def.tools) {
			const hits = pool.filter((t) => entryCovers(e, t, 'tools'));
			if (!hits.length) unresolved.push(e);
			hits.forEach((t) => keep.add(t));
		}
		drop((t) => !keep.has(t), 'notListed');
		zeroTools = pool.length === 0;
	}
	return { tools: pool, removed, unresolved, zeroTools };
}
