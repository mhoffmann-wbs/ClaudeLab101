// The lesson's machine: the starter repo plus your own instruction files (examples.ts → ownFiles).

import type { Vfs } from '#lib/sim/vfs.ts';
import { ownFiles } from './examples.ts';

export function sessionVfs(repoVfs: Vfs): Vfs {
	return new Map([...repoVfs, ...Object.entries(ownFiles)]);
}
