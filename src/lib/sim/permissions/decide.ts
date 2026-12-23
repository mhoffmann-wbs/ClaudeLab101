// Does Claude Code run a tool call, ask you, or refuse it?
//
// The order (docs: permissions#manage-permissions, permission-modes#actions-no-mode-auto-approves,
// permission-modes#protected-paths):
//   1. deny rules, in every mode;
//   2. ask rules, which prompt even in bypassPermissions (dontAsk denies instead);
//   3. protected-path writes, decided by the mode before any allow rule;
//   4. bypassPermissions approves the rest (allow rules have no effect there);
//   5. allow rules, the read-only set, and acceptEdits;
//   6. otherwise default and acceptEdits ask you, dontAsk denies.
//
// Not modelled yet: plan and auto mode (a classifier decides), hooks and mods, additional working
// directories, paths outside the working directory in Bash arguments, symlinks, `!` negations,
// critical-path removals beyond the obvious ones, MCP parameter rules, WebFetch's preapproved domains.

import {
	acceptEditsApproves,
	bashPatternMatches,
	isReadOnly,
	splitCommand,
	stripCommand
} from './bash.ts';
import { isInside, isProtected, pathMatches, resolvePath } from './paths.ts';
import { toolMatches } from './rules.ts';
import type { Env, Mode, Outcome, PartOutcome, Rule, RuleKind, ToolCall } from './types.ts';

export function decide(call: ToolCall, rules: Rule[], mode: Mode, env: Env): Outcome {
	if (call.tool === 'Bash' && 'command' in call) return decideBash(call.command, rules, mode);
	if ((call.tool === 'Read' || call.tool === 'Edit' || call.tool === 'Write') && 'path' in call)
		return decideFile(call.tool, resolvePath(env.cwd, call.path), rules, mode, env);
	if (call.tool === 'WebFetch' && 'url' in call) return decideFetch(call.url, rules, mode);
	return decideOther(call.tool, rules, mode);
}

const ofKind = (rules: Rule[], kind: RuleKind) => rules.filter((r) => r.kind === kind);

/** What happens when nothing approves a call. */
function fallback(mode: Mode): Outcome {
	return mode === 'dontAsk'
		? { decision: 'deny', reason: 'dontAsk' }
		: { decision: 'ask', reason: 'prompt' };
}

function askOutcome(rule: Rule, mode: Mode): Outcome {
	return mode === 'dontAsk'
		? { decision: 'deny', reason: 'askRuleDontAsk', rule }
		: { decision: 'ask', reason: 'askRule', rule };
}

// --- Bash -----------------------------------------------------------------------------------------

function bashRuleMatches(rule: Rule, part: string): boolean {
	if (!toolMatches(rule, 'Bash')) return false;
	if (rule.specifier === undefined) return true;
	return bashPatternMatches(rule.specifier, stripCommand(part, rule.kind).command);
}

function decideBash(command: string, rules: Rule[], mode: Mode): Outcome {
	const split = splitCommand(command);
	// Deny and ask rules apply when any subcommand matches, nested ones included.
	const every = [...split.parts, ...split.nested];
	for (const kind of ['deny', 'ask'] as const)
		for (const rule of ofKind(rules, kind))
			if (every.some((p) => bashRuleMatches(rule, p)) || (every.length === 0 && !rule.specifier))
				return kind === 'deny'
					? { decision: 'deny', reason: 'denyRule', rule }
					: askOutcome(rule, mode);

	if (mode === 'bypassPermissions') return { decision: 'allow', reason: 'bypass' };

	// Allow needs every subcommand allowed on its own, nested ones too.
	const parts: PartOutcome[] = every.map((text) => {
		const asAllow = stripCommand(text, 'allow');
		const rule = ofKind(rules, 'allow').find((r) => bashRuleMatches(r, text));
		const writesOk = asAllow.writes.length === 0;
		const allowedBy: PartOutcome['allowedBy'] = rule
			? rule
			: writesOk && isReadOnly(asAllow.command)
				? 'readOnly'
				: mode === 'acceptEdits' && writesOk && acceptEditsApproves(asAllow)
					? 'acceptEdits'
					: undefined;
		return { text, matched: asAllow.command, allowedBy };
	});
	if (split.unparseable) return { ...fallback(mode), parts, unparseable: true };
	if (parts.length && parts.every((p) => p.allowedBy)) {
		const rule = parts.map((p) => p.allowedBy).find((a): a is Rule => typeof a === 'object');
		if (rule) return { decision: 'allow', reason: 'allowRule', rule, parts };
		const byEdits = parts.some((p) => p.allowedBy === 'acceptEdits');
		return { decision: 'allow', reason: byEdits ? 'acceptEdits' : 'readOnly', parts };
	}
	return { ...fallback(mode), parts };
}

// --- Read / Edit / Write --------------------------------------------------------------------------

function fileRuleMatches(rule: Rule, tool: 'Read' | 'Edit' | 'Write', path: string, env: Env) {
	// A bare name matches every use of that tool.
	if (rule.specifier === undefined) return toolMatches(rule, tool);
	// Path rules are written for Read or Edit; an Edit rule covers every tool that edits files.
	// `Write(path)` rules are accepted but never match (docs: #write-path-…-rules-dont-match).
	const family = tool === 'Read' ? 'Read' : 'Edit';
	if (rule.tool !== family) return false;
	return pathMatches(rule.specifier, rule.kind, rule.source, path, env);
}

function decideFile(
	tool: 'Read' | 'Edit' | 'Write',
	path: string,
	rules: Rule[],
	mode: Mode,
	env: Env
): Outcome {
	const writes = tool !== 'Read';
	for (const rule of ofKind(rules, 'deny')) {
		if (fileRuleMatches(rule, tool, path, env))
			return { decision: 'deny', reason: 'denyRule', rule };
		// A Read deny rule also blocks Edit and Write on the same path.
		if (writes && rule.tool === 'Read' && rule.specifier !== undefined)
			if (pathMatches(rule.specifier, 'deny', rule.source, path, env))
				return { decision: 'deny', reason: 'readDenyBlocksEdit', rule };
	}
	for (const rule of ofKind(rules, 'ask'))
		if (fileRuleMatches(rule, tool, path, env)) return askOutcome(rule, mode);

	if (writes && isProtected(path)) {
		if (mode === 'bypassPermissions') return { decision: 'allow', reason: 'protectedPathBypass' };
		if (mode === 'dontAsk') return { decision: 'deny', reason: 'protectedPathDontAsk' };
		return { decision: 'ask', reason: 'protectedPath' };
	}
	if (mode === 'bypassPermissions') return { decision: 'allow', reason: 'bypass' };

	const rule = ofKind(rules, 'allow').find((r) => fileRuleMatches(r, tool, path, env));
	if (rule) return { decision: 'allow', reason: 'allowRule', rule };
	const inside = isInside(env.cwd, path);
	if (!writes && inside) return { decision: 'allow', reason: 'readOnly' };
	if (writes && inside && mode === 'acceptEdits')
		return { decision: 'allow', reason: 'acceptEdits' };
	return fallback(mode);
}

// --- WebFetch and other tools ---------------------------------------------------------------------

/** `domain:example.com` matches that host only; `*.example.com` any subdomain but not the apex. */
export function domainMatches(specifier: string, url: string): boolean {
	const m = /^domain:\s*(.+)$/.exec(specifier.trim());
	if (!m) return false;
	let host: string;
	try {
		host = new URL(url).hostname;
	} catch {
		return false;
	}
	const norm = (h: string) => h.toLowerCase().replace(/\.$/, '');
	const pattern = norm(m[1]);
	host = norm(host);
	if (pattern === '*') return true;
	if (pattern.startsWith('*.')) return host.endsWith(pattern.slice(1));
	return host === pattern;
}

function decideFetch(url: string, rules: Rule[], mode: Mode): Outcome {
	const matches = (r: Rule) =>
		toolMatches(r, 'WebFetch') && (r.specifier === undefined || domainMatches(r.specifier, url));
	const deny = ofKind(rules, 'deny').find(matches);
	if (deny) return { decision: 'deny', reason: 'denyRule', rule: deny };
	const ask = ofKind(rules, 'ask').find(matches);
	if (ask) return askOutcome(ask, mode);
	if (mode === 'bypassPermissions') return { decision: 'allow', reason: 'bypass' };
	const allow = ofKind(rules, 'allow').find(matches);
	if (allow) return { decision: 'allow', reason: 'allowRule', rule: allow };
	return fallback(mode);
}

function decideOther(tool: string, rules: Rule[], mode: Mode): Outcome {
	const matches = (r: Rule) => toolMatches(r, tool) && r.specifier === undefined;
	const deny = ofKind(rules, 'deny').find(matches);
	if (deny) return { decision: 'deny', reason: 'denyRule', rule: deny };
	const ask = ofKind(rules, 'ask').find(matches);
	if (ask) return askOutcome(ask, mode);
	if (mode === 'bypassPermissions') return { decision: 'allow', reason: 'bypass' };
	const allow = ofKind(rules, 'allow').find(matches);
	if (allow) return { decision: 'allow', reason: 'allowRule', rule: allow };
	return fallback(mode);
}
