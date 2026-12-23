// Parsing permission rules: `Tool`, `Tool(specifier)` or `Tool(param:value)`.
// Docs: https://code.claude.com/docs/en/permissions#permission-rule-syntax, #match-by-input-parameter,
// #match-a-parameter-on-an-mcp-tool, #mcp

import type { Rule, RuleKind, Source } from './types.ts';

/**
 * Bash input fields a `Bash(param:value)` rule can name. `command` is the primary content field and
 * can't be matched this way (P#match-by-input-parameter). Any other `name:value` in a Bash rule is a
 * command pattern, so `Bash(npm:*)` stays the legacy prefix form.
 */
export const BASH_PARAMS = new Set([
	'timeout',
	'description',
	'run_in_background',
	'dangerouslyDisableSandbox'
]);
/** Tools whose specifier is a path or a domain: no `param:value` form. */
const PATH_TOOLS = new Set(['Read', 'Edit', 'Write', 'NotebookEdit', 'Glob', 'Grep', 'WebFetch']);
/** Primary content fields: a rule naming one is ignored (P#match-by-input-parameter). */
const PRIMARY = new Set(['command', 'file_path', 'path', 'notebook_path', 'url']);

/** Parse one rule as written in `permissions.allow|ask|deny`. Returns undefined if it isn't a rule. */
export function parseRule(text: string, kind: RuleKind, source: Source): Rule | undefined {
	const m = /^\s*([^\s()]+)\s*(?:\((.*)\))?\s*$/s.exec(text);
	if (!m) return undefined;
	const [, tool, spec] = m;
	const rule: Rule = { kind, text: text.trim(), tool, source };
	if (spec === undefined) return rule;
	// `Bash(*)` is the same as `Bash`; only file-tool allow rules read the `*` differently.
	if (spec.trim() === '*') return { ...rule, star: true };
	rule.specifier = spec;

	const param = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(.*?)\s*$/s.exec(spec);
	if (tool.startsWith('mcp__')) {
		// MCP allow rules take no specifier; a parameter rule must name one tool (no server-wide or
		// glob form) and a parameter. Everything else is skipped at load (P#mcp).
		const oneTool = /^mcp__[^*]+__[^*]+$/.test(tool);
		if (kind === 'allow' || !oneTool || !param) return { ...rule, inert: true };
		return { ...rule, param: { name: param[1], value: param[2] } };
	}
	if (!param || PATH_TOOLS.has(tool) || kind === 'allow') return rule;
	if (tool === 'Bash' && !BASH_PARAMS.has(param[1]))
		return param[1] === 'command' ? { ...rule, inert: true } : rule;
	if (PRIMARY.has(param[1])) return { ...rule, inert: true };
	return { ...rule, param: { name: param[1], value: param[2] } };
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
 *
 * `mcp__<server>` covers every tool of that server (P#mcp). As an allow rule it is read as a server
 * name without `__`, so `mcp__reports` doesn't approve the tools of a server named `reports__v2`;
 * as a deny or ask rule it covers every tool whose name starts with it.
 */
export function toolMatches(rule: Rule, tool: string): boolean {
	if (rule.inert) return false;
	if (!rule.tool.includes('*')) {
		if (rule.tool === tool) return true;
		if (!rule.tool.startsWith('mcp__') || !tool.startsWith(rule.tool + '__')) return false;
		if (rule.kind !== 'allow') return true;
		const server = rule.tool.slice(5);
		return !server.includes('__') && !tool.slice(rule.tool.length + 2).includes('__');
	}
	if (rule.kind === 'allow' && !/^mcp__[^*_]+(?:_[^*_]+)*__/.test(rule.tool)) return false;
	return globToRegExp(rule.tool).test(tool);
}

/**
 * Does a `param:value` rule match a call's input? Built-in tools: a string, number or Boolean value,
 * compared whole with `*` as a wildcard; an omitted parameter never matches. MCP tools also ignore
 * letter case, match a list when any element matches, and match an object without checking the value.
 */
export function paramMatches(rule: Rule, input: Record<string, unknown> | undefined): boolean {
	if (!rule.param || !input) return false;
	const mcp = rule.tool.startsWith('mcp__');
	const key = mcp
		? Object.keys(input).find((k) => k.toLowerCase() === rule.param!.name.toLowerCase())
		: rule.param.name;
	if (key === undefined || !(key in input)) return false;
	const re = new RegExp(globToRegExp(rule.param.value).source, mcp ? 'is' : 's');
	const scalar = (v: unknown) =>
		(typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') &&
		re.test(String(v));
	const v = input[key];
	if (!mcp) return scalar(v);
	if (Array.isArray(v)) return v.some((e) => (e !== null && typeof e === 'object') || scalar(e));
	if (v !== null && typeof v === 'object') return true;
	return scalar(v);
}

/** `*` matches any text; everything else is literal. Anchored at both ends. */
export function globToRegExp(glob: string): RegExp {
	const body = glob
		.split('*')
		.map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
		.join('.*');
	return new RegExp(`^${body}$`, 's');
}
