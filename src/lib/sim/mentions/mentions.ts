// What an `@` in your prompt brings into the conversation: a file's contents, a directory's listing,
// or only the path. Claude Code does this itself, before Claude sees the message, without a tool
// call. Pure.
//
// Docs (Claude Code, see CC_VERSION in sim/version.ts):
// - common-workflows#reference-files-and-directories: `@path` (relative or absolute) includes the
//   file's contents when it fits the Read tool's token limit (25,000 tokens by default); a text file
//   over 256 KB isn't included. A directory gives a file listing, not contents. A file reference adds
//   the CLAUDE.md files of the file's directory and the directories above it (sim/memory, `Mention`
//   touch). Several references in one message work. PreToolUse hooks don't run (no tool call). A file
//   a Read deny rule matches isn't included. `CLAUDE_CODE_DISABLE_FILE_MENTIONS=1` leaves only the
//   paths, with a note to read them with the file tools.
// - env-vars (CLAUDE_CODE_DISABLE_FILE_MENTIONS) and settings-reference#variables-claude-code-ignores-in-env:
//   the variable counts from your shell, user settings, `--settings` and managed settings; project and
//   local settings can't set it. A settings file's value beats the shell's; the highest file wins
//   (settings-reference#env).
// - tools-reference#read-tool-behavior: Read refuses binary extensions (`.xlsx`, `.parquet`, `.heic`,
//   `.zip`); an `@` on such a file gives Claude the path but not the contents.
//   tools-reference#large-files: CLAUDE_CODE_FILE_READ_MAX_OUTPUT_TOKENS changes the token limit.
//
// Assumed or left out:
// - A mention is `@` at the start of the prompt or after whitespace, up to the next whitespace;
//   trailing `.,;:!?)` is punctuation, not path. `\ ` for spaces, `~/`, quotes and line ranges aren't
//   modelled. A path that doesn't exist stays plain text.
// - A file over the token limit, one over 256 KB and one a deny rule matches reach Claude as the path
//   only (the docs only say the contents aren't included).
// - A directory listing holds the entries directly inside it (files and folders, one level).
// - MCP resources (`@server:resource`), images, PDFs, notebooks, `allow_large`.

import { estimateTokens } from '../context/budget.ts';
import { decide } from '../permissions/decide.ts';
import { resolvePath } from '../permissions/paths.ts';
import type { Env, Mode, Rule, Source } from '../permissions/types.ts';
import { filesUnder } from '../vfs.ts';
import type { Vfs } from '../vfs.ts';

/** The Read tool's default token limit (common-workflows#reference-files-and-directories). */
export const READ_TOKEN_LIMIT = 25_000;
/** A text file larger than this isn't included. */
export const MAX_BYTES = 256 * 1024;
/** The binary extensions the docs name (tools-reference#read-tool-behavior). */
export const BINARY_EXTENSIONS = ['.xlsx', '.parquet', '.heic', '.zip'];
export const DISABLE_VAR = 'CLAUDE_CODE_DISABLE_FILE_MENTIONS';

/**
 * file: the contents come with your message · directory: its listing · pathOnly: Claude gets the
 * path (and reads it with a tool if it wants) · missing: nothing there, the text stays as typed.
 */
export type MentionKind = 'file' | 'directory' | 'pathOnly' | 'missing';
export type PathOnlyReason = 'disabled' | 'denied' | 'binary' | 'tooBig' | 'overTokens';

export interface Mention {
	/** As typed, without the `@`. */
	as: string;
	/** Absolute. */
	path: string;
	kind: MentionKind;
	reason?: PathOnlyReason;
	/** What it adds to the context (contents, listing or the path). */
	tokens: number;
	/** For a directory: its entries, folders with a trailing `/`. */
	listing?: string[];
}

export interface MentionEnv {
	cwd: string;
	/** The files Claude Code can see (absolute path → text). */
	files: Vfs;
	rules: Rule[];
	mode: Mode;
	env: Env;
	/** CLAUDE_CODE_DISABLE_FILE_MENTIONS in effect (see `mentionsDisabled`). */
	disabled?: boolean;
	/** CLAUDE_CODE_FILE_READ_MAX_OUTPUT_TOKENS, if set. */
	readLimit?: number;
}

/** The paths after each `@`, in order, each once. */
export function parseMentions(prompt: string): string[] {
	const out: string[] = [];
	for (const m of prompt.matchAll(/(?:^|\s)@(\S+)/g)) {
		const path = m[1].replace(/[.,;:!?)]+$/, '');
		if (path && !out.includes(path)) out.push(path);
	}
	return out;
}

/** What each `@` in the prompt brings in. */
export function resolveMentions(prompt: string, env: MentionEnv): Mention[] {
	return parseMentions(prompt).map((as) => resolveMention(as, env));
}

export function resolveMention(as: string, env: MentionEnv): Mention {
	const path = resolvePath(env.cwd, as);
	const text = env.files.get(path);
	const isDir = text === undefined && filesUnder(env.files, path).length > 0;
	const pathOnly = (reason: PathOnlyReason): Mention => ({
		as,
		path,
		kind: 'pathOnly',
		reason,
		tokens: estimateTokens(as)
	});
	if (text === undefined && !isDir) return { as, path, kind: 'missing', tokens: 0 };
	if (env.disabled) return pathOnly('disabled');
	if (isDir) {
		const prefix = path === '/' ? '/' : path + '/';
		const listing = filesUnder(env.files, path)
			.map((p) => p.slice(prefix.length))
			.map((rest) => (rest.includes('/') ? rest.slice(0, rest.indexOf('/') + 1) : rest))
			.filter((e, i, all) => all.indexOf(e) === i);
		return { as, path, kind: 'directory', tokens: estimateTokens(listing.join('\n')), listing };
	}
	const read = decide({ tool: 'Read', path }, env.rules, env.mode, env.env);
	if (read.decision === 'deny' && read.reason === 'denyRule') return pathOnly('denied');
	if (BINARY_EXTENSIONS.some((ext) => path.toLowerCase().endsWith(ext))) return pathOnly('binary');
	if (new TextEncoder().encode(text).length > MAX_BYTES) return pathOnly('tooBig');
	const tokens = estimateTokens(text!);
	if (tokens > (env.readLimit ?? READ_TOKEN_LIMIT)) return pathOnly('overTokens');
	return { as, path, kind: 'file', tokens };
}

/** Where CLAUDE_CODE_DISABLE_FILE_MENTIONS can be set: your shell or a settings level. */
export type VarSource = Source | 'shell';

export interface DisabledBy {
	disabled: boolean;
	/** The source whose value counts; undefined: nobody set it. */
	from?: VarSource;
	/** Levels that set it but can't (project, local). */
	ignored: Source[];
}

/**
 * Is CLAUDE_CODE_DISABLE_FILE_MENTIONS in effect? `settings` are the files as text, by level (a
 * broken file sets nothing); `shell` is the value exported in your shell. Only `1` turns it on.
 */
export function mentionsDisabled(
	settings: Partial<Record<Source, string>>,
	shell?: string
): DisabledBy {
	const ignored: Source[] = [];
	const valueIn = (source: Source): string | undefined => {
		try {
			const v = JSON.parse(settings[source] ?? '{}')?.env?.[DISABLE_VAR];
			return v === undefined ? undefined : String(v);
		} catch {
			return undefined;
		}
	};
	for (const source of ['local', 'project'] as Source[])
		if (valueIn(source) !== undefined) ignored.push(source);
	for (const source of ['managed', 'cli', 'user'] as Source[]) {
		const v = valueIn(source);
		if (v !== undefined) return { disabled: v === '1', from: source, ignored };
	}
	if (shell !== undefined) return { disabled: shell === '1', from: 'shell', ignored };
	return { disabled: false, ignored };
}
