// A tool call written the way a session shows it and a rule names it: `Read(src/fares.ts)`,
// `Bash(npm test)`. A line without the `Tool(…)` form is taken as a Bash command. The file tools take
// absolute paths, so a `~/` path is expanded to the home directory here.

import { expandPath } from '#lib/sim/permissions/paths.ts';
import type { Env, ToolCall } from '#lib/sim/permissions/types.ts';

export function parseCall(text: string, env: Env): ToolCall | undefined {
	const s = text.trim();
	if (!s) return undefined;
	const m = /^([A-Za-z]\w*)\(([\s\S]*)\)$/.exec(s);
	if (!m) return { tool: 'Bash', command: s };
	const [, tool, arg] = m;
	const input = arg.trim();
	if (tool === 'Bash') return input ? { tool, command: input } : undefined;
	if (tool === 'Read' || tool === 'Edit' || tool === 'Write')
		return input
			? { tool, path: input.startsWith('~') ? expandPath(env, input) : input }
			: undefined;
	if (tool === 'WebFetch') return input ? { tool, url: input } : undefined;
	return { tool };
}

export function callLabel(call: ToolCall): string {
	if ('command' in call) return `Bash(${call.command})`;
	if ('path' in call) return `${call.tool}(${call.path})`;
	if ('url' in call) return `WebFetch(${call.url})`;
	return call.tool;
}
