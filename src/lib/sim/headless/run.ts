// A non-interactive run: `claude -p "…"` with its flags, the tool calls Claude makes, and what comes
// out on stdout.
//
// Docs (Claude Code, see CC_VERSION in sim/version.ts):
// - headless#basic-usage: `-p` / `--print` runs non-interactively; an invalid flag is reported on
//   stderr before the run starts; exit code 0 on success.
// - cli-reference#cli-flags: `--allowedTools` / `--allowed-tools` are allow rules in permission rule
//   syntax, given as several arguments (`"Bash(npm test)" "Read"`) or comma-separated
//   (headless: `"Read,Edit,Bash"`); `--disallowedTools` are deny rules, and a bare tool name removes
//   the tool from Claude's context; `--permission-mode` takes `default`, `acceptEdits`, `plan`,
//   `auto`, `dontAsk`, `bypassPermissions`, or `manual` for `default`;
//   `--dangerously-skip-permissions` is `bypassPermissions`; `--output-format` is `text`, `json` or
//   `stream-json`.
// - permission-modes#which-mode-a-session-starts-in: the flag, else `permissions.defaultMode`, else
//   the built-in default: `default` (Manual) for `claude -p`, `auto` in a terminal.
// - permission-modes#which-mode-a-non-interactive-run-starts-in, headless#auto-approve-tools:
//   in a Manual `-p` run a call that needs approval is denied unless something approves it (an allow
//   rule, a hook, `--permission-prompt-tool`). Calls that need no approval still run.
//   permission-modes#allow-only-pre-approved-tools-with-dontask-mode: dontAsk denies what would
//   prompt (decide.ts).
// - headless#get-structured-output: `json` gives `result`, `session_id` and metadata; check
//   `is_error`. agent-sdk/typescript#sdkresultmessage: the result message carries `type: "result"`,
//   `subtype`, `is_error`, `result`, `session_id`, `total_cost_usd` and `permission_denials`
//   (`tool_name`, `tool_use_id`, `tool_input`). headless#stream-responses: `stream-json` writes one
//   JSON object per line, ending in a `result` message.
// - headless#start-faster-with-bare-mode: without `--bare`, `-p` loads CLAUDE.md, hooks and the
//   project's `.mcp.json` servers as an interactive session would, and runs the hooks and connects
//   the servers even in a folder you never trusted, without a trust dialog or a server approval.
//   `--bare` skips CLAUDE.md, auto memory, hooks, skills, subagents and MCP servers, still applies
//   the settings files' permission rules, and doesn't use your subscription login
//   (`ANTHROPIC_API_KEY`).
//
// Left out: auto mode (a classifier decides; the result says so), `--permission-prompts`,
// `--permission-prompt-tool` and hooks that approve, `--tools`, `--json-schema`, stdin, `--continue`
// and `--resume`, the variadic flags swallowing a prompt written after them (the prompt is the
// first word that isn't a flag or a flag's value), the cost and usage figures (placeholders), and
// the messages inside `stream-json` beyond their types.

import { tokenize } from '../permissions/bash.ts';
import { decide } from '../permissions/decide.ts';
import { parseRule } from '../permissions/rules.ts';
import type { Env, Mode, Outcome, Rule, Source, ToolCall } from '../permissions/types.ts';
import { modes } from '../permissions/types.ts';
import { permissionRules, resolveSettings } from '../settings/resolve.ts';
import { startingMode } from '../settings/mode.ts';

export type OutputFormat = 'text' | 'json' | 'stream-json';
const FORMATS: OutputFormat[] = ['text', 'json', 'stream-json'];

export interface Flags {
	print: boolean;
	prompt?: string;
	/** As written after `--permission-mode` (`manual` already read as `default`). */
	permissionMode?: string;
	skipPermissions: boolean;
	allowedTools: string[];
	disallowedTools: string[];
	outputFormat: OutputFormat;
	bare: boolean;
}

export type FlagError =
	| { code: 'notClaude'; arg: string }
	| { code: 'unknownOption'; arg: string }
	| { code: 'missingValue'; arg: string }
	| { code: 'badValue'; arg: string; value: string }
	| { code: 'noPrompt' };

const unquote = (s: string) => s.replace(/^(['"])(.*)\1$/s, '$2');

/** Split `Read,Edit,Bash(git commit *)` at commas outside parentheses. */
export function splitTools(value: string): string[] {
	const out: string[] = [];
	let depth = 0;
	let cur = '';
	for (const c of value) {
		if (c === '(') depth++;
		if (c === ')') depth = Math.max(0, depth - 1);
		if (c === ',' && depth === 0) {
			out.push(cur);
			cur = '';
		} else cur += c;
	}
	out.push(cur);
	return out.map((s) => s.trim()).filter(Boolean);
}

const VARIADIC: Record<string, 'allowedTools' | 'disallowedTools'> = {
	'--allowedTools': 'allowedTools',
	'--allowed-tools': 'allowedTools',
	'--disallowedTools': 'disallowedTools',
	'--disallowed-tools': 'disallowedTools'
};

/** Read a `claude …` command line. */
export function parseCommand(line: string): { flags: Flags; errors: FlagError[] } {
	const words = tokenize(line.trim()).map((t) => t.text);
	const flags: Flags = {
		print: false,
		skipPermissions: false,
		allowedTools: [],
		disallowedTools: [],
		outputFormat: 'text',
		bare: false
	};
	const errors: FlagError[] = [];
	if (words[0] !== 'claude') return { flags, errors: [{ code: 'notClaude', arg: words[0] ?? '' }] };
	for (let i = 1; i < words.length; i++) {
		const w = words[i];
		const value = () => {
			const v = words[i + 1];
			if (v === undefined || v.startsWith('-')) {
				errors.push({ code: 'missingValue', arg: w });
				return undefined;
			}
			i++;
			return unquote(v);
		};
		if (w === '-p' || w === '--print') flags.print = true;
		else if (w === '--bare') flags.bare = true;
		else if (w === '--verbose') continue;
		else if (w === '--dangerously-skip-permissions') flags.skipPermissions = true;
		else if (w === '--permission-mode') {
			const v = value();
			if (v === undefined) continue;
			const mode = v === 'manual' ? 'default' : v;
			if (![...modes, 'auto'].includes(mode)) errors.push({ code: 'badValue', arg: w, value: v });
			else flags.permissionMode = mode;
		} else if (w === '--output-format') {
			const v = value();
			if (v === undefined) continue;
			if (!(FORMATS as string[]).includes(v)) errors.push({ code: 'badValue', arg: w, value: v });
			else flags.outputFormat = v as OutputFormat;
		} else if (VARIADIC[w]) {
			let n = 0;
			while (words[i + 1] !== undefined && !words[i + 1].startsWith('-')) {
				flags[VARIADIC[w]].push(...splitTools(unquote(words[++i])));
				n++;
			}
			if (!n) errors.push({ code: 'missingValue', arg: w });
		} else if (w.startsWith('-')) errors.push({ code: 'unknownOption', arg: w });
		else if (flags.prompt === undefined) flags.prompt = unquote(w);
	}
	if (flags.print && !flags.prompt) errors.push({ code: 'noPrompt' });
	return { flags, errors };
}

/** What happens to one call in this run. */
export type RunStatus =
	| 'runs'
	| 'denied' // a rule or dontAsk refused it
	| 'noPrompt' // it would ask, but nobody can answer in a -p run: denied
	| 'asks' // an interactive session: you answer the prompt
	| 'removed'; // --disallowedTools named the bare tool: Claude doesn't have it

export interface CallResult {
	call: ToolCall;
	status: RunStatus;
	/** The permission decision, as an interactive session in this mode would make it. */
	outcome?: Outcome;
}

export interface Startup {
	/** CLAUDE.md and the rules: loaded, or skipped by --bare. */
	claudeMd: 'loads' | 'skipped';
	/** Hooks from settings files: run (even untrusted under -p) or skipped. */
	hooks: 'run' | 'skipped';
	/** The project's `.mcp.json` servers. */
	mcpJson: 'connectsWithoutAsking' | 'asksFirst' | 'skipped';
	/** --bare doesn't use your subscription login. */
	needsApiKey: boolean;
}

export interface Denial {
	tool_name: string;
	tool_use_id: string;
	tool_input: Record<string, unknown>;
}

export interface RunInput {
	command: string;
	/** Settings files by level. */
	settings?: Partial<Record<Source, string>>;
	/** The calls Claude makes, in order. */
	calls: ToolCall[];
	env: Env;
	/** Claude's final answer for these results (the scenario words it). */
	answer: (results: CallResult[]) => string;
}

export interface RunResult {
	flags: Flags;
	errors: FlagError[];
	mode?: Mode | 'auto';
	modeFrom?: 'flag' | Source | 'builtIn';
	startup?: Startup;
	results: CallResult[];
	/** What the run prints: a string for text, an object for json, objects per line for stream-json. */
	stdout?: string | Record<string, unknown> | Record<string, unknown>[];
	exitCode?: number;
}

export function toolInput(call: ToolCall): Record<string, unknown> {
	if ('command' in call) return { command: call.command };
	if ('path' in call) return { file_path: call.path };
	if ('url' in call) return { url: call.url };
	return call.input ?? {};
}

const SESSION_ID = '00000000-0000-4000-8000-000000000000';

export function runHeadless(input: RunInput): RunResult {
	const { flags, errors } = parseCommand(input.command);
	if (errors.length) return { flags, errors, results: [] };

	const resolved = resolveSettings(input.settings ?? {});
	let mode: Mode | 'auto';
	let modeFrom: RunResult['modeFrom'];
	if (flags.permissionMode) [mode, modeFrom] = [flags.permissionMode as Mode | 'auto', 'flag'];
	else if (flags.skipPermissions) [mode, modeFrom] = ['bypassPermissions', 'flag'];
	else {
		const start = startingMode(resolved);
		if (start.modeFrom !== 'default')
			[mode, modeFrom] = [(start.modeUnmodelled ?? start.mode) as Mode | 'auto', start.modeFrom];
		else [mode, modeFrom] = [flags.print ? 'default' : 'auto', 'builtIn'];
	}

	const startup: Startup = {
		claudeMd: flags.bare ? 'skipped' : 'loads',
		hooks: flags.bare ? 'skipped' : 'run',
		mcpJson: flags.bare ? 'skipped' : flags.print ? 'connectsWithoutAsking' : 'asksFirst',
		needsApiKey: flags.bare
	};
	if (mode === 'auto') return { flags, errors, mode, modeFrom, startup, results: [] };

	const cli = (texts: string[], kind: 'allow' | 'deny') =>
		texts.map((t) => parseRule(t, kind, 'cli')).filter((r): r is Rule => !!r);
	const removed = new Set(flags.disallowedTools.filter((t) => /^[^()]+$/.test(t)));
	const rules = [
		...permissionRules(resolved),
		...cli(flags.allowedTools, 'allow'),
		...cli(
			flags.disallowedTools.filter((t) => !removed.has(t)),
			'deny'
		)
	];

	const results: CallResult[] = input.calls.map((call) => {
		if (removed.has(call.tool) || removed.has('*')) return { call, status: 'removed' };
		const outcome = decide(call, rules, mode as Mode, input.env);
		const status: RunStatus =
			outcome.decision === 'allow'
				? 'runs'
				: outcome.decision === 'deny'
					? 'denied'
					: flags.print
						? 'noPrompt'
						: 'asks';
		return { call, status, outcome };
	});

	if (!flags.print) return { flags, errors, mode, modeFrom, startup, results };

	const answer = input.answer(results);
	const denials: Denial[] = results
		.filter((r) => r.status === 'denied' || r.status === 'noPrompt')
		.map((r) => ({
			tool_name: r.call.tool,
			tool_use_id: `toolu_0${input.calls.indexOf(r.call) + 1}`,
			tool_input: toolInput(r.call)
		}));
	const result = {
		type: 'result',
		subtype: 'success',
		is_error: false,
		result: answer,
		session_id: SESSION_ID,
		total_cost_usd: 0,
		permission_denials: denials
	};
	let stdout: RunResult['stdout'];
	if (flags.outputFormat === 'text') stdout = answer;
	else if (flags.outputFormat === 'json') stdout = result;
	else
		stdout = [
			{ type: 'system', subtype: 'init', session_id: SESSION_ID, permissionMode: mode },
			...results
				.filter((r) => r.status !== 'removed')
				.flatMap(() => [{ type: 'assistant' }, { type: 'user' }]),
			{ type: 'assistant' },
			result
		];
	return { flags, errors, mode, modeFrom, startup, results, stdout, exitCode: 0 };
}
