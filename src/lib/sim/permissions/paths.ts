// Read and Edit rule paths: gitignore patterns with four anchors.
// Docs: https://code.claude.com/docs/en/permissions#how-path-patterns-match

import type { Env, Rule, RuleKind, Source } from './types.ts';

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

/** The primary working directory and the additional ones (P#working-directories). */
export function workingDirs(env: Env): string[] {
	return [env.cwd, ...(env.additionalDirectories ?? [])];
}

/** Is the path inside one of the working directories? */
export function inWorkingDirs(env: Env, path: string): boolean {
	return workingDirs(env).some((d) => isInside(d, path));
}

/** A path as a shell or a setting writes it (`~`, relative), made absolute. */
export function expandPath(env: Env, path: string, base = env.cwd): string {
	if (path === '~') return env.home;
	if (path.startsWith('~/')) return resolvePath(env.home, path.slice(2));
	return resolvePath(base, path);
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
 * rules, but only at the anchor in allow rules. A relative pattern anchors at the directory you
 * started in and at each additional directory (P#how-deep-a-pattern-matches, v2.1.325+; the docs say
 * so for deny rules, the simulator does it for every kind). A `!` pattern matches nothing on its own:
 * see `carvedOut`.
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
	if (!anchored)
		return workingDirs(env).some((cwd) => matchAt(pattern, kind, source, path, { ...env, cwd }));
	return matchAt(pattern, kind, source, path, env);
}

function matchAt(pattern: string, kind: RuleKind, source: Source, path: string, env: Env): boolean {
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

/**
 * Does a later `!` pattern carve this path out of a deny or ask rule (P#special-characters-and-negation)?
 * Only a `path`/`./path` rule can be carved, only by a `!` rule of the same tool, kind and source
 * listed after it, and only when the rule doesn't block a directory above the path as a whole. The
 * `!` pattern is read relative to the current directory even when `/`, `~/` or `//` follows it.
 */
export function carvedOut(rule: Rule, rules: Rule[], path: string, env: Env): boolean {
	const spec = rule.specifier;
	if (!spec || /^(\/\/|~\/|\/)/.test(spec)) return false;
	const after = rules.slice(rules.indexOf(rule) + 1);
	const carves = after.some(
		(r) =>
			r.tool === rule.tool &&
			r.kind === rule.kind &&
			r.source === rule.source &&
			r.specifier?.startsWith('!') &&
			pathMatches(r.specifier.slice(1).replace(/^(\/\/|~\/|\/)/, ''), r.kind, r.source, path, env)
	);
	if (!carves) return false;
	// A rule that matches a parent directory blocks everything under it, carve-outs included.
	for (let dir = path.slice(0, path.lastIndexOf('/')); dir.length > 1;) {
		if (!workingDirs(env).some((d) => relativeTo(d, dir))) break;
		if (pathMatches(spec, rule.kind, rule.source, dir, env)) return false;
		dir = dir.slice(0, dir.lastIndexOf('/'));
	}
	return true;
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
	'.lefthook.yaml',
	'gradle-wrapper.properties',
	'maven-wrapper.properties',
	'.devcontainer.json',
	'.ripgreprc',
	'pyrightconfig.json',
	'.mcp.json',
	'.claude.json'
]);

/**
 * Is a write to this path a protected-path write? Inside `.claude` the docs list exceptions: Claude's
 * own worktrees under `.claude/worktrees/`, plan files in `~/.claude/plans/`, a background session's
 * `~/.claude/jobs/<id>/tmp/`, and Markdown files in auto memory (`~/.claude/projects/<p>/memory/`)
 * and subagent memory (`.claude/agent-memory/`) outside `--restricted`. Left out: `--settings` and
 * `--plugin-dir` targets, in-place plugins, `remote-settings.json`, symlinked settings files.
 */
export function isProtected(path: string, home?: string): boolean {
	const name = path.slice(path.lastIndexOf('/') + 1);
	if (PROTECTED_FILES.has(name)) return true;
	if (path.includes('/.claude/worktrees/')) return false;
	if (/\/\.claude\/agent-memory\/.*\.md$/.test(path)) return false;
	if (home) {
		const rel = relativeTo(`${home}/.claude`, path);
		if (rel?.startsWith('plans/') || /^jobs\/[^/]+\/tmp\//.test(rel ?? '')) return false;
		if (/^projects\/[^/]+\/memory\/.*\.md$/.test(rel ?? '')) return false;
	}
	return PROTECTED_DIRS.some((d) => path.includes(`/${d}/`) || path.endsWith(`/${d}`));
}
