// The lesson's worktree session through sim/worktrees: where it starts, which of your files it
// holds, what the isolation checks do to Claude's calls, and what exit does.

import {
	checkIsolation,
	exitWorktree,
	fileInWorktree,
	startWorktree,
	type BaseRef,
	type ExitState
} from '#lib/sim/worktrees/worktree.ts';
import { calls, files, gitignore, repo } from './examples.ts';

export interface Inputs {
	name: string;
	baseRef: BaseRef;
	remote: boolean;
	include: string;
	command: string;
	exit: Omit<ExitState, 'ignoredFiles'>;
}

export function play(i: Inputs) {
	const started = startWorktree(i.name, { ...repo, remote: i.remote }, i.baseRef);
	const ctx = { main: repo.root, worktree: `${repo.root}/${started.dir}` };
	const inWorktree = files.map((path) => ({ path, ...fileInWorktree(path, gitignore, i.include) }));
	return {
		started,
		/** Your unpushed commit is in the worktree only when it branches from your HEAD. */
		hasUnpushed: started.base.from === 'head',
		/** An uncommitted change never is: the worktree is a fresh checkout. */
		hasUncommitted: false,
		files: inWorktree,
		calls: calls.map((c) => ({ ...c, check: checkIsolation(c.call, ctx) })),
		own: checkIsolation({ tool: 'Bash', command: i.command }, ctx),
		exit: exitWorktree({
			...i.exit,
			ignoredFiles: inWorktree.filter((f) => f.fate === 'copied').map((f) => f.path)
		})
	};
}
