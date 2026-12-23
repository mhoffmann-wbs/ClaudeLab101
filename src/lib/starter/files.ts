// The starter repo's files as text, for a virtual tree (sim/vfs.ts) of the Night Train repo. Bundled
// at build time by Vite, so it works in the browser; plain Node can't import this file.

import { makeVfs } from '#lib/sim/vfs.ts';

const raw = import.meta.glob(
	['/starter/sleeper/**/*', '/starter/sleeper/**/.*', '/starter/sleeper/.*/**/*'],
	{
		query: '?raw',
		import: 'default',
		eager: true
	}
) as Record<string, string>;

/** Path inside the repo (e.g. `src/fares.ts`) → text. */
export const starterFiles: Record<string, string> = Object.fromEntries(
	Object.entries(raw).map(([path, text]) => [path.replace('/starter/sleeper/', ''), text])
);

/** The starter repo as a virtual tree rooted at `root`. */
export function starterVfs(root = '/home/you/sleeper') {
	return makeVfs(root, starterFiles);
}
