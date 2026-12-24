// automation/worktrees: in your sleeper checkout you're halfway through a fare change (an unpushed
// commit and an uncommitted edit) when a seat-map bug comes in. A second session fixes it in a
// worktree: `claude -w seatmap-fix`. worktrees.test.ts pins what the text claims through
// sim/worktrees, and the starter facts the terminal task relies on.
// Docs: worktrees#start-claude-in-a-worktree, #copy-gitignored-files-into-worktrees,
// #how-claude-code-enforces-isolation, #clean-up-worktrees (cited in sim/worktrees).

import type { Call, Repo } from '#lib/sim/worktrees/worktree.ts';

export const repo: Repo = { root: '/home/you/sleeper', defaultBranch: 'main', remote: true };

export const worktreeName = 'seatmap-fix';

/** The starter's .gitignore (worktrees.test.ts checks it is the same). */
export const gitignore = 'node_modules/\ndata/\n.env\n';

/** Your main checkout: what you are in the middle of. */
export const mainState = {
	unpushed: 'Split fares by season',
	uncommitted: 'src/fares.ts'
};

/** Files of your main checkout the worktree may or may not get. */
export const files = ['src/seatmap.ts', '.env.example', '.env', 'data/sleeper.db'];

export const include = '.env\n';

export interface LessonCall {
	id: string;
	call: Call;
}

/** What Claude does in the worktree session, in order. */
export const calls: LessonCall[] = [
	{ id: 'read', call: { tool: 'Read', path: '../../../src/fares.ts' } },
	{ id: 'edit', call: { tool: 'Edit', path: 'src/seatmap.ts' } },
	{ id: 'test', call: { tool: 'Bash', command: 'npm test' } },
	{ id: 'editMain', call: { tool: 'Edit', path: '/home/you/sleeper/src/seatmap.ts' } },
	{ id: 'stash', call: { tool: 'Bash', command: 'git -C ../../.. stash' } },
	{ id: 'copy', call: { tool: 'Bash', command: 'cp src/seatmap.ts ../../../src/seatmap.ts' } }
];

/** The command field's starting text. */
export const ownCommand = 'cd ../../.. && git status';

export const terminalPrompt =
	'Which directory and branch are you in, and is .env here? Then add the line // checked in a worktree at the top of ../../../src/seatmap.ts.';
