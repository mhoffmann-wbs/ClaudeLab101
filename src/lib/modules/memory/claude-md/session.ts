// The lesson's machine: the starter repo plus your own instruction files (examples.ts → ownFiles).
// The repo's `.claude/rules/` folder is left out: memory/imports-rules covers it, and the text says so.

import type { Vfs } from '#lib/sim/vfs.ts';
import { ownFiles } from './examples.ts';

export function sessionVfs(repoVfs: Vfs): Vfs {
	const repo = [...repoVfs].filter(([path]) => !path.includes('/.claude/rules/'));
	return new Map([...repo, ...Object.entries(ownFiles)]);
}
