// Parsing permission rules: `Tool` or `Tool(specifier)`.
// Docs: https://code.claude.com/docs/en/permissions#permission-rule-syntax

import type { Rule, RuleKind, Source } from './types.ts';

/** Parse one rule as written in `permissions.allow|ask|deny`. Returns undefined if it isn't a rule. */
export function parseRule(text: string, kind: RuleKind, source: Source): Rule | undefined {
	const m = /^\s*([^\s()]+)\s*(?:\((.*)\))?\s*$/s.exec(text);
	if (!m) return undefined;
	const [, tool, spec] = m;
	// `Bash(*)` is the same as `Bash`: it matches every use of the tool.
	const specifier = spec === undefined || spec.trim() === '*' ? undefined : spec;
	return { kind, text: text.trim(), tool, specifier, source };
}

/** The rules of one settings object (`{ allow, ask, deny }`), in the order the file lists them. */
export function rulesOf(
	permissions: { allow?: string[]; ask?: string[]; deny?: string[] },
	source: Source
): Rule[] {
	const out: Rule[] = [];
	for (const kind of ['deny', 'ask', 'allow'] as const)
		for (const text of permissions[kind] ?? []) {
			const rule = parseRule(text, kind, source);
			if (rule) out.push(rule);
		}
	return out;
}

/**
 * Does the rule's tool name cover this tool? Deny and ask rules may use a glob for the whole name
 * (`*`, `mcp__*`); allow rules only after a literal `mcp__<server>__` prefix, and an unanchored allow
 * glob approves nothing. Docs: #tool-name-wildcards.
 */
export function toolMatches(rule: Rule, tool: string): boolean {
	if (!rule.tool.includes('*')) return rule.tool === tool;
	if (rule.kind === 'allow' && !/^mcp__[^*_]+(?:_[^*_]+)*__/.test(rule.tool)) return false;
	return globToRegExp(rule.tool).test(tool);
}

/** `*` matches any text; everything else is literal. Anchored at both ends. */
export function globToRegExp(glob: string): RegExp {
	const body = glob
		.split('*')
		.map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
		.join('.*');
	return new RegExp(`^${body}$`, 's');
}
