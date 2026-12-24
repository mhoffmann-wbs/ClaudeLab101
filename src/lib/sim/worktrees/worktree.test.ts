// Pins sim/worktrees to the docs' statements and examples (anchors on worktrees unless named).

import { describe, expect, it } from 'vitest';
import {
	checkIsolation,
	exitWorktree,
	fileInWorktree,
	GENERATED_NAME,
	startWorktree,
	type Isolation
} from './worktree.ts';

const repo = { root: '/home/you/sleeper', defaultBranch: 'main', remote: true };

describe('startWorktree (#start-claude-in-a-worktree, #choose-the-base-branch)', () => {
	it('the docs’ example: claude --worktree feature-auth', () => {
		expect(startWorktree('feature-auth', repo)).toEqual({
			name: 'feature-auth',
			generated: false,
			dir: '.claude/worktrees/feature-auth',
			branch: 'worktree-feature-auth',
			base: { from: 'remote', ref: 'origin/main' }
		});
	});

	it('without a name Claude Code generates one', () => {
		const s = startWorktree(undefined, repo);
		expect(s).toMatchObject({ name: GENERATED_NAME, generated: true });
		expect(s.dir).toBe(`.claude/worktrees/${GENERATED_NAME}`);
	});

	it('a / in the name is a + in the folder name (#resume-a-worktree-session)', () => {
		expect(startWorktree('fix/seatmap', repo).dir).toBe('.claude/worktrees/fix+seatmap');
	});

	it('"fresh" without a remote falls back to local HEAD; "head" always uses it', () => {
		expect(startWorktree('a', { ...repo, remote: false }).base).toEqual({
			from: 'head',
			fallback: true
		});
		expect(startWorktree('a', repo, 'head').base).toEqual({ from: 'head', fallback: false });
	});
});

describe('fileInWorktree (#copy-gitignored-files-into-worktrees)', () => {
	const gitignore =
		'node_modules/\ndata/\n.env\n.env.local\nconfig/secrets.json\nvendor/\n.claude/\n';
	const include = '.env\n.env.local\nconfig/secrets.json\n';

	it('the docs’ example copies the two env files and the secrets config', () => {
		for (const f of ['.env', '.env.local', 'config/secrets.json'])
			expect(fileInWorktree(f, gitignore, include).fate).toBe('copied');
	});

	it('only gitignored files are copied: tracked ones are checked out, never duplicated', () => {
		expect(fileInWorktree('.env.example', gitignore, '.env.example\n')).toEqual({
			fate: 'checkedOut'
		});
	});

	it('a gitignored file no line names stays behind', () => {
		expect(fileInWorktree('data/sleeper.db', gitignore, include)).toEqual({
			fate: 'missing',
			ignoredBy: 'data/'
		});
	});

	it('**/ into an ignored directory: only when the first name after **/ is in its path', () => {
		expect(fileInWorktree('.claude/skills/a.md', gitignore, '**/.claude/skills/*.md').fate).toBe(
			'copied'
		);
		expect(fileInWorktree('vendor/x/config.json', gitignore, '**/config.json')).toMatchObject({
			fate: 'notReached',
			dir: 'vendor'
		});
		expect(fileInWorktree('vendor/x/config.json', gitignore, 'vendor/**/config.json').fate).toBe(
			'copied'
		);
	});

	it('**/ that matches the ignored directory itself copies', () => {
		expect(fileInWorktree('data/sleeper.db', gitignore, '**/data').fate).toBe('copied');
	});
});

describe('checkIsolation (#how-claude-code-enforces-isolation)', () => {
	const ctx: Isolation = {
		main: '/home/you/sleeper',
		worktree: '/home/you/sleeper/.claude/worktrees/seatmap-fix'
	};

	it('file edits: blocked when they target the main checkout', () => {
		expect(checkIsolation({ tool: 'Edit', path: 'src/seatmap.ts' }, ctx)).toEqual({
			result: 'passes'
		});
		for (const tool of ['Edit', 'Write', 'NotebookEdit'] as const)
			expect(checkIsolation({ tool, path: '/home/you/sleeper/src/seatmap.ts' }, ctx)).toMatchObject(
				{
					result: 'blocked',
					reason: 'editInMain'
				}
			);
		expect(checkIsolation({ tool: 'Edit', path: '../../../src/seatmap.ts' }, ctx)).toMatchObject({
			reason: 'editInMain'
		});
		expect(checkIsolation({ tool: 'Read', path: '../../../src/seatmap.ts' }, ctx).result).toBe(
			'notChecked'
		);
	});

	it('command working directory: blocked in the main checkout', () => {
		expect(checkIsolation({ tool: 'Bash', command: 'npm test' }, ctx)).toEqual({
			result: 'passes'
		});
		expect(checkIsolation({ tool: 'Bash', command: 'npm test', cwd: ctx.main }, ctx)).toMatchObject(
			{
				reason: 'cwdInMain'
			}
		);
	});

	it('git redirects: git -C, --git-dir, GIT_DIR, GIT_WORK_TREE, a cd before git', () => {
		for (const command of [
			'git -C ../../.. stash',
			'git --git-dir=../../../.git log',
			'git --git-dir ../../../.git log',
			'GIT_DIR=../../../.git git status',
			'GIT_WORK_TREE=/home/you/sleeper git checkout .',
			'cd ../../.. && git commit -am wip',
			'cd /home/you/sleeper; git status'
		])
			expect(checkIsolation({ tool: 'Bash', command }, ctx), command).toMatchObject({
				result: 'blocked',
				reason: 'gitRedirect'
			});
		expect(checkIsolation({ tool: 'Bash', command: 'git -C src log' }, ctx).result).toBe('passes');
	});

	it('without git, or where the text doesn’t say where git runs, a command still reaches the main checkout', () => {
		expect(
			checkIsolation({ tool: 'Bash', command: 'cp src/seatmap.ts ../../../src/seatmap.ts' }, ctx)
		).toEqual({
			result: 'passes',
			reachesMain: '/home/you/sleeper/src/seatmap.ts'
		});
		expect(
			checkIsolation({ tool: 'Bash', command: 'echo x > ../../../notes.txt' }, ctx)
		).toMatchObject({
			reachesMain: '/home/you/sleeper/notes.txt'
		});
		expect(checkIsolation({ tool: 'Bash', command: 'git -C "$ROOT" stash' }, ctx).result).toBe(
			'passes'
		);
		expect(checkIsolation({ tool: 'Bash', command: './scripts/sync.sh' }, ctx).result).toBe(
			'passes'
		);
	});

	it('another worktree under .claude/worktrees/ isn’t the main checkout', () => {
		expect(
			checkIsolation(
				{ tool: 'Edit', path: '/home/you/sleeper/.claude/worktrees/other/src/a.ts' },
				ctx
			).result
		).toBe('passes');
	});
});

describe('exitWorktree (#clean-up-worktrees)', () => {
	const base = { interactive: true, named: false, changed: false, commits: false };

	it('clean and unnamed: removed with its branch; gitignored files don’t count and go with it', () => {
		expect(exitWorktree({ ...base, ignoredFiles: ['.env'] })).toEqual({
			outcome: 'removed',
			why: 'clean',
			work: [],
			lost: ['.env']
		});
	});

	it('clean and named: a prompt', () => {
		expect(exitWorktree({ ...base, named: true })).toMatchObject({
			outcome: 'prompt',
			why: 'named'
		});
	});

	it('changes or new commits: a prompt to keep or remove', () => {
		expect(exitWorktree({ ...base, changed: true })).toMatchObject({
			outcome: 'prompt',
			work: ['changes']
		});
		expect(exitWorktree({ ...base, commits: true })).toMatchObject({
			outcome: 'prompt',
			work: ['commits']
		});
	});

	it('another session in it: kept; -p: kept, locked, no prompt', () => {
		expect(exitWorktree({ ...base, otherSession: true }).outcome).toBe('kept');
		expect(exitWorktree({ ...base, interactive: false })).toMatchObject({
			outcome: 'kept',
			locked: true
		});
	});
});
