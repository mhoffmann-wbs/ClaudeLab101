// Which instruction files (CLAUDE.md, CLAUDE.local.md, .claude/rules/, AGENTS.md, imports) reach
// Claude's context, in which order, and when: at launch or once Claude touches a file.
//
// Docs (Claude Code, see CC_VERSION in sim/version.ts), all on memory.md:
// - #choose-where-to-put-claude-md-files: managed, user (~/.claude/CLAUDE.md), project (CLAUDE.md or
//   .claude/CLAUDE.md), local (CLAUDE.local.md), broadest first.
// - #how-claude-md-files-load: the working directory and every directory above it (not the filesystem
//   root), top-down, CLAUDE.local.md last in each directory; a subdirectory's files load once Claude
//   reads, writes or edits another file there. Block-level HTML comments are stripped.
// - #import-additional-files: `@path` relative to the importing file, `~/` for home, at most four hops,
//   `\ ` for a space, not inside code spans or fenced blocks, not when quoted. An import in a project
//   file that resolves outside the working directory waits for your approval; user-scope files'
//   imports don't.
// - #organize-rules-with-claude/rules/: every .md under .claude/rules/ (recursively), at launch with
//   .claude/CLAUDE.md, user rules (~/.claude/rules/) before project rules; #path-specific-rules: rules
//   with `paths` frontmatter load when Claude uses Read, Write or Edit on a matching file, patterns
//   relative to the folder holding `.claude` (user rules: the working directory); brace expansion.
// - #exclude-specific-claude-md-files: `claudeMdExcludes` globs against absolute paths, never the
//   managed file.
// - #agents-md: AGENTS.md (and .claude/AGENTS.md) loads only when no CLAUDE.md, .claude/CLAUDE.md or
//   CLAUDE.local.md is in the working directory or above (default `claude-md-or-agents-md`); the
//   other `instructionFiles` values; a subdirectory's AGENTS.md loads on Read when it has none of
//   the three CLAUDE files.
//
// Assumed where the docs give no order: within a directory CLAUDE.md, then .claude/CLAUDE.md, then
// its unconditional rules (path order), then CLAUDE.local.md, then AGENTS.md files; an import sits
// right after the file that imports it.
// Left out: auto memory, `--add-dir` with CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD,
// `--setting-sources`, symlinks, network paths, bracket globs and the brace budget, the managed
// CLAUDE.md's location on macOS/Windows, Bash reads (`cat`) as touches (pass them as `Read`).

import { globBody, isInside, relativeTo, resolvePath } from '../permissions/paths.ts';
import { ancestors, dirOf, filesUnder } from '../vfs.ts';
import type { Vfs } from '../vfs.ts';

export type InstructionFiles =
	'claude-md-or-agents-md' | 'claude-md-and-agents-md' | 'claude-md' | 'managed-only';

export type MemoryKind =
	| 'managed'
	| 'user'
	| 'userRule'
	| 'project' // CLAUDE.md or .claude/CLAUDE.md
	| 'local' // CLAUDE.local.md
	| 'rule' // .claude/rules/**/*.md
	| 'agents' // AGENTS.md or .claude/AGENTS.md
	| 'import';

export interface MemoryEnv {
	cwd: string;
	home: string;
	/** The managed CLAUDE.md (Linux path by default). */
	managed?: string;
}

/**
 * A tool call that touched a file: what makes subdirectory files and path-scoped rules load. `Mention`
 * is an `@` reference in your prompt (sim/mentions): it adds the CLAUDE.md files of the file's
 * directory and those above it (common-workflows#reference-files-and-directories), but no
 * path-scoped rule, which loads only on Read, Write or Edit (#path-specific-rules). Assumed: a
 * mention loads a subdirectory's files as a Write or Edit would (no AGENTS.md).
 */
export interface Touch {
	tool: 'Read' | 'Write' | 'Edit' | 'Mention';
	path: string;
}

export interface MemoryOptions {
	touched?: Touch[];
	/** `claudeMdExcludes` from the effective settings. */
	excludes?: string[];
	instructionFiles?: InstructionFiles;
	/** Did you approve the external imports of this project? */
	externalImportsApproved?: boolean;
}

export interface LoadedMemory {
	path: string;
	kind: MemoryKind;
	/** The touch that loaded it; undefined = at launch. */
	trigger?: Touch;
	importedBy?: string;
	/** Import hops from the file that was loaded directly (0 = not an import). */
	depth: number;
	/** The text as it reaches the context: frontmatter and block HTML comments removed. */
	text: string;
}

export type SkipReason =
	| 'excluded'
	| 'agentsShadowed' // AGENTS.md while a CLAUDE.md counts
	| 'importTooDeep'
	| 'importMissing'
	| 'externalImport'; // outside the working directory, not approved

export interface SkippedMemory {
	path: string;
	reason: SkipReason;
	importedBy?: string;
}

export interface MemoryResult {
	loaded: LoadedMemory[];
	skipped: SkippedMemory[];
}

export const MAX_IMPORT_DEPTH = 4;
const CLAUDE_FILES = ['CLAUDE.md', '.claude/CLAUDE.md', 'CLAUDE.local.md'];

interface PendingRule {
	path: string;
	kind: 'rule' | 'userRule';
	base: string;
	patterns: string[];
}

export function loadMemory(vfs: Vfs, env: MemoryEnv, options: MemoryOptions = {}): MemoryResult {
	const mode = options.instructionFiles ?? 'claude-md-or-agents-md';
	const managedPath = env.managed ?? '/etc/claude-code/CLAUDE.md';
	const userMd = `${env.home}/.claude/CLAUDE.md`;
	const userRules = `${env.home}/.claude/rules`;
	const excludes = (options.excludes ?? []).flatMap(expandBraces).map(absoluteGlob);
	const out: MemoryResult = { loaded: [], skipped: [] };
	const seen = new Set<string>();
	const pending: PendingRule[] = [];

	const add = (
		path: string,
		kind: MemoryKind,
		trigger?: Touch,
		from?: { importedBy: string; depth: number; rootKind: MemoryKind }
	) => {
		if (seen.has(path)) return;
		seen.add(path);
		if (kind !== 'managed' && excludes.some((re) => re.test(path))) {
			out.skipped.push({ path, reason: 'excluded', importedBy: from?.importedBy });
			return;
		}
		const raw = vfs.get(path) ?? '';
		const body = frontmatter(raw).body;
		const depth = from?.depth ?? 0;
		out.loaded.push({
			path,
			kind,
			trigger,
			importedBy: from?.importedBy,
			depth,
			text: stripComments(body)
		});
		const rootKind = from?.rootKind ?? kind;
		for (const ref of importsOf(body)) {
			const target = ref.startsWith('~/')
				? resolvePath(env.home, ref.slice(2))
				: resolvePath(dirOf(path), ref);
			if (seen.has(target)) continue;
			if (depth + 1 > MAX_IMPORT_DEPTH) {
				out.skipped.push({ path: target, reason: 'importTooDeep', importedBy: path });
				continue;
			}
			if (!vfs.has(target)) {
				out.skipped.push({ path: target, reason: 'importMissing', importedBy: path });
				continue;
			}
			const userScope = rootKind === 'user' || rootKind === 'userRule' || rootKind === 'managed';
			if (!userScope && !isInside(env.cwd, target) && !options.externalImportsApproved) {
				out.skipped.push({ path: target, reason: 'externalImport', importedBy: path });
				continue;
			}
			add(target, 'import', trigger, { importedBy: path, depth: depth + 1, rootKind });
		}
	};

	/** The rules of one `.claude/rules/` folder: unconditional ones load, path-scoped ones wait. */
	const rulesIn = (
		dir: string,
		base: string,
		kind: 'rule' | 'userRule',
		trigger?: Touch,
		load = true
	) => {
		for (const path of filesUnder(vfs, dir).filter((p) => p.endsWith('.md'))) {
			if (seen.has(path) || pending.some((r) => r.path === path)) continue;
			const { paths } = frontmatter(vfs.get(path) ?? '');
			if (paths) pending.push({ path, kind, base, patterns: paths.flatMap(expandBraces) });
			else if (load && path !== trigger?.path) add(path, kind, trigger);
		}
	};

	/** One directory's files, in the assumed order. */
	const loadDir = (dir: string, agents: boolean, trigger?: Touch) => {
		const at = (f: string) => `${dir}/${f}`;
		for (const f of ['CLAUDE.md', '.claude/CLAUDE.md'])
			if (vfs.has(at(f)) && at(f) !== trigger?.path) add(at(f), 'project', trigger);
		rulesIn(at('.claude/rules'), dir, 'rule', trigger);
		if (vfs.has(at('CLAUDE.local.md')) && at('CLAUDE.local.md') !== trigger?.path)
			add(at('CLAUDE.local.md'), 'local', trigger);
		if (agents)
			for (const f of ['AGENTS.md', '.claude/AGENTS.md'])
				if (vfs.has(at(f)) && at(f) !== trigger?.path) add(at(f), 'agents', trigger);
	};

	// At launch.
	if (vfs.has(managedPath)) add(managedPath, 'managed');
	const dirs = ancestors(env.cwd);
	const claudeCounts = dirs.some((d) =>
		CLAUDE_FILES.some((f) => `${d}/${f}` !== userMd && vfs.has(`${d}/${f}`))
	);
	const agents =
		mode === 'claude-md-and-agents-md' || (mode === 'claude-md-or-agents-md' && !claudeCounts);
	if (mode === 'managed-only') {
		// Only the managed file now; path-scoped rules still wait for their files.
		rulesIn(userRules, env.cwd, 'userRule', undefined, false);
		for (const d of dirs) rulesIn(`${d}/.claude/rules`, d, 'rule', undefined, false);
	} else {
		if (vfs.has(userMd)) add(userMd, 'user');
		rulesIn(userRules, env.cwd, 'userRule');
		for (const d of dirs) loadDir(d, agents);
		if (mode === 'claude-md-or-agents-md' && claudeCounts)
			for (const d of dirs)
				for (const f of ['AGENTS.md', '.claude/AGENTS.md'])
					if (vfs.has(`${d}/${f}`) && !seen.has(`${d}/${f}`))
						out.skipped.push({ path: `${d}/${f}`, reason: 'agentsShadowed' });
	}

	// On demand, one touch after another.
	for (const touch of options.touched ?? []) {
		if (isInside(env.cwd, touch.path)) {
			for (const d of ancestors(dirOf(touch.path)).filter(
				(d) => d !== env.cwd && isInside(env.cwd, d)
			)) {
				const hasClaude = CLAUDE_FILES.some((f) => vfs.has(`${d}/${f}`));
				const subAgents =
					agents && touch.tool === 'Read' && (mode === 'claude-md-and-agents-md' || !hasClaude);
				loadDir(d, subAgents, touch);
			}
		}
		if (touch.tool === 'Mention') continue;
		for (const rule of pending) {
			if (seen.has(rule.path)) continue;
			const rel = relativeTo(rule.base, touch.path);
			if (rel !== undefined && rule.patterns.some((p) => rulePathMatches(p, rel)))
				add(rule.path, rule.kind, touch);
		}
	}
	return out;
}

/** The `paths` of a rule's frontmatter (undefined: none, or frontmatter that doesn't parse) and the body. */
export function frontmatter(raw: string): { paths?: string[]; body: string } {
	const m = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(raw);
	if (!m) return { body: raw };
	const body = raw.slice(m[0].length);
	const lines = m[1].split(/\r?\n/);
	const i = lines.findIndex((l) => /^paths\s*:/.test(l));
	if (i < 0) return { body };
	const unquote = (s: string) => s.trim().replace(/^(["'])(.*)\1$/, '$2');
	const inline = lines[i].replace(/^paths\s*:/, '').trim();
	let paths: string[];
	if (inline.startsWith('['))
		paths = inline
			.replace(/^\[|\]$/g, '')
			.split(',')
			.map(unquote);
	else if (inline)
		paths = unquote(inline)
			.split(',')
			.map((s) => s.trim());
	else {
		paths = [];
		for (const l of lines.slice(i + 1)) {
			const item = /^\s+-\s+(.*)$/.exec(l);
			if (!item) break;
			paths.push(unquote(item[1]));
		}
	}
	paths = paths.filter(Boolean);
	return paths.length ? { paths, body } : { body };
}

/** `@path` imports outside code spans and fenced code blocks, in order. */
export function importsOf(text: string): string[] {
	const prose = text
		.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, '')
		.replace(/`[^`\n]*`/g, '');
	return [...prose.matchAll(/(?:^|\s)@((?:\\ |[^\s"'`])+)/g)].map((m) => m[1].replace(/\\ /g, ' '));
}

/** Remove block-level HTML comments, but not those inside fenced code blocks. */
export function stripComments(text: string): string {
	return text
		.split(/(^(?:```|~~~)[^\n]*\n[\s\S]*?^(?:```|~~~)[^\n]*$)/m)
		.map((part, i) =>
			i % 2 ? part : part.replace(/^[ \t]*<!--[\s\S]*?-->[ \t]*(?:\r?\n|$)/gm, '')
		)
		.join('');
}

/** `{a,b}` expansion, every group. */
export function expandBraces(pattern: string): string[] {
	const m = /\{([^{}]*,[^{}]*)\}/.exec(pattern);
	if (!m) return [pattern];
	const [head, tail] = [pattern.slice(0, m.index), pattern.slice(m.index + m[0].length)];
	return m[1].split(',').flatMap((alt) => expandBraces(head + alt + tail));
}

/** A rule's `paths` pattern against a path relative to the rule's base (memory#path-specific-rules). */
export function rulePathMatches(pattern: string, rel: string): boolean {
	const anchored = pattern.startsWith('/');
	const body = anchored ? pattern.slice(1) : pattern;
	const anyDepth = !anchored && !body.includes('/');
	return new RegExp(`^${anyDepth ? '(?:.*/)?' : ''}${globBody(body)}$`, 's').test(rel);
}

function absoluteGlob(pattern: string): RegExp {
	const body = pattern.startsWith('/')
		? '/' + globBody(pattern.slice(1))
		: '(?:.*/)?' + globBody(pattern);
	return new RegExp(`^${body}$`, 's');
}
