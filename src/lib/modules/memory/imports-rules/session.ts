// The lesson's machine: the starter repo, your edits to its instruction files, and your notes file.

import type { Vfs } from '#lib/sim/vfs.ts';
import { notes, repo } from './examples.ts';

export function sessionVfs(repoVfs: Vfs, edits: Record<string, string>): Vfs {
	return new Map([
		...repoVfs,
		...Object.entries(edits).map(([rel, text]) => [`${repo}/${rel}`, text] as const),
		[notes.path, notes.text]
	]);
}
