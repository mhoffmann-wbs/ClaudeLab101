// Invoking a skill: who can, from your message, and the text Claude receives (arguments substituted,
// `!` commands run and their output inlined), or why the invocation aborts.
//
// Docs (skills, see CC_VERSION in sim/version.ts):
// - #where-you-write-the-skills-name: `/name` at the start of the message runs the skill; after plain
//   text, as a separate word with no punctuation attached, it only gives Claude permission for that
//   message (also for a skill with `disable-model-invocation`, #control-who-invokes-a-skill).
// - #control-who-invokes-a-skill, #override-skill-visibility-from-settings: who may invoke.
// - #available-string-substitutions, #pass-arguments-to-skills: `$ARGUMENTS` (as typed), `$ARGUMENTS[N]`
//   and `$N` (shell-style quoting; no argument there → stays literal), `$name` from `arguments` (no
//   argument → empty); with arguments and no placeholder receiving one, `ARGUMENTS: <value>` is
//   appended; argument values are inserted literally; `\$1` escapes, `\\$1` doesn't; `${CLAUDE_*}`
//   is replaced after the arguments, also inside `!` commands.
// - #inject-dynamic-context: `` !`cmd` `` at a line start or after whitespace, and ```! blocks; the
//   output is inserted as plain text and not re-scanned.
// - #when-an-injected-command-fails: any non-zero exit aborts the whole invocation (`Shell command
//   failed for pattern "…"`), except exit 1 from the search and comparison commands
//   (tools-reference: grep, rg, egrep, fgrep, find, diff, test, [, git diff, git grep).
// - #permission-checks-on-injected-commands: never prompts; deny → `Shell command permission check
//   failed for pattern "…"`; anything but allow aborts (outside auto mode). `allowed-tools`
//   pre-approves; deny and ask rules still win. The caller's `check` gives the decision (sim/permissions
//   with the skill's `allowed-tools` added as allow rules does exactly that).
//
// Left out: auto mode, `shell: powershell`, `disableSkillShellExecution`, timeouts and output limits,
// stacking several skills, `context: fork` (the subagent run), which arguments Claude passes when it
// invokes a skill itself (the caller gives them), whether Claude decides to invoke it at all.

import type { Override, SkillDef } from './define.ts';

export type Invoker =
	| 'you' // `/name …` at the start: Claude Code runs it
	| 'claude' // Claude may load it when your message matches the description
	| 'claudeWithPermission'; // `/name` later in the message: Claude may run it for this message

export type Refusal =
	| 'notUserInvocable' // `user-invocable: false`: `/name` doesn't run it
	| 'overrideOff' // skillOverrides "off"
	| 'notForClaude'; // `disable-model-invocation` or a hiding override: Claude can't invoke it

export interface Who {
	invoker: Invoker;
	/** Undefined when the invocation can go ahead. */
	refused?: Refusal;
	/** What you typed after `/name` (only for `you`). */
	args?: string;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** Who would invoke the skill for this message, and whether they may. */
export function whoInvokes(def: SkillDef, message: string, override: Override = 'on'): Who {
	const msg = message.trim();
	for (const n of def.names) {
		const lead = new RegExp(`^/${esc(n)}(?:\\s+([\\s\\S]*))?$`).exec(msg);
		if (lead) {
			const args = (lead[1] ?? '').trim();
			if (override === 'off') return { invoker: 'you', refused: 'overrideOff', args };
			if (!def.userInvocable) return { invoker: 'you', refused: 'notUserInvocable', args };
			return { invoker: 'you', args };
		}
	}
	const later = def.names.some((n) => new RegExp(`(^|\\s)/${esc(n)}(\\s|$)`).test(msg));
	if (later) {
		if (override === 'off') return { invoker: 'claudeWithPermission', refused: 'overrideOff' };
		return { invoker: 'claudeWithPermission' };
	}
	const hidden =
		def.disableModelInvocation || override === 'off' || override === 'user-invocable-only';
	return hidden ? { invoker: 'claude', refused: 'notForClaude' } : { invoker: 'claude' };
}

/** Shell-style split: quotes group words, the quotes themselves go. */
export function splitArgs(args: string): string[] {
	const out: string[] = [];
	const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
	for (let m = re.exec(args); m; m = re.exec(args)) out.push(m[1] ?? m[2] ?? m[3]);
	return out;
}

export interface ShellResult {
	exitCode: number;
	output: string;
}

export interface RenderInput {
	/** The argument string, as typed after `/name` or as Claude passes it. */
	args?: string;
	/** Values for `${CLAUDE_SKILL_DIR}`, `${CLAUDE_PROJECT_DIR}`, `${CLAUDE_SESSION_ID}`, `${CLAUDE_EFFORT}`. */
	vars?: Record<string, string>;
	/** The permission decision for an injected command (with `allowed-tools` as allow rules). */
	check?: (command: string) => 'allow' | 'ask' | 'deny';
	/** Runs an injected command. */
	run?: (command: string) => ShellResult;
}

export interface Injection {
	/** The placeholder as written, the `pattern` of the error messages. */
	pattern: string;
	command: string;
	decision: 'allow' | 'ask' | 'deny';
	result?: ShellResult;
}

export type Rendered =
	| { ok: true; text: string; injections: Injection[]; appendedArguments: boolean }
	| {
			ok: false;
			reason: 'permissionDenied' | 'notAllowed' | 'commandFailed';
			/** As Claude Code shows it (the docs give no text for `notAllowed`). */
			message?: string;
			injection: Injection;
	  };

/** Exit 1 isn't a failure for these (tools-reference#output-limits). */
const EXIT_1_OK = /^(grep|rg|egrep|fgrep|find|diff|test|\[|git diff|git grep)(\s|$)/;

const INLINE = /(^|(?<=\s))!`([^`\n]+)`/g;
const BLOCK = /^```!\n([\s\S]*?)\n```$/gm;

/** The text Claude receives when the skill is invoked, or why it never does. */
export function render(def: SkillDef, input: RenderInput = {}): Rendered {
	const vars = input.vars ?? {};
	const claudeVars = (s: string) =>
		s.replace(/\$\{(CLAUDE_[A-Z_]+)\}/g, (all, v: string) => vars[v] ?? all);

	// Split the original content into text and `!` placeholders (one pass, #inject-dynamic-context).
	type Seg = { text: string } | { pattern: string; command: string };
	const segs: Seg[] = [];
	const found: { index: number; pattern: string; command: string }[] = [];
	for (const m of def.body.matchAll(BLOCK))
		found.push({ index: m.index!, pattern: m[0], command: m[1] });
	for (const m of def.body.matchAll(INLINE)) {
		const index = m.index! + m[1].length;
		if (!found.some((f) => index >= f.index && index < f.index + f.pattern.length))
			found.push({ index, pattern: m[0].slice(m[1].length), command: m[2] });
	}
	found.sort((a, b) => a.index - b.index);
	let at = 0;
	for (const f of found) {
		segs.push({ text: def.body.slice(at, f.index) });
		segs.push({ pattern: f.pattern, command: f.command });
		at = f.index + f.pattern.length;
	}
	segs.push({ text: def.body.slice(at) });

	// Run the commands first: one that fails or isn't allowed aborts everything.
	const injections: Injection[] = [];
	for (const seg of segs) {
		if (!('command' in seg)) continue;
		const command = claudeVars(seg.command);
		const decision = input.check?.(command) ?? 'allow';
		const inj: Injection = { pattern: seg.pattern, command, decision };
		if (decision === 'deny')
			return {
				ok: false,
				reason: 'permissionDenied',
				message: `Shell command permission check failed for pattern "${seg.pattern}"`,
				injection: inj
			};
		if (decision !== 'allow') return { ok: false, reason: 'notAllowed', injection: inj };
		inj.result = input.run?.(command) ?? { exitCode: 0, output: '' };
		const { exitCode } = inj.result;
		if (exitCode !== 0 && !(exitCode === 1 && EXIT_1_OK.test(command)))
			return {
				ok: false,
				reason: 'commandFailed',
				message: `Shell command failed for pattern "${seg.pattern}"`,
				injection: inj
			};
		injections.push(inj);
	}

	// Arguments in the text segments only, so command output stays literal.
	const typed = (input.args ?? '').trim();
	const argv = splitArgs(typed);
	const named = new Map(def.arguments.map((n, i) => [n, i]));
	let received = false;
	const token = /(\\*)\$(ARGUMENTS\[(\d+)\]|ARGUMENTS|(\d+)|([A-Za-z_]\w*))/g;
	const substitute = (text: string) =>
		text.replace(token, (all, slashes: string, _t, idxA?: string, idxN?: string, word?: string) => {
			const isName = word !== undefined && named.has(word);
			if (word !== undefined && !isName && word !== 'ARGUMENTS') return all;
			// A single backslash escapes; a doubled one doesn't (#available-string-substitutions).
			if (slashes.length === 1) return all.slice(1);
			let value: string | undefined;
			if (idxA !== undefined || idxN !== undefined) {
				value = argv[Number(idxA ?? idxN)];
				if (value === undefined) return all;
			} else if (isName) value = argv[named.get(word!)!] ?? '';
			else value = typed;
			received = true;
			return slashes + value;
		});
	let next = 0;
	let text = segs
		.map((seg) =>
			'text' in seg ? claudeVars(substitute(seg.text)) : injections[next++].result!.output.trimEnd()
		)
		.join('');
	const appendedArguments = typed !== '' && !received;
	if (appendedArguments) text += `\n\nARGUMENTS: ${typed}`;
	return { ok: true, text, injections, appendedArguments };
}
