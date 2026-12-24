// Which of your Claude Code files a commit takes to your teammates, which stay on your machine, and
// what a teammate's clone does with the ones that arrive.
//
// Docs (Claude Code, see CC_VERSION in sim/version.ts):
// - claude-directory#file-reference: the Commit column (✓ for `CLAUDE.md`, `rules/`, `settings.json`,
//   `.mcp.json`, `.worktreeinclude`, `skills/`, `commands/`, `output-styles/`, `agents/`,
//   `workflows/`, `agent-memory/`; none for `settings.local.json`); global-only files
//   (`~/.claude.json`, auto memory in `~/.claude/projects/`, `keybindings.json`, `themes/`) and
//   everything under `~/.claude/` apply to you in every project and never sit in the repository.
// - claude-directory#what’s-not-shown, memory#choose-where-to-put-claude-md-files: `CLAUDE.local.md`
//   holds your private preferences; "create it manually and add it to `.gitignore`". It loads
//   alongside `CLAUDE.md`, for whoever has it.
// - settings#keep-personal-settings-out-of-a-repository: the first time Claude Code writes
//   `.claude/settings.local.json` in a git repository that doesn't already ignore it, it adds
//   `**/.claude/settings.local.json` to your global git excludes file (`core.excludesFile`, else
//   `$XDG_CONFIG_HOME/git/ignore`, else `~/.config/git/ignore`). A file you created by hand and
//   Claude Code hasn't written to yet: add it to `.gitignore` yourself.
// - permissions#when-your-local-settings-file-needs-trust: a tracked `settings.local.json` counts as
//   repository-supplied, so its allow rules wait until you trust the folder; settings#settings-precedence:
//   it still ranks above `.claude/settings.json`.
// - mcp#project-scope: `.mcp.json` servers ask for approval in an interactive session;
//   permissions#project-allow-rules-and-workspace-trust: project allow rules wait for trust.
//
// git's own rules (https://git-scm.com/docs/gitignore#_pattern_format): blank lines and `#` lines
// match nothing; `!` re-includes; a trailing `/` matches only a directory; a pattern with a slash at
// the start or in the middle is relative to the `.gitignore`'s folder, one without matches at any
// depth; `*` and `?` stay within a segment, `**` crosses them. "It is not possible to re-include a
// file if a parent directory of that file is excluded." `.gitignore` outranks the excludes file; a
// later line outranks an earlier one.
//
// Left out: files git already tracks (ignore rules don't apply to them; every file here is assumed
// new), `.gitignore` files below the root, `.git/info/exclude`, bracket expressions and escapes,
// `AGENTS.md`, symlinks, the other repository folders of a session, `CLAUDE_CONFIG_DIR`, and what
// a teammate's own home directory holds.

import { globBody } from '../permissions/paths.ts';

export type Kind =
	| 'claudeMd'
	| 'localMd'
	| 'settings'
	| 'localSettings'
	| 'mcpJson'
	| 'worktreeinclude'
	| 'rule'
	| 'skill'
	| 'command'
	| 'outputStyle'
	| 'agent'
	| 'workflow'
	| 'agentMemory'
	| 'home';

export interface Classified {
	kind: Kind;
	/** `~/…` paths live in your home directory, everything else in the repository. */
	place: 'repo' | 'home';
	/** The docs say to commit it (claude-directory#file-reference). */
	share: boolean;
}

const REPO: [RegExp, Kind][] = [
	[/^(\.claude\/)?CLAUDE\.md$/, 'claudeMd'],
	[/^CLAUDE\.local\.md$/, 'localMd'],
	[/^\.claude\/settings\.json$/, 'settings'],
	[/^\.claude\/settings\.local\.json$/, 'localSettings'],
	[/^\.mcp\.json$/, 'mcpJson'],
	[/^\.worktreeinclude$/, 'worktreeinclude'],
	[/^\.claude\/rules\/.+\.md$/, 'rule'],
	[/^\.claude\/skills\/[^/]+\/.+/, 'skill'],
	[/^\.claude\/commands\/[^/]+\.md$/, 'command'],
	[/^\.claude\/output-styles\/[^/]+\.md$/, 'outputStyle'],
	[/^\.claude\/agents\/[^/]+\.md$/, 'agent'],
	[/^\.claude\/workflows\/[^/]+\.js$/, 'workflow'],
	[/^\.claude\/agent-memory\/.+/, 'agentMemory']
];
const PERSONAL = new Set<Kind>(['localMd', 'localSettings']);

/** What a path is, from the repository root (`~/…` for your home directory). */
export function classify(path: string): Classified | undefined {
	if (path.startsWith('~/')) return { kind: 'home', place: 'home', share: false };
	const hit = REPO.find(([re]) => re.test(path));
	return hit && { kind: hit[1], place: 'repo', share: !PERSONAL.has(hit[1]) };
}

/** The line Claude Code adds to your global excludes file. */
export const LOCAL_EXCLUDE = '**/.claude/settings.local.json';
export const LOCAL_SETTINGS = '.claude/settings.local.json';

export type IgnoreFile = '.gitignore' | 'excludes';

export interface IgnoreMatch {
	file: IgnoreFile;
	/** 1-based line in that file. */
	line: number;
	pattern: string;
	/** The pattern matched a folder above the path (nothing below it can be re-included). */
	dir?: string;
}

interface Pattern {
	file: IgnoreFile;
	line: number;
	text: string;
	negate: boolean;
	dirOnly: boolean;
	re: RegExp;
}

function patterns(file: IgnoreFile, text: string): Pattern[] {
	const out: Pattern[] = [];
	text.split('\n').forEach((raw, i) => {
		const line = raw.replace(/\s+$/, '');
		if (!line || line.startsWith('#')) return;
		const negate = line.startsWith('!');
		let body = negate ? line.slice(1) : line;
		const dirOnly = body.endsWith('/');
		if (dirOnly) body = body.slice(0, -1);
		const anchored = body.includes('/');
		body = body.replace(/^\//, '');
		if (!body) return;
		const re = new RegExp(`^${anchored ? '' : '(?:.*/)?'}${globBody(body)}$`, 's');
		out.push({ file, line: i + 1, text: line, negate, dirOnly, re });
	});
	return out;
}

/** The last pattern that matches, or undefined. */
function lastMatch(list: Pattern[], path: string, isDir: boolean) {
	let hit: Pattern | undefined;
	for (const p of list) if ((!p.dirOnly || isDir) && p.re.test(path)) hit = p;
	return hit;
}

/**
 * Does git ignore this repository path (a new, untracked file)? Returns the deciding line, or
 * undefined when `git add -A` would take the file.
 */
export function ignoredBy(path: string, gitignore: string, excludes = ''): IgnoreMatch | undefined {
	const list = [...patterns('excludes', excludes), ...patterns('.gitignore', gitignore)];
	const parts = path.split('/');
	for (let i = 1; i < parts.length; i++) {
		const dir = parts.slice(0, i).join('/');
		const hit = lastMatch(list, dir, true);
		if (hit && !hit.negate) return { file: hit.file, line: hit.line, pattern: hit.text, dir };
	}
	const hit = lastMatch(list, path, false);
	return hit && !hit.negate ? { file: hit.file, line: hit.line, pattern: hit.text } : undefined;
}

/**
 * Claude Code writes `.claude/settings.local.json` for the first time (a "Yes, and don't ask again"):
 * the excludes file after that write. Unchanged when git already ignores the file.
 */
export function writeLocalSettings(gitignore: string, excludes: string): string {
	if (ignoredBy(LOCAL_SETTINGS, gitignore, excludes)) return excludes;
	return excludes && !excludes.endsWith('\n')
		? `${excludes}\n${LOCAL_EXCLUDE}\n`
		: `${excludes}${LOCAL_EXCLUDE}\n`;
}

/** What a file does in a teammate's fresh clone once it arrives there. */
export type CloneEffect =
	| 'instructions' // CLAUDE.md, rules: loaded as project instructions
	| 'yourInstructions' // your CLAUDE.local.md: loads for them as their own private instructions
	| 'teamSettings' // permissions, hooks, plugins; allow rules once they trust the folder
	| 'yourSettings' // your local file, tracked: ranks above the team file, allow rules wait for trust
	| 'asksFirst' // .mcp.json: each server asks for approval
	| 'command' // a skill or command: /name
	| 'agent' // a subagent by name
	| 'loads'; // the rest: there for them too

const EFFECT: Record<Exclude<Kind, 'home'>, CloneEffect> = {
	claudeMd: 'instructions',
	rule: 'instructions',
	localMd: 'yourInstructions',
	settings: 'teamSettings',
	localSettings: 'yourSettings',
	mcpJson: 'asksFirst',
	skill: 'command',
	command: 'command',
	agent: 'agent',
	outputStyle: 'loads',
	workflow: 'loads',
	agentMemory: 'loads',
	worktreeinclude: 'loads'
};

export type Problem =
	| 'personalCommitted' // a file the docs keep personal goes into the commit
	| 'teamIgnored'; // a file the docs say to commit stays out

export interface SharedFile extends Classified {
	path: string;
	/** `git add -A` takes it. Home files never: they aren't in the repository. */
	committed: boolean;
	ignored?: IgnoreMatch;
	problem?: Problem;
	/** In the teammate's clone, for a committed file. */
	effect?: CloneEffect;
	/** The name a skill, command or agent gets (`/quote`, `fare-reviewer`). */
	name?: string;
}

function nameOf(kind: Kind, path: string): string | undefined {
	if (kind === 'skill') return `/${path.split('/')[2]}`;
	if (kind === 'command') return `/${path.split('/')[2].replace(/\.md$/, '')}`;
	if (kind === 'agent') return path.split('/')[2].replace(/\.md$/, '');
	return undefined;
}

export interface ShareInput {
	/** Your files: repository paths from the root, home paths as `~/…`. */
	files: string[];
	gitignore: string;
	/** Your global excludes file. */
	excludes: string;
}

/** Every file: committed or not, the line that decided, and what it does in a teammate's clone. */
export function share({ files, gitignore, excludes }: ShareInput): SharedFile[] {
	return files.flatMap((path) => {
		const c = classify(path);
		if (!c) return [];
		if (c.place === 'home') return [{ path, ...c, committed: false }];
		const ignored = ignoredBy(path, gitignore, excludes);
		const committed = !ignored;
		const problem: Problem | undefined =
			committed && !c.share
				? 'personalCommitted'
				: !committed && c.share
					? 'teamIgnored'
					: undefined;
		const out: SharedFile = { path, ...c, committed };
		if (ignored) out.ignored = ignored;
		if (problem) out.problem = problem;
		if (committed && c.kind !== 'home') out.effect = EFFECT[c.kind];
		const name = nameOf(c.kind, path);
		if (name) out.name = name;
		return [out];
	});
}
