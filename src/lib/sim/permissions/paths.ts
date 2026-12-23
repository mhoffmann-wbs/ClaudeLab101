// Read and Edit rule paths: gitignore patterns with four anchors.
// Docs: https://code.claude.com/docs/en/permissions#how-path-patterns-match

import type { Env, RuleKind, Source } from './types.ts';

/** Join and normalise POSIX paths (`.` and `..` resolved). */
export function resolvePath(base: string, path: string): string {
	const parts = (path.startsWith('/') ? path : `${base}/${path}`).split('/');
	const out: string[] = [];
	for (const p of parts) {
		if (p === '' || p === '.') continue;
		if (p === '..') out.pop();
		else out.push(p);
	}
	return '/' + out.join('/');
}

/** `child` relative to `dir`, or undefined if it isn't inside it. `''` for the directory itself. */
export function relativeTo(dir: string, child: string): string | undefined {
	if (child === dir) return '';
	const prefix = dir === '/' ? '/' : dir + '/';
	return child.startsWith(prefix) ? child.slice(prefix.length) : undefined;
}

export function isInside(dir: string, path: string): boolean {
	return relativeTo(dir, path) !== undefined;
}

/** The directory a pattern anchors at, and the pattern without its anchor prefix. */
export function anchorOf(pattern: string, source: Source, env: Env): { dir: string; rest: string } {
	if (pattern.startsWith('//')) return { dir: '/', rest: pattern.slice(2) };
	if (pattern.startsWith('~/')) return { dir: env.home, rest: pattern.slice(2) };
	// A single leading slash anchors at the settings source, not the filesystem root: user settings
	// anchor at ~/.claude, every other source at the primary working directory.
	if (pattern.startsWith('/'))
		return { dir: source === 'user' ? `${env.home}/.claude` : env.cwd, rest: pattern.slice(1) };
	if (pattern.startsWith('./')) return { dir: env.cwd, rest: pattern.slice(2) };
	return { dir: env.cwd, rest: pattern };
}

/**
 * Does a Read/Edit path pattern match an absolute path? gitignore rules: `*` stays in one path
 * segment, `**` crosses directories, a pattern without a slash matches at any depth, and a pattern
 * that matches a directory matches everything under it. One difference between rule kinds: a
 * relative pattern with one directory before `/**` (`src/**`) matches at any depth in deny and ask
 * rules, but only at the anchor in allow rules. `!` negations aren't modelled.
 */
export function pathMatches(
	pattern: string,
	kind: RuleKind,
	source: Source,
	path: string,
	env: Env
): boolean {
	if (pattern.startsWith('!')) return false;
	const anchored = /^(\/\/|~\/|\/)/.test(pattern);
	const { dir, rest } = anchorOf(pattern, source, env);
	const rel = relativeTo(dir, path);
	if (rel === undefined) return false;
	const body = rest.replace(/\/$/, '');
	const noSlash = !body.includes('/');
	const oneDirDeep = !anchored && /^[^/*]+\/\*\*$/.test(body) && kind !== 'allow';
	const anyDepth = (noSlash && !anchored) || oneDirDeep;
	const re = new RegExp(`^${anyDepth ? '(?:.*/)?' : ''}${globBody(body)}(?:/.*)?$`, 's');
	return re.test(rel);
}

// A glob as a regular-expression body: `**` followed by a slash matches any directories, a bare `**`
// anything, `*` and `?` stay within one path segment. No brackets or braces.
export function globBody(glob: string): string {
	let out = '';
	for (let i = 0; i < glob.length; i++) {
		const c = glob[i];
		if (c === '*' && glob[i + 1] === '*') {
			if (glob[i + 2] === '/') {
				out += '(?:.*/)?';
				i += 2;
			} else {
				out += '.*';
				i += 1;
			}
		} else if (c === '*') out += '[^/]*';
		else if (c === '?') out += '[^/]';
		else out += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
	}
	return out;
}

/** Directories that hold repository state or Claude's own configuration (docs: #protected-paths). */
export const PROTECTED_DIRS = [
	'.git',
	'.config/git',
	'.vscode',
	'.idea',
	'.husky',
	'.cargo',
	'.devcontainer',
	'.yarn',
	'.mvn',
	'.claude'
];
/** Protected files, wherever they are. */
export const PROTECTED_FILES = new Set([
	'.gitconfig',
	'.gitmodules',
	'.bashrc',
	'.bash_profile',
	'.bash_login',
	'.bash_aliases',
	'.bash_logout',
	'.zshrc',
	'.zprofile',
	'.zshenv',
	'.zlogin',
	'.zlogout',
	'.profile',
	'.envrc',
	'.npmrc',
	'.yarnrc',
	'.yarnrc.yml',
	'.pnp.cjs',
	'.pnp.loader.mjs',
	'.pnpmfile.cjs',
	'bunfig.toml',
	'.bunfig.toml',
	'.bazelrc',
	'.bazelversion',
	'.bazeliskrc',
	'.pre-commit-config.yaml',
	'lefthook.yml',
	'lefthook.yaml',
	'.lefthook.yml',
	'.lefthook.yaml'
]);

/**
 * Is a write to this path a protected-path write? The exceptions inside `.claude` (worktrees, plan
 * files, memory files) aren't modelled.
 */
export function isProtected(path: string): boolean {
	const name = path.slice(path.lastIndexOf('/') + 1);
	if (PROTECTED_FILES.has(name)) return true;
	return PROTECTED_DIRS.some((d) => path.includes(`/${d}/`) || path.endsWith(`/${d}`));
}
