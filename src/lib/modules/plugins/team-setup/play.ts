// Everything the lesson shows for one setup, through sim/team: Claude Code's first write of the
// local settings file (if it wrote it) against this `.gitignore`, then what `git add -A` takes.

import { share, writeLocalSettings, type SharedFile } from '#lib/sim/team/share.ts';
import { excludes, files, gitignore } from './examples.ts';

export interface Setup {
	gitignore: string;
	/** Claude Code wrote `.claude/settings.local.json` ("Yes, and don't ask again"); else you made it by hand. */
	wrote: boolean;
}

export const initial: Setup = { gitignore, wrote: true };

export interface Played {
	excludes: string;
	files: SharedFile[];
}

export function play(s: Setup): Played {
	const ex = s.wrote ? writeLocalSettings(s.gitignore, excludes) : excludes;
	return {
		excludes: ex,
		files: share({ files: [...files], gitignore: s.gitignore, excludes: ex })
	};
}
