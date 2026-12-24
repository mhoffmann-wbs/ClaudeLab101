// Every outcome the lesson shows for one rule set and mode, through sim/permissions.

import { decide } from '#lib/sim/permissions/decide.ts';
import { parseRule } from '#lib/sim/permissions/rules.ts';
import type { Env, Mode, Rule, RuleKind } from '#lib/sim/permissions/types.ts';
import { scenarios } from './examples.ts';

export const env: Env = { cwd: '/home/you/sleeper', home: '/home/you' };

type Permissions = Partial<Record<RuleKind, string[]>>;

export interface Read {
	rules: Rule[];
	/** Entries Claude Code skips when it loads the file and lists in the invalid-settings dialog:
	 * an MCP allow rule with parentheses, a parameter rule for a whole server or a tool pattern
	 * (permissions#match-a-parameter-on-an-mcp-tool). */
	skipped: { kind: RuleKind; text: string }[];
}

export function readRules(permissions: Permissions): Read {
	const out: Read = { rules: [], skipped: [] };
	for (const kind of ['deny', 'ask', 'allow'] as const)
		for (const text of permissions[kind] ?? []) {
			const rule = parseRule(text, kind, 'project');
			if (!rule || rule.inert) out.skipped.push({ kind, text });
			else out.rules.push(rule);
		}
	return out;
}

/** Parse the settings text; undefined when it isn't valid JSON. */
export function permissionsOf(text: string): Permissions | undefined {
	try {
		const json = JSON.parse(text) as { permissions?: Permissions };
		return json.permissions ?? {};
	} catch {
		return undefined;
	}
}

export function play(text: string, mode: Mode) {
	const read = readRules(permissionsOf(text) ?? {});
	return {
		read,
		outcomes: scenarios.map((sc) => ({ sc, out: decide(sc.call, read.rules, mode, env) }))
	};
}
