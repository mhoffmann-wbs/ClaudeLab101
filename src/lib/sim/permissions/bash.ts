// How Bash permission rules see a command: split into subcommands, wrappers stripped, wildcard match.
// Docs: https://code.claude.com/docs/en/permissions#wildcard-patterns, #compound-commands, #wrappers,
// #read-only-commands, #redirections; acceptEdits commands and critical paths:
// …/permission-modes#auto-approve-file-edits-with-acceptedits-mode, #critical-paths

import { expandPath, isInside, workingDirs } from './paths.ts';
import { globToRegExp } from './rules.ts';
import type { Env, RuleKind } from './types.ts';

interface Token {
	text: string;
	start: number;
	/** The token had quotes in it (a quoted glob can't expand). */
	quoted: boolean;
}

export interface SplitCommand {
	/** Top-level subcommands, in order, trimmed. */
	parts: string[];
	/** Commands inside `$(…)`, backticks or `( … )`: deny and ask rules see these too. */
	nested: string[];
	/** A dangling `&&`/`||`: the command isn't split, so no allow rule approves it. */
	unparseable: boolean;
}

const SEPARATORS = ['&&', '||', '|&', ';', '|', '&', '\n'];

/** Split a command at `&&`, `||`, `;`, `|`, `|&`, `&` and newlines outside quotes. */
export function splitCommand(command: string): SplitCommand {
	const parts: string[] = [];
	const nested: string[] = [];
	let quote: string | null = null;
	let depth = 0; // inside $( … ) or ( … )
	let nestStart = -1;
	let start = 0;
	let unparseable = false;
	let lastSep = '';
	for (let i = 0; i < command.length; i++) {
		const c = command[i];
		if (quote) {
			if (c === '\\' && quote === '"') i++;
			else if (c === quote) quote = null;
			else if (quote === '"' && c === '$' && command[i + 1] === '(' && depth === 0) {
				// command substitution inside double quotes still runs
				const end = matchParen(command, i + 1);
				nested.push(...splitCommand(command.slice(i + 2, end)).parts);
				i = end;
			}
			continue;
		}
		if (c === '\\') {
			i++;
			continue;
		}
		if (c === "'" || c === '"') {
			quote = c;
			continue;
		}
		if (c === '`') {
			const end = command.indexOf('`', i + 1);
			const inner = command.slice(i + 1, end < 0 ? undefined : end);
			nested.push(...splitCommand(inner).parts);
			i = end < 0 ? command.length : end;
			continue;
		}
		if (c === '(') {
			if (depth === 0) nestStart = i + 1;
			depth++;
			continue;
		}
		if (c === ')' && depth > 0) {
			depth--;
			if (depth === 0) {
				const inner = splitCommand(command.slice(nestStart, i));
				nested.push(...inner.parts, ...inner.nested);
			}
			continue;
		}
		if (depth > 0) continue;
		const sep = SEPARATORS.find((s) => command.startsWith(s, i));
		if (sep) {
			// `2>&1`, `>&2` and `&>file` are redirections, not the `&` separator
			if (sep === '&' && (command[i - 1] === '>' || command[i + 1] === '>')) continue;
			const text = command.slice(start, i).trim();
			if (text) parts.push(text);
			else if (sep === '&&' || sep === '||') unparseable = true;
			lastSep = sep;
			start = i + sep.length;
			i += sep.length - 1;
		}
	}
	const rest = command.slice(start).trim();
	if (rest) parts.push(rest);
	else if (lastSep === '&&' || lastSep === '||') unparseable = true;
	return { parts, nested, unparseable };
}

function matchParen(s: string, open: number): number {
	let depth = 0;
	for (let i = open; i < s.length; i++) {
		if (s[i] === '(') depth++;
		else if (s[i] === ')' && --depth === 0) return i;
	}
	return s.length;
}

/** Whitespace-separated words, quote-aware, with their offsets. Quotes stay in the text. */
export function tokenize(command: string): Token[] {
	const tokens: Token[] = [];
	let i = 0;
	while (i < command.length) {
		while (i < command.length && /\s/.test(command[i])) i++;
		if (i >= command.length) break;
		const start = i;
		let quoted = false;
		let quote: string | null = null;
		while (i < command.length && (quote || !/\s/.test(command[i]))) {
			const c = command[i];
			if (quote) {
				if (c === quote) quote = null;
			} else if (c === "'" || c === '"') {
				quote = c;
				quoted = true;
			} else if (c === '\\') i++;
			i++;
		}
		tokens.push({ text: command.slice(start, i), start, quoted });
	}
	return tokens;
}

/**
 * Variables an allow rule matches past. The docs name `NODE_ENV` (permissions) and `LANG=C`,
 * `NO_COLOR=1` (acceptEdits) as known-safe examples without giving the full list; the simulator
 * knows only these, so with another variable it prompts where Claude Code might not.
 */
export const SAFE_ENV = new Set(['NODE_ENV', 'LANG', 'NO_COLOR']);

/** Redirection operators and the file they name. */
const REDIRECT = /^(?:\d*>>?|&>>?|\d*<)$/;
const REDIRECT_GLUED = /^(\d*>>?|&>>?|\d*<)(.+)$/;

export interface Stripped {
	/** The command the rules match against. */
	command: string;
	/** `> file` / `>> file` / `2> file` targets (not /dev/null, not `&1`), and the files `tee` writes. */
	writes: string[];
	/** `< file` targets. */
	reads: string[];
	/**
	 * The files `cat`, `head`, `tail` and `sed` name: deny rules reach them (P#read-and-edit, the
	 * warning). `write` for `sed -i`.
	 */
	named: { path: string; write: boolean }[];
	/** Something was stripped in front of the command (a wrapper or a variable). */
	prefixed: boolean;
}

/**
 * Strip what Claude Code strips before matching: leading variable assignments (all of them for deny
 * and ask rules, only known-safe ones for allow rules), the wrappers `timeout`, `time`, `nice`,
 * `nohup`, `stdbuf`, `command`, `builtin`, `noglob`, and `xargs` without flags. Redirections are
 * taken out of the text and reported, because they're checked as file writes and reads.
 */
export function stripCommand(part: string, kind: RuleKind): Stripped {
	const tokens = tokenize(part);
	const writes: string[] = [];
	const reads: string[] = [];
	const kept: Token[] = [];
	for (let i = 0; i < tokens.length; i++) {
		const t = tokens[i].text;
		let op: string | undefined;
		let target: string | undefined;
		if (REDIRECT.test(t)) {
			op = t;
			target = tokens[++i]?.text;
		} else {
			const glued = REDIRECT_GLUED.exec(t);
			if (glued && !tokens[i].quoted) [, op, target] = glued;
		}
		if (op !== undefined) {
			if (target && !target.startsWith('&') && target !== '/dev/null')
				(op.includes('<') ? reads : writes).push(target);
			continue;
		}
		kept.push(tokens[i]);
	}

	let i = 0;
	const words = kept.map((t) => t.text);
	const isOption = (w: string | undefined) => w !== undefined && w.startsWith('-');
	for (;;) {
		const w = words[i];
		const assign = w && /^([A-Za-z_][A-Za-z0-9_]*)=/.exec(w);
		if (assign) {
			if (kind === 'allow' && !SAFE_ENV.has(assign[1])) break;
			i++;
		} else if (w === 'time' || w === 'nohup' || w === 'builtin' || w === 'noglob') i++;
		else if (w === 'command') {
			if (words[i + 1] === '-v' || words[i + 1] === '-V') break;
			i++;
			if (words[i] === '-p') i++;
		} else if (w === 'timeout') {
			i++;
			while (isOption(words[i])) i += words[i] === '-s' || words[i] === '-k' ? 2 : 1;
			i++; // the duration
		} else if (w === 'nice') {
			i++;
			if (words[i] === '-n') i += 2;
			else if (/^-\d+$/.test(words[i] ?? '')) i++;
		} else if (w === 'stdbuf') {
			i++;
			while (isOption(words[i])) i += /^-[ioe]$/.test(words[i]) ? 2 : 1;
		} else if (w === 'xargs' && words[i + 1] !== undefined && !isOption(words[i + 1])) i++;
		else break;
	}
	// `tee` writes the files it names (P#redirections, v2.1.269+).
	if (words[i] === 'tee') writes.push(...words.slice(i + 1).filter((w) => !w.startsWith('-')));
	const named = namedFiles(words.slice(i));
	// Words joined by single spaces: the redirections are gone, and runs of spaces don't matter.
	return { command: words.slice(i).join(' '), writes, reads, named, prefixed: i > 0 };
}

/**
 * The file operands of the file commands the docs name (P#read-and-edit: "file commands it
 * recognizes, such as `cat`, `head`, `tail`, `sed`, and `tee`"; `tee` is a write target above).
 * Assumed: options are skipped, `-n`/`-c` (head, tail) and `-e`/`-f` (sed) take a value, and sed's
 * first operand is its script unless `-e` or `-f` gave one.
 */
function namedFiles(words: string[]): { path: string; write: boolean }[] {
	const [program, ...args] = words;
	if (!['cat', 'head', 'tail', 'sed'].includes(program)) return [];
	const valued = program === 'sed' ? ['-e', '-f'] : ['-n', '-c'];
	const operands: string[] = [];
	let script = program !== 'sed';
	let inPlace = false;
	for (let j = 0; j < args.length; j++) {
		const a = args[j];
		if (valued.includes(a)) {
			j++;
			script = true;
		} else if (a.startsWith('-') && a !== '-') {
			if (program === 'sed' && /^-[a-zA-Z]*i/.test(a)) inPlace = true;
			if (program === 'sed' && a === '--in-place') inPlace = true;
		} else operands.push(a);
	}
	const files = script ? operands : operands.slice(1);
	return files
		.filter((f) => f !== '-')
		.map((f) => ({ path: f.replace(/^(['"])(.*)\1$/s, '$2'), write: inPlace }));
}

/**
 * Exec wrappers and `find` actions (P#exec-wrappers-and-find-actions): a prefix rule such as
 * `Bash(watch *)` or `Bash(find *)` can't approve them; only an exact-match rule for a command with no
 * `*` in it can. The docs list the wrappers `watch`, `setsid`, `ionice`, `flock` and the find actions
 * `-exec`, `-delete`, `-rm`, `-fprint`, `-files0-from` ("such as"); `-execdir`, `-ok`, `-okdir`,
 * `-fprint0`, `-fprintf` and `-fls` are assumed to count too (they run commands or write files).
 */
export const EXEC_WRAPPERS = new Set(['watch', 'setsid', 'ionice', 'flock']);

/** Is this (stripped) command an exec wrapper or a `find` with an action? */
export function execOrFindAction(command: string): boolean {
	const words = tokenize(command).map((t) => t.text);
	if (EXEC_WRAPPERS.has(words[0])) return true;
	return words[0] === 'find' && words.some((w) => FIND_ACTIONS.test(w));
}

/**
 * Does a Bash rule's specifier match a command? Without `*` the whole command must match. A `*`
 * stands in for any text, spaces included. A trailing ` *` that is the only wildcard also matches the
 * bare command (`ls *` matches `ls`), and `:*` at the end means the same as ` *`.
 */
export function bashPatternMatches(specifier: string, command: string): boolean {
	let p = specifier.trim();
	if (p.endsWith(':*')) p = p.slice(0, -2) + ' *';
	const stars = p.split('*').length - 1;
	if (stars === 0) return command === p;
	if (stars === 1 && p.endsWith(' *')) {
		const prefix = p.slice(0, -2);
		return command === prefix || command.startsWith(prefix + ' ');
	}
	return globToRegExp(p).test(command);
}

/** Commands that run without a prompt on paths in the working directory (docs: #read-only-commands). */
export const READ_ONLY = new Set([
	'ls',
	'cat',
	'echo',
	'pwd',
	'head',
	'tail',
	'grep',
	'find',
	'wc',
	'which',
	'diff',
	'stat',
	'du',
	'cd'
]);
/** The read-only forms of git the simulator knows. */
export const READ_ONLY_GIT = new Set(['status', 'log', 'diff', 'show']);
/** `find` actions that run, delete or write: these make `find` prompt. */
const FIND_ACTIONS = /^-(exec|execdir|ok|okdir|delete|rm|fprint|fprint0|fprintf|fls|files0-from)$/;
/** Commands with write- or exec-capable flags: an unquoted glob makes them prompt. */
const GLOB_SENSITIVE = new Set(['find', 'sort', 'sed', 'git']);

const unquote = (w: string) => w.replace(/^(['"])(.*)\1$/s, '$2');

/** Does a word name a path outside the working directories (`/…`, `~…`, `..`)? */
function outside(word: string, env: Env): boolean {
	const w = unquote(word);
	if (!/^(\/|~|\.\.(\/|$))/.test(w)) return false;
	const path = expandPath(env, w);
	return !workingDirs(env).some((d) => isInside(d, path));
}

/** Read-only commands whose arguments aren't paths. */
const NO_PATH_ARGS = new Set(['echo', 'pwd', 'which']);

/**
 * Is this (stripped) command in the built-in read-only set? With `env`, a path argument outside the
 * working directories makes it prompt ("most of these commands prompt"; `echo`, `pwd` and `which`
 * are taken as the ones that don't). Left out: `docker`, `file`, `ps` and `which` flag checks,
 * special shell variables, Windows network paths.
 */
export function isReadOnly(command: string, env?: Env): boolean {
	const tokens = tokenize(command);
	const [first, second] = tokens.map((t) => t.text);
	if (!first) return false;
	const program = first;
	if (program === 'git') {
		if (!second || !READ_ONLY_GIT.has(second)) return false;
	} else if (!READ_ONLY.has(program)) return false;
	if (program === 'find' && tokens.some((t) => FIND_ACTIONS.test(t.text))) return false;
	if (GLOB_SENSITIVE.has(program) && tokens.some((t) => !t.quoted && /[*?[]/.test(t.text)))
		return false;
	if (env && !NO_PATH_ARGS.has(program) && tokens.slice(1).some((t) => outside(t.text, env)))
		return false;
	return true;
}

/** Filesystem commands acceptEdits mode approves for paths in the working directory. */
export const ACCEPT_EDITS_COMMANDS = new Set(['mkdir', 'touch', 'rm', 'rmdir', 'mv', 'cp', 'sed']);

/**
 * Would acceptEdits approve this command? Every path must stay inside the working directories.
 * `touch` only with plain file paths and nothing in front of it. Critical-path removals are caught
 * before this (`criticalRemoval`).
 */
export function acceptEditsApproves(stripped: Stripped, env: Env): boolean {
	const words = tokenize(stripped.command).map((t) => t.text);
	const [program, ...args] = words;
	if (!program || !ACCEPT_EDITS_COMMANDS.has(program)) return false;
	if (
		program === 'touch' &&
		(stripped.prefixed || args.some((a) => a.startsWith('-') || /[*?[]/.test(a)))
	)
		return false;
	const paths =
		program === 'sed'
			? args.filter((a) => !a.startsWith('-')).slice(1)
			: args.filter((a) => !a.startsWith('-'));
	return !paths.some((p) => outside(p, env));
}

/** Common top-level directory names: `$VAR/<name>` removes `/<name>` when the variable is empty. */
const TOP_LEVEL_NAMES = new Set([
	'bin',
	'boot',
	'dev',
	'etc',
	'home',
	'lib',
	'mnt',
	'opt',
	'private',
	'root',
	'sbin',
	'srv',
	'sys',
	'tmp',
	'usr',
	'var',
	'Applications',
	'Library',
	'System',
	'Users',
	'Volumes'
]);
const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh']);

/**
 * The target that makes this (stripped) command a critical-path removal, if any (M#critical-paths):
 * `rm`/`rmdir` on the root, a top-level directory, your home directory, the working directory or one
 * of its parents; a glob directly under an additional directory or one of its parents; a glob or
 * trailing slash right under an unguarded variable or positional parameter (`"$DIR"/*`); a variable
 * followed by a common top-level name (`"$TMPDIR/mnt"`); a recursive removal of a bare command
 * substitution; a target with a glob before its last segment (`logs/*\/*`). Inline `sh -c` scripts
 * are checked too. Left out: variables assigned from `$(pwd)`, trailing substitutions, Windows
 * paths, mounted drives, untraceable `cd` sequences.
 */
export function criticalRemoval(command: string, env: Env): string | undefined {
	const words = tokenize(command).map((t) => t.text);
	const [program, ...args] = words;
	if (program && SHELLS.has(program)) {
		const c = args.indexOf('-c');
		if (c < 0 || args[c + 1] === undefined) return undefined;
		const script = splitCommand(unquote(args[c + 1]));
		for (const part of [...script.parts, ...script.nested]) {
			const hit = criticalRemoval(stripCommand(part, 'deny').command, env);
			if (hit) return hit;
		}
		return undefined;
	}
	if (program !== 'rm' && program !== 'rmdir') return undefined;
	const recursive = args.some((a) => /^-[a-zA-Z]*[rR]/.test(a) || a === '--recursive');
	const targets = args.filter((a) => !a.startsWith('-'));
	const additional = env.additionalDirectories ?? [];
	const parents = (dir: string) => {
		const out = [dir];
		while (dir !== '/') out.push((dir = dir.slice(0, dir.lastIndexOf('/')) || '/'));
		return out;
	};
	const critical = new Set(['/', env.home, ...parents(env.cwd)]);
	for (const raw of targets) {
		const t = raw.replace(/["']/g, '');
		if (/^\$\{?[A-Za-z_@*0-9][A-Za-z0-9_]*\}?\/\*?\/?$/.test(t)) return raw;
		if (
			/^\$\{?[A-Za-z_][A-Za-z0-9_]*\}?\/([^/]+)\/?$/.test(t) &&
			TOP_LEVEL_NAMES.has(t.split('/')[1])
		)
			return raw;
		if (/^\$\(.*\)$|^`.*`$/s.test(t)) {
			if (recursive) return raw;
			continue;
		}
		if (t.includes('$')) continue;
		const glob = /\/?\*\/?$/.test(t) || t === '*';
		const base = t === '*' ? '.' : t.replace(/\/?\*\/?$/, '') || '/';
		if (base.includes('*')) return raw;
		const path = expandPath(env, base);
		if (critical.has(path) || path.lastIndexOf('/') === 0) return raw;
		if (glob && additional.some((d) => parents(d).includes(path))) return raw;
	}
	return undefined;
}
