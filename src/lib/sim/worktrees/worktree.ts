// A Claude Code session in a git worktree (`claude --worktree <name>`): where the worktree goes and
// what it starts from, which gitignored files `.worktreeinclude` copies in, which tool calls the
// isolation checks refuse, and what happens to the worktree when you exit.
//
// Docs (Claude Code, see CC_VERSION in sim/version.ts):
// - worktrees#start-claude-in-a-worktree, cli-reference (`--worktree`, `-w`): the worktree goes to
//   `.claude/worktrees/<name>/` at the repository root, on a new branch `worktree-<name>`; without a
//   name Claude Code generates one "such as `bright-running-fox`".
// - worktrees#resume-a-worktree-session: the folder name has `+` where the name has `/`.
// - worktrees#choose-the-base-branch, settings-reference#worktree-baseref: `"fresh"` (default)
//   branches from `origin/<default-branch>`; with no remote, or `origin/HEAD` neither cached nor
//   fetchable, it falls back to your local `HEAD`. `"head"` branches from your local `HEAD`, with
//   your unpushed commits. Customize-worktree-creation: it "checks out only tracked files".
// - worktrees#copy-gitignored-files-into-worktrees: `.worktreeinclude` uses `.gitignore` syntax;
//   only files that match a pattern and are also gitignored are copied, so tracked files are never
//   duplicated. Inside a directory gitignored as a whole, a pattern starting with `**/` copies only
//   when the directory itself matches the pattern, or when the first name after `**/` is one of the
//   names in the directory's path; a pattern naming the directory (`vendor/**/config.json`) does.
// - worktrees#how-claude-code-enforces-isolation: in a session isolated in its worktree, an `Edit`,
//   `Write` or `NotebookEdit` targeting a path in the main checkout is blocked; a Bash command whose
//   working directory resolves to the main checkout is blocked; a Bash command is blocked when its
//   text redirects git into the main checkout (`git -C`, `--git-dir`, `GIT_DIR`, `GIT_WORK_TREE`, a
//   `cd` into the main checkout before git). Without git (`cp`, a shell redirect) a command still
//   reaches the main checkout; permissions and the sandbox still apply to it.
// - worktrees#clean-up-worktrees: on exit from an interactive session, Claude Code checks for work
//   (changed or untracked files, new commits; gitignored files don't count). Another session in the
//   worktree → kept. Clean → removed with its branch for an unnamed session, a prompt for a named one
//   (sessions#name-your-sessions: `claude -n`, `/rename`). Work in it → a prompt to keep or remove;
//   removing deletes the directory and branch with the work. `-p` runs have no exit prompt: nothing
//   is cleaned up and the lock stays.
//
// Left out: `--worktree "#1234"` and pull request URLs, `worktree.symlinkDirectories` and
// `sparsePaths`, `WorktreeCreate` / `WorktreeRemove` hooks, the 24-hour fetch of `origin/HEAD`,
// reusing an existing name, `--tmux` (not isolated), `EnterWorktree` / `ExitWorktree`, subagent and
// background worktrees and their sweep, submodules, resume, PowerShell and Monitor, nested `$(…)`
// commands, and the permission decision itself (sim/permissions). Assumptions where the docs are
// silent: files git doesn't ignore are taken as tracked; a `.worktreeinclude` pattern without `**/`
// copies out of an ignored directory whenever it matches (the docs state the restriction only for
// `**/`); the working-directory check reads the directory a command starts in, and a `cd` inside a
// command counts only before git, as the docs list it.

import { stripCommand, splitCommand, tokenize } from '../permissions/bash.ts';
import { isInside, resolvePath } from '../permissions/paths.ts';
import { ignoredBy } from '../team/share.ts';

/** The name Claude Code makes up when you pass none (the docs' example). */
export const GENERATED_NAME = 'bright-running-fox';
export const WORKTREES_DIR = '.claude/worktrees';

export type BaseRef = 'fresh' | 'head';

export interface Repo {
	/** Absolute path of the main checkout. */
	root: string;
	defaultBranch: string;
	/** An `origin` remote whose default branch is cached or fetchable. */
	remote: boolean;
}

export interface Started {
	name: string;
	generated: boolean;
	/** Relative to the repository root. */
	dir: string;
	branch: string;
	/** What the branch starts from. */
	base: { from: 'remote'; ref: string } | { from: 'head'; fallback: boolean };
}

/** `claude --worktree [name]` with `worktree.baseRef`. */
export function startWorktree(
	name: string | undefined,
	repo: Repo,
	baseRef: BaseRef = 'fresh'
): Started {
	const n = name?.trim() || GENERATED_NAME;
	return {
		name: n,
		generated: !name?.trim(),
		dir: `${WORKTREES_DIR}/${n.replaceAll('/', '+')}`,
		branch: `worktree-${n}`,
		base:
			baseRef === 'fresh' && repo.remote
				? { from: 'remote', ref: `origin/${repo.defaultBranch}` }
				: { from: 'head', fallback: baseRef === 'fresh' }
	};
}

export type FileFate =
	/** Git tracks it: the checkout brings it. */
	| { fate: 'checkedOut' }
	/** Gitignored, and a `.worktreeinclude` line copies it. */
	| { fate: 'copied'; line: number; pattern: string }
	/** Gitignored, and no line matches it. */
	| { fate: 'missing'; ignoredBy: string }
	// Gitignored inside an ignored directory, and the matching line (it starts with `**/`) doesn't reach it.
	| { fate: 'notReached'; line: number; pattern: string; dir: string };

/** What a new worktree holds of one main-checkout file (repository-relative path). */
export function fileInWorktree(path: string, gitignore: string, worktreeinclude: string): FileFate {
	const ignored = ignoredBy(path, gitignore);
	if (!ignored) return { fate: 'checkedOut' };
	const inc = ignoredBy(path, worktreeinclude);
	if (!inc) return { fate: 'missing', ignoredBy: ignored.pattern };
	if (ignored.dir && !inc.dir && inc.pattern.startsWith('**/')) {
		const first = inc.pattern.slice(3).split('/')[0];
		if (!ignored.dir.split('/').includes(first))
			return { fate: 'notReached', line: inc.line, pattern: inc.pattern, dir: ignored.dir };
	}
	return { fate: 'copied', line: inc.line, pattern: inc.pattern };
}

export interface Isolation {
	/** Absolute path of the main checkout. */
	main: string;
	/** Absolute path of the worktree the session is isolated in. */
	worktree: string;
}

/** In the main checkout, not in a worktree under its `.claude/worktrees/`. */
export function inMain(ctx: Isolation, path: string): boolean {
	return isInside(ctx.main, path) && !isInside(`${ctx.main}/${WORKTREES_DIR}`, path);
}

export type Call =
	| { tool: 'Edit' | 'Write' | 'NotebookEdit' | 'Read'; path: string }
	/** `cwd`: where the command starts; the worktree root unless given. */
	| { tool: 'Bash'; command: string; cwd?: string };

export type Check =
	| { result: 'notChecked' }
	| { result: 'passes'; reachesMain?: string }
	| { result: 'blocked'; reason: 'editInMain' | 'cwdInMain' | 'gitRedirect'; path: string };

const unknown = (w: string) => /[$`]/.test(w);
const unquote = (w: string) => w.replace(/^(['"])(.*)\1$/, '$2');

/**
 * The isolation checks for one tool call in a session isolated in `ctx.worktree`. `passes` means
 * the checks let it through to the permission rules; `reachesMain` names a main-checkout path a
 * command writes without git.
 */
export function checkIsolation(call: Call, ctx: Isolation): Check {
	if (call.tool === 'Read') return { result: 'notChecked' };
	if (call.tool !== 'Bash') {
		const path = resolvePath(ctx.worktree, call.path);
		return inMain(ctx, path)
			? { result: 'blocked', reason: 'editInMain', path }
			: { result: 'passes' };
	}
	const start = call.cwd ?? ctx.worktree;
	if (inMain(ctx, start)) return { result: 'blocked', reason: 'cwdInMain', path: start };

	let cwd: string | undefined = start;
	let reachesMain: string | undefined;
	for (const part of splitCommand(call.command).parts) {
		const words = tokenize(part).map((t) => unquote(t.text));
		let i = 0;
		let gitDir: string | undefined;
		for (; /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[i] ?? ''); i++) {
			const [k, v] = [
				words[i].slice(0, words[i].indexOf('=')),
				words[i].slice(words[i].indexOf('=') + 1)
			];
			if ((k === 'GIT_DIR' || k === 'GIT_WORK_TREE') && cwd && !unknown(v)) {
				const p = resolvePath(cwd, v);
				if (inMain(ctx, p)) gitDir = p;
			}
		}
		const cmd = words[i];
		if (cmd === 'cd') {
			const target = words[i + 1];
			cwd =
				target && !unknown(target) && target !== '-' && cwd ? resolvePath(cwd, target) : undefined;
			continue;
		}
		if (cmd === 'git') {
			if (gitDir) return { result: 'blocked', reason: 'gitRedirect', path: gitDir };
			let dir = cwd;
			for (let j = i + 1; j < words.length && words[j].startsWith('-'); j++) {
				const w = words[j];
				const value = w.includes('=') ? w.slice(w.indexOf('=') + 1) : words[j + 1];
				if (w === '-C' || w === '--git-dir' || w.startsWith('--git-dir=')) {
					if (!w.includes('=')) j++;
					if (!dir || value === undefined || unknown(value)) {
						dir = undefined;
						continue;
					}
					const p = resolvePath(dir, value);
					if (w === '-C') dir = p;
					else if (inMain(ctx, p)) return { result: 'blocked', reason: 'gitRedirect', path: p };
				}
			}
			if (dir && inMain(ctx, dir)) return { result: 'blocked', reason: 'gitRedirect', path: dir };
			continue;
		}
		if (!cwd || reachesMain) continue;
		const targets = [...stripCommand(part, 'deny').writes];
		if ((cmd === 'cp' || cmd === 'mv') && words.length > i + 2)
			targets.push(words[words.length - 1]);
		for (const t of targets) {
			if (unknown(t)) continue;
			const p = resolvePath(cwd, t);
			if (inMain(ctx, p)) {
				reachesMain = p;
				break;
			}
		}
	}
	return reachesMain ? { result: 'passes', reachesMain } : { result: 'passes' };
}

export interface ExitState {
	/** `claude -p`: no exit prompt. */
	interactive: boolean;
	/** Named with `claude -n` or `/rename`. */
	named: boolean;
	/** Changed or untracked files that git doesn't ignore. */
	changed: boolean;
	/** Commits on the worktree's branch that weren't there when it was created. */
	commits: boolean;
	/** Another Claude Code session is in the worktree. */
	otherSession?: boolean;
	/** Gitignored files in the worktree (copied in or made there): they don't count as work. */
	ignoredFiles?: string[];
}

export interface ExitResult {
	outcome: 'removed' | 'prompt' | 'kept';
	why: 'clean' | 'named' | 'work' | 'otherSession' | 'nonInteractive';
	/** Work in it that removing deletes: uncommitted changes, the branch's commits. */
	work: ('changes' | 'commits')[];
	/** Gitignored files removing deletes (automatically for `removed`, if you choose it for `prompt`). */
	lost: string[];
	/** The worktree keeps the lock Claude Code took at creation. */
	locked?: boolean;
}

/** What exiting the session does with a worktree Claude Code created with git. */
export function exitWorktree(s: ExitState): ExitResult {
	const ignored = s.ignoredFiles ?? [];
	const work: ExitResult['work'] = [
		...(s.changed ? (['changes'] as const) : []),
		...(s.commits ? (['commits'] as const) : [])
	];
	if (!s.interactive)
		return { outcome: 'kept', why: 'nonInteractive', work, lost: [], locked: true };
	if (s.otherSession) return { outcome: 'kept', why: 'otherSession', work, lost: [] };
	if (work.length) return { outcome: 'prompt', why: 'work', work, lost: ignored };
	if (s.named) return { outcome: 'prompt', why: 'named', work, lost: ignored };
	return { outcome: 'removed', why: 'clean', work, lost: ignored };
}
