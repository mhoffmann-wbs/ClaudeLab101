// Does Claude Code run a tool call, ask you, or refuse it?
//
// The order (docs: permissions#manage-permissions, permission-modes#actions-no-mode-auto-approves,
// permission-modes#protected-paths, permission-modes#critical-paths):
//   1. deny rules, in every mode (and `param:value` deny rules on the call's input);
//   2. ask rules, which prompt even in bypassPermissions (dontAsk denies instead);
//   3. what no mode auto-approves: critical-path removals, AskUserQuestion, file tools outside the
//      working directories while a block-outside key is on (refused);
//   4. protected-path writes, decided by the mode before any allow rule;
//   5. bypassPermissions approves the rest (allow rules have no effect there);
//   6. allow rules, the read-only set, reads in the working directories, acceptEdits, and tools that
//      need no approval (starting a subagent);
//   7. otherwise default, acceptEdits and plan ask you, dontAsk denies.
//
// Plan mode is modelled without the auto mode classifier (permission-modes#analyze-before-you-edit-
// with-plan-mode, the case "auto mode not available, or useAutoModeDuringPlan off"): commands outside
// the read-only set prompt unless an allow rule approves them (assumed, as the docs say for the
// February 2027 prompts), and edits wait for you whatever the allow rules say (assumed from "edits
// through Claude's file tools are usually blocked until you approve the edit or the plan").
//
// The files `cat`, `head`, `tail` and `sed` name are checked against Read deny rules (and Edit deny
// rules for `sed -i`), as the warning under permissions#read-and-edit says they "can also apply"; the
// docs give no list beyond these, so other commands (`grep -r`, scripts) aren't checked.
//
// A redirect or `tee` target is checked as a file write (permissions#redirections): an Edit deny rule
// refuses it; it needs an Edit allow rule, or acceptEdits inside the working directories; a protected
// or outside target prompts. A `< file` target needs a working directory or a Read allow rule. A Bash
// allow rule approves the command, not its target.
//
// Not modelled: auto mode (a classifier decides), mods, symlinks, network paths, WebFetch's
// preapproved documentation domains (the docs don't list them), connector tools
// set to `ask`, `docker`/`file`/`ps`/`which` flag checks,
// special shell variables, `cd` sequences the parser can't trace, `Cd` rules (they apply to `/cd`,
// not to tool calls), the `--settings` anchor at the file's own directory, PowerShell.

import {
	acceptEditsApproves,
	bashPatternMatches,
	criticalRemoval,
	execOrFindAction,
	isReadOnly,
	splitCommand,
	stripCommand,
	tokenize
} from './bash.ts';
import {
	carvedOut,
	expandPath,
	inWorkingDirs,
	isProtected,
	pathMatches,
	resolvePath
} from './paths.ts';
import { paramMatches, toolMatches } from './rules.ts';
import type {
	Env,
	Mode,
	Outcome,
	PartOutcome,
	Rule,
	RuleKind,
	TargetOutcome,
	ToolCall
} from './types.ts';

type FileTool = 'Read' | 'Edit' | 'Write' | 'Glob' | 'Grep';
const FILE_TOOLS = new Set(['Read', 'Edit', 'Write', 'Glob', 'Grep']);

export function decide(call: ToolCall, allRules: Rule[], mode: Mode, env: Env): Outcome {
	// `param:value` rules (deny and ask only) look at the call's input; the others at its specifier.
	const rules = allRules.filter((r) => !r.param && !r.inert);
	const byParam = (kind: RuleKind) =>
		allRules.find(
			(r) => r.kind === kind && r.param && toolMatches(r, call.tool) && paramMatches(r, call.input)
		);
	const paramDeny = byParam('deny');
	if (paramDeny) return { decision: 'deny', reason: 'denyRule', rule: paramDeny };

	const outcome = decideTool(call, rules, mode, env);
	const paramAsk = byParam('ask');
	if (paramAsk && outcome.decision !== 'deny')
		return { ...askOutcome(paramAsk, mode), parts: outcome.parts };
	return outcome;
}

function decideTool(call: ToolCall, rules: Rule[], mode: Mode, env: Env): Outcome {
	if (call.tool === 'Bash' && 'command' in call) return decideBash(call.command, rules, mode, env);
	if (FILE_TOOLS.has(call.tool) && 'path' in call)
		return decideFile(call.tool as FileTool, resolvePath(env.cwd, call.path), rules, mode, env);
	if (call.tool === 'WebFetch' && 'url' in call) return decideFetch(call.url, rules, mode);
	return decideOther(call, rules, mode);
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

/** Commands longer than this always prompt (permissions#read-only-commands). */
export const MAX_ANALYZED = 10_000;

function bashRuleMatches(rule: Rule, part: string): boolean {
	if (!toolMatches(rule, 'Bash')) return false;
	const command = stripCommand(part, rule.kind).command;
	// An exec wrapper or a find action needs an exact allow rule for a command without `*`
	// (P#exec-wrappers-and-find-actions). Assumed: a bare `Bash` allow rule doesn't approve it either.
	if (rule.kind === 'allow' && execOrFindAction(command))
		return (
			rule.specifier !== undefined &&
			!rule.specifier.includes('*') &&
			!command.includes('*') &&
			bashPatternMatches(rule.specifier, command)
		);
	if (rule.specifier === undefined) return true;
	return bashPatternMatches(rule.specifier, command);
}

function decideBash(command: string, rules: Rule[], mode: Mode, env: Env): Outcome {
	const split = splitCommand(command);
	// Deny and ask rules apply when any subcommand matches, nested ones included.
	const every = [...split.parts, ...split.nested];
	for (const kind of ['deny', 'ask'] as const)
		for (const rule of ofKind(rules, kind))
			if (every.some((p) => bashRuleMatches(rule, p)) || (every.length === 0 && !rule.specifier))
				return kind === 'deny'
					? { decision: 'deny', reason: 'denyRule', rule }
					: askOutcome(rule, mode);

	const parts: PartOutcome[] = every.map((text) => {
		const asAllow = stripCommand(text, 'allow');
		const critical = criticalRemoval(stripCommand(text, 'deny').command, env);
		const targets = [
			...asAllow.writes.map((t) => target(t, true, rules, mode, env)),
			...asAllow.reads.map((t) => target(t, false, rules, mode, env)),
			...asAllow.named.flatMap((f) => namedDenied(f.path, f.write, rules, env))
		];
		return { text, matched: asAllow.command, targets, critical };
	});

	// A critical-path removal waits for you in every mode; dontAsk refuses it (M#critical-paths).
	const critical = parts.find((p) => p.critical);
	if (critical)
		return mode === 'dontAsk'
			? { decision: 'deny', reason: 'criticalPathDontAsk', parts }
			: { decision: 'ask', reason: 'criticalPath', parts };
	// A target an Edit or Read deny rule covers is refused, whatever the mode.
	const denied = parts.flatMap((p) => p.targets ?? []).find((t) => t.verdict === 'deny');
	if (denied) return { decision: 'deny', reason: 'redirectDenied', rule: denied.rule, parts };

	if (mode === 'bypassPermissions') return { decision: 'allow', reason: 'bypass', parts };
	if (command.length > MAX_ANALYZED) return { ...fallback(mode), parts, unparseable: true };

	// `cd` into another directory together with `git` prompts: git could run that directory's hooks.
	const words = (p: PartOutcome) => tokenize(p.matched).map((t) => t.text);
	const movesAway = parts.some((p) => {
		const [program, dir] = words(p);
		return program === 'cd' && dir !== undefined && expandPath(env, dir) !== env.cwd;
	});

	// Allow needs every subcommand allowed on its own, nested ones too, and every target covered.
	for (const p of parts) {
		const rule = ofKind(rules, 'allow').find((r) => bashRuleMatches(r, p.text));
		const gitAfterCd = movesAway && words(p)[0] === 'git';
		p.allowedBy = rule
			? rule
			: !gitAfterCd && isReadOnly(p.matched, env)
				? 'readOnly'
				: mode === 'acceptEdits' && acceptEditsApproves(stripCommand(p.text, 'allow'), env)
					? 'acceptEdits'
					: undefined;
	}
	if (split.unparseable) return { ...fallback(mode), parts, unparseable: true };
	const targetsOk = parts.every((p) => (p.targets ?? []).every((t) => t.verdict === 'ok'));
	if (parts.length && parts.every((p) => p.allowedBy)) {
		if (!targetsOk)
			return mode === 'dontAsk'
				? { decision: 'deny', reason: 'dontAsk', parts }
				: { decision: 'ask', reason: 'redirectTarget', parts };
		const rule = parts.map((p) => p.allowedBy).find((a): a is Rule => typeof a === 'object');
		if (rule) return { decision: 'allow', reason: 'allowRule', rule, parts };
		const byEdits = parts.some((p) => p.allowedBy === 'acceptEdits');
		return { decision: 'allow', reason: byEdits ? 'acceptEdits' : 'readOnly', parts };
	}
	return { ...fallback(mode), parts };
}

/** A redirect or `tee` target, checked as an Edit (write) or a Read (input redirect). */
function target(raw: string, write: boolean, rules: Rule[], mode: Mode, env: Env): TargetOutcome {
	const text = raw.replace(/^(['"])(.*)\1$/s, '$2');
	const path = expandPath(env, text);
	const tool = write ? 'Edit' : 'Read';
	const deny = ofKind(rules, 'deny').find(
		(r) => r.tool === tool && r.specifier && pathRuleMatches(r, rules, path, env)
	);
	if (deny) return { path, write, verdict: 'deny', rule: deny };
	// A `~` or glob target needs your approval (permissions#redirections).
	if (/^~|[*?[]/.test(text)) return { path, write, verdict: 'ask' };
	const allow = ofKind(rules, 'allow').find(
		(r) => r.tool === tool && fileRuleMatches(r, rules, tool, path, env)
	);
	const inside = inWorkingDirs(env, path);
	if (!write) return { path, write, verdict: inside || allow ? 'ok' : 'ask', rule: allow };
	if (isProtected(path, env.home) || mode === 'plan') return { path, write, verdict: 'ask' };
	if (allow) return { path, write, verdict: 'ok', rule: allow };
	return { path, write, verdict: inside && mode === 'acceptEdits' ? 'ok' : 'ask' };
}

/**
 * A file that `cat`, `head`, `tail` or `sed` names, checked against deny rules only: a Read deny rule
 * (and for `sed -i` an Edit deny rule) refuses the command. Whether it runs otherwise is up to the
 * read-only set and acceptEdits, as before.
 */
function namedDenied(raw: string, write: boolean, rules: Rule[], env: Env): TargetOutcome[] {
	const path = expandPath(env, raw);
	const deny = ofKind(rules, 'deny').find(
		(r) =>
			(r.tool === 'Read' || (write && r.tool === 'Edit')) &&
			r.specifier !== undefined &&
			pathRuleMatches(r, rules, path, env)
	);
	return deny ? [{ path, write, verdict: 'deny', rule: deny }] : [];
}

// --- Read / Edit / Write / Glob / Grep ------------------------------------------------------------

/** A path rule matches, unless a later `!` rule of its file carves the path out. */
function pathRuleMatches(rule: Rule, rules: Rule[], path: string, env: Env): boolean {
	if (!pathMatches(rule.specifier!, rule.kind, rule.source, path, env)) return false;
	return rule.kind === 'allow' || !carvedOut(rule, rules, path, env);
}

function fileRuleMatches(rule: Rule, rules: Rule[], tool: FileTool, path: string, env: Env) {
	// A bare name matches every use of that tool. `Edit(*)` (and the like) as an allow rule only
	// pre-approves the tool in the working directories (#allow-a-file-tool-outside-the-working-directories).
	if (rule.specifier === undefined) {
		if (!toolMatches(rule, tool)) return false;
		return !(rule.star && rule.kind === 'allow') || inWorkingDirs(env, path);
	}
	// Path rules are written for Read or Edit; an Edit rule covers every tool that edits files, a Read
	// rule the tools that read (Grep and Glob, best effort). `Write(path)`, `Grep(path)` and
	// `Glob(path)` rules are accepted but never match (#write-path-glob-path-and-grep-path-rules-dont-match).
	const family = tool === 'Edit' || tool === 'Write' ? 'Edit' : 'Read';
	if (rule.tool !== family) return false;
	return pathRuleMatches(rule, rules, path, env);
}

function decideFile(tool: FileTool, path: string, rules: Rule[], mode: Mode, env: Env): Outcome {
	const writes = tool === 'Edit' || tool === 'Write';
	for (const rule of ofKind(rules, 'deny')) {
		if (fileRuleMatches(rule, rules, tool, path, env))
			return { decision: 'deny', reason: 'denyRule', rule };
		// A Read deny rule also blocks Edit and Write on the same path.
		if (writes && rule.tool === 'Read' && rule.specifier !== undefined)
			if (pathRuleMatches(rule, rules, path, env))
				return { decision: 'deny', reason: 'readDenyBlocksEdit', rule };
	}
	for (const rule of ofKind(rules, 'ask'))
		if (fileRuleMatches(rule, rules, tool, path, env)) return askOutcome(rule, mode);

	const inside = inWorkingDirs(env, path);
	if (!inside && (writes ? env.blockWritesOutside : env.blockReadsOutside))
		return { decision: 'deny', reason: 'outsideBlocked' };

	if (writes && isProtected(path, env.home)) {
		if (mode === 'bypassPermissions') return { decision: 'allow', reason: 'protectedPathBypass' };
		if (mode === 'dontAsk') return { decision: 'deny', reason: 'protectedPathDontAsk' };
		return { decision: 'ask', reason: 'protectedPath' };
	}
	if (mode === 'bypassPermissions') return { decision: 'allow', reason: 'bypass' };
	if (writes && mode === 'plan') return { decision: 'ask', reason: 'planEdit' };

	const rule = ofKind(rules, 'allow').find((r) => fileRuleMatches(r, rules, tool, path, env));
	if (rule) return { decision: 'allow', reason: 'allowRule', rule };
	if (!writes && inside) return { decision: 'allow', reason: 'readOnly' };
	if (writes && inside && mode === 'acceptEdits')
		return { decision: 'allow', reason: 'acceptEdits' };
	return fallback(mode);
}

// --- WebFetch and other tools ---------------------------------------------------------------------

/**
 * `domain:example.com` matches that host only; `*.example.com` any subdomain at any depth but not the
 * apex; `*` every host. Anywhere else a `*` matches the text between two dots (`example.*`).
 * Case-insensitive, a trailing dot ignored (P#webfetch).
 */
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
	let pattern = norm(m[1]);
	host = norm(host);
	if (pattern === '*') return true;
	let prefix = '';
	if (pattern.startsWith('*.')) {
		prefix = '(?:[^.]+\\.)+';
		pattern = pattern.slice(2);
	}
	const body = pattern
		.split('*')
		.map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
		.join('[^.]*');
	return new RegExp(`^${prefix}${body}$`).test(host);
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

/** Tools that run without approval: starting a subagent doesn't prompt (tools-reference#agent-tool-behavior). */
export const NO_APPROVAL = new Set(['Agent']);

function decideOther(call: ToolCall, rules: Rule[], mode: Mode): Outcome {
	const { tool } = call;
	const matches = (r: Rule) => {
		if (!toolMatches(r, tool)) return false;
		if (r.specifier === undefined) return true;
		// `Agent(Explore)` names a subagent (P#agent-subagents).
		return tool === 'Agent' && call.input?.subagent_type === r.specifier.trim();
	};
	const deny = ofKind(rules, 'deny').find(matches);
	if (deny) return { decision: 'deny', reason: 'denyRule', rule: deny };
	const ask = ofKind(rules, 'ask').find(matches);
	if (ask) return askOutcome(ask, mode);
	// AskUserQuestion needs your answer: no mode or allow rule approves it, dontAsk denies it.
	if (tool === 'AskUserQuestion')
		return mode === 'dontAsk'
			? { decision: 'deny', reason: 'userInteractionDontAsk' }
			: { decision: 'ask', reason: 'userInteraction' };
	// An MCP tool marked requiresUserInteraction prompts on every call, even in acceptEdits and
	// bypassPermissions and over allow rules; dontAsk (or -p with nobody to answer) denies it
	// (mcp#require-approval-for-a-specific-tool).
	if ('requiresUserInteraction' in call && call.requiresUserInteraction)
		return mode === 'dontAsk'
			? { decision: 'deny', reason: 'mcpInteractionDontAsk' }
			: { decision: 'ask', reason: 'mcpInteraction' };
	if (mode === 'bypassPermissions') return { decision: 'allow', reason: 'bypass' };
	const allow = ofKind(rules, 'allow').find(matches);
	if (allow) return { decision: 'allow', reason: 'allowRule', rule: allow };
	if (NO_APPROVAL.has(tool)) return { decision: 'allow', reason: 'noApproval' };
	return fallback(mode);
}
