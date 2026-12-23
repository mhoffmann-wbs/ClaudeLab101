// Which lens sees (or undoes) which change of the session. The rewind column comes from
// sim/session/checkpoints; the others from what git knows about the path.

import { restoreCode, type Conversation } from '#lib/sim/session/checkpoints.ts';
import type { Change } from '#lib/sim/session/checkpoints.ts';
import { conversation, gitignore, type Lens, type Row } from './examples.ts';

export type Why =
	| 'claudeEdit' // turn view: one of Claude's file edits
	| 'notClaudeEdit' // turn view: a shell command or you; only Current shows it
	| 'tracked' // a file git tracks: the review reads it, git restore resets it
	| 'untracked' // a new file git doesn't track yet
	| 'ignored' // matched by .gitignore
	| 'restored' // rewind puts the file back
	| 'restoredYours' // rewind puts it back, and your change with it
	| 'deleted' // rewind removes a file Claude created
	| 'stays'; // rewind leaves it: Claude's file tools never touched it

export interface Cell {
	hit: boolean;
	why: Why;
}

const ignored = (path: string) =>
	gitignore.some((g) => (g.endsWith('/') ? path.startsWith(g) : path === g));
const inGit = (conv: Conversation, path: string) => path in conv.start && !ignored(path);

function change(conv: Conversation, r: Row): Change {
	return conv.turns[r.turn].changes[r.at];
}

export function cell(r: Row, lens: Lens, conv: Conversation = conversation): Cell {
	const c = change(conv, r);
	const git = (): Cell =>
		ignored(c.path)
			? { hit: false, why: 'ignored' }
			: inGit(conv, c.path)
				? { hit: true, why: 'tracked' }
				: { hit: false, why: 'untracked' };
	switch (lens) {
		case 'turnView':
			return c.by === 'edit'
				? { hit: true, why: 'claudeEdit' }
				: { hit: false, why: 'notClaudeEdit' };
		case 'codeReview':
		case 'gitRestore':
			return git();
		case 'rewind': {
			const out = restoreCode(conv, 0).find((o) => o.path === c.path)!;
			if (out.verdict === 'untracked') return { hit: false, why: 'stays' };
			if (out.after === null) return { hit: true, why: 'deleted' };
			return { hit: true, why: c.by === 'you' ? 'restoredYours' : 'restored' };
		}
	}
}

/** The session with a path staged (`git add`): git tracks it from now on. */
export function withStaged(path: string, conv: Conversation = conversation): Conversation {
	return { ...conv, start: { ...conv.start, [path]: 'staged' } };
}
